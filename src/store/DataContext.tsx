import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { RouteState } from '../domain/route';
import type { DateKey, NewTask, Task, TaskEdit, TaskStatus } from '../domain/types';
import { newId } from '../lib/id';
import { todayKey } from '../lib/dates';
import { requestPersistentStorage } from './dexieRepository';
import { createMemoryRepository, persistDiff, type DataRepository } from './repository';
import { emptyState, reducer, type AppState } from './state';

/** device: se guarda en el móvil. memory: el navegador no deja guardar; se pierde al cerrar. */
export type StorageMode = DataRepository['kind'];

interface DataContextValue {
  ready: boolean;
  storage: StorageMode;
  /** El navegador se compromete a no borrar los datos para liberar espacio (null: aún no se sabe). */
  storageProtected: boolean | null;
  /** Falló alguna escritura: lo último puede no estar guardado. */
  saveError: boolean;
  /** Fecha actual en España; cambia sola al pasar la medianoche ("Hechas hoy", vencidas). */
  today: DateKey;
  tasks: readonly Task[];
  notes: Readonly<Record<string, string>>;
  route: RouteState;
  /** Tarea para hoy (no se repite). */
  addTask(input: NewTask): void;
  /** Pendiente → completada; cualquier otro estado → pendiente. */
  toggleTask(id: string): void;
  setStatus(id: string, status: TaskStatus): void;
  editTask(id: string, edit: TaskEdit): void;
  deleteTask(id: string): void;
  saveNote(residenceId: string, text: string): void;
  /** Nuevo orden de la ruta (ids de residencia). */
  reorderRoute(order: string[]): void;
  /** Marca/desmarca una residencia como visitada hoy. */
  toggleVisited(residenceId: string): void;
  /** Añade/quita una residencia del reparto de hoy. */
  toggleSelected(residenceId: string): void;
  /** Sustituye todos los datos por los de una copia ya validada. */
  replaceAll(state: AppState): Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

const nowIso = () => new Date().toISOString();

/** Re-evalúa la fecha al volver a la app y periódicamente (cruce de medianoche). */
function useToday(): DateKey {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const check = () => setToday(todayKey());
    const id = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return today;
}

export function DataProvider({ repository, children }: { repository: DataRepository; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, dispatch] = useReducer(reducer, emptyState);
  const today = useToday();
  const persisted = useRef<AppState | null>(null);
  const repo = useRef(repository);
  const [storage, setStorage] = useState<StorageMode>(repository.kind);
  const [storageProtected, setStorageProtected] = useState<boolean | null>(null);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const start = (loaded: AppState) => {
      if (cancelled) return;
      persisted.current = loaded;
      dispatch({ type: 'load', state: loaded });
      setReady(true);
    };
    repo.current = repository;
    repository
      .load()
      .then((loaded) => {
        start(loaded);
        if (repository.kind !== 'device') return setStorageProtected(false);
        void requestPersistentStorage().then((ok) => !cancelled && setStorageProtected(ok));
      })
      .catch((err: unknown) => {
        // Sin IndexedDB (navegación privada estricta, iframe aislado…): se sigue en memoria y se avisa.
        console.warn('No se puede guardar en este navegador; se usa memoria.', err);
        repo.current = createMemoryRepository();
        setStorage('memory');
        setStorageProtected(false);
        start(emptyState);
      });
    return () => {
      cancelled = true;
    };
  }, [repository]);

  // Persistencia: escribe solo las diferencias respecto a lo último guardado.
  useEffect(() => {
    if (!ready || !persisted.current || persisted.current === state) return;
    persistDiff(persisted.current, state, repo.current).catch((err: unknown) => {
      console.error('Error al guardar', err);
      setSaveError(true);
    });
    persisted.current = state;
  }, [ready, state]);

  // Historial de un mes: se limpia al abrir la app y al cambiar de día. El borrado
  // se guarda como cualquier otro cambio (persistDiff).
  useEffect(() => {
    if (ready) dispatch({ type: 'pruneHistory', today });
  }, [ready, today]);

  const replaceAll = useCallback(async (next: AppState) => {
    await repo.current.replaceAll(next); // si falla, no se toca lo que hay en pantalla
    persisted.current = next;
    dispatch({ type: 'load', state: next });
    dispatch({ type: 'pruneHistory', today: todayKey() }); // una copia antigua también respeta el mes
    setSaveError(false);
  }, []);

  const tasksRef = useRef(state.tasks);
  tasksRef.current = state.tasks;

  const addTask = useCallback(
    (input: NewTask) => dispatch({ type: 'addTask', input, id: newId(), today: todayKey(), now: nowIso() }),
    [],
  );
  const setStatus = useCallback(
    (id: string, status: TaskStatus) => dispatch({ type: 'setStatus', id, status, now: nowIso() }),
    [],
  );
  const toggleTask = useCallback(
    (id: string) => {
      const t = tasksRef.current.find((x) => x.id === id);
      if (t) setStatus(id, t.status === 'pendiente' ? 'completada' : 'pendiente');
    },
    [setStatus],
  );
  const editTask = useCallback((id: string, edit: TaskEdit) => dispatch({ type: 'editTask', id, edit, now: nowIso() }), []);
  const deleteTask = useCallback((id: string) => dispatch({ type: 'deleteTask', id }), []);
  const saveNote = useCallback((residenceId: string, text: string) => dispatch({ type: 'saveNote', residenceId, text }), []);
  const reorderRoute = useCallback((order: string[]) => dispatch({ type: 'reorderRoute', order }), []);
  const toggleVisited = useCallback(
    (residenceId: string) => dispatch({ type: 'toggleVisited', residenceId, today: todayKey() }),
    [],
  );
  const toggleSelected = useCallback(
    (residenceId: string) => dispatch({ type: 'toggleSelected', residenceId, today: todayKey() }),
    [],
  );
  const value = useMemo<DataContextValue>(
    () => ({
      ready,
      storage,
      storageProtected,
      saveError,
      today,
      tasks: state.tasks,
      notes: state.notes,
      route: state.route,
      addTask,
      toggleTask,
      setStatus,
      editTask,
      deleteTask,
      saveNote,
      reorderRoute,
      toggleVisited,
      toggleSelected,
      replaceAll,
    }),
    [ready, storage, storageProtected, saveError, today, state, addTask, toggleTask, setStatus, editTask, deleteTask, saveNote, reorderRoute, toggleVisited, toggleSelected, replaceAll],
  );

  // No se muestra nada hasta tener los datos: así nada se edita antes de cargar
  // (la carga lo pisaría) y las notas arrancan con su texto guardado. Tarda milisegundos.
  return <DataContext.Provider value={value}>{ready ? children : null}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData debe usarse dentro de <DataProvider>');
  return ctx;
}
