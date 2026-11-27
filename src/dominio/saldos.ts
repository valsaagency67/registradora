/**
 * Cálculo de saldos. Son funciones puras: reciben datos y devuelven números,
 * sin tocar la pantalla ni el almacenamiento. Por eso se prueban fácil.
 *
 * Regla: saldo = saldo inicial + ingresos − gastos.
 * (Las transferencias y la tarjeta de crédito se suman en la etapa 3 sin
 * cambiar esta idea: cada movimiento aporta un efecto a cada cuenta.)
 */
import type { Pesos } from './dinero';
import type { Cuenta, Movimiento } from './tipos';

/** Cuánto suma (+) o resta (−) un movimiento al saldo de su cuenta. */
export function efectoEnSaldo(m: Movimiento): Pesos {
  return m.tipo === 'ingreso' ? m.monto : -m.monto;
}

/** Saldo de cada cuenta, calculado en una sola pasada. */
export function saldosPorCuenta(cuentas: Cuenta[], movimientos: Movimiento[]): Map<string, Pesos> {
  const saldos = new Map<string, Pesos>(cuentas.map((c) => [c.id, c.saldoInicial]));
  for (const m of movimientos) {
    const actual = saldos.get(m.cuentaId);
    if (actual === undefined) continue; // movimiento de una cuenta que ya no existe
    saldos.set(m.cuentaId, actual + efectoEnSaldo(m));
  }
  return saldos;
}

/** Suma de los saldos de todas las cuentas. */
export function saldoTotal(cuentas: Cuenta[], movimientos: Movimiento[]): Pesos {
  let total = 0;
  for (const s of saldosPorCuenta(cuentas, movimientos).values()) total += s;
  return total;
}
