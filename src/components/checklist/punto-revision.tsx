import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { PuntoChecklist } from '../../../services/checklistService';

import { GuiasVisuales } from '@/components/guias/guias-visuales';
import { URGENCIA } from '@/components/triaje/urgencia';
import { Texto } from '@/components/ui/texto';
import { Radio, Spacing, Tema } from '@/constants/theme';

export type Respuesta = { ok: boolean; nota: string };

type Props = {
  punto: PuntoChecklist;
  respuesta: Respuesta | undefined;
  onResponder: (ok: boolean) => void;
  onNota: (nota: string) => void;
};

/** Un punto de la revisión con botones grandes "Bien" / "Revisar". */
export function PuntoRevision({ punto, respuesta, onResponder, onNota }: Props) {
  const [verAyuda, setVerAyuda] = useState(false);
  const falla = URGENCIA[punto.urgenciaSiFalla];
  const bien = respuesta?.ok === true;
  const mal = respuesta?.ok === false;

  return (
    <View
      style={[
        styles.tarjeta,
        bien && { borderColor: Tema.verde },
        mal && { borderColor: falla.color },
      ]}>
      <Texto variante="cuerpoFuerte">{punto.texto}</Texto>

      <Pressable onPress={() => setVerAyuda((v) => !v)} hitSlop={8} accessibilityRole="button">
        <Texto variante="detalle" tono="acento">
          {verAyuda
            ? 'Ocultar ayuda'
            : punto.guias.length > 0
              ? '¿Cómo revisarlo? · con ilustración'
              : '¿Cómo revisarlo?'}
        </Texto>
      </Pressable>
      {verAyuda && (
        <>
          <Texto variante="detalle" tono="sec">
            {punto.ayuda}
          </Texto>
          <GuiasVisuales guias={punto.guias} />
        </>
      )}

      <View style={styles.botones}>
        <Opcion
          texto="Bien"
          activo={bien}
          color={Tema.verde}
          colorTexto="#04140B"
          onPress={() => onResponder(true)}
        />
        <Opcion
          texto="Revisar"
          activo={mal}
          color={falla.color}
          colorTexto={falla.texto}
          onPress={() => onResponder(false)}
        />
      </View>

      {mal && (
        <TextInput
          value={respuesta?.nota ?? ''}
          onChangeText={onNota}
          placeholder="¿Qué viste? (opcional)"
          placeholderTextColor={Tema.textoTer}
          style={styles.nota}
          selectionColor={Tema.acento}
          cursorColor={Tema.acento}
          multiline
        />
      )}
    </View>
  );
}

function Opcion({
  texto,
  activo,
  color,
  colorTexto,
  onPress,
}: {
  texto: string;
  activo: boolean;
  color: string;
  colorTexto: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: activo }}
      style={({ pressed }) => [
        styles.boton,
        activo && { backgroundColor: color, borderColor: color },
        pressed && !activo && styles.botonPresionado,
      ]}>
      <Texto variante="subtitulo" color={activo ? colorTexto : Tema.texto}>
        {texto}
      </Texto>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    backgroundColor: Tema.superficie,
    borderRadius: Radio.lg,
    borderWidth: 2,
    borderColor: Tema.borde,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  botones: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.one },
  boton: {
    flex: 1,
    minHeight: 54,
    borderRadius: Radio.md,
    borderWidth: 1,
    borderColor: Tema.borde,
    backgroundColor: Tema.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonPresionado: { backgroundColor: Tema.superficieAlta },
  nota: {
    backgroundColor: Tema.input,
    borderColor: Tema.borde,
    borderWidth: 1,
    borderRadius: Radio.md,
    color: Tema.texto,
    fontSize: 16,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    textAlignVertical: 'top',
  },
});
