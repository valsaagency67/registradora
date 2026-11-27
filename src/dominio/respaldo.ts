/**
 * Respaldo de tus datos en un archivo JSON.
 *
 * El archivo guarda cuentas, movimientos y categorías. Al importarlo se valida
 * TODO antes de tocar tus datos: si algo no cuadra (un monto con decimales,
 * un movimiento de una cuenta que no existe...), se rechaza el archivo entero
 * y tus datos actuales quedan intactos.
 *
 * Son funciones puras (sin pantalla ni almacenamiento), por eso se prueban fácil.
 */
import { esPesosValido } from './dinero';
import { esFechaISO } from './fechas';
import type { Categoria, Cuenta, Movimiento } from './tipos';

/** Sube este número si algún día cambia la forma del archivo. */
export const FORMATO_RESPALDO = 1;

export interface DatosRespaldo {
  cuentas: Cuenta[];
  movimientos: Movimiento[];
  categorias: Categoria[];
}

export interface Respaldo {
  app: 'registradora';
  formato: number;
  /** Fecha y hora del respaldo (ISO, UTC). */
  exportadoEn: string;
  datos: DatosRespaldo;
}

export interface ResumenDatos {
  cuentas: number;
  movimientos: number;
  /** Fecha del movimiento más antiguo y del más reciente ("AAAA-MM-DD"). */
  desde: string | null;
  hasta: string | null;
}

export type ResultadoLectura =
  | { ok: true; respaldo: Respaldo; resumen: ResumenDatos }
  | { ok: false; error: string };

export function crearRespaldo(datos: DatosRespaldo, ahora: Date): Respaldo {
  return { app: 'registradora', formato: FORMATO_RESPALDO, exportadoEn: ahora.toISOString(), datos };
}

export function serializarRespaldo(respaldo: Respaldo): string {
  return JSON.stringify(respaldo, null, 1);
}

/** "registradora-respaldo-2026-11-27.json" */
export function nombreArchivoRespaldo(hoy: string): string {
  return `registradora-respaldo-${hoy}.json`;
}

export function resumirDatos(datos: DatosRespaldo): ResumenDatos {
  let desde: string | null = null;
  let hasta: string | null = null;
  for (const m of datos.movimientos) {
    if (desde === null || m.fecha < desde) desde = m.fecha;
    if (hasta === null || m.fecha > hasta) hasta = m.fecha;
  }
  return { cuentas: datos.cuentas.length, movimientos: datos.movimientos.length, desde, hasta };
}

// ---------- Lectura y validación ----------

class ErrorRespaldo extends Error {}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const esTexto = (v: unknown): v is string => typeof v === 'string';

function exigirLista(valor: unknown, nombre: string): unknown[] {
  if (!Array.isArray(valor)) throw new ErrorRespaldo(`El archivo está incompleto: falta la lista de ${nombre}`);
  return valor;
}

function leerCuenta(v: unknown, n: number): Cuenta {
  const e = `Cuenta ${n}`;
  if (!esObjeto(v)) throw new ErrorRespaldo(`${e}: no es válida`);
  if (!esTexto(v.id) || v.id === '') throw new ErrorRespaldo(`${e}: falta el identificador`);
  if (!esTexto(v.nombre) || v.nombre.trim() === '') throw new ErrorRespaldo(`${e}: falta el nombre`);
  if (!esPesosValido(v.saldoInicial)) throw new ErrorRespaldo(`${e} (${v.nombre}): el saldo inicial no es un número entero`);
  if (typeof v.creadaEn !== 'number' || !Number.isFinite(v.creadaEn)) throw new ErrorRespaldo(`${e}: falta la fecha de creación`);
  return { id: v.id, nombre: v.nombre, saldoInicial: v.saldoInicial, creadaEn: v.creadaEn };
}

function leerCategoria(v: unknown, n: number): Categoria {
  const e = `Categoría ${n}`;
  if (!esObjeto(v)) throw new ErrorRespaldo(`${e}: no es válida`);
  if (!esTexto(v.id) || v.id === '') throw new ErrorRespaldo(`${e}: falta el identificador`);
  if (!esTexto(v.nombre) || v.nombre.trim() === '') throw new ErrorRespaldo(`${e}: falta el nombre`);
  if (v.tipo !== 'gasto' && v.tipo !== 'ingreso' && v.tipo !== 'ambos') throw new ErrorRespaldo(`${e} (${v.nombre}): el tipo no es válido`);
  return { id: v.id, nombre: v.nombre, tipo: v.tipo };
}

function leerMovimiento(v: unknown, n: number, cuentas: Set<string>, categorias: Set<string>): Movimiento {
  const e = `Movimiento ${n}`;
  if (!esObjeto(v)) throw new ErrorRespaldo(`${e}: no es válido`);
  if (!esTexto(v.id) || v.id === '') throw new ErrorRespaldo(`${e}: falta el identificador`);
  if (v.tipo !== 'gasto' && v.tipo !== 'ingreso') throw new ErrorRespaldo(`${e}: el tipo no es válido`);
  if (!esPesosValido(v.monto) || v.monto <= 0) throw new ErrorRespaldo(`${e}: el monto debe ser un número entero mayor que cero`);
  if (!esTexto(v.cuentaId) || !cuentas.has(v.cuentaId)) throw new ErrorRespaldo(`${e}: pertenece a una cuenta que no está en el archivo`);
  if (v.categoriaId !== null && (!esTexto(v.categoriaId) || !categorias.has(v.categoriaId))) {
    throw new ErrorRespaldo(`${e}: tiene una categoría que no está en el archivo`);
  }
  if (!esTexto(v.nota)) throw new ErrorRespaldo(`${e}: la nota no es válida`);
  if (!esFechaISO(v.fecha)) throw new ErrorRespaldo(`${e}: la fecha no es válida`);
  if (typeof v.creadoEn !== 'number' || !Number.isFinite(v.creadoEn)) throw new ErrorRespaldo(`${e}: falta la fecha de registro`);
  if (v.origen !== 'manual' && v.origen !== 'importado') throw new ErrorRespaldo(`${e}: el origen no es válido`);
  const mov: Movimiento = {
    id: v.id,
    tipo: v.tipo,
    monto: v.monto,
    cuentaId: v.cuentaId,
    categoriaId: v.categoriaId,
    nota: v.nota,
    fecha: v.fecha,
    creadoEn: v.creadoEn,
    origen: v.origen,
  };
  if (esTexto(v.idExterno)) mov.idExterno = v.idExterno;
  return mov;
}

function sinRepetidos(ids: string[], nombre: string): void {
  if (new Set(ids).size !== ids.length) throw new ErrorRespaldo(`El archivo tiene ${nombre} repetidos`);
}

/** Lee y valida el texto de un archivo de respaldo. Nunca lanza errores: devuelve ok/error. */
export function leerRespaldo(texto: string): ResultadoLectura {
  try {
    let crudo: unknown;
    try {
      crudo = JSON.parse(texto);
    } catch {
      throw new ErrorRespaldo('No se pudo leer el archivo. ¿Es un respaldo de Registradora (.json)?');
    }
    if (!esObjeto(crudo) || crudo.app !== 'registradora' || !esObjeto(crudo.datos)) {
      throw new ErrorRespaldo('Este archivo no es un respaldo de Registradora');
    }
    if (typeof crudo.formato !== 'number' || !Number.isInteger(crudo.formato) || crudo.formato < 1) {
      throw new ErrorRespaldo('Este archivo no es un respaldo de Registradora');
    }
    if (crudo.formato > FORMATO_RESPALDO) {
      throw new ErrorRespaldo('Este respaldo se hizo con una versión más nueva de la app. Actualiza la app e inténtalo de nuevo.');
    }
    if (!esTexto(crudo.exportadoEn) || Number.isNaN(Date.parse(crudo.exportadoEn))) {
      throw new ErrorRespaldo('El archivo no tiene una fecha de respaldo válida');
    }

    const cuentas = exigirLista(crudo.datos.cuentas, 'cuentas').map((v, i) => leerCuenta(v, i + 1));
    const categorias = exigirLista(crudo.datos.categorias, 'categorías').map((v, i) => leerCategoria(v, i + 1));
    sinRepetidos(cuentas.map((c) => c.id), 'identificadores de cuentas');
    sinRepetidos(categorias.map((c) => c.id), 'identificadores de categorías');

    const idsCuentas = new Set(cuentas.map((c) => c.id));
    const idsCategorias = new Set(categorias.map((c) => c.id));
    const movimientos = exigirLista(crudo.datos.movimientos, 'movimientos').map((v, i) =>
      leerMovimiento(v, i + 1, idsCuentas, idsCategorias),
    );
    sinRepetidos(movimientos.map((m) => m.id), 'identificadores de movimientos');

    const datos: DatosRespaldo = { cuentas, movimientos, categorias };
    return {
      ok: true,
      respaldo: { app: 'registradora', formato: crudo.formato, exportadoEn: crudo.exportadoEn, datos },
      resumen: resumirDatos(datos),
    };
  } catch (e) {
    if (e instanceof ErrorRespaldo) return { ok: false, error: e.message };
    throw e;
  }
}

// ---------- Recordatorio de respaldo ----------

const MS_DIA = 86_400_000;
/** Cuántos días sin respaldar antes de recordártelo (si hay cambios). */
export const DIAS_PARA_RECORDAR = 7;
/** Si nunca has respaldado, te lo recuerdo al llegar a esta cantidad de movimientos. */
export const MOVIMIENTOS_PARA_PRIMER_RECORDATORIO = 3;

export interface EstadoRespaldo {
  /** ¿Toca recordarte que respaldes? */
  pendiente: boolean;
  /** Días desde el último respaldo (null si nunca). */
  dias: number | null;
  /** Movimientos registrados después del último respaldo. */
  sinRespaldar: number;
}

/**
 * Regla: se recuerda si hay algo nuevo sin respaldar Y (nunca has respaldado
 * y ya tienes 3 movimientos, o pasaron 7 días). Si no hay cambios, no molesta.
 */
export function estadoRespaldo(
  ultimoRespaldoMs: number | null,
  movimientos: { creadoEn: number }[],
  ahoraMs: number,
): EstadoRespaldo {
  if (ultimoRespaldoMs === null) {
    return {
      pendiente: movimientos.length >= MOVIMIENTOS_PARA_PRIMER_RECORDATORIO,
      dias: null,
      sinRespaldar: movimientos.length,
    };
  }
  const sinRespaldar = movimientos.filter((m) => m.creadoEn > ultimoRespaldoMs).length;
  const dias = Math.max(0, Math.floor((ahoraMs - ultimoRespaldoMs) / MS_DIA));
  return { pendiente: dias >= DIAS_PARA_RECORDAR && sinRespaldar >= 1, dias, sinRespaldar };
}
