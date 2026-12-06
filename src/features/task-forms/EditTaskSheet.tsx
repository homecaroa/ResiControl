import { History } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { STATUS_LABEL } from '../../domain/taskOps';
import type { CategoryId, Priority, Task, TaskStatus } from '../../domain/types';
import { formatDateTime } from '../../lib/dates';
import { useData } from '../../store/DataContext';
import { CategoryPicker, ConfirmDeleteButton, Field, inputClass, ResidencePicker, Segment, SegmentGroup } from './fields';

const STATUSES: TaskStatus[] = ['pendiente', 'completada', 'cancelada'];

export function EditTaskSheet({ taskId, open, onClose }: { taskId: string; open: boolean; onClose: () => void }) {
  const { tasks } = useData();
  const task = tasks.find((t) => t.id === taskId);
  // Si la tarea desaparece (borrada), la hoja no muestra nada.
  if (!task) return null;
  return <EditTaskForm task={task} open={open} onClose={onClose} />;
}

function EditTaskForm({ task, open, onClose }: { task: Task; open: boolean; onClose: () => void }) {
  const { editTask, deleteTask } = useData();
  const [title, setTitle] = useState(task.title);
  const [residenceId, setResidenceId] = useState(task.residenceId);
  const [categoryId, setCategoryId] = useState<CategoryId>(task.categoryId);
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [notes, setNotes] = useState(task.notes ?? '');


  // Guardar va en onClick (type="button"): en iframes sandbox sin allow-forms el
  // navegador bloquea el envío del formulario y onSubmit no llega a dispararse.
  function submit(e?: FormEvent) {
    e?.preventDefault();
    editTask(task.id, { title, residenceId, categoryId, priority, status, notes });
    onClose();
  }

  return (
    <BottomSheet open={open} title="Editar tarea" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5 pt-2">
        <Field label="Estado">
          <SegmentGroup cols={STATUSES.length}>
            {STATUSES.map((s) => (
              <Segment key={s} active={status === s} onClick={() => setStatus(s)}>
                <span className="text-[0.78rem]">{STATUS_LABEL[s]}</span>
              </Segment>
            ))}
          </SegmentGroup>
        </Field>

        <Field label="Descripción">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            aria-label="Descripción"
            required
            className={inputClass}
            enterKeyHint="done"
          />
        </Field>

        <Field label="Prioridad">
          <SegmentGroup cols={2}>
            <Segment active={priority === 'normal'} onClick={() => setPriority('normal')}>
              Normal
            </Segment>
            <Segment active={priority === 'alta'} onClick={() => setPriority('alta')}>
              Urgente
            </Segment>
          </SegmentGroup>
        </Field>

        <Field label="Residencia">
          <ResidencePicker value={residenceId} onChange={setResidenceId} />
        </Field>

        <Field label="Categoría">
          <CategoryPicker value={categoryId} onChange={setCategoryId} />
        </Field>

        <Field label="Notas">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={1000}
            aria-label="Notas"
            placeholder="Sin datos clínicos ni personales de residentes"
            className="w-full resize-none rounded-2xl bg-white p-4 shadow-sm outline-none ring-violet-500 focus:ring-2"
          />
        </Field>

        <button
          type="button"
          onClick={() => submit()}
          className="h-14 rounded-2xl text-lg font-extrabold text-white shadow-lg shadow-black/10 transition active:scale-[0.98]"
          style={{ background: 'linear-gradient(135deg,#7c3aed,#db2777)' }}
        >
          Guardar cambios
        </button>

        <details className="rounded-2xl bg-white p-3 text-sm shadow-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold text-muted">
            <History className="size-4" /> Historial ({task.statusHistory.length})
          </summary>
          <ol className="mt-2 flex flex-col gap-1 pl-6">
            {task.statusHistory.map((h, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span className="font-semibold">{i === 0 ? 'Creada' : STATUS_LABEL[h.status]}</span>
                <span className="text-muted">{formatDateTime(h.at)}</span>
              </li>
            ))}
          </ol>
        </details>

        <ConfirmDeleteButton
          label="Eliminar tarea"
          confirmLabel="Toca otra vez para eliminar"
          onConfirm={() => {
            onClose();
            deleteTask(task.id);
          }}
        />
      </form>
    </BottomSheet>
  );
}
