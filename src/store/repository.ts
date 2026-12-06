import type { Task } from '../domain/types';
import type { AppState } from './state';

/**
 * Contrato de persistencia. Asíncrono y granular a propósito: la Fase 4 lo
 * implementará con IndexedDB (Dexie) sin tocar la UI ni el reducer.
 */
export interface DataRepository {
  load(): Promise<AppState>;
  putTask(task: Task): Promise<void>;
  deleteTask(id: string): Promise<void>;
  putNote(residenceId: string, text: string): Promise<void>;
}

/** Fases 1–3: los datos viven solo mientras la app está abierta. */
export function createMemoryRepository(): DataRepository {
  const tasks = new Map<string, Task>();
  const notes = new Map<string, string>();
  return {
    load: async () => ({
      tasks: [...tasks.values()],
      notes: Object.fromEntries(notes),
    }),
    putTask: async (t) => void tasks.set(t.id, t),
    deleteTask: async (id) => void tasks.delete(id),
    putNote: async (id, text) => void notes.set(id, text),
  };
}

/** Escribe solo lo que cambió entre dos estados (comparando por referencia). */
export function persistDiff(prev: AppState, next: AppState, repo: DataRepository): void {
  if (prev.tasks !== next.tasks) diff(prev.tasks, next.tasks, repo.putTask, repo.deleteTask);
  if (prev.notes !== next.notes) {
    for (const [k, v] of Object.entries(next.notes)) if (prev.notes[k] !== v) void repo.putNote(k, v);
  }
}

function diff<T extends { id: string }>(
  prev: readonly T[],
  next: readonly T[],
  put: (x: T) => Promise<void>,
  del: (id: string) => Promise<void>,
) {
  const before = new Map(prev.map((x) => [x.id, x]));
  for (const x of next) {
    if (before.get(x.id) !== x) void put(x);
    before.delete(x.id);
  }
  for (const id of before.keys()) void del(id);
}
