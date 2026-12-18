import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  eliminarMantenimiento,
  obtenerMantenimientos,
  obtenerOdometroActual,
  type Mantenimiento,
} from '../../services/carRepository';
import {
  calcularEstadoServicios,
  estadoBateria,
  nombreServicio,
  TIPO_OTRO,
  type EstadoServicio,
} from '../../services/mantenimientoService';

import { Barra, Insignia, NIVEL, textoEstado } from '@/components/mantenimiento/estado-ui';
import { FormularioServicio } from '@/components/mantenimiento/formulario-servicio';
import { Boton } from '@/components/ui/form';
import { BottomTabInset, Colors, Palette, Spacing } from '@/constants/theme';
import { fmtDuracion, fmtFecha, fmtMesAnio, fmtMxn, fmtNumero } from '@/utils/formato';

const c = Colors.dark;

export default function MantenimientoScreen() {
  const [historial, setHistorial] = useState<Mantenimiento[]>([]);
  const [odometro, setOdometro] = useState<number | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formAbierto, setFormAbierto] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [tipoInicial, setTipoInicial] = useState<string | null>(null);
  const [registroEditar, setRegistroEditar] = useState<Mantenimiento | null>(null);

  const recargar = useCallback(async () => {
    try {
      const [h, o] = await Promise.all([obtenerMantenimientos(), obtenerOdometroActual()]);
      setHistorial(h);
      setOdometro(o);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void recargar();
    }, [recargar]),
  );

  const estados = useMemo(() => calcularEstadoServicios(historial, odometro), [historial, odometro]);
  const bateria = useMemo(() => estadoBateria(), []);

  const vencidos = estados.filter((e) => e.nivel === 'vencido').length;
  const proximos = estados.filter((e) => e.nivel === 'proximo').length;

  function abrirFormulario(tipo: string | null, registro: Mantenimiento | null = null) {
    setTipoInicial(tipo);
    setRegistroEditar(registro);
    setFormKey((k) => k + 1);
    setFormAbierto(true);
  }

  function onEliminar(m: Mantenimiento) {
    Alert.alert(
      'Eliminar servicio',
      `¿Eliminar "${m.tipo === TIPO_OTRO ? m.descripcion : nombreServicio(m.tipo)}" del ${fmtFecha(m.fecha)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            setFormAbierto(false);
            void eliminarMantenimiento(m.id).then(recargar);
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View>
          <Text style={styles.titulo}>Mantenimiento</Text>
          <Text style={styles.ayuda}>
            {odometro !== null
              ? `Odómetro actual: ${fmtNumero(odometro)} km`
              : 'Sin odómetro todavía: registra una carga o un servicio.'}
          </Text>
        </View>

        <Boton texto="Registrar servicio" onPress={() => abrirFormulario(null)} />

        {cargando ? (
          <ActivityIndicator color={Palette.primary} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : (
          <>
            {/* Alertas */}
            {(vencidos > 0 || proximos > 0) && (
              <View style={styles.filaAlertas}>
                {vencidos > 0 && (
                  <Text style={[styles.alerta, { backgroundColor: Palette.rojo }]}>
                    {vencidos} {vencidos === 1 ? 'vencido' : 'vencidos'}
                  </Text>
                )}
                {proximos > 0 && (
                  <Text style={[styles.alerta, styles.alertaOscura, { backgroundColor: Palette.amarillo }]}>
                    {proximos} {proximos === 1 ? 'próximo' : 'próximos'}
                  </Text>
                )}
              </View>
            )}

            {/* Batería */}
            <View style={styles.tarjeta}>
              <View style={styles.filaArriba}>
                <Text style={styles.subtitulo}>Batería</Text>
                <Insignia nivel={bateria.nivel} />
              </View>
              <Text style={styles.nombre}>
                {bateria.marca} · Grupo {bateria.grupo}
              </Text>
              <Text style={styles.detalle}>
                Instalada en {fmtMesAnio(bateria.fechaInstalacion)}
                {bateria.fechaAproximada ? ' (aprox.)' : ''}
              </Text>
              <Barra
                progreso={bateria.progresoGarantia}
                color={NIVEL[bateria.nivel].color}
              />
              <Text style={styles.detalle}>
                {bateria.diasRestantesGarantia > 0
                  ? `Garantía de reemplazo: quedan ${fmtDuracion(bateria.diasRestantesGarantia)} (vence ${fmtFecha(bateria.garantiaVence)})`
                  : `Garantía vencida desde ${fmtFecha(bateria.garantiaVence)}`}
              </Text>
              <Text style={styles.ayuda}>Guarda el ticket de {bateria.tienda} para hacerla válida.</Text>
            </View>

            {/* Estado por servicio */}
            <Text style={styles.subtitulo}>Servicios</Text>
            {estados.map((e) => (
              <TarjetaServicio key={e.servicio.id} estado={e} onPress={() => abrirFormulario(e.servicio.id)} />
            ))}

            {/* Historial */}
            <Text style={styles.subtitulo}>Historial</Text>
            {historial.length === 0 ? (
              <Text style={styles.ayuda}>Aún no hay servicios registrados.</Text>
            ) : (
              <>
                {historial.map((m) => (
                  <FilaHistorial
                    key={m.id}
                    m={m}
                    onPress={() => abrirFormulario(null, m)}
                    onLongPress={() => onEliminar(m)}
                  />
                ))}
                <Text style={styles.ayudaCentro}>Toca un servicio para editarlo; mantenlo presionado para eliminarlo.</Text>
              </>
            )}
          </>
        )}
      </ScrollView>

      <FormularioServicio
        key={formKey}
        visible={formAbierto}
        tipoInicial={tipoInicial}
        registro={registroEditar}
        odometroActual={odometro}
        onEliminar={onEliminar}
        onCerrar={() => setFormAbierto(false)}
        onGuardado={() => {
          setFormAbierto(false);
          void recargar();
        }}
      />
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Componentes
// ---------------------------------------------------------------------------

function TarjetaServicio({ estado, onPress }: { estado: EstadoServicio; onPress: () => void }) {
  const { servicio, ultimo, nivel, progreso } = estado;
  const intervalo = [
    servicio.intervaloKm ? `${fmtNumero(servicio.intervaloKm)} km` : null,
    servicio.intervaloMeses ? fmtDuracion(Math.round(servicio.intervaloMeses * 30.44)) : null,
  ]
    .filter(Boolean)
    .join(' o ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint="Registrar este servicio"
      style={({ pressed }) => [styles.tarjeta, pressed && styles.presionado]}>
      <View style={styles.filaArriba}>
        <Text style={[styles.nombre, styles.flex]} numberOfLines={2}>
          {servicio.nombre}
        </Text>
        <Insignia nivel={nivel} />
      </View>
      <Text style={[styles.estadoTexto, { color: nivel === 'ok' ? c.text : NIVEL[nivel].color }]}>
        {textoEstado(estado)}
      </Text>
      {progreso !== null && <Barra progreso={progreso} color={NIVEL[nivel].color} />}
      <Text style={styles.detalle}>
        {ultimo
          ? `Último: ${fmtFecha(ultimo.fecha)} · ${fmtNumero(ultimo.odometroKm)} km`
          : 'Nunca registrado'}
        {intervalo ? `\nCada ${intervalo}` : ''}
      </Text>
    </Pressable>
  );
}

function FilaHistorial({
  m,
  onPress,
  onLongPress,
}: {
  m: Mantenimiento;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const titulo = m.tipo === TIPO_OTRO ? (m.descripcion ?? 'Otro servicio') : nombreServicio(m.tipo);
  const extras = [m.costoMxn !== null ? fmtMxn(m.costoMxn) : null, m.taller].filter(Boolean);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityHint="Editar este servicio"
      style={({ pressed }) => [styles.fila, pressed && styles.presionado]}>
      <Text style={styles.detalle}>
        {fmtFecha(m.fecha)} · {fmtNumero(m.odometroKm)} km
      </Text>
      <Text style={styles.nombre}>{titulo}</Text>
      {extras.length > 0 && <Text style={styles.detalle}>{extras.join(' · ')}</Text>}
      {m.notas && <Text style={styles.ayuda}>{m.notas}</Text>}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Estilos
// ---------------------------------------------------------------------------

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
  nombre: { color: c.text, fontSize: 17, fontWeight: '700' },
  detalle: { color: c.textSecondary, fontSize: 14, lineHeight: 20 },
  ayuda: { color: c.textSecondary, fontSize: 13, lineHeight: 18 },
  ayudaCentro: { color: c.textSecondary, fontSize: 13, textAlign: 'center' },
  error: { color: Palette.rojo, fontSize: 15, fontWeight: '600' },
  estadoTexto: { fontSize: 16, fontWeight: '700' },

  filaAlertas: { flexDirection: 'row', gap: Spacing.two },
  alerta: {
    color: Palette.onPrimary,
    fontSize: 15,
    fontWeight: '700',
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
    overflow: 'hidden',
  },
  alertaOscura: { color: '#000000' },

  tarjeta: {
    backgroundColor: c.backgroundElement,
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  presionado: { backgroundColor: c.backgroundSelected },
  filaArriba: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },

  fila: {
    backgroundColor: c.backgroundElement,
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.half,
  },
});
