/**
 * Importar movimientos desde lo que el banco ya te da: un archivo CSV, o el
 * texto de un SMS, una notificación o un extracto copiado.
 *
 * Nunca se piden claves ni se conecta con el banco: la app solo lee lo que tú
 * le entregas. Todo ocurre en el celular. Son funciones puras (sin pantalla),
 * por eso se prueban a fondo: aquí un error de lectura es plata mal registrada.
 *
 * Flujo: archivo/texto → filas crudas → filas para revisar (con categoría
 * sugerida y duplicados marcados) → la persona confirma → se guardan.
 */
import { aPesos, type Pesos } from './dinero';
import { esFechaISO } from './fechas';
import type { Categoria, Movimiento, TipoMovimiento } from './tipos';

// ============================================================
// Lectura de textos: fechas y montos
// ============================================================

const MESES: Record<string, number> = {
  ene: 1, enero: 1, feb: 2, febrero: 2, mar: 3, marzo: 3, abr: 4, abril: 4, may: 5, mayo: 5, jun: 6, junio: 6,
  jul: 7, julio: 7, ago: 8, agosto: 8, sep: 9, sept: 9, septiembre: 9, set: 9, oct: 10, octubre: 10,
  nov: 11, noviembre: 11, dic: 12, diciembre: 12,
};

export type OrdenFecha = 'dma' | 'mda';

const quitarTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const dosDigitos = (n: number) => String(n).padStart(2, '0');

function armarFecha(a: number, m: number, d: number): string | null {
  const iso = `${a}-${dosDigitos(m)}-${dosDigitos(d)}`;
  return esFechaISO(iso) ? iso : null;
}

/**
 * Lee una fecha escrita de varias maneras y la devuelve como "AAAA-MM-DD":
 * 2026-11-27, 27/11/2026, 27-11-26, 20261127, 27 nov 2026, 27 de noviembre de 2026.
 * Ignora la hora si la trae. Con "27/11" asume día primero (como en Colombia).
 */
export function leerFecha(texto: string, orden: OrdenFecha = 'dma'): string | null {
  const t = quitarTildes(texto.trim().toLowerCase());
  let m: RegExpMatchArray | null;

  if ((m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/))) return armarFecha(+m[1], +m[2], +m[3]);
  if ((m = t.match(/^(\d{4})(\d{2})(\d{2})$/))) return armarFecha(+m[1], +m[2], +m[3]);
  if ((m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?!\d)/))) {
    const anio = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return orden === 'dma' ? armarFecha(anio, +m[2], +m[1]) : armarFecha(anio, +m[1], +m[2]);
  }
  if ((m = t.match(/^(\d{1,2})\s*(?:de\s+)?([a-z]+)\.?,?\s*(?:de\s+|del\s+)?(\d{4})/))) {
    const mes = MESES[m[2]];
    return mes ? armarFecha(+m[3], mes, +m[1]) : null;
  }
  return null;
}

/** Si en algún texto el primer número pasa de 12, el día va primero; si el segundo pasa de 12, va el mes. */
export function detectarOrdenFecha(textos: string[]): OrdenFecha {
  for (const t of textos) {
    const m = t.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})/);
    if (!m) continue;
    if (+m[1] > 12) return 'dma';
    if (+m[2] > 12) return 'mda';
  }
  return 'dma';
}

/**
 * Lee un monto escrito a la colombiana o a la gringa SIN redondear (conserva los centavos):
 * "268.720,48" → 268720.48. Sirve para verificar totales; para guardar se usa `leerMonto`.
 * Devuelve el valor CON signo (negativo si tiene "-" o paréntesis), o null si no es un monto.
 */
export function leerMontoExacto(texto: string): number | null {
  let s = texto.trim();
  if (s === '') return null;
  let negativo = false;

  if (/^\(.*\)$/.test(s)) {
    negativo = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/cop|\$|\s/gi, '');
  if (/[-−]$/.test(s)) {
    negativo = !negativo;
    s = s.slice(0, -1);
  }
  if (/^[-−]/.test(s)) {
    negativo = !negativo;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }
  if (!/^\d[\d.,]*$/.test(s)) return null;

  const ultimoPunto = s.lastIndexOf('.');
  const ultimaComa = s.lastIndexOf(',');
  let entero: string;
  let decimal = '';

  if (ultimoPunto >= 0 && ultimaComa >= 0) {
    // Con los dos símbolos, el que está más a la derecha es el decimal.
    const dec = Math.max(ultimoPunto, ultimaComa);
    entero = s.slice(0, dec).replace(/[.,]/g, '');
    decimal = s.slice(dec + 1);
  } else if (ultimoPunto >= 0 || ultimaComa >= 0) {
    const sep = ultimoPunto >= 0 ? '.' : ',';
    const partes = s.split(sep);
    const ultima = partes[partes.length - 1];
    if (partes.length > 2) {
      if (!partes.slice(1).every((g) => g.length === 3)) return null;
      entero = partes.join(''); // 1.234.567 → miles
    } else if (ultima.length === 3 && partes[0].length <= 3 && !partes[0].startsWith('0')) {
      entero = partes.join(''); // 1.500 → miles
    } else {
      entero = partes[0];
      decimal = ultima; // 12,5 → decimal
    }
  } else {
    entero = s;
  }

  const valor = Number(decimal ? `${entero}.${decimal}` : entero);
  if (!Number.isFinite(valor)) return null;
  return negativo ? -valor : valor;
}

/**
 * Lee un monto y lo pasa a pesos enteros (los centavos se redondean):
 * "$ 1.234.567", "1.234.567,89", "1,234,567.89", "-50.000", "(50.000)", "50.000-", "COP 50000".
 */
export function leerMonto(texto: string): Pesos | null {
  const exacto = leerMontoExacto(texto);
  return exacto === null ? null : aPesos(exacto);
}

// ============================================================
// Mapeo de columnas de un CSV
// ============================================================

export interface Mapeo {
  fecha: number | null;
  descripcion: number | null;
  /** Una sola columna con el valor (negativo = gasto, normalmente). */
  valor: number | null;
  /** O dos columnas separadas, débito (sale) y crédito (entra). */
  debito: number | null;
  credito: number | null;
  /** Columna con el nombre de la categoría (la manda, por ejemplo, un Atajo del iPhone). */
  categoria?: number | null;
}

const normalizarEncabezado = (s: string) => quitarTildes(s.toLowerCase()).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Adivina qué columna es cuál mirando los encabezados. */
export function detectarColumnas(encabezados: string[]): Mapeo {
  const nombres = encabezados.map(normalizarEncabezado);
  const buscar = (patron: RegExp, excluir?: RegExp): number | null => {
    const i = nombres.findIndex((n) => patron.test(n) && !(excluir && excluir.test(n)));
    return i >= 0 ? i : null;
  };
  const debito = buscar(/\b(debito|debitos|cargo|cargos|retiro|retiros|egreso|egresos|salida|salidas|gasto|gastos|debit)\b/);
  const credito = buscar(/\b(credito|creditos|abono|abonos|deposito|depositos|ingreso|ingresos|entrada|entradas|credit)\b/);
  const dosColumnas = debito !== null && credito !== null && debito !== credito;
  const valor = dosColumnas ? null : buscar(/\b(valor|monto|importe|amount|total)\b/, /\b(saldo|balance)\b/);
  // Si no hay columna de valor pero sí UNA de gastos (o de ingresos), se usa sola:
  // así llegan los archivos del Atajo de Wallet ("Fecha;Gasto;Comercio").
  const unaSola = !dosColumnas && valor === null;
  const categoria = buscar(/\b(categoria|category|rubro)\b/);
  return {
    fecha: buscar(/\b(fecha|date|dia)\b/, /\b(valor|vencimiento|corte)\b/) ?? buscar(/\b(fecha|date)\b/),
    descripcion: buscar(/\b(descripcion|detalle|concepto|comercio|establecimiento|referencia|movimiento|description|memo|glosa|transaccion)\b/),
    valor,
    debito: dosColumnas || unaSola ? debito : null,
    credito: dosColumnas || unaSola ? credito : null,
    ...(categoria !== null ? { categoria } : {}),
  };
}

/** ¿La primera fila son los títulos de las columnas? (no tiene fechas ni montos). */
export function tieneEncabezado(tabla: string[][]): boolean {
  const primera = tabla[0];
  if (!primera || primera.filter((c) => c !== '').length < 2) return false;
  return !primera.some((c) => leerFecha(c) !== null || (leerMonto(c) !== null && /\d/.test(c)));
}

/** ¿El mapeo alcanza para importar? (hay fecha y algún valor: uno solo, o débito y/o crédito). */
export function mapeoCompleto(m: Mapeo): boolean {
  return m.fecha !== null && (m.valor !== null || m.debito !== null || m.credito !== null);
}

/**
 * Junta varios archivos del mismo formato en una sola tabla (el Atajo de Wallet
 * guarda un archivito por pago). Si empiezan con los mismos títulos, se dejan
 * una sola vez.
 */
export function unirTablas(tablas: string[][][]): string[][] {
  const con = tablas.filter((t) => t.length > 0);
  if (con.length === 0) return [];
  const clave = (fila: string[]) => fila.map((c) => c.toLowerCase().trim()).join('\u0001');
  const titulos = tieneEncabezado(con[0]) ? clave(con[0][0]) : null;
  const resultado: string[][] = [];
  con.forEach((t, k) =>
    t.forEach((fila, i) => {
      if (titulos !== null && k > 0 && i === 0 && clave(fila) === titulos) return;
      resultado.push(fila);
    }),
  );
  return resultado;
}

// ============================================================
// Filas crudas (lo que se leyó, sin decidir nada todavía)
// ============================================================

export interface FilaCruda {
  fecha: string;
  descripcion: string;
  /** Siempre positivo; el tipo dice si entra o sale. */
  monto: Pesos;
  tipo: TipoMovimiento;
  /** true si no se pudo saber con seguridad si era gasto o ingreso. */
  incierto?: boolean;
  /** El monto con centavos, tal como venía (para verificar que los totales cuadren). */
  exacto?: number;
  /** Algo que conviene saber de este movimiento (por ejemplo, "Pago de tarjeta"). */
  aviso?: string;
  /** El nombre de la categoría que traía el archivo (si traía una). */
  categoriaNombre?: string;
}

export interface Omitida {
  /** Número de línea del archivo (empezando en 1). */
  linea: number;
  motivo: string;
}

export interface OpcionesTabla {
  mapeo: Mapeo;
  /** Hay bancos (y tarjetas de crédito) que muestran las compras como números positivos. */
  positivosSonGastos: boolean;
  hoy: string;
  /** Primera fila de datos (para saltar los encabezados). */
  desdeFila: number;
}

const limpiarTexto = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Convierte las filas de la tabla en movimientos crudos según el mapeo. Las filas raras se omiten y se cuentan. */
export function filasDesdeTabla(tabla: string[][], opciones: OpcionesTabla): { filas: FilaCruda[]; omitidas: Omitida[] } {
  const { mapeo, positivosSonGastos, hoy, desdeFila } = opciones;
  const filas: FilaCruda[] = [];
  const omitidas: Omitida[] = [];
  if (mapeo.fecha === null) return { filas, omitidas };

  const orden = detectarOrdenFecha(tabla.slice(desdeFila).map((f) => f[mapeo.fecha!] ?? ''));

  for (let i = desdeFila; i < tabla.length; i++) {
    const fila = tabla[i];
    const linea = i + 1;
    const fecha = leerFecha(fila[mapeo.fecha] ?? '', orden);
    if (!fecha) {
      omitidas.push({ linea, motivo: 'no tiene una fecha válida' });
      continue;
    }
    if (fecha > hoy) {
      omitidas.push({ linea, motivo: 'tiene una fecha futura' });
      continue;
    }

    let monto: Pesos;
    let tipo: TipoMovimiento;
    if (mapeo.debito !== null || mapeo.credito !== null) {
      const d = mapeo.debito === null ? 0 : Math.abs(leerMonto(fila[mapeo.debito] ?? '') ?? 0);
      const c = mapeo.credito === null ? 0 : Math.abs(leerMonto(fila[mapeo.credito] ?? '') ?? 0);
      if (d > 0 && c === 0) [monto, tipo] = [d, 'gasto'];
      else if (c > 0 && d === 0) [monto, tipo] = [c, 'ingreso'];
      else {
        omitidas.push({ linea, motivo: d > 0 ? 'trae débito y crédito a la vez' : 'no tiene monto' });
        continue;
      }
    } else if (mapeo.valor !== null) {
      const v = leerMonto(fila[mapeo.valor] ?? '');
      if (v === null || v === 0) {
        omitidas.push({ linea, motivo: 'no tiene un monto válido' });
        continue;
      }
      monto = Math.abs(v);
      const sale = positivosSonGastos ? v > 0 : v < 0;
      tipo = sale ? 'gasto' : 'ingreso';
    } else {
      continue;
    }

    const descripcion = mapeo.descripcion !== null ? limpiarTexto(fila[mapeo.descripcion] ?? '') : '';
    const categoriaNombre = mapeo.categoria != null ? limpiarTexto(fila[mapeo.categoria] ?? '') : '';
    filas.push({ fecha, descripcion: descripcion || '(sin descripción)', monto, tipo, ...(categoriaNombre ? { categoriaNombre } : {}) });
  }
  return { filas, omitidas };
}

// ============================================================
// Texto libre: SMS, notificaciones, extractos copiados
// ============================================================

const PALABRAS_GASTO = /\b(compra|compraste|pago|pagaste|pagos|retiro|retiraste|envio|enviaste|envi[oó]|transferiste|transferencia enviada|debito|cobro|cargo|avance|giraste|giro)\b/;
const PALABRAS_INGRESO = /\b(recibiste|recibi[oó]|recibido|recibida|abono|abonaron|abonado|deposito|depositaron|consignacion|consignaron|te llego|te llegaron|ingreso|devolucion|reembolso|te enviaron|te transfirieron)\b/;

const MES_NOMBRE = 'ene|feb|mar|abr|may|jun|jul|ago|sep|sept|set|oct|nov|dic';

/** Un monto en un texto: con signo opcional ("-$100.000,00", "+$400.000,00"), con "$"/"COP", o con separador de miles. */
const REGEX_MONTO_TEXTO = /([+\-−]\s*)?(?:(?:\$|cop)\s*(\d[\d.,]*\d|\d)|\b(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?)\b)/i;
const REGEX_FECHA_TEXTO = new RegExp(
  `\\b(\\d{4}-\\d{2}-\\d{2})\\b|\\b(\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4})\\b|\\b(\\d{1,2}\\s+(?:de\\s+)?(?:${MES_NOMBRE})[a-záéíóú]*\\.?(?:\\s+(?:de\\s+)?\\d{4})?)`,
  'i',
);
/** Una línea que EMPIEZA con una fecha: "13 oct Enviaste a Luis -$10.000,00" o "27/11/2026 JUMBO 85.000". */
const REGEX_LINEA_CON_FECHA = new RegExp(
  `^(?:(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4})|(\\d{1,2})\\s+(?:de\\s+)?((?:${MES_NOMBRE})[a-záéíóú]*)\\.?(?:\\s+(?:de\\s+)?(\\d{4}))?)\\s+(.+)$`,
  'i',
);
const REGEX_PAGO_TARJETA = /pagaste (tu|la) tarjeta|pago (de )?(la |tu )?tarjeta|pago tc\b/i;

function adivinarTipo(texto: string): { tipo: TipoMovimiento; incierto: boolean } {
  const t = quitarTildes(texto.toLowerCase());
  const sale = PALABRAS_GASTO.test(t);
  const entra = PALABRAS_INGRESO.test(t);
  if (entra && !sale) return { tipo: 'ingreso', incierto: false };
  if (sale && !entra) return { tipo: 'gasto', incierto: false };
  return { tipo: 'gasto', incierto: true };
}

interface MontoEnTexto {
  /** Con centavos, siempre positivo. */
  exacto: number;
  signo: '+' | '-' | null;
  /** El pedazo de texto que era el monto (para quitarlo de la descripción). */
  texto: string;
}

function montoEnTexto(texto: string): MontoEnTexto | null {
  const m = texto.match(REGEX_MONTO_TEXTO);
  if (!m) return null;
  const valor = leerMontoExacto(m[2] ?? m[3]);
  if (valor === null || valor === 0) return null;
  const signo = m[1] ? (m[1].trim().startsWith('+') ? '+' : '-') : null;
  return { exacto: Math.abs(valor), signo, texto: m[0] };
}

const redondear2 = (n: number) => Math.round(n * 100) / 100;

/** Año del extracto: el que aparece junto a un mes ("OCT 2026"), o el primer año suelto, o el actual. */
function anioDelExtracto(texto: string, hoy: string): number {
  const conMes = texto.match(new RegExp(`(?:${MES_NOMBRE})[a-záéíóú]*\\.?\\s+(?:de\\s+)?(20\\d{2})`, 'i'));
  if (conMes) return Number(conMes[1]);
  const suelto = texto.match(/\b(20\d{2})\b/);
  return suelto ? Number(suelto[1]) : Number(hoy.slice(0, 4));
}

/** Fecha de una línea: completa, o "13 oct" con el año del extracto (si cae en el futuro, es del año anterior). */
function fechaDeLinea(m: RegExpMatchArray, anioPorDefecto: number, hoy: string): string | null {
  if (m[1]) return leerFecha(m[1], detectarOrdenFecha([m[1]]));
  const mes = MESES[quitarTildes(m[3].toLowerCase())];
  if (!mes) return null;
  const dia = Number(m[2]);
  if (m[4]) return armarFecha(Number(m[4]), mes, dia);
  const f = armarFecha(anioPorDefecto, mes, dia);
  return f && f > hoy ? armarFecha(anioPorDefecto - 1, mes, dia) : f;
}

export interface VerificacionExtracto {
  /** Lo que el extracto dice que entró y salió, contra lo que se leyó (con centavos). */
  entra: { declarado: number | null; leido: number };
  sale: { declarado: number | null; leido: number };
  /** true si cuadra al centavo; false si no; null si el extracto no trae totales. */
  cuadra: boolean | null;
}

export interface LecturaTexto {
  filas: FilaCruda[];
  /** Mensajes sin monto que se dejaron por fuera. */
  omitidos: number;
  /** "extracto": líneas con fecha (se ignoran los resúmenes); "mensajes": SMS o notificaciones sueltos. */
  modo: 'extracto' | 'mensajes';
  verificacion: VerificacionExtracto | null;
}

/**
 * Lee texto pegado: SMS, notificaciones, o un extracto completo copiado del correo.
 *
 * - Extracto: si hay líneas que empiezan con fecha ("13 oct ... -$10.000,00"), solo
 *   esas son movimientos; saldos, rendimientos y cabeceras se ignoran. El signo
 *   (+/−) dice si entró o salió, y si el extracto trae "Lo que entró / salió" se
 *   verifica que lo leído cuadre con eso, al centavo.
 * - Mensajes: cada mensaje (separado por línea en blanco, o cada línea si todas
 *   traen monto) es un movimiento. El tipo sale del signo o de palabras
 *   ("compraste", "recibiste"); si no hay pistas queda marcado como incierto.
 * Si no hay fecha, se usa hoy.
 */
export function filasDesdeTexto(texto: string, hoy: string): LecturaTexto {
  const lineas = texto.split('\n').map((l) => l.trim()).filter(Boolean);

  // ---------- Modo extracto ----------
  const conFecha = lineas
    .map((l) => ({ l, m: l.match(REGEX_LINEA_CON_FECHA) }))
    .filter((x): x is { l: string; m: RegExpMatchArray } => x.m !== null && montoEnTexto(x.m[5]) !== null);
  const palabraExtracto = /\b(extracto|movimientos|periodo)\b/.test(quitarTildes(texto.toLowerCase()));
  if (conFecha.length >= 2 || (conFecha.length === 1 && palabraExtracto && lineas.length > 3)) {
    const anio = anioDelExtracto(texto, hoy);
    const filas: FilaCruda[] = [];
    for (const { m } of conFecha) {
      const fecha = fechaDeLinea(m, anio, hoy);
      const resto = m[5];
      const monto = montoEnTexto(resto);
      if (!fecha || !monto) continue;
      const descripcion = limpiarTexto(resto.replace(monto.texto, ' ')).replace(/[\s\-–,.:;]+$/, '').slice(0, 140) || '(sin descripción)';
      const { tipo, incierto } = monto.signo ? { tipo: monto.signo === '+' ? ('ingreso' as const) : ('gasto' as const), incierto: false } : adivinarTipo(resto);
      const fila: FilaCruda = { fecha: fecha > hoy ? hoy : fecha, descripcion, monto: aPesos(monto.exacto), tipo, incierto, exacto: monto.exacto };
      if (REGEX_PAGO_TARJETA.test(descripcion)) fila.aviso = 'Pago de tarjeta';
      filas.push(fila);
    }

    // ¿Cuadra con los totales que dice el extracto? ("Lo que entró a tu cuenta", "Lo que salió de tu cuenta")
    const declarado = (patron: RegExp): number | null => {
      for (const l of lineas) {
        if (!patron.test(quitarTildes(l.toLowerCase()))) continue;
        const m = montoEnTexto(l);
        if (m) return m.exacto;
        if (/\$\s*0([.,]0+)?\b/.test(l)) return 0;
      }
      return null;
    };
    const entraDec = declarado(/^lo que entro\b/);
    const saleDec = declarado(/^lo que salio\b/);
    const suma = (t: TipoMovimiento) => redondear2(filas.filter((f) => f.tipo === t).reduce((s, f) => s + (f.exacto ?? f.monto), 0));
    const entraLeido = suma('ingreso');
    const saleLeido = suma('gasto');
    const verificacion: VerificacionExtracto | null =
      entraDec === null && saleDec === null
        ? null
        : {
            entra: { declarado: entraDec, leido: entraLeido },
            sale: { declarado: saleDec, leido: saleLeido },
            cuadra:
              (entraDec === null || Math.abs(entraDec - entraLeido) < 0.005) && (saleDec === null || Math.abs(saleDec - saleLeido) < 0.005),
          };
    return { filas, omitidos: 0, modo: 'extracto', verificacion };
  }

  // ---------- Modo mensajes ----------
  const traeMonto = (s: string) => REGEX_MONTO_TEXTO.test(s);
  const bloques: string[] = [];
  for (const grupo of texto.split(/\n\s*\n/)) {
    const ls = grupo.split('\n').map((l) => l.trim()).filter(Boolean);
    if (ls.length === 0) continue;
    if (ls.length > 1 && ls.every(traeMonto)) bloques.push(...ls);
    else bloques.push(ls.join(' '));
  }

  const filas: FilaCruda[] = [];
  let omitidos = 0;
  for (const bloque of bloques) {
    const monto = montoEnTexto(bloque);
    if (!monto) {
      omitidos++;
      continue;
    }
    const f = bloque.match(REGEX_FECHA_TEXTO);
    let fecha: string | null = null;
    if (f) {
      const completa = leerFecha(f[0], detectarOrdenFecha([f[0]]));
      if (completa) fecha = completa;
      else {
        const corta = f[0].match(/^(\d{1,2})\s+(?:de\s+)?([a-záéíóú]+)\.?$/i);
        const mes = corta ? MESES[quitarTildes(corta[2].toLowerCase())] : undefined;
        if (corta && mes) {
          const anio = Number(hoy.slice(0, 4));
          const candidata = armarFecha(anio, mes, Number(corta[1]));
          fecha = candidata && candidata > hoy ? armarFecha(anio - 1, mes, Number(corta[1])) : candidata;
        }
      }
    }
    if (!fecha || fecha > hoy) fecha = hoy;
    const { tipo, incierto } = monto.signo ? { tipo: monto.signo === '+' ? ('ingreso' as const) : ('gasto' as const), incierto: false } : adivinarTipo(bloque);
    const fila: FilaCruda = { fecha, descripcion: limpiarTexto(bloque).slice(0, 140), monto: aPesos(monto.exacto), tipo, incierto, exacto: monto.exacto };
    if (REGEX_PAGO_TARJETA.test(bloque)) fila.aviso = 'Pago de tarjeta';
    filas.push(fila);
  }
  return { filas, omitidos, modo: 'mensajes', verificacion: null };
}

// ============================================================
// Preparar para revisar: identificador, categoría y duplicados
// ============================================================

/** Huella corta y estable de un texto (dos FNV-1a de 32 bits): sirve para reconocer un movimiento ya importado. */
export function huella(texto: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b) ^ (b >>> 13);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

export const normalizarDescripcion = (s: string): string => quitarTildes(s.toLowerCase()).replace(/\s+/g, ' ').trim();

export type Duplicado = 'exacto' | 'posible' | null;

export interface FilaRevision extends FilaCruda {
  /** Identificador estable para no importar dos veces lo mismo. */
  idExterno: string;
  categoriaId: string | null;
  duplicado: Duplicado;
  /** ¿Se importa? Los duplicados empiezan sin marcar. */
  incluir: boolean;
  /** La persona ya eligió la categoría a mano: no se cambia sola. */
  categoriaManual?: boolean;
}

/** Reglas de palabras → categoría (solo gastos). Los ids son los de las categorías iniciales. */
const REGLAS_CATEGORIA: { categoriaId: string; patron: RegExp }[] = [
  { categoriaId: 'cat-comida', patron: /\b(rappi|domicilio|restaurante|restaurant|almuerzo|cena|desayuno|cafe|cafeteria|panaderia|pizza|burger|kfc|mcdonald|frisby|crepes|exito|jumbo|carulla|olimpica|d1|ara|surtimax|alkosto|makro|pricesmart|supermercado|tienda|ifood|corrientazo|helado|mercado|comida|comidas|almuerzos|tinto|empanada|empanadas|arepa|arepas|fruta|frutas|verdura|verduras|carne|pollo|pan|leche|huevos|hamburguesa|sushi|snack|snacks|galletas|gaseosa|desayunos|cenas|domicilios|onces)\b/ },
  { categoriaId: 'cat-transporte', patron: /\b(uber|didi|cabify|indriver|beat|taxi|transmilenio|sitp|tullave|metro|mio|gasolina|terpel|primax|texaco|esso|peaje|parqueadero|parking|bus|pasaje|pasajes|moto|tanqueada|tanquear|lavada)\b/ },
  { categoriaId: 'cat-software', patron: /\b(adobe|notion|openai|chatgpt|github|canva|zoom|slack|aws|amazon web|google workspace|google cloud|hostinger|godaddy|namecheap|vercel|figma|dropbox|microsoft|office 365|claude|anthropic|zapier|make com|n8n|hosting|dominio|suscripcion|licencia)\b/ },
  { categoriaId: 'cat-publicidad', patron: /\b(facebook ads|fb ads|meta ads|google ads|tiktok ads|publicidad|linkedin ads|instagram ads|pauta)\b/ },
  { categoriaId: 'cat-servicios', patron: /\b(claro|movistar|tigo|wom|etb|epm|codensa|enel|vanti|gas natural|acueducto|aseo|energia|internet|celular|recarga|emcali|air e|celsia|une|luz|datos|plan de datos|agua potable)\b/ },
  { categoriaId: 'cat-vivienda', patron: /\b(arriendo|alquiler|administracion|predial|hipoteca|inmobiliaria)\b/ },
  { categoriaId: 'cat-impuestos', patron: /\b(dian|impuesto|impuestos|iva|renta|retefuente|reteica|ica|4x1000|gmf)\b/ },
  { categoriaId: 'cat-salud', patron: /\b(drogueria|farmacia|farmatodo|cruz verde|la rebaja|eps|medico|clinica|hospital|odontologo|laboratorio|salud|colsanitas|sura|medicina|medicinas|medicamentos|cita medica|dentista|optometra|gafas|examenes)\b/ },
  { categoriaId: 'cat-ocio', patron: /\b(netflix|spotify|youtube|disney|hbo|max|prime video|amazon prime|apple tv|cine|cinemark|procinal|royal films|bar|discoteca|concierto|boleta|tuboleta|steam|playstation|xbox|cerveza|cervezas|trago|tragos|rumba|fiesta|salida|videojuego|videojuegos|pelicula)\b/ },
  { categoriaId: 'cat-intereses', patron: /\b(interes|intereses|cuota de manejo|comision|comisiones|cuota manejo|seguro deudores)\b/ },
];

/** Reglas de palabras → categoría para ingresos. */
const REGLAS_INGRESO: { categoriaId: string; patron: RegExp }[] = [
  { categoriaId: 'cat-clientes', patron: /\b(cliente|clientes|proyecto|proyectos|anticipo|anticipos|factura|facturas|honorarios|mensualidad|retainer|consultoria|saldo del proyecto)\b/ },
];

/**
 * Sugiere una categoría: primero lo que ya hiciste (un movimiento tuyo con la
 * misma descripción y categoría), y si no, reglas de palabras comunes.
 * Solo sugiere; la persona confirma o cambia.
 */
export function sugerirCategoria(
  descripcion: string,
  tipo: TipoMovimiento,
  categorias: Categoria[],
  historial: Movimiento[] = [],
): string | null {
  const valida = (id: string) => categorias.some((c) => c.id === id && (c.tipo === tipo || c.tipo === 'ambos'));
  const norm = normalizarDescripcion(descripcion);

  const previo = historial.find((m) => m.categoriaId && m.tipo === tipo && m.nota !== '' && normalizarDescripcion(m.nota) === norm);
  if (previo?.categoriaId && valida(previo.categoriaId)) return previo.categoriaId;

  const reglas = tipo === 'gasto' ? REGLAS_CATEGORIA : REGLAS_INGRESO;
  for (const regla of reglas) if (regla.patron.test(norm) && valida(regla.categoriaId)) return regla.categoriaId;
  return null;
}

/** Busca una categoría por su nombre (sin importar mayúsculas ni tildes), solo entre las que sirven para ese tipo. */
export function categoriaPorNombre(nombre: string, tipo: TipoMovimiento, categorias: Categoria[]): string | null {
  const buscado = normalizarDescripcion(nombre);
  if (buscado === '') return null;
  const validas = categorias.filter((c) => c.tipo === tipo || c.tipo === 'ambos');
  return validas.find((c) => normalizarDescripcion(c.nombre) === buscado)?.id ?? null;
}

/** Cuánto cambia el saldo si se importan estas filas (ingresos suman, gastos restan). */
export function efectoNeto(filas: { tipo: TipoMovimiento; monto: Pesos }[]): Pesos {
  return filas.reduce((s, f) => s + (f.tipo === 'ingreso' ? f.monto : -f.monto), 0);
}

/**
 * Convierte las filas crudas en filas para revisar: les pone identificador
 * (dos iguales el mismo día reciben el 1.º y el 2.º, así no se confunden),
 * sugiere categoría y marca lo que ya parece estar registrado.
 */
export function prepararFilas(
  crudas: FilaCruda[],
  cuentaId: string,
  existentes: Movimiento[],
  categorias: Categoria[],
): FilaRevision[] {
  const deLaCuenta = existentes.filter((m) => m.cuentaId === cuentaId);
  const idsExistentes = new Set(deLaCuenta.map((m) => m.idExterno).filter(Boolean));
  const vistos = new Map<string, number>();

  return crudas.map((c) => {
    const base = `${cuentaId}|${c.fecha}|${c.tipo}|${c.monto}|${normalizarDescripcion(c.descripcion)}`;
    const n = vistos.get(base) ?? 0;
    vistos.set(base, n + 1);
    const idExterno = `imp:${huella(`${base}|${n}`)}`;

    let duplicado: Duplicado = null;
    if (idsExistentes.has(idExterno)) duplicado = 'exacto';
    else if (deLaCuenta.some((m) => m.fecha === c.fecha && m.tipo === c.tipo && m.monto === c.monto)) duplicado = 'posible';

    return {
      ...c,
      idExterno,
      // Si el archivo trae la categoría, manda esa; si no, se sugiere por palabras.
      categoriaId: (c.categoriaNombre ? categoriaPorNombre(c.categoriaNombre, c.tipo, categorias) : null) ?? sugerirCategoria(c.descripcion, c.tipo, categorias, existentes),
      duplicado,
      incluir: duplicado === null,
    };
  });
}

/** Totales de lo que se va a importar (solo las filas marcadas). */
export function totalesSeleccion(filas: FilaRevision[]): { cantidad: number; gastos: Pesos; ingresos: Pesos } {
  let gastos = 0;
  let ingresos = 0;
  let cantidad = 0;
  for (const f of filas) {
    if (!f.incluir) continue;
    cantidad++;
    if (f.tipo === 'gasto') gastos += f.monto;
    else ingresos += f.monto;
  }
  return { cantidad, gastos, ingresos };
}
