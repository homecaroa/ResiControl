import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { ResidenceBadge } from '../components/ResidenceBadge';
import { RESIDENCES } from '../data/residences';
import { plural } from '../lib';
import { useTaskViews } from '../lib/useTaskViews';

export function ResidencesPage() {
  const { pending, today } = useTaskViews();

  return (
    <>
      <PageHeader title="Residencias" subtitle={`${RESIDENCES.length} residencias`} />
      <main className="px-5">
        <ul className="flex flex-col gap-3">
          {RESIDENCES.map((r, i) => {
            const mine = pending.filter((t) => t.residenceId === r.id);
            const overdue = mine.filter((t) => t.dueDate < today).length;
            return (
              <li key={r.id} className="animate-fade-up" style={{ animationDelay: `${i * 30}ms` }}>
                <Link
                  to={`/residencias/${r.id}`}
                  className="flex items-center gap-4 rounded-3xl p-4 transition active:scale-[0.98]"
                  style={{ background: r.color.soft, color: r.color.ink }}
                >
                  <ResidenceBadge residence={r} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-extrabold">{r.name}</p>
                    <p className="text-sm font-semibold opacity-80">
                      {mine.length === 0
                        ? 'Todo al día'
                        : overdue > 0
                          ? `${plural(mine.length, 'pendiente', 'pendientes')} · ${plural(overdue, 'atrasada', 'atrasadas')}`
                          : plural(mine.length, 'pendiente', 'pendientes')}
                    </p>
                  </div>
                  {mine.length > 0 && (
                    <span
                      className="grid h-8 min-w-8 place-items-center rounded-full px-2 text-sm font-extrabold text-white"
                      style={{ background: r.color.ink }}
                    >
                      {mine.length}
                    </span>
                  )}
                  <ChevronRight className="size-5 opacity-60" />
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}
