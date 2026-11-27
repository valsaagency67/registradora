/**
 * Una fila de la lista de movimientos: ícono de la categoría en un recuadro,
 * nombre, cuenta y monto. Al tocarla se abre un panel para corregirla:
 * - elegir (o quitar) la categoría con un toque, que se guarda al instante;
 * - cambiar monto, nota, fecha o cuenta;
 * - eliminarla.
 */
import { useState } from 'preact/hooks';
import { editarMovimiento, eliminarMovimiento } from '../datos/estado';
import { categoriasPara } from '../dominio/categorias';
import { evaluar } from '../dominio/calculadora';
import { formatearPesos } from '../dominio/dinero';
import { etiquetaDia, sumarDias } from '../dominio/fechas';
import type { Categoria, Cuenta, Movimiento } from '../dominio/tipos';
import { mostrarAviso } from '../ui/aviso';
import { colorDeCategoria, iconoDeCategoria } from '../ui/categorias';

interface Props {
  movimiento: Movimiento;
  cuentas: Cuenta[];
  categorias: Categoria[];
  hoy: string;
  /** En listas agrupadas por día, la fecha ya está en el encabezado. */
  ocultarFecha?: boolean;
}

const mensaje = (e: unknown, defecto: string) => (e instanceof Error ? e.message : defecto);

export function FilaMovimiento({ movimiento: m, cuentas, categorias, hoy, ocultarFecha }: Props) {
  const [abierta, setAbierta] = useState(false);
  const [editando, setEditando] = useState(false);
  const [monto, setMonto] = useState(String(m.monto));
  const [nota, setNota] = useState(m.nota);
  const [fecha, setFecha] = useState(m.fecha);
  const [cuentaId, setCuentaId] = useState(m.cuentaId);
  const [guardando, setGuardando] = useState(false);

  const nombreCuenta = cuentas.find((c) => c.id === m.cuentaId)?.nombre ?? 'Cuenta eliminada';
  const nombreCategoria = m.categoriaId ? (categorias.find((c) => c.id === m.categoriaId)?.nombre ?? null) : null;
  const opciones = categoriasPara(categorias, m.tipo);

  async function elegirCategoria(id: string) {
    try {
      await editarMovimiento(m.id, { categoriaId: id === m.categoriaId ? null : id });
    } catch (e) {
      mostrarAviso(mensaje(e, 'No se pudo cambiar la categoría'));
    }
  }

  function abrirEdicion() {
    // Siempre parte de lo que está guardado, no de un intento anterior.
    setMonto(String(m.monto));
    setNota(m.nota);
    setFecha(m.fecha);
    setCuentaId(m.cuentaId);
    setEditando(true);
  }

  async function guardarCambios() {
    const calculo = evaluar(monto);
    if (!calculo.ok) {
      mostrarAviso(calculo.error);
      return;
    }
    setGuardando(true);
    try {
      await editarMovimiento(m.id, { monto: calculo.valor, nota, fecha, cuentaId });
      setEditando(false);
      mostrarAviso('Cambios guardados');
    } catch (e) {
      mostrarAviso(mensaje(e, 'No se pudieron guardar los cambios'));
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar() {
    const detalle = `${m.tipo === 'gasto' ? 'gasto' : 'ingreso'} de ${formatearPesos(m.monto)}`;
    if (!window.confirm(`¿Eliminar este ${detalle}? El saldo de ${nombreCuenta} se corrige.`)) return;
    try {
      await eliminarMovimiento(m.id);
      mostrarAviso('Movimiento eliminado');
    } catch (e) {
      mostrarAviso(mensaje(e, 'No se pudo eliminar'));
    }
  }

  const sinCategoria = nombreCategoria === null;
  const titulo = nombreCategoria ?? 'Sin categoría';
  const subtitulo = ocultarFecha ? nombreCuenta : `${nombreCuenta} · ${etiquetaDia(m.fecha, hoy)}`;

  return (
    <li class="fila">
      <button class="fila-principal" onClick={() => setAbierta(!abierta)} aria-expanded={abierta}>
        <span class="fila-icono" style={{ '--cat': colorDeCategoria(m.categoriaId) }} aria-hidden="true">
          {iconoDeCategoria(m.categoriaId)}
        </span>
        <span class="fila-texto">
          <span class={`fila-titulo ${sinCategoria ? 'fila-sin-categoria' : ''}`}>{titulo}</span>
          {m.nota && <span class="fila-nota">{m.nota}</span>}
          <span class="fila-sub">{subtitulo}</span>
        </span>
        <span class={`fila-monto ${m.tipo}`}>
          {m.tipo === 'ingreso' ? '+' : '−'}
          {formatearPesos(m.monto)}
        </span>
      </button>

      {abierta && (
        <div class="fila-panel">
          <p class="etiqueta">{sinCategoria ? 'Elige una categoría' : 'Categoría'}</p>
          <div class="fichas">
            {opciones.map((c) => (
              <button
                type="button"
                key={c.id}
                class={`ficha ${c.id === m.categoriaId ? 'elegida' : ''}`}
                aria-pressed={c.id === m.categoriaId}
                onClick={() => elegirCategoria(c.id)}
              >
                {c.nombre}
              </button>
            ))}
          </div>

          {!editando ? (
            <button class="boton-secundario boton-bajo" onClick={abrirEdicion}>
              Cambiar monto, nota, fecha o cuenta
            </button>
          ) : (
            <div class="fila-edicion">
              <label class="etiqueta-campo">
                <span class="etiqueta">Monto</span>
                <input
                  class="campo"
                  type="text"
                  inputMode="decimal"
                  value={monto}
                  aria-label="Monto"
                  onInput={(e) => setMonto(e.currentTarget.value)}
                />
              </label>
              <label class="etiqueta-campo">
                <span class="etiqueta">Nota</span>
                <input
                  class="campo"
                  type="text"
                  value={nota}
                  maxLength={200}
                  aria-label="Nota"
                  onInput={(e) => setNota(e.currentTarget.value)}
                />
              </label>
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
              {cuentas.length > 1 && (
                <>
                  <p class="etiqueta">Cuenta</p>
                  <div class="fichas">
                    {cuentas.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        class={`ficha ${c.id === cuentaId ? 'elegida' : ''}`}
                        aria-pressed={c.id === cuentaId}
                        onClick={() => setCuentaId(c.id)}
                      >
                        {c.nombre}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div class="dos-botones">
                <button class="boton-secundario" onClick={() => setEditando(false)}>
                  Cancelar
                </button>
                <button class="boton" disabled={guardando} onClick={guardarCambios}>
                  {guardando ? 'Guardando…' : 'Guardar cambios'}
                </button>
              </div>
            </div>
          )}

          <button class="boton-peligro" onClick={eliminar}>
            Eliminar
          </button>
        </div>
      )}
    </li>
  );
}
