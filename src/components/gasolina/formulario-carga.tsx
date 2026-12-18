import { useState } from 'react';

import {
  GASOLINERA_POR_DEFECTO,
  guardarCarga,
  validarOrdenCarga,
  type CargaGasolina,
} from '../../../services/carRepository';

import { Boton, Campo, CampoFecha, CampoMoneda, CampoNumero, Interruptor } from '@/components/ui/form';
import { Hoja } from '@/components/ui/hoja';
import { Texto } from '@/components/ui/texto';
import {
  fechaCorta,
  fmtFecha,
  fmtMxn,
  fmtNumero,
  numeroACampo,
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

  const [odometro, setOdometro] = useState(numeroACampo(carga?.odometroKm, 0));
  const [litros, setLitros] = useState(numeroACampo(carga?.litros, 3));
  const [total, setTotal] = useState(numeroACampo(carga?.totalMxn, 2));
  const [gasolinera, setGasolinera] = useState(carga?.gasolinera ?? GASOLINERA_POR_DEFECTO);
  const [tanqueLleno, setTanqueLleno] = useState(carga?.tanqueLleno ?? true);
  const [cargaAnteriorOmitida, setCargaAnteriorOmitida] = useState(carga?.cargaAnteriorOmitida ?? false);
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
        cargaAnteriorOmitida,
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
      <CampoNumero
        etiqueta="Odómetro"
        unidad="km"
        valor={odometro}
        onChange={setOdometro}
        placeholder={!carga && ultimoOdometro !== null ? `Mayor a ${fmtNumero(ultimoOdometro)}` : '120,500'}
      />
      <CampoMoneda etiqueta="Total pagado" valor={total} onChange={setTotal} />
      <CampoNumero
        etiqueta="Litros"
        unidad="L"
        decimales={3}
        valor={litros}
        onChange={setLitros}
        placeholder="38.500"
      />
      <Texto variante="detalle" tono="sec">
        Precio por litro:{' '}
        <Texto variante="detalle" tono="acento">
          {precioLitro !== null ? fmtMxn(precioLitro) : '—'}
        </Texto>
      </Texto>

      <Campo
        etiqueta="Gasolinera"
        valor={gasolinera}
        onChange={setGasolinera}
        placeholder={GASOLINERA_POR_DEFECTO}
      />
      <CampoFecha valor={fecha} onChange={setFecha} />

      <Interruptor
        titulo="Tanque lleno"
        ayuda="Apágalo si fue carga parcial. El km/L se calcula entre llenados."
        valor={tanqueLleno}
        onChange={setTanqueLleno}
      />

      <Interruptor
        titulo="Olvidé registrar la carga anterior"
        ayuda="Reinicia el cálculo de km/L: esta carga no se compara con la anterior para no dar un rendimiento falso."
        valor={cargaAnteriorOmitida}
        onChange={setCargaAnteriorOmitida}
      />

      {error && <Texto tono="rojo">{error}</Texto>}

      <Boton texto={carga ? 'Guardar cambios' : 'Guardar carga'} onPress={onGuardar} cargando={guardando} />
      {carga && <Boton texto="Eliminar carga" variante="peligro" onPress={() => onEliminar(carga)} />}
    </Hoja>
  );
}

