import { useEffect, useState, type ReactNode } from 'react';
import { CategoryIcon } from '../../components/CategoryIcon';
import { CATEGORIES } from '../../data/categories';
import { RESIDENCES } from '../../data/residences';
import type { CategoryId } from '../../domain/types';

export function Field({ label, error, children }: { label: string; error?: string | undefined; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 flex items-center gap-2 px-1 text-sm font-bold text-muted">
        {label}
        {error && <span className="font-semibold text-red-600">· {error}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

export function Segment({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-11 items-center justify-center gap-2 rounded-xl px-2 text-sm font-bold transition ${
        active ? 'bg-violet-600 text-white shadow' : 'text-muted'
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

/** Grupo de segmentos dentro de una cápsula blanca. */
export function SegmentGroup({ cols, children }: { cols: number; children: ReactNode }) {
  return (
    <div className="grid gap-1.5 rounded-2xl bg-white p-1.5 shadow-sm" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {children}
    </div>
  );
}

export function ResidencePicker({ value, onChange }: { value: string | undefined; onChange: (id: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {RESIDENCES.map((r) => {
        const selected = r.id === value;
        return (
          <button
            key={r.id}
            type="button"
            onClick={() => onChange(r.id)}
            aria-pressed={selected}
            className="min-h-12 rounded-2xl px-2 py-2 text-[0.82rem] font-bold leading-tight transition active:scale-95"
            style={{ background: selected ? r.color.ink : r.color.soft, color: selected ? '#fff' : r.color.ink }}
          >
            {r.name}
          </button>
        );
      })}
    </div>
  );
}

export function CategoryPicker({ value, onChange }: { value: CategoryId | undefined; onChange: (id: CategoryId) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {CATEGORIES.map((c) => {
        const selected = c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onChange(c.id)}
            aria-pressed={selected}
            className={`flex min-h-12 items-center gap-2 rounded-2xl px-3 py-2 text-left text-sm font-semibold transition active:scale-95 ${
              selected ? 'bg-violet-600 text-white' : 'bg-white text-ink shadow-sm'
            }`}
          >
            <CategoryIcon id={c.id} className="size-5 shrink-0" />
            <span className="leading-tight">{c.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export const inputClass =
  'h-13 w-full rounded-2xl bg-white px-4 font-medium shadow-sm outline-none ring-violet-500 placeholder:text-black/30 focus:ring-2';

/** Botón de borrado que exige un segundo toque (se rearma a los 3 s). */
export function ConfirmDeleteButton({ label, confirmLabel, onConfirm }: { label: string; confirmLabel: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      className={`h-12 rounded-2xl text-sm font-bold transition active:scale-[0.98] ${
        armed ? 'bg-red-600 text-white' : 'bg-red-50 text-red-700'
      }`}
    >
      {armed ? confirmLabel : label}
    </button>
  );
}
