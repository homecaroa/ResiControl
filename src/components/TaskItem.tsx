import { Check, Flag, NotebookPen, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getCategory } from '../data/categories';
import { getResidence } from '../data/residences';
import { STATUS_LABEL } from '../domain/taskOps';
import type { Task } from '../domain/types';
import { useTaskForms } from '../features/task-forms/TaskFormsContext';
import { formatRelativeDay } from '../lib/dates';
import { useData } from '../store/DataContext';
import { CategoryIcon } from './CategoryIcon';

interface Props {
  task: Task;
  /** Muestra la residencia (en vistas que mezclan varias). */
  showResidence?: boolean;
}

export function TaskItem({ task, showResidence = false }: Props) {
  const { toggleTask, deleteTask, today } = useData();
  const { openEditTask } = useTaskForms();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const residence = getResidence(task.residenceId);
  const pending = task.status === 'pendiente';
  const cancelled = task.status === 'cancelada';
  const overdue = pending && task.dueDate < today;
  const accent = residence?.color ?? { soft: '#eef0f6', strong: '#a3a8bd', ink: '#3b3f52' };
  const categoryLabel = getCategory(task.categoryId).label;

  // El borrado requiere un segundo toque; se cancela solo a los 3 s.
  useEffect(() => {
    if (!confirmDelete) return;
    const t = setTimeout(() => setConfirmDelete(false), 3000);
    return () => clearTimeout(t);
  }, [confirmDelete]);

  return (
    <li
      className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm shadow-black/[0.03] transition ${
        pending ? '' : 'opacity-60'
      }`}
      style={showResidence ? { boxShadow: `inset 4px 0 0 ${accent.strong}` } : undefined}
    >
      <button
        type="button"
        onClick={() => toggleTask(task.id)}
        role="checkbox"
        aria-checked={!pending}
        aria-label={pending ? `Completar: ${task.title}` : `Marcar como pendiente: ${task.title}`}
        className="grid size-11 shrink-0 place-items-center rounded-full transition active:scale-90"
        style={
          pending
            ? { background: accent.soft, boxShadow: `inset 0 0 0 2.5px ${task.priority === 'alta' ? '#dc2626' : accent.strong}` }
            : { background: cancelled ? '#94a3b8' : accent.ink, color: '#fff' }
        }
      >
        {cancelled ? <X className="size-6" strokeWidth={3} /> : !pending && <Check className="size-6" strokeWidth={3} />}
      </button>

      <button
        type="button"
        onClick={() => openEditTask(task.id)}
        aria-label={`Editar: ${task.title}`}
        className="min-w-0 flex-1 text-left"
      >
        <p className={`text-[0.98rem] font-semibold leading-snug ${pending ? '' : 'line-through'}`}>{task.title}</p>
        <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-muted">
          {task.priority === 'alta' && pending && (
            <span className="flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-bold text-red-700">
              <Flag className="size-3" aria-hidden /> Urgente
            </span>
          )}
          {showResidence && residence && (
            <span className="font-bold" style={{ color: residence.color.ink }}>
              {residence.name}
            </span>
          )}
          <span className="flex items-center gap-1">
            <CategoryIcon id={task.categoryId} className="size-3.5" />
            {/* Si el título ya es el nombre de la categoría, basta con el icono. */}
            {categoryLabel !== task.title && categoryLabel}
          </span>
          {task.status === 'cancelada' && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{STATUS_LABEL[task.status]}</span>
          )}
          {/* Solo se indica el día si no es hoy: atrasadas pendientes o historial. */}
          {task.dueDate !== today && (
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                overdue ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {overdue ? 'Vencida · ' : ''}
              {formatRelativeDay(task.dueDate, today)}
            </span>
          )}
          {task.notes && <NotebookPen className="size-3.5" aria-label="Tiene notas" />}
        </span>
      </button>

      <button
        type="button"
        onClick={() => (confirmDelete ? deleteTask(task.id) : setConfirmDelete(true))}
        aria-label={confirmDelete ? 'Confirmar borrado' : 'Borrar tarea'}
        className={`grid h-10 shrink-0 place-items-center rounded-xl transition active:scale-95 ${
          confirmDelete ? 'bg-red-600 px-3 text-xs font-bold text-white' : 'w-10 text-black/25'
        }`}
      >
        {confirmDelete ? '¿Borrar?' : <Trash2 className="size-[1.1rem]" />}
      </button>
    </li>
  );
}

export function TaskList({ tasks, showResidence = false }: { tasks: readonly Task[]; showResidence?: boolean }) {
  return (
    <ul className="flex flex-col gap-2">
      {tasks.map((t) => (
        <TaskItem key={t.id} task={t} showResidence={showResidence} />
      ))}
    </ul>
  );
}
