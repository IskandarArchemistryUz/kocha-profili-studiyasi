import { test, expect, type Page } from './fx';
import path from 'node:path';

/** 22.12: Master reja ichidagi «Buyruq» paneli — taklif nusxada hisoblanadi, sonlari Labning oʻz hisobi bilan bir xil, joriy reja faqat «Qoʻllash» dan keyin oʻzgaradi */
/** Saytda sukut boʻyicha oʻchiq (agent/buyruq/yoqiq.ts) — bu sinovlar yoqilgan holatniki */
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('lab-buyruq', '1')));
type Q = [string, string, unknown];
const och = async (page: Page): Promise<void> => {
  await page.goto('./'); await page.locator('#file').setInputFiles(path.join(import.meta.dirname, '../fixtures/etalon/etalon-mu.archemistry.json'));
  await page.waitForFunction(() => (window as any).__mr?.last, null, { timeout: 60_000 }); await page.click('#buyruqTb'); await expect(page.locator('.bq-tay').first()).toBeVisible({ timeout: 60_000 });
};
const gfa = (page: Page) => page.evaluate(() => Math.round((window as any).__mr.last.d.gfa));
const taklif = async (page: Page, nom: RegExp): Promise<void> => { await page.locator('.bq-tay', { hasText: nom }).click(); await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 }); };

test('taklif joriy rejaga tegmaydi; qoʻllangach meʼyorlar panel bilan bir xil; bitta qadamda bekor boʻladi', async ({ page }) => {
  test.setTimeout(180_000); await och(page); const g0 = await gfa(page);
  await taklif(page, /3 qavat qoʻsh/);
  expect(await gfa(page)).toBe(g0);
  const x = await page.evaluate(() => { const p = (window as any).__mr.buyruq.x; return { g: Math.round(p.k.kpi.gfa) as number, r: p.k.rules.map((r: any) => [r.id, r.status, r.value ?? null]) as Q[] }; });
  expect(x.g).toBeGreaterThan(g0);
  await page.click('#bqQabul'); await expect.poll(() => gfa(page), { timeout: 60_000 }).toBe(x.g); await page.waitForFunction(() => (window as any).__mr.recSeq, null, { timeout: 60_000 }); await page.waitForTimeout(2500);
  const lab = new Map((await page.evaluate(() => (window as any).__mr.allRules().map((r: any) => [r.id, r.status, r.value ?? null]) as Q[])).map(r => [r[0], r]));
  const umumiy = x.r.filter(r => lab.has(r[0]));
  expect(umumiy.length).toBeGreaterThan(50);
  expect(umumiy.filter(r => { const y = lab.get(r[0])!; return y[1] !== r[1] || (typeof r[2] === 'number' && typeof y[2] === 'number' ? Math.abs(r[2] - y[2]) > 1e-6 * Math.max(1, Math.abs(r[2])) : r[2] !== y[2]); })).toEqual([]);
  await page.keyboard.press('Control+z'); await expect.poll(() => gfa(page), { timeout: 60_000 }).toBe(g0);
});

test('«Yangi eskizga»: joriy eskiz oʻzgarmaydi; server va model yoʻq boʻlsa erkin jumla qutisi chiqmaydi', async ({ page }) => {
  test.setTimeout(180_000); await och(page); const g0 = await gfa(page);
  await expect(page.locator('#bqMatn')).toBeHidden(); await expect(page.locator('.bq-yoq')).toBeVisible();
  await taklif(page, /qavatdan oshmasin/); await page.click('#bqEskiz');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.eskizlar?.length ?? 0), { timeout: 60_000 }).toBe(2);
  const e = await page.evaluate(() => (window as any).__mr.store.doc.eskizlar.map((z: any) => z.name) as string[]); expect(e[1]).toMatch(/qavatdan oshmaydi/i);
  await expect.poll(() => gfa(page)).toBeLessThan(g0);
});

/** Bosib turish (agent/buyruq/ushla, quti): ekrandagi obyektning oʻrtasiga yaqin nuqtasi muharrirning oʻzidan soʻraladi */
const ushla = async (page: Page, tur: 'bino' | 'kocha'): Promise<string> => {
  const p = await page.evaluate(tur => {
    const e = (window as any).__mr, cv = e.scene.renderer.domElement as HTMLElement, r = cv.getBoundingClientRect(), O: Record<string, [number, number][]> = {};
    for (let y = r.top + 90; y < r.bottom - 90; y += 14) for (let x = r.left + 20; x < r.right - 20; x += 14) { if (document.elementFromPoint(x, y) !== cv) continue; const u = e.obyektTop(x, y); if (u?.tur === tur) (O[u.ids[0]] ??= []).push([x, y]); }
    const [id, q] = Object.entries(O).sort((a, b) => b[1].length - a[1].length)[0], c = [0, 1].map(k => q.reduce((t, v) => t + v[k], 0) / q.length); return { id, xy: q.sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]))[0] };
  }, tur);
  await page.mouse.move(p.xy[0], p.xy[1]); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up(); await expect(page.locator('.oq-k')).toBeVisible({ timeout: 20_000 }); return p.id;
};
const qavatlar = (page: Page) => page.evaluate(() => (window as any).__mr.store.doc.buildings.map((b: any) => [b.id, b.floors]) as [string, number][]);

test('binoni bosib turib aytilgan buyruq faqat oʻsha binoga tegadi, bitta qadamda bekor boʻladi', async ({ page }) => {
  test.setTimeout(240_000); await och(page); await page.keyboard.press('Control+k'); const q0 = await qavatlar(page), id = await ushla(page, 'bino');
  await expect(page.locator('#buyruqTb')).toHaveAttribute('aria-pressed', 'false'); await page.locator('#oqMatn').fill('1 qavat qoʻsh'); await page.keyboard.press('Enter'); await expect(page.locator('#oqQabul')).toBeEnabled({ timeout: 90_000 });
  expect(await qavatlar(page)).toEqual(q0);   // taklif hali rejaga yozilmagan
  await page.click('#oqQabul'); await expect.poll(() => qavatlar(page), { timeout: 60_000 }).toEqual(q0.map(([b, n]) => [b, b === id ? n + 1 : n]));
  await expect(page.locator('.oq-k')).toContainText('Qoʻllandi'); await page.keyboard.press('Control+z'); await expect.poll(() => qavatlar(page), { timeout: 60_000 }).toEqual(q0);
  await page.keyboard.press('Escape'); await expect(page.locator('.oq')).toHaveCount(0);
});

test('koʻchani bosib turib: boshqa obyektga tegishli gap bajarilmaydi, rad etilgan taklif iz qoldirmaydi', async ({ page }) => {
  test.setTimeout(240_000); await och(page); await page.keyboard.press('Control+k'); const doc = () => page.evaluate(() => { const d = (window as any).__mr.store.doc; return JSON.stringify([d.streets, d.buildings, d.profiles]); }), d0 = await doc(); await ushla(page, 'kocha');
  await page.locator('#oqMatn').fill('2 qavat qoʻsh'); await page.keyboard.press('Enter'); await expect(page.locator('.oq-k')).toContainText('binoga tegishli', { timeout: 60_000 });
  await page.locator('#oqMatn').fill('20 m boʻlsin'); await page.keyboard.press('Enter'); await expect(page.locator('#oqQabul')).toBeEnabled({ timeout: 90_000 }); await expect(page.locator('.oq-k')).toContainText('20 m');
  await page.keyboard.press('Escape'); await expect(page.locator('#oqQabul')).toHaveCount(0); expect(await doc()).toBe(d0);
});
