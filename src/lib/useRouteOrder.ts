import { useMemo } from 'react';
import { orderResidences } from '../domain/route';
import type { Residence } from '../domain/types';
import { useData } from '../store/DataContext';

/** Residencias en el orden de la ruta (el que elige el usuario arrastrando). Se usa en toda la app. */
export function useRouteOrder(): Residence[] {
  const { route } = useData();
  return useMemo(() => orderResidences(route.order), [route.order]);
}
