/** Formato y parseo de valores para es-MX (km, L, MXN, fechas). */

export const fmtNumero = (n: number, decimales = 0) =>
  n.toLocaleString('es-MX', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

export const fmtMxn = (n: number) =>
  n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2 });

export const fmtFecha = (iso: string) =>
  new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

export const fmtMesAnio = (iso: string) =>
  new Date(iso).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });

/** Enteros (odómetro): solo dígitos, ignora separadores de miles. */
export const parsearEntero = (texto: string) => {
  const limpio = texto.replace(/\D/g, '');
  return limpio ? Number(limpio) : NaN;
};

/** Decimales (litros, pesos): acepta coma o punto decimal. */
export const parsearDecimal = (texto: string) => {
  const limpio = texto.replace(',', '.').replace(/[^0-9.]/g, '');
  return limpio ? Number(limpio) : NaN;
};

const dosDigitos = (n: number) => String(n).padStart(2, '0');

/** Fecha local como `DD/MM/AAAA`. */
export const fechaCorta = (d: Date = new Date()) =>
  `${dosDigitos(d.getDate())}/${dosDigitos(d.getMonth() + 1)}/${d.getFullYear()}`;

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

/** "3 meses", "1 mes", "12 días", "1 día". */
export function fmtDuracion(dias: number): string {
  const abs = Math.abs(dias);
  if (abs >= 60) {
    const meses = Math.round(abs / 30.44);
    return `${meses} ${meses === 1 ? 'mes' : 'meses'}`;
  }
  return `${abs} ${abs === 1 ? 'día' : 'días'}`;
}
