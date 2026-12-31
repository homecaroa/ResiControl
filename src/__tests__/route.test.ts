import { describe, expect, it, vi } from 'vitest';
import { RESIDENCES } from '../data/residences';
import { emptyRoute, normalizeRoute, orderResidences, selectedToday, stopStatus, toggleSelected, toggleVisited, visitedToday } from '../domain/route';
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

  it('un punto nuevo (Casa Antonio Jefe) aparece al final de una ruta ya ordenada', () => {
    const saved = DEFAULT.filter((x) => x !== 'casa-antonio-jefe').reverse();
    expect(ids(saved)).toEqual([...saved, 'casa-antonio-jefe']);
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
    expect(s.route).toEqual({ order: ['la-paz', 'anide'], selected: { date: '', ids: [] }, visited: { date: '2026-12-09', ids: ['anide'] } });
    expect(s.tasks).toBe(emptyState.tasks);
  });
});

describe('elegir el reparto del día', () => {
  it('cada día empieza sin nada elegido', () => {
    expect(selectedToday(emptyRoute, '2026-12-15').size).toBe(0);
    const ayer = toggleSelected(emptyRoute, 'anide', '2026-12-14');
    expect(selectedToday(ayer, '2026-12-15').size).toBe(0);
  });

  it('añadir y quitar', () => {
    let r = toggleSelected(emptyRoute, 'anide', '2026-12-15');
    r = toggleSelected(r, 'la-paz', '2026-12-15');
    expect([...selectedToday(r, '2026-12-15')]).toEqual(['anide', 'la-paz']);
    r = toggleSelected(r, 'anide', '2026-12-15');
    expect([...selectedToday(r, '2026-12-15')]).toEqual(['la-paz']);
  });

  it('quitar una residencia del reparto borra también su visita', () => {
    let r = toggleSelected(emptyRoute, 'anide', '2026-12-15');
    r = toggleVisited(r, 'anide', '2026-12-15');
    r = toggleSelected(r, 'anide', '2026-12-15');
    expect(visitedToday(r, '2026-12-15').size).toBe(0);
    r = toggleSelected(r, 'anide', '2026-12-15'); // volver a añadirla empieza sin visitar
    expect(visitedToday(r, '2026-12-15').has('anide')).toBe(false);
  });

  it('una ruta guardada por una versión anterior (sin selección) conserva el orden y empieza de cero', () => {
    const old = { order: ['anide', 'la-paz'], visited: { date: '2026-12-15', ids: ['anide'] } };
    expect(normalizeRoute(old)).toEqual({ order: ['anide', 'la-paz'], selected: { date: '', ids: [] }, visited: { date: '', ids: [] } });
    expect(normalizeRoute(undefined)).toEqual(emptyRoute);
    const current = { order: ['anide'], selected: { date: '2026-12-15', ids: ['anide'] }, visited: { date: '2026-12-15', ids: ['anide'] } };
    expect(normalizeRoute(current)).toEqual(current);
  });
});

describe('estado de cada parada', () => {
  it.each([
    [3, false, false, 'fuera'],
    [0, false, false, 'fuera'],
    [3, false, true, 'fuera'], // visitada pero no elegida: no cuenta
    [3, true, false, 'repartir'],
    [0, true, false, 'repartir'], // elegida sin encargos: hay que pasar igual
    [3, true, true, 'quedan'],
    [0, true, true, 'hecha'],
  ] as const)('%i pendientes, elegida=%s, visitada=%s → %s', (pending, selected, visited, expected) => {
    expect(stopStatus(pending, selected, visited)).toBe(expected);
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
    const route = { order: ['la-salud', 'anide'], selected: { date: '2026-12-09', ids: ['anide', 'la-salud'] }, visited: { date: '2026-12-09', ids: ['anide'] } };
    const parsed = parseBackup(JSON.stringify(makeBackup({ ...emptyState, route }, '2026-12-09T10:00:00.000Z')));
    expect(parsed.state.route).toEqual(route);
  });

  it('una copia anterior (sin ruta) se restaura con la ruta por defecto', () => {
    const { route: _omit, ...old } = makeBackup(emptyState, '2026-12-09T10:00:00.000Z');
    expect(parseBackup(JSON.stringify(old)).state.route).toEqual(emptyRoute);
  });

  it('una copia de v0.7 (ruta sin selección) se restaura sin nada elegido', () => {
    const v07 = { ...makeBackup(emptyState, '2026-12-09T10:00:00.000Z'), route: { order: ['anide'], visited: { date: '2026-12-09', ids: [] } } };
    expect(parseBackup(JSON.stringify(v07)).state.route).toEqual({ order: ['anide'], selected: { date: '', ids: [] }, visited: { date: '', ids: [] } });
  });

  it('rechaza una ruta con residencias desconocidas', () => {
    const bad = { ...makeBackup(emptyState, '2026-12-09T10:00:00.000Z'), route: { order: ['x'], visited: { date: '', ids: [] } } };
    expect(() => parseBackup(JSON.stringify(bad))).toThrow(/residencias desconocidas/);
  });
});
