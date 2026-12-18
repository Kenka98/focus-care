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
export const SCHEMA_VERSION = 2;

/** Expresión SQLite que produce la fecha actual en `YYYY-MM-DDTHH:mm:ssZ`. */
const NOW_ISO = "(strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))";

// ---------------------------------------------------------------------------
// Tipos de filas (reflejan las columnas tal cual están en la base)
// ---------------------------------------------------------------------------

export type MantenimientoRow = {
  id: string;
  /** Coincide con `mantenimientos[].id` de data/focus2015.json (ej. "aceite_motor"). */
  tipo: string;
  descripcion: string | null;
  fecha: string;
  odometro_km: number;
  costo_mxn: number | null;
  taller: string | null;
  notas: string | null;
  created_at: string;
  updated_at: string;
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
  gasolinera: string;
  notas: string | null;
  created_at: string;
  updated_at: string;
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
 * Migraciones por versión. La llave es la versión destino.
 * Para cambios futuros agregar `2: \`ALTER TABLE ...\`` y subir SCHEMA_VERSION.
 */
const MIGRATIONS: Record<number, string> = {
  1: SCHEMA_V1,
  2: SCHEMA_V2,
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
