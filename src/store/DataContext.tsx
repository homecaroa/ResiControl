import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { DateKey, NewTask, Task, TaskEdit, TaskStatus } from '../domain/types';
import { newId } from '../lib/id';
import { todayKey } from '../lib/dates';
import { persistDiff, type DataRepository } from './repository';
import { emptyState, reducer, type AppState } from './state';

interface DataContextValue {
  ready: boolean;
  /** Fecha actual en España; cambia sola al pasar la medianoche ("Hechas hoy", vencidas). */
  today: DateKey;
  tasks: readonly Task[];
  notes: Readonly<Record<string, string>>;
  /** Tarea para hoy (no se repite). */
  addTask(input: NewTask): void;
  /** Pendiente → completada; cualquier otro estado → pendiente. */
  toggleTask(id: string): void;
  setStatus(id: string, status: TaskStatus): void;
  editTask(id: string, edit: TaskEdit): void;
  deleteTask(id: string): void;
  saveNote(residenceId: string, text: string): void;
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

  useEffect(() => {
    let cancelled = false;
    void repository.load().then((loaded) => {
      if (cancelled) return;
      persisted.current = loaded;
      dispatch({ type: 'load', state: loaded });
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [repository]);

  // Persistencia: escribe solo las diferencias respecto a lo último guardado.
  useEffect(() => {
    if (!ready || !persisted.current || persisted.current === state) return;
    persistDiff(persisted.current, state, repository);
    persisted.current = state;
  }, [ready, state, repository]);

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
  const value = useMemo<DataContextValue>(
    () => ({
      ready,
      today,
      tasks: state.tasks,
      notes: state.notes,
      addTask,
      toggleTask,
      setStatus,
      editTask,
      deleteTask,
      saveNote,
    }),
    [ready, today, state, addTask, toggleTask, setStatus, editTask, deleteTask, saveNote],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData debe usarse dentro de <DataProvider>');
  return ctx;
}
