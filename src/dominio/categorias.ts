/**
 * Categorías que se crean la primera vez que se abre la app.
 * Los identificadores son fijos para que los respaldos sean compatibles.
 */
import type { Categoria } from './tipos';

export const CATEGORIAS_INICIALES: Categoria[] = [
  { id: 'cat-comida', nombre: 'Comida', tipo: 'gasto' },
  { id: 'cat-transporte', nombre: 'Transporte', tipo: 'gasto' },
  { id: 'cat-vivienda', nombre: 'Vivienda', tipo: 'gasto' },
  { id: 'cat-servicios', nombre: 'Servicios', tipo: 'gasto' },
  { id: 'cat-software', nombre: 'Software y herramientas', tipo: 'gasto' },
  { id: 'cat-publicidad', nombre: 'Publicidad', tipo: 'gasto' },
  { id: 'cat-impuestos', nombre: 'Impuestos', tipo: 'gasto' },
  { id: 'cat-salud', nombre: 'Salud', tipo: 'gasto' },
  { id: 'cat-ocio', nombre: 'Ocio', tipo: 'gasto' },
  { id: 'cat-intereses', nombre: 'Intereses', tipo: 'gasto' },
  { id: 'cat-clientes', nombre: 'Clientes', tipo: 'ingreso' },
  { id: 'cat-otros', nombre: 'Otros', tipo: 'ambos' },
];

/** Categorías que se ofrecen para un tipo de movimiento. */
export function categoriasPara(categorias: Categoria[], tipo: 'gasto' | 'ingreso'): Categoria[] {
  return categorias.filter((c) => c.tipo === tipo || c.tipo === 'ambos');
}
