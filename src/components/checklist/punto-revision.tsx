import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { PuntoChecklist } from '../../../services/checklistService';

import { URGENCIA } from '@/components/triaje/urgencia';
import { Colors, Palette, Spacing } from '@/constants/theme';

const c = Colors.dark;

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
  const colorFalla = URGENCIA[punto.urgenciaSiFalla].color;
  const bien = respuesta?.ok === true;
  const falla = respuesta?.ok === false;

  return (
    <View
      style={[
        styles.tarjeta,
        bien && { borderColor: Palette.verde },
        falla && { borderColor: colorFalla },
      ]}>
      <Text style={styles.texto}>{punto.texto}</Text>

      <Pressable onPress={() => setVerAyuda((v) => !v)} hitSlop={8} accessibilityRole="button">
        <Text style={styles.enlace}>{verAyuda ? 'Ocultar ayuda' : '¿Cómo revisarlo?'}</Text>
      </Pressable>
      {verAyuda && <Text style={styles.ayuda}>{punto.ayuda}</Text>}

      <View style={styles.botones}>
        <Pressable
          onPress={() => onResponder(true)}
          accessibilityRole="radio"
          accessibilityState={{ checked: bien }}
          style={({ pressed }) => [
            styles.boton,
            bien ? { backgroundColor: Palette.verde, borderColor: Palette.verde } : null,
            pressed && !bien && styles.botonPresionado,
          ]}>
          <Text style={[styles.botonTexto, bien && styles.botonTextoActivo]}>Bien</Text>
        </Pressable>
        <Pressable
          onPress={() => onResponder(false)}
          accessibilityRole="radio"
          accessibilityState={{ checked: falla }}
          style={({ pressed }) => [
            styles.boton,
            falla ? { backgroundColor: colorFalla, borderColor: colorFalla } : null,
            pressed && !falla && styles.botonPresionado,
          ]}>
          <Text
            style={[
              styles.botonTexto,
              falla && { color: URGENCIA[punto.urgenciaSiFalla].texto },
            ]}>
            Revisar
          </Text>
        </Pressable>
      </View>

      {falla && (
        <TextInput
          value={respuesta?.nota ?? ''}
          onChangeText={onNota}
          placeholder="¿Qué viste? (opcional)"
          placeholderTextColor={c.textSecondary}
          style={styles.nota}
          selectionColor={Palette.primary}
          multiline
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    backgroundColor: c.backgroundElement,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    padding: Spacing.three,
    gap: Spacing.two,
  },
  texto: { color: c.text, fontSize: 17, fontWeight: '700', lineHeight: 23 },
  enlace: { color: Palette.primary, fontSize: 14, fontWeight: '600' },
  ayuda: { color: c.textSecondary, fontSize: 15, lineHeight: 21 },
  botones: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.one },
  boton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonPresionado: { backgroundColor: c.backgroundSelected },
  botonTexto: { color: c.text, fontSize: 18, fontWeight: '700' },
  botonTextoActivo: { color: '#FFFFFF' },
  nota: {
    backgroundColor: Palette.input,
    borderColor: Palette.border,
    borderWidth: 1,
    borderRadius: 12,
    color: c.text,
    fontSize: 16,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    textAlignVertical: 'top',
  },
});
