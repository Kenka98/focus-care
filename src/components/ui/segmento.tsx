import { Pressable, StyleSheet, View } from 'react-native';

import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';

type Props<T extends string> = {
  opciones: { id: T; texto: string }[];
  valor: T;
  onChange: (id: T) => void;
};

/** Selector de 2-3 vistas dentro de una pantalla. */
export function Segmento<T extends string>({ opciones, valor, onChange }: Props<T>) {
  return (
    <View style={styles.contenedor} accessibilityRole="tablist">
      {opciones.map((o) => {
        const activo = o.id === valor;
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: activo }}
            style={[styles.opcion, activo && styles.activa]}>
            <Texto variante="cuerpoFuerte" color={activo ? Tema.sobreAcento : Tema.textoSec}>
              {o.texto}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flexDirection: 'row',
    backgroundColor: Tema.superficie,
    borderRadius: Radio.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Tema.borde,
    padding: Spacing.one,
    gap: Spacing.one,
  },
  opcion: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radio.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activa: { backgroundColor: Tema.acento },
});
