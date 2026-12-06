import type { ReactNode } from 'react';

export function EmptyState({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-black/8 px-4 py-6 text-center text-sm text-muted">
      <span className="text-black/25">{icon}</span>
      {text}
    </div>
  );
}
