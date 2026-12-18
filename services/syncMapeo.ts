/**
 * Conversión de filas entre SQLite (local) y Postgres (Supabase).
 * Funciones puras, sin dependencias, para poder probarlas.
 *
 * Diferencias de formato:
 * - JSON: TEXT local (`detalles_json`, `items_json`) ↔ jsonb remoto (`detalles`, `items`).
 * - Booleanos: INTEGER 0/1 local ↔ boolean remoto.
 * - Fechas: `YYYY-MM-DDTHH:mm:ssZ` local ↔ timestamptz remoto (con zona/microsegundos).
 */

export type TablaSync = 'mantenimientos' | 'cargas_gasolina' | 'checklists';

export const TABLAS_SYNC: TablaSync[] = ['mantenimientos', 'cargas_gasolina', 'checklists'];

/** Columnas locales que se sincronizan (sin `pendiente`, que es solo local). */
export const COLUMNAS_LOCALES: Record<TablaSync, string[]> = {
  mantenimientos: [
    'id', 'tipo', 'categoria', 'descripcion', 'fecha', 'odometro_km', 'costo_mxn', 'taller', 'notas',
    'detalles_json', 'created_at', 'updated_at', 'deleted_at',
  ],
  cargas_gasolina: [
    'id', 'fecha', 'odometro_km', 'litros', 'total_mxn', 'precio_litro_mxn', 'tanque_lleno',
    'carga_anterior_omitida', 'gasolinera', 'notas', 'created_at', 'updated_at', 'deleted_at',
  ],
  checklists: ['id', 'fecha', 'odometro_km', 'items_json', 'notas', 'created_at', 'updated_at', 'deleted_at'],
};

export type ValorLocal = string | number | null;
export type FilaLocal = Record<string, ValorLocal>;
export type FilaRemota = Record<string, unknown>;

/** Cualquier fecha ISO → `YYYY-MM-DDTHH:mm:ssZ`; `null` si viene vacía. */
export function isoLocal(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const numero = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
const texto = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
const bool01 = (v: unknown): 0 | 1 => (v === true || v === 1 || v === 'true' ? 1 : 0);

function jsonATexto(v: unknown, defecto: string | null): string | null {
  return v === null || v === undefined ? defecto : JSON.stringify(v);
}

function textoAJson(t: ValorLocal): unknown {
  if (typeof t !== 'string' || !t) return null;
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
}

/** Fila local → fila para `upsert` en Supabase. */
export function aRemoto(tabla: TablaSync, f: FilaLocal, userId: string): FilaRemota {
  const comunes = {
    id: f.id,
    user_id: userId,
    created_at: f.created_at,
    updated_at: f.updated_at,
    deleted_at: f.deleted_at ?? null,
  };
  switch (tabla) {
    case 'mantenimientos':
      return {
        ...comunes,
        tipo: f.tipo,
        categoria: f.categoria ?? 'mecanico',
        descripcion: f.descripcion,
        fecha: f.fecha,
        odometro_km: f.odometro_km,
        costo_mxn: f.costo_mxn,
        taller: f.taller,
        notas: f.notas,
        detalles: textoAJson(f.detalles_json),
      };
    case 'cargas_gasolina':
      return {
        ...comunes,
        fecha: f.fecha,
        odometro_km: f.odometro_km,
        litros: f.litros,
        total_mxn: f.total_mxn,
        precio_litro_mxn: f.precio_litro_mxn,
        tanque_lleno: f.tanque_lleno === 1,
        carga_anterior_omitida: f.carga_anterior_omitida === 1,
        gasolinera: f.gasolinera,
        notas: f.notas,
      };
    case 'checklists':
      return {
        ...comunes,
        fecha: f.fecha,
        odometro_km: f.odometro_km,
        items: textoAJson(f.items_json) ?? [],
        notas: f.notas,
      };
  }
}

/** Fila de Supabase → valores para las columnas de `COLUMNAS_LOCALES[tabla]`. */
export function aLocal(tabla: TablaSync, r: FilaRemota): FilaLocal {
  const comunes = {
    id: texto(r.id),
    created_at: isoLocal(r.created_at),
    updated_at: isoLocal(r.updated_at),
    deleted_at: isoLocal(r.deleted_at),
  };
  switch (tabla) {
    case 'mantenimientos':
      return {
        ...comunes,
        tipo: texto(r.tipo),
        categoria: texto(r.categoria) ?? 'mecanico',
        descripcion: texto(r.descripcion),
        fecha: isoLocal(r.fecha),
        odometro_km: numero(r.odometro_km),
        costo_mxn: numero(r.costo_mxn),
        taller: texto(r.taller),
        notas: texto(r.notas),
        detalles_json: jsonATexto(r.detalles, null),
      };
    case 'cargas_gasolina':
      return {
        ...comunes,
        fecha: isoLocal(r.fecha),
        odometro_km: numero(r.odometro_km),
        litros: numero(r.litros),
        total_mxn: numero(r.total_mxn),
        precio_litro_mxn: numero(r.precio_litro_mxn),
        tanque_lleno: bool01(r.tanque_lleno),
        carga_anterior_omitida: bool01(r.carga_anterior_omitida),
        gasolinera: texto(r.gasolinera) ?? 'Costco Gas',
        notas: texto(r.notas),
      };
    case 'checklists':
      return {
        ...comunes,
        fecha: isoLocal(r.fecha),
        odometro_km: numero(r.odometro_km),
        items_json: jsonATexto(r.items, '[]'),
        notas: texto(r.notas),
      };
  }
}

/**
 * ¿Se debe aplicar la versión remota sobre la local?
 * No, si el cambio local aún no se sube y es más reciente (se subirá después).
 */
export function aplicarRemoto(
  local: { pendiente: number; updated_at: string } | null,
  remotoUpdatedAt: string | null,
): boolean {
  if (!local || local.pendiente !== 1 || !remotoUpdatedAt) return true;
  return local.updated_at <= remotoUpdatedAt;
}
