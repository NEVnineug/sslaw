// Quality gate for dist/: internal links & assets resolve, one <h1>, images have alt,
// titles/descriptions are present and unique. With --browser also loads every page in
// Chromium (Playwright) via a local server and reports console errors / failed requests.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } })(ROOT);
const html = files.filter((f) => f.endsWith('.html'));
const problems = [];
const warn = (file, msg) => problems.push(`${'/' + relative(ROOT, file)}: ${msg}`);

const resolve = (url, from) => {
  let p = decodeURIComponent(url.split('#')[0].split('?')[0]);
  if (!p) return true;
  let f = p.startsWith('/') ? join(ROOT, p) : join(dirname(from), p);
  if (!f.startsWith(ROOT)) return false;
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  return existsSync(f);
};

const titles = new Map(), descs = new Map();
for (const f of html) {
  const s = readFileSync(f, 'utf8');
  const isRedirect = /http-equiv="refresh"/.test(s);
  const ids = new Set([...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of s.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(https?:|mailto:|tel:|data:|javascript:)/.test(u)) continue;
    if (u.startsWith('#')) { if (u.length > 1 && !ids.has(decodeURIComponent(u.slice(1)))) warn(f, `missing anchor ${u}`); continue; }
    if (u.startsWith('/') && !f.endsWith('404.html')) warn(f, `root-absolute url ${u} (breaks outside the domain root)`);
    if (!resolve(u, f)) warn(f, `broken ${u}`);
  }
  for (const m of s.matchAll(/\ssrcset="([^"]+)"/g)) for (const part of m[1].split(',')) { const u = part.trim().split(/\s+/)[0]; if (!/^https?:/.test(u) && !resolve(u, f)) warn(f, `broken srcset ${u}`); }
  if (isRedirect) continue;
  const h1 = (s.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) warn(f, `${h1} <h1>`);
  for (const m of s.matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(m[0])) warn(f, `img without alt: ${m[0].slice(0, 80)}`);
  const t = (s.match(/<title>([^<]*)<\/title>/) || [])[1];
  const d = (s.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  if (!t) warn(f, 'no <title>'); else titles.set(t, [...(titles.get(t) || []), f]);
  if (!d) warn(f, 'no meta description'); else { if (d.length < 50 && !/noindex/.test(s)) warn(f, `short description (${d.length})`); descs.set(d, [...(descs.get(d) || []), f]); }
  if (!/<html lang="uk"/.test(s)) warn(f, 'no lang');
  for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch { warn(f, 'invalid JSON-LD'); } }
}
for (const [t, fs] of titles) if (fs.length > 1 && !/404/.test(t)) warn(fs[0], `duplicate title "${t}" ×${fs.length}`);
for (const [d, fs] of descs) if (fs.length > 1) warn(fs[0], `duplicate description ×${fs.length}: ${fs.map((x) => '/' + relative(ROOT, x)).join(', ')}`);

console.log(`static: ${html.length} html files, ${files.length} files total`);

if (process.argv.includes('--browser')) {
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
  const srv = createServer((req, res) => {
    let p = join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) { res.writeHead(404, { 'content-type': types['.html'] }); return res.end(readFileSync(join(ROOT, '404.html'))); }
    res.writeHead(200, { 'content-type': types[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' });
    res.end(readFileSync(p));
  }).listen(0);
  const port = srv.address().port;
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  let cur = '';
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${cur}: console ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`${cur}: pageerror ${e.message}`));
  page.on('requestfailed', (r) => { if (r.url().includes('localhost')) problems.push(`${cur}: failed ${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 400 && r.url().includes('localhost') && !r.request().isNavigationRequest()) problems.push(`${cur}: ${r.status()} ${r.url()}`); });
  const pages = html.filter((f) => !/http-equiv="refresh"/.test(readFileSync(f, 'utf8')));
  for (const f of pages) {
    cur = '/' + relative(ROOT, f).replace(/index\.html$/, '');
    await page.goto(`http://localhost:${port}${encodeURI(cur)}`, { waitUntil: 'load' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 1) problems.push(`${cur}: horizontal overflow ${overflow}px at 390px`);
  }
  console.log(`browser: ${pages.length} pages loaded at 390px`);
  await browser.close(); srv.close();
}

if (problems.length) { console.log(problems.join('\n')); console.log(`\n${problems.length} problem(s)`); process.exit(1); }
console.log('OK — no problems found');
