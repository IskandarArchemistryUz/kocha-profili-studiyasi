import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';
import type { Page } from '@playwright/test';

/* 22.12 (egasi: karta «Albom va smeta»): hovlidan albomgacha foydalanuvchi bosadigan yoʻl. Varaqlar mazmuni — tests/unit/bogshunos_albom, _smeta, _albomtil, _dxf da;
   bu yerda — panel, varaq tili, PDF va DXF tugmalari brauzerda ishlashi. */
const doc = JSON.parse(fs.readFileSync('tests/fixtures/etalon/etalon-yt.archemistry.json', 'utf8')).project;
const D2 = 'hovli:1';

/** Loyiha brauzer xotirasiga yoziladi (sahna ochilmaydi — tezroq); OSM va daraxt reyestri boʻsh javob beradi */
async function och(page: Page): Promise<void> {
  const json = (body: string) => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body });
  await page.route(/\/data\/overpass/, r => r.fulfill(json('{"elements":[]}')));
  await page.route(/\/data\/trees/, r => r.fulfill(json('{"trees":[]}')));
  await page.goto('./#/');
  await page.waitForFunction(async () => (await indexedDB.databases()).some(d => d.name === 'archemistry-mr'));
  await page.evaluate(async d => {
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>(ok => { const t = db.transaction('projects', 'readwrite'); t.objectStore('projects').put(d); t.oncomplete = () => ok(); });
    db.close();
  }, doc);
  await page.goto(`bogshunos.html?p=${doc.id}`);
  await expect(page.locator(`[data-mr="${D2}"]`)).toBeVisible({ timeout: 40_000 });
}
const tinch = (page: Page) => expect(page.locator('#bgStatus')).toBeHidden({ timeout: 40_000 });
const bosqich = (page: Page, n: number) => expect(page.locator(`[data-step="${n}"]`)).toHaveAttribute('aria-current', 'step', { timeout: 40_000 });
const ot = async (page: Page, n: number) => { await page.click(`[data-step="${n}"]`); await bosqich(page, n); await tinch(page); };
const royxat = (page: Page) => page.locator('.bg-sh-list button span').allInnerTexts();
/** Koʻrinib turgan varaq SVG matni (rasm manzili — brauzer xotirasidagi fayl) */
const varaq = (page: Page) => page.evaluate(async () => await (await fetch((document.getElementById('bgShImg') as HTMLImageElement).src)).text());

test('Hovli albomi: smeta oraligʻi panelda va varaqda bir xil, varaq tili almashadi, DXF yuklanadi', async ({ page }) => {
  test.setTimeout(150_000);
  const xato: string[] = []; page.on('pageerror', e => xato.push(e.message));
  await och(page); await page.click(`[data-mr="${D2}"]`); await ot(page, 2); await page.click('#bgLoad'); await bosqich(page, 3); await tinch(page);
  await ot(page, 5); await expect(page.locator('.bg-var')).toHaveCount(3, { timeout: 40_000 }); await ot(page, 10);
  await page.click('#bgOpenSheets'); await expect(page.locator('.bg-sheets')).toBeVisible({ timeout: 40_000 });
  const uz = await royxat(page); expect(uz.length).toBeGreaterThanOrEqual(14); expect(uz.join(' ')).toContain('Taxminiy smeta'); await expect(page.locator('#bgShTil [aria-pressed=true]')).toHaveText('Oʻz');
  await page.locator('.bg-sh-list [data-sheet=smeta]').click(); const s0 = await varaq(page); expect(s0).toContain('mln soʻm');
  // ruscha: shu varaqda qoladi, sarlavhalar va yozuvlar almashadi, sonlar oʻzgarmaydi
  await page.click('#bgShTil [data-til=ru]'); await expect(page.locator('#bgShTil [data-til=ru]')).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  const ru = await royxat(page); expect(ru.length).toBe(uz.length); expect(ru.join(' ')).toContain('Ориентировочная смета'); await expect(page.locator('.bg-sh-list .on')).toHaveAttribute('data-sheet', 'smeta');
  const s1 = await varaq(page), jami = (s: string) => /(\d[\d ]*–\d[\d ]*) (?:mln|млн)/.exec(s)?.[1]; expect(jami(s1)).toBeTruthy(); expect(jami(s1)).toBe(jami(s0)); expect(s1).not.toMatch(/soʻm/);
  // DXF: tanlangan tilda, metrda, Master reja koordinatasida
  const yuk = page.waitForEvent('download', { timeout: 40_000 }); await page.click('#bgDxf'); const f = await yuk; expect(f.suggestedFilename()).toMatch(/^Hovli_D-2_[ABC]\.dxf$/);
  const d = fs.readFileSync((await f.path())!, 'utf8') as string; expect(d).toContain('AC1021'); expect(d).toContain('Граница проекта'); expect(d).toContain(doc.origin[1].toFixed(6)); expect(d.trimEnd().endsWith('EOF')).toBe(true);
  // tanlangan til saqlanadi: oyna qayta ochilganda ham ruscha
  await page.click('#bgShClose'); await expect(page.locator('.bg-sheets')).toBeHidden(); await page.click('#bgOpenSheets'); await expect(page.locator('#bgShTil [data-til=ru]')).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  expect(xato).toEqual([]);
});
