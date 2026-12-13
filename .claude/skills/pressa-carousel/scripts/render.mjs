#!/usr/bin/env node
// Renders a PRESSA-style news carousel (1080x1350 PNG per slide).
// Usage: node render.mjs <carousel.json> [outDir]
// carousel.json:
// {
//   "slides": [
//     { "image": "bg1.jpg", "label": "НОВОСТИ", "text": "В Узбекистане против «Узбекнефтегаза» *открыли* дело ..." },
//     { "image": "bg2.jpg", "text": "Также *выявлены* признаки ценовых манипуляций." }
//   ],
//   "cta": true            // append the fixed Telegram slide (default true)
// }
// *word* = red highlight. Text is uppercased automatically. Image paths are relative to the JSON file.
import { readFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = await import('playwright')); }

const here = dirname(fileURLToPath(import.meta.url));
const assets = resolve(here, '../assets');
const url = (p) => pathToFileURL(p).href;

const [, , jsonPath, outArg] = process.argv;
if (!jsonPath) { console.error('Usage: node render.mjs <carousel.json> [outDir]'); process.exit(1); }
const spec = JSON.parse(readFileSync(jsonPath, 'utf8'));
const base = dirname(resolve(jsonPath));
const out = resolve(outArg || join(base, 'out'));
mkdirSync(out, { recursive: true });

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const markup = (t) => esc(t.toUpperCase()).replace(/\*([^*]+)\*/g, '<span class="hl">$1</span>').replace(/\n/g, '<br>');

const ARROW = `<svg width="132" height="44" viewBox="0 0 132 44" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22H124M104 4L126 22L104 40"/></svg>`;

function html(slide) {
  const img = slide.image ? url(resolve(base, slide.image)) : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Oswald;src:url(${url(join(assets, 'fonts/Oswald.ttf'))});font-weight:200 700}
@font-face{font-family:Montserrat;src:url(${url(join(assets, 'fonts/Montserrat.ttf'))});font-weight:100 900}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1350px;background:#000;overflow:hidden}
.bg{position:absolute;inset:0;background:#111 url("${img}") center/cover no-repeat;
  background-position:${slide.focus || 'center top'}}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,0) 38%,rgba(0,0,0,.55) 52%,rgba(0,0,0,.88) 64%,#000 76%,#000 100%)}
.logo{position:absolute;left:64px;top:81px;width:183px;height:55px}
.block{position:absolute;left:62px;right:62px;bottom:${slide.label ? 196 : 186}px}
.label{display:inline-block;background:#ff0000;color:#fff;font:800 34px/1 Montserrat,sans-serif;
  letter-spacing:1.5px;padding:17px 42px 16px;margin-bottom:58px}
.t{font-family:Oswald,sans-serif;font-weight:500;color:#fff;text-transform:uppercase;
  font-size:var(--fs,84px);line-height:1;letter-spacing:1.5px}
.hl{color:#ff0000}
.btn{position:absolute;left:808px;top:1183px;width:220px;height:117px;border-radius:28px;background:#ff0000;
  display:flex;align-items:center;justify-content:center}
</style></head><body>
<div class="bg"></div><div class="shade"></div>
<img class="logo" src="${url(join(assets, 'pressa-logo.png'))}">
<div class="block">${slide.label ? `<div class="label">${esc(slide.label.toUpperCase())}</div>` : ''}
<div class="t" id="t">${markup(slide.text)}</div></div>
${slide.arrow === false ? '' : `<div class="btn">${ARROW}</div>`}
</body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
let n = 0;
for (const slide of spec.slides) {
  n++;
  const file = join(out, `slide-${String(n).padStart(2, '0')}.png`);
  const tmp = join(out, `.slide.html`);
  (await import('node:fs')).writeFileSync(tmp, html(slide));
  await page.goto(url(tmp));
  await page.evaluate(() => document.fonts.ready);
  // Auto-fit: shrink until text has at most maxLines lines and fits horizontally.
  await page.evaluate(({ maxLines, start }) => {
    const t = document.getElementById('t');
    let fs = start;
    const lines = () => Math.round(t.getBoundingClientRect().height / (fs * 1));
    for (;;) {
      t.style.setProperty('--fs', fs + 'px');
      if ((lines() <= maxLines && t.scrollWidth <= t.clientWidth) || fs <= 60) break;
      fs -= 2;
    }
  }, { maxLines: slide.maxLines || 5, start: slide.fontSize || 84 });
  await page.screenshot({ path: file });
  console.log(file);
}
if (spec.cta !== false) {
  n++;
  const file = join(out, `slide-${String(n).padStart(2, '0')}.png`);
  copyFileSync(join(assets, 'telegram-cta.png'), file);
  console.log(file);
}
await browser.close();
const tmp = join(out, '.slide.html');
if (existsSync(tmp)) (await import('node:fs')).unlinkSync(tmp);
