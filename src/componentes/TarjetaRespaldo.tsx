/**
 * Tarjeta de Respaldo (en Ajustes): respaldar, importar, exportar a CSV y
 * deshacer la última importación.
 */
import { useRef, useState } from 'preact/hooks';
import { datosActuales, importarRespaldo, restaurarAnterior } from '../datos/estado';
import { useEstado } from '../datos/usarEstado';
import { fechaCorta, textoHace } from '../dominio/fechas';
import { leerRespaldo, resumirDatos, type ResumenDatos } from '../dominio/respaldo';
import { mostrarAviso } from '../ui/aviso';
import { exportarCSV, respaldarAhora } from '../ui/respaldar';

const MAXIMO_BYTES = 50 * 1024 * 1024;

function describir(r: ResumenDatos): string {
  const cuentas = `${r.cuentas} ${r.cuentas === 1 ? 'cuenta' : 'cuentas'}`;
  const movs = `${r.movimientos} ${r.movimientos === 1 ? 'movimiento' : 'movimientos'}`;
  const rango =
    r.desde && r.hasta
      ? r.desde === r.hasta
        ? ` (del ${fechaCorta(r.desde)})`
        : ` (del ${fechaCorta(r.desde)} al ${fechaCorta(r.hasta)})`
      : '';
  return `${cuentas} y ${movs}${rango}`;
}

export function TarjetaRespaldo() {
  const { listo, ultimoRespaldo, hayRespaldoPrevio } = useEstado();
  const selector = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  async function alElegirArchivo(e: Event) {
    const entrada = e.currentTarget as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = ''; // para poder elegir el mismo archivo otra vez
    setError('');
    if (!archivo) return;
    if (archivo.size > MAXIMO_BYTES) return setError('El archivo es demasiado grande para ser un respaldo.');

    let texto: string;
    try {
      texto = await archivo.text();
    } catch {
      return setError('No se pudo leer el archivo.');
    }
    const leido = leerRespaldo(texto);
    if (!leido.ok) return setError(leido.error);

    const actual = resumirDatos(datosActuales());
    const hayDatos = actual.cuentas + actual.movimientos > 0;
    if (hayDatos) {
      const ok = window.confirm(
        `Vas a REEMPLAZAR lo que tienes ahora.\n\n` +
          `En el respaldo: ${describir(leido.resumen)}.\n` +
          `Ahora tienes: ${describir(actual)}.\n\n` +
          `Podrás deshacerlo después desde Ajustes. ¿Continuar?`,
      );
      if (!ok) return;
    }

    try {
      await importarRespaldo(leido.respaldo.datos, Date.parse(leido.respaldo.exportadoEn));
    } catch {
      return setError('No se pudo importar. Tus datos no cambiaron.');
    }
    mostrarAviso(`Respaldo importado: ${describir(leido.resumen)}.`);
  }

  async function deshacer() {
    if (!window.confirm('¿Volver a lo que tenías antes de la última importación?')) return;
    const r = await restaurarAnterior();
    if (r === 'ok') mostrarAviso('Listo: volviste a lo anterior.');
    else setError('No se pudo restaurar la copia anterior.');
  }

  return (
    <section class="tarjeta" id="respaldo">
      <p class="etiqueta">Respaldo</p>
      <p class={ultimoRespaldo === null ? 'estado-respaldo alerta' : 'estado-respaldo'}>
        {ultimoRespaldo === null ? 'Aún no has respaldado tus datos.' : `Último respaldo ${textoHace(ultimoRespaldo, Date.now())}.`}
      </p>
      <p class="nota">
        Guarda el archivo en <b>Archivos → iCloud Drive</b>, en Google Drive o envíatelo por WhatsApp. Tus datos solo existen en este
        celular.
      </p>

      <button class="boton" disabled={!listo} onClick={() => void respaldarAhora()}>
        Respaldar ahora
      </button>
      <button class="boton-secundario" disabled={!listo} onClick={() => selector.current?.click()}>
        Importar un respaldo
      </button>
      <input ref={selector} type="file" accept=".json,application/json" hidden onChange={alElegirArchivo} />

      <p class="etiqueta subtitulo">Hoja de cálculo (Excel o Sheets)</p>
      <div class="dos-botones">
        <button class="boton-secundario" disabled={!listo} onClick={() => void exportarCSV('movimientos')}>
          Movimientos
        </button>
        <button class="boton-secundario" disabled={!listo} onClick={() => void exportarCSV('cuentas')}>
          Cuentas y saldos
        </button>
      </div>

      {hayRespaldoPrevio && (
        <button class="enlace enlace-bloque" onClick={deshacer}>
          Deshacer la última importación
        </button>
      )}

      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
