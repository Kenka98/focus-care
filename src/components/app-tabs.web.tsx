import { Tabs, TabList, TabTrigger, TabSlot, type TabTriggerSlotProps, type TabListProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';

/** Pestañas para web (la app es móvil; esto solo permite abrirla en el navegador). */
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton>Resumen</TabButton>
          </TabTrigger>
          <TabTrigger name="mantenimiento" href="/mantenimiento" asChild>
            <TabButton>Mantenimiento</TabButton>
          </TabTrigger>
          <TabTrigger name="gasolina" href="/gasolina" asChild>
            <TabButton>Gasolina</TabButton>
          </TabTrigger>
          <TabTrigger name="triaje" href="/triaje" asChild>
            <TabButton>Triaje</TabButton>
          </TabTrigger>
          <TabTrigger name="checklist" href="/checklist" asChild>
            <TabButton>Checklist</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'>;

export function TabButton({ children, isFocused, ...props }: TabButtonProps) {
  return (
    <Pressable {...props} style={[styles.boton, isFocused && styles.botonActivo]}>
      <Texto variante="detalle" color={isFocused ? Tema.sobreAcento : Tema.textoSec}>
        {children}
      </Texto>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={styles.contenedor}>
      <View style={styles.barra}>
        <Texto variante="etiqueta" tono="acento" style={styles.marca}>
          Focus Care
        </Texto>
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    position: 'absolute',
    width: '100%',
    padding: Spacing.three,
    alignItems: 'center',
  },
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Radio.pill,
    backgroundColor: Tema.superficie,
    maxWidth: 800,
    width: '100%',
  },
  marca: { marginRight: 'auto' },
  boton: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.three, borderRadius: Radio.pill },
  botonActivo: { backgroundColor: Tema.acento },
});
