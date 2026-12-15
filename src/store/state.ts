import { pruneHistory } from '../domain/retention';
import { emptyRoute, toggleSelected, toggleVisited, type RouteState } from '../domain/route';
import { applyEdit, createTask, withStatus } from '../domain/taskOps';
import type { DateKey, NewTask, Task, TaskEdit, TaskStatus } from '../domain/types';

export interface AppState {
  tasks: Task[];
  notes: Record<string, string>;
  route: RouteState;
}

export const emptyState: AppState = { tasks: [], notes: {}, route: emptyRoute };

/**
 * Acciones. Las que dependen del reloj o de ids aleatorios los reciben ya
 * calculados: el reducer es puro y puede ejecutarse dos veces (StrictMode) sin efectos.
 */
export type Action =
  | { type: 'load'; state: AppState }
  | { type: 'addTask'; input: NewTask; id: string; today: DateKey; now: string }
  | { type: 'setStatus'; id: string; status: TaskStatus; now: string }
  | { type: 'editTask'; id: string; edit: TaskEdit; now: string }
  | { type: 'deleteTask'; id: string }
  | { type: 'saveNote'; residenceId: string; text: string }
  /** Borra el historial de más de un mes (ver domain/retention). */
  | { type: 'pruneHistory'; today: DateKey }
  | { type: 'reorderRoute'; order: string[] }
  | { type: 'toggleVisited'; residenceId: string; today: DateKey }
  | { type: 'toggleSelected'; residenceId: string; today: DateKey };

const mapTask = (s: AppState, id: string, fn: (t: Task) => Task): AppState => ({
  ...s,
  tasks: s.tasks.map((t) => (t.id === id ? fn(t) : t)),
});

export function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'load':
      return a.state;
    case 'addTask':
      if (s.tasks.some((t) => t.id === a.id)) return s;
      return { ...s, tasks: [...s.tasks, createTask(a.input, a.id, a.today, a.now)] };
    case 'setStatus':
      return mapTask(s, a.id, (t) => withStatus(t, a.status, a.now));
    case 'editTask':
      return mapTask(s, a.id, (t) => applyEdit(t, a.edit, a.now));
    case 'deleteTask':
      return { ...s, tasks: s.tasks.filter((t) => t.id !== a.id) };
    case 'saveNote':
      return { ...s, notes: { ...s.notes, [a.residenceId]: a.text } };
    case 'pruneHistory': {
      const tasks = pruneHistory(s.tasks, a.today);
      return tasks === s.tasks ? s : { ...s, tasks };
    }
    case 'reorderRoute':
      return { ...s, route: { ...s.route, order: a.order } };
    case 'toggleVisited':
      return { ...s, route: toggleVisited(s.route, a.residenceId, a.today) };
    case 'toggleSelected':
      return { ...s, route: toggleSelected(s.route, a.residenceId, a.today) };
  }
}
