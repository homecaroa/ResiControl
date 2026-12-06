// E2E del guardado en el dispositivo (IndexedDB) y de la copia de seguridad.
// Requiere `npm run preview` en marcha y Playwright accesible.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');
const BASE = process.env.BASE ?? 'http://localhost:4173/';
const results = []; const ok = (c, m) => results.push((c ? 'PASS ' : 'FAIL ') + m);
async function until(fn, expected) {
  let last;
  for (let i = 0; i < 30; i++) { last = await fn(); if (last === expected) return true; await new Promise((r) => setTimeout(r, 100)); }
  console.log('   (último valor:', JSON.stringify(last), 'esperado:', JSON.stringify(expected) + ')');
  return false;
}

(async () => {
  const browser = await chromium.launch();
  const opts = { ...devices['Pixel 7'], deviceScaleFactor: 1, locale: 'es-ES', acceptDownloads: true };
  const ctx = await browser.newContext(opts);
  const errors = [];
  const watch = (p) => { p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('pageerror', (e) => errors.push(String(e))); return p; };
  let page = watch(await ctx.newPage());
  const dlg = () => page.getByRole('dialog');
  const stat = (label) => page.locator(`text=${label}`).locator('..').locator('p').first().innerText();
  const open = async (hash = '') => { await page.goto(BASE + '#/' + hash); await page.waitForSelector('nav'); };
  async function add(res, cat, desc) {
    await page.getByRole('button', { name: 'Añadir tarea de hoy' }).click();
    await dlg().getByRole('button', { name: res, exact: true }).click();
    await dlg().getByRole('button', { name: cat, exact: true }).click();
    await dlg().getByRole('textbox', { name: 'Descripción' }).fill(desc);
    await dlg().getByRole('button', { name: /^Guardar/ }).click();
  }

  // ---------- 1. Se conserva al recargar y al cerrar/abrir ----------
  await open();
  await add('Sacramento', 'Pañales', 'Pañales talla M');
  await add('La Paz', 'Batidos', 'Batidos fresa');
  await add('Anide', 'Otros', 'Para borrar');
  await open('residencias/la-paz');
  await page.getByRole('checkbox', { name: 'Completar: Batidos fresa' }).click();
  await page.getByLabel('Notas de La Paz').fill('Entrada por garaje');
  await page.getByRole('navigation').getByRole('link', { name: 'Inicio' }).click(); // al salir se guarda la nota
  await open('residencias/anide');
  await page.getByRole('listitem').filter({ hasText: 'Para borrar' }).getByRole('button', { name: 'Borrar tarea' }).click();
  await page.getByRole('listitem').filter({ hasText: 'Para borrar' }).getByRole('button', { name: 'Confirmar borrado' }).click();
  await page.waitForTimeout(300);

  await page.reload(); await page.waitForSelector('nav');
  await open();
  ok(await until(() => stat('Pendientes'), '1'), 'tras recargar: 1 pendiente');
  ok(await until(() => stat('Hechas hoy'), '1'), 'tras recargar: 1 hecha hoy (el estado se guarda)');

  await page.close(); // "cerrar la app"
  page = watch(await ctx.newPage());
  await open('residencias/la-paz');
  ok(await until(() => page.getByLabel('Notas de La Paz').inputValue(), 'Entrada por garaje'), 'tras cerrar y abrir: nota conservada');
  await page.getByRole('button', { name: /Mostrar historial/ }).click();
  ok(await until(() => page.getByRole('checkbox', { name: 'Marcar como pendiente: Batidos fresa' }).count(), 1), 'tras cerrar y abrir: tarea completada conservada');
  await open('residencias/anide');
  ok(await page.getByText('Para borrar').count() === 0, 'una tarea borrada sigue borrada');
  await open('residencias/sacramento');
  ok(await until(() => page.getByRole('checkbox', { name: 'Completar: Pañales talla M' }).count(), 1), 'tras cerrar y abrir: pendiente conservada');

  // Edición conservada
  await page.getByRole('button', { name: 'Editar: Pañales talla M' }).click();
  await dlg().getByRole('button', { name: 'Urgente' }).click();
  await dlg().getByRole('button', { name: 'Guardar cambios' }).click();
  await page.waitForTimeout(300);
  await page.reload(); await page.waitForSelector('nav');
  ok(await until(() => page.getByRole('button', { name: 'Editar: Pañales talla M' }).innerText().then((t) => /Urgente/.test(t)), true), 'edición conservada tras recargar');

  // ---------- 2. Configuración ----------
  await open('ajustes');
  ok(await until(() => page.getByText('Las tareas y notas se guardan en este móvil').count(), 1), 'configuración: aviso de guardado en el móvil');
  ok(await page.getByRole('alert').count() === 0, 'sin aviso de error de guardado');

  // ---------- 3. Exportar ----------
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar' }).click()]);
  const file = path.join(os.tmpdir(), download.suggestedFilename());
  await download.saveAs(file);
  const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok(/^resicontrol-copia-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename()), `nombre del archivo (${download.suggestedFilename()})`);
  ok(backup.format === 'resicontrol-backup' && backup.tasks.length === 2 && backup.notes['la-paz'] === 'Entrada por garaje', 'la copia contiene 2 tareas y la nota');
  ok(await until(() => page.getByRole('status').innerText().then((t) => /Copia descargada \(2 tareas\)/.test(t)), true), 'mensaje de copia descargada');

  // ---------- 4. Restaurar ----------
  await open();
  await add('El Pilar', 'Tarjetas', 'Posterior a la copia');
  await open('ajustes');
  const bad = path.join(os.tmpdir(), 'no-es-copia.json');
  fs.writeFileSync(bad, '{"hola":1}');
  await page.getByLabel('Archivo de copia').setInputFiles(bad);
  ok(await until(() => page.getByRole('status').innerText().then((t) => /no es una copia/.test(t)), true), 'archivo ajeno: rechazado con mensaje');
  await page.getByLabel('Archivo de copia').setInputFiles(file);
  ok(await until(() => page.getByRole('alertdialog').innerText().then((t) => /2 tareas.*todos.*\(3 tareas\)/s.test(t)), true), 'pide confirmación indicando qué sustituye');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  ok(await page.getByRole('alertdialog').count() === 0, 'cancelar no toca nada');
  await page.getByLabel('Archivo de copia').setInputFiles(file);
  await page.getByRole('button', { name: 'Sustituir datos' }).click();
  ok(await until(() => page.getByRole('status').innerText().then((t) => /Copia restaurada: 2 tareas/.test(t)), true), 'copia restaurada');
  await page.reload(); await page.waitForSelector('nav');
  await open();
  ok(await until(() => stat('Pendientes'), '1'), 'tras restaurar y recargar: se quedan los datos de la copia (1 pendiente)');
  await open('residencias/el-pilar');
  ok(await page.getByText('Posterior a la copia').count() === 0, 'la tarea posterior a la copia ya no está');

  // ---------- 5. Los datos son de este dispositivo ----------
  const other = await browser.newContext(opts);
  const p2 = await other.newPage();
  await p2.goto(BASE); await p2.waitForSelector('nav');
  ok(await p2.locator('text=Pendientes').locator('..').locator('p').first().innerText() === '0', 'otro dispositivo/navegador empieza vacío');
  await other.close();

  // ---------- 6. Navegador que no deja guardar: funciona en memoria y avisa ----------
  const locked = await browser.newContext(opts);
  await locked.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('bloqueado', 'SecurityError'); } });
  });
  const p3 = await locked.newPage();
  await p3.goto(BASE); await p3.waitForSelector('nav');
  ok(await p3.getByRole('alert').innerText().then((t) => /no permite guardar/.test(t)), 'sin almacenamiento: la app arranca y avisa');
  await p3.goto(BASE + '#/ajustes');
  ok(await p3.getByText('Este navegador no permite guardar.').count() === 1, 'sin almacenamiento: configuración lo explica');
  await locked.close();

  ok(errors.length === 0, 'sin errores de consola: ' + JSON.stringify(errors));
  console.log(results.join('\n'));
  console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} PASS`);
  await browser.close();
  if (results.some((r) => r.startsWith('FAIL'))) process.exit(1);
})().catch((e) => { console.log(results.join('\n')); console.error(e); process.exit(1); });
