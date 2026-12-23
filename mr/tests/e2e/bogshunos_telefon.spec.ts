import { test, expect, type Page } from './fx';
import { readFileSync } from 'fs';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Bogʻshunos telefonda: hovlida turib koʻrish, ekish va tekshirish.
   Qabul testi: hisob kompyuterdagi bilan bitta — almashtirish va surish oʻsha tahrirlar roʻyxatiga yoziladi, kamchiliklar qayta hisoblanadi. */
const doc = JSON.parse(readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8')).project;
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const T = (page: Page, s: string) => page.locator(`.bgtl ${s}`);
const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
async function och(page: Page): Promise<void> {
  const json = (body: string) => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body });
  await page.route(/\/data\/overpass/, r => r.fulfill(json('{"elements":[]}'))); await page.route(/\/data\/trees/, r => r.fulfill(json('{"trees":[]}')));
  await page.goto('./#/'); await page.waitForFunction(async () => (await indexedDB.databases()).some(d => d.name === 'archemistry-mr'));
  await page.evaluate(async d => { const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); await new Promise<void>(ok => { const t = db.transaction('projects', 'readwrite'); t.objectStore('projects').put(d); t.oncomplete = () => ok(); }); db.close(); }, doc);
  await page.goto(`bogshunos.html?p=${doc.id}`); await tayyor(page);
}
const tayyor = async (page: Page) => { await expect(T(page, '.bgkut')).toBeAttached({ timeout: 40_000 }); await expect(T(page, '.bgkut')).toBeHidden({ timeout: 60_000 }); await expect(page.locator('.kb-parda:not(.ket)')).toHaveCount(0, { timeout: 3000 }); await page.waitForTimeout(600); };
const tab = (page: Page, b: string) => T(page, `.tel-past [data-b=${b}]`).tap();
const yomon = (page: Page) => page.evaluate(() => { const o: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.bgtl button, .bgtl [role=slider]')) { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('[hidden]')) continue;
  if (!e.closest('.chtp') && (r.left < -.5 || r.right > innerWidth + .5)) o.push(`chiqdi: ${e.textContent || e.ariaLabel}`); if (e.tagName === 'BUTTON' && (r.height < 43.5 || r.width < 43.5)) o.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.textContent || e.ariaLabel}`); } if (document.documentElement.scrollWidth > innerWidth) o.push('yon skroll'); return o; });
const boyoq = (page: Page) => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('canvas.bgx'); if (!c?.width) return 0; const p = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < p.length; i += 16) if (p[i + 3] > 60 && Math.abs(p[i] - 255) + Math.abs(p[i + 1] - 255) + Math.abs(p[i + 2] - 255) > 24) n++; return n / (p.length / 16); });
const son = async (page: Page) => Number((/^(\d+)/.exec(await T(page, '.tel-varaq:not(.usta) h2').first().innerText()) ?? [])[1] ?? 0);

test('Bogʻshunos telefonda: fasl va oʻsish bitta tasmada, daraxt turlari', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page); await och(page); await expect(T(page, '#bgNom')).toContainText('D-');
  await expect(T(page, '.tel-past button')).toHaveText([/Fasl/, /Daraxtlar/, /Ekish/, /Tekshiruv/]); await expect.poll(() => boyoq(page), { timeout: 8000 }).toBeGreaterThan(.2); await expect.poll(() => yomon(page)).toEqual([]);
  await expect(T(page, '.bgs b')).toHaveText(/aprel/, { timeout: 8000 }); const a = await boyoq(page); await T(page, '#bgYil').focus(); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight'); await expect(T(page, '.bgs b')).not.toHaveText('15-aprel'); expect(await boyoq(page)).toBeGreaterThan(a * .5);
  await T(page, '[data-r=yil]').tap(); await expect(T(page, '.bgs small')).toHaveText(/Toj qoplami \d/); await expect.poll(() => yomon(page)).toEqual([]);
  await tab(page, 'tur'); await expect(T(page, '[data-tur]').first()).toBeVisible(); const n = await T(page, '[data-tur]').count(); await T(page, '[data-s=oz]').tap(); await expect.poll(() => T(page, '[data-tur]').count()).toBeLessThan(n); await page.waitForTimeout(400); await expect.poll(() => yomon(page)).toEqual([]);
  await T(page, '[data-tur]').first().tap(); await expect(T(page, '.usta')).toContainText(/toji .* m/); expect(errs).toEqual([]);
});

test('Bogʻshunos telefonda: kamchilikni surib tuzatish va qaytarish — hisob qayta yuradi', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page); await tab(page, 'tek'); await expect(T(page, '[data-kam]').first()).toBeVisible(); const a = await son(page); expect(a).toBeGreaterThan(0); await page.waitForTimeout(400); await expect.poll(() => yomon(page)).toEqual([]);
  await T(page, '[data-kam]').filter({ hasText: /daraxtga yaqin/ }).first().tap(); await expect(T(page, '#bgSur')).toBeVisible(); await page.waitForTimeout(700); await T(page, '#bgSur').tap();
  await expect.poll(() => son(page), { timeout: 40_000 }).toBeLessThan(a); await expect(T(page, '#bgOrqaga')).toBeVisible(); await T(page, '#bgOrqaga').tap(); await expect.poll(() => son(page), { timeout: 40_000 }).toBe(a); expect(errs).toEqual([]);
});

test('Bogʻshunos telefonda: ekish belgisi saqlanadi, toʻliq koʻrinishdan qaytish', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page); await tab(page, 'ekish'); await expect(T(page, '#bgEkildi')).toBeVisible(); await expect(T(page, '.bge')).toContainText('0 ta ekildi'); await page.waitForTimeout(800); await expect.poll(() => yomon(page)).toEqual([]);
  await T(page, '#bgEkildi').tap(); await expect(T(page, '.bge')).toContainText('1 ta ekildi', { timeout: 5000 }); await page.waitForTimeout(700); await page.reload(); await tayyor(page); await tab(page, 'ekish'); await expect(T(page, '.bge')).toContainText('1 ta ekildi');
  await T(page, '#bgMenyu').tap(); await page.waitForTimeout(400); await expect.poll(() => yomon(page)).toEqual([]); await T(page, '#bgToliq').tap(); await expect(page.locator('#bgQayt')).toBeVisible({ timeout: 40_000 }); await expect(page.locator('.bgtl')).toHaveCount(0); await page.locator('#bgQayt').tap(); await expect(page.locator('.bgtl')).toBeVisible({ timeout: 40_000 }); expect(errs).toEqual([]);
});
