import { describe, expect, it } from 'vitest';
import { CATEGORIAS_INICIALES } from './categorias';
import { cuentasACSV, movimientosACSV, nombreArchivoCSV } from './csv';
import { saldosPorCuenta } from './saldos';
import type { Cuenta, Movimiento } from './tipos';

const cuentas: Cuenta[] = [
  { id: 'c1', nombre: 'Nu', saldoInicial: 1_000_000, creadaEn: 1 },
  { id: 'c2', nombre: 'Nequi "personal"', saldoInicial: 0, creadaEn: 2 },
];
const mov = (id: string, p: Partial<Movimiento>): Movimiento => ({
  id, tipo: 'gasto', monto: 1000, cuentaId: 'c1', categoriaId: null, nota: '', fecha: '2026-11-27', creadoEn: 1, origen: 'manual', ...p,
});

/** Quita el BOM y separa en filas de celdas (sin comillas; basta para estas pruebas). */
const filas = (csv: string) => csv.replace(/^﻿/, '').trimEnd().split('\r\n');

describe('movimientosACSV', () => {
  it('empieza con BOM, usa ; y \\r\\n, y trae encabezados en español', () => {
    const csv = movimientosACSV([], cuentas, CATEGORIAS_INICIALES);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(filas(csv)[0]).toBe('Fecha;Tipo;Monto;Monto con signo;Cuenta;Categoría;Nota');
  });

  it('del más antiguo al más reciente, con monto y signo', () => {
    const csv = movimientosACSV(
      [
        mov('b', { fecha: '2026-11-27', monto: 630_381, categoriaId: 'cat-comida', nota: 'Mercado' }),
        mov('a', { fecha: '2026-11-20', tipo: 'ingreso', monto: 800_000, cuentaId: 'c2', categoriaId: 'cat-clientes' }),
      ],
      cuentas,
      CATEGORIAS_INICIALES,
    );
    expect(filas(csv).slice(1)).toEqual([
      '2026-11-20;Ingreso;800000;800000;"Nequi ""personal""";Clientes;',
      '2026-11-27;Gasto;630381;-630381;Nu;Comida;Mercado',
    ]);
  });

  it('protege las celdas con separador, comillas o saltos de línea', () => {
    const csv = movimientosACSV([mov('a', { nota: 'pan; leche\ny "huevos"' })], cuentas, CATEGORIAS_INICIALES);
    expect(csv).toContain('"pan; leche\ny ""huevos"""');
  });

  it('neutraliza fórmulas (=, +, -, @) para que Excel no las ejecute', () => {
    for (const nota of ['=1+1', '+57300', '-cmd', '@SUM(A1)']) {
      const csv = movimientosACSV([mov('a', { nota })], cuentas, CATEGORIAS_INICIALES);
      expect(csv, nota).toContain(`;'${nota}`);
    }
  });

  it('los números negativos no se alteran (no son texto)', () => {
    const csv = movimientosACSV([mov('a', { monto: 5 })], cuentas, CATEGORIAS_INICIALES);
    expect(csv).toContain(';5;-5;');
  });

  it('cuenta o categoría desconocida queda vacía, sin romper', () => {
    const csv = movimientosACSV([mov('a', { cuentaId: 'x', categoriaId: 'y' })], cuentas, CATEGORIAS_INICIALES);
    expect(filas(csv)[1]).toBe('2026-11-27;Gasto;1000;-1000;;;');
  });
});

describe('cuentasACSV', () => {
  it('saldo inicial y actual', () => {
    const saldos = saldosPorCuenta(cuentas, [mov('a', { monto: 250_000 })]);
    expect(filas(cuentasACSV(cuentas, saldos))).toEqual([
      'Cuenta;Saldo inicial;Saldo actual',
      'Nu;1000000;750000',
      '"Nequi ""personal""";0;0',
    ]);
  });
});

describe('nombreArchivoCSV', () => {
  it('lleva el tipo y la fecha', () => {
    expect(nombreArchivoCSV('movimientos', '2026-11-27')).toBe('registradora-movimientos-2026-11-27.csv');
    expect(nombreArchivoCSV('cuentas', '2026-11-27')).toBe('registradora-cuentas-2026-11-27.csv');
  });
});
