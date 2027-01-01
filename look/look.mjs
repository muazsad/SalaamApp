import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
mkdirSync('look/out', { recursive: true });
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.ttf': 'font/ttf', '.png': 'image/png' };
// As Vercel does: the file, or the rewrite to index.html.
const serve = (folder, port, rewrite) => createServer((q, r) => {
  let file = path.join(folder, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!existsSync(file) || statSync(file).isDirectory()) { if (!rewrite) return r.writeHead(404).end(); file = path.join(folder, 'index.html'); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}).listen(port);
const servers = [serve('docs/paperwork/pages', 8001, false), serve('dist', 8002, true)];
const browser = await chromium.launch({ channel: 'chrome' });
const notes = [];
async function open(width, url) {
  const context = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1.5, isMobile: true });
  const outside = [];
  await context.route(/.*/, (route) => { const u = new URL(route.request().url()); if (u.hostname === 'localhost') return route.continue(); outside.push(u.origin); return route.abort(); });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  return { page, context, outside };
}
for (const name of ['privacy-policy', 'texting-terms', 'delete-account'])
  for (const [width, size] of [[390, 100], [320, 100], [320, 200], [1000, 100]]) {
    const { page, context, outside } = await open(width, `http://localhost:8001/${name}.html`);
    if (size !== 100) await page.addStyleTag({ content: `html{font-size:${size}%}` });
    const m = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth, view: document.documentElement.clientWidth, high: document.documentElement.scrollHeight,
      fonts: [...document.fonts].map((f) => f.family + f.weight + f.status).join(' '),
      small: [...document.querySelectorAll('footer a')].map((a) => a.getBoundingClientRect().height),
      cut: [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map((e) => e.tagName + e.textContent.slice(0, 30)) }));
    notes.push({ name, width, size, ...m, outside });
    const parts = name === 'privacy-policy' ? 5 : 3;
    for (let n = 0; n < parts && n * 1500 < m.high; n++) await page.screenshot({ path: `look/out/${name}-${width}-${size}-${n}.png`, fullPage: true, clip: { x: 0, y: n * 1500, width, height: Math.min(1500, m.high - n * 1500) } });
    await context.close();
  }
for (const at of ['privacy-policy', 'privacy-policy.html', 'delete-account', 'controlpad/texting-terms', 'docs/paperwork/pages/privacy-policy.html']) {
  const { page, context, outside } = await open(390, `http://localhost:8002/${at}`);
  await page.waitForTimeout(4000);
  notes.push({ at, title: await page.title(), text: (await page.evaluate(() => document.body.innerText)).slice(0, 400), outside: [...new Set(outside)] });
  await page.screenshot({ path: `look/out/site-${at.replaceAll('/', '_')}.png` });
  await context.close();
}
writeFileSync('look/out/notes.json', JSON.stringify(notes, null, 1));
await browser.close();
for (const s of servers) s.close();
