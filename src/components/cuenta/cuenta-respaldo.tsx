import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import {
  cerrarSesion,
  crearCuenta,
  iniciarSesion,
  obtenerUsuario,
  traducirErrorAuth,
  type Usuario,
} from '../../../services/authService';
import { supabaseConfigurado } from '../../../services/supabase';
import { estadoSync, sincronizarAhora, type EstadoSync } from '../../../services/syncService';

import { Boton, Campo } from '@/components/ui/form';
import { Hoja } from '@/components/ui/hoja';
import { Icono } from '@/components/ui/icono';
import { Segmento } from '@/components/ui/segmento';
import { Tarjeta } from '@/components/ui/tarjeta';
import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';
import { fmtFechaHora, fmtNumero } from '@/utils/formato';

type Props = {
  visible: boolean;
  onCerrar: () => void;
};

type Modo = 'entrar' | 'crear';

/**
 * Cuenta y respaldo en la nube (Supabase). El padre cambia la `key` al
 * abrirla para recargar el estado.
 */
export function CuentaRespaldo({ visible, onCerrar }: Props) {
  const [cargando, setCargando] = useState(true);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [estado, setEstado] = useState<EstadoSync | null>(null);
  const [modo, setModo] = useState<Modo>('entrar');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const actualizar = useCallback(async () => {
    const [u, e] = await Promise.all([obtenerUsuario(), estadoSync()]);
    setUsuario(u);
    setEstado(e);
  }, []);

  useEffect(() => {
    let vigente = true;
    Promise.all([obtenerUsuario(), estadoSync()])
      .then(([u, e]) => {
        if (!vigente) return;
        setUsuario(u);
        setEstado(e);
      })
      .catch((e: unknown) => setError(traducirErrorAuth(e)))
      .finally(() => setCargando(false));
    return () => {
      vigente = false;
    };
  }, []);

  async function sincronizar() {
    setError(null);
    setAviso(null);
    setOcupado(true);
    try {
      const r = await sincronizarAhora();
      setAviso(
        r.subidos === 0 && r.bajados === 0
          ? 'Todo está al día.'
          : `Listo: ${fmtNumero(r.subidos)} subidos · ${fmtNumero(r.bajados)} bajados.`,
      );
      await actualizar();
    } catch (e) {
      setError(traducirErrorAuth(e));
    } finally {
      setOcupado(false);
    }
  }

  async function entrarOCrear() {
    setError(null);
    setAviso(null);
    if (!correo.trim() || !contrasena) return setError('Escribe tu correo y contraseña.');
    setOcupado(true);
    try {
      if (modo === 'crear') {
        const { requiereConfirmacion } = await crearCuenta(correo, contrasena);
        if (requiereConfirmacion) {
          setModo('entrar');
          setAviso('Cuenta creada. Abre el enlace que te enviamos por correo y después inicia sesión.');
          return;
        }
      } else {
        await iniciarSesion(correo, contrasena);
      }
      setContrasena('');
      await actualizar();
      await sincronizar();
    } catch (e) {
      setError(traducirErrorAuth(e));
    } finally {
      setOcupado(false);
    }
  }

  function confirmarSalida() {
    Alert.alert(
      'Cerrar sesión',
      'Tus datos se quedan en este teléfono, pero dejarán de respaldarse hasta que vuelvas a entrar.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar sesión',
          style: 'destructive',
          onPress: () => {
            void cerrarSesion()
              .then(actualizar)
              .catch((e: unknown) => setError(traducirErrorAuth(e)));
          },
        },
      ],
    );
  }

  return (
    <Hoja visible={visible} titulo="Cuenta y respaldo" onCerrar={onCerrar}>
      <Texto variante="detalle" tono="sec">
        Tus datos siempre se guardan primero en el teléfono y funcionan sin internet. Con una cuenta se
        respaldan en la nube y puedes recuperarlos si cambias de teléfono.
      </Texto>

      {!supabaseConfigurado ? (
        <Tarjeta borde={Tema.amarillo}>
          <Texto variante="cuerpoFuerte" tono="amarillo">
            La nube no está configurada
          </Texto>
          <Texto variante="detalle" tono="sec">
            Agrega EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY en el archivo .env y
            reinicia la app.
          </Texto>
        </Tarjeta>
      ) : cargando ? (
        <ActivityIndicator color={Tema.acento} />
      ) : usuario ? (
        <>
          <Tarjeta>
            <View style={styles.fila}>
              <View style={styles.iconoCaja}>
                <Icono icono={{ sf: 'icloud.fill', md: 'cloud_done' }} size={24} color={Tema.acento} />
              </View>
              <View style={styles.flex}>
                <Texto variante="etiqueta" tono="sec">
                  Sesión iniciada
                </Texto>
                <Texto variante="cuerpoFuerte" numberOfLines={1}>
                  {usuario.correo ?? 'Cuenta sin correo'}
                </Texto>
              </View>
            </View>
            <Texto variante="detalle" tono="sec">
              Última sincronización:{' '}
              <Texto variante="detalle">{estado?.ultima ? fmtFechaHora(estado.ultima) : 'nunca'}</Texto>
            </Texto>
            <Texto variante="detalle" tono="sec">
              Cambios por subir:{' '}
              <Texto variante="detalle" tono={estado && estado.pendientes > 0 ? 'acento' : 'normal'}>
                {fmtNumero(estado?.pendientes ?? 0)}
              </Texto>
            </Texto>
          </Tarjeta>

          {aviso && <Texto tono="verde">{aviso}</Texto>}
          {error && <Texto tono="rojo">{error}</Texto>}

          <Boton texto="Sincronizar ahora" onPress={() => void sincronizar()} cargando={ocupado} />
          <Boton texto="Cerrar sesión" variante="peligro" onPress={confirmarSalida} />
        </>
      ) : (
        <>
          <Segmento
            opciones={[
              { id: 'entrar', texto: 'Iniciar sesión' },
              { id: 'crear', texto: 'Crear cuenta' },
            ]}
            valor={modo}
            onChange={(m) => {
              setModo(m);
              setError(null);
            }}
          />
          <Campo
            etiqueta="Correo"
            valor={correo}
            onChange={setCorreo}
            teclado="email-address"
            placeholder="tu@correo.com"
            sinAutocorreccion
            autoComplete="email"
          />
          <Campo
            etiqueta="Contraseña"
            valor={contrasena}
            onChange={setContrasena}
            placeholder={modo === 'crear' ? 'Mínimo 6 caracteres' : '••••••••'}
            seguro
            sinAutocorreccion
            autoComplete={modo === 'crear' ? 'new-password' : 'password'}
          />

          {aviso && <Texto tono="verde">{aviso}</Texto>}
          {error && <Texto tono="rojo">{error}</Texto>}

          <Boton
            texto={modo === 'crear' ? 'Crear cuenta' : 'Iniciar sesión'}
            onPress={() => void entrarOCrear()}
            cargando={ocupado}
          />
          {modo === 'entrar' && (
            <Texto variante="detalle" tono="ter" style={styles.centrado}>
              Al entrar por primera vez se suben todos los datos que ya tienes en este teléfono.
            </Texto>
          )}
        </>
      )}
    </Hoja>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centrado: { textAlign: 'center' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  iconoCaja: {
    width: 44,
    height: 44,
    borderRadius: Radio.md,
    backgroundColor: Tema.acentoSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
