// E2E de la Ruta: ordenar arrastrando (ratón, dedo y teclado), marcar visitadas, colores y persistencia.
// Requiere `npm run preview` en marcha y Playwright accesible.
const { chromium, devices } = require('playwright');
const BASE = process.env.BASE ?? 'http://localhost:4173/';
const SHOTS = process.env.SHOTS ?? require('os').tmpdir();
const DEFAULT = ['sacramento', 'la-paz', 'tulipanes', 'anide', 'san-miguel', 'pino-grande', 'el-pilar', 'la-salud', 'centro-querer', 'casa-antonio-jefe'];
const results = []; const ok = (c, m) => results.push((c ? 'PASS ' : 'FAIL ') + m);
async function until(fn, expected) {
  let last;
  for (let i = 0; i < 30; i++) { last = await fn(); if (JSON.stringify(last) === JSON.stringify(expected)) return true; await new Promise((r) => setTimeout(r, 100)); }
  console.log('   (último valor:', JSON.stringify(last), 'esperado:', JSON.stringify(expected) + ')');
  return false;
}

(async () => {
  const browser = await chromium.launch();
  const opts = { ...devices['Pixel 7'], deviceScaleFactor: 1, locale: 'es-ES' };
  const ctx = await browser.newContext({ ...opts, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  const dlg = () => page.getByRole('dialog');
  const open = async (hash = '') => { await page.goto(BASE + '#/' + hash); await page.waitForSelector('nav'); };
  const order = () => page.locator('li[data-residence]').evaluateAll((lis) => lis.map((li) => li.dataset.residence));
  const status = (id) => page.locator(`li[data-residence="${id}"]`).getAttribute('data-status');
  const handle = (name) => page.getByRole('button', { name: new RegExp('^Mover ' + name + ' ') });
  async function add(res, desc) {
    await page.getByRole('button', { name: 'Añadir tarea de hoy' }).click();
    await dlg().getByRole('button', { name: res, exact: true }).click();
    await dlg().getByRole('button', { name: 'Otros', exact: true }).click();
    await dlg().getByRole('textbox', { name: 'Descripción' }).fill(desc);
    await dlg().getByRole('button', { name: /^Guardar/ }).click();
  }
  async function box(loc) { await loc.scrollIntoViewIfNeeded(); return loc.boundingBox(); }

  // ---------- 1. Cada día empieza sin nada elegido ----------
  await open();
  await add('Anide', 'Bolsas Anide');
  await add('La Paz', 'Batidos La Paz');
  await page.getByRole('navigation').getByRole('link', { name: 'Ruta' }).click();
  ok(await until(() => page.locator('h1').innerText(), 'Ruta'), 'pestaña Ruta');
  ok(await until(order, DEFAULT), 'orden por defecto');
  ok(await page.locator('li[data-selected]').count() === 0, 'nada elegido por defecto (aunque haya encargos)');
  ok(await status('anide') === 'fuera' && await status('la-paz') === 'fuera', 'con encargos pero sin elegir: "fuera"');
  ok(await page.locator('li[data-residence="anide"]').innerText().then((t) => /1 encargo · hoy no/.test(t)), 'no elegida con encargos: "1 encargo · hoy no"');
  ok(await page.getByText('Elige qué repartes hoy').count() === 1, 'resumen: pide elegir');
  ok(await page.getByRole('button', { name: 'Enviar la ruta de hoy' }).count() === 0, 'sin nada elegido: no se ofrece enviar');
  ok(await page.getByRole('button', { name: 'Entregado: Anide' }).count() === 0, 'sin elegir: no se puede marcar la visita');
  // Tailwind 4 usa colores oklch: se comprueba que haya un anillo de 3px con color (no transparente).
  const ringOf = (id) => page.locator(`li[data-residence="${id}"] > div`).evaluate((el) => getComputedStyle(el).boxShadow);
  const hasRing = (r) => /(oklch|rgb)\([^)]*\) 0px 0px 0px 3px/.test(r) && !/rgba\(0, 0, 0, 0\) 0px 0px 0px 3px/.test(r);
  ok(!hasRing(await ringOf('anide')), 'no elegida: sin borde rojo aunque tenga encargos');

  // Elegir La Paz y Anide
  await page.getByRole('button', { name: 'Añadir La Paz al reparto de hoy' }).click();
  await page.getByRole('button', { name: 'Añadir Anide al reparto de hoy' }).click();
  ok(await until(() => status('anide'), 'repartir'), 'elegida con encargos: "repartir"');
  ok(await status('la-paz') === 'repartir' && await status('sacramento') === 'fuera', 'solo cambian las elegidas');
  ok(await until(async () => hasRing(await ringOf('anide')), true), 'elegida: borde rojo (tras la transición)');
  ok(!hasRing(await ringOf('sacramento')), 'no elegida: sin borde');
  ok(await page.getByText('Quedan 2 de 2 paradas').count() === 1, 'resumen: quedan 2 de 2');

  // ---------- 1b. Enviar la ruta por WhatsApp ----------
  await page.getByRole('button', { name: 'Enviar la ruta de hoy' }).click();
  const preview = await dlg().getByLabel('Texto de la ruta').innerText();
  ok(/^🚚 \*Ruta · .+\*/.test(preview), 'texto: cabecera con la fecha');
  ok(/\*1\. La Paz\* \(1\)\n• Batidos La Paz _\(Otros\)_\n\n\*2\. Anide\* \(1\)\n• Bolsas Anide _\(Otros\)_/.test(preview), 'texto: paradas en orden con sus encargos');
  ok(!/Sacramento/.test(preview), 'texto: no incluye residencias sin encargos');
  ok(/_2 encargos · 2 paradas_$/.test(preview), 'texto: total');
  const href = await dlg().getByRole('link', { name: 'Enviar por WhatsApp' }).getAttribute('href');
  ok(href.startsWith('https://wa.me/?text=') && decodeURIComponent(href.slice(20)) === preview, 'enlace de WhatsApp con el mismo texto');
  await dlg().getByRole('button', { name: 'Copiar' }).click();
  ok(await until(() => page.getByText('Texto copiado.', { exact: false }).count(), 1), 'copiar: aviso');
  ok(await page.evaluate(() => navigator.clipboard.readText()) === preview, 'copiar: el portapapeles tiene el texto');
  await page.screenshot({ path: `${SHOTS}/52-compartir.png` });
  await dlg().getByRole('button', { name: 'Cerrar' }).click();

  // ---------- 1c. Notas: se ven en la ruta, pero nunca van al WhatsApp ----------
  ok(await page.locator('li[data-has-note]').count() === 0, 'sin notas: ninguna señal');
  await page.locator('li[data-residence="sacramento"] a').click();
  await page.getByLabel('Notas de Sacramento').fill('Recoger neveras vacías\nLlamar al llegar');
  await page.getByRole('navigation').getByRole('link', { name: 'Ruta' }).click(); // al salir se guarda
  await page.waitForSelector('li[data-residence]');
  const sac = page.locator('li[data-residence="sacramento"]');
  ok(await until(() => sac.getAttribute('data-has-note'), 'true'), 'nota: señal en la tarjeta aunque no esté elegida');
  ok(await sac.innerText().then((t) => /Recoger neveras vacías/.test(t)), 'nota: se ve el texto de la nota (recortado a 2 líneas)');
  ok(await sac.locator('.bg-amber-100 .line-clamp-2').count() === 1, 'nota: limitada a 2 líneas');
  ok(await status('sacramento') === 'fuera', 'una nota NO elige la residencia');
  await page.getByRole('button', { name: 'Enviar la ruta de hoy' }).click();
  const noSac = await dlg().getByLabel('Texto de la ruta').innerText();
  ok(!/Sacramento|neveras/.test(noSac) && /_2 encargos · 2 paradas_$/.test(noSac), 'WhatsApp: una residencia con nota pero no elegida NO sale');
  await dlg().getByRole('button', { name: 'Cerrar' }).click();

  await page.getByRole('button', { name: 'Añadir Sacramento al reparto de hoy' }).click();
  ok(await until(() => status('sacramento'), 'repartir'), 'elegida sin encargos: hay que pasar igual ("repartir")');
  ok(await sac.innerText().then((t) => /Por entregar/.test(t)), 'texto "Por entregar"');
  await page.getByRole('button', { name: 'Entregado: Sacramento' }).click();
  ok(await until(() => sac.getAttribute('data-has-note'), 'true'), 'nota: sigue visible al marcar la visita');
  await page.getByRole('button', { name: 'Entregado: Sacramento' }).click();
  await page.getByRole('button', { name: 'Enviar la ruta de hoy' }).click();
  const withNote = await dlg().getByLabel('Texto de la ruta').innerText();
  ok(/\*1\. Sacramento\*\n\n\*2\. La Paz\* \(1\)/.test(withNote), 'WhatsApp: al elegirla sale como parada, solo el nombre');
  ok(!/sin encargos/.test(withNote), 'WhatsApp: no pone "sin encargos"');
  ok(!/📝|↳|neveras|Llamar al llegar/.test(withNote), 'WhatsApp: no lleva ninguna nota');
  ok(/_2 encargos · 3 paradas_$/.test(withNote), 'WhatsApp: total con 3 paradas');
  await page.screenshot({ path: `${SHOTS}/53-compartir-nota.png` });
  await dlg().getByRole('button', { name: 'Cerrar' }).click();
  await page.getByRole('button', { name: 'Quitar Sacramento del reparto de hoy' }).click();
  ok(await until(() => status('sacramento'), 'fuera'), 'quitar del reparto');

  // ---------- 2. Arrastrar con ratón: Centro Querer (9.º de 10) al principio ----------
  const from = await box(handle('Centro Querer'));
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 - 10, { steps: 3 });
  for (let i = 0; i < 25; i++) {
    const first = await page.locator('li[data-residence="sacramento"]').boundingBox();
    await page.mouse.move(from.x + from.width / 2, first.y + 5, { steps: 4 });
    if (first.y > 0) break;
  }
  await page.mouse.up();
  ok(await until(order, ['centro-querer', ...DEFAULT.slice(0, 8), 'casa-antonio-jefe']), 'arrastrar con ratón: Centro Querer pasa a la 1.ª posición');

  // ---------- 3. Arrastrar con el dedo (eventos táctiles reales) ----------
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await page.evaluate(() => window.scrollTo(0, 0));
  const a = await box(handle('Sacramento'));        // 2.ª
  const target = await box(page.locator('li[data-residence="tulipanes"]')); // 4.ª
  const x = a.x + a.width / 2;
  await touch('touchStart', x, a.y + a.height / 2);
  for (let y = a.y + a.height / 2; y <= target.y + target.height / 2 + 4; y += 8) await touch('touchMove', x, y);
  await touch('touchEnd', x, target.y + target.height / 2);
  ok(await until(order, ['centro-querer', 'la-paz', 'tulipanes', 'sacramento', ...DEFAULT.slice(3, 8), 'casa-antonio-jefe']), 'arrastrar con el dedo: Sacramento baja 2 puestos');

  // Deslizar el dedo fuera del asa hace scroll, no mueve nada
  const before = await order();
  const row = await box(page.locator('li[data-residence="anide"] a'));
  await touch('touchStart', row.x + 40, row.y + 20);
  for (let d = 0; d < 200; d += 20) await touch('touchMove', row.x + 40, row.y + 20 - d);
  await touch('touchEnd', row.x + 40, row.y - 180);
  ok(await until(order, before), 'deslizar fuera del asa no reordena');

  // ---------- 4. Teclado (accesibilidad) ----------
  // Mover con teclado esperando a los anuncios de accesibilidad (no a tiempos fijos): al activar,
  // dnd-kit desplaza la lista; una flecha durante ese desplazamiento podía contar una posición de más.
  const live = (pg) => pg.locator('[aria-live]').allInnerTexts().then((t) => t.join(' '));
  async function keyMove(pg, name, arrow, expectedPos) {
    await pg.getByRole('button', { name: new RegExp('^Mover ' + name + ' ') }).focus();
    await pg.keyboard.press('Space');
    await until(() => live(pg).then((t) => t.includes(`${name} en la posición`)), true);
    await pg.waitForTimeout(400); // fin del desplazamiento suave
    await pg.keyboard.press(arrow);
    await until(() => live(pg).then((t) => t.includes(`${name} en la posición ${expectedPos}.`)), true);
    await pg.keyboard.press('Space');
  }
  await keyMove(page, 'Centro Querer', 'ArrowDown', 2);
  ok(await until(order, ['la-paz', 'centro-querer', 'tulipanes', 'sacramento', ...DEFAULT.slice(3, 8), 'casa-antonio-jefe']), 'teclado: espacio + flecha mueve una posición');
  const finalOrder = await order();

  // ---------- 5. El orden se usa en toda la app ----------
  await open();
  const homeOrder = await page.getByRole('link', { name: /^[^:]+: / }).filter({ has: page.locator('span') }).evaluateAll((as) => as.map((a) => a.getAttribute('href')).filter((h) => h && h.includes('/residencias/')).map((h) => h.split('/').pop()));
  ok(JSON.stringify(homeOrder) === JSON.stringify(finalOrder), 'inicio: cuadrícula en el orden de la ruta');
  await open('pendiente');
  const chips = await page.getByRole('button', { name: / · \d+$/ }).allInnerTexts();
  ok(chips[1]?.startsWith('La Paz') && chips[2]?.startsWith('Centro Querer'), `pendiente: filtros en el orden de la ruta (${chips.slice(1, 3).join(', ')})`);

  // ---------- 6. Marcar visitadas ----------
  await open('residencias');
  await page.getByRole('button', { name: 'Entregado: Anide' }).click();
  ok(await until(() => status('anide'), 'quedan'), 'visitada con pendientes: aviso "quedan" (naranja)');
  ok(await page.locator('li[data-residence="anide"]').innerText().then((t) => /Entregado · queda 1/.test(t)), 'texto "Entregado · queda 1"');
  await page.getByRole('button', { name: 'Añadir Sacramento al reparto de hoy' }).click();
  await page.getByRole('button', { name: 'Entregado: Sacramento' }).click();
  ok(await until(() => status('sacramento'), 'hecha'), 'elegida, visitada y sin pendientes: "hecha" (verde)');
  ok(await page.locator('li[data-residence="sacramento"]').innerText().then((t) => /Entregado/.test(t) && !/Visitada|Repartida/.test(t)), 'texto "Entregado"');
  {
    const q = await box(page.getByRole('button', { name: 'Quitar Sacramento del reparto de hoy' }));
    const c = await box(page.getByRole('button', { name: 'Entregado: Sacramento' }));
    ok(q.width >= 40 && q.height >= 40, `✕ quitar con tamaño táctil (${Math.round(q.width)}×${Math.round(q.height)})`);
    ok(q.x + q.width <= c.x && !(q.y > c.y + c.height), '✕ quitar y ✓ entregado son botones separados, sin solaparse');
  }
  await page.getByRole('button', { name: 'Quitar Sacramento del reparto de hoy' }).click();
  ok(await until(() => status('sacramento'), 'fuera'), 'quitar una visitada la saca del reparto');
  await page.getByRole('button', { name: 'Enviar la ruta de hoy' }).click();
  const afterRemove = await dlg().getByLabel('Texto de la ruta').innerText();
  ok(!/Sacramento/.test(afterRemove), 'WhatsApp: quitada tras marcarla entregada, ya no sale (ni como entregada)');
  await dlg().getByRole('button', { name: 'Cerrar' }).click();
  await page.getByRole('button', { name: 'Añadir Sacramento al reparto de hoy' }).click();
  ok(await until(() => status('sacramento'), 'repartir'), 'volver a añadirla empieza sin visitar');
  await page.getByRole('button', { name: 'Enviar la ruta de hoy' }).click();
  const readded = await dlg().getByLabel('Texto de la ruta').innerText();
  ok(/^\*\d+\. Sacramento\*$/m.test(readded) && !/✅ \*\d+\. Sacramento/.test(readded), 'WhatsApp: vuelta a añadir, sale sin entregar');
  await dlg().getByRole('button', { name: 'Cerrar' }).click();
  await page.getByRole('button', { name: 'Quitar Sacramento del reparto de hoy' }).click();
  // Completar la tarea de Anide desde su ficha → pasa a verde
  await page.locator('li[data-residence="anide"] a').first().click();
  await page.getByRole('checkbox', { name: 'Completar: Bolsas Anide' }).click();
  await open('residencias');
  ok(await until(() => status('anide'), 'hecha'), 'al completar sus tareas la visitada pasa a verde');
  await page.getByRole('button', { name: 'Entregado: La Paz' }).click();
  ok(await until(() => status('la-paz'), 'quedan'), 'La Paz visitada pero con pendiente: naranja');
  ok(await page.getByText('Todo repartido').count() === 0, 'sin "Todo repartido" mientras quede algo');
  await page.getByRole('button', { name: 'Enviar la ruta de hoy' }).click();
  const delivered = await dlg().getByLabel('Texto de la ruta').innerText();
  ok(/✅ \*\d+\. Anide\* · _entregado_\n/.test(delivered), 'WhatsApp: la marcada con ✓ sale como entregada');
  ok(/✅ \*\d+\. La Paz\* · _entregado, queda 1_\n• Batidos/.test(delivered), 'WhatsApp: entregada con algo pendiente lo dice');
  ok(/· 2 entregadas_$/.test(delivered), 'WhatsApp: total de entregadas');
  await dlg().getByRole('button', { name: 'Cerrar' }).click();
  await page.locator('li[data-residence="la-paz"] a').first().click();
  await page.getByRole('checkbox', { name: 'Completar: Batidos La Paz' }).click();
  await open('residencias');
  ok(await until(() => page.getByText('Todo repartido. No se queda nada atrás.').count(), 1), 'todo repartido: aviso verde');
  ok(await page.getByText(/Elige qué repartes hoy|Quedan/).count() === 0, 'resumen sin pendientes de reparto');

  // Vaciar la nota desde la ruta: doble toque; el primero caduca a los 3 s
  await page.getByRole('button', { name: 'Vaciar nota de Sacramento' }).click();
  ok(await until(() => page.getByRole('button', { name: 'Confirmar: vaciar nota de Sacramento' }).count(), 1), 'vaciar nota: el primer toque pide confirmación');
  await page.waitForTimeout(3300);
  ok(await until(() => page.getByRole('button', { name: 'Vaciar nota de Sacramento' }).count(), 1), 'vaciar nota: sin confirmar en 3 s, se cancela');
  ok(await sac.getAttribute('data-has-note') === 'true', 'vaciar nota: cancelar no borra nada');
  await page.getByRole('button', { name: 'Vaciar nota de Sacramento' }).click();
  await page.getByRole('button', { name: 'Confirmar: vaciar nota de Sacramento' }).click();
  ok(await until(() => sac.getAttribute('data-has-note'), null), 'vaciar nota: la señal desaparece');
  await page.screenshot({ path: `${SHOTS}/50-ruta.png`, fullPage: true });

  // ---------- 7. Se conserva al recargar ----------
  await page.reload(); await page.waitForSelector('nav');
  ok(await until(order, finalOrder), 'tras recargar: orden conservado');
  ok(await until(() => status('anide'), 'hecha'), 'tras recargar: marcas del día conservadas');
  ok(await page.locator('li[data-has-note]').count() === 0, 'tras recargar: la nota vaciada sigue vacía');
  await page.locator('li[data-residence="sacramento"] a').first().click();
  ok(await until(() => page.getByLabel('Notas de Sacramento').inputValue(), ''), 'la ficha de Sacramento tiene la nota vacía');
  await open('residencias');

  // ---------- 8. Móvil pequeño ----------
  await page.setViewportSize({ width: 360, height: 640 });
  const w = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(w <= 0, `360px sin scroll horizontal (${w}px)`);
  await page.screenshot({ path: `${SHOTS}/51-ruta-360.png` });
  await ctx.close();

  // ---------- 9. Las marcas se reinician al cambiar de día; el orden no ----------
  const dayCtx = await browser.newContext({ ...opts, timezoneId: 'Europe/Madrid' });
  const p = await dayCtx.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.clock.install({ time: new Date('2026-12-09T22:55:00Z') }); // 23:55 en Madrid
  await p.goto(BASE + '#/'); await p.waitForSelector('nav');
  await p.getByRole('button', { name: 'Añadir tarea de hoy' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'El Pilar', exact: true }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Otros', exact: true }).click();
  await p.getByRole('dialog').getByRole('button', { name: /^Guardar/ }).click();
  await p.goto(BASE + '#/residencias'); await p.waitForSelector('li[data-residence]');
  await keyMove(p, 'El Pilar', 'ArrowUp', 6);
  await p.getByRole('button', { name: 'Añadir El Pilar al reparto de hoy' }).click();
  await p.getByRole('button', { name: 'Entregado: El Pilar' }).click();
  const st = () => p.locator('li[data-residence="el-pilar"]').getAttribute('data-status');
  ok(await until(st, 'quedan'), 'antes de medianoche: El Pilar elegida y visitada');
  await p.clock.fastForward('10:00'); // 00:05
  ok(await until(st, 'fuera'), 'tras medianoche: el reparto se vacía (nada elegido)');
  ok(await until(() => p.locator('li[data-residence="el-pilar"]').innerText().then((t) => /1 encargo · hoy no/.test(t)), true), 'tras medianoche: el encargo sigue ahí, sin elegir');
  ok(await until(() => p.locator('li[data-residence]').evaluateAll((l) => l.map((x) => x.dataset.residence).indexOf('el-pilar')), 5), 'tras medianoche: el orden se mantiene');
  await dayCtx.close();

  ok(errors.length === 0, 'sin errores de consola: ' + JSON.stringify(errors));
  console.log(results.join('\n'));
  console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} PASS`);
  await browser.close();
  if (results.some((r) => r.startsWith('FAIL'))) process.exit(1);
})().catch((e) => { console.log(results.join('\n')); console.error(e); process.exit(1); });
