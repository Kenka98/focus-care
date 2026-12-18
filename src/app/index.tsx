import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  calcularRendimientoKmL,
  obtenerCargas,
  obtenerMantenimientos,
  obtenerOdometroActual,
  type CargaGasolina,
  type Mantenimiento,
} from '../../services/carRepository';
import {
  calcularEstadoServicios,
  estadoBateria,
  VEHICULO,
  type EstadoServicio,
} from '../../services/mantenimientoService';
import { obtenerPreferencias } from '../../services/recordatoriosService';

import { Barra, Insignia, NIVEL, textoEstado } from '@/components/mantenimiento/estado-ui';
import { AjustesRecordatorios } from '@/components/recordatorios/ajustes-recordatorios';
import { Boton } from '@/components/ui/form';
import { Icono } from '@/components/ui/icono';
import { BottomTabInset, Colors, Palette, Spacing } from '@/constants/theme';
import { fmtDuracion, fmtFecha, fmtMxn, fmtNumero } from '@/utils/formato';

const c = Colors.dark;

type EstadoGeneral = { color: string; titulo: string; detalle: string | null };

function estadoGeneral(estados: EstadoServicio[]): EstadoGeneral {
  const cuenta = (n: EstadoServicio['nivel']) => estados.filter((e) => e.nivel === n).length;
  const vencidos = cuenta('vencido');
  const proximos = cuenta('proximo');
  const sinRegistro = cuenta('sin_registro');
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

  const detalle =
    sinRegistro > 0
      ? `${plural(sinRegistro, 'servicio', 'servicios')} sin registro. Captúralos en Mantenimiento.`
      : null;

  if (vencidos > 0)
    return {
      color: Palette.rojo,
      titulo: plural(vencidos, 'servicio vencido', 'servicios vencidos'),
      detalle,
    };
  if (proximos > 0)
    return {
      color: Palette.amarillo,
      titulo: plural(proximos, 'servicio próximo', 'servicios próximos'),
      detalle,
    };
  if (sinRegistro === estados.length)
    return {
      color: c.textSecondary,
      titulo: 'Captura tu historial',
      detalle: 'Registra el último servicio de cada tipo para recibir alertas.',
    };
  return { color: Palette.verde, titulo: 'Todo al corriente', detalle };
}

function gastoDelMes(cargas: CargaGasolina[], hoy = new Date()): number {
  return cargas
    .filter((carga) => {
      const d = new Date(carga.fecha);
      return d.getFullYear() === hoy.getFullYear() && d.getMonth() === hoy.getMonth();
    })
    .reduce((s, carga) => s + carga.totalMxn, 0);
}

export default function ResumenScreen() {
  const [cargas, setCargas] = useState<CargaGasolina[]>([]);
  const [historial, setHistorial] = useState<Mantenimiento[]>([]);
  const [odometro, setOdometro] = useState<number | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recordatoriosActivos, setRecordatoriosActivos] = useState(false);
  const [ajustesAbiertos, setAjustesAbiertos] = useState(false);
  const [ajustesKey, setAjustesKey] = useState(0);

  const recargar = useCallback(async () => {
    try {
      const [cg, h, o, prefs] = await Promise.all([
        obtenerCargas(),
        obtenerMantenimientos(),
        obtenerOdometroActual(),
        obtenerPreferencias(),
      ]);
      setRecordatoriosActivos(prefs.activado);
      setCargas(cg);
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
  const rendimiento = useMemo(() => calcularRendimientoKmL(cargas), [cargas]);
  const bateria = useMemo(() => estadoBateria(), []);

  const general = estadoGeneral(estados);
  // Ya vienen ordenados por urgencia; el primero con registro es el próximo a atender.
  const proximo = estados.find((e) => e.nivel !== 'sin_registro') ?? null;
  const ultimaCarga = cargas[0] ?? null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View>
          <Text style={styles.titulo}>
            {VEHICULO.marca} {VEHICULO.modelo} {VEHICULO.anio}
          </Text>
          <Text style={styles.ayuda}>
            {VEHICULO.version} · 2.0L
          </Text>
        </View>

        {cargando ? (
          <ActivityIndicator color={Palette.primary} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : (
          <>
            {/* Odómetro */}
            <View style={styles.tarjeta}>
              <Text style={styles.etiqueta}>Kilometraje actual</Text>
              {odometro !== null ? (
                <View style={styles.filaGrande}>
                  <Text style={styles.valorGrande}>{fmtNumero(odometro)}</Text>
                  <Text style={styles.unidadGrande}>km</Text>
                </View>
              ) : (
                <Text style={styles.detalle}>
                  Sin registro todavía. Se actualiza solo con cada carga o servicio.
                </Text>
              )}
            </View>

            {/* Estado general */}
            <Pressable
              onPress={() => router.navigate('/mantenimiento')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.tarjeta,
                styles.tarjetaEstado,
                { borderLeftColor: general.color },
                pressed && styles.presionado,
              ]}>
              <View style={styles.filaEstado}>
                <View style={[styles.semaforo, { backgroundColor: general.color }]} />
                <Text style={styles.estadoTitulo}>{general.titulo}</Text>
              </View>
              {general.detalle && <Text style={styles.detalle}>{general.detalle}</Text>}
            </Pressable>

            {/* Próximo servicio */}
            {proximo && (
              <Pressable
                onPress={() => router.navigate('/mantenimiento')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.tarjeta, pressed && styles.presionado]}>
                <Text style={styles.etiqueta}>Próximo servicio</Text>
                <View style={styles.filaArriba}>
                  <Text style={[styles.nombre, styles.flex]}>{proximo.servicio.nombre}</Text>
                  <Insignia nivel={proximo.nivel} />
                </View>
                <Text
                  style={[
                    styles.estadoTexto,
                    { color: proximo.nivel === 'ok' ? c.text : NIVEL[proximo.nivel].color },
                  ]}>
                  {textoEstado(proximo)}
                </Text>
                {proximo.progreso !== null && (
                  <Barra progreso={proximo.progreso} color={NIVEL[proximo.nivel].color} />
                )}
              </Pressable>
            )}

            {/* Gasolina */}
            <Pressable
              onPress={() => router.navigate('/gasolina')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.tarjeta, pressed && styles.presionado]}>
              <Text style={styles.etiqueta}>Gasolina</Text>
              <View style={styles.filaStats}>
                <Stat
                  etiqueta="Último"
                  valor={rendimiento.ultimoKmL !== null ? `${fmtNumero(rendimiento.ultimoKmL, 1)} km/L` : '—'}
                />
                <Stat
                  etiqueta="Promedio"
                  valor={rendimiento.promedioKmL !== null ? `${fmtNumero(rendimiento.promedioKmL, 1)} km/L` : '—'}
                />
                <Stat etiqueta="Este mes" valor={fmtMxn(gastoDelMes(cargas))} />
              </View>
              <Text style={styles.detalle}>
                {ultimaCarga
                  ? `Última carga: ${fmtFecha(ultimaCarga.fecha)} · ${fmtNumero(ultimaCarga.litros, 1)} L · ${ultimaCarga.gasolinera}`
                  : 'Aún no hay cargas registradas.'}
              </Text>
            </Pressable>

            {/* Batería */}
            <Pressable
              onPress={() => router.navigate('/mantenimiento')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.tarjeta, pressed && styles.presionado]}>
              <View style={styles.filaArriba}>
                <Text style={styles.etiqueta}>Batería</Text>
                <Insignia nivel={bateria.nivel} />
              </View>
              <Text style={styles.nombre}>{bateria.marca}</Text>
              <Text style={styles.detalle}>
                {bateria.diasRestantesGarantia > 0
                  ? `Garantía: quedan ${fmtDuracion(bateria.diasRestantesGarantia)}`
                  : 'Garantía vencida'}
              </Text>
            </Pressable>

            {/* Recordatorios */}
            <Pressable
              onPress={() => {
                setAjustesKey((k) => k + 1);
                setAjustesAbiertos(true);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.tarjeta, styles.filaRecordatorios, pressed && styles.presionado]}>
              <Icono
                icono={{ sf: 'bell.fill', md: 'notifications' }}
                color={recordatoriosActivos ? Palette.primary : c.textSecondary}
              />
              <View style={styles.flex}>
                <Text style={styles.nombre}>Recordatorios</Text>
                <Text style={styles.detalle}>
                  {recordatoriosActivos
                    ? 'Activados. Toca para ver los próximos avisos.'
                    : 'Desactivados. Toca para configurarlos.'}
                </Text>
              </View>
              <Icono icono={{ sf: 'chevron.right', md: 'chevron_right' }} size={20} color={c.textSecondary} />
            </Pressable>

            {/* Acciones rápidas */}
            <View style={styles.filaBotones}>
              <View style={styles.flex}>
                <Boton texto="Cargar gasolina" onPress={() => router.navigate('/gasolina')} />
              </View>
              <View style={styles.flex}>
                <Boton
                  texto="Servicio"
                  variante="secundario"
                  onPress={() => router.navigate('/mantenimiento')}
                />
              </View>
            </View>
          </>
        )}
      </ScrollView>

      <AjustesRecordatorios
        key={ajustesKey}
        visible={ajustesAbiertos}
        onCerrar={() => {
          setAjustesAbiertos(false);
          void recargar();
        }}
      />
    </SafeAreaView>
  );
}

function Stat({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <Text style={styles.statValor} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  flex: { flex: 1 },
  scroll: {
    padding: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.three,
  },
  titulo: { color: c.text, fontSize: 32, fontWeight: '700' },
  etiqueta: { color: c.textSecondary, fontSize: 14, fontWeight: '600' },
  nombre: { color: c.text, fontSize: 18, fontWeight: '700' },
  detalle: { color: c.textSecondary, fontSize: 14, lineHeight: 20 },
  ayuda: { color: c.textSecondary, fontSize: 15 },
  error: { color: Palette.rojo, fontSize: 15, fontWeight: '600' },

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

  filaGrande: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  valorGrande: { color: c.text, fontSize: 52, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unidadGrande: { color: c.textSecondary, fontSize: 22, fontWeight: '600' },

  tarjetaEstado: { borderLeftWidth: 6 },
  filaEstado: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  semaforo: { width: 16, height: 16, borderRadius: 8 },
  estadoTitulo: { color: c.text, fontSize: 22, fontWeight: '700', flex: 1 },
  estadoTexto: { fontSize: 16, fontWeight: '700' },

  filaStats: { flexDirection: 'row', gap: Spacing.two },
  stat: {
    flex: 1,
    backgroundColor: c.backgroundSelected,
    borderRadius: 12,
    padding: Spacing.two,
    gap: Spacing.half,
  },
  statValor: { color: c.text, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },

  filaBotones: { flexDirection: 'row', gap: Spacing.two },
  filaRecordatorios: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
});
