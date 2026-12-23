// stress.mjs <port> <mini soniya> <toʻliq soniya> — tanlov tugmalarini tasodifiy oraliqda bosib, sahifa qulashini sanaydi
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(process.cwd() + '/package.json')('playwright');
const [port, ms1 = '70', ms2 = '150'] = process.argv.slice(2), U = `http://127.0.0.1:${port}/app/yershunos/`;
let h = readFileSync('../app/yershunos/index.html', 'utf8');
h = h.replace(/<script(?![^>]*(kolba|harakat|sodda)\.js)[^>]*>[\s\S]*?<\/script>/g, '');
h = h.replace('</head>', '<style>.mode{display:flex!important}</style></head>').replace('</body>', `<script>document.body.classList.add('stil');document.addEventListener('click',e=>{const b=e.target.closest('.seg button,#rejim button');if(!b)return;[...b.parentElement.children].forEach(x=>x.classList.toggle('on',x===b));});</script></body>`);
writeFileSync('../app/yershunos/mini.html', h);
const args = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const b = await chromium.launch({ args }); console.log('brauzer', b.version());
const kut = t => new Promise(r => setTimeout(r, t));
async function aylan(nom, url, sek, tayyor, tanla) {
  let n = 0, q = 0, bosh = Date.now();
  while (Date.now() - bosh < sek * 1000 && q < 4) {
    const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); let qul = false; p.on('crash', () => { qul = true; });
    await p.addInitScript(() => { localStorage.setItem('mr-lang', 'en'); localStorage.setItem('lab-izoh', '1'); }); await p.route(/fonts\.g|nominatim/, r => r.abort());
    await p.route(/unpkg\.com/, r => r.fulfill({ path: 'node_modules/maplibre-gl/dist/maplibre-gl.js', contentType: 'text/javascript' }));
    try { await p.goto(url); await tayyor(p); while (Date.now() - bosh < sek * 1000 && !qul) { const s = await tanla(p, n); if (s) await p.click(s, { timeout: 8000 }); n++; await kut(Math.random() * 260); } } catch (e) { if (!qul && !/crash/i.test(e.message)) console.log(nom, 'xato', e.message.split('\n')[0]); else qul = true; }
    if (qul) { q++; console.log(nom, 'QULADI', n, 'bosishdan keyin,', Math.round((Date.now() - bosh) / 1000), 's'); }
    await c.close().catch(() => {});
  }
  console.log(`${nom}: ${n} bosish, ${q} qulash`); return q;
}
const q1 = await aylan('mini', U + 'mini.html', +ms1, async p => { await p.locator('#uzb button').first().waitFor(); }, p => p.evaluate(() => { const t = [...document.querySelectorAll('.seg')].filter(g => g.getClientRects().length && g.children.length > 1), g = t[Math.floor(Math.random() * t.length)], y = [...g.querySelectorAll('button:not(.on)')].filter(x => x.getClientRects().length), z = y[Math.floor(Math.random() * y.length)]; document.querySelectorAll('[data-nishon]').forEach(x => x.removeAttribute('data-nishon')); if (!z) return ''; z.setAttribute('data-nishon', ''); return '[data-nishon]'; }));
const K = ['z', 'k', 'h', 't', 'q', 'x', 'ey', 'eg', 'zi', 'zs', 'zk', 'zh', 'sv', 'sw', 'ta', 'ts', 'tb', 'r', 'o'];
const q2 = await aylan('yershunos', U, +ms2, async p => { await p.locator('#uzd .big').waitFor({ timeout: 60000 }); }, async (p, n) => { const i = n % 40; if (i < 19) return `#uzb button[data-u=${K[i]}]`; if (i === 19) { await p.evaluate(() => window.uzHisobot('v')); return ''; } if (i < 38) return `#hbo button[data-o=${i % 2 ? 'al' : 'pt'}]`; if (i === 38) return '#hbx'; return ''; });
await b.close(); console.log('JAMI', q1 + q2); process.exit(q1 + q2 ? 1 : 0);
