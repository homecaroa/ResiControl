import type { Residence } from '../domain/types';

/** Residencias y puntos de entrega atendidos. El orden define el orden de presentación. */
export const RESIDENCES: readonly Residence[] = [
  { id: 'sacramento', name: 'Sacramento', short: 'SA', color: { soft: '#ffe4e6', strong: '#fb7185', ink: '#9f1239' } },
  { id: 'la-paz', name: 'La Paz', short: 'LP', color: { soft: '#e0f2fe', strong: '#38bdf8', ink: '#075985' } },
  { id: 'tulipanes', name: 'Tulipanes', short: 'TU', color: { soft: '#fae8ff', strong: '#e879f9', ink: '#86198f' } },
  { id: 'anide', name: 'Anide', short: 'AN', color: { soft: '#fef3c7', strong: '#f59e0b', ink: '#92400e' } },
  { id: 'san-miguel', name: 'San Miguel', short: 'SM', color: { soft: '#e0e7ff', strong: '#818cf8', ink: '#3730a3' } },
  { id: 'pino-grande', name: 'Pino Grande', short: 'PG', color: { soft: '#d1fae5', strong: '#34d399', ink: '#065f46' } },
  { id: 'el-pilar', name: 'El Pilar', short: 'EP', color: { soft: '#ede9fe', strong: '#a78bfa', ink: '#5b21b6' } },
  { id: 'la-salud', name: 'La Salud', short: 'LS', color: { soft: '#ccfbf1', strong: '#2dd4bf', ink: '#115e59' } },
  { id: 'centro-querer', name: 'Centro Querer', short: 'CQ', color: { soft: '#ffedd5', strong: '#fb923c', ink: '#9a3412' } },
  { id: 'casa-antonio-jefe', name: 'Casa Antonio Jefe', short: 'AJ', color: { soft: '#ecfccb', strong: '#a3e635', ink: '#3f6212' } },
];

const byId = new Map(RESIDENCES.map((r) => [r.id, r]));

export function getResidence(id: string): Residence | undefined {
  return byId.get(id);
}
