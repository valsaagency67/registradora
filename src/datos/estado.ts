/**
 * Estado de la app: tus cuentas, movimientos y categorías en memoria, más las
 * acciones para cambiarlos. Cada acción primero GUARDA en el almacén y solo si
 * el guardado salió bien actualiza la pantalla; así lo que ves es siempre lo
 * que quedó guardado.
 *
 * No depende de Preact: se puede probar sin pantalla (ver estado.test.ts).
 */
import { CATEGORIAS_INICIALES } from '../dominio/categorias';
import { esPesosValido } from '../dominio/dinero';
import { esFechaISO } from '../dominio/fechas';
import type { Categoria, Cuenta, Movimiento, TipoMovimiento } from '../dominio/tipos';
import type { Almacen } from './almacen';

export interface Estado {
  listo: boolean;
  /** false si los datos solo viven en memoria (se perderían al cerrar). */
  guardadoSeguro: boolean;
  cuentas: Cuenta[];
  movimientos: Movimiento[];
  categorias: Categoria[];
}

const ESTADO_VACIO: Estado = { listo: false, guardadoSeguro: true, cuentas: [], movimientos: [], categorias: [] };

let estado: Estado = ESTADO_VACIO;
let almacen: Almacen | null = null;
const oyentes = new Set<() => void>();

export function obtenerEstado(): Estado {
  return estado;
}

/** Para que las pantallas se redibujen cuando algo cambia. */
export function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

function cambiar(parcial: Partial<Estado>): void {
  estado = { ...estado, ...parcial };
  oyentes.forEach((o) => o());
}

function usarAlmacen(): Almacen {
  if (!almacen) throw new Error('La app todavía está cargando');
  return almacen;
}

export function nuevoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Carga los datos guardados. La primera vez, crea las categorías iniciales. */
export async function iniciar(a: Almacen): Promise<void> {
  almacen = a;
  const datos = await a.cargar();
  let categorias = datos.categorias;
  if (!datos.meta.categoriasSembradas) {
    await a.ponerVarios('categorias', CATEGORIAS_INICIALES);
    await a.poner('meta', { id: 'categoriasSembradas', valor: true } as { id: string });
    categorias = [...categorias, ...CATEGORIAS_INICIALES.filter((c) => !categorias.some((x) => x.id === c.id))];
  }
  cambiar({
    listo: true,
    guardadoSeguro: a.persistente,
    cuentas: [...datos.cuentas].sort((x, y) => x.creadaEn - y.creadaEn),
    movimientos: datos.movimientos,
    categorias,
  });
}

/** Solo para pruebas: vuelve al estado inicial. */
export function reiniciarParaPruebas(): void {
  estado = ESTADO_VACIO;
  almacen = null;
}

// ---------- Cuentas ----------

function validarNombre(nombre: string): string {
  const limpio = nombre.trim();
  if (limpio === '') throw new Error('Escribe un nombre para la cuenta');
  if (limpio.length > 40) throw new Error('El nombre es muy largo (máximo 40 letras)');
  return limpio;
}

export async function crearCuenta(nombre: string, saldoInicial: number): Promise<Cuenta> {
  const limpio = validarNombre(nombre);
  if (!esPesosValido(saldoInicial)) throw new Error('El saldo debe ser un número entero de pesos');
  if (estado.cuentas.some((c) => c.nombre.toLowerCase() === limpio.toLowerCase())) {
    throw new Error(`Ya tienes una cuenta llamada "${limpio}"`);
  }
  const cuenta: Cuenta = { id: nuevoId(), nombre: limpio, saldoInicial, creadaEn: Date.now() };
  await usarAlmacen().poner('cuentas', cuenta);
  cambiar({ cuentas: [...estado.cuentas, cuenta] });
  return cuenta;
}

export async function editarCuenta(id: string, cambios: { nombre: string; saldoInicial: number }): Promise<void> {
  const actual = estado.cuentas.find((c) => c.id === id);
  if (!actual) throw new Error('La cuenta no existe');
  const nombre = validarNombre(cambios.nombre);
  if (!esPesosValido(cambios.saldoInicial)) throw new Error('El saldo debe ser un número entero de pesos');
  if (estado.cuentas.some((c) => c.id !== id && c.nombre.toLowerCase() === nombre.toLowerCase())) {
    throw new Error(`Ya tienes una cuenta llamada "${nombre}"`);
  }
  const nueva: Cuenta = { ...actual, nombre, saldoInicial: cambios.saldoInicial };
  await usarAlmacen().poner('cuentas', nueva);
  cambiar({ cuentas: estado.cuentas.map((c) => (c.id === id ? nueva : c)) });
}

/** Solo se puede eliminar una cuenta sin movimientos (para no perder historial). */
export async function eliminarCuenta(id: string): Promise<'ok' | 'tiene-movimientos'> {
  if (estado.movimientos.some((m) => m.cuentaId === id)) return 'tiene-movimientos';
  await usarAlmacen().quitar('cuentas', id);
  cambiar({ cuentas: estado.cuentas.filter((c) => c.id !== id) });
  return 'ok';
}

// ---------- Movimientos ----------

export interface DatosMovimiento {
  tipo: TipoMovimiento;
  monto: number;
  cuentaId: string;
  categoriaId: string | null;
  nota: string;
  fecha: string;
}

export async function agregarMovimiento(datos: DatosMovimiento): Promise<Movimiento> {
  if (!esPesosValido(datos.monto) || datos.monto <= 0) throw new Error('El monto debe ser mayor que cero');
  if (!estado.cuentas.some((c) => c.id === datos.cuentaId)) throw new Error('Elige una cuenta');
  if (datos.categoriaId !== null && !estado.categorias.some((c) => c.id === datos.categoriaId)) {
    throw new Error('La categoría no existe');
  }
  if (!esFechaISO(datos.fecha)) throw new Error('La fecha no es válida');

  const movimiento: Movimiento = {
    id: nuevoId(),
    tipo: datos.tipo,
    monto: datos.monto,
    cuentaId: datos.cuentaId,
    categoriaId: datos.categoriaId,
    nota: datos.nota.trim().slice(0, 200),
    fecha: datos.fecha,
    creadoEn: Date.now(),
    origen: 'manual',
  };
  await usarAlmacen().poner('movimientos', movimiento);
  cambiar({ movimientos: [...estado.movimientos, movimiento] });
  return movimiento;
}

export async function eliminarMovimiento(id: string): Promise<void> {
  await usarAlmacen().quitar('movimientos', id);
  cambiar({ movimientos: estado.movimientos.filter((m) => m.id !== id) });
}
