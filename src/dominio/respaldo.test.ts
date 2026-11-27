import { describe, expect, it } from 'vitest';
import { CATEGORIAS_INICIALES } from './categorias';
import {
  DIAS_PARA_RECORDAR,
  crearRespaldo,
  estadoRespaldo,
  leerRespaldo,
  nombreArchivoRespaldo,
  resumirDatos,
  serializarRespaldo,
  type DatosRespaldo,
} from './respaldo';

const datosEjemplo = (): DatosRespaldo => ({
  cuentas: [
    { id: 'c1', nombre: 'Nu', saldoInicial: 1_500_000, creadaEn: 1000 },
    { id: 'c2', nombre: 'Efectivo', saldoInicial: 0, creadaEn: 2000 },
  ],
  categorias: CATEGORIAS_INICIALES,
  movimientos: [
    { id: 'm1', tipo: 'gasto', monto: 630_381, cuentaId: 'c1', categoriaId: 'cat-comida', nota: 'Mercado, "grande"', fecha: '2026-11-27', creadoEn: 5000, origen: 'manual' },
    { id: 'm2', tipo: 'ingreso', monto: 800_000, cuentaId: 'c2', categoriaId: null, nota: '', fecha: '2026-11-20', creadoEn: 6000, origen: 'importado', idExterno: 'banco-123' },
  ],
});

const AHORA = new Date('2026-11-27T20:00:00Z');
const comoTexto = (d: DatosRespaldo) => serializarRespaldo(crearRespaldo(d, AHORA));

/** Cambia algo del respaldo válido y devuelve el error que produce. */
function errorAl(cambiar: (crudo: any) => void): string {
  const crudo = JSON.parse(comoTexto(datosEjemplo()));
  cambiar(crudo);
  const r = leerRespaldo(JSON.stringify(crudo));
  if (r.ok) throw new Error('Debía rechazar el archivo');
  return r.error;
}

describe('respaldo: ida y vuelta', () => {
  it('lo que se exporta se importa idéntico', () => {
    const original = datosEjemplo();
    const r = leerRespaldo(comoTexto(original));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.respaldo.datos).toEqual(original);
      expect(r.respaldo.exportadoEn).toBe('2026-11-27T20:00:00.000Z');
    }
  });

  it('un respaldo vacío es válido', () => {
    const r = leerRespaldo(comoTexto({ cuentas: [], movimientos: [], categorias: [] }));
    expect(r.ok).toBe(true);
  });

  it('conserva tildes, comillas y emojis en las notas', () => {
    const d = datosEjemplo();
    d.movimientos[0].nota = 'Almuerzo con mamá 🍲 "rico"';
    const r = leerRespaldo(comoTexto(d));
    expect(r.ok && r.respaldo.datos.movimientos[0].nota).toBe('Almuerzo con mamá 🍲 "rico"');
  });
});

describe('respaldo: archivos que se deben rechazar', () => {
  it('texto que no es JSON', () => {
    const r = leerRespaldo('hola esto no es un respaldo');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/No se pudo leer/);
  });

  it('JSON de otra app o sin forma de respaldo', () => {
    for (const texto of ['{}', '[]', 'null', '42', '{"app":"otra","formato":1,"datos":{}}']) {
      const r = leerRespaldo(texto);
      expect(r.ok, texto).toBe(false);
    }
  });

  it('formato de una versión más nueva', () => {
    expect(errorAl((c) => (c.formato = 99))).toMatch(/versión más nueva/);
  });

  it('fecha de respaldo inválida', () => {
    expect(errorAl((c) => (c.exportadoEn = 'ayer'))).toMatch(/fecha de respaldo/);
  });

  it('montos con decimales, cero, negativos o texto', () => {
    for (const malo of [10.5, 0, -5, '100', null]) {
      expect(errorAl((c) => (c.datos.movimientos[0].monto = malo)), String(malo)).toMatch(/Movimiento 1: el monto/);
    }
  });

  it('saldo inicial con decimales', () => {
    expect(errorAl((c) => (c.datos.cuentas[0].saldoInicial = 1.5))).toMatch(/Cuenta 1 \(Nu\)/);
  });

  it('movimiento de una cuenta que no existe', () => {
    expect(errorAl((c) => (c.datos.movimientos[1].cuentaId = 'fantasma'))).toMatch(/Movimiento 2: pertenece a una cuenta/);
  });

  it('movimiento con una categoría que no existe', () => {
    expect(errorAl((c) => (c.datos.movimientos[0].categoriaId = 'cat-inventada'))).toMatch(/Movimiento 1: .*categoría/);
  });

  it('fecha imposible, tipo y origen inválidos', () => {
    expect(errorAl((c) => (c.datos.movimientos[0].fecha = '2026-02-30'))).toMatch(/Movimiento 1: la fecha/);
    expect(errorAl((c) => (c.datos.movimientos[0].tipo = 'transferencia'))).toMatch(/Movimiento 1: el tipo/);
    expect(errorAl((c) => (c.datos.movimientos[0].origen = 'robot'))).toMatch(/Movimiento 1: el origen/);
  });

  it('identificadores repetidos', () => {
    expect(errorAl((c) => (c.datos.cuentas[1].id = 'c1'))).toMatch(/repetidos/);
    expect(errorAl((c) => (c.datos.movimientos[1].id = 'm1'))).toMatch(/repetidos/);
  });

  it('listas que faltan o no son listas', () => {
    expect(errorAl((c) => delete c.datos.movimientos)).toMatch(/falta la lista de movimientos/);
    expect(errorAl((c) => (c.datos.cuentas = 'x'))).toMatch(/falta la lista de cuentas/);
  });

  it('cuenta sin nombre', () => {
    expect(errorAl((c) => (c.datos.cuentas[0].nombre = '  '))).toMatch(/Cuenta 1: falta el nombre/);
  });
});

describe('respaldo: seguridad al importar', () => {
  it('descarta campos desconocidos (no se cuelan datos extra)', () => {
    const crudo = JSON.parse(comoTexto(datosEjemplo()));
    crudo.datos.movimientos[0].campoExtra = 'x';
    crudo.datos.cuentas[0].__proto__ = { admin: true };
    const r = leerRespaldo(JSON.stringify(crudo));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.respaldo.datos.movimientos[0]).not.toHaveProperty('campoExtra');
      expect(Object.keys(r.respaldo.datos.cuentas[0]).sort()).toEqual(['creadaEn', 'id', 'nombre', 'saldoInicial']);
    }
  });
});

describe('resumirDatos', () => {
  it('cuenta y da el rango de fechas', () => {
    expect(resumirDatos(datosEjemplo())).toEqual({ cuentas: 2, movimientos: 2, desde: '2026-11-20', hasta: '2026-11-27' });
  });
  it('sin movimientos no hay fechas', () => {
    expect(resumirDatos({ cuentas: [], movimientos: [], categorias: [] })).toEqual({ cuentas: 0, movimientos: 0, desde: null, hasta: null });
  });
});

describe('nombreArchivoRespaldo', () => {
  it('lleva la fecha', () => {
    expect(nombreArchivoRespaldo('2026-11-27')).toBe('registradora-respaldo-2026-11-27.json');
  });
});

describe('estadoRespaldo (cuándo recordar)', () => {
  const DIA = 86_400_000;
  const ahora = Date.parse('2026-11-27T20:00:00Z');
  const mov = (hace: number) => ({ creadoEn: ahora - hace * DIA });

  it('nunca respaldaste: recuerda desde 3 movimientos, no antes', () => {
    expect(estadoRespaldo(null, [mov(1), mov(1)], ahora).pendiente).toBe(false);
    expect(estadoRespaldo(null, [mov(1), mov(1), mov(1)], ahora)).toEqual({ pendiente: true, dias: null, sinRespaldar: 3 });
  });

  it('respaldaste hace poco: no molesta', () => {
    expect(estadoRespaldo(ahora - 2 * DIA, [mov(1)], ahora).pendiente).toBe(false);
  });

  it(`pasaron ${DIAS_PARA_RECORDAR} días y hay movimientos nuevos: recuerda`, () => {
    const r = estadoRespaldo(ahora - 8 * DIA, [mov(1), mov(20)], ahora);
    expect(r).toEqual({ pendiente: true, dias: 8, sinRespaldar: 1 });
  });

  it('pasaron muchos días pero no hay nada nuevo: no molesta', () => {
    expect(estadoRespaldo(ahora - 30 * DIA, [mov(40)], ahora).pendiente).toBe(false);
  });

  it('reloj raro (respaldo "en el futuro"): no da días negativos', () => {
    expect(estadoRespaldo(ahora + DIA, [], ahora).dias).toBe(0);
  });
});
