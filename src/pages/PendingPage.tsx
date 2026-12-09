import { PartyPopper } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { Fab } from '../components/Fab';
import { PageHeader } from '../components/PageHeader';
import { ResidenceBadge } from '../components/ResidenceBadge';
import { Section } from '../components/Section';
import { TaskList } from '../components/TaskItem';
import { useTaskForms } from '../features/task-forms/TaskFormsContext';
import { byDueDate } from '../lib';
import { useRouteOrder } from '../lib/useRouteOrder';
import { useTaskViews } from '../lib/useTaskViews';

export function PendingPage() {
  const { pending, pendingByResidence } = useTaskViews();
  const { openAddTask } = useTaskForms();
  const [filter, setFilter] = useState<string | null>(null);
  const residences = useRouteOrder(); // en el orden de la ruta

  const groups = residences.filter((r) => filter === null || r.id === filter)
    .map((r) => ({ residence: r, tasks: pending.filter((t) => t.residenceId === r.id).sort(byDueDate) }))
    .filter((g) => g.tasks.length > 0);

  return (
    <>
      <PageHeader title="Todo pendiente" subtitle={`${pending.length} tarea${pending.length === 1 ? '' : 's'}`} />

      <div className="sticky top-0 z-10 -mt-1 bg-canvas/90 py-2 backdrop-blur-md">
        <div className="flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          <Chip active={filter === null} onClick={() => setFilter(null)} label={`Todas · ${pending.length}`} />
          {residences.map((r) => (
            <Chip
              key={r.id}
              active={filter === r.id}
              onClick={() => setFilter(filter === r.id ? null : r.id)}
              label={`${r.name} · ${pendingByResidence.get(r.id) ?? 0}`}
              colors={{ bg: r.color.soft, fg: r.color.ink }}
            />
          ))}
        </div>
      </div>

      <main className="mt-3 flex flex-col gap-6 px-5">
        {groups.length === 0 ? (
          <EmptyState icon={<PartyPopper className="size-8" />} text="No hay nada pendiente." />
        ) : (
          groups.map(({ residence, tasks }) => (
            <Section
              key={residence.id}
              title={residence.name}
              icon={<ResidenceBadge residence={residence} size={30} />}
              action={<span className="text-sm font-semibold text-muted">{tasks.length}</span>}
            >
              <TaskList tasks={tasks} />
            </Section>
          ))
        )}
      </main>
      <Fab onClick={() => openAddTask(filter ? { residenceId: filter } : {})} />
    </>
  );
}

function Chip({
  active,
  onClick,
  label,
  colors,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  colors?: { bg: string; fg: string };
}) {
  const style = active
    ? { background: colors?.fg ?? '#5b21b6', color: '#fff' }
    : { background: colors?.bg ?? '#fff', color: colors?.fg ?? '#1f2337' };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="h-10 shrink-0 rounded-full px-4 text-sm font-bold shadow-sm transition active:scale-95"
      style={style}
    >
      {label}
    </button>
  );
}
