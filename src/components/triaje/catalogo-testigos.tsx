import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  TESTIGOS,
  type ColorTestigo,
  type Testigo,
  type Urgencia,
} from '../../../services/triajeService';

import { PildoraUrgencia, URGENCIA } from '@/components/triaje/urgencia';
import { Chip } from '@/components/ui/form';
import { Icono } from '@/components/ui/icono';
import { Colors, Palette, Spacing } from '@/constants/theme';

const c = Colors.dark;

/** Color real del testigo en el tablero (no confundir con la urgencia). */
const COLOR_TESTIGO: Record<ColorTestigo, string> = {
  rojo: Palette.rojo,
  amarillo: Palette.amarillo,
  verde: Palette.verde,
  azul: Palette.primary,
};

type Filtro = Urgencia | 'todos' | 'mensajes';

const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'todos', texto: 'Todos' },
  { id: 'mensajes', texto: 'Mensajes en pantalla' },
  { id: 'rojo', texto: URGENCIA.rojo.etiqueta },
  { id: 'amarillo', texto: URGENCIA.amarillo.etiqueta },
  { id: 'verde', texto: URGENCIA.verde.etiqueta },
];

/** Catálogo de testigos del tablero (data/testigos.json). */
export function CatalogoTestigos() {
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [abierto, setAbierto] = useState<string | null>(null);

  const lista =
    filtro === 'todos'
      ? TESTIGOS
      : filtro === 'mensajes'
        ? TESTIGOS.filter((t) => t.tipo === 'mensaje')
        : TESTIGOS.filter((t) => t.urgencia === filtro);

  return (
    <View style={styles.contenedor}>
      <Text style={styles.intro}>
        Toca el testigo que se encendió para ver qué significa y qué hacer.
      </Text>
      <View style={styles.filtros}>
        {FILTROS.map((f) => (
          <Chip key={f.id} texto={f.texto} activo={filtro === f.id} onPress={() => setFiltro(f.id)} />
        ))}
      </View>
      {lista.map((t) => (
        <TarjetaTestigo
          key={t.id}
          testigo={t}
          abierto={abierto === t.id}
          onPress={() => setAbierto((a) => (a === t.id ? null : t.id))}
        />
      ))}
    </View>
  );
}

function TarjetaTestigo({
  testigo,
  abierto,
  onPress,
}: {
  testigo: Testigo;
  abierto: boolean;
  onPress: () => void;
}) {
  const esMensaje = testigo.tipo === 'mensaje';
  // Los mensajes son texto blanco en la pantalla: se distinguen con el color del sistema.
  const color = esMensaje ? c.text : COLOR_TESTIGO[testigo.color];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: abierto }}
      style={({ pressed }) => [styles.tarjeta, pressed && styles.presionado]}>
      <View style={styles.fila}>
        <View style={[styles.circulo, { borderColor: color }]}>
          <Icono icono={testigo.icono} color={color} size={28} />
        </View>
        <View style={styles.flex}>
          {esMensaje && <Text style={styles.tipoMensaje}>Mensaje en pantalla</Text>}
          <Text style={styles.nombre}>{testigo.nombre}</Text>
        </View>
        <PildoraUrgencia urgencia={testigo.urgencia} />
      </View>
      {esMensaje && testigo.texto_pantalla && (
        <View style={styles.pantalla}>
          <Text style={styles.pantallaTexto}>{testigo.texto_pantalla}</Text>
        </View>
      )}
      {abierto && (
        <View style={styles.detalle}>
          <Text style={styles.seccion}>Qué significa</Text>
          <Text style={styles.cuerpo}>{testigo.explicacion}</Text>
          <Text style={styles.seccion}>Qué hacer</Text>
          <Text style={styles.cuerpo}>{testigo.que_hacer}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: Spacing.two },
  intro: { color: c.textSecondary, fontSize: 15, lineHeight: 21 },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginBottom: Spacing.one },
  tarjeta: {
    backgroundColor: c.backgroundElement,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Palette.border,
    borderRadius: 20,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  presionado: { backgroundColor: c.backgroundSelected },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  circulo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  nombre: { color: c.text, fontSize: 17, fontWeight: '700', lineHeight: 22 },
  tipoMensaje: {
    color: Palette.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  pantalla: {
    backgroundColor: '#05070A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  pantallaTexto: { color: '#E6EDF3', fontSize: 14, fontFamily: 'monospace', letterSpacing: 0.3 },
  detalle: { gap: Spacing.one },
  seccion: {
    color: c.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginTop: Spacing.one,
  },
  cuerpo: { color: c.text, fontSize: 16, lineHeight: 23 },
});
