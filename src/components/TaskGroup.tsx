import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { HISTORY_DAYS } from '../domain/retention';
import type { Task } from '../domain/types';
import { EmptyState } from './EmptyState';
import { TaskList } from './TaskItem';

/** Pendientes visibles; completadas plegadas para no ensuciar la vista. */
export function TaskGroup({
  pending,
  completed,
  emptyIcon,
  emptyText,
  showResidence = false,
}: {
  pending: readonly Task[];
  completed: readonly Task[];
  emptyIcon: ReactNode;
  emptyText: string;
  showResidence?: boolean;
}) {
  const [showDone, setShowDone] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      {pending.length === 0 ? (
        <EmptyState icon={emptyIcon} text={emptyText} />
      ) : (
        <TaskList tasks={pending} showResidence={showResidence} />
      )}
      {completed.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            aria-expanded={showDone}
            className="flex items-center gap-1 self-start px-1 py-1.5 text-sm font-semibold text-muted"
          >
            <ChevronDown className={`size-4 transition ${showDone ? 'rotate-180' : ''}`} />
            {showDone ? 'Ocultar' : 'Mostrar'} historial ({completed.length})
          </button>
          {showDone && (
            <>
              <TaskList tasks={completed} showResidence={showResidence} />
              <p className="px-1 text-xs text-muted">Las tareas terminadas se conservan {HISTORY_DAYS} días.</p>
            </>
          )}
        </>
      )}
    </div>
  );
}
