/**
 * Sustituye a `virtual:pwa-register` en el build "artifact" (ver vite.config.ts):
 * el visor de Claude no admite service workers.
 */
export function registerSW(_options?: unknown): () => Promise<void> {
  return async () => {};
}
