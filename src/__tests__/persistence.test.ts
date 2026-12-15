import { emptyRoute } from '../domain/route';
import { describe, expect, it, vi } from 'vitest';
import { createTask, withStatus } from '../domain/taskOps';
import { makeBackup, parseBackup } from '../store/backup';
import { createMemoryRepository, persistDiff, type DataRepository } from '../store/repository';
import type { AppState } from '../store/state';

const T0 = '2026-12-04T09:00:00.000Z';
const T1 = '2026-12-04T10:00:00.000Z';
const a = createTask({ residenceId: 'la-paz', categoryId: 'frio', title: 'Insulina' }, 'a', '2026-12-04', T0);
const b = { ...withStatus(createTask({ residenceId: 'anide', categoryId: 'otros', title: 'B' }, 'b', '2026-12-04', T0), 'completada', T1), notes: 'Recepción' };
const state: AppState = { tasks: [a, b], notes: { 'la-paz': 'Garaje' }, route: { order: ['anide', 'la-paz'], selected: { date: '2026-12-04', ids: ['anide'] }, visited: { date: '2026-12-04', ids: ['anide'] } } };
const json = (o: unknown) => JSON.stringify(o);

describe('copia de seguridad', () => {
  it('exportar y restaurar devuelve exactamente los mismos datos', () => {
    const parsed = parseBackup(json(makeBackup(state, T1)));
    expect(parsed.state).toEqual(state);
    expect(parsed.exportedAt).toBe(T1);
  });

  it('descarta campos ajenos a una tarea', () => {
    const backup = makeBackup({ ...state, tasks: [{ ...a, extra: 'x' } as typeof a] }, T1);
    expect(parseBackup(json(backup)).state.tasks[0]).not.toHaveProperty('extra');
  });

  it.each([
    ['no es JSON', 'hola', /no es JSON/],
    ['otro formato', json({ format: 'otra-app', version: 1 }), /no es una copia/],
    ['otra versión', json({ ...makeBackup(state, T1), version: 99 }), /versión distinta/],
    ['residencia desconocida', json(makeBackup({ ...state, tasks: [{ ...a, residenceId: 'x' }] }, T1)), /residencia desconocida/],
    ['categoría desconocida', json(makeBackup({ ...state, tasks: [{ ...a, categoryId: 'x' as never }] }, T1)), /categoría desconocida/],
    ['estado desconocido', json(makeBackup({ ...state, tasks: [{ ...a, status: 'x' as never }] }, T1)), /estado desconocido/],
    ['día mal formado', json(makeBackup({ ...state, tasks: [{ ...a, dueDate: '4/12/2026' }] }, T1)), /día no válido/],
    ['sin historial', json(makeBackup({ ...state, tasks: [{ ...a, statusHistory: [] }] }, T1)), /historial/],
    ['ids repetidos', json(makeBackup({ ...state, tasks: [a, a] }, T1)), /repetidas/],
    ['nota de residencia desconocida', json(makeBackup({ ...state, notes: { x: 'y' } }, T1)), /notas no válidas/],
  ])('rechaza: %s', (_, text, err) => {
    expect(() => parseBackup(text)).toThrow(err);
  });
});

describe('persistDiff', () => {
  it('escribe solo lo que cambia', async () => {
    const repo = createMemoryRepository();
    const spy = { put: vi.spyOn(repo, 'putTask'), del: vi.spyOn(repo, 'deleteTask'), note: vi.spyOn(repo, 'putNote') };
    const a2 = withStatus(a, 'completada', T1);
    await persistDiff(state, { ...state, tasks: [a2], notes: { ...state.notes, anide: 'Nueva' } }, repo);
    expect(spy.put.mock.calls.map(([t]) => t.id)).toEqual(['a']);
    expect(spy.del.mock.calls).toEqual([['b']]);
    expect(spy.note.mock.calls).toEqual([['anide', 'Nueva']]);
  });

  it('rechaza si falla una escritura (para avisar al usuario)', async () => {
    const repo: DataRepository = { ...createMemoryRepository(), putTask: () => Promise.reject(new Error('disco lleno')) };
    await expect(persistDiff({ tasks: [], notes: {}, route: emptyRoute }, state, repo)).rejects.toThrow('disco lleno');
  });

  it('replaceAll sustituye todo', async () => {
    const repo = createMemoryRepository();
    await repo.putTask(b);
    await repo.replaceAll({ tasks: [a], notes: {}, route: emptyRoute });
    expect(await repo.load()).toEqual({ tasks: [a], notes: {}, route: emptyRoute });
  });
});
