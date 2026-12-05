// Overflow check for the Crichere web design canvases.
// Usage: node check-overflow.cjs <web dir> [W#] [--shots <dir>]
// Serves each canvas over HTTP with the real app fonts for /_blob/ urls, renders every board at its own size and
// every page board (expand: fill) also at 390 (phone) and 834 (tablet), then lists:
//   HSCROLL  the page scrolls sideways
//   OUT      an element pokes past the viewport (page boards) or its phone frame (phone boards)
//   CLIP     a box with overflow hidden cuts its own text (ellipsis excluded)
//   WRAP     a button, chip, nav item, field value or field label breaks onto a second line
//   SQUEEZE  text squeezed to 4+ lines in a column under 160px
//   SHELL    the sidebar or rail is still showing at phone width
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require(process.env.PLAYWRIGHT || 'E:/crichere-mvp/web-viewer/node_modules/playwright');
const root = path.resolve(process.argv[2] || '.');
const only = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : null;
const shotIx = process.argv.indexOf('--shots'), shots = shotIx > 0 ? process.argv[shotIx + 1] : null;
const FONTS = process.env.FONTS || 'E:/crichere-mvp/docs/design/mobile/assets/fonts/';
const FILE = { 'Archivo': 'Archivo-Variable.ttf', 'Instrument Sans': 'InstrumentSans-Variable.ttf', 'JetBrains Mono': 'JetBrainsMono-Variable.ttf' };
const canvases = fs.readdirSync(root).filter(d => /^W\d$/.test(d) && (!only || d === only));
const fam = {};
for (const w of canvases) for (const f of fs.readdirSync(path.join(root, w, 'project')).filter(f => f.endsWith('.css')))
  for (const m of fs.readFileSync(path.join(root, w, 'project', f), 'utf8').matchAll(/font-family: "([^"]+)"; src: url\("\/_blob\/(\w+)"/g)) fam[m[2]] = m[1];
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]); const m = u.match(/^\/_blob\/(\w+)/);
  const p = m ? path.join(FONTS, FILE[fam[m[1]]] || 'x') : path.join(root, u);
  try { s.end(fs.readFileSync(p)); } catch (e) { s.statusCode = 404; s.end(); }
});
srv.listen(0, async () => {
  const port = srv.address().port, b = await chromium.launch(); let total = 0;
  for (const w of canvases) {
    const cj = JSON.parse(fs.readFileSync(path.join(root, w, 'project', 'canvas.json'), 'utf8'));
    for (const [f, m] of Object.entries(cj.boards)) {
      const sizes = m.expand === 'fill' ? [[m.w, m.h], [834, 1000], [390, 844]] : [[m.w, m.h]];
      for (const [vw, vh] of sizes) {
        const pg = await b.newPage({ viewport: { width: vw, height: vh } });
        await pg.goto(`http://localhost:${port}/${w}/project/${f}`); await pg.waitForLoadState('networkidle');
        await pg.evaluate(() => document.fonts.ready);
        const r = await pg.evaluate(({ page, vw }) => {
          const out = [], vis = c => c && c !== 'transparent' && !/, 0\)$/.test(c);
          const name = e => e.tagName.toLowerCase() + [...e.classList].map(c => '.' + c).join('');
          const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 32);
          const lines = e => { const tops = new Set(); for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width > 1) tops.add(Math.round(q.top / 4)); } return tops.size; };
          if (page && document.documentElement.scrollWidth > vw + 1) out.push(`HSCROLL ${document.documentElement.scrollWidth}>${vw}`);
          if (page && vw < 600) for (const s of document.querySelectorAll('.sidebar,.rail')) if (s.getBoundingClientRect().width > 0) out.push('SHELL ' + name(s));
          const frames = page ? [] : [...document.querySelectorAll('.phone')].filter(p => !p.parentElement.closest('.phone'));
          for (const e of document.querySelectorAll('body *')) {
            if (e.closest('.ic') || e.closest('[aria-hidden="true"]')) continue;
            const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
            const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue;
            // clipped by an ancestor that is itself fully off-screen? skip elements hidden by an overflow:hidden parent
            let a = e.parentElement, hidden = false;
            while (a && a !== document.body) { const ac = getComputedStyle(a); if (ac.overflow !== 'visible') { const ar = a.getBoundingClientRect(); if (r.left >= ar.right || r.top >= ar.bottom) { hidden = true; break; } } a = a.parentElement; }
            if (hidden) continue;
            if (page) { if (r.right > vw + 1 && r.left < vw) out.push(`OUT ${name(e)} "${txt(e)}" right ${Math.round(r.right)}`); }
            else { const P = frames.find(p => p.contains(e)); if (P && P !== e) { const pr = P.getBoundingClientRect(); if (r.top < pr.bottom && (r.right > pr.right + 1 || r.left < pr.left - 1)) out.push(`OUT ${name(e)} "${txt(e)}" ${Math.round(r.left - pr.left)}..${Math.round(r.right - pr.left)} of ${Math.round(pr.width)}`); } }
            if (cs.overflowX !== 'visible' && cs.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 1 && !e.classList.contains('phone') && lines(e) > 0) out.push(`CLIP ${name(e)} "${txt(e)}" ${e.scrollWidth}>${e.clientWidth}`);
            const single = !e.querySelector('br') && !e.closest('.area') && (e.matches('button,a,.lb,.tag,.chip,.pill,label') || e.matches('.box *'));
            const n = lines(e);
            if (single && n > 1 && !e.matches('p,.ps,.sub,.disc,.hint,.hint2')) {
              // multi-line is fine for text links inside running copy
              if (!(e.tagName === 'A' && cs.display === 'inline')) out.push(`WRAP ${name(e)} "${txt(e)}" ${n} lines in ${Math.round(r.width)}px`);
            }
            if (n >= 4 && r.width < 160) out.push(`SQUEEZE ${name(e)} "${txt(e)}" ${n} lines in ${Math.round(r.width)}px`);
          }
          return [...new Set(out)];
        }, { page: m.expand === 'fill', vw });
        if (shots && vw < 600) { fs.mkdirSync(shots, { recursive: true }); await pg.screenshot({ path: path.join(shots, `${w}-${f}-${vw}.png`), fullPage: true }); }
        if (r.length) { total += r.length; console.log(`== ${w} ${f} @${vw}\n  ` + r.join('\n  ')); }
        await pg.close();
      }
    }
  }
  console.log(total ? `${total} findings` : 'no overflow');
  await b.close(); srv.close();
});
