import { open, launch, ok, watch, ready } from './lib.mjs'; import fs from 'fs';
import { createRequire } from 'module';
const src = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const b = await launch(); const url = process.argv[2];
const check = async (p, name) => {
  await p.addScriptTag({ content: src });
  const r = await p.evaluate(() => axe.run(document, { resultTypes: ['violations'] }));
  for (const v of r.violations) console.log(`[${name}] ${v.impact} ${v.id}: ${v.help}\n   ${v.nodes.slice(0, 4).map((n) => n.target.join(' ') + ' — ' + (n.failureSummary || '').split('\n').slice(1, 2).join('')).join('\n   ')}`);
  ok(`axe sin problemas: ${name}`, !r.violations.length);
};
for (const [w, h] of [[1280, 860], [390, 844]]) {
  const p = watch(await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900 })).newPage());
  await p.goto(url);
  // En producción el service worker recarga una vez para aislar la página.
  if (url.startsWith('https')) await p.waitForFunction(() => self.crossOriginIsolated, null, { timeout: 30000 });
  await ready(p);
  await check(p, `${w} póster`);
  if (w < 900) await p.click('[data-go=form]');
  await p.setInputFiles('#photoInput', ['astro.png', 'logo.png']); await p.waitForSelector('#members li >> nth=1');
  await p.click('#dateButton'); await check(p, `${w} calendario`); await p.keyboard.press('Escape');
  await p.click('[name=time]'); await check(p, `${w} horas`);
  await p.locator('#members .remove').nth(1).click(); await check(p, `${w} deshacer`);
  if (w < 900) await p.click('[data-go=poster]'); await ready(p);
  await p.click('#more'); await check(p, `${w} menú`); await p.keyboard.press('Escape');
}
await b.close();
