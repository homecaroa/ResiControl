import { useState, type FormEvent } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { getCategory } from '../../data/categories';
import { getResidence } from '../../data/residences';
import type { CategoryId } from '../../domain/types';
import { useData } from '../../store/DataContext';
import { CategoryPicker, Field, inputClass, ResidencePicker } from './fields';

export interface AddTaskDefaults {
  residenceId?: string;
}

interface Props {
  open: boolean;
  defaults: AddTaskDefaults;
  onClose: () => void;
}

/** Alta de una tarea de hoy. Es solo de hoy: cada día se añade lo que toca. */
export function AddTaskSheet({ open, defaults, onClose }: Props) {
  const { addTask } = useData();
  const [residenceId, setResidenceId] = useState<string | undefined>(defaults.residenceId);
  const [categoryId, setCategoryId] = useState<CategoryId | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const residence = residenceId ? getResidence(residenceId) : undefined;

  // Guardar va en onClick (type="button"): en iframes sandbox sin allow-forms el
  // navegador bloquea el envío del formulario y onSubmit no llega a dispararse.
  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!residenceId || !categoryId) {
      setShowErrors(true);
      return;
    }
    // Sin texto, la tarea se titula con la categoría.
    const name = title.trim() || getCategory(categoryId).label;
    addTask({ residenceId, categoryId, title: name });
    onClose();
  }

  return (
    <BottomSheet open={open} title="Nueva tarea de hoy" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5 pt-2">
        <Field label="Residencia" error={showErrors && !residenceId ? 'Elige una residencia' : undefined}>
          <ResidencePicker value={residenceId} onChange={setResidenceId} />
        </Field>

        <Field label="Categoría" error={showErrors && !categoryId ? 'Elige una categoría' : undefined}>
          <CategoryPicker value={categoryId} onChange={setCategoryId} />
        </Field>

        <Field label="Descripción (opcional)">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            aria-label="Descripción"
            placeholder={categoryId ? getCategory(categoryId).label : 'Qué hay que hacer'}
            className={inputClass}
            enterKeyHint="done"
          />
        </Field>

        <button
          type="button"
          onClick={() => submit()}
          className="mt-1 h-14 rounded-2xl text-lg font-extrabold text-white shadow-lg shadow-black/10 transition active:scale-[0.98]"
          style={{ background: residence ? residence.color.ink : 'linear-gradient(135deg,#7c3aed,#db2777)' }}
        >
          Guardar{residence ? ` en ${residence.name}` : ''}
        </button>
      </form>
    </BottomSheet>
  );
}
