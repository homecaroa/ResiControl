import type { DateKey, NewTask, Task, TaskEdit, TaskStatus } from './types';

export const STATUS_LABEL: Record<TaskStatus, string> = {
  pendiente: 'Pendiente',
  completada: 'Completada',
  cancelada: 'Cancelada',
};

/** Tarea para `today`: solo de ese día, no se repite. */
export function createTask(input: NewTask, id: string, today: DateKey, nowIso: string): Task {
  return {
    id,
    residenceId: input.residenceId,
    categoryId: input.categoryId,
    title: input.title.trim(),
    status: 'pendiente',
    priority: 'normal',
    dueDate: today,
    createdAt: nowIso,
    updatedAt: nowIso,
    statusHistory: [{ status: 'pendiente', at: nowIso }],
  };
}

/**
 * Cambia el estado añadiendo una entrada al historial (nunca reescribe las previas).
 * completedAt se fija al completar y se borra al volver a pendiente o cancelar.
 */
export function withStatus(task: Task, status: TaskStatus, nowIso: string): Task {
  if (task.status === status) return task;
  const { completedAt: _prev, ...rest } = task;
  return {
    ...rest,
    status,
    updatedAt: nowIso,
    ...(status === 'completada' ? { completedAt: nowIso } : {}),
    statusHistory: [...task.statusHistory, { status, at: nowIso }],
  };
}

/** Aplica una edición completa. Fecha, creación e historial previo se conservan. */
export function applyEdit(task: Task, edit: TaskEdit, nowIso: string): Task {
  const base = withStatus(task, edit.status, nowIso);
  const { notes: _n, ...rest } = base;
  const notes = edit.notes?.trim();
  return {
    ...rest,
    title: edit.title.trim() || task.title,
    residenceId: edit.residenceId,
    categoryId: edit.categoryId,
    priority: edit.priority,
    ...(notes ? { notes } : {}),
    updatedAt: nowIso,
  };
}
