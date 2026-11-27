import { describe, expect, it } from 'vitest';
import { agruparPorDia, ordenarMovimientos } from './movimientos';
import type { Movimiento } from './tipos';

const mov = (id: string, fecha: string, creadoEn: number): Movimiento => ({
  id,
  tipo: 'gasto',
  monto: 1,
  cuentaId: 'a',
  categoriaId: null,
  nota: '',
  fecha,
  creadoEn,
  origen: 'manual',
});

describe('ordenarMovimientos', () => {
  it('más reciente primero; en el mismo día, el último registrado primero', () => {
    const r = ordenarMovimientos([mov('a', '2026-11-25', 1), mov('b', '2026-11-27', 1), mov('c', '2026-11-27', 2)]);
    expect(r.map((m) => m.id)).toEqual(['c', 'b', 'a']);
  });
  it('no modifica la lista original', () => {
    const original = [mov('a', '2026-11-25', 1), mov('b', '2026-11-27', 1)];
    ordenarMovimientos(original);
    expect(original.map((m) => m.id)).toEqual(['a', 'b']);
  });
});

describe('agruparPorDia', () => {
  it('junta los del mismo día', () => {
    const g = agruparPorDia([mov('a', '2026-11-25', 1), mov('b', '2026-11-27', 1), mov('c', '2026-11-27', 2)]);
    expect(g.map((x) => [x.fecha, x.movimientos.map((m) => m.id)])).toEqual([
      ['2026-11-27', ['c', 'b']],
      ['2026-11-25', ['a']],
    ]);
  });
});
