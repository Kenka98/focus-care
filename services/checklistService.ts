/**
 * Catálogo de la revisión visual (data/checklist.json) y resumen de resultados.
 * Funciones puras: los checklists se guardan con carRepository.
 */
import checklistJson from '../data/checklist.json';

import type { Checklist, ChecklistItem } from './carRepository';
import { leerGuias, type GuiaVisual } from './guias';
import type { Urgencia } from './triajeService';

export type PuntoChecklist = {
  id: string;
  texto: string;
  ayuda: string;
  urgenciaSiFalla: Urgencia;
  /** Ilustraciones de apoyo (dónde está / cómo se debe ver). */
  guias: GuiaVisual[];
};

export type SeccionChecklist = {
  id: string;
  titulo: string;
  items: PuntoChecklist[];
};

export const CHECKLIST_TITULO: string = checklistJson.titulo;
export const CHECKLIST_RECOMENDACION: string = checklistJson.recomendacion;

export const SECCIONES: SeccionChecklist[] = checklistJson.secciones.map((s) => ({
  id: s.id,
  titulo: s.titulo,
  items: s.items.map((i) => ({
    id: i.id,
    texto: i.texto,
    ayuda: i.ayuda,
    urgenciaSiFalla: i.urgencia_si_falla as Urgencia,
    guias: leerGuias((i as { guias?: unknown }).guias),
  })),
}));

export const PUNTOS: PuntoChecklist[] = SECCIONES.flatMap((s) => s.items);

const PUNTOS_POR_ID = new Map(PUNTOS.map((p) => [p.id, p]));

export function buscarPunto(id: string): PuntoChecklist | undefined {
  return PUNTOS_POR_ID.get(id);
}

export type FallaChecklist = {
  id: string;
  texto: string;
  urgencia: Urgencia;
  nota?: string;
};

export type ResumenChecklist = {
  revisados: number;
  bien: number;
  fallas: FallaChecklist[];
  /** La urgencia más alta entre las fallas; `null` si todo salió bien. */
  peorUrgencia: Urgencia | null;
};

const PESO: Record<Urgencia, number> = { rojo: 0, amarillo: 1, verde: 2 };

export function resumirItems(items: ChecklistItem[]): ResumenChecklist {
  const fallas: FallaChecklist[] = items
    .filter((i) => !i.ok)
    .map((i) => {
      const punto = buscarPunto(i.id);
      return {
        id: i.id,
        texto: punto?.texto ?? i.id,
        urgencia: punto?.urgenciaSiFalla ?? 'amarillo',
        nota: i.nota,
      };
    })
    .sort((a, b) => PESO[a.urgencia] - PESO[b.urgencia]);

  return {
    revisados: items.length,
    bien: items.length - fallas.length,
    fallas,
    peorUrgencia: fallas[0]?.urgencia ?? null,
  };
}

export const resumirChecklist = (c: Checklist) => resumirItems(c.items);
