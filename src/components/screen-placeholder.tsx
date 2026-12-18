import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomTabInset, Colors, Spacing } from '@/constants/theme';

type Props = {
  titulo: string;
  descripcion: string;
};

/** Pantalla provisional mientras se implementa cada pestaña. */
export function ScreenPlaceholder({ titulo, descripcion }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.contenido}>
        <Text style={styles.titulo}>{titulo}</Text>
        <Text style={styles.descripcion}>{descripcion}</Text>
        <Text style={styles.pronto}>Próximamente</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.dark.background },
  contenido: {
    flex: 1,
    padding: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.two,
  },
  titulo: { color: Colors.dark.text, fontSize: 32, fontWeight: '700' },
  descripcion: { color: Colors.dark.textSecondary, fontSize: 16, lineHeight: 22 },
  pronto: {
    marginTop: Spacing.four,
    alignSelf: 'flex-start',
    color: Colors.dark.textSecondary,
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 999,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    overflow: 'hidden',
    fontSize: 14,
    fontWeight: '600',
  },
});
