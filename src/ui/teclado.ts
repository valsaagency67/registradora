/**
 * Lógica del teclado numérico de la pantalla Agregar.
 *
 * Usamos un teclado propio (y no el del iPhone) porque el teclado numérico del
 * iPhone no tiene + − × ÷ ni paréntesis. Este teclado sabe cuándo una tecla no
 * tiene sentido (por ejemplo, dos "+" seguidos) y la ignora o corrige.
 *
 * El texto interno solo usa: dígitos, + - * /, paréntesis y k.
 * `formatearExpresion` lo muestra bonito: "181.538+214.843" con × ÷ −.
 */

/** Teclas que existen en el teclado. */
export type Tecla = string; // '0'-'9', '000', '+', '-', '*', '/', '(', ')', 'k', 'borrar', 'limpiar'

const LARGO_MAXIMO = 40;
const OPERADORES = '+-*/';

export function aplicarTecla(texto: string, tecla: Tecla): string {
  if (tecla === 'limpiar') return '';
  if (tecla === 'borrar') return texto.slice(0, -1);

  const ultimo = texto.slice(-1);
  const hayDigitoAntes = /\d/.test(ultimo);
  if (texto.length >= LARGO_MAXIMO) return texto;

  // Dígitos
  if (/^\d$/.test(tecla)) {
    if (ultimo === 'k') return texto; // después de "50k" no van más dígitos
    if (ultimo === ')') return `${texto}*${tecla}`; // (2+3)4 → (2+3)*4
    if (/(^|\D)0$/.test(texto)) return texto.slice(0, -1) + tecla; // evita "05"
    return texto + tecla;
  }

  if (tecla === '000') {
    if (!hayDigitoAntes || /(^|\D)0$/.test(texto)) return texto;
    return `${texto}000`;
  }

  if (tecla === 'k') {
    return hayDigitoAntes ? `${texto}k` : texto;
  }

  if (tecla === '(') {
    return hayDigitoAntes || ultimo === ')' || ultimo === 'k' ? `${texto}*(` : `${texto}(`;
  }

  if (tecla === ')') {
    const abiertos = (texto.match(/\(/g) ?? []).length - (texto.match(/\)/g) ?? []).length;
    const cierraBien = hayDigitoAntes || ultimo === ')' || ultimo === 'k';
    return abiertos > 0 && cierraBien ? `${texto})` : texto;
  }

  if (OPERADORES.includes(tecla)) {
    const alInicio = texto === '' || ultimo === '(';
    if (alInicio) return tecla === '-' ? texto + tecla : texto; // solo el "−" de número negativo
    if (OPERADORES.includes(ultimo)) {
      // Cambia el operador anterior, salvo que sea el "−" de un número negativo.
      const antes = texto.slice(-2, -1);
      if (texto.length === 1 || antes === '(') return texto;
      return texto.slice(0, -1) + tecla;
    }
    return texto + tecla;
  }

  return texto;
}

/** "181538+214843" → "181.538+214.843"; * / - → × ÷ −. Solo para mostrar. */
export function formatearExpresion(texto: string): string {
  return texto
    .replace(/\d+/g, (n) => n.replace(/\B(?=(\d{3})+(?!\d))/g, '.'))
    .replace(/\*/g, '×')
    .replace(/\//g, '÷')
    .replace(/-/g, '−');
}
