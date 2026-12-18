/**
 * Capa de acceso a datos (patrón Repositorio).
 *
 * Única puerta de entrada a la persistencia: las pantallas importan SOLO este
 * archivo. Hoy usa SQLite local (db/database.ts); en el futuro se puede
 * reemplazar la implementación por Supabase sin tocar las pantallas.
 *
 * - Las pantallas trabajan con tipos en camelCase.
 * - La base usa snake_case; el mapeo se hace aquí.
 * - IDs: UUID v4 con expo-crypto. Fechas: ISO-8601 `YYYY-MM-DDTHH:mm:ssZ`.
 */
import { randomUUID } from 'expo-crypto';

import {
  getDb,
  nowIso,
  type AjusteRow,
  type CargaGasolinaRow,
  type ChecklistRow,
  type MantenimientoRow,
} from '../db/database';

// ---------------------------------------------------------------------------
// Tipos de dominio
// ---------------------------------------------------------------------------

/** Campos que pone el repositorio automáticamente. */
type Metadatos = {
  id: string;
  createdAt: string;
  updatedAt: string;
};

/**
 * Entrada para `guardar*`: sin `id` crea un registro nuevo;
 * con `id` existente lo actualiza.
 */
type Entrada<T extends Metadatos, Opcionales extends keyof T = never> = Omit<
  T,
  keyof Metadatos | Opcionales
> &
  Partial<Pick<T, Opcionales>> & { id?: string };

export type Mantenimiento = Metadatos & {
  /** Id del catálogo data/focus2015.json (ej. "aceite_motor"). */
  tipo: string;
  descripcion: string | null;
  fecha: string;
  odometroKm: number;
  costoMxn: number | null;
  taller: string | null;
  notas: string | null;
};

export type CargaGasolina = Metadatos & {
  fecha: string;
  odometroKm: number;
  litros: number;
  totalMxn: number;
  precioLitroMxn: number | null;
  /** Necesario para calcular km/L entre llenados completos. */
  tanqueLleno: boolean;
  gasolinera: string;
  notas: string | null;
};

export type ChecklistItem = {
  /** Id del punto revisado (ej. "llantas", "nivel_aceite"). */
  id: string;
  ok: boolean;
  nota?: string;
};

export type Checklist = Metadatos & {
  fecha: string;
  odometroKm: number | null;
  items: ChecklistItem[];
  notas: string | null;
};

export type NuevoMantenimiento = Entrada<
  Mantenimiento,
  'fecha' | 'descripcion' | 'costoMxn' | 'taller' | 'notas'
>;

export type NuevaCarga = Entrada<
  CargaGasolina,
  'fecha' | 'precioLitroMxn' | 'tanqueLleno' | 'gasolinera' | 'notas'
>;

export type NuevoChecklist = Entrada<Checklist, 'fecha' | 'odometroKm' | 'notas'>;

export const GASOLINERA_POR_DEFECTO = 'Costco Gas';

// ---------------------------------------------------------------------------
// Utilidades internas
// ---------------------------------------------------------------------------

/** Convierte cualquier fecha válida a `YYYY-MM-DDTHH:mm:ssZ` (UTC). */
function normalizarFecha(fecha?: string): string {
  if (!fecha) return nowIso();
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Fecha inválida: "${fecha}"`);
  }
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function validarNoNegativo(valor: number, campo: string): void {
  if (!Number.isFinite(valor) || valor < 0) {
    throw new Error(`${campo} debe ser un número mayor o igual a 0`);
  }
}

function textoONull(valor: string | null | undefined): string | null {
  const limpio = valor?.trim();
  return limpio ? limpio : null;
}

function parsearItems(json: string): ChecklistItem[] {
  try {
    const datos: unknown = JSON.parse(json);
    return Array.isArray(datos) ? (datos as ChecklistItem[]) : [];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Mapeo fila <-> dominio
// ---------------------------------------------------------------------------

function aMantenimiento(r: MantenimientoRow): Mantenimiento {
  return {
    id: r.id,
    tipo: r.tipo,
    descripcion: r.descripcion,
    fecha: r.fecha,
    odometroKm: r.odometro_km,
    costoMxn: r.costo_mxn,
    taller: r.taller,
    notas: r.notas,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function aCarga(r: CargaGasolinaRow): CargaGasolina {
  return {
    id: r.id,
    fecha: r.fecha,
    odometroKm: r.odometro_km,
    litros: r.litros,
    totalMxn: r.total_mxn,
    precioLitroMxn: r.precio_litro_mxn,
    tanqueLleno: r.tanque_lleno === 1,
    gasolinera: r.gasolinera,
    notas: r.notas,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function aChecklist(r: ChecklistRow): Checklist {
  return {
    id: r.id,
    fecha: r.fecha,
    odometroKm: r.odometro_km,
    items: parsearItems(r.items_json),
    notas: r.notas,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ---------------------------------------------------------------------------
// Ajustes (preferencias clave/valor)
// ---------------------------------------------------------------------------

/**
 * Lee una preferencia guardada como JSON. Si no existe o no se puede leer,
 * regresa `defecto`. Los objetos se combinan con `defecto` para tolerar
 * campos nuevos agregados en versiones posteriores.
 */
export async function obtenerAjuste<T>(clave: string, defecto: T): Promise<T> {
  const db = await getDb();
  const fila = await db.getFirstAsync<AjusteRow>('SELECT * FROM ajustes WHERE clave = ?', clave);
  if (!fila) return defecto;
  try {
    const valor: unknown = JSON.parse(fila.valor);
    if (
      valor !== null &&
      typeof valor === 'object' &&
      !Array.isArray(valor) &&
      typeof defecto === 'object' &&
      defecto !== null
    ) {
      return { ...defecto, ...(valor as object) } as T;
    }
    return valor as T;
  } catch {
    return defecto;
  }
}

export async function guardarAjuste<T>(clave: string, valor: T): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO ajustes (clave, valor, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, updated_at = excluded.updated_at`,
    clave,
    JSON.stringify(valor),
    nowIso(),
  );
}

// ---------------------------------------------------------------------------
// Odómetro
// ---------------------------------------------------------------------------

/**
 * Kilometraje más alto registrado en cualquier tabla (cargas, mantenimientos
 * o checklists). `null` si todavía no hay registros.
 */
export async function obtenerOdometroActual(): Promise<number | null> {
  const db = await getDb();
  const fila = await db.getFirstAsync<{ km: number | null }>(
    `SELECT MAX(km) AS km FROM (
       SELECT MAX(odometro_km) AS km FROM cargas_gasolina
       UNION ALL SELECT MAX(odometro_km) FROM mantenimientos
       UNION ALL SELECT MAX(odometro_km) FROM checklists
     )`,
  );
  return fila?.km ?? null;
}

// ---------------------------------------------------------------------------
// Mantenimientos
// ---------------------------------------------------------------------------

/** Historial de mantenimientos, del más reciente al más antiguo. Filtra por `tipo` opcionalmente. */
export async function obtenerMantenimientos(tipo?: string): Promise<Mantenimiento[]> {
  const db = await getDb();
  const filas = tipo
    ? await db.getAllAsync<MantenimientoRow>(
        'SELECT * FROM mantenimientos WHERE tipo = ? ORDER BY fecha DESC, odometro_km DESC',
        tipo,
      )
    : await db.getAllAsync<MantenimientoRow>(
        'SELECT * FROM mantenimientos ORDER BY fecha DESC, odometro_km DESC',
      );
  return filas.map(aMantenimiento);
}

/** Crea (sin `id`) o actualiza (con `id`) un mantenimiento. Regresa el registro guardado. */
export async function guardarMantenimiento(datos: NuevoMantenimiento): Promise<Mantenimiento> {
  const tipo = datos.tipo.trim();
  if (!tipo) throw new Error('El tipo de mantenimiento es obligatorio');
  validarNoNegativo(datos.odometroKm, 'El odómetro');
  if (datos.costoMxn != null) validarNoNegativo(datos.costoMxn, 'El costo');

  const db = await getDb();
  const id = datos.id ?? randomUUID();
  const ahora = nowIso();

  await db.runAsync(
    `INSERT INTO mantenimientos
       (id, tipo, descripcion, fecha, odometro_km, costo_mxn, taller, notas, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       tipo = excluded.tipo,
       descripcion = excluded.descripcion,
       fecha = excluded.fecha,
       odometro_km = excluded.odometro_km,
       costo_mxn = excluded.costo_mxn,
       taller = excluded.taller,
       notas = excluded.notas,
       updated_at = excluded.updated_at`,
    id,
    tipo,
    textoONull(datos.descripcion),
    normalizarFecha(datos.fecha),
    Math.round(datos.odometroKm),
    datos.costoMxn ?? null,
    textoONull(datos.taller),
    textoONull(datos.notas),
    ahora,
    ahora,
  );

  const fila = await db.getFirstAsync<MantenimientoRow>(
    'SELECT * FROM mantenimientos WHERE id = ?',
    id,
  );
  if (!fila) throw new Error('No se pudo guardar el mantenimiento');
  return aMantenimiento(fila);
}

export async function eliminarMantenimiento(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM mantenimientos WHERE id = ?', id);
}

// ---------------------------------------------------------------------------
// Cargas de gasolina
// ---------------------------------------------------------------------------

/** Cargas de gasolina, de la más reciente (mayor odómetro) a la más antigua. */
export async function obtenerCargas(): Promise<CargaGasolina[]> {
  const db = await getDb();
  const filas = await db.getAllAsync<CargaGasolinaRow>(
    'SELECT * FROM cargas_gasolina ORDER BY odometro_km DESC, fecha DESC',
  );
  return filas.map(aCarga);
}

/**
 * Crea (sin `id`) o actualiza (con `id`) una carga.
 * Valores por defecto: gasolinera "Costco Gas", tanque lleno, fecha actual.
 * Si no se da `precioLitroMxn`, se calcula como total / litros.
 */
export async function guardarCarga(datos: NuevaCarga): Promise<CargaGasolina> {
  validarNoNegativo(datos.odometroKm, 'El odómetro');
  validarNoNegativo(datos.totalMxn, 'El total');
  if (!Number.isFinite(datos.litros) || datos.litros <= 0) {
    throw new Error('Los litros deben ser mayores a 0');
  }

  const precioLitro =
    datos.precioLitroMxn ?? Math.round((datos.totalMxn / datos.litros) * 1000) / 1000;

  const db = await getDb();
  const id = datos.id ?? randomUUID();
  const ahora = nowIso();

  await db.runAsync(
    `INSERT INTO cargas_gasolina
       (id, fecha, odometro_km, litros, total_mxn, precio_litro_mxn, tanque_lleno, gasolinera, notas, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       fecha = excluded.fecha,
       odometro_km = excluded.odometro_km,
       litros = excluded.litros,
       total_mxn = excluded.total_mxn,
       precio_litro_mxn = excluded.precio_litro_mxn,
       tanque_lleno = excluded.tanque_lleno,
       gasolinera = excluded.gasolinera,
       notas = excluded.notas,
       updated_at = excluded.updated_at`,
    id,
    normalizarFecha(datos.fecha),
    Math.round(datos.odometroKm),
    datos.litros,
    datos.totalMxn,
    precioLitro,
    (datos.tanqueLleno ?? true) ? 1 : 0,
    textoONull(datos.gasolinera) ?? GASOLINERA_POR_DEFECTO,
    textoONull(datos.notas),
    ahora,
    ahora,
  );

  const fila = await db.getFirstAsync<CargaGasolinaRow>(
    'SELECT * FROM cargas_gasolina WHERE id = ?',
    id,
  );
  if (!fila) throw new Error('No se pudo guardar la carga');
  return aCarga(fila);
}

export async function eliminarCarga(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM cargas_gasolina WHERE id = ?', id);
}

/**
 * Verifica que el odómetro sea coherente con la fecha respecto a las demás
 * cargas: mayor que el de cualquier carga anterior y menor que el de cualquier
 * carga posterior. Regresa un mensaje de error o `null` si es válido.
 * `id` permite excluir la propia carga al editarla.
 */
export function validarOrdenCarga(
  cargas: CargaGasolina[],
  nueva: { id?: string; fecha: string; odometroKm: number },
): string | null {
  const t = new Date(nueva.fecha).getTime();
  for (const c of cargas) {
    if (c.id === nueva.id) continue;
    const tc = new Date(c.fecha).getTime();
    if (c.odometroKm === nueva.odometroKm) {
      return `Ya hay una carga con ${c.odometroKm.toLocaleString('es-MX')} km.`;
    }
    if (tc <= t && c.odometroKm > nueva.odometroKm) {
      return `El odómetro debe ser mayor a ${c.odometroKm.toLocaleString('es-MX')} km (carga anterior).`;
    }
    if (tc > t && c.odometroKm < nueva.odometroKm) {
      return `El odómetro debe ser menor a ${c.odometroKm.toLocaleString('es-MX')} km (carga posterior).`;
    }
  }
  return null;
}

export type TramoRendimiento = {
  /** Id de la carga (tanque lleno) que cierra el tramo. */
  cargaId: string;
  kmRecorridos: number;
  litros: number;
  totalMxn: number;
  kmPorLitro: number;
  mxnPorKm: number;
};

export type ResumenRendimiento = {
  /** Un tramo por cada llenado completo que tiene un llenado completo anterior. */
  tramos: TramoRendimiento[];
  /** km/L por id de carga (solo cargas que cierran un tramo). */
  porCarga: Record<string, number>;
  /** Promedio ponderado: km totales / litros totales de todos los tramos. */
  promedioKmL: number | null;
  ultimoKmL: number | null;
  mxnPorKm: number | null;
  kmTotales: number;
  litrosTotales: number;
};

const redondear = (n: number, decimales = 2) => {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
};

/**
 * Calcula el rendimiento (km/L) con el método de tanque lleno a tanque lleno.
 *
 * Cada tramo va de una carga con `tanqueLleno: true` a la siguiente con
 * `tanqueLleno: true`. Los litros del tramo son la suma de todas las cargas
 * posteriores al llenado inicial hasta el llenado final, incluyendo cargas
 * parciales intermedias. Los tramos con odómetro que no avanza se ignoran.
 *
 * Función pura: recibe las cargas (en cualquier orden) y no toca la base.
 */
export function calcularRendimientoKmL(cargas: CargaGasolina[]): ResumenRendimiento {
  const ordenadas = [...cargas].sort(
    (a, b) => a.odometroKm - b.odometroKm || a.fecha.localeCompare(b.fecha),
  );

  const tramos: TramoRendimiento[] = [];
  let inicioOdometro: number | null = null;
  let litrosAcum = 0;
  let mxnAcum = 0;

  for (const carga of ordenadas) {
    if (inicioOdometro === null) {
      // Aún no hay un llenado completo de referencia.
      if (carga.tanqueLleno) inicioOdometro = carga.odometroKm;
      continue;
    }

    litrosAcum += carga.litros;
    mxnAcum += carga.totalMxn;

    if (!carga.tanqueLleno) continue;

    const km = carga.odometroKm - inicioOdometro;
    if (km > 0 && litrosAcum > 0) {
      tramos.push({
        cargaId: carga.id,
        kmRecorridos: km,
        litros: redondear(litrosAcum, 3),
        totalMxn: redondear(mxnAcum),
        kmPorLitro: redondear(km / litrosAcum),
        mxnPorKm: redondear(mxnAcum / km),
      });
    }

    inicioOdometro = carga.odometroKm;
    litrosAcum = 0;
    mxnAcum = 0;
  }

  const kmTotales = tramos.reduce((s, t) => s + t.kmRecorridos, 0);
  const litrosTotales = tramos.reduce((s, t) => s + t.litros, 0);
  const mxnTotales = tramos.reduce((s, t) => s + t.totalMxn, 0);

  return {
    tramos,
    porCarga: Object.fromEntries(tramos.map((t) => [t.cargaId, t.kmPorLitro])),
    promedioKmL: litrosTotales > 0 ? redondear(kmTotales / litrosTotales) : null,
    ultimoKmL: tramos.at(-1)?.kmPorLitro ?? null,
    mxnPorKm: kmTotales > 0 ? redondear(mxnTotales / kmTotales) : null,
    kmTotales,
    litrosTotales: redondear(litrosTotales, 3),
  };
}

// ---------------------------------------------------------------------------
// Checklists
// ---------------------------------------------------------------------------

/** Checklists de revisión, del más reciente al más antiguo. */
export async function obtenerChecklists(): Promise<Checklist[]> {
  const db = await getDb();
  const filas = await db.getAllAsync<ChecklistRow>(
    'SELECT * FROM checklists ORDER BY fecha DESC',
  );
  return filas.map(aChecklist);
}

/** Crea (sin `id`) o actualiza (con `id`) un checklist. */
export async function guardarChecklist(datos: NuevoChecklist): Promise<Checklist> {
  if (datos.odometroKm != null) validarNoNegativo(datos.odometroKm, 'El odómetro');

  const db = await getDb();
  const id = datos.id ?? randomUUID();
  const ahora = nowIso();

  await db.runAsync(
    `INSERT INTO checklists
       (id, fecha, odometro_km, items_json, notas, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       fecha = excluded.fecha,
       odometro_km = excluded.odometro_km,
       items_json = excluded.items_json,
       notas = excluded.notas,
       updated_at = excluded.updated_at`,
    id,
    normalizarFecha(datos.fecha),
    datos.odometroKm != null ? Math.round(datos.odometroKm) : null,
    JSON.stringify(datos.items),
    textoONull(datos.notas),
    ahora,
    ahora,
  );

  const fila = await db.getFirstAsync<ChecklistRow>('SELECT * FROM checklists WHERE id = ?', id);
  if (!fila) throw new Error('No se pudo guardar el checklist');
  return aChecklist(fila);
}

export async function eliminarChecklist(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM checklists WHERE id = ?', id);
}
