import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Estas cabeceras permiten que el modelo de recorte use varios hilos.
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// Genera sw.js con la lista de lo que hace falta para abrir la app sin conexión.
// El motor de recorte queda fuera: se guarda la primera vez que se usa.
function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const built = Object.keys(bundle).filter((f) => !/\.wasm$|ort\.|\.map$|\.woff$|(vietnamese|cyrillic|gujarati|latin-ext)-.*woff2$/.test(f) && f !== 'index.html');
        const icons = readdirSync('public/icons').filter((f) => !f.startsWith('captura')).map((f) => `icons/${f}`);
        const files = ['./', 'manifest.webmanifest', ...icons, ...built];
        const source = readFileSync('src/sw.js', 'utf8');
        const hash = createHash('sha256').update(source);
        for (const f of Object.keys(bundle).sort()) hash.update(f).update(bundle[f].code ?? bundle[f].source);
        for (const f of ['manifest.webmanifest', ...icons]) hash.update(readFileSync(`public/${f}`));
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: source.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(files)),
        });
      },
    },
  };
}

export default defineConfig({
  // Rutas relativas: funciona también en una subcarpeta.
  base: './',
  plugins: [serviceWorker()],
  server: { headers },
  preview: { headers },
  optimizeDeps: { exclude: ['@imgly/background-removal'], include: ['onnxruntime-web'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
