import { CheckCircle2, ChevronRight, CircleDashed, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { ResidenceTile } from '../components/ResidenceTile';
import { Section } from '../components/Section';
import { StatCard } from '../components/StatCard';
import { useTaskForms } from '../features/task-forms/TaskFormsContext';
import { formatLongDate, greeting } from '../lib';
import { useRouteOrder } from '../lib/useRouteOrder';
import { useTaskViews } from '../lib/useTaskViews';

export function HomePage() {
  const { pending, completedToday, pendingByResidence } = useTaskViews();
  const { openAddTask } = useTaskForms();
  const residences = useRouteOrder(); // en el orden de la ruta
  const now = new Date(); // el saludo se recalcula en cada render

  return (
    <>
      <PageHeader title={greeting(now)} subtitle={formatLongDate(now)} />
      <main className="flex flex-col gap-6 px-5">
        <div className="grid grid-cols-2 gap-3 animate-fade-up">
          <StatCard
            value={pending.length}
            label="Pendientes"
            to="/pendiente"
            icon={<CircleDashed className="size-5" />}
            bg="#ede9fe"
            fg="#5b21b6"
          />
          <StatCard
            value={completedToday.length}
            label="Hechas hoy"
            icon={<CheckCircle2 className="size-5" />}
            bg="#d1fae5"
            fg="#065f46"
          />
        </div>

        <button
          type="button"
          onClick={() => openAddTask()}
          className="flex h-16 items-center justify-center gap-3 rounded-3xl text-lg font-extrabold text-white shadow-lg shadow-fuchsia-500/20 transition active:scale-[0.98] animate-fade-up"
          style={{ background: 'linear-gradient(135deg,#7c3aed,#db2777)' }}
        >
          <span className="grid size-9 place-items-center rounded-xl bg-white/20">
            <Plus className="size-6" strokeWidth={3} />
          </span>
          Añadir tarea de hoy
        </button>

        <Section
          title="Residencias"
          action={
            <Link to="/residencias" className="flex items-center text-sm font-semibold text-violet-700">
              Ver ruta <ChevronRight className="size-4" />
            </Link>
          }
        >
          {/* Si la última queda sola en su fila, ocupa la fila entera (nombre completo). */}
          <div className="grid grid-cols-3 gap-2.5 [&>*:last-child:nth-child(3n+1)]:col-span-3">
            {residences.map((r) => (
              <ResidenceTile key={r.id} residence={r} pending={pendingByResidence.get(r.id) ?? 0} />
            ))}
          </div>
        </Section>
      </main>
    </>
  );
}
