/**
 * Gastos e ingresos frecuentes: lo que repites seguido (el tinto de todos los
 * días, el pasaje, el almuerzo de siempre) para registrarlo en dos toques:
 * tocas la ficha y guardas.
 */
import type { Pesos } from './dinero';
import { sumarDias } from './fechas';
import { normalizarDescripcion } from './importar';
import type { Movimiento, TipoMovimiento } from './tipos';

export interface Frecuente {
  tipo: TipoMovimiento;
  monto: Pesos;
  nota: string;
  categoriaId: string | null;
  cuentaId: string;
  /** Cuántas veces se repitió en la ventana. */
  veces: number;
  /** Fecha de la última vez ("AAAA-MM-DD"). */
  ultima: string;
}

export interface OpcionesFrecuentes {
  /** Cuántos días hacia atrás mirar. */
  dias?: number;
  /** Mínimo de repeticiones para considerarlo frecuente. */
  minimo?: number;
  /** Máximo de fichas a mostrar. */
  max?: number;
}

/**
 * Agrupa los movimientos recientes que son "el mismo" (mismo tipo, monto, nota,
 * categoría y cuenta) y devuelve los que se repiten, los más seguidos primero.
 * Los movimientos sin nota ni categoría no se ofrecen: no se sabría qué son.
 */
export function frecuentes(movimientos: Movimiento[], hoy: string, opciones: OpcionesFrecuentes = {}): Frecuente[] {
  const { dias = 90, minimo = 2, max = 6 } = opciones;
  const desde = sumarDias(hoy, -dias);
  const grupos = new Map<string, Frecuente>();

  for (const m of movimientos) {
    if (m.fecha < desde || m.fecha > hoy) continue;
    if (m.nota.trim() === '' && m.categoriaId === null) continue;
    const clave = [m.tipo, m.monto, normalizarDescripcion(m.nota), m.categoriaId ?? '', m.cuentaId].join('|');
    const actual = grupos.get(clave);
    if (actual) {
      actual.veces++;
      if (m.fecha > actual.ultima) actual.ultima = m.fecha;
    } else {
      grupos.set(clave, { tipo: m.tipo, monto: m.monto, nota: m.nota.trim(), categoriaId: m.categoriaId, cuentaId: m.cuentaId, veces: 1, ultima: m.fecha });
    }
  }

  return [...grupos.values()]
    .filter((f) => f.veces >= minimo)
    .sort((a, b) => b.veces - a.veces || (a.ultima < b.ultima ? 1 : -1) || b.monto - a.monto)
    .slice(0, max);
}
