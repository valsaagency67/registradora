import { describe, expect, it } from 'vitest';
import { CATEGORIAS_INICIALES } from './categorias';
import {
  ID_OTRAS,
  diasDelMes,
  gastoPorCategoria,
  maximoRedondo,
  nombreMes,
  nombreMesCorto,
  promedioDiario,
  saldoPorDia,
  serieMensual,
  soloMes,
  sumarMeses,
  totalPorDia,
  totalesDelMes,
  variacion,
} from './resumen';
import { saldoTotal } from './saldos';
import type { Cuenta, Movimiento } from './tipos';

let n = 0;
const mov = (tipo: Movimiento['tipo'], monto: number, fecha: string, categoriaId: string | null = null, cuentaId = 'c1'): Movimiento => ({
  id: `m${n++}`, tipo, monto, cuentaId, categoriaId, nota: '', fecha, creadoEn: n, origen: 'manual',
});
const cuentas: Cuenta[] = [{ id: 'c1', nombre: 'Nu', saldoInicial: 1_000_000, creadaEn: 1 }];

describe('meses', () => {
  it('sumarMeses cruza años en ambos sentidos', () => {
    expect(sumarMeses('2026-11', 1)).toBe('2026-12');
    expect(sumarMeses('2026-11', 2)).toBe('2027-01');
    expect(sumarMeses('2026-01', -1)).toBe('2025-12');
    expect(sumarMeses('2026-02', -5)).toBe('2025-09');
    expect(sumarMeses('2026-11', 0)).toBe('2026-11');
  });
  it('nombres', () => {
    expect(nombreMes('2026-11')).toBe('noviembre 2026');
    expect(nombreMesCorto('2026-03')).toBe('mar');
    expect(soloMes('2026-10')).toBe('octubre');
  });
});

describe('totalesDelMes', () => {
  const movs = [
    mov('ingreso', 2_000_000, '2026-11-05'),
    mov('gasto', 630_381, '2026-11-10'),
    mov('gasto', 100_000, '2026-11-30'),
    mov('gasto', 999, '2026-10-31'), // otro mes
    mov('ingreso', 5, '2026-12-01'), // otro mes
  ];
  it('suma solo el mes pedido', () => {
    expect(totalesDelMes(movs, '2026-11')).toEqual({ ingresos: 2_000_000, gastos: 730_381, ahorro: 1_269_619, movimientos: 3 });
  });
  it('el ahorro puede ser negativo', () => {
    expect(totalesDelMes([mov('gasto', 50, '2026-11-01')], '2026-11').ahorro).toBe(-50);
  });
  it('un mes vacío da ceros', () => {
    expect(totalesDelMes(movs, '2025-01')).toEqual({ ingresos: 0, gastos: 0, ahorro: 0, movimientos: 0 });
  });
});

describe('variacion', () => {
  it('porcentaje respecto al mes anterior', () => {
    expect(variacion(150, 100)).toBe(50);
    expect(variacion(75, 100)).toBe(-25);
    expect(variacion(100, 100)).toBe(0);
  });
  it('sin base de comparación no inventa un número', () => {
    expect(variacion(100, 0)).toBeNull();
  });
});

describe('gastoPorCategoria', () => {
  const movs = [
    mov('gasto', 300_000, '2026-11-02', 'cat-comida'),
    mov('gasto', 50_000, '2026-11-09', 'cat-comida'),
    mov('gasto', 600_000, '2026-11-03', 'cat-vivienda'),
    mov('gasto', 50_000, '2026-11-04'), // sin categoría
    mov('ingreso', 9_000_000, '2026-11-05', 'cat-clientes'), // los ingresos no cuentan
    mov('gasto', 777, '2026-10-05', 'cat-ocio'), // otro mes
  ];

  it('agrupa, ordena de mayor a menor y calcula la participación', () => {
    const filas = gastoPorCategoria(movs, '2026-11', CATEGORIAS_INICIALES);
    expect(filas.map((f) => [f.nombre, f.total])).toEqual([
      ['Vivienda', 600_000],
      ['Comida', 350_000],
      ['Sin categoría', 50_000],
    ]);
    expect(filas[0].participacion).toBeCloseTo(0.6, 5);
    expect(filas.reduce((s, f) => s + f.participacion, 0)).toBeCloseTo(1, 5);
    expect(filas[2].id).toBeNull();
  });

  it('sin gastos en el mes no hay filas', () => {
    expect(gastoPorCategoria(movs, '2026-09', CATEGORIAS_INICIALES)).toEqual([]);
    expect(gastoPorCategoria([mov('ingreso', 5, '2026-11-01')], '2026-11', CATEGORIAS_INICIALES)).toEqual([]);
  });

  it('con muchas categorías, las pequeñas se juntan en "Otras categorías"', () => {
    const ids = ['cat-comida', 'cat-transporte', 'cat-vivienda', 'cat-servicios', 'cat-software', 'cat-publicidad', 'cat-impuestos', 'cat-salud'];
    const muchas = ids.map((id, i) => mov('gasto', (i + 1) * 10_000, '2026-11-05', id)); // 10k..80k
    const filas = gastoPorCategoria(muchas, '2026-11', CATEGORIAS_INICIALES, 5);
    expect(filas).toHaveLength(5);
    const otras = filas[4];
    expect(otras.id).toBe(ID_OTRAS);
    // Las 4 mayores van sueltas (80,70,60,50); las otras 4 (40+30+20+10) se agrupan.
    expect(filas.slice(0, 4).map((f) => f.total)).toEqual([80_000, 70_000, 60_000, 50_000]);
    expect(otras.total).toBe(100_000);
    expect(filas.reduce((s, f) => s + f.total, 0)).toBe(360_000); // no se pierde ni se inventa plata
  });

  it('una categoría que ya no existe no rompe nada', () => {
    const filas = gastoPorCategoria([mov('gasto', 5, '2026-11-01', 'cat-borrada')], '2026-11', CATEGORIAS_INICIALES);
    expect(filas[0].nombre).toBe('Categoría eliminada');
  });

  it('a igual monto, el orden es estable (alfabético)', () => {
    const filas = gastoPorCategoria(
      [mov('gasto', 10, '2026-11-01', 'cat-salud'), mov('gasto', 10, '2026-11-01', 'cat-comida')],
      '2026-11',
      CATEGORIAS_INICIALES,
    );
    expect(filas.map((f) => f.nombre)).toEqual(['Comida', 'Salud']);
  });
});

describe('serieMensual', () => {
  it('devuelve 6 meses terminando en el pedido, con ceros donde no hay datos', () => {
    const s = serieMensual([mov('gasto', 100, '2026-11-02'), mov('ingreso', 500, '2026-09-10')], '2026-11');
    expect(s.map((p) => p.mes)).toEqual(['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
    expect(s[3]).toEqual({ mes: '2026-09', ingresos: 500, gastos: 0 });
    expect(s[5]).toEqual({ mes: '2026-11', ingresos: 0, gastos: 100 });
    expect(s[0]).toEqual({ mes: '2026-06', ingresos: 0, gastos: 0 });
  });
  it('cruza el cambio de año', () => {
    expect(serieMensual([], '2026-02').map((p) => p.mes)).toEqual(['2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02']);
  });
  it('ignora los movimientos fuera de la ventana', () => {
    const s = serieMensual([mov('gasto', 100, '2025-01-01'), mov('gasto', 100, '2027-01-01')], '2026-11');
    expect(s.every((p) => p.gastos === 0)).toBe(true);
  });
});

describe('saldoPorDia', () => {
  const hoy = '2026-11-27';
  it('el último día coincide con el saldo total de las cuentas', () => {
    const movs = [mov('ingreso', 2_000_000, '2026-11-05'), mov('gasto', 630_381, '2026-11-27'), mov('gasto', 100, '2026-01-01')];
    const serie = saldoPorDia(cuentas, movs, hoy);
    expect(serie).toHaveLength(30);
    expect(serie[29]).toEqual({ fecha: '2026-11-27', saldo: saldoTotal(cuentas, movs) });
  });

  it('cada día refleja sus movimientos; lo anterior a la ventana ya está en la base', () => {
    const movs = [
      mov('gasto', 100_000, '2026-01-01'), // muy anterior: entra en la base
      mov('ingreso', 50_000, '2026-11-10'),
      mov('gasto', 20_000, '2026-11-10'),
      mov('gasto', 5_000, '2026-11-20'),
    ];
    const porFecha = Object.fromEntries(saldoPorDia(cuentas, movs, hoy).map((p) => [p.fecha, p.saldo]));
    expect(porFecha['2026-10-29']).toBe(900_000); // primer día de la ventana
    expect(porFecha['2026-11-09']).toBe(900_000);
    expect(porFecha['2026-11-10']).toBe(930_000); // +50.000 −20.000
    expect(porFecha['2026-11-19']).toBe(930_000);
    expect(porFecha['2026-11-20']).toBe(925_000);
    expect(porFecha['2026-11-27']).toBe(925_000);
  });

  it('sin movimientos es una línea plana en el saldo inicial', () => {
    expect(new Set(saldoPorDia(cuentas, [], hoy).map((p) => p.saldo))).toEqual(new Set([1_000_000]));
  });

  it('ignora movimientos de cuentas que ya no existen', () => {
    const serie = saldoPorDia(cuentas, [mov('gasto', 999, '2026-11-20', null, 'fantasma')], hoy);
    expect(serie[29].saldo).toBe(1_000_000);
  });
});

describe('maximoRedondo', () => {
  it('sube al siguiente valor redondo sin pasarse mucho', () => {
    expect(maximoRedondo(1_234_567)).toBe(1_500_000);
    expect(maximoRedondo(2_000_000)).toBe(2_000_000);
    expect(maximoRedondo(2_500_000)).toBe(3_000_000);
    expect(maximoRedondo(2_000_001)).toBe(3_000_000);
    expect(maximoRedondo(3_000_001)).toBe(4_000_000);
    expect(maximoRedondo(350_000)).toBe(400_000);
    expect(maximoRedondo(45)).toBe(50);
    expect(maximoRedondo(1)).toBe(1);
  });
  it('con cero devuelve algo usable', () => {
    expect(maximoRedondo(0)).toBe(1);
  });
  it('nunca queda por debajo del dato, y el dato ocupa al menos 2/3 del eje', () => {
    for (const v of [1, 7, 45, 999, 90_000, 350_000, 1_234_567, 2_500_000, 7_800_000, 49_999_999, 123_456_789]) {
      const max = maximoRedondo(v);
      expect(max, String(v)).toBeGreaterThanOrEqual(v);
      expect(v / max, String(v)).toBeGreaterThanOrEqual(1 / 1.5 - 1e-9);
    }
  });
});

describe('categorías con contador y para ingresos', () => {
  const movs = [
    mov('gasto', 100, '2026-11-02', 'cat-comida'),
    mov('gasto', 50, '2026-11-09', 'cat-comida'),
    mov('gasto', 600, '2026-11-03', 'cat-vivienda'),
    mov('ingreso', 2_000, '2026-11-05', 'cat-clientes'),
    mov('ingreso', 500, '2026-11-06', 'cat-clientes'),
    mov('ingreso', 10, '2026-11-07'),
  ];
  it('cuenta los movimientos de cada categoría', () => {
    const filas = gastoPorCategoria(movs, '2026-11', CATEGORIAS_INICIALES);
    expect(filas.map((f) => [f.nombre, f.cantidad])).toEqual([['Vivienda', 1], ['Comida', 2]]);
  });
  it('también sirve para ingresos', () => {
    const filas = gastoPorCategoria(movs, '2026-11', CATEGORIAS_INICIALES, 7, 'ingreso');
    expect(filas.map((f) => [f.nombre, f.total, f.cantidad])).toEqual([['Clientes', 2500, 2], ['Sin categoría', 10, 1]]);
    expect(filas[0].participacion).toBeCloseTo(2500 / 2510, 5);
  });
  it('al agrupar las pequeñas suma también sus contadores', () => {
    const muchas = ['cat-comida', 'cat-transporte', 'cat-vivienda', 'cat-servicios', 'cat-software'].map((id, i) => mov('gasto', (i + 1) * 10, '2026-11-05', id));
    const filas = gastoPorCategoria(muchas, '2026-11', CATEGORIAS_INICIALES, 3);
    expect(filas).toHaveLength(3);
    expect(filas[2]).toMatchObject({ id: ID_OTRAS, total: 10 + 20 + 30, cantidad: 3 });
  });
});

describe('día a día dentro de un mes', () => {
  it('diasDelMes', () => {
    expect(diasDelMes('2026-11')).toBe(30);
    expect(diasDelMes('2026-12')).toBe(31);
    expect(diasDelMes('2026-02')).toBe(28);
    expect(diasDelMes('2028-02')).toBe(29);
  });
  it('totalPorDia: un punto por día, con ceros, solo del tipo y del mes pedidos', () => {
    const movs = [mov('gasto', 100, '2026-11-02'), mov('gasto', 50, '2026-11-02'), mov('gasto', 7, '2026-11-30'), mov('ingreso', 999, '2026-11-02'), mov('gasto', 1, '2026-10-31')];
    const dias = totalPorDia(movs, '2026-11');
    expect(dias).toHaveLength(30);
    expect(dias[0]).toEqual({ fecha: '2026-11-01', total: 0 });
    expect(dias[1]).toEqual({ fecha: '2026-11-02', total: 150 });
    expect(dias[29]).toEqual({ fecha: '2026-11-30', total: 7 });
    expect(dias.reduce((s, d) => s + d.total, 0)).toBe(157);
    expect(totalPorDia(movs, '2026-11', 'ingreso')[1].total).toBe(999);
  });
  it('promedioDiario cuenta solo los días que ya pasaron', () => {
    const dias = totalPorDia([mov('gasto', 300, '2026-11-02')], '2026-11');
    expect(promedioDiario(dias, '2026-11-10')).toBe(30); // 300 / 10 días
    expect(promedioDiario(dias, '2026-12-05')).toBe(10); // mes ya terminado: 300 / 30
    expect(promedioDiario(dias, '2026-10-31')).toBe(0); // el mes aún no empieza
  });
});
