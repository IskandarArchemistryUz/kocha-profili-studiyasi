import { test, expect, pickLang, sceneSettings, closeSettings } from './fx';

/** 04.11: «Sodda / Toʻliq» kaliti qoʻshilgach yuqori panel 1024–1600 px da sigʻadi (oʻzbek, rus va qozoq tilida) — hech bir tugma chetdan chiqmaydi */
// 04.11: kirill (ru, kk, uk) — Golos Text (Archivo da kirill yoʻq; avval tizim shrifti — kompyuterga qarab har xil, CI da qozoq harflari juda keng)
for (const lang of ['uz', 'ru', 'kk'] as const) for (const w of [1024, 1280, 1366, 1440, 1600]) test(`yuqori panel sigʻadi · ${lang} · ${w}px`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 800 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForTimeout(300);
  if (lang !== 'uz') { await pickLang(page, lang); await page.waitForTimeout(500); }
  await page.evaluate(() => document.fonts.ready);
  if (lang !== 'uz') expect(await page.evaluate(() => [...document.fonts].some(f => f.family.replace(/"/g, '') === 'Golos Text' && f.status === 'loaded'))).toBe(true);
  const over = await page.evaluate(() => { const t = document.querySelector('.top') as HTMLElement, tr = t.getBoundingClientRect(); return [...t.querySelectorAll('button, a')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > tr.right + 0.5 || b.left < tr.left - 0.5); }).map(e => (e.textContent || e.id).trim().slice(0, 24)); });
  expect(over).toEqual([]);
  // CI shriftlari biroz kengroq — kamida 16 px zaxira (oraliq)
  expect(await page.evaluate(() => Math.round((document.querySelector('.top .spacer') as HTMLElement).getBoundingClientRect().width))).toBeGreaterThanOrEqual(16);
  // 07.12 (qobiq 1b): «Sodda / Toʻliq» yuqori paneldan «Uslub» menyusiga oʻtdi
  await expect(page.locator('.top #liteSeg')).toHaveCount(0);
  await sceneSettings(page); await expect(page.locator('#settings #liteSeg')).toBeVisible(); await closeSettings(page);   // 08.12: Sozlamalar › Koʻrinish
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/yuqori_${lang}_${w}.png`, clip: { x: 0, y: 0, width: w, height: 70 } });
});
