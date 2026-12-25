import { readFileSync } from 'node:fs';
import { test, expect } from './fx';
import { och, tayyor, xatolar } from './binokor-soxta';
import { yangi } from './binokor_fx';

/* 25.12.2026 (egasi panelidagi «Xatolar — 30 kun»): brauzerda uchragan xatolar qaytarilmasligi uchun. */
const autofill = () => { const e = new Event('keydown', { bubbles: true, cancelable: true }); (document.activeElement ?? document.body).dispatchEvent(e); document.body.dispatchEvent(new Event('keydown', { bubbles: true })); };

test('Master reja: 3D ochilmasa, tushunarli oyna chiqadi, tugmalari xato bermaydi', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store); await page.waitForTimeout(1500);
  await page.addInitScript(() => { const asl = HTMLCanvasElement.prototype.getContext; (HTMLCanvasElement.prototype as any).getContext = function (t: string, ...a: unknown[]) { return /webgl/.test(t) && !sessionStorage.getItem('gl-bor') ? null : (asl as any).call(this, t, ...a); }; });
  await page.reload();
  const oyna = page.locator('#glYoq'); await expect(oyna).toBeVisible(); await expect(oyna).toContainText('3D sahna ochilmadi');
  await expect(page.locator('[data-view=axo], #svcTab-ks')).toHaveCount(0);   // yarim yigʻilgan muharrir qolmaydi (setView, flush xatolari shundan edi)
  await expect(page.locator('.kb-parda:not(.ket)')).toHaveCount(0); expect(errs).toEqual([]);
  if (process.env.SHOT) await page.waitForTimeout(1500);   // parda erib ketguncha
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.evaluate(() => sessionStorage.setItem('gl-bor', '1')); await page.locator('#glQayta').click();
  await page.waitForFunction(() => !!(window as any).__mr?.scene); await expect(oyna).toHaveCount(0); expect(errs).toEqual([]);
});

test('Master reja: brauzer oʻzi toʻldirganda (tugmasiz keydown) xato chiqmaydi, klaviatura ishlayveradi', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.scene); await page.waitForTimeout(1000);
  await page.evaluate(autofill); expect(errs).toEqual([]);
  await page.locator('body').press('m'); await expect.poll(() => page.evaluate(() => (window as any).__mr.mode)).toBe('measure');
});

test('Binokor kompyuterda: tugmasiz keydown xato bermaydi', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page); await yangi(page);
  await page.evaluate(autofill); expect(errs).toEqual([]);
});

test.describe('telefon', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('Binokor: 3D va reja rasm boʻlib saqlanadi', async ({ page }) => {
    test.setTimeout(150_000); const errs = xatolar(page); await page.addInitScript(() => { (navigator as any).canShare = () => false; });
    await och(page, '.bktl');
    const rasm = async (): Promise<number> => {   // saqlangan rasmdagi oq boʻlmagan nuqtalar ulushi
      await page.locator('.bktl #binMenyu').tap(); await page.waitForTimeout(400); const y = page.waitForEvent('download', { timeout: 15_000 }); y.catch(() => undefined); await page.locator('#binRasm').tap(); const d = await y; expect(d.suggestedFilename()).toMatch(/\.png$/);
      const yol = await d.path(); if (process.env.SHOT_DIR) await d.saveAs(`${process.env.SHOT_DIR}/${Date.now()}.png`);
      return page.evaluate(async b => { const im = new Image(); im.src = `data:image/png;base64,${b}`; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d')!; g.drawImage(im, 0, 0); const p = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < p.length; i += 4) if (p[i] < 235 || p[i + 1] < 235 || p[i + 2] < 235) n++; return n / (p.length / 4); }, readFileSync(yol).toString('base64'));
    };
    expect(await rasm()).toBeGreaterThan(.03);
    await page.locator('.bktl [data-b=xona]').tap(); await tayyor(page, '.bktl'); await expect(page.locator('.bktl .reja .bkrj svg').first()).toBeVisible();
    expect(await rasm()).toBeGreaterThan(.03); expect(errs).toEqual([]);
  });
});
