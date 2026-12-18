import { Pressable, StyleSheet } from 'react-native';

import { Icono } from '@/components/ui/icono';
import { BottomTabInset, Spacing, Tema } from '@/constants/theme';

type Props = {
  onPress: () => void;
  /** Texto para lectores de pantalla (ej. "Registrar carga"). */
  etiqueta: string;
};

/** Botón redondo "+" fijo en la esquina inferior derecha. */
export function BotonFlotante({ onPress, etiqueta }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [styles.boton, pressed && styles.presionado]}>
      <Icono icono={{ sf: 'plus', md: 'add' }} size={32} color={Tema.sobreAcento} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: {
    position: 'absolute',
    right: Spacing.three,
    bottom: BottomTabInset + Spacing.three,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Tema.acento,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  presionado: { backgroundColor: Tema.acentoPresionado },
});
