import { describe, expect, it } from 'vitest';
import { CATEGORIAS_INICIALES } from './categorias';
import {
  detectarColumnas,
  detectarOrdenFecha,
  efectoNeto,
  filasDesdeTabla,
  filasDesdeTexto,
  huella,
  leerFecha,
  leerMonto,
  mapeoCompleto,
  normalizarDescripcion,
  prepararFilas,
  sugerirCategoria,
  tieneEncabezado,
  totalesSeleccion,
  type FilaCruda,
  type Mapeo,
} from './importar';
import { leerCSV } from './lectorCsv';
import type { Movimiento } from './tipos';

const HOY = '2026-11-27';

describe('leerFecha', () => {
  it('formatos comunes en bancos colombianos', () => {
    expect(leerFecha('2026-11-27')).toBe('2026-11-27');
    expect(leerFecha('27/11/2026')).toBe('2026-11-27');
    expect(leerFecha('27-11-2026')).toBe('2026-11-27');
    expect(leerFecha('27.11.2026')).toBe('2026-11-27');
    expect(leerFecha('27/11/26')).toBe('2026-11-27');
    expect(leerFecha('20261127')).toBe('2026-11-27');
    expect(leerFecha('2026/11/27')).toBe('2026-11-27');
    expect(leerFecha('5/1/2026')).toBe('2026-01-05'); // día primero
  });
  it('con meses en palabras, con o sin tildes y con "de"', () => {
    expect(leerFecha('27 nov 2026')).toBe('2026-11-27');
    expect(leerFecha('27 de noviembre de 2026')).toBe('2026-11-27');
    expect(leerFecha('3 sept 2026')).toBe('2026-09-03');
    expect(leerFecha('3 Sep. 2026')).toBe('2026-09-03');
    expect(leerFecha('15 de Diciembre 2025')).toBe('2025-12-15');
  });
  it('ignora la hora', () => {
    expect(leerFecha('27/11/2026 14:03:22')).toBe('2026-11-27');
    expect(leerFecha('2026-11-27T14:03:22Z')).toBe('2026-11-27');
  });
  it('orden mes-día cuando el archivo es de ese estilo', () => {
    expect(leerFecha('11/27/2026', 'mda')).toBe('2026-11-27');
  });
  it('rechaza lo que no es una fecha o no existe', () => {
    for (const t of ['', 'hola', '31/02/2026', '2026-13-01', '99/99/9999', '27 foo 2026', 'Saldo', '1.234']) {
      expect(leerFecha(t), t).toBeNull();
    }
  });
});

describe('detectarOrdenFecha', () => {
  it('día primero por defecto (Colombia)', () => {
    expect(detectarOrdenFecha(['05/06/2026', '07/08/2026'])).toBe('dma');
  });
  it('si el primer número pasa de 12, es el día', () => {
    expect(detectarOrdenFecha(['05/06/2026', '27/11/2026'])).toBe('dma');
  });
  it('si el segundo número pasa de 12, el mes va primero', () => {
    expect(detectarOrdenFecha(['11/27/2026', '12/05/2026'])).toBe('mda');
  });
});

describe('leerMonto', () => {
  it('formato colombiano', () => {
    expect(leerMonto('$ 1.234.567')).toBe(1234567);
    expect(leerMonto('1.234.567,89')).toBe(1234568);
    expect(leerMonto('50.000')).toBe(50000);
    expect(leerMonto('$50.000,00')).toBe(50000);
    expect(leerMonto('COP 50000')).toBe(50000);
    expect(leerMonto('1.500')).toBe(1500);
  });
  it('formato gringo', () => {
    expect(leerMonto('1,234,567.89')).toBe(1234568);
    expect(leerMonto('1,500')).toBe(1500);
    expect(leerMonto('12.50')).toBe(13);
  });
  it('negativos de todas las formas', () => {
    expect(leerMonto('-50.000')).toBe(-50000);
    expect(leerMonto('−50.000')).toBe(-50000); // signo menos tipográfico
    expect(leerMonto('(50.000)')).toBe(-50000);
    expect(leerMonto('50.000-')).toBe(-50000);
    expect(leerMonto('-$ 50.000')).toBe(-50000);
    expect(leerMonto('+50.000')).toBe(50000);
  });
  it('sin separadores y con decimales sueltos', () => {
    expect(leerMonto('18000')).toBe(18000);
    expect(leerMonto('12,5')).toBe(13);
    expect(leerMonto('0,5')).toBe(1);
    expect(leerMonto('0')).toBe(0);
  });
  it('lo que no es un monto da null', () => {
    for (const t of ['', '   ', 'abc', '12abc', 'N/A', '1.2.3x', '--5', '$']) {
      expect(leerMonto(t), t).toBeNull();
    }
  });
  it('nunca devuelve -0', () => {
    expect(Object.is(leerMonto('-0'), -0)).toBe(false);
  });
});

describe('detectarColumnas', () => {
  it('estilo "Fecha;Descripción;Valor;Saldo"', () => {
    expect(detectarColumnas(['Fecha', 'Descripción', 'Valor', 'Saldo'])).toEqual({ fecha: 0, descripcion: 1, valor: 2, debito: null, credito: null });
  });
  it('el saldo no se confunde con el valor', () => {
    expect(detectarColumnas(['Fecha', 'Detalle', 'Saldo', 'Monto']).valor).toBe(3);
  });
  it('dos columnas: débito y crédito', () => {
    expect(detectarColumnas(['Fecha', 'Concepto', 'Débito', 'Crédito', 'Saldo'])).toEqual({ fecha: 0, descripcion: 1, valor: null, debito: 2, credito: 3 });
    expect(detectarColumnas(['Fecha', 'Descripcion', 'Cargos', 'Abonos'])).toMatchObject({ debito: 2, credito: 3 });
  });
  it('encabezados en inglés', () => {
    expect(detectarColumnas(['Date', 'Description', 'Amount'])).toMatchObject({ fecha: 0, descripcion: 1, valor: 2 });
  });
  it('prefiere "Fecha" a "Fecha valor"', () => {
    expect(detectarColumnas(['Fecha valor', 'Fecha', 'Detalle', 'Valor']).fecha).toBe(1);
  });
  it('no inventa columnas que no existen', () => {
    const m = detectarColumnas(['A', 'B', 'C']);
    expect(m).toEqual({ fecha: null, descripcion: null, valor: null, debito: null, credito: null });
    expect(mapeoCompleto(m)).toBe(false);
  });
});

describe('mapeoCompleto y tieneEncabezado', () => {
  it('completo con valor, o con débito y crédito', () => {
    expect(mapeoCompleto({ fecha: 0, descripcion: 1, valor: 2, debito: null, credito: null })).toBe(true);
    expect(mapeoCompleto({ fecha: 0, descripcion: 1, valor: null, debito: 2, credito: 3 })).toBe(true);
    expect(mapeoCompleto({ fecha: 0, descripcion: 1, valor: null, debito: 2, credito: null })).toBe(true); // columna única de gastos
    expect(mapeoCompleto({ fecha: 0, descripcion: 1, valor: null, debito: null, credito: null })).toBe(false);
    expect(mapeoCompleto({ fecha: null, descripcion: 1, valor: 2, debito: null, credito: null })).toBe(false);
  });
  it('detecta si la primera fila son títulos', () => {
    expect(tieneEncabezado([['Fecha', 'Descripción', 'Valor'], ['27/11/2026', 'Rappi', '-18.000']])).toBe(true);
    expect(tieneEncabezado([['27/11/2026', 'Rappi', '-18.000'], ['28/11/2026', 'Uber', '-9.000']])).toBe(false);
    expect(tieneEncabezado([])).toBe(false);
  });
});

describe('filasDesdeTabla', () => {
  const mapeo: Mapeo = { fecha: 0, descripcion: 1, valor: 2, debito: null, credito: null };
  const base = { mapeo, positivosSonGastos: false, hoy: HOY, desdeFila: 1 };

  it('un archivo típico: negativos son gastos, positivos ingresos', () => {
    const tabla = leerCSV('Fecha;Descripción;Valor;Saldo\n27/11/2026;RAPPI*COL123;-18.000;982.000\n26/11/2026;ABONO NEGOCIO;120.000;1.000.000\n');
    const { filas, omitidas } = filasDesdeTabla(tabla, base);
    expect(filas).toEqual([
      { fecha: '2026-11-27', descripcion: 'RAPPI*COL123', monto: 18000, tipo: 'gasto' },
      { fecha: '2026-11-26', descripcion: 'ABONO NEGOCIO', monto: 120000, tipo: 'ingreso' },
    ]);
    expect(omitidas).toEqual([]);
  });

  it('positivos como gastos (extractos de tarjeta de crédito)', () => {
    const tabla = leerCSV('Fecha;Detalle;Valor\n27/11/2026;COMPRA;50.000\n20/11/2026;PAGO RECIBIDO;-200.000');
    const { filas } = filasDesdeTabla(tabla, { ...base, positivosSonGastos: true });
    expect(filas.map((f) => [f.tipo, f.monto])).toEqual([['gasto', 50000], ['ingreso', 200000]]);
  });

  it('dos columnas: débito y crédito', () => {
    const m: Mapeo = { fecha: 0, descripcion: 1, valor: null, debito: 2, credito: 3 };
    const tabla = leerCSV('Fecha,Concepto,Débito,Crédito\n2026-11-27,Uber,9000,\n2026-11-26,Transferencia,,250000\n2026-11-25,Raro,100,100');
    const { filas, omitidas } = filasDesdeTabla(tabla, { ...base, mapeo: m });
    expect(filas.map((f) => [f.descripcion, f.tipo, f.monto])).toEqual([['Uber', 'gasto', 9000], ['Transferencia', 'ingreso', 250000]]);
    expect(omitidas).toEqual([{ linea: 4, motivo: 'trae débito y crédito a la vez' }]);
  });

  it('omite (y cuenta) pie de página, filas sin fecha o sin monto, y fechas futuras', () => {
    const tabla = leerCSV('Fecha;Descripción;Valor\n27/11/2026;Ok;-1.000\nTOTAL;;-1.000\n26/11/2026;Sin valor;\n28/12/2026;Futura;-5.000\n25/11/2026;Cero;0');
    const { filas, omitidas } = filasDesdeTabla(tabla, base);
    expect(filas).toHaveLength(1);
    expect(omitidas.map((o) => [o.linea, o.motivo])).toEqual([
      [3, 'no tiene una fecha válida'],
      [4, 'no tiene un monto válido'],
      [5, 'tiene una fecha futura'],
      [6, 'no tiene un monto válido'],
    ]);
  });

  it('descripción vacía no rompe', () => {
    const tabla = leerCSV('Fecha;Descripción;Valor\n27/11/2026;;-1.000');
    expect(filasDesdeTabla(tabla, base).filas[0].descripcion).toBe('(sin descripción)');
  });

  it('colapsa espacios raros en la descripción', () => {
    const tabla = leerCSV('Fecha;Descripción;Valor\n27/11/2026;  PAGO    PSE   NETFLIX  ;-30.000');
    expect(filasDesdeTabla(tabla, base).filas[0].descripcion).toBe('PAGO PSE NETFLIX');
  });

  it('sin columna de fecha no importa nada', () => {
    expect(filasDesdeTabla([['a']], { ...base, mapeo: { ...mapeo, fecha: null } }).filas).toEqual([]);
  });

  it('archivo con fechas mes/día (estilo gringo)', () => {
    const tabla = leerCSV('Date,Description,Amount\n11/25/2026,Spotify,-16000\n11/26/2026,Uber,-9000');
    const { filas } = filasDesdeTabla(tabla, base);
    expect(filas.map((f) => f.fecha)).toEqual(['2026-11-25', '2026-11-26']);
  });
});

describe('filasDesdeTexto (SMS, notificaciones, extractos pegados)', () => {
  it('un SMS de compra', () => {
    const { filas } = filasDesdeTexto('Bancolombia: Compraste $50.000 en RAPPI con tu T.Deb *1234 el 27/11/2026 a las 14:03.', HOY);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ fecha: '2026-11-27', monto: 50000, tipo: 'gasto', incierto: false });
    expect(filas[0].descripcion).toContain('RAPPI');
  });

  it('una notificación de dinero recibido, sin fecha → hoy', () => {
    const { filas } = filasDesdeTexto('Nequi: Recibiste $120.000 de JUAN PEREZ.', HOY);
    expect(filas[0]).toMatchObject({ fecha: HOY, monto: 120000, tipo: 'ingreso', incierto: false });
  });

  it('varios mensajes separados por línea en blanco', () => {
    const { filas } = filasDesdeTexto('Compraste $18.000 en Uber\n\nRecibiste $200.000 de Ana\n\nSolo texto sin monto', HOY);
    expect(filas.map((f) => [f.tipo, f.monto])).toEqual([['gasto', 18000], ['ingreso', 200000]]);
  });

  it('varias líneas seguidas, cada una con monto = un movimiento cada una', () => {
    const { filas } = filasDesdeTexto('Compra $10.000 en Tienda\nPago $20.000 en Panadería\nRetiro $100.000 cajero', HOY);
    expect(filas.map((f) => f.monto)).toEqual([10000, 20000, 100000]);
  });

  it('un mensaje de varias líneas es un solo movimiento', () => {
    const { filas } = filasDesdeTexto('Compra aprobada\nComercio: RAPPI\nValor: $18.000', HOY);
    expect(filas).toHaveLength(1);
    expect(filas[0].monto).toBe(18000);
  });

  it('sin pistas de si entra o sale: queda como gasto pero marcado incierto', () => {
    const { filas } = filasDesdeTexto('27/11/2026 JUMBO 85.000', HOY);
    expect(filas[0]).toMatchObject({ fecha: '2026-11-27', monto: 85000, tipo: 'gasto', incierto: true });
  });

  it('con "$" y con dos montos toma el primero (el del movimiento, no el saldo)', () => {
    const { filas } = filasDesdeTexto('Compraste $50.000 en Exito. Tu saldo es $1.250.000', HOY);
    expect(filas[0].monto).toBe(50000);
  });

  it('una fecha en el futuro se cambia por hoy', () => {
    expect(filasDesdeTexto('Compraste $5.000 el 31/12/2030', HOY).filas[0].fecha).toBe(HOY);
  });

  it('texto vacío o sin montos: nada que importar', () => {
    expect(filasDesdeTexto('', HOY)).toMatchObject({ filas: [], omitidos: 0 });
    expect(filasDesdeTexto('Hola, esto no tiene plata', HOY)).toMatchObject({ filas: [], omitidos: 1 });
  });

  it('descripción larga se recorta', () => {
    expect(filasDesdeTexto('Compraste $5.000 ' + 'x'.repeat(500), HOY).filas[0].descripcion.length).toBe(140);
  });
});

describe('huella y normalizarDescripcion', () => {
  it('es estable y distingue textos parecidos', () => {
    expect(huella('hola')).toBe(huella('hola'));
    expect(huella('hola')).not.toBe(huella('hola '));
    expect(huella('a|1')).not.toBe(huella('a|2'));
    expect(huella('hola')).toMatch(/^[0-9a-f]{16}$/);
  });
  it('sin choques entre miles de textos distintos', () => {
    const vistos = new Set<string>();
    for (let i = 0; i < 20000; i++) vistos.add(huella(`cuenta|2026-11-27|gasto|${i}|rappi`));
    expect(vistos.size).toBe(20000);
  });
  it('normaliza mayúsculas, tildes y espacios', () => {
    expect(normalizarDescripcion('  PAGO   Droguería  ')).toBe('pago drogueria');
  });
});

describe('sugerirCategoria', () => {
  const sug = (d: string, tipo: 'gasto' | 'ingreso' = 'gasto', historial: Movimiento[] = []) => sugerirCategoria(d, tipo, CATEGORIAS_INICIALES, historial);

  it('por palabras comunes', () => {
    expect(sug('RAPPI*COL123')).toBe('cat-comida');
    expect(sug('Uber Trip')).toBe('cat-transporte');
    expect(sug('NETFLIX.COM')).toBe('cat-ocio');
    expect(sug('Pago Google Ads')).toBe('cat-publicidad');
    expect(sug('OPENAI *CHATGPT')).toBe('cat-software');
    expect(sug('Pago Claro Hogar')).toBe('cat-servicios');
    expect(sug('Arriendo noviembre')).toBe('cat-vivienda');
    expect(sug('DIAN pago')).toBe('cat-impuestos');
    expect(sug('Droguería La Rebaja')).toBe('cat-salud');
    expect(sug('Cuota de manejo')).toBe('cat-intereses');
  });
  it('no adivina lo que no conoce', () => {
    expect(sug('COMPRA PSE 8837712')).toBeNull();
    expect(sug('')).toBeNull();
  });
  it('no confunde palabras que contienen otras ("barrio" no es "bar")', () => {
    expect(sug('Pago barrio nuevo')).not.toBe('cat-ocio');
  });
  it('los ingresos no se categorizan por reglas de gastos', () => {
    expect(sug('RAPPI devolución', 'ingreso')).toBeNull();
  });
  it('aprende de lo que ya categorizaste', () => {
    const historial: Movimiento[] = [
      { id: '1', tipo: 'gasto', monto: 5, cuentaId: 'c', categoriaId: 'cat-salud', nota: 'COMPRA PSE 8837712', fecha: '2026-11-01', creadoEn: 1, origen: 'importado' },
    ];
    expect(sug('compra pse 8837712', 'gasto', historial)).toBe('cat-salud');
  });
  it('no sugiere una categoría que ya no existe', () => {
    const sin = CATEGORIAS_INICIALES.filter((c) => c.id !== 'cat-comida');
    expect(sugerirCategoria('rappi', 'gasto', sin, [])).toBeNull();
  });
});

describe('prepararFilas: identificadores y duplicados', () => {
  const crudas: FilaCruda[] = [
    { fecha: '2026-11-27', descripcion: 'RAPPI', monto: 18000, tipo: 'gasto' },
    { fecha: '2026-11-27', descripcion: 'RAPPI', monto: 18000, tipo: 'gasto' }, // misma compra dos veces el mismo día
    { fecha: '2026-11-26', descripcion: 'ABONO', monto: 100000, tipo: 'ingreso' },
  ];
  const mov = (p: Partial<Movimiento>): Movimiento => ({ id: 'x', tipo: 'gasto', monto: 1, cuentaId: 'nu', categoriaId: null, nota: '', fecha: '2026-11-01', creadoEn: 1, origen: 'manual', ...p });

  it('dos compras idénticas el mismo día reciben identificadores distintos', () => {
    const filas = prepararFilas(crudas, 'nu', [], CATEGORIAS_INICIALES);
    expect(new Set(filas.map((f) => f.idExterno)).size).toBe(3);
    expect(filas.every((f) => f.incluir && f.duplicado === null)).toBe(true);
    expect(filas[0].categoriaId).toBe('cat-comida');
  });

  it('el identificador es el mismo si se lee dos veces el mismo archivo', () => {
    const a = prepararFilas(crudas, 'nu', [], CATEGORIAS_INICIALES).map((f) => f.idExterno);
    const b = prepararFilas(crudas, 'nu', [], CATEGORIAS_INICIALES).map((f) => f.idExterno);
    expect(a).toEqual(b);
  });

  it('el identificador depende de la cuenta (mismo archivo en otra cuenta no es duplicado)', () => {
    const nu = prepararFilas(crudas, 'nu', [], CATEGORIAS_INICIALES);
    const nequi = prepararFilas(crudas, 'nequi', [], CATEGORIAS_INICIALES);
    expect(nu[0].idExterno).not.toBe(nequi[0].idExterno);
  });

  it('lo ya importado se marca "exacto" y queda sin seleccionar', () => {
    const primera = prepararFilas(crudas, 'nu', [], CATEGORIAS_INICIALES);
    const yaGuardados = primera.map((f, i) => mov({ id: String(i), idExterno: f.idExterno, fecha: f.fecha, monto: f.monto, tipo: f.tipo, origen: 'importado' }));
    const segunda = prepararFilas(crudas, 'nu', yaGuardados, CATEGORIAS_INICIALES);
    expect(segunda.map((f) => f.duplicado)).toEqual(['exacto', 'exacto', 'exacto']);
    expect(segunda.some((f) => f.incluir)).toBe(false);
  });

  it('importar de nuevo un archivo que se solapa: solo lo nuevo queda marcado', () => {
    const primera = prepararFilas(crudas.slice(0, 2), 'nu', [], CATEGORIAS_INICIALES);
    const yaGuardados = primera.map((f, i) => mov({ id: String(i), idExterno: f.idExterno, fecha: f.fecha, monto: f.monto, tipo: f.tipo, origen: 'importado' }));
    const segunda = prepararFilas(crudas, 'nu', yaGuardados, CATEGORIAS_INICIALES);
    expect(segunda.map((f) => f.incluir)).toEqual([false, false, true]);
  });

  it('un movimiento que registraste a mano igual al del banco se marca "posible"', () => {
    const manual = [mov({ fecha: '2026-11-26', monto: 100000, tipo: 'ingreso' })];
    const filas = prepararFilas(crudas, 'nu', manual, CATEGORIAS_INICIALES);
    expect(filas[2]).toMatchObject({ duplicado: 'posible', incluir: false });
    expect(filas[0].duplicado).toBeNull();
  });

  it('un movimiento igual en OTRA cuenta no cuenta como duplicado', () => {
    const otra = [mov({ cuentaId: 'nequi', fecha: '2026-11-26', monto: 100000, tipo: 'ingreso' })];
    expect(prepararFilas(crudas, 'nu', otra, CATEGORIAS_INICIALES)[2].duplicado).toBeNull();
  });
});

describe('efectoNeto y totalesSeleccion', () => {
  it('ingresos suman y gastos restan', () => {
    expect(efectoNeto([{ tipo: 'ingreso', monto: 100 }, { tipo: 'gasto', monto: 30 }])).toBe(70);
    expect(efectoNeto([])).toBe(0);
  });
  it('totales solo de lo seleccionado', () => {
    const filas = prepararFilas(
      [
        { fecha: '2026-11-27', descripcion: 'a', monto: 100, tipo: 'gasto' },
        { fecha: '2026-11-27', descripcion: 'b', monto: 50, tipo: 'ingreso' },
        { fecha: '2026-11-27', descripcion: 'c', monto: 7, tipo: 'gasto' },
      ],
      'nu',
      [],
      CATEGORIAS_INICIALES,
    );
    filas[2].incluir = false;
    expect(totalesSeleccion(filas)).toEqual({ cantidad: 2, gastos: 100, ingresos: 50 });
  });
});

// ============================================================
// Extractos pegados (formato real de Nu Colombia, con datos inventados)
// ============================================================
import { EXTRACTO_NU } from './muestras/extractoNu';
import { categoriaPorNombre, leerMontoExacto, unirTablas } from './importar';

describe('extracto de Nu pegado como texto', () => {
  const { filas, verificacion, omitidos } = filasDesdeTexto(EXTRACTO_NU, HOY);

  it('lee los 5 movimientos reales y NADA más (ni saldos, ni rendimientos, ni cabeceras)', () => {
    expect(filas).toHaveLength(5);
    expect(omitidos).toBeGreaterThanOrEqual(0);
  });

  it('con la fecha correcta: "13 oct" es el 13 de octubre del año del extracto', () => {
    expect(filas.map((f) => f.fecha)).toEqual(['2026-10-01', '2026-10-13', '2026-10-13', '2026-10-16', '2026-10-19']);
  });

  it('el signo decide si entró o salió', () => {
    expect(filas.map((f) => f.tipo)).toEqual(['gasto', 'gasto', 'ingreso', 'gasto', 'ingreso']);
    expect(filas.every((f) => !f.incierto)).toBe(true);
  });

  it('montos en pesos (los centavos se redondean)', () => {
    expect(filas.map((f) => f.monto)).toEqual([100_000, 10_000, 400_000, 268_720, 41_000]);
  });

  it('conserva el monto exacto con centavos para poder verificar', () => {
    expect(filas[3].exacto).toBe(268_720.48);
  });

  it('descripciones limpias (sin la fecha ni el monto)', () => {
    expect(filas.map((f) => f.descripcion)).toEqual(['Pagaste tu tarjeta', 'Enviaste a Luis Gómez', 'Recibiste de Ana Pérez Gómez', 'Pagaste tu tarjeta', 'Recibiste de Carlos Ruiz']);
  });

  it('avisa de los pagos de tarjeta (son un movimiento entre cuentas, no un gasto)', () => {
    expect(filas.map((f) => f.aviso)).toEqual(['Pago de tarjeta', undefined, undefined, 'Pago de tarjeta', undefined]);
  });

  it('verifica contra lo que dice el extracto: cuadra al centavo', () => {
    expect(verificacion).toEqual({ entra: { declarado: 441_000, leido: 441_000 }, sale: { declarado: 378_720.48, leido: 378_720.48 }, cuadra: true });
  });

  it('si falta un movimiento, la verificación lo detecta', () => {
    const sinUno = EXTRACTO_NU.replace('19 oct Recibiste de Carlos Ruiz +$41.000,00\n', '');
    const r = filasDesdeTexto(sinUno, HOY);
    expect(r.filas).toHaveLength(4);
    expect(r.verificacion?.cuadra).toBe(false);
    expect(r.verificacion?.entra).toEqual({ declarado: 441_000, leido: 400_000 });
  });

  it('un extracto con un solo movimiento también se lee bien', () => {
    const uno = `Resumen de tus movimientos\nLo que entró a tu cuenta +$0,00\nLo que salió de tu cuenta -$18.500,00\nMovimientos\n05 oct Compraste en Rappi -$18.500,00\nPeríodo 01 - 31 OCT 2026`;
    const r = filasDesdeTexto(uno, HOY);
    expect(r.filas).toHaveLength(1);
    expect(r.filas[0]).toMatchObject({ fecha: '2026-10-05', tipo: 'gasto', monto: 18_500 });
  });
});

describe('texto con signos, fechas cortas y centavos (otros casos)', () => {
  it('"-$" es gasto y "+$" es ingreso, sin necesitar palabras', () => {
    const { filas } = filasDesdeTexto('05 nov Algo raro -$12.000,00\n06 nov Otra cosa +$30.500,50', HOY);
    expect(filas.map((f) => [f.tipo, f.monto, f.exacto])).toEqual([['gasto', 12_000, 12_000], ['ingreso', 30_501, 30_500.5]]);
  });

  it('sin año en un extracto de otro año: toma el año del encabezado', () => {
    const t = 'Período 01 - 31 DIC 2025\n10 dic Compra -$5.000,00\n11 dic Compra -$6.000,00';
    expect(filasDesdeTexto(t, HOY).filas.map((f) => f.fecha)).toEqual(['2025-12-10', '2025-12-11']);
  });

  it('sin año y sin encabezado: si la fecha caería en el futuro, es del año pasado', () => {
    const { filas } = filasDesdeTexto('15 dic Compra -$5.000\n16 dic Compra -$6.000', HOY);
    expect(filas.map((f) => f.fecha)).toEqual(['2025-12-15', '2025-12-16']);
  });

  it('el saldo de la cuenta ($0,50) nunca se confunde con un movimiento', () => {
    const t = 'Dinero en tu Cuenta\n$0,50\nMovimientos\n05 oct Compra -$5.000,00\n06 oct Compra -$6.000,00';
    expect(filasDesdeTexto(t, HOY).filas.map((f) => f.monto)).toEqual([5000, 6000]);
  });

  it('un SMS suelto sigue funcionando como antes (sin fecha al inicio)', () => {
    const { filas, verificacion } = filasDesdeTexto('Bancolombia: Compraste $50.000 en RAPPI el 27/11/2026.', HOY);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ monto: 50_000, tipo: 'gasto', fecha: '2026-11-27' });
    expect(verificacion).toBeNull();
  });

  it('un monto con signo en un SMS decide el tipo', () => {
    expect(filasDesdeTexto('Movimiento -$20.000 en TIENDA', HOY).filas[0]).toMatchObject({ tipo: 'gasto', incierto: false });
  });
});

describe('leerMontoExacto', () => {
  it('conserva los centavos', () => {
    expect(leerMontoExacto('268.720,48')).toBe(268720.48);
    expect(leerMontoExacto('-$100.000,00')).toBe(-100000);
    expect(leerMontoExacto('0,50')).toBe(0.5);
    expect(leerMontoExacto('abc')).toBeNull();
  });
});

describe('columna única de gastos (Atajo de Wallet) y varios archivos', () => {
  it('"Fecha;Gasto;Comercio": una sola columna de gastos en positivo', () => {
    expect(detectarColumnas(['Fecha', 'Gasto', 'Comercio', 'Tarjeta'])).toEqual({ fecha: 0, descripcion: 2, valor: null, debito: 1, credito: null });
    const tabla = leerCSV('Fecha;Gasto;Comercio;Tarjeta\n2026-11-27;18.000;RAPPI;Nu');
    const m = detectarColumnas(tabla[0]);
    expect(mapeoCompleto(m)).toBe(true);
    const { filas } = filasDesdeTabla(tabla, { mapeo: m, positivosSonGastos: false, hoy: HOY, desdeFila: 1 });
    expect(filas).toEqual([{ fecha: '2026-11-27', descripcion: 'RAPPI', monto: 18000, tipo: 'gasto' }]);
  });

  it('una sola columna de ingresos', () => {
    const m = detectarColumnas(['Fecha', 'Abono', 'Detalle']);
    expect(m).toMatchObject({ debito: null, credito: 1 });
    const { filas } = filasDesdeTabla([['Fecha', 'Abono', 'Detalle'], ['2026-11-27', '50000', 'Pago cliente']], { mapeo: m, positivosSonGastos: false, hoy: HOY, desdeFila: 1 });
    expect(filas[0]).toMatchObject({ tipo: 'ingreso', monto: 50000 });
  });

  it('unirTablas: junta archivos del mismo formato sin repetir el encabezado', () => {
    const a = leerCSV('Fecha;Gasto;Comercio\n2026-11-27;18.000;RAPPI');
    const b = leerCSV('Fecha;Gasto;Comercio\n2026-11-26;9.500;UBER');
    const c = leerCSV('fecha;gasto;comercio\n2026-11-25;3.000;TINTO');
    expect(unirTablas([a, b, c])).toEqual([['Fecha', 'Gasto', 'Comercio'], ['2026-11-27', '18.000', 'RAPPI'], ['2026-11-26', '9.500', 'UBER'], ['2026-11-25', '3.000', 'TINTO']]);
  });

  it('unirTablas: ignora archivos vacíos y sirve con uno solo', () => {
    const a = leerCSV('Fecha;Gasto\n2026-11-27;5.000');
    expect(unirTablas([[], a, []])).toEqual(a);
    expect(unirTablas([])).toEqual([]);
  });
});

describe('columna de categoría (Atajo con preguntas en pantalla)', () => {
  const tabla = leerCSV('Fecha;Gasto;Comercio;Categoria\n2026-11-27;18.000;Algo raro;Comida\n2026-11-26;5.000;TERPEL;software y HERRAMIENTAS\n2026-11-25;3.000;Otra;Inventada');

  it('se detecta la columna "Categoria" junto a las demás', () => {
    expect(detectarColumnas(tabla[0])).toEqual({ fecha: 0, descripcion: 2, valor: null, debito: 1, credito: null, categoria: 3 });
  });
  it('sin esa columna el resultado no cambia (no aparece la propiedad)', () => {
    expect(detectarColumnas(['Fecha', 'Gasto', 'Comercio'])).not.toHaveProperty('categoria');
  });
  it('cada fila trae el nombre de su categoría', () => {
    const m = detectarColumnas(tabla[0]);
    const { filas } = filasDesdeTabla(tabla, { mapeo: m, positivosSonGastos: false, hoy: HOY, desdeFila: 1 });
    expect(filas.map((f) => f.categoriaNombre)).toEqual(['Comida', 'software y HERRAMIENTAS', 'Inventada']);
  });
  it('la categoría del archivo manda sobre la sugerencia por palabras', () => {
    const m = detectarColumnas(tabla[0]);
    const { filas } = filasDesdeTabla(tabla, { mapeo: m, positivosSonGastos: false, hoy: HOY, desdeFila: 1 });
    const r = prepararFilas(filas, 'nu', [], CATEGORIAS_INICIALES);
    expect(r[0].categoriaId).toBe('cat-comida'); // "Algo raro" no daría nada por palabras
    expect(r[1].categoriaId).toBe('cat-software'); // TERPEL daría Transporte, pero el archivo dice Software
    expect(r[2].categoriaId).toBeNull(); // una categoría que no existe: no se inventa
  });
  it('categoriaPorNombre respeta el tipo y no confunde mayúsculas ni tildes', () => {
    expect(categoriaPorNombre('  CLIENTES ', 'ingreso', CATEGORIAS_INICIALES)).toBe('cat-clientes');
    expect(categoriaPorNombre('Clientes', 'gasto', CATEGORIAS_INICIALES)).toBeNull();
    expect(categoriaPorNombre('Otros', 'gasto', CATEGORIAS_INICIALES)).toBe('cat-otros');
    expect(categoriaPorNombre('', 'gasto', CATEGORIAS_INICIALES)).toBeNull();
  });
});
