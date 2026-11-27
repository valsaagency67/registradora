import { describe, expect, it } from 'vitest';
import { CATEGORIAS_INICIALES } from './categorias';
import { interpretar, type ContextoCaptura, type MovimientoDicho } from './captura';

// "Hoy" es viernes 27 de noviembre de 2026.
const ctx: ContextoCaptura = {
  hoy: '2026-11-27',
  cuentas: [
    { id: 'nu', nombre: 'Nu' },
    { id: 'nequi', nombre: 'Nequi' },
    { id: 'efectivo', nombre: 'Efectivo' },
    { id: 'banco', nombre: 'Bancolombia Ahorros' },
  ],
  categorias: CATEGORIAS_INICIALES,
  historial: [],
};

/** Interpreta y devuelve solo los movimientos (falla si era un comando). */
function dicho(texto: string, c: ContextoCaptura = ctx): MovimientoDicho[] {
  const r = interpretar(texto, c);
  if (r.tipo !== 'movimientos') throw new Error(`"${texto}" dio un comando: ${r.tipo}`);
  return r.movimientos;
}
const resumen = (texto: string) => dicho(texto).map((m) => [m.tipo, m.monto, m.nota, m.categoriaId, m.fecha, m.cuentaId]);

describe('las frases del usuario', () => {
  it('"se me fueron 30 mil en almuerzo"', () => {
    expect(resumen('se me fueron 30 mil en almuerzo')).toEqual([['gasto', 30000, 'Almuerzo', 'cat-comida', '2026-11-27', null]]);
  });
  it('"me llegó 50 mil de un cliente"', () => {
    expect(resumen('me llegó 50 mil de un cliente')).toEqual([['ingreso', 50000, 'Cliente', 'cat-clientes', '2026-11-27', null]]);
  });
  it('"me ingresó 2 palos"', () => {
    expect(resumen('me ingresó 2 palos')).toEqual([['ingreso', 2_000_000, '', null, '2026-11-27', null]]);
  });
  it('"uber 18k"', () => {
    expect(resumen('uber 18k')).toEqual([['gasto', 18000, 'Uber', 'cat-transporte', '2026-11-27', null]]);
  });
  it('"almuerzo 15 mil y bus 3 mil"', () => {
    expect(resumen('almuerzo 15 mil y bus 3 mil')).toEqual([
      ['gasto', 15000, 'Almuerzo', 'cat-comida', '2026-11-27', null],
      ['gasto', 3000, 'Bus', 'cat-transporte', '2026-11-27', null],
    ]);
  });
  it('"10 lucas" y "20 lucas" son 10.000 y 20.000; "un palo" es un millón', () => {
    expect(dicho('gasté 10 lucas en mercado')[0].monto).toBe(10000);
    expect(dicho('gasté 20 lucas en mercado')[0].monto).toBe(20000);
    expect(dicho('me entró un palo')[0].monto).toBe(1_000_000);
    expect(dicho('me entraron 2 palos')[0].monto).toBe(2_000_000);
    expect(dicho('gasté una luca en un tinto')[0].monto).toBe(1000);
  });
});

describe('dinero en dígitos', () => {
  const monto = (t: string) => dicho(t)[0]?.monto;
  it('con separadores y símbolo', () => {
    expect(monto('gasté 30.000 en almuerzo')).toBe(30000);
    expect(monto('gasté $30.000 en almuerzo')).toBe(30000);
    expect(monto('gasté $ 30.000 en almuerzo')).toBe(30000);
    expect(monto('gasté 30000 pesos en almuerzo')).toBe(30000);
    expect(monto('gasté 30,000 en almuerzo')).toBe(30000);
  });
  it('miles, millones, k y m', () => {
    expect(monto('gasté 30 mil')).toBe(30000);
    expect(monto('gasté 2 millones')).toBe(2_000_000);
    expect(monto('gasté 2,5 millones')).toBe(2_500_000);
    expect(monto('gasté 18k')).toBe(18000);
    expect(monto('gasté 2,5k')).toBe(2500);
    expect(monto('gasté 1,2m')).toBe(1_200_000);
  });
  it('combinados: "5 mil 500", "2 millones 500 mil", "dos millones 500"', () => {
    expect(monto('gasté 5 mil 500')).toBe(5500);
    expect(monto('gasté 2 millones 500 mil')).toBe(2_500_000);
    expect(monto('gasté 2 millones 500')).toBe(2_500_000);
  });
  it('los miles que el dictado separa con espacio: "30 000"', () => {
    expect(monto('gasté 30 000 en almuerzo')).toBe(30000);
  });
  it('un número suelto pequeño NO es plata', () => {
    expect(dicho('almuerzo con 3 amigos')).toEqual([]);
    expect(dicho('gasté 15 mil en almuerzo con 3 amigos')[0].monto).toBe(15000);
    expect(dicho('gasté 15 mil 3 personas')[0].monto).toBe(15000);
  });
});

describe('dinero en palabras (lo que transcribe el dictado)', () => {
  const monto = (t: string) => dicho(t)[0]?.monto;
  it('miles', () => {
    expect(monto('gasté treinta mil en almuerzo')).toBe(30000);
    expect(monto('gasté quince mil')).toBe(15000);
    expect(monto('gasté mil quinientos')).toBe(1500);
    expect(monto('gasté dos mil quinientos')).toBe(2500);
    expect(monto('gasté veintiocho mil')).toBe(28000);
    expect(monto('gasté treinta y cinco mil')).toBe(35000);
    expect(monto('gasté ciento cincuenta mil')).toBe(150000);
    expect(monto('gasté cien mil')).toBe(100000);
    expect(monto('gasté doscientos mil')).toBe(200000);
    expect(monto('gasté mil')).toBe(1000);
  });
  it('millones', () => {
    expect(monto('me llegaron dos millones')).toBe(2_000_000);
    expect(monto('me llegaron un millón')).toBe(1_000_000);
    expect(monto('me llegaron dos millones quinientos mil')).toBe(2_500_000);
    expect(monto('me llegaron un millón y medio')).toBe(1_500_000);
    expect(monto('me llegaron dos millones y medio')).toBe(2_500_000);
    expect(monto('me llegaron tres millones doscientos mil')).toBe(3_200_000);
  });
  it('jerga en palabras', () => {
    expect(monto('gasté veinte lucas')).toBe(20000);
    expect(monto('me llegaron dos palos')).toBe(2_000_000);
  });
  it('"pesos" convierte una cifra pequeña en plata', () => {
    expect(monto('compré un chicle por cien pesos')).toBe(100);
  });
  it('palabras sueltas que no son plata se ignoran', () => {
    expect(dicho('fui con dos amigos')).toEqual([]);
    expect(dicho('un cliente me escribió')).toEqual([]);
  });
});

describe('tipo: se fue o llegó', () => {
  const tipo = (t: string) => dicho(t)[0].tipo;
  it('gastos', () => {
    for (const t of ['gasté 5 mil', 'se me fueron 5 mil', 'se me fue 5 mil', 'pagué 5 mil', 'compré algo por 5 mil', 'me cobraron 5 mil', 'me descontaron 5 mil', 'saqué 50 mil del cajero']) {
      expect(tipo(t), t).toBe('gasto');
    }
  });
  it('ingresos', () => {
    for (const t of ['me llegó 5 mil', 'me llegaron 5 mil', 'me ingresó 5 mil', 'me ingresaron 5 mil', 'me entraron 5 mil', 'me pagaron 5 mil', 'me pagó el cliente 5 mil', 'recibí 5 mil', 'me consignaron 5 mil', 'me transfirieron 5 mil', 'cobré 5 mil', 'gané 5 mil']) {
      expect(tipo(t), t).toBe('ingreso');
    }
  });
  it('"pagué" es gasto pero "me pagaron" es ingreso', () => {
    expect(tipo('pagué 80 mil de la luz')).toBe('gasto');
    expect(tipo('me pagaron 80 mil')).toBe('ingreso');
  });
  it('sin verbo es gasto (lo más común)', () => {
    expect(tipo('uber 18k')).toBe('gasto');
  });
  it('sin verbo hereda el tipo del movimiento anterior', () => {
    expect(dicho('me llegaron 50 mil y 20 mil').map((m) => m.tipo)).toEqual(['ingreso', 'ingreso']);
    expect(dicho('me llegaron 50 mil y gasté 20 mil').map((m) => m.tipo)).toEqual(['ingreso', 'gasto']);
  });
});

describe('varios movimientos en una frase', () => {
  it('separados por "y", coma o "luego"', () => {
    expect(dicho('uber 18k, almuerzo 15 mil y tinto 3 mil').map((m) => [m.nota, m.monto])).toEqual([['Uber', 18000], ['Almuerzo', 15000], ['Tinto', 3000]]);
    expect(dicho('almuerzo 15 mil luego bus 3 mil').map((m) => m.monto)).toEqual([15000, 3000]);
    expect(dicho('gasté 20 mil en mercado y después 5 mil en bus').map((m) => [m.nota, m.monto])).toEqual([['Mercado', 20000], ['Bus', 5000]]);
  });
  it('el monto antes de la descripción: "15 mil almuerzo 3 mil bus"', () => {
    expect(dicho('15 mil almuerzo 3 mil bus').map((m) => [m.nota, m.monto])).toEqual([['Almuerzo', 15000], ['Bus', 3000]]);
  });
  it('una "y" dentro de la descripción no parte el movimiento', () => {
    expect(dicho('gasté 20 mil en pan y leche')).toHaveLength(1);
    expect(dicho('gasté 20 mil en pan y leche')[0].nota).toBe('Pan y leche');
    expect(dicho('gasté treinta y cinco mil en almuerzo')).toHaveLength(1);
  });
  it('entra y sale en la misma frase', () => {
    expect(dicho('me llegaron 2 palos de un cliente y se me fueron 200 mil en arriendo').map((m) => [m.tipo, m.monto, m.categoriaId])).toEqual([
      ['ingreso', 2_000_000, 'cat-clientes'],
      ['gasto', 200_000, 'cat-vivienda'],
    ]);
  });
  it('cada trozo conserva su cuenta y su fecha', () => {
    const r = dicho('ayer gasté 20 mil con Nequi y hoy 5 mil en efectivo');
    expect(r.map((m) => [m.monto, m.fecha, m.cuentaId])).toEqual([[20000, '2026-11-26', 'nequi'], [5000, '2026-11-27', 'efectivo']]);
  });
});

describe('fechas dichas', () => {
  const fecha = (t: string) => dicho(t)[0].fecha;
  it('hoy, ayer y anteayer', () => {
    expect(fecha('gasté 5 mil hoy')).toBe('2026-11-27');
    expect(fecha('gasté 5 mil ayer')).toBe('2026-11-26');
    expect(fecha('ayer gasté 5 mil')).toBe('2026-11-26');
    expect(fecha('gasté 5 mil anteayer')).toBe('2026-11-25');
    expect(fecha('gasté 5 mil antier')).toBe('2026-11-25');
    expect(fecha('gasté 5 mil antes de ayer')).toBe('2026-11-25');
  });
  it('hace N días o semanas', () => {
    expect(fecha('gasté 5 mil hace 3 días')).toBe('2026-11-24');
    expect(fecha('gasté 5 mil hace dos semanas')).toBe('2026-11-13');
  });
  it('días de la semana (hoy es viernes)', () => {
    expect(fecha('gasté 5 mil el lunes')).toBe('2026-11-23');
    expect(fecha('gasté 5 mil el sábado')).toBe('2026-11-21');
    expect(fecha('gasté 5 mil el viernes')).toBe('2026-11-27');
    expect(fecha('gasté 5 mil el viernes pasado')).toBe('2026-11-20');
  });
  it('"el 5 de noviembre" y con año; sin año y en el futuro es del año pasado', () => {
    expect(fecha('gasté 5 mil el 5 de noviembre')).toBe('2026-11-05');
    expect(fecha('gasté 5 mil el 5 de noviembre de 2025')).toBe('2025-11-05');
    expect(fecha('gasté 5 mil el 15 de diciembre')).toBe('2025-12-15');
  });
  it('el año de una fecha no se confunde con un monto', () => {
    const r = dicho('gasté 5 mil el 5 de noviembre de 2025');
    expect(r).toHaveLength(1);
    expect(r[0].monto).toBe(5000);
  });
  it('las palabras de la fecha no quedan en la nota', () => {
    expect(dicho('gasté 20 mil en mercado ayer')[0].nota).toBe('Mercado');
    expect(dicho('el lunes gasté 20 mil en mercado')[0].nota).toBe('Mercado');
  });
  it('sin fecha dicha, es hoy', () => {
    expect(fecha('uber 18k')).toBe('2026-11-27');
  });
});

describe('cuentas', () => {
  const cuenta = (t: string) => dicho(t)[0].cuentaId;
  it('reconoce la cuenta nombrada', () => {
    expect(cuenta('gasté 20 mil con Nequi')).toBe('nequi');
    expect(cuenta('me llegaron 50 mil a Nu')).toBe('nu');
    expect(cuenta('pagué 10 mil en efectivo')).toBe('efectivo');
    expect(cuenta('se me fueron 15 mil de Nequi')).toBe('nequi');
  });
  it('con nombres de varias palabras', () => {
    expect(cuenta('gasté 20 mil con Bancolombia Ahorros')).toBe('banco');
  });
  it('sin mencionar cuenta, queda sin decidir', () => {
    expect(cuenta('gasté 20 mil')).toBeNull();
  });
  it('el nombre de la cuenta no queda en la nota', () => {
    expect(dicho('gasté 20 mil en mercado con Nequi')[0].nota).toBe('Mercado');
  });
});

describe('descripción y categoría', () => {
  it('quita verbos y relleno, conserva lo importante', () => {
    expect(dicho('se me fueron 200 mil en el arriendo')[0].nota).toBe('Arriendo');
    expect(dicho('pagué 80 mil de la luz')[0].nota).toBe('Luz');
    expect(dicho('compré unos zapatos por 150 mil')[0].nota).toBe('Zapatos');
  });
  it('categorías por palabras', () => {
    const cat = (t: string) => dicho(t)[0].categoriaId;
    expect(cat('se me fueron 30 mil en almuerzo')).toBe('cat-comida');
    expect(cat('gasté 20 mil en mercado')).toBe('cat-comida');
    expect(cat('taxi 12 mil')).toBe('cat-transporte');
    expect(cat('pagué 80 mil de la luz')).toBe('cat-servicios');
    expect(cat('gasté 50 mil en gasolina')).toBe('cat-transporte');
    expect(cat('netflix 30 mil')).toBe('cat-ocio');
  });
  it('sin descripción, sin categoría', () => {
    const r = dicho('gasté 20 mil')[0];
    expect(r.nota).toBe('');
    expect(r.categoriaId).toBeNull();
  });
  it('aprende de tu historial', () => {
    const c: ContextoCaptura = { ...ctx, historial: [{ id: '1', tipo: 'gasto', monto: 1, cuentaId: 'nu', categoriaId: 'cat-salud', nota: 'Rebusque', fecha: '2026-11-01', creadoEn: 1, origen: 'manual' }] };
    expect(dicho('gasté 20 mil en rebusque', c)[0].categoriaId).toBe('cat-salud');
  });
  it('conserva tildes y mayúsculas como las dijo', () => {
    expect(dicho('gasté 20 mil en Droguería')[0].nota).toBe('Droguería');
  });
});

describe('comando: borrar el último', () => {
  it('varias formas de pedirlo', () => {
    for (const t of ['borra el último', 'Borra el último movimiento', 'elimina el último gasto', 'quita el último', 'deshaz', 'deshacer', 'por favor borra el último']) {
      expect(interpretar(t, ctx), t).toEqual({ tipo: 'borrar-ultimo' });
    }
  });
  it('una frase de gasto que dice "último" no es un comando', () => {
    expect(interpretar('gasté 5 mil en el último taxi', ctx).tipo).toBe('movimientos');
  });
});

describe('texto que no es plata', () => {
  it('no inventa movimientos', () => {
    for (const t of ['', '   ', 'hola', 'qué hay de nuevo', '¿cuánto tengo?', '5']) {
      expect(dicho(t), t).toEqual([]);
    }
  });
  it('un texto larguísimo no se cuelga', () => {
    const largo = 'gasté 5 mil en pan '.repeat(500);
    expect(dicho(largo)).toHaveLength(500);
  });
});

describe('mezclas realistas del dictado', () => {
  it('todo junto', () => {
    expect(resumen('Ayer se me fueron 45.000 en el mercado con Nequi, y me llegaron 2 millones de un cliente hoy')).toEqual([
      ['gasto', 45000, 'Mercado', 'cat-comida', '2026-11-26', 'nequi'],
      ['ingreso', 2_000_000, 'Cliente', 'cat-clientes', '2026-11-27', null],
    ]);
  });
  it('sin puntuación, como a veces lo deja el dictado', () => {
    expect(dicho('almuerzo quince mil bus tres mil tinto mil quinientos').map((m) => [m.nota, m.monto])).toEqual([['Almuerzo', 15000], ['Bus', 3000], ['Tinto', 1500]]);
  });
});

describe('robustez: frases al azar nunca rompen nada', () => {
  // Generador pseudoaleatorio con semilla fija (la prueba siempre es la misma).
  function azar(semilla: number) {
    let s = semilla;
    return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  }
  const VOCAB = [
    'gasté', 'me', 'llegó', 'se', 'fueron', 'pagué', 'mil', 'millones', 'millón', 'lucas', 'palo', 'palos', 'treinta', 'y', 'cinco',
    'cien', 'ciento', 'quinientos', 'dos', 'un', 'una', '30.000', '18k', '2,5', '500', '5', '$', 'pesos', 'en', 'de', 'con', 'Nequi',
    'Nu', 'almuerzo', 'bus', 'cliente', 'ayer', 'hoy', 'el', 'lunes', 'hace', 'días', '5', 'noviembre', '2025', ',', '.', 'luego',
    'medio', 'borra', 'último', '¿', '?', '000', '1.5', '0', '99999999999999', '1e9', 'NaN', '😀', 'ñandú',
  ];

  it('20.000 frases aleatorias: sin errores, montos enteros y positivos, fechas válidas', () => {
    const r = azar(12345);
    for (let n = 0; n < 20000; n++) {
      const largo = 1 + Math.floor(r() * 14);
      const frase = Array.from({ length: largo }, () => VOCAB[Math.floor(r() * VOCAB.length)]).join(' ');
      const res = interpretar(frase, ctx);
      if (res.tipo !== 'movimientos') continue;
      for (const m of res.movimientos) {
        if (!Number.isSafeInteger(m.monto) || m.monto <= 0 || m.monto >= 1e12) throw new Error(`Monto inválido ${m.monto} en: "${frase}"`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(m.fecha)) throw new Error(`Fecha inválida ${m.fecha} en: "${frase}"`);
        if (m.fecha > ctx.hoy) throw new Error(`Fecha futura ${m.fecha} en: "${frase}"`);
      }
    }
  });

  it('cada monto de la frase produce un movimiento (ninguno se pierde ni se duplica)', () => {
    const r = azar(777);
    for (let n = 0; n < 2000; n++) {
      const cuantos = 1 + Math.floor(r() * 5);
      const montos = Array.from({ length: cuantos }, () => (1 + Math.floor(r() * 900)) * 1000);
      const frase = montos.map((m) => `gasté ${m / 1000} mil en cosa${Math.floor(r() * 9)}`).join(r() < 0.5 ? ' y ' : ', ');
      expect(dicho(frase).map((m) => m.monto), frase).toEqual(montos);
    }
  });
});

describe('más formas de decirlo', () => {
  it('lo que suelen dejar los dictados', () => {
    expect(resumen('me entraron cincuenta mil pesos de un cliente')[0]).toEqual(['ingreso', 50000, 'Cliente', 'cat-clientes', '2026-11-27', null]);
    expect(dicho('gasté cuarenta y cinco mil quinientos')[0].monto).toBe(45500);
    expect(dicho('se me fueron 30.000 pesos en almuerzo')[0]).toMatchObject({ monto: 30000, nota: 'Almuerzo' });
    expect(dicho('Gasté ochenta mil pesos en el supermercado')[0]).toMatchObject({ monto: 80000, nota: 'Supermercado', categoriaId: 'cat-comida' });
  });
  it('mayúsculas, tildes y espacios de más', () => {
    expect(dicho('  GASTÉ   30   MIL   EN   ALMUERZO  ')[0]).toMatchObject({ monto: 30000, tipo: 'gasto' });
  });
});

describe('frases guardadas por un Atajo (con la fecha al inicio)', () => {
  it('la fecha ISO al comienzo fija el día y no queda en la nota', () => {
    const r = dicho('2026-11-24 gasté 30 mil en almuerzo con Nequi');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ fecha: '2026-11-24', monto: 30000, nota: 'Almuerzo', cuentaId: 'nequi', tipo: 'gasto' });
  });
  it('varias frases, cada una con su fecha', () => {
    const r = dicho('2026-11-20 gasté 10 mil en tinto\n2026-11-22 me llegaron 2 palos de un cliente');
    expect(r.map((m) => [m.fecha, m.tipo, m.monto])).toEqual([['2026-11-20', 'gasto', 10000], ['2026-11-22', 'ingreso', 2000000]]);
  });
  it('una fecha ISO en el futuro o inválida se ignora (queda hoy)', () => {
    expect(dicho('2030-01-01 gasté 5 mil')[0].fecha).toBe('2026-11-27');
    expect(dicho('2026-02-30 gasté 5 mil')[0].fecha).toBe('2026-11-27');
  });
  it('el año de la fecha ISO no se confunde con un monto', () => {
    expect(dicho('2026-11-24 gasté 5 mil')).toHaveLength(1);
  });
});
