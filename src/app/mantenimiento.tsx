import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import {
  eliminarMantenimiento,
  obtenerMantenimientos,
  obtenerOdometroActual,
  type CategoriaMantenimiento,
  type Mantenimiento,
} from '../../services/carRepository';
import {
  calcularEstadoServicios,
  estadoBateria,
  describirRegistro,
  type EstadoServicio,
} from '../../services/mantenimientoService';

import { Insignia, NIVEL, textoEstado } from '@/components/mantenimiento/estado-ui';
import { FormularioServicio } from '@/components/mantenimiento/formulario-servicio';
import { BotonFlotante } from '@/components/ui/boton-flotante';
import { Chip } from '@/components/ui/form';
import { Icono } from '@/components/ui/icono';
import { BarraSegmentos } from '@/components/ui/medidor';
import { Pantalla } from '@/components/ui/pantalla';
import { Segmento } from '@/components/ui/segmento';
import { Tarjeta } from '@/components/ui/tarjeta';
import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';
import { useRecargarAlSincronizar } from '@/hooks/use-sincronizacion';
import { fmtDuracion, fmtFecha, fmtMesAnio, fmtMxn, fmtNumero } from '@/utils/formato';

type Vista = 'estado' | 'historial';
type FiltroHistorial = 'todo' | CategoriaMantenimiento;

const FILTROS: { id: FiltroHistorial; texto: string }[] = [
  { id: 'todo', texto: 'Todo' },
  { id: 'mecanico', texto: 'Mecánico' },
  { id: 'estetica', texto: 'Limpieza' },
  { id: 'reparacion', texto: 'Reparación' },
];

const ICONO_CATEGORIA: Record<CategoriaMantenimiento, { sf: string; md: string }> = {
  mecanico: { sf: 'wrench.and.screwdriver.fill', md: 'build' },
  estetica: { sf: 'bubbles.and.sparkles.fill', md: 'local_car_wash' },
  reparacion: { sf: 'lightbulb.fill', md: 'lightbulb' },
};

export default function MantenimientoScreen() {
  const [historial, setHistorial] = useState<Mantenimiento[]>([]);
  const [odometro, setOdometro] = useState<number | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>('estado');
  const [filtro, setFiltro] = useState<FiltroHistorial>('todo');

  const [formAbierto, setFormAbierto] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [tipoInicial, setTipoInicial] = useState<string | null>(null);
  const [registroEditar, setRegistroEditar] = useState<Mantenimiento | null>(null);

  const recargar = useCallback(async () => {
    try {
      const [h, o] = await Promise.all([obtenerMantenimientos(), obtenerOdometroActual()]);
      setHistorial(h);
      setOdometro(o);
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

  const estados = useMemo(() => calcularEstadoServicios(historial, odometro), [historial, odometro]);
  const bateria = useMemo(() => estadoBateria(), []);

  const historialFiltrado = filtro === 'todo' ? historial : historial.filter((m) => m.categoria === filtro);

  const vencidos = estados.filter((e) => e.nivel === 'vencido').length;
  const proximos = estados.filter((e) => e.nivel === 'proximo').length;
  const alCorriente = estados.filter((e) => e.nivel === 'ok').length;

  function abrirFormulario(tipo: string | null, registro: Mantenimiento | null = null) {
    setTipoInicial(tipo);
    setRegistroEditar(registro);
    setFormKey((k) => k + 1);
    setFormAbierto(true);
  }

  function onEliminar(m: Mantenimiento) {
    Alert.alert(
      'Eliminar registro',
      `¿Eliminar "${describirRegistro(m).titulo}" del ${fmtFecha(m.fecha)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            setFormAbierto(false);
            void eliminarMantenimiento(m.id).then(recargar);
          },
        },
      ],
    );
  }

  return (
    <Pantalla
      titulo="Mantenimiento"
      conBotonFlotante
      fuera={
        <>
          <BotonFlotante etiqueta="Registrar servicio" onPress={() => abrirFormulario(null)} />
          <FormularioServicio
            key={formKey}
            visible={formAbierto}
            tipoInicial={tipoInicial}
            registro={registroEditar}
            odometroActual={odometro}
            onEliminar={onEliminar}
            onCerrar={() => setFormAbierto(false)}
            onGuardado={() => {
              setFormAbierto(false);
              void recargar();
            }}
          />
        </>
      }>
      {/* Contadores tipo tablero */}
      <View style={styles.contadores}>
        <Contador valor={vencidos} etiqueta="Vencidos" color={Tema.rojo} />
        <Contador valor={proximos} etiqueta="Próximos" color={Tema.amarillo} />
        <Contador valor={alCorriente} etiqueta="Al día" color={Tema.verde} />
      </View>
      <Texto variante="detalle" tono="sec">
        {odometro !== null
          ? `Odómetro actual: ${fmtNumero(odometro)} km`
          : 'Sin odómetro todavía: registra una carga o un servicio.'}
      </Texto>

      <Segmento
        opciones={[
          { id: 'estado', texto: 'Estado' },
          { id: 'historial', texto: `Historial (${historial.length})` },
        ]}
        valor={vista}
        onChange={setVista}
      />

      {cargando ? (
        <ActivityIndicator color={Tema.acento} />
      ) : error ? (
        <Texto tono="rojo">{error}</Texto>
      ) : vista === 'estado' ? (
        <>
          {/* Batería */}
          <Tarjeta>
            <View style={styles.fila}>
              <View style={styles.iconoCaja}>
                <Icono
                  icono={{ sf: 'minus.plus.batteryblock.fill', md: 'battery_charging_full' }}
                  size={24}
                  color={Tema.acento}
                />
              </View>
              <View style={styles.flex}>
                <Texto variante="cuerpoFuerte">
                  {bateria.marca} · {bateria.grupo}
                </Texto>
                <Texto variante="detalle" tono="sec">
                  Instalada en {fmtMesAnio(bateria.fechaInstalacion)}
                  {bateria.fechaAproximada ? ' (aprox.)' : ''}
                </Texto>
              </View>
              <Insignia nivel={bateria.nivel} />
            </View>
            <BarraSegmentos
              progreso={1 - bateria.progresoGarantia}
              color={NIVEL[bateria.nivel].color}
            />
            <Texto variante="detalle" tono="sec">
              {bateria.diasRestantesGarantia > 0
                ? `Garantía: quedan ${fmtDuracion(bateria.diasRestantesGarantia)} · vence ${fmtFecha(bateria.garantiaVence)}. Guarda el ticket de ${bateria.tienda}.`
                : `Garantía vencida desde ${fmtFecha(bateria.garantiaVence)}`}
            </Texto>
          </Tarjeta>

          {estados.map((e) => (
            <TarjetaServicio
              key={e.servicio.id}
              estado={e}
              onPress={() => abrirFormulario(e.servicio.id)}
            />
          ))}
        </>
      ) : (
        <>
          <View style={styles.chips}>
            {FILTROS.map((f) => (
              <Chip key={f.id} texto={f.texto} activo={filtro === f.id} onPress={() => setFiltro(f.id)} />
            ))}
          </View>
          {historialFiltrado.length === 0 ? (
            <Texto variante="detalle" tono="sec">
              {historial.length === 0
                ? 'Aún no hay registros. Toca + para agregar uno.'
                : 'No hay registros de este tipo.'}
            </Texto>
          ) : (
            <HistorialLista
              registros={historialFiltrado}
              onEditar={(m) => abrirFormulario(null, m)}
              onEliminar={onEliminar}
            />
          )}
        </>
      )}
    </Pantalla>
  );
}

function HistorialLista({
  registros,
  onEditar,
  onEliminar,
}: {
  registros: Mantenimiento[];
  onEditar: (m: Mantenimiento) => void;
  onEliminar: (m: Mantenimiento) => void;
}) {
  return (
    <>
          {registros.map((m) => (
            <FilaHistorial
              key={m.id}
              m={m}
              onPress={() => onEditar(m)}
              onLongPress={() => onEliminar(m)}
            />
          ))}
          <Texto variante="detalle" tono="ter" style={styles.centrado}>
            Toca un registro para editarlo; mantenlo presionado para eliminarlo.
          </Texto>
    </>
  );
}

// ---------------------------------------------------------------------------
// Componentes
// ---------------------------------------------------------------------------

function Contador({ valor, etiqueta, color }: { valor: number; etiqueta: string; color: string }) {
  const activo = valor > 0;
  return (
    <View style={[styles.contador, activo && { borderColor: color }]}>
      <Texto variante="display" color={activo ? color : Tema.textoTer} style={styles.contadorNumero}>
        {valor}
      </Texto>
      <Texto variante="etiqueta" tono={activo ? 'normal' : 'ter'}>
        {etiqueta}
      </Texto>
    </View>
  );
}

function TarjetaServicio({ estado, onPress }: { estado: EstadoServicio; onPress: () => void }) {
  const { servicio, ultimo, nivel, progreso } = estado;
  const color = NIVEL[nivel].color;
  const intervalo = [
    servicio.intervaloKm ? `${fmtNumero(servicio.intervaloKm)} km` : null,
    servicio.intervaloMeses ? fmtDuracion(Math.round(servicio.intervaloMeses * 30.44)) : null,
  ]
    .filter(Boolean)
    .join(' o ');

  return (
    <Tarjeta franja={color} onPress={onPress} accessibilityHint="Registrar este servicio">
      <View style={styles.fila}>
        <Texto variante="cuerpoFuerte" style={styles.flex} numberOfLines={2}>
          {servicio.nombre}
        </Texto>
        <Insignia nivel={nivel} />
      </View>
      <Texto variante="cuerpoFuerte" color={nivel === 'ok' ? Tema.texto : color}>
        {textoEstado(estado)}
      </Texto>
      {progreso !== null && <BarraSegmentos progreso={progreso} color={color} />}
      <Texto variante="detalle" tono="ter">
        {ultimo ? `Último: ${fmtFecha(ultimo.fecha)} · ${fmtNumero(ultimo.odometroKm)} km` : 'Nunca registrado'}
        {intervalo ? ` · cada ${intervalo}` : ''}
      </Texto>
    </Tarjeta>
  );
}

function FilaHistorial({
  m,
  onPress,
  onLongPress,
}: {
  m: Mantenimiento;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { titulo, resumen } = describirRegistro(m);
  const extras = [m.costoMxn !== null ? fmtMxn(m.costoMxn) : null, m.taller].filter(Boolean);
  return (
    <Tarjeta onPress={onPress} onLongPress={onLongPress} accessibilityHint="Editar este registro">
      <View style={styles.fila}>
        <Icono icono={ICONO_CATEGORIA[m.categoria]} size={18} color={Tema.textoSec} />
        <Texto variante="etiqueta" tono="sec" style={styles.flex}>
          {fmtFecha(m.fecha)}
          {m.odometroKm !== null ? ` · ${fmtNumero(m.odometroKm)} km` : ''}
        </Texto>
      </View>
      <Texto variante="cuerpoFuerte">{titulo}</Texto>
      {resumen && (
        <Texto variante="detalle" tono="normal">
          {resumen}
        </Texto>
      )}
      {extras.length > 0 && (
        <Texto variante="detalle" tono="acento">
          {extras.join(' · ')}
        </Texto>
      )}
      {m.notas && (
        <Texto variante="detalle" tono="sec">
          {m.notas}
        </Texto>
      )}
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centrado: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  contadores: { flexDirection: 'row', gap: Spacing.two + 4 },
  contador: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Radio.lg,
    backgroundColor: Tema.superficie,
    borderWidth: 1,
    borderColor: Tema.borde,
  },
  contadorNumero: { fontSize: 40, lineHeight: 46 },
  iconoCaja: {
    width: 44,
    height: 44,
    borderRadius: Radio.md,
    backgroundColor: Tema.acentoSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
