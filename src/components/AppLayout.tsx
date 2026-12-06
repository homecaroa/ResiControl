import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { BottomNav } from './BottomNav';

export function AppLayout() {
  const { pathname } = useLocation();
  // Cada pantalla empieza arriba, como en una app nativa.
  // Cuerpo con llaves a propósito: en Chromium reciente scrollTo() devuelve una
  // Promise y React la interpretaría como función de limpieza (rompe la navegación).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-[calc(env(safe-area-inset-bottom)+10rem)]">
      <Outlet />
      <BottomNav />
    </div>
  );
}
