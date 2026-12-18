import { StyleSheet, View } from 'react-native';

import type { EstadoServicio, NivelEstado } from '../../../services/mantenimientoService';

import { BarraSegmentos } from '@/components/ui/medidor';
import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';
import { fmtDuracion, fmtNumero } from '@/utils/formato';

/** Texto y color del semáforo por nivel. */
export const NIVEL: Record<NivelEstado, { texto: string; color: string }> = {
  vencido: { texto: 'Vencido', color: Tema.rojo },
  proximo: { texto: 'Próximo', color: Tema.amarillo },
  ok: { texto: 'Al corriente', color: Tema.verde },
  sin_registro: { texto: 'Sin registro', color: Tema.textoTer },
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

/** Indicador de nivel con punto de color, estilo testigo del tablero. */
export function Insignia({ nivel }: { nivel: NivelEstado }) {
  const { texto, color } = NIVEL[nivel];
  return (
    <View style={[styles.insignia, { borderColor: color }]}>
      <View style={[styles.punto, { backgroundColor: color, shadowColor: color }]} />
      <Texto variante="etiqueta" color={color} style={styles.texto}>
        {texto}
      </Texto>
    </View>
  );
}

/** Barra de progreso del sistema (segmentada). */
export function Barra({ progreso, color }: { progreso: number; color: string }) {
  return <BarraSegmentos progreso={progreso} color={color} />;
}

const styles = StyleSheet.create({
  insignia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    borderWidth: 1,
    borderRadius: Radio.pill,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
  },
  punto: {
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowOpacity: 0.9,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
  texto: { fontSize: 11, letterSpacing: 0.8 },
});
