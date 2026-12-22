import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';
import type { Page } from '@playwright/test';

/* 22.12 (egasi: «Master rejada qilingan yongʻin yoʻlaklari Bogʻshunosga oʻtgandan keyin qiyshayib ketyapti»; karta «Hovlidagi besh xato»).
   Hisob qoidalari — tests/unit/bogshunos_besh_xato.test.ts va bogshunos_hudud.test.ts da; bu yerda — foydalanuvchi koʻradigan oqim. */
const doc = JSON.parse(fs.readFileSync('tests/fixtures/etalon/etalon-yt.archemistry.json', 'utf8')).project;
const D4 = 'hovli:3', D2 = 'hovli:1', JOY: [number, number] = [69.43949, 41.291536];   // D-4: yoʻlak bilan gʻarbiy uy orasidagi maysa

/** Loyiha brauzer xotirasiga yoziladi (sahna ochilmaydi — tezroq); OSM va daraxt reyestri boʻsh javob beradi */
async function och(page: Page): Promise<void> {
  const json = (body: string) => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body });
  await page.route(/\/data\/overpass/, r => r.fulfill(json('{"elements":[]}')));
  await page.route(/\/data\/trees/, r => r.fulfill(json('{"trees":[]}')));
  await page.goto('./#/');
  await page.waitForFunction(async () => (await indexedDB.databases()).some(d => d.name === 'archemistry-mr'));   // bazani ilova oʻzi yaratadi
  await page.evaluate(async d => {
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>(ok => { const t = db.transaction('projects', 'readwrite'); t.objectStore('projects').put(d); t.oncomplete = () => ok(); });
    db.close();
  }, doc);
  await page.goto(`bogshunos.html?p=${doc.id}`);
  await expect(page.locator(`[data-mr="${D4}"]`)).toBeVisible({ timeout: 40_000 });
}
const tinch = (page: Page) => expect(page.locator('#bgStatus')).toBeHidden({ timeout: 40_000 });
const bosqich = (page: Page, n: number) => expect(page.locator(`[data-step="${n}"]`)).toHaveAttribute('aria-current', 'step', { timeout: 40_000 });
const ot = async (page: Page, n: number) => { await page.click(`[data-step="${n}"]`); await bosqich(page, n); await tinch(page); };
/** Hovli tanlanadi, maʼlumoti yuklanadi, uch variant hisoblanadi, tahrir bosqichi ochiladi */
async function hovli(page: Page, id: string): Promise<void> {
  await page.click(`[data-mr="${id}"]`); await expect(page.locator(`[data-mr="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
  await ot(page, 2); await page.click('#bgLoad'); await bosqich(page, 3); await tinch(page);
  await ot(page, 5); await expect(page.locator('.bg-var')).toHaveCount(3, { timeout: 40_000 });
}
/** Tahrir bosqichida bitta oʻrindiq qoʻyiladi */
async function orindiq(page: Page): Promise<void> {
  await page.click('#bgTb [data-tool="jihoz"]');
  const p = await page.evaluate(q => { const m = (window as any).bgMap, b = m.getContainer().getBoundingClientRect(), s = m.project(q); return [b.left + s.x, b.top + s.y]; }, JOY);
  await page.mouse.click(p[0], p[1]); await page.waitForTimeout(250); await tinch(page);
}
const yolak = (page: Page) => page.evaluate(() => JSON.stringify(((window as any).bgMap.getStyle().sources['bg-vprog'].data.features ?? []).filter((f: any) => f.properties.k === 'yongin').map((f: any) => f.geometry.coordinates)));
type Holat = { src: string; chosen: string; n: number; chegara: string };
const holat = (page: Page) => page.evaluate(async id => {
  const db = await new Promise<IDBDatabase>(ok => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); });
  const S = await new Promise<any>(ok => { const r = db.transaction('cache').objectStore('cache').get('bg:state@' + id); r.onsuccess = () => ok(r.result.v); });
  db.close(); return { src: S.site.src, chosen: S.chosen, n: (S.edits ?? []).length, chegara: JSON.stringify(S.site.boundary) } as Holat;
}, doc.id);

test('Bitta tahrirdan keyin yongʻin yoʻlagi Master rejadagi shaklida qoladi', async ({ page }) => {
  test.setTimeout(120_000);
  await och(page); await hovli(page, D4); await ot(page, 6);
  const oldin = await yolak(page); expect(oldin.length).toBeGreaterThan(200);
  await orindiq(page);
  expect((await holat(page)).n).toBe(1);
  expect(await yolak(page)).toBe(oldin);
});

test('Har hovli va har variantning tahrirlari oʻzida qoladi, faol variant bitta', async ({ page }) => {
  test.setTimeout(150_000);
  const oyna: string[] = []; page.on('dialog', d => { oyna.push(d.message()); void d.accept(); });
  await och(page); await hovli(page, D4); await ot(page, 6); await orindiq(page);
  const v = (await holat(page)).chosen, boshqa = v === 'A' ? 'B' : 'A';
  // boshqa hovli: D-4 ning tahriri koʻrinmaydi
  await ot(page, 1); await hovli(page, D2);
  expect(await holat(page)).toMatchObject({ src: `MR ${D2}`, n: 0 });
  // qaytilganda tahrir oʻz joyida
  await ot(page, 1); await hovli(page, D4);
  expect(await holat(page)).toMatchObject({ src: `MR ${D4}`, chosen: v, n: 1 });
  await expect(page.locator(`.bg-var[data-var="${v}"]`)).toContainText('1 tahrir');
  // variant kartadan almashtiriladi: soʻrovsiz, tahrir oʻchmaydi, yuqoridagi tugma bilan bir xil
  await page.click(`.bg-var[data-var="${boshqa}"] .hd`); await tinch(page);
  await expect(page.locator('#bgVarSeg [aria-pressed=true]')).toHaveText(boshqa);
  expect(await holat(page)).toMatchObject({ chosen: boshqa, n: 0 });
  await page.locator('#bgVarSeg button', { hasText: v }).click(); await tinch(page);
  await expect(page.locator('.bg-var.on')).toHaveAttribute('data-var', v);
  expect(await holat(page)).toMatchObject({ chosen: v, n: 1 });
  expect(oyna).toEqual([]);
});

test('Master reja oʻzgarsa, saqlangan hovli yangilanadi: tahrirlar va bosqich joyida', async ({ page }) => {
  test.setTimeout(150_000);
  const xabar = page.getByText('Master reja oʻzgargan');
  await och(page); await hovli(page, D4); await ot(page, 6); await orindiq(page);
  const h0 = await holat(page), y0 = await yolak(page);
  // oʻzgarishsiz qayta ochish: xabar yoʻq, hammasi oʻz oʻrnida
  await page.goto(`bogshunos.html?p=${doc.id}`); await bosqich(page, 6); await tinch(page);
  await page.waitForTimeout(4000);   // yangilanish fonda tekshiriladi
  await expect(xabar).toHaveCount(0); expect(await holat(page)).toEqual(h0); expect(await yolak(page)).toBe(y0);
  // Master rejada D-4 ning shimoliy uyi 4 m janubga suriladi
  await page.evaluate(async ([id, joy]) => {
    const db = await new Promise<IDBDatabase>(ok => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); });
    const d = await new Promise<any>(ok => { const r = db.transaction('projects').objectStore('projects').get(id as string); r.onsuccess = () => ok(r.result); });
    const m = (b: any) => { let x = 0, y = 0; for (const q of b.footprint) { x += q[0] / b.footprint.length; y += q[1] / b.footprint.length; } return Math.hypot((x - (joy as number[])[0] - 0.00023) * 0.75, y - (joy as number[])[1] - 0.0005); };
    const uy = d.buildings.filter((b: any) => b.floors > 0).sort((a: any, b: any) => m(a) - m(b))[0];
    uy.footprint = uy.footprint.map((q: number[]) => [q[0], q[1] - 4 / 111320]);
    await new Promise<void>(ok => { const t = db.transaction('projects', 'readwrite'); t.objectStore('projects').put(d); t.oncomplete = () => ok(); });
    db.close();
  }, [doc.id, JOY] as const);
  await page.goto(`bogshunos.html?p=${doc.id}`);
  await expect(xabar).toBeVisible({ timeout: 60_000 }); await tinch(page); await bosqich(page, 6);
  const h1 = await holat(page);
  expect(h1).toMatchObject({ src: h0.src, chosen: h0.chosen, n: 1 }); expect(h1.chegara).not.toBe(h0.chegara);
  expect((await yolak(page)).length).toBeGreaterThan(200);
});
