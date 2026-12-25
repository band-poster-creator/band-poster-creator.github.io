// Ejecuta las pruebas de punta a punta.
//   npm test                          compila, sirve la versión de producción y prueba todo
//   npm test -- order undo            solo esas pruebas
//   npm test -- --url https://…/      contra una web ya publicada (sin la prueba de PWA)
//   npm run perf                      mide la velocidad con el procesador 4 veces más lento
//   npm test -- browsers              en Safari (WebKit) y Firefox; necesita npx playwright install --with-deps webkit firefox
// Las capturas y descargas de las pruebas quedan en test/out.
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build, preview } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const out = path.join(here, 'out');
const dist = path.join(out, 'dist');

const args = process.argv.slice(2);
const at = args.indexOf('--url');
const remote = at >= 0 ? args.splice(at, 2)[1] : null;
const ALL = ['undo', 'order', 'final', 'edit', 'when', 'dl', 'sample', 'gig', 'qr', 'paste', 'zoom', 'lang', 'retry', 'pick', 'keys', 'caption', 'replace', 'retouch', 'venues', 'axe', 'pwa'];
const wanted = args.length ? args : ALL;
for (const name of wanted) if (![...ALL, 'perf', 'browsers'].includes(name)) throw new Error(`No existe la prueba ${name}`);

fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(path.join(here, 'fixtures'))) fs.copyFileSync(path.join(here, 'fixtures', f), path.join(out, f));

let server = null;
let url = remote;
if (!remote) {
  await build({ root, logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } });
  server = await preview({ root, logLevel: 'warn', build: { outDir: dist }, preview: { port: 5198, strictPort: false, open: false } });
  url = server.resolvedUrls.local[0];
}
const suites = wanted.filter((n) => !(remote && n === 'pwa'));
if (remote && wanted.includes('pwa')) console.log('-- pwa: se omite, necesita la compilación local');

// Cada prueba en su propio proceso, con un tope de tiempo.
function run(name) {
  return new Promise((done) => {
    const target = name === 'pwa' ? dist : url;
    const child = spawn(process.execPath, [path.join(here, `${name}.mjs`), target, ...(name === 'perf' ? ['4'] : [])], { cwd: out });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.stderr.on('data', (d) => { text += d; });
    const limit = setTimeout(() => { text += '\nMAL  tiempo agotado (10 min)'; child.kill(); }, 600000);
    child.on('close', (code) => {
      clearTimeout(limit);
      fs.writeFileSync(path.join(out, `${name}.log`), text);
      const lines = text.split('\n');
      const good = lines.filter((l) => l.startsWith('ok')).length;
      const bad = lines.filter((l) => l.startsWith('MAL'));
      const fine = code === 0 && !bad.length;
      if (name === 'perf') console.log(text.trim());
      else console.log(`${fine ? 'ok ' : 'MAL'} ${name.padEnd(6)} ${good} comprobaciones${fine ? '' : `, salida ${code}`}`);
      if (!fine) for (const l of (bad.length ? bad : lines.filter(Boolean).slice(-8))) console.log(`      ${l}`);
      done(fine);
    });
  });
}

// De dos en dos: varias recortan fotos a la vez y más en paralelo satura la máquina.
// La de velocidad, sola.
const results = [];
const queue = [...suites];
const solo = queue.includes('perf');
await Promise.all(Array.from({ length: solo ? 1 : 2 }, async () => {
  while (queue.length) results.push(await run(queue.shift()));
}));

await server?.close();
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} de ${results.length} pruebas fallan. Detalle en test/out/*.log` : `\nTodo bien: ${results.length} pruebas.`);
process.exit(failed ? 1 : 0);
