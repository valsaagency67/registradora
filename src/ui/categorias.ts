/**
 * Cómo se ve cada categoría: un emoji y un color que SIEMPRE son los mismos
 * (así "Comida" es naranja hoy y dentro de seis meses). Las categorías que
 * crees tú, o las que no tienen color asignado, salen en gris.
 */

const ICONOS: Record<string, string> = {
  'cat-comida': '🍔',
  'cat-transporte': '🚌',
  'cat-vivienda': '🏠',
  'cat-servicios': '💡',
  'cat-software': '💻',
  'cat-publicidad': '📣',
  'cat-impuestos': '🧾',
  'cat-salud': '💊',
  'cat-ocio': '🎬',
  'cat-intereses': '🏦',
  'cat-clientes': '💼',
  'cat-otros': '✨',
};

/** Número de color (1 a 8) de cada categoría, según el orden de matices validado. */
const COLORES: Record<string, number> = {
  'cat-vivienda': 1,
  'cat-comida': 2,
  'cat-transporte': 3,
  'cat-servicios': 4,
  'cat-ocio': 5,
  'cat-salud': 6,
  'cat-software': 7,
  'cat-publicidad': 8,
  'cat-clientes': 1,
};

export const ICONO_SIN_CATEGORIA = '❔';
export const ICONO_OTRAS = '⋯';

export function iconoDeCategoria(id: string | null): string {
  if (id === null) return ICONO_SIN_CATEGORIA;
  return ICONOS[id] ?? '🏷️';
}

/** Número de color de la categoría (1 a 8), o null si va en gris. */
export function numeroDeColor(id: string | null): number | null {
  return id !== null ? (COLORES[id] ?? null) : null;
}

/** El color como variable CSS: var(--cat-3) o var(--cat-gris). */
export function colorDeCategoria(id: string | null): string {
  const n = numeroDeColor(id);
  return n === null ? 'var(--cat-gris)' : `var(--cat-${n})`;
}
