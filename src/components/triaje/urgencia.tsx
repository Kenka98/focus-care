import { StyleSheet, View } from 'react-native';

import type { Urgencia } from '../../../services/triajeService';

import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';

export const URGENCIA: Record<Urgencia, { color: string; texto: string; etiqueta: string }> = {
  rojo: { color: Tema.rojo, texto: '#FFFFFF', etiqueta: 'Detente' },
  amarillo: { color: Tema.amarillo, texto: '#1A1400', etiqueta: 'Revisar pronto' },
  verde: { color: Tema.verde, texto: '#04140B', etiqueta: 'Puede esperar' },
};

export function PildoraUrgencia({ urgencia }: { urgencia: Urgencia }) {
  const u = URGENCIA[urgencia];
  return (
    <View style={[styles.pildora, { backgroundColor: u.color }]}>
      <Texto variante="etiqueta" color={u.texto} style={styles.texto}>
        {u.etiqueta}
      </Texto>
    </View>
  );
}

const styles = StyleSheet.create({
  pildora: {
    borderRadius: Radio.pill,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
  },
  texto: { fontSize: 11, letterSpacing: 0.8 },
});
