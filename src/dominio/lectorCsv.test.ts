import { describe, expect, it } from 'vitest';
import { decodificarTexto, detectarSeparador, leerCSV } from './lectorCsv';

describe('detectarSeparador', () => {
  it('punto y coma (Excel en español)', () => {
    expect(detectarSeparador('Fecha;Descripción;Valor\n27/11/2026;Rappi;-18.000')).toBe(';');
  });
  it('coma', () => {
    expect(detectarSeparador('Fecha,Descripcion,Valor\n2026-11-27,Rappi,-18000')).toBe(',');
  });
  it('tabulador y barra vertical', () => {
    expect(detectarSeparador('a\tb\tc\n1\t2\t3')).toBe('\t');
    expect(detectarSeparador('a|b|c\n1|2|3')).toBe('|');
  });
  it('la coma decimal dentro de montos no confunde cuando el separador es ;', () => {
    expect(detectarSeparador('Fecha;Valor\n27/11/2026;1.234,50\n28/11/2026;99,99')).toBe(';');
  });
  it('ignora lo que está entre comillas', () => {
    expect(detectarSeparador('Fecha,Descripción,Valor\n2026-11-27,"Rappi, domicilio",-18000')).toBe(',');
  });
  it('un archivo de una sola columna no rompe nada', () => {
    expect(typeof detectarSeparador('hola\nmundo')).toBe('string');
    expect(detectarSeparador('')).toBe(',');
  });
});

describe('leerCSV', () => {
  it('lee filas y celdas, quitando espacios sobrantes', () => {
    expect(leerCSV('Fecha;Valor\n 27/11/2026 ; -18.000 \n')).toEqual([
      ['Fecha', 'Valor'],
      ['27/11/2026', '-18.000'],
    ]);
  });

  it('entiende comillas, comas dentro de comillas y comillas escapadas', () => {
    const t = 'a,b,c\n1,"Rappi, domicilio","dijo ""hola"""\n';
    expect(leerCSV(t)).toEqual([
      ['a', 'b', 'c'],
      ['1', 'Rappi, domicilio', 'dijo "hola"'],
    ]);
  });

  it('un salto de línea dentro de comillas es parte del campo', () => {
    expect(leerCSV('a,b\n1,"línea 1\nlínea 2"\n2,x')).toEqual([
      ['a', 'b'],
      ['1', 'línea 1\nlínea 2'],
      ['2', 'x'],
    ]);
  });

  it('acepta \\r\\n, \\r solo y BOM; ignora líneas vacías', () => {
    expect(leerCSV('﻿a;b\r\n1;2\r\n\r\n3;4')).toEqual([['a', 'b'], ['1', '2'], ['3', '4']]);
    expect(leerCSV('a;b\r1;2')).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('conserva celdas vacías en medio de la fila', () => {
    expect(leerCSV('a;;c\n1;;3')).toEqual([['a', '', 'c'], ['1', '', '3']]);
  });

  it('sin salto de línea final también lee la última fila', () => {
    expect(leerCSV('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('texto vacío da una tabla vacía', () => {
    expect(leerCSV('')).toEqual([]);
    expect(leerCSV('\n\n')).toEqual([]);
  });
});

describe('decodificarTexto', () => {
  it('UTF-8 normal', () => {
    expect(decodificarTexto(new TextEncoder().encode('Descripción; Año'))).toBe('Descripción; Año');
  });
  it('Windows-1252 (archivos de Excel en español)', () => {
    // "Descripción" en Latin-1/Windows-1252: la "ó" es el byte 0xF3, inválido en UTF-8
    const bytes = new Uint8Array([...'Descripci'].map((c) => c.charCodeAt(0)).concat([0xf3, 0x6e]));
    expect(decodificarTexto(bytes)).toBe('Descripción');
  });
});
