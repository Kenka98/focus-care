/**
 * Recordatorios locales con expo-notifications.
 *
 * Estrategia: cada sincronización cancela todo lo programado y vuelve a
 * programar a partir de los datos actuales. Así los avisos siempre reflejan
 * el último servicio, carga u odómetro registrado.
 *
 * Solo notificaciones LOCALES (funcionan en Expo Go). Nada de push remoto.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import {
  guardarAjuste,
  obtenerAjuste,
  obtenerCargas,
  obtenerMantenimientos,
  obtenerOdometroActual,
} from './carRepository';
import { calcularEstadoServicios, estadoBateria } from './mantenimientoService';
import {
  estimarKmPorDia,
  planificarRecordatorios,
  PREFERENCIAS_DEFECTO,
  type PreferenciasRecordatorios,
  type RecordatorioPlaneado,
} from './recordatoriosPlan';

export { PREFERENCIAS_DEFECTO, type PreferenciasRecordatorios, type RecordatorioPlaneado };

const CLAVE_AJUSTES = 'recordatorios';
const CANAL_ANDROID = 'recordatorios';

// ---------------------------------------------------------------------------
// Configuración y permisos
// ---------------------------------------------------------------------------

let configurado = false;

/** Llamar una vez al iniciar la app (antes de programar). */
export async function configurarNotificaciones(): Promise<void> {
  if (configurado) return;
  configurado = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL_ANDROID, {
      name: 'Recordatorios de mantenimiento',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export type EstadoPermiso = 'concedido' | 'denegado' | 'sin_preguntar';

export async function estadoPermiso(): Promise<EstadoPermiso> {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (granted) return 'concedido';
  return canAskAgain ? 'sin_preguntar' : 'denegado';
}

/** Pide permiso si hace falta. Regresa `true` si quedó concedido. */
export async function solicitarPermiso(): Promise<boolean> {
  const actual = await Notifications.getPermissionsAsync();
  if (actual.granted) return true;
  if (!actual.canAskAgain) return false;
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

// ---------------------------------------------------------------------------
// Preferencias
// ---------------------------------------------------------------------------

export function obtenerPreferencias(): Promise<PreferenciasRecordatorios> {
  return obtenerAjuste(CLAVE_AJUSTES, PREFERENCIAS_DEFECTO);
}

export async function guardarPreferencias(p: PreferenciasRecordatorios): Promise<void> {
  await guardarAjuste(CLAVE_AJUSTES, p);
}

// ---------------------------------------------------------------------------
// Programación
// ---------------------------------------------------------------------------

function trigger(r: RecordatorioPlaneado): Notifications.NotificationTriggerInput {
  const channelId = Platform.OS === 'android' ? CANAL_ANDROID : undefined;
  if (r.tipo === 'semanal') {
    return {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: r.diaSemana,
      hour: r.hora,
      minute: 0,
      channelId,
    };
  }
  return { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.fecha, channelId };
}

let enCurso: Promise<RecordatorioPlaneado[]> | null = null;

/**
 * Recalcula y reprograma todos los recordatorios.
 * Si no hay permiso o están desactivados, solo cancela los existentes.
 * Regresa lo que quedó programado.
 */
export function sincronizarRecordatorios(): Promise<RecordatorioPlaneado[]> {
  // Evita sincronizaciones simultáneas (inicio + cambio de AppState).
  enCurso ??= sincronizar().finally(() => {
    enCurso = null;
  });
  return enCurso;
}

async function sincronizar(): Promise<RecordatorioPlaneado[]> {
  await configurarNotificaciones();
  await Notifications.cancelAllScheduledNotificationsAsync();

  const preferencias = await obtenerPreferencias();
  if (!preferencias.activado) return [];
  if ((await estadoPermiso()) !== 'concedido') return [];

  const [historial, odometro, cargas] = await Promise.all([
    obtenerMantenimientos(),
    obtenerOdometroActual(),
    obtenerCargas(),
  ]);

  const plan = planificarRecordatorios({
    preferencias,
    estados: calcularEstadoServicios(historial, odometro),
    bateria: estadoBateria(),
    kmPorDia: estimarKmPorDia(cargas),
  });

  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.titulo, body: r.cuerpo, data: { ruta: r.ruta } },
      trigger: trigger(r),
    });
  }
  return plan;
}

/** Notificación de prueba en 5 segundos, para verificar permisos y sonido. */
export async function enviarPrueba(): Promise<void> {
  await configurarNotificaciones();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Focus Care',
      body: 'Así se verán tus recordatorios de mantenimiento.',
      data: { ruta: '/' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId: Platform.OS === 'android' ? CANAL_ANDROID : undefined,
    },
  });
}

/** Ruta a abrir cuando el usuario toca una notificación. */
export function rutaDeRespuesta(respuesta: Notifications.NotificationResponse): string | null {
  const ruta: unknown = respuesta.notification.request.content.data?.ruta;
  return typeof ruta === 'string' ? ruta : null;
}

export const escucharRespuestas = Notifications.addNotificationResponseReceivedListener;

export const useUltimaRespuesta = Notifications.useLastNotificationResponse;
