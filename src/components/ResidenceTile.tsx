import { Link } from 'react-router-dom';
import type { Residence } from '../domain/types';
import { ResidenceBadge } from './ResidenceBadge';

/** Tarjeta compacta para la cuadrícula de inicio. */
export function ResidenceTile({ residence, pending }: { residence: Residence; pending: number }) {
  return (
    <Link
      to={`/residencias/${residence.id}`}
      className="relative flex flex-col items-start gap-2 rounded-3xl p-3 transition active:scale-95"
      style={{ background: residence.color.soft, color: residence.color.ink }}
      aria-label={`${residence.name}: ${pending} pendientes`}
    >
      <ResidenceBadge residence={residence} size={38} />
      <span className="line-clamp-2 min-h-[2.5em] text-[0.85rem] font-bold leading-tight">{residence.name}</span>
      {pending > 0 && (
        <span
          className="absolute right-2.5 top-2.5 grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-extrabold text-white"
          style={{ background: residence.color.ink }}
        >
          {pending}
        </span>
      )}
    </Link>
  );
}
