/**
 * Esquema SQLite y conexión local.
 *
 * Solo `services/carRepository.ts` debe importar este módulo.
 * Las pantallas nunca usan expo-sqlite directamente.
 *
 * Convenciones (compatibles con PostgreSQL / Supabase):
 * - IDs: TEXT PRIMARY KEY con UUID v4 (generado con expo-crypto `randomUUID()`).
 * - Fechas: TEXT ISO-8601 en UTC, formato `YYYY-MM-DDTHH:mm:ssZ`.
 * - Columnas en snake_case.
 * - Booleanos: INTEGER 0/1 (en Postgres -> boolean).
 * - JSON: TEXT (en Postgres -> jsonb).
 */
import * as SQLite from 'expo-sqlite';

export const DB_NAME = 'focus-care.db';

/** Incrementar al agregar migraciones en `MIGRATIONS`. */
export const SCHEMA_VERSION = 5;

/** Expresión SQLite que produce la fecha actual en `YYYY-MM-DDTHH:mm:ssZ`. */
const NOW_ISO = "(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))";

// ---------------------------------------------------------------------------
// Tipos de filas (reflejan las columnas tal cual están en la base)
// ---------------------------------------------------------------------------

export type CategoriaMantenimientoRow = 'mecanico' | 'estetica' | 'reparacion';

export type MantenimientoRow = {
  id: string;
  /** Id del catálogo data/focus2015.json (ej. "aceite_motor"), "otro", "carwash" o "foco". */
  tipo: string;
  /** mecanico = preventivo/correctivo · estetica = carwash · reparacion = focos, etc. */
  categoria: CategoriaMantenimientoRow;
  descripcion: string | null;
  fecha: string;
  /** Opcional solo en registros que no lo requieren (ej. carwash). */
  odometro_km: number | null;
  costo_mxn: number | null;
  taller: string | null;
  notas: string | null;
  /** JSON con datos propios de la categoría (servicios del carwash, posición del foco…). */
  detalles_json: string | null;
  created_at: string;
  updated_at: string;
  /** Borrado lógico (ISO-8601); `null` = registro activo. */
  deleted_at: string | null;
  /** 1 = tiene cambios locales que aún no se suben a Supabase. */
  pendiente: 0 | 1;
};

export type CargaGasolinaRow = {
  id: string;
  fecha: string;
  odometro_km: number;
  litros: number;
  total_mxn: number;
  precio_litro_mxn: number | null;
  /** 1 = tanque lleno. Necesario para calcular km/L entre llenados. */
  tanque_lleno: 0 | 1;
  /** 1 = el usuario olvidó registrar la carga anterior: reinicia el ciclo de km/L. */
  carga_anterior_omitida: 0 | 1;
  gasolinera: string;
  notas: string | null;
  created_at: string;
  updated_at: string;
  /** Borrado lógico (ISO-8601); `null` = registro activo. */
  deleted_at: string | null;
  /** 1 = tiene cambios locales que aún no se suben a Supabase. */
  pendiente: 0 | 1;
};

/** Preferencias de la app (clave/valor). `valor` es JSON serializado. */
export type AjusteRow = {
  clave: string;
  valor: string;
  updated_at: string;
};

export type ChecklistRow = {
  id: string;
  fecha: string;
  odometro_km: number | null;
  /** JSON serializado: [{ "id": string, "ok": boolean, "nota"?: string }] */
  items_json: string;
  notas: string | null;
  created_at: string;
  updated_at: string;
  /** Borrado lógico (ISO-8601); `null` = registro activo. */
  deleted_at: string | null;
  /** 1 = tiene cambios locales que aún no se suben a Supabase. */
  pendiente: 0 | 1;
};

// ---------------------------------------------------------------------------
// Esquema
// ---------------------------------------------------------------------------

const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS mantenimientos (
  id            TEXT PRIMARY KEY NOT NULL,
  tipo          TEXT NOT NULL,
  descripcion   TEXT,
  fecha         TEXT NOT NULL,
  odometro_km   INTEGER NOT NULL CHECK (odometro_km >= 0),
  costo_mxn     REAL CHECK (costo_mxn IS NULL OR costo_mxn >= 0),
  taller        TEXT,
  notas         TEXT,
  created_at    TEXT NOT NULL DEFAULT ${NOW_ISO},
  updated_at    TEXT NOT NULL DEFAULT ${NOW_ISO}
);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_tipo_fecha ON mantenimientos (tipo, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_odometro ON mantenimientos (odometro_km DESC);

CREATE TABLE IF NOT EXISTS cargas_gasolina (
  id                TEXT PRIMARY KEY NOT NULL,
  fecha             TEXT NOT NULL,
  odometro_km       INTEGER NOT NULL CHECK (odometro_km >= 0),
  litros            REAL NOT NULL CHECK (litros > 0),
  total_mxn         REAL NOT NULL CHECK (total_mxn >= 0),
  precio_litro_mxn  REAL CHECK (precio_litro_mxn IS NULL OR precio_litro_mxn >= 0),
  tanque_lleno      INTEGER NOT NULL DEFAULT 1 CHECK (tanque_lleno IN (0, 1)),
  gasolinera        TEXT NOT NULL DEFAULT 'Costco Gas',
  notas             TEXT,
  created_at        TEXT NOT NULL DEFAULT ${NOW_ISO},
  updated_at        TEXT NOT NULL DEFAULT ${NOW_ISO}
);
CREATE INDEX IF NOT EXISTS idx_cargas_gasolina_odometro ON cargas_gasolina (odometro_km DESC);
CREATE INDEX IF NOT EXISTS idx_cargas_gasolina_fecha ON cargas_gasolina (fecha DESC);

CREATE TABLE IF NOT EXISTS checklists (
  id            TEXT PRIMARY KEY NOT NULL,
  fecha         TEXT NOT NULL,
  odometro_km   INTEGER CHECK (odometro_km IS NULL OR odometro_km >= 0),
  items_json    TEXT NOT NULL DEFAULT '[]',
  notas         TEXT,
  created_at    TEXT NOT NULL DEFAULT ${NOW_ISO},
  updated_at    TEXT NOT NULL DEFAULT ${NOW_ISO}
);
CREATE INDEX IF NOT EXISTS idx_checklists_fecha ON checklists (fecha DESC);
`;

/** v2: preferencias de la app (recordatorios, etc.). */
const SCHEMA_V2 = `
CREATE TABLE IF NOT EXISTS ajustes (
  clave       TEXT PRIMARY KEY NOT NULL,
  valor       TEXT NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT ${NOW_ISO}
);
`;

/**
 * v3: robustez y preparación para sincronizar con Supabase.
 * - `carga_anterior_omitida`: reinicia el ciclo de km/L cuando faltó registrar una carga.
 * - `deleted_at`: borrado lógico (soft delete) para propagar eliminaciones al sincronizar.
 */
const SCHEMA_V3 = `
ALTER TABLE cargas_gasolina ADD COLUMN carga_anterior_omitida INTEGER NOT NULL DEFAULT 0
  CHECK (carga_anterior_omitida IN (0, 1));
ALTER TABLE mantenimientos ADD COLUMN deleted_at TEXT;
ALTER TABLE cargas_gasolina ADD COLUMN deleted_at TEXT;
ALTER TABLE checklists ADD COLUMN deleted_at TEXT;
`;

/**
 * v4: categorías de mantenimiento (carwash, reparaciones) y odómetro opcional.
 * SQLite no permite quitar NOT NULL con ALTER, así que se reconstruye la tabla
 * copiando los datos (todos los registros previos quedan como 'mecanico').
 */
const SCHEMA_V4 = `
CREATE TABLE mantenimientos_v4 (
  id             TEXT PRIMARY KEY NOT NULL,
  tipo           TEXT NOT NULL,
  categoria      TEXT NOT NULL DEFAULT 'mecanico'
                 CHECK (categoria IN ('mecanico', 'estetica', 'reparacion')),
  descripcion    TEXT,
  fecha          TEXT NOT NULL,
  odometro_km    INTEGER CHECK (odometro_km IS NULL OR odometro_km >= 0),
  costo_mxn      REAL CHECK (costo_mxn IS NULL OR costo_mxn >= 0),
  taller         TEXT,
  notas          TEXT,
  detalles_json  TEXT,
  created_at     TEXT NOT NULL DEFAULT ${NOW_ISO},
  updated_at     TEXT NOT NULL DEFAULT ${NOW_ISO},
  deleted_at     TEXT
);
INSERT INTO mantenimientos_v4
  (id, tipo, categoria, descripcion, fecha, odometro_km, costo_mxn, taller, notas,
   created_at, updated_at, deleted_at)
SELECT id, tipo, 'mecanico', descripcion, fecha, odometro_km, costo_mxn, taller, notas,
       created_at, updated_at, deleted_at
FROM mantenimientos;
DROP TABLE mantenimientos;
ALTER TABLE mantenimientos_v4 RENAME TO mantenimientos;
CREATE INDEX IF NOT EXISTS idx_mantenimientos_tipo_fecha ON mantenimientos (tipo, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_odometro ON mantenimientos (odometro_km DESC);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_categoria_fecha ON mantenimientos (categoria, fecha DESC);
`;

/**
 * v5: sincronización offline-first con Supabase.
 * `pendiente = 1` marca cambios locales por subir. Los registros existentes
 * quedan pendientes para subirse en la primera sincronización.
 */
const SCHEMA_V5 = `
ALTER TABLE mantenimientos ADD COLUMN pendiente INTEGER NOT NULL DEFAULT 1 CHECK (pendiente IN (0, 1));
ALTER TABLE cargas_gasolina ADD COLUMN pendiente INTEGER NOT NULL DEFAULT 1 CHECK (pendiente IN (0, 1));
ALTER TABLE checklists ADD COLUMN pendiente INTEGER NOT NULL DEFAULT 1 CHECK (pendiente IN (0, 1));
`;

/**
 * Migraciones por versión. La llave es la versión destino.
 * Para cambios futuros agregar `2: \`ALTER TABLE ...\`` y subir SCHEMA_VERSION.
 */
const MIGRATIONS: Record<number, string> = {
  1: SCHEMA_V1,
  2: SCHEMA_V2,
  3: SCHEMA_V3,
  4: SCHEMA_V4,
  5: SCHEMA_V5,
};

// ---------------------------------------------------------------------------
// Conexión
// ---------------------------------------------------------------------------

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Abre la base (una sola vez) y aplica el esquema.
 * Es idempotente: llamadas repetidas regresan la misma conexión.
 */
export function initDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openAndMigrate().catch((error: unknown) => {
      dbPromise = null; // permitir reintento
      throw error;
    });
  }
  return dbPromise;
}

/** Alias para el repositorio: garantiza que la base esté inicializada. */
export const getDb = initDb;

async function openAndMigrate(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);

  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion < SCHEMA_VERSION) {
    await db.withExclusiveTransactionAsync(async (tx) => {
      for (let v = currentVersion + 1; v <= SCHEMA_VERSION; v++) {
        const sql = MIGRATIONS[v];
        if (!sql) throw new Error(`Falta la migración para la versión ${v}`);
        await tx.execAsync(sql);
      }
      await tx.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
    });
  }

  return db;
}

/** Fecha actual en formato `YYYY-MM-DDTHH:mm:ssZ` (UTC, sin milisegundos). */
export function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}
