import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';
import type { Page } from '@playwright/test';

/* 02.01.2027: hisob oqimi yiqilganda sahifa qotmaydi va tahrirlar yoʻqolmaydi; chizilgan «Maydon» xaritada koʻrinadi; tashrif sonlari chegarada qoladi.
   Hisob qoidalari — tests/unit/bogshunos_tahrir.test.ts va bogshunos_navbat.test.ts */
const doc = JSON.parse(fs.readFileSync('tests/fixtures/etalon/etalon-yt.archemistry.json', 'utf8')).project, D4 = 'hovli:3', JOY: [number, number] = [69.43949, 41.291536];
const tinch = (page: Page) => expect(page.locator('#bgStatus')).toBeHidden({ timeout: 40_000 });
const bosqich = (page: Page, n: number) => expect(page.locator(`[data-step="${n}"]`)).toHaveAttribute('aria-current', 'step', { timeout: 40_000 });
const ot = async (page: Page, n: number) => { await page.click(`[data-step="${n}"]`); await bosqich(page, n); await tinch(page); };
async function och(page: Page): Promise<void> {
  const json = (body: string) => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body });
  await page.route(/\/data\/overpass/, r => r.fulfill(json('{"elements":[]}'))); await page.route(/\/data\/trees/, r => r.fulfill(json('{"trees":[]}')));
  // yiqilish: __yiqit ga yozilgan soʻrov yuborilganda oqim javob oʻrniga xato beradi
  await page.addInitScript(() => { const W = window.Worker; window.Worker = class extends W { postMessage(m: any, ...r: any[]): void { const q = window as any; if (m?.t && m.t === q.__yiqit) { q.__yiqit = null; q.__n = (q.__n ?? 0) + 1; setTimeout(() => this.dispatchEvent(new ErrorEvent('error', { message: 'xotira tugadi' })), 0); return; } (super.postMessage as any)(m, ...r); } } as any; });
  await page.goto('./#/');
  await page.waitForFunction(async () => (await indexedDB.databases()).some(d => d.name === 'archemistry-mr'));
  await page.evaluate(async d => {
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>(ok => { const t = db.transaction('projects', 'readwrite'); t.objectStore('projects').put(d); t.oncomplete = () => ok(); }); db.close();
  }, doc);
  await page.goto(`bogshunos.html?p=${doc.id}`); await expect(page.locator(`[data-mr="${D4}"]`)).toBeVisible({ timeout: 40_000 });
  await page.click(`[data-mr="${D4}"]`); await ot(page, 2); await page.click('#bgLoad'); await bosqich(page, 3); await tinch(page);
}
const manba = (page: Page, id: string) => page.evaluate(s => ((window as any).bgMap.getStyle().sources[s].data.features ?? []) as { properties: Record<string, unknown>; geometry: { coordinates: any } }[], id);
const nuqta = (page: Page, q: [number, number]) => page.evaluate(q => { const m = (window as any).bgMap, b = m.getContainer().getBoundingClientRect(), s = m.project(q); return [b.left + s.x, b.top + s.y] as [number, number]; }, q);

test('Tashrif ulushi va almashinuv soni chegaradan chiqmaydi', async ({ page }) => {
  test.setTimeout(90_000); await och(page); await ot(page, 4);
  await page.fill('#bgK', '99'); await page.press('#bgK', 'Tab'); await tinch(page); await expect(page.locator('#bgK')).toHaveValue('6');
  await page.fill('#bgK', ''); await page.press('#bgK', 'Tab'); await tinch(page); await expect(page.locator('#bgK')).toHaveValue('6');
  await page.fill('#bgS', '-3'); await page.press('#bgS', 'Tab'); await tinch(page); await expect(page.locator('#bgS')).toHaveValue('0.1');
});

test('Hisob oqimi yiqilsa xabar chiqadi, tahrirlar saqlanadi va ish davom etadi; chizilgan maydon xaritada', async ({ page }) => {
  test.setTimeout(150_000); await och(page); await ot(page, 5); await expect(page.locator('.bg-var')).toHaveCount(3, { timeout: 40_000 }); await ot(page, 6);
  const soni = async () => (await manba(page, 'bg-vprog')).filter(f => f.properties.k === 'maydon').length, n0 = await soni();
  await page.click('#bgTb [data-tool="zona"]');
  const d = 0.00003, r: [number, number][] = [[JOY[0] - d, JOY[1] - d], [JOY[0] + d, JOY[1] - d], [JOY[0] + d, JOY[1] + d], [JOY[0] - d, JOY[1] + d]];
  for (const q of r) { const p = await nuqta(page, q); await page.mouse.click(p[0], p[1]); await page.waitForTimeout(350); }
  await page.keyboard.press('Enter'); await page.waitForTimeout(250); await tinch(page);
  expect(await soni()).toBe(n0 + 1);
  // keyingi tahrirda oqim yiqiladi
  await page.evaluate(() => { (window as any).__yiqit = 'edits'; });
  await page.click('#bgTb [data-tool="jihoz"]'); const o = await nuqta(page, [JOY[0] + 0.0001, JOY[1]]); await page.mouse.click(o[0], o[1]);
  await expect(page.getByText('Hisob toʻxtab qoldi va qayta ishga tushirildi')).toBeVisible({ timeout: 10_000 }); await tinch(page);
  expect(await page.evaluate(() => (window as any).__n)).toBe(1);
  // keyingi bosqich yangi oqimda avvalgi tahrirlar bilan ishlaydi
  await ot(page, 7); expect(await soni()).toBe(n0 + 1); expect((await manba(page, 'bg-new')).length).toBeGreaterThan(5);
});
