import { emptyRoute, type RouteState } from '../domain/route';
import type { Task } from '../domain/types';
import type { AppState } from './state';

/**
 * Contrato de persistencia. Asíncrono y granular: la UI y el reducer no saben
 * si los datos van a IndexedDB (Dexie) o a memoria.
 */
export interface DataRepository {
  /** device: queda guardado en el móvil. memory: se pierde al cerrar la app. */
  readonly kind: 'device' | 'memory';
  load(): Promise<AppState>;
  putTask(task: Task): Promise<void>;
  deleteTask(id: string): Promise<void>;
  putNote(residenceId: string, text: string): Promise<void>;
  putRoute(route: RouteState): Promise<void>;
  /** Sustituye todos los datos (restaurar copia de seguridad). Atómico en Dexie. */
  replaceAll(state: AppState): Promise<void>;
}

/** Respaldo si el navegador no permite guardar (p. ej. visor de artifacts): los datos viven mientras la app está abierta. */
export function createMemoryRepository(): DataRepository {
  const tasks = new Map<string, Task>();
  const notes = new Map<string, string>();
  let route = emptyRoute;
  return {
    kind: 'memory',
    load: async () => ({
      tasks: [...tasks.values()],
      notes: Object.fromEntries(notes),
      route,
    }),
    putTask: async (t) => void tasks.set(t.id, t),
    deleteTask: async (id) => void tasks.delete(id),
    putNote: async (id, text) => void notes.set(id, text),
    putRoute: async (r) => {
      route = r;
    },
    replaceAll: async (s) => {
      route = s.route;
      tasks.clear();
      notes.clear();
      for (const t of s.tasks) tasks.set(t.id, t);
      for (const [k, v] of Object.entries(s.notes)) notes.set(k, v);
    },
  };
}

/**
 * Escribe solo lo que cambió entre dos estados (comparando por referencia).
 * Rechaza si alguna escritura falla, para poder avisar al usuario.
 */
export async function persistDiff(prev: AppState, next: AppState, repo: DataRepository): Promise<void> {
  const ops: Promise<void>[] = [];
  if (prev.tasks !== next.tasks) {
    const before = new Map(prev.tasks.map((t) => [t.id, t]));
    for (const t of next.tasks) {
      if (before.get(t.id) !== t) ops.push(repo.putTask(t));
      before.delete(t.id);
    }
    for (const id of before.keys()) ops.push(repo.deleteTask(id));
  }
  if (prev.notes !== next.notes) {
    for (const [k, v] of Object.entries(next.notes)) if (prev.notes[k] !== v) ops.push(repo.putNote(k, v));
  }
  if (prev.route !== next.route) ops.push(repo.putRoute(next.route));
  await Promise.all(ops);
}
