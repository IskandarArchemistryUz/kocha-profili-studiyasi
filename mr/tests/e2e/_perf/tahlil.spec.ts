import { test } from '../fx';
import * as fs from 'fs';
// oʻlchov speci (CI da ishlamaydi): MR_PERF=1 va /tmp/loyiha/loyiha.json (egasi loyihasi) kerak
test.skip(!process.env.MR_PERF, 'oʻlchov speci — MR_PERF=1 bilan ishga tushiriladi');
// 10.12: qolgan yuk tahlili — tanlov, tanlovdan keyingi tahrir, surish, qadam almashish, uchburchaklar taqsimoti, xotira
test('tahlil: qolgan yuk', async ({ page, context }) => {
  test.setTimeout(900_000);
  const base = process.env.MR_PERF_URL ?? './';
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org|shaffofqurilish|tile\.openstreetmap|overpass|interpreter/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  const tLoad0 = Date.now();
  await page.goto(base); await page.waitForSelector('#openFile');
  const tOpen0 = Date.now();
  await page.locator('input[type=file]').first().setInputFiles('/tmp/loyiha/loyiha.json');
  await page.waitForFunction(() => location.hash.startsWith('#/p/') && (window as any).__mr?.store?.doc?.buildings?.length > 0, null, { timeout: 120_000 });
  const tOpen1 = Date.now();
  await page.waitForTimeout(8000);
  const cdp = await context.newCDPSession(page);
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(300); await cdp.send('HeapProfiler.collectGarbage'); return Math.round(await page.evaluate(() => (performance as any).memory.usedJSHeapSize) / 1e6); };
  const out: any = { open: { appMs: tOpen0 - tLoad0, fileMs: tOpen1 - tOpen0 }, heap: { yuklangach: await heap() } };
  out.main = await page.evaluate(async () => {
    const e = (window as any).__mr, s = e.scene, R = s.renderer;
    const wait = (ms: number) => new Promise(f => setTimeout(f, ms));
    const raf = () => new Promise(f => requestAnimationFrame(() => f(0)));
    let cur: any = null;
    const wrap = (o: any, n: string) => { const f = o[n]; if (typeof f !== 'function') return; o[n] = function (...a: any[]) { const t = performance.now(); try { return f.apply(this, a); } finally { if (cur) (cur[n] ??= []).push(Math.round(performance.now() - t)); } }; };
    for (const m of ['update', 'refreshYards', 'rebuildBuildings', 'select', 'setRoofBoxes']) wrap(s, m);
    const f1 = s.buildOne; s.buildOne = function (...a: any[]) { if (cur) cur.binoQurildi = (cur.binoQurildi ?? 0) + 1; return f1.apply(this, a); };
    const r0 = R.render.bind(R); R.render = (...a: any[]) => { const t = performance.now(); r0(...a); if (cur) (cur.kadr ??= []).push([Math.round(performance.now() - t), R.info.render.calls]); };
    for (const m of ['renderPanel', 'renderAll', 'recompute', 'renderKpi']) wrap(e, m);
    let lt = 0; try { new PerformanceObserver(l => { for (const x of l.getEntries()) lt += x.duration; }).observe({ entryTypes: ['longtask'] }); } catch { /* */ }
    const log: any[] = [];
    const step = async (name: string, act: () => void, ms = 3000) => { cur = { name }; lt = 0; const t = performance.now(); act(); cur.sinxron = Math.round(performance.now() - t); await wait(ms); cur.uzunVazifa = Math.round(lt); log.push(cur); cur = null; };
    s.setView('axo'); s.frameDoc(e.store.doc); s.ctl.update(); s.ctl.dispatchEvent({ type: 'change' }); await wait(2500);
    // ---- sahna tarkibi: uchburchaklar toifalar boʻyicha
    const cats: Record<string, { obj: number; tri: number; chiziq: number }> = {};
    const add = (c: string, tri: number, ln: number) => { const x = (cats[c] ??= { obj: 0, tri: 0, chiziq: 0 }); x.obj++; x.tri += tri; x.chiziq += ln; };
    const catOf = (o: any, root: any): string => {
      if (o.userData.tree || root.userData.tree || root.userData.streetTrees || root.userData.existTrees) return 'Daraxtlar';
      if (root.userData.bOwner) {
        if (o.isLine || o.isLineSegments) return 'Bino chiziqlari (qirra, qavat)';
        const m = o.material; if (!Array.isArray(m) && m?.userData?.cache) return 'Fasad detallari (deraza, rom, balkon)';
        if (o.userData.roofBox) return 'Tom ustqurmalari'; if (o.userData.roofZone) return 'Tom zonalari';
        if (Array.isArray(m)) return 'Bino hajmi (devor + tom)';
        return 'Bino boshqa (tom, parapet, balkon, soyabon)';
      }
      if (root.userData.yardOrder != null || root.userData.playKit || root.userData.fence || root.userData.fireLane || root.userData.entries || root.userData.canopy || root.userData.sport || root.userData.ramp) return 'Hovlilar';
      if (root.userData.block != null || root.userData.parcelLine || root.userData.siteLine) return 'Dahalar va chegaralar';
      if (root.userData.part || root.userData.redLine || root.userData.fireCross) return 'Koʻchalar';
      return o.isLine || o.isLineSegments ? 'Boshqa chiziqlar' : 'Boshqa';
    };
    for (const root of s.world.children) root.traverse((o: any) => {
      if (!o.visible || !o.geometry) return; const g = o.geometry, n = g.index ? g.index.count : g.attributes.position?.count ?? 0;
      if (o.isMesh) add(catOf(o, root), Math.round(n / 3) * (o.isInstancedMesh ? o.count : 1), 0);
      else if (o.isLine || o.isLineSegments) add(catOf(o, root), 0, o.isLineSegments ? n / 2 : Math.max(0, n - 1));
    });
    const info = (batch: boolean) => { s.batch.enabled = batch; if (batch) s.batch.flush(); const undo = s.batch.begin(); r0(s.scene, s.rcam()); undo(); const i = R.info.render; return { calls: i.calls, tri: i.triangles, lines: i.lines }; };
    const tarkib = { toifalar: cats, paketsiz: info(false), paketli: info(true), obyekt: s.world.children.length, bino: e.store.doc.buildings.length, lod: s.detIds.size, paketlar: s.batch.stats };
    // ---- tanlov va tahrir
    const B = e.store.doc.buildings, b6 = B[6];
    await step('qavat +1 (tanlovsiz)', () => e.store.dispatch({ type: 'updateBuilding', id: B[0].id, patch: { floors: B[0].floors + 1 } }), 5000);
    await step('qavat qaytdi (tanlovsiz)', () => e.store.dispatch({ type: 'updateBuilding', id: B[0].id, patch: { floors: B[0].floors } }), 5000);
    await step('bino tanlash', () => { e.sel = b6.id; s.select(b6.id); e.renderAll(); });
    await step('tanlovdan keyin qavat +1', () => e.store.dispatch({ type: 'updateBuilding', id: b6.id, patch: { floors: b6.floors + 1 } }), 5000);
    await step('yana qavat (qaytdi)', () => e.store.dispatch({ type: 'updateBuilding', id: b6.id, patch: { floors: b6.floors } }), 5000);
    await step('boshqa binoni tanlash', () => { e.sel = B[9].id; s.select(B[9].id); e.renderAll(); });
    // ---- surish: 14 kadr, har kadrda izi oʻzgaradi (asl muharrirdagi kabi rAF da dispatch, bitta bekor-qilish kaliti)
    const b9 = e.store.doc.buildings[9], fp0 = b9.footprint; const drag: any[] = [];
    for (let i = 1; i <= 14; i++) {
      await raf(); cur = { i }; const t = performance.now();
      e.store.dispatch({ type: 'updateBuilding', id: b9.id, patch: { footprint: fp0.map((p: number[]) => [p[0] + i * 0.000004, p[1]]) } }, 'drag-tahlil');
      cur.sinxron = Math.round(performance.now() - t); await raf(); await raf(); cur.kadrgacha = Math.round(performance.now() - t); drag.push(cur); cur = null;
    }
    await step('surish tugadi (qaytarildi)', () => e.store.dispatch({ type: 'updateBuilding', id: b9.id, patch: { footprint: fp0 } }, 'drag-tahlil'), 5000);
    await step('tanlovni olib tashlash', () => { e.sel = null; s.select(null); e.renderAll(); });
    // ---- qadam almashish
    const steps: any[] = [];
    for (const id of ['parsel', 'yashil', 'hajm', 'quyosh', 'fasad', 'kvartira', 'xizmat', 'muhandis', 'iqtisod', 'tekshiruv', 'eksport', 'hajm', 'iqtisod', 'parsel', 'hajm']) {
      const btn = document.querySelector(`[data-step="${id}"]`) as HTMLElement | null; if (!btn) { steps.push({ id, yoq: true }); continue; }
      cur = { id }; lt = 0; const t = performance.now(); btn.click(); cur.sinxron = Math.round(performance.now() - t); await raf(); await raf(); cur.kadrgacha = Math.round(performance.now() - t); await wait(3500); cur.uzunVazifa = Math.round(lt); cur.joriy = e.step?.id; steps.push(cur); cur = null;
    }
    return { tarkib, log, drag, steps };
  });
  out.heap.tahrirlardanKeyin = await heap();
  // 20 ta tahrir — xotira oʻsadimi
  await page.evaluate(async () => { const e = (window as any).__mr, B = e.store.doc.buildings; for (let i = 0; i < 20; i++) { const b = e.store.doc.buildings[i % 5]; e.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: b.floors + (i % 2 ? -1 : 1) } }); await new Promise(f => setTimeout(f, 700)); } void B; });
  await page.waitForTimeout(3000);
  out.heap.yana20Tahrir = await heap();
  out.heap.gpu = await page.evaluate(() => { const i = (window as any).__mr.scene.renderer.info.memory; return { geometries: i.geometries, textures: i.textures }; });
  fs.writeFileSync('/tmp/loyiha/tahlil.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
});
