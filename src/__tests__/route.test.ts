import { describe, expect, it, vi } from 'vitest';
import { RESIDENCES } from '../data/residences';
import { emptyRoute, orderResidences, stopStatus, toggleVisited, visitedToday } from '../domain/route';
import { makeBackup, parseBackup } from '../store/backup';
import { createMemoryRepository, persistDiff } from '../store/repository';
import { emptyState, reducer } from '../store/state';

const ids = (order: string[]) => orderResidences(order).map((r) => r.id);
const DEFAULT = RESIDENCES.map((r) => r.id);

describe('orden de la ruta', () => {
  it('sin orden guardado: el orden por defecto', () => expect(ids([])).toEqual(DEFAULT));

  it('respeta el orden guardado', () => {
    const custom = [...DEFAULT].reverse();
    expect(ids(custom)).toEqual(custom);
  });

  it('las que falten van al final y se ignoran ids desconocidos o repetidos', () => {
    expect(ids(['la-salud', 'no-existe', 'anide', 'la-salud'])).toEqual([
      'la-salud',
      'anide',
      ...DEFAULT.filter((x) => x !== 'la-salud' && x !== 'anide'),
    ]);
  });
});

describe('visitadas del día', () => {
  it('marcar y desmarcar', () => {
    let r = toggleVisited(emptyRoute, 'anide', '2026-12-09');
    expect([...visitedToday(r, '2026-12-09')]).toEqual(['anide']);
    r = toggleVisited(r, 'anide', '2026-12-09');
    expect(visitedToday(r, '2026-12-09').size).toBe(0);
  });

  it('al día siguiente no cuentan, y marcar empieza de cero', () => {
    const ayer = toggleVisited(emptyRoute, 'anide', '2026-12-08');
    expect(visitedToday(ayer, '2026-12-09').size).toBe(0);
    expect(toggleVisited(ayer, 'la-paz', '2026-12-09').visited).toEqual({ date: '2026-12-09', ids: ['la-paz'] });
  });

  it('el reducer reordena y marca sin tocar las tareas', () => {
    let s = reducer(emptyState, { type: 'reorderRoute', order: ['la-paz', 'anide'] });
    s = reducer(s, { type: 'toggleVisited', residenceId: 'anide', today: '2026-12-09' });
    expect(s.route).toEqual({ order: ['la-paz', 'anide'], visited: { date: '2026-12-09', ids: ['anide'] } });
    expect(s.tasks).toBe(emptyState.tasks);
  });
});

describe('estado de cada parada', () => {
  it.each([
    [3, false, 'repartir'],
    [3, true, 'quedan'],
    [0, true, 'hecha'],
    [0, false, 'nada'],
  ] as const)('%i pendientes, visitada=%s → %s', (pending, visited, expected) => {
    expect(stopStatus(pending, visited)).toBe(expected);
  });
});

describe('persistencia y copia de la ruta', () => {
  it('persistDiff guarda la ruta solo si cambia', async () => {
    const repo = createMemoryRepository();
    const put = vi.spyOn(repo, 'putRoute');
    await persistDiff(emptyState, { ...emptyState, notes: { anide: 'x' } }, repo);
    expect(put).not.toHaveBeenCalled();
    const next = reducer(emptyState, { type: 'reorderRoute', order: ['anide'] });
    await persistDiff(emptyState, next, repo);
    expect(put).toHaveBeenCalledWith(next.route);
  });

  it('la copia incluye la ruta y la restaura', () => {
    const route = { order: ['la-salud', 'anide'], visited: { date: '2026-12-09', ids: ['anide'] } };
    const parsed = parseBackup(JSON.stringify(makeBackup({ ...emptyState, route }, '2026-12-09T10:00:00.000Z')));
    expect(parsed.state.route).toEqual(route);
  });

  it('una copia anterior (sin ruta) se restaura con la ruta por defecto', () => {
    const { route: _omit, ...old } = makeBackup(emptyState, '2026-12-09T10:00:00.000Z');
    expect(parseBackup(JSON.stringify(old)).state.route).toEqual(emptyRoute);
  });

  it('rechaza una ruta con residencias desconocidas', () => {
    const bad = { ...makeBackup(emptyState, '2026-12-09T10:00:00.000Z'), route: { order: ['x'], visited: { date: '', ids: [] } } };
    expect(() => parseBackup(JSON.stringify(bad))).toThrow(/residencias desconocidas/);
  });
});
