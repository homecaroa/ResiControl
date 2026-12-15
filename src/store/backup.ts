import { CATEGORIES } from '../data/categories';
import { RESIDENCES } from '../data/residences';
import { emptyRoute, type DailyIds, type RouteState } from '../domain/route';
import type { CategoryId, Priority, StatusChange, Task, TaskStatus } from '../domain/types';
import type { AppState } from './state';

/** Copia de seguridad: un JSON con todas las tareas y notas. Versionado para poder evolucionar. */
export const BACKUP_FORMAT = 'resicontrol-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  tasks: Task[];
  notes: Record<string, string>;
  /** Desde v0.4. Las copias anteriores no la tienen: se restauran con la ruta por defecto. */
  route?: RouteState;
}

export function makeBackup(state: AppState, nowIso: string): Backup {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: nowIso, tasks: state.tasks, notes: state.notes, route: state.route };
}

export function backupFileName(today: string): string {
  return `resicontrol-copia-${today}.json`;
}

export interface ParsedBackup {
  state: AppState;
  exportedAt: string;
}

const STATUSES: readonly TaskStatus[] = ['pendiente', 'completada', 'cancelada'];
const PRIORITIES: readonly Priority[] = ['normal', 'alta'];
const RESIDENCE_IDS = new Set(RESIDENCES.map((r) => r.id));
const CATEGORY_IDS = new Set<string>(CATEGORIES.map((c) => c.id));
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

class BackupError extends Error {}
const fail = (msg: string): never => {
  throw new BackupError(msg);
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (o: Record<string, unknown>, k: string, where: string): string =>
  typeof o[k] === 'string' ? (o[k] as string) : fail(`${where}: falta «${k}»`);
const optStr = (o: Record<string, unknown>, k: string, where: string): string | undefined =>
  o[k] === undefined ? undefined : str(o, k, where);
const isoDate = (o: Record<string, unknown>, k: string, where: string): string => {
  const v = str(o, k, where);
  return Number.isNaN(Date.parse(v)) ? fail(`${where}: fecha «${k}» no válida`) : v;
};

function parseTask(raw: unknown, i: number): Task {
  const where = `Tarea ${i + 1}`;
  if (!isObj(raw)) return fail(`${where}: formato no válido`);
  const status = str(raw, 'status', where) as TaskStatus;
  if (!STATUSES.includes(status)) fail(`${where}: estado desconocido`);
  const priority = str(raw, 'priority', where) as Priority;
  if (!PRIORITIES.includes(priority)) fail(`${where}: prioridad desconocida`);
  const residenceId = str(raw, 'residenceId', where);
  if (!RESIDENCE_IDS.has(residenceId)) fail(`${where}: residencia desconocida`);
  const categoryId = str(raw, 'categoryId', where);
  if (!CATEGORY_IDS.has(categoryId)) fail(`${where}: categoría desconocida`);
  const dueDate = str(raw, 'dueDate', where);
  if (!DATE_KEY.test(dueDate)) fail(`${where}: día no válido`);
  if (!Array.isArray(raw.statusHistory) || raw.statusHistory.length === 0) fail(`${where}: falta el historial`);
  const statusHistory = (raw.statusHistory as unknown[]).map((h): StatusChange => {
    if (!isObj(h)) return fail(`${where}: historial no válido`);
    const s = str(h, 'status', where) as TaskStatus;
    if (!STATUSES.includes(s)) fail(`${where}: estado desconocido en el historial`);
    return { status: s, at: isoDate(h, 'at', where) };
  });
  const notes = optStr(raw, 'notes', where);
  const completedAt = raw.completedAt === undefined ? undefined : isoDate(raw, 'completedAt', where);
  // Se reconstruye campo a campo: no se cuela nada que no forme parte de una tarea.
  return {
    id: str(raw, 'id', where),
    residenceId,
    categoryId: categoryId as CategoryId,
    title: str(raw, 'title', where),
    status,
    priority,
    dueDate,
    createdAt: isoDate(raw, 'createdAt', where),
    updatedAt: isoDate(raw, 'updatedAt', where),
    statusHistory,
    ...(notes !== undefined ? { notes } : {}),
    ...(completedAt !== undefined ? { completedAt } : {}),
  };
}

/** Valida un archivo de copia. Lanza un Error con un mensaje en español si no es válido. */
export function parseBackup(text: string): ParsedBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail('El archivo no es una copia de ResiControl (no es JSON).');
  }
  if (!isObj(data) || data.format !== BACKUP_FORMAT) return fail('El archivo no es una copia de ResiControl.');
  if (data.version !== BACKUP_VERSION) return fail('Esta copia es de una versión distinta de la app.');
  if (!Array.isArray(data.tasks)) return fail('La copia no contiene tareas.');
  const tasks = data.tasks.map(parseTask);
  if (new Set(tasks.map((t) => t.id)).size !== tasks.length) fail('La copia tiene tareas repetidas.');
  if (!isObj(data.notes)) return fail('La copia no contiene notas.');
  const notes: Record<string, string> = {};
  for (const [k, v] of Object.entries(data.notes)) {
    if (!RESIDENCE_IDS.has(k) || typeof v !== 'string') fail('La copia tiene notas no válidas.');
    notes[k] = v as string;
  }
  return { state: { tasks, notes, route: parseRoute(data.route) }, exportedAt: isoDate(data, 'exportedAt', 'Copia') };
}

function parseRoute(raw: unknown): RouteState {
  if (raw === undefined) return emptyRoute;
  const where = 'Ruta';
  if (!isObj(raw) || !Array.isArray(raw.order)) return fail('La copia tiene una ruta no válida.');
  const ids = (list: unknown[]): string[] =>
    list.map((x) => (typeof x === 'string' && RESIDENCE_IDS.has(x) ? x : fail('La ruta tiene residencias desconocidas.')));
  // `selected` no existe en copias anteriores a v0.8: se toma vacío.
  const daily = (v: unknown): DailyIds => {
    if (v === undefined) return { date: '', ids: [] };
    if (!isObj(v) || !Array.isArray(v.ids)) return fail('La copia tiene una ruta no válida.');
    const date = str(v, 'date', where);
    if (date !== '' && !DATE_KEY.test(date)) fail('La ruta tiene un día no válido.');
    return { date, ids: ids(v.ids) };
  };
  // Copia antigua (sin selección): sus visitas eran de residencias no elegidas; se empieza de cero.
  if (raw.selected === undefined) return { order: ids(raw.order), selected: daily(undefined), visited: daily(undefined) };
  return { order: ids(raw.order), selected: daily(raw.selected), visited: daily(raw.visited) };
}

export { BackupError };
