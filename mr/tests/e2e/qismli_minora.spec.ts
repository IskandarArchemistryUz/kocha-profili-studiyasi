/* 24.12 (egasi: «mana bu referensdagi binoni toʻligʻicha planlari bilan hammasini yasasa boʻladigan qilish kerak. Yaʼni binokorda bu narsani qila olishimiz kerak»;
   buyruq satridagi rasmi: «binoni modern uslubida yasa» → «topilmadi»). Qabul testi: tayyor uch qismli minora bitta bosishda ochiladi, uni oddiy binodan qoʻlda ham yasasa boʻladi,
   har qismning oʻz rejasi bor, uslub esa oddiy gapda aytiladi. Master rejaga oʻsha oʻlchamda qaytishi — mr_binokor_almashuv.spec.ts da. */
import { test, expect as kutish, type Page } from './fx';

test.describe.configure({ timeout: 180_000 });   // GitHub da 3D ni protsessor chizadi
const expect = kutish.configure({ timeout: 30_000 });

interface Qism { uslub?: string; qism?: ({ t: string } | null)[] }
interface Bino { qism?: number[]; uf?: Qism; tom?: { t: string }; M: { el: { cat: string; level: string }[] } }
declare const BINOKOR: { holat(): Bino | null; ekran(): { tab: string; bolim: string; sel: { t: string; f?: string; q?: number } | null } };
declare const BP: { nQ(S: Bino): number; bino(S: Bino): { xl: number; xr: number }; qismlar(S: Bino): [number, number][] };
declare const QM: { modelQ(S: Bino, q: number): Bino };
declare const CK: { chuq(S: Bino, q: number): Record<'K' | 'H' | 'O' | 'C', number> };

const xatolar = (page: Page) => { const L: string[] = []; page.on('pageerror', e => L.push(String(e.message))); return L; };
const holat = (page: Page) => page.evaluate(() => { const S = BINOKOR.holat()!; return { qavat: BP.nQ(S), qismlar: BP.qismlar(S), fasad: S.uf?.uslub ?? (S.uf ? 'bor' : null), turlari: S.uf?.qism?.map(k => k?.t) ?? null, tom: S.tom?.t ?? null, ...BINOKOR.ekran() }; });
/** har qism tipik rejasidagi devorlar soni: qismlar bir-biridan mustaqilmi */
const devorlar = (page: Page) => page.evaluate(() => { const S = BINOKOR.holat()!; return BP.qismlar(S).map(([a]) => QM.modelQ(S, Math.max(2, a)).M.el.filter(e => e.cat === 'wall' && e.level === 'L2').length); });
/** rejadagi oʻq doiralari: nomi → ekrandagi oʻrni */
const oqlar = (page: Page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#reja .oqd')].map(g => { const c = g.querySelector('circle')!.getBoundingClientRect(); return [g.querySelector('text')!.textContent!.trim(), { x: c.left + c.width / 2, y: c.top + c.height / 2 }] as const; })));
async function ochil(page: Page, tugma: '#bkpNew' | '#bkpNamuna' | '#bkpMinora'): Promise<void> {
  await page.goto('./binokor.html'); await page.click(tugma); await page.waitForURL(/binokor\.html\?p=s_[a-z0-9]+/); await page.waitForFunction(() => typeof BINOKOR !== 'undefined' && !!BINOKOR.holat()); await expect(page.locator('#ish')).toBeVisible();
}
/** rejada koʻrsatiladigan qavat: tepadagi roʻyxatdan tanlanadi */
async function qavatga(page: Page, q: number): Promise<string> { await page.click('#koz [data-amal=kozoch]'); const t = page.locator(`#koz button[data-amal=koz][data-v="${q}"]`); await expect(t).toBeVisible(); const nom = await t.innerText(); await t.click(); await page.waitForTimeout(500); return nom; }

test('«Uch qismli minora» roʻyxatda bitta bosishda ochiladi: 15 qavat, uch xil fasad, toʻrt xil reja, kamchiliksiz', async ({ page }) => {
  const X = xatolar(page); await ochil(page, '#bkpMinora');
  expect(await holat(page)).toMatchObject({ qavat: 15, qismlar: [[1, 4], [5, 9], [10, 15]], fasad: 'karkas', turlari: ['ramka', 'katak', 'bukla'], tab: '3d' }); await expect(page.locator('#uch')).toBeVisible(); await expect(page.locator('#ogohB')).toContainText('0');
  await page.click('[data-amal=tab][data-v=reja]'); const nomlar: string[] = [], eni: number[] = [];
  for (const q of [1, 2, 5, 10]) { nomlar.push(await qavatga(page, q)); eni.push(await page.evaluate(q => { const S = BINOKOR.holat()!, B = BP.bino(S), D = CK.chuq(S, q); return Math.round((B.xr - B.xl - D.C - D.O) / 100) / 10; }, q)); await expect(page.locator('#reja svg, svg#reja').first()).toBeVisible(); }
  expect(nomlar.map(n => n.trim())).toEqual(['1-qavat', '2–4-qavatlar', '5–9-qavatlar', '10–15-qavatlar']);
  expect(eni[0]).toBe(eni[1]); expect(eni[2]).toBeLessThan(eni[1] - 8); expect(eni[3]).toBeGreaterThan(eni[2] + 1);   // pastki qism chapga choʻzilgan, tepasi ikki yonga 0,8 m osilib chiqadi
  // osilib chiqqan qismning eng chetki oynasi ham bosib tanlanadi
  await page.click('[data-amal=tab][data-v=fasad]'); await page.waitForTimeout(1500); const k = (await page.locator('#uch').boundingBox())!, tanlangan = () => page.evaluate(() => BINOKOR.ekran().sel);
  await expect(async () => { for (let x = k.x + k.width * .78; x > k.x + k.width / 2; x -= 14) { await page.mouse.click(x, k.y + k.height * .3); const s = await tanlangan(); if (s?.t === 'katak') { expect(s.q).toBeGreaterThanOrEqual(10); return; } } throw new Error('oyna tanlanmadi'); }).toPass({ timeout: 40_000 });
  await expect(page.locator('#panel')).toBeVisible(); await page.keyboard.press('Escape');
  for (const v of ['kesim', 'varaq', '3d']) { await page.click(`[data-amal=tab][data-v="${v}"]`); await expect.poll(async () => (await holat(page)).tab).toBe(v); await page.waitForTimeout(400); }
  expect(X).toEqual([]);
});

test('Uch qismli bino qoʻlda ham yasaladi: 15 qavat, «Uch qismli», «Qismli fasad», oʻrta qismning oʻz rejasi', async ({ page }) => {
  const X = xatolar(page), bolim = async (v: string) => { await page.click(`[data-amal=bolim][data-v=${v}]`); await expect.poll(async () => (await holat(page)).bolim).toBe(v); }, plitka = (nom: string) => page.locator('#panel .plitka', { hasText: nom }).first();
  await ochil(page, '#bkpNew'); await page.click('[data-amal=tab][data-v="3d"]'); await bolim('bino');
  const qav = page.locator('#panel .qadam', { hasText: 'Qavatlar soni' }).locator('input'); await qav.fill('15'); await qav.press('Enter'); await expect.poll(async () => (await holat(page)).qavat).toBe(15);
  await bolim('hajm'); await plitka('Uch qismli').click(); await expect.poll(async () => (await holat(page)).qismlar).toEqual([[1, 4], [5, 9], [10, 15]]);
  await bolim('fasad'); await plitka('Qismli fasad').click(); await expect.poll(async () => (await holat(page)).turlari).toEqual(['ramka', 'katak', 'bukla']);

  // 5–9-qavatlar avval pastdagi qavatlar rejasida turadi: alohida qilish tugmasi rejaning oʻzida, keyin chizilgan devor faqat shu qavatlarga tushadi
  await page.click('[data-amal=tab][data-v=reja]'); expect((await qavatga(page, 5)).trim()).toBe('5–9-qavatlar'); const n0 = await devorlar(page), umumiy = page.locator('#asbob .umumiy'), devor = page.locator('[data-amal=asbob][data-v=devor]');
  await expect(umumiy).toContainText(/Rejasi [12]–4-qavatlar bilan umumiy/); await expect(devor).toHaveCount(0); await umumiy.getByRole('button', { name: 'Alohida qilish' }).click(); await expect(umumiy).toHaveCount(0); expect(await devorlar(page)).toEqual(n0);   // oʻz rejasi pastdagidan nusxa olib boshlanadi
  await devor.click(); await page.waitForTimeout(700); const o = await oqlar(page), H = Object.keys(o).filter(k => !/^\d+$/.test(k)).map(k => o[k].y).sort((a, b) => a - b), x = o['3'].x;
  for (const y of [(H[0] * 2 + H[1]) / 3, (H[H.length - 1] * 2 + H[H.length - 2]) / 3]) {   /* oʻq ustida, tashqi devordan narida: devorning oʻzi bosilsa, devor shu nuqtadan boshlanadi (30.12) */ await page.mouse.move(x, y, { steps: 3 }); await page.waitForTimeout(150); await page.mouse.down(); await page.mouse.up(); }
  await expect.poll(() => devorlar(page)).toEqual([n0[0], n0[1] + 2, n0[2]]);   // ikki oraliqda ikkita devor
  await page.keyboard.press('Escape'); for (const k of [1, 0]) { await page.keyboard.press('Control+z'); await expect.poll(() => devorlar(page)).toEqual([n0[0], n0[1] + k, n0[2]]); } expect(X).toEqual([]);   // har devor bitta amal
});

test('Uslub oddiy gapda aytiladi: «binoni modern uslubida yasa» fasad va tomni birga almashtiradi', async ({ page }) => {
  const X = xatolar(page), ayt = async (gap: string) => { await page.fill('#soz', gap); await page.press('#soz', 'Enter'); }, variant = page.locator('[data-amal=uslubTanla]'); await ochil(page, '#bkpNamuna'); const oldin = await holat(page);
  await ayt('zamonaviy uslub'); await expect(variant).toHaveCount(6); expect(await holat(page)).toMatchObject({ fasad: oldin.fasad, tom: oldin.tom });   // feʼlsiz gap: faqat variantlar koʻrsatiladi
  await ayt('binoni modern uslubida yasa'); await expect.poll(async () => (await holat(page)).fasad).not.toBe(oldin.fasad); const bir = await holat(page); expect(bir.tom).not.toBe(oldin.tom); await expect(variant.first()).toHaveAttribute('aria-pressed', 'true');
  await variant.nth(1).click(); await expect(variant.nth(1)).toHaveAttribute('aria-pressed', 'true'); await expect.poll(async () => (await holat(page)).turlari).not.toEqual(bir.turlari);
  await page.click('#orqaga'); await expect.poll(async () => { const h = await holat(page); return { fasad: h.fasad, tom: h.tom }; }).toEqual({ fasad: oldin.fasad, tom: oldin.tom });   // variant almashsa ham tarixda bitta amal
  expect(X).toEqual([]);
});
