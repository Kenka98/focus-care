import { DarkTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { initDb } from '../../db/database';

import { AnimatedSplashOverlay } from '@/components/splash-overlay';
import AppTabs from '@/components/app-tabs';
import { Colors, Palette, Spacing } from '@/constants/theme';
import { useRecordatorios } from '@/hooks/use-recordatorios';
import { useSincronizacion } from '@/hooks/use-sincronizacion';

SplashScreen.preventAutoHideAsync();

type EstadoDb = { estado: 'cargando' } | { estado: 'listo' } | { estado: 'error'; mensaje: string };

export default function RootLayout() {
  const [db, setDb] = useState<EstadoDb>({ estado: 'cargando' });

  const abrirDb = useCallback(() => {
    initDb()
      .then(() => setDb({ estado: 'listo' }))
      .catch((e: unknown) =>
        setDb({ estado: 'error', mensaje: e instanceof Error ? e.message : String(e) }),
      );
  }, []);

  useEffect(abrirDb, [abrirDb]);
  useRecordatorios(db.estado === 'listo');
  useSincronizacion(db.estado === 'listo');

  const reintentar = () => {
    setDb({ estado: 'cargando' });
    abrirDb();
  };

  return (
    <ThemeProvider value={DarkTheme}>
      <StatusBar style="light" />
      {db.estado === 'listo' ? (
        <AppTabs />
      ) : (
        <View style={styles.centro}>
          {db.estado === 'cargando' ? (
            <ActivityIndicator size="large" color={Palette.primary} />
          ) : (
            <>
              <Text style={styles.titulo}>No se pudo abrir la base de datos</Text>
              <Text style={styles.detalle}>{db.mensaje}</Text>
              <Pressable
                onPress={reintentar}
                style={({ pressed }) => [styles.boton, pressed && styles.botonPresionado]}>
                <Text style={styles.botonTexto}>Reintentar</Text>
              </Pressable>
            </>
          )}
        </View>
      )}
      <AnimatedSplashOverlay />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    backgroundColor: Colors.dark.background,
  },
  titulo: { color: Colors.dark.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  detalle: { color: Colors.dark.textSecondary, fontSize: 14, textAlign: 'center' },
  boton: {
    backgroundColor: Palette.primary,
    borderRadius: 14,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.five,
  },
  botonPresionado: { backgroundColor: Palette.primaryPressed },
  botonTexto: { color: Palette.onPrimary, fontSize: 18, fontWeight: '700' },
});
