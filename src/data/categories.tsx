import { Baby, CreditCard, CupSoda, Package, Pill, Snowflake, Tag, type LucideIcon } from 'lucide-react';
import type { Category, CategoryId } from '../domain/types';

export const CATEGORIES: readonly Category[] = [
  { id: 'bolsas-medicacion', label: 'Bolsas de medicamentos' },
  { id: 'frio', label: 'Artículos de frío' },
  { id: 'panales', label: 'Pañales' },
  { id: 'batidos', label: 'Batidos' },
  { id: 'tarjetas', label: 'Tarjetas' },
  { id: 'encargos-generales', label: 'Encargos generales' },
  { id: 'otros', label: 'Otros' },
];

export const CATEGORY_ICONS: Record<CategoryId, LucideIcon> = {
  'bolsas-medicacion': Pill,
  frio: Snowflake,
  panales: Baby,
  batidos: CupSoda,
  tarjetas: CreditCard,
  'encargos-generales': Package,
  otros: Tag,
};

const byId = new Map(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: CategoryId): Category {
  // Todas las CategoryId están en CATEGORIES; el fallback protege ante datos antiguos.
  return byId.get(id) ?? { id: 'otros', label: 'Otros' };
}
