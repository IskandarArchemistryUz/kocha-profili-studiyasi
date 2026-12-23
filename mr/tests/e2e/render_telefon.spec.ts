import { test, expect, type Page } from './fx';
import { mock, seed } from './render_qurilma_fx';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Render telefonda. Qabul testi tasdiqlangan prototip boʻyicha:
   rasm tepada, uni model va renderga boʻladigan qiya chegara barmoq bilan suriladi; pastda toʻrt boʻlim: Kadr, Uslub, Tuzatish, Natijalar. */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const T = (page: Page, s: string) => page.locator(`.rt ${s}`);
const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
async function och(page: Page, bosh = false): Promise<Record<string, unknown>[]> {
  const posted = await mock(page, false); await seed(page, bosh);
  await T(page, '.tel-past').waitFor(); await page.waitForTimeout(1700);   // kirish harakati bir marta, 1,3 s
  return posted;
}
const chegara = async (page: Page): Promise<number> => Number(await T(page, '.rt-tut').getAttribute('aria-valuenow'));
const bolim = (page: Page, b: string) => T(page, `.tel-past [data-b=${b}]`).tap();
async function sur(page: Page, a: [number, number], b: [number, number], n = 8): Promise<void> {
  await page.mouse.move(...a); await page.mouse.down(); for (let i = 1; i <= n; i++) await page.mouse.move(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); await page.waitForTimeout(120); await page.mouse.up();
}

test('telefon: toʻrt boʻlim, hech narsa ekrandan chiqmaydi, tugmalar barmoqqa mos', async ({ page }) => {
  const errs = xatolar(page); await och(page);
  await expect(page.locator('#ren > header.eko')).toBeHidden(); await expect(page.locator('#rsBody')).toBeHidden();
  await expect(T(page, '.tel-past button')).toHaveText([/Kadr/, /Uslub/, /Tuzatish/, /Natijalar/]);
  for (const b of ['kadr', 'uslub', 'tuzat', 'natija']) {
    await bolim(page, b); await page.waitForTimeout(650);
    const yomon = await page.evaluate(() => { const out: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.rt button, .rt [role=slider], .rt input, .rt textarea')) {
      const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('[data-yon]')) continue;
      if (r.left < -.5 && !e.matches('.rt-tut') || r.right > innerWidth + .5 && !e.matches('.rt-tut')) out.push(`chiqdi: ${e.textContent || e.ariaLabel}`); if (r.height < 43.5 || r.width < 43.5) out.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.textContent || e.ariaLabel}`); }
      if (document.documentElement.scrollWidth > innerWidth) out.push('yon skroll'); return out; });
    expect(yomon, b).toEqual([]);
  }
  expect(errs).toEqual([]);
});

test('telefon: ekran chizilishi bilan yuklanish pardasi yopiladi (sarlavha logotipi yoʻq boʻlsa ham)', async ({ page }) => {
  await och(page); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 1500 });
});

test('telefon: chegara suriladi, bosilsa almashadi, ikki barmoq yaqinlashtiradi, ikki bosish qaytaradi', async ({ page }) => {
  await och(page); const r = (await T(page, '.rt-oyna').boundingBox())!;
  const a0 = await chegara(page); expect(a0).toBeGreaterThan(40);
  const t = (await T(page, '.rt-tut').boundingBox())!, cx = t.x + t.width / 2, cy = t.y + t.height / 2;
  await sur(page, [cx, cy], [cx - 120, cy]); const a1 = await chegara(page); expect(a1).toBeLessThan(a0 - 12);
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(1300); const a2 = await chegara(page); expect([0, 100]).toContain(a2);
  const cdp = await page.context().newCDPSession(page), mx = r.x + r.width / 2, my = r.y + r.height / 2;
  const tq = (type: string, d: number) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: d ? [{ x: mx - d, y: my, id: 1 }, { x: mx + d, y: my, id: 2 }] : [] });
  await tq('touchStart', 30); for (const d of [40, 55, 70, 85]) await tq('touchMove', d); await tq('touchEnd', 0);
  await expect.poll(async () => Number(await T(page, '.rt-oyna').getAttribute('data-z'))).toBeGreaterThan(1.8);
  await page.mouse.dblclick(mx, my); await expect.poll(async () => Number(await T(page, '.rt-oyna').getAttribute('data-z'))).toBeLessThan(1.02);
});

test('telefon: uslub tanlanadi, narx koʻrinadi, render foiz bilan yaratiladi va natija ochiladi', async ({ page }) => {
  const errs = xatolar(page), posted = await och(page);
  await bolim(page, 'uslub'); await T(page, '.rt-k[data-id=oltin]').tap(); await expect(T(page, '.rt-k[data-id=oltin]')).toHaveAttribute('aria-pressed', 'true');
  const t = T(page, '#rtGo'); await expect(t).toContainText('Render qilish'); await expect(t).toContainText('2 tanga');
  await T(page, '#rtTavsif').tap(); await page.locator('.rt #rtExtra').fill('yomgʻirdan keyin'); await T(page, '#rtTayyor').tap(); await expect(T(page, '.rt-modal')).toHaveCount(0);
  await t.tap(); await expect(t).toContainText('%');
  await expect.poll(() => posted.length).toBe(1); expect(posted[0]).toMatchObject({ engine: 'pro', style: 'oltin', extra: 'yomgʻirdan keyin', source: 'mr', tag: 'sMR1' });
  await expect(t).toContainText('Qayta render', { timeout: 20_000 }); await expect(T(page, '.tel-past [data-b=natija] .tel-son')).toHaveText('2');
  await expect.poll(() => chegara(page), { timeout: 6000 }).toBe(100);
  expect(errs).toEqual([]);
});

test('telefon: model, sodiqlik va variantlar soni varaqda; boshqa kadrga oʻtiladi', async ({ page }) => {
  await och(page); await T(page, '#rtSozla').tap();
  await T(page, '.rt-modal [data-eng=nb3]').tap(); await T(page, '.rt-modal [data-n="2"]').tap(); await T(page, '.rt-modal [data-fid=muvozanat]').tap();
  await page.waitForTimeout(350); await T(page, '.rt-parda').tap({ position: { x: 190, y: 30 } }); await expect(T(page, '.rt-modal')).toHaveCount(0);
  await expect(T(page, '#rtGo')).toContainText('4 tanga');
  expect(await page.evaluate(() => { const a = (window as any).renderStudio.state.A; return [a.engine, a.n, a.fid]; })).toEqual(['nb3', 2, 'muvozanat']);
  await T(page, '.rt-k[data-id=sMR2]').tap(); expect(await page.evaluate(() => (window as any).renderStudio.state.baseId)).toBe('sMR2');
  await expect(T(page, '.tel-nom b')).toHaveText('Bulvardan'); await expect(T(page, '#rtGo')).toContainText('Render qilish');
});

test('telefon: barmoq bilan belgilab tuzatish, faqat belgilangan joy oʻzgaradi', async ({ page }) => {
  const errs = xatolar(page), posted = await och(page); await bolim(page, 'tuzat'); await page.waitForTimeout(700);
  const t = T(page, '#rtTuzat'); await expect(t).toBeDisabled(); await expect(t).toContainText('2 tanga');
  const r = (await T(page, '.rt-oyna').boundingBox())!, q = (u: number, v: number): [number, number] => [r.x + r.width * u, r.y + r.height * v];
  await page.mouse.move(...q(.3, .3)); await page.mouse.down(); for (const p of [[.5, .28], [.62, .4], [.6, .6], [.4, .62], [.3, .5], [.3, .32]]) await page.mouse.move(...q(p[0], p[1]), { steps: 3 }); await page.mouse.up();
  await T(page, '.rt-cp').first().tap(); await expect(t).toBeEnabled(); await t.tap(); await expect(t).toContainText('%');
  await expect.poll(() => posted.length).toBe(1); expect(posted[0]).toMatchObject({ engine: 'nb3m', source: 'natija', tag: 'sMR1' }); expect((posted[0].marks as { text: string }[])[0].text).not.toBe('');
  await expect(T(page, '.tel-past [data-b=natija] .tel-son')).toHaveText('2', { timeout: 25_000 });
  const px = await page.evaluate(async () => { const db: IDBDatabase = await new Promise(ok => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); });
    const v: any = await new Promise(ok => { const r = db.transaction('cache').objectStore('cache').get('render-out'); r.onsuccess = () => ok(r.result.v); }), y = v.find((o: any) => o.par === 'r1'), e = v.find((o: any) => o.id === 'r1');
    const d = async (s: string) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d')!; g.drawImage(i, 0, 0); return (u: number, w: number) => [...g.getImageData(Math.round(u * c.width), Math.round(w * c.height), 1, 1).data]; };
    const A = await d(e.src), B = await d(y.src); return { tash: [A(.05, .05), B(.05, .05), A(.92, .9), B(.92, .9)], ich: [A(.45, .45), B(.45, .45)] }; });
  expect(px.tash[1]).toEqual(px.tash[0]); expect(px.tash[3]).toEqual(px.tash[2]); expect(px.ich[1]).not.toEqual(px.ich[0]);
  expect(errs).toEqual([]);
});

test('telefon: natijalar galereyasi, uzoq bosib tanlash, yuborish varagʻi, kattalashtirish', async ({ page }) => {
  const errs = xatolar(page), posted = await och(page); await bolim(page, 'natija');
  const k = T(page, '.rt-gal [data-out=r1]'); await expect(k).toBeVisible(); const b = (await k.boundingBox())!;
  await page.mouse.move(b.x + 60, b.y + 60); await page.mouse.down(); await page.waitForTimeout(560); await page.mouse.up();
  await expect(k).toHaveAttribute('aria-pressed', 'true'); await expect(T(page, '.rt-tq b')).toHaveText('1 ta rasm');
  await T(page, '.rt-tq .tel-ib').tap(); await expect(T(page, '.rt-tq')).toHaveCount(0);
  await k.tap(); await expect(T(page, '.tel-past [data-b=kadr]')).toHaveAttribute('aria-current', 'page');
  await T(page, '#rtUlash').tap(); await expect(T(page, '.rt-modal .tel-qt b')).toHaveText(['Mijozga yuborish', 'Albomga qoʻyish', 'Kattalashtirish ×2', 'Telefonga saqlash', 'Asos rasm qilish', 'Oʻchirish']);
  const [dl] = await Promise.all([page.waitForEvent('download'), T(page, '.rt-modal .tel-qt').nth(3).tap()]); expect(dl.suggestedFilename()).toMatch(/^render-.+\.png$/);
  await T(page, '#rtUlash').tap(); await T(page, '.rt-modal .tel-qt').nth(2).tap(); await expect.poll(() => posted.length).toBe(1); expect(posted[0]).toMatchObject({ engine: 'up2' });
  expect(errs).toEqual([]);
});

test('telefon: boʻsh loyihada rasm yuklanadi; toʻliq koʻrinishga oʻtiladi va qaytiladi', async ({ page }) => {
  await och(page, true); await expect(T(page, '.rt-bosh')).toBeVisible();
  await page.setInputFiles('#renFile', 'tests/e2e/fixtures/terrarium.png'); await expect(T(page, '.rt-k[aria-pressed=true]')).toHaveCount(1); await expect(T(page, '.rt-bosh')).toBeHidden();
  await T(page, '#rtSozla').tap(); await T(page, '#rtToliq').tap(); await expect(page.locator('#rsBody')).toBeVisible();
  await page.locator('#rtQayt').tap(); await expect(T(page, '.tel-past')).toBeVisible();
});
