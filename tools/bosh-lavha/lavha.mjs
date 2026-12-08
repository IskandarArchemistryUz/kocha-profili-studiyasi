// Bosh sahifa «Ilovadan lavhalar» — Sahna lavhalarini ilovaning joriy holatidan olish.
// Ishlatish: node lavha.mjs <BASE> <OUT>   masalan: node lavha.mjs https://archemistry.uz ./out
// BASE/app/#/namuna ochiladi (namuna loyiha), sahna rejimi (P), har lavha — oʻz koʻrinishi va uslubi.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = await import(process.env.PW || 'playwright'); }
const { chromium } = pw;
const BASE = (process.argv[2] || 'https://archemistry.uz').replace(/\/$/, ''), OUT = process.argv[3] || './lavha-out';
const fs = await import('fs'); fs.mkdirSync(OUT, { recursive: true });
const exe = process.env.CHROME || undefined;
const b = await chromium.launch({ executablePath: exe, channel: exe ? undefined : (process.env.CHANNEL || undefined), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1520, height: 1074 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => { try { localStorage.setItem('mr-lang', 'uz'); localStorage.setItem('kps_lang', 'uz'); localStorage.setItem('kps_owner', '1'); localStorage.setItem('mr-acc', '0'); localStorage.setItem('mr-tour', 'done'); localStorage.setItem('mr.entryMarks', '0'); } catch { } });
const p = await ctx.newPage();
// LOYIHA=<fayl.archemistry.json> — namuna oʻrniga shu loyiha ochiladi (namuna soʻrovi shu fayl bilan javob beradi)
if (process.env.LOYIHA) { const body = fs.readFileSync(process.env.LOYIHA, 'utf8'); await p.route(/namuna-mahalla\.archemistry\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body })); }
await p.goto(`${BASE}/app/#/namuna`);
await p.waitForFunction(() => location.hash.startsWith('#/p/') && window.__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120000 });
await p.waitForTimeout(+(process.env.WAIT || 25000));   // atrof (OSM, xarita) yuklanishi
await p.keyboard.press('Escape');
await p.evaluate(() => window.__mr.setSahna(true));
await p.waitForTimeout(1500);
// UI ni yashirish (sahna paneli, toast, masshtab) — faqat kanvas qoladi
await p.addStyleTag({ content: '.sahna-bar,.sahna-info,.toast,#toasts,.scale,.mapattr,.maplibregl-ctrl,.glassbar,.fab,.tour,[class*=toast]{display:none!important}' });
const SHOTS = (process.env.SHOTS || 'akso:axo:fasad:0.62,reja:plan:zona:0.72,persp:persp:karton:0.78,daha:axo:fasad:-120').split(',').map(s => s.split(':'));
for (const [nm, view, style, zoom] of SHOTS) {
  await p.evaluate(([v, st, z]) => { const e = window.__mr; e.pickStyle(st); e.setView(v); e.scene.frameDoc(e.store.doc); if (+z < 0) { const sc = e.scene, d = e.store.doc, o = d.origin, k = 111320, ps = d.buildings.flatMap(b => b.footprint).map(q => [(q[0] - o[0]) * k * Math.cos(o[1] * Math.PI / 180), (q[1] - o[1]) * k]); const cx = ps.reduce((a, q) => a + q[0], 0) / ps.length, cy = ps.reduce((a, q) => a + q[1], 0) / ps.length; sc.frameAt(cx, cy, -z); } if (+z > 0 && +z !== 1) { const sc = e.scene; if (sc.cam === sc.ortho) { sc.ortho.zoom /= +z; sc.ortho.updateProjectionMatrix(); } else { const d = sc.persp.position.clone().sub(sc.ctl.target).multiplyScalar(+z); sc.persp.position.copy(sc.ctl.target).add(d); } sc.ctl.update(); sc.invalidate(); } }, [view, style, zoom]);
  await p.waitForTimeout(+(process.env.SHOT_WAIT || 6000));
  const c = await p.locator('#scene canvas').first().boundingBox();
  await p.screenshot({ path: `${OUT}/sahna-${nm}.png`, clip: c });
  console.log('ok', nm, view, style, JSON.stringify(c));
}
await b.close();
