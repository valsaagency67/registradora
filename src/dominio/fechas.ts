/**
 * Fechas de Registradora.
 *
 * Una fecha de movimiento es un TEXTO "AAAA-MM-DD" (por ejemplo "2026-11-27"),
 * sin hora. Así un gasto del 27 sigue siendo del 27 aunque cambies de zona
 * horaria o viajes. "Hoy" siempre se calcula en la hora de Colombia.
 */

export const ZONA_HORARIA = 'America/Bogota';

const formatoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** La fecha de hoy en Colombia: "2026-11-27". */
export function hoyISO(ahora: Date = new Date()): string {
  const partes = Object.fromEntries(formatoDia.formatToParts(ahora).map((p) => [p.type, p.value]));
  return `${partes.year}-${partes.month}-${partes.day}`;
}

/** ¿Es un texto "AAAA-MM-DD" que corresponde a un día real? */
export function esFechaISO(valor: unknown): valor is string {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [a, m, d] = valor.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

/** Suma (o resta, con negativos) días a una fecha "AAAA-MM-DD". */
export function sumarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** "Hoy", "Ayer" o algo como "vie, 27 nov" (con año si no es el actual). */
export function etiquetaDia(iso: string, hoy: string): string {
  if (iso === hoy) return 'Hoy';
  if (iso === sumarDias(hoy, -1)) return 'Ayer';
  const mismoAnio = iso.slice(0, 4) === hoy.slice(0, 4);
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(mismoAnio ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}
