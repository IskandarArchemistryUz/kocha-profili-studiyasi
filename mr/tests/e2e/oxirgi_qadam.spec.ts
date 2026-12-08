import { test, expect } from './fx';

/** 03.12 audit: oxirgi qadamda oʻchiq «Keyingi» oʻrniga «Tayyor» — loyihalar roʻyxatiga qaytadi */
test('13-qadam (eksport): «Tayyor» loyihalarga qaytaradi', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=tekshiruv]');
  await expect(page.locator('.panel.sp footer #stepDone')).toHaveCount(0);
  await page.click('[data-step=eksport]');
  const done = page.locator('.panel.sp footer #stepDone');
  await expect(done).toBeEnabled();
  await expect(page.locator('.panel.sp footer button[disabled]')).toHaveCount(0);
  await done.click();
  await expect(page).toHaveURL(/#\/?$/);
});
