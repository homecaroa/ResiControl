import { emptyRoute } from '../domain/route';
import { describe, expect, it } from 'vitest';
import { HISTORY_DAYS, isExpired, pruneHistory } from '../domain/retention';
import { applyEdit, createTask, withStatus } from '../domain/taskOps';
import { reducer } from '../store/state';

// Cerrada el 4-dic a las 23:30 en Madrid (22:30Z).
const base = createTask({ residenceId: 'anide', categoryId: 'otros', title: 'X' }, 't', '2026-12-01', '2026-12-01T09:00:00.000Z');
const done = withStatus(base, 'completada', '2026-12-04T22:30:00.000Z');

describe('historial de un mes', () => {
  it('es de 30 días', () => expect(HISTORY_DAYS).toBe(30));

  it('se ve hasta el día 30 y desaparece el 31', () => {
    expect(isExpired(done, '2027-01-03')).toBe(false); // 4-dic + 30
    expect(isExpired(done, '2027-01-04')).toBe(true); // 4-dic + 31
  });

  it('cuenta el día de cierre en hora de España', () => {
    const lateNight = withStatus(base, 'completada', '2026-12-04T23:30:00.000Z'); // 00:30 del 5-dic en Madrid
    expect(isExpired(lateNight, '2027-01-04')).toBe(false);
    expect(isExpired(lateNight, '2027-01-05')).toBe(true);
  });

  it('las canceladas también caducan', () => {
    expect(isExpired(withStatus(base, 'cancelada', '2026-12-04T10:00:00.000Z'), '2027-01-04')).toBe(true);
  });

  it('las pendientes no caducan nunca', () => {
    expect(isExpired(base, '2030-01-01')).toBe(false);
  });

  it('editar una tarea cerrada no alarga su vida (cuenta el cambio de estado)', () => {
    const edited = applyEdit(done, { title: 'Y', residenceId: 'anide', categoryId: 'otros', priority: 'normal', status: 'completada', notes: 'n' }, '2026-12-20T10:00:00.000Z');
    expect(isExpired(edited, '2027-01-04')).toBe(true);
  });

  it('reabrir y volver a cerrar cuenta desde el último cierre', () => {
    const reclosed = withStatus(withStatus(done, 'pendiente', '2026-12-20T10:00:00.000Z'), 'completada', '2026-12-20T11:00:00.000Z');
    expect(isExpired(reclosed, '2027-01-04')).toBe(false);
  });

  it('pruneHistory devuelve el mismo array si no borra nada', () => {
    const tasks = [done, base];
    expect(pruneHistory(tasks, '2026-12-10')).toBe(tasks);
    expect(pruneHistory(tasks, '2027-01-04')).toEqual([base]);
  });

  it('el reducer no cambia el estado si no hay nada que borrar', () => {
    const s = { tasks: [done, base], notes: {}, route: emptyRoute };
    expect(reducer(s, { type: 'pruneHistory', today: '2026-12-10' })).toBe(s);
    expect(reducer(s, { type: 'pruneHistory', today: '2027-01-04' }).tasks).toEqual([base]);
  });
});
