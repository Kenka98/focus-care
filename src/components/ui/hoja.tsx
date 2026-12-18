import type { ReactNode, Ref } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Icono } from '@/components/ui/icono';
import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';

type Props = {
  visible: boolean;
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
};

/** Ventana modal a pantalla completa para formularios y flujos. */
export function Hoja({ visible, titulo, onCerrar, children, scrollRef }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCerrar}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.encabezado}>
            <Texto variante="subtitulo" style={styles.flex} numberOfLines={1}>
              {titulo}
            </Texto>
            <Pressable
              onPress={onCerrar}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              hitSlop={10}
              style={({ pressed }) => [styles.cerrar, pressed && styles.cerrarPresionado]}>
              <Icono icono={{ sf: 'xmark', md: 'close' }} size={22} color={Tema.texto} />
            </Pressable>
          </View>
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView
              ref={scrollRef}
              contentContainerStyle={styles.scroll}
              keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Tema.fondo },
  flex: { flex: 1 },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Tema.borde,
  },
  cerrar: {
    width: 44,
    height: 44,
    borderRadius: Radio.pill,
    backgroundColor: Tema.superficieAlta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cerrarPresionado: { backgroundColor: Tema.presionado },
  scroll: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.six },
});
