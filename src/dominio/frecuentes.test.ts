import { describe, expect, it } from 'vitest';
import { frecuentes } from './frecuentes';
import type { Movimiento } from './tipos';

const HOY = '2026-11-27';
let n = 0;
const mov = (p: Partial<Movimiento>): Movimiento => ({
  id: `m${n++}`, tipo: 'gasto', monto: 3000, cuentaId: 'nu', categoriaId: 'cat-comida', nota: 'Tinto', fecha: '2026-11-20', creadoEn: n, origen: 'manual', ...p,
});

describe('frecuentes', () => {
  it('lo que se repite 2 o más veces', () => {
    const r = frecuentes([mov({}), mov({ fecha: '2026-11-21' }), mov({ nota: 'Otra cosa', monto: 99 })], HOY);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ nota: 'Tinto', monto: 3000, veces: 2, ultima: '2026-11-21', cuentaId: 'nu' });
  });

  it('los más repetidos primero; a igual cantidad, el más reciente', () => {
    const r = frecuentes(
      [
        mov({ nota: 'A', fecha: '2026-11-01' }), mov({ nota: 'A', fecha: '2026-11-02' }),
        mov({ nota: 'B', fecha: '2026-11-10' }), mov({ nota: 'B', fecha: '2026-11-11' }),
        mov({ nota: 'C', fecha: '2026-11-03' }), mov({ nota: 'C', fecha: '2026-11-04' }), mov({ nota: 'C', fecha: '2026-11-05' }),
      ],
      HOY,
    );
    expect(r.map((f) => f.nota)).toEqual(['C', 'B', 'A']);
  });

  it('mayúsculas y tildes no los separan', () => {
    const r = frecuentes([mov({ nota: 'Droguería' }), mov({ nota: 'DROGUERIA' })], HOY);
    expect(r).toHaveLength(1);
    expect(r[0].veces).toBe(2);
  });

  it('distinto monto, cuenta o tipo es otra cosa', () => {
    expect(frecuentes([mov({}), mov({ monto: 3500 })], HOY)).toEqual([]);
    expect(frecuentes([mov({}), mov({ cuentaId: 'nequi' })], HOY)).toEqual([]);
    expect(frecuentes([mov({}), mov({ tipo: 'ingreso' })], HOY)).toEqual([]);
  });

  it('solo mira los últimos 90 días y nunca el futuro', () => {
    expect(frecuentes([mov({ fecha: '2026-01-01' }), mov({ fecha: '2026-01-02' })], HOY)).toEqual([]);
    expect(frecuentes([mov({ fecha: '2026-12-01' }), mov({ fecha: '2026-12-02' })], HOY)).toEqual([]);
  });

  it('sin nota ni categoría no se ofrece (no se sabría qué es)', () => {
    expect(frecuentes([mov({ nota: '', categoriaId: null }), mov({ nota: '', categoriaId: null })], HOY)).toEqual([]);
    expect(frecuentes([mov({ nota: '', categoriaId: 'cat-comida' }), mov({ nota: '', categoriaId: 'cat-comida' })], HOY)).toHaveLength(1);
  });

  it('respeta el máximo y el mínimo configurables', () => {
    const muchos = Array.from({ length: 10 }, (_, i) => [mov({ nota: `X${i}` }), mov({ nota: `X${i}` })]).flat();
    expect(frecuentes(muchos, HOY)).toHaveLength(6);
    expect(frecuentes(muchos, HOY, { max: 3 })).toHaveLength(3);
    expect(frecuentes([mov({})], HOY, { minimo: 1 })).toHaveLength(1);
  });

  it('sin movimientos, nada', () => {
    expect(frecuentes([], HOY)).toEqual([]);
  });
});
