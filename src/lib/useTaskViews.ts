import { useMemo } from 'react';
import { RESIDENCES } from '../data/residences';
import { useData } from '../store/DataContext';
import { isPending, isSameLocalDay } from './index';

/** Agregados derivados que usan varias pantallas. */
export function useTaskViews() {
  const { tasks, today } = useData();
  return useMemo(() => {
    const pending = tasks.filter(isPending);
    const completedToday = tasks.filter((t) => t.completedAt !== undefined && isSameLocalDay(t.completedAt, today));
    const pendingByResidence = new Map<string, number>(RESIDENCES.map((r) => [r.id, 0]));
    for (const t of pending) pendingByResidence.set(t.residenceId, (pendingByResidence.get(t.residenceId) ?? 0) + 1);
    return { today, pending, completedToday, pendingByResidence };
  }, [tasks, today]);
}
