import { test, expect } from './fx';
import type { Page } from '@playwright/test';

/**
 * Koʻcha kartasi (22.12, egasi: «koʻchani oʻzini bosib, oʻsha joyda profil ochilsa — plus-minus qilib ayirib yoki razmerini oʻzgartirib,
 * funksiya qoʻshib») va bitta profil tanlovi («profillar qismida juda koʻp variantlar koʻpligi uchun chalkash boʻlib ketgan»).
 */
type St = { profil: string; eni: number; soni: number };
const boshla = async (page: Page, oq: [number, number][][] = [[[-60, 0], [60, 0]]]): Promise<void> => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '200'); await page.fill('#rh', '160'); await page.click('#rectSite');
  await page.evaluate(oq => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180); for (const l of oq) ed.store.dispatch({ type: 'addStreet', axis: l.map(p => [o[0] + p[0] / mx, o[1] + p[1] / 111132]), profile: 'mahalla-15' }); }, oq);
  await page.click('[data-step=kocha]');
};
const scr = (page: Page, x: number, y: number): Promise<{ x: number; y: number }> => page.evaluate(([x, y]) => (window as any).__mr.scene.toScreen(x, y, (window as any).__mr.scene.H(x, y) + 0.8), [x, y]);
const bos = async (page: Page, x: number, y: number): Promise<void> => { const s = await scr(page, x, y); await page.mouse.click(s.x, s.y); };
/** Hujjatdagi koʻchalar: profil, umumiy eni, zonalar soni (karta tahriri hujjatga tushganini tekshirish uchun) */
const kochalar = (page: Page): Promise<St[]> => page.evaluate(() => { const ed = (window as any).__mr, d = ed.store.doc; return d.streets.map((s: any) => { const p = d.profiles?.find((x: any) => x.id === s.profile); return { profil: s.profile, eni: p ? Math.round(p.parts.reduce((a: number, q: any) => a + q.w, 0) * 100) / 100 : 0, soni: p?.parts.length ?? 0 }; }); });
const jami = async (page: Page): Promise<number> => parseFloat((await page.locator('#klJami').innerText()).replace(',', '.'));
const zona = (page: Page) => page.locator('#klKarta .kl-z:not(.ketdi)');

test('koʻcha bosilsa profili oʻsha joyda ochiladi: «+», aniq eni, zona qoʻshish, olib tashlash, bekor qilish, yopish', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await boshla(page); await bos(page, 30, 0);
  await expect(page.locator('#klKarta')).toBeVisible(); expect(await jami(page)).toBe(15);
  // koʻchaning bosilgan joyidagi zona — qatnov — tanlangan
  await expect(page.locator('.kl-z[aria-pressed=true]')).toHaveCount(1);
  const n0 = await zona(page).count(); expect(n0).toBeGreaterThan(3);
  // «+»: eni oshadi va hujjatga tushadi (koʻchaning oʻz profili paydo boʻladi)
  await page.click('#klKop'); expect(await jami(page)).toBeGreaterThan(15);
  await expect.poll(async () => (await kochalar(page))[0].eni).toBe(await jami(page));
  // aniq eni yoziladi
  await page.fill('#klEni', '9'); await page.press('#klEni', 'Enter'); await expect(page.locator('#klEni')).toHaveValue('9');
  const eni9 = await jami(page); await expect.poll(async () => (await kochalar(page))[0].eni).toBe(eni9);
  // yangi zona: «+» → veloyoʻlak
  await page.click('#klQosh'); await expect(page.locator('#klPal')).toBeVisible(); await page.click('#klPal [data-qosh=velo]');
  await expect.poll(() => zona(page).count()).toBeGreaterThan(n0); const n1 = await zona(page).count(); expect(await jami(page)).toBeGreaterThan(eni9);
  await expect(page.locator('.kl-z[data-tur=velo]:not(.ketdi)').first()).toBeVisible();
  await expect.poll(async () => (await kochalar(page))[0].eni).toBe(await jami(page));
  // tanlangan zona olib tashlanadi
  await page.click('#klOlib'); await expect.poll(() => zona(page).count()).toBeLessThan(n1);
  // «Bekor qilish» — qadam-baqadam orqaga, karta ochiq qoladi
  await page.click('#undo'); await expect.poll(() => zona(page).count()).toBe(n1);
  for (let k = 0; k < 6 && (await jami(page)) !== 15; k++) await page.click('#undo');
  await expect.poll(() => jami(page)).toBe(15); await expect(page.locator('#klKarta')).toBeVisible();
  // yopilsa — kesim yon paneldagi kartada; koʻcha yana bosilsa — karta qaytadi
  await page.click('#klX'); await expect(page.locator('#klKarta')).toHaveCount(0); await expect(page.locator('#secBig')).toBeVisible();
  await bos(page, 40, 0); await expect(page.locator('#klKarta')).toBeVisible(); await expect(page.locator('#secBig')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('karta koʻchani va tutqichlarini yopmaydi; tutqich sudralganda yoʻl beradi', async ({ page }) => {
  await boshla(page, [[[0, -60], [0, 60]]]); await bos(page, 0, 20);
  await expect(page.locator('#klKarta')).toBeVisible(); await page.waitForTimeout(900);
  const ustida = async (p: [number, number][]): Promise<string[]> => { const r: string[] = []; for (const [x, y] of p) { const s = await scr(page, x, y); r.push(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName ?? '', [s.x, s.y])); } return r; };
  expect(await ustida([[0, -60], [0, 0], [0, 60]])).toEqual(['CANVAS', 'CANVAS', 'CANVAS']);
  // uchni kartaning ustidan olib oʻtish: karta shaffof va sichqonchani ushlamaydi
  const a = await scr(page, 0, 60), k = (await page.locator('#klKarta').boundingBox())!;
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2, { steps: 4 });
  await expect(page.locator('#kochaLenta')).toHaveClass(/band/); await page.mouse.up();
  // qoʻl toʻxtagach karta qaytadi va yangi oʻqning tutqichlarini yopmaydi
  await expect(page.locator('#kochaLenta')).not.toHaveClass(/band/, { timeout: 5000 }); await page.waitForTimeout(900);
  const oq = await page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180); return ed.store.doc.streets[0].axis.map((p: number[]) => [(p[0] - o[0]) * mx, (p[1] - o[1]) * 111132]); }) as [number, number][];
  expect(Math.hypot(oq[1][0], oq[1][1] - 60)).toBeGreaterThan(5);
  expect(await ustida([oq[0], [(oq[0][0] + oq[1][0]) / 2, (oq[0][1] + oq[1][1]) / 2], oq[1]])).toEqual(['CANVAS', 'CANVAS', 'CANVAS']);
});

test('profil bitta joyda tanlanadi: yangi koʻcha, tanlangan koʻcha va toʻr uchun oʻsha roʻyxat', async ({ page }) => {
  await boshla(page);
  // ikki yorliq: Toʻr va Chizish
  await expect(page.locator('.panel .seg [data-ktab]')).toHaveCount(2);
  await page.click('[data-ktab=chiz]'); await page.click('.pf-k [data-ktab=prof]');
  await expect(page.locator('#profNarvon')).toBeVisible(); await page.click('[data-prof=turar-20]');
  await expect(page.locator('#profNarvon')).toHaveCount(0); await expect(page.locator('.pf-k .pf-q')).toContainText('Turar joy koʻchasi');
  // toʻr qatori — oʻsha roʻyxat, tanlangach qaytadi
  await page.click('[data-ktab=tor]'); await page.click('#gridProf-main'); await expect(page.locator('#profNarvon')).toBeVisible();
  await page.click('[data-prof=otish-8]'); await expect(page.locator('#gridProf-main')).toContainText('Oʻtish yoʻli');
  // tanlangan koʻcha: kartadagi nom — oʻsha roʻyxat; bosilganda koʻcha va karta darhol oʻzgaradi, roʻyxat ochiq qoladi (kiyib koʻrish)
  await bos(page, 30, 0); await expect(page.locator('#klKarta')).toBeVisible(); await page.click('#klProf');
  await expect(page.locator('#profNarvon')).toBeVisible(); await page.click('[data-prof=tuman-40]');
  await expect.poll(() => jami(page)).toBe(40); expect((await kochalar(page))[0].profil).toBe('tuman-40'); await expect(page.locator('#profNarvon')).toBeVisible();
  await page.fill('#profQ', 'piyoda'); await expect(page.locator('[data-prof=piyoda-12]')).toBeVisible(); await expect(page.locator('[data-prof=tuman-40]')).toHaveCount(0);
  await page.press('#profQ', 'Escape'); await expect(page.locator('#profNarvon')).toHaveCount(0); await expect(page.locator('#klKarta')).toBeVisible();
});

test('shu profildagi hamma koʻcha birga oʻzgaradi, sukutda — faqat bosilgani', async ({ page }) => {
  await boshla(page, [[[-60, 20], [60, 20]], [[-60, -30], [60, -30]]]); await bos(page, 30, 20);
  await expect(page.locator('#klDor')).toHaveAttribute('aria-pressed', 'false'); await page.click('#klKop');
  await expect.poll(async () => { const [a, b] = await kochalar(page); return a.profil !== b.profil && b.profil === 'mahalla-15'; }).toBe(true);
  await page.click('#undo'); await expect.poll(() => jami(page)).toBe(15);
  await page.click('#klDor'); await expect(page.locator('#klDor')).toHaveAttribute('aria-pressed', 'true'); await page.click('#klKop');
  await expect.poll(async () => { const [a, b] = await kochalar(page); return a.profil === b.profil && a.eni > 15; }).toBe(true);
});

test('chizib boʻlingan koʻchaning kartasi darhol ochiladi; joy yetmaydigan ekranda tahrir yon panelda qoladi', async ({ page }) => {
  await boshla(page, []); await page.click('[data-ktab=chiz]'); await page.click('#drawStreet');
  await bos(page, -50, 0); await bos(page, 50, 0); await page.keyboard.press('Enter'); await page.click('#drawStreet');
  await expect(page.locator('#klKarta')).toBeVisible(); expect(await page.evaluate(() => (window as any).__mr.store.doc.streets.length)).toBe(1);
  await page.setViewportSize({ width: 640, height: 420 });
  await expect(page.locator('#klKarta')).toHaveCount(0, { timeout: 8000 });
});
