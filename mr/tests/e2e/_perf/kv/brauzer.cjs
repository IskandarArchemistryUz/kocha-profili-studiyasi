// Oʻlchov skripti (CI da ishlamaydi; Playwright spec emas). Ishga tushirish: node brauzer.cjs <url> <nom>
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
  const open = async () => {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('kps_owner', '1'); } catch {} window.__lt = []; try { new PerformanceObserver(l => { for (const x of l.getEntries()) window.__lt.push([x.startTime, x.duration]); }).observe({ entryTypes: ['longtask'] }); } catch {} });
    await ctx.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter|api\.archemistry/, r => r.fulfill({ status: 404, body: '' }));
    const page = await ctx.newPage();
    await page.goto(url); await page.waitForSelector('#openFile');
    const t0 = Date.now(); const tOpen = await page.evaluate(() => performance.now());
    await page.locator('input[type=file]').first().setInputFiles(LOYIHA);
    await page.waitForFunction(() => location.hash.startsWith('#/p/') && window.__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120000 });
    return { ctx, page, t0, tOpen };
  };
  const out = { nom };
  // 1) fon hisobi tugagach
  {
    const { ctx, page, t0, tOpen } = await open();
    await page.waitForFunction(() => !!window.__mr.last, null, { timeout: 240000, polling: 200 });
    out.birinchiNatija = Date.now() - t0;
    const tRes = await page.evaluate(() => performance.now());
    // asosiy oqim tinchiguncha (oxirgi 3 s da uzun vazifa yoʻq)
    await page.waitForFunction(() => { const l = window.__lt, e = l.length ? l[l.length - 1][0] + l[l.length - 1][1] : 0; return performance.now() - e > 3000; }, null, { timeout: 240000, polling: 500 });
    out.ochilish = await page.evaluate(([a, b]) => { const sum = f => Math.round(window.__lt.filter(f).reduce((t, x) => t + x[1], 0)); return { natijagachaQotish: sum(x => x[0] >= a && x[0] < b), natijadanKeyinQotish: sum(x => x[0] >= b), engUzun: Math.round(Math.max(0, ...window.__lt.filter(x => x[0] >= a).map(x => x[1]))) }; }, [tOpen, tRes]);
    out.asosiy = await page.evaluate(async () => {
      const e = window.__mr; const wait = ms => new Promise(f => setTimeout(f, ms));
      const until = async (f, max = 120000) => { const t = performance.now(); while (!f() && performance.now() - t < max) await wait(50); return Math.round(performance.now() - t); };
      const B = () => e.store.doc.buildings, go = id => document.querySelector(`[data-step="${id}"]`).click();
      const res = [];
      const lt = window.__lt;
      const frame2 = () => new Promise(r => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(r), 0)));
      const act = async (name, f, kpi = true) => {
        const l0 = e.last; const t = performance.now(); f(); const sync = Math.round(performance.now() - t);
        await frame2(); const kadr = Math.round(performance.now() - t);
        let lag = null; if (kpi) { await until(() => e.last !== l0); lag = Math.round(performance.now() - t); }
        await wait(1500); await frame2();
        const t1 = performance.now(); const qot = Math.round(lt.filter(x => x[0] >= t - 1 && x[0] < t1).reduce((a, x) => a + x[1], 0));
        res.push({ name, sync, kadr, qot, kpi: lag });
      };
      await wait(1500);
      const f0 = B()[0].floors, id0 = B()[0].id, id9 = B()[9].id, id3 = B()[3].id;
      await act('Hajmlar: qavat +1', () => e.store.dispatch({ type: 'updateBuilding', id: id0, patch: { floors: f0 + 1 } }));
      await act('Hajmlar: qavatni qaytarish', () => e.store.dispatch({ type: 'updateBuilding', id: id0, patch: { floors: f0 } }));
      await act('Hajmlar: boshqa binoda qavat +1', () => e.store.dispatch({ type: 'updateBuilding', id: id9, patch: { floors: B()[9].floors + 1 } }));
      await act('Fasad qadamini ochish', () => go('fasad'), false);
      await act('Fasad: bino tanlash', () => { e.sel = id3; e.scene.select(id3); e.renderAll(); }, false);
      await act('Fasad: materialni almashtirish', () => e.store.dispatch({ type: 'updateBuilding', id: id3, patch: { mat: 'gisht' } }));
      await act('Fasad: balkon turi', () => e.store.dispatch({ type: 'updateBuilding', id: id3, patch: { bal: 'lodjiya' } }));
      await act('Kvartiralar qadamini ochish', () => go('kvartira'), false);
      await act('Kvartiralar: qavat +1', () => e.store.dispatch({ type: 'updateBuilding', id: id3, patch: { floors: B()[3].floors + 1 } }));
      await act('Hajmlarga qaytish', () => go('hajm'), false);
      const sm = e.last?.d; return { res, xonadon: sm?.apartments ?? sm?.apts ?? null };
    });
    await ctx.close();
  }
  // 2) loyiha ochilishi bilan darhol Fasad (fon hisobi hali tugamagan)
  {
    const { ctx, page } = await open();
    await page.waitForTimeout(1500);
    out.darholFasad = await page.evaluate(async () => { const t = performance.now(); document.querySelector('[data-step="fasad"]').click(); const sync = Math.round(performance.now() - t); await new Promise(r => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(r), 0))); return { sync, kadr: Math.round(performance.now() - t) }; });
    await ctx.close();
  }
  fs.writeFileSync(`${OUT}/brauzer-${nom}.json`, JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
  await b.close();
})();
