import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radio, Spacing, Tema } from '@/constants/theme';

type Props = {
  children: ReactNode;
  /** Si se da, la tarjeta se vuelve presionable. */
  onPress?: () => void;
  onLongPress?: () => void;
  /** Franja de color a la izquierda (semáforo). */
  franja?: string;
  /** Borde de color (selección o edición). */
  borde?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

/** Superficie base de contenido. */
export function Tarjeta({ children, onPress, onLongPress, franja, borde, style, accessibilityHint }: Props) {
  const base = [
    styles.tarjeta,
    franja ? { borderLeftWidth: 4, borderLeftColor: franja } : null,
    borde ? { borderWidth: 2, borderColor: borde } : null,
    style,
  ];

  if (!onPress && !onLongPress) return <View style={base}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [...base, pressed && styles.presionada]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    backgroundColor: Tema.superficie,
    borderRadius: Radio.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Tema.borde,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  presionada: { backgroundColor: Tema.presionado },
});
