import { emptyRoute } from '../domain/route';
import { describe, expect, it } from 'vitest';
import { applyEdit, createTask, withStatus } from '../domain/taskOps';
import type { TaskEdit } from '../domain/types';
import { reducer } from '../store/state';

const T0 = '2026-12-04T09:00:00.000Z';
const T1 = '2026-12-04T10:00:00.000Z';
const T2 = '2026-12-04T11:00:00.000Z';
const T3 = '2026-12-05T08:00:00.000Z';
const TODAY = '2026-12-04';

const task = () => createTask({ residenceId: 'la-paz', categoryId: 'frio', title: '  Insulina  ' }, 'e1', TODAY, T0);

describe('tarea puntual (no se repite)', () => {
  it('se crea para hoy, pendiente, prioridad normal, y con historial inicial', () => {
    const t = task();
    expect(t).toMatchObject({
      title: 'Insulina',
      status: 'pendiente',
      priority: 'normal',
      dueDate: TODAY,
      statusHistory: [{ status: 'pendiente', at: T0 }],
    });
  });

  it('la crea el reducer con la fecha de hoy y no se duplica con el mismo id', () => {
    const add = { type: 'addTask', id: 'a', today: TODAY, now: T0, input: { residenceId: 'anide', categoryId: 'otros', title: 'A' } } as const;
    const s = reducer(reducer({ tasks: [], notes: {}, route: emptyRoute }, add), add);
    expect(s.tasks).toHaveLength(1);
    expect(s.tasks[0]!.dueDate).toBe(TODAY);
  });
});

describe('estados e historial', () => {
  it('completar fija completedAt y acumula historial', () => {
    const t = withStatus(task(), 'completada', T1);
    expect(t.completedAt).toBe(T1);
    expect(t.statusHistory.map((h) => h.status)).toEqual(['pendiente', 'completada']);
  });

  it('cancelar quita completedAt pero el historial lo conserva todo', () => {
    const t = withStatus(withStatus(task(), 'completada', T1), 'cancelada', T2);
    expect(t.completedAt).toBeUndefined();
    expect(t.statusHistory).toEqual([
      { status: 'pendiente', at: T0 },
      { status: 'completada', at: T1 },
      { status: 'cancelada', at: T2 },
    ]);
  });

  it('volver a pendiente reabre la tarea sin borrar el historial', () => {
    const t = withStatus(withStatus(task(), 'completada', T1), 'pendiente', T2);
    expect(t.status).toBe('pendiente');
    expect(t.completedAt).toBeUndefined();
    expect(t.statusHistory).toHaveLength(3);
  });

  it('poner el mismo estado no añade entradas', () => {
    const t = task();
    expect(withStatus(t, 'pendiente', T1)).toBe(t);
  });
});

describe('edición completa', () => {
  const edit: TaskEdit = {
    title: 'Insulina y tiras',
    residenceId: 'el-pilar',
    categoryId: 'encargos-generales',
    priority: 'alta',
    status: 'completada',
    notes: '  Dejar en recepción  ',
  };

  it('modifica descripción, residencia, categoría, prioridad, estado y notas', () => {
    expect(applyEdit(task(), edit, T3)).toMatchObject({
      title: 'Insulina y tiras',
      residenceId: 'el-pilar',
      categoryId: 'encargos-generales',
      priority: 'alta',
      status: 'completada',
      notes: 'Dejar en recepción',
      completedAt: T3,
      updatedAt: T3,
    });
  });

  it('conserva id, fecha, creación e historial previo', () => {
    const original = withStatus(task(), 'completada', T1);
    const t = applyEdit(original, { ...edit, status: 'cancelada' }, T3);
    expect(t).toMatchObject({ id: 'e1', dueDate: TODAY, createdAt: T0 });
    expect(t.statusHistory.slice(0, 2)).toEqual(original.statusHistory);
  });

  it('permite quitar las notas; una descripción vacía no borra el título', () => {
    const t = applyEdit(applyEdit(task(), edit, T1), { ...edit, title: '   ', notes: '' }, T2);
    expect(t.notes).toBeUndefined();
    expect('notes' in t).toBe(false);
    expect(t.title).toBe('Insulina y tiras');
  });

  it('a través del reducer solo cambia la tarea editada', () => {
    const mk = (id: string) => ({ type: 'addTask', id, today: TODAY, now: T0, input: { residenceId: 'anide', categoryId: 'otros', title: id } }) as const;
    let s = reducer(reducer({ tasks: [], notes: {}, route: emptyRoute }, mk('a')), mk('b'));
    const b = s.tasks[1];
    s = reducer(s, { type: 'editTask', id: 'a', edit: { ...edit, title: 'A2' }, now: T1 });
    expect(s.tasks[0]!.title).toBe('A2');
    expect(s.tasks[1]).toBe(b);
  });
});
