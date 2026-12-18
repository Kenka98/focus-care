/**
 * Sincronización offline-first SQLite ↔ Supabase.
 *
 * 1. Subir: filas locales con `pendiente = 1` (nuevas, editadas o borradas)
 *    se envían con `upsert`. En el servidor gana la versión con `updated_at`
 *    más reciente (trigger `focus_care_antes_de_guardar`).
 * 2. Bajar: filas remotas con `synced_at` posterior al cursor guardado. Se
 *    aplican localmente salvo que haya un cambio local pendiente más nuevo.
 *
 * La app siempre lee y escribe en SQLite; esto solo respalda y replica.
 */
import { getDb, nowIso } from '../db/database';
import { guardarAjuste, obtenerAjuste } from './carRepository';
import { supabase } from './supabase';
import {
  aLocal,
  aplicarRemoto,
  aRemoto,
  COLUMNAS_LOCALES,
  TABLAS_SYNC,
  type FilaLocal,
  type FilaRemota,
  type TablaSync,
} from './syncMapeo';

const LOTE_SUBIDA = 200;
const LOTE_BAJADA = 500;
const CLAVE_ULTIMA = 'sync_ultima';
const CLAVE_USUARIO = 'sync_usuario';
const claveCursor = (t: TablaSync) => `sync_cursor_${t}`;

type Db = Awaited<ReturnType<typeof getDb>>;

export type ResultadoSync = { subidos: number; bajados: number; fecha: string };

export type EstadoSync = {
  /** Última sincronización exitosa (ISO) o `null`. */
  ultima: string | null;
  /** Registros locales con cambios por subir. */
  pendientes: number;
};

// ---------------------------------------------------------------------------
// Avisos a la interfaz
// ---------------------------------------------------------------------------

type Oyente = (r: ResultadoSync) => void;
const oyentes = new Set<Oyente>();

/** Recibe un aviso al terminar cada sincronización. Regresa la función para dejar de escuchar. */
export function escucharSincronizacion(cb: Oyente): () => void {
  oyentes.add(cb);
  return () => {
    oyentes.delete(cb);
  };
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export async function estadoSync(): Promise<EstadoSync> {
  const db = await getDb();
  const fila = await db.getFirstAsync<{ n: number }>(
    `SELECT
       (SELECT COUNT(*) FROM mantenimientos WHERE pendiente = 1) +
       (SELECT COUNT(*) FROM cargas_gasolina WHERE pendiente = 1) +
       (SELECT COUNT(*) FROM checklists WHERE pendiente = 1) AS n`,
  );
  return {
    ultima: await obtenerAjuste<string | null>(CLAVE_ULTIMA, null),
    pendientes: fila?.n ?? 0,
  };
}

let enCurso: Promise<ResultadoSync> | null = null;

/** Sube y baja cambios. Si ya hay una sincronización en curso, regresa esa. */
export function sincronizarAhora(): Promise<ResultadoSync> {
  enCurso ??= sincronizar().finally(() => {
    enCurso = null;
  });
  return enCurso;
}

async function sincronizar(): Promise<ResultadoSync> {
  if (!supabase) throw new Error('La nube no está configurada.');
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error('Inicia sesión para sincronizar.');

  const db = await getDb();

  // Cambio de cuenta en este teléfono: se bajan desde cero los datos de la
  // nueva cuenta. Solo se suben los cambios locales aún no sincronizados.
  const usuarioAnterior = await obtenerAjuste<string | null>(CLAVE_USUARIO, null);
  if (usuarioAnterior !== userId) {
    for (const t of TABLAS_SYNC) await guardarAjuste(claveCursor(t), null);
    await guardarAjuste(CLAVE_USUARIO, userId);
  }

  let subidos = 0;
  let bajados = 0;
  for (const tabla of TABLAS_SYNC) {
    subidos += await subir(db, tabla, userId);
    bajados += await bajar(db, tabla);
  }

  const resultado = { subidos, bajados, fecha: nowIso() };
  await guardarAjuste(CLAVE_ULTIMA, resultado.fecha);
  oyentes.forEach((cb) => cb(resultado));
  return resultado;
}

// ---------------------------------------------------------------------------
// Subir
// ---------------------------------------------------------------------------

async function subir(db: Db, tabla: TablaSync, userId: string): Promise<number> {
  const cliente = supabase!;
  const enviados = new Set<string>();
  let total = 0;

  for (;;) {
    const filas = await db.getAllAsync<FilaLocal>(
      `SELECT * FROM ${tabla} WHERE pendiente = 1 ORDER BY updated_at LIMIT ${LOTE_SUBIDA}`,
    );
    // Si una fila se editó mientras se subía, sigue pendiente: se reintenta en
    // la próxima sincronización en lugar de ciclar aquí.
    const nuevas = filas.filter((f) => !enviados.has(String(f.id)));
    if (nuevas.length === 0) break;

    const { error } = await cliente
      .from(tabla)
      .upsert(nuevas.map((f) => aRemoto(tabla, f, userId)), { onConflict: 'id' });
    if (error) throw new Error(`No se pudo subir ${tabla}: ${error.message}`);

    for (const f of nuevas) {
      enviados.add(String(f.id));
      // Solo se limpia si no cambió desde que se leyó.
      await db.runAsync(
        `UPDATE ${tabla} SET pendiente = 0 WHERE id = ? AND updated_at = ?`,
        f.id,
        f.updated_at,
      );
    }
    total += nuevas.length;
  }
  return total;
}

// ---------------------------------------------------------------------------
// Bajar
// ---------------------------------------------------------------------------

async function bajar(db: Db, tabla: TablaSync): Promise<number> {
  const cliente = supabase!;
  const columnas = COLUMNAS_LOCALES[tabla];
  const sql = `INSERT INTO ${tabla} (${columnas.join(', ')}, pendiente)
     VALUES (${columnas.map(() => '?').join(', ')}, 0)
     ON CONFLICT(id) DO UPDATE SET
       ${columnas
         .filter((c) => c !== 'id')
         .map((c) => `${c} = excluded.${c}`)
         .join(', ')},
       pendiente = 0`;

  let cursor = await obtenerAjuste<string | null>(claveCursor(tabla), null);
  let total = 0;

  for (;;) {
    let consulta = cliente.from(tabla).select('*').order('synced_at', { ascending: true }).limit(LOTE_BAJADA);
    if (cursor) consulta = consulta.gt('synced_at', cursor);
    const { data, error } = await consulta;
    if (error) throw new Error(`No se pudo bajar ${tabla}: ${error.message}`);
    const filas = (data ?? []) as FilaRemota[];
    if (filas.length === 0) break;

    await db.withTransactionAsync(async () => {
      for (const remoto of filas) {
        const fila = aLocal(tabla, remoto);
        const local = await db.getFirstAsync<{ pendiente: number; updated_at: string }>(
          `SELECT pendiente, updated_at FROM ${tabla} WHERE id = ?`,
          fila.id,
        );
        if (!aplicarRemoto(local, fila.updated_at as string | null)) continue;
        await db.runAsync(sql, ...columnas.map((c) => fila[c] ?? null));
      }
    });

    // El cursor es el valor exacto del servidor (con microsegundos).
    cursor = String(filas[filas.length - 1].synced_at);
    await guardarAjuste(claveCursor(tabla), cursor);
    total += filas.length;
    if (filas.length < LOTE_BAJADA) break;
  }
  return total;
}
