import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { abrirAlmacen, crearAlmacenMemoria, type Almacen } from './almacen';
import type { Cuenta } from '../dominio/tipos';

const cuenta = (id: string, nombre: string): Cuenta => ({ id, nombre, saldoInicial: 1000, creadaEn: 1 });

function pruebasComunes(nombre: string, crear: () => Promise<Almacen>) {
  describe(nombre, () => {
    it('guarda, lee y borra', async () => {
      const a = await crear();
      await a.poner('cuentas', cuenta('1', 'Nu'));
      await a.ponerVarios('cuentas', [cuenta('2', 'Nequi'), cuenta('3', 'Efectivo')]);
      expect((await a.cargar()).cuentas.map((c) => c.nombre).sort()).toEqual(['Efectivo', 'Nequi', 'Nu']);

      await a.quitar('cuentas', '2');
      expect((await a.cargar()).cuentas.map((c) => c.id).sort()).toEqual(['1', '3']);
    });

    it('quitarVarios borra solo los pedidos', async () => {
      const a = await crear();
      await a.ponerVarios('cuentas', [cuenta('1', 'Nu'), cuenta('2', 'Nequi'), cuenta('3', 'Efectivo')]);
      await a.quitarVarios('cuentas', ['1', '3', 'no-existe']);
      expect((await a.cargar()).cuentas.map((c) => c.id)).toEqual(['2']);
    });

    it('poner con el mismo id reemplaza (no duplica)', async () => {
      const a = await crear();
      await a.poner('cuentas', cuenta('1', 'Nu'));
      const modificada: Cuenta = { ...cuenta('1', 'Nu'), saldoInicial: 5 };
      await a.poner('cuentas', modificada);
      const { cuentas } = await a.cargar();
      expect(cuentas).toHaveLength(1);
      expect(cuentas[0].saldoInicial).toBe(5);
    });

    it('reemplazar cambia todo de una vez y respeta las banderas', async () => {
      const a = await crear();
      await a.poner('cuentas', cuenta('viejo', 'Viejo'));
      await a.poner('meta', { id: 'otra', valor: 1 } as { id: string });
      await a.reemplazar(
        { cuentas: [cuenta('1', 'Nu'), cuenta('2', 'Nequi')], movimientos: [], categorias: [{ id: 'c', nombre: 'Comida', tipo: 'gasto' }] },
        { ultimoRespaldo: 123 },
      );
      const d = await a.cargar();
      expect(d.cuentas.map((c) => c.id).sort()).toEqual(['1', '2']); // 'viejo' ya no está
      expect(d.categorias).toHaveLength(1);
      expect(d.meta).toEqual({ otra: 1, ultimoRespaldo: 123 }); // las banderas no mencionadas se conservan
    });

    it('guarda las banderas internas en meta', async () => {
      const a = await crear();
      await a.poner('meta', { id: 'categoriasSembradas', valor: true } as { id: string });
      expect((await a.cargar()).meta).toEqual({ categoriasSembradas: true });
    });
  });
}

pruebasComunes('almacén en memoria', async () => crearAlmacenMemoria());

describe('almacén IndexedDB', () => {
  beforeEach(() => {
    // Una base de datos nueva y vacía para cada prueba.
    globalThis.indexedDB = new IDBFactory();
  });

  pruebasComunes('operaciones básicas', () => abrirAlmacen());

  it('es persistente y los datos sobreviven a cerrar y volver a abrir', async () => {
    const a = await abrirAlmacen();
    expect(a.persistente).toBe(true);
    await a.poner('cuentas', cuenta('1', 'Nu'));

    const otraVez = await abrirAlmacen(); // como reabrir la app
    expect((await otraVez.cargar()).cuentas.map((c) => c.nombre)).toEqual(['Nu']);
  });
});
