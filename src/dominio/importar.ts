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
 * Lee un monto escrito a la colombiana o a la gringa y lo pasa a pesos enteros:
 * "$ 1.234.567", "1.234.567,89", "1,234,567.89", "-50.000", "(50.000)", "50.000-", "COP 50000".
 * Devuelve el valor CON signo (negativo si tiene "-" o paréntesis), o null si no es un monto.
 */
export function leerMonto(texto: string): Pesos | null {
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
  return aPesos(negativo ? -valor : valor);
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
}

const normalizarEncabezado = (s: string) => quitarTildes(s.toLowerCase()).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Adivina qué columna es cuál mirando los encabezados. */
export function detectarColumnas(encabezados: string[]): Mapeo {
  const nombres = encabezados.map(normalizarEncabezado);
  const buscar = (patron: RegExp, excluir?: RegExp): number | null => {
    const i = nombres.findIndex((n) => patron.test(n) && !(excluir && excluir.test(n)));
    return i >= 0 ? i : null;
  };
  const debito = buscar(/\b(debito|debitos|cargo|cargos|retiro|retiros|egreso|egresos|salida|salidas|debit)\b/);
  const credito = buscar(/\b(credito|creditos|abono|abonos|deposito|depositos|ingreso|ingresos|entrada|entradas|credit)\b/);
  const dosColumnas = debito !== null && credito !== null && debito !== credito;
  return {
    fecha: buscar(/\b(fecha|date|dia)\b/, /\b(valor|vencimiento|corte)\b/) ?? buscar(/\b(fecha|date)\b/),
    descripcion: buscar(/\b(descripcion|detalle|concepto|comercio|establecimiento|referencia|movimiento|description|memo|glosa|transaccion)\b/),
    valor: dosColumnas ? null : buscar(/\b(valor|monto|importe|amount|total)\b/, /\b(saldo|balance)\b/),
    debito: dosColumnas ? debito : null,
    credito: dosColumnas ? credito : null,
  };
}

/** ¿La primera fila son los títulos de las columnas? (no tiene fechas ni montos). */
export function tieneEncabezado(tabla: string[][]): boolean {
  const primera = tabla[0];
  if (!primera || primera.filter((c) => c !== '').length < 2) return false;
  return !primera.some((c) => leerFecha(c) !== null || (leerMonto(c) !== null && /\d/.test(c)));
}

/** ¿El mapeo alcanza para importar? (hay fecha, algo que describa y un valor). */
export function mapeoCompleto(m: Mapeo): boolean {
  return m.fecha !== null && (m.valor !== null || (m.debito !== null && m.credito !== null));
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
    if (mapeo.debito !== null && mapeo.credito !== null) {
      const d = Math.abs(leerMonto(fila[mapeo.debito] ?? '') ?? 0);
      const c = Math.abs(leerMonto(fila[mapeo.credito] ?? '') ?? 0);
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
    filas.push({ fecha, descripcion: descripcion || '(sin descripción)', monto, tipo });
  }
  return { filas, omitidas };
}

// ============================================================
// Texto libre: SMS, notificaciones, extractos copiados
// ============================================================

const PALABRAS_GASTO = /\b(compra|compraste|pago|pagaste|pagos|retiro|retiraste|envio|enviaste|envi[oó]|transferiste|transferencia enviada|debito|cobro|cargo|avance|giraste|giro)\b/;
const PALABRAS_INGRESO = /\b(recibiste|recibi[oó]|recibido|recibida|abono|abonaron|abonado|deposito|depositaron|consignacion|consignaron|te llego|te llegaron|ingreso|devolucion|reembolso|te enviaron|te transfirieron)\b/;

const REGEX_MONTO_TEXTO = /(?:\$|cop)\s*(\d[\d.,]*\d|\d)|\b(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?)\b/i;
const REGEX_FECHA_TEXTO = /\b(\d{4}-\d{2}-\d{2})\b|\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b|\b(\d{1,2}\s+de\s+[a-záéíóú]+(?:\s+de\s+\d{4})?)/i;

function adivinarTipo(texto: string): { tipo: TipoMovimiento; incierto: boolean } {
  const t = quitarTildes(texto.toLowerCase());
  const sale = PALABRAS_GASTO.test(t);
  const entra = PALABRAS_INGRESO.test(t);
  if (entra && !sale) return { tipo: 'ingreso', incierto: false };
  if (sale && !entra) return { tipo: 'gasto', incierto: false };
  return { tipo: 'gasto', incierto: true };
}

/**
 * Lee texto pegado: uno o varios SMS, notificaciones o líneas de un extracto.
 * Cada mensaje (separado por línea en blanco, o cada línea si todas traen un
 * monto) se vuelve un movimiento. Si no trae fecha, se usa hoy. El tipo se
 * adivina por palabras ("compraste", "recibiste"); si no hay pistas queda
 * marcado como incierto para que lo confirmes tú.
 */
export function filasDesdeTexto(texto: string, hoy: string): { filas: FilaCruda[]; omitidos: number } {
  const traeMonto = (s: string) => REGEX_MONTO_TEXTO.test(s);
  const bloques: string[] = [];
  for (const grupo of texto.split(/\n\s*\n/)) {
    const lineas = grupo.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lineas.length === 0) continue;
    if (lineas.length > 1 && lineas.every(traeMonto)) bloques.push(...lineas);
    else bloques.push(lineas.join(' '));
  }

  const filas: FilaCruda[] = [];
  let omitidos = 0;
  for (const bloque of bloques) {
    const m = bloque.match(REGEX_MONTO_TEXTO);
    const monto = m ? leerMonto(m[1] ?? m[2]) : null;
    if (monto === null || monto === 0) {
      omitidos++;
      continue;
    }
    const f = bloque.match(REGEX_FECHA_TEXTO);
    const orden = detectarOrdenFecha(f ? [f[0]] : []);
    let fecha = f ? leerFecha(f[0], orden) : null;
    if (!fecha || fecha > hoy) fecha = hoy;
    const { tipo, incierto } = adivinarTipo(bloque);
    filas.push({ fecha, descripcion: limpiarTexto(bloque).slice(0, 140), monto: Math.abs(monto), tipo, incierto });
  }
  return { filas, omitidos };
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
  { categoriaId: 'cat-comida', patron: /\b(rappi|domicilio|restaurante|restaurant|almuerzo|cena|desayuno|cafe|cafeteria|panaderia|pizza|burger|kfc|mcdonald|frisby|crepes|exito|jumbo|carulla|olimpica|d1|ara|surtimax|alkosto|makro|pricesmart|supermercado|tienda|ifood|corrientazo|helado)\b/ },
  { categoriaId: 'cat-transporte', patron: /\b(uber|didi|cabify|indriver|beat|taxi|transmilenio|sitp|tullave|metro|mio|gasolina|terpel|primax|texaco|esso|peaje|parqueadero|parking|bus)\b/ },
  { categoriaId: 'cat-software', patron: /\b(adobe|notion|openai|chatgpt|github|canva|zoom|slack|aws|amazon web|google workspace|google cloud|hostinger|godaddy|namecheap|vercel|figma|dropbox|microsoft|office 365|claude|anthropic|zapier|make com|n8n|hosting|dominio)\b/ },
  { categoriaId: 'cat-publicidad', patron: /\b(facebook ads|fb ads|meta ads|google ads|tiktok ads|publicidad|linkedin ads|instagram ads|pauta)\b/ },
  { categoriaId: 'cat-servicios', patron: /\b(claro|movistar|tigo|wom|etb|epm|codensa|enel|vanti|gas natural|acueducto|aseo|energia|internet|celular|recarga|emcali|air e|celsia|une)\b/ },
  { categoriaId: 'cat-vivienda', patron: /\b(arriendo|alquiler|administracion|predial|hipoteca|inmobiliaria)\b/ },
  { categoriaId: 'cat-impuestos', patron: /\b(dian|impuesto|impuestos|iva|renta|retefuente|reteica|ica|4x1000|gmf)\b/ },
  { categoriaId: 'cat-salud', patron: /\b(drogueria|farmacia|farmatodo|cruz verde|la rebaja|eps|medico|clinica|hospital|odontologo|laboratorio|salud|colsanitas|sura)\b/ },
  { categoriaId: 'cat-ocio', patron: /\b(netflix|spotify|youtube|disney|hbo|max|prime video|amazon prime|apple tv|cine|cinemark|procinal|royal films|bar|discoteca|concierto|boleta|tuboleta|steam|playstation|xbox)\b/ },
  { categoriaId: 'cat-intereses', patron: /\b(interes|intereses|cuota de manejo|comision|comisiones|cuota manejo|seguro deudores)\b/ },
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

  if (tipo === 'gasto') {
    for (const regla of REGLAS_CATEGORIA) if (regla.patron.test(norm) && valida(regla.categoriaId)) return regla.categoriaId;
  }
  return null;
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
      categoriaId: sugerirCategoria(c.descripcion, c.tipo, categorias, existentes),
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
