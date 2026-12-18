import { StyleSheet, View, type DimensionValue } from 'react-native';

import type { PuntoCofre } from '../../../services/guias';

import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';

/**
 * Esquema propio del compartimiento del motor del Focus 2015 2.0L, visto de
 * frente con el cofre abierto (posiciones basadas en el manual, pág. 223).
 * El conductor (volante a la izquierda) queda del lado DERECHO del dibujo.
 */

type Punto = { n: number; nombre: string; x: number; y: number };

export const PUNTOS: Record<PuntoCofre, Punto> = {
  anticongelante: { n: 1, nombre: 'Depósito de anticongelante', x: 0.17, y: 0.33 },
  limpiaparabrisas: { n: 2, nombre: 'Depósito del limpiaparabrisas', x: 0.17, y: 0.69 },
  aceite_bayoneta: { n: 3, nombre: 'Bayoneta (varilla) del aceite', x: 0.41, y: 0.6 },
  aceite_tapon: { n: 4, nombre: 'Tapón de llenado de aceite', x: 0.53, y: 0.36 },
  liquido_frenos: { n: 5, nombre: 'Depósito del líquido de frenos', x: 0.63, y: 0.15 },
  bateria: { n: 6, nombre: 'Batería', x: 0.75, y: 0.27 },
  fusibles: { n: 7, nombre: 'Caja de fusibles', x: 0.9, y: 0.4 },
  filtro_aire: { n: 8, nombre: 'Filtro de aire del motor', x: 0.75, y: 0.62 },
};

/** Piezas dibujadas (porcentajes del lienzo) y el punto al que pertenecen. */
type Pieza = { punto: PuntoCofre | 'motor'; left: number; top: number; width: number; height: number; radio?: number };

const PIEZAS: Pieza[] = [
  { punto: 'anticongelante', left: 6, top: 17, width: 22, height: 33, radio: 10 },
  { punto: 'limpiaparabrisas', left: 8, top: 57, width: 18, height: 22, radio: 8 },
  { punto: 'motor', left: 32, top: 14, width: 30, height: 66, radio: 18 },
  { punto: 'liquido_frenos', left: 60, top: 8, width: 6, height: 12, radio: 6 },
  { punto: 'bateria', left: 67, top: 13, width: 15, height: 26, radio: 4 },
  { punto: 'fusibles', left: 84, top: 22, width: 12, height: 34, radio: 4 },
  { punto: 'filtro_aire', left: 64, top: 45, width: 22, height: 32, radio: 8 },
];

const pct = (n: number): DimensionValue => `${n}%`;

type Props = {
  /** Punto a resaltar; sin punto se muestran todos por igual. */
  resaltar?: PuntoCofre;
};

export function MapaCofre({ resaltar }: Props) {
  const activa = (p: Pieza['punto']) =>
    resaltar !== undefined &&
    (p === resaltar || (p === 'motor' && (resaltar === 'aceite_bayoneta' || resaltar === 'aceite_tapon')));

  return (
    <View style={styles.contenedor}>
      <View style={styles.lienzo} accessibilityLabel="Esquema del compartimiento del motor">
        <View style={styles.bahia} />
        <Texto variante="etiqueta" tono="ter" style={styles.parabrisas}>
          Parabrisas
        </Texto>
        <Texto variante="etiqueta" tono="ter" style={styles.frente}>
          Frente del auto
        </Texto>

        {PIEZAS.map((p, i) => {
          const on = activa(p.punto);
          return (
            <View
              key={i}
              style={[
                styles.pieza,
                {
                  left: pct(p.left),
                  top: pct(p.top),
                  width: pct(p.width),
                  height: pct(p.height),
                  borderRadius: p.radio ?? 6,
                },
                on && styles.piezaActiva,
              ]}>
              {p.punto === 'motor' && (
                <>
                  <View style={[styles.costilla, { top: '22%' }]} />
                  <View style={[styles.costilla, { top: '30%' }]} />
                  <View style={[styles.costilla, { top: '78%' }]} />
                </>
              )}
              {p.punto === 'bateria' && (
                <View style={styles.terminales}>
                  <Texto variante="etiqueta" tono={on ? 'acento' : 'ter'}>
                    +
                  </Texto>
                  <Texto variante="etiqueta" tono={on ? 'acento' : 'ter'}>
                    −
                  </Texto>
                </View>
              )}
            </View>
          );
        })}

        {(Object.keys(PUNTOS) as PuntoCofre[]).map((id) => {
          const p = PUNTOS[id];
          const on = resaltar === id;
          const tamano = on ? 30 : 22;
          return (
            <View
              key={id}
              style={[
                styles.marcador,
                {
                  left: pct(p.x * 100),
                  top: pct(p.y * 100),
                  width: tamano,
                  height: tamano,
                  borderRadius: tamano / 2,
                  marginLeft: -tamano / 2,
                  marginTop: -tamano / 2,
                },
                on ? styles.marcadorActivo : resaltar ? styles.marcadorTenue : null,
              ]}>
              <Texto
                variante="etiqueta"
                color={on ? Tema.sobreAcento : Tema.texto}
                style={on ? styles.numeroActivo : styles.numero}>
                {p.n}
              </Texto>
            </View>
          );
        })}

        <View style={styles.lados}>
          <Texto variante="etiqueta" tono="ter" style={styles.lado}>
            ← Pasajero
          </Texto>
          <Texto variante="etiqueta" tono="ter" style={styles.lado}>
            Conductor →
          </Texto>
        </View>
      </View>

      <View style={styles.leyenda}>
        {(Object.keys(PUNTOS) as PuntoCofre[]).map((id) => {
          const on = resaltar === id;
          if (resaltar && !on) return null;
          return (
            <View key={id} style={styles.filaLeyenda}>
              <View style={[styles.numLeyenda, on && styles.marcadorActivo]}>
                <Texto variante="etiqueta" color={on ? Tema.sobreAcento : Tema.texto} style={styles.numero}>
                  {PUNTOS[id].n}
                </Texto>
              </View>
              <Texto variante={on ? 'cuerpoFuerte' : 'detalle'} tono={on ? 'acento' : 'normal'}>
                {PUNTOS[id].nombre}
              </Texto>
            </View>
          );
        })}
        <Texto variante="detalle" tono="ter">
          Visto de frente con el cofre abierto. Esquema aproximado basado en el manual.
        </Texto>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: Spacing.two },
  lienzo: {
    width: '100%',
    aspectRatio: 1.45,
    backgroundColor: Tema.input,
    borderRadius: Radio.md,
    overflow: 'hidden',
  },
  bahia: {
    position: 'absolute',
    left: '3%',
    right: '3%',
    top: '5%',
    bottom: '12%',
    borderWidth: 2,
    borderColor: Tema.borde,
    borderRadius: 18,
    borderStyle: 'dashed',
  },
  parabrisas: { position: 'absolute', top: 2, alignSelf: 'center', fontSize: 9 },
  frente: { position: 'absolute', bottom: 18, alignSelf: 'center', fontSize: 9 },
  pieza: {
    position: 'absolute',
    backgroundColor: Tema.superficieAlta,
    borderWidth: 1,
    borderColor: Tema.borde,
  },
  piezaActiva: { borderColor: Tema.acento, borderWidth: 2, backgroundColor: Tema.acentoSuave },
  costilla: {
    position: 'absolute',
    left: '12%',
    right: '12%',
    height: 2,
    backgroundColor: Tema.borde,
  },
  terminales: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 2 },
  marcador: {
    position: 'absolute',
    backgroundColor: Tema.presionado,
    borderWidth: 1,
    borderColor: Tema.textoTer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcadorActivo: {
    backgroundColor: Tema.acento,
    borderColor: Tema.acento,
    shadowColor: Tema.acento,
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  marcadorTenue: { opacity: 0.45 },
  numero: { fontSize: 11, letterSpacing: 0 },
  numeroActivo: { fontSize: 14, letterSpacing: 0 },
  lados: {
    position: 'absolute',
    bottom: 3,
    left: '4%',
    right: '4%',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  lado: { fontSize: 9 },
  leyenda: { gap: Spacing.one + 2 },
  filaLeyenda: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  numLeyenda: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Tema.presionado,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
