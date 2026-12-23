import { test, expect, type Page } from './fx';
import { mock, newStore, type Store } from './jamoa_fx';
import { readFileSync } from 'fs';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Chizmadon planshetda: ish.
   Qabul testi: qalam belgisi izoh boʻladi va albom bilan saqlanadi, reja kadr ichida suriladi, mavzular solishtiriladi, Devordan varaq olinadi va qaytariladi. */
const ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
const yangiAlbom = (): Buffer => { const o = JSON.parse(readFileSync(ETALON, 'utf8')); delete (o.project ?? o.doc ?? o).chizmadon; return Buffer.from(JSON.stringify(o)); };
test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, actionTimeout: 20_000 });
const T = (page: Page, s: string) => page.locator(`.chpl ${s}`);
const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
async function och(page: Page): Promise<void> {
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.setInputFiles('#file', { name: 'e.archemistry.json', mimeType: 'application/json', buffer: yangiAlbom() });
  await page.waitForFunction(() => (window as any).__mr?.last && document.querySelector('.plan-ekran'), null, { timeout: 90_000 });
  await page.evaluate(() => (window as any).__mr.openCh()); await expect(T(page, '.kvr.toliq').first()).toBeVisible({ timeout: 60_000 });
  await expect(T(page, '[data-blok]').first()).toBeVisible();
}
const son = async (page: Page): Promise<number> => +((await T(page, '.lnt').getAttribute('aria-valuenow')) ?? 0);
const doc = (page: Page) => page.evaluate(() => (window as any).__mr.store.doc.chizmadon);
const bor = async (page: Page, n: number): Promise<void> => { await T(page, '.lnt').focus(); for (let i = await son(page); i < n; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(420); } await expect.poll(() => son(page)).toBe(n); };
/** qalam hodisalari: haqiqiy qalam kabi pointerType = pen */
const qalam = (page: Page, P: [number, number][]) => page.evaluate(P => { const e = document.querySelector('.chpl .ktb')!; P.forEach(([x, y], i) => e.dispatchEvent(new PointerEvent(i ? 'pointermove' : 'pointerdown', { pointerId: 31, pointerType: 'pen', clientX: x, clientY: y, bubbles: true }))); const z = P[P.length - 1]; e.dispatchEvent(new PointerEvent('pointerup', { pointerId: 31, pointerType: 'pen', clientX: z[0], clientY: z[1], bubbles: true })); }, P);
const yomon = (page: Page) => page.evaluate(() => { const o: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.chpl button:not(.kpn), .chpl [role=slider], .chpl textarea')) { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('[inert]')) continue;
  if (r.left < -.5 || r.right > innerWidth + .5) o.push(`chiqdi: ${e.textContent || e.ariaLabel}`); if (r.height < 43.5 || r.width < 43.5) o.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.textContent || e.ariaLabel}`); } if (document.documentElement.scrollWidth > innerWidth) o.push('yon skroll'); return o; });

for (const [nom, w, h] of [['yotiq', 1180, 820], ['tik', 820, 1180]] as const) test(`Chizmadon planshet ${nom}: panel varaqni yopmaydi, reja kadrda suriladi va kattalashadi, mavzular solishtiriladi`, async ({ page }) => {
  test.setTimeout(200_000); await page.setViewportSize({ width: w, height: h }); const errs = xatolar(page); await och(page);
  const v = (await T(page, '.kvr[data-varaq="0"]').boundingBox())!, y = (await T(page, '.yon').boundingBox())!, l = (await T(page, '.lnt').boundingBox())!;
  if (h < w) expect(v.x + v.width).toBeLessThanOrEqual(y.x); else expect(v.y + v.height).toBeLessThanOrEqual(y.y); expect(v.y + v.height).toBeLessThanOrEqual(l.y + 1); await expect.poll(() => yomon(page), { timeout: 6000 }).toEqual([]);
  await bor(page, 6); await expect(T(page, '[data-blok="0"]')).toContainText('Bosh reja'); await T(page, '[data-blok="0"]').tap(); await expect(T(page, '.kbl')).toBeVisible();
  // kattalashtirish: chizgʻich klaviatura bilan ham ishlaydi, reja albom bilan saqlanadi
  await T(page, '[data-cz=kadr]').focus(); for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight'); await expect.poll(async () => (await doc(page))?.auto?.mats?.['p:plan:bosh']?.view?.z ?? 1, { timeout: 8000 }).toBeCloseTo(1.6, 1);
  // tanlangan reja barmoq bilan kadr ichida suriladi, varaq joyida qoladi
  const b = (await T(page, '.kvr[data-varaq="5"]').boundingBox())!, x0 = b.x + b.width * .58, y0 = b.y + b.height * .5; await page.mouse.move(x0, y0); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(x0 + i * 6, y0); await page.mouse.up();
  await expect.poll(async () => (await doc(page))?.auto?.mats?.['p:plan:bosh']?.view?.cx ?? 0, { timeout: 8000 }).toBeLessThan(-0.02); expect(await son(page)).toBe(6);
  await T(page, '#chzAsl').tap(); await expect.poll(async () => (await doc(page))?.auto?.mats?.['p:plan:bosh']?.view ?? null, { timeout: 8000 }).toBeNull();
  // solishtirish: ikkinchi mavzu qiya parda ostida, parda suriladi
  await T(page, '[data-mavzu]').first().tap(); await expect(T(page, '.ksl.sol svg').first()).toBeAttached(); await page.waitForTimeout(900); const a = await T(page, '.kst').boundingBox(); await page.mouse.move(x0, y0); await page.mouse.down(); for (let i = 1; i <= 6; i++) await page.mouse.move(x0 - i * 10, y0); await page.mouse.up(); expect((await T(page, '.kst').boundingBox())!.x).toBeLessThan(a!.x - 30); expect(await son(page)).toBe(6);
  await T(page, '[data-mavzu][aria-pressed=true]').tap(); await expect(T(page, '.ksl')).toHaveCount(0); await expect.poll(() => yomon(page), { timeout: 6000 }).toEqual([]); expect(errs).toEqual([]);
});

test('Chizmadon planshetda: qalam belgisi izohga aylanadi, jamoaga ketadi va albom bilan saqlanadi', async ({ page }) => {
  test.setTimeout(200_000); const errs = xatolar(page), st: Store = newStore(); st.members.set('vali@mail.uz', 'edit'); await mock(page, st, 'ali@mail.uz'); await och(page);
  const b = (await T(page, '.kvr[data-varaq="0"]').boundingBox())!, C: [number, number][] = Array.from({ length: 30 }, (_, i) => [b.x + b.width * .4 + Math.cos(i / 4.6) * 40, b.y + b.height * .4 + Math.sin(i / 4.6) * 30]);
  // jamoa yoʻq: belgi baribir qoladi
  await qalam(page, C); await expect(T(page, '#chzBelgi')).toBeVisible({ timeout: 4000 }); await T(page, '.chrn button').nth(1).tap(); await T(page, '#chzBelgi').tap(); await expect(T(page, '.kvr .kqz path')).toHaveCount(1);
  await expect.poll(async () => (await doc(page))?.kor?.q?.[0]?.r, { timeout: 8000 }).toBe('#2a6fb0'); await T(page, '[data-belgi] button').tap(); await expect(T(page, '.kqz')).toHaveCount(0);
  await T(page, '#chzMenyu').tap(); await T(page, '#chzJamoa').tap(); await page.locator('#shareDlg #shareToCloud').tap(); await expect(page.locator('#shareMembers')).toBeVisible({ timeout: 20_000 }); await page.locator('#shareClose').tap(); await page.waitForTimeout(800);
  await qalam(page, C); await expect(T(page, '#chzQoldir')).toBeVisible({ timeout: 4000 }); await T(page, '#chzQoldir').tap(); await expect.poll(() => st.comments.length).toBe(1); expect((st.comments[0].anchor as any).unit).toMatch(/^Varaq 1 \d+-\d+ k/);
  await expect(T(page, '.kpn')).toHaveCount(1); await expect.poll(async () => (await doc(page))?.kor?.q?.[0]?.c, { timeout: 8000 }).toBe(st.comments[0].cid);
  await T(page, '.kpn').tap(); await T(page, '#chzHal').tap(); await expect(T(page, '.kpn')).toHaveCount(0); await expect(T(page, '.kvr .kqz')).toHaveCount(0); expect(errs).toEqual([]);
});

test('Chizmadon planshetda: Devor — hamma varaq, olib tashlash va qaytarish, daraja; yuborish oynasi', async ({ page }) => {
  test.setTimeout(200_000); const errs = xatolar(page); await och(page); const n = await page.evaluate(() => +document.querySelector('.chpl .chson')!.textContent!.split('/')[1]);
  await T(page, '[data-k=devor]').tap(); await expect(T(page, '.dvk')).toHaveCount(n); await page.waitForTimeout(1000); await expect.poll(() => yomon(page), { timeout: 6000 }).toEqual([]);
  expect(await page.evaluate(() => { const p = document.querySelector('.chpl .dvt')!.getBoundingClientRect().top; return [...document.querySelectorAll('.chpl .dvk')].every(e => e.getBoundingClientRect().bottom <= p); })).toBe(true);
  // pastga tortilgan varaq albomdan olinadi, pastdagi tugma bilan qaytadi
  const k = T(page, '.dvk').nth(6), r = (await k.boundingBox())!; await page.mouse.move(r.x + 40, r.y + 30); await page.mouse.down(); for (let i = 1; i <= 14; i++) await page.mouse.move(r.x + 40, r.y + 30 + (800 - r.y - 30) * i / 14); await page.mouse.up();
  await expect(T(page, '.dvk')).toHaveCount(n - 1, { timeout: 20_000 }); await expect(T(page, '[data-qaytar]').first()).toBeVisible(); for (let q = 0; q < 4 && await T(page, '[data-qaytar]').count(); q++) { await T(page, '[data-qaytar]').first().tap(); await page.waitForTimeout(700); } await expect(T(page, '.dvk')).toHaveCount(n, { timeout: 20_000 });
  await T(page, '.dvt [data-daraja=yengil]').tap(); await expect.poll(() => T(page, '.dvk').count(), { timeout: 30_000 }).toBeLessThan(n);
  await page.waitForTimeout(700); await T(page, '.dvk').nth(2).tap(); await expect(T(page, '.dev')).toBeHidden(); expect(await son(page)).toBe(3);
  await T(page, '#chzYubor').tap(); await page.waitForTimeout(400); await expect.poll(() => yomon(page), { timeout: 6000 }).toEqual([]); await expect(T(page, '[data-format]')).not.toHaveCount(0);
  const m = (await T(page, '.chimz').boundingBox())!; await page.mouse.move(m.x + 40, m.y + 80); await page.mouse.down(); for (let i = 0; i < 20; i++) await page.mouse.move(m.x + 40 + i * 9, m.y + 80 - Math.sin(i / 2) * 30); await page.mouse.up();
  await expect.poll(async () => ((await doc(page))?.hand ?? []).filter((e: any) => e.group === 'imzo').length, { timeout: 12_000 }).toBe(2); await expect.poll(() => son(page)).toBe(1); expect(errs).toEqual([]);
});
