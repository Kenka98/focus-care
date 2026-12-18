/**
 * Cliente de Supabase (respaldo y sincronización en la nube).
 *
 * - Credenciales públicas por variables de entorno (ver `.env.example`):
 *   EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
 *   Nunca usar la clave `service_role` / secreta en la app.
 * - La sesión se guarda en `expo-sqlite/kv-store` (reemplazo de AsyncStorage
 *   incluido en expo-sqlite), sin librerías extra.
 * - Si faltan las variables, `supabase` es `null` y la app sigue funcionando
 *   solo en local.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import AlmacenSesion from 'expo-sqlite/kv-store';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const clavePublica = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigurado = Boolean(url && clavePublica);

export const supabase: SupabaseClient | null =
  url && clavePublica
    ? createClient(url, clavePublica, {
        auth: {
          storage: AlmacenSesion,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

// Renueva el token solo con la app en primer plano (recomendación de Supabase).
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (estado) => {
    if (estado === 'active') void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}
