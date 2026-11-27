/**
 * La lista bajo la dona: ícono, nombre con su contador, monto y porcentaje.
 * Es la parte "exacta" de la gráfica; tocar una fila la resalta en la dona.
 */
import { formatearPesos } from '../../dominio/dinero';
import { ID_OTRAS, type FilaCategoria } from '../../dominio/resumen';
import { colorDeCategoria, ICONO_OTRAS, iconoDeCategoria } from '../../ui/categorias';

export const porcentaje = (participacion: number): string => {
  const p = Math.round(participacion * 100);
  return p === 0 ? '<1 %' : `${p} %`;
};

interface Props {
  filas: FilaCategoria[];
  activa: string | null | undefined;
  alElegir: (id: string | null | undefined) => void;
}

export function FilasCategoria({ filas, activa, alElegir }: Props) {
  return (
    <ul class="filas-cat">
      {filas.map((f) => {
        const esta = f.id === activa;
        return (
          <li key={String(f.id)}>
            <button class={`fila-cat ${esta ? 'activa' : ''}`} aria-pressed={esta} onClick={() => alElegir(esta ? undefined : f.id)}>
              <span class="fila-icono" style={{ '--cat': f.id === ID_OTRAS ? 'var(--cat-gris)' : colorDeCategoria(f.id) }} aria-hidden="true">
                {f.id === ID_OTRAS ? ICONO_OTRAS : iconoDeCategoria(f.id)}
              </span>
              <span class="fila-cat-nombre">
                {f.nombre} <span class="chip-mini" aria-label={`${f.cantidad} movimientos`}>{f.cantidad}</span>
              </span>
              <span class="fila-cat-derecha">
                <span class="numero fila-cat-monto">{formatearPesos(f.total)}</span>
                <span class="chip-mini chip-pct">{porcentaje(f.participacion)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
