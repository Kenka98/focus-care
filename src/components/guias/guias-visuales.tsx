import { StyleSheet, View } from 'react-native';

import type { GuiaVisual } from '../../../services/guias';

import { GuiaBalatas, GuiaBayoneta, GuiaFugas, GuiaLlantas } from '@/components/guias/ilustraciones';
import { MapaCofre } from '@/components/guias/mapa-cofre';
import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';

const TITULO: Record<GuiaVisual['tipo'], string> = {
  cofre: '¿Dónde está?',
  bayoneta: '¿Cómo se debe ver la bayoneta?',
  llantas: '¿Cómo leer el desgaste de la llanta?',
  balatas: '¿Cuánto material le queda a la balata?',
  fugas: '¿De qué es la mancha?',
};

function Guia({ guia }: { guia: GuiaVisual }) {
  switch (guia.tipo) {
    case 'cofre':
      return <MapaCofre resaltar={guia.punto} />;
    case 'bayoneta':
      return <GuiaBayoneta />;
    case 'llantas':
      return <GuiaLlantas />;
    case 'balatas':
      return <GuiaBalatas />;
    case 'fugas':
      return <GuiaFugas />;
  }
}

/** Muestra las guías visuales indicadas por un catálogo (checklist o triaje). */
export function GuiasVisuales({ guias }: { guias: GuiaVisual[] }) {
  if (guias.length === 0) return null;
  return (
    <View style={styles.lista}>
      {guias.map((g, i) => (
        <View key={`${g.tipo}-${i}`} style={styles.panel}>
          <Texto variante="etiqueta" tono="acento">
            {TITULO[g.tipo]}
          </Texto>
          <Guia guia={g} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { gap: Spacing.three },
  panel: {
    gap: Spacing.two + 4,
    padding: Spacing.three,
    borderRadius: Radio.md,
    backgroundColor: Tema.fondo,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Tema.borde,
  },
});
