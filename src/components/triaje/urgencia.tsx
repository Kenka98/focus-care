import { StyleSheet, Text, View } from 'react-native';

import type { Urgencia } from '../../../services/triajeService';

import { Palette, Spacing } from '@/constants/theme';

export const URGENCIA: Record<Urgencia, { color: string; texto: string; etiqueta: string }> = {
  rojo: { color: Palette.rojo, texto: '#FFFFFF', etiqueta: 'Detente' },
  amarillo: { color: Palette.amarillo, texto: '#000000', etiqueta: 'Revisar pronto' },
  verde: { color: Palette.verde, texto: '#FFFFFF', etiqueta: 'Puede esperar' },
};

export function PildoraUrgencia({ urgencia }: { urgencia: Urgencia }) {
  const u = URGENCIA[urgencia];
  return (
    <View style={[styles.pildora, { backgroundColor: u.color }]}>
      <Text style={[styles.texto, { color: u.texto }]}>{u.etiqueta}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pildora: {
    borderRadius: 999,
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
  },
  texto: { fontSize: 13, fontWeight: '700' },
});
