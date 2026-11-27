import { beforeEach, describe, expect, it } from 'vitest';
import { crearAlmacenMemoria } from './almacen';
import {
  agregarMovimiento,
  crearCuenta,
  editarCuenta,
  eliminarCuenta,
  datosActuales,
  eliminarMovimiento,
  importarRespaldo,
  iniciar,
  marcarRespaldoHecho,
  obtenerEstado,
  reiniciarParaPruebas,
  restaurarAnterior,
} from './estado';
import { crearRespaldo, leerRespaldo, serializarRespaldo } from '../dominio/respaldo';
import { saldoTotal, saldosPorCuenta } from '../dominio/saldos';

beforeEach(() => reiniciarParaPruebas());

describe('iniciar', () => {
  it('crea las categorías iniciales una sola vez', async () => {
    const almacen = crearAlmacenMemoria();
    await iniciar(almacen);
    const cuantas = obtenerEstado().categorias.length;
    expect(cuantas).toBeGreaterThanOrEqual(10);
    expect(obtenerEstado().categorias.map((c) => c.nombre)).toContain('Software y herramientas');

    reiniciarParaPruebas();
    await iniciar(almacen); // segunda apertura: no duplica
    expect(obtenerEstado().categorias).toHaveLength(cuantas);
  });

  it('avisa si el guardado no es seguro', async () => {
    await iniciar(crearAlmacenMemoria(false));
    expect(obtenerEstado().guardadoSeguro).toBe(false);
  });
});

describe('cuentas', () => {
  it('crea, edita y elimina', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('  Nu ', 1_500_000);
    expect(nu.nombre).toBe('Nu');
    await editarCuenta(nu.id, { nombre: 'Nu Colombia', saldoInicial: 1_400_000 });
    expect(obtenerEstado().cuentas[0]).toMatchObject({ nombre: 'Nu Colombia', saldoInicial: 1_400_000 });
    expect(await eliminarCuenta(nu.id)).toBe('ok');
    expect(obtenerEstado().cuentas).toHaveLength(0);
  });

  it('rechaza nombres vacíos, repetidos y saldos con decimales', async () => {
    await iniciar(crearAlmacenMemoria(true));
    await crearCuenta('Nu', 0);
    await expect(crearCuenta('  ', 0)).rejects.toThrow('nombre');
    await expect(crearCuenta('nu', 0)).rejects.toThrow('Ya tienes');
    await expect(crearCuenta('Otra', 10.5)).rejects.toThrow('entero');
  });

  it('no deja eliminar una cuenta con movimientos', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 100);
    await agregarMovimiento({ tipo: 'gasto', monto: 10, cuentaId: nu.id, categoriaId: null, nota: '', fecha: '2026-11-27' });
    expect(await eliminarCuenta(nu.id)).toBe('tiene-movimientos');
    expect(obtenerEstado().cuentas).toHaveLength(1);
  });
});

describe('movimientos y saldos de punta a punta', () => {
  it('el saldo refleja gastos e ingresos, y deshacer lo revierte', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 1_500_000);
    const nequi = await crearCuenta('Nequi', 200_000);

    const gasto = await agregarMovimiento({
      tipo: 'gasto', monto: 630_381, cuentaId: nu.id, categoriaId: 'cat-comida', nota: 'Mercado', fecha: '2026-11-27',
    });
    await agregarMovimiento({
      tipo: 'ingreso', monto: 800_000, cuentaId: nequi.id, categoriaId: 'cat-clientes', nota: 'Anticipo', fecha: '2026-11-27',
    });

    let e = obtenerEstado();
    let saldos = saldosPorCuenta(e.cuentas, e.movimientos);
    expect(saldos.get(nu.id)).toBe(869_619);
    expect(saldos.get(nequi.id)).toBe(1_000_000);
    expect(saldoTotal(e.cuentas, e.movimientos)).toBe(1_869_619);

    await eliminarMovimiento(gasto.id);
    e = obtenerEstado();
    saldos = saldosPorCuenta(e.cuentas, e.movimientos);
    expect(saldos.get(nu.id)).toBe(1_500_000);
  });

  it('los datos sobreviven a reabrir la app', async () => {
    const almacen = crearAlmacenMemoria(true);
    await iniciar(almacen);
    const nu = await crearCuenta('Nu', 100);
    await agregarMovimiento({ tipo: 'gasto', monto: 30, cuentaId: nu.id, categoriaId: null, nota: 'x', fecha: '2026-11-27' });

    reiniciarParaPruebas();
    await iniciar(almacen);
    const e = obtenerEstado();
    expect(e.cuentas.map((c) => c.nombre)).toEqual(['Nu']);
    expect(saldoTotal(e.cuentas, e.movimientos)).toBe(70);
  });

  it('valida el movimiento', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 0);
    const base = { tipo: 'gasto' as const, monto: 10, cuentaId: nu.id, categoriaId: null, nota: '', fecha: '2026-11-27' };
    await expect(agregarMovimiento({ ...base, monto: 0 })).rejects.toThrow('mayor que cero');
    await expect(agregarMovimiento({ ...base, monto: -5 })).rejects.toThrow('mayor que cero');
    await expect(agregarMovimiento({ ...base, monto: 1.5 })).rejects.toThrow('mayor que cero');
    await expect(agregarMovimiento({ ...base, cuentaId: 'fantasma' })).rejects.toThrow('cuenta');
    await expect(agregarMovimiento({ ...base, categoriaId: 'no-existe' })).rejects.toThrow('categoría');
    await expect(agregarMovimiento({ ...base, fecha: '2026-02-30' })).rejects.toThrow('fecha');
    expect(obtenerEstado().movimientos).toHaveLength(0);
  });
});

describe('respaldo de punta a punta', () => {
  it('exportar a texto y restaurar en una app vacía deja todo igual', async () => {
    // App de origen con datos
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 1_500_000);
    await agregarMovimiento({ tipo: 'gasto', monto: 630_381, cuentaId: nu.id, categoriaId: 'cat-comida', nota: 'Mercado', fecha: '2026-11-27' });
    const archivo = serializarRespaldo(crearRespaldo(datosActuales(), new Date()));
    const origen = obtenerEstado();
    const saldoOrigen = saldoTotal(origen.cuentas, origen.movimientos);

    // Celular nuevo, vacío
    reiniciarParaPruebas();
    await iniciar(crearAlmacenMemoria(true));
    const leido = leerRespaldo(archivo);
    if (!leido.ok) throw new Error(leido.error);
    await importarRespaldo(leido.respaldo.datos, Date.parse(leido.respaldo.exportadoEn));

    const e = obtenerEstado();
    expect(e.cuentas).toEqual(origen.cuentas);
    expect(e.movimientos).toEqual(origen.movimientos);
    expect(saldoTotal(e.cuentas, e.movimientos)).toBe(saldoOrigen);
    expect(e.hayRespaldoPrevio).toBe(false); // no había nada que guardar aparte
  });

  it('importar reemplaza lo actual y se puede deshacer', async () => {
    const almacen = crearAlmacenMemoria(true);
    await iniciar(almacen);
    const actual = await crearCuenta('Actual', 500);
    await agregarMovimiento({ tipo: 'ingreso', monto: 100, cuentaId: actual.id, categoriaId: null, nota: '', fecha: '2026-11-27' });

    const otro = leerRespaldo(
      serializarRespaldo(
        crearRespaldo(
          { cuentas: [{ id: 'x', nombre: 'Importada', saldoInicial: 9, creadaEn: 1 }], movimientos: [], categorias: obtenerEstado().categorias },
          new Date(),
        ),
      ),
    );
    if (!otro.ok) throw new Error(otro.error);

    await importarRespaldo(otro.respaldo.datos, 1000);
    expect(obtenerEstado().cuentas.map((c) => c.nombre)).toEqual(['Importada']);
    expect(obtenerEstado().movimientos).toHaveLength(0);
    expect(obtenerEstado().hayRespaldoPrevio).toBe(true);
    expect(obtenerEstado().ultimoRespaldo).toBe(1000);

    // Deshacer: vuelve lo de antes
    expect(await restaurarAnterior()).toBe('ok');
    expect(obtenerEstado().cuentas.map((c) => c.nombre)).toEqual(['Actual']);
    expect(obtenerEstado().movimientos).toHaveLength(1);
    expect(obtenerEstado().ultimoRespaldo).toBe(1000); // no se inventa un respaldo que nunca se exportó

    // Y quedó guardado de verdad: reabrir la app muestra lo restaurado
    reiniciarParaPruebas();
    await iniciar(almacen);
    expect(obtenerEstado().cuentas.map((c) => c.nombre)).toEqual(['Actual']);
  });

  it('restaurarAnterior sin copia previa no hace nada', async () => {
    await iniciar(crearAlmacenMemoria(true));
    expect(await restaurarAnterior()).toBe('no-hay');
  });

  it('marcarRespaldoHecho se recuerda al reabrir', async () => {
    const almacen = crearAlmacenMemoria(true);
    await iniciar(almacen);
    await marcarRespaldoHecho(5555);
    expect(obtenerEstado().ultimoRespaldo).toBe(5555);
    reiniciarParaPruebas();
    await iniciar(almacen);
    expect(obtenerEstado().ultimoRespaldo).toBe(5555);
  });
});
