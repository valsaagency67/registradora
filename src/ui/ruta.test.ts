import { describe, expect, it } from 'vitest';
import { parametrosDesdeHash, rutaDesdeHash } from './ruta';

describe('rutaDesdeHash', () => {
  it('reconoce las pantallas', () => {
    expect(rutaDesdeHash('#/agregar')).toBe('agregar');
    expect(rutaDesdeHash('#/ajustes')).toBe('ajustes');
    expect(rutaDesdeHash('#/movimientos')).toBe('movimientos');
    expect(rutaDesdeHash('#/cuentas')).toBe('cuentas');
    expect(rutaDesdeHash('#/resumen')).toBe('resumen');
    expect(rutaDesdeHash('#/importar')).toBe('importar');
    expect(rutaDesdeHash('#/rapido')).toBe('rapido');
    expect(rutaDesdeHash('#/wallet')).toBe('wallet');
  });

  it('va a Inicio si la dirección está vacía o no existe', () => {
    expect(rutaDesdeHash('')).toBe('inicio');
    expect(rutaDesdeHash('#/')).toBe('inicio');
    expect(rutaDesdeHash('#/no-existe')).toBe('inicio');
  });

  it('ignora parámetros extra (para el atajo de Android y futuros enlaces)', () => {
    expect(rutaDesdeHash('#/agregar?tipo=gasto')).toBe('agregar');
  });
});

describe('parametrosDesdeHash', () => {
  it('lee los parámetros', () => {
    expect(parametrosDesdeHash('#/agregar?tipo=ingreso').get('tipo')).toBe('ingreso');
  });
  it('sin parámetros está vacío', () => {
    expect(parametrosDesdeHash('#/agregar').get('tipo')).toBeNull();
  });
});
