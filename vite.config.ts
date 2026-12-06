import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

import { fileURLToPath } from 'node:url';
import pkg from './package.json' with { type: 'json' };

/**
 * Modo "artifact" (`vite build --mode artifact`): versión de prueba para el visor
 * de artifacts de Claude. Sin service worker ni manifest, rutas relativas y router
 * en memoria (el visor no admite rutas #/…). El build normal no cambia.
 */
export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact';
  return {
  base: './', // relativa: funciona en GitHub Pages (/<repo>/) y en el visor de artifacts
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  resolve: artifact
    ? { alias: { 'virtual:pwa-register': fileURLToPath(new URL('./src/pwa.noop.ts', import.meta.url)) } }
    : {},
  build: artifact ? { copyPublicDir: false, modulePreload: false } : {},
  plugins: [
    react(),
    tailwindcss(),
    !artifact && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'ResiControl',
        short_name: 'ResiControl',
        description: 'Tareas logísticas de las residencias atendidas por la farmacia.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6f7fb',
        theme_color: '#f6f7fb',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
    }),
  ],
  };
});
