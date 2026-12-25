import { defineConfig } from '@playwright/test';

/**
 * Pruebas de humo en un navegador real: los flujos que, si se rompen, dejan la
 * app inservible (crear, editar, navegar, exportar e importar). El dominio se
 * prueba con Vitest; aquí solo se comprueba que todo encaja en pantalla.
 *
 * Usa el Edge o Chrome instalado (channel), sin descargar navegadores. Cada
 * prueba arranca con el almacenamiento vacío (un contexto nuevo).
 */
const PORT = 5199;
/** La app compilada: solo ahí hay service worker (e2e/offline.spec.ts). */
export const BUILT_APP_URL = 'http://localhost:5198';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.PW_CHANNEL ?? 'msedge',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `npm run dev -- --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npx vite build && npm run preview -- --port 5198 --strictPort',
      url: BUILT_APP_URL,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
