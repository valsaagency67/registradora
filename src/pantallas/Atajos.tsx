/**
 * Guía: registrar desde el iPhone sin abrir la app, con Atajos.
 *
 * Un Atajo NO puede escribir dentro de Registradora (no hay servidor, y una app
 * instalada desde la web no recibe datos de otras apps). Por eso cada Atajo guarda
 * un archivito en iCloud Drive y tú los cargas todos juntos cuando quieras.
 * Así no hay claves, ni conexión con el banco, ni nada que salga de tu celular.
 */
import { irA } from '../ui/ruta';

export function Atajos() {
  return (
    <>
      <header class="cabecera-importar">
        <button class="icono-boton" aria-label="Cerrar" onClick={() => irA('inicio')}>
          ✕
        </button>
        <h1>Atajos del iPhone</h1>
      </header>

      <section class="tarjeta destacada">
        <p>
          <b>La idea:</b> tocas la parte de atrás del celular (o el Botón de Acción), le dices o le escribes lo que pasó, y el iPhone lo guarda en un
          archivito. Cuando quieras, abres Registradora y los cargas todos juntos. Sin claves y sin conectar el banco.
        </p>
      </section>

      <details class="tarjeta receta" open>
        <summary class="etiqueta">1 · Registrar con la voz (toque atrás o Botón de Acción)</summary>
        <p class="nota">
          Dices "gasté 30 mil en almuerzo con Nequi" y listo. Es lo más rápido: 2 acciones.
        </p>
        <ol class="pasos">
          <li>
            Abre <b>Atajos</b> → <b>+</b> y ponle de nombre <b>Registrar</b>.
          </li>
          <li>
            Agrega <b>Dictar texto</b> (idioma: Español de Colombia, detener: <b>Después de una pausa</b>).
          </li>
          <li>
            Agrega <b>Formatear fecha</b> con la <b>fecha actual</b>, formato <b>Personalizado</b>: <code>yyyy-MM-dd</code>.
          </li>
          <li>
            Agrega <b>Texto</b> y escribe, tocando el campo para elegir cada variable: <code>[Fecha con formato] [Texto dictado]</code>
          </li>
          <li>
            Agrega otra <b>Formatear fecha</b> con formato <code>yyyyMMdd-HHmmss</code>.
          </li>
          <li>
            Agrega <b>Guardar archivo</b>: carpeta <b>iCloud Drive → Registradora</b> (créala), apaga <b>Preguntar dónde guardar</b> y <b>Sobrescribir si
            existe</b>, nombre <code>frase-[fecha con segundos].txt</code>.
          </li>
          <li>
            Para activarlo: <b>Ajustes → Accesibilidad → Tocar → Toque atrás</b> → <b>Doble toque</b> → elige <b>Registrar</b>. (Con un iPhone con Botón de
            Acción: <b>Ajustes → Botón de Acción → Atajo</b>.)
          </li>
        </ol>
        <p class="etiqueta subtitulo">Después, en Registradora</p>
        <p class="nota">
          <b>Decir o escribir → Cargar frases guardadas</b>, elige los archivos <code>frase-…</code> y revisa las tarjetas. Si cargas los mismos archivos otra vez, no se
          duplican.
        </p>
        <button class="boton-secundario" onClick={() => irA('rapido')}>
          Ir a Decir o escribir
        </button>
      </details>

      <details class="tarjeta receta">
        <summary class="etiqueta">2 · Con preguntas en pantalla (como en el video)</summary>
        <p class="nota">Te pregunta el monto, la categoría y la descripción. Más pasos al registrar, pero eliges la categoría en el momento.</p>
        <ol class="pasos">
          <li>
            Nuevo atajo <b>Gasto rápido</b>. Agrega <b>Pedir entrada</b>: tipo <b>Número</b>, pregunta <i>Monto</i>.
          </li>
          <li>
            Agrega <b>Elegir de la lista</b> con tus categorías, una por línea, <b>escritas igual que en Registradora</b>: Comida, Transporte, Vivienda, Servicios,
            Software y herramientas, Publicidad, Impuestos, Salud, Ocio, Intereses, Otros.
          </li>
          <li>
            Agrega <b>Pedir entrada</b>: tipo <b>Texto</b>, pregunta <i>Descripción</i>.
          </li>
          <li>
            <b>Formatear fecha</b> (<code>yyyy-MM-dd</code>) y luego <b>Texto</b> con dos líneas:
            <pre class="bloque-codigo">{`Fecha;Gasto;Comercio;Categoria
[Fecha con formato];[Monto];[Descripción];[Elemento elegido]`}</pre>
          </li>
          <li>
            <b>Formatear fecha</b> (<code>yyyyMMdd-HHmmss</code>) y <b>Guardar archivo</b> en <b>iCloud Drive → Registradora</b> con nombre <code>gasto-[fecha con segundos].csv</code>
            (preguntar dónde guardar y sobrescribir, apagados).
          </li>
          <li>Actívalo con <b>Toque atrás</b> o el <b>Botón de Acción</b>, igual que arriba.</li>
        </ol>
        <p class="etiqueta subtitulo">Después, en Registradora</p>
        <p class="nota">
          <b>Movimientos → Importar del banco → Elegir archivo</b> y marca todos los <code>gasto-…</code>. Ya vienen con la categoría que elegiste.
        </p>
      </details>

      <details class="tarjeta receta">
        <summary class="etiqueta">3 · Pagos con Apple Wallet (Apple Pay)</summary>
        <p class="nota">Cada pago con una tarjeta de tu Wallet se anota solo. Necesita iOS 17 o más nuevo, y no ve transferencias, PSE ni efectivo.</p>
        <ol class="pasos">
          <li>
            <b>Atajos → Automatización → + → Transacción</b>. Elige tus tarjetas, deja <b>Ejecutar inmediatamente</b>.
          </li>
          <li>
            <b>Formatear fecha</b> (<code>yyyy-MM-dd</code>) y <b>Texto</b> con dos líneas (<i>Importe</i> y <i>Comercio</i> salen de la <b>Entrada del atajo</b>):
            <pre class="bloque-codigo">{`Fecha;Gasto;Comercio
[Fecha con formato];[Importe];[Comercio]`}</pre>
          </li>
          <li>
            <b>Formatear fecha</b> (<code>yyyyMMdd-HHmmss</code>) y <b>Guardar archivo</b> en <b>iCloud Drive → Registradora</b>, nombre <code>pago-[fecha con segundos].csv</code>.
          </li>
        </ol>
        <p class="etiqueta subtitulo">Después, en Registradora</p>
        <p class="nota">
          <b>Movimientos → Importar del banco → Elegir archivo</b> y marca todos los <code>pago-…</code>. Lo ya importado sale marcado como duplicado.
        </p>
      </details>

      <section class="tarjeta">
        <p class="etiqueta">¿Por qué no abre la app directo?</p>
        <p class="nota">
          En iPhone, una app instalada desde la web no recibe datos de otras apps ni de los Atajos, y un enlace desde un Atajo se abre en Safari, que guarda los datos por
          separado. Por eso los Atajos guardan archivos y la app los carga. Es un paso más, pero todo queda en tu celular.
        </p>
      </section>

      <section class="tarjeta advertencia">
        <p>
          <b>Aviso honesto:</b> no he podido probar estos Atajos en un iPhone real, y Apple cambia los nombres de las opciones entre versiones. Si un paso no se ve como lo
          describo, dime qué opciones aparecen y lo ajusto. Si tu teléfono está bloqueado, es posible que el dictado te pida desbloquearlo primero.
        </p>
      </section>
    </>
  );
}
