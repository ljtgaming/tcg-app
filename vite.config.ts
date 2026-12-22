import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';

const require = createRequire(import.meta.url);
const packagePath = (name: string) => dirname(require.resolve(`${name}/package.json`));
const ocrAssets = (): Record<string, string> => {
  const worker = packagePath('tesseract.js');
  const core = packagePath('tesseract.js-core');
  const english = packagePath('@tesseract.js-data/eng');
  const japanese = packagePath('@tesseract.js-data/jpn');
  return {
    'worker.min.js': join(worker, 'dist', 'worker.min.js'),
    ...Object.fromEntries(['', '-simd', '-relaxedsimd'].flatMap((variant) => [`tesseract-core${variant}-lstm.wasm.js`, `tesseract-core${variant}-lstm.js`, `tesseract-core${variant}-lstm.wasm`].map((name) => [name, join(core, name)]))),
    'eng.traineddata.gz': join(english, '4.0.0_best_int', 'eng.traineddata.gz'),
    'jpn.traineddata.gz': join(japanese, '4.0.0_best_int', 'jpn.traineddata.gz'),
  };
};

function localOcr(): Plugin {
  return {
    name: 'local-ocr-assets',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = new URL(request.url || '/', 'http://localhost').pathname;
        const name = pathname.startsWith('/ocr/') ? pathname.slice(5) : '';
        const asset = ocrAssets()[name];
        if (!asset) { next(); return; }
        response.setHeader('Content-Type', name.endsWith('.wasm') ? 'application/wasm' : name.endsWith('.gz') ? 'application/gzip' : 'text/javascript');
        response.setHeader('Cache-Control', 'public, max-age=3600');
        createReadStream(asset).on('error', (error) => { response.statusCode = 500; response.end(String(error)); }).pipe(response);
      });
    },
    async generateBundle() {
      for (const [name, path] of Object.entries(ocrAssets())) {
        this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: await readFile(path) });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), localOcr()],
  base: './',
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    maxWorkers: 2,
    testTimeout: 15000,
  },
});
