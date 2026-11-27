import { describe, expect, it } from 'vitest';
import { CATEGORIAS_INICIALES } from '../dominio/categorias';
import { COLORES_CATEGORIA } from './apariencia';
import { colorDeCategoria, iconoDeCategoria, numeroDeColor } from './categorias';

describe('íconos y colores de categorías', () => {
  it('todas las categorías iniciales tienen su propio ícono (ninguna usa el genérico)', () => {
    for (const c of CATEGORIAS_INICIALES) expect(iconoDeCategoria(c.id), c.nombre).not.toBe('🏷️');
  });

  it('sin categoría y desconocidas tienen ícono propio', () => {
    expect(iconoDeCategoria(null)).toBe('❔');
    expect(iconoDeCategoria('cat-inventada')).toBe('🏷️');
  });

  it('los gastos más comunes tienen un color cada uno (sin repetir)', () => {
    const gastos = ['cat-vivienda', 'cat-comida', 'cat-transporte', 'cat-servicios', 'cat-ocio', 'cat-salud', 'cat-software', 'cat-publicidad'];
    const numeros = gastos.map(numeroDeColor);
    expect(numeros.every((n) => n !== null && n >= 1 && n <= COLORES_CATEGORIA.claro.length)).toBe(true);
    expect(new Set(numeros).size).toBe(gastos.length);
  });

  it('las demás van en gris, y el color es siempre el mismo', () => {
    expect(colorDeCategoria('cat-impuestos')).toBe('var(--cat-gris)');
    expect(colorDeCategoria(null)).toBe('var(--cat-gris)');
    expect(colorDeCategoria('cat-comida')).toBe(colorDeCategoria('cat-comida'));
    expect(colorDeCategoria('cat-comida')).toBe('var(--cat-2)');
  });
});
