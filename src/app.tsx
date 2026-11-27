/**
 * Estructura general: contenido de la pantalla actual + barra inferior.
 * La barra va abajo para alcanzarla con el pulgar usando una sola mano.
 * En "Agregar" la barra se oculta para dejar sitio al teclado.
 */
import { useEffect, useState } from 'preact/hooks';
import { AvisoEnPantalla } from './componentes/Aviso';
import { Agregar } from './pantallas/Agregar';
import { Ajustes } from './pantallas/Ajustes';
import { Cuentas } from './pantallas/Cuentas';
import { Importar } from './pantallas/Importar';
import { Inicio } from './pantallas/Inicio';
import { Movimientos } from './pantallas/Movimientos';
import { Rapido } from './pantallas/Rapido';
import { Wallet } from './pantallas/Wallet';
import { Resumen } from './pantallas/Resumen';
import { irA, useRuta, type Ruta } from './ui/ruta';
import { registrarModoSinInternet } from './ui/sistema';

export function App() {
  const ruta = useRuta();
  // En Agregar, Importar y Captura rápida el botón principal va abajo; la barra de navegación lo taparía.
  const sinBarra = ruta === 'agregar' || ruta === 'importar' || ruta === 'rapido' || ruta === 'wallet';
  const [aplicarActualizacion, setAplicarActualizacion] = useState<(() => void) | null>(null);

  useEffect(() => {
    registrarModoSinInternet((aplicar) => setAplicarActualizacion(() => aplicar));
  }, []);

  return (
    <div class={`marco ${sinBarra ? 'sin-barra' : ''}`}>
      {aplicarActualizacion && (
        <button class="aviso-actualizacion" onClick={aplicarActualizacion}>
          Hay una versión nueva. Toca para actualizar.
        </button>
      )}

      <main class="contenido">
        {ruta === 'inicio' && <Inicio />}
        {ruta === 'agregar' && <Agregar />}
        {ruta === 'movimientos' && <Movimientos />}
        {ruta === 'resumen' && <Resumen />}
        {ruta === 'cuentas' && <Cuentas />}
        {ruta === 'importar' && <Importar />}
        {ruta === 'rapido' && <Rapido />}
        {ruta === 'wallet' && <Wallet />}
        {ruta === 'ajustes' && <Ajustes />}
      </main>

      <AvisoEnPantalla />
      {!sinBarra && <BarraInferior ruta={ruta} />}
    </div>
  );
}

/**
 * Íconos propios en SVG. Se usan en vez de símbolos de texto (⚙ ▣ ...) porque
 * iOS dibuja algunos como emoji a color y se ven distintos al resto.
 */
const ICONOS: Record<string, preact.ComponentChildren> = {
  inicio: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5h13V10" />
    </>
  ),
  movimientos: <path d="M4 6.5h16M4 12h16M4 17.5h10" />,
  resumen: <path d="M5 20v-8M12 20V4M19 20v-5" />,
  ajustes: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
};

function Icono({ nombre }: { nombre: keyof typeof ICONOS }) {
  return (
    <svg class="icono" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {ICONOS[nombre]}
    </svg>
  );
}

function BarraInferior({ ruta }: { ruta: Ruta }) {
  const item = (destino: Ruta, texto: string) => (
    <button class={`barra-item ${ruta === destino ? 'activo' : ''}`} onClick={() => irA(destino)} aria-current={ruta === destino ? 'page' : undefined}>
      <Icono nombre={destino} />
      {texto}
    </button>
  );
  return (
    <nav class="barra" aria-label="Navegación principal">
      {item('inicio', 'Inicio')}
      {item('movimientos', 'Movimientos')}
      <button class="barra-agregar" onClick={() => irA('agregar')} aria-label="Agregar movimiento">
        +
      </button>
      {item('resumen', 'Resumen')}
      {item('ajustes', 'Ajustes')}
    </nav>
  );
}
