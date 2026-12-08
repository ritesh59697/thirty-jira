// Renders the Marketplace listing images from brand tokens + real screenshots.
// Usage: node marketplace/build.mjs  (needs Google Chrome; path via CHROME env or default macOS path)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const brand = JSON.parse(readFileSync(join(root, 'brand/tokens.json'), 'utf8'));
const copy = JSON.parse(readFileSync(join(here, 'listing.json'), 'utf8'));
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const out = join(here, 'assets');
const tmp = join(here, '.tmp');
mkdirSync(out, { recursive: true });
mkdirSync(tmp, { recursive: true });

const c = brand.colors;
const mark = readFileSync(join(root, 'brand/mark.svg'), 'utf8');
const img = (f) => `data:image/png;base64,${readFileSync(join(here, 'raw', f)).toString('base64')}`;
const fonts = `<link href="https://fonts.googleapis.com/css2?family=${brand.type.display.google}&family=${brand.type.body.google}&display=block" rel="stylesheet">`;
const base = `*{margin:0;box-sizing:border-box}body{background:${c.ground};color:${c.ink};font-family:'${brand.type.body.family}',sans-serif;-webkit-font-smoothing:antialiased}
.display{font-family:'${brand.type.display.family}',serif;font-weight:${brand.type.display.weight};letter-spacing:-0.02em}
.shot{border-radius:18px;box-shadow:0 1px 0 ${c.line},0 24px 60px -24px rgba(27,31,42,.35);background:#fff;overflow:hidden}
.shot img{display:block;width:100%}`;

function render(name, w, h, body) {
  const file = join(tmp, `${name}.html`);
  writeFileSync(file, `<!doctype html><html><head><meta charset="utf-8">${fonts}<style>${base}</style></head><body style="width:${w}px;height:${h}px;overflow:hidden">${body}</body></html>`);
  execFileSync(chrome, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${w},${h}`, '--virtual-time-budget=4000', `--screenshot=${join(out, `${name}.png`)}`, `file://${file}`], { stdio: 'ignore' });
  console.log('wrote', `${name}.png`);
}

// Logo: the mark, full bleed.
render('logo', 144, 144, `<div style="width:144px;height:144px">${mark.replace('width="24" height="24"', 'width="144" height="144"')}</div>`);

// Banner
render('banner', 1120, 548, `
<div style="display:flex;height:100%;padding:72px 80px;gap:56px;align-items:center">
  <div style="flex:1">
    <div style="display:flex;align-items:center;gap:18px;margin-bottom:40px">${mark.replace('width="24" height="24"', 'width="64" height="64"')}<span class="display" style="font-size:56px">Thirty</span></div>
    <div class="display" style="font-size:54px;line-height:1.05">${copy.tagline}</div>
    <div style="margin-top:28px;font-size:22px;line-height:1.45;color:${c.muted};max-width:520px">${copy.bannerLine}</div>
  </div>
  <div class="shot" style="width:430px">${`<img src="${img('panel-clock.png')}">`}</div>
</div>`);

// Hero (Marketplace page design: 960x600)
render('hero', 960, 600, `
<div style="display:flex;flex-direction:column;justify-content:center;height:100%;padding:56px 64px;gap:40px">
  <div style="display:flex;align-items:center;gap:16px">${mark.replace('width="24" height="24"', 'width="52" height="52"')}<span class="display" style="font-size:44px">Thirty</span></div>
  <div style="display:flex;gap:44px;align-items:flex-start">
    <div style="width:380px;flex:none">
      <div class="display" style="font-size:50px;line-height:1.05">${copy.tagline}</div>
      <div style="margin-top:22px;font-size:19px;line-height:1.5;color:${c.muted}">${copy.bannerLine}</div>
    </div>
    <div class="shot" style="flex:1">${`<img src="${img('panel-clock.png')}">`}</div>
  </div>
</div>`);

// Highlights
copy.highlights.forEach((hl, i) => {
  const multi = hl.images.length > 1;
  const shots = hl.images.map((f, j) => `<div class="shot" style="width:${multi ? 800 : 900}px;${multi && j ? 'margin-left:140px' : ''}">${`<img src="${img(f)}">`}</div>`).join('');
  render(`highlight-${i + 1}`, 1840, 900, `
<div style="display:flex;height:100%;padding:96px 110px;gap:90px;align-items:center">
  <div style="width:560px;flex:none">
    <div style="font-size:22px;color:${c.accentText};font-weight:600;margin-bottom:28px">${String(i + 1).padStart(2, '0')} · ${hl.kicker}</div>
    <div class="display" style="font-size:72px;line-height:1.02">${hl.title}</div>
    <div style="margin-top:32px;font-size:28px;line-height:1.45;color:${c.muted}">${hl.text}</div>
  </div>
  <div style="flex:1;display:flex;flex-direction:${multi ? 'column' : 'row'};gap:28px;align-items:flex-start;justify-content:center;max-height:740px;overflow:hidden">${shots}</div>
</div>`);
});
