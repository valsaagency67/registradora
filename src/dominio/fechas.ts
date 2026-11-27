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

/** "hace un momento", "hace 5 min", "hace 3 horas", "hace 2 días". */
export function textoHace(desdeMs: number, ahoraMs: number): string {
  const min = Math.floor(Math.max(0, ahoraMs - desdeMs) / 60_000);
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  const horas = Math.floor(min / 60);
  if (horas < 24) return `hace ${horas} ${horas === 1 ? 'hora' : 'horas'}`;
  const dias = Math.floor(horas / 24);
  return `hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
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

/** Fecha fija y corta para textos: "27 nov 2026" (no cambia con el día en que se lea). */
export function fechaCorta(iso: string): string {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
      .formatToParts(new Date(`${iso}T00:00:00Z`))
      .map((p) => [p.type, p.value]),
  );
  return `${partes.day} ${partes.month.replace('.', '')} ${partes.year}`;
}
