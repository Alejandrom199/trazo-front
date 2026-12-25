/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Escribe la lista de archivos que el service worker (public/sw.js) guarda para usar
 * la app sin conexión. Las fuentes van solo en woff2, el formato que piden todos los
 * navegadores compatibles; ttf y woff solo ocuparían espacio.
 */
function offlineAssetList(): Plugin {
  return {
    name: 'trazo:offline-asset-list',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const paths = Object.keys(bundle)
          .filter((file) => file.startsWith('assets/') && !/\.(ttf|woff|map)$/.test(file))
          .map((file) => `/${file}`)
          .sort();
        this.emitFile({ type: 'asset', fileName: 'offline-assets.json', source: JSON.stringify(paths) });
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineAssetList()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    // El dominio (reglas, narrador, registry) es TypeScript puro: corre en Node, sin DOM.
    environment: 'node',
    include: ['src/**/*.test.ts', 'pruebas/**/*.test.mjs'],
  },
});
