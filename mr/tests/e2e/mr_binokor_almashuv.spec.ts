import { test, expect as kutish, type Page } from './fx';
import { readFileSync } from 'fs';

/* 24.12 (egasi: «master rejadagi binoni ushlab binokorga oʻtish va uni redaksiya qilib master rejaga qaytarish»; «master rejaga qaytargandan keyin ham aynan oʻsha seksiya
   boshqacha uslubda koʻrinsin u yerda ham») — Master reja va Binokor almashinuvi. Kartada tasdiqlangani: kompyuterda ochiq, telefon va planshetda «Binokorda ochish» hozircha yoʻq. */
test.describe.configure({ timeout: 180_000 });
const expect = kutish.configure({ timeout: 45_000 }), ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
declare const BINOKOR: { holat(): unknown; qabul(t: { S: unknown; matnlar: string[] }): void };
declare const BP: { nQ(S: unknown): number; apply(S: unknown, op: unknown): unknown; bino(S: unknown): { xl: number; xr: number; yl: number; yh: number } };

const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
async function och(page: Page): Promise<string> {
  await page.goto('./'); await page.setInputFiles('#file', { name: 'e.archemistry.json', mimeType: 'application/json', buffer: readFileSync(ETALON) });
  await page.waitForFunction(() => (window as any).__mr?.last && (window as any).__mr.store.doc.buildings.length > 1, null, { timeout: 90_000 });
  return page.evaluate(() => (window as any).__mr.store.doc.buildings[1].id as string);
}
/** Binoni sahnada topib, bosib turish. oyna — uning oynasi ochilishi kutiladi */
async function ushla(page: Page, id: string, oyna = true): Promise<void> {
  const joy = () => page.evaluate(id => { const m = (window as any).__mr, bor = (x: number, y: number) => m.scene.pickBuildingHit(x, y)?.id === id && document.elementFromPoint(x, y) === m.scene.renderer.domElement;
    for (let y = 80; y < innerHeight - 90; y += 12) for (let x = 60; x < innerWidth - 40; x += 12) if (bor(x, y) && bor(x + 20, y + 20) && bor(x + 20, y) && bor(x, y + 20)) return [x + 10, y + 10]; return null; }, id);
  // ochilishdagi kamera harakati tugaguncha bino ekrandan chiqib ketishi mumkin: koʻringuncha qayta yaqinlashtiriladi
  await expect(async () => { await page.evaluate(id => { const m = (window as any).__mr; m.scene.frameBuilding(m.store.doc, id); }, id); await page.waitForTimeout(1200); expect(await joy()).not.toBeNull(); }).toPass({ timeout: 45_000 }); const n = (await joy())!;
  await page.mouse.move(n[0], n[1]); await page.mouse.down(); if (oyna) await expect(page.locator('.oq-k')).toBeVisible(); else await page.waitForTimeout(1200); await page.mouse.up();
}
const binosi = (page: Page, id: string) => page.evaluate(id => { const b = (window as any).__mr.store.doc.buildings.find((x: any) => x.id === id); return { qavat: b.floors as number, bk: !!b.bk }; }, id);
/** shu binoning Binokordagi aniq koʻrinishi sahnada nechta boʻlakdan iborat */
const aniq = (page: Page): Promise<number> => page.evaluate(() => { let n = 0; (window as any).__mr.scene.world.traverse((o: any) => { if (o.userData?.toliq) n++; }); return n; });

test('Bino bosib turiladi, Binokorda tahrirlanadi va Master rejaga oʻz fasadi, tomi va qavati bilan qaytadi', async ({ page }) => {
  const X = xatolar(page), id = await och(page), n0 = (await binosi(page, id)).qavat; await page.click('[data-view=axo]'); await page.waitForTimeout(900); await ushla(page, id);
  await expect(page.locator('.oq-u .oq-t button').first()).toHaveText('Binokorda ochish'); await page.click('#oqXizmat');
  await page.waitForURL(/binokor\.html\?p=s_/); const qaytar = page.locator('#blokB [data-amal=mrQaytar]'); await expect(qaytar).toHaveText('Master rejaga qaytarish');
  await expect.poll(() => page.evaluate(() => BP.nQ(BINOKOR.holat()))).toBe(n0);   // Binokorda oʻsha binoning oʻzi
  await page.evaluate(n => { let S = BINOKOR.holat(); for (const op of [{ a: 'fasadT', r: { modul: { tur: 'qovurga', p: { qadam: 700, kop: 1700 } }, forma: { tur: 'tolqin', p: { soni: 2, egilish: 45 } }, rang: { tur: 'oq' } } }, { a: 'tom', t: 'kapalak' }, { a: 'qavat', n }]) S = BP.apply(S, op); BINOKOR.qabul({ S, matnlar: ['Fasad', 'Tom', 'Qavat'] }); }, n0 + 2);
  await qaytar.click(); await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 90_000 });
  await expect.poll(() => binosi(page, id)).toEqual({ qavat: n0 + 2, bk: true });
  await expect(page.locator('.oq-k')).toContainText('Binokordan qaytdi'); await expect(page.locator('.oq-k')).toContainText(`qavat ${n0} → ${n0 + 2}`, { ignoreCase: true });
  await expect.poll(() => aniq(page), { timeout: 90_000 }).toBeGreaterThan(0);   // fasad boʻrtmasi va tomning oʻz shakli sahnada
  await expect(page.locator('[data-view=axo]')).toHaveAttribute('aria-pressed', 'true');   // qaytganda kamera oldingi joyida, tugmasi ham shuni koʻrsatadi
  // qaytish bitta amal: bekor qilinsa, bino avvalgi holiga keladi
  await page.click('#oqBekor'); await expect.poll(() => binosi(page, id)).toEqual({ qavat: n0, bk: false }); await expect.poll(() => aniq(page)).toBe(0); expect(X).toEqual([]);
});

/* 24.12 (egasi: «binokordagi rasm seksiyasi ancha tor, lekin master rejaga oʻtgandan keyin u juda uzun seksiya boʻlib qolyapti») — uch qismli minora oʻsha seksiyaning oʻz oʻlchamida yasaladi va qaytadi */
test('Seksiya Binokorda uch qismli minoraga aylanadi va Master rejaga oʻsha oʻlchamda qaytadi', async ({ page }) => {
  const X = xatolar(page); await och(page); const id = 'b_3f53a08d7e8e'; await page.click('[data-view=axo]'); await page.waitForTimeout(900); await ushla(page, id); await page.click('#oqXizmat'); await page.waitForURL(/binokor\.html\?p=s_/);
  const qaytar = page.locator('#blokB [data-amal=mrQaytar]'); await expect(qaytar).toBeVisible(); const olcham = () => page.evaluate(() => { const B = BP.bino(BINOKOR.holat()); return [B.xr - B.xl + 400, B.yh - B.yl + 400]; }), o = await olcham(); expect(o).toEqual([34500, 15000]);
  await page.evaluate(() => { let S = BINOKOR.holat(); for (const op of [{ a: 'qavat', n: 15 }, { a: 'chekin', t: 'uch' }, { a: 'fasadT', r: { uslub: 'karkas', qism: [{ t: 'ramka' }, { t: 'katak' }, { t: 'bukla' }] } }]) S = BP.apply(S, op); BINOKOR.qabul({ S, matnlar: ['minora'] }); }); expect(await olcham()).toEqual(o);
  await qaytar.click(); await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 90_000 }); await expect.poll(() => binosi(page, id)).toEqual({ qavat: 15, bk: true });
  expect(await page.evaluate(id => { const k = (window as any).__mr.store.doc.buildings.find((x: any) => x.id === id).bk; return [k.L, k.B]; }, id)).toEqual(o); await expect.poll(() => aniq(page), { timeout: 90_000 }).toBeGreaterThan(0); expect(X).toEqual([]);
});

/* 24.12 (egasi: «binokordan qaytgandan keyin unga qulfmi nimadir qoʻyib qoʻyish kerak, zamok oʻzgarib ketmasligi uchun») */
test('Qaytgan bino qulflangan: surilsa siljiydi, choʻzilmaydi; qulf ochilsa oʻzgaradi', async ({ page }) => {
  const X = xatolar(page); await och(page); const id = 'b_3f53a08d7e8e'; await page.click('[data-view=axo]'); await page.waitForTimeout(900); await ushla(page, id); await page.click('#oqXizmat'); await page.waitForURL(/binokor\.html\?p=s_/);
  const qaytar = page.locator('#blokB [data-amal=mrQaytar]'); await expect(qaytar).toBeVisible(); await page.evaluate(() => { const S = BP.apply(BINOKOR.holat(), { a: 'tom', t: 'kapalak' }); BINOKOR.qabul({ S, matnlar: ['Tom'] }); });
  await qaytar.click(); await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 90_000 }); await expect.poll(() => aniq(page), { timeout: 90_000 }).toBeGreaterThan(0); await page.keyboard.press('Escape');
  const n0 = (await binosi(page, id)).qavat, izi = () => page.evaluate(id => (window as any).__mr.store.doc.buildings.find((x: any) => x.id === id).footprint as number[][], id), eni = (r: number[][]) => Math.hypot((r[1][0] - r[0][0]) * 83000, (r[1][1] - r[0][1]) * 111132);
  await page.evaluate(id => { const m = (window as any).__mr; document.querySelector<HTMLElement>('[data-step=hajm]')?.click(); m.sel = id; m.scene.select(id); m.renderAll(); m.scene.frameBuilding(m.store.doc, id); }, id); await page.waitForTimeout(1500);
  const qulf = page.locator('#iLock'); await expect(qulf).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#dragHint')).toContainText('Bino qulflangan');
  await page.getByRole('button', { name: 'Qavat qoʻshish' }).first().click(); await expect(page.locator('.toast')).toContainText('Bino qulflangan'); expect((await binosi(page, id)).qavat).toBe(n0);
  // devoridan ushlab tortilsa, bino siljiydi: oʻlchami oʻsha-oʻsha, Binokordagi koʻrinishi joyida
  const r0 = await izi(), dev = await page.evaluate(id => { const m = (window as any).__mr; for (let y = 90; y < innerHeight - 120; y += 6) for (let x = 380; x < innerWidth - 60; x += 6) { const h = m.scene.pickBuildingHit(x, y); if (h?.id === id && h.wall && document.elementFromPoint(x, y) === m.scene.renderer.domElement) return [x, y]; } return null; }, id); expect(dev).not.toBeNull();
  await page.mouse.move(dev![0], dev![1]); await page.mouse.down(); await page.mouse.move(dev![0] + 70, dev![1] + 30, { steps: 6 }); await page.mouse.up();
  const r1 = await izi(); expect(r1).not.toEqual(r0); expect(eni(r1)).toBeCloseTo(eni(r0), 1); await expect.poll(() => aniq(page)).toBeGreaterThan(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/qulf.png` });
  await qulf.click(); await expect(qulf).toHaveAttribute('aria-pressed', 'false'); await page.getByRole('button', { name: 'Qavat qoʻshish' }).first().click(); await expect.poll(() => binosi(page, id)).toEqual({ qavat: n0 + 1, bk: true });
  await qulf.click(); await expect(qulf).toHaveAttribute('aria-pressed', 'true'); expect(X).toEqual([]);
});

for (const [nom, viewport] of [['telefon', { width: 390, height: 844 }], ['planshet', { width: 1180, height: 820 }]] as const) test.describe(nom, () => {
  test.use({ viewport, hasTouch: true, isMobile: true });
  test(`${nom}da «Binokorda ochish» hozircha yoʻq`, async ({ page }) => {
    const X = xatolar(page), id = await och(page), yoq = async () => { await page.waitForTimeout(600); expect(await page.getByText('Binokorda ochish').count()).toBe(0); expect(await page.locator('#oqXizmat, #iBinokor').count()).toBe(0); };
    await ushla(page, id, nom === 'planshet'); if (nom === 'planshet') await expect(page.locator('.oq-h b')).toHaveText('B-2'); await yoq();   // telefonda binoning bosib turish oynasi yoʻq
    if (nom === 'planshet') { await page.evaluate(id => { const m = (window as any).__mr; m.sel = id; m.scene.select(id); m.renderAll(); }, id); await expect(page.locator('#iBack')).toBeVisible(); await yoq(); } expect(X).toEqual([]);
  });
});
