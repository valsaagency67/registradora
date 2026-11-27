/**
 * Calculadora de montos.
 *
 * Convierte texto como "181.538+214.843+234000", "(50k+20k)*2" o "1,2m" en
 * pesos enteros. NO usa eval(): es un analizador propio, así que no puede
 * ejecutar código por error.
 *
 * Reglas de los números (pensadas para Colombia):
 *  - Punto y coma son SEPARADORES DE MILES cuando después vienen exactamente
 *    3 dígitos: "181.538" y "1,500" valen 181538 y 1500.
 *  - En otros casos son decimales: "12,5" vale 12,5 (al final se redondea al peso).
 *  - Con sufijo, el separador es siempre decimal: "1,2m" = 1.200.000; "2,5k" = 2.500.
 *  - Sufijos: k = mil, m = millón.
 *  - Operadores: + - × ÷ (también * / x) y paréntesis.
 *  - El resultado final se redondea al peso (0,5 sube).
 */
import { aPesos, type Pesos } from './dinero';

export type ResultadoCalculo = { ok: true; valor: Pesos } | { ok: false; error: string };

/** Tope para evitar montos absurdos por un error de dedo (1 billón). */
const MAXIMO = 1e12;

class ErrorCalculo extends Error {}

type Token =
  | { tipo: 'num'; valor: number }
  | { tipo: 'op'; valor: '+' | '-' | '*' | '/' }
  | { tipo: 'par'; valor: '(' | ')' };

/** Interpreta un número escrito, con sus separadores y sufijo opcional. */
function leerNumero(cuerpo: string, sufijo: string): number {
  const grupos = cuerpo.split(/[.,]/);
  let n: number;

  if (grupos.length === 1) {
    n = Number(cuerpo);
  } else if (sufijo) {
    // Con sufijo el separador es decimal; solo se admite uno.
    if (grupos.length > 2) throw new ErrorCalculo(`Número no válido: ${cuerpo}${sufijo}`);
    n = Number(cuerpo.replace(',', '.'));
  } else {
    const esMiles =
      grupos[0].length <= 3 && !grupos[0].startsWith('0') && grupos.slice(1).every((g) => g.length === 3);
    if (esMiles) n = Number(grupos.join(''));
    else if (grupos.length === 2) n = Number(cuerpo.replace(',', '.'));
    else throw new ErrorCalculo(`Número no válido: ${cuerpo}`);
  }

  if (sufijo === 'k') n *= 1e3;
  if (sufijo === 'm') n *= 1e6;
  return n;
}

function tokenizar(texto: string): Token[] {
  const s = texto
    .replace(/\s+/g, '')
    .replace(/[×xX]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/\$/g, '');

  const tokens: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\d/.test(c)) {
      const cuerpo = /^\d+(?:[.,]\d+)*/.exec(s.slice(i))![0];
      i += cuerpo.length;
      let sufijo = '';
      if (/[kKmM]/.test(s[i] ?? '')) {
        sufijo = s[i].toLowerCase();
        i++;
      }
      tokens.push({ tipo: 'num', valor: leerNumero(cuerpo, sufijo) });
    } else if (c === '+' || c === '-' || c === '*' || c === '/') {
      tokens.push({ tipo: 'op', valor: c });
      i++;
    } else if (c === '(' || c === ')') {
      tokens.push({ tipo: 'par', valor: c });
      i++;
    } else {
      throw new ErrorCalculo(`Carácter no válido: ${c}`);
    }
  }
  return tokens;
}

/**
 * Evalúa los tokens respetando la prioridad habitual:
 * paréntesis → × ÷ → + −   (y el signo menos delante de un número).
 */
function evaluarTokens(tokens: Token[]): number {
  let pos = 0;

  function expresion(): number {
    let v = termino();
    for (;;) {
      const t = tokens[pos];
      if (t?.tipo === 'op' && (t.valor === '+' || t.valor === '-')) {
        pos++;
        const d = termino();
        v = t.valor === '+' ? v + d : v - d;
      } else return v;
    }
  }

  function termino(): number {
    let v = factor();
    for (;;) {
      const t = tokens[pos];
      if (t?.tipo === 'op' && (t.valor === '*' || t.valor === '/')) {
        pos++;
        const d = factor();
        if (t.valor === '/' && d === 0) throw new ErrorCalculo('No se puede dividir por cero');
        v = t.valor === '*' ? v * d : v / d;
      } else return v;
    }
  }

  function factor(): number {
    const t = tokens[pos];
    if (!t) throw new ErrorCalculo('La operación está incompleta');
    if (t.tipo === 'op' && (t.valor === '-' || t.valor === '+')) {
      pos++;
      const v = factor();
      return t.valor === '-' ? -v : v;
    }
    if (t.tipo === 'num') {
      pos++;
      return t.valor;
    }
    if (t.tipo === 'par' && t.valor === '(') {
      pos++;
      const v = expresion();
      const cierre = tokens[pos];
      if (!(cierre?.tipo === 'par' && cierre.valor === ')')) throw new ErrorCalculo('Falta cerrar un paréntesis');
      pos++;
      return v;
    }
    throw new ErrorCalculo('La operación no es válida');
  }

  const resultado = expresion();
  if (pos < tokens.length) {
    const t = tokens[pos];
    throw new ErrorCalculo(t.tipo === 'par' && t.valor === ')' ? 'Hay un paréntesis de más' : 'Falta un operador');
  }
  return resultado;
}

/** Evalúa un texto y devuelve pesos enteros, o un mensaje de error en español. */
export function evaluar(texto: string): ResultadoCalculo {
  if (texto.trim() === '') return { ok: false, error: 'Escribe un monto' };
  try {
    const v = evaluarTokens(tokenizar(texto));
    if (!Number.isFinite(v) || Math.abs(v) >= MAXIMO) throw new ErrorCalculo('El monto es demasiado grande');
    return { ok: true, valor: aPesos(v) };
  } catch (e) {
    if (e instanceof ErrorCalculo) return { ok: false, error: e.message };
    throw e;
  }
}

/**
 * Versión tolerante para la vista previa mientras se escribe: "181538+" se
 * calcula como "181538" y "(2+3" como "(2+3)". Para GUARDAR se usa `evaluar`,
 * que sí exige la operación completa.
 */
export function evaluarParcial(texto: string): ResultadoCalculo {
  let t = texto.trim();
  while (t.length > 0 && '+-*/×÷−x('.includes(t[t.length - 1])) t = t.slice(0, -1);
  const abiertos = (t.match(/\(/g) ?? []).length - (t.match(/\)/g) ?? []).length;
  if (abiertos > 0) t += ')'.repeat(abiertos);
  if (t === '') return { ok: true, valor: 0 };
  return evaluar(t);
}

/** ¿El texto tiene alguna operación (y no es solo un número)? */
export function tieneOperacion(texto: string): boolean {
  return /[+\-*/×÷−()]/.test(texto.replace(/^-/, ''));
}
