import { useRef, useState } from 'react';
import { View, type ScrollViewInstance } from 'react-native';

import { AsistenteSintomas } from '@/components/triaje/asistente-sintomas';
import { CatalogoTestigos } from '@/components/triaje/catalogo-testigos';
import { Pantalla } from '@/components/ui/pantalla';
import { Segmento } from '@/components/ui/segmento';

type Modo = 'sintomas' | 'testigos';

export default function TriajeScreen() {
  const [modo, setModo] = useState<Modo>('sintomas');
  const scroll = useRef<ScrollViewInstance>(null);

  const subir = () => scroll.current?.scrollTo({ y: 0, animated: false });

  return (
    <Pantalla titulo="Triaje" scrollRef={scroll}>
      <Segmento
        opciones={[
          { id: 'sintomas', texto: 'Ruidos y síntomas' },
          { id: 'testigos', texto: 'Testigos' },
        ]}
        valor={modo}
        onChange={(m) => {
          setModo(m);
          subir();
        }}
      />

      {/* Ambos se mantienen montados para no perder el progreso al cambiar de modo. */}
      <View style={modo === 'sintomas' ? undefined : { display: 'none' }}>
        <AsistenteSintomas onCambioPaso={subir} />
      </View>
      <View style={modo === 'testigos' ? undefined : { display: 'none' }}>
        <CatalogoTestigos />
      </View>
    </Pantalla>
  );
}
