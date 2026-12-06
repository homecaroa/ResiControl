import { Building2, Home, ListTodo, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const ITEMS: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/residencias', label: 'Residencias', icon: Building2 },
  { to: '/pendiente', label: 'Pendiente', icon: ListTodo },
];

export function BottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      aria-label="Navegación principal"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-3">
        {ITEMS.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end ?? false}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2.5 text-[0.72rem] font-semibold transition ${
                  isActive ? 'text-violet-700' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`grid h-8 w-14 place-items-center rounded-full transition ${
                      isActive ? 'bg-violet-100' : ''
                    }`}
                  >
                    <Icon className="size-[1.35rem]" strokeWidth={isActive ? 2.5 : 2} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
