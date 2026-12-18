/**
 * Guías visuales que los catálogos (checklist.json, triaje.json) pueden
 * referenciar en su campo `guias`. Las ilustraciones se dibujan en
 * src/components/guias/ (sin imágenes con derechos de autor).
 *
 * Ejemplos en JSON:
 *   "guias": [{ "tipo": "cofre", "punto": "bateria" }, { "tipo": "fugas" }]
 */

export const PUNTOS_COFRE = [
  'anticongelante',
  'limpiaparabrisas',
  'aceite_bayoneta',
  'aceite_tapon',
  'liquido_frenos',
  'bateria',
  'fusibles',
  'filtro_aire',
] as const;

export type PuntoCofre = (typeof PUNTOS_COFRE)[number];

export type GuiaVisual =
  | { tipo: 'cofre'; punto?: PuntoCofre }
  | { tipo: 'bayoneta' }
  | { tipo: 'llantas' }
  | { tipo: 'balatas' }
  | { tipo: 'fugas' };

const TIPOS_SIMPLES = ['bayoneta', 'llantas', 'balatas', 'fugas'] as const;

/** Valida el campo `guias` de un JSON; ignora entradas desconocidas. */
export function leerGuias(valor: unknown): GuiaVisual[] {
  if (!Array.isArray(valor)) return [];
  const guias: GuiaVisual[] = [];
  for (const g of valor) {
    if (!g || typeof g !== 'object') continue;
    const { tipo, punto } = g as { tipo?: unknown; punto?: unknown };
    if (tipo === 'cofre') {
      guias.push(
        typeof punto === 'string' && (PUNTOS_COFRE as readonly string[]).includes(punto)
          ? { tipo: 'cofre', punto: punto as PuntoCofre }
          : { tipo: 'cofre' },
      );
    } else if ((TIPOS_SIMPLES as readonly unknown[]).includes(tipo)) {
      guias.push({ tipo: tipo as (typeof TIPOS_SIMPLES)[number] });
    }
  }
  return guias;
}
