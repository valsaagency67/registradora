/**
 * Avisos breves en pantalla ("Gasto guardado"), con una acción opcional
 * como "Deshacer". Desaparecen solos a los 6 segundos.
 */
import { useEffect, useState } from 'preact/hooks';

export interface Aviso {
  texto: string;
  accion?: { texto: string; alPulsar: () => void };
}

let actual: Aviso | null = null;
let temporizador: ReturnType<typeof setTimeout> | undefined;
const oyentes = new Set<() => void>();

function avisar() {
  oyentes.forEach((o) => o());
}

export function mostrarAviso(texto: string, accion?: Aviso['accion']): void {
  actual = { texto, accion };
  clearTimeout(temporizador);
  temporizador = setTimeout(cerrarAviso, 6000);
  avisar();
}

export function cerrarAviso(): void {
  actual = null;
  clearTimeout(temporizador);
  avisar();
}

export function useAviso(): Aviso | null {
  const [, redibujar] = useState(0);
  const visto = actual;
  useEffect(() => {
    const o = () => redibujar((n) => n + 1);
    oyentes.add(o);
    // Si el aviso cambió entre el dibujo y la suscripción, redibuja ya.
    if (actual !== visto) o();
    return () => {
      oyentes.delete(o);
    };
  }, []);
  return visto;
}
