// E2E de ResiControl (una sola lista "Tareas de hoy"; cada tarea es solo del día en que se crea).
// Requiere `npm run preview` en marcha y Playwright accesible (NODE_PATH).
const { chromium, devices } = require('playwright');
const SHOTS = process.env.SHOTS ?? require('os').tmpdir();
const BASE = process.env.BASE ?? 'http://localhost:4173/';
const RES = ['Sacramento', 'La Paz', 'Tulipanes', 'Anide', 'San Miguel', 'Pino Grande', 'El Pilar', 'La Salud', 'Centro Querer', 'Casa Antonio Jefe'];
const results = []; const ok = (c, m) => results.push((c ? 'PASS ' : 'FAIL ') + m);
// Reintenta hasta 3 s: la generación y los renders ocurren tras la acción.
async function until(fn, expected) {
  let last;
  for (let i = 0; i < 30; i++) { last = await fn(); if (last === expected) return true; await new Promise((r) => setTimeout(r, 100)); }
  console.log('   (último valor:', JSON.stringify(last), 'esperado:', JSON.stringify(expected) + ')');
  return false;
}

(async () => {
  const browser = await chromium.launch();
  // Dispositivo en Nueva York a propósito: el día debe cambiar a medianoche de MADRID.
  const ctx = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1, locale: 'es-ES', timezoneId: 'America/New_York' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  // Viernes 4-dic-2026, 23:50 en Madrid (17:50 en Nueva York).
  await page.clock.install({ time: new Date('2026-12-04T22:50:00Z') });
  await page.goto(BASE);
  await page.waitForSelector('text=Añadir tarea de hoy');

  const go = async (hash) => page.goto(BASE + '#/' + hash); // solo hash: una recarga borraría los datos en memoria
  const h1 = () => page.locator('h1').innerText();
  const dlg = () => page.getByRole('dialog');
  const today = () => page.locator('section', { has: page.getByRole('heading', { name: 'Tareas de hoy' }) });
  const taskRows = (loc, re) => loc.getByRole('listitem').filter({ has: page.getByRole('checkbox') }).filter({ hasText: re }).count();
  const stat = (label) => page.locator(`text=${label}`).locator('..').locator('p').first().innerText();
  const noOverflow = async (label) => {
    const w = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(w <= 0, `sin scroll horizontal en ${label} (${w}px)`);
  };
  async function add(res, cat, desc) {
    await page.getByRole('button', { name: /Añadir tarea/ }).first().click();
    if (res) await dlg().getByRole('button', { name: res, exact: true }).click();
    await dlg().getByRole('button', { name: cat, exact: true }).click();
    if (desc) await dlg().getByRole('textbox', { name: 'Descripción' }).fill(desc);
    await dlg().getByRole('button', { name: /^Guardar/ }).click();
  }

  // ---------- 1. Inicio y navegación ----------
  ok(/Buen(os|as)/.test(await h1()), 'saludo');
  for (const r of RES) ok(await page.getByRole('link', { name: new RegExp('^' + r + ':') }).count() === 1, `inicio: ${r}`);
  ok(await page.getByRole('navigation').getByRole('link').count() === 3, 'barra inferior con 3 apartados (sin Agenda)');
  for (const [n, t] of [['Ruta', 'Ruta'], ['Pendiente', 'Todo pendiente'], ['Inicio', null]]) {
    await page.getByRole('navigation').getByRole('link', { name: n }).click();
    if (t) ok(await until(h1, t), `nav → ${n}`);
  }
  await page.getByRole('link', { name: 'Configuración' }).click();
  ok(await until(h1, 'Configuración'), 'configuración');
  await page.getByRole('button', { name: 'Volver' }).click();
  ok(await until(() => page.getByRole('button', { name: 'Añadir tarea de hoy' }).count(), 1), 'volver');
  await noOverflow('inicio');
  await page.getByRole('link', { name: /^Pendientes: \d+\. Ver listado/ }).click();
  ok(await until(h1, 'Todo pendiente'), 'tarjeta "Pendientes" abre el listado de pendientes');
  await go('');

  // ---------- 2. Alta: una sola opción ----------
  await page.getByRole('button', { name: 'Añadir tarea de hoy' }).click();
  ok(await dlg().getByRole('heading', { name: 'Nueva tarea de hoy' }).count() === 1, 'formulario "Nueva tarea de hoy"');
  ok(await dlg().getByRole('button', { name: 'Encargo', exact: true }).count() === 0 && await dlg().getByRole('button', { name: 'Habitual', exact: true }).count() === 0 && await dlg().getByRole('button', { name: 'Hoy', exact: true }).count() === 0, 'sin tipo encargo/habitual ni fechas');
  ok(await dlg().getByRole('switch').count() === 0, 'sin interruptor de repetición');
  await dlg().getByRole('button', { name: /^Guardar/ }).click();
  ok(await dlg().getByText('Elige una residencia').count() === 1, 'validación');
  await page.screenshot({ path: `${SHOTS}/40-alta.png` });
  await dlg().getByRole('button', { name: 'Cerrar' }).click();

  await add('Sacramento', 'Bolsas de medicamentos', 'Bolsas diarias');
  await add('Sacramento', 'Pañales', null);
  await add('Sacramento', 'Encargos generales', 'Insulina nevera');
  await add('La Paz', 'Batidos', null);
  ok(await until(() => stat('Pendientes'), '4'), 'pendientes = 4');
  await page.getByRole('link', { name: 'Pendientes: 4. Ver listado' }).click();
  ok(await until(h1, 'Todo pendiente'), 'desde la tarjeta: listado de pendientes');
  ok(await until(() => page.getByRole('checkbox', { name: /^Completar:/ }).count(), 4), 'el listado muestra las 4 pendientes');
  await go('');
  ok(await until(() => page.getByRole('link', { name: 'Sacramento: 3 pendientes' }).count(), 1), 'contador Sacramento = 3');

  // ---------- 3. Ficha de residencia ----------
  for (const r of RES) {
    await go('residencias');
    await page.getByRole('main').getByRole('link').filter({ hasText: r }).first().click();
    ok(await until(h1, r), `ficha: ${r}`);
    ok(await page.getByRole('heading', { name: 'Tareas de hoy' }).count() === 1 && await page.getByRole('heading', { name: 'Notas' }).count() === 1, `  ${r}: Tareas de hoy + Notas`);
    ok(await page.getByRole('heading', { name: /Encargos|Próximas/ }).count() === 0, `  ${r}: sin secciones de encargos/próximas`);
  }
  await go('residencias/sacramento');
  ok(await until(() => taskRows(today(), /Bolsas diarias|Pañales|Insulina nevera/), 3), 'Sacramento: 3 tareas de hoy');
  ok(await page.getByText(/Se repite/).count() === 0, 'sin rastro de repetición');
  ok(await page.getByRole('button', { name: 'Entregar: Insulina nevera' }).count() === 0, 'sin botón Entregar');

  // Alta desde la ficha: residencia preseleccionada
  await today().getByRole('button', { name: 'Añadir' }).click();
  ok(await dlg().getByRole('button', { name: 'Sacramento', exact: true }).getAttribute('aria-pressed') === 'true', 'residencia preseleccionada');
  await dlg().getByRole('button', { name: 'Cerrar' }).click();

  // ---------- 4. Edición completa + historial ----------
  await page.getByRole('button', { name: 'Editar: Insulina nevera' }).click();
  ok(await dlg().getByRole('heading', { name: 'Editar tarea' }).count() === 1, 'tocar abre la edición');
  ok(await dlg().getByRole('button', { name: 'Entregada' }).count() === 0, 'estados sin "Entregada"');
  await dlg().getByRole('textbox', { name: 'Descripción' }).fill('Insulina y tiras');
  await dlg().getByRole('button', { name: 'Urgente' }).click();
  await dlg().getByRole('button', { name: 'El Pilar', exact: true }).click();
  await dlg().getByRole('button', { name: 'Artículos de frío', exact: true }).click();
  await dlg().getByRole('textbox', { name: 'Notas' }).fill('Dejar en recepción');
  await dlg().getByRole('button', { name: 'Guardar cambios' }).click();
  ok(await until(() => page.getByRole('button', { name: 'Editar: Insulina y tiras' }).count(), 0), 'al cambiar de residencia sale de Sacramento');
  await go('residencias/el-pilar');
  const row = today().getByRole('listitem').filter({ hasText: 'Insulina y tiras' });
  ok(await until(() => row.count(), 1), 'movida a El Pilar');
  const txt = await row.innerText();
  ok(/Urgente/.test(txt) && /Artículos de frío/.test(txt), `prioridad y categoría editadas (${txt.replace(/\n/g, ' | ')})`);
  ok(await row.getByLabel('Tiene notas').count() === 1, 'indicador de notas');
  await row.getByRole('checkbox').click();
  await page.getByRole('button', { name: /Mostrar historial/ }).click();
  await page.getByRole('button', { name: 'Editar: Insulina y tiras' }).click();
  await dlg().locator('summary').click();
  const hist = await dlg().locator('ol li').allInnerTexts();
  ok(hist.length === 2 && /Creada/.test(hist[0]) && /Completada/.test(hist[1]), `historial: ${hist.map((h) => h.split('\n')[0]).join(' → ')}`);
  await page.screenshot({ path: `${SHOTS}/41-editar.png` });
  await dlg().getByRole('button', { name: 'Cancelada' }).click();
  await dlg().getByRole('button', { name: 'Guardar cambios' }).click();
  ok(await until(() => page.getByRole('button', { name: 'Editar: Insulina y tiras' }).innerText().then((t) => /Cancelada/.test(t)), true), 'cancelar desde la edición');

  // Completar una tarea de Sacramento (debe contar en "Hechas hoy")
  await go('residencias/sacramento');
  await page.getByRole('checkbox', { name: 'Completar: Bolsas diarias' }).click();
  ok(await until(() => page.getByRole('checkbox', { name: 'Marcar como pendiente: Bolsas diarias' }).count(), 0), 'completada sale de la lista de hoy (pasa al historial)');

  // Notas de la residencia
  await page.getByLabel('Notas de Sacramento').fill('Entrada por la puerta lateral');
  await page.clock.runFor(1000);
  ok(await until(() => page.getByText('Guardado', { exact: true }).count(), 1), 'nota autoguardada');

  // Borrado con doble toque
  await page.getByRole('button', { name: 'Añadir' }).first().click();
  await dlg().getByRole('button', { name: 'Otros', exact: true }).click();
  await dlg().getByRole('textbox', { name: 'Descripción' }).fill('Para borrar');
  await dlg().getByRole('button', { name: /^Guardar/ }).click();
  const borrar = today().getByRole('listitem').filter({ hasText: 'Para borrar' });
  await borrar.getByRole('button', { name: 'Borrar tarea' }).click();
  await borrar.getByRole('button', { name: 'Confirmar borrado' }).click();
  ok(await until(() => taskRows(today(), /Para borrar/), 0), 'borrado con confirmación');

  // Sin duplicados al navegar y volver a la app
  await go('');
  const pendBefore = await stat('Pendientes');
  for (let i = 0; i < 3; i++) {
    await go(''); await go('pendiente');
    await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
  }
  await go('');
  ok(await until(() => stat('Pendientes'), pendBefore), `sin duplicados tras navegar y volver a la app (pendientes = ${pendBefore})`);

  // ---------- 5. Cambio de día (medianoche de Madrid, móvil en NY) ----------
  await go('');
  ok(await until(() => stat('Hechas hoy'), '1'), 'hechas hoy = 1 antes de medianoche (la cancelada no cuenta)');
  await page.clock.fastForward('15:00'); // → sábado 00:05 Madrid
  ok(await until(() => stat('Hechas hoy'), '0'), 'hechas hoy vuelve a 0 tras la medianoche de Madrid');
  ok(await until(() => page.locator('header p').first().innerText().then((t) => /Sábado/.test(t)), true), 'cabecera: sábado');
  await go('residencias/sacramento');
  ok(await until(() => taskRows(today(), /^Bolsas diarias/), 0), 'la completada ayer no reaparece');
  ok(await until(() => taskRows(today(), /^Pañales/), 1), 'Pañales pendiente: sigue una sola vez (no se duplica)');
  ok(await until(() => today().getByRole('listitem').filter({ has: page.getByRole('checkbox') }).filter({ hasText: /^Pañales/ }).innerText().then((t) => /Vencida · Ayer/.test(t)), true), 'la del viernes aparece "Vencida · Ayer"');
  await add(null, 'Tarjetas', 'Tarjetas sábado');
  ok(await until(() => taskRows(today(), /Tarjetas sábado/), 1), 'nueva tarea del sábado');
  ok(await until(() => today().getByRole('listitem').filter({ hasText: 'Tarjetas sábado' }).innerText().then((t) => !/Vencida|Ayer/.test(t)), true), 'la nueva no muestra fecha (es de hoy)');
  await go('residencias/la-paz');
  ok(await until(() => taskRows(today(), /Batidos/), 1), 'tarea pendiente de La Paz sigue (atrasada) y no se duplica');

  // ---------- 6. Varios días sin abrir la app ----------
  await page.clock.fastForward('48:00:00'); // → lunes
  await go('residencias/sacramento');
  ok(await until(() => taskRows(today(), /Pañales|Tarjetas sábado/), 2), 'el lunes: nada se borra ni se crea solo');
  ok(await until(() => page.getByText(/\d+ atrasadas?/).count(), 1), 'indicador de atrasadas en la ficha');
  await go('');
  ok(await until(() => stat('Pendientes'), '3'), 'pendientes = 3 (Pañales, Tarjetas, Batidos)');
  await page.screenshot({ path: `${SHOTS}/42-ficha.png`, fullPage: true });
  await go('pendiente');
  await page.screenshot({ path: `${SHOTS}/43-pendiente.png`, fullPage: true });

  // ---------- 6b. Historial de un mes ----------
  // Terminadas el viernes 4-dic: Bolsas diarias (Sacramento, completada) e Insulina y tiras (El Pilar, cancelada).
  // Dos saltos: uno solo de 27 días desborda el reloj simulado (límite de 32 bits ≈ 24,8 días).
  await page.clock.fastForward(14 * 86_400_000);
  await page.clock.fastForward(13 * 86_400_000); // lunes 7-dic + 27 días → domingo 3-ene (día 30)
  await go('');
  ok(await until(() => page.locator('header p').first().innerText().then((t) => /3 de enero/.test(t)), true), 'reloj: 3 de enero');
  await go('residencias/sacramento');
  ok(await until(() => page.getByRole('button', { name: /Mostrar historial \(1\)/ }).count(), 1), 'día 30: la completada sigue en el historial');
  await page.getByRole('button', { name: /Mostrar historial/ }).click();
  ok(await page.getByText('Las tareas terminadas se conservan 30 días.').count() === 1, 'el historial indica que se conserva 30 días');
  await page.clock.fastForward('24:00:00'); // → 4-ene (día 31)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  ok(await until(() => page.getByRole('button', { name: /historial/ }).count(), 0), 'día 31: la completada se borra sola');
  ok(await until(() => taskRows(today(), /^Pañales/), 1), 'la pendiente de hace un mes NO se borra');
  await go('residencias/el-pilar');
  ok(await until(() => page.getByText('Insulina y tiras').count(), 0), 'día 31: la cancelada también se borra');

  // ---------- 7. Móvil pequeño, rutas, PWA ----------
  await page.setViewportSize({ width: 360, height: 640 });
  for (const r of ['residencias/sacramento', 'residencias', 'pendiente', 'ajustes', '']) { await go(r); await noOverflow(`360px /${r}`); }
  await go('agenda');
  ok(await until(h1, 'Pantalla no encontrada'), '/agenda ya no existe');
  const mf = await (await page.request.get(BASE + 'manifest.webmanifest')).json();
  ok(mf.display === 'standalone' && mf.icons.length === 3, 'manifest PWA');
  ok(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())), 'service worker registrado');

  ok(errors.length === 0, 'sin errores de consola: ' + JSON.stringify(errors));
  console.log(results.join('\n'));
  console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} PASS`);
  await browser.close();
})().catch((e) => { console.log(results.join('\n')); console.error(e); process.exit(1); });
