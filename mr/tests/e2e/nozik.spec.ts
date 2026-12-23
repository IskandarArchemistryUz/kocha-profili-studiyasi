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

test('Nozik: pogʻonali, qiya kesilgan va siniq tomli binolar — davom etgan devor va chokda qalin chiziq yoʻq, qiya yuza toza va raqami oʻzida, yuqori devorda ham deraza', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.setInputFiles('#file', { name: 'etalon-yt.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await page.waitForFunction(() => (window as any).__mr?.scene?.world?.children?.some((o: any) => o.userData.bOwner), null, { timeout: 60_000 });
  await page.click('[data-step=hajm]'); expect((await page.evaluate(holat)).uslub).toBe('nozik');
  /** 3 va 4 — yonma-yon 8 qavatli seksiyalar (x 139…154, y 34,5…66,2…98); past tomoni — hovlidagi 3-devor (x = 139) */
  const pogona = [4, 5, 6, 7, 8].map((from, j) => ({ from, inset: 2.5, edge: 3, ...(j ? { chain: true } : {}) }));
  const qoy = (P: [number, object][]) => page.evaluate(P => { const m = (window as any).__mr, B = m.store.doc.buildings; m.run(() => { for (const [i, patch] of P) m.store.dispatch({ type: 'updateBuilding', id: B[i].id, patch: { ...patch, roof: 'tekis' } }); }); }, P);
  /** tepadan pastdagi qalin (tom cheti) chiziqlar uzunligi, m: tashqi devorda, seksiyalar chokida, pogʻonalar chetida; qiya yuzadagi raqamlar; tizma ostidagi derazalar */
  const olch = () => page.evaluate(() => {
    const m = (window as any).__mr, s = m.scene, D = m.store.doc.buildings, o = { devor: 0, chok: 0, pogona: 0, qiyaRaqam: 0, deraza: s.world.children.some((q: any) => q.userData.gableWin && q.userData.bOwner === D[6].id) };
    for (const i of [3, 4]) for (const q of s.world.children) if (q.userData.bOwner === D[i].id && q.userData.fineInk) {
      const p = q.geometry.getAttribute('position'), w = q.geometry.getAttribute('nzS'), top = Math.max(...Array.from({ length: p.count }, (_, k) => p.getY(k))), on = (v: number, a: number, b: number) => Math.abs(a - v) < 0.2 && Math.abs(b - v) < 0.2;
      for (let k = 0; k < p.count; k += 4) { if (w.getY(k) < 1 || Math.max(p.getY(k), p.getY(k + 2)) > top - 0.5) continue; const ax = p.getX(k), ay = -p.getZ(k), bx = p.getX(k + 2), by = -p.getZ(k + 2); o[on(154, ax, bx) ? 'devor' : on(66.2, ay, by) ? 'chok' : 'pogona'] += Math.hypot(bx - ax, by - ay); }
    }
    const R = s.world.children.find((q: any) => q.userData.fineNum).geometry, x = R.getAttribute('position'), n = R.getAttribute('nzN'); for (let k = 0; k < x.count; k += 8) if (n.getY(k) < 0.95 && x.getX(k) > 139 && x.getX(k) < 154 && -x.getZ(k) > 34.5 && -x.getZ(k) < 98) o.qiyaRaqam++;
    return o;
  });
  await qoy([[3, { tiers: pogona }], [4, { tiers: pogona }], [6, { slant: { lo: 5, edge: 0, mode: 'siniq' }, tiers: [] }]]);
  await expect.poll(async () => (await olch()).pogona, { timeout: 30_000 }).toBeGreaterThan(200);
  const a = await olch(); expect(a.devor).toBeLessThan(1); expect(a.chok).toBeLessThan(1); expect(a.qiyaRaqam).toBe(0); expect(a.deraza).toBe(true);
  const slant = { lo: 3, edge: 3, mode: 'qiya' }; await qoy([[3, { tiers: pogona, slant }], [4, { tiers: pogona, slant }]]);
  await expect.poll(async () => (await olch()).qiyaRaqam, { timeout: 30_000 }).toBe(2);
  const b = await olch(); expect(b.devor).toBeLessThan(1); expect(b.chok).toBeLessThan(1); expect(b.pogona).toBeLessThan(70);   // qoladigani — past devor tepasi, 2 × 31,7 m
  expect(errs).toEqual([]);
});

test('Nozik: tanlangan binoda kontur parapet tepasidan oʻtadi, tom panjarasi ingichka qoladi, nishabli tom qirralari ham koʻk', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.setInputFiles('#file', { name: 'etalon-yt.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await page.waitForFunction(() => (window as any).__mr?.scene?.world?.children?.some((o: any) => o.userData.bOwner), null, { timeout: 60_000 });
  await page.click('[data-step=hajm]'); expect((await page.evaluate(holat)).uslub).toBe('nozik');
  await page.evaluate(() => { const m = (window as any).__mr, B = m.store.doc.buildings; m.run(() => { m.store.dispatch({ type: 'updateBuilding', id: B[3].id, patch: { roof: 'tekis', parapet: 0.6, rail: { t: 'metall', h: 1.1 } } }); m.store.dispatch({ type: 'updateBuilding', id: B[4].id, patch: { roof: 'ikki' } }); }); });
  /** tanlangan binoning siyoh kesmalari: panjara ustunlari soni va eng qalin chizigʻi, qalin konturning tomdan balandligi, qiya qirralarning koʻk va qora uzunligi */
  const olch = (i: number) => page.evaluate(i => {
    const m = (window as any).__mr, s = m.scene, id = m.store.doc.buildings[i].id, o = { ustun: 0, en: 0, tepa: 0, kok: 0, qora: 0 }, tom = s.bctx.P3[i].top; if (s.selected !== id) s.select(id);
    for (const q of s.world.children) if (q.userData.bOwner === id && q.userData.fineInk) {
      const p = q.geometry.getAttribute('position'), w = q.geometry.getAttribute('nzS');
      for (let k = 0; k < p.count; k += 4) { if (w.getY(k) > 1) o.tepa = Math.max(o.tepa, p.getY(k) - tom); const h = Math.abs(p.getY(k) - p.getY(k + 2)), l = Math.hypot(p.getX(k) - p.getX(k + 2), p.getZ(k) - p.getZ(k + 2)); if (l < 0.05 && Math.abs(h - 1.1) < 0.02) { o.ustun++; o.en = Math.max(o.en, w.getY(k)); } else if (l > 1 && h > 1) o[q.renderOrder === 14 ? 'kok' : 'qora'] += Math.hypot(l, h); }
    }
    return o;
  }, i);
  await expect.poll(async () => (await olch(3)).ustun, { timeout: 30_000 }).toBeGreaterThan(20); const a = await olch(3); expect(a.en).toBeLessThan(0.6); expect(a.tepa).toBeCloseTo(0.6, 1);
  await expect.poll(async () => (await olch(4)).kok, { timeout: 30_000 }).toBeGreaterThan(20); expect((await olch(4)).qora).toBe(0);
  expect(errs).toEqual([]);
});

test('Nozik: mansarda va karnizli tomlar — qalin chiziq faqat karniz chetida, derazachalar ingichka, chok devor tepasida tugaydi; mansarda yonidagi tekis tomning cheti ochiq; «Fasad»da hamma oynalar bir rangda', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.setInputFiles('#file', { name: 'etalon-yt.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(FX) });
  await page.waitForFunction(() => (window as any).__mr?.scene?.world?.children?.some((o: any) => o.userData.bOwner), null, { timeout: 60_000 });
  await page.click('[data-step=hajm]'); expect((await page.evaluate(holat)).uslub).toBe('nozik');
  /* 3 va 4 — yonma-yon seksiyalar, umumiy devori y = 66,2; mansarda ichida 1 qavat, karnizi 0,8 m */
  const mansarda = (I: number[]) => page.evaluate(I => { const m = (window as any).__mr, B = m.store.doc.buildings; m.run(() => { for (const i of I) m.store.dispatch({ type: 'updateBuilding', id: B[i].id, patch: { roof: 'mansard', eave: 0.8, roofWin: 'dormer' } }); }); }, I);
  /** 4-binoning tomi tekisligicha: 3-binoga qaragan cheti (m) va shu yerdagi tik burchaklari — qoʻshnining devori bir qavat past */
  const chet = () => page.evaluate(() => {
    const m = (window as any).__mr, s = m.scene, id = m.store.doc.buildings[4].id, tepa = s.bctx.P3[4].top, o = { chet: 0, burchak: 0 };
    for (const q of s.world.children) if (q.userData.bOwner === id && q.userData.fineInk) { const p = q.geometry.getAttribute('position'), w = q.geometry.getAttribute('nzS');
      for (let k = 0; k < p.count; k += 4) { if (Math.abs(-p.getZ(k) - 66.2) > 0.2 || Math.abs(-p.getZ(k + 2) - 66.2) > 0.2 || Math.max(p.getY(k), p.getY(k + 2)) < tepa - 0.05) continue; const l = Math.abs(p.getX(k) - p.getX(k + 2)), h = Math.abs(p.getY(k) - p.getY(k + 2)); if (h < 0.05 && w.getY(k) > 1) o.chet += l; else if (l < 0.05 && Math.abs(h - s.bctx.fh) < 0.1) o.burchak++; } }
    return o;
  });
  expect((await chet()).chet).toBeLessThan(1); await mansarda([3]); await expect.poll(async () => (await chet()).chet, { timeout: 30_000 }).toBeGreaterThan(14); expect((await chet()).burchak).toBe(2);
  await mansarda([4]);
  /** 4-binoning qalin chiziqlari (m): karniz sathida, devor tepasida, boshqa joyda; ikki seksiya chokining devor tepasidan balandligi; derazachalar soni */
  const olch = () => page.evaluate(() => {
    const m = (window as any).__mr, s = m.scene, id = m.store.doc.buildings[4].id, tepa = s.bctx.P3[4].top - s.bctx.fh, o = { karniz: 0, devor: 0, boshqa: 0, chok: -99, dormer: 0 };
    for (const q of s.world.children) {
      const p = q.geometry?.getAttribute?.('position'), w = q.geometry?.getAttribute?.('nzS'); if (q.userData.bOwner === id && q.userData.roofWin && q.isMesh) o.dormer++;
      if (q.userData.joint) for (let k = 0; k < p.count; k++) if (Math.abs(-p.getZ(k) - 66.2) < 0.3 && p.getX(k) > 138 && p.getX(k) < 155) o.chok = Math.max(o.chok, p.getY(k) - tepa);
      if (q.userData.bOwner === id && q.userData.fineInk) for (let k = 0; k < p.count; k += 4) if (w.getY(k) >= 1) { const a = p.getY(k), b = p.getY(k + 2), l = Math.hypot(p.getX(k) - p.getX(k + 2), a - b, p.getZ(k) - p.getZ(k + 2)); o[Math.abs(a - b) < 0.05 && Math.abs(a - tepa) < 0.05 ? 'devor' : Math.abs(a - b) < 0.05 && a < tepa && a > tepa - 3 ? 'karniz' : 'boshqa'] += l; }
    }
    return o;
  });
  await expect.poll(async () => (await olch()).karniz, { timeout: 30_000 }).toBeGreaterThan(60);
  const a = await olch(); expect(a.devor).toBeLessThan(1); expect(a.chok).toBeGreaterThan(-0.1); expect(a.chok).toBeLessThan(0.1); expect(a.boshqa).toBeLessThan(30);   // qoladigani — faqat tizma
  /** derazali devorlar: hammasi va shisha rangidagilari */
  const oyna = () => page.evaluate(() => { const o = { devor: 0, shisha: 0 }; for (const q of (window as any).__mr.scene.world.children) if (q.isMesh && q.userData.bOwner && q.geometry.getAttribute('nzW')) { const x = Array.isArray(q.material) ? q.material[1] : q.material; o.devor++; if (x.defines && 'NZ_GLASS' in x.defines) o.shisha++; } return o; });
  await page.click('[data-step=fasad]'); await expect.poll(async () => { const o = await oyna(); return o.devor > 5 && o.devor === o.shisha; }, { timeout: 30_000 }).toBe(true);
  await expect.poll(async () => (await olch()).dormer, { timeout: 30_000 }).toBeGreaterThan(0); expect((await olch()).boshqa).toBeLessThan(30);   // derazachalar shu qadamda chiqadi — qalin chiziqsiz
  /** yaqindan (geometrik fasad): devor tepasidagi tasma — tepadan 0,25 m pastgacha va devordan 5–20 sm tashqarida turgan nuqtalar */
  const tasma = (i: number) => page.evaluate(i => {
    const m = (window as any).__mr, s = m.scene, b = m.store.doc.buildings[i], R = s.bctx.P3[i].ring as [number, number][], tepa = s.bctx.P3[i].top - (b.roof === 'mansard' ? s.bctx.fh : 0), o = { fasad: 0, tepada: 0 };
    const uzoq = (x: number, y: number) => Math.min(...R.map(([ax, ay], k) => { const [bx, by] = R[(k + 1) % R.length], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); }));
    for (const q of s.world.children) if (q.isMesh && q.userData.bid === b.id && !q.userData.roofWin) { const p = q.geometry.getAttribute('position'); o.fasad++; for (let k = 0; k < p.count; k++) if (p.getY(k) > tepa - 0.26 && p.getY(k) < tepa + 0.01) { const d = uzoq(p.getX(k), -p.getZ(k)); if (d > 0.05 && d < 0.2) o.tepada++; } }
    return o;
  }, i);
  await page.evaluate(() => { const s = (window as any).__mr.scene, R = s.bctx.P3[4].ring as [number, number][]; s.frameView(R.reduce((a, p) => a + p[0], 0) / R.length, R.reduce((a, p) => a + p[1], 0) / R.length, 60); });
  await expect.poll(async () => Math.min((await tasma(4)).fasad, (await tasma(5)).fasad), { timeout: 30_000 }).toBeGreaterThan(2);
  expect((await tasma(4)).tepada).toBe(0); expect((await tasma(5)).tepada).toBeGreaterThan(0);   // 5 — tekis tomli qoʻshni: tasma joyida
  expect(errs).toEqual([]);
});
