/**
 * Ilustraciones "cómo se debe ver" dibujadas con vistas (sin imágenes).
 * Cada una compara el estado correcto contra los problemas comunes.
 */
import type { ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';

import { Texto } from '@/components/ui/texto';
import { Spacing, Tema } from '@/constants/theme';

const pct = (n: number): DimensionValue => `${n}%`;

type Veredicto = 'bien' | 'atencion' | 'mal';
const COLOR_VEREDICTO: Record<Veredicto, string> = {
  bien: Tema.verde,
  atencion: Tema.amarillo,
  mal: Tema.rojo,
};

/** Renglón: dibujo arriba, título con punto de color y explicación. */
function Caso({
  titulo,
  detalle,
  veredicto,
  children,
}: {
  titulo: string;
  detalle: string;
  veredicto: Veredicto;
  children: ReactNode;
}) {
  const color = COLOR_VEREDICTO[veredicto];
  return (
    <View style={styles.caso}>
      {children}
      <View style={styles.filaTitulo}>
        <View style={[styles.punto, { backgroundColor: color }]} />
        <Texto variante="cuerpoFuerte" color={color}>
          {titulo}
        </Texto>
      </View>
      <Texto variante="detalle" tono="sec">
        {detalle}
      </Texto>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Bayoneta del aceite
// ---------------------------------------------------------------------------

const MAX = 52; // % desde el lado del mango
const MIN = 78;
const MIEL = '#C9922E';
const NEGRO = '#18130E';

/** Punta de la bayoneta (zoom). La punta está a la derecha. */
function PuntaBayoneta({ nivel, colorAceite }: { nivel: number; colorAceite: string }) {
  return (
    <View style={styles.bayoneta}>
      <View style={styles.varilla} />
      {/* Película de aceite: desde el nivel hasta la punta */}
      <View
        style={[
          styles.pelicula,
          { left: pct(nivel), backgroundColor: colorAceite, borderColor: colorAceite === NEGRO ? Tema.textoTer : colorAceite },
        ]}
      />
      {/* Zona entre marcas */}
      <View style={[styles.zonaMarcas, { left: pct(MAX), width: pct(MIN - MAX) }]} />
      <View style={[styles.marca, { left: pct(MAX) }]} />
      <View style={[styles.marca, { left: pct(MIN) }]} />
      <Texto variante="etiqueta" tono="sec" style={[styles.textoMarca, { left: pct(MAX - 4) }]}>
        MAX
      </Texto>
      <Texto variante="etiqueta" tono="sec" style={[styles.textoMarca, { left: pct(MIN - 3) }]}>
        MIN
      </Texto>
    </View>
  );
}

export function GuiaBayoneta() {
  return (
    <View style={styles.guia}>
      <Texto variante="detalle" tono="sec">
        Punta de la bayoneta después de limpiarla, meterla hasta el fondo y sacarla (motor frío o apagado
        unos minutos, auto en plano).
      </Texto>
      <Caso titulo="Nivel correcto" veredicto="bien" detalle="El aceite llega entre MIN y MAX. Color miel o café claro.">
        <PuntaBayoneta nivel={63} colorAceite={MIEL} />
      </Caso>
      <Caso
        titulo="Nivel bajo"
        veredicto="mal"
        detalle="Por debajo de MIN: rellena con 5W-20 (WSS-M2C945-A) poco a poco, sin pasar de MAX.">
        <PuntaBayoneta nivel={88} colorAceite={MIEL} />
      </Caso>
      <Caso
        titulo="Arriba de MAX"
        veredicto="mal"
        detalle="El exceso de aceite puede dañar el motor (según el manual). Pide que lo ajusten.">
        <PuntaBayoneta nivel={38} colorAceite={MIEL} />
      </Caso>
      <Caso
        titulo="Negro y espeso"
        veredicto="atencion"
        detalle="El nivel puede estar bien, pero el aceite está gastado: programa el cambio pronto.">
        <PuntaBayoneta nivel={63} colorAceite={NEGRO} />
      </Caso>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Desgaste de llantas (corte transversal de la banda de rodamiento)
// ---------------------------------------------------------------------------

function PerfilLlanta({ perfil, color }: { perfil: number[]; color: string }) {
  return (
    <View style={styles.llanta}>
      <View style={styles.perfil}>
        {perfil.map((h, i) => (
          <View key={i} style={[styles.taco, { height: pct(h * 100), backgroundColor: color }]} />
        ))}
      </View>
      <View style={styles.carcasa} />
    </View>
  );
}

export function GuiaLlantas() {
  return (
    <View style={styles.guia}>
      <Texto variante="detalle" tono="sec">
        Corte de la banda de rodamiento visto de frente. La altura de cada bloque es la profundidad del dibujo.
      </Texto>
      <Caso titulo="Desgaste parejo" veredicto="bien" detalle="Toda la banda a la misma altura. Presión y alineación correctas.">
        <PerfilLlanta perfil={[1, 1, 1, 1, 1, 1, 1]} color={Tema.verde} />
      </Caso>
      <Caso
        titulo="Gastada en ambos bordes"
        veredicto="atencion"
        detalle="Presión baja: el centro no apoya. Ajusta a la presión de la etiqueta del pilar de la puerta.">
        <PerfilLlanta perfil={[0.4, 0.7, 1, 1, 1, 0.7, 0.4]} color={Tema.amarillo} />
      </Caso>
      <Caso titulo="Gastada en el centro" veredicto="atencion" detalle="Presión de más: revisa con la llanta fría.">
        <PerfilLlanta perfil={[1, 0.8, 0.55, 0.42, 0.55, 0.8, 1]} color={Tema.amarillo} />
      </Caso>
      <Caso
        titulo="Gastada de un solo lado"
        veredicto="atencion"
        detalle="Alineación desajustada (baches, topes). Pide alineación y revisión de suspensión.">
        <PerfilLlanta perfil={[0.35, 0.5, 0.65, 0.8, 0.95, 1, 1]} color={Tema.amarillo} />
      </Caso>
      <Caso
        titulo="Casi lisa o con chipote en el costado"
        veredicto="mal"
        detalle="Si el dibujo llega a los testigos de desgaste (barras en las ranuras, ~1.6 mm) o hay un chipote, cámbiala: riesgo de reventón.">
        <PerfilLlanta perfil={[0.18, 0.2, 0.22, 0.2, 0.22, 0.2, 0.18]} color={Tema.rojo} />
      </Caso>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Grosor de balatas
// ---------------------------------------------------------------------------

function Balata({ grosor, color }: { grosor: number; color: string }) {
  return (
    <View style={styles.freno}>
      <View style={styles.disco} />
      <View style={[styles.material, { width: grosor * 6, backgroundColor: color }]} />
      <View style={styles.placa} />
      <Texto variante="numero" color={color} style={styles.mm}>
        {grosor} mm
      </Texto>
    </View>
  );
}

export function GuiaBalatas() {
  return (
    <View style={styles.guia}>
      <Texto variante="detalle" tono="sec">
        Vista lateral: disco (gris), material de fricción (color) y placa metálica. Se ve por los rayos del rin
        o con la llanta desmontada.
      </Texto>
      <Caso titulo="Balata en buen estado" veredicto="bien" detalle="Material grueso, alrededor de 10 mm.">
        <Balata grosor={10} color={Tema.verde} />
      </Caso>
      <Caso titulo="Por cambiar" veredicto="atencion" detalle="Con 3 mm o menos, agenda el cambio. Suele empezar a chillar.">
        <Balata grosor={3} color={Tema.amarillo} />
      </Caso>
      <Caso
        titulo="Metal con metal"
        veredicto="mal"
        detalle="Sin material: la placa raspa el disco (ruido metálico). Maneja solo lo indispensable hasta el taller.">
        <Balata grosor={0.5} color={Tema.rojo} />
      </Caso>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Colores de fugas
// ---------------------------------------------------------------------------

const FUGAS: { color: string; borde?: string; nombre: string; detalle: string; veredicto: Veredicto }[] = [
  {
    color: 'rgba(200, 225, 255, 0.25)',
    borde: '#9FB8D6',
    nombre: 'Transparente, sin olor (lado del pasajero)',
    detalle: 'Agua del aire acondicionado. Normal.',
    veredicto: 'bien',
  },
  {
    color: '#F28C28',
    nombre: 'Naranja o rosa, olor dulce',
    detalle: 'Anticongelante. Vigila la temperatura y revisa el depósito con el motor frío.',
    veredicto: 'mal',
  },
  {
    color: '#3B2A1A',
    borde: '#6B5440',
    nombre: 'Café o negro, aceitoso',
    detalle: 'Aceite de motor. Revisa el nivel con la bayoneta cada semana hasta repararlo.',
    veredicto: 'atencion',
  },
  {
    color: '#E8D27A',
    nombre: 'Amarillo claro y resbaloso, cerca de una rueda',
    detalle: 'Posible líquido de frenos. No manejes si el pedal se siente esponjoso.',
    veredicto: 'mal',
  },
  {
    color: '#B3261E',
    nombre: 'Rojizo',
    detalle: 'Posible líquido de transmisión. Llévalo a revisar.',
    veredicto: 'atencion',
  },
  {
    color: '#3FA7E0',
    nombre: 'Azul o verde claro',
    detalle: 'Líquido limpiaparabrisas. No afecta el manejo.',
    veredicto: 'bien',
  },
];

export function GuiaFugas() {
  return (
    <View style={styles.guia}>
      <Texto variante="detalle" tono="sec">
        Truco: deja un cartón blanco debajo del motor toda la noche para ver el color y la ubicación de la mancha.
      </Texto>
      {FUGAS.map((f) => (
        <View key={f.nombre} style={styles.fuga}>
          <View style={[styles.gota, { backgroundColor: f.color, borderColor: f.borde ?? f.color }]} />
          <View style={styles.flex}>
            <View style={styles.filaTitulo}>
              <View style={[styles.punto, { backgroundColor: COLOR_VEREDICTO[f.veredicto] }]} />
              <Texto variante="cuerpoFuerte" style={styles.flex}>
                {f.nombre}
              </Texto>
            </View>
            <Texto variante="detalle" tono="sec">
              {f.detalle}
            </Texto>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  guia: { gap: Spacing.three },
  caso: { gap: Spacing.one + 2 },
  filaTitulo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  punto: { width: 10, height: 10, borderRadius: 5 },

  // Bayoneta
  bayoneta: { height: 44, justifyContent: 'center' },
  varilla: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 18,
    height: 8,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: '#8A939E',
  },
  pelicula: {
    position: 'absolute',
    right: 0,
    top: 16,
    height: 12,
    borderRadius: 4,
    borderWidth: 1,
  },
  zonaMarcas: {
    position: 'absolute',
    top: 14,
    height: 16,
    borderWidth: 1,
    borderColor: Tema.textoSec,
    borderStyle: 'dashed',
    borderRadius: 2,
  },
  marca: { position: 'absolute', top: 10, width: 2, height: 24, backgroundColor: Tema.texto },
  textoMarca: { position: 'absolute', top: -4, fontSize: 9, letterSpacing: 0.5 },

  // Llantas
  llanta: { height: 56, justifyContent: 'flex-end' },
  perfil: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 36, paddingHorizontal: Spacing.two },
  taco: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  carcasa: { height: 12, backgroundColor: '#2C3138', borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },

  // Balatas
  freno: { flexDirection: 'row', alignItems: 'center', height: 64, gap: 0 },
  disco: { width: 14, height: 64, borderRadius: 3, backgroundColor: '#8A939E' },
  material: { height: 46, marginLeft: 3, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, minWidth: 3 },
  placa: { width: 10, height: 54, backgroundColor: '#4A515B', borderRadius: 2 },
  mm: { marginLeft: Spacing.three },

  // Fugas
  fuga: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  gota: {
    width: 30,
    height: 30,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 15,
    borderBottomLeftRadius: 15,
    borderBottomRightRadius: 15,
    transform: [{ rotate: '45deg' }],
    borderWidth: 1.5,
    marginTop: 4,
    marginLeft: 4,
  },
});

