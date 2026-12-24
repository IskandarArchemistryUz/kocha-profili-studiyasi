import { test, expect as kutish, type Page } from './fx';
import { readFileSync } from 'fs';

/* 24.12 (egasi: «master rejadagi binoni ushlab binokorga oʻtish va uni redaksiya qilib master rejaga qaytarish»; «master rejaga qaytargandan keyin ham aynan oʻsha seksiya
   boshqacha uslubda koʻrinsin u yerda ham») — Master reja va Binokor almashinuvi. Kartada tasdiqlangani: kompyuterda ochiq, telefon va planshetda «Binokorda ochish» hozircha yoʻq. */
test.describe.configure({ timeout: 180_000 });
const expect = kutish.configure({ timeout: 45_000 }), ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
declare const BINOKOR: { holat(): unknown; qabul(t: { S: unknown; matnlar: string[] }): void };
declare const BP: { nQ(S: unknown): number; apply(S: unknown, op: unknown): unknown };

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

for (const [nom, viewport] of [['telefon', { width: 390, height: 844 }], ['planshet', { width: 1180, height: 820 }]] as const) test.describe(nom, () => {
  test.use({ viewport, hasTouch: true, isMobile: true });
  test(`${nom}da «Binokorda ochish» hozircha yoʻq`, async ({ page }) => {
    const X = xatolar(page), id = await och(page), yoq = async () => { await page.waitForTimeout(600); expect(await page.getByText('Binokorda ochish').count()).toBe(0); expect(await page.locator('#oqXizmat, #iBinokor').count()).toBe(0); };
    await ushla(page, id, nom === 'planshet'); if (nom === 'planshet') await expect(page.locator('.oq-h b')).toHaveText('B-2'); await yoq();   // telefonda binoning bosib turish oynasi yoʻq
    if (nom === 'planshet') { await page.evaluate(id => { const m = (window as any).__mr; m.sel = id; m.scene.select(id); m.renderAll(); }, id); await expect(page.locator('#iBack')).toBeVisible(); await yoq(); } expect(X).toEqual([]);
  });
});
