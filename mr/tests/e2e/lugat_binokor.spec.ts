/* Yangi Binokor: ingliz va rus tilida hamma yozuv tarjima qilingan.
   Bu sinovlar uzoq (butun sahifani yurib chiqadi), shuning uchun alohida faylda: CI faylni nomi boʻyicha guruhga beradi,
   Binokorning hamma sinovi bir guruhga tushsa, guruh 60 daqiqalik chegaraga sigʻmaydi */
import { test } from './fx';
import { VAQT, baland, bino, expect, yangi } from './binokor_fx';

test.describe.configure({ timeout: VAQT });
declare const BINOKOR: { holat(): unknown; ekran(): { tab: string; bolim: string; sel: unknown }; buyruq(b: unknown): void; qabul(t: { S: unknown; matnlar: string[] }): void };
declare const BP: { nQ(S: unknown): number; apply(S: unknown, op: unknown): unknown };
declare const TIL: { til: string; yoqlar: Set<string> };

/* Fasad tizimi yozuvlari quyidagi umumiy sinovda chiqmaydi: tizim qoʻllangan, bir qismi oldinga chiqqan, bir qavati boshqa balandlikdagi
   bino. Faqat shu yozuvlar chiqadigan boʻlimlar ochiladi: hamma boʻlimni yurib chiqish CI da daqiqalab choʻziladi */
for (const til of ['en', 'ru']) test(`Fasad tizimi qoʻllangan binoda hamma yozuv tarjima qilingan: ${til}`, async ({ page }) => {
  await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, til);
  await yangi(page);
  await page.evaluate(() => { let S = BINOKOR.holat(); for (const op of [{ a: 'chiqiq', f: 'K', o: [1, 2], d: 1500 }, { a: 'balandlik', q: [3, 3], h: 3200 }]) S = BP.apply(S, op); BINOKOR.qabul({ S, matnlar: ['sinov'] }); });
  const fasad = async (tur: string) => { await page.click('.kor [data-v="3d"]'); await page.click('#bolimlar [data-v=fasad]'); await page.click(`#panel [data-amal=ich][data-v=${tur}]`); await page.locator('#panel .panja button').nth(1).click(); };
  const och = async (...L: string[]) => { for (const v of L) { await page.click(`#bolimlar [data-v=${v}]`); await page.waitForTimeout(120); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); } };
  await fasad('modul'); await och('deraza', 'balkon', 'bino', 'element');
  await page.click('#bolimlar [data-v=konstr]'); await page.click('#panel [data-amal=fasadTugun]'); for (const t of await page.locator('#oyna [data-amal=tugBet]').all()) await t.click(); await page.keyboard.press('Escape');
  await fasad('uslub'); await och('deraza', 'balkon', 'qoplama');
  expect(await page.evaluate(() => [...TIL.yoqlar].sort())).toEqual([]);
});

for (const til of ['en', 'ru']) test(`Qismli fasadli binoda hamma yozuv tarjima qilingan: ${til}`, async ({ page }) => {
  await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, til);
  await yangi(page); await baland(page);
  await page.click('#bolimlar [data-v=fasad]'); await page.click('#panel [data-amal=ich][data-v=uslub]'); await page.locator('#panel .panja.bitta .plitka').click();
  await expect(page.locator('#panel .qismlar button')).toHaveCount(3);
  for (const i of [0, 1, 2]) { await page.click(`#panel [data-amal=qismTanla][data-v="${i}"]`); for (const t of await page.locator('#panel [data-amal=tanoch]').all()) await t.click(); }
  for (const v of ['tom', 'deraza', 'balkon', 'vitrina', 'eshik', 'bino', 'hajm', 'qoplama', 'element', 'qavat1', 'konstr']) await page.click(`#bolimlar [data-v=${v}]`);
  for (const t of ['fasad', 'reja', 'kesim', 'varaq']) { await page.click(`.kor [data-v="${t}"]`); await page.waitForTimeout(600); }
  expect(await page.evaluate(() => [...TIL.yoqlar].sort())).toEqual([]);
});

/* Sahifadagi hamma yozuv lugʻatdan oʻtadi: tarjimasi topilmagan boʻlak qolsa, TIL.yoqlar da turadi */
for (const til of ['en', 'ru']) test(`Hamma yozuv tarjima qilingan: ${til}`, async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, til);
  await yangi(page); expect(await page.evaluate(() => TIL.til)).toBe(til);
  const bos = async (s: string) => { for (const e of await page.locator(s).elementHandles()) await e.evaluate(x => (x as HTMLElement).click()).catch(() => null); };
  for (const v of ['3d', 'reja', 'kesim']) { await page.click(`.kor [data-v="${v}"]`); await page.waitForTimeout(300);
    const L = await page.locator('#bolimlar button').evaluateAll(B => B.map(b => [(b as HTMLElement).dataset.v, (b as HTMLElement).dataset.ich || '']));
    for (const [b, ich] of L) { if ((await bino(page)).tab !== v) await page.click(`.kor [data-v="${v}"]`); await page.locator(`#bolimlar [data-v="${b}"]${ich ? `[data-ich="${ich}"]` : ''}`).first().click(); await page.waitForTimeout(120); await bos('#panel [data-amal=tanoch]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); } }
  await page.click('.kor [data-v=varaq]'); await expect(page.locator('#varaqQogoz .kutish')).toHaveCount(0, { timeout: 90_000 });
  await page.click('.kor [data-v="3d"]'); await page.click('[data-amal=katalog]'); await page.waitForTimeout(200); await page.click('.loy'); await page.keyboard.press('Escape'); await page.click('.um-btn');
  expect(await page.evaluate(() => [...TIL.yoqlar].sort())).toEqual([]);
});
