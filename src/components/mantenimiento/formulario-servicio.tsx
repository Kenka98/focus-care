import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { guardarMantenimiento, type Mantenimiento } from '../../../services/carRepository';
import {
  nombreServicio,
  SERVICIO_ACOMPANANTE,
  SERVICIOS,
  TIPO_OTRO,
} from '../../../services/mantenimientoService';

import { Boton, Campo, Chip, Interruptor } from '@/components/ui/form';
import { Hoja } from '@/components/ui/hoja';
import { Texto } from '@/components/ui/texto';
import { Spacing } from '@/constants/theme';
import {
  fechaCorta,
  fmtNumero,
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
 * Ventana para registrar o editar un servicio realizado.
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
  const odometroInicial = registro?.odometroKm ?? odometroActual;

  const [tipo, setTipo] = useState<string | null>(registro?.tipo ?? tipoInicial);
  const [descripcion, setDescripcion] = useState(registro?.descripcion ?? '');
  const [fecha, setFecha] = useState(fechaOriginal ?? fechaCorta());
  const [odometro, setOdometro] = useState(odometroInicial !== null ? String(odometroInicial) : '');
  const [costo, setCosto] = useState(registro?.costoMxn != null ? String(registro.costoMxn) : '');
  const [taller, setTaller] = useState(registro?.taller ?? '');
  const [notas, setNotas] = useState(registro?.notas ?? '');
  const [incluirAcompanante, setIncluirAcompanante] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Al editar no se ofrece registrar el servicio acompañante (ya existe o no aplica).
  const acompanante = tipo && !registro ? SERVICIO_ACOMPANANTE[tipo] : undefined;

  async function onGuardar() {
    setError(null);
    if (!tipo) return setError('Elige qué servicio se hizo.');
    if (tipo === TIPO_OTRO && !descripcion.trim())
      return setError('Describe el servicio (ej. "Alineación y balanceo").');

    // Si la fecha no cambió al editar, se conserva la original (con su hora).
    const fechaIso = registro && fecha === fechaOriginal ? registro.fecha : parsearFechaCorta(fecha);
    if (!fechaIso) return setError('Fecha inválida. Usa el formato DD/MM/AAAA.');

    const odo = parsearEntero(odometro);
    if (!Number.isFinite(odo)) return setError('Escribe el kilometraje cuando se hizo el servicio.');

    const costoNum = costo.trim() ? parsearDecimal(costo) : null;
    if (costoNum !== null && !Number.isFinite(costoNum)) return setError('Costo inválido.');

    setGuardando(true);
    try {
      await guardarMantenimiento({
        id: registro?.id,
        tipo,
        descripcion: tipo === TIPO_OTRO ? descripcion.trim() || null : null,
        fecha: fechaIso,
        odometroKm: odo,
        costoMxn: costoNum,
        taller,
        notas,
      });
      if (acompanante && incluirAcompanante) {
        await guardarMantenimiento({
          tipo: acompanante,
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
    <Hoja visible={visible} titulo={registro ? 'Editar servicio' : 'Registrar servicio'} onCerrar={onCerrar}>
      <View style={styles.seccion}>
        <Texto variante="etiqueta" tono="sec">
          ¿Qué se hizo?
        </Texto>
        <View style={styles.chips}>
          {SERVICIOS.map((s) => (
            <Chip key={s.id} texto={s.nombreCorto} activo={tipo === s.id} onPress={() => setTipo(s.id)} />
          ))}
          <Chip texto="Otro" activo={tipo === TIPO_OTRO} onPress={() => setTipo(TIPO_OTRO)} />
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

      {acompanante && (
        <Interruptor
          titulo={`Incluye ${nombreServicio(acompanante, true).toLowerCase()}`}
          ayuda="Se registra también como servicio aparte."
          valor={incluirAcompanante}
          onChange={setIncluirAcompanante}
        />
      )}

      <View style={styles.fila}>
        <View style={styles.flex}>
          <Campo
            etiqueta="Fecha"
            valor={fecha}
            onChange={setFecha}
            placeholder="DD/MM/AAAA"
            teclado="numbers-and-punctuation"
          />
        </View>
        <View style={styles.flex}>
          <Campo
            etiqueta="Odómetro"
            unidad="km"
            valor={odometro}
            onChange={setOdometro}
            placeholder={odometroActual !== null ? fmtNumero(odometroActual) : '120000'}
            teclado="number-pad"
          />
        </View>
      </View>

      <View style={styles.fila}>
        <View style={styles.flex}>
          <Campo
            etiqueta="Costo"
            unidad="MXN"
            valor={costo}
            onChange={setCosto}
            placeholder="Opcional"
            teclado="decimal-pad"
          />
        </View>
        <View style={styles.flex}>
          <Campo etiqueta="Taller" valor={taller} onChange={setTaller} placeholder="Opcional" />
        </View>
      </View>

      <Campo
        etiqueta="Notas"
        valor={notas}
        onChange={setNotas}
        placeholder="Marca de aceite, piezas, garantía…"
        multilinea
      />

      {error && <Texto tono="rojo">{error}</Texto>}

      <Boton texto={registro ? 'Guardar cambios' : 'Guardar servicio'} onPress={onGuardar} cargando={guardando} />
      {registro && onEliminar && (
        <Boton texto="Eliminar servicio" variante="peligro" onPress={() => onEliminar(registro)} />
      )}
    </Hoja>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  seccion: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  fila: { flexDirection: 'row', gap: Spacing.two },
});
