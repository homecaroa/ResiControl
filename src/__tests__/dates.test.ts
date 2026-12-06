import { describe, expect, it } from 'vitest';
import { addDays, greeting, todayKey } from '../lib/dates';

describe('fechas en hora de España', () => {
  it('el día cambia a medianoche de Madrid, no a medianoche UTC (invierno, UTC+1)', () => {
    expect(todayKey(new Date('2026-12-04T22:59:59Z'))).toBe('2026-12-04');
    expect(todayKey(new Date('2026-12-04T23:00:00Z'))).toBe('2026-12-05');
  });

  it('el día cambia a medianoche de Madrid en verano (UTC+2)', () => {
    expect(todayKey(new Date('2026-07-01T21:59:59Z'))).toBe('2026-07-01');
    expect(todayKey(new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02');
  });

  it('el saludo usa la hora de Madrid', () => {
    expect(greeting(new Date('2026-12-04T07:30:00Z'))).toBe('Buenos días'); // 08:30 Madrid
    expect(greeting(new Date('2026-12-04T21:30:00Z'))).toBe('Buenas noches'); // 22:30 Madrid
  });

  it('la aritmética de fechas no se ve afectada por el cambio de hora', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
