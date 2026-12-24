import { test, expect, type Page } from './fx';
import { readFileSync } from 'fs';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Bogʻshunos planshetda: 10 qadam bitta chizgʻichda, ish reja ustida.
   Qabul testi: element va daraxt paneldan rejaga suriladi, qalam yoʻl va daraxt qatorini chizadi; har biri kompyuterdagi tahrirlar roʻyxatiga yoziladi, son qayta hisoblanadi, qaytarish ishlaydi. */
const doc = JSON.parse(readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8')).project;
test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
const T = (page: Page, s: string) => page.locator(`.bgpl ${s}`);
const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
async function och(page: Page): Promise<void> {
  const json = (body: string) => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body });
  await page.route(/\/data\/overpass/, r => r.fulfill(json('{"elements":[]}'))); await page.route(/\/data\/trees/, r => r.fulfill(json('{"trees":[]}')));
  await page.goto('./#/'); await page.waitForFunction(async () => (await indexedDB.databases()).some(d => d.name === 'archemistry-mr'));
  await page.evaluate(async d => { const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); await new Promise<void>(ok => { const t = db.transaction('projects', 'readwrite'); t.objectStore('projects').put(d); t.oncomplete = () => ok(); }); db.close(); }, doc);
  await page.goto(`bogshunos.html?p=${doc.id}`); await expect(T(page, '.bgkut')).toBeAttached({ timeout: 40_000 }); await expect(T(page, '.bgkut')).toBeHidden({ timeout: 60_000 }); await expect(page.locator('.kb-parda:not(.ket)')).toHaveCount(0, { timeout: 3000 }); await expect(page.locator('.bgpl:not(.hisobda)')).toBeVisible({ timeout: 40_000 }); await expect(T(page, '.bgqd')).toHaveAttribute('aria-valuenow', '7', { timeout: 8000 }); await page.waitForTimeout(400);
}
const qadam = async (page: Page, i: number) => { await T(page, `[data-q="${i - 1}"]`).tap(); await expect(T(page, '.bgqd')).toHaveAttribute('aria-valuenow', String(i), { timeout: 8000 }); await page.waitForTimeout(350); };
const yomon = (page: Page) => page.evaluate(() => { const o: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.bgpl button, .bgpl [role=slider]')) { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') continue; if (!e.closest('.chtp') && (r.left < -.5 || r.right > innerWidth + .5)) o.push(`chiqdi: ${e.ariaLabel || e.textContent}`); if (e.tagName === 'BUTTON' && (r.height < 43.5 || r.width < 43.5)) o.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.ariaLabel || e.textContent}`); } const t = document.querySelector('.bgpl .yon-t')!; if (t.scrollWidth > t.clientWidth + 1) o.push('panel keng'); return o; });
const son = async (page: Page, i: number) => Number((await T(page, '.bgkp b').nth(i).innerText()).replace(/[^\d,]/g, '').replace(',', '.'));
/** paneldan rejaga: yashil joy topilguncha yurgiziladi (toʻqinsa belgi qizil), keyin qoʻyiladi */
async function sudra(page: Page, dan: string, joylar: [number, number][], sanoq: () => Promise<number>): Promise<void> {
  const a = await sanoq(); for (const [x, y] of joylar) { const b = (await T(page, dan).first().boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + 10, b.y + 10, { steps: 3 }); await page.mouse.move(x, y, { steps: 6 }); await page.mouse.up(); try { await expect.poll(sanoq, { timeout: 5000 }).toBeGreaterThan(a); return; } catch { /* keyingi joy */ } }
  expect(await sanoq()).toBeGreaterThan(a);
}
const chiz = async (page: Page, q: [number, number][]) => { await page.mouse.move(...q[0]); await page.mouse.down(); for (const z of q.slice(1)) await page.mouse.move(...z, { steps: 8 }); await page.mouse.up(); };

test('Bogʻshunos planshetda: 10 qadamning hammasi yotiq va tik holatda ochiladi', async ({ page }) => {
  test.setTimeout(170_000); const errs = xatolar(page); await och(page); const N = ['Topshiriq', 'Mavjud holat', 'Tahlil', 'Dastur', 'Konsepsiya', 'Master reja', 'Koʻkalamzorlashtirish', 'Jihozlash va tarmoqlar', 'Iqtisod', 'Albom'];
  for (const v of [{ width: 1180, height: 820 }, { width: 820, height: 1180 }]) { await page.setViewportSize(v); await page.waitForTimeout(400); for (let i = 1; i <= 10; i++) { await qadam(page, i); await expect(T(page, '.yon h2').first()).toHaveText(N[i - 1]); expect(await yomon(page), `${N[i - 1]} ${v.width}`).toEqual([]); } }
  await expect(T(page, '[data-v]').first()).toBeVisible({ timeout: 30_000 }); await T(page, '[data-v="3"]').tap(); await expect(T(page, '.bgvi')).toHaveAttribute('alt', /reja/i); expect(await page.evaluate(() => document.querySelector<HTMLImageElement>('.bgvi')!.decode().then(() => document.querySelector<HTMLImageElement>('.bgvi')!.naturalWidth))).toBeGreaterThan(0); expect(errs).toEqual([]);
});

test('Bogʻshunos planshetda: daraxt va maydoncha paneldan rejaga suriladi, qaytariladi', async ({ page }) => {
  test.setTimeout(170_000); const errs = xatolar(page); await och(page); const n = await son(page, 2);
  await sudra(page, '[data-tur]', [[300, 230], [420, 640], [340, 420], [560, 300], [480, 690], [620, 560]], () => son(page, 2)); await expect(page.locator('.bgpl:not(.hisobda)')).toBeVisible({ timeout: 40_000 }); expect(await son(page, 2)).toBe(n + 1);
  await T(page, '#bgOrqaga').tap(); await expect.poll(() => son(page, 2), { timeout: 40_000 }).toBe(n); await expect(page.locator('.bgpl:not(.hisobda)')).toBeVisible({ timeout: 40_000 });
  await qadam(page, 6); const b = await T(page, '[data-blk]').count(); await T(page, '[data-blk]').first().tap(); await expect(T(page, '#bgBur')).toBeVisible(); await T(page, '#bgOlib').tap(); await expect.poll(() => T(page, '[data-blk]').count(), { timeout: 40_000 }).toBe(b - 1); await T(page, '#bgOrqaga').tap(); await expect.poll(() => T(page, '[data-blk]').count(), { timeout: 40_000 }).toBe(b); expect(errs).toEqual([]);
});

test('Bogʻshunos planshetda: chizilgan yoʻl va daraxt qatori loyihaga tushadi', async ({ page }) => {
  test.setTimeout(170_000); const errs = xatolar(page); await och(page); await qadam(page, 6); await T(page, '#bgChiz').tap(); await chiz(page, [[300, 290], [330, 200], [420, 150], [520, 160]]);
  await expect(T(page, '[data-cz=yolEni]')).toBeVisible({ timeout: 40_000 }); await expect(T(page, '.yon h2').first()).toHaveText('Yangi yoʻl'); await T(page, '#bgYolOch').tap(); await expect(T(page, '[data-yol]')).toHaveCount(0, { timeout: 40_000 });
  await qadam(page, 7); if (await T(page, '#bgQalam').getAttribute('aria-pressed') !== 'true') await T(page, '#bgQalam').tap(); await page.waitForTimeout(2600); const n = await son(page, 2); await chiz(page, [[270, 180], [380, 130], [470, 120]]);
  await expect(T(page, '#bgEk')).toBeEnabled(); const k = Number(/\d+/.exec(await T(page, '#bgEk').innerText())![0]); expect(k).toBeGreaterThan(0); await T(page, '#bgEk').tap(); await expect(page.locator('.bgpl:not(.hisobda)')).toBeVisible({ timeout: 40_000 }); await expect.poll(() => son(page, 2), { timeout: 40_000 }).toBeGreaterThan(n); expect(errs).toEqual([]);
});

test('Bogʻshunos planshetda: tarmoq ziddiyati, narx, kesim va variant', async ({ page }) => {
  test.setTimeout(170_000); const errs = xatolar(page); await och(page); await T(page, '#bgKesimB').tap(); await page.waitForTimeout(700); expect(await page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.bgks canvas')!, p = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < p.length; i += 4) if (p[i]) n++; return n / (p.length / 4); })).toBeGreaterThan(.05); expect(await yomon(page)).toEqual([]);
  await qadam(page, 8); const a = await son(page, 3); await T(page, '#bgSur').tap(); await expect.poll(() => son(page, 3), { timeout: 40_000 }).toBeLessThan(a); await expect(page.locator('.bgpl:not(.hisobda)')).toBeVisible({ timeout: 40_000 });
  await qadam(page, 9); const j = await T(page, '.bgmb b').innerText(); await T(page, '[data-narx]').first().tap(); await T(page, '[data-cz=narx]').focus(); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight'); await expect(T(page, '.bgmb b')).not.toHaveText(j, { timeout: 5000 });
  await qadam(page, 5); await T(page, '[data-var=A]').tap(); await T(page, '#bgVarTanla').tap({ timeout: 20_000 }); await expect(T(page, '#bgNom')).toContainText('Saqlovchi', { timeout: 40_000 }); expect(errs).toEqual([]);
});
