import { describe, expect, it } from 'vitest';
import { orderResidences } from '../domain/route';
import { routeShareText, whatsappUrl } from '../domain/routeShare';
import { applyEdit, createTask, withStatus } from '../domain/taskOps';
import type { CategoryId } from '../domain/types';

const TODAY = '2026-12-11';
const T = '2026-12-11T08:00:00.000Z';
let n = 0;
const task = (residenceId: string, categoryId: CategoryId, title: string, day = TODAY) =>
  createTask({ residenceId, categoryId, title }, `t${++n}`, day, T);
const urgent = (t: ReturnType<typeof task>, notes?: string) =>
  applyEdit(t, { title: t.title, residenceId: t.residenceId, categoryId: t.categoryId, priority: 'alta', status: 'pendiente', notes }, T);

describe('texto de la ruta para WhatsApp', () => {
  const order = orderResidences(['la-paz', 'sacramento', 'anide']);

  it('paradas en el orden de la ruta, solo con pendientes, y encargos debajo', () => {
    const tasks = [
      task('sacramento', 'panales', 'Pañales'), // título = categoría: no se repite
      urgent(task('la-paz', 'frio', 'Insulina nevera'), 'Dejar en\nrecepción'),
      task('la-paz', 'batidos', 'Batidos fresa'),
      task('sacramento', 'tarjetas', 'Tarjetas', '2026-12-10'), // atrasada
      withStatus(task('anide', 'otros', 'Ya hecho'), 'completada', T), // no pendiente: Anide no sale
    ];
    expect(routeShareText(order, tasks, {}, new Set(['la-paz', 'sacramento']), TODAY, 'Viernes, 11 de diciembre')).toBe(
      [
        '🚚 *Ruta · Viernes, 11 de diciembre*',
        '',
        '*1. La Paz* (2)',
        '• ⚠️ *URGENTE* Insulina nevera _(Artículos de frío)_',
        '   ↳ Dejar en recepción',
        '• Batidos fresa _(Batidos)_',
        '',
        '*2. Sacramento* (2)',
        '• Tarjetas · atrasada desde ayer',
        '• Pañales',
        '',
        '_4 encargos · 2 paradas_',
      ].join('\n'),
    );
  });

  it('sin residencias elegidas devuelve null aunque haya encargos y notas', () => {
    expect(routeShareText(order, [task('anide', 'otros', 'X')], { 'la-paz': 'Nota' }, new Set(), TODAY, 'Hoy')).toBeNull();
  });

  it('solo las elegidas: una con encargos o nota pero no elegida no sale', () => {
    const text = routeShareText(order, [task('anide', 'otros', 'Fuera'), task('la-paz', 'otros', 'Dentro')], { sacramento: 'Nota fuera' }, new Set(['la-paz']), TODAY, 'Hoy');
    expect(text).toContain('*1. La Paz* (1)');
    expect(text).not.toMatch(/Anide|Sacramento|Fuera|Nota fuera/);
  });

  it('una elegida sin encargos ni nota sale como parada "sin encargos"', () => {
    const text = routeShareText(order, [], { anide: '  ' }, new Set(['anide']), TODAY, 'Hoy');
    expect(text).toBe(['🚚 *Ruta · Hoy*', '', '*1. Anide*', '_sin encargos_', '', '_0 encargos · 1 parada_'].join('\n'));
  });

  it('incluye la nota de las elegidas (también si solo tienen nota)', () => {
    const text = routeShareText(
      order,
      [task('sacramento', 'otros', 'Cajas')],
      { 'la-paz': 'Recoger neveras vacías', sacramento: '  Entrada por garaje\n\nLlamar al llegar ' },
      new Set(['la-paz', 'sacramento']),
      TODAY,
      'Hoy',
    );
    expect(text).toBe(
      [
        '🚚 *Ruta · Hoy*',
        '',
        '*1. La Paz*',
        '📝 Recoger neveras vacías',
        '',
        '*2. Sacramento* (1)',
        '📝 Entrada por garaje',
        '   Llamar al llegar',
        '• Cajas _(Otros)_',
        '',
        '_1 encargo · 2 paradas_',
      ].join('\n'),
    );
  });

  it('el enlace de WhatsApp lleva el texto codificado', () => {
    const url = whatsappUrl('*Ruta* & más\n1. La Paz');
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe('*Ruta* & más\n1. La Paz');
  });
});
