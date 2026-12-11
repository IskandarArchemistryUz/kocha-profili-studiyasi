import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* 11.12 (egasi: «1-2-5-6-8») — Render «sodda» koʻrinishi prototipi: bitta yozish qatori, andoza kartalari,
   Sahna | Taxta, natija ustida asboblar, «/» koʻnikmalar. 23:03: «Avvalgi» yoʻq; Animatsiya va rasmli uslublar. Soxta server — tanga sarflanmaydi. */
const B64 = readFileSync(join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
const API = 'https://api.test', R2 = 'https://r2.test';

async function mock(page: Page): Promise<Record<string, unknown>[]> {
  const posted: Record<string, unknown>[] = [];
  const jobs = new Map<string, { n: number; body: Record<string, unknown> }>();
  const view = (id: string, full: boolean) => {
    const j = jobs.get(id)!, done = j.n >= 2;
    return { id, status: done ? 'done' : 'running', engine: j.body.engine, source: j.body.source, coins: 2, created: new Date(Date.UTC(2026, 11, 11, 17, 0, Number(id))).toISOString(), finished: null, downgraded: false,
      params: { subj: j.body.subj, style: j.body.style, fid: j.body.fid, refs: 0 }, tag: j.body.tag ?? 'x',
      ...(done ? { thumb: `${R2}/get/th/${id}.png`, ...(full ? { out: `${R2}/get/out/${id}.png`, w: 256, h: 256, prompt: '…' } : {}) } : {}) };
  };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 40, trialsLeft: 0, owner: false });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { vid: { coins: 6 }, fast: { coins: 1 }, pro: { coins: 2 }, pro4k: { coins: 4 }, nb3: { coins: 2 }, up2: { coins: 1 } }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner: false, parallel: 4 });
    if (u.pathname === '/render/upload-url') return json(200, { key: 'in/u1/1.webp', url: `${R2}/put/1`, method: 'PUT', headers: { 'content-type': 'image/webp' } });
    if (u.pathname === '/render/jobs' && m === 'POST') { const b = r.request().postDataJSON(); posted.push(b); const id = String(posted.length); jobs.set(id, { n: 0, body: b }); return json(200, { id, status: 'running', engine: b.engine, coins: 2, downgraded: false, balance: 38 }); }
    const jm = /^\/render\/jobs\/(\d+)$/.exec(u.pathname);
    if (jm && jobs.has(jm[1])) { jobs.get(jm[1])!.n++; return json(200, view(jm[1], true)); }
    if (u.pathname === '/render/history') return json(200, { items: [...jobs.keys()].reverse().map(id => view(id, false)) });
    return json(404, {});
  });
  await page.route(`${R2}/**`, async r => {
    const cors = { 'access-control-allow-origin': '*' };
    if (r.request().method() === 'PUT') return r.fulfill({ status: 200, headers: cors, body: '' });
    if (new URL(r.request().url()).pathname.startsWith('/get/')) return r.fulfill({ status: 200, headers: cors, contentType: 'image/png', body: Buffer.from(B64, 'base64') });
    return r.fulfill({ status: 404, headers: cors, body: '' });
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); }, API);
  return posted;
}

test('11.12 sodda Render: andoza → 4 uslub bir bosishda, natija asboblari, «/», Nozik sozlash, Animatsiya, Taxta, rasmli uslublar', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => { errs.push(`dialog: ${d.message()}`); void d.dismiss(); });
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load|status of 40[124]/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.removeItem('ren-mode'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  const posted = await mock(page);
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async b64 => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: 'render-src', v: [{ id: 'sMR1', name: 'Hovli tomondan', from: 'mr', subj: 'reja', t: new Date().toISOString(), img: `data:image/png;base64,${b64}`, w: 256, h: 256 }], t: Date.now() }); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  }, B64);
  await page.goto('./render.html?asosiy=1#/s/sMR1');

  // boʻsh holat: andoza kartalari, eski uch ustun yashirin
  await expect(page.locator('#rsStart h1')).toHaveText('Bugun nimani koʻrsatamiz?');
  await expect(page.locator('#rsCards .rs-card')).toHaveCount(6);
  await expect(page.locator('#rsStyles .rs-sty')).toHaveCount(13);
  await expect(page.locator('.ren-body')).toBeHidden();
  await expect(page.locator('#rsUi')).toHaveCount(0);   // «Avvalgi» yoʻq
  await expect(page.locator('#rsRow [data-pop=asos]')).toContainText('Hovli tomondan');

  // Nozik sozlash: eski oʻng paneldagi tanlovlar shu yerda
  await page.locator('#rsRow [data-pop=tune]').click();
  await expect(page.locator('#rsSubj button[aria-pressed=true]')).toHaveText('Master reja');
  await expect(page.locator('#rsFid button')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(page.locator('#rsPop')).toBeHidden();

  // «/» koʻnikmalar
  await page.locator('#rsTa').click();
  await page.keyboard.type('/');
  await expect(page.locator('.rs-pop.p-slash')).toContainText('/uslub');
  await page.keyboard.press('Escape');

  // andoza «Kun vaqti va fasl»: 4 uslub, narx 4 × 2 = 8 tanga
  await page.locator('[data-card=kun]').click();
  await expect(page.locator('#rsTpl')).toContainText('Kun vaqti va fasl');
  await expect(page.locator('#rsGo')).toContainText('4 ta rasm');
  await expect(page.locator('#rsGo .ren-price')).toContainText('8');
  await page.locator('#rsGo').click();
  await expect.poll(() => posted.map(b => b.style).join(','), { timeout: 15_000 }).toBe('foto,oltin,kech,qish');

  // natija: tasma (4 natija), asboblar
  await expect(page.locator('#rsRail [data-out]')).toHaveCount(4, { timeout: 20_000 });
  await expect(page.locator('#rsTools [data-tool=up]')).toBeEnabled();
  await expect(page.locator('#rsTpl')).toHaveCount(0);   // andoza bir martalik
  await page.locator('#rsView button', { hasText: 'Solishtirish' }).click();
  await expect(page.locator('#rsStage .ren-cmp')).toBeVisible();

  // Animatsiya: natija ustidagi tugma → harakat, davomiylik, narx → video natija
  await page.locator('#rsView button', { hasText: 'Natija' }).click();
  await page.locator('#rsTools [data-tool=video]').click();
  await expect(page.locator('.rs-pop.p-video')).toBeVisible();
  await page.locator('#rsMove [data-move=yaqinlashish]').click();
  await expect(page.locator('#rsVid')).toContainText('Yaqinlashish · 5 s');
  await expect(page.locator('#rsGo')).toContainText('Video yaratish');
  await expect(page.locator('#rsGo .ren-price')).toContainText('6');
  await page.locator('#rsGo').click();
  await expect.poll(() => { const b = posted[posted.length - 1]; return `${b.engine}:${b.motion}:${b.dur}`; }, { timeout: 15_000 }).toBe('vid:yaqinlashish:5');
  await expect(page.locator('#rsRail button.v')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('#rsVideo')).toBeAttached();
  await expect(page.locator('#rsView button', { hasText: 'Solishtirish' })).toBeDisabled();
  await expect(page.locator('#rsVid')).toHaveCount(0);   // bir martalik

  // Taxta: asos, 4 rasm va video (video oʻz natijasiga ulangan), tanlanganda pastda asboblar
  await page.locator('#rsMode [data-mode=taxta]').click();
  await expect(page.locator('#rsBoard .rs-node.base')).toHaveCount(1);
  await expect(page.locator('#rsBoard .rs-node.res')).toHaveCount(5);
  await expect(page.locator('#rsBoard .rs-node.vid')).toHaveCount(1);
  await expect(page.locator('#rsBoard .rs-wires path')).toHaveCount(5);
  await expect(page.locator('#rsBoard .rs-wires path.d')).toHaveCount(1);
  await page.locator('#rsBoard .rs-node.res').first().click();
  await expect(page.locator('#rsNodeBar')).toBeVisible();

  // rasmli uslublar
  await page.locator('#rsMode [data-mode=sahna]').click();
  await page.locator('#rsRow [data-pop=uslub]').click();
  await expect(page.locator('.rs-pop.p-uslub .rs-sty')).toHaveCount(13);
  await page.locator('.rs-pop.p-uslub [data-sty=akvarel]').click();
  await expect(page.locator('#rsRow [data-pop=uslub]')).toContainText('Akvarel eskiz');
  expect(errs).toEqual([]);
});
