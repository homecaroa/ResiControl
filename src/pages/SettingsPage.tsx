import { Info } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { PageHeader } from '../components/PageHeader';
import { ResidenceBadge } from '../components/ResidenceBadge';
import { Section } from '../components/Section';
import { CATEGORIES } from '../data/categories';
import { RESIDENCES } from '../data/residences';

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Configuración" back hideSettings />
      <main className="flex flex-col gap-7 px-5">
        <div className="flex gap-3 rounded-3xl bg-amber-50 p-4 text-sm text-amber-900 animate-fade-up">
          <Info className="size-5 shrink-0" />
          <p>
            <strong>Versión preliminar.</strong> Las tareas y las notas se guardan solo mientras la
            aplicación está abierta: al cerrarla se pierden. El guardado permanente en el dispositivo llegará en una
            próxima versión.
          </p>
        </div>

        <Section title="Residencias">
          <ul className="flex flex-col gap-2">
            {RESIDENCES.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-sm">
                <ResidenceBadge residence={r} size={36} />
                <span className="font-semibold">{r.name}</span>
                <span className="ml-auto size-5 rounded-full" style={{ background: r.color.strong }} aria-hidden />
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Categorías">
          <ul className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-2xl bg-white p-3 text-sm font-semibold shadow-sm">
                <CategoryIcon id={c.id} className="size-5 text-violet-600" />
                {c.label}
              </li>
            ))}
          </ul>
        </Section>

        <p className="pb-4 text-center text-xs text-muted">ResiControl · v{__APP_VERSION__}</p>
      </main>
    </>
  );
}
