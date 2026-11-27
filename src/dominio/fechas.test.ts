import { describe, expect, it } from 'vitest';
import { esFechaISO, etiquetaDia, fechaCorta, hoyISO, sumarDias, textoHace } from './fechas';

describe('fechaCorta', () => {
  it('día, mes abreviado y año', () => {
    expect(fechaCorta('2026-11-27')).toBe('27 nov 2026');
    expect(fechaCorta('2026-01-05')).toBe('5 ene 2026');
  });
});

describe('textoHace', () => {
  const ahora = Date.parse('2026-11-27T20:00:00Z');
  const hace = (ms: number) => textoHace(ahora - ms, ahora);
  it('escala de momento a minutos, horas y días', () => {
    expect(hace(10_000)).toBe('hace un momento');
    expect(hace(5 * 60_000)).toBe('hace 5 min');
    expect(hace(60 * 60_000)).toBe('hace 1 hora');
    expect(hace(3 * 3_600_000)).toBe('hace 3 horas');
    expect(hace(86_400_000)).toBe('hace 1 día');
    expect(hace(9 * 86_400_000)).toBe('hace 9 días');
  });
  it('un reloj adelantado no da valores negativos', () => {
    expect(textoHace(ahora + 5000, ahora)).toBe('hace un momento');
  });
});

describe('hoyISO (hora de Colombia, UTC-5)', () => {
  it('de noche en Colombia todavía es el mismo día', () => {
    // 03:30 UTC del 28 = 22:30 del 27 en Bogotá
    expect(hoyISO(new Date('2026-11-28T03:30:00Z'))).toBe('2026-11-27');
  });
  it('de mañana ya es el día nuevo', () => {
    expect(hoyISO(new Date('2026-11-28T05:00:00Z'))).toBe('2026-11-28');
  });
});

describe('esFechaISO', () => {
  it('acepta días reales', () => {
    expect(esFechaISO('2026-11-27')).toBe(true);
    expect(esFechaISO('2028-02-29')).toBe(true);
  });
  it('rechaza días imposibles y otros formatos', () => {
    expect(esFechaISO('2026-02-30')).toBe(false);
    expect(esFechaISO('2027-02-29')).toBe(false);
    expect(esFechaISO('27/11/2026')).toBe(false);
    expect(esFechaISO(20261127)).toBe(false);
  });
});

describe('sumarDias', () => {
  it('cruza meses y años', () => {
    expect(sumarDias('2026-11-30', 1)).toBe('2026-12-01');
    expect(sumarDias('2026-01-01', -1)).toBe('2025-12-31');
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('etiquetaDia', () => {
  it('Hoy y Ayer', () => {
    expect(etiquetaDia('2026-11-27', '2026-11-27')).toBe('Hoy');
    expect(etiquetaDia('2026-11-26', '2026-11-27')).toBe('Ayer');
  });
  it('otros días muestran el número; otro año muestra el año', () => {
    expect(etiquetaDia('2026-11-20', '2026-11-27')).toContain('20');
    expect(etiquetaDia('2025-03-05', '2026-11-27')).toContain('2025');
  });
});
