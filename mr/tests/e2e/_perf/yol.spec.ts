import { test } from '../fx';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
test('yol: tanlov, surish, uslub vaqtlari', async ({ page, context }) => {
  test.setTimeout(500_000);
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.waitForSelector('#openFile');
  await page.locator('input[type=file]').first().setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(4000);
  const r = await page.evaluate(async () => {
    const e = (window as any).__mr, s = e.scene, R = s.renderer;
    const wait = (ms: number) => new Promise(f => setTimeout(f, ms));
    const log: any[] = []; let cur: any = null;
    const wrap = (o: any, n: string) => { const f = o[n]; o[n] = function (...a: any[]) { const t = performance.now(); try { return f.apply(this, a); } finally { if (cur) (cur[n] ??= []).push(Math.round(performance.now() - t)); } }; };
    for (const m of ['update', 'refreshYards', 'rebuildBuildings', 'buildYards']) wrap(s, m);
    const cnt = (o: any, n: string) => { const f = o[n]; o[n] = function (...a: any[]) { if (cur) cur['n_' + n] = (cur['n_' + n] ?? 0) + 1; return f.apply(this, a); }; }; cnt(s, 'buildOne');
    const r0 = R.render.bind(R); R.render = (...a: any[]) => { const t = performance.now(); r0(...a); if (cur) (cur.render ??= []).push([Math.round(performance.now() - t), R.info.render.calls]); };
    for (const m of ['renderPanel', 'renderAll', 'recompute']) wrap(e, m);
    const step = async (name: string, act: () => void) => { cur = { name }; const t = performance.now(); act(); cur.sync = Math.round(performance.now() - t); await wait(2500); log.push(cur); cur = null; };
    s.setView('axo'); s.frameDoc(e.store.doc); s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' }); await wait(1500);
    const B = e.store.doc.buildings, bb = B[0], f0 = bb.floors;
    await step('qavat+1', () => e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { floors: f0 + 1 } }));
    await step('tanlov(editor)', () => { e.sel = B[5].id; e.onChange?.(e.store.doc); });
    await step('tanlov-boshqa', () => { e.sel = B[6].id; e.onChange?.(e.store.doc); });
    await step('qavat+1 (tanlangan)', () => e.store.dispatch({ type: 'updateBuilding', id: B[6].id, patch: { floors: B[6].floors + 1 } }));
    await step('tanlov-yoq', () => { e.sel = null; e.onChange?.(e.store.doc); });
    await step('surish 2 m', () => e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { footprint: bb.footprint.map((p: any) => [p[0] + 0.00002, p[1]]) } }));
    await step('uslub funksiya', () => s.setStyle('funksiya'));
    await step('uslub rangli', () => s.setStyle('rangli'));
    return { log, hasOnChange: typeof e.onChange, selKeys: Object.keys(e).filter(k => /sel/i.test(k)) };
  });
  console.log(JSON.stringify(r));
});
