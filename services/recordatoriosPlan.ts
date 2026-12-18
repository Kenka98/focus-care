/**
 * Planeación de recordatorios: decide QUÉ avisar y CUÁNDO.
 * Funciones puras (sin expo-notifications) para poder probarlas.
 */
import type { CargaGasolina } from './carRepository';
import type { EstadoBateria, EstadoServicio } from './mantenimientoService';

export type PreferenciasRecordatorios = {
  activado: boolean;
  servicios: boolean;
  bateria: boolean;
  checklistSemanal: boolean;
  /** 1 = domingo … 7 = sábado (convención de expo-notifications). */
  checklistDia: number;
  /** Hora local (0-23) a la que llegan los avisos. */
  hora: number;
};

export const PREFERENCIAS_DEFECTO: PreferenciasRecordatorios = {
  activado: false,
  servicios: true,
  bateria: true,
  checklistSemanal: true,
  checklistDia: 1,
  hora: 9,
};

export type Ruta = '/' | '/mantenimiento' | '/gasolina' | '/triaje' | '/checklist';

export type RecordatorioPlaneado =
  | { id: string; titulo: string; cuerpo: string; ruta: Ruta; tipo: 'fecha'; fecha: Date }
  | {
      id: string;
      titulo: string;
      cuerpo: string;
      ruta: Ruta;
      tipo: 'semanal';
      diaSemana: number;
      hora: number;
    };

const MS_DIA = 24 * 60 * 60 * 1000;
const DIAS_AVISO_PREVIO = 7;
const DIAS_RECORDAR_VENCIDO = 3;
const DIAS_AVISO_GARANTIA = 30;

/** Ventana y mínimos para estimar el ritmo de manejo. */
const VENTANA_RITMO_DIAS = 180;
const MIN_DIAS_RITMO = 7;

/** Fecha `dias` días después de `desde`, a la `hora` local exacta. */
function diaALaHora(desde: Date, dias: number, hora: number): Date {
  return new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + dias, hora, 0, 0);
}

/**
 * Promedio de km recorridos por día según las cargas de los últimos 180 días.
 * `null` si no hay datos suficientes (menos de 2 cargas o menos de 7 días).
 */
export function estimarKmPorDia(cargas: CargaGasolina[], hoy: Date = new Date()): number | null {
  const desde = hoy.getTime() - VENTANA_RITMO_DIAS * MS_DIA;
  const recientes = cargas
    .filter((c) => new Date(c.fecha).getTime() >= desde)
    .sort((a, b) => a.odometroKm - b.odometroKm);
  if (recientes.length < 2) return null;

  const primera = recientes[0];
  const ultima = recientes[recientes.length - 1];
  const dias = (new Date(ultima.fecha).getTime() - new Date(primera.fecha).getTime()) / MS_DIA;
  const km = ultima.odometroKm - primera.odometroKm;
  if (dias < MIN_DIAS_RITMO || km <= 0) return null;
  return km / dias;
}

/**
 * Fecha en que se espera que toque un servicio: lo que llegue primero entre
 * la fecha límite y la fecha estimada para alcanzar el km (según el ritmo).
 */
export function fechaObjetivo(
  e: EstadoServicio,
  kmPorDia: number | null,
  hoy: Date,
): { fecha: Date; porKm: boolean } | null {
  const candidatos: { fecha: Date; porKm: boolean }[] = [];
  if (e.proximaFecha) candidatos.push({ fecha: new Date(e.proximaFecha), porKm: false });
  if (e.kmRestantes !== null && kmPorDia !== null && kmPorDia > 0) {
    const dias = Math.max(0, e.kmRestantes / kmPorDia);
    candidatos.push({ fecha: new Date(hoy.getTime() + dias * MS_DIA), porKm: true });
  }
  if (!candidatos.length) return null;
  return candidatos.reduce((a, b) => (b.fecha < a.fecha ? b : a));
}

type Entrada = {
  preferencias: PreferenciasRecordatorios;
  estados: EstadoServicio[];
  bateria: EstadoBateria;
  kmPorDia: number | null;
  hoy?: Date;
};

/** Lista de recordatorios a programar. Vacía si están desactivados. */
export function planificarRecordatorios({
  preferencias: p,
  estados,
  bateria,
  kmPorDia,
  hoy = new Date(),
}: Entrada): RecordatorioPlaneado[] {
  if (!p.activado) return [];
  const plan: RecordatorioPlaneado[] = [];
  const futuro = (d: Date) => d.getTime() > hoy.getTime();

  if (p.servicios) {
    for (const e of estados) {
      if (e.nivel === 'sin_registro') continue;
      const nombre = e.servicio.nombre;

      if (e.nivel === 'vencido') {
        plan.push({
          id: `servicio-${e.servicio.id}-vencido`,
          tipo: 'fecha',
          fecha: diaALaHora(hoy, DIAS_RECORDAR_VENCIDO, p.hora),
          titulo: 'Servicio vencido',
          cuerpo: `${nombre}: ya pasó la fecha o el kilometraje recomendado.`,
          ruta: '/mantenimiento',
        });
        continue;
      }

      const objetivo = fechaObjetivo(e, kmPorDia, hoy);
      if (!objetivo) continue;
      const nota = objetivo.porKm ? ' (estimado según tu ritmo de manejo)' : '';
      const diaObjetivo = diaALaHora(objetivo.fecha, 0, p.hora);
      const aviso = diaALaHora(objetivo.fecha, -DIAS_AVISO_PREVIO, p.hora);

      if (futuro(aviso)) {
        plan.push({
          id: `servicio-${e.servicio.id}-aviso`,
          tipo: 'fecha',
          fecha: aviso,
          titulo: 'Servicio próximo',
          cuerpo: `${nombre}: toca en una semana${nota}.`,
          ruta: '/mantenimiento',
        });
      }
      if (futuro(diaObjetivo)) {
        plan.push({
          id: `servicio-${e.servicio.id}-hoy`,
          tipo: 'fecha',
          fecha: diaObjetivo,
          titulo: 'Toca servicio',
          cuerpo: `${nombre}: toca hoy${nota}.`,
          ruta: '/mantenimiento',
        });
      }
    }
  }

  if (p.bateria) {
    const aviso = diaALaHora(new Date(bateria.garantiaVence), -DIAS_AVISO_GARANTIA, p.hora);
    if (futuro(aviso)) {
      plan.push({
        id: 'bateria-garantia',
        tipo: 'fecha',
        fecha: aviso,
        titulo: 'Garantía de batería por vencer',
        cuerpo: `La garantía de tu ${bateria.marca} vence en ${DIAS_AVISO_GARANTIA} días. Hazle una prueba gratis en ${bateria.tienda}.`,
        ruta: '/mantenimiento',
      });
    }
  }

  if (p.checklistSemanal) {
    plan.push({
      id: 'checklist-semanal',
      tipo: 'semanal',
      diaSemana: p.checklistDia,
      hora: p.hora,
      titulo: 'Revisión de 5 minutos',
      cuerpo: 'Llantas, niveles y luces: haz el checklist semanal de tu Focus.',
      ruta: '/checklist',
    });
  }

  return plan;
}
