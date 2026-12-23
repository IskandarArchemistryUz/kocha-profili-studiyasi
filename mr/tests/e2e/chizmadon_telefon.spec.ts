import { test, expect, type Page } from './fx';
import { mock, newStore, type Store } from './jamoa_fx';
import { readFileSync } from 'fs';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Chizmadon telefonda: albomni varaqlab oʻqish, izoh, tekshiruv, imzo va PDF.
   Qabul testi: varaqlar kompyuterdagi albomning oʻzi, boʻlak butun ekranda oʻqiladi, belgi va imzo albom bilan saqlanadi. */
const ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
/** etalon loyiha, albomi hali tuzilmagan */
const yangiAlbom = (): Buffer => { const o = JSON.parse(readFileSync(ETALON, 'utf8')); delete (o.project ?? o.doc ?? o).chizmadon; return Buffer.from(JSON.stringify(o)); };
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const T = (page: Page, s: string) => page.locator(`.cht ${s}`);
const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
async function och(page: Page): Promise<void> {
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.setInputFiles('#file', { name: 'e.archemistry.json', mimeType: 'application/json', buffer: yangiAlbom() });
  await page.waitForFunction(() => (window as any).__mr?.last && document.querySelector('.tel .tel-past'), null, { timeout: 90_000 });
  await page.locator('#telMenyu').tap(); await page.locator('#telAlbom').tap();
  await expect(T(page, '.kvr.toliq').first()).toBeVisible({ timeout: 60_000 });
}
const son = async (page: Page): Promise<[number, number]> => { const m = /(\d+) \/ (\d+)/.exec((await T(page, '.chson').textContent()) ?? ''); return [+m![1], +m![2]]; };
const doc = (page: Page) => page.evaluate(() => (window as any).__mr.store.doc.chizmadon);
const yomon = (page: Page) => page.evaluate(() => { const o: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.cht button, .cht [role=slider], .cht textarea')) { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('[data-yon],[hidden]')) continue;
  if (r.left < -.5 || r.right > innerWidth + .5) o.push(`chiqdi: ${e.textContent || e.ariaLabel}`); if (r.height < 43.5 || r.width < 43.5) o.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.textContent || e.ariaLabel}`); } if (document.documentElement.scrollWidth > innerWidth) o.push('yon skroll'); return o; });

test('Chizmadon telefonda: varaqlash, boʻlakni oʻqish, «Maʼqul» albom bilan saqlanadi', async ({ page }) => {
  test.setTimeout(200_000); const errs = xatolar(page); await och(page);
  await expect(T(page, '.tel-past button')).toHaveText([/Varaq/, /Izohlar/, /Tekshiruv/, /Yuborish/]);
  await expect(page.locator('.ch-head')).toBeHidden();
  const [a, n] = await son(page); expect(a).toBe(1); expect(n).toBeGreaterThan(8);
  // surib varaqlash: bitta varaq oldinga
  const k = (await T(page, '.ktb').boundingBox())!; const y = 230;
  await page.mouse.move(330, y); await page.mouse.down(); for (let x = 330; x >= 60; x -= 27) await page.mouse.move(x, y); await page.mouse.up(); expect(k.width).toBe(390);
  await expect.poll(async () => (await son(page))[0]).toBe(2);
  // chizgʻich klaviatura bilan ham ishlaydi
  await T(page, '.lnt').focus(); for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(420); } await expect.poll(async () => (await son(page))[0]).toBe(6);
  // boʻlak oʻqish oynasini toʻldiradi
  // xaritali varaqning (bosh reja) kichik surati ham chiziladi
  await expect.poll(() => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.cht .chbt canvas'); if (!c?.width) return 0; const p = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200 && p[i] < 200) n++; return n; }), { timeout: 20_000 }).toBeGreaterThan(30);
  await expect(T(page, '.chbt').first()).toBeVisible(); await T(page, '.chbt').first().tap(); await expect(T(page, '.cho')).toBeVisible(); await page.waitForTimeout(700);
  const q = (await T(page, `.kvr[data-varaq="5"]`).boundingBox())!; expect(q.width).toBeGreaterThan(420);
  await T(page, '.cho [data-yon-b="1"]').tap(); await page.waitForTimeout(700); await T(page, '.chk').tap(); await expect(T(page, '.cho')).toBeHidden();
  // Maʼqul → keyingi koʻrilmagan varaq
  await page.waitForTimeout(500); await T(page, '#chzMaqul').tap(); await expect.poll(async () => (await son(page))[0]).toBe(7);
  await expect.poll(async () => (await doc(page))?.kor?.v?.length ?? 0, { timeout: 8000 }).toBe(1);
  for (const b of ['varaq', 'izoh', 'tekshir', 'yubor']) { await T(page, `.tel-past [data-b=${b}]`).tap(); await page.waitForTimeout(450); expect(await yomon(page), b).toEqual([]); }
  expect(errs).toEqual([]);
});

test('Chizmadon telefonda: tekshiruv Lab bandlari, kulrang, daraja, imzo va PDF', async ({ page }) => {
  test.setTimeout(220_000); const errs = xatolar(page); await och(page);
  await T(page, '.tel-past [data-b=tekshir]').tap(); await T(page, '#chzKul').tap(); await expect(T(page, '.ktb')).toHaveClass(/kul/);
  await expect(T(page, '[data-band="7"]')).toBeVisible(); await expect(T(page, '.chtek[aria-busy=true]')).toHaveCount(0, { timeout: 90_000 });
  // xatoli band bosilsa, oʻsha varaq ochiladi
  const x = T(page, '[data-band][data-n]:not([data-n="0"])').first(); if (await x.count()) { await x.tap(); await page.waitForTimeout(900); expect((await son(page))[0]).toBeGreaterThan(0); }
  await T(page, '.tel-past [data-b=yubor]').tap(); await expect(T(page, '.ktb')).not.toHaveClass(/kul/);
  const [, n] = await son(page); await T(page, '[data-daraja=yengil]').tap(); await expect.poll(async () => (await son(page))[1], { timeout: 30_000 }).toBeLessThan(n);
  // imzo: vektor chiziq boʻlib albomning birinchi varagʻiga tushadi
  await T(page, '#chzImzo').tap(); await expect(T(page, '#chzImzola')).toBeDisabled(); await page.waitForTimeout(400);
  const m = (await T(page, '.chimz').boundingBox())!; await page.mouse.move(m.x + 40, m.y + 80); await page.mouse.down(); for (let i = 0; i < 20; i++) await page.mouse.move(m.x + 40 + i * 9, m.y + 80 - Math.sin(i / 2) * 30); await page.mouse.up();
  await T(page, '#chzImzola').tap(); await expect.poll(async () => ((await doc(page))?.hand ?? []).filter((e: any) => e.group === 'imzo').map((e: any) => e.t).sort().join(), { timeout: 8000 }).toBe('pen,text');
  await expect.poll(async () => (await son(page))[0]).toBe(1);
  await page.waitForTimeout(2600); const d = page.waitForEvent('download', { timeout: 120_000 }); await T(page, '#chzPdf').tap(); expect((await d).suggestedFilename()).toMatch(/\.pdf$/);
  expect(errs).toEqual([]);
});

test('Chizmadon telefonda: izoh varaqdagi joyga bogʻlanadi va jamoaga ketadi; Master rejada «Albom, N-varaq»', async ({ page }) => {
  test.setTimeout(220_000); const errs = xatolar(page), st: Store = newStore(); st.members.set('vali@mail.uz', 'edit'); await mock(page, st, 'ali@mail.uz'); await och(page);
  await T(page, '.tel-past [data-b=izoh]').tap(); await expect(T(page, '.chp')).toContainText('Ulashish');
  await page.evaluate(() => { (window as any).__mr.saver?.flush?.(); });
  await T(page, '#chzUlash').tap(); await page.locator('#shareDlg #shareToCloud').tap(); await expect(page.locator('#shareMembers')).toBeVisible({ timeout: 20_000 }); await page.locator('#shareClose').tap();
  await expect(T(page, '#chzUlash')).toHaveCount(0, { timeout: 20_000 });
  const b = (await T(page, '.kvr[data-varaq="0"]').boundingBox())!; await page.evaluate(([x, y]) => { const e = document.querySelector('.cht .ktb')!; e.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, clientX: x, clientY: y, bubbles: true, pointerType: 'touch' })); }, [b.x + b.width * .4, b.y + b.height * .6]);
  await expect(T(page, '#chzIzoh')).toBeVisible(); await T(page, '#chzIzoh').fill('Raqam eskirgan'); await T(page, '#chzQoldir').tap();
  await expect.poll(() => st.comments.length).toBe(1); const c = st.comments[0]; expect(c.body).toBe('Raqam eskirgan'); expect((c.anchor as any).x).toBeUndefined(); expect((c.anchor as any).unit).toMatch(/^Varaq 1 (3[89]\d|40\d|41\d)-(5[89]\d|60\d|61\d) k[a-z0-9]+$/); expect((c.anchor as any).unit.length).toBeLessThanOrEqual(32);
  await expect(T(page, '.kpn')).toHaveCount(1); await T(page, '.kpn').tap(); await T(page, '#chzHal').tap(); await expect.poll(() => !!st.comments[0].resolved).toBe(true);
  await T(page, '#chzOrqa').tap(); await page.locator('.tel .tel-past [data-b=savol]').tap(); await expect(page.locator('.tel .tel-qt').first()).toContainText('Albom, 1-varaq');
  expect(errs).toEqual([]);
});
