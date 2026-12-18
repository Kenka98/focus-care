import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tema } from '@/constants/theme';

type MedidorProps = {
  /** Diámetro en px. */
  tamano: number;
  /** 0 = vacío, 1 = lleno. Se recorta a [0, 1]. */
  progreso: number | null;
  color: string;
  /** Pinta en rojo la última parte del arco (zona roja de un tacómetro). */
  zonaRoja?: boolean;
  /** Contenido en el centro (número, unidad). */
  children?: ReactNode;
  marcas?: number;
};

const BARRIDO = 240; // grados del arco, abierto hacia abajo
const INICIO_ZONA_ROJA = 0.82;

/**
 * Medidor estilo tacómetro hecho con marcas (sin SVG).
 * Cada marca es una vista rotada alrededor del centro.
 */
export function Medidor({
  tamano,
  progreso,
  color,
  zonaRoja = false,
  children,
  marcas = 31,
}: MedidorProps) {
  const valor = progreso === null ? 0 : Math.min(1, Math.max(0, progreso));
  const largoCorta = tamano * 0.06;
  const largoLarga = tamano * 0.095;
  const grosor = Math.max(3, tamano * 0.016);

  return (
    <View style={{ width: tamano, height: tamano }} accessibilityRole="progressbar">
      {Array.from({ length: marcas }, (_, i) => {
        const f = i / (marcas - 1);
        const angulo = -BARRIDO / 2 + f * BARRIDO;
        const larga = i % 5 === 0;
        const encendida = progreso !== null && f <= valor + 1e-6;
        const roja = zonaRoja && f >= INICIO_ZONA_ROJA;
        const colorMarca = encendida ? (roja ? Tema.rojo : color) : roja ? 'rgba(240,68,56,0.28)' : Tema.borde;
        return (
          <View key={i} style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${angulo}deg` }] }]}>
            <View
              style={{
                position: 'absolute',
                top: tamano * 0.02,
                left: tamano / 2 - grosor / 2,
                width: grosor,
                height: larga ? largoLarga : largoCorta,
                borderRadius: grosor / 2,
                backgroundColor: colorMarca,
              }}
            />
          </View>
        );
      })}
      <View style={[StyleSheet.absoluteFill, styles.centro]}>{children}</View>
    </View>
  );
}

type BarraProps = {
  progreso: number | null;
  color: string;
  segmentos?: number;
};

/** Barra horizontal segmentada (como un indicador LED). */
export function BarraSegmentos({ progreso, color, segmentos = 20 }: BarraProps) {
  const valor = progreso === null ? 0 : Math.min(1, Math.max(0, progreso));
  const encendidos = Math.round(valor * segmentos);
  return (
    <View style={styles.barra} accessibilityRole="progressbar">
      {Array.from({ length: segmentos }, (_, i) => (
        <View
          key={i}
          style={[styles.segmento, { backgroundColor: i < encendidos ? color : Tema.borde }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  centro: { alignItems: 'center', justifyContent: 'center' },
  barra: { flexDirection: 'row', gap: 3, height: 8 },
  segmento: { flex: 1, borderRadius: 2 },
});
