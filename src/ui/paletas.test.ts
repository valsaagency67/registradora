import { describe, expect, it } from 'vitest';
import { PALETAS, PALETA_POR_DEFECTO, contraste, esPaletaId, paletaPorId } from './paletas';

describe('contraste', () => {
  it('negro sobre blanco es el máximo (21)', () => {
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
  });
});

describe('legibilidad de cada paleta (mínimo 4,5:1, el estándar WCAG AA)', () => {
  for (const p of PALETAS) {
    for (const modo of ['claro', 'oscuro'] as const) {
      const c = p[modo];
      it(`${p.nombre} (${modo})`, () => {
        expect(contraste(c.texto, c.fondo), 'texto sobre fondo').toBeGreaterThanOrEqual(4.5);
        expect(contraste(c.texto, c.superficie), 'texto sobre tarjeta').toBeGreaterThanOrEqual(4.5);
        expect(contraste(c.textoSuave, c.fondo), 'texto suave sobre fondo').toBeGreaterThanOrEqual(4.5);
        expect(contraste(c.textoSuave, c.superficie), 'texto suave sobre tarjeta').toBeGreaterThanOrEqual(4.5);
        expect(contraste(c.marcaTexto, c.marca), 'texto sobre botón').toBeGreaterThanOrEqual(4.5);
        expect(contraste(c.marca, c.superficie), 'color principal sobre tarjeta').toBeGreaterThanOrEqual(3);
        expect(contraste(c.marca, c.fondo), 'color principal sobre fondo').toBeGreaterThanOrEqual(3);
        expect(contraste(c.ingreso, c.superficie), 'ingreso sobre tarjeta').toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe('paletaPorId', () => {
  it('devuelve la pedida o la de por defecto', () => {
    expect(paletaPorId('azul').id).toBe('azul');
    expect(paletaPorId('noche').id).toBe('noche');
    expect(paletaPorId('no-existe').id).toBe(PALETA_POR_DEFECTO);
    expect(esPaletaId('burdeos')).toBe(true);
    expect(esPaletaId('rosa')).toBe(false);
  });
});
