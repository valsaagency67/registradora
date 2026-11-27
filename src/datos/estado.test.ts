import { beforeEach, describe, expect, it } from 'vitest';
import { crearAlmacenMemoria } from './almacen';
import {
  agregarMovimiento,
  crearCuenta,
  editarCuenta,
  eliminarCuenta,
  datosActuales,
  eliminarMovimiento,
  editarMovimiento,
  agregarMovimientosLote,
  deshacerImportacion,
  eliminarMovimientos,
  importarMovimientos,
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

describe('importar movimientos del banco', () => {
  const lote = [
    { tipo: 'gasto' as const, monto: 18_000, fecha: '2026-11-20', nota: 'RAPPI', categoriaId: 'cat-comida', idExterno: 'imp:a' },
    { tipo: 'gasto' as const, monto: 9_000, fecha: '2026-11-21', nota: 'UBER', categoriaId: 'cat-transporte', idExterno: 'imp:b' },
    { tipo: 'ingreso' as const, monto: 120_000, fecha: '2026-11-22', nota: 'ABONO', categoriaId: null, idExterno: 'imp:c' },
  ];
  const saldoDe = (id: string) => {
    const e = obtenerEstado();
    return saldosPorCuenta(e.cuentas, e.movimientos).get(id);
  };

  it('mantenerSaldo: los movimientos entran pero el saldo actual no cambia', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 1_000_000); // el saldo "de hoy" que puso la persona
    const r = await importarMovimientos(nu.id, lote, { mantenerSaldo: true });
    expect(r.ids).toHaveLength(3);
    expect(obtenerEstado().movimientos).toHaveLength(3);
    expect(obtenerEstado().movimientos.every((m) => m.origen === 'importado' && m.idExterno)).toBe(true);
    expect(saldoDe(nu.id)).toBe(1_000_000); // sin cambio
    expect(obtenerEstado().cuentas[0].saldoInicial).toBe(1_000_000 - (120_000 - 27_000));
  });

  it('sin mantenerSaldo: los movimientos se suman al saldo', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 1_000_000);
    await importarMovimientos(nu.id, lote, { mantenerSaldo: false });
    expect(saldoDe(nu.id)).toBe(1_000_000 + 120_000 - 27_000);
    expect(obtenerEstado().cuentas[0].saldoInicial).toBe(1_000_000);
  });

  it('deshacer quita los movimientos y devuelve el saldo inicial', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 1_000_000);
    await agregarMovimiento({ tipo: 'gasto', monto: 500, cuentaId: nu.id, categoriaId: null, nota: 'mío', fecha: '2026-11-01' });
    const antes = saldoDe(nu.id);
    const r = await importarMovimientos(nu.id, lote, { mantenerSaldo: true });
    await deshacerImportacion(r);
    expect(obtenerEstado().movimientos.map((m) => m.nota)).toEqual(['mío']); // lo que ya tenías sigue
    expect(obtenerEstado().cuentas[0].saldoInicial).toBe(1_000_000);
    expect(saldoDe(nu.id)).toBe(antes);
  });

  it('lo importado sobrevive a reabrir la app', async () => {
    const almacen = crearAlmacenMemoria(true);
    await iniciar(almacen);
    const nu = await crearCuenta('Nu', 1_000_000);
    await importarMovimientos(nu.id, lote, { mantenerSaldo: true });
    reiniciarParaPruebas();
    await iniciar(almacen);
    expect(obtenerEstado().movimientos).toHaveLength(3);
    expect(saldoDe(nu.id)).toBe(1_000_000);
  });

  it('importar de nuevo lo mismo no duplica (y avisa si no hay nada nuevo)', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 0);
    await importarMovimientos(nu.id, lote, { mantenerSaldo: false });
    await expect(importarMovimientos(nu.id, lote, { mantenerSaldo: false })).rejects.toThrow('ya estaban importados');
    const r = await importarMovimientos(nu.id, [...lote, { ...lote[0], idExterno: 'imp:nuevo', monto: 1 }], { mantenerSaldo: false });
    expect(r.ids).toHaveLength(1);
    expect(r.repetidos).toBe(3);
    expect(obtenerEstado().movimientos).toHaveLength(4);
  });

  it('el mismo identificador en otra cuenta sí se importa', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 0);
    const nequi = await crearCuenta('Nequi', 0);
    await importarMovimientos(nu.id, lote, { mantenerSaldo: false });
    const r = await importarMovimientos(nequi.id, lote, { mantenerSaldo: false });
    expect(r.ids).toHaveLength(3);
  });

  it('todo o nada: un movimiento inválido no deja nada a medias', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 1_000_000);
    const malo = [...lote, { ...lote[0], idExterno: 'imp:z', monto: 10.5 }];
    await expect(importarMovimientos(nu.id, malo, { mantenerSaldo: true })).rejects.toThrow('Movimiento 4');
    expect(obtenerEstado().movimientos).toHaveLength(0);
    expect(obtenerEstado().cuentas[0].saldoInicial).toBe(1_000_000);
    await expect(importarMovimientos(nu.id, [{ ...lote[0], fecha: '2026-02-30' }], { mantenerSaldo: false })).rejects.toThrow('fecha');
    await expect(importarMovimientos(nu.id, [{ ...lote[0], categoriaId: 'cat-fantasma' }], { mantenerSaldo: false })).rejects.toThrow('categoría');
  });

  it('valida la cuenta y que haya algo que importar', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 0);
    await expect(importarMovimientos('fantasma', lote, { mantenerSaldo: false })).rejects.toThrow('cuenta');
    await expect(importarMovimientos(nu.id, [], { mantenerSaldo: false })).rejects.toThrow('No hay movimientos');
  });

  it('las notas largas se recortan y las categorías originales no se tocan', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 0);
    const catsAntes = obtenerEstado().categorias.length;
    await importarMovimientos(nu.id, [{ ...lote[0], nota: 'x'.repeat(500) }], { mantenerSaldo: false });
    expect(obtenerEstado().movimientos[0].nota).toHaveLength(200);
    expect(obtenerEstado().categorias).toHaveLength(catsAntes);
  });
});

describe('guardar varios movimientos de una frase', () => {
  const base = { categoriaId: null, nota: '', fecha: '2026-11-27' };
  it('guarda todos juntos y se pueden deshacer juntos', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 100_000);
    const nequi = await crearCuenta('Nequi', 0);
    const hechos = await agregarMovimientosLote([
      { ...base, tipo: 'gasto', monto: 15_000, cuentaId: nu.id, nota: 'Almuerzo' },
      { ...base, tipo: 'ingreso', monto: 50_000, cuentaId: nequi.id, categoriaId: 'cat-clientes' },
    ]);
    expect(hechos).toHaveLength(2);
    expect(saldoTotal(obtenerEstado().cuentas, obtenerEstado().movimientos)).toBe(100_000 - 15_000 + 50_000);
    await eliminarMovimientos(hechos.map((m) => m.id));
    expect(obtenerEstado().movimientos).toHaveLength(0);
    expect(saldoTotal(obtenerEstado().cuentas, obtenerEstado().movimientos)).toBe(100_000);
  });

  it('todo o nada: si uno es inválido no se guarda ninguno', async () => {
    await iniciar(crearAlmacenMemoria(true));
    const nu = await crearCuenta('Nu', 0);
    await expect(
      agregarMovimientosLote([
        { ...base, tipo: 'gasto', monto: 10, cuentaId: nu.id },
        { ...base, tipo: 'gasto', monto: 0, cuentaId: nu.id },
      ]),
    ).rejects.toThrow('Movimiento 2');
    expect(obtenerEstado().movimientos).toHaveLength(0);
  });

  it('sobrevive a reabrir la app y rechaza lotes vacíos', async () => {
    const almacen = crearAlmacenMemoria(true);
    await iniciar(almacen);
    const nu = await crearCuenta('Nu', 0);
    await agregarMovimientosLote([{ ...base, tipo: 'gasto', monto: 10, cuentaId: nu.id }]);
    reiniciarParaPruebas();
    await iniciar(almacen);
    expect(obtenerEstado().movimientos).toHaveLength(1);
    await expect(agregarMovimientosLote([])).rejects.toThrow('No hay movimientos');
  });
});

describe('movimientos con identificador externo (frases de un Atajo)', () => {
  it('quedan como importados con su identificador, y sobreviven a reabrir', async () => {
    const almacen = crearAlmacenMemoria(true);
    await iniciar(almacen);
    const nu = await crearCuenta('Nu', 0);
    await agregarMovimientosLote([
      { tipo: 'gasto', monto: 10, cuentaId: nu.id, categoriaId: null, nota: 'a', fecha: '2026-11-27', idExterno: 'frase:abc:0' },
      { tipo: 'gasto', monto: 20, cuentaId: nu.id, categoriaId: null, nota: 'b', fecha: '2026-11-27' },
    ]);
    reiniciarParaPruebas();
    await iniciar(almacen);
    const [a, b] = obtenerEstado().movimientos;
    expect(a).toMatchObject({ origen: 'importado', idExterno: 'frase:abc:0' });
    expect(b.origen).toBe('manual');
    expect(b).not.toHaveProperty('idExterno');
  });

  describe('editarMovimiento', () => {
    async function preparar() {
      await iniciar(crearAlmacenMemoria(true));
      const nu = await crearCuenta('Nu', 1_000_000);
      const nequi = await crearCuenta('Nequi', 0);
      const m = await agregarMovimiento({ tipo: 'gasto', monto: 30_000, cuentaId: nu.id, categoriaId: null, nota: 'x', fecha: '2026-11-20' });
      return { nu, nequi, m };
    }

    it('pone categoría a un movimiento que no la tenía, y se puede quitar', async () => {
      const { m } = await preparar();
      const editado = await editarMovimiento(m.id, { categoriaId: 'cat-comida' });
      expect(editado.categoriaId).toBe('cat-comida');
      expect(obtenerEstado().movimientos[0].categoriaId).toBe('cat-comida');
      await editarMovimiento(m.id, { categoriaId: null });
      expect(obtenerEstado().movimientos[0].categoriaId).toBeNull();
    });

    it('cambiar solo la categoría no toca nada más', async () => {
      const { m } = await preparar();
      const editado = await editarMovimiento(m.id, { categoriaId: 'cat-comida' });
      expect({ ...editado, categoriaId: null }).toEqual(m);
    });

    it('al corregir monto y cuenta, los saldos se recalculan', async () => {
      const { nu, nequi, m } = await preparar();
      await editarMovimiento(m.id, { monto: 50_000, cuentaId: nequi.id });
      const e = obtenerEstado();
      const saldos = saldosPorCuenta(e.cuentas, e.movimientos);
      expect(saldos.get(nu.id)).toBe(1_000_000);
      expect(saldos.get(nequi.id)).toBe(-50_000);
    });

    it('corrige nota y fecha, y recorta la nota', async () => {
      const { m } = await preparar();
      const editado = await editarMovimiento(m.id, { nota: '  mercado  ', fecha: '2026-11-18' });
      expect(editado.nota).toBe('mercado');
      expect(editado.fecha).toBe('2026-11-18');
    });

    it('conserva el origen y el identificador del banco (para no duplicar al importar)', async () => {
      await iniciar(crearAlmacenMemoria(true));
      const nu = await crearCuenta('Nu', 0);
      const [m] = await agregarMovimientosLote([
        { tipo: 'gasto', monto: 9_000, cuentaId: nu.id, categoriaId: null, nota: '', fecha: '2026-11-20', idExterno: 'abc123' },
      ]);
      const editado = await editarMovimiento(m.id, { categoriaId: 'cat-ocio' });
      expect(editado.origen).toBe('importado');
      expect(editado.idExterno).toBe('abc123');
    });

    it('rechaza datos inválidos y no cambia nada', async () => {
      const { m } = await preparar();
      await expect(editarMovimiento(m.id, { monto: 0 })).rejects.toThrow('mayor que cero');
      await expect(editarMovimiento(m.id, { monto: 10.5 })).rejects.toThrow();
      await expect(editarMovimiento(m.id, { cuentaId: 'nada' })).rejects.toThrow('cuenta');
      await expect(editarMovimiento(m.id, { categoriaId: 'no-existe' })).rejects.toThrow('no existe');
      await expect(editarMovimiento(m.id, { fecha: '2026-13-40' })).rejects.toThrow('fecha');
      await expect(editarMovimiento('inexistente', { nota: 'a' })).rejects.toThrow('no existe');
      expect(obtenerEstado().movimientos[0]).toEqual(m);
    });

    it('no deja poner una categoría de ingresos a un gasto', async () => {
      const { m } = await preparar();
      await expect(editarMovimiento(m.id, { categoriaId: 'cat-clientes' })).rejects.toThrow('no sirve para gastos');
      await editarMovimiento(m.id, { categoriaId: 'cat-otros' }); // "ambos" sí sirve
    });

    it('los cambios sobreviven a reabrir la app', async () => {
      const almacen = crearAlmacenMemoria(true);
      await iniciar(almacen);
      const nu = await crearCuenta('Nu', 0);
      const m = await agregarMovimiento({ tipo: 'gasto', monto: 5_000, cuentaId: nu.id, categoriaId: null, nota: '', fecha: '2026-11-20' });
      await editarMovimiento(m.id, { categoriaId: 'cat-salud' });
      reiniciarParaPruebas();
      await iniciar(almacen);
      expect(obtenerEstado().movimientos[0].categoriaId).toBe('cat-salud');
    });
  });
});
