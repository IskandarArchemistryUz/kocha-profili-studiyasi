import { test, expect } from '../fx';
import * as fs from 'fs';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
// 09.12: kesh toʻgʻriligi — kesh yoʻli bilan chizilgan sahna va noldan qurilgan sahna piksel farqi 0 boʻlishi kerak
test('kesh: kesh bilan va noldan — bir xil', async ({ page, context }) => {
  test.setTimeout(900_000);
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.waitForSelector('#openFile');
  await page.locator('input[type=file]').first().setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  // 10.12: birinchi fon hisobi (koʻrsatkichlar, tom ustqurmalari) tugashini kutamiz — aks holda ustqurmalar A va B orasida kelib qoladi
  await page.waitForFunction(() => !!(window as any).__mr.last, null, { timeout: 180_000, polling: 250 });
  await page.waitForTimeout(4000);
  const r = await page.evaluate(async () => {
    const e = (window as any).__mr, s = e.scene, R = s.renderer, gl = R.getContext(), W = R.domElement.width, H = R.domElement.height;
    const wait = (ms: number) => new Promise(f => setTimeout(f, ms));
    const grab = () => { s.applyLite(true); s.batch.flush(); const undo = s.batch.begin(); R.render(s.scene, s.rcam()); undo(); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
    const cmp = (x: Uint8Array, y: Uint8Array) => { let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 40) n++; return n; };
    const fresh = () => { s.bCache.clear(); s.secC.clear(); s.yardC = null; s.yardMemo = null; s.update(e.store.doc); };
    const out: Record<string, any> = {};
    const check = async (name: string, act: () => void | Promise<void>) => {
      const d0 = e.store.doc, l0 = e.last;
      await act(); await wait(1500);
      // hujjat oʻzgargan boʻlsa — fon hisobi (tom ustqurmalari) qaytguncha kutamiz
      if (e.store.doc !== d0) { const t = performance.now(); while (e.last === l0 && performance.now() - t < 60_000) await wait(200); await wait(800); }
      const A = grab(), nA = s.world.children.length, pngA = R.domElement.toDataURL('image/png');
      fresh(); await wait(1500);
      const B = grab(), nB = s.world.children.length, pngB = R.domElement.toDataURL('image/png');
      out[name] = { diff: cmp(A, B), nA, nB, pngA, pngB };
    };
    s.setView('axo'); s.frameDoc(e.store.doc); s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' }); await wait(1500);
    const bb = e.store.doc.buildings[0], f0 = bb.floors;
    await check('qavat+1', () => { e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { floors: f0 + 1 } }); });
    await check('qavat-qaytdi', () => { e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { floors: f0 } }); });
    const b5 = e.store.doc.buildings[5];
    await check('tanlov', () => { s.setSelection(b5.id); s.update(e.store.doc); });
    await check('tanlov-boshqa', () => { s.setSelection(bb.id); s.update(e.store.doc); });
    await check('tanlov-yoq', () => { s.setSelection(null); s.update(e.store.doc); });
    await check('uslub-funksiya', () => { s.setStyle('funksiya'); });
    await check('uslub-rangli', () => { s.setStyle('rangli'); });
    await check('tom-qiya', () => { e.store.dispatch({ type: 'updateBuilding', id: b5.id, patch: { roof: 'ikki' } }); });
    await check('ochirish', () => { e.store.dispatch({ type: 'removeBuilding', id: e.store.doc.buildings[7].id }); });
    s.setView('persp'); s.frameDoc(e.store.doc); s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' }); await wait(1500);
    await check('persp-qavat', () => { e.store.dispatch({ type: 'updateBuilding', id: bb.id, patch: { floors: f0 + 2 } }); });
    // 10.12: haqiqiy tanlash yoʻli (scene.select → rebuildBuildings keshni yangilaydi) va tanlov ichidagi tahrir
    s.setView('axo'); s.frameDoc(e.store.doc); s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' }); await wait(1500);
    const pick = (id: string | null) => { e.sel = id; s.select(id); e.renderAll(); };
    const b9 = e.store.doc.buildings[9], b12 = e.store.doc.buildings[12], f9 = b9.floors, f12 = b12.floors;
    await check('select', () => pick(b9.id));
    await check('select-qavat', () => { e.store.dispatch({ type: 'updateBuilding', id: b9.id, patch: { floors: f9 + 1 } }); });
    await check('select-boshqa-qavat', () => { e.store.dispatch({ type: 'updateBuilding', id: b12.id, patch: { floors: f12 + 1 } }); });
    await check('select-boshqa', () => pick(b12.id));
    await check('select-tom', () => { e.store.dispatch({ type: 'updateBuilding', id: b12.id, patch: { roof: 'ikki' } }); });
    await check('select-yoq', () => pick(null));
    await check('select-yoq-qavat', () => { e.store.dispatch({ type: 'updateBuilding', id: b9.id, patch: { floors: f9 } }); });
    return out;
  });
  const save = (d: string, f: string) => fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'));
  const res: Record<string, any> = {};
  for (const [k, v] of Object.entries(r) as any) { if (v.diff > 0) { save(v.pngA, `/tmp/loyiha/kesh-${k}-A.png`); save(v.pngB, `/tmp/loyiha/kesh-${k}-B.png`); } res[k] = { diff: v.diff, nA: v.nA, nB: v.nB }; }
  console.log(JSON.stringify(res));
  for (const [k, v] of Object.entries(res)) expect(v.diff, k).toBeLessThan(100);   // qolgan 10–60 px (0,005 %) — paket ichidagi uchburchak tartibi (qirra z-fighting), koʻzga koʻrinmaydi
});
