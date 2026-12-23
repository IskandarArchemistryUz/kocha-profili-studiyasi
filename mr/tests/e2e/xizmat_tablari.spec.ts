import { test, expect, pickLang } from './fx';

/** Yagona ish muhiti, 1-bosqich (01.12.2026): yuqori panelda xizmat tablari — bitta bosishda shu loyihaning boshqa xizmati */
test('xizmat tablari: 6 ta (hamma sarlavhadagi tartibda; Yershunos va Dizayn-kodsiz — egasi, 23.12), nomi va izohi bilan; menyu oʻz joyida; tor ekranda yashirinadi', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  const tabs = page.locator('#svcTabs');
  await expect(tabs).toBeVisible();
  await expect(tabs.locator('.svctab')).toHaveCount(6);
  expect(await tabs.locator('.svctab').evaluateAll(a => a.map(b => [(b as HTMLElement).dataset.svc, b.getAttribute('aria-label')]))).toEqual([['ks', 'Koʻcha'], ['joy', 'Tahlil'], ['bin', 'Bino'], ['bg', 'Bogʻ'], ['chz', 'Albom'], ['ren', 'Render']]);
  await expect(page.locator('#svcTab-ks')).toHaveAttribute('title', /Koʻcha — Koʻcha kesimi/);
  // menyu avvalgidek ishlaydi (izohli roʻyxat)
  await page.click('#svcPop'); await expect(page.locator('#svcJoy')).toBeVisible(); await expect(page.locator('#svcBin')).toContainText('Binokor');
  // 23.12 (egasi): Master rejadan Yershunos va Dizayn-kodga oʻtilmaydi — menyuda ham, eksport qadamida ham
  await expect(page.locator('#svcYs, #svcDk')).toHaveCount(0); await page.keyboard.press('Escape');
  await page.evaluate(() => (window as any).__mr.closePop());
  await page.click('[data-step=eksport]'); await expect(page.locator('#exRen')).toBeVisible();
  await expect(page.locator('#exDk')).toHaveCount(0);
  // hech narsa paneldan chiqmaydi, oʻrtada zaxira qoladi
  const room = () => page.evaluate(() => { const t = document.querySelector('.top') as HTMLElement; return { sp: Math.round((t.querySelector('.spacer') as HTMLElement).getBoundingClientRect().width), over: t.scrollWidth - t.clientWidth }; });
  expect((await room()).sp).toBeGreaterThanOrEqual(48); expect((await room()).over).toBeLessThanOrEqual(1);
  // tor ekran: tablar yashirinadi, menyu qoladi; kengayganda qaytadi.
  // 07.12 (qobiq 1b): yuqori panel 15 → 8 — 1024 px da tablar endi sigʻadi; yashirinish chegarasi ~ 920 px
  await page.setViewportSize({ width: 900, height: 700 });
  await expect(tabs).toBeHidden(); await expect(page.locator('#svcPop')).toBeVisible();
  expect((await room()).sp).toBeGreaterThanOrEqual(16);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(tabs).toBeVisible();
  // ruscha: yorliqlar tarjima qilingan
  await pickLang(page, 'ru');
  await expect(page.locator('#svcTab-joy')).toHaveAttribute('aria-label', 'Анализ');
});

test('xizmat tablari: «Koʻcha» — Koʻchasoz shu loyihada; «Bogʻ» — Bogʻshunos shu loyihada; «Albom» — Chizmadon', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/fonts\.g/, r => r.abort());
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.waitForURL(/#\/p\/p_/);
  const pid = page.url().split('#/p/')[1];
  await page.click('#svcTab-ks');
  await page.waitForURL(new RegExp(`kochasoz\\.html\\?p=${pid}`));
  await expect(page.locator('#mrBack')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#projWin')).toHaveCount(0);   // loyihalar «eshigi» chiqmaydi — loyiha maʼlum
  await page.goto(`./#/p/${pid}`); await expect(page.locator('#svcTabs')).toBeVisible({ timeout: 20_000 });
  await page.click('#svcTab-bg');
  await page.waitForURL(new RegExp(`bogshunos\\.html\\?p=${pid}`));
  await expect(page.locator('#projWin')).toHaveCount(0);
  await page.goto(`./#/p/${pid}`); await expect(page.locator('#svcTabs')).toBeVisible({ timeout: 20_000 });
  await page.click('#svcTab-chz');
  await expect(page.locator('#chStGo')).toBeVisible({ timeout: 20_000 });   // Chizmadon oynasi (boshlash ekrani)
});
