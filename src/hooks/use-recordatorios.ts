import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import {
  escucharRespuestas,
  rutaDeRespuesta,
  sincronizarRecordatorios,
  useUltimaRespuesta,
} from '../../services/recordatoriosService';

const RUTAS_VALIDAS = new Set(['/', '/mantenimiento', '/gasolina', '/triaje', '/checklist']);

function abrirRuta(ruta: string | null) {
  if (ruta && RUTAS_VALIDAS.has(ruta)) router.navigate(ruta as Href);
}

/**
 * Mantiene los recordatorios al día y abre la pestaña correcta al tocar una
 * notificación. Activar solo cuando la base de datos y las pestañas ya existen.
 */
export function useRecordatorios(activo: boolean) {
  // Reprogramar al iniciar y cada vez que la app pasa a segundo plano
  // (para reflejar cargas, servicios u odómetros registrados en la sesión).
  useEffect(() => {
    if (!activo) return;
    const sincronizar = () => {
      sincronizarRecordatorios().catch((e: unknown) =>
        console.warn('[recordatorios] No se pudieron programar', e),
      );
    };
    sincronizar();
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') sincronizar();
    });
    return () => sub.remove();
  }, [activo]);

  // Notificación tocada con la app abierta o en segundo plano.
  useEffect(() => {
    if (!activo) return;
    const sub = escucharRespuestas((r) => abrirRuta(rutaDeRespuesta(r)));
    return () => sub.remove();
  }, [activo]);

  // Notificación que abrió la app desde cerrada (arranque en frío).
  const ultima = useUltimaRespuesta();
  const atendida = useRef<string | null>(null);
  useEffect(() => {
    if (!activo || !ultima) return;
    const id = ultima.notification.request.identifier + ultima.notification.date;
    if (atendida.current === id) return;
    atendida.current = id;
    abrirRuta(rutaDeRespuesta(ultima));
  }, [activo, ultima]);
}
