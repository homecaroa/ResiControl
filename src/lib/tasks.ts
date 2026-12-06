import type { Task } from '../domain/types';

export const isPending = (t: Task) => t.status === 'pendiente';

/** Atrasadas primero (por fecha), luego urgentes, luego por creación. */
export function byDueDate(a: Task, b: Task): number {
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  if (a.priority !== b.priority) return a.priority === 'alta' ? -1 : 1;
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
}

/** Más recientes primero según el último cambio de estado. */
export function byLastChangeDesc(a: Task, b: Task): number {
  return b.updatedAt.localeCompare(a.updatedAt);
}
