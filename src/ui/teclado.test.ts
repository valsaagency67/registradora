import { describe, expect, it } from 'vitest';
import { evaluar } from '../dominio/calculadora';
import { aplicarTecla, formatearExpresion } from './teclado';

/** Simula pulsar varias teclas seguidas. */
const pulsar = (...teclas: string[]) => teclas.reduce((t, k) => aplicarTecla(t, k), '');
const digitos = (s: string) => s.split('');

describe('teclado: escribir montos', () => {
  it('arma el ejemplo del usuario', () => {
    const t = pulsar(...digitos('181538'), '+', ...digitos('214843'), '+', ...digitos('234000'));
    expect(t).toBe('181538+214843+234000');
    expect(evaluar(t)).toEqual({ ok: true, valor: 630381 });
  });

  it('000 y k', () => {
    expect(pulsar('5', '0', '000')).toBe('50000');
    expect(pulsar('5', '0', 'k')).toBe('50k');
    expect(evaluar(pulsar('5', '0', 'k'))).toEqual({ ok: true, valor: 50000 });
  });

  it('no deja empezar con 000, ni con k, ni con ceros a la izquierda', () => {
    expect(pulsar('000')).toBe('');
    expect(pulsar('k')).toBe('');
    expect(pulsar('0', '5')).toBe('5');
    expect(pulsar('0', '000')).toBe('0');
  });

  it('después de k no van más dígitos', () => {
    expect(pulsar('5', 'k', '3')).toBe('5k');
  });
});

describe('teclado: operadores', () => {
  it('ignora operadores al inicio, salvo el menos', () => {
    expect(pulsar('+')).toBe('');
    expect(pulsar('*')).toBe('');
    expect(pulsar('-')).toBe('-');
  });

  it('reemplaza el operador si se pulsan dos seguidos', () => {
    expect(pulsar('5', '+', '-')).toBe('5-');
    expect(pulsar('5', '*', '/')).toBe('5/');
  });

  it('no destruye el menos de un número negativo', () => {
    expect(pulsar('-', '+')).toBe('-');
    expect(pulsar('(', '-', '+')).toBe('(-');
  });
});

describe('teclado: paréntesis', () => {
  it('multiplicación implícita: 2( → 2*(  y )3 → )*3', () => {
    expect(pulsar('2', '(')).toBe('2*(');
    expect(pulsar('(', '2', ')', '3')).toBe('(2)*3');
    expect(evaluar(pulsar('2', '(', '3', '+', '4', ')'))).toEqual({ ok: true, valor: 14 });
  });

  it('solo cierra si hay uno abierto y tiene sentido', () => {
    expect(pulsar(')')).toBe('');
    expect(pulsar('(', ')')).toBe('(');
    expect(pulsar('(', '2', '+', ')')).toBe('(2+');
    expect(pulsar('(', '2', ')', ')')).toBe('(2)');
  });
});

describe('teclado: borrar y limpiar', () => {
  it('borrar quita el último carácter; limpiar todo', () => {
    expect(pulsar('1', '2', '3', 'borrar')).toBe('12');
    expect(pulsar('1', '2', 'limpiar')).toBe('');
    expect(pulsar('borrar')).toBe('');
  });
});

describe('teclado: largo máximo', () => {
  it('no crece sin límite', () => {
    const t = Array.from({ length: 100 }, () => '7').reduce((acc, k) => aplicarTecla(acc, k), '');
    expect(t.length).toBe(40);
  });
});

describe('formatearExpresion', () => {
  it('agrupa miles y usa símbolos del teclado', () => {
    expect(formatearExpresion('181538+214843')).toBe('181.538+214.843');
    expect(formatearExpresion('(2*3)/4-1')).toBe('(2×3)÷4−1');
    expect(formatearExpresion('1234567')).toBe('1.234.567');
    expect(formatearExpresion('50k')).toBe('50k');
  });
});
