import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AsistenteSintomas } from '@/components/triaje/asistente-sintomas';
import { CatalogoTestigos } from '@/components/triaje/catalogo-testigos';
import { BottomTabInset, Colors, Palette, Spacing } from '@/constants/theme';

const c = Colors.dark;

type Modo = 'sintomas' | 'testigos';

const MODOS: { id: Modo; texto: string }[] = [
  { id: 'sintomas', texto: 'Ruidos y síntomas' },
  { id: 'testigos', texto: 'Testigos' },
];

export default function TriajeScreen() {
  const [modo, setModo] = useState<Modo>('sintomas');
  const scroll = useRef<ScrollViewInstance>(null);

  const subir = () => scroll.current?.scrollTo({ y: 0, animated: false });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView ref={scroll} contentContainerStyle={styles.scroll}>
        <Text style={styles.titulo}>Triaje</Text>

        <View style={styles.segmento} accessibilityRole="tablist">
          {MODOS.map((m) => {
            const activo = modo === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => {
                  setModo(m.id);
                  subir();
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: activo }}
                style={[styles.segmentoOpcion, activo && styles.segmentoActivo]}>
                <Text style={[styles.segmentoTexto, activo && styles.segmentoTextoActivo]}>
                  {m.texto}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Ambos se mantienen montados para no perder el progreso al cambiar de modo. */}
        <View style={modo === 'sintomas' ? undefined : styles.oculto}>
          <AsistenteSintomas onCambioPaso={subir} />
        </View>
        <View style={modo === 'testigos' ? undefined : styles.oculto}>
          <CatalogoTestigos />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  scroll: {
    padding: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.three,
  },
  titulo: { color: c.text, fontSize: 32, fontWeight: '700' },
  segmento: {
    flexDirection: 'row',
    backgroundColor: c.backgroundElement,
    borderRadius: 14,
    padding: Spacing.one,
    gap: Spacing.one,
  },
  segmentoOpcion: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentoActivo: { backgroundColor: Palette.primary },
  segmentoTexto: { color: c.textSecondary, fontSize: 16, fontWeight: '700' },
  segmentoTextoActivo: { color: Palette.onPrimary },
  oculto: { display: 'none' },
});
