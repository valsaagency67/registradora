/**
 * Agregar un movimiento (gasto o ingreso) en pocos toques:
 *   monto con calculadora → (cuenta) → categoría → Guardar.
 *
 * La cuenta se propone sola (la última que usaste), la fecha es hoy y la nota
 * es opcional, así que lo mínimo son: teclear el monto y tocar Guardar.
 */
import { useEffect, useState } from 'preact/hooks';
import { Teclado } from '../componentes/Teclado';
import { agregarMovimiento, eliminarMovimiento } from '../datos/estado';
import { useEstado } from '../datos/usarEstado';
import { evaluar, evaluarParcial, tieneOperacion } from '../dominio/calculadora';
import { categoriasPara } from '../dominio/categorias';
import { formatearPesos } from '../dominio/dinero';
import { hoyISO, sumarDias } from '../dominio/fechas';
import { frecuentes } from '../dominio/frecuentes';
import type { TipoMovimiento } from '../dominio/tipos';
import { cerrarAviso, mostrarAviso } from '../ui/aviso';
import { guardarUltimaCuenta, leerUltimaCuenta } from '../ui/preferencias';
import { irA, parametrosDesdeHash } from '../ui/ruta';
import { aplicarTecla, formatearExpresion } from '../ui/teclado';

export function Agregar() {
  const { listo, cuentas, categorias, movimientos } = useEstado();

  const [tipo, setTipo] = useState<TipoMovimiento>(() =>
    parametrosDesdeHash(window.location.hash).get('tipo') === 'ingreso' ? 'ingreso' : 'gasto',
  );
  const [texto, setTexto] = useState('');
  const [cuentaElegida, setCuentaElegida] = useState<string | null>(null);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [nota, setNota] = useState('');
  const [hoy] = useState(() => hoyISO());
  const [fecha, setFecha] = useState(hoy);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Un aviso de una acción anterior no debe tapar el teclado.
  useEffect(() => cerrarAviso(), []);

  if (!listo) return <p class="nota centrado">Cargando…</p>;

  // Cuenta: la que elegiste; si no, la última usada; si no, la primera.
  const ultima = leerUltimaCuenta();
  const cuentaId =
    cuentas.find((c) => c.id === cuentaElegida)?.id ??
    cuentas.find((c) => c.id === ultima)?.id ??
    cuentas[0]?.id ??
    null;

  const opcionesCategoria = categoriasPara(categorias, tipo);
  const categoriaValida = opcionesCategoria.some((c) => c.id === categoriaId) ? categoriaId : null;

  const nombreCategoria = new Map(categorias.map((c) => [c.id, c.nombre]));
  const usuales = texto === '' ? frecuentes(movimientos, hoy).filter((f) => cuentas.some((c) => c.id === f.cuentaId)) : [];

  /** Una ficha de frecuentes llena todo el formulario: solo falta tocar Guardar. */
  function usarFrecuente(f: (typeof usuales)[number]) {
    setTipo(f.tipo);
    setTexto(String(f.monto));
    setCuentaElegida(f.cuentaId);
    setCategoriaId(f.categoriaId);
    setNota(f.nota);
    setFecha(hoy);
    setError('');
  }

  const vista = evaluarParcial(texto);
  const montoVista = vista.ok ? vista.valor : 0;
  const conOperacion = tieneOperacion(texto);

  function cambiarTipo(nuevo: TipoMovimiento) {
    setTipo(nuevo);
    setCategoriaId(null);
    setError('');
  }

  async function guardar() {
    const resultado = evaluar(texto);
    if (!resultado.ok) return setError(resultado.error);
    if (resultado.valor <= 0) return setError('El monto debe ser mayor que cero');
    if (!cuentaId) return setError('Primero crea una cuenta');

    setGuardando(true);
    try {
      const m = await agregarMovimiento({
        tipo,
        monto: resultado.valor,
        cuentaId,
        categoriaId: categoriaValida,
        nota,
        fecha,
      });
      guardarUltimaCuenta(cuentaId);
      const nombre = cuentas.find((c) => c.id === cuentaId)?.nombre ?? '';
      mostrarAviso(`${tipo === 'gasto' ? 'Gasto' : 'Ingreso'} de ${formatearPesos(m.monto)} en ${nombre}`, {
        texto: 'Deshacer',
        alPulsar: () => void eliminarMovimiento(m.id),
      });
      irA('inicio');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar');
      setGuardando(false);
    }
  }

  if (cuentas.length === 0) {
    return (
      <>
        <BarraSuperior />
        <section class="tarjeta vacia">
          <p>Para registrar un movimiento primero necesitas una cuenta.</p>
          <button class="boton" onClick={() => irA('cuentas')}>
            Crear mis cuentas
          </button>
        </section>
      </>
    );
  }

  return (
    <>
      <BarraSuperior tipo={tipo} alCambiar={cambiarTipo} />

      <section class="pantalla-monto" aria-live="polite">
        <p class="expresion">{conOperacion ? formatearExpresion(texto) : ' '}</p>
        <p class={`cifra-grande monto-${tipo}`}>{formatearPesos(montoVista)}</p>
        {error && (
          <p class="error" role="alert">
            {error}
          </p>
        )}
      </section>

      {usuales.length > 0 && (
        <section class="grupo">
          <p class="etiqueta">Frecuentes</p>
          <div class="fichas fichas-fila">
            {usuales.map((f) => (
              <button
                type="button"
                key={`${f.tipo}|${f.monto}|${f.nota}|${f.categoriaId}|${f.cuentaId}`}
                class="ficha ficha-frecuente"
                onClick={() => usarFrecuente(f)}
              >
                {f.nota || (f.categoriaId ? nombreCategoria.get(f.categoriaId) : '') || 'Sin nombre'} · {formatearPesos(f.monto)}
              </button>
            ))}
          </div>
        </section>
      )}

      <Teclado
        alPulsar={(t) => {
          setError('');
          setTexto((actual) => aplicarTecla(actual, t));
        }}
      />

      <section class="grupo">
        <p class="etiqueta">Cuenta</p>
        <div class="fichas">
          {cuentas.map((c) => (
            <button
              type="button"
              key={c.id}
              class={`ficha ${c.id === cuentaId ? 'elegida' : ''}`}
              aria-pressed={c.id === cuentaId}
              onClick={() => setCuentaElegida(c.id)}
            >
              {c.nombre}
            </button>
          ))}
        </div>
      </section>

      <section class="grupo">
        <p class="etiqueta">Categoría</p>
        <div class="fichas">
          {opcionesCategoria.map((c) => (
            <button
              type="button"
              key={c.id}
              class={`ficha ${c.id === categoriaValida ? 'elegida' : ''}`}
              aria-pressed={c.id === categoriaValida}
              onClick={() => setCategoriaId(c.id === categoriaValida ? null : c.id)}
            >
              {c.nombre}
            </button>
          ))}
        </div>
      </section>

      <section class="grupo">
        <p class="etiqueta">Nota (opcional)</p>
        <input
          class="campo"
          type="text"
          value={nota}
          maxLength={200}
          placeholder="Por ejemplo: mercado de la semana"
          onInput={(e) => setNota(e.currentTarget.value)}
        />
      </section>

      <section class="grupo">
        <p class="etiqueta">Fecha</p>
        <div class="fichas">
          <button type="button" class={`ficha ${fecha === hoy ? 'elegida' : ''}`} onClick={() => setFecha(hoy)}>
            Hoy
          </button>
          <button
            type="button"
            class={`ficha ${fecha === sumarDias(hoy, -1) ? 'elegida' : ''}`}
            onClick={() => setFecha(sumarDias(hoy, -1))}
          >
            Ayer
          </button>
          <input
            class="campo campo-fecha"
            type="date"
            value={fecha}
            max={hoy}
            aria-label="Otra fecha"
            onInput={(e) => e.currentTarget.value && setFecha(e.currentTarget.value)}
          />
        </div>
      </section>

      <div class="barra-guardar">
        <button class="boton boton-grande" disabled={guardando} onClick={guardar}>
          {guardando ? 'Guardando…' : `Guardar ${tipo}${montoVista > 0 ? ` · ${formatearPesos(montoVista)}` : ''}`}
        </button>
      </div>
    </>
  );
}

/** Fila superior: cerrar (✕) y selector Gasto / Ingreso. */
function BarraSuperior({ tipo, alCambiar }: { tipo?: TipoMovimiento; alCambiar?: (t: TipoMovimiento) => void }) {
  return (
    <header class="barra-superior">
      <button class="icono-boton" aria-label="Cancelar" onClick={() => irA('inicio')}>
        ✕
      </button>
      {tipo && alCambiar && (
        <div class="selector" role="radiogroup" aria-label="Tipo de movimiento">
          <button role="radio" aria-checked={tipo === 'gasto'} class={tipo === 'gasto' ? 'elegido' : ''} onClick={() => alCambiar('gasto')}>
            Gasto
          </button>
          <button role="radio" aria-checked={tipo === 'ingreso'} class={tipo === 'ingreso' ? 'elegido' : ''} onClick={() => alCambiar('ingreso')}>
            Ingreso
          </button>
        </div>
      )}
      {tipo && (
        <button class="icono-boton" aria-label="Decir o escribir el movimiento" onClick={() => irA('rapido')}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>
      )}
    </header>
  );
}
