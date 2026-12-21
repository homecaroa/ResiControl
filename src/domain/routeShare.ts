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
 * Paradas = solo las residencias ELEGIDAS para el reparto de hoy, en el orden de la
 * ruta, con sus encargos pendientes. Tener encargos o nota no basta.
 * Sin notas (ni de la residencia ni de los encargos): el texto sale del móvil y
 * las notas son de uso personal. Las paradas ya marcadas con ✓ (visitadas hoy)
 * salen como entregadas. Devuelve null si no se ha elegido ninguna.
 */
export function routeShareText(
  residences: readonly Residence[],
  tasks: readonly Task[],
  selected: ReadonlySet<string>,
  visited: ReadonlySet<string>,
  today: DateKey,
  dateLabel: string,
): string | null {
  const stops = residences
    .filter((r) => selected.has(r.id))
    .map((r) => ({
      r,
      done: visited.has(r.id),
      items: tasks.filter((t) => t.residenceId === r.id && isPending(t)).sort(byDueDate),
    }));
  if (stops.length === 0) return null;

  const lines = [`🚚 *Ruta · ${dateLabel}*`, ''];
  stops.forEach(({ r, done, items }, i) => {
    if (done) {
      const left = items.length > 0 ? `, ${items.length === 1 ? 'queda 1' : `quedan ${items.length}`}` : '';
      lines.push(`✅ *${i + 1}. ${r.name}* · _entregado${left}_`);
    } else {
      lines.push(`*${i + 1}. ${r.name}*${items.length > 0 ? ` (${items.length})` : ''}`);
    }
    for (const t of items) lines.push(taskLine(t, today));
    lines.push('');
  });
  const total = stops.reduce((n, s) => n + s.items.length, 0);
  const done = stops.filter((s) => s.done).length;
  const doneText = done > 0 ? ` · ${done} ${done === 1 ? 'entregada' : 'entregadas'}` : '';
  lines.push(`_${plural(total, 'encargo', 'encargos')} · ${plural(stops.length, 'parada', 'paradas')}${doneText}_`);
  return lines.join('\n');
}

function taskLine(t: Task, today: DateKey): string {
  const category = getCategory(t.categoryId).label;
  let line = '• ';
  if (t.priority === 'alta') line += '⚠️ *URGENTE* ';
  line += t.title;
  // La descripción por defecto es el nombre de la categoría: no repetirla.
  if (t.title !== category) line += ` _(${category})_`;
  if (t.dueDate < today) line += ` · atrasada desde ${formatRelativeDay(t.dueDate, today).toLowerCase()}`;
  return line;
}

/** Enlace que abre WhatsApp con el texto listo para elegir el chat. */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
