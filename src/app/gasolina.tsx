import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  calcularRendimientoKmL,
  eliminarCarga,
  GASOLINERA_POR_DEFECTO,
  guardarCarga,
  obtenerCargas,
  validarOrdenCarga,
  type CargaGasolina,
} from '../../services/carRepository';

import { Boton, Campo, Interruptor } from '@/components/ui/form';
import { BottomTabInset, Colors, Palette, Spacing } from '@/constants/theme';
import {
  fechaCorta,
  fmtFecha,
  fmtMxn,
  fmtNumero,
  parsearDecimal,
  parsearEntero,
  parsearFechaCorta,
} from '@/utils/formato';

const c = Colors.dark;

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------

export default function GasolinaScreen() {
  const scroll = useRef<ScrollViewInstance>(null);
  const formY = useRef(0);

  const [cargas, setCargas] = useState<CargaGasolina[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [odometro, setOdometro] = useState('');
  const [litros, setLitros] = useState('');
  const [total, setTotal] = useState('');
  const [gasolinera, setGasolinera] = useState(GASOLINERA_POR_DEFECTO);
  const [tanqueLleno, setTanqueLleno] = useState(true);
  const [fecha, setFecha] = useState(fechaCorta());
  /** Carga que se está editando; `null` = capturando una nueva. */
  const [editando, setEditando] = useState<CargaGasolina | null>(null);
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

  function limpiarFormulario() {
    setOdometro('');
    setLitros('');
    setTotal('');
    setGasolinera(GASOLINERA_POR_DEFECTO);
    setTanqueLleno(true);
    setFecha(fechaCorta());
    setEditando(null);
    setErrorForm(null);
  }

  function iniciarEdicion(carga: CargaGasolina) {
    setEditando(carga);
    setOdometro(String(carga.odometroKm));
    setLitros(String(carga.litros));
    setTotal(String(carga.totalMxn));
    setGasolinera(carga.gasolinera);
    setTanqueLleno(carga.tanqueLleno);
    setFecha(fechaCorta(new Date(carga.fecha)));
    setErrorForm(null);
    setMensajeOk(null);
    scroll.current?.scrollTo({ y: formY.current, animated: true });
  }

  /**
   * Fecha a guardar: si no cambió el texto se conserva la original (al editar)
   * o la hora actual (carga nueva de hoy); si cambió, mediodía de ese día.
   */
  function resolverFecha(): string | null | undefined {
    if (editando && fecha === fechaCorta(new Date(editando.fecha))) return editando.fecha;
    if (!editando && fecha === fechaCorta()) return undefined;
    return parsearFechaCorta(fecha);
  }

  async function onGuardar() {
    setErrorForm(null);
    setMensajeOk(null);

    const odo = parsearEntero(odometro);
    if (!Number.isFinite(odo)) return setErrorForm('Escribe el kilometraje del odómetro.');
    if (!Number.isFinite(litrosNum) || litrosNum <= 0)
      return setErrorForm('Escribe los litros cargados.');
    if (!Number.isFinite(totalNum) || totalNum <= 0)
      return setErrorForm('Escribe el total pagado en MXN.');

    const fechaIso = resolverFecha();
    if (fechaIso === null) return setErrorForm('Fecha inválida. Usa el formato DD/MM/AAAA.');

    const errorOrden = validarOrdenCarga(cargas, {
      id: editando?.id,
      fecha: fechaIso ?? new Date().toISOString(),
      odometroKm: odo,
    });
    if (errorOrden) return setErrorForm(errorOrden);

    setGuardando(true);
    try {
      await guardarCarga({
        id: editando?.id,
        fecha: fechaIso,
        odometroKm: odo,
        litros: litrosNum,
        totalMxn: totalNum,
        gasolinera,
        tanqueLleno,
      });
      const editada = editando !== null;
      limpiarFormulario();
      setMensajeOk(editada ? 'Cambios guardados' : 'Carga guardada');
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
            if (editando?.id === carga.id) limpiarFormulario();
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
          ref={scroll}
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
          <View
            style={[styles.tarjeta, editando && styles.tarjetaEditando]}
            onLayout={(e) => {
              formY.current = e.nativeEvent.layout.y;
            }}>
            <Text style={styles.subtitulo}>
              {editando ? `Editar carga del ${fmtFecha(editando.fecha)}` : 'Nueva carga'}
            </Text>

            <Campo
              etiqueta="Odómetro (km)"
              valor={odometro}
              onChange={setOdometro}
              teclado="number-pad"
              placeholder={
                !editando && ultimoOdometro !== null
                  ? `Mayor a ${fmtNumero(ultimoOdometro)}`
                  : 'Ej. 120500'
              }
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

            <View style={styles.filaCampos}>
              <View style={styles.flex}>
                <Campo
                  etiqueta="Gasolinera"
                  valor={gasolinera}
                  onChange={setGasolinera}
                  placeholder={GASOLINERA_POR_DEFECTO}
                />
              </View>
              <View style={styles.campoFecha}>
                <Campo
                  etiqueta="Fecha"
                  valor={fecha}
                  onChange={setFecha}
                  placeholder="DD/MM/AAAA"
                  teclado="numbers-and-punctuation"
                />
              </View>
            </View>

            <Interruptor
              titulo="Tanque lleno"
              ayuda="Apágalo si fue carga parcial. El km/L se calcula entre llenados."
              valor={tanqueLleno}
              onChange={setTanqueLleno}
            />

            {errorForm && <Text style={styles.error}>{errorForm}</Text>}
            {mensajeOk && <Text style={styles.ok}>{mensajeOk}</Text>}

            <Boton
              texto={editando ? 'Guardar cambios' : 'Guardar carga'}
              onPress={onGuardar}
              cargando={guardando}
            />
            {editando && (
              <View style={styles.filaCampos}>
                <View style={styles.flex}>
                  <Boton texto="Cancelar" variante="secundario" onPress={limpiarFormulario} />
                </View>
                <View style={styles.flex}>
                  <Boton
                    texto="Eliminar"
                    variante="secundario"
                    onPress={() => onEliminar(editando)}
                  />
                </View>
              </View>
            )}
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
                  seleccionada={editando?.id === carga.id}
                  onPress={() => iniciarEdicion(carga)}
                  onLongPress={() => onEliminar(carga)}
                />
              ))}
              <Text style={styles.ayudaCentro}>Toca una carga para editarla; mantenla presionada para eliminarla.</Text>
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

type FilaCargaProps = {
  carga: CargaGasolina;
  kmL: number | undefined;
  seleccionada: boolean;
  onPress: () => void;
  onLongPress: () => void;
};

function FilaCarga({ carga, kmL, seleccionada, onPress, onLongPress }: FilaCargaProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityHint="Editar esta carga"
      style={({ pressed }) => [
        styles.fila,
        seleccionada && styles.filaSeleccionada,
        pressed && styles.filaPresionada,
      ]}>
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

  filaCampos: { flexDirection: 'row', gap: Spacing.two },
  campoFecha: { width: 150 },
  tarjetaEditando: { borderWidth: 2, borderColor: Palette.primary },

  error: { color: Palette.rojo, fontSize: 15, fontWeight: '600' },
  ok: { color: Palette.verde, fontSize: 15, fontWeight: '600' },


  fila: {
    backgroundColor: c.backgroundElement,
    borderRadius: radio,
    padding: Spacing.three,
    gap: Spacing.half,
  },
  filaPresionada: { backgroundColor: c.backgroundSelected },
  filaSeleccionada: { borderWidth: 2, borderColor: Palette.primary },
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
