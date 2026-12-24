/* 24.12 (egasi: «yangi loyiha alohida kirganda os va plandan boshlasa boʻladimi») — Binokorda yangi loyiha oʻqlar va rejadan boshlanadi.
   Qabul testi: oʻq oralari yoziladi, devor va eshik rejada chiziladi, 3D, fasad, kesim va varaq shundan chiqadi, bitta «Bekor qilish» ortga qaytaradi;
   ochilib, oʻzgartirilmagan loyiha roʻyxatdan xuddi oʻsha holida ochiladi. */
import { test, expect as kutish, type Page } from './fx';
import { tayyor } from './binokor-soxta';

test.describe.configure({ timeout: 180_000 });   // GitHub da 3D ni protsessor chizadi
const expect = kutish.configure({ timeout: 30_000 });

interface El { cat: string; type: string; level: string; id: string; host?: string }
interface Bino { oq?: { x: [string, number][]; y: [string, number][] }; M: { levels: unknown[]; el: El[] } }
declare const BINOKOR: { holat(): Bino | null; ekran(): { tab: string; bolim: string } };

const xatolar = (page: Page) => { const L: string[] = []; page.on('pageerror', e => L.push(String(e.message))); return L; };
/** rejadan oʻqiladigani: oʻqlar oʻrni, ichki devor va eshiklar soni (andoza qavatda) */
const holat = (page: Page) => page.evaluate(() => {
  const S = BINOKOR.holat()!, W = S.M.el.filter(e => e.cat === 'wall' && e.level === 'L2' && !/^[TF]400$/.test(e.type)), ich = new Set(W.map(w => w.id));
  return { x: S.oq?.x.map(o => o[1]), y: S.oq?.y.map(o => o[1]), qavat: S.M.levels.length, devor: W.length, eshik: S.M.el.filter(e => e.cat === 'door' && ich.has(e.host ?? '')).length, ...BINOKOR.ekran() };
});
/** rejadagi oʻq doiralari: nomi → ekrandagi oʻrni */
const oqlar = (page: Page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#reja .oqd')].map(g => { const c = g.querySelector('circle')!.getBoundingClientRect(); return [g.querySelector('text')!.textContent!.trim(), { x: c.left + c.width / 2, y: c.top + c.height / 2 }]; })));
async function ochil(page: Page, tugma: '#bkpNew' | '#bkpNamuna'): Promise<string> {
  await page.goto('./binokor.html'); await page.click(tugma); await page.waitForURL(/binokor\.html\?p=s_[a-z0-9]+/); await tayyormi(page); return new URL(page.url()).searchParams.get('p')!;
}
const tayyormi = async (page: Page) => { await page.waitForFunction(() => typeof BINOKOR !== 'undefined' && !!BINOKOR.holat()); await expect(page.locator('#ish')).toBeVisible(); };
const royxatdan = async (page: Page, id: string) => { await page.goto('./binokor.html'); await page.click(`.bkp-card[data-bk="${id}"]`); await page.waitForURL(new RegExp(id)); await tayyormi(page); };

test('Yangi loyiha boʻsh oʻqlardan boshlanadi: oraliq yoziladi, devor va eshik chiziladi, hammasi saqlanadi', async ({ page }) => {
  const X = xatolar(page), id = await ochil(page, '#bkpNew');
  expect(await holat(page)).toMatchObject({ x: [0, 6000, 12000, 18000], y: [0, 6000, 12000], qavat: 5, devor: 0, eshik: 0, tab: 'reja', bolim: 'oqlar' });
  await expect(page.locator('#reja .oqd')).toHaveCount(7);
  const kir = page.locator('input[data-oqlar="x"]'); await kir.fill('6 6 3'); await kir.press('Enter');
  await expect.poll(async () => (await holat(page)).x).toEqual([0, 6000, 12000, 15000]);
  await page.click('[data-amal=asbob][data-v=devor]'); await expect(page.locator('[data-amal=asbob][data-v=devor]')).toHaveAttribute('aria-pressed', 'true'); await page.waitForTimeout(700);   // reja yangi oʻlchamga joylashib boʻlsin

  const o = await oqlar(page), harf = Object.keys(o).filter(k => !/^\d+$/.test(k)).sort((a, b) => o[a].y - o[b].y), y = (o[harf[0]].y + o[harf[1]].y) / 2;   // yuqoridagi ikki harfli oʻq orasi
  const bos = async (x0: number, y0: number) => { await page.mouse.move(x0 - 6, y0); await page.mouse.move(x0, y0, { steps: 3 }); await page.waitForTimeout(150); await page.mouse.down(); await page.mouse.up(); };
  await bos(o['2'].x, y); await expect.poll(async () => (await holat(page)).devor).toBe(1);
  await bos(o['3'].x, y); await expect.poll(async () => (await holat(page)).devor).toBe(2);
  await page.keyboard.press('e'); await bos(o['2'].x, y); await expect.poll(async () => (await holat(page)).eshik).toBe(1);
  await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await expect.poll(async () => (await holat(page)).eshik).toBe(0); expect((await holat(page)).devor).toBe(2);   // bitta amal — bitta qaytarish

  for (const [v, s] of [['3d', '#uch'], ['fasad', '#uch'], ['kesim', '#kesim'], ['varaq', '#varaqlar'], ['reja', '#reja']] as const) { await page.click(`[data-amal=tab][data-v="${v}"]`); await expect(page.locator(s)).toBeVisible(); expect((await holat(page)).tab).toBe(v); }
  await page.reload(); await tayyormi(page); expect(await holat(page)).toMatchObject({ x: [0, 6000, 12000, 15000], devor: 2, eshik: 0 });
  expect(new URL(page.url()).searchParams.get('p')).toBe(id); expect(X).toEqual([]);
});

test('Ochilib, oʻzgartirilmagan loyiha roʻyxatdan oʻsha holida ochiladi: namuna namunaligicha, boʻshi boʻshligicha', async ({ page }) => {
  const X = xatolar(page), namuna = await ochil(page, '#bkpNamuna'), n = await holat(page); expect(n.devor).toBeGreaterThan(5); expect(n.tab).toBe('3d'); await expect(page.locator('#uch')).toBeVisible();
  const bosh = await ochil(page, '#bkpNew'); expect((await holat(page)).devor).toBe(0);
  await royxatdan(page, namuna); expect(await holat(page)).toMatchObject({ devor: n.devor, eshik: n.eshik, qavat: n.qavat }); await royxatdan(page, bosh); expect(await holat(page)).toMatchObject({ devor: 0, tab: 'reja' });
  // shu yangilanishdan oldin ochilib, oʻzgartirilmagan loyiha: kartasida rasmi bor, saqlangan holati yoʻq
  await page.evaluate(i => localStorage.removeItem(`binokor-3@${i}`), namuna); await royxatdan(page, namuna); expect(await holat(page)).toMatchObject({ devor: n.devor, qavat: n.qavat }); expect(X).toEqual([]);
});

test.describe('telefon', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('Telefonda yangi loyiha avvalgidek bitta tugma bilan ochiladi, kompyuterda boshlangan boʻsh loyiha ham ochiladi', async ({ page }) => {
    const X = xatolar(page); await page.goto('./binokor.html'); await expect(page.locator('#bkpNew')).toBeVisible(); await expect(page.locator('#bkpNamuna')).toBeHidden();
    await page.goto('./binokor.html?qurilma=kompyuter'); await expect(page.locator('#bkpNamuna')).toBeVisible(); const id = await page.evaluate(() => { const p = { id: 's_boshuy12', name: 'Boʻsh uy', created: '2026-12-24T00:00:00.000Z', updated: '2026-12-24T00:00:00.000Z', v: 3 }; localStorage.setItem('svcp:bk', JSON.stringify([p])); return p.id; });
    await page.goto(`./binokor.html?p=${id}&qurilma=kompyuter`); await tayyormi(page); expect(await holat(page)).toMatchObject({ devor: 0, qavat: 5 });
    await page.goto(`./binokor.html?p=${id}`); await expect(page).toHaveURL(/binokor-qurilma\.html\?p=s_boshuy12/); await tayyor(page, '.bktl'); await expect(page.locator('.bktl #binMaydon')).toHaveText(/\d/); expect(X).toEqual([]);
  });
});
