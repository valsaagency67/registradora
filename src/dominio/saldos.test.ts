import { describe, expect, it } from 'vitest';
import { saldoTotal, saldosPorCuenta } from './saldos';
import type { Cuenta, Movimiento } from './tipos';

const cuenta = (id: string, saldoInicial: number): Cuenta => ({ id, nombre: id, saldoInicial, creadaEn: 0 });
let n = 0;
const mov = (tipo: Movimiento['tipo'], monto: number, cuentaId: string): Movimiento => ({
  id: `m${n++}`,
  tipo,
  monto,
  cuentaId,
  categoriaId: null,
  nota: '',
  fecha: '2026-11-27',
  creadoEn: n,
  origen: 'manual',
});

describe('saldosPorCuenta', () => {
  const cuentas = [cuenta('nu', 1_500_000), cuenta('nequi', 200_000), cuenta('efectivo', 0)];

  it('sin movimientos, el saldo es el inicial', () => {
    const s = saldosPorCuenta(cuentas, []);
    expect(s.get('nu')).toBe(1_500_000);
    expect(s.get('efectivo')).toBe(0);
  });

  it('los ingresos suman y los gastos restan, cada uno en su cuenta', () => {
    const s = saldosPorCuenta(cuentas, [
      mov('gasto', 630_381, 'nu'),
      mov('ingreso', 2_000_000, 'nu'),
      mov('gasto', 15_000, 'nequi'),
    ]);
    expect(s.get('nu')).toBe(1_500_000 - 630_381 + 2_000_000);
    expect(s.get('nequi')).toBe(185_000);
    expect(s.get('efectivo')).toBe(0);
  });

  it('el saldo puede quedar negativo', () => {
    expect(saldosPorCuenta(cuentas, [mov('gasto', 300_000, 'nequi')]).get('nequi')).toBe(-100_000);
  });

  it('ignora movimientos de cuentas que no existen', () => {
    const s = saldosPorCuenta(cuentas, [mov('gasto', 999, 'fantasma')]);
    expect(s.has('fantasma')).toBe(false);
    expect(saldoTotal(cuentas, [mov('gasto', 999, 'fantasma')])).toBe(1_700_000);
  });
});

describe('saldoTotal', () => {
  it('suma todas las cuentas', () => {
    const cuentas = [cuenta('a', 100), cuenta('b', 250)];
    expect(saldoTotal(cuentas, [mov('gasto', 50, 'a'), mov('ingreso', 10, 'b')])).toBe(310);
  });
  it('sin cuentas es cero', () => {
    expect(saldoTotal([], [])).toBe(0);
  });
});
