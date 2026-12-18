import { Colors } from '@/constants/theme';

/**
 * La app usa siempre tema oscuro (uso rápido en el auto, de día y de noche).
 * Se mantiene el hook para que los componentes no dependan del esquema.
 */
export function useTheme() {
  return Colors.dark;
}
