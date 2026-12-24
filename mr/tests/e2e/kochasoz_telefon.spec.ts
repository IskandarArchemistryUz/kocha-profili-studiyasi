import { test, expect, type Page } from './fx';
import { readFileSync } from 'fs';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Koʻchasoz telefonda: kesim tepada, zonalar pastda qator boʻlib.
   Qabul testi: holat kompyuterdagi Kesim oynasi bilan bitta (bir joyda saqlanadi), meʼyor va zonalar ham oʻsha yerdan. */
const ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const T = (page: Page, s: string) => page.locator(`.kst ${s}`);
const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
const S = (page: Page): Promise<any> => page.evaluate(() => { const s = (window as any).__ks.m.inst.state; return JSON.parse(JSON.stringify({ els: s.els, rl: s.rl, sk: s.sk, uk: s.uk, tplName: s.tplName, U: s.U, showU: s.showU, gfx: s.gfx, PJ: s.PJ, pjSel: s.pjSel, PL: s.PL })); });
const jam = (s: any): number => Math.round(s.els.reduce((a: number, e: any) => a + e[1], 0) * 100) / 100;
async function och(page: Page, q = ''): Promise<void> { await page.goto(`./kochasoz.html?asosiy=1${q}#/b`); await expect(T(page, '.zq').first()).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(500); }
const tab = (page: Page, b: string) => T(page, `.tel-past [data-b=${b}]`).tap();
const yomon = (page: Page) => page.evaluate(() => { const o: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.kst button, .kst [role=slider], .kst [role=button]')) { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('[data-yon],[hidden]')) continue;
  if (!e.closest('.chtp') && (r.left < -.5 || r.right > innerWidth + .5)) o.push(`chiqdi: ${e.textContent || e.ariaLabel}`); if (r.height < 43.5 || r.width < 43.5) o.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.textContent || e.ariaLabel}`); } if (document.documentElement.scrollWidth > innerWidth) o.push('yon skroll'); return o; });
/** kanvasda chizma bor: fondan farq qiladigan nuqtalar ulushi */
const boyoq = (page: Page, s: string) => page.evaluate(q => { const c = document.querySelector<HTMLCanvasElement>(q); if (!c?.width) return 0; const p = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < p.length; i += 16) if (p[i + 3] > 60 && Math.abs(p[i] - p[0]) + Math.abs(p[i + 1] - p[1]) + Math.abs(p[i + 2] - p[2]) > 24) n++; return n / (p.length / 16); }, s);

test('Koʻchasoz telefonda: zona eni chizgʻichda, ikki tomon birga, qaytarish, saqlanadi', async ({ page }) => {
  test.setTimeout(90_000); const errs = xatolar(page); await och(page);
  await expect(page.locator('.eko')).toBeHidden(); await expect(T(page, '.tel-past button')).toHaveText([/Zonalar/, /Kesim/, /Meʼyorlar/, /Andozalar/]);
  const a = await S(page), n = a.els.length; await expect(T(page, '.zq')).toHaveCount(n); expect(await boyoq(page, '.kst .kesq canvas')).toBeGreaterThan(.05); await expect.poll(() => yomon(page)).toEqual([]);
  // simmetrik namunada chetki yashil: eni ikkala tomonda birga oʻzgaradi
  const i = a.els.findIndex((e: any, k: number) => e[0] === 'yash' && a.els[n - 1 - k][0] === 'yash'); expect(i).toBeGreaterThanOrEqual(0);
  await T(page, '.zq').nth(i).locator('.znm').tap(); await expect(T(page, '.zq.ochiq')).toHaveCount(1); await page.waitForTimeout(400); await expect.poll(() => yomon(page)).toEqual([]);
  const cz = T(page, '.zq.ochiq [role=slider]'); await cz.focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await S(page)).els[i][1]).toBeGreaterThan(a.els[i][1]); await page.waitForTimeout(350); const b = await S(page); expect(b.els[n - 1 - i][1]).toBe(b.els[i][1]);
  // koʻcha eni oshib ketdi: «Sigʻdirish» qizil chiziqlar orasiga qaytaradi
  await expect(T(page, '.jami')).toHaveClass(/nom/); await T(page, '#ksSigdir').tap(); await expect.poll(async () => jam(await S(page))).toBe(a.rl);
  for (let q = 0; q < 6 && await T(page, '#ksOrqaga').isEnabled(); q++) { await T(page, '#ksOrqaga').tap(); await page.waitForTimeout(200); }
  expect((await S(page)).els).toEqual(a.els.map((e: any) => [e[0], e[1], e[2] ?? {}]));
  // «Ikki tomon» oʻchirilsa, faqat bittasi olib tashlanadi; qayta ochilganda ham shunday
  if (!await T(page, '.zq.ochiq').count()) { await T(page, '.zq').nth(i).locator('.znm').tap(); await page.waitForTimeout(400); }
  await T(page, '.zq.ochiq [data-juft]').tap(); await T(page, '.zq.ochiq [data-ochir]').tap(); await expect.poll(async () => (await S(page)).els.length).toBe(n - 1);
  await page.waitForTimeout(500); await page.reload(); await expect(T(page, '.zq')).toHaveCount(n - 1); expect(errs).toEqual([]);
});

test('Koʻchasoz telefonda: zona qoʻshish, meʼyorni bir bosishda tuzatish, tayyor kesimlar', async ({ page }) => {
  test.setTimeout(90_000); const errs = xatolar(page); await och(page);
  // tayyor kesim: roʻyxat kompyuterdagi bilan bitta
  await tab(page, 'andoza'); await expect(T(page, '.kand button').first()).toBeVisible(); expect(await T(page, '[data-g]').count()).toBeGreaterThan(3); await expect.poll(() => yomon(page)).toEqual([]);
  await T(page, '[data-g=ks]').tap(); await T(page, '.kand button', { }).filter({ hasText: 'Mahalla koʻchasi' }).tap(); await expect.poll(async () => (await S(page)).tplName).toBe('Mahalla koʻchasi'); await expect(T(page, '.tel-nom')).toContainText('Mahalla koʻchasi'); await page.waitForTimeout(900);
  const a = await S(page); await expect(T(page, '.zq')).toHaveCount(a.els.length);
  // zona qoʻshish: qator ochilib, orasidagi «+»
  await T(page, '.zq').first().locator('.znm').tap(); await page.waitForTimeout(450); await T(page, '.zq.ochiq [data-qosh=past]').tap(); await expect(T(page, '[data-tur]')).toHaveCount(12); await page.waitForTimeout(400); await expect.poll(() => yomon(page)).toEqual([]);
  await T(page, '[data-tur=velo]').tap(); await expect.poll(async () => (await S(page)).els.filter((e: any) => e[0] === 'velo').length).toBeGreaterThan(0); await page.waitForTimeout(700); await expect(T(page, '.zq.ochiq')).toContainText('Velo');
  // velo enini meʼyordan kamaytirsak, band chiqadi va bir bosishda tuzaladi
  await T(page, '.zq.ochiq [role=slider]').focus(); for (let q = 0; q < 5; q++) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(180); }
  await expect.poll(async () => Math.min(...(await S(page)).els.filter((e: any) => e[0] === 'velo').map((e: any) => e[1]))).toBeLessThan(1.5);
  await tab(page, 'meyor'); const m = T(page, '.mq').filter({ hasText: /Velo yoʻlak ≥ 1,5/ }); await expect(m.locator('[data-tuzat]')).toBeVisible(); await expect.poll(() => yomon(page)).toEqual([]);
  await m.locator('[data-tuzat]').tap(); await expect.poll(async () => Math.min(...(await S(page)).els.filter((e: any) => e[0] === 'velo').map((e: any) => e[1]))).toBeGreaterThanOrEqual(1.5);
  // toifa almashsa, chegaralar ham almashadi
  await T(page, '[data-sk=mh]').tap(); await expect.poll(async () => (await S(page)).sk).toBe('mh'); expect(errs).toEqual([]);
});

test('Koʻchasoz telefonda: kesim butun ekranda, koʻz balandligi, yer osti; toʻliq koʻrinish', async ({ page }) => {
  test.setTimeout(90_000); const errs = xatolar(page); await och(page); await tab(page, 'kesim'); await page.waitForTimeout(500);
  expect(await boyoq(page, '.kst .kat canvas')).toBeGreaterThan(.05); await expect.poll(() => yomon(page)).toEqual([]);
  for (const v of ['3', '4', '5', '6', '2', '1', '0']) { await T(page, `[data-v="${v}"]`).tap(); await page.waitForTimeout(150); await expect.poll(() => boyoq(page, '.kst .kat canvas')).toBeGreaterThan(.05); }
  // yaqinlashtirilgan chizma ekrandan chiqib ketmaydi
  const q = (await T(page, '.kat').boundingBox())!; await page.mouse.dblclick(q.x + 200, q.y + 300); await page.waitForTimeout(700); await page.mouse.move(200, 400); await page.mouse.down(); for (let k = 0; k < 12; k++) await page.mouse.move(200 + k * 60, 400 + k * 60); await page.mouse.up(); await page.waitForTimeout(700); expect(await boyoq(page, '.kst .kat canvas')).toBeGreaterThan(.03);
  await T(page, '#ksTarmoq').tap(); await expect.poll(async () => { const s = await S(page); return s.showU && s.U.length; }).toBeGreaterThan(3); await expect(T(page, '.trm')).toBeVisible(); await expect.poll(() => yomon(page)).toEqual([]);
  await T(page, '#ksMenyu').tap(); await T(page, '#ksToliq').tap(); await expect(page.locator('.ws-b')).toBeVisible({ timeout: 20_000 }); await page.locator('#ksQayt').tap(); await expect(T(page, '.zq').first()).toBeVisible({ timeout: 20_000 }); expect(errs).toEqual([]);
});

test('Koʻchasoz telefonda: loyiha koʻchasi oʻzgarib, Master rejaga qoʻllanadi', async ({ page }) => {
  test.setTimeout(200_000); const errs = xatolar(page); await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.setInputFiles('#file', { name: 'e.archemistry.json', mimeType: 'application/json', buffer: readFileSync(ETALON) }); await page.waitForFunction(() => (window as any).__mr?.last && document.querySelector('.tel .tel-past'), null, { timeout: 90_000 });
  const pid = await page.evaluate(() => (window as any).__mr.store.doc.id); await page.waitForTimeout(2500); await och(page, `&p=${pid}`);
  await expect.poll(async () => (await S(page)).PJ?.length ?? 0, { timeout: 15_000 }).toBeGreaterThan(0); await expect(T(page, '#ksQolla')).toBeHidden();
  await T(page, '.tel-nom').tap(); await expect(T(page, '.kand button').first()).toBeVisible(); await page.waitForTimeout(400); await expect.poll(() => yomon(page)).toEqual([]); await T(page, '.kand button').first().tap(); await page.waitForTimeout(1000);
  await T(page, '.zq').first().locator('.znm').tap(); await page.waitForTimeout(400); await T(page, '.zq.ochiq [role=slider]').focus(); await page.keyboard.press('ArrowRight'); await expect(T(page, '#ksQolla')).toBeVisible(); await expect.poll(() => yomon(page)).toEqual([]);
  await page.waitForTimeout(300); await T(page, '#ksQolla').tap(); await expect.poll(() => page.evaluate(p => Object.keys(JSON.parse(localStorage.getItem(`ks-apply@${p}`) ?? '{}')).length, pid)).toBe(1); await expect(T(page, '#ksQolla')).toBeHidden(); expect(errs).toEqual([]);
});
