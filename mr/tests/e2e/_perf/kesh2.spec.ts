import { test } from '../fx';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
test('kesh2: qaysi kesh farq beradi', async ({ page, context }) => {
  test.setTimeout(500_000);
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.waitForSelector('#openFile');
  await page.locator('input[type=file]').first().setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(4000);
  const r = await page.evaluate(async () => {
    const e = (window as any).__mr, s = e.scene, R = s.renderer, gl = R.getContext(), W = R.domElement.width, H = R.domElement.height;
    const wait = (ms: number) => new Promise(f => setTimeout(f, ms));
    const grab = () => { s.batch.flush(); const undo = s.batch.begin(); R.render(s.scene, s.rcam()); undo(); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    const cmp = (x: Uint8Array, y: Uint8Array) => { let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 40) n++; return n; };
    const out: Record<string, number> = {};
    s.setView('axo'); s.frameDoc(e.store.doc); s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' }); await wait(1500);
    const bb = e.store.doc.buildings[0], f0 = bb.floors;
    e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { floors: f0 + 1 } }); await wait(2000);
    const A = grab();
    const A2 = grab(); out.AvsA = cmp(A, A2);
    s.update(e.store.doc); await wait(1000); out.AvsUpdate = cmp(A, grab());
    s.bCache.clear(); s.update(e.store.doc); await wait(1000); const B1 = grab(); out.AvsBino = cmp(A, B1);
    s.secC.clear(); s.update(e.store.doc); await wait(1000); const B2 = grab(); out.B1vsSec = cmp(B1, B2);
    s.yardC = null; s.update(e.store.doc); await wait(1000); const B3 = grab(); out.B2vsYardC = cmp(B2, B3);
    s.yardMemo = null; s.yardC = null; s.update(e.store.doc); await wait(1000); const B4 = grab(); out.B3vsMemo = cmp(B3, B4);
    s.yardMemo = null; s.yardC = null; s.bCache.clear(); s.secC.clear(); s.update(e.store.doc); await wait(1000); const B5 = grab(); out.B4vsB5 = cmp(B4, B5);
    out.AvsB5 = cmp(A, B5);
    // batch off/on
    s.batch.enabled = false; R.render(s.scene, s.rcam()); const C = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, C); s.batch.enabled = true; out.B5vsNoBatch = cmp(B5, C);
    return out;
  });
  console.log(JSON.stringify(r));
});
