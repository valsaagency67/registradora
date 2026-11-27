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
import {
  crearRespaldo,
  leerRespaldo,
  serializarRespaldo,
  type DatosRespaldo,
} from '../dominio/respaldo';
import type { Categoria, Cuenta, Movimiento, TipoMovimiento } from '../dominio/tipos';
import type { Almacen } from './almacen';

export interface Estado {
  listo: boolean;
  /** false si los datos solo viven en memoria (se perderían al cerrar). */
  guardadoSeguro: boolean;
  cuentas: Cuenta[];
  movimientos: Movimiento[];
  categorias: Categoria[];
  /** Cuándo se hizo el último respaldo a archivo (milisegundos), o null si nunca. */
  ultimoRespaldo: number | null;
  /** ¿Hay una copia de lo que tenías antes de la última importación? */
  hayRespaldoPrevio: boolean;
}

const ESTADO_VACIO: Estado = {
  listo: false,
  guardadoSeguro: true,
  cuentas: [],
  movimientos: [],
  categorias: [],
  ultimoRespaldo: null,
  hayRespaldoPrevio: false,
};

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
    ultimoRespaldo: typeof datos.meta.ultimoRespaldo === 'number' ? datos.meta.ultimoRespaldo : null,
    hayRespaldoPrevio: typeof datos.meta.respaldoPrevio === 'string',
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
  /** Si viene de un archivo (p. ej. frases de un Atajo), su identificador estable. */
  idExterno?: string;
}

export async function agregarMovimiento(datos: DatosMovimiento): Promise<Movimiento> {
  const movimiento = armarMovimiento(datos, Date.now());
  await usarAlmacen().poner('movimientos', movimiento);
  cambiar({ movimientos: [...estado.movimientos, movimiento] });
  return movimiento;
}

/** Las reglas que debe cumplir un movimiento, al crearlo o al editarlo. */
function validarMovimiento(
  datos: { monto: number; cuentaId: string; categoriaId: string | null; fecha: string },
  etiqueta = '',
): void {
  if (!esPesosValido(datos.monto) || datos.monto <= 0) throw new Error(`${etiqueta}El monto debe ser mayor que cero`);
  if (!estado.cuentas.some((c) => c.id === datos.cuentaId)) throw new Error(`${etiqueta}Elige una cuenta`);
  if (datos.categoriaId !== null && !estado.categorias.some((c) => c.id === datos.categoriaId)) throw new Error(`${etiqueta}La categoría no existe`);
  if (!esFechaISO(datos.fecha)) throw new Error(`${etiqueta}La fecha no es válida`);
}

/** Valida un movimiento y lo arma (compartido por agregarMovimiento y agregarMovimientosLote). */
function armarMovimiento(datos: DatosMovimiento, creadoEn: number, etiqueta = ''): Movimiento {
  validarMovimiento(datos, etiqueta);
  return {
    id: nuevoId(),
    tipo: datos.tipo,
    monto: datos.monto,
    cuentaId: datos.cuentaId,
    categoriaId: datos.categoriaId,
    nota: datos.nota.trim().slice(0, 200),
    fecha: datos.fecha,
    creadoEn,
    origen: datos.idExterno ? 'importado' : 'manual',
    ...(datos.idExterno ? { idExterno: datos.idExterno } : {}),
  };
}

/** Guarda varios movimientos juntos (por ejemplo, los de una frase hablada): todo o nada. */
export async function agregarMovimientosLote(lote: DatosMovimiento[]): Promise<Movimiento[]> {
  if (lote.length === 0) throw new Error('No hay movimientos para guardar');
  const base = Date.now();
  const nuevos = lote.map((d, i) => armarMovimiento(d, base + i, lote.length > 1 ? `Movimiento ${i + 1}: ` : ''));
  await usarAlmacen().ponerVarios('movimientos', nuevos);
  cambiar({ movimientos: [...estado.movimientos, ...nuevos] });
  return nuevos;
}

/** Elimina varios movimientos juntos (para deshacer un lote). */
export async function eliminarMovimientos(ids: string[]): Promise<void> {
  const quitar = new Set(ids);
  await usarAlmacen().quitarVarios('movimientos', ids);
  cambiar({ movimientos: estado.movimientos.filter((m) => !quitar.has(m.id)) });
}

export async function eliminarMovimiento(id: string): Promise<void> {
  await usarAlmacen().quitar('movimientos', id);
  cambiar({ movimientos: estado.movimientos.filter((m) => m.id !== id) });
}

/** Lo que se puede corregir de un movimiento ya guardado. */
export interface CambiosMovimiento {
  monto?: number;
  cuentaId?: string;
  /** `null` lo deja sin categoría. */
  categoriaId?: string | null;
  nota?: string;
  fecha?: string;
}

/**
 * Corrige un movimiento. No cambia si es gasto o ingreso (para eso se elimina
 * y se crea de nuevo), ni cuándo se registró, ni su identificador del banco:
 * así importar el mismo extracto otra vez sigue sin duplicarlo.
 */
export async function editarMovimiento(id: string, cambios: CambiosMovimiento): Promise<Movimiento> {
  const actual = estado.movimientos.find((m) => m.id === id);
  if (!actual) throw new Error('El movimiento no existe');
  const nuevo: Movimiento = {
    ...actual,
    ...(cambios.monto !== undefined ? { monto: cambios.monto } : {}),
    ...(cambios.cuentaId !== undefined ? { cuentaId: cambios.cuentaId } : {}),
    ...(cambios.categoriaId !== undefined ? { categoriaId: cambios.categoriaId } : {}),
    ...(cambios.fecha !== undefined ? { fecha: cambios.fecha } : {}),
    ...(cambios.nota !== undefined ? { nota: cambios.nota.trim().slice(0, 200) } : {}),
  };
  validarMovimiento(nuevo);
  const categoria = nuevo.categoriaId ? estado.categorias.find((c) => c.id === nuevo.categoriaId) : undefined;
  if (categoria && categoria.tipo !== 'ambos' && categoria.tipo !== nuevo.tipo) {
    throw new Error(`"${categoria.nombre}" no sirve para ${nuevo.tipo === 'gasto' ? 'gastos' : 'ingresos'}`);
  }
  await usarAlmacen().poner('movimientos', nuevo);
  cambiar({ movimientos: estado.movimientos.map((m) => (m.id === id ? nuevo : m)) });
  return nuevo;
}

// ---------- Respaldo ----------

/** Lo que se guarda en un respaldo: tus cuentas, movimientos y categorías. */
export function datosActuales(): DatosRespaldo {
  return { cuentas: estado.cuentas, movimientos: estado.movimientos, categorias: estado.categorias };
}

/** Anota que acabas de guardar un respaldo en un archivo. */
export async function marcarRespaldoHecho(ahoraMs: number = Date.now()): Promise<void> {
  await usarAlmacen().poner('meta', { id: 'ultimoRespaldo', valor: ahoraMs } as { id: string });
  cambiar({ ultimoRespaldo: ahoraMs });
}

/**
 * Reemplaza todo lo que tienes por el contenido de un respaldo (ya validado).
 * Antes de reemplazar, guarda una copia de lo actual para poder deshacer.
 * `ultimoRespaldoMs`: la fecha del archivo importado; con undefined no cambia.
 */
export async function importarRespaldo(datos: DatosRespaldo, ultimoRespaldoMs?: number): Promise<void> {
  const hayDatos = estado.cuentas.length + estado.movimientos.length > 0;
  const meta: Record<string, unknown> = { categoriasSembradas: true };
  if (ultimoRespaldoMs !== undefined) meta.ultimoRespaldo = ultimoRespaldoMs;
  if (hayDatos) meta.respaldoPrevio = serializarRespaldo(crearRespaldo(datosActuales(), new Date()));

  await usarAlmacen().reemplazar(datos, meta);
  cambiar({
    cuentas: [...datos.cuentas].sort((x, y) => x.creadaEn - y.creadaEn),
    movimientos: datos.movimientos,
    categorias: datos.categorias,
    ultimoRespaldo: ultimoRespaldoMs !== undefined ? ultimoRespaldoMs : estado.ultimoRespaldo,
    hayRespaldoPrevio: hayDatos ? true : estado.hayRespaldoPrevio,
  });
}

/** Vuelve a lo que tenías antes de la última importación (y guarda lo actual para poder volver). */
export async function restaurarAnterior(): Promise<'ok' | 'no-hay' | 'dañado'> {
  const { meta } = await usarAlmacen().cargar();
  if (typeof meta.respaldoPrevio !== 'string') return 'no-hay';
  const leido = leerRespaldo(meta.respaldoPrevio);
  if (!leido.ok) return 'dañado';
  await importarRespaldo(leido.respaldo.datos);
  return 'ok';
}

// ---------- Importar movimientos del banco ----------

export interface MovimientoImportado {
  tipo: TipoMovimiento;
  monto: number;
  fecha: string;
  nota: string;
  categoriaId: string | null;
  /** Identificador estable (ver dominio/importar.ts) para no importar dos veces lo mismo. */
  idExterno: string;
}

export interface ResultadoImportacion {
  ids: string[];
  cuentaId: string;
  /** Cuántos se saltaron por estar ya importados. */
  repetidos: number;
  /** El saldo inicial de la cuenta antes de importar (para poder deshacer). */
  saldoInicialAnterior: number;
}

const MAXIMO_POR_IMPORTACION = 5000;

/**
 * Guarda de una vez los movimientos importados, todo o nada.
 *
 * `mantenerSaldo`: si es true, el saldo inicial de la cuenta se ajusta para que
 * el saldo ACTUAL no cambie. Sirve cuando pusiste el saldo de hoy y estás
 * importando movimientos que ya estaban incluidos en ese saldo. Si es false, los
 * movimientos se suman al saldo (eran movimientos que la app aún no conocía).
 */
export async function importarMovimientos(
  cuentaId: string,
  lote: MovimientoImportado[],
  opciones: { mantenerSaldo: boolean },
): Promise<ResultadoImportacion> {
  const cuenta = estado.cuentas.find((c) => c.id === cuentaId);
  if (!cuenta) throw new Error('Elige una cuenta');
  if (lote.length === 0) throw new Error('No hay movimientos para importar');
  if (lote.length > MAXIMO_POR_IMPORTACION) throw new Error(`Son demasiados movimientos de una vez (máximo ${MAXIMO_POR_IMPORTACION}). Importa por partes.`);

  const yaImportados = new Set(estado.movimientos.filter((m) => m.cuentaId === cuentaId && m.idExterno).map((m) => m.idExterno));
  const nuevos: Movimiento[] = [];
  const base = Date.now();
  let repetidos = 0;

  lote.forEach((f, i) => {
    if (!esPesosValido(f.monto) || f.monto <= 0) throw new Error(`Movimiento ${i + 1}: el monto no es válido`);
    if (!esFechaISO(f.fecha)) throw new Error(`Movimiento ${i + 1}: la fecha no es válida`);
    if (f.categoriaId !== null && !estado.categorias.some((c) => c.id === f.categoriaId)) {
      throw new Error(`Movimiento ${i + 1}: la categoría no existe`);
    }
    if (yaImportados.has(f.idExterno)) {
      repetidos++;
      return;
    }
    yaImportados.add(f.idExterno);
    nuevos.push({
      id: nuevoId(),
      tipo: f.tipo,
      monto: f.monto,
      cuentaId,
      categoriaId: f.categoriaId,
      nota: f.nota.trim().slice(0, 200),
      fecha: f.fecha,
      creadoEn: base + i, // conserva el orden del archivo
      origen: 'importado',
      idExterno: f.idExterno,
    });
  });
  if (nuevos.length === 0) throw new Error('Todos esos movimientos ya estaban importados');

  const efecto = nuevos.reduce((s, m) => s + (m.tipo === 'ingreso' ? m.monto : -m.monto), 0);
  const saldoInicialNuevo = opciones.mantenerSaldo ? cuenta.saldoInicial - efecto : cuenta.saldoInicial;
  const cuentas = estado.cuentas.map((c) => (c.id === cuentaId ? { ...c, saldoInicial: saldoInicialNuevo } : c));
  const movimientos = [...estado.movimientos, ...nuevos];

  // Todo en una sola transacción: o se guardan los movimientos Y el ajuste del saldo, o nada.
  await usarAlmacen().reemplazar({ cuentas, movimientos, categorias: estado.categorias }, {});
  cambiar({ cuentas, movimientos });
  return { ids: nuevos.map((m) => m.id), cuentaId, repetidos, saldoInicialAnterior: cuenta.saldoInicial };
}

/** Quita lo que trajo una importación y devuelve el saldo inicial a como estaba. */
export async function deshacerImportacion(r: ResultadoImportacion): Promise<void> {
  const quitar = new Set(r.ids);
  const cuentas = estado.cuentas.map((c) => (c.id === r.cuentaId ? { ...c, saldoInicial: r.saldoInicialAnterior } : c));
  const movimientos = estado.movimientos.filter((m) => !quitar.has(m.id));
  await usarAlmacen().reemplazar({ cuentas, movimientos, categorias: estado.categorias }, {});
  cambiar({ cuentas, movimientos });
}
