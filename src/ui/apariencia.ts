/**
 * Apariencia: combina el TEMA (claro/oscuro/automático) con la PALETA de color
 * y lo aplica a toda la app cambiando variables CSS (--fondo, --marca, ...).
 */
import { paletaPorId, type Colores } from './paletas';
import { aplicarModoPrivado, aplicarTema, leerModoPrivado, leerPaleta, leerTema, type Tema } from './preferencias';

export function modoEfectivo(tema: Tema): 'claro' | 'oscuro' {
  if (tema === 'claro' || tema === 'oscuro') return tema;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
}

const VARIABLES: Record<keyof Colores, string> = {
  fondo: '--fondo',
  superficie: '--superficie',
  texto: '--texto',
  textoSuave: '--texto-suave',
  borde: '--borde',
  marca: '--marca',
  marcaTexto: '--marca-texto',
  marcaSuave: '--marca-suave',
  ingreso: '--ingreso',
  brillo: '--brillo',
};

/**
 * Colores de las gráficas: ingresos (azul) y gastos (naranja). Son los mismos
 * en todas las paletas para que "azul = ingresos" signifique siempre lo mismo.
 * Se validaron para que se distingan también con daltonismo y tengan buen
 * contraste en fondo claro y oscuro (ver tests de paletas).
 */
export const COLORES_SERIES = {
  claro: { ingresos: '#257de0', gastos: '#f47230' },
  oscuro: { ingresos: '#338ced', gastos: '#e76624' },
} as const;

/**
 * Colores de las categorías (dona y listas): los 8 matices validados de la guía
 * de visualización, en el mismo orden, más un gris para "las demás". Cada
 * categoría usa SIEMPRE el mismo (ver ui/categorias.ts).
 */
export const COLORES_CATEGORIA = {
  claro: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  oscuro: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
} as const;
const GRIS_CATEGORIA = { claro: '#9aa3b2', oscuro: '#6b7488' } as const;

/** Aplica el tema y la paleta guardados. Llamar tras cualquier cambio. */
export function aplicarApariencia(): void {
  const modo = modoEfectivo(leerTema());
  const colores = paletaPorId(leerPaleta())[modo];
  const raiz = document.documentElement;

  for (const [clave, variable] of Object.entries(VARIABLES)) {
    raiz.style.setProperty(variable, colores[clave as keyof Colores]);
  }
  raiz.style.setProperty('--serie-ingresos', COLORES_SERIES[modo].ingresos);
  raiz.style.setProperty('--serie-gastos', COLORES_SERIES[modo].gastos);
  COLORES_CATEGORIA[modo].forEach((c, i) => raiz.style.setProperty(`--cat-${i + 1}`, c));
  raiz.style.setProperty('--cat-gris', GRIS_CATEGORIA[modo]);
  raiz.style.colorScheme = modo;

  // Color de la barra del sistema (arriba, junto a la hora).
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', colores.fondo));
}

/** Al abrir la app: aplica lo guardado y sigue los cambios del modo del celular. */
export function iniciarApariencia(): void {
  aplicarTema(leerTema());
  aplicarModoPrivado(leerModoPrivado());
  aplicarApariencia();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarApariencia);
}
