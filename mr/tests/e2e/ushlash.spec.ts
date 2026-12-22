import { test, expect } from './fx';
import type { Page } from '@playwright/test';

/**
 * Koʻchani bosib ushlab turish (22.12, egasi: «koʻchani ushlab turib, uni faqat Koʻchasozga oʻtkazib tahrirlash mumkinmi? Koʻcha, daraxt, boshqa»):
 * ushlab turilsa — Koʻchasoz oynasi shu koʻcha bilan ochiladi; qisqa bosish avvalgidek kartani ochadi; qoʻl surilsa — sahna aylanadi.
 * Koʻchasozda daraxti olib tashlangan tasma Master reja sahnasida ham daraxtsiz qoladi.
 */
const boshla = async (page: Page): Promise<void> => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '200'); await page.fill('#rh', '160'); await page.click('#rectSite');
  await page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180); ed.store.dispatch({ type: 'addStreet', axis: [[o[0] - 60 / mx, o[1]], [o[0] + 60 / mx, o[1]]], profile: 'mahalla-15' }); });
  await page.click('[data-step=kocha]');
};
const scr = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> => page.evaluate(([x, y]) => (window as any).__mr.scene.toScreen(x, y, (window as any).__mr.scene.H(x, y) + 0.8), [x, y]);
const kamera = (page: Page): Promise<string> => page.evaluate(() => JSON.stringify((window as any).__mr.scene.getCamera()));
const daraxt = (page: Page): Promise<number> => page.evaluate(() => (window as any).__mr.streetTrees());

test('koʻcha ushlab turilsa — Koʻchasoz ochiladi; qisqa bosish kartani ochadi; surilsa — bekor', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await boshla(page);
  // ushlab turish: halqa chiqadi, keyin Koʻchasoz oynasi — oʻsha koʻcha bilan
  let s = await scr(page, 30, 0); await page.mouse.move(s.x, s.y); await page.mouse.down();
  await expect(page.locator('.ushlash')).toBeVisible(); await expect(page.locator('#ksWin')).toBeVisible();
  await page.mouse.up(); await expect(page.locator('.ushlash')).toHaveCount(0);
  await expect(page.locator('#ksWin')).toBeVisible(); await expect(page.locator('.ksw-hd b')).toHaveText('Koʻcha 1');
  await expect(page.locator('#klKarta')).toHaveCount(0);   // qoʻyib yuborish — alohida bosish emas
  await page.keyboard.press('Escape'); await expect(page.locator('#ksWin')).toHaveCount(0);
  // sahna yana aylanadi: ushlab turib surilsa — oyna ham, halqa ham yoʻq
  const k0 = await kamera(page); s = await scr(page, 30, 0); await page.mouse.move(s.x, s.y); await page.mouse.down(); await page.mouse.move(s.x + 80, s.y + 30, { steps: 4 });
  await page.waitForTimeout(800); await expect(page.locator('.ushlash')).toHaveCount(0); await expect(page.locator('#ksWin')).toHaveCount(0); await page.mouse.up();
  expect(await kamera(page)).not.toBe(k0);
  // qisqa bosish — karta
  s = await scr(page, 30, 0); await page.mouse.click(s.x, s.y); await expect(page.locator('#klKarta')).toBeVisible(); await expect(page.locator('#ksWin')).toHaveCount(0);
  await page.click('#klX');
  // koʻchadan tashqarida ushlab turish — hech narsa
  s = await scr(page, 30, 45); await page.mouse.move(s.x, s.y); await page.mouse.down(); await page.waitForTimeout(800);
  await expect(page.locator('.ushlash')).toHaveCount(0); await expect(page.locator('#ksWin')).toHaveCount(0); await page.mouse.up();
  // boshqa qadamda ham shu harakat
  await page.click('[data-step=hajm]'); s = await scr(page, 30, 0); await page.mouse.move(s.x, s.y); await page.mouse.down();
  await expect(page.locator('#ksWin')).toBeVisible(); await page.mouse.up();
  await expect(page.locator('.rail [data-step=hajm]')).toHaveAttribute('aria-current', 'step');
  expect(errs).toEqual([]);
});

test('Koʻchasozda daraxt olib tashlansa — Master reja sahnasida ham yoʻqoladi', async ({ page }) => {
  test.setTimeout(90_000);
  await boshla(page); expect(await daraxt(page)).toBeGreaterThan(5);
  const s = await scr(page, 30, 0); await page.mouse.move(s.x, s.y); await page.mouse.down(); await expect(page.locator('#ksWin')).toBeVisible(); await page.mouse.up();
  await expect.poll(() => !!page.frame({ url: /kochasoz\.html/ })).toBe(true); const f = page.frame({ url: /kochasoz\.html/ })!;
  await f.waitForFunction(() => (window as any).__ks?.id === 'b'); await expect(page.locator('#kswApply')).toBeEnabled();
  await f.evaluate(() => { const i = (window as any).__ks.m.inst; i.setState({ els: i.state.els.map((e: any) => [e[0], e[1], { ...e[2], daraxt: false }]) }); });
  await expect(page.locator('#kswSt')).toContainText('qoʻllanmagan'); await page.click('#kswApply');
  await expect(page.locator('#ksWin')).toHaveCount(0); await expect.poll(() => daraxt(page)).toBe(0);
  await page.click('#undo'); await expect.poll(() => daraxt(page)).toBeGreaterThan(5);
});
