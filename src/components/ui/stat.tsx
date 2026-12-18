import { StyleSheet, View } from 'react-native';

import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';

type Props = {
  etiqueta: string;
  valor: string;
  unidad?: string;
  /** Color del valor (ej. semáforo). */
  color?: string;
  /** Pie opcional (ej. "▲ 0.4 vs promedio"). */
  pie?: string;
  colorPie?: string;
};

/** Dato numérico con rótulo, para filas de indicadores. */
export function Stat({ etiqueta, valor, unidad, color, pie, colorPie }: Props) {
  return (
    <View style={styles.stat}>
      <Texto variante="etiqueta" tono="sec" numberOfLines={1}>
        {etiqueta}
      </Texto>
      <View style={styles.fila}>
        <Texto variante="numero" color={color} numberOfLines={1} adjustsFontSizeToFit style={styles.valor}>
          {valor}
        </Texto>
        {unidad ? (
          <Texto variante="detalle" tono="sec">
            {unidad}
          </Texto>
        ) : null}
      </View>
      {pie ? (
        <Texto variante="detalle" color={colorPie ?? Tema.textoSec} numberOfLines={1}>
          {pie}
        </Texto>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stat: {
    flex: 1,
    backgroundColor: Tema.superficie,
    borderRadius: Radio.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Tema.borde,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  fila: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.one },
  valor: { flexShrink: 1 },
});
