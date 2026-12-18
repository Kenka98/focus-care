/**
 * Reglas de mantenimiento: cruza el catálogo estático (data/focus2015.json)
 * con el historial guardado para saber qué servicio toca y cuándo.
 *
 * Funciones puras: no tocan la base. Los datos se obtienen con carRepository.
 */
import catalogo from '../data/focus2015.json';

import type { Mantenimiento } from './carRepository';

// ---------------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------------

export const VEHICULO = {
  marca: catalogo.vehiculo.marca,
  modelo: catalogo.vehiculo.modelo,
  anio: catalogo.vehiculo.anio,
  version: catalogo.vehiculo.version,
  motor: catalogo.vehiculo.motor,
} as const;

export type ServicioCatalogo = {
  id: string;
  nombre: string;
  nombreCorto: string;
  categoria: string;
  intervaloKm: number | null;
  intervaloMeses: number | null;
  especificacion: string | null;
  notas: string | null;
};

export const SERVICIOS: ServicioCatalogo[] = catalogo.mantenimientos.map((m) => ({
  id: m.id,
  nombre: m.nombre,
  nombreCorto: m.nombre_corto,
  categoria: m.categoria,
  intervaloKm: m.intervalo_km ?? null,
  intervaloMeses: m.intervalo_meses ?? null,
  especificacion: m.especificacion ?? null,
  notas: m.notas ?? null,
}));

/** Tipo para servicios fuera del catálogo (ej. amortiguadores, alineación). */
export const TIPO_OTRO = 'otro';

/** Servicios que normalmente se hacen juntos: registrar el primero ofrece registrar el segundo. */
export const SERVICIO_ACOMPANANTE: Record<string, string> = {
  aceite_motor: 'filtro_aceite',
};

export function nombreServicio(tipo: string, corto = false): string {
  if (tipo === TIPO_OTRO) return 'Otro servicio';
  const s = SERVICIOS.find((x) => x.id === tipo);
  if (!s) return tipo;
  return corto ? s.nombreCorto : s.nombre;
}

// ---------------------------------------------------------------------------
// Estado de cada servicio
// ---------------------------------------------------------------------------

export type NivelEstado = 'vencido' | 'proximo' | 'ok' | 'sin_registro';

export type EstadoServicio = {
  servicio: ServicioCatalogo;
  ultimo: Mantenimiento | null;
  nivel: NivelEstado;
  proximoKm: number | null;
  proximaFecha: string | null;
  /** Negativo = vencido por esa cantidad. `null` si no aplica o no se conoce el odómetro. */
  kmRestantes: number | null;
  diasRestantes: number | null;
  /** 0 = recién hecho, 1 = toca ya, >1 = vencido. Lo que llegue primero (km o fecha). */
  progreso: number | null;
};

/** Aviso "próximo" cuando falta el 10 % del intervalo (mínimo 1,000 km / 30 días). */
const AVISO_KM_MIN = 1000;
const AVISO_DIAS_MIN = 30;
const AVISO_FRACCION = 0.1;
const MS_DIA = 24 * 60 * 60 * 1000;

function sumarMeses(iso: string, meses: number): Date {
  const d = new Date(iso);
  const dia = d.getDate();
  d.setMonth(d.getMonth() + meses);
  // 31 ene + 1 mes -> 28/29 feb, no 3 mar
  if (d.getDate() < dia) d.setDate(0);
  return d;
}

const ORDEN_NIVEL: Record<NivelEstado, number> = {
  vencido: 0,
  proximo: 1,
  sin_registro: 2,
  ok: 3,
};

/**
 * Estado de cada servicio del catálogo, ordenado por urgencia
 * (vencido → próximo → sin registro → al corriente).
 *
 * @param historial Todos los mantenimientos (cualquier orden).
 * @param odometroActual Kilometraje actual; `null` si se desconoce (solo se evalúa por fecha).
 */
export function calcularEstadoServicios(
  historial: Mantenimiento[],
  odometroActual: number | null,
  hoy: Date = new Date(),
): EstadoServicio[] {
  const ultimoPorTipo = new Map<string, Mantenimiento>();
  for (const m of historial) {
    const previo = ultimoPorTipo.get(m.tipo);
    if (
      !previo ||
      m.odometroKm > previo.odometroKm ||
      (m.odometroKm === previo.odometroKm && m.fecha > previo.fecha)
    ) {
      ultimoPorTipo.set(m.tipo, m);
    }
  }

  const estados = SERVICIOS.map((servicio): EstadoServicio => {
    const ultimo = ultimoPorTipo.get(servicio.id) ?? null;
    if (!ultimo) {
      return {
        servicio,
        ultimo: null,
        nivel: 'sin_registro',
        proximoKm: null,
        proximaFecha: null,
        kmRestantes: null,
        diasRestantes: null,
        progreso: null,
      };
    }

    const proximoKm =
      servicio.intervaloKm !== null ? ultimo.odometroKm + servicio.intervaloKm : null;
    const kmRestantes =
      proximoKm !== null && odometroActual !== null ? proximoKm - odometroActual : null;

    const proxima =
      servicio.intervaloMeses !== null ? sumarMeses(ultimo.fecha, servicio.intervaloMeses) : null;
    const diasRestantes =
      proxima !== null ? Math.ceil((proxima.getTime() - hoy.getTime()) / MS_DIA) : null;

    const progresos: number[] = [];
    if (servicio.intervaloKm && odometroActual !== null) {
      progresos.push((odometroActual - ultimo.odometroKm) / servicio.intervaloKm);
    }
    if (proxima) {
      const inicio = new Date(ultimo.fecha).getTime();
      const total = proxima.getTime() - inicio;
      if (total > 0) progresos.push((hoy.getTime() - inicio) / total);
    }
    const progreso = progresos.length ? Math.max(0, ...progresos) : null;

    const avisoKm = servicio.intervaloKm
      ? Math.max(AVISO_KM_MIN, servicio.intervaloKm * AVISO_FRACCION)
      : 0;
    const avisoDias = servicio.intervaloMeses
      ? Math.max(AVISO_DIAS_MIN, servicio.intervaloMeses * 30.44 * AVISO_FRACCION)
      : 0;

    let nivel: NivelEstado = 'ok';
    if ((kmRestantes !== null && kmRestantes <= 0) || (diasRestantes !== null && diasRestantes <= 0)) {
      nivel = 'vencido';
    } else if (
      (kmRestantes !== null && kmRestantes <= avisoKm) ||
      (diasRestantes !== null && diasRestantes <= avisoDias)
    ) {
      nivel = 'proximo';
    }

    return {
      servicio,
      ultimo,
      nivel,
      proximoKm,
      proximaFecha: proxima ? proxima.toISOString().replace(/\.\d{3}Z$/, 'Z') : null,
      kmRestantes,
      diasRestantes,
      progreso,
    };
  });

  return estados.sort(
    (a, b) =>
      ORDEN_NIVEL[a.nivel] - ORDEN_NIVEL[b.nivel] || (b.progreso ?? 0) - (a.progreso ?? 0),
  );
}

// ---------------------------------------------------------------------------
// Batería
// ---------------------------------------------------------------------------

export type EstadoBateria = {
  marca: string;
  grupo: string;
  tienda: string;
  fechaInstalacion: string;
  fechaAproximada: boolean;
  garantiaVence: string;
  garantiaMeses: number;
  diasRestantesGarantia: number;
  /** Fracción de la garantía ya consumida (0..1). */
  progresoGarantia: number;
  nivel: 'ok' | 'proximo' | 'vencido';
  notas: string;
};

export function estadoBateria(hoy: Date = new Date()): EstadoBateria {
  const b = catalogo.bateria;
  const inicio = new Date(b.fecha_instalacion).getTime();
  const fin = new Date(b.garantia_vence).getTime();
  const diasRestantes = Math.ceil((fin - hoy.getTime()) / MS_DIA);
  const progreso = Math.min(1, Math.max(0, (hoy.getTime() - inicio) / (fin - inicio)));

  return {
    marca: b.marca,
    grupo: b.grupo,
    tienda: b.tienda,
    fechaInstalacion: b.fecha_instalacion,
    fechaAproximada: b.fecha_instalacion_es_aproximada,
    garantiaVence: b.garantia_vence,
    garantiaMeses: b.garantia_reemplazo_meses,
    diasRestantesGarantia: diasRestantes,
    progresoGarantia: progreso,
    nivel: diasRestantes <= 0 ? 'vencido' : diasRestantes <= 90 ? 'proximo' : 'ok',
    notas: b.notas,
  };
}
