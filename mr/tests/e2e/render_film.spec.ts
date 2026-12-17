import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* 17.12 prototip (egasi: «taxtada rakurslarni tayyorlab, keyin 30 s yaxlit animatsiya — oʻzimizning Render servisida; close-up da odamlar»):
   Taxtada «Film yigʻish» — tugunlar bosilgan tartibda tasmaga, kadr turi (Kadr / Yaqin kadr), davomiylik; server ga engine 'film' + shots.
   «Yangi amal» da «Yaqin kadr: odamlar» — tayyor tavsifli render. Soxta server — tanga sarflanmaydi. SHOTS=papka — kadrlar; FILM_IMG=rasm1,rasm2,… — asoslar */
const IMG = process.env.FILM_IMG ? process.env.FILM_IMG.split(',') : [];
const B64 = readFileSync(IMG[0] || join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
const OUTB = IMG.length ? [readFileSync(IMG[IMG.length - 1])] : [];
const MIME = IMG[0]?.endsWith('.jpg') ? 'image/jpeg' : 'image/png';
const SRCS = (IMG.length ? IMG : [0, 1, 2, 3].map(() => '')).slice(0, Math.max(4, IMG.length - 1)).map(f => f ? readFileSync(f).toString('base64') : B64);
const NAMES = ['Qush parvozi', 'Koʻcha, odam boʻyi', 'Hovli ichi', 'Balkondan', 'Xonadan', 'Tun'];
const SHOTS = process.env.SHOTS ?? '';
const API = 'https://api.test', R2 = 'https://r2.test';

async function mock(page: Page, o: { film?: boolean; owner?: boolean } = {}): Promise<Record<string, unknown>[]> {
  const posted: Record<string, unknown>[] = [];
  const jobs = new Map<string, { n: number; body: Record<string, unknown> }>();
  const view = (id: string, full: boolean) => {
    const j = jobs.get(id)!, done = j.n >= (process.env.SLOW ? 6 : 2);
    return { id, status: done ? 'done' : 'running', engine: j.body.engine, source: j.body.source, coins: 2, created: new Date(Date.UTC(2026, 11, 11, 17, 0, Number(id))).toISOString(), finished: null, downgraded: false,
      params: { subj: j.body.subj, style: j.body.style, fid: j.body.fid, refs: 0 }, tag: j.body.tag ?? 'x',
      ...(done ? { thumb: `${R2}/get/th/${id}.png`, ...(full ? { out: `${R2}/get/out/${id}.png`, w: 256, h: 256, prompt: '…' } : {}) } : {}) };
  };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 40, trialsLeft: 0, owner: false });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { magi2: { coins: 5 }, muse2: { coins: 4 }, ...(o.film ? { film: { coins: 4, lab: true } } : {}), fast: { coins: 1 }, pro: { coins: 2 }, pro4k: { coins: 4 }, nb3: { coins: 2 }, up2: { coins: 1 } }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner: !!o.owner, parallel: 4 });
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
    if (new URL(r.request().url()).pathname.startsWith('/get/')) return r.fulfill({ status: 200, headers: cors, contentType: MIME, body: OUTB.length ? OUTB[(Number(/(\d+)\.png$/.exec(new URL(r.request().url()).pathname)?.[1] ?? 1) - 1) % OUTB.length] : Buffer.from(B64, 'base64') });
    return r.fulfill({ status: 404, headers: cors, body: '' });
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); }, API);
  return posted;
}

test('17.12 Taxta «Film»: yaqin kadr (odamlar) + kadrlarni tartib bilan tanlash → engine film, shots, 10 s', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load|status of 40[124]|MEDIA_ERR|NotSupportedError|no supported source/i.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.setItem('ren-mode', 'taxta'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  const posted = await mock(page, { film: true, owner: true });
  const shot = async (n: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async ([srcs, mime, names]) => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const v = (srcs as string[]).map((b, i) => ({ id: `sMR${i + 1}`, name: (names as string[])[i] ?? `Rakurs ${i + 1}`, from: 'mr', subj: 'reja', t: new Date(Date.UTC(2026, 11, 17, 3, 0, i)).toISOString(), img: `data:${mime};base64,${b}`, w: 1600, h: 900, hint: 'CAMERA: 24 mm, as in the base image' }));
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: 'render-src', v, t: Date.now() }); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  }, [SRCS, MIME, NAMES] as const);
  await page.goto('./render.html?asosiy=1#/s/sMR2');
  const board = page.locator('#rsBoard');
  await expect(board.locator('#rsFilmBtn')).toBeVisible();

  // 1) «Yaqin kadr: odamlar» — koʻcha kadridan, tayyor tavsif bilan
  await board.locator('.rs-port[data-port=sMR2]').click();
  await page.locator('#rsDraft [data-act=yaqin]').click();
  await expect(page.locator('#rsDraft textarea')).toHaveValue(/Yaqin kadr \(close-up\)/);
  await shot('1-yaqin-kadr-amali');
  await page.locator('#rsDraftGo').click();
  await expect.poll(() => posted.length, { timeout: 15_000 }).toBe(1);
  expect(String(posted[0].extra)).toContain('sayoz fokus');
  // 17.12 jonli sinov: yaqin kadr — yangi kamera (view yaqin), uslubsiz, rakurs tavsifi (24 mm) qoʻshilmaydi
  expect(posted[0]).toMatchObject({ view: 'yaqin', style: '' });
  expect(posted[0].hint).toBeUndefined();
  await expect(board.locator('.rs-node.res')).toHaveCount(1, { timeout: 20_000 });
  await expect(board.locator('.rs-node.res .cp b')).toContainText('Yaqin kadr');
  const yaqin = (await board.locator('.rs-node.res').first().getAttribute('data-node'))!;

  // 2) Film yigʻish: qush → koʻcha → yaqin kadr → hovli; ikkinchi bosish olib tashlaydi
  await board.locator('#rsFilmBtn').click();
  await expect(page.locator('#rsFilm')).toBeVisible();
  await expect(board.locator('.rs-port')).toHaveCount(0);
  for (const id of ['sMR1', 'sMR2', yaqin, 'sMR3', 'sMR4']) await board.locator(`.rs-node[data-node="${id}"]`).click();
  await board.locator('.rs-node[data-node="sMR4"]').click();
  await expect(page.locator('#rsFilm .fc')).toHaveCount(4);
  await expect(board.locator('.rs-fnum')).toHaveCount(4);
  await expect(page.locator(`#rsFilm .fc[data-film="${yaqin}"] .fk`)).toHaveText('Yaqin kadr');   // nomidan avtomatik
  await page.locator('#rsFilm .fc[data-film="sMR3"] .fk').click();   // hovli — yaqin kadr qilib
  await page.locator('#rsFilm .fc[data-film="sMR2"] .fm button[aria-label="Avvalroqqa"]').click();   // koʻcha birinchi
  await page.locator('#rsFilm textarea').fill('bahor, oʻrik gullari');
  // 17.12 egasi «5-10-15»: 4 kadr 5 s ga ham sigʻadi (≤4), 10 s tanlanadi
  const durBtn = (n: number) => page.locator('#rsFilm .seg').getByRole('button', { name: `${n} s`, exact: true });
  await expect(durBtn(5)).toBeEnabled();
  await durBtn(10).click();
  await expect(durBtn(10)).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#rsBoard .rs-zoom button[aria-label="Sigʻdirish"]').click();
  await page.waitForTimeout(300);
  await shot('2-film-tasmasi');
  await page.locator('#rsFilmGo').click();
  await expect.poll(() => posted.length, { timeout: 20_000 }).toBe(2);
  const f = posted[1] as { engine: string; dur: number; extra: string; shots: { key: string; kind: string }[] };
  expect(f.engine).toBe('film'); expect(f.dur).toBe(10); expect(f.extra).toBe('bahor, oʻrik gullari');
  expect(f.shots.map(x => x.kind)).toEqual(['kadr', 'kadr', 'yaqin', 'yaqin']);
  expect(f.shots.every(x => typeof x.key === 'string')).toBe(true);
  await expect(board.locator('.rs-node.vid')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('#rsFilm')).toHaveCount(0);
  await expect(page.locator('#rsTa')).not.toHaveValue(/Yaqin kadr \(close-up\)/);
  await expect(board.locator('.rs-node.vid .cp b')).toHaveText('4 kadr · 10 s');   // 17.12: nomi «Film · 4 kadr · 10 s» — birinchi kadr (qush parvozi) nomi bilan emas
  await expect(board.locator('.rs-node.vid .cp span').first()).toContainText('Film');
  await page.locator('#rsBoard .rs-zoom button[aria-label="Sigʻdirish"]').click();
  await page.waitForTimeout(300);
  await shot('3-film-tuguni');
  // 17.12 jonli sinov: «Koʻrish» — sahnada aynan film videosi (oldin boshqa asosning rasmi ochilardi)
  await page.locator('#rsNodeBar button', { hasText: 'Koʻrish' }).click();
  await expect(page.locator('video').first()).toBeVisible({ timeout: 10_000 });
  expect(errs).toEqual([]);
});

test('17.12 Film — konfigda yoʻq boʻlsa tugma va «Yaqin kadr» koʻrinmaydi', async ({ page }) => {
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.setItem('ren-mode', 'taxta'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  await mock(page);
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async ([b64, mime]) => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: 'render-src', v: [{ id: 'sMR1', name: 'Hovli', from: 'mr', subj: 'reja', t: new Date().toISOString(), img: `data:${mime};base64,${b64}`, w: 1600, h: 900 }], t: Date.now() }); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  }, [B64, MIME]);
  await page.goto('./render.html?asosiy=1#/s/sMR1');
  const board = page.locator('#rsBoard');
  await expect(board.locator('.rs-node.base')).toHaveCount(1);
  await expect(board.locator('#rsFilmBtn')).toHaveCount(0);
  await board.locator('.rs-port[data-port=sMR1]').click();
  await expect(page.locator('#rsDraft [data-act=render]')).toHaveCount(1);
  await expect(page.locator('#rsDraft [data-act=yaqin]')).toHaveCount(0);
});
