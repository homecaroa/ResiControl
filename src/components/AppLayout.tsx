import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useData } from '../store/DataContext';
import { BottomNav } from './BottomNav';

export function AppLayout() {
  const { pathname } = useLocation();
  const { storage, saveError } = useData();
  // Cada pantalla empieza arriba, como en una app nativa.
  // Cuerpo con llaves a propósito: en Chromium reciente scrollTo() devuelve una
  // Promise y React la interpretaría como función de limpieza (rompe la navegación).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-[calc(env(safe-area-inset-bottom)+10rem)]">
      {(saveError || storage === 'memory') && (
        <p role="alert" className="flex items-center gap-2 bg-red-600 px-5 py-2 text-sm font-semibold text-white">
          <TriangleAlert className="size-4 shrink-0" />
          {saveError
            ? 'No se pudo guardar el último cambio. Exporta una copia desde Configuración.'
            : 'Este navegador no permite guardar: los datos se pierden al cerrar.'}
        </p>
      )}
      <Outlet />
      <BottomNav />
    </div>
  );
}
