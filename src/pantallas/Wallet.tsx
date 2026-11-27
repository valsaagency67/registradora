/**
 * Guía: anotar solos los pagos hechos con Apple Wallet (Apple Pay), usando un
 * Atajo de iPhone. No hay claves ni conexión con el banco: el iPhone guarda un
 * archivito por cada pago y tú los importas juntos cuando quieras.
 */
import { irA } from '../ui/ruta';

export function Wallet() {
  return (
    <>
      <header class="cabecera-importar">
        <button class="icono-boton" aria-label="Cerrar" onClick={() => irA('importar')}>
          ✕
        </button>
        <h1>Automático con Wallet</h1>
      </header>

      <section class="tarjeta destacada">
        <p>
          <b>Cómo funciona:</b> cada vez que pagas con una tarjeta de tu Wallet (Apple Pay), el iPhone guarda solito un archivo con la fecha, el valor y el
          comercio. Cuando quieras, los importas todos juntos en Registradora. Sin claves y sin conectar el banco.
        </p>
      </section>

      <section class="tarjeta">
        <p class="etiqueta">Qué necesitas</p>
        <ul class="viñetas">
          <li>Un iPhone con iOS 17 o más nuevo.</li>
          <li>Tu tarjeta agregada a la app Wallet.</li>
          <li>Pagar acercando el iPhone (Apple Pay).</li>
        </ul>
        <p class="etiqueta subtitulo">Qué NO hace</p>
        <ul class="viñetas">
          <li>No ve transferencias, PSE, compras sin Apple Pay ni pagos en efectivo.</li>
          <li>No entra sola a la app: importar es un paso tuyo, pero son pocos toques para todos los pagos de la semana.</li>
        </ul>
      </section>

      <section class="tarjeta">
        <p class="etiqueta">Pasos (una sola vez)</p>
        <ol class="pasos">
          <li>
            Abre <b>Atajos</b> → <b>Automatización</b> → <b>+</b> → <b>Transacción</b>.
          </li>
          <li>
            Elige tus tarjetas, deja <b>Ejecutar inmediatamente</b> y toca <b>Siguiente</b>.
          </li>
          <li>
            Agrega la acción <b>Formatear fecha</b> con la <b>fecha actual</b>, formato <b>Personalizado</b>: <code>yyyy-MM-dd</code>.
          </li>
          <li>
            Agrega la acción <b>Texto</b> y escribe dos líneas (los datos entre corchetes los eliges como <i>variables</i>, tocando el campo):
            <pre class="bloque-codigo">{`Fecha;Gasto;Comercio
[Fecha con formato];[Importe];[Comercio]`}</pre>
            <span class="nota">
              <i>Importe</i> y <i>Comercio</i> salen de la <b>Entrada del atajo</b> (la transacción). Si los nombres cambian un poco en tu iPhone, busca los que
              se parezcan.
            </span>
          </li>
          <li>
            Agrega otra <b>Formatear fecha</b> con formato <code>yyyyMMdd-HHmmss</code> (para que cada archivo tenga nombre distinto).
          </li>
          <li>
            Agrega <b>Guardar archivo</b>: carpeta <b>iCloud Drive → Registradora</b> (créala), apaga <b>Preguntar dónde guardar</b>, nombre <code>pago-[fecha con
            segundos].csv</code>, y deja apagado <b>Sobrescribir si existe</b>.
          </li>
        </ol>
      </section>

      <section class="tarjeta">
        <p class="etiqueta">Cada semana, en Registradora</p>
        <ol class="pasos">
          <li>
            <b>Movimientos → Importar del banco</b> → <b>Elegir archivo</b>.
          </li>
          <li>
            Entra a <b>iCloud Drive → Registradora</b>, toca <b>Seleccionar</b> y marca todos los archivos <code>pago-…</code>.
          </li>
          <li>Revisa la lista (ya viene con la categoría sugerida) y toca <b>Importar</b>. Lo que ya importaste antes sale marcado como duplicado.</li>
        </ol>
        <p class="nota">
          Dos pagos idénticos (mismo comercio, mismo valor y mismo día) se importan bien si los eliges juntos en la misma vez.
        </p>
      </section>

      <section class="tarjeta advertencia">
        <p>
          <b>Aviso honesto:</b> no he podido probar esto en un iPhone real, y Apple cambia los nombres de las opciones de Atajos entre versiones. Si algún paso no
          se ve como lo describo, dime qué opciones aparecen y lo ajusto.
        </p>
      </section>

      <button class="boton-secundario" onClick={() => irA('importar')}>
        Volver a importar
      </button>
    </>
  );
}
