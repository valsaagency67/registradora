/**
 * Captura rápida: cuéntale a la app lo que pasó, hablando o escribiendo.
 *
 *   "se me fueron 30 mil en almuerzo"      "me llegaron 2 palos de un cliente"
 *   "uber 18k y almuerzo 15 mil"           "borra el último"
 *
 * La app entiende la frase (ver dominio/captura.ts) y te muestra tarjetas con
 * lo que entendió, editables. Nada se guarda hasta que tocas "Guardar".
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { agregarMovimientosLote, eliminarMovimiento, eliminarMovimientos } from '../datos/estado';
import { useEstado } from '../datos/usarEstado';
import { evaluar } from '../dominio/calculadora';
import { interpretar, type MovimientoDicho } from '../dominio/captura';
import { categoriasPara } from '../dominio/categorias';
import { formatearPesos } from '../dominio/dinero';
import { hoyISO, sumarDias } from '../dominio/fechas';
import { huella, sugerirCategoria } from '../dominio/importar';
import { decodificarTexto } from '../dominio/lectorCsv';
import type { Movimiento, TipoMovimiento } from '../dominio/tipos';
import { cerrarAviso, mostrarAviso } from '../ui/aviso';
import { guardarUltimaCuenta, leerUltimaCuenta } from '../ui/preferencias';
import { irA } from '../ui/ruta';
import { useVoz } from '../ui/voz';

interface Tarjeta {
  clave: number;
  tipo: TipoMovimiento;
  montoTexto: string;
  nota: string;
  categoriaId: string | null;
  cuentaId: string;
  fecha: string;
  fragmento: string;
  /** Si viene de un archivo del Atajo: identificador estable para no cargarla dos veces. */
  idExterno?: string;
}

const EJEMPLOS = [
  'Se me fueron 30 mil en almuerzo',
  'Me llegaron 2 palos de un cliente',
  'Uber 18k y almuerzo 15 mil',
  'Gasté 20 lucas en mercado ayer con Nequi',
];

export function Rapido() {
  const { listo, cuentas, categorias, movimientos } = useEstado();
  const hoy = hoyISO();
  const [texto, setTexto] = useState('');
  const [tarjetas, setTarjetas] = useState<Tarjeta[]>([]);
  const [borrar, setBorrar] = useState(false);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [info, setInfo] = useState('');
  const selectorFrases = useRef<HTMLInputElement>(null);

  // Un aviso de una acción anterior no debe tapar esta pantalla.
  useEffect(() => cerrarAviso(), []);

  const ultima = leerUltimaCuenta();
  const cuentaPorDefecto = cuentas.find((c) => c.id === ultima)?.id ?? cuentas[0]?.id ?? '';

  function entender(frase: string) {
    setError('');
    setBorrar(false);
    setTarjetas([]);
    if (frase.trim() === '') return;
    const r = interpretar(frase, { hoy, cuentas: cuentas.map((c) => ({ id: c.id, nombre: c.nombre })), categorias, historial: movimientos });
    if (r.tipo === 'borrar-ultimo') return setBorrar(true);
    if (r.movimientos.length === 0) {
      return setError('No encontré ningún monto. Prueba así: "se me fueron 30 mil en almuerzo" o "me llegaron 50 mil".');
    }
    setTarjetas(r.movimientos.map((m: MovimientoDicho, i) => ({
      clave: i,
      tipo: m.tipo,
      montoTexto: String(m.monto),
      nota: m.nota,
      categoriaId: m.categoriaId,
      cuentaId: m.cuentaId ?? cuentaPorDefecto,
      fecha: m.fecha,
      fragmento: m.fragmento,
    })));
  }

  const voz = useVoz({
    alTexto: setTexto,
    alTerminar: (final) => {
      setTexto(final);
      entender(final);
    },
    alError: setError,
  });

  if (!listo) return <p class="nota centrado">Cargando…</p>;

  if (cuentas.length === 0) {
    return (
      <>
        <Cabecera />
        <section class="tarjeta vacia">
          <p>Para registrar movimientos primero necesitas una cuenta.</p>
          <button class="boton" onClick={() => irA('cuentas')}>
            Crear mis cuentas
          </button>
        </section>
      </>
    );
  }

  const ultimoMovimiento: Movimiento | undefined = movimientos.reduce<Movimiento | undefined>((a, m) => (!a || m.creadoEn > a.creadoEn ? m : a), undefined);

  function cambiar(clave: number, cambios: Partial<Tarjeta>) {
    setTarjetas((ts) => ts.map((t) => (t.clave === clave ? { ...t, ...cambios } : t)));
  }

  function cambiarTipo(t: Tarjeta, tipo: TipoMovimiento) {
    cambiar(t.clave, { tipo, categoriaId: t.nota ? sugerirCategoria(t.nota, tipo, categorias, movimientos) : null });
  }

  /** Lee los archivos de texto que guardó el Atajo (uno por frase) y arma las tarjetas, sin repetir lo ya cargado. */
  async function alElegirFrases(e: Event) {
    const entrada = e.currentTarget as HTMLInputElement;
    const archivos = Array.from(entrada.files ?? []);
    entrada.value = '';
    setError('');
    setInfo('');
    setBorrar(false);
    if (archivos.length === 0) return;
    if (archivos.length > 300) return setError('Son demasiados archivos de una vez (máximo 300).');

    const yaCargadas = new Set(movimientos.map((m) => m.idExterno).filter(Boolean));
    const contexto = { hoy, cuentas: cuentas.map((c) => ({ id: c.id, nombre: c.nombre })), categorias, historial: movimientos };
    const nuevas: Tarjeta[] = [];
    let repetidas = 0;
    let sinEntender = 0;

    for (const archivo of archivos) {
      let frase: string;
      try {
        frase = decodificarTexto(await archivo.arrayBuffer()).replace(/\s+/g, ' ').trim();
      } catch {
        sinEntender++;
        continue;
      }
      if (frase === '') continue;
      const r = interpretar(frase, contexto);
      if (r.tipo !== 'movimientos' || r.movimientos.length === 0) {
        sinEntender++;
        continue;
      }
      r.movimientos.forEach((m, k) => {
        const idExterno = `frase:${huella(frase)}:${k}`;
        if (yaCargadas.has(idExterno)) {
          repetidas++;
          return;
        }
        nuevas.push({
          clave: nuevas.length,
          tipo: m.tipo,
          montoTexto: String(m.monto),
          nota: m.nota,
          categoriaId: m.categoriaId,
          cuentaId: m.cuentaId ?? cuentaPorDefecto,
          fecha: m.fecha,
          fragmento: frase,
          idExterno,
        });
      });
    }

    setTexto('');
    setTarjetas(nuevas);
    const partes = [`Leí ${archivos.length} ${archivos.length === 1 ? 'archivo' : 'archivos'}`];
    if (repetidas > 0) partes.push(`${repetidas} ya estaban guardados`);
    if (sinEntender > 0) partes.push(`${sinEntender} no los pude entender`);
    setInfo(`${partes.join('; ')}.`);
    if (nuevas.length === 0) setError(repetidas > 0 ? 'Todo lo de esos archivos ya estaba guardado.' : 'No encontré movimientos en esos archivos.');
  }

  async function guardar() {
    setError('');
    const lote = [];
    for (let i = 0; i < tarjetas.length; i++) {
      const t = tarjetas[i];
      const r = evaluar(t.montoTexto);
      const etiqueta = tarjetas.length > 1 ? `Movimiento ${i + 1}: ` : '';
      if (!r.ok) return setError(`${etiqueta}${r.error}`);
      if (r.valor <= 0) return setError(`${etiqueta}el monto debe ser mayor que cero`);
      lote.push({ tipo: t.tipo, monto: r.valor, cuentaId: t.cuentaId, categoriaId: t.categoriaId, nota: t.nota, fecha: t.fecha, ...(t.idExterno ? { idExterno: t.idExterno } : {}) });
    }
    setGuardando(true);
    try {
      const hechos = await agregarMovimientosLote(lote);
      guardarUltimaCuenta(lote[lote.length - 1].cuentaId);
      mostrarAviso(
        hechos.length === 1
          ? `${hechos[0].tipo === 'gasto' ? 'Gasto' : 'Ingreso'} de ${formatearPesos(hechos[0].monto)} guardado`
          : `Guardé ${hechos.length} movimientos`,
        { texto: 'Deshacer', alPulsar: () => void eliminarMovimientos(hechos.map((m) => m.id)) },
      );
      irA('inicio');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar');
      setGuardando(false);
    }
  }

  async function borrarUltimo() {
    if (!ultimoMovimiento) return;
    await eliminarMovimiento(ultimoMovimiento.id);
    mostrarAviso('Borré el último movimiento');
    irA('inicio');
  }

  return (
    <>
      <Cabecera />

      <section class="tarjeta">
        {voz.disponible ? (
          <>
            <button class={`boton-mic ${voz.escuchando ? 'escuchando' : ''}`} onClick={voz.iniciar} aria-pressed={voz.escuchando}>
              <IconoMicrofono />
              <span>{voz.escuchando ? 'Te escucho… toca para parar' : 'Toca y habla'}</span>
            </button>
            <p class="nota">El dictado lo hace tu celular (Apple o Google), no Registradora: a la app solo llega el texto.</p>
          </>
        ) : (
          <p class="nota">
            <b>Para hablar,</b> toca el micrófono del teclado (abajo a la derecha, cuando escribas en el cuadro) y di lo que pasó.
          </p>
        )}

        <label class="etiqueta-campo">
          O escribe (también puedes dictar con el micrófono del teclado)
          <textarea
            class="campo campo-texto"
            rows={3}
            value={texto}
            placeholder="Se me fueron 30 mil en almuerzo"
            onInput={(e) => setTexto(e.currentTarget.value)}
          />
        </label>
        <button class="boton" disabled={texto.trim() === ''} onClick={() => entender(texto)}>
          Entender
        </button>
      </section>

      <section class="tarjeta">
        <p class="etiqueta">¿Registras con un Atajo (toque atrás o Botón de Acción)?</p>
        <p class="nota">Carga aquí las frases que guardó tu iPhone, de una sola vez.</p>
        <button class="boton-secundario" onClick={() => selectorFrases.current?.click()}>
          Cargar frases guardadas
        </button>
        <input ref={selectorFrases} type="file" multiple accept=".txt,text/plain" hidden onChange={alElegirFrases} />
        <button class="enlace enlace-bloque" onClick={() => irA('atajos')}>
          Cómo crear el Atajo
        </button>
      </section>

      {info && <p class="nota">{info}</p>}

      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}

      {tarjetas.length === 0 && !borrar && (
        <section class="grupo">
          <p class="etiqueta">Ejemplos (toca uno)</p>
          <div class="fichas">
            {EJEMPLOS.map((e) => (
              <button
                key={e}
                type="button"
                class="ficha"
                onClick={() => {
                  setTexto(e);
                  entender(e);
                }}
              >
                {e}
              </button>
            ))}
          </div>
          <p class="nota">
            Entiendo montos como "30 mil", "treinta mil", "18k", "20 lucas" y "2 palos"; cuentas ("con Nequi"); fechas ("ayer", "el lunes"); y varios
            movimientos en una frase. Para deshacer, di "borra el último".
          </p>
        </section>
      )}

      {borrar && (
        <section class="tarjeta">
          {ultimoMovimiento ? (
            <>
              <p class="etiqueta">¿Borrar el último movimiento?</p>
              <p>
                <b>{ultimoMovimiento.tipo === 'gasto' ? 'Gasto' : 'Ingreso'}</b> de <b>{formatearPesos(ultimoMovimiento.monto)}</b>
                {ultimoMovimiento.nota ? ` · ${ultimoMovimiento.nota}` : ''}
              </p>
              <button class="boton" onClick={borrarUltimo}>
                Sí, borrarlo
              </button>
              <button class="boton-secundario" onClick={() => setBorrar(false)}>
                No
              </button>
            </>
          ) : (
            <p>Todavía no hay movimientos para borrar.</p>
          )}
        </section>
      )}

      {tarjetas.length > 0 && (
        <>
          <p class="nota">
            Esto fue lo que entendí. Corrige lo que haga falta; <b>aún no se guarda nada</b>.
          </p>
          <ul class="lista-tarjetas">
            {tarjetas.map((t, i) => {
              const monto = evaluar(t.montoTexto);
              return (
                <li key={t.clave} class="tarjeta tarjeta-captura">
                  <div class="tarjeta-captura-cab">
                    <div class="selector selector-chico" role="radiogroup" aria-label="Tipo">
                      <button role="radio" aria-checked={t.tipo === 'gasto'} class={t.tipo === 'gasto' ? 'elegido' : ''} onClick={() => cambiarTipo(t, 'gasto')}>
                        Gasto
                      </button>
                      <button role="radio" aria-checked={t.tipo === 'ingreso'} class={t.tipo === 'ingreso' ? 'elegido' : ''} onClick={() => cambiarTipo(t, 'ingreso')}>
                        Ingreso
                      </button>
                    </div>
                    <button class="icono-boton" aria-label={`Quitar el movimiento ${i + 1}`} onClick={() => setTarjetas((ts) => ts.filter((x) => x.clave !== t.clave))}>
                      ✕
                    </button>
                  </div>

                  <label class="etiqueta-campo">
                    Monto {monto.ok && monto.valor > 0 && <span class="nota">= {formatearPesos(monto.valor)}</span>}
                    <input class="campo" type="text" inputMode="numeric" value={t.montoTexto} onInput={(e) => cambiar(t.clave, { montoTexto: e.currentTarget.value })} />
                  </label>
                  <label class="etiqueta-campo">
                    Nota
                    <input class="campo" type="text" value={t.nota} maxLength={200} onInput={(e) => cambiar(t.clave, { nota: e.currentTarget.value })} />
                  </label>

                  <div class="dos-columnas">
                    <label class="etiqueta-campo">
                      Categoría
                      <select class="campo" value={t.categoriaId ?? ''} onChange={(e) => cambiar(t.clave, { categoriaId: e.currentTarget.value || null })}>
                        <option value="">Sin categoría</option>
                        {categoriasPara(categorias, t.tipo).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nombre}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label class="etiqueta-campo">
                      Cuenta
                      <select class="campo" value={t.cuentaId} onChange={(e) => cambiar(t.clave, { cuentaId: e.currentTarget.value })}>
                        {cuentas.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nombre}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div class="fichas">
                    <button type="button" class={`ficha ficha-chica ${t.fecha === hoy ? 'elegida' : ''}`} onClick={() => cambiar(t.clave, { fecha: hoy })}>
                      Hoy
                    </button>
                    <button type="button" class={`ficha ficha-chica ${t.fecha === sumarDias(hoy, -1) ? 'elegida' : ''}`} onClick={() => cambiar(t.clave, { fecha: sumarDias(hoy, -1) })}>
                      Ayer
                    </button>
                    <input
                      class="campo campo-fecha"
                      type="date"
                      value={t.fecha}
                      max={hoy}
                      aria-label="Otra fecha"
                      onInput={(e) => e.currentTarget.value && cambiar(t.clave, { fecha: e.currentTarget.value })}
                    />
                  </div>
                  <p class="nota">Dijiste: “{t.fragmento}”</p>
                </li>
              );
            })}
          </ul>

          <div class="barra-guardar">
            <button class="boton boton-grande" disabled={guardando} onClick={guardar}>
              {guardando ? 'Guardando…' : tarjetas.length === 1 ? 'Guardar' : `Guardar ${tarjetas.length} movimientos`}
            </button>
          </div>
        </>
      )}
    </>
  );
}

function Cabecera() {
  return (
    <header class="cabecera-importar">
      <button class="icono-boton" aria-label="Cerrar" onClick={() => irA('inicio')}>
        ✕
      </button>
      <h1>Decir o escribir</h1>
    </header>
  );
}

function IconoMicrofono() {
  return (
    <svg class="icono-mic" viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}
