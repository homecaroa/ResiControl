import { getCategory } from '../data/categories';
import { formatRelativeDay } from '../lib/dates';
import { byDueDate, isPending } from '../lib/tasks';
import { plural } from '../lib/text';
import type { DateKey, Residence, Task } from './types';

/** Nota de la residencia sin espacios sobrantes; '' si está vacía. */
export function residenceNote(notes: Readonly<Record<string, string>>, residenceId: string): string {
  return (notes[residenceId] ?? '').trim();
}

/**
 * Texto de la ruta del día para enviar por WhatsApp (formato: *negrita*, _cursiva_).
 * Paradas = residencias con encargos pendientes o con nota, en el orden de la ruta.
 * Devuelve null si no hay ninguna.
 */
export function routeShareText(
  residences: readonly Residence[],
  tasks: readonly Task[],
  notes: Readonly<Record<string, string>>,
  today: DateKey,
  dateLabel: string,
): string | null {
  const stops = residences
    .map((r) => ({
      r,
      note: residenceNote(notes, r.id),
      items: tasks.filter((t) => t.residenceId === r.id && isPending(t)).sort(byDueDate),
    }))
    .filter((s) => s.items.length > 0 || s.note !== '');
  if (stops.length === 0) return null;

  const lines = [`🚚 *Ruta · ${dateLabel}*`, ''];
  stops.forEach(({ r, note, items }, i) => {
    lines.push(`*${i + 1}. ${r.name}*${items.length > 0 ? ` (${items.length})` : ''}`);
    if (note) lines.push(`📝 ${note.split(/\s*\n\s*/).filter(Boolean).join('\n   ')}`);
    for (const t of items) lines.push(...taskLines(t, today));
    lines.push('');
  });
  const total = stops.reduce((n, s) => n + s.items.length, 0);
  lines.push(`_${plural(total, 'encargo', 'encargos')} · ${plural(stops.length, 'parada', 'paradas')}_`);
  return lines.join('\n');
}

function taskLines(t: Task, today: DateKey): string[] {
  const category = getCategory(t.categoryId).label;
  let line = '• ';
  if (t.priority === 'alta') line += '⚠️ *URGENTE* ';
  line += t.title;
  // La descripción por defecto es el nombre de la categoría: no repetirla.
  if (t.title !== category) line += ` _(${category})_`;
  if (t.dueDate < today) line += ` · atrasada desde ${formatRelativeDay(t.dueDate, today).toLowerCase()}`;
  const out = [line];
  if (t.notes) out.push(`   ↳ ${t.notes.replace(/\s*\n\s*/g, ' ')}`);
  return out;
}

/** Enlace que abre WhatsApp con el texto listo para elegir el chat. */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
