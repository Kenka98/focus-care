/**
 * Acceso tipado a los catálogos estáticos de triaje (data/triaje.json)
 * y testigos del tablero (data/testigos.json).
 */
import testigosJson from '../data/testigos.json';
import triajeJson from '../data/triaje.json';

import { leerGuias, type GuiaVisual } from './guias';

export type Urgencia = 'verde' | 'amarillo' | 'rojo';

/** Iconos de expo-symbols: `sf` en iOS, `md` (Material Symbols) en Android. */
export type IconoCatalogo = { sf: string; md: string };

// ---------------------------------------------------------------------------
// Triaje (árbol de decisión)
// ---------------------------------------------------------------------------

export type CategoriaPregunta = 'contexto' | 'sintoma' | 'ubicacion';

export type OpcionTriaje = {
  texto: string;
  siguiente: string;
  icono?: IconoCatalogo;
};

export type NodoPregunta = {
  tipo: 'pregunta';
  categoria: CategoriaPregunta;
  texto: string;
  opciones: OpcionTriaje[];
};

export type CausaProbable = {
  causa: string;
  probabilidad: 'alta' | 'media' | 'baja';
};

export type NodoResultado = {
  tipo: 'resultado';
  titulo: string;
  urgencia: Urgencia;
  causas_probables: CausaProbable[];
  que_hacer: string;
  decirle_al_mecanico: string;
  /** Ilustraciones de apoyo (validadas al leer el nodo). */
  guias: GuiaVisual[];
};

export type NodoTriaje = NodoPregunta | NodoResultado;

const nodos = triajeJson.nodos as unknown as Record<string, NodoTriaje>;

export const TRIAJE_RAIZ: string = triajeJson.raiz;

export const LEYENDA_TRIAJE = triajeJson.leyenda_urgencia as Record<Urgencia, string>;

export function obtenerNodo(id: string): NodoTriaje {
  const nodo = nodos[id];
  if (!nodo) throw new Error(`Nodo de triaje no encontrado: ${id}`);
  return nodo.tipo === 'resultado' ? { ...nodo, guias: leerGuias(nodo.guias) } : nodo;
}

// ---------------------------------------------------------------------------
// Testigos del tablero
// ---------------------------------------------------------------------------

export type ColorTestigo = 'rojo' | 'amarillo' | 'verde' | 'azul';

export type Testigo = {
  id: string;
  /** "testigo" = luz del tablero (por defecto) · "mensaje" = texto en la pantalla central. */
  tipo?: 'testigo' | 'mensaje';
  nombre: string;
  /** Solo mensajes: texto tal como puede aparecer en la pantalla (inglés / español). */
  texto_pantalla?: string;
  color: ColorTestigo;
  icono: IconoCatalogo;
  urgencia: Urgencia;
  explicacion: string;
  que_hacer: string;
};

const ORDEN_URGENCIA: Record<Urgencia, number> = { rojo: 0, amarillo: 1, verde: 2 };

/** Testigos ordenados por urgencia (rojo → amarillo → verde). */
export const TESTIGOS: Testigo[] = (testigosJson.testigos as Testigo[])
  .slice()
  .sort((a, b) => ORDEN_URGENCIA[a.urgencia] - ORDEN_URGENCIA[b.urgencia]);

export const LEYENDA_TESTIGOS = testigosJson.leyenda_urgencia as Record<Urgencia, string>;
