import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';

import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';

type CampoProps = {
  etiqueta: string;
  valor: string;
  onChange: (texto: string) => void;
  placeholder?: string;
  teclado?: KeyboardTypeOptions;
  multilinea?: boolean;
  /** Unidad a la derecha del campo (km, L, MXN). */
  unidad?: string;
};

/** Campo de texto grande con rótulo arriba. */
export function Campo({
  etiqueta,
  valor,
  onChange,
  placeholder,
  teclado = 'default',
  multilinea = false,
  unidad,
}: CampoProps) {
  return (
    <View style={styles.campo}>
      <Texto variante="etiqueta" tono="sec">
        {etiqueta}
      </Texto>
      <View style={[styles.caja, multilinea && styles.cajaMultilinea]}>
        <TextInput
          value={valor}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={Tema.textoTer}
          keyboardType={teclado}
          multiline={multilinea}
          style={[styles.input, multilinea && styles.inputMultilinea]}
          selectionColor={Tema.acento}
          cursorColor={Tema.acento}
        />
        {unidad ? (
          <Texto variante="cuerpoFuerte" tono="ter">
            {unidad}
          </Texto>
        ) : null}
      </View>
    </View>
  );
}

type InterruptorProps = {
  titulo: string;
  ayuda?: string;
  valor: boolean;
  onChange: (valor: boolean) => void;
};

/** Fila presionable con un Switch a la derecha. */
export function Interruptor({ titulo, ayuda, valor, onChange }: InterruptorProps) {
  return (
    <Pressable
      style={styles.filaSwitch}
      onPress={() => onChange(!valor)}
      accessibilityRole="switch"
      accessibilityState={{ checked: valor }}>
      <View style={styles.flex}>
        <Texto variante="cuerpoFuerte">{titulo}</Texto>
        {ayuda ? (
          <Texto variante="detalle" tono="sec">
            {ayuda}
          </Texto>
        ) : null}
      </View>
      <Switch
        value={valor}
        onValueChange={onChange}
        trackColor={{ true: Tema.acento, false: Tema.borde }}
        thumbColor={valor ? Tema.texto : Tema.textoSec}
      />
    </Pressable>
  );
}

type BotonProps = {
  texto: string;
  onPress: () => void;
  cargando?: boolean;
  variante?: 'primario' | 'secundario' | 'peligro';
};

const VARIANTE = {
  primario: { fondo: Tema.acento, presionado: Tema.acentoPresionado, texto: Tema.sobreAcento, borde: Tema.acento },
  secundario: { fondo: Tema.superficieAlta, presionado: Tema.presionado, texto: Tema.texto, borde: Tema.borde },
  peligro: { fondo: 'transparent', presionado: 'rgba(240,68,56,0.12)', texto: Tema.rojo, borde: Tema.rojo },
} as const;

/** Botón grande (60 px de alto) para uso rápido. */
export function Boton({ texto, onPress, cargando = false, variante = 'primario' }: BotonProps) {
  const v = VARIANTE[variante];
  return (
    <Pressable
      onPress={onPress}
      disabled={cargando}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.boton,
        { backgroundColor: pressed || cargando ? v.presionado : v.fondo, borderColor: v.borde },
      ]}>
      {cargando ? (
        <ActivityIndicator color={v.texto} />
      ) : (
        <Texto variante="subtitulo" color={v.texto}>
          {texto}
        </Texto>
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
      <Texto variante="cuerpoFuerte" color={activo ? Tema.sobreAcento : Tema.texto} style={styles.chipTexto}>
        {texto}
      </Texto>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  campo: { gap: Spacing.one + 2 },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    backgroundColor: Tema.input,
    borderColor: Tema.borde,
    borderWidth: 1,
    borderRadius: Radio.md,
    minHeight: 58,
    paddingHorizontal: Spacing.three,
  },
  cajaMultilinea: { alignItems: 'flex-start', minHeight: 96 },
  input: {
    flex: 1,
    color: Tema.texto,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingVertical: Spacing.two,
  },
  inputMultilinea: {
    fontSize: 16,
    fontWeight: '500',
    paddingTop: Spacing.three,
    textAlignVertical: 'top',
  },
  filaSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
  },
  boton: {
    borderRadius: Radio.md,
    borderWidth: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radio.pill,
    borderWidth: 1,
    borderColor: Tema.borde,
    backgroundColor: Tema.input,
  },
  chipActivo: { backgroundColor: Tema.acento, borderColor: Tema.acento },
  chipPresionado: { backgroundColor: Tema.superficieAlta },
  chipTexto: { fontSize: 15 },
});
