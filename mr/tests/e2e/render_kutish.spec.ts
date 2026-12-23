import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* 22.12 qabul testi (egasi: «zagruzka vaqtida ham animatsiya, logotip bilan bogʻliq», tanlovi — «Kolba»): Render kutishi.
   1) Tayyorlanayotgan rasm burchagida kolba va foiz turadi; 2) foiz Sahnada ham, Taxtada ham bir xil va qayta kirilganda noldan boshlanmaydi;
   3) boshqa asos rasm ochilsa, unda burchak yoʻq; 4) natija kelgach burchak ketadi va yangi rasm koʻrinadi; 5) xatoda burchak ketadi, rasm joyida qoladi.
   Soxta server — tanga sarflanmaydi. */
const B64 = readFileSync(join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
const API = 'https://api.test', R2 = 'https://r2.test';
type Holat = { s: 'running' | 'done' | 'failed' };

async function och(page: Page, H: Holat): Promise<string[]> {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 40, trialsLeft: 0, owner: false });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { magi2: { coins: 5 }, fast: { coins: 1 }, pro: { coins: 2 }, nb3: { coins: 2 }, up2: { coins: 1 } } });
    if (u.pathname === '/render/upload-url') return json(200, { key: 'in/u1/1.webp', url: `${R2}/put/1`, method: 'PUT', headers: {} });
    if (u.pathname === '/render/jobs') return json(200, { id: '9', status: 'running', engine: 'nb3', coins: 2, downgraded: false });
    if (u.pathname === '/render/jobs/9') return json(200, { id: '9', status: H.s, engine: 'nb3', source: 'mr', coins: 2, created: new Date().toISOString(), params: { subj: 'reja', style: 'foto', fid: 'qatiy', refs: 0 }, tag: 'sA',
      ...(H.s === 'done' ? { url: `${R2}/get/1.png`, thumb: `${R2}/get/1.png` } : H.s === 'failed' ? { error: 'xato', errDetail: 'sinov' } : {}) });
    if (u.pathname === '/render/history') return json(200, { items: [] });
    return json(404, {});
  });
  await page.route(`${R2}/**`, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, ...(r.request().method() === 'GET' ? { contentType: 'image/png', body: Buffer.from(B64, 'base64') } : { body: '' }) }));
  await page.addInitScript(a => { if (sessionStorage.getItem('b')) return; sessionStorage.setItem('b', '1'); localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); localStorage.setItem('ren-mode', 'sahna'); }, API);
  await page.goto('./render.html?asosiy=1'); await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async b64 => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode(); const t0 = Date.now();
    const kadr = (f: string) => { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d')!; g.filter = f; g.drawImage(im, 0, 0, 640, 360); return c.toDataURL('image/jpeg', .7); };
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite');
      t.objectStore('cache').put({ k: 'render-src', t: t0, v: ['sA', 'sB'].map((id, i) => ({ id, name: i ? 'Koʻcha' : 'Hovli', from: 'mr', subj: 'reja', t: new Date(t0 - i).toISOString(), img: kadr(i ? 'invert(1)' : 'none'), w: 640, h: 360 })) });
      t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
    db.close();
  }, B64);
  await page.reload(); await page.waitForSelector('#rsRow #rsGo:not([disabled])');
  return errs;
}
const foiz = async (page: Page, q: string): Promise<number> => Number(((await page.locator(`${q} b`).first().textContent()) ?? '').replace(/\D/g, ''));
const asos = async (page: Page, id: string): Promise<void> => { await page.click('#rsRow [data-pop=asos]'); await page.click(`.rs-pop [data-src=${id}] .pick`); };

test('22.12 Render kutishi: burchakda kolba va foiz, Taxtada ham oʻsha foiz, natija kelgach yangi rasm ochiladi', async ({ page }) => {
  const H: Holat = { s: 'running' }, errs = await och(page, H);
  await page.click('#rsGo'); const bur = page.locator('.rs-frame>.rs-bur');
  await expect(bur).toHaveCount(1); await expect(bur.locator('svg.kolba')).toBeVisible(); await expect(bur.locator('b')).toHaveText(/^\d+ %$/);
  await expect.poll(() => foiz(page, '.rs-frame>.rs-bur'), { timeout: 15_000 }).toBeGreaterThan(3); const p1 = await foiz(page, '.rs-frame>.rs-bur');
  // boshqa asos: unda hech narsa tayyorlanmayapti; qaytilganda foiz davom etadi
  await asos(page, 'sB'); await expect(page.locator('.rs-bur')).toHaveCount(0);
  await asos(page, 'sA'); await expect(bur).toHaveCount(1); expect(await foiz(page, '.rs-frame>.rs-bur')).toBeGreaterThanOrEqual(p1);
  // Taxtadagi kutish oʻrni — oʻsha ish, oʻsha foiz
  const s = await foiz(page, '.rs-frame>.rs-bur'); await page.click('#rsMode [data-mode=taxta]'); await expect(page.locator('.rs-kut>.rs-bur')).toHaveCount(1);
  expect(Math.abs(await foiz(page, '.rs-kut>.rs-bur') - s)).toBeLessThanOrEqual(5);
  await page.click('#rsMode [data-mode=sahna]'); await expect(bur).toHaveCount(1);
  const eski = await page.locator('.rs-frame>img.ren-img').getAttribute('src');
  H.s = 'done'; await expect(page.locator('#rsRail [data-out]')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('.rs-bur,.rs-eski')).toHaveCount(0, { timeout: 10_000 });
  await expect.poll(() => page.locator('.rs-frame>img.ren-img').getAttribute('src')).not.toBe(eski); await expect(page.locator('.rs-frame>img.ren-img')).toBeVisible();
  expect(errs).toEqual([]);
});

test('22.12 Render kutishi: xatoda burchak ketadi va asos rasm oʻz oʻlchamida qoladi', async ({ page }) => {
  const H: Holat = { s: 'running' }, errs = await och(page, H);
  await page.click('#rsGo'); await expect(page.locator('.rs-frame>.rs-bur')).toHaveCount(1);
  H.s = 'failed'; await expect(page.locator('#renErr')).toBeVisible({ timeout: 20_000 }); await expect(page.locator('.rs-bur')).toHaveCount(0, { timeout: 5000 });
  // natijalar qatori yoʻq — rasm qolgan joyni egallaydi (torayib yoʻqolib qolmaydi)
  await expect.poll(async () => (await page.locator('.rs-frame').boundingBox())?.width ?? 0).toBeGreaterThan(500);
  expect(errs).toEqual([]);
});
