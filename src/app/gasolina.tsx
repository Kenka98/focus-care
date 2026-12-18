import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  calcularRendimientoKmL,
  eliminarCarga,
  GASOLINERA_POR_DEFECTO,
  guardarCarga,
  obtenerCargas,
  type CargaGasolina,
} from '../../services/carRepository';

import { BottomTabInset, Colors, Palette, Spacing } from '@/constants/theme';

const c = Colors.dark;

// ---------------------------------------------------------------------------
// Formato y parseo (es-MX)
// ---------------------------------------------------------------------------

const fmtNumero = (n: number, decimales = 0) =>
  n.toLocaleString('es-MX', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

const fmtMxn = (n: number) =>
  n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2 });

const fmtFecha = (iso: string) =>
  new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });

/** Odómetro: solo dígitos (ignora separadores de miles). */
const parsearEntero = (texto: string) => {
  const limpio = texto.replace(/\D/g, '');
  return limpio ? Number(limpio) : NaN;
};

/** Litros / pesos: acepta coma o punto decimal. */
const parsearDecimal = (texto: string) => {
  const limpio = texto.replace(',', '.').replace(/[^0-9.]/g, '');
  return limpio ? Number(limpio) : NaN;
};

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------

export default function GasolinaScreen() {
  const [cargas, setCargas] = useState<CargaGasolina[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [odometro, setOdometro] = useState('');
  const [litros, setLitros] = useState('');
  const [total, setTotal] = useState('');
  const [gasolinera, setGasolinera] = useState(GASOLINERA_POR_DEFECTO);
  const [tanqueLleno, setTanqueLleno] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [mensajeOk, setMensajeOk] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setCargas(await obtenerCargas());
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga(e instanceof Error ? e.message : String(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void recargar();
    }, [recargar]),
  );

  const rendimiento = useMemo(() => calcularRendimientoKmL(cargas), [cargas]);
  const ultimoOdometro = cargas[0]?.odometroKm ?? null;

  const litrosNum = parsearDecimal(litros);
  const totalNum = parsearDecimal(total);
  const precioLitro =
    Number.isFinite(litrosNum) && Number.isFinite(totalNum) && litrosNum > 0
      ? totalNum / litrosNum
      : null;

  async function onGuardar() {
    setErrorForm(null);
    setMensajeOk(null);

    const odo = parsearEntero(odometro);
    if (!Number.isFinite(odo)) return setErrorForm('Escribe el kilometraje del odómetro.');
    if (!Number.isFinite(litrosNum) || litrosNum <= 0)
      return setErrorForm('Escribe los litros cargados.');
    if (!Number.isFinite(totalNum) || totalNum <= 0)
      return setErrorForm('Escribe el total pagado en MXN.');
    if (ultimoOdometro !== null && odo <= ultimoOdometro)
      return setErrorForm(
        `El odómetro debe ser mayor al de la última carga (${fmtNumero(ultimoOdometro)} km).`,
      );

    setGuardando(true);
    try {
      await guardarCarga({
        odometroKm: odo,
        litros: litrosNum,
        totalMxn: totalNum,
        gasolinera,
        tanqueLleno,
      });
      setOdometro('');
      setLitros('');
      setTotal('');
      setTanqueLleno(true);
      setMensajeOk('Carga guardada');
      await recargar();
    } catch (e) {
      setErrorForm(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  function onEliminar(carga: CargaGasolina) {
    Alert.alert(
      'Eliminar carga',
      `¿Eliminar la carga del ${fmtFecha(carga.fecha)} (${fmtNumero(carga.odometroKm)} km)?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            void eliminarCarga(carga.id).then(recargar);
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.titulo}>Gasolina</Text>

          {/* Rendimiento */}
          <View style={styles.tarjeta}>
            <Text style={styles.etiqueta}>Rendimiento promedio</Text>
            <View style={styles.filaGrande}>
              <Text style={styles.valorGrande}>
                {rendimiento.promedioKmL !== null ? fmtNumero(rendimiento.promedioKmL, 1) : '—'}
              </Text>
              <Text style={styles.unidadGrande}>km/L</Text>
            </View>
            {rendimiento.promedioKmL === null && (
              <Text style={styles.ayuda}>
                Se calcula entre dos cargas con tanque lleno. Registra al menos dos llenados.
              </Text>
            )}
            <View style={styles.filaStats}>
              <Stat
                etiqueta="Último"
                valor={rendimiento.ultimoKmL !== null ? `${fmtNumero(rendimiento.ultimoKmL, 1)} km/L` : '—'}
              />
              <Stat
                etiqueta="Costo por km"
                valor={rendimiento.mxnPorKm !== null ? fmtMxn(rendimiento.mxnPorKm) : '—'}
              />
              <Stat
                etiqueta="Odómetro"
                valor={ultimoOdometro !== null ? `${fmtNumero(ultimoOdometro)} km` : '—'}
              />
            </View>
          </View>

          {/* Formulario */}
          <View style={styles.tarjeta}>
            <Text style={styles.subtitulo}>Nueva carga</Text>

            <Campo
              etiqueta="Odómetro (km)"
              valor={odometro}
              onChange={setOdometro}
              teclado="number-pad"
              placeholder={ultimoOdometro !== null ? `Mayor a ${fmtNumero(ultimoOdometro)}` : 'Ej. 120500'}
            />
            <View style={styles.filaCampos}>
              <View style={styles.flex}>
                <Campo
                  etiqueta="Litros"
                  valor={litros}
                  onChange={setLitros}
                  teclado="decimal-pad"
                  placeholder="Ej. 38.5"
                />
              </View>
              <View style={styles.flex}>
                <Campo
                  etiqueta="Total (MXN)"
                  valor={total}
                  onChange={setTotal}
                  teclado="decimal-pad"
                  placeholder="Ej. 900"
                />
              </View>
            </View>
            <Text style={styles.ayuda}>
              Precio por litro: {precioLitro !== null ? fmtMxn(precioLitro) : '—'}
            </Text>

            <Campo
              etiqueta="Gasolinera"
              valor={gasolinera}
              onChange={setGasolinera}
              placeholder={GASOLINERA_POR_DEFECTO}
            />

            <Pressable
              style={styles.filaSwitch}
              onPress={() => setTanqueLleno((v) => !v)}
              accessibilityRole="switch"
              accessibilityState={{ checked: tanqueLleno }}>
              <View style={styles.flex}>
                <Text style={styles.textoSwitch}>Tanque lleno</Text>
                <Text style={styles.ayuda}>
                  Apágalo si fue carga parcial. El km/L se calcula entre llenados.
                </Text>
              </View>
              <Switch
                value={tanqueLleno}
                onValueChange={setTanqueLleno}
                trackColor={{ true: Palette.primary, false: c.backgroundSelected }}
                thumbColor={Palette.onPrimary}
              />
            </Pressable>

            {errorForm && <Text style={styles.error}>{errorForm}</Text>}
            {mensajeOk && <Text style={styles.ok}>{mensajeOk}</Text>}

            <Pressable
              onPress={onGuardar}
              disabled={guardando}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.boton,
                (pressed || guardando) && styles.botonPresionado,
              ]}>
              {guardando ? (
                <ActivityIndicator color={Palette.onPrimary} />
              ) : (
                <Text style={styles.botonTexto}>Guardar carga</Text>
              )}
            </Pressable>
          </View>

          {/* Historial */}
          <Text style={styles.subtitulo}>Historial</Text>
          {cargando ? (
            <ActivityIndicator color={Palette.primary} />
          ) : errorCarga ? (
            <Text style={styles.error}>{errorCarga}</Text>
          ) : cargas.length === 0 ? (
            <Text style={styles.ayuda}>Aún no hay cargas registradas.</Text>
          ) : (
            <>
              {cargas.map((carga) => (
                <FilaCarga
                  key={carga.id}
                  carga={carga}
                  kmL={rendimiento.porCarga[carga.id]}
                  onLongPress={() => onEliminar(carga)}
                />
              ))}
              <Text style={styles.ayudaCentro}>Mantén presionada una carga para eliminarla.</Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Componentes
// ---------------------------------------------------------------------------

function Stat({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <Text style={styles.statValor}>{valor}</Text>
    </View>
  );
}

type CampoProps = {
  etiqueta: string;
  valor: string;
  onChange: (texto: string) => void;
  placeholder?: string;
  teclado?: KeyboardTypeOptions;
};

function Campo({ etiqueta, valor, onChange, placeholder, teclado = 'default' }: CampoProps) {
  return (
    <View style={styles.campo}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <TextInput
        value={valor}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.textSecondary}
        keyboardType={teclado}
        style={styles.input}
        selectionColor={Palette.primary}
      />
    </View>
  );
}

type FilaCargaProps = {
  carga: CargaGasolina;
  kmL: number | undefined;
  onLongPress: () => void;
};

function FilaCarga({ carga, kmL, onLongPress }: FilaCargaProps) {
  return (
    <Pressable
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.fila, pressed && styles.filaPresionada]}>
      <View style={styles.filaArriba}>
        <Text style={styles.filaFecha}>{fmtFecha(carga.fecha)}</Text>
        {kmL !== undefined ? (
          <Text style={styles.badgeKmL}>{fmtNumero(kmL, 1)} km/L</Text>
        ) : !carga.tanqueLleno ? (
          <Text style={styles.badgeParcial}>Parcial</Text>
        ) : null}
      </View>
      <Text style={styles.filaTotal}>{fmtMxn(carga.totalMxn)}</Text>
      <Text style={styles.filaDetalle}>
        {fmtNumero(carga.litros, 2)} L
        {carga.precioLitroMxn !== null ? ` · ${fmtMxn(carga.precioLitroMxn)}/L` : ''}
        {` · ${fmtNumero(carga.odometroKm)} km`}
      </Text>
      <Text style={styles.filaGasolinera}>{carga.gasolinera}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Estilos
// ---------------------------------------------------------------------------

const radio = 16;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  flex: { flex: 1 },
  scroll: {
    padding: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.three,
  },
  titulo: { color: c.text, fontSize: 32, fontWeight: '700' },
  subtitulo: { color: c.text, fontSize: 20, fontWeight: '700' },
  etiqueta: { color: c.textSecondary, fontSize: 14, fontWeight: '600' },
  ayuda: { color: c.textSecondary, fontSize: 13, lineHeight: 18 },
  ayudaCentro: { color: c.textSecondary, fontSize: 13, textAlign: 'center' },

  tarjeta: {
    backgroundColor: c.backgroundElement,
    borderRadius: radio,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  filaGrande: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  valorGrande: { color: c.text, fontSize: 56, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unidadGrande: { color: c.textSecondary, fontSize: 22, fontWeight: '600' },
  filaStats: { flexDirection: 'row', gap: Spacing.two },
  stat: {
    flex: 1,
    backgroundColor: c.backgroundSelected,
    borderRadius: 12,
    padding: Spacing.two,
    gap: Spacing.half,
  },
  statValor: { color: c.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },

  campo: { gap: Spacing.one },
  filaCampos: { flexDirection: 'row', gap: Spacing.two },
  input: {
    backgroundColor: Palette.input,
    borderColor: Palette.border,
    borderWidth: 1,
    borderRadius: 12,
    color: c.text,
    fontSize: 22,
    fontWeight: '600',
    minHeight: 56,
    paddingHorizontal: Spacing.three,
  },
  filaSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
  },
  textoSwitch: { color: c.text, fontSize: 18, fontWeight: '600' },

  error: { color: Palette.rojo, fontSize: 15, fontWeight: '600' },
  ok: { color: Palette.verde, fontSize: 15, fontWeight: '600' },

  boton: {
    backgroundColor: Palette.primary,
    borderRadius: 14,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonPresionado: { backgroundColor: Palette.primaryPressed },
  botonTexto: { color: Palette.onPrimary, fontSize: 20, fontWeight: '700' },

  fila: {
    backgroundColor: c.backgroundElement,
    borderRadius: radio,
    padding: Spacing.three,
    gap: Spacing.half,
  },
  filaPresionada: { backgroundColor: c.backgroundSelected },
  filaArriba: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  filaFecha: { color: c.textSecondary, fontSize: 14, fontWeight: '600' },
  filaTotal: { color: c.text, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  filaDetalle: { color: c.text, fontSize: 15, fontVariant: ['tabular-nums'] },
  filaGasolinera: { color: c.textSecondary, fontSize: 13 },
  badgeKmL: {
    color: Palette.onPrimary,
    backgroundColor: Palette.verde,
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    fontSize: 14,
    fontWeight: '700',
  },
  badgeParcial: {
    color: c.textSecondary,
    backgroundColor: c.backgroundSelected,
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    fontSize: 13,
    fontWeight: '600',
  },
});
