// Convierte dist-artifact/ en un único HTML autocontenido (CSS y JS en línea),
// apto para publicarse como artifact. Sin dependencias.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist-artifact';
let html = readFileSync(join(dir, 'index.html'), 'utf8');

html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, f) => {
  const css = readFileSync(join(dir, f), 'utf8').replace(/<\/style/gi, '<\\/style');
  return `<style>${css}</style>`;
});
// El JS se mueve al final del <body> (el módulo en línea no espera al DOM si va en <head>).
let js = '';
html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>\s*/g, (_, f) => {
  js += readFileSync(join(dir, f), 'utf8').replace(/<\/script/gi, '<\\/script');
  return '';
});
if (!js) throw new Error('No se encontró el bundle JS');
html = html
  .replace(/\s*<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, '')
  .replace('</body>', () => `<script type="module">${js}</script>\n</body>`); // función: evita que "$&" del JS se interprete
if (/src="\.\/|href="\.\//.test(html)) throw new Error('Quedan referencias a archivos externos');
writeFileSync(join(dir, 'resicontrol.html'), html);
console.log(`resicontrol.html: ${(html.length / 1024).toFixed(0)} KB`);
