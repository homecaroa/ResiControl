import { addDays, toDateKey } from '../lib/dates';
import type { DateKey, Task } from './types';

/** Días que se conservan las tareas terminadas (completadas o canceladas). Decisión del usuario: 1 mes. */
export const HISTORY_DAYS = 30;

/** Día (en España) en que la tarea pasó a su estado actual. Editar notas o la descripción no lo cambia. */
function closedOn(task: Task): DateKey {
  return toDateKey(new Date(task.statusHistory.at(-1)?.at ?? task.updatedAt));
}

/**
 * Una tarea terminada caduca cuando su cierre fue hace más de HISTORY_DAYS días
 * (cerrada el día D: se ve hasta D+30 y desaparece en D+31).
 * Las pendientes no caducan nunca: jamás se borra sola una tarea por hacer.
 */
export function isExpired(task: Task, today: DateKey): boolean {
  return task.status !== 'pendiente' && closedOn(task) < addDays(today, -HISTORY_DAYS);
}

/** Devuelve el mismo array si no hay nada que borrar (así no se reescribe nada). */
export function pruneHistory(tasks: Task[], today: DateKey): Task[] {
  const kept = tasks.filter((t) => !isExpired(t, today));
  return kept.length === tasks.length ? tasks : kept;
}
