// Renders favicon PNG/ICO sizes, the OG share image and a PNG logo with the pre-installed Chromium.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const fav = readFileSync(root + 'src/public/favicon.svg', 'utf8');
const logo = JSON.parse(readFileSync(root + 'src/data/logo.json', 'utf8'));
const font = (f) => readFileSync(root + 'src/assets/fonts/' + f).toString('base64');
const b = await chromium.launch();
const p = await b.newPage();
for (const [s, out] of [[180, 'src/public/apple-touch-icon.png'], [512, 'src/public/icon-512.png'], [32, 'src/public/favicon-32.png']]) {
  await p.setViewportSize({ width: s, height: s });
  await p.setContent(`<style>*{margin:0}svg{width:${s}px;height:${s}px;display:block}</style>${fav.replace("rx='12'", s === 180 ? "rx='0'" : "rx='12'")}`);
  writeFileSync(root + out, await p.screenshot({ omitBackground: true }));
}
const lsvg = (w) => `<svg viewBox="0 0 174 44" width="${w}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EAD49A"/><stop offset=".55" stop-color="#C9A24F"/><stop offset="1" stop-color="#8E6B27"/></linearGradient></defs><circle cx="22" cy="22" r="20.6" fill="none" stroke="#9B948A" stroke-width="1.3"/><circle cx="22" cy="22" r="17.4" fill="none" stroke="#9B948A" stroke-opacity=".45" stroke-width=".6"/><path transform="translate(13.57 28.53)" fill="url(#g)" d="${logo.sect}"/><path transform="translate(54 24)" fill="url(#g)" d="${logo.word}"/><path transform="translate(54.4 39.6)" fill="#D9D1C4" d="${logo.sub}"/></svg>`;
// OG image 1200x630
await p.setViewportSize({ width: 1200, height: 630 });
const bg = readFileSync(root + 'src/assets/img/parchment-quill-1600.jpg').toString('base64');
await p.setContent(`<style>
@font-face{font-family:C;src:url(data:font/woff2;base64,${font('cormorant-garamond-cyrillic-600-normal.woff2')})}
@font-face{font-family:C;src:url(data:font/woff2;base64,${font('cormorant-garamond-latin-600-normal.woff2')});unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:M;src:url(data:font/woff2;base64,${font('manrope-cyrillic-500-normal.woff2')})}
@font-face{font-family:M;src:url(data:font/woff2;base64,${font('manrope-latin-500-normal.woff2')});unicode-range:U+0000-00FF,U+2000-206F}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#100F0D;color:#F3ECE1;position:relative;overflow:hidden;font-family:M}
.ph{position:absolute;right:0;top:0;width:470px;height:630px;background:url(data:image/jpeg;base64,${bg}) 60% 50%/cover;filter:sepia(.15) brightness(.9)}
.ph:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#100F0D,rgba(16,15,13,0) 40%)}
.c{position:absolute;left:80px;top:80px;width:680px}
h1{font:600 72px/1.02 C;margin:70px 0 28px;color:#FBF6EC}h1 em{font-style:normal;color:#D8BC7E}
p{font-size:24px;line-height:1.5;color:#CFC7BA}
.l{position:absolute;left:80px;bottom:70px;font-size:22px;color:#D8BC7E;letter-spacing:.02em}
.m{position:absolute;left:-60px;bottom:-260px;font:600 700px/1 C;color:transparent;-webkit-text-stroke:1px rgba(216,188,126,.08)}
</style><div class="m">§</div><div class="ph"></div><div class="c">${lsvg(300)}<h1>Юридичні послуги<br><em>у Львові</em></h1><p>Консультації, документи, представництво в суді. Для людей і бізнесу.</p></div><div class="l">sslaw.com.ua · 097 248 2 476</div>`);
await p.waitForTimeout(300);
writeFileSync(root + 'src/assets/img/og.jpg', await p.screenshot({ type: 'jpeg', quality: 85 }));
// PNG logo for schema.org
await p.setViewportSize({ width: 696, height: 176 });
await p.setContent(`<style>*{margin:0}body{background:#100F0D}</style>${lsvg(696)}`);
writeFileSync(root + 'src/assets/img/logo.png', await p.screenshot());
await b.close();
console.log('icons ok');
