import { test, expect } from './fx';

/** 17.12 (egasi: «binoni suring — shamol darhol qayta hisoblanadi»): «Quyosh va shamol» qadamida jonli oqim —
 *  Joyshunos «Zich oqim» modeli (videokartada), tanlangan yoʻnalish boʻyicha; bino oʻzgarsa, yoʻnalish oʻzgarsa qayta hisoblanadi;
 *  boshqa qadamga oʻtilsa olib tashlanadi. Shader xatosi konsolga chiqadi. */
type Ed = { windLive: { ok: boolean; count: number; builds: number } | null; scene: { renderer: { debug: { checkShaderErrors: boolean } } }; store: { doc: { buildings: { id: string }[] }; dispatch: (a: unknown) => void } };

test('shamol: jonli oqim — bino oʻzgarsa qayta hisoblanadi', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && /Shader|WebGL|THREE/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as unknown as { __mr?: Ed }).__mr?.store);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.click('[data-step=quyosh]');
  await expect(page.locator('#windBox')).toContainText('Tashkent', { timeout: 15000 });
  await page.evaluate(() => { (window as unknown as { __mr: Ed }).__mr.scene.renderer.debug.checkShaderErrors = true; });
  await expect(page.locator('#windLive button')).toHaveText(['Oʻchiq', 'Jonli oqim']);
  await page.locator('#windLive button', { hasText: 'Jonli oqim' }).click();
  const st = () => page.evaluate(() => { const w = (window as unknown as { __mr: Ed }).__mr.windLive; return w ? { ok: w.ok, n: w.count, b: w.builds } : null; });
  await expect.poll(st, { timeout: 20_000 }).not.toBeNull();
  const s0 = (await st())!;
  test.skip(!s0.ok, 'Bu brauzerda WebGL2 suzuvchi teksturasi yoʻq');
  await expect.poll(async () => (await st())?.n ?? 0, { timeout: 20_000 }).toBeGreaterThan(5000);
  if (process.env.SHOT_DIR) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.SHOT_DIR}/mr_jonli_shamol.png` }); }
  const b0 = (await st())!.b;
  // bino olib tashlandi → 350 ms dan keyin qayta hisob
  await page.evaluate(() => { const e = (window as unknown as { __mr: Ed }).__mr; e.store.dispatch({ type: 'removeBuilding', id: e.store.doc.buildings[0].id }); });
  await expect.poll(async () => (await st())?.b ?? 0, { timeout: 10_000 }).toBeGreaterThan(b0);
  // hisob yoʻnalishi oʻzgardi → qayta hisob
  const b1 = (await st())!.b;
  await page.selectOption('#windDir', '270');
  await expect.poll(async () => (await st())?.b ?? 0, { timeout: 10_000 }).toBeGreaterThan(b1);
  // boshqa qadam — qatlam olib tashlanadi
  await page.click('[data-step=hajm]');
  await expect.poll(st, { timeout: 5000 }).toBeNull();
  expect(errs).toEqual([]);
});
