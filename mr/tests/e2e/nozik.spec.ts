import { test, expect } from './fx';
import * as fs from 'node:fs';

/**
 * 22.12 (egasi: telefon va planshet prototipidagi oq Master reja chizmasi kompyuterda ham boʻlsin — «daraxtlar, yoʻllar, koʻchalar, binolar, konturlari juda nozik»):
 * «Nozik» uslubi — siyoh chizma; boshqa uslubga oʻtilganda va eksportda undan hech narsa qolmaydi.
 */
const FX = 'tests/fixtures/etalon/etalon-yt.archemistry.json';

/** sahnadagi chizma belgilari: siyoh mesh, tom raqamlari, bino WebGL chiziqlari, hudud varagʻi */
const holat = () => {
  const s = (window as any).__mr.scene, n = { siyoh: 0, raqam: 0, binoChiziq: 0, uslub: s.lookId, belgi: (document.querySelector('#scene') as HTMLElement).hasAttribute('data-fine'), yaqin: s.persp.near, bosh: 0 };
  /* shahar bosh rejasi qatlami (loyiha faylida bor): eng toʻyingan zona rangi, 0…1 */
  s.scene.traverse((o: any) => { const a = o.isMesh && o.parent?.name?.startsWith('ul:') && o.geometry.getAttribute('color'); if (a) n.bosh = Math.max(n.bosh, Math.max(a.getX(0), a.getY(0), a.getZ(0)) - Math.min(a.getX(0), a.getY(0), a.getZ(0))); });
  s.world.traverse((o: any) => { if (o.userData.fineInk) n.siyoh++; if (o.userData.fineNum) n.raqam++; let p = o; while (p && !p.userData.bOwner) p = p.parent; if (o.isLine && p) n.binoChiziq++; });
  return n;
};

test('Nozik: siyoh chizma va tomda qavat soni; Yengilga qaytganda iz qolmaydi; tunda Studiya', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.setInputFiles('#file', { name: 'etalon-yt.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await page.waitForFunction(() => (window as any).__mr?.scene?.world?.children?.some((o: any) => o.userData.bOwner), null, { timeout: 60_000 });
  await page.click('[data-step=hajm]');
  if (!(await page.locator('[data-style=nozik]').isVisible())) await page.click('#stylePop');
  await page.click('[data-style=yengil]'); const oldin = await page.evaluate(holat); expect(oldin.binoChiziq).toBeGreaterThan(0); expect(oldin.bosh).toBeGreaterThan(0.6);
  await page.click('[data-style=nozik]'); await expect(page.locator('[data-style=nozik]')).toHaveAttribute('aria-pressed', 'true');
  const n = await page.evaluate(holat);
  expect(n).toMatchObject({ uslub: 'nozik', belgi: true, raqam: 1, binoChiziq: 0 }); expect(n.siyoh).toBeGreaterThan(5);
  expect(n.bosh).toBeGreaterThan(0.05); expect(n.bosh).toBeLessThan(0.35);   // zona rangi bilinadi, lekin chizmani bosib ketmaydi
  // bino tanlansa: konturi koʻk siyoh, rangi koʻkimtir
  const tanlov = await page.evaluate(() => { const m = (window as any).__mr, id = m.store.doc.buildings.find((b: any) => !b.hall).id; m.select?.(id); const s = m.scene; if (s.selected !== id) { s.selected = id; s.update(m.store.doc); } let k = 0; s.world.traverse((o: any) => { if (o.userData.fineInk && o.renderOrder === 14) k++; }); return k; });
  expect(tanlov).toBeGreaterThan(0);
  // tungi mavzu — Studiya (Nozik kunduzgi chizma), kunduzga qaytsa — yana Nozik
  const look = () => page.evaluate(() => (window as any).__mr.scene.lookId);
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await expect.poll(look).toBe('studiya'); expect((await page.evaluate(holat)).siyoh).toBe(0);
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await expect.poll(look).toBe('nozik');
  if (!(await page.locator('[data-style=yengil]').isVisible())) await page.click('#stylePop');
  await page.click('[data-style=yengil]');
  expect(await page.evaluate(holat)).toMatchObject({ uslub: 'yengil', belgi: false, siyoh: 0, raqam: 0, yaqin: 0.5, bosh: oldin.bosh });
  expect(errs).toEqual([]);
});

test('Nozik: «Xonadonlar» qadamida hajmlar och ohangda va siyoh konturli; shu qadamda Yengilga oʻtilsa asl rangi va chizigʻi qaytadi', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.setInputFiles('#file', { name: 'etalon-yt.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await page.waitForFunction(() => (window as any).__mr?.scene?.world?.children?.some((o: any) => o.userData.bOwner), null, { timeout: 60_000 });
  await page.click('[data-step=kvartira]');
  /** hajmlar soni, eng toʻyingan rang (0…1), siyoh kontur va WebGL chizigʻi koʻrinishi */
  const hajm = () => page.evaluate(() => {
    const s = (window as any).__mr.scene, n = { hajm: 0, toq: 0, siyoh: 0, chiziq: 0 };
    s.scene.traverse((o: any) => { if (o.isLineSegments && o.visible && o.parent?.children.some((x: any) => x.userData.aptVol)) n.chiziq++; if (o.userData.fineInk && o.parent?.children.some((x: any) => x.userData.aptVol)) n.siyoh++;
      if (o.userData.aptVol) { n.hajm++; const a = o.geometry.getAttribute('color'); for (let i = 0; i < a.count; i += 3) n.toq = Math.max(n.toq, Math.max(a.getX(i), a.getY(i), a.getZ(i)) - Math.min(a.getX(i), a.getY(i), a.getZ(i))); } });
    return n;
  });
  await expect.poll(async () => (await hajm()).hajm, { timeout: 60_000 }).toBeGreaterThan(10);
  const a = await hajm(); expect(a).toMatchObject({ siyoh: 1, chiziq: 0 });
  await page.evaluate(() => (window as any).__mr.pickStyle('yengil')); const b = await hajm(); expect(b).toMatchObject({ hajm: a.hajm, siyoh: 0, chiziq: 1 }); expect(b.toq / a.toq).toBeGreaterThan(1.15);
  await page.evaluate(() => (window as any).__mr.pickStyle('nozik')); expect(await hajm()).toEqual(a);
  await page.click('[data-step=hajm]'); expect((await hajm()).siyoh).toBe(0);
  expect(errs).toEqual([]);
});

test('Nozik: GLB va OBJ fayllari Yengildagi bilan bir xil model — siyoh tasma va yassi tojlar chiqmaydi', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./'); await page.setInputFiles('#file', { name: 'etalon-yt.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await page.waitForFunction(() => (window as any).__mr?.scene?.world?.children?.some((o: any) => o.userData.bOwner), null, { timeout: 60_000 });
  await page.waitForFunction(() => (window as any).__mr.scene.bctx?.RB?.size > 0, null, { timeout: 60_000 });   // tom ustqurmalari keyinroq keladi — ikkala eksport ham ular bilan
  await page.click('[data-step=hajm]');
  const eks = (st: string) => page.evaluate(async s => { const m = (window as any).__mr; m.pickStyle(s); const o: string = await m.scene.exportOBJ(false), g: Blob = await m.scene.exportGLB(false); return { uch: (o.match(/^v /gm) ?? []).length, nom: (o.match(/^o .*/gm) ?? []).length, glb: g.size, uslub: m.scene.lookId }; }, st);
  const a = await eks('yengil'), b = await eks('nozik');
  expect(b.uslub).toBe('nozik');   // eksportdan keyin uslub oʻz joyida
  expect(Math.abs(b.uch - a.uch) / a.uch).toBeLessThan(0.01); expect(Math.abs(b.nom - a.nom) / a.nom).toBeLessThan(0.03); expect(Math.abs(b.glb - a.glb) / a.glb).toBeLessThan(0.08);
});

test('Nozik: tomdagi panel, yashil tom va terrasa chiziladi; «Fasad va tom» qadamida material, deraza va balkon shu chizmada koʻrinadi', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.setInputFiles('#file', { name: 'etalon-yt.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await page.waitForFunction(() => (window as any).__mr?.scene?.world?.children?.some((o: any) => o.userData.bOwner), null, { timeout: 60_000 });
  await page.click('[data-step=hajm]');
  await page.evaluate(() => { const m = (window as any).__mr; m.run(() => m.store.dispatch({ type: 'styleBuildings', ids: m.store.doc.buildings.map((b: any) => b.id), mat: 'gisht', bal: 'ochiq', roofUse: { pv: 0.4, green: 0.3, terr: 0.2, gt: 'ekstensiv' } })); });
  /** tom zonalari, geometrik fasad va gʻisht rangidagi (qizil ulushi koʻkdan ancha koʻp) devorlar soni */
  const holat2 = () => page.evaluate(() => {
    const s = (window as any).__mr.scene, z: Record<string, number> = { pv: 0, green: 0, terr: 0 }; let gisht = 0;
    s.world.traverse((o: any) => { if (o.userData.roofZone in z) z[o.userData.roofZone]++; if (!o.isMesh || o.userData.roofZone || o.userData.fineInk) return; let p = o; while (p && !p.userData.bOwner) p = p.parent; if (!p) return; for (const x of Array.isArray(o.material) ? o.material : [o.material]) if (x.color && x.color.r - x.color.b > 0.15) gisht++; });
    return { ...z, gisht, det: s.detailCount, uslub: s.lookId };
  });
  const a = await holat2(); expect(a.uslub).toBe('nozik'); expect(Math.min(a.pv, a.green, a.terr)).toBeGreaterThan(0); expect(a.gisht).toBe(0); expect(a.det).toBe(0);
  await page.click('[data-step=fasad]');
  await page.evaluate(() => { const s = (window as any).__mr.scene; let o: any = null; s.world.traverse((x: any) => { if (!o && x.isMesh && x.userData.bid) o = x; }); o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; s.frameView((b.min.x + b.max.x) / 2 + o.position.x, -((b.min.z + b.max.z) / 2 + o.position.z), 60); });   // bitta binoga yaqin
  await expect.poll(async () => (await holat2()).det, { timeout: 30_000 }).toBeGreaterThan(0);
  const b = await holat2(); expect(b.uslub).toBe('nozik'); expect(b.gisht).toBeGreaterThan(0);
  await page.click('[data-step=quyosh]');
  await expect.poll(async () => { const h = await holat2(); return [h.gisht, h.det, h.uslub]; }).toEqual([0, 0, 'nozik']);
  expect(errs).toEqual([]);
});
