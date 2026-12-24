import { test, expect, type Page } from './fx';
import { mock, newStore } from './jamoa_fx';
import { readFileSync } from 'fs';

/* 23.12 (egasi: «Ilova kodini boshlasa boʻladi») — Master reja planshetda: ish.
   Qabul testi: barmoq suradi, qalam chizadi; qadamlar bitta ustunda, panel chizmani yopmaydi, raqamlar Labning oʻz hisobidan. */
const ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });

const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
async function och(page: Page): Promise<void> {
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'e.archemistry.json', mimeType: 'application/json', buffer: readFileSync(ETALON) });
  await page.waitForFunction(() => (window as any).__mr?.last && document.querySelector('.plan-ekran .pl-raqam b'), null, { timeout: 90_000 });
  await page.waitForTimeout(900);
}
/** sahnaning ochiq qismi: qadam ustuni, panel va tepa chiziqdan tashqari */
const ochiq = (page: Page) => page.evaluate(() => { const I = (window as any).__mr.scene.viewInset; return { x0: I.left, y0: I.top, x1: innerWidth - I.right, y1: innerHeight - I.bottom }; });
const sigdi = (page: Page) => page.evaluate(() => { const m = (window as any).__mr, d = m.store.doc, I = m.scene.viewInset, kx = 111320 * Math.cos(d.origin[1] * Math.PI / 180);
  return d.site.rings[0].every((a: number[]) => { const s = m.scene.toScreen((a[0] - d.origin[0]) * kx, (a[1] - d.origin[1]) * 111320, 0); return s.x > I.left && s.x < innerWidth - I.right && s.y > I.top && s.y < innerHeight - I.bottom; }); });
/** `ichida` — boshqaruv ekran ichida va barmoqqa yetarli */
const yomon = (page: Page) => page.evaluate(() => { const out: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.pl-ust button, .rail button, .pl-qvt, .mapctl button, .stage > .seg button')) {
  const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') continue; const n = e.ariaLabel || e.textContent;
  if (r.left < -.5 || r.right > innerWidth + .5 || r.top < -.5 || r.bottom > innerHeight + .5) out.push(`chiqdi: ${n}`); if (r.height < 43.5 || r.width < 43.5) out.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${n}`); }
  if (document.documentElement.scrollWidth > innerWidth) out.push('yon skroll'); return out; });
const qadam = (page: Page): Promise<string> => page.evaluate(() => (window as any).__mr.step.id);
async function chiz(page: Page, P: [number, number][]): Promise<void> { const c = await page.context().newCDPSession(page), t = (type: string, p?: [number, number]) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] } as never);
  await t('touchStart', P[0]); for (const p of P.slice(1)) await t('touchMove', p); await t('touchEnd'); }
const oraliq = (a: [number, number], b: [number, number], n = 12): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);

for (const [nom, w, h] of [['yotiq', 1180, 820], ['tik', 820, 1180]] as const) test(`planshet ${nom}: chizma ochiq joyda, hamma tugma barmoqqa mos, raqamlar Labniki`, async ({ page }) => {
  test.setTimeout(150_000); await page.setViewportSize({ width: w, height: h }); const errs = xatolar(page); await och(page);
  expect(await yomon(page)).toEqual([]);
  await expect.poll(() => sigdi(page), { timeout: 8000 }).toBe(true);
  const s = await page.evaluate(() => { const d = (window as any).__mr.last.d; return { apt: d.apartments, gfa: Math.round(d.gfa / 100) / 10, z: Math.round(d.housingDensity) }; });
  const son = async (k: string) => Number((await page.locator(`.pl-raqam [data-son=${k}]`).innerText()).replace(/[^\d,]/g, '').replace(',', '.'));
  expect(await son('apt')).toBe(s.apt); expect(await son('gfa')).toBe(s.gfa); expect(await son('zich')).toBe(s.z);
  await expect(page.locator('.rail [data-step]')).toHaveCount(13);
  expect(errs).toEqual([]);
});

test('planshet: paneldagi ikki tanlovli tugma oʻz qatoriga sigʻadi, pastki yozuvga tegmaydi', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 }); await page.goto('./#/yangi');
  const seg = page.locator('.panel.sp .seg:visible'); await expect(seg.first()).toBeVisible();
  const chiq = await seg.evaluateAll(a => a.flatMap(s => [...s.children].map(b => Math.round(b.getBoundingClientRect().bottom - s.getBoundingClientRect().bottom))));
  expect(Math.max(...chiq)).toBeLessThanOrEqual(0);
});

test('planshet: qadamlar ustunida barmoq surilsa nomi chiqadi, qoʻyib yuborilganda oʻsha qadam ochiladi', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page);
  await page.locator('.rail [data-step=uchastka]').tap(); await expect.poll(() => qadam(page)).toBe('uchastka');
  const m = (id: string) => page.locator(`.rail [data-step=${id}]`).boundingBox().then(b => [b!.x + b!.width / 2, b!.y + b!.height / 2] as [number, number]);
  const a = await m('uchastka'), b = await m('hajm'), c = await page.context().newCDPSession(page), t = (type: string, p?: number[]) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] } as never);
  await t('touchStart', a); for (const p of oraliq(a, b)) await t('touchMove', p);
  await expect(page.locator('.pl-qn.bor')).toHaveText('Hajmlar'); expect(await qadam(page)).toBe('uchastka');
  await t('touchEnd'); await expect.poll(() => qadam(page)).toBe('hajm'); await expect(page.locator('.pl-qn.bor')).toHaveCount(0);
  await page.locator('.rail [data-step=kocha]').tap(); await expect.poll(() => qadam(page)).toBe('kocha');
  expect(errs).toEqual([]);
});

test('planshet: qalam koʻcha chizadi, bekor qilinadi; barmoq faqat suradi', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page); await page.locator('.rail [data-step=kocha]').tap(); await page.waitForTimeout(500);
  const o = await ochiq(page), y = (o.y0 + o.y1) / 2 + 40, P = oraliq([o.x0 + 170, y], [o.x1 - 170, y + 30], 24), n = () => page.evaluate(() => (window as any).__mr.store.doc.streets.length), n0 = await n();
  await chiz(page, P); await page.waitForTimeout(400); expect(await n()).toBe(n0);
  await page.locator('#plUy').tap(); await page.waitForTimeout(700);
  await page.locator('#plQalam').tap(); await expect(page.locator('#plQalam')).toHaveAttribute('aria-pressed', 'true');
  await chiz(page, P); await expect.poll(n).toBe(n0 + 1);
  await page.locator('#plBekor').tap(); await expect.poll(n).toBe(n0);
  expect(errs).toEqual([]);
});

test('planshet: yopiq aylana izoh ochadi, izoh oʻsha joyga bogʻlanadi', async ({ page }) => {
  test.setTimeout(240_000); const errs = xatolar(page), st = newStore(); await mock(page, st, 'ali@mail.uz'); await och(page);
  await page.locator('#plYana').tap(); await page.locator('.pl-yana #teamPop').tap(); await page.locator('#shareBtn').tap();
  await page.locator('#shareDlg #shareToCloud').tap(); await page.locator('#shareEmail').fill('sami@mail.uz'); await page.locator('#shareAdd').tap(); await expect(page.locator('#shareMembers li')).toHaveCount(1); await page.locator('#shareClose').tap();
  const o = await ochiq(page), cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2; await page.locator('#plQalam').tap();
  await chiz(page, Array.from({ length: 30 }, (_, i) => [cx + 60 * Math.cos(i / 29 * 6.2), cy + 60 * Math.sin(i / 29 * 6.2)] as [number, number]));
  await page.locator('#tmNewText').fill('Shu hovliga soya yetadimi?'); await page.locator('#tmNewSend').tap();
  await expect.poll(() => st.comments.length).toBe(1);
  const a = st.comments[0].anchor as { x: number; y: number }, q = await page.evaluate(([x, y]) => (window as any).__mr.scene.pick(x, y), [cx, cy]);
  expect(Math.hypot(a.x - q[0], a.y - q[1])).toBeLessThan(6);
  expect(errs).toEqual([]);
});

test('planshet: bino yonidagi chizgʻich qavatni oʻzgartiradi', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page); await page.locator('.rail [data-step=hajm]').tap(); await page.waitForTimeout(700);
  const b = await page.evaluate(() => { const m = (window as any).__mr, d = m.store.doc, I = m.scene.viewInset, kx = 111320 * Math.cos(d.origin[1] * Math.PI / 180);
    for (const b of d.buildings) { const n = b.footprint.length, x = b.footprint.reduce((s: number, p: number[]) => s + (p[0] - d.origin[0]) * kx, 0) / n, y = b.footprint.reduce((s: number, p: number[]) => s + (p[1] - d.origin[1]) * 111320, 0) / n, s = m.scene.toScreen(x, y, 0);
      if (s.x > I.left + 40 && s.x < innerWidth - I.right - 120 && s.y > I.top + 60 && s.y < innerHeight - I.bottom - 60 && document.elementFromPoint(s.x, s.y)?.tagName === 'CANVAS' && m.scene.pickBuilding(s.x, s.y) === b.id) return { id: b.id, x: s.x, y: s.y, f: b.floors }; } throw new Error('bino topilmadi'); });
  await page.touchscreen.tap(b.x, b.y); const q = page.locator('.pl-qvt [role=slider]'); await expect(q).toHaveAttribute('aria-valuenow', String(b.f));
  await q.focus(); await page.keyboard.press('ArrowUp');
  await expect.poll(() => page.evaluate(id => (window as any).__mr.store.doc.buildings.find((x: { id: string }) => x.id === id).floors, b.id)).toBe(b.f + 1);
  await page.locator('#plBekor').tap(); await expect(q).toHaveAttribute('aria-valuenow', String(b.f));
  expect(errs).toEqual([]);
});

test('planshet: panel chap qoʻlga oʻtadi, «Toʻliq koʻrinish» kompyuterdagi ekranni ochadi', async ({ page }) => {
  test.setTimeout(200_000); await och(page);
  const p = () => page.locator('.panel.sp').boundingBox(); expect((await p())!.x).toBeGreaterThan(800);
  await page.locator('#plYana').tap(); await page.locator('#plChap').tap(); await expect.poll(async () => (await p())!.x).toBeLessThan(5);
  await expect.poll(() => sigdi(page), { timeout: 8000 }).toBe(true); expect(await yomon(page)).toEqual([]);
  await page.locator('#plYana').tap(); await page.locator('#plToliq').tap();
  await page.waitForFunction(() => (window as any).__mr?.last && !document.querySelector('.plan-ekran'), null, { timeout: 90_000 });
  await expect(page.locator('.top .seg')).toBeVisible(); await page.locator('#plQayt').tap();
  await expect(page.locator('.pl-ust')).toBeVisible({ timeout: 90_000 });
});
