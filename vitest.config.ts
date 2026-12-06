import { defineConfig } from 'vitest/config';

// Configuración propia (sin el plugin PWA): los tests cubren lógica pura.
export default defineConfig({
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
