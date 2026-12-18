import { NativeTabs } from 'expo-router/native-tabs';

import { Tema } from '@/constants/theme';

export default function AppTabs() {
  return (
    <NativeTabs
      backgroundColor={Tema.superficie}
      indicatorColor={Tema.acentoSuave}
      rippleColor={Tema.presionado}
      iconColor={{ default: Tema.textoTer, selected: Tema.acento }}
      labelStyle={{
        default: { color: Tema.textoTer, fontWeight: '600' },
        selected: { color: Tema.texto, fontWeight: '800' },
      }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Resumen</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="mantenimiento">
        <NativeTabs.Trigger.Label>Mantenimiento</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="wrench.and.screwdriver.fill" md="build" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="gasolina">
        <NativeTabs.Trigger.Label>Gasolina</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="fuelpump.fill" md="local_gas_station" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="triaje">
        <NativeTabs.Trigger.Label>Triaje</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="stethoscope" md="stethoscope" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="checklist">
        <NativeTabs.Trigger.Label>Checklist</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
