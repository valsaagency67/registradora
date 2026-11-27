/**
 * Orden y agrupación de movimientos para mostrarlos en listas.
 */
import type { Movimiento } from './tipos';

/** Más recientes primero: por fecha y, en el mismo día, por orden de registro. */
export function ordenarMovimientos(movimientos: Movimiento[]): Movimiento[] {
  return [...movimientos].sort((a, b) =>
    a.fecha === b.fecha ? b.creadoEn - a.creadoEn : a.fecha < b.fecha ? 1 : -1,
  );
}

/** Agrupa por día (ya ordenado de más reciente a más antiguo). */
export function agruparPorDia(movimientos: Movimiento[]): { fecha: string; movimientos: Movimiento[] }[] {
  const grupos: { fecha: string; movimientos: Movimiento[] }[] = [];
  for (const m of ordenarMovimientos(movimientos)) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.fecha === m.fecha) ultimo.movimientos.push(m);
    else grupos.push({ fecha: m.fecha, movimientos: [m] });
  }
  return grupos;
}
