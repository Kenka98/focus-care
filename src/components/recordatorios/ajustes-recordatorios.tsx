import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import {
  enviarPrueba,
  estadoPermiso,
  guardarPreferencias,
  obtenerPreferencias,
  sincronizarRecordatorios,
  solicitarPermiso,
  type EstadoPermiso,
  type PreferenciasRecordatorios,
  type RecordatorioPlaneado,
} from '../../../services/recordatoriosService';

import { Boton, Chip, Interruptor } from '@/components/ui/form';
import { Colors, Palette, Spacing } from '@/constants/theme';
import { fmtFecha } from '@/utils/formato';

const c = Colors.dark;

const DIAS = [
  { id: 1, texto: 'Dom' },
  { id: 2, texto: 'Lun' },
  { id: 3, texto: 'Mar' },
  { id: 4, texto: 'Mié' },
  { id: 5, texto: 'Jue' },
  { id: 6, texto: 'Vie' },
  { id: 7, texto: 'Sáb' },
];
const HORAS = [8, 9, 13, 19];
const fmtHora = (h: number) => `${h}:00`;

type Props = {
  visible: boolean;
  onCerrar: () => void;
};

/**
 * Ajustes de recordatorios. El padre cambia la `key` al abrirlo para
 * recargar preferencias y permisos.
 */
export function AjustesRecordatorios({ visible, onCerrar }: Props) {
  const [prefs, setPrefs] = useState<PreferenciasRecordatorios | null>(null);
  const [permiso, setPermiso] = useState<EstadoPermiso>('sin_preguntar');
  const [plan, setPlan] = useState<RecordatorioPlaneado[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    Promise.all([obtenerPreferencias(), estadoPermiso(), sincronizarRecordatorios()])
      .then(([p, perm, pl]) => {
        if (!vigente) return;
        setPrefs(p);
        setPermiso(perm);
        setPlan(pl);
      })
      .catch((e: unknown) => setMensaje(e instanceof Error ? e.message : String(e)));
    return () => {
      vigente = false;
    };
  }, []);

  async function aplicar(cambios: Partial<PreferenciasRecordatorios>) {
    if (!prefs) return;
    setMensaje(null);
    setOcupado(true);
    try {
      let nuevas = { ...prefs, ...cambios };
      if (cambios.activado) {
        const ok = await solicitarPermiso();
        setPermiso(ok ? 'concedido' : await estadoPermiso());
        if (!ok) {
          nuevas = { ...nuevas, activado: false };
          setMensaje('Sin permiso de notificaciones no se pueden programar recordatorios.');
        }
      }
      await guardarPreferencias(nuevas);
      setPrefs(nuevas);
      setPlan(await sincronizarRecordatorios());
    } catch (e) {
      setMensaje(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  async function probar() {
    setMensaje(null);
    if (!(await solicitarPermiso())) {
      setPermiso(await estadoPermiso());
      return setMensaje('Primero permite las notificaciones.');
    }
    await enviarPrueba();
    setMensaje('Listo: la notificación de prueba llega en 5 segundos. Puedes salir de la app.');
  }

  const proximos = plan
    .filter((r): r is Extract<RecordatorioPlaneado, { tipo: 'fecha' }> => r.tipo === 'fecha')
    .sort((a, b) => a.fecha.getTime() - b.fecha.getTime())
    .slice(0, 5);
  const semanal = plan.find((r) => r.tipo === 'semanal');

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCerrar}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={styles.titulo}>Recordatorios</Text>
            <Text style={styles.ayuda}>
              Avisos en tu teléfono cuando se acerque un servicio, la garantía de la batería esté por
              vencer y para tu checklist semanal. Todo se calcula en el teléfono, sin internet.
            </Text>

            {!prefs ? (
              <ActivityIndicator color={Palette.primary} />
            ) : (
              <>
                <View style={styles.tarjeta}>
                  <Interruptor
                    titulo="Activar recordatorios"
                    valor={prefs.activado}
                    onChange={(v) => void aplicar({ activado: v })}
                  />
                  {permiso === 'denegado' && (
                    <View style={styles.aviso}>
                      <Text style={styles.avisoTexto}>
                        Las notificaciones están bloqueadas para esta app en tu teléfono.
                      </Text>
                      <Boton
                        texto="Abrir ajustes del teléfono"
                        variante="secundario"
                        onPress={() => void Linking.openSettings()}
                      />
                    </View>
                  )}
                </View>

                {prefs.activado && (
                  <>
                    <View style={styles.tarjeta}>
                      <Interruptor
                        titulo="Servicios de mantenimiento"
                        ayuda="Una semana antes y el día que toca. Para los km usa tu ritmo de manejo según tus cargas."
                        valor={prefs.servicios}
                        onChange={(v) => void aplicar({ servicios: v })}
                      />
                      <Interruptor
                        titulo="Garantía de la batería"
                        ayuda="30 días antes de que venza."
                        valor={prefs.bateria}
                        onChange={(v) => void aplicar({ bateria: v })}
                      />
                      <Interruptor
                        titulo="Checklist semanal"
                        valor={prefs.checklistSemanal}
                        onChange={(v) => void aplicar({ checklistSemanal: v })}
                      />
                      {prefs.checklistSemanal && (
                        <View style={styles.chips}>
                          {DIAS.map((d) => (
                            <Chip
                              key={d.id}
                              texto={d.texto}
                              activo={prefs.checklistDia === d.id}
                              onPress={() => void aplicar({ checklistDia: d.id })}
                            />
                          ))}
                        </View>
                      )}
                    </View>

                    <View style={styles.tarjeta}>
                      <Text style={styles.etiqueta}>Hora de los avisos</Text>
                      <View style={styles.chips}>
                        {HORAS.map((h) => (
                          <Chip
                            key={h}
                            texto={fmtHora(h)}
                            activo={prefs.hora === h}
                            onPress={() => void aplicar({ hora: h })}
                          />
                        ))}
                      </View>
                    </View>

                    <View style={styles.tarjeta}>
                      <View style={styles.filaTitulo}>
                        <Text style={styles.etiqueta}>Próximos avisos</Text>
                        {ocupado && <ActivityIndicator size="small" color={Palette.primary} />}
                      </View>
                      {proximos.length === 0 && !semanal ? (
                        <Text style={styles.ayuda}>
                          No hay avisos programados. Registra tus servicios en Mantenimiento para que
                          se calculen.
                        </Text>
                      ) : (
                        <>
                          {proximos.map((r) => (
                            <View key={r.id} style={styles.item}>
                              <Text style={styles.itemFecha}>
                                {fmtFecha(r.fecha.toISOString())} · {fmtHora(r.fecha.getHours())}
                              </Text>
                              <Text style={styles.itemTexto}>{r.cuerpo}</Text>
                            </View>
                          ))}
                          {semanal && semanal.tipo === 'semanal' && (
                            <View style={styles.item}>
                              <Text style={styles.itemFecha}>
                                Cada {DIAS.find((d) => d.id === semanal.diaSemana)?.texto} ·{' '}
                                {fmtHora(semanal.hora)}
                              </Text>
                              <Text style={styles.itemTexto}>{semanal.cuerpo}</Text>
                            </View>
                          )}
                        </>
                      )}
                    </View>
                  </>
                )}

                {mensaje && <Text style={styles.mensaje}>{mensaje}</Text>}

                <Boton texto="Enviar notificación de prueba" variante="secundario" onPress={() => void probar()} />
              </>
            )}

            <Boton texto="Listo" onPress={onCerrar} />
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.background },
  scroll: { padding: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },
  titulo: { color: c.text, fontSize: 28, fontWeight: '700' },
  ayuda: { color: c.textSecondary, fontSize: 14, lineHeight: 20 },
  etiqueta: { color: c.textSecondary, fontSize: 14, fontWeight: '700', textTransform: 'uppercase' },
  tarjeta: {
    backgroundColor: c.backgroundElement,
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  filaTitulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  item: { gap: Spacing.half, paddingVertical: Spacing.one },
  itemFecha: { color: Palette.primary, fontSize: 14, fontWeight: '700' },
  itemTexto: { color: c.text, fontSize: 15, lineHeight: 21 },
  aviso: { gap: Spacing.two },
  avisoTexto: { color: Palette.amarillo, fontSize: 15, fontWeight: '600' },
  mensaje: { color: c.text, fontSize: 15, lineHeight: 21 },
});
