import { test, expect } from './fx';

// 18.12 (egasi): chegarani kesib oʻtgan bino — markazi emas, izining yarmidan koʻpi uchastka ichida boʻlsa hisoblanadi
test('yarmidan koʻpi ichidagi bino saqlash/buzish roʻyxatiga kiradi', async ({ page, context }) => {
  const O = [69.2797, 41.3111], kx = 111_320 * Math.cos(O[1] * Math.PI / 180), ky = 111_132;
  const ll = (x: number, y: number) => ({ lon: O[0] + x / kx, lat: O[1] + y / ky });
  // A: 180..215 (57 % ichkarida), tashqi (x = 215) tomonida 12 ta qoʻshimcha nuqta — nuqtalar oʻrtachasi chegaradan tashqarida
  const outer = Array.from({ length: 12 }, (_, i) => ll(215, -10 + (i + 1) * 20 / 13));
  const A = [ll(180, -10), ll(215, -10), ...outer, ll(215, 10), ll(180, 10), ll(180, -10)];
  // B: 190..215 (40 % ichkarida) — hisoblanmaydi
  const B = [ll(190, 50), ll(215, 50), ll(215, 70), ll(190, 70), ll(190, 50)];
  const C = [ll(-6, -5), ll(6, -5), ll(6, 5), ll(-6, 5), ll(-6, -5)];
  await context.route(/interpreter/, r => r.fulfill({ json: { elements: [A, B, C].map((g, i) => ({ type: 'way', id: i + 1, tags: { building: 'yes' }, geometry: g })) } }));
  await context.route(/elevation-tiles|arcgisonline/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('#ctxLoad');
  await expect(page.locator('#ctxSt')).toContainText('3 bino', { timeout: 15000 });
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '400'); await page.fill('#rh', '400'); await page.click('#rectSite');
  await page.click('[data-step=parsel]');
  await expect(page.locator('#demo')).toContainText('2 bino');
  await expect(page.locator('#demo')).toContainText('buziladi 2');
  await expect(page.locator('#demo')).toContainText('chegarani kesib oʻtadi 1');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
});
