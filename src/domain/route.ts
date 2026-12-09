import { RESIDENCES } from '../data/residences';
import type { DateKey, Residence } from './types';

/**
 * Ruta de reparto: orden de las residencias (permanente) y residencias marcadas
 * como visitadas (solo del día: al cambiar de fecha dejan de contar).
 */
export interface RouteState {
  order: string[];
  visited: { date: DateKey; ids: string[] };
}

export const emptyRoute: RouteState = { order: [], visited: { date: '', ids: [] } };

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

export function visitedToday(route: RouteState, today: DateKey): ReadonlySet<string> {
  return new Set(route.visited.date === today ? route.visited.ids : []);
}

export function toggleVisited(route: RouteState, residenceId: string, today: DateKey): RouteState {
  const ids = route.visited.date === today ? route.visited.ids : [];
  return {
    ...route,
    visited: { date: today, ids: ids.includes(residenceId) ? ids.filter((x) => x !== residenceId) : [...ids, residenceId] },
  };
}

/**
 * - repartir: tiene pendientes y aún no se ha pasado (rojo).
 * - quedan:   marcada como visitada pero le quedan pendientes (naranja: ¡algo se queda atrás!).
 * - hecha:    marcada y sin pendientes (verde).
 * - nada:     sin pendientes y sin marcar.
 */
export type StopStatus = 'repartir' | 'quedan' | 'hecha' | 'nada';

export function stopStatus(pending: number, visited: boolean): StopStatus {
  if (visited) return pending > 0 ? 'quedan' : 'hecha';
  return pending > 0 ? 'repartir' : 'nada';
}
