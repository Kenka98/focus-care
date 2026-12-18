import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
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
  eliminarChecklist,
  guardarChecklist,
  obtenerChecklists,
  obtenerOdometroActual,
  type Checklist,
} from '../../services/carRepository';
import {
  CHECKLIST_RECOMENDACION,
  PUNTOS,
  resumirChecklist,
  resumirItems,
  SECCIONES,
  type ResumenChecklist,
} from '../../services/checklistService';

import { PuntoRevision, type Respuesta } from '@/components/checklist/punto-revision';
import { Barra } from '@/components/mantenimiento/estado-ui';
import { PildoraUrgencia, URGENCIA } from '@/components/triaje/urgencia';
import { Boton, Campo } from '@/components/ui/form';
import { BottomTabInset, Colors, Palette, Spacing } from '@/constants/theme';
import { fmtDuracion, fmtFecha, fmtNumero, parsearEntero } from '@/utils/formato';

const c = Colors.dark;
const MS_DIA = 24 * 60 * 60 * 1000;

function haceCuanto(iso: string): string {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / MS_DIA);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return `hace ${fmtDuracion(dias)}`;
}

export default function ChecklistScreen() {
  const scroll = useRef<ScrollViewInstance>(null);

  const [respuestas, setRespuestas] = useState<Record<string, Respuesta>>({});
  const [odometro, setOdometro] = useState('');
  const [odometroActual, setOdometroActual] = useState<number | null>(null);
  const [historial, setHistorial] = useState<Checklist[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResumenChecklist | null>(null);
  /** Revisión del historial que se está corrigiendo; `null` = revisión nueva. */
  const [editando, setEditando] = useState<Checklist | null>(null);

  const recargar = useCallback(async () => {
    try {
      const [h, o] = await Promise.all([obtenerChecklists(), obtenerOdometroActual()]);
      setHistorial(h);
      setOdometroActual(o);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void recargar();
    }, [recargar]),
  );

  const revisados = Object.keys(respuestas).length;
  const total = PUNTOS.length;
  const faltan = total - revisados;
  const ultimo = historial[0] ?? null;

  function responder(id: string, ok: boolean) {
    setResultado(null);
    setRespuestas((r) => ({ ...r, [id]: { ok, nota: r[id]?.nota ?? '' } }));
  }

  function anotar(id: string, nota: string) {
    setRespuestas((r) => ({ ...r, [id]: { ok: false, nota } }));
  }

  function reiniciar() {
    setRespuestas({});
    setOdometro('');
    setError(null);
    setEditando(null);
  }

  function editar(ch: Checklist) {
    const cargadas: Record<string, Respuesta> = {};
    for (const item of ch.items) {
      // Ignora puntos que ya no existen en el catálogo.
      if (PUNTOS.some((p) => p.id === item.id)) {
        cargadas[item.id] = { ok: item.ok, nota: item.nota ?? '' };
      }
    }
    setRespuestas(cargadas);
    setOdometro(ch.odometroKm !== null ? String(ch.odometroKm) : '');
    setEditando(ch);
    setResultado(null);
    setError(null);
    scroll.current?.scrollTo({ y: 0, animated: true });
  }

  async function onGuardar() {
    setError(null);
    if (faltan > 0) {
      return setError(`Faltan ${faltan} ${faltan === 1 ? 'punto' : 'puntos'} por revisar.`);
    }
    const odo = odometro.trim() ? parsearEntero(odometro) : null;
    if (odo !== null && !Number.isFinite(odo)) return setError('Odómetro inválido.');

    const items = PUNTOS.map((p) => {
      const r = respuestas[p.id];
      const nota = r.nota.trim();
      return { id: p.id, ok: r.ok, ...(nota && !r.ok ? { nota } : {}) };
    });

    setGuardando(true);
    try {
      await guardarChecklist({
        id: editando?.id,
        fecha: editando?.fecha,
        items,
        odometroKm: odo,
      });
      setResultado(resumirItems(items));
      reiniciar();
      scroll.current?.scrollTo({ y: 0, animated: true });
      await recargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  function onEliminar(ch: Checklist) {
    Alert.alert('Eliminar revisión', `¿Eliminar la revisión del ${fmtFecha(ch.fecha)}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          if (editando?.id === ch.id) reiniciar();
          void eliminarChecklist(ch.id).then(recargar);
        },
      },
    ]);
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
          <View style={styles.encabezado}>
            <Text style={styles.titulo}>Checklist</Text>
            <Text style={styles.ayuda}>{CHECKLIST_RECOMENDACION}</Text>
            <Text style={styles.ultimo}>
              {ultimo ? `Última revisión: ${haceCuanto(ultimo.fecha)}` : 'Aún no has hecho ninguna revisión.'}
            </Text>
          </View>

          {resultado && <TarjetaResultado resumen={resultado} />}

          {/* Progreso */}
          <View style={[styles.tarjeta, editando && styles.tarjetaEditando]}>
            {editando && (
              <View style={styles.filaArriba}>
                <Text style={styles.editandoTexto}>
                  Editando revisión del {fmtFecha(editando.fecha)}
                </Text>
                <Pressable onPress={reiniciar} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.enlace}>Cancelar</Text>
                </Pressable>
              </View>
            )}
            <View style={styles.filaArriba}>
              <Text style={styles.subtitulo}>
                {revisados} de {total} revisados
              </Text>
              {revisados > 0 && !editando && (
                <Pressable onPress={reiniciar} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.enlace}>Reiniciar</Text>
                </Pressable>
              )}
            </View>
            <Barra progreso={revisados / total} color={Palette.primary} />
          </View>

          {SECCIONES.map((s) => (
            <View key={s.id} style={styles.seccion}>
              <Text style={styles.subtitulo}>{s.titulo}</Text>
              {s.items.map((p) => (
                <PuntoRevision
                  key={p.id}
                  punto={p}
                  respuesta={respuestas[p.id]}
                  onResponder={(ok) => responder(p.id, ok)}
                  onNota={(nota) => anotar(p.id, nota)}
                />
              ))}
            </View>
          ))}

          <Campo
            etiqueta="Odómetro (opcional)"
            valor={odometro}
            onChange={setOdometro}
            teclado="number-pad"
            placeholder={odometroActual !== null ? `Último: ${fmtNumero(odometroActual)} km` : 'Ej. 120500'}
          />

          {error && <Text style={styles.error}>{error}</Text>}
          <Boton
            texto={editando ? 'Guardar cambios' : 'Guardar revisión'}
            onPress={onGuardar}
            cargando={guardando}
          />

          {/* Historial */}
          <Text style={styles.subtitulo}>Historial</Text>
          {historial.length === 0 ? (
            <Text style={styles.ayuda}>Las revisiones guardadas aparecerán aquí.</Text>
          ) : (
            <>
              {historial.map((ch) => (
                <FilaHistorial
                  key={ch.id}
                  checklist={ch}
                  onEditar={() => editar(ch)}
                  onLongPress={() => onEliminar(ch)}
                />
              ))}
              <Text style={styles.ayudaCentro}>Toca una revisión para ver detalles o editarla; mantenla presionada para eliminarla.</Text>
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

function ListaFallas({ resumen }: { resumen: ResumenChecklist }) {
  return (
    <View style={styles.fallas}>
      {resumen.fallas.map((f) => (
        <View key={f.id} style={styles.falla}>
          <View style={[styles.punto, { backgroundColor: URGENCIA[f.urgencia].color }]} />
          <View style={styles.flex}>
            <Text style={styles.fallaTexto}>{f.texto}</Text>
            {f.nota && <Text style={styles.ayuda}>{f.nota}</Text>}
          </View>
        </View>
      ))}
    </View>
  );
}

function TarjetaResultado({ resumen }: { resumen: ResumenChecklist }) {
  const todoBien = resumen.fallas.length === 0;
  const color = todoBien ? Palette.verde : URGENCIA[resumen.peorUrgencia ?? 'amarillo'].color;
  return (
    <View style={[styles.tarjeta, styles.resultado, { borderColor: color }]}>
      <Text style={[styles.resultadoTitulo, { color }]}>
        {todoBien
          ? 'Revisión guardada: todo bien'
          : `Revisión guardada: ${resumen.fallas.length} ${resumen.fallas.length === 1 ? 'punto' : 'puntos'} por atender`}
      </Text>
      {!todoBien && (
        <>
          <ListaFallas resumen={resumen} />
          {resumen.peorUrgencia === 'rojo' && (
            <Text style={styles.ayuda}>
              Hay puntos críticos (frenos, llantas o testigos). Revísalos antes de manejar; usa el
              Triaje para orientarte.
            </Text>
          )}
        </>
      )}
    </View>
  );
}

function FilaHistorial({
  checklist,
  onEditar,
  onLongPress,
}: {
  checklist: Checklist;
  onEditar: () => void;
  onLongPress: () => void;
}) {
  const resumen = resumirChecklist(checklist);
  const [abierto, setAbierto] = useState(false);
  const hayFallas = resumen.fallas.length > 0;

  return (
    <Pressable
      onPress={() => setAbierto((a) => !a)}
      accessibilityRole="button"
      accessibilityState={{ expanded: abierto }}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.tarjeta, pressed && styles.presionado]}>
      <View style={styles.filaArriba}>
        <Text style={styles.detalle}>
          {fmtFecha(checklist.fecha)}
          {checklist.odometroKm !== null ? ` · ${fmtNumero(checklist.odometroKm)} km` : ''}
        </Text>
        {resumen.peorUrgencia ? (
          <PildoraUrgencia urgencia={resumen.peorUrgencia} />
        ) : (
          <Text style={styles.badgeOk}>Todo bien</Text>
        )}
      </View>
      <Text style={styles.fallaTexto}>
        {resumen.bien} de {resumen.revisados} bien
        {hayFallas ? ` · ${resumen.fallas.length} por atender` : ''}
      </Text>
      {!abierto && <Text style={styles.enlace}>{hayFallas ? 'Ver detalles' : 'Toca para editar'}</Text>}
      {abierto && (
        <>
          {hayFallas && <ListaFallas resumen={resumen} />}
          <Boton texto="Editar revisión" variante="secundario" onPress={onEditar} />
        </>
      )}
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
  encabezado: { gap: Spacing.one },
  titulo: { color: c.text, fontSize: 32, fontWeight: '700' },
  subtitulo: { color: c.text, fontSize: 20, fontWeight: '700' },
  ayuda: { color: c.textSecondary, fontSize: 14, lineHeight: 20 },
  ayudaCentro: { color: c.textSecondary, fontSize: 13, textAlign: 'center' },
  ultimo: { color: Palette.primary, fontSize: 15, fontWeight: '700' },
  detalle: { color: c.textSecondary, fontSize: 14, fontWeight: '600' },
  enlace: { color: Palette.primary, fontSize: 15, fontWeight: '700' },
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
  seccion: { gap: Spacing.two },

  resultado: { borderWidth: 2 },
  tarjetaEditando: { borderWidth: 2, borderColor: Palette.primary },
  editandoTexto: { color: Palette.primary, fontSize: 15, fontWeight: '700', flex: 1 },
  resultadoTitulo: { fontSize: 18, fontWeight: '800' },
  fallas: { gap: Spacing.two },
  falla: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  punto: { width: 10, height: 10, borderRadius: 5, marginTop: 7 },
  fallaTexto: { color: c.text, fontSize: 16, fontWeight: '600', lineHeight: 22 },
  badgeOk: {
    color: '#FFFFFF',
    backgroundColor: Palette.verde,
    borderRadius: 999,
    overflow: 'hidden',
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
    fontSize: 13,
    fontWeight: '700',
  },
});
