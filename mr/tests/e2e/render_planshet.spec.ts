import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { mock, seed } from './render_qurilma_fx';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Render planshetda. Qabul testi tasdiqlangan prototip boʻyicha: rasm va unga ulangan asboblar
   bitta ekranda (yotiq va tik), qalam darhol belgilaydi, «Erkin kamera» loyihaning jonli 3D modeli, «Taxta» kompyuterdagi taxtaning oʻzi. */
test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });

const ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
const P = (page: Page, s: string) => page.locator(`.rp ${s}`);
const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
async function och(page: Page, bosh = false): Promise<Record<string, unknown>[]> { const posted = await mock(page, false); await seed(page, bosh); await P(page, '.rp-as').waitFor(); await page.waitForTimeout(1900); return posted; }
const chegara = async (page: Page): Promise<number> => Number(await P(page, '.rt-tut').getAttribute('aria-valuenow'));
const yomon = (page: Page): Promise<string[]> => page.evaluate(() => { const out: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.rp button, .rp [role=slider], .rp textarea')) {
  const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('.rp-tas,.rt-tut') || e.matches('.rt-tut')) continue; const n = e.textContent || e.ariaLabel;
  if (r.left < -.5 || r.right > innerWidth + .5) out.push(`chiqdi: ${n}`); if (r.height < 43.5 || r.width < 43.5) out.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${n}`); }
  if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) out.push('skroll'); return out; });
const qalam = async (page: Page, nuq: [number, number][]): Promise<void> => { const r = (await P(page, '.rt-oyna').boundingBox())!; await P(page, '.rt-oyna').evaluate((e, a) => { a.forEach(([x, y], i) => e.dispatchEvent(new PointerEvent(!i ? 'pointerdown' : 'pointermove', { pointerId: 9, pointerType: 'pen', isPrimary: true, bubbles: true, cancelable: true, buttons: 1, clientX: x, clientY: y, pressure: .5 }))); const [x, y] = a[a.length - 1]; e.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, pointerType: 'pen', isPrimary: true, bubbles: true, clientX: x, clientY: y })); }, nuq.map(([u, v]) => [r.x + r.width * u, r.y + r.height * v])); };
const HALQA: [number, number][] = [[.3, .3], [.4, .28], [.5, .28], [.6, .35], [.62, .45], [.6, .55], [.5, .62], [.4, .6], [.32, .5], [.3, .32]];

test('planshet: yotiq va tik holatda hammasi bitta ekranda, tugmalar barmoqqa mos', async ({ page }) => {
  const errs = xatolar(page); await och(page); await expect(page.locator('#ren > header.eko')).toBeHidden(); await expect(page.locator('#rsBody')).toBeHidden();
  await expect(P(page, '.rp-q')).toHaveCount(8); expect(await yomon(page)).toEqual([]);
  const r = (await P(page, '.rp-ram').boundingBox())!, a = (await P(page, '.rp-as').boundingBox())!; expect(r.x + r.width).toBeLessThan(a.x + 40);
  for (const k of ['uslub', 'tavsif', 'model', 'soni']) { await P(page, `.rp-q[data-k=${k}] .rp-qb`).tap(); await page.waitForTimeout(420); expect(await yomon(page), k).toEqual([]); }
  await page.setViewportSize({ width: 820, height: 1180 }); await page.waitForTimeout(500); await expect(P(page, '.rp-kb')).toHaveClass(/tik/);
  for (const k of ['uslub', 'tavsif', 'model', 'soni']) { await P(page, `.rp-q[data-k=${k}] .rp-qb`).tap(); await page.waitForTimeout(150); await expect(P(page, '.rp-ich')).toBeVisible(); expect(await yomon(page), `tik ${k}`).toEqual([]); }
  const g = (await P(page, '#rtGo').boundingBox())!, t = (await P(page, '.rp-tas').boundingBox())!; expect(g.y + g.height).toBeLessThanOrEqual(t.y + 44);
  expect(errs).toEqual([]);
});

test('planshet: chegara suriladi, uslub tanlanadi, render foiz bilan yaratiladi', async ({ page }) => {
  const errs = xatolar(page), posted = await och(page), a0 = await chegara(page); expect(a0).toBeGreaterThan(40);
  const t = (await P(page, '.rt-tut').boundingBox())!, x = t.x + t.width / 2, y = t.y + t.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 260, y, { steps: 8 }); await page.waitForTimeout(120); await page.mouse.up(); expect(await chegara(page)).toBeLessThan(a0 - 15);
  await P(page, '.rp-q[data-k=uslub] .rp-qb').tap(); await P(page, '.rp-usl [data-id=oltin]').tap(); await expect(P(page, '.rp-usl [data-id=oltin]')).toHaveAttribute('aria-pressed', 'true');
  const g = P(page, '#rtGo'); await expect(g).toContainText('2 tanga'); await g.tap(); await expect(g).toContainText('%');
  await expect.poll(() => posted.length).toBe(1); expect(posted[0]).toMatchObject({ engine: 'pro', style: 'oltin', tag: 'sMR1' });
  await expect(g).toContainText('Qayta render', { timeout: 20_000 }); await expect.poll(() => chegara(page), { timeout: 6000 }).toBe(100); expect(errs).toEqual([]);
});

test('planshet: xato matni uslublar ochiq turganda ham render tugmasi ustida koʻrinadi', async ({ page }) => {
  await och(page); await page.route('https://api.test/render/jobs', r => r.fulfill({ status: 409, headers: { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' }, contentType: 'application/json', body: '{"error":"x","message":"Sinov xatosi"}' }));
  await P(page, '.rp-q[data-k=uslub] .rp-qb').tap(); await P(page, '#rtGo').tap(); const x = P(page, '[role=alert]'); await expect(x).toContainText('Xato yuz berdi'); await expect(x).toBeInViewport({ ratio: 1 });
  const a = (await x.boundingBox())!, g = (await P(page, '#rtGo').boundingBox())!; expect(a.y + a.height).toBeLessThanOrEqual(g.y); expect(await yomon(page)).toEqual([]);
});

test('planshet: qalam rasmga tegishi bilan belgilaydi, tuzatish yuboriladi', async ({ page }) => {
  const errs = xatolar(page), posted = await och(page); await qalam(page, HALQA);
  const t = P(page, '#rtTuzat'); await expect(t).toBeEnabled(); await expect(P(page, '.rt-cp[aria-pressed=true]')).toHaveCount(1); expect(await yomon(page)).toEqual([]);
  await P(page, '.rp-tz .tel-ib').tap(); await expect(t).toBeDisabled(); await qalam(page, HALQA); await qalam(page, HALQA.map(([u, v]) => [u * .4 + .6, v * .4 + .1])); await t.tap(); await expect(t).toContainText('%');
  await expect.poll(() => posted.length).toBe(1); expect(posted[0]).toMatchObject({ engine: 'nb3m', source: 'natija', tag: 'sMR1' }); expect(posted[0].marks as unknown[]).toHaveLength(1);
  /* ikkala belgi ham oʻzgaradi, belgidan tashqarisi asl qoladi */
  await expect.poll(() => page.evaluate(async () => { const db: IDBDatabase = await new Promise(ok => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); }), v: any = await new Promise(ok => { const r = db.transaction('cache').objectStore('cache').get('render-out'); r.onsuccess = () => ok(r.result.v); }), y = v.find((o: any) => o.par === 'r1'), e = v.find((o: any) => o.id === 'r1'); if (!y) return [];
    const d = async (s: string) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d')!; g.drawImage(i, 0, 0); return (u: number, w: number) => [...g.getImageData(Math.round(u * c.width), Math.round(w * c.height), 1, 1).data].join(); }, A = await d(e.src), B = await d(y.src);
    return [[.46, .45], [.78, .28], [.05, .95]].map(([u, w]) => A(u, w) !== B(u, w)); }), { timeout: 25_000 }).toEqual([true, true, false]);
  await expect(t).toBeDisabled({ timeout: 25_000 }); await P(page, '#rtTayyor').tap(); await expect(P(page, '#rtGo')).toBeVisible(); expect(errs).toEqual([]);
});

test('planshet: Taxta — kompyuterdagi taxtaning oʻzi, ikki barmoq yaqinlashtiradi, qaytiladi', async ({ page }) => {
  const errs = xatolar(page); await och(page); await P(page, '[data-rej=taxta]').tap(); await expect(page.locator('#rsBody .rs-board')).toBeVisible(); await expect(P(page, '.rp-kb')).toBeHidden(); await page.waitForTimeout(900);
  const b = (await page.locator('.rs-board').boundingBox())!; expect(b.y).toBeGreaterThanOrEqual(51); const foiz = async (): Promise<number> => Number((await page.locator('.rs-zoom').textContent())!.replace(/\D/g, ''));
  const z0 = await foiz(), cdp = await page.context().newCDPSession(page), x = b.x + b.width * .3, y = b.y + b.height * .75, tq = (type: string, d: number) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: d ? [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }] : [] });
  await tq('touchStart', 40); for (const d of [50, 64, 80]) await tq('touchMove', d); await tq('touchEnd', 0); await expect.poll(foiz).toBeGreaterThan(z0 * 1.5);
  await P(page, '[data-rej=kadr]').tap(); await expect(P(page, '.rp-ram')).toBeVisible(); await expect(page.locator('#rsBody')).toBeHidden(); expect(errs).toEqual([]);
});

test('planshet: erkin kamera — loyihaning 3D modeli, linza va quyosh, shu kadrdan render', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page), posted = await mock(page, false);
  await page.goto('./?asosiy=1'); await page.setInputFiles('#file', { name: 'e.archemistry.json', mimeType: 'application/json', buffer: readFileSync(ETALON) }); await page.waitForURL(/#\/p\//, { timeout: 60_000 });
  const id = /#\/p\/([^/?]+)/.exec(page.url())![1]; await page.waitForTimeout(1500); await page.goto(`./render.html?asosiy=1&p=${id}`);
  const c = P(page, '.rp-3d canvas').first(); await expect(c).toBeVisible({ timeout: 60_000 }); await expect(P(page, '.rp-kut')).toHaveCount(0, { timeout: 60_000 }); await expect(P(page, '.rp-tas [data-id=jonli]')).toHaveAttribute('aria-pressed', 'true');
  await expect(P(page, '.rp-chq')).not.toHaveClass(/xira/); expect(await yomon(page)).toEqual([]);
  const rasm = async (): Promise<string> => { await page.waitForTimeout(700); return (await P(page, '.rp-3d').screenshot({ type: 'jpeg', quality: 40 })).toString('base64'); };
  const a = await rasm(), r = (await c.boundingBox())!; await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + r.width / 2 + 180, r.y + r.height / 2, { steps: 5 }); await page.mouse.up(); const b = await rasm(); expect(b).not.toBe(a);
  for (const n of ['Linza', 'Quyosh vaqti']) { const s = P(page, `[role=slider][aria-label="${n}"]`), v = await s.getAttribute('aria-valuenow'), q = (await s.boundingBox())!; await page.mouse.move(q.x + q.width / 2, q.y + q.height - 14); await page.mouse.down(); await page.mouse.move(q.x + q.width / 2 - 140, q.y + q.height - 14, { steps: 6 }); await page.waitForTimeout(120); await page.mouse.up(); await expect.poll(() => s.getAttribute('aria-valuenow')).not.toBe(v); }
  expect(await rasm()).not.toBe(b);
  await P(page, '#rtGo').tap(); await expect.poll(() => posted.length, { timeout: 30_000 }).toBe(1); expect(posted[0]).toMatchObject({ source: 'mr' });
  await expect(P(page, '.rp-tas .rt-k[aria-pressed=true] b')).toContainText('Erkin kamera'); expect(errs).toEqual([]);
});
