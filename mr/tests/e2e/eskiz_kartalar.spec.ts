import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** Eskizlar 2-bosqich (10.12.2026): sahna pastidagi kartalar va solishtirish jadvali */
const F = 'tests/fixtures/etalon/etalon-mu.archemistry.json';
const shot = process.env.ESKIZ_SHOT;

test('eskiz kartalari va solishtirish', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'mu.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(F) });
  await expect(page).toHaveURL(/#\/p\/p_/);
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.waitForFunction(() => !!(window as any).__mr.last?.d?.gfa, undefined, { timeout: 90000 });
  // B — A dan nusxa, qavatlar +4; C — toza
  await page.click('#eskizPop'); await page.click('#eskCopy');
  await page.evaluate(() => { const m = (window as any).__mr; for (const b of m.store.doc.buildings) m.store.dispatch({ type: 'updateBuilding', id: b.id, patch: { floors: b.floors + 4 } }); });
  await page.click('#eskizPop'); await page.click('#eskNew');
  await page.click('#eskizPop'); await page.click('#eskCards');
  const cards = page.locator('.eskc');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(2)).toHaveAttribute('data-on', '');
  // A va B hisoblanadi (alohida workerda)
  await expect(cards.nth(0).locator('.eskc-k')).not.toContainText('…', { timeout: 90000 });
  await expect(cards.nth(1).locator('.eskc-k')).not.toContainText('…', { timeout: 90000 });
  const gfa = async (i: number) => Number((await cards.nth(i).locator('.eskc-k b').first().innerText()).replace(/\D/g, ''));
  expect(await gfa(1)).toBeGreaterThan(await gfa(0) * 1.3);
  await expect(cards.nth(2)).toContainText('Boʻsh');
  // belgilash: A va B — solishtirishga, C — yoʻq
  const pick = async (i: number, on: boolean) => { const t = cards.nth(i).locator('.eskc-tick'); if ((await t.getAttribute('aria-pressed')) !== String(on)) await t.click(); await expect(t).toHaveAttribute('aria-pressed', String(on)); };
  await pick(2, false); await pick(0, true); await pick(1, true);
  await expect(page.locator('#eskCmp')).toContainText('A ↔ B');
  if (shot) { await page.waitForTimeout(800); await page.screenshot({ path: `${shot}/kartalar.png` }); }
  await page.click('#eskCmp');
  const sh = page.locator('.eskc-sheet');
  await expect(sh).toBeVisible();
  await expect(sh.locator('.eskc-lbl').first()).toContainText('Umumiy maydon');
  await expect(sh.locator('.eskc-cell[data-best]').first()).toBeVisible();
  await expect(sh).toContainText('Smeta');
  if (shot) { await page.waitForTimeout(600); await page.screenshot({ path: `${shot}/solishtirish.png` }); }
  const n0 = await sh.locator('.eskc-lbl').count();
  await page.click('#eskDiff');
  expect(await sh.locator('.eskc-lbl').count()).toBeLessThan(n0);
  await page.keyboard.press('Escape');
  await expect(sh).toHaveCount(0);
  // kartani bosib eskizga oʻtish
  await cards.nth(0).locator('.eskc-th').click();
  await expect(cards.nth(0)).toHaveAttribute('data-on', '');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.eskizActive)).toBe(await page.evaluate(() => (window as any).__mr.store.doc.eskizlar[0].id));
  // yopish — qayta ochilganda eslab qolinadi
  await page.click('.eskc-x');
  await expect(cards).toHaveCount(0);
});
