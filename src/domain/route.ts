import { RESIDENCES } from '../data/residences';
import type { DateKey, Residence } from './types';

/**
 * Ruta de reparto:
 * - order: orden de las residencias (permanente).
 * - selected: residencias elegidas para el reparto de hoy. Cada día empieza vacío:
 *   nada se elige solo (ni por tener encargos ni por tener nota).
 * - visited: elegidas por las que ya se ha pasado hoy.
 * selected y visited llevan su fecha: al cambiar de día dejan de contar.
 */
export interface DailyIds {
  date: DateKey;
  ids: string[];
}

export interface RouteState {
  order: string[];
  selected: DailyIds;
  visited: DailyIds;
}

const noIds: DailyIds = { date: '', ids: [] };
export const emptyRoute: RouteState = { order: [], selected: noIds, visited: noIds };

/**
 * Completa una ruta guardada por una versión anterior (sin `selected`). Sus visitas
 * eran de residencias no elegidas: se descartan para empezar el reparto de cero.
 */
export function normalizeRoute(raw: Partial<RouteState> | undefined): RouteState {
  if (!raw) return emptyRoute;
  if (!raw.selected) return { ...emptyRoute, order: raw.order ?? [] };
  return { ...emptyRoute, ...raw };
}

/** Residencias en el orden de la ruta. Las que no estén en el orden guardado van al final, en su orden por defecto. */
export function orderResidences(order: readonly string[]): Residence[] {
  const known = new Map(RESIDENCES.map((r) => [r.id, r]));
  const out: Residence[] = [];
  for (const id of order) {
    const r = known.get(id);
    if (r) {
      out.push(r);
      known.delete(id);
    }
  }
  return [...out, ...known.values()];
}

const todays = (d: DailyIds, today: DateKey): string[] => (d.date === today ? d.ids : []);

export function visitedToday(route: RouteState, today: DateKey): ReadonlySet<string> {
  return new Set(todays(route.visited, today));
}

export function selectedToday(route: RouteState, today: DateKey): ReadonlySet<string> {
  return new Set(todays(route.selected, today));
}

const toggle = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

/** Marca/desmarca la visita. Solo tiene sentido en residencias elegidas (la UI no lo ofrece en las demás). */
export function toggleVisited(route: RouteState, residenceId: string, today: DateKey): RouteState {
  return { ...route, visited: { date: today, ids: toggle(todays(route.visited, today), residenceId) } };
}

/** Añade/quita una residencia del reparto de hoy. Quitarla borra también su visita. */
export function toggleSelected(route: RouteState, residenceId: string, today: DateKey): RouteState {
  const selected = todays(route.selected, today);
  const removing = selected.includes(residenceId);
  return {
    ...route,
    selected: { date: today, ids: toggle(selected, residenceId) },
    visited: removing
      ? { date: today, ids: todays(route.visited, today).filter((x) => x !== residenceId) }
      : route.visited,
  };
}

/**
 * - fuera:    no elegida hoy (atenuada, sin avisos aunque tenga encargos).
 * - repartir: elegida y aún no visitada (rojo).
 * - quedan:   elegida, visitada, pero le quedan encargos (naranja: ¡algo se queda atrás!).
 * - hecha:    elegida, visitada y sin encargos (verde).
 */
export type StopStatus = 'fuera' | 'repartir' | 'quedan' | 'hecha';

export function stopStatus(pending: number, selected: boolean, visited: boolean): StopStatus {
  if (!selected) return 'fuera';
  if (!visited) return 'repartir';
  return pending > 0 ? 'quedan' : 'hecha';
}
