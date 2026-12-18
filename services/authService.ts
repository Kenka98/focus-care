/**
 * Cuenta de usuario (correo y contraseña) con Supabase Auth.
 */
import { supabase } from './supabase';

export type Usuario = { id: string; correo: string | null };

function requerirCliente() {
  if (!supabase) {
    throw new Error(
      'La nube no está configurada. Agrega EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
    );
  }
  return supabase;
}

/** Traduce los errores más comunes de Supabase Auth. */
export function traducirErrorAuth(e: unknown): string {
  const mensaje = e instanceof Error ? e.message : String(e);
  const m = mensaje.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('email not confirmed'))
    return 'Confirma tu correo: abre el enlace que te enviamos y vuelve a intentar.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'Ya existe una cuenta con ese correo. Inicia sesión.';
  if (m.includes('password should be at least') || m.includes('weak password'))
    return 'La contraseña es muy corta o débil (mínimo 6 caracteres).';
  if (m.includes('unable to validate email') || m.includes('invalid email'))
    return 'El correo no es válido.';
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Demasiados intentos. Espera unos minutos.';
  if (m.includes('network request failed') || m.includes('fetch'))
    return 'Sin conexión a internet. Intenta de nuevo cuando tengas señal.';
  return mensaje;
}

export async function obtenerUsuario(): Promise<Usuario | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  const u = data.session?.user;
  return u ? { id: u.id, correo: u.email ?? null } : null;
}

export async function iniciarSesion(correo: string, contrasena: string): Promise<Usuario> {
  const { data, error } = await requerirCliente().auth.signInWithPassword({
    email: correo.trim().toLowerCase(),
    password: contrasena,
  });
  if (error) throw new Error(traducirErrorAuth(error));
  return { id: data.user.id, correo: data.user.email ?? null };
}

/**
 * Crea la cuenta. Si el proyecto pide confirmar el correo, no hay sesión
 * todavía y se regresa `requiereConfirmacion: true`.
 */
export async function crearCuenta(
  correo: string,
  contrasena: string,
): Promise<{ requiereConfirmacion: boolean }> {
  const { data, error } = await requerirCliente().auth.signUp({
    email: correo.trim().toLowerCase(),
    password: contrasena,
  });
  if (error) throw new Error(traducirErrorAuth(error));
  return { requiereConfirmacion: !data.session };
}

/** Cierra la sesión. Los datos locales se conservan en el teléfono. */
export async function cerrarSesion(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(traducirErrorAuth(error));
}

/** Avisa cuando se inicia o cierra sesión. Regresa la función para dejar de escuchar. */
export function escucharSesion(cb: (usuario: Usuario | null) => void): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_evento, sesion) => {
    const u = sesion?.user;
    cb(u ? { id: u.id, correo: u.email ?? null } : null);
  });
  return () => data.subscription.unsubscribe();
}
