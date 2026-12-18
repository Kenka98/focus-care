import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { guardarMantenimiento, type Mantenimiento } from '../../../services/carRepository';
import {
  aDetalles,
  categoriaDeTipo,
  detallesCarwash,
  detallesFoco,
  focoDePosicion,
  nombreServicio,
  POSICIONES_FOCO,
  SERVICIO_ACOMPANANTE,
  SERVICIOS,
  SERVICIOS_CARWASH,
  TIPO_CARWASH,
  TIPO_FOCO,
  TIPO_OTRO,
} from '../../../services/mantenimientoService';

import { Boton, Campo, CampoFecha, CampoMoneda, CampoNumero, Chip, Interruptor } from '@/components/ui/form';
import { Hoja } from '@/components/ui/hoja';
import { Icono } from '@/components/ui/icono';
import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';
import {
  fechaCorta,
  fmtNumero,
  numeroACampo,
  parsearDecimal,
  parsearEntero,
  parsearFechaCorta,
} from '@/utils/formato';

type Props = {
  visible: boolean;
  /** Servicio preseleccionado (al tocar una tarjeta de estado). */
  tipoInicial: string | null;
  /** Registro a editar; `null` = registrar uno nuevo. */
  registro?: Mantenimiento | null;
  odometroActual: number | null;
  onCerrar: () => void;
  onGuardado: () => void;
  /** Solo en edición: el padre confirma y elimina. */
  onEliminar?: (m: Mantenimiento) => void;
};

/**
 * Ventana para registrar o editar un servicio: preventivo, carwash o foco.
 * Para reiniciar los campos, el padre cambia la `key` del componente al abrirlo.
 */
export function FormularioServicio({
  visible,
  tipoInicial,
  registro = null,
  odometroActual,
  onCerrar,
  onGuardado,
  onEliminar,
}: Props) {
  const fechaOriginal = registro ? fechaCorta(new Date(registro.fecha)) : null;
  // Carwash nuevo: el odómetro es opcional y no se prellena.
  const odometroInicial = registro ? registro.odometroKm : tipoInicial === TIPO_CARWASH ? null : odometroActual;
  const carwashInicial = registro ? detallesCarwash(registro) : null;
  const focoInicial = registro ? detallesFoco(registro) : null;

  const [tipo, setTipo] = useState<string | null>(registro?.tipo ?? tipoInicial);
  const [descripcion, setDescripcion] = useState(registro?.descripcion ?? '');
  const [fecha, setFecha] = useState(fechaOriginal ?? fechaCorta());
  const [odometro, setOdometro] = useState(numeroACampo(odometroInicial, 0));
  const [costo, setCosto] = useState(numeroACampo(registro?.costoMxn, 2));
  const [taller, setTaller] = useState(registro?.taller ?? '');
  const [notas, setNotas] = useState(registro?.notas ?? '');
  const [incluirAcompanante, setIncluirAcompanante] = useState(true);
  const [serviciosCarwash, setServiciosCarwash] = useState<string[]>(carwashInicial?.servicios ?? []);
  const [posicionFoco, setPosicionFoco] = useState<string | null>(focoInicial?.posicion ?? null);
  const [modeloBulbo, setModeloBulbo] = useState(focoInicial?.modeloBulbo ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const esCarwash = tipo === TIPO_CARWASH;
  const esFoco = tipo === TIPO_FOCO;
  // Al editar no se ofrece registrar el servicio acompañante (ya existe o no aplica).
  const acompanante = tipo && !registro ? SERVICIO_ACOMPANANTE[tipo] : undefined;

  const focoManual = esFoco ? focoDePosicion(posicionFoco) : undefined;

  /** Al elegir posición, sugiere el código del manual si el campo está vacío o tenía otra sugerencia. */
  function elegirPosicion(p: string) {
    const anterior = focoDePosicion(posicionFoco)?.codigo;
    const sugerido = focoDePosicion(p)?.codigo;
    setPosicionFoco(p);
    if (sugerido && sugerido !== 'LED' && (!modeloBulbo.trim() || modeloBulbo === anterior)) {
      setModeloBulbo(sugerido);
    }
  }

  function alternarServicioCarwash(s: string) {
    setServiciosCarwash((lista) => (lista.includes(s) ? lista.filter((x) => x !== s) : [...lista, s]));
  }

  async function onGuardar() {
    setError(null);
    if (!tipo) return setError('Elige qué se hizo.');
    if (tipo === TIPO_OTRO && !descripcion.trim())
      return setError('Describe el servicio (ej. "Alineación y balanceo").');
    if (esCarwash && serviciosCarwash.length === 0) return setError('Elige qué le hicieron al auto.');
    if (esFoco && !posicionFoco) return setError('Elige la posición del foco.');

    // Si la fecha no cambió al editar, se conserva la original (con su hora).
    const fechaIso = registro && fecha === fechaOriginal ? registro.fecha : parsearFechaCorta(fecha);
    if (!fechaIso) return setError('Fecha inválida. Usa el formato DD/MM/AAAA.');

    const odo = odometro.trim() ? parsearEntero(odometro) : null;
    if (odo === null && !esCarwash) return setError('Escribe el kilometraje cuando se hizo el servicio.');
    if (odo !== null && !Number.isFinite(odo)) return setError('Odómetro inválido.');

    const costoNum = costo.trim() ? parsearDecimal(costo) : null;
    if (costoNum !== null && !Number.isFinite(costoNum)) return setError('Costo inválido.');

    const detalles = esCarwash
      ? aDetalles({ servicios: serviciosCarwash })
      : esFoco && posicionFoco
        ? aDetalles(modeloBulbo.trim() ? { posicion: posicionFoco, modeloBulbo: modeloBulbo.trim() } : { posicion: posicionFoco })
        : null;

    setGuardando(true);
    try {
      await guardarMantenimiento({
        id: registro?.id,
        tipo,
        categoria: categoriaDeTipo(tipo),
        descripcion: tipo === TIPO_OTRO ? descripcion.trim() || null : null,
        fecha: fechaIso,
        odometroKm: odo,
        costoMxn: costoNum,
        taller,
        notas,
        detalles,
      });
      if (acompanante && incluirAcompanante && odo !== null) {
        await guardarMantenimiento({
          tipo: acompanante,
          categoria: categoriaDeTipo(acompanante),
          fecha: fechaIso,
          odometroKm: odo,
          taller,
          notas: `Junto con: ${nombreServicio(tipo)}`,
        });
      }
      onGuardado();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Hoja visible={visible} titulo={registro ? 'Editar registro' : 'Registrar'} onCerrar={onCerrar}>
      <View style={styles.seccion}>
        <Texto variante="etiqueta" tono="sec">
          Servicio preventivo
        </Texto>
        <View style={styles.chips}>
          {SERVICIOS.map((s) => (
            <Chip key={s.id} texto={s.nombreCorto} activo={tipo === s.id} onPress={() => setTipo(s.id)} />
          ))}
          <Chip texto="Otro" activo={tipo === TIPO_OTRO} onPress={() => setTipo(TIPO_OTRO)} />
        </View>
      </View>

      <View style={styles.seccion}>
        <Texto variante="etiqueta" tono="sec">
          Limpieza y reparaciones
        </Texto>
        <View style={styles.chips}>
          <Chip texto="Carwash" activo={esCarwash} onPress={() => setTipo(TIPO_CARWASH)} />
          <Chip texto="Foco / Iluminación" activo={esFoco} onPress={() => setTipo(TIPO_FOCO)} />
        </View>
      </View>

      {tipo === TIPO_OTRO && (
        <Campo
          etiqueta="Descripción"
          valor={descripcion}
          onChange={setDescripcion}
          placeholder="Ej. Alineación y balanceo"
        />
      )}

      {esCarwash && (
        <View style={styles.seccion}>
          <Texto variante="etiqueta" tono="sec">
            ¿Qué le hicieron?
          </Texto>
          <View style={styles.chips}>
            {SERVICIOS_CARWASH.map((s) => (
              <Chip
                key={s}
                texto={s}
                activo={serviciosCarwash.includes(s)}
                onPress={() => alternarServicioCarwash(s)}
              />
            ))}
          </View>
        </View>
      )}

      {esFoco && (
        <>
          <View style={styles.seccion}>
            <Texto variante="etiqueta" tono="sec">
              Posición
            </Texto>
            <View style={styles.chips}>
              {POSICIONES_FOCO.map((p) => (
                <Chip key={p} texto={p} activo={posicionFoco === p} onPress={() => elegirPosicion(p)} />
              ))}
            </View>
          </View>
          {focoManual && (
            <Texto variante="detalle" tono="sec">
              Según el manual ({focoManual.funcion}):{' '}
              <Texto variante="detalle" tono="acento">
                {focoManual.codigo}
              </Texto>
              {focoManual.nota ? ` · ${focoManual.nota}` : ''}
            </Texto>
          )}
          <Campo
            etiqueta="Código del bulbo (opcional)"
            valor={modeloBulbo}
            onChange={(t) => setModeloBulbo(t.toUpperCase())}
            placeholder="Ej. H11, 7443, 3157"
          />
          <View style={styles.aviso}>
            <Icono icono={{ sf: 'exclamationmark.triangle.fill', md: 'warning' }} size={20} color={Tema.amarillo} />
            <Texto variante="detalle" color={Tema.amarillo} style={styles.flex}>
              Antes de comprar, compara con el foco que quitaste: la tabla es para faros halógenos; las
              versiones con HID o de serie alta usan otros focos.
            </Texto>
          </View>
        </>
      )}

      {acompanante && (
        <Interruptor
          titulo={`Incluye ${nombreServicio(acompanante, true).toLowerCase()}`}
          ayuda="Se registra también como servicio aparte."
          valor={incluirAcompanante}
          onChange={setIncluirAcompanante}
        />
      )}

      <CampoFecha valor={fecha} onChange={setFecha} />
      <CampoNumero
        etiqueta={esCarwash ? 'Odómetro (opcional)' : 'Odómetro'}
        unidad="km"
        valor={odometro}
        onChange={setOdometro}
        placeholder={odometroActual !== null ? fmtNumero(odometroActual) : '120,000'}
      />
      <CampoMoneda etiqueta="Costo (opcional)" valor={costo} onChange={setCosto} />
      <Campo
        etiqueta={esCarwash ? 'Lugar (opcional)' : 'Taller (opcional)'}
        valor={taller}
        onChange={setTaller}
        placeholder={esCarwash ? 'Nombre del autolavado' : 'Nombre del taller'}
      />

      <Campo
        etiqueta="Notas"
        valor={notas}
        onChange={setNotas}
        placeholder={esCarwash ? 'Productos, observaciones…' : 'Marca de aceite, piezas, garantía…'}
        multilinea
      />

      {error && <Texto tono="rojo">{error}</Texto>}

      <Boton texto={registro ? 'Guardar cambios' : 'Guardar'} onPress={onGuardar} cargando={guardando} />
      {registro && onEliminar && (
        <Boton texto="Eliminar registro" variante="peligro" onPress={() => onEliminar(registro)} />
      )}
    </Hoja>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  seccion: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  aviso: {
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'flex-start',
    padding: Spacing.three,
    borderRadius: Radio.md,
    borderWidth: 1,
    borderColor: Tema.amarillo,
    backgroundColor: 'rgba(250, 204, 21, 0.08)',
  },
});
