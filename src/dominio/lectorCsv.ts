/**
 * Lector de archivos CSV de bancos.
 *
 * Cada banco los arma distinto: separan con ";" o "," o tabulador, a veces
 * con comillas, a veces con una columna de más. Este lector adivina el
 * separador y entiende comillas (incluyendo comillas y saltos de línea
 * dentro de un campo), sin depender de ninguna librería.
 */

const SEPARADORES = [';', ',', '\t', '|'];

/** Convierte los bytes de un archivo a texto: UTF-8, y si no es válido, Windows-1252 (Excel en español). */
export function decodificarTexto(bytes: ArrayBuffer | Uint8Array): string {
  const datos = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(datos);
  } catch {
    return new TextDecoder('windows-1252').decode(datos);
  }
}

/** Cuenta cuántas veces aparece el separador en una línea, ignorando lo que está entre comillas. */
function contarFueraDeComillas(linea: string, separador: string): number {
  let dentro = false;
  let cuenta = 0;
  for (const c of linea) {
    if (c === '"') dentro = !dentro;
    else if (c === separador && !dentro) cuenta++;
  }
  return cuenta;
}

/** Adivina el separador mirando las primeras líneas: el que aparece la misma cantidad de veces en todas. */
export function detectarSeparador(texto: string): string {
  const lineas = texto
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
    .slice(0, 10);
  let mejor = ',';
  let mejorPuntaje = -1;
  for (const sep of SEPARADORES) {
    const cuentas = lineas.map((l) => contarFueraDeComillas(l, sep));
    const minimo = Math.min(...cuentas);
    if (cuentas.length === 0 || minimo === 0) {
      // No está en todas las líneas: puntaje bajo, pero cuenta como desempate.
      const total = cuentas.reduce((s, n) => s + n, 0);
      if (total > 0 && mejorPuntaje < 0) {
        mejor = sep;
        mejorPuntaje = 0;
      }
      continue;
    }
    const constantes = cuentas.every((n) => n === cuentas[0]);
    const puntaje = (constantes ? 1000 : 0) + minimo;
    if (puntaje > mejorPuntaje) {
      mejor = sep;
      mejorPuntaje = puntaje;
    }
  }
  return mejor;
}

/** Lee el CSV completo y devuelve una tabla de filas y celdas (con espacios sobrantes quitados). */
export function leerCSV(texto: string, separador: string = detectarSeparador(texto)): string[][] {
  const limpio = texto.replace(/^﻿/, '');
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = '';
  let entreComillas = false;

  const cerrarCelda = () => {
    fila.push(celda.trim());
    celda = '';
  };
  const cerrarFila = () => {
    cerrarCelda();
    if (fila.some((c) => c !== '')) filas.push(fila); // se ignoran las líneas vacías
    fila = [];
  };

  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (entreComillas) {
      if (c === '"') {
        if (limpio[i + 1] === '"') {
          celda += '"'; // comilla escapada ("")
          i++;
        } else entreComillas = false;
      } else celda += c;
    } else if (c === '"') {
      entreComillas = true;
    } else if (c === separador) {
      cerrarCelda();
    } else if (c === '\n') {
      cerrarFila();
    } else if (c === '\r') {
      if (limpio[i + 1] !== '\n') cerrarFila();
    } else {
      celda += c;
    }
  }
  if (celda !== '' || fila.length > 0) cerrarFila();
  return filas;
}
