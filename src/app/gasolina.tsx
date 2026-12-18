import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import {
  calcularRendimientoKmL,
  eliminarCarga,
  obtenerCargas,
  type CargaGasolina,
} from '../../services/carRepository';

import { FormularioCarga } from '@/components/gasolina/formulario-carga';
import { BotonFlotante } from '@/components/ui/boton-flotante';
import { Icono } from '@/components/ui/icono';
import { Medidor } from '@/components/ui/medidor';
import { Pantalla } from '@/components/ui/pantalla';
import { Stat } from '@/components/ui/stat';
import { Tarjeta } from '@/components/ui/tarjeta';
import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';
import { useRecargarAlSincronizar } from '@/hooks/use-sincronizacion';
import { fmtFecha, fmtMxn, fmtNumero } from '@/utils/formato';

/** Escala del medidor: 0 a 20 km/L (el Focus 2.0 ronda 10-16 km/L). */
const ESCALA_KM_L = 20;

export default function GasolinaScreen() {
  const [cargas, setCargas] = useState<CargaGasolina[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const [formAbierto, setFormAbierto] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editando, setEditando] = useState<CargaGasolina | null>(null);

  const recargar = useCallback(async () => {
    try {
      setCargas(await obtenerCargas());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void recargar();
    }, [recargar]),
  );
  useRecargarAlSincronizar(recargar);

  const rendimiento = useMemo(() => calcularRendimientoKmL(cargas), [cargas]);

  function abrirFormulario(carga: CargaGasolina | null) {
    setEditando(carga);
    setFormKey((k) => k + 1);
    setFormAbierto(true);
    setMensaje(null);
  }

  function onEliminar(carga: CargaGasolina) {
    Alert.alert(
      'Eliminar carga',
      `¿Eliminar la carga del ${fmtFecha(carga.fecha)} (${fmtNumero(carga.odometroKm)} km)?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            setFormAbierto(false);
            void eliminarCarga(carga.id).then(recargar);
          },
        },
      ],
    );
  }

  return (
    <Pantalla
      titulo="Gasolina"
      conBotonFlotante
      fuera={
        <>
          <BotonFlotante etiqueta="Registrar carga" onPress={() => abrirFormulario(null)} />
          <FormularioCarga
            key={formKey}
            visible={formAbierto}
            carga={editando}
            cargas={cargas}
            onCerrar={() => setFormAbierto(false)}
            onEliminar={onEliminar}
            onGuardado={(m) => {
              setFormAbierto(false);
              setMensaje(m);
              void recargar();
            }}
          />
        </>
      }>
      {/* Medidor de rendimiento */}
      <Tarjeta style={styles.tablero}>
        <Medidor
          tamano={220}
          progreso={rendimiento.promedioKmL !== null ? rendimiento.promedioKmL / ESCALA_KM_L : null}
          color={Tema.acento}>
          <Texto variante="etiqueta" tono="sec">
            Promedio
          </Texto>
          <Texto variante="display">
            {rendimiento.promedioKmL !== null ? fmtNumero(rendimiento.promedioKmL, 1) : '—'}
          </Texto>
          <Texto variante="cuerpoFuerte" tono="ter">
            km/L
          </Texto>
        </Medidor>
        {rendimiento.promedioKmL === null && (
          <Texto variante="detalle" tono="sec" style={styles.centrado}>
            Se calcula entre dos cargas con tanque lleno. Registra al menos dos llenados con el botón +.
          </Texto>
        )}
      </Tarjeta>

      <View style={styles.filaStats}>
        <Stat
          etiqueta="Último"
          valor={rendimiento.ultimoKmL !== null ? fmtNumero(rendimiento.ultimoKmL, 1) : '—'}
          unidad="km/L"
        />
        <Stat
          etiqueta="Costo / km"
          valor={rendimiento.mxnPorKm !== null ? fmtMxn(rendimiento.mxnPorKm) : '—'}
        />
      </View>

      {mensaje && <Texto tono="verde">{mensaje}</Texto>}

      {/* Historial */}
      <Texto variante="etiqueta" tono="sec">
        Historial
      </Texto>
      {cargando ? (
        <ActivityIndicator color={Tema.acento} />
      ) : error ? (
        <Texto tono="rojo">{error}</Texto>
      ) : cargas.length === 0 ? (
        <Texto variante="detalle" tono="sec">
          Aún no hay cargas. Toca + para registrar la primera.
        </Texto>
      ) : (
        <>
          {cargas.map((carga) => (
            <FilaCarga
              key={carga.id}
              carga={carga}
              kmL={rendimiento.porCarga[carga.id]}
              onPress={() => abrirFormulario(carga)}
              onLongPress={() => onEliminar(carga)}
            />
          ))}
          <Texto variante="detalle" tono="ter" style={styles.centrado}>
            Toca una carga para editarla; mantenla presionada para eliminarla.
          </Texto>
        </>
      )}
    </Pantalla>
  );
}

type FilaCargaProps = {
  carga: CargaGasolina;
  kmL: number | undefined;
  onPress: () => void;
  onLongPress: () => void;
};

function FilaCarga({ carga, kmL, onPress, onLongPress }: FilaCargaProps) {
  return (
    <Tarjeta onPress={onPress} onLongPress={onLongPress} accessibilityHint="Editar esta carga">
      <View style={styles.filaArriba}>
        <View style={styles.flex}>
          <Texto variante="etiqueta" tono="sec">
            {fmtFecha(carga.fecha)} · {carga.gasolinera}
          </Texto>
          <Texto variante="numero">{fmtMxn(carga.totalMxn)}</Texto>
        </View>
        {kmL !== undefined ? (
          <View style={styles.kmL}>
            <Texto variante="numero" tono="acento">
              {fmtNumero(kmL, 1)}
            </Texto>
            <Texto variante="etiqueta" tono="sec">
              km/L
            </Texto>
          </View>
        ) : !carga.tanqueLleno ? (
          <View style={styles.parcial}>
            <Texto variante="etiqueta" tono="sec">
              Parcial
            </Texto>
          </View>
        ) : null}
      </View>
      <Texto variante="detalle" tono="sec" style={styles.numeros}>
        {fmtNumero(carga.litros, 2)} L
        {carga.precioLitroMxn !== null ? ` · ${fmtMxn(carga.precioLitroMxn)}/L` : ''}
        {` · ${fmtNumero(carga.odometroKm)} km`}
      </Texto>
      {carga.cargaAnteriorOmitida && (
        <View style={styles.reinicio}>
          <Icono icono={{ sf: 'arrow.counterclockwise', md: 'restart_alt' }} size={14} color={Tema.textoSec} />
          <Texto variante="etiqueta" tono="sec" style={styles.reinicioTexto}>
            Ciclo km/L reiniciado
          </Texto>
        </View>
      )}
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centrado: { textAlign: 'center' },
  numeros: { fontVariant: ['tabular-nums'] },
  tablero: { alignItems: 'center', paddingVertical: Spacing.four },
  filaStats: { flexDirection: 'row', gap: Spacing.two + 4 },
  filaArriba: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  kmL: { alignItems: 'flex-end' },
  reinicio: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Tema.borde,
    borderRadius: Radio.pill,
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
  },
  reinicioTexto: { fontSize: 10, letterSpacing: 0.8 },
  parcial: {
    borderWidth: 1,
    borderColor: Tema.borde,
    borderRadius: Radio.pill,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
  },
});
