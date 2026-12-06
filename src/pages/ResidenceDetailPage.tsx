import { ClipboardList, NotebookPen, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Fab } from '../components/Fab';
import { PageHeader } from '../components/PageHeader';
import { ResidenceBadge } from '../components/ResidenceBadge';
import { Section } from '../components/Section';
import { TaskGroup } from '../components/TaskGroup';
import { getResidence } from '../data/residences';
import type { Residence } from '../domain/types';
import { useTaskForms } from '../features/task-forms/TaskFormsContext';
import { byDueDate, byLastChangeDesc, isPending, plural } from '../lib';
import { useData } from '../store/DataContext';

export function ResidenceDetailPage() {
  const { residenceId = '' } = useParams();
  const residence = getResidence(residenceId);

  if (!residence) {
    return (
      <>
        <PageHeader title="Residencia no encontrada" back />
        <main className="px-5">
          <Link to="/residencias" className="font-semibold text-violet-700">
            Volver a residencias
          </Link>
        </main>
      </>
    );
  }
  // key: al cambiar de residencia se reinicia el estado local (p. ej. borrador de notas).
  return <ResidenceDetail key={residence.id} residence={residence} />;
}

function ResidenceDetail({ residence }: { residence: Residence }) {
  const { tasks, today } = useData();
  const { openAddTask } = useTaskForms();
  const mine = tasks.filter((t) => t.residenceId === residence.id);
  const pending = mine.filter(isPending).sort(byDueDate);
  const done = mine.filter((t) => !isPending(t)).sort(byLastChangeDesc);
  const overdue = pending.filter((t) => t.dueDate < today).length;

  return (
    <>
      <div style={{ background: residence.color.soft }} className="rounded-b-[2rem] pb-5">
        <PageHeader
          back
          title={<span style={{ color: residence.color.ink }}>{residence.name}</span>}
          subtitle={pending.length === 0 ? 'Todo al día' : plural(pending.length, 'pendiente', 'pendientes')}
        />
        <div className="flex items-center gap-3 px-5">
          <ResidenceBadge residence={residence} size={56} />
          {overdue > 0 && (
            <span className="rounded-full bg-white/70 px-3 py-1.5 text-sm font-bold text-red-700">
              {plural(overdue, 'atrasada', 'atrasadas')}
            </span>
          )}
        </div>
      </div>

      <main className="mt-5 flex flex-col gap-7 px-5">
        <Section
          title="Tareas de hoy"
          icon={<ClipboardList className="size-5" style={{ color: residence.color.strong }} />}
          action={
            <button
              type="button"
              onClick={() => openAddTask({ residenceId: residence.id })}
              className="flex h-9 items-center gap-1 rounded-full bg-white px-3 text-sm font-bold shadow-sm active:scale-95"
              style={{ color: residence.color.ink }}
            >
              <Plus className="size-4" strokeWidth={3} /> Añadir
            </button>
          }
        >
          <TaskGroup
            pending={pending}
            completed={done}
            emptyIcon={<ClipboardList className="size-8" />}
            emptyText={mine.length ? 'Todo hecho por hoy.' : 'Sin tareas para hoy.'}
          />
        </Section>

        <Section title="Notas" icon={<NotebookPen className="size-5" style={{ color: residence.color.strong }} />}>
          <ResidenceNotes residence={residence} />
        </Section>
      </main>

      <Fab onClick={() => openAddTask({ residenceId: residence.id })} color={residence.color.ink} />
    </>
  );
}

function ResidenceNotes({ residence }: { residence: Residence }) {
  const { notes, saveNote } = useData();
  const stored = notes[residence.id] ?? '';
  const [draft, setDraft] = useState(stored);
  const dirty = draft !== stored;

  // Autoguardado tras una pausa al escribir, y al abandonar la pantalla.
  const pending = useRef<string | null>(null);
  pending.current = dirty ? draft : null;
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => saveNote(residence.id, draft), 700);
    return () => clearTimeout(t);
  }, [draft, dirty, residence.id, saveNote]);
  useEffect(
    () => () => {
      if (pending.current !== null) saveNote(residence.id, pending.current);
    },
    [residence.id, saveNote],
  );

  return (
    <div className="rounded-3xl bg-white p-3 shadow-sm">
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={4}
        maxLength={2000}
        aria-label={`Notas de ${residence.name}`}
        placeholder="Horario de entrega, acceso, indicaciones del centro…"
        className="w-full resize-none bg-transparent p-1 leading-relaxed outline-none placeholder:text-black/30"
      />
      <p className="flex items-center justify-between gap-2 px-1 pt-1 text-xs text-muted">
        <span>Sin datos clínicos ni personales de residentes.</span>
        <span className="shrink-0 font-semibold">{dirty ? 'Guardando…' : stored ? 'Guardado' : ''}</span>
      </p>
    </div>
  );
}
