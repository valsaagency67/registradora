/**
 * Gasto por categoría: barras horizontales ordenadas de mayor a menor, todas
 * del mismo color (son todas "gastos"). Se comparan mejor que en una torta
 * porque todas parten de la misma línea. El monto va a la vista en cada fila.
 */
import { formatearPesos } from '../../dominio/dinero';
import type { FilaCategoria } from '../../dominio/resumen';

export const porcentaje = (participacion: number): string => {
  const p = Math.round(participacion * 100);
  return p === 0 ? '<1 %' : `${p} %`;
};

export function BarrasCategorias({ filas }: { filas: FilaCategoria[] }) {
  const mayor = Math.max(...filas.map((f) => f.total));
  return (
    <ul class="barras-cat">
      {filas.map((f) => (
        <li key={String(f.id)}>
          <div class="barras-cat-cabeza">
            <span class="barras-cat-nombre">{f.nombre}</span>
            <span>
              <span class="numero barras-cat-monto">{formatearPesos(f.total)}</span>
              <span class="barras-cat-pct">{porcentaje(f.participacion)}</span>
            </span>
          </div>
          <div class="barras-cat-pista" role="img" aria-label={`${f.nombre}: ${formatearPesos(f.total)}, ${porcentaje(f.participacion)} del gasto`}>
            <div class="barras-cat-relleno" style={{ width: `${Math.max(1.5, (f.total / mayor) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
