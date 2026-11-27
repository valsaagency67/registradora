/**
 * Modelo de datos de Registradora.
 *
 * Todo el dinero son pesos enteros. En un movimiento el `monto` es SIEMPRE
 * positivo; el `tipo` decide si suma o resta (ver saldos.ts).
 */
import type { Pesos } from './dinero';

export type TipoMovimiento = 'gasto' | 'ingreso';

export interface Cuenta {
  id: string;
  nombre: string;
  /** Lo que había en la cuenta antes del primer movimiento registrado. */
  saldoInicial: Pesos;
  creadaEn: number;
}

export interface Categoria {
  id: string;
  nombre: string;
  /** En qué tipo de movimiento se ofrece. */
  tipo: TipoMovimiento | 'ambos';
}

export interface Movimiento {
  id: string;
  tipo: TipoMovimiento;
  monto: Pesos;
  cuentaId: string;
  categoriaId: string | null;
  nota: string;
  /** "AAAA-MM-DD", hora de Colombia. */
  fecha: string;
  /** Marca de tiempo de cuando se registró (desempata el orden del día). */
  creadoEn: number;
  /** Preparado para la versión 2: movimientos que vengan de un extracto. */
  origen: 'manual' | 'importado';
  /** Preparado para la versión 2: identificador del banco, para no duplicar. */
  idExterno?: string;
}
