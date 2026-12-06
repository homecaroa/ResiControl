import type { DateKey } from '../domain/types';

/**
 * Política de fechas:
 * - "Hoy" y la hora se calculan SIEMPRE en Europe/Madrid, aunque el dispositivo
 *   tenga otra zona configurada.
 * - La aritmética (sumar días, día de la semana, diferencias) opera sobre claves
 *   YYYY-MM-DD en UTC puro: sin horario de verano ni desplazamientos de zona.
 */
export const APP_TIME_ZONE = 'Europe/Madrid';

const pad = (n: number) => String(n).padStart(2, '0');

const partsFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

function madridParts(d: Date): { y: number; m: number; d: number; h: number } {
  const p: Record<string, string> = {};
  for (const { type, value } of partsFmt.formatToParts(d)) p[type] = value;
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour) };
}

/** Fecha civil en España del instante dado. */
export function toDateKey(instant: Date): DateKey {
  const { y, m, d } = madridParts(instant);
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function todayKey(now: Date = new Date()): DateKey {
  return toDateKey(now);
}

export function madridHour(now: Date = new Date()): number {
  return madridParts(now).h;
}

function keyToUtc(key: DateKey): number {
  const [y = 1970, m = 1, d = 1] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function utcToKey(ms: number): DateKey {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const DAY_MS = 86_400_000;

export function addDays(key: DateKey, days: number): DateKey {
  return utcToKey(keyToUtc(key) + days * DAY_MS);
}

export const minKey = (a: DateKey, b: DateKey) => (a < b ? a : b);
export const maxKey = (a: DateKey, b: DateKey) => (a > b ? a : b);

export function isSameLocalDay(iso: string, key: DateKey): boolean {
  return toDateKey(new Date(iso)) === key;
}

const longFmt = new Intl.DateTimeFormat('es-ES', {
  timeZone: APP_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
// Las claves se convierten a medianoche UTC, así que se formatean en UTC.
const shortKeyFmt = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const dateTimeFmt = new Intl.DateTimeFormat('es-ES', {
  timeZone: APP_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function formatLongDate(now: Date): string {
  return capitalize(longFmt.format(now));
}

export function formatDateTime(iso: string): string {
  return dateTimeFmt.format(new Date(iso));
}

/** "Hoy", "Mañana", "Ayer" o fecha corta. */
export function formatRelativeDay(key: DateKey, today: DateKey = todayKey()): string {
  if (key === today) return 'Hoy';
  if (key === addDays(today, 1)) return 'Mañana';
  if (key === addDays(today, -1)) return 'Ayer';
  return capitalize(shortKeyFmt.format(new Date(keyToUtc(key))));
}

export function greeting(now: Date): string {
  const h = madridHour(now);
  if (h >= 6 && h < 14) return 'Buenos días';
  if (h >= 14 && h < 21) return 'Buenas tardes';
  return 'Buenas noches';
}
