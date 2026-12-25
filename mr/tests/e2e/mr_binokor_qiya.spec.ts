import { test, expect as kutish, type Page } from './fx';
import { readFileSync } from 'fs';

/* 25.12 (egasi: «Toʻgʻri burchakli binolarda ishlaydi. Qiyshiq, boshqa qiyin formalarda Binokorda ishlamaydimi?») — yon uchi qiya kesilgan seksiya Binokorga oʻtadi va oʻsha shaklda qaytadi */
test.describe.configure({ timeout: 180_000 });
const expect = kutish.configure({ timeout: 45_000 }), ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
declare const BINOKOR: { holat(): unknown; qabul(t: { S: unknown; matnlar: string[] }): void };
declare const QSH: { kesiklar(S: unknown): { O: { x: number } } };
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

test('yon uchi qiya kesilgan seksiya Binokorda ochiladi, yangi fasad va tom oladi, oʻsha shaklda qaytadi', async ({ page }) => {
  const X = xatolar(page); await och(page); const id = await page.evaluate(() => (window as any).__mr.store.doc.buildings[31].id as string), izi = () => page.evaluate(id => (window as any).__mr.store.doc.buildings.find((x: any) => x.id === id).footprint as number[][], id), r0 = await izi(), S = process.env.SHOTS; expect(r0.length).toBeGreaterThan(4);
  await page.click('[data-view=axo]'); await page.waitForTimeout(900); await ushla(page, id); await page.click('#oqXizmat'); await page.waitForURL(/binokor\.html\?p=s_/); const qaytar = page.locator('#blokB [data-amal=mrQaytar]'); await expect(qaytar).toBeVisible();
  expect(await page.evaluate(() => Object.keys((BINOKOR.holat() as any).fas).sort().join(''))).toBe('CHKOR');   // toʻrt yon va qiya devor
  await page.evaluate(() => { let S = BINOKOR.holat(); for (const op of [{ a: 'fasadT', r: { modul: { tur: 'qovurga', p: { qadam: 700, kop: 1700 } }, rang: { tur: 'oq' } } }, { a: 'tom', t: 'tort' }]) S = BP.apply(S, op); BINOKOR.qabul({ S, matnlar: ['Fasad', 'Tom'] }); });
  if (S) { await page.waitForTimeout(6000); await page.screenshot({ path: `${S}/q-binokor.png` }); }
  await qaytar.click(); await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 90_000 }); await expect.poll(async () => (await binosi(page, id)).bk).toBe(true); expect(await izi()).toEqual(r0);
  await expect.poll(() => aniq(page), { timeout: 90_000 }).toBeGreaterThan(0); if (S) { await page.waitForTimeout(3000); await page.screenshot({ path: `${S}/q-qaytdi.png` }); }
  await page.click('#oqBekor'); await expect.poll(async () => (await binosi(page, id)).bk).toBe(false); expect(X).toEqual([]);
});

test('«Reja»da uchi qiya kesiladi, oʻlchami yoziladi va yana toʻgʻrilanadi', async ({ page }) => {
  const X = xatolar(page), fas = () => page.evaluate(() => Object.keys((BINOKOR.holat() as any).fas).sort().join('')); await page.goto('./binokor.html'); await page.getByRole('button', { name: 'Yangi loyiha' }).click(); await page.waitForFunction(() => { try { return !!BINOKOR.holat(); } catch { return false; } }); await expect.poll(fas).toBe('CHKO');
  const chizma = page.locator('.panja.chizma button', { hasText: 'Uchi qiya' }); await expect(chizma).toBeVisible(); await chizma.click(); await expect.poll(fas).toBe('CHKOQ');
  const chap = page.locator('.uchi', { hasText: 'Chap uchi' }); await chap.getByRole('button', { name: 'Hovlidan' }).click(); await expect.poll(fas).toBe('CHKOQR'); const eni = page.locator('.uchi', { hasText: 'Oʻng uchi' }).getByRole('textbox', { name: 'Kesik uzunligi, m' }); await eni.fill('5,5'); await eni.press('Enter');
  await expect.poll(() => page.evaluate(() => Math.round(QSH.kesiklar(BINOKOR.holat()).O.x))).toBe(5500);
  await page.keyboard.press('Escape'); await page.locator('.panja.chizma button', { hasText: 'Toʻrtburchak' }).click(); await expect.poll(fas).toBe('CHKO'); expect(X).toEqual([]);
});
