/**
 * Formato estándar es-MX para toda la app (mostrar y capturar).
 *
 * Reglas:
 * - Miles con coma y decimales con punto: 120,500 · 38.512
 * - Moneda MXN: signo $ y siempre 2 decimales: $1,234.50
 * - Fechas capturadas como DD/MM/AAAA; mostradas como "18 dic 2026".
 * - Se guarda siempre el valor crudo (número / ISO-8601), nunca el texto formateado.
 *
 * Se implementa a mano (sin Intl) para que el resultado sea idéntico en
 * cualquier teléfono, sin depender del idioma o motor del dispositivo.
 */

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** "1234567" → "1,234,567" (solo dígitos). */
function agruparMiles(digitos: string): string {
  return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ---------------------------------------------------------------------------
// Mostrar
// ---------------------------------------------------------------------------

/** 120500 → "120,500"; (12.345, 1) → "12.3". */
export function fmtNumero(n: number, decimales = 0): string {
  const signo = n < 0 ? '-' : '';
  const [entero, fraccion] = Math.abs(n).toFixed(decimales).split('.');
  return signo + agruparMiles(entero) + (fraccion ? `.${fraccion}` : '');
}

/** 1234.5 → "$1,234.50". */
export function fmtMxn(n: number): string {
  const signo = n < 0 ? '-' : '';
  return `${signo}$${fmtNumero(Math.abs(n), 2)}`;
}

/** ISO → "18 dic 2026". */
export function fmtFecha(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]} ${d.getFullYear()}`;
}

/** ISO → "18 dic 2026, 14:05" (hora local). */
export function fmtFechaHora(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${fmtFecha(iso)}, ${hh}:${mm}`;
}

/** ISO → "noviembre de 2026". */
export function fmtMesAnio(iso: string): string {
  const d = new Date(iso);
  return `${MESES_LARGOS[d.getMonth()]} de ${d.getFullYear()}`;
}

/** "3 meses", "1 mes", "12 días", "1 día". */
export function fmtDuracion(dias: number): string {
  const abs = Math.abs(dias);
  if (abs >= 60) {
    const meses = Math.round(abs / 30.44);
    return `${meses} ${meses === 1 ? 'mes' : 'meses'}`;
  }
  return `${abs} ${abs === 1 ? 'día' : 'días'}`;
}

// ---------------------------------------------------------------------------
// Capturar (formato mientras se escribe)
// ---------------------------------------------------------------------------

/** Texto escrito → entero con miles: "120500" → "120,500". */
export function formatearEntero(texto: string): string {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return digitos ? agruparMiles(digitos) : '';
}

/**
 * Texto escrito → decimal con miles y máximo `decimales` cifras:
 * "1234.567" → "1,234.56" (decimales = 2). Conserva el punto final
 * mientras se escribe ("38." sigue siendo "38.").
 */
export function formatearDecimal(texto: string, decimales: number): string {
  const limpio = texto.replace(/[^0-9.]/g, '');
  const punto = limpio.indexOf('.');
  const enteroCrudo = punto === -1 ? limpio : limpio.slice(0, punto);
  const entero = enteroCrudo.replace(/^0+(?=\d)/, '');
  if (punto === -1 || decimales === 0) return entero ? agruparMiles(entero) : '';
  const fraccion = limpio.slice(punto + 1).replace(/\./g, '').slice(0, decimales);
  return `${agruparMiles(entero || '0')}.${fraccion}`;
}

/** Valor numérico → texto inicial de un campo (para editar un registro). */
export function numeroACampo(n: number | null | undefined, decimales: number): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  if (decimales === 0) return formatearEntero(String(Math.round(n)));
  // Sin ceros de relleno: 38.5 se muestra "38.5", no "38.500".
  const texto = String(Math.round(n * 10 ** decimales) / 10 ** decimales);
  return formatearDecimal(texto, decimales);
}

/**
 * Máscara DD/MM/AAAA que valida mientras se escribe:
 * - Día 01-31 y mes 01-12: se descartan dígitos imposibles (40, 13, 00).
 * - Un primer dígito de día 4-9 (o de mes 2-9) se completa con 0: "5" → "05/".
 * - El año empieza con 1 o 2.
 * La existencia del día en ese mes (31/02) se revisa con `errorFecha`.
 */
export function formatearFecha(texto: string): string {
  let d = '';
  for (const c of texto.replace(/\D/g, '')) {
    if (d.length >= 8) break;
    const n = Number(c);
    const pos = d.length;
    if (pos === 0 && n > 3) {
      d += `0${c}`;
      continue;
    }
    if (pos === 1) {
      const decena = Number(d[0]);
      if ((decena === 3 && n > 1) || (decena === 0 && n === 0)) continue;
    }
    if (pos === 2 && n > 1) {
      d += `0${c}`;
      continue;
    }
    if (pos === 3) {
      const decena = Number(d[2]);
      if ((decena === 1 && n > 2) || (decena === 0 && n === 0)) continue;
    }
    if (pos === 4 && (n < 1 || n > 2)) continue;
    d += c;
  }
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** Mensaje de error para una fecha `DD/MM/AAAA` completa; `null` si es válida o aún está incompleta. */
export function errorFecha(texto: string): string | null {
  if (texto.length < 10) return null;
  const [dia, mes, anio] = texto.split('/').map(Number);
  const d = new Date(anio, mes - 1, dia, 12, 0, 0);
  if (d.getMonth() !== mes - 1 || d.getDate() !== dia) return 'Ese día no existe en ese mes.';
  if (anio < 1990) return 'Revisa el año.';
  if (parsearFechaCorta(texto) === null) return 'La fecha no puede ser futura.';
  return null;
}

// ---------------------------------------------------------------------------
// Leer lo capturado
// ---------------------------------------------------------------------------

/** "120,500" → 120500. `NaN` si está vacío. */
export const parsearEntero = (texto: string) => {
  const limpio = texto.replace(/\D/g, '');
  return limpio ? Number(limpio) : NaN;
};

/** "1,234.50" o "$1,234.50" → 1234.5. Las comas son separadores de miles. `NaN` si está vacío. */
export const parsearDecimal = (texto: string) => {
  const limpio = texto.replace(/[^0-9.]/g, '');
  return limpio && limpio !== '.' ? Number(limpio) : NaN;
};

const dosDigitos = (n: number) => String(n).padStart(2, '0');

/** Fecha local como `DD/MM/AAAA`. */
export const fechaCorta = (d: Date = new Date()) =>
  `${dosDigitos(d.getDate())}/${dosDigitos(d.getMonth() + 1)}/${d.getFullYear()}`;

/** `DD/MM/AAAA` de hoy más `dias` (negativo = pasado). Usa calendario, no horas. */
export function fechaCortaRelativa(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return fechaCorta(d);
}

/**
 * Convierte `DD/MM/AAAA` (también acepta `-` o `.`) a ISO-8601.
 * Usa mediodía local para que la fecha no cambie de día al pasar a UTC.
 * Regresa `null` si la fecha no existe o es futura.
 */
export function parsearFechaCorta(texto: string): string | null {
  const m = texto.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [dia, mes, anio] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(anio, mes - 1, dia, 12, 0, 0);
  const valida = d.getFullYear() === anio && d.getMonth() === mes - 1 && d.getDate() === dia;
  if (!valida || d.getTime() > Date.now() + 24 * 60 * 60 * 1000) return null;
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}
