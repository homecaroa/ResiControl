import { CATEGORY_ICONS } from '../data/categories';
import type { CategoryId } from '../domain/types';

export function CategoryIcon({ id, className = 'size-5' }: { id: CategoryId; className?: string }) {
  const Icon = CATEGORY_ICONS[id];
  // Decorativo: siempre se muestra junto al nombre de la categoría.
  return <Icon className={className} aria-hidden strokeWidth={2.2} />;
}
