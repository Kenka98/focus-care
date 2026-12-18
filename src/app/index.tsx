import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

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
  nombreServicio,
  VEHICULO,
  type EstadoServicio,
} from '../../services/mantenimientoService';
import { obtenerUsuario } from '../../services/authService';
import { obtenerPreferencias } from '../../services/recordatoriosService';
import { supabaseConfigurado } from '../../services/supabase';

import { Insignia, NIVEL, textoEstado } from '@/components/mantenimiento/estado-ui';
import { CuentaRespaldo } from '@/components/cuenta/cuenta-respaldo';
import { AjustesRecordatorios } from '@/components/recordatorios/ajustes-recordatorios';
import { Icono } from '@/components/ui/icono';
import { Medidor } from '@/components/ui/medidor';
import { Pantalla } from '@/components/ui/pantalla';
import { Stat } from '@/components/ui/stat';
import { Tarjeta } from '@/components/ui/tarjeta';
import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';
import { useRecargarAlSincronizar } from '@/hooks/use-sincronizacion';
import { fmtDuracion, fmtMxn, fmtNumero } from '@/utils/formato';

type EstadoGeneral = { color: string; titulo: string; detalle: string | null };

function estadoGeneral(estados: EstadoServicio[]): EstadoGeneral {
  const cuenta = (n: EstadoServicio['nivel']) => estados.filter((e) => e.nivel === n).length;
  const vencidos = cuenta('vencido');
  const proximos = cuenta('proximo');
  const sinRegistro = cuenta('sin_registro');
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

  const detalle =
    sinRegistro > 0 && sinRegistro < estados.length
      ? `${plural(sinRegistro, 'servicio', 'servicios')} sin registro`
      : null;

  if (vencidos > 0)
    return { color: Tema.rojo, titulo: plural(vencidos, 'servicio vencido', 'servicios vencidos'), detalle };
  if (proximos > 0)
    return { color: Tema.amarillo, titulo: plural(proximos, 'servicio próximo', 'servicios próximos'), detalle };
  if (sinRegistro === estados.length)
    return {
      color: Tema.textoTer,
      titulo: 'Captura tu historial',
      detalle: 'Registra el último servicio de cada tipo para recibir alertas.',
    };
  return { color: Tema.verde, titulo: 'Todo al corriente', detalle };
}

function esDelMes(iso: string, hoy = new Date()): boolean {
  const d = new Date(iso);
  return d.getFullYear() === hoy.getFullYear() && d.getMonth() === hoy.getMonth();
}

function gastoDelMes(cargas: CargaGasolina[]): number {
  return cargas.filter((c) => esDelMes(c.fecha)).reduce((s, c) => s + c.totalMxn, 0);
}

/** Servicios, carwash y reparaciones con costo registrado este mes. */
function gastoServiciosDelMes(historial: Mantenimiento[]): number {
  return historial.filter((m) => esDelMes(m.fecha)).reduce((s, m) => s + (m.costoMxn ?? 0), 0);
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
  const [enNube, setEnNube] = useState(false);
  const [cuentaAbierta, setCuentaAbierta] = useState(false);
  const [cuentaKey, setCuentaKey] = useState(0);

  const recargar = useCallback(async () => {
    try {
      const [cg, h, o, prefs, usuario] = await Promise.all([
        obtenerCargas(),
        obtenerMantenimientos(),
        obtenerOdometroActual(),
        obtenerPreferencias(),
        obtenerUsuario().catch(() => null),
      ]);
      setRecordatoriosActivos(prefs.activado);
      setEnNube(usuario !== null);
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
  useRecargarAlSincronizar(recargar);

  const estados = useMemo(() => calcularEstadoServicios(historial, odometro), [historial, odometro]);
  const rendimiento = useMemo(() => calcularRendimientoKmL(cargas), [cargas]);
  const bateria = useMemo(() => estadoBateria(), []);

  const general = estadoGeneral(estados);
  const gastoGasolina = gastoDelMes(cargas);
  const gastoServicios = gastoServiciosDelMes(historial);
  // Ya vienen ordenados por urgencia; el primero con registro es el próximo a atender.
  const proximo = estados.find((e) => e.nivel !== 'sin_registro') ?? null;

  const tendencia =
    rendimiento.ultimoKmL !== null && rendimiento.promedioKmL !== null && rendimiento.tramos.length > 1
      ? rendimiento.ultimoKmL - rendimiento.promedioKmL
      : null;

  const abrirAjustes = () => {
    setAjustesKey((k) => k + 1);
    setAjustesAbiertos(true);
  };

  return (
    <Pantalla
      titulo="Resumen"
      antetitulo={`${VEHICULO.marca} ${VEHICULO.modelo} ${VEHICULO.anio} · SE 2.0L`}
      derecha={
        <View style={styles.acciones}>
          {supabaseConfigurado && (
            <Pressable
              onPress={() => {
                setCuentaKey((k) => k + 1);
                setCuentaAbierta(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={enNube ? 'Cuenta y respaldo: activo' : 'Cuenta y respaldo'}
              style={({ pressed }) => [styles.campana, pressed && styles.campanaPresionada]}>
              <Icono
                icono={enNube ? { sf: 'icloud.fill', md: 'cloud_done' } : { sf: 'icloud.slash', md: 'cloud_off' }}
                size={24}
                color={enNube ? Tema.acento : Tema.textoSec}
              />
            </Pressable>
          )}
        <Pressable
          onPress={abrirAjustes}
          accessibilityRole="button"
          accessibilityLabel={recordatoriosActivos ? 'Recordatorios activados' : 'Configurar recordatorios'}
          style={({ pressed }) => [styles.campana, pressed && styles.campanaPresionada]}>
          <Icono
            icono={
              recordatoriosActivos
                ? { sf: 'bell.fill', md: 'notifications_active' }
                : { sf: 'bell.slash', md: 'notifications_off' }
            }
            size={24}
            color={recordatoriosActivos ? Tema.acento : Tema.textoSec}
          />
        </Pressable>
        </View>
      }
      fuera={
        <>
          <AjustesRecordatorios
            key={ajustesKey}
            visible={ajustesAbiertos}
            onCerrar={() => {
              setAjustesAbiertos(false);
              void recargar();
            }}
          />
          <CuentaRespaldo
            key={`cuenta-${cuentaKey}`}
            visible={cuentaAbierta}
            onCerrar={() => {
              setCuentaAbierta(false);
              void recargar();
            }}
          />
        </>
      }>
      {cargando ? (
        <ActivityIndicator color={Tema.acento} />
      ) : error ? (
        <Texto tono="rojo">{error}</Texto>
      ) : (
        <>
          {/* Tablero principal: odómetro + avance al próximo servicio */}
          <Tarjeta onPress={() => router.navigate('/mantenimiento')} style={styles.tablero}>
            <Medidor
              tamano={250}
              progreso={proximo?.progreso ?? null}
              color={proximo ? NIVEL[proximo.nivel].color : Tema.acento}
              zonaRoja>
              <Texto variante="etiqueta" tono="sec">
                Odómetro
              </Texto>
              <Texto variante="display" adjustsFontSizeToFit numberOfLines={1} style={styles.odometro}>
                {odometro !== null ? fmtNumero(odometro) : '—'}
              </Texto>
              <Texto variante="cuerpoFuerte" tono="ter">
                km
              </Texto>
            </Medidor>

            {proximo ? (
              <View style={styles.proximo}>
                <View style={styles.filaCentro}>
                  <Texto variante="etiqueta" tono="sec">
                    Próximo · {nombreServicio(proximo.servicio.id, true)}
                  </Texto>
                  <Insignia nivel={proximo.nivel} />
                </View>
                <Texto
                  variante="subtitulo"
                  color={proximo.nivel === 'ok' ? Tema.texto : NIVEL[proximo.nivel].color}
                  style={styles.centrado}>
                  {textoEstado(proximo)}
                </Texto>
              </View>
            ) : (
              <Texto variante="detalle" tono="sec" style={styles.centrado}>
                {odometro === null
                  ? 'Registra una carga o un servicio para empezar.'
                  : 'Registra tus servicios para ver cuál sigue.'}
              </Texto>
            )}
          </Tarjeta>

          {/* Semáforo general */}
          <Tarjeta franja={general.color} onPress={() => router.navigate('/mantenimiento')}>
            <View style={styles.fila}>
              <View style={[styles.luz, { backgroundColor: general.color, shadowColor: general.color }]} />
              <Texto variante="subtitulo" style={styles.flex}>
                {general.titulo}
              </Texto>
              <Icono icono={{ sf: 'chevron.right', md: 'chevron_right' }} size={20} color={Tema.textoTer} />
            </View>
            {general.detalle && (
              <Texto variante="detalle" tono="sec">
                {general.detalle}
              </Texto>
            )}
          </Tarjeta>

          {/* Gasolina */}
          <Pressable
            onPress={() => router.navigate('/gasolina')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.filaStats, pressed && styles.atenuado]}>
            <Stat
              etiqueta="Rendimiento"
              valor={rendimiento.ultimoKmL !== null ? fmtNumero(rendimiento.ultimoKmL, 1) : '—'}
              unidad="km/L"
              color={Tema.acento}
              pie={
                tendencia !== null
                  ? `${tendencia >= 0 ? '▲' : '▼'} ${fmtNumero(Math.abs(tendencia), 1)} vs promedio`
                  : 'Última carga'
              }
              colorPie={tendencia === null ? undefined : tendencia >= 0 ? Tema.verde : Tema.rojo}
            />
            <Stat
              etiqueta="Gasolina este mes"
              valor={fmtMxn(gastoGasolina)}
              pie={rendimiento.mxnPorKm !== null ? `${fmtMxn(rendimiento.mxnPorKm)} por km` : undefined}
            />
          </Pressable>

          {gastoServicios > 0 && (
            <View style={styles.totalMes}>
              <Texto variante="etiqueta" tono="sec">
                Gasto total del mes
              </Texto>
              <Texto variante="cuerpoFuerte" tono="acento">
                {fmtMxn(gastoGasolina + gastoServicios)}
              </Texto>
              <Texto variante="detalle" tono="ter" style={styles.flex} numberOfLines={1}>
                gasolina + servicios y carwash
              </Texto>
            </View>
          )}

          {/* Batería */}
          <Tarjeta onPress={() => router.navigate('/mantenimiento')}>
            <View style={styles.fila}>
              <View style={styles.iconoCaja}>
                <Icono
                  icono={{ sf: 'minus.plus.batteryblock.fill', md: 'battery_charging_full' }}
                  size={24}
                  color={Tema.acento}
                />
              </View>
              <View style={styles.flex}>
                <Texto variante="cuerpoFuerte">{bateria.marca}</Texto>
                <Texto variante="detalle" tono="sec">
                  {bateria.diasRestantesGarantia > 0
                    ? `Garantía: quedan ${fmtDuracion(bateria.diasRestantesGarantia)}`
                    : 'Garantía vencida'}
                </Texto>
              </View>
              <Insignia nivel={bateria.nivel} />
            </View>
          </Tarjeta>

          {/* Accesos rápidos */}
          <View style={styles.filaStats}>
            <Acceso
              icono={{ sf: 'fuelpump.fill', md: 'local_gas_station' }}
              texto="Cargar gasolina"
              ruta="/gasolina"
            />
            <Acceso
              icono={{ sf: 'wrench.and.screwdriver.fill', md: 'build' }}
              texto="Registrar servicio"
              ruta="/mantenimiento"
            />
          </View>
        </>
      )}
    </Pantalla>
  );
}

function Acceso({ icono, texto, ruta }: { icono: { sf: string; md: string }; texto: string; ruta: Href }) {
  return (
    <Pressable
      onPress={() => router.navigate(ruta)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.acceso, pressed && styles.accesoPresionado]}>
      <Icono icono={icono} size={28} color={Tema.sobreAcento} />
      <Texto variante="cuerpoFuerte" color={Tema.sobreAcento}>
        {texto}
      </Texto>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  filaCentro: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  filaStats: { flexDirection: 'row', gap: Spacing.two + 4 },
  centrado: { textAlign: 'center' },
  atenuado: { opacity: 0.8 },
  totalMes: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
    paddingHorizontal: Spacing.one,
    marginTop: -Spacing.one,
  },

  tablero: { alignItems: 'center', paddingVertical: Spacing.four, gap: Spacing.three },
  odometro: { maxWidth: 170 },
  proximo: { gap: Spacing.two, alignSelf: 'stretch' },

  luz: {
    width: 14,
    height: 14,
    borderRadius: 7,
    shadowOpacity: 0.9,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  iconoCaja: {
    width: 44,
    height: 44,
    borderRadius: Radio.md,
    backgroundColor: Tema.acentoSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campana: {
    width: 48,
    height: 48,
    borderRadius: Radio.pill,
    backgroundColor: Tema.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Tema.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campanaPresionada: { backgroundColor: Tema.presionado },
  acciones: { flexDirection: 'row', gap: Spacing.two },

  acceso: {
    flex: 1,
    minHeight: 92,
    borderRadius: Radio.lg,
    backgroundColor: Tema.acento,
    padding: Spacing.three,
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  accesoPresionado: { backgroundColor: Tema.acentoPresionado },
});
