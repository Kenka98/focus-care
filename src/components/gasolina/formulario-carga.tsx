import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  GASOLINERA_POR_DEFECTO,
  guardarCarga,
  validarOrdenCarga,
  type CargaGasolina,
} from '../../../services/carRepository';

import { Boton, Campo, Interruptor } from '@/components/ui/form';
import { Hoja } from '@/components/ui/hoja';
import { Texto } from '@/components/ui/texto';
import { Spacing } from '@/constants/theme';
import {
  fechaCorta,
  fmtFecha,
  fmtMxn,
  fmtNumero,
  parsearDecimal,
  parsearEntero,
  parsearFechaCorta,
} from '@/utils/formato';

type Props = {
  visible: boolean;
  /** Carga a editar; `null` = nueva. */
  carga: CargaGasolina | null;
  /** Todas las cargas, para validar el orden del odómetro. */
  cargas: CargaGasolina[];
  onCerrar: () => void;
  onGuardado: (mensaje: string) => void;
  onEliminar: (c: CargaGasolina) => void;
};

/**
 * Formulario de carga en ventana modal. El padre cambia la `key` al abrirlo
 * para reiniciar los campos.
 */
export function FormularioCarga({ visible, carga, cargas, onCerrar, onGuardado, onEliminar }: Props) {
  const ultimoOdometro = cargas[0]?.odometroKm ?? null;
  const fechaOriginal = carga ? fechaCorta(new Date(carga.fecha)) : null;

  const [odometro, setOdometro] = useState(carga ? String(carga.odometroKm) : '');
  const [litros, setLitros] = useState(carga ? String(carga.litros) : '');
  const [total, setTotal] = useState(carga ? String(carga.totalMxn) : '');
  const [gasolinera, setGasolinera] = useState(carga?.gasolinera ?? GASOLINERA_POR_DEFECTO);
  const [tanqueLleno, setTanqueLleno] = useState(carga?.tanqueLleno ?? true);
  const [fecha, setFecha] = useState(fechaOriginal ?? fechaCorta());
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const litrosNum = parsearDecimal(litros);
  const totalNum = parsearDecimal(total);
  const precioLitro =
    Number.isFinite(litrosNum) && Number.isFinite(totalNum) && litrosNum > 0 ? totalNum / litrosNum : null;

  /**
   * Fecha a guardar: sin cambios se conserva la original (al editar) o la hora
   * actual (carga nueva de hoy); si cambió, mediodía de ese día.
   */
  function resolverFecha(): string | null | undefined {
    if (carga && fecha === fechaOriginal) return carga.fecha;
    if (!carga && fecha === fechaCorta()) return undefined;
    return parsearFechaCorta(fecha);
  }

  async function onGuardar() {
    setError(null);
    const odo = parsearEntero(odometro);
    if (!Number.isFinite(odo)) return setError('Escribe el kilometraje del odómetro.');
    if (!Number.isFinite(litrosNum) || litrosNum <= 0) return setError('Escribe los litros cargados.');
    if (!Number.isFinite(totalNum) || totalNum <= 0) return setError('Escribe el total pagado en MXN.');

    const fechaIso = resolverFecha();
    if (fechaIso === null) return setError('Fecha inválida. Usa el formato DD/MM/AAAA.');

    const errorOrden = validarOrdenCarga(cargas, {
      id: carga?.id,
      fecha: fechaIso ?? new Date().toISOString(),
      odometroKm: odo,
    });
    if (errorOrden) return setError(errorOrden);

    setGuardando(true);
    try {
      await guardarCarga({
        id: carga?.id,
        fecha: fechaIso,
        odometroKm: odo,
        litros: litrosNum,
        totalMxn: totalNum,
        gasolinera,
        tanqueLleno,
      });
      onGuardado(carga ? 'Cambios guardados' : 'Carga guardada');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Hoja
      visible={visible}
      titulo={carga ? `Editar carga · ${fmtFecha(carga.fecha)}` : 'Nueva carga'}
      onCerrar={onCerrar}>
      <Campo
        etiqueta="Odómetro"
        unidad="km"
        valor={odometro}
        onChange={setOdometro}
        teclado="number-pad"
        placeholder={!carga && ultimoOdometro !== null ? `Mayor a ${fmtNumero(ultimoOdometro)}` : 'Ej. 120500'}
      />
      <View style={styles.fila}>
        <View style={styles.flex}>
          <Campo
            etiqueta="Litros"
            unidad="L"
            valor={litros}
            onChange={setLitros}
            teclado="decimal-pad"
            placeholder="38.5"
          />
        </View>
        <View style={styles.flex}>
          <Campo
            etiqueta="Total"
            unidad="MXN"
            valor={total}
            onChange={setTotal}
            teclado="decimal-pad"
            placeholder="900"
          />
        </View>
      </View>
      <Texto variante="detalle" tono="sec">
        Precio por litro:{' '}
        <Texto variante="detalle" tono="acento">
          {precioLitro !== null ? fmtMxn(precioLitro) : '—'}
        </Texto>
      </Texto>

      <View style={styles.fila}>
        <View style={styles.flex}>
          <Campo
            etiqueta="Gasolinera"
            valor={gasolinera}
            onChange={setGasolinera}
            placeholder={GASOLINERA_POR_DEFECTO}
          />
        </View>
        <View style={styles.campoFecha}>
          <Campo
            etiqueta="Fecha"
            valor={fecha}
            onChange={setFecha}
            placeholder="DD/MM/AAAA"
            teclado="numbers-and-punctuation"
          />
        </View>
      </View>

      <Interruptor
        titulo="Tanque lleno"
        ayuda="Apágalo si fue carga parcial. El km/L se calcula entre llenados."
        valor={tanqueLleno}
        onChange={setTanqueLleno}
      />

      {error && <Texto tono="rojo">{error}</Texto>}

      <Boton texto={carga ? 'Guardar cambios' : 'Guardar carga'} onPress={onGuardar} cargando={guardando} />
      {carga && <Boton texto="Eliminar carga" variante="peligro" onPress={() => onEliminar(carga)} />}
    </Hoja>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fila: { flexDirection: 'row', gap: Spacing.two },
  campoFecha: { width: 150 },
});
