import { test, expect, type Page } from './fx';
import path from 'node:path';

/** 22.12: tanishtiruv va tugma izohlari qaytadan — chizma bir marta yurib toʻxtaydi, raqamlar chap ustun bilan bir xil, yopilganda foydalanuvchi oʻz qadamiga qaytadi */
const och = async (page: Page): Promise<void> => {
  await page.goto('./'); await page.locator('#file').setInputFiles(path.join(import.meta.dirname, '../fixtures/etalon/etalon-mu.archemistry.json'));
  await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 60_000 });
};
/** chizmada fondan boshqa piksellar ulushi, % */
const siyoh = (page: Page, q: string): Promise<number> => page.locator(q).evaluate((c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 24) n++; return 400 * n / d.length; });

test('tanishtiruv: 10 oyna noutbuk ekraniga sigʻadi, raqamlar chap ustunniki, yopilganda oldingi qadam', async ({ page }) => {
  test.setTimeout(150_000); await page.setViewportSize({ width: 1024, height: 498 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await och(page);
  const qadam = () => page.evaluate(() => document.querySelector<HTMLElement>('.rb[data-step][aria-current=step]')?.dataset.step); await page.evaluate(() => document.querySelector<HTMLElement>('.rb[data-step="hajm"]')!.click()); await expect.poll(qadam).toBe('hajm');
  await page.locator('#tourBtn').click();
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.tour-n')).toHaveText(`${i} / 10`); await expect(page.locator('.tour-card[data-tugadi]')).toBeVisible();   // harakat kamaytirilgan: tugallangan chizma darhol
    expect(await siyoh(page, '.tour-chizma canvas'), `${i}-oyna chizmasi boʻsh`).toBeGreaterThan(2);
    const k = (await page.locator('.tour-card').boundingBox())!; expect(k.y, `${i}`).toBeGreaterThanOrEqual(0); expect(k.y + k.height, `${i}`).toBeLessThanOrEqual(498);
    if (i === 9) {
      const q = await page.locator('.tour-yol button').evaluateAll(B => B.map(b => { const e = b as HTMLElement; return [e.dataset.id, e.querySelector('.tour-r')!.textContent, document.querySelector(`.rb[data-step="${e.dataset.id}"]`)!.textContent!.match(/\d+/)![0]]; }));
      expect(q.length).toBe(5); for (const [id, a, b] of q) expect(a, id!).toBe(b);
      await page.locator('.tour-yol button[data-id="tekshiruv"]').click(); await expect(page.locator('.tour-card[data-tugadi]')).toBeVisible({ timeout: 10_000 });   // bosilsa — harakat kamaytirilgan boʻlsa ham shu bosqich yuradi
      await expect(page.locator('.tour-yol button[aria-current]')).toHaveAttribute('data-id', 'tekshiruv');
      const t = (await page.locator('.rb[data-step="tekshiruv"]').boundingBox())!; expect(t.y + t.height).toBeLessThanOrEqual(498);
    }
    if (i < 10) await page.keyboard.press('ArrowRight');
  }
  await page.keyboard.press('Escape'); await expect(page.locator('.tour-root')).toHaveCount(0); expect(await qadam()).toBe('hajm');
  expect(await page.evaluate(() => [document.scrollingElement!.scrollLeft, document.scrollingElement!.scrollTop, document.body.scrollLeft])).toEqual([0, 0, 0]);
});

test('izoh: chizma bir marta yurib toʻxtaydi; planshetda bosib turilsa izoh chiqadi, tugma ishga tushmaydi', async ({ page }) => {
  test.setTimeout(120_000); await och(page);
  const b = (await page.locator('[data-tool="measure"]').boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y - 90); await page.mouse.move(x, y, { steps: 4 }); await expect(page.locator('.tip-card canvas')).toBeVisible({ timeout: 3000 });
  const rasm = () => page.locator('.tip-card canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL()); const boshi = await rasm(); await page.waitForTimeout(4500); const oxiri = await rasm(); expect(oxiri).not.toBe(boshi); await page.waitForTimeout(600); expect(await rasm()).toBe(oxiri);
  await page.mouse.move(x, y - 160, { steps: 3 }); await expect(page.locator('.tip-card')).toHaveCount(0);
  const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const teg = async (ms: number): Promise<void> => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(300); };
  const rejim = () => page.evaluate(() => (window as any).__mr.mode); await teg(900); await expect(page.locator('.tip-card')).toBeVisible(); expect(await rejim()).not.toBe('measure');
  await teg(60); expect(await rejim()).toBe('measure');
});
