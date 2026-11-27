/**
 * Exportar a CSV para abrir en Excel o Google Sheets.
 *
 * Decisiones:
 *  - Separador ";" (punto y coma): es el que usa Excel configurado en español
 *    (Colombia). Google Sheets lo detecta solo al importar.
 *  - Comienza con una marca BOM para que Excel muestre bien las tildes y la ñ.
 *  - Los montos van como números enteros, sin puntos ni "$", para poder sumarlos.
 *  - Protección: un texto que empiece con = + - @ se guarda con un apóstrofo
 *    delante, para que Excel no lo ejecute como fórmula.
 */
import type { Pesos } from './dinero';
import { ordenarMovimientos } from './movimientos';
import { efectoEnSaldo } from './saldos';
import type { Categoria, Cuenta, Movimiento } from './tipos';

const SEPARADOR = ';';
const SALTO = '\r\n';
const BOM = '﻿';

function celda(valor: string | number): string {
  let s = String(valor);
  if (typeof valor === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[";\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

function filas(encabezado: string[], cuerpo: (string | number)[][]): string {
  return BOM + [encabezado, ...cuerpo].map((fila) => fila.map(celda).join(SEPARADOR)).join(SALTO) + SALTO;
}

/** Movimientos, del más antiguo al más reciente. */
export function movimientosACSV(movimientos: Movimiento[], cuentas: Cuenta[], categorias: Categoria[]): string {
  const cuenta = new Map(cuentas.map((c) => [c.id, c.nombre]));
  const categoria = new Map(categorias.map((c) => [c.id, c.nombre]));
  const cronologico = ordenarMovimientos(movimientos).reverse();
  return filas(
    ['Fecha', 'Tipo', 'Monto', 'Monto con signo', 'Cuenta', 'Categoría', 'Nota'],
    cronologico.map((m) => [
      m.fecha,
      m.tipo === 'gasto' ? 'Gasto' : 'Ingreso',
      m.monto,
      efectoEnSaldo(m),
      cuenta.get(m.cuentaId) ?? '',
      m.categoriaId ? (categoria.get(m.categoriaId) ?? '') : '',
      m.nota,
    ]),
  );
}

/** Cuentas con su saldo inicial y actual. */
export function cuentasACSV(cuentas: Cuenta[], saldos: Map<string, Pesos>): string {
  return filas(
    ['Cuenta', 'Saldo inicial', 'Saldo actual'],
    cuentas.map((c) => [c.nombre, c.saldoInicial, saldos.get(c.id) ?? c.saldoInicial]),
  );
}

export function nombreArchivoCSV(que: 'movimientos' | 'cuentas', hoy: string): string {
  return `registradora-${que}-${hoy}.csv`;
}
