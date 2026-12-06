import { ArrowLeft, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

interface Props {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: boolean;
  /** Oculta el acceso a Configuración (p. ej. en la propia pantalla de Configuración). */
  hideSettings?: boolean;
}

export function PageHeader({ title, subtitle, back = false, hideSettings = false }: Props) {
  const navigate = useNavigate();
  // key 'default' = primera pantalla de la sesión: no hay a dónde volver dentro de la app.
  const canGoBack = useLocation().key !== 'default';
  return (
    <header className="flex items-start gap-3 px-5 pb-4 pt-[calc(env(safe-area-inset-top)+1.25rem)]">
      {back && (
        <button
          type="button"
          onClick={() => (canGoBack ? navigate(-1) : navigate('/'))}
          className="-ml-1 grid size-11 shrink-0 place-items-center rounded-2xl bg-white shadow-sm active:scale-95 transition"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        {subtitle && <p className="text-sm font-medium text-muted">{subtitle}</p>}
        <h1 className="truncate text-[1.65rem] font-extrabold leading-tight tracking-tight">{title}</h1>
      </div>
      {!hideSettings && (
        <Link
          to="/ajustes"
          className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-muted shadow-sm active:scale-95 transition"
          aria-label="Configuración"
        >
          <Settings className="size-5" />
        </Link>
      )}
    </header>
  );
}
