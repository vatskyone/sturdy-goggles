// node studio/film/capture.mjs <frames dir> <out dir> [--range a-b] [--step n] [--list f,f,…] [--dpr 2 for 4K]
// Photographs the edit frame by frame. <frames dir> holds the shots from studio/film.py.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.join(here, '../..');
const [frames, out, ...rest] = process.argv.slice(2);
const opt = (k) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] ?? true : null);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const BLANK = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64');
const missing = new Set();
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const file = u.startsWith('/fr/') ? path.join(frames, u.slice(4)) : u === '/wall.webp' ? path.join(repo, 'src/assets/wallpaper.webp')
    : u.startsWith('/shots/') ? path.join(repo, 'public/shots', path.basename(u))
    : u.startsWith('/font/') ? path.join(repo, 'node_modules/@fontsource-variable/inter/files', path.basename(u)) : path.join(here, u === '/' ? 'index.html' : path.basename(u));
  r.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
  if (fs.existsSync(file)) return fs.createReadStream(file).pipe(r);
  if (u.startsWith('/fr/')) { missing.add(u); return r.end(BLANK); }
  r.statusCode = 404; r.end();
}).listen(0);
await new Promise((k) => server.once('listening', k));
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: +(opt('--dpr') || 1) });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto(`http://localhost:${server.address().port}/`);
await p.evaluate(() => window.ready);
const [a, z] = (opt('--range') || `0-${await p.evaluate(() => window.LENGTH)}`).split('-').map(Number);
const list = opt('--list') ? opt('--list').split(',').map(Number) : Array.from({ length: Math.ceil((z - a) / (opt('--step') || 1)) }, (_, i) => a + i * (opt('--step') || 1));
const t0 = Date.now();
let n = 0;
for (const f of list) {
  await p.evaluate((x) => window.film(x), f);
  await p.screenshot({ path: path.join(out, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 97 });
  n++;
}
console.log(`${n} frames, ${((Date.now() - t0) / n / 1000).toFixed(2)} s each, missing shots: ${missing.size}, errors: ${errors.length ? errors.slice(0, 5).join(' | ') : 'none'}`);
await b.close(); server.close();
process.exit(errors.length ? 1 : 0);
