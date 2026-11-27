/**
 * Navegación mínima entre pantallas usando la parte "#/..." de la dirección.
 *
 * Por qué "#": funciona en GitHub Pages y sin internet sin configurar nada en
 * un servidor. Ejemplo: .../registradora/#/agregar abre la pantalla Agregar,
 * y .../#/agregar?tipo=ingreso la abre en modo ingreso (para atajos).
 */
import { useEffect, useState } from 'preact/hooks';

export type Ruta = 'inicio' | 'agregar' | 'movimientos' | 'resumen' | 'cuentas' | 'importar' | 'rapido' | 'atajos' | 'ajustes';

const RUTAS: Ruta[] = ['inicio', 'agregar', 'movimientos', 'resumen', 'cuentas', 'importar', 'rapido', 'atajos', 'ajustes'];

export function rutaDesdeHash(hash: string): Ruta {
  const nombre = hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return (RUTAS as string[]).includes(nombre) ? (nombre as Ruta) : 'inicio';
}

/** Parámetros de la dirección: "#/agregar?tipo=ingreso" → { tipo: "ingreso" }. */
export function parametrosDesdeHash(hash: string): URLSearchParams {
  const i = hash.indexOf('?');
  return new URLSearchParams(i >= 0 ? hash.slice(i + 1) : '');
}

export function irA(ruta: Ruta): void {
  window.location.hash = ruta === 'inicio' ? '#/' : `#/${ruta}`;
}

/** Hook: devuelve la pantalla actual y se actualiza al navegar. */
export function useRuta(): Ruta {
  const [ruta, setRuta] = useState<Ruta>(() => rutaDesdeHash(window.location.hash));
  useEffect(() => {
    const alCambiar = () => {
      setRuta(rutaDesdeHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', alCambiar);
    // Si la dirección cambió entre el dibujo inicial y esta suscripción (pasa
    // si algo navega mientras la app arranca), el cambio se habría perdido.
    setRuta(rutaDesdeHash(window.location.hash));
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);
  return ruta;
}
