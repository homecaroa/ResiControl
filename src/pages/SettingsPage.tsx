import { HardDriveDownload, Info } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { PageHeader } from '../components/PageHeader';
import { ResidenceBadge } from '../components/ResidenceBadge';
import { Section } from '../components/Section';
import { CATEGORIES } from '../data/categories';
import { RESIDENCES } from '../data/residences';
import { HISTORY_DAYS } from '../domain/retention';
import { BackupSection } from '../features/backup/BackupSection';
import { useData } from '../store/DataContext';

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Configuración" back hideSettings />
      <main className="flex flex-col gap-7 px-5">
        <StorageStatus />
        <BackupSection />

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

function StorageStatus() {
  const { storage, storageProtected } = useData();
  if (storage === 'memory') {
    return (
      <div className="flex gap-3 rounded-3xl bg-amber-50 p-4 text-sm text-amber-900 animate-fade-up">
        <Info className="size-5 shrink-0" />
        <p>
          <strong>Este navegador no permite guardar.</strong> Las tareas y notas se pierden al cerrar la app. Ábrela
          desde Chrome (sin modo incógnito) o instálala en el móvil.
        </p>
      </div>
    );
  }
  return (
    <div className="flex gap-3 rounded-3xl bg-emerald-50 p-4 text-sm text-emerald-900 animate-fade-up">
      <HardDriveDownload className="size-5 shrink-0" />
      <p>
        <strong>Las tareas y notas se guardan en este móvil</strong>, sin conexión y sin enviarse a ningún sitio.
        Las tareas terminadas se borran solas a los {HISTORY_DAYS} días; las pendientes nunca.
        {storageProtected === false &&
          ' El navegador aún no garantiza conservarlas si se queda sin espacio: instalar la app ayuda.'}{' '}
        Se pierden si borras los datos de Chrome o desinstalas la app: haz copias de seguridad.
      </p>
    </div>
  );
}
