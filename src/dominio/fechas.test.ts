import { describe, expect, it } from 'vitest';
import { esFechaISO, etiquetaDia, hoyISO, sumarDias } from './fechas';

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
