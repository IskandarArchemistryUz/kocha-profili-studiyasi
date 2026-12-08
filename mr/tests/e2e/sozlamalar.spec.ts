import { test, expect } from './fx';

/** 08.12 (egasi: «Claude dagi kabi bitta Sozlamalar oynasi»): ui/settings.ts — Master rejada «⋯» → Sozlamalar, loyihalar sahifasida bitta tugma */
test('sozlamalar: Master reja «⋯» → oyna, til, mavzu, kompaniya, Esc', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('kps_owner', '0'); localStorage.setItem('kps_auth', '0'); localStorage.setItem('mr-lang', 'uz'); });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('#prefPop'); await page.click('#setOpen');
  const D = page.locator('#settings');
  await expect(D).toBeVisible();
  await expect(D.locator('#setNav-korinish')).toHaveAttribute('aria-current', 'page');   // kirilmagan (hisob oʻchiq) — «Koʻrinish» dan
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/sozlamalar_korinish.png` });
  // mavzu: Tungi → <html data-theme=dark>
  await D.locator('#setTheme [data-theme-k=dark]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await D.locator('#setTheme [data-theme-k=light]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  // til: English → oyna va sarlavha inglizcha
  await D.locator('#setLang [data-lang=en]').click();
  await expect(page.locator('#setTitle')).toHaveText('Settings');
  await expect(D.locator('#setNav-kompaniya')).toContainText('Company');
  await D.locator('#setLang [data-lang=uz]').click();
  await expect(page.locator('#setTitle')).toHaveText('Sozlamalar');
  // kompaniya: saqlanmagan → saqlangan foizlar roʻyxati va oʻchirish
  await D.locator('#setNav-kompaniya').click();
  await expect(D.locator('#setCoNone')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('archemistry.costCompanyPct', JSON.stringify({ loyiha: { pct: 3 }, boshqaruv: { pct: 2.5 } })));
  await D.locator('#setNav-yordam').click(); await D.locator('#setNav-kompaniya').click();
  await expect(D.locator('#setCo .set-li')).toHaveCount(2);
  await expect(D.locator('#setCo [data-k=loyiha]')).toContainText('3');
  await D.locator('#setCoDel').click();
  await expect(D.locator('#setCoNone')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('archemistry.costCompanyPct'))).toBeNull();
  // yordam: tanishtiruv bor (Master reja)
  await D.locator('#setNav-yordam').click(); await expect(D.locator('#setTour')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(D).toHaveCount(0);
});

test('sozlamalar: loyihalar sahifasida bitta tugma — menyu va oyna', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('kps_owner', '0'); localStorage.setItem('kps_auth', '0'); localStorage.setItem('mr-lang', 'uz'); });
  await page.goto('./');
  await expect(page.locator('#homeTheme')).toHaveCount(0);   // alohida tema tugmasi yoʻq — menyuda
  await page.click('#homeMe');
  await expect(page.locator('.um-pop #homeLang')).toBeVisible(); await expect(page.locator('.um-pop #homeTheme')).toBeVisible();
  await page.locator('.um-pop #homeTheme [data-theme-k=dark]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.click('#homeSet');
  await expect(page.locator('#settings')).toBeVisible();
  await page.locator('#settings #setClose').click(); await expect(page.locator('#settings')).toHaveCount(0);
});
