// Oʻlchov skripti (CI da ishlamaydi; Playwright spec emas). Ishga tushirish: node qayta.cjs <url> <nom>
//   MR_LOYIHA — loyiha fayli (.archemistry / .json), majburiy;  MR_OUT — natija papkasi (sukut: joriy papka)
//   MR_CHROME — brauzer fayli (ixtiyoriy);  MR_GPU=1 — haqiqiy grafik karta (aks holda dasturiy chizish, bulut uchun);  MR_HEADED=1 — oynali rejim
const LOYIHA = process.env.MR_LOYIHA, OUT = process.env.MR_OUT || '.';
if (!LOYIHA) { console.error('MR_LOYIHA koʻrsatilmagan'); process.exit(1); }
const LAUNCH = { ...(process.env.MR_CHROME ? { executablePath: process.env.MR_CHROME } : {}), headless: !process.env.MR_HEADED, args: process.env.MR_GPU ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [url, nom] = process.argv.slice(2);
  const b = await chromium.launch(LAUNCH);
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('kps_owner', '1'); } catch {} window.__lt = []; try { new PerformanceObserver(l => { for (const x of l.getEntries()) window.__lt.push([x.startTime, x.duration]); }).observe({ entryTypes: ['longtask'] }); } catch {} });
  await ctx.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter|api\.archemistry/, r => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage();
  const errs = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  const out = { nom };
  const stat = () => page.evaluate(async () => {
    const l = window.__lt, d = window.__mr.last.d;
    const idb = await new Promise(ok => { try { const r = indexedDB.open('mr-reja-kesh'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains('plans')) { db.close(); ok(null); return; } const tx = db.transaction(['plans', 'proj']), a = tx.objectStore('plans').count(), p = tx.objectStore('proj').count(); tx.oncomplete = () => { db.close(); ok({ plans: a.result, proj: p.result }); }; }; r.onerror = () => ok(null); } catch { ok(null); } });
    const est = await navigator.storage?.estimate?.();
    return { xonadon: d.apartments, apt: d.aptByRooms, qotish: Math.round(l.reduce((t, x) => t + x[1], 0)), engUzun: Math.round(Math.max(0, ...l.map(x => x[1]))), idb, MB: est ? Math.round((est.usage ?? 0) / 1048576) : null };
  });
  // 1) birinchi ochilish (fayldan import)
  await page.goto(url); await page.waitForSelector('#openFile');
  let t0 = Date.now();
  await page.locator('input[type=file]').first().setInputFiles(LOYIHA);
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && window.__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120000 });
  await page.waitForFunction(() => !!window.__mr.last, null, { timeout: 240000, polling: 100 });
  out.birinchi = { natija: Date.now() - t0 };
  await page.waitForTimeout(6000);
  Object.assign(out.birinchi, await stat());
  const hash = await page.evaluate(() => location.hash); out.hash = hash;
  // 2) qayta ochish (sahifa yangilanadi, loyiha ilova xotirasidan)
  for (const k of ['qayta1', 'qayta2']) {
    t0 = Date.now();
    await page.reload();
    await page.waitForFunction(() => location.hash.startsWith('#/p/') && window.__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120000 });
    const tDoc = Date.now() - t0;
    await page.waitForFunction(() => !!window.__mr.last, null, { timeout: 240000, polling: 100 });
    out[k] = { loyiha: tDoc, natija: Date.now() - t0 };
    await page.waitForFunction(() => { const l = window.__lt, e = l.length ? l[l.length - 1][0] + l[l.length - 1][1] : 0; return performance.now() - e > 3000; }, null, { timeout: 240000, polling: 500 });
    Object.assign(out[k], await stat());
  }
  // 3) qayta ochib, darhol «Fasad va tom»
  await page.reload();
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && window.__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  out.darholFasad = await page.evaluate(async () => { const t = performance.now(); document.querySelector('[data-step="fasad"]').click(); const sync = Math.round(performance.now() - t); await new Promise(r => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(r), 0))); return { sync, kadr: Math.round(performance.now() - t), natijaBoredi: !!window.__mr.last }; });
  out.xato = errs.slice(0, 5);
  fs.writeFileSync(`${OUT}/qayta-${nom}.json`, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
  await b.close();
})();
