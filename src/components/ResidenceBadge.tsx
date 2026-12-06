import type { Residence } from '../domain/types';

/**
 * Código de la residencia con su color. Fondo blanco + texto "ink" para contraste
 * AA (el blanco sobre los acentos pastel no llega a 3:1).
 */
export function ResidenceBadge({ residence, size = 44 }: { residence: Residence; size?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-2xl bg-white font-extrabold tracking-tight"
      style={{
        width: size,
        height: size,
        color: residence.color.ink,
        boxShadow: `inset 0 0 0 ${Math.max(2, Math.round(size / 16))}px ${residence.color.strong}`,
        fontSize: size * 0.36,
      }}
    >
      {residence.short}
    </span>
  );
}
