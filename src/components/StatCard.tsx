import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** Tarjeta de cifra. Con `to` es un enlace (flecha visible) a la pantalla con el detalle. */
export function StatCard({
  value,
  label,
  icon,
  bg,
  fg,
  to,
}: {
  value: number;
  label: string;
  icon: ReactNode;
  bg: string;
  fg: string;
  to?: string;
}) {
  const body = (
    <>
      <span className="flex items-start justify-between">
        <span className="grid size-10 place-items-center rounded-2xl bg-white/70">{icon}</span>
        {to && <ChevronRight className="size-5 opacity-70" aria-hidden />}
      </span>
      <div>
        <p className="text-4xl font-extrabold leading-none tabular-nums">{value}</p>
        <p className="mt-1 text-sm font-semibold">{label}</p>
      </div>
    </>
  );
  const className = 'flex flex-col gap-3 rounded-3xl p-4';
  const style = { background: bg, color: fg };
  return to ? (
    <Link to={to} aria-label={`${label}: ${value}. Ver listado`} className={`${className} transition active:scale-[0.97]`} style={style}>
      {body}
    </Link>
  ) : (
    <div className={className} style={style}>
      {body}
    </div>
  );
}
