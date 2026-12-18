import { useEffect } from 'react';
import { AppState } from 'react-native';

import { escucharSesion, obtenerUsuario } from '../../services/authService';
import { sincronizarRecordatorios } from '../../services/recordatoriosService';
import { supabaseConfigurado } from '../../services/supabase';
import { escucharSincronizacion, sincronizarAhora } from '../../services/syncService';

/** Al volver a la app no se sincroniza más de una vez por minuto. */
const ESPERA_MINIMA_MS = 60_000;

/**
 * Sincroniza con Supabase en segundo plano: al iniciar, al iniciar sesión,
 * al volver a la app y al salir de ella. Sin sesión o sin internet no hace
 * nada (la app sigue funcionando en local). Activar cuando la base esté lista.
 */
export function useSincronizacion(activo: boolean) {
  useEffect(() => {
    if (!activo || !supabaseConfigurado) return;
    let ultimoIntento = 0;

    const intentar = (forzar: boolean) => {
      const ahora = Date.now();
      if (!forzar && ahora - ultimoIntento < ESPERA_MINIMA_MS) return;
      ultimoIntento = ahora;
      obtenerUsuario()
        .then((u) => (u ? sincronizarAhora() : null))
        .then((r) => {
          // Si llegaron servicios nuevos de la nube, se recalculan los avisos.
          if (r && r.bajados > 0) void sincronizarRecordatorios();
        })
        .catch((e: unknown) => console.warn('[sync] No se pudo sincronizar', e));
    };

    intentar(true);
    const app = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') intentar(false);
      if (estado === 'background') intentar(true);
    });
    const dejarSesion = escucharSesion((u) => {
      if (u) intentar(true);
    });
    return () => {
      app.remove();
      dejarSesion();
    };
  }, [activo]);
}

/** Vuelve a cargar la pantalla cuando una sincronización trae datos nuevos. */
export function useRecargarAlSincronizar(recargar: () => unknown) {
  useEffect(
    () =>
      escucharSincronizacion((r) => {
        if (r.bajados > 0) void recargar();
      }),
    [recargar],
  );
}
