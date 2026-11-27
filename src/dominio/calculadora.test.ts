import { describe, expect, it } from 'vitest';
import { evaluar, evaluarParcial, tieneOperacion } from './calculadora';

const valor = (texto: string) => {
  const r = evaluar(texto);
  if (!r.ok) throw new Error(`"${texto}" dio error: ${r.error}`);
  return r.valor;
};
const error = (texto: string) => {
  const r = evaluar(texto);
  if (r.ok) throw new Error(`"${texto}" debía fallar y dio ${r.valor}`);
  return r.error;
};

describe('evaluar: el ejemplo del usuario', () => {
  it('suma varios montos', () => {
    expect(valor('181538+214843+234000')).toBe(630381);
  });
  it('acepta puntos de miles', () => {
    expect(valor('181.538+214.843+234.000')).toBe(630381);
  });
});

describe('evaluar: operaciones', () => {
  it('respeta la prioridad de × y ÷', () => {
    expect(valor('2+3*4')).toBe(14);
    expect(valor('10-6/2')).toBe(7);
  });
  it('acepta paréntesis, anidados también', () => {
    expect(valor('(2+3)*4')).toBe(20);
    expect(valor('((1+2)*(3+4))-1')).toBe(20);
  });
  it('acepta los símbolos del teclado (× ÷ −)', () => {
    expect(valor('6×7')).toBe(42);
    expect(valor('9÷3')).toBe(3);
    expect(valor('10−4')).toBe(6);
  });
  it('acepta signo menos delante', () => {
    expect(valor('-5+8')).toBe(3);
    expect(valor('3*-2')).toBe(-6);
  });
  it('redondea al peso: 0,5 sube', () => {
    expect(valor('100/3')).toBe(33);
    expect(valor('5/2')).toBe(3);
    expect(valor('1,1m*3')).toBe(3300000); // sin errores de decimales
  });
});

describe('evaluar: separadores y sufijos', () => {
  it('punto y coma de miles', () => {
    expect(valor('1.234.567')).toBe(1234567);
    expect(valor('1,500')).toBe(1500);
  });
  it('coma decimal cuando no son 3 dígitos', () => {
    expect(valor('12,5')).toBe(13);
    expect(valor('0,5')).toBe(1);
  });
  it('k y m', () => {
    expect(valor('50k')).toBe(50000);
    expect(valor('1,2m')).toBe(1200000);
    expect(valor('2,5k')).toBe(2500);
    expect(valor('50k+20K')).toBe(70000);
  });
  it('ignora $ y espacios', () => {
    expect(valor('$ 1.000 + $ 500')).toBe(1500);
  });
});

describe('evaluar: errores', () => {
  it('vacío', () => expect(error('')).toBe('Escribe un monto'));
  it('operación incompleta', () => expect(error('5+')).toBe('La operación está incompleta'));
  it('paréntesis sin cerrar', () => expect(error('(2+3')).toBe('Falta cerrar un paréntesis'));
  it('paréntesis de más', () => expect(error('2+3)')).toBe('Hay un paréntesis de más'));
  it('división por cero', () => expect(error('5/0')).toBe('No se puede dividir por cero'));
  it('letras', () => expect(error('5a')).toBe('Carácter no válido: a'));
  it('falta operador', () => {
    expect(error('(2)(3)')).toBe('Falta un operador');
    expect(error('5k3')).toBe('Falta un operador');
  });
  it('montos absurdos', () => expect(error('999999999999*10')).toBe('El monto es demasiado grande'));
  it('no ejecuta código', () => expect(error('alert(1)')).toMatch(/Carácter no válido/));
});

describe('evaluarParcial (vista previa mientras se escribe)', () => {
  it('ignora el operador final', () => {
    expect(evaluarParcial('181538+')).toEqual({ ok: true, valor: 181538 });
  });
  it('cierra paréntesis abiertos', () => {
    expect(evaluarParcial('(2+3')).toEqual({ ok: true, valor: 5 });
    expect(evaluarParcial('2*(')).toEqual({ ok: true, valor: 2 });
  });
  it('vacío es cero', () => {
    expect(evaluarParcial('')).toEqual({ ok: true, valor: 0 });
  });
});

describe('tieneOperacion', () => {
  it('distingue números sueltos de operaciones', () => {
    expect(tieneOperacion('50000')).toBe(false);
    expect(tieneOperacion('50k')).toBe(false);
    expect(tieneOperacion('-5')).toBe(false);
    expect(tieneOperacion('5+3')).toBe(true);
    expect(tieneOperacion('(5)')).toBe(true);
  });
});
