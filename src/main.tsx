/**
 * Punto de entrada: aplica el aspecto, abre los datos guardados, decide la
 * pantalla inicial y dibuja la app.
 */
import { render } from 'preact';
import { App } from './app';
import { abrirAlmacen } from './datos/almacen';
import { iniciar } from './datos/estado';
import { iniciarApariencia } from './ui/apariencia';
import { leerPantallaInicial } from './ui/preferencias';
import './estilos.css';

iniciarApariencia();

// En iPhone no existen los atajos del ícono; por eso puedes elegir en Ajustes
// que la app abra directamente en "Agregar" o en "Decir".
if (window.location.hash === '' || window.location.hash === '#/') {
  const inicial = leerPantallaInicial();
  if (inicial !== 'inicio') window.location.replace(`#/${inicial}`);
}

render(<App />, document.getElementById('app')!);

// Los datos cargan en un instante; mientras tanto las pantallas dicen "Cargando…".
abrirAlmacen()
  .then(iniciar)
  .catch((e) => console.error('No se pudieron cargar los datos', e));
