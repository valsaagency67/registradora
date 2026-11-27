/**
 * Cálculos para el Resumen y las gráficas. Son funciones puras: reciben tus
 * movimientos y devuelven números; no dibujan nada. Así se prueban fácil y las
 * gráficas solo se ocupan de mostrar.
 *
 * Un "mes" es un texto "AAAA-MM" (por ejemplo "2026-11"), sacado de la fecha
 * del movimiento, que ya está en hora de Colombia.
 */
import type { Pesos } from './dinero';
import { sumarDias } from './fechas';
import { efectoEnSaldo } from './saldos';
import type { Categoria, Cuenta, Movimiento, TipoMovimiento } from './tipos';

export type Mes = string;

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const mesDeFecha = (fecha: string): Mes => fecha.slice(0, 7);

/** Suma (o resta, con negativos) meses: sumarMeses("2026-11", 2) → "2027-01". */
export function sumarMeses(mes: Mes, cantidad: number): Mes {
  const [a, m] = mes.split('-').map(Number);
  const indice = a * 12 + (m - 1) + cantidad;
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}`;
}

/** "noviembre 2026" */
export function nombreMes(mes: Mes): string {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} ${a}`;
}

/** "nov" */
export function nombreMesCorto(mes: Mes): string {
  return MESES_CORTOS[Number(mes.split('-')[1]) - 1];
}

/** Solo el mes, sin año: "noviembre". */
export function soloMes(mes: Mes): string {
  return MESES[Number(mes.split('-')[1]) - 1];
}

// ---------- Totales del mes ----------

export interface TotalesMes {
  ingresos: Pesos;
  gastos: Pesos;
  /** Ingresos − gastos (puede ser negativo). */
  ahorro: Pesos;
  movimientos: number;
}

export function totalesDelMes(movimientos: Movimiento[], mes: Mes): TotalesMes {
  let ingresos = 0;
  let gastos = 0;
  let cuantos = 0;
  for (const m of movimientos) {
    if (mesDeFecha(m.fecha) !== mes) continue;
    cuantos++;
    if (m.tipo === 'ingreso') ingresos += m.monto;
    else gastos += m.monto;
  }
  return { ingresos, gastos, ahorro: ingresos - gastos, movimientos: cuantos };
}

/** Cambio porcentual respecto al mes anterior (12 = +12 %). null si antes era cero. */
export function variacion(actual: Pesos, anterior: Pesos): number | null {
  if (anterior === 0) return null;
  return Math.round(((actual - anterior) / anterior) * 100);
}

// ---------- Gasto por categoría ----------

export interface FilaCategoria {
  /** null = "Sin categoría"; "otras" = las categorías pequeñas agrupadas. */
  id: string | null;
  nombre: string;
  total: Pesos;
  /** Parte del total del mes, de 0 a 1. */
  participacion: number;
  /** Cuántos movimientos tiene. */
  cantidad: number;
}

export const ID_OTRAS = 'otras';

/**
 * Gasto (o ingreso) del mes por categoría, de mayor a menor. Si hay más de
 * `maximo` categorías, las más pequeñas se juntan en "Otras categorías" para
 * que la lista siga siendo legible.
 */
export function gastoPorCategoria(
  movimientos: Movimiento[],
  mes: Mes,
  categorias: Categoria[],
  maximo = 7,
  tipo: TipoMovimiento = 'gasto',
): FilaCategoria[] {
  const nombre = new Map(categorias.map((c) => [c.id, c.nombre]));
  const totales = new Map<string | null, { total: Pesos; cantidad: number }>();
  let totalMes = 0;
  for (const m of movimientos) {
    if (m.tipo !== tipo || mesDeFecha(m.fecha) !== mes) continue;
    const actual = totales.get(m.categoriaId) ?? { total: 0, cantidad: 0 };
    totales.set(m.categoriaId, { total: actual.total + m.monto, cantidad: actual.cantidad + 1 });
    totalMes += m.monto;
  }
  if (totalMes === 0) return [];

  let filas: FilaCategoria[] = [...totales].map(([id, { total, cantidad }]) => ({
    id,
    nombre: id === null ? 'Sin categoría' : (nombre.get(id) ?? 'Categoría eliminada'),
    total,
    cantidad,
    participacion: total / totalMes,
  }));
  // Mayor a menor; a igual monto, orden alfabético para que sea estable.
  filas.sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, 'es'));

  if (filas.length > maximo) {
    const principales = filas.slice(0, maximo - 1);
    const resto = filas.slice(maximo - 1);
    const total = resto.reduce((s, f) => s + f.total, 0);
    const cantidad = resto.reduce((s, f) => s + f.cantidad, 0);
    filas = [...principales, { id: ID_OTRAS, nombre: 'Otras categorías', total, cantidad, participacion: total / totalMes }];
  }
  return filas;
}

// ---------- Día a día dentro de un mes ----------

export interface PuntoDia {
  fecha: string;
  total: Pesos;
}

/** Cuántos días tiene un mes ("2026-02" → 28). */
export function diasDelMes(mes: Mes): number {
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

/** El total de cada día del mes (gastos o ingresos), incluidos los días en cero. */
export function totalPorDia(movimientos: Movimiento[], mes: Mes, tipo: TipoMovimiento = 'gasto'): PuntoDia[] {
  const dias = diasDelMes(mes);
  const puntos: PuntoDia[] = Array.from({ length: dias }, (_, i) => ({ fecha: `${mes}-${String(i + 1).padStart(2, '0')}`, total: 0 }));
  for (const m of movimientos) {
    if (m.tipo !== tipo || mesDeFecha(m.fecha) !== mes) continue;
    puntos[Number(m.fecha.slice(8)) - 1].total += m.monto;
  }
  return puntos;
}

/** Promedio por día, contando solo los días que ya pasaron (hasta `hoy`) en el mes en curso. */
export function promedioDiario(puntos: PuntoDia[], hoy: string): Pesos {
  const transcurridos = puntos.filter((p) => p.fecha <= hoy);
  if (transcurridos.length === 0) return 0;
  return Math.round(transcurridos.reduce((s, p) => s + p.total, 0) / transcurridos.length);
}

// ---------- Serie de los últimos meses ----------

export interface PuntoMes {
  mes: Mes;
  ingresos: Pesos;
  gastos: Pesos;
}

/** Ingresos y gastos de los `cantidad` meses que terminan en `mesFinal` (incluye meses en cero). */
export function serieMensual(movimientos: Movimiento[], mesFinal: Mes, cantidad = 6): PuntoMes[] {
  const serie: PuntoMes[] = [];
  const indice = new Map<Mes, PuntoMes>();
  for (let i = cantidad - 1; i >= 0; i--) {
    const punto = { mes: sumarMeses(mesFinal, -i), ingresos: 0, gastos: 0 };
    serie.push(punto);
    indice.set(punto.mes, punto);
  }
  for (const m of movimientos) {
    const punto = indice.get(mesDeFecha(m.fecha));
    if (!punto) continue;
    if (m.tipo === 'ingreso') punto.ingresos += m.monto;
    else punto.gastos += m.monto;
  }
  return serie;
}

// ---------- Saldo día a día ----------

export interface PuntoSaldo {
  fecha: string;
  /** Saldo total (todas las cuentas) al terminar ese día. */
  saldo: Pesos;
}

/** El saldo total al final de cada uno de los últimos `dias` días, terminando en `hoy`. */
export function saldoPorDia(cuentas: Cuenta[], movimientos: Movimiento[], hoy: string, dias = 30): PuntoSaldo[] {
  const ids = new Set(cuentas.map((c) => c.id));
  const inicio = sumarDias(hoy, -(dias - 1));

  let saldo = cuentas.reduce((s, c) => s + c.saldoInicial, 0);
  const efectoPorDia = new Map<string, Pesos>();
  for (const m of movimientos) {
    if (!ids.has(m.cuentaId)) continue; // movimiento de una cuenta que ya no existe
    if (m.fecha < inicio) saldo += efectoEnSaldo(m); // todo lo anterior a la ventana
    else if (m.fecha <= hoy) efectoPorDia.set(m.fecha, (efectoPorDia.get(m.fecha) ?? 0) + efectoEnSaldo(m));
  }

  const puntos: PuntoSaldo[] = [];
  for (let i = 0; i < dias; i++) {
    const fecha = sumarDias(inicio, i);
    saldo += efectoPorDia.get(fecha) ?? 0;
    puntos.push({ fecha, saldo });
  }
  return puntos;
}

// ---------- Escala de los ejes ----------

/**
 * Un máximo "redondo" para el eje (1; 1,5; 2; 3; 4; 5; 6; 8 ó 10 × una
 * potencia de 10), sin pasarse mucho del dato para que las barras aprovechen
 * el espacio. maximoRedondo(2.500.000) → 3.000.000.
 */
export function maximoRedondo(maximo: number): number {
  if (maximo <= 0) return 1;
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  for (const f of [1, 1.5, 2, 3, 4, 5, 6, 8, 10]) if (f * potencia >= maximo) return f * potencia;
  return 10 * potencia;
}
