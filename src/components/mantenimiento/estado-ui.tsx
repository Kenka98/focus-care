import { StyleSheet, Text, View } from 'react-native';

import type { EstadoServicio, NivelEstado } from '../../../services/mantenimientoService';

import { Colors, Palette, Spacing } from '@/constants/theme';
import { fmtDuracion, fmtNumero } from '@/utils/formato';

/** Texto y color del semáforo por nivel. */
export const NIVEL: Record<NivelEstado, { texto: string; color: string }> = {
  vencido: { texto: 'Vencido', color: Palette.rojo },
  proximo: { texto: 'Próximo', color: Palette.amarillo },
  ok: { texto: 'Al corriente', color: Palette.verde },
  sin_registro: { texto: 'Sin registro', color: Colors.dark.textSecondary },
};

/** Cuánto falta (o cuánto se pasó) para el servicio. */
export function textoEstado(e: EstadoServicio): string {
  if (e.nivel === 'sin_registro') return 'Registra cuándo se hizo por última vez.';

  const partes: string[] = [];
  if (e.nivel === 'vencido') {
    if (e.kmRestantes !== null && e.kmRestantes <= 0)
      partes.push(`por ${fmtNumero(-e.kmRestantes)} km`);
    if (e.diasRestantes !== null && e.diasRestantes <= 0)
      partes.push(`hace ${fmtDuracion(e.diasRestantes)}`);
    return `Vencido ${partes.join(' y ')}`;
  }

  if (e.kmRestantes !== null) partes.push(`${fmtNumero(e.kmRestantes)} km`);
  if (e.diasRestantes !== null) partes.push(fmtDuracion(e.diasRestantes));
  if (partes.length) return `Faltan ${partes.join(' o ')}`;
  if (e.proximoKm !== null) return `Toca a los ${fmtNumero(e.proximoKm)} km`;
  return 'Al corriente';
}

export function Insignia({ nivel }: { nivel: NivelEstado }) {
  const { texto, color } = NIVEL[nivel];
  return (
    <View style={[styles.insignia, { borderColor: color }]}>
      <View style={[styles.punto, { backgroundColor: color }]} />
      <Text style={[styles.insigniaTexto, { color }]}>{texto}</Text>
    </View>
  );
}

export function Barra({ progreso, color }: { progreso: number; color: string }) {
  const pct = Math.min(1, Math.max(0, progreso)) * 100;
  return (
    <View style={styles.barraFondo}>
      <View style={[styles.barraRelleno, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  insignia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
  },
  punto: { width: 8, height: 8, borderRadius: 4 },
  insigniaTexto: { fontSize: 13, fontWeight: '700' },
  barraFondo: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.dark.backgroundSelected,
    overflow: 'hidden',
  },
  barraRelleno: { height: '100%', borderRadius: 4 },
});
