import { test, expect as kut } from './fx';
const expect = kut.configure({ timeout: 45_000 });   // CI da videokarta yoʻq — sahna sekin chiziladi

/** Koʻchasoz B · Aksonometriya (25.12: alohida «3D» yoʻq, modellar shu yerda): aylantirish, masshtab, yer osti qatlami, «Chizma» uslubi, PNG */
type P = import('@playwright/test').Page;
const och = async (page: P, lang = 'uz') => {
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(l => localStorage.setItem('mr-lang', l), lang);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./kochasoz.html?asosiy=1&beta=0#/b');
  await expect(page.locator('.ws-b')).toBeVisible();
  await page.evaluate(() => (window as any).__ks.m.inst.setState({ view: 2 }));
  await expect(page.locator('[data-axo3d][data-tayyor]')).toBeVisible({ timeout: 45_000 });
};
const rasm = (page: P) => page.evaluate(() => (document.querySelector('[data-axo3d] canvas') as HTMLCanvasElement).toDataURL('image/png').length);

test('B · Aksonometriya: chiziladi, aylanadi, yaqinlashadi; «Chizma» va Rejada olib tashlanadi', async ({ page }) => {
  test.setTimeout(240_000);
  await och(page);
  const w = page.locator('[data-axo3d]'), cv = w.locator('canvas');
  await expect(w.locator('.cap')).toContainText('Aksonometriya');
  expect(Number(await w.getAttribute('data-uchburchak'))).toBeGreaterThan(20_000);
  const a = await rasm(page), b = (await cv.boundingBox())!; expect(a).toBeGreaterThan(50_000);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 160, b.y + b.height / 2, { steps: 3 }); await page.mouse.up();
  await expect.poll(() => rasm(page), { timeout: 20_000 }).not.toBe(a);
  await w.locator('[data-zm3=in]').click(); await expect(w.locator('.pct')).toHaveText('125%');
  await w.locator('[data-zm3=fit]').click(); await expect(w.locator('.pct')).toHaveText('100%');
  await w.locator('[data-axoq]').click(); await expect(w.locator('[data-axoq]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.ws-b main .seg button', { hasText: 'Chizma' }).click(); await expect(w).toHaveCount(0);
  await page.locator('.ws-b main .seg button', { hasText: 'Rangli' }).click(); await expect(w).toBeVisible();
  await page.locator('.ws-b main .seg button', { hasText: 'Reja' }).click(); await expect(w).toHaveCount(0);
});

test('B · Aksonometriya: PNG eksport va ruscha', async ({ page }) => {
  test.setTimeout(240_000);
  await och(page, 'ru');
  await expect(page.locator('[data-axo3d] .cap')).toContainText('Перетащите');
  await page.locator('[data-ksexp]').click();
  const dl = page.waitForEvent('download', { timeout: 45_000 });
  await page.locator('.ks-menu button', { hasText: 'PNG 2×' }).click();
  expect((await dl).suggestedFilename()).toMatch(/\.png$/);
});
