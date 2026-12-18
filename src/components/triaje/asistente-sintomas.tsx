import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { VEHICULO } from '../../../services/mantenimientoService';
import {
  LEYENDA_TRIAJE,
  obtenerNodo,
  TRIAJE_RAIZ,
  type CategoriaPregunta,
  type CausaProbable,
  type NodoPregunta,
  type NodoResultado,
  type OpcionTriaje,
} from '../../../services/triajeService';

import { GuiasVisuales } from '@/components/guias/guias-visuales';
import { URGENCIA } from '@/components/triaje/urgencia';
import { Boton } from '@/components/ui/form';
import { Icono } from '@/components/ui/icono';
import { Colors, Palette, Spacing } from '@/constants/theme';

const c = Colors.dark;

const CATEGORIA: Record<CategoriaPregunta, string> = {
  contexto: 'Contexto',
  sintoma: 'Síntoma',
  ubicacion: 'Ubicación',
};

const PROBABILIDAD: Record<CausaProbable['probabilidad'], { texto: string; color: string }> = {
  alta: { texto: 'Alta', color: Palette.rojo },
  media: { texto: 'Media', color: Palette.amarillo },
  baja: { texto: 'Baja', color: c.textSecondary },
};

type Props = {
  /** Se llama al cambiar de paso, para que la pantalla regrese el scroll arriba. */
  onCambioPaso?: () => void;
};

/** Árbol de decisión de ruidos y síntomas (data/triaje.json). */
export function AsistenteSintomas({ onCambioPaso }: Props) {
  // Pila de nodos visitados y las respuestas elegidas en cada uno.
  const [ruta, setRuta] = useState<string[]>([TRIAJE_RAIZ]);
  const [respuestas, setRespuestas] = useState<string[]>([]);

  const nodo = obtenerNodo(ruta[ruta.length - 1]);

  function elegir(opcion: OpcionTriaje) {
    setRuta((r) => [...r, opcion.siguiente]);
    setRespuestas((r) => [...r, opcion.texto]);
    onCambioPaso?.();
  }

  function atras() {
    setRuta((r) => (r.length > 1 ? r.slice(0, -1) : r));
    setRespuestas((r) => r.slice(0, -1));
    onCambioPaso?.();
  }

  function reiniciar() {
    setRuta([TRIAJE_RAIZ]);
    setRespuestas([]);
    onCambioPaso?.();
  }

  return (
    <View style={styles.contenedor}>
      {respuestas.length > 0 && (
        <View style={styles.migas}>
          {respuestas.map((r, i) => (
            <Text key={i} style={styles.miga}>
              {i > 0 ? '› ' : ''}
              {r}
            </Text>
          ))}
        </View>
      )}

      {nodo.tipo === 'pregunta' ? (
        <Pregunta nodo={nodo} paso={ruta.length} onElegir={elegir} />
      ) : (
        <Resultado nodo={nodo} respuestas={respuestas} />
      )}

      {ruta.length > 1 && (
        <View style={styles.filaBotones}>
          <View style={styles.flex}>
            <Boton texto="Atrás" variante="secundario" onPress={atras} />
          </View>
          <View style={styles.flex}>
            <Boton texto="Empezar de nuevo" variante="secundario" onPress={reiniciar} />
          </View>
        </View>
      )}

      <Text style={styles.aviso}>
        Guía orientativa: no reemplaza el diagnóstico de un mecánico. Ante la duda con frenos,
        dirección, temperatura o aceite, no manejes.
      </Text>
    </View>
  );
}

function Pregunta({
  nodo,
  paso,
  onElegir,
}: {
  nodo: NodoPregunta;
  paso: number;
  onElegir: (o: OpcionTriaje) => void;
}) {
  return (
    <View style={styles.contenedor}>
      <View style={styles.encabezado}>
        <Text style={styles.paso}>
          Paso {paso} · {CATEGORIA[nodo.categoria]}
        </Text>
        <Text style={styles.pregunta}>{nodo.texto}</Text>
      </View>
      {nodo.opciones.map((o) => (
        <Pressable
          key={o.siguiente + o.texto}
          onPress={() => onElegir(o)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.opcion, pressed && styles.opcionPresionada]}>
          {o.icono && <Icono icono={o.icono} color={Palette.primary} />}
          <Text style={styles.opcionTexto}>{o.texto}</Text>
          <Icono icono={{ sf: 'chevron.right', md: 'chevron_right' }} size={20} color={c.textSecondary} />
        </Pressable>
      ))}
    </View>
  );
}

function Resultado({ nodo, respuestas }: { nodo: NodoResultado; respuestas: string[] }) {
  const u = URGENCIA[nodo.urgencia];

  function compartir() {
    const mensaje = [
      `${VEHICULO.marca} ${VEHICULO.modelo} ${VEHICULO.anio} ${VEHICULO.version} 2.0L`,
      `Síntoma: ${respuestas.join(' › ')}`,
      '',
      nodo.decirle_al_mecanico,
    ].join('\n');
    void Share.share({ message: mensaje });
  }

  return (
    <View style={styles.contenedor}>
      <View style={[styles.banner, { backgroundColor: u.color }]}>
        <Text style={[styles.bannerEtiqueta, { color: u.texto }]}>{u.etiqueta.toUpperCase()}</Text>
        <Text style={[styles.bannerTexto, { color: u.texto }]}>{LEYENDA_TRIAJE[nodo.urgencia]}</Text>
      </View>

      <Text style={styles.titulo}>{nodo.titulo}</Text>

      <View style={styles.tarjeta}>
        <Text style={styles.seccion}>Causas probables</Text>
        {nodo.causas_probables.map((causa) => {
          const p = PROBABILIDAD[causa.probabilidad];
          return (
            <View key={causa.causa} style={styles.causa}>
              <Text style={styles.causaTexto}>{causa.causa}</Text>
              <Text style={[styles.probabilidad, { color: p.color, borderColor: p.color }]}>
                {p.texto}
              </Text>
            </View>
          );
        })}
      </View>

      <GuiasVisuales guias={nodo.guias} />

      <View style={styles.tarjeta}>
        <Text style={styles.seccion}>Qué hacer ahora</Text>
        <Text style={styles.cuerpo}>{nodo.que_hacer}</Text>
      </View>

      <View style={[styles.tarjeta, styles.tarjetaMecanico]}>
        <Text style={styles.seccion}>Qué decirle al mecánico</Text>
        <Text style={styles.cita}>“{nodo.decirle_al_mecanico}”</Text>
        <Boton texto="Compartir con el mecánico" onPress={compartir} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contenedor: { gap: Spacing.three },
  migas: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
  miga: { color: c.textSecondary, fontSize: 14, fontWeight: '600' },

  encabezado: { gap: Spacing.one },
  paso: { color: Palette.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  pregunta: { color: c.text, fontSize: 26, fontWeight: '800', lineHeight: 32 },

  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 64,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 20,
    backgroundColor: c.backgroundElement,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Palette.border,
  },
  opcionPresionada: { backgroundColor: c.backgroundSelected },
  opcionTexto: { flex: 1, color: c.text, fontSize: 18, fontWeight: '600', lineHeight: 24 },

  banner: { borderRadius: 20, padding: Spacing.three, gap: Spacing.one },
  bannerEtiqueta: { fontSize: 22, fontWeight: '800', letterSpacing: 0.5 },
  bannerTexto: { fontSize: 16, fontWeight: '600', lineHeight: 22 },

  titulo: { color: c.text, fontSize: 24, fontWeight: '700' },
  tarjeta: {
    backgroundColor: c.backgroundElement,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Palette.border,
    borderRadius: 20,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  tarjetaMecanico: { borderWidth: 1, borderColor: Palette.primary },
  seccion: {
    color: c.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase', },
  cuerpo: { color: c.text, fontSize: 16, lineHeight: 23 },
  cita: { color: c.text, fontSize: 17, lineHeight: 24, fontStyle: 'italic' },

  causa: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  causaTexto: { flex: 1, color: c.text, fontSize: 16, lineHeight: 22 },
  probabilidad: {
    fontSize: 13,
    fontWeight: '700',
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
    overflow: 'hidden',
  },

  filaBotones: { flexDirection: 'row', gap: Spacing.two },
  aviso: { color: c.textSecondary, fontSize: 12, lineHeight: 17, textAlign: 'center' },
});
