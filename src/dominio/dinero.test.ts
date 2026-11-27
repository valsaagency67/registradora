import { describe, expect, it } from 'vitest';
import { aPesos, esPesosValido, formatearCompacto, formatearPesos } from './dinero';

describe('formatearPesos', () => {
  it('usa punto para miles y no muestra decimales', () => {
    expect(formatearPesos(1234567)).toBe('$ 1.234.567');
    expect(formatearPesos(0)).toBe('$ 0');
  });

  it('muestra los negativos (deudas) con signo menos', () => {
    expect(formatearPesos(-500000)).toBe('-$ 500.000');
  });
});

describe('aPesos', () => {
  it('redondea al peso más cercano', () => {
    expect(aPesos(1500.4)).toBe(1500);
    expect(aPesos(1500.5)).toBe(1501);
  });

  it('redondea los negativos igual que los positivos', () => {
    expect(aPesos(-1500.5)).toBe(-1501);
    expect(aPesos(-0.2)).toBe(0);
  });

  it('rechaza valores que no son números', () => {
    expect(() => aPesos(Number.NaN)).toThrow();
    expect(() => aPesos(Infinity)).toThrow();
  });
});

describe('esPesosValido', () => {
  it('solo acepta enteros', () => {
    expect(esPesosValido(100)).toBe(true);
    expect(esPesosValido(100.5)).toBe(false);
    expect(esPesosValido('100')).toBe(false);
  });
});

describe('formatearCompacto', () => {
  it('cientos, miles y millones', () => {
    expect(formatearCompacto(0)).toBe('$ 0');
    expect(formatearCompacto(850)).toBe('$ 850');
    expect(formatearCompacto(1_000)).toBe('$ 1 mil');
    expect(formatearCompacto(1_500)).toBe('$ 1,5 mil');
    expect(formatearCompacto(350_000)).toBe('$ 350 mil');
    expect(formatearCompacto(1_200_000)).toBe('$ 1,2 M');
    expect(formatearCompacto(12_000_000)).toBe('$ 12 M');
    expect(formatearCompacto(2_000_000)).toBe('$ 2 M');
  });
  it('negativos', () => {
    expect(formatearCompacto(-350_000)).toBe('-$ 350 mil');
    expect(formatearCompacto(-1_200_000)).toBe('-$ 1,2 M');
  });
  it('en el borde entre miles y millones no queda "1000 mil"', () => {
    expect(formatearCompacto(999_999)).toBe('$ 1 M');
    expect(formatearCompacto(999_400)).toBe('$ 999,4 mil');
  });
});
