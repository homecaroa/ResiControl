import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { AddTaskSheet, type AddTaskDefaults } from './AddTaskSheet';
import { EditTaskSheet } from './EditTaskSheet';

type Sheet =
  | { kind: 'add'; defaults: AddTaskDefaults }
  | { kind: 'edit'; taskId: string };

interface TaskFormsValue {
  openAddTask(defaults?: AddTaskDefaults): void;
  openEditTask(taskId: string): void;
}

const TaskFormsContext = createContext<TaskFormsValue | null>(null);

/** Hojas de alta/edición únicas para toda la app, abribles desde cualquier pantalla. */
export function TaskFormsProvider({ children }: { children: ReactNode }) {
  // `key` reinicia el formulario cada vez que se abre.
  const [state, setState] = useState<{ sheet: Sheet | null; key: number }>({ sheet: null, key: 0 });
  const open = useCallback((sheet: Sheet) => setState((s) => ({ sheet, key: s.key + 1 })), []);
  const close = useCallback(() => setState((s) => ({ ...s, sheet: null })), []);

  const value = useMemo<TaskFormsValue>(
    () => ({
      openAddTask: (defaults = {}) => open({ kind: 'add', defaults }),
      openEditTask: (taskId) => open({ kind: 'edit', taskId }),
    }),
    [open],
  );

  const { sheet, key } = state;
  return (
    <TaskFormsContext.Provider value={value}>
      {children}
      {sheet?.kind === 'add' && <AddTaskSheet key={key} open defaults={sheet.defaults} onClose={close} />}
      {sheet?.kind === 'edit' && <EditTaskSheet key={key} open taskId={sheet.taskId} onClose={close} />}
    </TaskFormsContext.Provider>
  );
}

export function useTaskForms(): TaskFormsValue {
  const ctx = useContext(TaskFormsContext);
  if (!ctx) throw new Error('useTaskForms debe usarse dentro de <TaskFormsProvider>');
  return ctx;
}
