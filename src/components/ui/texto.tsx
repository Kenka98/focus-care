import { Text, type TextProps } from 'react-native';

import { Tema, Tipo } from '@/constants/theme';

type Variante = keyof typeof Tipo;
type Tono = 'normal' | 'sec' | 'ter' | 'acento' | 'verde' | 'amarillo' | 'rojo';

const TONO: Record<Tono, string> = {
  normal: Tema.texto,
  sec: Tema.textoSec,
  ter: Tema.textoTer,
  acento: Tema.acento,
  verde: Tema.verde,
  amarillo: Tema.amarillo,
  rojo: Tema.rojo,
};

export type TextoProps = TextProps & {
  variante?: Variante;
  tono?: Tono;
  /** Color explícito; tiene prioridad sobre `tono`. */
  color?: string;
};

/** Texto con la escala tipográfica del sistema de diseño. */
export function Texto({ variante = 'cuerpo', tono = 'normal', color, style, ...rest }: TextoProps) {
  return <Text style={[Tipo[variante], { color: color ?? TONO[tono] }, style]} {...rest} />;
}
