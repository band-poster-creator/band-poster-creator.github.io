import { defineConfig } from 'vite';

// Estas cabeceras permiten que el modelo de recorte use varios hilos.
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  // Rutas relativas: funciona también en una subcarpeta, como en GitHub Pages.
  base: './',
  server: { headers },
  preview: { headers },
  optimizeDeps: { exclude: ['@imgly/background-removal'], include: ['onnxruntime-web'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
