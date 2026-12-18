import type { ReactNode, Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Texto } from '@/components/ui/texto';
import { BottomTabInset, EspacioBotonFlotante, Spacing, Tema } from '@/constants/theme';

type Props = {
  titulo: string;
  /** Rótulo pequeño sobre el título (ej. "FORD FOCUS 2015"). */
  antetitulo?: string;
  /** Elemento a la derecha del título (ícono, acción). */
  derecha?: ReactNode;
  children: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
  /** Deja espacio abajo para un BotonFlotante. */
  conBotonFlotante?: boolean;
  /** Elementos fuera del scroll (BotonFlotante, modales). */
  fuera?: ReactNode;
};

/** Estructura común de cada pestaña: área segura, encabezado y scroll. */
export function Pantalla({
  titulo,
  antetitulo = 'Ford Focus 2015',
  derecha,
  children,
  scrollRef,
  conBotonFlotante = false,
  fuera,
}: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: BottomTabInset + Spacing.five + (conBotonFlotante ? EspacioBotonFlotante : 0) },
          ]}>
          <View style={styles.encabezado}>
            <View style={styles.flex}>
              <Texto variante="etiqueta" tono="acento">
                {antetitulo}
              </Texto>
              <Texto variante="titulo">{titulo}</Texto>
            </View>
            {derecha}
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
      {fuera}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Tema.fondo },
  flex: { flex: 1 },
  scroll: { padding: Spacing.three, gap: Spacing.three },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.one,
  },
});
