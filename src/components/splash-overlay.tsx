import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Tema } from '@/constants/theme';

const DURACION = 500;

const salida = new Keyframe({
  0: { opacity: 1, transform: [{ scale: 1 }] },
  100: { opacity: 0, transform: [{ scale: 1.15 }], easing: Easing.out(Easing.cubic) },
});

/**
 * Continúa la pantalla de carga nativa (mismo ícono y fondo grafito) y se
 * desvanece al montar la app, para que la transición no dé un salto.
 */
export function AnimatedSplashOverlay() {
  const [animar, setAnimar] = useState(false);
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  const icono = <Image style={styles.icono} source={require('@/assets/images/splash-icon.png')} />;

  return animar ? (
    <Animated.View
      entering={salida.duration(DURACION).withCallback((terminado) => {
        'worklet';
        if (terminado) scheduleOnRN(setVisible, false);
      })}
      style={styles.overlay}>
      {icono}
    </Animated.View>
  ) : (
    <View
      onLayout={() => {
        SplashScreen.hideAsync().finally(() => setAnimar(true));
      }}
      style={styles.overlay}>
      {icono}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Tema.fondo,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  icono: { width: 160, height: 160 },
});
