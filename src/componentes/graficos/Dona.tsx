/**
 * Dona de categorías: cómo se reparte el total del mes de un vistazo.
 *
 * Es el resumen "de un vistazo"; los montos exactos están en la lista de abajo
 * (y en la vista de tabla). Cada categoría tiene SIEMPRE el mismo color. Los
 * trozos van en un orden fijo (el de los colores, y al final los grises), así
 * los vecinos son siempre los mismos y se distinguen bien.
 */
import { formatearPesos } from '../../dominio/dinero';
import { ID_OTRAS, type FilaCategoria } from '../../dominio/resumen';
import { colorDeCategoria, numeroDeColor } from '../../ui/categorias';

interface Props {
  filas: FilaCategoria[];
  /** Texto del centro cuando no hay nada elegido. */
  titulo: string;
  total: number;
  /** Categoría elegida (id; "otras" para el grupo; undefined = ninguna). */
  activa: string | null | undefined;
  alElegir: (id: string | null | undefined) => void;
}

const R = 78;
const ANCHO = 20;
const C = 2 * Math.PI * R;
const SEPARACION = 3; // aire entre trozos (en unidades del dibujo)

/** Orden fijo: primero las categorías con color (por número de color), al final las grises. */
function ordenadas(filas: FilaCategoria[]): FilaCategoria[] {
  const clave = (f: FilaCategoria) => (f.id === ID_OTRAS ? 1000 : (numeroDeColor(f.id) ?? 500));
  return [...filas].sort((a, b) => clave(a) - clave(b) || b.total - a.total);
}

export function Dona({ filas, titulo, total, activa, alElegir }: Props) {
  const trozos = ordenadas(filas);
  const elegida = filas.find((f) => f.id === activa);
  let acumulado = 0;

  return (
    <svg viewBox="0 0 200 200" class="dona" role="group" aria-label="Reparto por categoría">
      <circle cx={100} cy={100} r={R} class="dona-pista" stroke-width={ANCHO} fill="none" />
      {trozos.map((f) => {
        const largo = f.participacion * C;
        const unico = f.participacion > 0.999;
        const visible = unico ? C : Math.max(1, largo - SEPARACION);
        const inicio = acumulado;
        acumulado += largo;
        const atenuado = elegida !== undefined && elegida.id !== f.id;
        return (
          <circle
            key={String(f.id)}
            cx={100}
            cy={100}
            r={R}
            fill="none"
            stroke-width={elegida?.id === f.id ? ANCHO + 4 : ANCHO}
            stroke-dasharray={`${visible} ${C - visible}`}
            stroke-dashoffset={-inicio}
            transform="rotate(-90 100 100)"
            class={`dona-trozo ${atenuado ? 'atenuado' : ''}`}
            style={{ stroke: f.id === ID_OTRAS ? 'var(--cat-gris)' : colorDeCategoria(f.id) }}
            role="button"
            tabindex={0}
            aria-pressed={elegida?.id === f.id}
            aria-label={`${f.nombre}: ${formatearPesos(f.total)}`}
            onClick={() => alElegir(elegida?.id === f.id ? undefined : f.id)}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                alElegir(elegida?.id === f.id ? undefined : f.id);
              }
            }}
          >
            <title>{`${f.nombre}: ${formatearPesos(f.total)}`}</title>
          </circle>
        );
      })}
      <text x={100} y={elegida ? 90 : 94} text-anchor="middle" class="dona-titulo">
        {elegida ? elegida.nombre : titulo}
      </text>
      <text x={100} y={elegida ? 114 : 118} text-anchor="middle" class="dona-valor oculta-svg">
        {formatearPesos(elegida ? elegida.total : total)}
      </text>
    </svg>
  );
}
