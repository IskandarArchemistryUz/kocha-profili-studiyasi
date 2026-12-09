import { test } from '../fx';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
test('tahrir: kim update chaqiradi', async ({ page, context }) => {
  test.setTimeout(300_000);
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.waitForSelector('#openFile');
  await page.locator('input[type=file]').first().setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(4000);
  const r = await page.evaluate(async () => {
    const e = (window as any).__mr, s = e.scene; const log: any[] = [];
    const wrap = (o: any, n: string) => { const f = o[n]; o[n] = function (...a: any[]) { const t = performance.now(); const st = new Error().stack!.split('\n').slice(2, 6).map(x => x.trim().replace(/\(.*\//, '(')).join(' < '); try { return f.apply(this, a); } finally { log.push([n, Math.round(performance.now() - t), st]); } }; };
    for (const m of ['update', 'refreshYards', 'rebuildBuildings', 'applyLite', 'refreshLod', 'setRoofBoxes', 'setStreetOverlap', 'applyStyle', 'syncLod']) wrap(s, m);
    const sum: any = {}; const wsum = (o: any, n: string) => { const f = o[n]; if (typeof f !== 'function') { sum[n] = 'yo‘q'; return; } o[n] = function (...a: any[]) { const t = performance.now(); try { return f.apply(this, a); } finally { const x = sum[n] ??= { n: 0, ms: 0 }; x.n++; x.ms += performance.now() - t; } }; };
    for (const m of ['buildTagged', 'buildOne', 'buildLabels', 'restyle', 'applyExplode', 'syncFog', 'drawDocks', 'yardsOf', 'syncCtxTrees', 'pickLod', 'syncBase', 'isoGhosts', 'syncShadowCatcher', 'inIso', 'buildFacade', 'facadeSpec']) wsum(s, m);
    (window as any).__sum = sum;
    for (const m of ['renderPanel', 'renderAll', 'recompute', 'renderKpi', 'refreshIssue']) wrap(e, m);
    const R = s.renderer; const r0 = R.render.bind(R); R.render = (...a: any[]) => { const t = performance.now(); r0(...a); log.push(['render', Math.round(performance.now() - t), R.info.render.calls]); };
    (window as any).__fill = null; (window as any).__fg = null; (window as any).__yq = null; (window as any).__ym = null; log.push(['ctx', 0, String(!!s.ctx) + ' H=' + String(s.H).slice(0, 80)]); log.push(['stats0', 0, JSON.stringify(s.batch.stats) + ' lc=' + Math.round(performance.now() - s.batch.lastChange)]); const bb = e.store.doc.buildings[0]; const t0 = performance.now();
    e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { floors: bb.floors + 1 } });
    log.push(['dispatch-done', Math.round(performance.now() - t0)]); log.push(['stats1', 0, JSON.stringify(s.batch.stats)]);
    await new Promise(f => setTimeout(f, 2500));
    e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { floors: bb.floors } });
    await new Promise(f => setTimeout(f, 2500));
    log.push(['FILL', 0, JSON.stringify((window as any).__fill) + JSON.stringify((window as any).__fg) + JSON.stringify((window as any).__yq)]); log.push(['YM', 0, JSON.stringify((window as any).__ym)]); log.push(['UPD', 0, JSON.stringify((window as any).__upd)]); log.push(['YARD', 0, JSON.stringify((window as any).__yard)]); log.push(['SUM', 0, JSON.stringify(Object.fromEntries(Object.entries(sum).map(([k, v]: any) => [k, typeof v === 'string' ? v : [v.n, Math.round(v.ms)]])))]);
    return log;
  });
  console.log(JSON.stringify(r));
});
