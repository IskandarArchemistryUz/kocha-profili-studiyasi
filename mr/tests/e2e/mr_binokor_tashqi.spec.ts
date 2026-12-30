import { test, expect as kutish, type Page } from './fx';
import { readFileSync } from 'fs';

/* 30.12 (egasi: «Bino tashqi devorini ham shu shakllarda chizsa bo'ladimi») — tashqi devori egilgan bino Master rejaga oʻsha shaklda qaytadi va yana ochiladi */
test.describe.configure({ timeout: 180_000 });
const expect = kutish.configure({ timeout: 45_000 }), ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
declare const BINOKOR: { holat(): unknown; qabul(t: { S: unknown; matnlar: string[] }): void };
declare const TSD: { shakl(S: unknown): { t: string; h: Record<string, number> } | null };
declare const BP: { apply(S: unknown, op: unknown): unknown };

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

const izi = (page: Page, id: string) => page.evaluate(id => (window as any).__mr.store.doc.buildings.find((x: any) => x.id === id).footprint as number[][], id);
const shakli = (page: Page) => page.evaluate(() => TSD.shakl(BINOKOR.holat())?.t ?? null);
async function otish(page: Page, id: string): Promise<void> { await ushla(page, id); await page.click('#oqXizmat'); await page.waitForURL(/binokor\.html\?p=s_/); await expect(page.locator('#blokB [data-amal=mrQaytar]')).toBeVisible(); }
async function qaytish(page: Page): Promise<void> { await page.locator('#blokB [data-amal=mrQaytar]').click(); await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 90_000 }); }
const amal = (page: Page, op: unknown) => page.evaluate(op => BINOKOR.qabul({ S: BP.apply(BINOKOR.holat(), op), matnlar: ['Tashqi devor'] }), op);

test('oval qilingan bino Master rejaga oval boʻlib qaytadi, yana ochiladi va toʻgʻrilanadi', async ({ page }) => {
  const X = xatolar(page), S = process.env.SHOTS; await och(page); const id = await page.evaluate(() => (window as any).__mr.store.doc.buildings[10].id as string), r0 = await izi(page, id); expect(r0.length).toBe(4);
  await page.click('[data-view=axo]'); await page.waitForTimeout(900); await otish(page, id); await amal(page, { a: 'tashqi', t: 'oval' }); expect(await shakli(page)).toBe('oval'); if (S) { await page.waitForTimeout(6000); await page.screenshot({ path: `${S}/t-binokor.png` }); }
  await qaytish(page); await expect.poll(async () => (await binosi(page, id)).bk).toBe(true); expect((await izi(page, id)).length).toBeGreaterThan(20); await expect.poll(() => aniq(page), { timeout: 90_000 }).toBeGreaterThan(0); if (S) { await page.waitForTimeout(3000); await page.screenshot({ path: `${S}/t-qaytdi.png` }); }
  await page.locator('#oqYop').click(); await otish(page, id); expect(await shakli(page)).toBe('oval'); await amal(page, { a: 'tashqi', t: 'togri' }); await qaytish(page); await expect.poll(async () => (await izi(page, id)).length).toBe(4); expect(X).toEqual([]);
});

test('qatordagi seksiyaning koʻcha tomoni egiladi, qoʻshnisi tegib turgan yoni joyida qoladi', async ({ page }) => {
  const X = xatolar(page), S = process.env.SHOTS; await och(page); const id = await page.evaluate(() => (window as any).__mr.store.doc.buildings[1].id as string); await page.click('[data-view=axo]'); await page.waitForTimeout(900); await otish(page, id);
  await amal(page, { a: 'tashqi', f: 'K', h: 2500 }); expect(await shakli(page)).toBe('yoy'); await qaytish(page); await expect.poll(async () => (await binosi(page, id)).bk).toBe(true); expect((await izi(page, id)).length).toBeGreaterThan(8); await expect.poll(() => aniq(page), { timeout: 90_000 }).toBeGreaterThan(0);
  if (S) { await page.waitForTimeout(3000); await page.screenshot({ path: `${S}/t-yoy.png` }); } await page.click('#oqBekor'); await expect.poll(async () => (await binosi(page, id)).bk).toBe(false); expect(X).toEqual([]);
});
