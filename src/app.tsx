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
import { Inicio } from './pantallas/Inicio';
import { Movimientos } from './pantallas/Movimientos';
import { irA, useRuta, type Ruta } from './ui/ruta';
import { registrarModoSinInternet } from './ui/sistema';

export function App() {
  const ruta = useRuta();
  const [aplicarActualizacion, setAplicarActualizacion] = useState<(() => void) | null>(null);

  useEffect(() => {
    registrarModoSinInternet((aplicar) => setAplicarActualizacion(() => aplicar));
  }, []);

  return (
    <div class={`marco ${ruta === 'agregar' ? 'sin-barra' : ''}`}>
      {aplicarActualizacion && (
        <button class="aviso-actualizacion" onClick={aplicarActualizacion}>
          Hay una versión nueva. Toca para actualizar.
        </button>
      )}

      <main class="contenido">
        {ruta === 'inicio' && <Inicio />}
        {ruta === 'agregar' && <Agregar />}
        {ruta === 'movimientos' && <Movimientos />}
        {ruta === 'cuentas' && <Cuentas />}
        {ruta === 'ajustes' && <Ajustes />}
      </main>

      <AvisoEnPantalla />
      {ruta !== 'agregar' && <BarraInferior ruta={ruta} />}
    </div>
  );
}

function BarraInferior({ ruta }: { ruta: Ruta }) {
  const item = (destino: Ruta, icono: string, texto: string) => (
    <button class={`barra-item ${ruta === destino ? 'activo' : ''}`} onClick={() => irA(destino)}>
      <span aria-hidden="true">{icono}</span>
      {texto}
    </button>
  );
  return (
    <nav class="barra" aria-label="Navegación principal">
      {item('inicio', '⌂', 'Inicio')}
      {item('movimientos', '≡', 'Movimientos')}
      <button class="barra-agregar" onClick={() => irA('agregar')} aria-label="Agregar movimiento">
        +
      </button>
      {item('cuentas', '▣', 'Cuentas')}
      {item('ajustes', '⚙', 'Ajustes')}
    </nav>
  );
}
