/**
 * Captura rápida: entender frases como las diría una persona.
 *
 *   "se me fueron 30 mil en almuerzo"
 *   "me llegaron 2 palos de un cliente"
 *   "uber 18k y almuerzo 15 mil"
 *   "gasté 20 lucas en mercado ayer con Nequi"
 *   "borra el último"
 *
 * Funciona igual con texto escrito o con lo que el iPhone transcribe del
 * micrófono. No usa ninguna IA externa ni envía nada: son reglas, y siempre se
 * muestra lo entendido para que la persona confirme antes de guardar.
 *
 * Números: dígitos ("30.000", "18k"), palabras ("treinta mil", "dos millones
 * quinientos mil") y jerga acordada: luca/lucas = 1.000 y palo/palos = 1.000.000.
 */
import { aPesos, type Pesos } from './dinero';
import { esFechaISO, sumarDias } from './fechas';
import { sugerirCategoria } from './importar';
import type { Categoria, Movimiento, TipoMovimiento } from './tipos';

export interface ContextoCaptura {
  /** "AAAA-MM-DD" en hora de Colombia. */
  hoy: string;
  cuentas: { id: string; nombre: string }[];
  categorias: Categoria[];
  historial: Movimiento[];
}

export interface MovimientoDicho {
  tipo: TipoMovimiento;
  monto: Pesos;
  fecha: string;
  nota: string;
  categoriaId: string | null;
  /** null si no mencionó una cuenta: la pantalla propone la de siempre. */
  cuentaId: string | null;
  /** La parte de la frase de la que salió (para mostrarla). */
  fragmento: string;
}

export type ResultadoCaptura =
  | { tipo: 'movimientos'; movimientos: MovimientoDicho[] }
  | { tipo: 'borrar-ultimo' };

// ============================================================
// Texto → palabras
// ============================================================

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

interface Palabra {
  /** Como se escribió (con tildes y mayúsculas). */
  raw: string;
  /** En minúsculas y sin tildes, para comparar. */
  t: string;
}

const SEPARADOR_DURO = '|';

function palabras(texto: string): Palabra[] {
  const separado = texto
    .replace(/\$/g, ' $ ')
    .replace(/[,;](?=\s|$)|\.(?=\s|$)|[!?¡¿\n]/g, ` ${SEPARADOR_DURO} `);
  return separado
    .split(/\s+/)
    .map((raw) => raw.replace(/^[("'[]+|[)"'\]]+$/g, ''))
    .filter(Boolean)
    .map((raw) => ({ raw, t: norm(raw) }));
}

// ============================================================
// Números
// ============================================================

const UNIDADES: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22,
  veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28,
  veintinueve: 29,
};
const DECENAS: Record<string, number> = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const CENTENAS: Record<string, number> = {
  cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300,
  cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600,
  setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900,
};

const MULT_MIL = new Set(['mil', 'luca', 'lucas']);
const MULT_MILLON = new Set(['millon', 'millones', 'palo', 'palos']);

const palabraNumero = (t: string): number | null => UNIDADES[t] ?? DECENAS[t] ?? CENTENAS[t] ?? null;
const esDigitos = (t: string) => /^\d[\d.,]*$/.test(t);

/** Lee "30.000", "2,5", "18" como número (con decimales). */
function valorDigitos(t: string): number | null {
  if (!esDigitos(t)) return null;
  const punto = t.lastIndexOf('.');
  const coma = t.lastIndexOf(',');
  if (punto >= 0 && coma >= 0) {
    const dec = Math.max(punto, coma);
    return Number(`${t.slice(0, dec).replace(/[.,]/g, '')}.${t.slice(dec + 1)}`);
  }
  if (punto >= 0 || coma >= 0) {
    const sep = punto >= 0 ? '.' : ',';
    const partes = t.split(sep);
    const ultima = partes[partes.length - 1];
    if (partes.length > 2) return partes.slice(1).every((g) => g.length === 3) ? Number(partes.join('')) : null;
    if (ultima.length === 3 && partes[0].length <= 3 && !partes[0].startsWith('0')) return Number(partes.join(''));
    return Number(`${partes[0]}.${ultima}`);
  }
  return Number(t);
}

interface MontoLeido {
  valor: Pesos;
  /** Primer índice después del monto. */
  fin: number;
}

/** ¿Esta palabra puede ser el comienzo de un monto? */
const empiezaMonto = (t: string) => esDigitos(t) || /^\d+(?:[.,]\d+)?[km]$/.test(t) || palabraNumero(t) !== null || MULT_MIL.has(t) || MULT_MILLON.has(t);

/**
 * Lee un monto que empieza en la posición `i`:
 * "30 mil", "treinta mil", "dos millones quinientos mil", "18k", "20 lucas", "un palo",
 * "$30.000", "5 mil 500", "millón y medio". Devuelve null si no parece plata
 * ("tres amigos", "5" suelto).
 */
function leerMontoDesde(p: Palabra[], i: number): MontoLeido | null {
  let j = i;
  let total = 0;
  let actual = 0; // lo que se va armando por debajo de mil
  let nivel = 0; // 0 nada, 1 después de "mil", 2 después de "millones"
  let hayAlgo = false;
  let huboMultiplicador = false;
  let marcador = i > 0 && p[i - 1].t === '$'; // "$ 30.000"
  let ultimoMult = 0;
  let ultimoFueAtomo = false;
  let ultimoAtomo = ''; // la última palabra-número leída
  let despuesDeY = false; // acabamos de saltar la "y" de "treinta y cinco"

  const cierra = () => {
    // Después de "millones", un número suelto (<1000) son miles: "dos millones quinientos" = 2.500.000.
    if (actual > 0) total += nivel === 2 ? actual * 1000 : actual;
    actual = 0;
  };

  while (j < p.length) {
    const t = p[j].t;

    // 18k, 1,2m (pegados)
    const pegado = t.match(/^(\d+(?:[.,]\d+)?)([km])$/);
    if (pegado) {
      if (hayAlgo) break;
      const v = valorDigitos(pegado[1]);
      if (v === null) break;
      return { valor: aPesos(v * (pegado[2] === 'k' ? 1e3 : 1e6)), fin: j + 1 };
    }

    if (esDigitos(t)) {
      const v = valorDigitos(t);
      if (v === null || ultimoFueAtomo) break; // dos números seguidos: son cosas distintas
      // "30 000": el dictado a veces separa los miles con espacio.
      const sig = p[j + 1]?.t ?? '';
      if (!hayAlgo && /^\d{1,3}$/.test(t) && /^0\d{2}$/.test(sig)) {
        actual = Number(t) * 1000 + Number(sig);
        hayAlgo = true;
        ultimoFueAtomo = true;
        j += 2;
        continue;
      }
      if (nivel === 1 && !(v >= 50 && v < 1000 && v % 50 === 0)) break; // "15 mil 3 personas" no es 15.003
      if (nivel === 2 && v >= 1000) break;
      actual += v;
      hayAlgo = true;
      ultimoFueAtomo = true;
      j++;
      continue;
    }

    const palabra = palabraNumero(t);
    if (palabra !== null) {
      if (ultimoFueAtomo) {
        // Una palabra-número pegada a otra solo vale en combinaciones reales del español.
        const centenaSola = actual > 0 && actual < 1000 && actual % 100 === 0;
        const esDecenaOUnidad = DECENAS[t] !== undefined || UNIDADES[t] !== undefined;
        const unidadSimple = UNIDADES[t] !== undefined && UNIDADES[t] < 10;
        const ok =
          (despuesDeY && unidadSimple && DECENAS[ultimoAtomo] !== undefined) || // treinta y cinco
          (centenaSola && esDecenaOUnidad && palabra < 100) || // ciento cincuenta, quinientos quince
          (!despuesDeY && unidadSimple && DECENAS[ultimoAtomo] !== undefined); // treinta cinco
        if (!ok) break;
      }
      actual += palabra;
      hayAlgo = true;
      ultimoFueAtomo = true;
      ultimoAtomo = t;
      despuesDeY = false;
      j++;
      continue;
    }

    if (MULT_MIL.has(t)) {
      total += (actual || 1) * 1000;
      actual = 0;
      nivel = 1;
      ultimoMult = 1000;
      huboMultiplicador = true;
      hayAlgo = true;
      ultimoFueAtomo = false;
      ultimoAtomo = '';
      if (t !== 'mil') marcador = true; // "lucas" ya dice que es plata
      j++;
      continue;
    }

    if (MULT_MILLON.has(t)) {
      total += (actual || 1) * 1e6;
      actual = 0;
      nivel = 2;
      ultimoMult = 1e6;
      huboMultiplicador = true;
      hayAlgo = true;
      ultimoFueAtomo = false;
      ultimoAtomo = '';
      if (t.startsWith('palo')) marcador = true;
      j++;
      continue;
    }

    if (t === 'y') {
      // "treinta y cinco mil"
      const antes = p[j - 1]?.t;
      const despues = p[j + 1]?.t;
      if (hayAlgo && antes && DECENAS[antes] !== undefined && despues && UNIDADES[despues] !== undefined && UNIDADES[despues] < 10) {
        despuesDeY = true;
        j++;
        continue;
      }
      // "un millón y medio", "dos millones y medio"
      if (hayAlgo && ultimoMult >= 1e6 && despues === 'medio' && actual === 0) {
        total += ultimoMult / 2;
        j += 2;
        break;
      }
      break;
    }

    if (t === 'pesos' || t === 'peso' || t === 'cop') {
      if (hayAlgo) {
        marcador = true;
        j++;
      }
      break;
    }
    break;
  }

  cierra();
  if (!hayAlgo || total <= 0) return null;
  // Para ser plata necesita un "mil/millones/lucas/palos", "pesos", "$", o ser un número grande en dígitos.
  if (!huboMultiplicador && !marcador && total < 1000) return null;
  if (total >= 1e12) return null;
  return { valor: aPesos(total), fin: j };
}

// ============================================================
// Fechas dichas
// ============================================================

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function diaDeLaSemana(iso: string): number {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

interface FechaDicha {
  inicio: number;
  fin: number;
  fecha: string;
}

/** Busca fechas dichas ("ayer", "el lunes", "hace 3 días", "el 5 de noviembre"). */
function buscarFechas(p: Palabra[], hoy: string): FechaDicha[] {
  const res: FechaDicha[] = [];
  for (let i = 0; i < p.length; i++) {
    const t = p[i].t;
    const sig = p[i + 1]?.t;
    const sig2 = p[i + 2]?.t;

    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
      // Fecha escrita por un Atajo del iPhone: "2026-11-27 gasté 30 mil en almuerzo".
      if (esFechaISO(t) && t <= hoy) res.push({ inicio: i, fin: i + 1, fecha: t });
    } else if (t === 'hoy') res.push({ inicio: i, fin: i + 1, fecha: hoy });
    else if (t === 'ayer') res.push({ inicio: i, fin: i + 1, fecha: sumarDias(hoy, -1) });
    else if (t === 'anteayer' || t === 'antier') res.push({ inicio: i, fin: i + 1, fecha: sumarDias(hoy, -2) });
    else if (t === 'antes' && sig === 'de' && sig2 === 'ayer') res.push({ inicio: i, fin: i + 3, fecha: sumarDias(hoy, -2) });
    else if (t === 'hace' && sig && sig2 && /^(dias?|semanas?)$/.test(sig2)) {
      const n = esDigitos(sig) ? Number(sig) : (UNIDADES[sig] ?? null);
      if (n !== null && n >= 1 && n <= 60) res.push({ inicio: i, fin: i + 3, fecha: sumarDias(hoy, -n * (sig2.startsWith('semana') ? 7 : 1)) });
    } else if (DIAS_SEMANA.includes(t)) {
      // "el lunes", "el lunes pasado": el más reciente que no sea en el futuro.
      const objetivo = DIAS_SEMANA.indexOf(t);
      let atras = (diaDeLaSemana(hoy) - objetivo + 7) % 7;
      const pasado = sig === 'pasado';
      if (pasado && atras === 0) atras = 7;
      const antes = p[i - 1]?.t;
      const inicio = antes === 'el' || antes === 'este' || antes === 'del' ? i - 1 : i;
      res.push({ inicio, fin: i + (pasado ? 2 : 1), fecha: sumarDias(hoy, -atras) });
    } else if (esDigitos(t) && sig === 'de' && sig2 && MESES.includes(sig2)) {
      // "el 5 de noviembre" (con año opcional: "de 2026")
      const dia = Number(t);
      const mes = MESES.indexOf(sig2) + 1;
      let fin = i + 3;
      let anio = Number(hoy.slice(0, 4));
      if (p[i + 3]?.t === 'de' && /^\d{4}$/.test(p[i + 4]?.t ?? '')) {
        anio = Number(p[i + 4].t);
        fin = i + 5;
      }
      let iso = `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
      if (esFechaISO(iso)) {
        if (iso > hoy && fin === i + 3) iso = `${anio - 1}-${iso.slice(5)}`; // sin año y en el futuro: fue el año pasado
        if (esFechaISO(iso) && iso <= hoy) res.push({ inicio: p[i - 1]?.t === 'el' ? i - 1 : i, fin, fecha: iso });
      }
    }
  }
  return res;
}

// ============================================================
// Tipo: ¿se fue o llegó?
// ============================================================

const INGRESO = /\b(me (llego|llegaron|entro|entraron|ingreso|ingresaron|pago|pagaron|consignaron|consigno|transfirieron|transfirio|depositaron|deposito|abonaron|abono|cayo|cayeron|enviaron|envio|giraron|giro|debian|pagan)|recibi|recibimos|cobre|cobramos|gane|ganamos|ingrese|entrada de)\b/;
const GASTO = /\b(gaste|gastamos|se me (fue|fueron|va|van|acabo|acabaron)|pague|pagamos|compre|compramos|me (cobraron|cobro|descontaron|debitaron|quitaron|toco pagar|salio|salieron|costo|costaron)|saque|retire|preste|perdi|invertimos|invertí|invierto)\b/;

function tipoDeClausula(texto: string): TipoMovimiento | null {
  const t = norm(texto);
  const ing = t.search(INGRESO);
  const gas = t.search(GASTO);
  if (ing >= 0 && (gas < 0 || ing < gas)) return 'ingreso';
  if (gas >= 0) return 'gasto';
  return null;
}

// ============================================================
// Descripción: lo que queda después de quitar lo demás
// ============================================================

const VERBOS = new Set([
  'gaste', 'gastamos', 'fue', 'fueron', 'va', 'van', 'acabo', 'acabaron', 'pague', 'pagamos', 'pago', 'pagaron', 'pagan',
  'compre', 'compramos', 'llego', 'llegaron', 'entro', 'entraron', 'ingreso', 'ingresaron', 'ingrese', 'consignaron',
  'consigno', 'transfirieron', 'transfirio', 'deposito', 'depositaron', 'abonaron', 'abono', 'cayo', 'cayeron', 'recibi',
  'recibimos', 'cobre', 'cobramos', 'gane', 'ganamos', 'cobro', 'cobraron', 'descontaron', 'debitaron', 'quitaron',
  'saque', 'retire', 'salio', 'salieron', 'toco', 'preste', 'perdi', 'envie', 'envio', 'enviaron', 'giraron', 'giro',
  'costo', 'costaron', 'debian', 'invertimos', 'invierto',
]);
const RELLENO = new Set(['me', 'se', 'mi', 'mis', 'un', 'una', 'unos', 'unas', 'el', 'la', 'los', 'las', 'lo', 'de', 'del', 'en', 'por', 'para', 'con', 'a', 'al', 'que', 'y', 'e', 'o', 'esto', 'eso', 'esta', 'este', 'ya', 'pues', 'pesos', 'peso', 'plata', 'dinero', 'desde', 'como', 'asi', 'no', 'si', 'luego', 'despues', 'tambien', 'ademas']);

const capitalizar = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ============================================================
// Entender la frase completa
// ============================================================

const SEPARADORES_SUAVES = new Set(['y', 'luego', 'despues', 'tambien', 'ademas', 'mas']);

const ORDEN_BORRAR = /^(por favor )?(borra|borrar|elimina|eliminar|quita|quitar|deshaz|deshacer|cancela|cancelar)\b.*\bultim[oa]\b|^(por favor )?(deshaz|deshacer)\b/;

export function interpretar(texto: string, ctx: ContextoCaptura): ResultadoCaptura {
  const limpio = norm(texto).replace(/[.,;!?¡¿]/g, ' ').replace(/\s+/g, ' ').trim();
  if (ORDEN_BORRAR.test(limpio)) return { tipo: 'borrar-ultimo' };

  const p = palabras(texto);

  // 1. Fechas dichas (sus palabras no cuentan como plata: "de 2026" no es un monto).
  const fechas = buscarFechas(p, ctx.hoy);
  const enFecha = new Set<number>();
  for (const f of fechas) for (let k = f.inicio; k < f.fin; k++) enFecha.add(k);

  // 2. Montos, de izquierda a derecha.
  const montos: { ini: number; fin: number; valor: Pesos }[] = [];
  for (let i = 0; i < p.length; ) {
    if (enFecha.has(i) || !empiezaMonto(p[i].t)) {
      i++;
      continue;
    }
    const m = leerMontoDesde(p, i);
    if (m && ![...Array(m.fin - i).keys()].some((k) => enFecha.has(i + k))) {
      montos.push({ ini: i, fin: m.fin, valor: m.valor });
      i = m.fin;
    } else i++;
  }
  if (montos.length === 0) return { tipo: 'movimientos', movimientos: [] };

  // 3. Cortar la frase en un trozo por monto.
  const cortes: [number, number][] = [];
  let inicioTrozo = 0;
  for (let k = 0; k < montos.length; k++) {
    if (k === montos.length - 1) {
      cortes.push([inicioTrozo, p.length]);
      break;
    }
    const finMonto = montos[k].fin;
    const inicioSiguiente = montos[k + 1].ini;
    let corte = -1;
    for (let g = finMonto; g < inicioSiguiente; g++) {
      if (p[g].t === SEPARADOR_DURO || SEPARADORES_SUAVES.has(p[g].t)) {
        corte = g;
        break;
      }
    }
    let finTrozo: number;
    let siguienteInicio: number;
    if (corte >= 0) {
      finTrozo = corte;
      siguienteInicio = corte + 1;
    } else if (montos[k].ini > inicioTrozo) {
      // "almuerzo 15 mil bus 3 mil": la palabra del medio es del siguiente.
      finTrozo = finMonto;
      siguienteInicio = finMonto;
    } else {
      // "15 mil almuerzo 3 mil bus": la palabra del medio es de este.
      finTrozo = inicioSiguiente;
      siguienteInicio = inicioSiguiente;
    }
    cortes.push([inicioTrozo, finTrozo]);
    inicioTrozo = siguienteInicio;
  }

  // 4. Armar cada movimiento.
  const resultado: MovimientoDicho[] = [];
  let tipoAnterior: TipoMovimiento | null = null;
  let fechaAnterior: string | null = null;

  cortes.forEach(([a, b], k) => {
    const monto = montos[k];
    const indices = Array.from({ length: Math.max(0, b - a) }, (_, n) => a + n);
    const frase = indices.map((n) => p[n].raw).join(' ').replace(/\s*\|\s*/g, ' ').trim();

    // Tipo: lo que dice la frase; si no dice, el del movimiento anterior; si no, gasto.
    const tipoDicho = tipoDeClausula(frase);
    const tipo: TipoMovimiento = tipoDicho ?? tipoAnterior ?? 'gasto';
    if (tipoDicho) tipoAnterior = tipoDicho;

    // Fecha: la que diga este trozo; si no, la del anterior; si no, hoy.
    const suya = fechas.find((f) => f.inicio >= a && f.fin <= b);
    const fecha = suya?.fecha ?? fechaAnterior ?? ctx.hoy;
    if (suya) fechaAnterior = suya.fecha;

    // Cuenta: si nombra una de las tuyas ("con Nequi", "en efectivo").
    const usadas = new Set<number>();
    for (let n = monto.ini; n < monto.fin; n++) usadas.add(n);
    for (const f of fechas) for (let n = f.inicio; n < f.fin; n++) usadas.add(n);
    let cuentaId: string | null = null;
    for (const c of ctx.cuentas) {
      const nombre = norm(c.nombre).split(/\s+/).filter(Boolean);
      if (nombre.length === 0) continue;
      for (const s of indices) {
        if (nombre.every((w, d) => p[s + d]?.t === w) && s + nombre.length <= b) {
          cuentaId = c.id;
          for (let d = 0; d < nombre.length; d++) usadas.add(s + d);
          break;
        }
      }
      if (cuentaId) break;
    }

    // Descripción: lo que sobra, sin verbos ni relleno en los bordes.
    const restantes = indices.filter((n) => !usadas.has(n) && p[n].t !== SEPARADOR_DURO && p[n].t !== '$' && !VERBOS.has(p[n].t));
    let ini = 0;
    let fin = restantes.length;
    while (ini < fin && RELLENO.has(p[restantes[ini]].t)) ini++;
    while (fin > ini && RELLENO.has(p[restantes[fin - 1]].t)) fin--;
    const nota = capitalizar(restantes.slice(ini, fin).map((n) => p[n].raw).join(' '));

    resultado.push({
      tipo,
      monto: monto.valor,
      fecha,
      nota,
      categoriaId: nota ? sugerirCategoria(nota, tipo, ctx.categorias, ctx.historial) : null,
      cuentaId,
      fragmento: frase,
    });
  });

  return { tipo: 'movimientos', movimientos: resultado };
}
