import { test, expect as kut } from './fx';
const expect = kut.configure({ timeout: 45_000 });   // CI da videokarta yoʻq — sahna sekin chiziladi
/** Koʻchasoz B · Koʻz balandligi (25.12, egasi soʻradi): piyoda, bola, velosipedchi, haydovchi koʻrinishlari — modellar bilan; yurish, qarash, «Chizma» uslubi */
test('B · Koʻz balandligi: toʻrt kuzatuvchi, yurish va qaytish', async ({ page }) => {
  test.setTimeout(240_000); await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem('mr-lang', 'uz')); await page.goto('./kochasoz.html?asosiy=1&beta=0#/b');
  const tg = (t: string) => page.locator('.ws-b main .seg button', { hasText: t }), w = page.locator('[data-axo3d]'), cap = w.locator('.cap');
  await tg('Koʻz balandligi').click(); await expect(w).toHaveAttribute('data-tayyor', '1', { timeout: 30_000 }); await expect(cap).toContainText('Piyoda koʻzi · 1,6 m'); await expect(w.locator('.qb')).toBeHidden();
  for (const [k, t] of [['4', 'Bola koʻzi · 1 m'], ['5', 'Velosipedchi koʻzi · 1,45 m'], ['6', 'Haydovchi koʻzi · 1,15 m']]) { await w.locator(`[data-koz="${k}"]`).click(); await expect(cap).toContainText(t); await expect(tg('Koʻz balandligi')).toHaveAttribute('aria-pressed', 'true'); }
  const z = await w.getAttribute('data-kozz'); await w.locator('[data-zm3=in]').click(); await expect(w).not.toHaveAttribute('data-kozz', z!); await w.locator('[data-zm3=fit]').click(); await expect(w).toHaveAttribute('data-kozz', z!);
  await tg('Chizma').click(); await expect(w).toHaveCount(0); await tg('Rangli').click(); await expect(cap).toContainText('Haydovchi');
  await tg('Aksonometriya').click(); await expect(cap).toContainText('Aksonometriya'); await expect(w.locator('.kz')).toBeHidden(); await tg('Kesim').click(); await expect(w).toHaveCount(0);
});
