import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

type NombreSymbol = ComponentProps<typeof SymbolView>['name'];

type Props = {
  /** Nombres del catálogo: `sf` (iOS) y `md` (Material Symbols, Android). */
  icono: { sf: string; md: string };
  size?: number;
  color: ColorValue;
};

/**
 * Icono multiplataforma a partir de los nombres guardados en los JSON de `data/`.
 * Los nombres se validaron contra expo-symbols al crear los catálogos.
 */
export function Icono({ icono, size = 28, color }: Props) {
  const name = { ios: icono.sf, android: icono.md, web: icono.md } as NombreSymbol;
  return <SymbolView name={name} size={size} tintColor={color} />;
}
