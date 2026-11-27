/**
 * Una fila de la lista de movimientos: ícono de la categoría en un recuadro,
 * nombre, cuenta y monto. Al tocarla se abre y ofrece "Eliminar".
 */
import { useState } from 'preact/hooks';
import { eliminarMovimiento } from '../datos/estado';
import { formatearPesos } from '../dominio/dinero';
import { etiquetaDia } from '../dominio/fechas';
import type { Movimiento } from '../dominio/tipos';
import { mostrarAviso } from '../ui/aviso';
import { colorDeCategoria, iconoDeCategoria } from '../ui/categorias';

interface Props {
  movimiento: Movimiento;
  nombreCuenta: string;
  nombreCategoria: string | null;
  hoy: string;
  /** En listas agrupadas por día, la fecha ya está en el encabezado. */
  ocultarFecha?: boolean;
}

export function FilaMovimiento({ movimiento: m, nombreCuenta, nombreCategoria, hoy, ocultarFecha }: Props) {
  const [abierta, setAbierta] = useState(false);

  async function eliminar() {
    const detalle = `${m.tipo === 'gasto' ? 'gasto' : 'ingreso'} de ${formatearPesos(m.monto)}`;
    if (!window.confirm(`¿Eliminar este ${detalle}? El saldo de ${nombreCuenta} se corrige.`)) return;
    try {
      await eliminarMovimiento(m.id);
      mostrarAviso('Movimiento eliminado');
    } catch (e) {
      mostrarAviso(e instanceof Error ? e.message : 'No se pudo eliminar');
    }
  }

  const titulo = nombreCategoria ?? 'Sin categoría';
  const subtitulo = ocultarFecha ? nombreCuenta : `${nombreCuenta} · ${etiquetaDia(m.fecha, hoy)}`;

  return (
    <li class="fila">
      <button class="fila-principal" onClick={() => setAbierta(!abierta)} aria-expanded={abierta}>
        <span class="fila-icono" style={{ '--cat': colorDeCategoria(m.categoriaId) }} aria-hidden="true">
          {iconoDeCategoria(m.categoriaId)}
        </span>
        <span class="fila-texto">
          <span class="fila-titulo">{titulo}</span>
          {m.nota && <span class="fila-nota">{m.nota}</span>}
          <span class="fila-sub">{subtitulo}</span>
        </span>
        <span class={`fila-monto ${m.tipo}`}>
          {m.tipo === 'ingreso' ? '+' : '−'}
          {formatearPesos(m.monto)}
        </span>
      </button>
      {abierta && (
        <div class="fila-acciones">
          <button class="boton-peligro" onClick={eliminar}>
            Eliminar
          </button>
        </div>
      )}
    </li>
  );
}
