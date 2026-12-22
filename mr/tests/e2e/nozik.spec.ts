import { test, expect } from './fx';
import * as fs from 'node:fs';

/**
 * 22.12 (egasi: telefon va planshet prototipidagi oq Master reja chizmasi kompyuterda ham boʻlsin — «daraxtlar, yoʻllar, koʻchalar, binolar, konturlari juda nozik»):
 * «Nozik» uslubi — siyoh chizma; boshqa uslubga oʻtilganda va eksportda undan hech narsa qolmaydi.
 */
const FX = 'tests/fixtures/etalon/etalon-yt.archemistry.json';

/** sahnadagi chizma belgilari: siyoh mesh, tom raqamlari, bino WebGL chiziqlari, hudud varagʻi */
const holat = () => {
  const s = (window as any).__mr.scene, n = { siyoh: 0, raqam: 0, binoChiziq: 0, uslub: s.lookId, belgi: (document.querySelector('#scene') as HTMLElement).hasAttribute('data-fine'), yaqin: s.persp.near };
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
  await page.click('[data-style=yengil]'); const oldin = await page.evaluate(holat); expect(oldin.binoChiziq).toBeGreaterThan(0);
  await page.click('[data-style=nozik]'); await expect(page.locator('[data-style=nozik]')).toHaveAttribute('aria-pressed', 'true');
  const n = await page.evaluate(holat);
  expect(n).toMatchObject({ uslub: 'nozik', belgi: true, raqam: 1, binoChiziq: 0 }); expect(n.siyoh).toBeGreaterThan(5);
  // bino tanlansa: konturi koʻk siyoh, rangi koʻkimtir
  const tanlov = await page.evaluate(() => { const m = (window as any).__mr, id = m.store.doc.buildings.find((b: any) => !b.hall).id; m.select?.(id); const s = m.scene; if (s.selected !== id) { s.selected = id; s.update(m.store.doc); } let k = 0; s.world.traverse((o: any) => { if (o.userData.fineInk && o.renderOrder === 14) k++; }); return k; });
  expect(tanlov).toBeGreaterThan(0);
  // tungi mavzu — Studiya (Nozik kunduzgi chizma), kunduzga qaytsa — yana Nozik
  const look = () => page.evaluate(() => (window as any).__mr.scene.lookId);
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await expect.poll(look).toBe('studiya'); expect((await page.evaluate(holat)).siyoh).toBe(0);
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await expect.poll(look).toBe('nozik');
  if (!(await page.locator('[data-style=yengil]').isVisible())) await page.click('#stylePop');
  await page.click('[data-style=yengil]');
  expect(await page.evaluate(holat)).toMatchObject({ uslub: 'yengil', belgi: false, siyoh: 0, raqam: 0, yaqin: 0.5 });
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
