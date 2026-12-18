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
import { errorFecha, fechaCortaRelativa, formatearDecimal, formatearEntero, formatearFecha } from '@/utils/formato';

type CampoProps = {
  etiqueta: string;
  valor: string;
  onChange: (texto: string) => void;
  placeholder?: string;
  teclado?: KeyboardTypeOptions;
  multilinea?: boolean;
  /** Unidad a la derecha del campo (km, L, MXN). */
  unidad?: string;
  /** Símbolo a la izquierda del valor (ej. "$"). */
  prefijo?: string;
  maxLength?: number;
  /** Oculta el texto (contraseñas). */
  seguro?: boolean;
  /** Para correos y contraseñas: sin mayúsculas ni autocorrección. */
  sinAutocorreccion?: boolean;
  autoComplete?: 'email' | 'password' | 'new-password' | 'off';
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
  prefijo,
  maxLength,
  seguro = false,
  sinAutocorreccion = false,
  autoComplete,
}: CampoProps) {
  return (
    <View style={styles.campo}>
      <Texto variante="etiqueta" tono="sec">
        {etiqueta}
      </Texto>
      <View style={[styles.caja, multilinea && styles.cajaMultilinea]}>
        {prefijo ? (
          <Texto variante="numero" tono="ter">
            {prefijo}
          </Texto>
        ) : null}
        <TextInput
          maxLength={maxLength}
          secureTextEntry={seguro}
          autoCapitalize={sinAutocorreccion ? 'none' : undefined}
          autoCorrect={sinAutocorreccion ? false : undefined}
          autoComplete={autoComplete}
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

// ---------------------------------------------------------------------------
// Campos estándar de captura (formato es-MX mientras se escribe)
// Úsalos SIEMPRE para números, dinero y fechas; no uses `Campo` con teclado numérico.
// ---------------------------------------------------------------------------

type CampoNumeroProps = {
  etiqueta: string;
  /** Texto formateado (ej. "120,500"). Convertir con `parsearEntero` / `parsearDecimal`. */
  valor: string;
  onChange: (texto: string) => void;
  /** 0 = entero (odómetro); 2 = pesos; 3 = litros. */
  decimales?: number;
  unidad?: string;
  prefijo?: string;
  placeholder?: string;
};

/** Número con separador de miles: "120,500" · "38.512". */
export function CampoNumero({
  etiqueta,
  valor,
  onChange,
  decimales = 0,
  unidad,
  prefijo,
  placeholder,
}: CampoNumeroProps) {
  function cambiar(texto: string) {
    // En algunos teclados la tecla decimal es ",": si se acaba de escribir una
    // coma al final, se interpreta como punto decimal (las comas son de miles).
    let entrada = texto;
    if (decimales > 0 && texto.length === valor.length + 1 && texto.endsWith(',') && !valor.includes('.')) {
      entrada = `${valor}.`;
    }
    onChange(decimales > 0 ? formatearDecimal(entrada, decimales) : formatearEntero(entrada));
  }

  return (
    <Campo
      etiqueta={etiqueta}
      valor={valor}
      onChange={cambiar}
      teclado={decimales > 0 ? 'decimal-pad' : 'number-pad'}
      unidad={unidad}
      prefijo={prefijo}
      placeholder={placeholder}
    />
  );
}

type CampoMonedaProps = Omit<CampoNumeroProps, 'decimales' | 'unidad' | 'prefijo'>;

/** Pesos mexicanos: "$1,234.50" (máximo 2 decimales). */
export function CampoMoneda(props: CampoMonedaProps) {
  return <CampoNumero {...props} decimales={2} prefijo="$" unidad="MXN" placeholder={props.placeholder ?? '0.00'} />;
}

type CampoFechaProps = {
  etiqueta?: string;
  /** Texto `DD/MM/AAAA`. Convertir con `parsearFechaCorta`. */
  valor: string;
  onChange: (texto: string) => void;
  /** Muestra atajos "Hoy" y "Ayer". */
  atajos?: boolean;
};

/** Fecha con máscara DD/MM/AAAA (las diagonales se agregan solas). */
export function CampoFecha({ etiqueta = 'Fecha', valor, onChange, atajos = true }: CampoFechaProps) {
  const hoy = fechaCortaRelativa(0);
  const ayer = fechaCortaRelativa(-1);
  const error = errorFecha(valor);
  return (
    <View style={styles.campo}>
      <Campo
        etiqueta={etiqueta}
        valor={valor}
        onChange={(t) => onChange(formatearFecha(t))}
        teclado="number-pad"
        placeholder="DD/MM/AAAA"
        maxLength={10}
      />
      {error && (
        <Texto variante="detalle" tono="rojo">
          {error}
        </Texto>
      )}
      {atajos && (
        <View style={styles.atajos}>
          <Chip texto="Hoy" activo={valor === hoy} onPress={() => onChange(hoy)} />
          <Chip texto="Ayer" activo={valor === ayer} onPress={() => onChange(ayer)} />
        </View>
      )}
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
  atajos: { flexDirection: 'row', gap: Spacing.two },
});
