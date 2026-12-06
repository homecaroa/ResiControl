import { Plus } from 'lucide-react';

/** Botón flotante para añadir tarea, por encima de la navegación inferior. */
export function Fab({ onClick, label = 'Añadir tarea', color }: { onClick: () => void; label?: string; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="fixed right-5 z-20 flex h-14 items-center gap-2 rounded-2xl px-5 font-bold text-white shadow-lg shadow-black/15 transition active:scale-95 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)]"
      style={{ background: color ?? 'linear-gradient(135deg,#8b5cf6,#ec4899)' }}
    >
      <Plus className="size-6" strokeWidth={2.75} />
      {label}
    </button>
  );
}
