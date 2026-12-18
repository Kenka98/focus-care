import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';

import { Colors, Palette, Spacing } from '@/constants/theme';

const c = Colors.dark;

type CampoProps = {
  etiqueta: string;
  valor: string;
  onChange: (texto: string) => void;
  placeholder?: string;
  teclado?: KeyboardTypeOptions;
  multilinea?: boolean;
};

/** Campo de texto grande con etiqueta arriba. */
export function Campo({
  etiqueta,
  valor,
  onChange,
  placeholder,
  teclado = 'default',
  multilinea = false,
}: CampoProps) {
  return (
    <View style={styles.campo}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <TextInput
        value={valor}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.textSecondary}
        keyboardType={teclado}
        multiline={multilinea}
        style={[styles.input, multilinea && styles.inputMultilinea]}
        selectionColor={Palette.primary}
      />
    </View>
  );
}

type InterruptorProps = {
  titulo: string;
  ayuda?: string;
  valor: boolean;
  onChange: (valor: boolean) => void;
};

/** Fila completa presionable con un Switch a la derecha. */
export function Interruptor({ titulo, ayuda, valor, onChange }: InterruptorProps) {
  return (
    <Pressable
      style={styles.filaSwitch}
      onPress={() => onChange(!valor)}
      accessibilityRole="switch"
      accessibilityState={{ checked: valor }}>
      <View style={styles.flex}>
        <Text style={styles.textoSwitch}>{titulo}</Text>
        {ayuda ? <Text style={styles.ayuda}>{ayuda}</Text> : null}
      </View>
      <Switch
        value={valor}
        onValueChange={onChange}
        trackColor={{ true: Palette.primary, false: c.backgroundSelected }}
        thumbColor={Palette.onPrimary}
      />
    </Pressable>
  );
}

type BotonProps = {
  texto: string;
  onPress: () => void;
  cargando?: boolean;
  variante?: 'primario' | 'secundario';
};

/** Botón grande (60 px de alto) para uso rápido. */
export function Boton({ texto, onPress, cargando = false, variante = 'primario' }: BotonProps) {
  const primario = variante === 'primario';
  return (
    <Pressable
      onPress={onPress}
      disabled={cargando}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.boton,
        primario ? styles.botonPrimario : styles.botonSecundario,
        (pressed || cargando) &&
          (primario ? styles.botonPrimarioPresionado : styles.botonSecundarioPresionado),
      ]}>
      {cargando ? (
        <ActivityIndicator color={primario ? Palette.onPrimary : c.text} />
      ) : (
        <Text style={[styles.botonTexto, !primario && styles.botonTextoSecundario]}>{texto}</Text>
      )}
    </Pressable>
  );
}

type ChipProps = {
  texto: string;
  activo: boolean;
  onPress: () => void;
};

/** Opción seleccionable tipo píldora. */
export function Chip({ texto, activo, onPress }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      style={({ pressed }) => [
        styles.chip,
        activo && styles.chipActivo,
        pressed && !activo && styles.chipPresionado,
      ]}>
      <Text style={[styles.chipTexto, activo && styles.chipTextoActivo]}>{texto}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  campo: { gap: Spacing.one },
  etiqueta: { color: c.textSecondary, fontSize: 14, fontWeight: '600' },
  ayuda: { color: c.textSecondary, fontSize: 13, lineHeight: 18 },
  input: {
    backgroundColor: Palette.input,
    borderColor: Palette.border,
    borderWidth: 1,
    borderRadius: 12,
    color: c.text,
    fontSize: 20,
    fontWeight: '600',
    minHeight: 56,
    paddingHorizontal: Spacing.three,
  },
  inputMultilinea: {
    minHeight: 88,
    paddingTop: Spacing.three,
    fontSize: 16,
    fontWeight: '500',
    textAlignVertical: 'top',
  },
  filaSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
  },
  textoSwitch: { color: c.text, fontSize: 18, fontWeight: '600' },
  boton: {
    borderRadius: 14,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  botonPrimario: { backgroundColor: Palette.primary },
  botonPrimarioPresionado: { backgroundColor: Palette.primaryPressed },
  botonSecundario: { backgroundColor: c.backgroundSelected },
  botonSecundarioPresionado: { backgroundColor: Palette.border },
  botonTexto: { color: Palette.onPrimary, fontSize: 20, fontWeight: '700' },
  botonTextoSecundario: { color: c.text },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.input,
  },
  chipActivo: { backgroundColor: Palette.primary, borderColor: Palette.primary },
  chipPresionado: { backgroundColor: c.backgroundSelected },
  chipTexto: { color: c.text, fontSize: 15, fontWeight: '600' },
  chipTextoActivo: { color: Palette.onPrimary },
});
