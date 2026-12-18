/**
 * Sistema de diseño de Focus Care — estilo "tablero de auto".
 *
 * Grafito oscuro + acento ámbar (como las luces del tablero) y semáforo
 * verde/amarillo/rojo para urgencias. Siempre en modo oscuro.
 *
 * Usa `Tema`, `Tipo`, `Radio` y `Spacing` en componentes nuevos.
 * `Colors` y `Palette` se conservan como alias para código existente.
 */
import { Platform, type TextStyle } from 'react-native';

export const Tema = {
  // Superficies (de más profunda a más elevada)
  fondo: '#0E1013',
  superficie: '#171A1F',
  superficieAlta: '#1F232A',
  presionado: '#272C34',
  borde: '#2A2F37',
  input: '#121519',

  // Texto
  texto: '#F2F4F7',
  textoSec: '#9AA3AF',
  textoTer: '#6B7380',

  // Acento ámbar (botones principales, selección, datos destacados)
  acento: '#F5A524',
  acentoPresionado: '#D98E14',
  sobreAcento: '#1A1300',
  acentoSuave: 'rgba(245, 165, 36, 0.14)',

  // Semáforo de urgencia
  verde: '#32D583',
  amarillo: '#FACC15',
  rojo: '#F04438',
  azul: '#4CA8FF',
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radio = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

const numeros: TextStyle = { fontVariant: ['tabular-nums'] };

/** Escala tipográfica. Los números usan cifras tabulares para que no "bailen". */
export const Tipo = {
  /** Número protagonista (odómetro, km/L). */
  display: { fontSize: 52, lineHeight: 58, fontWeight: '800', letterSpacing: -1, ...numeros },
  titulo: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5 },
  subtitulo: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  cuerpoFuerte: { fontSize: 17, lineHeight: 23, fontWeight: '700' },
  cuerpo: { fontSize: 16, lineHeight: 23, fontWeight: '500' },
  detalle: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  /** Rótulo en mayúsculas, como las leyendas de un tablero. */
  etiqueta: { fontSize: 12, lineHeight: 16, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  numero: { fontSize: 22, lineHeight: 28, fontWeight: '800', ...numeros },
} satisfies Record<string, TextStyle>;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;

/** Espacio inferior para que el contenido no quede bajo el botón flotante. */
export const EspacioBotonFlotante = 88;

// ---------------------------------------------------------------------------
// Alias de compatibilidad
// ---------------------------------------------------------------------------

export const Colors = {
  dark: {
    text: Tema.texto,
    background: Tema.fondo,
    backgroundElement: Tema.superficie,
    backgroundSelected: Tema.superficieAlta,
    textSecondary: Tema.textoSec,
  },
} as const;

export const Palette = {
  primary: Tema.acento,
  primaryPressed: Tema.acentoPresionado,
  onPrimary: Tema.sobreAcento,
  verde: Tema.verde,
  amarillo: Tema.amarillo,
  rojo: Tema.rojo,
  border: Tema.borde,
  input: Tema.input,
} as const;
