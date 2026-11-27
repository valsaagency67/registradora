/**
 * Almacén: dónde se guardan tus datos DENTRO DEL CELULAR.
 *
 * Usa IndexedDB, la base de datos que traen Safari y Chrome. Es más robusta
 * que localStorage y entra bien en los respaldos (etapa 2). Nada sale del
 * dispositivo.
 *
 * Si el navegador no deja usar IndexedDB (por ejemplo, navegación privada),
 * se usa memoria temporal: la app funciona, pero los datos se pierden al
 * cerrarla. En ese caso `persistente` es false y la app lo avisa.
 */
import type { Categoria, Cuenta, Movimiento } from '../dominio/tipos';

export type Tabla = 'cuentas' | 'movimientos' | 'categorias' | 'meta';

const TABLAS: Tabla[] = ['cuentas', 'movimientos', 'categorias', 'meta'];

export interface Datos {
  cuentas: Cuenta[];
  movimientos: Movimiento[];
  categorias: Categoria[];
  /** Banderas internas, p. ej. { categoriasSembradas: true }. */
  meta: Record<string, unknown>;
}

export interface Almacen {
  /** ¿Los datos sobreviven al cerrar la app? */
  readonly persistente: boolean;
  cargar(): Promise<Datos>;
  poner(tabla: Tabla, valor: { id: string }): Promise<void>;
  ponerVarios(tabla: Tabla, valores: { id: string }[]): Promise<void>;
  quitar(tabla: Tabla, id: string): Promise<void>;
  /** Quita varios de una sola vez (todo o nada). */
  quitarVarios(tabla: Tabla, ids: string[]): Promise<void>;
  /**
   * Reemplaza TODAS las cuentas, movimientos y categorías de una sola vez
   * (todo o nada: si algo falla, no queda a medias) y fija las banderas `meta`
   * indicadas. Se usa al importar un respaldo.
   */
  reemplazar(datos: Omit<Datos, 'meta'>, meta: Record<string, unknown>): Promise<void>;
}

const NOMBRE_BD = 'registradora';
const VERSION_BD = 1;

// ---------- IndexedDB ----------

function abrirBD(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(NOMBRE_BD, VERSION_BD);
    peticion.onupgradeneeded = () => {
      const bd = peticion.result;
      for (const t of TABLAS) if (!bd.objectStoreNames.contains(t)) bd.createObjectStore(t, { keyPath: 'id' });
    };
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error ?? new Error('No se pudo abrir la base de datos'));
    peticion.onblocked = () => rechazar(new Error('La base de datos está bloqueada por otra pestaña'));
  });
}

function pedir<T>(peticion: IDBRequest<T>): Promise<T> {
  return new Promise((resolver, rechazar) => {
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
}

function terminar(tx: IDBTransaction): Promise<void> {
  return new Promise((resolver, rechazar) => {
    tx.oncomplete = () => resolver();
    tx.onerror = () => rechazar(tx.error);
    tx.onabort = () => rechazar(tx.error ?? new Error('Transacción cancelada'));
  });
}

function empaquetarMeta(filas: { id: string; valor: unknown }[]): Record<string, unknown> {
  return Object.fromEntries(filas.map((f) => [f.id, f.valor]));
}

function crearAlmacenIndexedDB(bd: IDBDatabase): Almacen {
  return {
    persistente: true,
    async cargar() {
      const tx = bd.transaction(TABLAS, 'readonly');
      const [cuentas, movimientos, categorias, meta] = await Promise.all(
        TABLAS.map((t) => pedir(tx.objectStore(t).getAll())),
      );
      return {
        cuentas: cuentas as Cuenta[],
        movimientos: movimientos as Movimiento[],
        categorias: categorias as Categoria[],
        meta: empaquetarMeta(meta as { id: string; valor: unknown }[]),
      };
    },
    async poner(tabla, valor) {
      const tx = bd.transaction(tabla, 'readwrite');
      tx.objectStore(tabla).put(valor);
      await terminar(tx);
    },
    async ponerVarios(tabla, valores) {
      const tx = bd.transaction(tabla, 'readwrite');
      for (const v of valores) tx.objectStore(tabla).put(v);
      await terminar(tx);
    },
    async quitar(tabla, id) {
      const tx = bd.transaction(tabla, 'readwrite');
      tx.objectStore(tabla).delete(id);
      await terminar(tx);
    },
    async quitarVarios(tabla, ids) {
      const tx = bd.transaction(tabla, 'readwrite');
      for (const id of ids) tx.objectStore(tabla).delete(id);
      await terminar(tx);
    },
    async reemplazar(datos, meta) {
      const tx = bd.transaction(TABLAS, 'readwrite');
      for (const tabla of ['cuentas', 'movimientos', 'categorias'] as const) {
        const almacenTabla = tx.objectStore(tabla);
        almacenTabla.clear();
        for (const v of datos[tabla]) almacenTabla.put(v);
      }
      for (const [id, valor] of Object.entries(meta)) tx.objectStore('meta').put({ id, valor });
      await terminar(tx); // si algo falla, IndexedDB deshace toda la transacción
    },
  };
}

// ---------- Memoria (respaldo si no hay IndexedDB, y para pruebas) ----------

export function crearAlmacenMemoria(persistente = false): Almacen {
  const tablas = new Map<Tabla, Map<string, { id: string }>>(TABLAS.map((t) => [t, new Map()]));
  const copia = <T,>(v: T): T => structuredClone(v);
  return {
    persistente,
    async cargar() {
      const todos = (t: Tabla) => [...tablas.get(t)!.values()].map(copia);
      return {
        cuentas: todos('cuentas') as unknown as Cuenta[],
        movimientos: todos('movimientos') as unknown as Movimiento[],
        categorias: todos('categorias') as unknown as Categoria[],
        meta: empaquetarMeta(todos('meta') as { id: string; valor: unknown }[]),
      };
    },
    async poner(tabla, valor) {
      tablas.get(tabla)!.set(valor.id, copia(valor));
    },
    async ponerVarios(tabla, valores) {
      for (const v of valores) tablas.get(tabla)!.set(v.id, copia(v));
    },
    async quitar(tabla, id) {
      tablas.get(tabla)!.delete(id);
    },
    async quitarVarios(tabla, ids) {
      for (const id of ids) tablas.get(tabla)!.delete(id);
    },
    async reemplazar(datos, meta) {
      for (const tabla of ['cuentas', 'movimientos', 'categorias'] as const) {
        tablas.set(tabla, new Map(datos[tabla].map((v) => [v.id, copia(v)])));
      }
      for (const [id, valor] of Object.entries(meta)) tablas.get('meta')!.set(id, { id, valor } as { id: string });
    },
  };
}

/** Abre el almacén real; si el navegador no deja, usa memoria temporal. */
export async function abrirAlmacen(): Promise<Almacen> {
  try {
    if (typeof indexedDB === 'undefined') throw new Error('Sin IndexedDB');
    return crearAlmacenIndexedDB(await abrirBD());
  } catch {
    return crearAlmacenMemoria(false);
  }
}
