import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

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
import { PildoraUrgencia, URGENCIA } from '@/components/triaje/urgencia';
import { Boton, CampoNumero } from '@/components/ui/form';
import { Hoja } from '@/components/ui/hoja';
import { BarraSegmentos, Medidor } from '@/components/ui/medidor';
import { Pantalla } from '@/components/ui/pantalla';
import { Tarjeta } from '@/components/ui/tarjeta';
import { Texto } from '@/components/ui/texto';
import { Spacing, Tema } from '@/constants/theme';
import { useRecargarAlSincronizar } from '@/hooks/use-sincronizacion';
import { fmtDuracion, fmtFecha, fmtNumero, numeroACampo, parsearEntero } from '@/utils/formato';

const MS_DIA = 24 * 60 * 60 * 1000;

function haceCuanto(iso: string): string {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / MS_DIA);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return `hace ${fmtDuracion(dias)}`;
}

export default function ChecklistScreen() {
  const [respuestas, setRespuestas] = useState<Record<string, Respuesta>>({});
  const [odometro, setOdometro] = useState('');
  const [odometroActual, setOdometroActual] = useState<number | null>(null);
  const [historial, setHistorial] = useState<Checklist[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResumenChecklist | null>(null);
  const [hojaAbierta, setHojaAbierta] = useState(false);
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
  useRecargarAlSincronizar(recargar);

  const revisados = Object.keys(respuestas).length;
  const total = PUNTOS.length;
  const faltan = total - revisados;
  const ultimo = historial[0] ?? null;
  const resumenUltimo = ultimo ? resumirChecklist(ultimo) : null;
  const enProgreso = revisados > 0 && !editando;

  function responder(id: string, ok: boolean) {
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

  function iniciar() {
    setResultado(null);
    setError(null);
    setHojaAbierta(true);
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
    setOdometro(numeroACampo(ch.odometroKm, 0));
    setEditando(ch);
    setResultado(null);
    setError(null);
    setHojaAbierta(true);
  }

  function cerrarHoja() {
    setHojaAbierta(false);
    // Una edición sin guardar se descarta; una revisión nueva se conserva para continuarla.
    if (editando) reiniciar();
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
      setHojaAbierta(false);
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
          void eliminarChecklist(ch.id).then(recargar);
        },
      },
    ]);
  }

  return (
    <Pantalla
      titulo="Checklist"
      fuera={
        <Hoja
          visible={hojaAbierta}
          titulo={editando ? `Editar revisión · ${fmtFecha(editando.fecha)}` : 'Revisión de 5 minutos'}
          onCerrar={cerrarHoja}>
          <Tarjeta>
            <View style={styles.fila}>
              <Texto variante="subtitulo" style={styles.flex}>
                {revisados} de {total}
              </Texto>
              <Texto variante="etiqueta" tono="sec">
                revisados
              </Texto>
            </View>
            <BarraSegmentos progreso={revisados / total} color={Tema.acento} segmentos={total} />
          </Tarjeta>

          {SECCIONES.map((s) => (
            <View key={s.id} style={styles.seccion}>
              <Texto variante="etiqueta" tono="acento">
                {s.titulo}
              </Texto>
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

          <CampoNumero
            etiqueta="Odómetro (opcional)"
            unidad="km"
            valor={odometro}
            onChange={setOdometro}
            placeholder={odometroActual !== null ? fmtNumero(odometroActual) : '120,500'}
          />

          {error && <Texto tono="rojo">{error}</Texto>}
          <Boton
            texto={editando ? 'Guardar cambios' : 'Guardar revisión'}
            onPress={onGuardar}
            cargando={guardando}
          />
          {!editando && revisados > 0 && (
            <Boton texto="Empezar de cero" variante="secundario" onPress={reiniciar} />
          )}
        </Hoja>
      }>
      <Texto variante="detalle" tono="sec">
        {CHECKLIST_RECOMENDACION}
      </Texto>

      {/* Tablero: estado de la última revisión */}
      <Tarjeta style={styles.tablero}>
        <Medidor
          tamano={190}
          progreso={resumenUltimo ? resumenUltimo.bien / resumenUltimo.revisados : null}
          color={
            resumenUltimo?.peorUrgencia ? URGENCIA[resumenUltimo.peorUrgencia].color : Tema.verde
          }>
          <Texto variante="etiqueta" tono="sec">
            Última
          </Texto>
          <Texto variante="display" style={styles.numeroMedidor}>
            {resumenUltimo ? `${resumenUltimo.bien}/${resumenUltimo.revisados}` : '—'}
          </Texto>
          <Texto variante="detalle" tono="ter">
            {ultimo ? haceCuanto(ultimo.fecha) : 'sin revisiones'}
          </Texto>
        </Medidor>
        <Boton
          texto={enProgreso ? `Continuar revisión (${revisados}/${total})` : 'Iniciar revisión'}
          onPress={iniciar}
        />
      </Tarjeta>

      {resultado && <TarjetaResultado resumen={resultado} />}

      {/* Historial */}
      <Texto variante="etiqueta" tono="sec">
        Historial
      </Texto>
      {historial.length === 0 ? (
        <Texto variante="detalle" tono="sec">
          Las revisiones guardadas aparecerán aquí.
        </Texto>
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
          <Texto variante="detalle" tono="ter" style={styles.centrado}>
            Toca una revisión para ver detalles o editarla; mantenla presionada para eliminarla.
          </Texto>
        </>
      )}
    </Pantalla>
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
            <Texto variante="cuerpoFuerte">{f.texto}</Texto>
            {f.nota && (
              <Texto variante="detalle" tono="sec">
                {f.nota}
              </Texto>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

function TarjetaResultado({ resumen }: { resumen: ResumenChecklist }) {
  const todoBien = resumen.fallas.length === 0;
  const color = todoBien ? Tema.verde : URGENCIA[resumen.peorUrgencia ?? 'amarillo'].color;
  return (
    <Tarjeta borde={color}>
      <Texto variante="subtitulo" color={color}>
        {todoBien
          ? 'Revisión guardada: todo bien'
          : `Revisión guardada: ${resumen.fallas.length} ${resumen.fallas.length === 1 ? 'punto' : 'puntos'} por atender`}
      </Texto>
      {!todoBien && (
        <>
          <ListaFallas resumen={resumen} />
          {resumen.peorUrgencia === 'rojo' && (
            <Texto variante="detalle" tono="sec">
              Hay puntos críticos (frenos, llantas o testigos). Revísalos antes de manejar; usa el
              Triaje para orientarte.
            </Texto>
          )}
        </>
      )}
    </Tarjeta>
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
    <Tarjeta onPress={() => setAbierto((a) => !a)} onLongPress={onLongPress}>
      <View style={styles.fila}>
        <Texto variante="etiqueta" tono="sec" style={styles.flex}>
          {fmtFecha(checklist.fecha)}
          {checklist.odometroKm !== null ? ` · ${fmtNumero(checklist.odometroKm)} km` : ''}
        </Texto>
        {resumen.peorUrgencia ? (
          <PildoraUrgencia urgencia={resumen.peorUrgencia} />
        ) : (
          <View style={styles.ok}>
            <Texto variante="etiqueta" color="#04140B" style={styles.okTexto}>
              Todo bien
            </Texto>
          </View>
        )}
      </View>
      <Texto variante="cuerpoFuerte">
        {resumen.bien} de {resumen.revisados} bien
        {hayFallas ? ` · ${resumen.fallas.length} por atender` : ''}
      </Texto>
      {!abierto && (
        <Texto variante="detalle" tono="acento">
          {hayFallas ? 'Ver detalles' : 'Toca para editar'}
        </Texto>
      )}
      {abierto && (
        <>
          {hayFallas && <ListaFallas resumen={resumen} />}
          <Boton texto="Editar revisión" variante="secundario" onPress={onEditar} />
        </>
      )}
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centrado: { textAlign: 'center' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  seccion: { gap: Spacing.two },
  tablero: { alignItems: 'center', paddingVertical: Spacing.four, gap: Spacing.three },
  numeroMedidor: { fontSize: 40, lineHeight: 46 },
  fallas: { gap: Spacing.two },
  falla: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  punto: { width: 10, height: 10, borderRadius: 5, marginTop: 7 },
  ok: {
    backgroundColor: Tema.verde,
    borderRadius: 999,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
  },
  okTexto: { fontSize: 11, letterSpacing: 0.8 },
});
