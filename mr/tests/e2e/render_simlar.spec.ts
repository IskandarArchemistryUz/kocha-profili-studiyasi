import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* 22.12 qabul testi (egasi: «Render taxtasida liniyalar bogʻlanishi chiroyli effektlar bilan, interfeys zamonaviy va minimalistik»):
   1) Sahna — rasm ustida hech narsa turmaydi, har bir asbob rasmga sim bilan ulangan; 2) Taxta — yangi amal boshqa rasmni yopmaydi, bosilgan rasm joyida qoladi;
   3) klaviatura — ekrandan tashqaridagi rasmga kamera boradi; 4) film — tanlangan har kadrdan bitta sim; 5) harakat oʻchirilgan boʻlsa — hammasi darhol joyida.
   Soxta server — tanga sarflanmaydi. */
const B64 = readFileSync(join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
const API = 'https://api.test', R2 = 'https://r2.test';
/** [id, asos, ota natija] — jami ikki asos, toʻrt natija */
const NATIJA: [string, string, string?][] = [['r1', 'sA'], ['r2', 'sA', 'r1'], ['r3', 'sA'], ['r4', 'sB']];

async function och(page: Page, mode: 'sahna' | 'taxta'): Promise<string[]> {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g/, r => r.abort());
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 40, trialsLeft: 0, owner: false });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { magi2: { coins: 5 }, film: { coins: 4, lab: true }, fast: { coins: 1 }, pro: { coins: 2 }, nb3: { coins: 2 }, up2: { coins: 1 } } });
    if (u.pathname === '/render/upload-url') return json(200, { key: 'in/u1/1.webp', url: `${R2}/put/1`, method: 'PUT', headers: { 'content-type': 'image/webp' } });
    if (u.pathname === '/render/jobs') return json(200, { id: '9', status: 'running', engine: 'film', coins: 4, downgraded: false });
    if (u.pathname === '/render/jobs/9') return json(200, { id: '9', status: 'running', engine: 'film', source: 'mr', coins: 4, created: new Date().toISOString(), params: {}, tag: 'y' });
    if (u.pathname === '/render/history') return json(200, { items: [] });
    return json(404, {});
  });
  await page.route(`${R2}/**`, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '' }));
  await page.addInitScript(([a, m]) => { if (sessionStorage.getItem('b')) return; sessionStorage.setItem('b', '1'); localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); localStorage.removeItem('ren-state'); localStorage.setItem('ren-mode', m); localStorage.setItem('render-base', 'sA'); }, [API, mode]);
  await page.goto('./render.html?asosiy=1'); await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async ([b64, js]) => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    // 16:9 asos (haqiqiy kadr nisbati)
    const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode(); const c = document.createElement('canvas'); c.width = 640; c.height = 360; c.getContext('2d')!.drawImage(im, 0, 0, 640, 360); const img = c.toDataURL('image/jpeg', .7), t0 = Date.UTC(2026, 11, 22, 4);
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'), s = t.objectStore('cache');
      s.put({ k: 'render-src', t: t0, v: ['sA', 'sB'].map((id, i) => ({ id, name: i ? 'Koʻcha' : 'Hovli tomondan', from: 'mr', subj: 'reja', t: new Date(t0 - i).toISOString(), img, w: 640, h: 360 })) });
      s.put({ k: 'render-out', t: t0, v: (js as [string, string, string?][]).map(([id, srcId, par], i) => ({ id, srcId, src: img, orig: img, name: `${srcId} · Natija ${i + 1}`, prompt: '', model: 'Nano Banana 3', t: new Date(t0 + i * 1000).toISOString(), sty: 'foto', fid: 'qatiy', refs: 0, ...(par ? { par } : {}) })).reverse() });
      t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
    db.close();
  }, [B64, NATIJA] as const);
  await page.reload(); await page.waitForSelector(mode === 'taxta' ? '#rsBoard .rs-node.base' : '#rsTools .rs-tl', { state: 'attached' });
  return errs;
}
type R = { x: number; y: number; r: number; b: number };
const quti = (page: Page, q: string): Promise<R[]> => page.locator(q).evaluateAll(L => L.map(e => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom }; }));
const ust = (a: R, b: R) => a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;
/** Prujinalar tinchiguncha: ketma-ket ikki oʻlchov bir xil */
const tindi = async (page: Page, q: string): Promise<R[]> => { let a = await quti(page, q); for (let i = 0; i < 30; i++) { await page.waitForTimeout(120); const b = await quti(page, q); if (JSON.stringify(a) === JSON.stringify(b)) return b; a = b; } return a; };

for (const [w, h] of [[1440, 900], [1024, 498]] as const) test(`22.12 Sahna ${w} × ${h}: rasm ustida hech narsa yoʻq, har bir asbob rasmga sim bilan ulangan`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); const errs = await och(page, 'sahna');
  const [rasm] = await tindi(page, '.rs-frame');
  for (const x of await quti(page, '#rsTools,#rsRail,.rs-view,.rs-cmp,.eko')) expect(ust(rasm, x), JSON.stringify(x)).toBe(false);
  expect((rasm.b - rasm.y) / h).toBeGreaterThan(.5);   // rasm — asosiy narsa
  const tl = await quti(page, '#rsTools .rs-tl'); expect(tl.length).toBeGreaterThanOrEqual(5);
  // har bir tugmaga rasmning oʻng chetidan bitta sim keladi
  const sim = await page.locator('.rs-simlar path').evaluateAll(L => L.map(e => { const p = e as unknown as SVGPathElement, m = p.getScreenCTM()!, n = p.getTotalLength(), a = p.getPointAtLength(0).matrixTransform(m), b = p.getPointAtLength(n).matrixTransform(m); return [a.x, a.y, b.x, b.y]; }));
  for (const t of tl) expect(sim.some(s => Math.abs(s[0] - rasm.r) < 12 && Math.abs(s[3] - (t.y + t.b) / 2) < 2 && Math.abs(s[2] - t.x) < 4), JSON.stringify([t, sim])).toBe(true);
  // yozuvlar kesilmagan, pastki qator bir chiziqda
  expect(await page.locator('#rsTools .rs-tl b').evaluateAll(L => L.filter(e => e.scrollWidth > e.clientWidth).map(e => e.textContent))).toEqual([]);
  const q = await quti(page, '#rsRow .rs-chip,#rsRow .rs-go'); expect(new Set(q.map(x => Math.round((x.y + x.b) / 2))).size).toBe(1);
  expect(errs).toEqual([]);
});

/** 23.12: tugma nomi hech bir tilda kesilmaydi — sigʻmasa ikki qatorga tushadi */
for (const [w, h] of [[1440, 900], [1024, 498]] as const) test(`23.12 Sahna ${w} × ${h}: asboblar nomi oʻn tilda toʻliq oʻqiladi`, async ({ page }) => {
  test.setTimeout(120_000); await page.setViewportSize({ width: w, height: h }); await och(page, 'sahna'); const kesik: string[] = [];
  for (const til of ['uz', 'ru', 'en', 'es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk']) {
    await page.evaluate(t => { localStorage.setItem('mr-lang', t); localStorage.setItem('kps_lang', t); }, til); await page.reload(); await page.waitForSelector('#rsTools .rs-tl', { state: 'attached' }); await page.evaluate(() => document.fonts.ready);
    kesik.push(...(await page.locator('#rsTools .rs-tl').evaluateAll(L => L.flatMap(e => { const b = e.querySelector('b')!, r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), q = b.getBoundingClientRect(), e0 = e.getBoundingClientRect(); return t.right > q.right + 1 || t.bottom > q.bottom + 1 || q.height > e0.height + 1 ? [`${b.textContent} (${Math.round(t.width)} × ${Math.round(t.height)} / ${Math.round(q.width)} × ${Math.round(q.height)})`] : []; }))).map(x => `${til}: ${x}`));
  }
  expect(kesik).toEqual([]);
});

test('22.12 Taxta: yangi amal boshqa rasmni yopmaydi, bosilgan rasm joyida qoladi, bekor qilinsa hammasi qaytadi', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); const errs = await och(page, 'taxta');
  await expect(page.locator('.rs-node')).toHaveCount(6); const oldin = await tindi(page, '.rs-node .im'), bosh = await quti(page, '[data-node=r1] .im');
  await expect(page.locator('.rs-wires path')).toHaveCount(4);   // har natijaga bitta sim
  await page.locator('.rs-port[data-port=r1]').click(); await expect(page.locator('#rsDraft [data-act]').first()).toBeVisible();
  const rasm = await tindi(page, '.rs-node .im'), karta = await quti(page, '#rsDraft [data-act]');
  for (const k of karta) for (const r of rasm) expect(ust(k, r)).toBe(false);
  const [keyin] = await quti(page, '[data-node=r1] .im'); expect(Math.hypot(keyin.x - bosh[0].x, keyin.y - bosh[0].y)).toBeLessThan(3);
  await expect(page.locator('.rs-wires path')).toHaveCount(4 + karta.length);   // har amalga oʻz simi
  await page.locator('#rsDraft [data-act=render]').click(); const [yozuv] = await tindi(page, '#rsDraft'); for (const r of await quti(page, '.rs-node .im')) expect(ust(yozuv, r)).toBe(false);
  await page.keyboard.press('Escape'); await expect(page.locator('#rsDraft')).toHaveCount(0); await expect(page.locator('.rs-wires path')).toHaveCount(4);
  expect((await tindi(page, '.rs-node .im')).length).toBe(oldin.length); expect(errs).toEqual([]);
});

test('22.12 Taxta: klaviatura bilan ekrandan tashqaridagi rasmga oʻtilsa, kamera oʻsha yerga boradi', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 498 }); const errs = await och(page, 'taxta'); await tindi(page, '.rs-node .im');
  for (let i = 0; i < 60 && !(await page.evaluate(() => document.activeElement?.getAttribute('data-node') === 'r4')); i++) await page.keyboard.press('Tab');
  await expect(page.locator('[data-node=r4]')).toBeFocused(); const [r] = await tindi(page, '[data-node=r4] .im'), [t] = await quti(page, '#rsBoard');
  expect(r.x >= t.x && r.r <= t.r && r.y >= t.y && r.b <= t.b, JSON.stringify([r, t])).toBe(true);
  expect(await page.locator('#rsBoard').evaluate(e => [e.scrollTop, e.scrollLeft])).toEqual([0, 0]); expect(errs).toEqual([]);
});

test('22.12 Film: hamma rasm koʻrinadi, tanlangan har kadrdan filmga bitta sim boradi', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 498 }); const errs = await och(page, 'taxta');
  await page.locator('#rsFilmBtn').click(); const rasm = await tindi(page, '.rs-node .im'), [panel] = await quti(page, '#rsFilm'), [t] = await quti(page, '#rsBoard');
  for (const r of rasm) { expect(ust(r, panel)).toBe(false); expect(r.x >= t.x && r.r <= t.r && r.y >= t.y).toBe(true); }
  for (const id of ['r3', 'r1', 'r4']) await page.locator(`[data-node=${id}]`).click();
  await expect(page.locator('.rs-fnum')).toHaveCount(3); await expect(page.locator('#rsFilm .fc[data-film]')).toHaveCount(3);
  await page.locator('#rsFilmGo').click(); await expect(page.locator('.rs-kut')).toHaveCount(1); await expect(page.locator('.rs-wires path')).toHaveCount(3);
  expect(errs).toEqual([]);
});

test('22.12 Harakat oʻchirilgan boʻlsa: rasmlar va simlar darhol oʻz joyida', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.setViewportSize({ width: 1440, height: 900 }); const errs = await och(page, 'taxta');
  await page.locator('.rs-port[data-port=r1]').click(); const a = await quti(page, '.rs-node .im,#rsDraft [data-act]'); await page.waitForTimeout(500);
  expect(await quti(page, '.rs-node .im,#rsDraft [data-act]')).toEqual(a);
  expect(await page.evaluate(() => document.getAnimations().filter(x => (x.effect as KeyframeEffect).target?.closest('.rs-body')).length)).toBe(0); expect(errs).toEqual([]);
});
