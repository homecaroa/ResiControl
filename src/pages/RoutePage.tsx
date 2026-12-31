import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type Modifier,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, CircleCheckBig, GripVertical, MessageCircle, NotebookPen, Plus, TriangleAlert, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { ResidenceBadge } from '../components/ResidenceBadge';
import { selectedToday, stopStatus, visitedToday, type StopStatus } from '../domain/route';
import { residenceNote, routeShareText } from '../domain/routeShare';
import { ShareRouteSheet } from '../features/route-share/ShareRouteSheet';
import type { Residence } from '../domain/types';
import { formatLongDate, plural } from '../lib';
import { useRouteOrder } from '../lib/useRouteOrder';
import { useTaskViews } from '../lib/useTaskViews';
import { useData } from '../store/DataContext';

/** Solo movimiento vertical: es una lista. */
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

const STYLE: Record<StopStatus, { card: string; text: string; check: string }> = {
  repartir: { card: 'bg-white ring-[3px] ring-red-500', text: 'text-red-700', check: 'border-2 border-slate-300 bg-white text-slate-300' },
  quedan: { card: 'bg-orange-50 ring-[3px] ring-orange-500', text: 'text-orange-800', check: 'bg-orange-500 text-white' },
  hecha: { card: 'bg-emerald-50 ring-2 ring-emerald-500', text: 'text-emerald-800', check: 'bg-emerald-600 text-white' },
  fuera: { card: 'bg-white/60 shadow-none', text: 'text-muted', check: '' },
};

function statusText(status: StopStatus, pending: number): string {
  switch (status) {
    case 'repartir':
      return pending > 0 ? `Por repartir · ${plural(pending, 'pendiente', 'pendientes')}` : 'Por entregar';
    case 'quedan':
      return `Entregado · ${pending === 1 ? 'queda 1' : `quedan ${pending}`}`;
    case 'hecha':
      return 'Entregado';
    case 'fuera':
      return pending > 0 ? `${plural(pending, 'encargo', 'encargos')} · hoy no` : 'Hoy no';
  }
}

export function RoutePage() {
  const residences = useRouteOrder();
  const { route, today, tasks, notes, reorderRoute } = useData();
  const [sharing, setSharing] = useState(false);
  const { pendingByResidence } = useTaskViews();
  const visited = visitedToday(route, today);
  const selected = selectedToday(route, today);
  const shareText = routeShareText(residences, tasks, selected, visited, today, formatLongDate(new Date()));

  const stops = residences.map((r) => {
    const pending = pendingByResidence.get(r.id) ?? 0;
    const status = stopStatus(pending, selected.has(r.id), visited.has(r.id));
    return { residence: r, pending, note: residenceNote(notes, r.id), status };
  });
  const left = stops.filter((s) => s.status === 'repartir' || s.status === 'quedan').length;

  const sensors = useSensors(
    // El arrastre empieza solo desde el asa (⋮⋮), así el resto de la lista hace scroll con normalidad.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = residences.map((r) => r.id);
  const name = (id: unknown) => residences.find((r) => r.id === id)?.name ?? '';
  const pos = (id: unknown) => ids.indexOf(String(id)) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Moviendo ${name(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${name(active.id)} en la posición ${pos(over.id)}.` : `${name(active.id)} fuera de la lista.`),
    onDragEnd: ({ active, over }) => (over ? `${name(active.id)} colocada en la posición ${pos(over.id)}.` : `${name(active.id)} sin mover.`),
    onDragCancel: ({ active }) => `Cancelado. ${name(active.id)} vuelve a su sitio.`,
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    reorderRoute(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  }

  return (
    <>
      <PageHeader
        title="Ruta"
        subtitle={
          selected.size === 0
            ? 'Elige qué repartes hoy'
            : left === 0
              ? `Reparto de hoy: ${plural(selected.size, 'residencia', 'residencias')}`
              : `Quedan ${left} de ${plural(selected.size, 'parada', 'paradas')}`
        }
      />
      <main className="flex flex-col gap-4 px-5">
        {left === 0 && selected.size > 0 && (
          <p role="status" className="flex items-center gap-2 rounded-3xl bg-emerald-600 p-4 font-bold text-white animate-fade-up">
            <CircleCheckBig className="size-6 shrink-0" /> Todo repartido. No se queda nada atrás.
          </p>
        )}
        {shareText && (
          <button
            type="button"
            onClick={() => setSharing(true)}
            className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-[#075E54] font-bold text-white shadow-sm active:scale-[0.98]"
          >
            <MessageCircle className="size-5" /> Enviar la ruta de hoy
          </button>
        )}
        {sharing && shareText && <ShareRouteSheet text={shareText} onClose={() => setSharing(false)} />}
        <p className="text-sm text-muted">
          Pulsa <strong>Añadir</strong> en las residencias que vas a repartir hoy y marca{' '}
          <Check className="inline size-4 align-text-bottom" aria-hidden /> al entregar en cada una;{' '}
          <X className="inline size-4 align-text-bottom" aria-hidden /> la quita del reparto sin marcarla. Arrastra{' '}
          <GripVertical className="inline size-4 align-text-bottom" aria-hidden /> para ordenar. El reparto se vacía cada día.
        </p>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[verticalOnly]}
          onDragEnd={onDragEnd}
          accessibility={{
            announcements,
            screenReaderInstructions: {
              draggable:
                'Para mover, pulsa espacio o intro, usa las flechas arriba y abajo y vuelve a pulsar espacio o intro para soltar. Escape cancela.',
            },
          }}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol className="flex flex-col gap-3" aria-label="Orden de la ruta">
              {stops.map((s, i) => (
                <Stop key={s.residence.id} index={i} {...s} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      </main>
    </>
  );
}

function Stop({
  residence: r,
  pending,
  note,
  status,
  index,
}: {
  residence: Residence;
  pending: number;
  note: string;
  status: StopStatus;
  index: number;
}) {
  const { toggleVisited, toggleSelected } = useData();
  const inRoute = status !== 'fuera';
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: r.id });
  const st = STYLE[status];
  const visited = status === 'quedan' || status === 'hecha';

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative ${isDragging ? 'z-10' : ''}`}
      data-status={status}
      data-residence={r.id}
      data-has-note={note ? 'true' : undefined}
      data-selected={inRoute ? 'true' : undefined}
    >
      <div
        className={`flex flex-col rounded-3xl py-2.5 pl-1 pr-2.5 shadow-sm transition-shadow ${st.card} ${
          isDragging ? 'scale-[1.02] shadow-xl' : ''
        }`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Mover ${r.name} (posición ${index + 1})`}
            className="grid h-12 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-slate-400 active:cursor-grabbing"
          >
            <GripVertical className="size-5" />
          </button>
          <Link
            to={`/residencias/${r.id}`}
            className="flex min-w-0 flex-1 items-center gap-2 py-1"
          >
            <span className={`relative ${inRoute ? '' : 'opacity-50'}`}>
              <ResidenceBadge residence={r} size={40} />
              <span
                aria-hidden
                className="absolute -left-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-slate-800 text-[0.7rem] font-extrabold text-white"
              >
                {index + 1}
              </span>
            </span>
            <span className="min-w-0">
              <span
                className={`line-clamp-2 break-words text-lg font-extrabold leading-tight ${inRoute ? '' : 'opacity-60'}`}
                style={{ color: r.color.ink }}
              >
                {r.name}
              </span>
              <span className={`flex items-center gap-1 text-sm font-bold ${st.text}`}>
                {status === 'quedan' && <TriangleAlert className="size-4 shrink-0" aria-hidden />}
                {statusText(status, pending)}
              </span>
            </span>
          </Link>
          {inRoute ? (
            // ✕ (quitar) y ✓ (entregado) separados, con el rótulo dentro del botón del ✓: antes el
            // texto "Quitar" pegado bajo el ✓ parecía ser del círculo y se marcaba entregado sin querer.
            <div className="flex shrink-0 items-start">
              <button
                type="button"
                onClick={() => toggleSelected(r.id)}
                aria-label={`Quitar ${r.name} del reparto de hoy`}
                title="Quitar del reparto de hoy"
                className="grid size-10 place-items-center rounded-full text-slate-500 transition active:scale-90 active:bg-slate-100"
              >
                <span className="grid size-8 place-items-center rounded-full bg-slate-100">
                  <X className="size-4" strokeWidth={2.5} />
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleVisited(r.id)}
                aria-pressed={visited}
                aria-label={`Entregado: ${r.name}`}
                className={`flex w-14 flex-col items-center gap-0.5 rounded-xl transition active:scale-90 ${st.text}`}
              >
                <span className={`grid size-12 place-items-center rounded-full ${st.check}`}>
                  <Check className="size-6" strokeWidth={3} />
                </span>
                <span className="text-[0.7rem] font-bold">{visited ? 'Entregado' : 'Entregar'}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => toggleSelected(r.id)}
              aria-label={`Añadir ${r.name} al reparto de hoy`}
              className="flex h-11 shrink-0 items-center gap-1 rounded-full border-2 border-violet-200 bg-white px-3 text-sm font-bold text-violet-700 transition active:scale-95"
            >
              <Plus className="size-4" strokeWidth={3} /> Añadir
            </button>
          )}
        </div>
        {note && <NoteRow residence={r} note={note} />}
      </div>
    </li>
  );
}

/**
 * Señal de nota de la residencia: se ve siempre, también al marcar la visita, para no
 * pasarla por alto. La ✕ la vacía con doble toque (el primero pide confirmación 3 s).
 */
function NoteRow({ residence: r, note }: { residence: Residence; note: string }) {
  const { saveNote } = useData();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <div className="mt-1 flex items-start gap-1.5 pl-10">
      <Link
        to={`/residencias/${r.id}`}
        className="flex min-w-0 flex-1 items-start gap-1 rounded-lg bg-amber-100 px-1.5 py-1 text-xs font-semibold text-amber-900"
      >
        <NotebookPen className="mt-px size-3.5 shrink-0" aria-hidden />
        <span className="line-clamp-2 break-words">
          <span className="sr-only">Nota: </span>
          {note}
        </span>
      </Link>
      <button
        type="button"
        onClick={() => (armed ? saveNote(r.id, '') : setArmed(true))}
        aria-label={armed ? `Confirmar: vaciar nota de ${r.name}` : `Vaciar nota de ${r.name}`}
        className={`grid h-8 shrink-0 place-items-center rounded-lg text-xs font-bold transition active:scale-95 ${
          armed ? 'bg-red-600 px-2.5 text-white' : 'w-8 bg-amber-100 text-amber-900'
        }`}
      >
        {armed ? '¿Vaciar?' : <X className="size-4" strokeWidth={2.5} />}
      </button>
    </div>
  );
}
