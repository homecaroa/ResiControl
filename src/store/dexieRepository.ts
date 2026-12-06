import Dexie, { type EntityTable } from 'dexie';
import type { Task } from '../domain/types';
import type { DataRepository } from './repository';

interface NoteRow {
  residenceId: string;
  text: string;
}

/**
 * Base de datos local (IndexedDB) del dispositivo. Solo existe en este navegador:
 * no se sincroniza ni sale del móvil.
 * Para cambiar el esquema: añadir `this.version(2).stores(...)` (con `.upgrade()` si
 * hay que transformar datos); nunca modificar la versión 1.
 */
class ResiControlDB extends Dexie {
  tasks!: EntityTable<Task, 'id'>;
  notes!: EntityTable<NoteRow, 'residenceId'>;

  constructor() {
    super('resicontrol');
    this.version(1).stores({ tasks: 'id', notes: 'residenceId' });
  }
}

export function createDexieRepository(): DataRepository {
  const db = new ResiControlDB();
  return {
    kind: 'device',
    async load() {
      const [tasks, notes] = await Promise.all([db.tasks.toArray(), db.notes.toArray()]);
      return { tasks, notes: Object.fromEntries(notes.map((n) => [n.residenceId, n.text])) };
    },
    async putTask(task) {
      await db.tasks.put(task);
    },
    async deleteTask(id) {
      await db.tasks.delete(id);
    },
    async putNote(residenceId, text) {
      await db.notes.put({ residenceId, text });
    },
    async replaceAll(state) {
      await db.transaction('rw', db.tasks, db.notes, async () => {
        await db.tasks.clear();
        await db.notes.clear();
        await db.tasks.bulkPut(state.tasks);
        await db.notes.bulkPut(Object.entries(state.notes).map(([residenceId, text]) => ({ residenceId, text })));
      });
    },
  };
}

/**
 * Pide al navegador que no borre estos datos para liberar espacio. Chrome suele
 * concederlo a apps instaladas o muy usadas. Devuelve si quedan protegidos.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false;
  }
}
