/** Conecta el estado con Preact: la pantalla se redibuja cuando algo cambia. */
import { useEffect, useState } from 'preact/hooks';
import { obtenerEstado, suscribir, type Estado } from './estado';

export function useEstado(): Estado {
  const [, redibujar] = useState(0);
  const visto = obtenerEstado();

  useEffect(() => {
    const dejarDeEscuchar = suscribir(() => redibujar((n) => n + 1));
    // Los datos pueden terminar de cargar ANTES de que esta pantalla se
    // suscriba (pasa casi siempre después de la primera vez, porque la base de
    // datos ya existe y responde al instante). Si el estado cambió entre el
    // dibujo y la suscripción, hay que redibujar ahora mismo.
    if (obtenerEstado() !== visto) redibujar((n) => n + 1);
    return dejarDeEscuchar;
  }, []);

  return visto;
}
