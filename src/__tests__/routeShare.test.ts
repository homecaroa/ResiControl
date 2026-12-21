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
    expect(routeShareText(order, tasks, new Set(['la-paz', 'sacramento']), new Set(), TODAY, 'Viernes, 11 de diciembre')).toBe(
      [
        '🚚 *Ruta · Viernes, 11 de diciembre*',
        '',
        '*1. La Paz* (2)',
        '• ⚠️ *URGENTE* Insulina nevera _(Artículos de frío)_',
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

  it('sin residencias elegidas devuelve null aunque haya encargos', () => {
    expect(routeShareText(order, [task('anide', 'otros', 'X')], new Set(), new Set(), TODAY, 'Hoy')).toBeNull();
  });

  it('solo las elegidas: una con encargos pero no elegida no sale', () => {
    const text = routeShareText(order, [task('anide', 'otros', 'Fuera'), task('la-paz', 'otros', 'Dentro')], new Set(['la-paz']), new Set(), TODAY, 'Hoy');
    expect(text).toContain('*1. La Paz* (1)');
    expect(text).not.toMatch(/Anide|Sacramento|Fuera/);
  });

  it('una elegida sin encargos sale solo con su nombre', () => {
    const text = routeShareText(order, [], new Set(['anide']), new Set(), TODAY, 'Hoy');
    expect(text).toBe(['🚚 *Ruta · Hoy*', '', '*1. Anide*', '', '_0 encargos · 1 parada_'].join('\n'));
  });

  it('nunca incluye notas: ni de la residencia (no son parámetro) ni de los encargos', () => {
    const text = routeShareText(order, [urgent(task('la-paz', 'otros', 'Cajas'), 'Nota privada')], new Set(['la-paz']), new Set(), TODAY, 'Hoy');
    expect(text).toBe(['🚚 *Ruta · Hoy*', '', '*1. La Paz* (1)', '• ⚠️ *URGENTE* Cajas _(Otros)_', '', '_1 encargo · 1 parada_'].join('\n'));
    expect(text).not.toMatch(/Nota privada|↳|📝/);
  });

  it('las marcadas con ✓ salen como entregadas (y dicen si queda algo)', () => {
    const text = routeShareText(
      order,
      [task('la-paz', 'otros', 'Cajas'), task('sacramento', 'otros', 'Bolsas')],
      new Set(['la-paz', 'sacramento', 'anide']),
      new Set(['la-paz', 'anide']),
      TODAY,
      'Hoy',
    );
    expect(text).toBe(
      [
        '🚚 *Ruta · Hoy*',
        '',
        '✅ *1. La Paz* · _entregado, queda 1_',
        '• Cajas _(Otros)_',
        '',
        '*2. Sacramento* (1)',
        '• Bolsas _(Otros)_',
        '',
        '✅ *3. Anide* · _entregado_',
        '',
        '_2 encargos · 3 paradas · 2 entregadas_',
      ].join('\n'),
    );
  });

  it('una visita no elegida no cuenta', () => {
    expect(routeShareText(order, [], new Set(['anide']), new Set(['la-paz']), TODAY, 'Hoy')).toBe(
      ['🚚 *Ruta · Hoy*', '', '*1. Anide*', '', '_0 encargos · 1 parada_'].join('\n'),
    );
  });

  it('el enlace de WhatsApp lleva el texto codificado', () => {
    const url = whatsappUrl('*Ruta* & más\n1. La Paz');
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe('*Ruta* & más\n1. La Paz');
  });
});
