import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* 12.12 prototip (egasi: «nuqtani choʻzib ulab render, animatsiya qilib boʻlmas ekan») — Taxtada tugun ulagichini tortib yangi amal.
   Soxta server — tanga sarflanmaydi. SHOTS=papka boʻlsa — kadrlar saqlanadi. */
const IMG = process.env.TUGUN_IMG ? process.env.TUGUN_IMG.split(',') : [];
const B64 = readFileSync(IMG[0] || join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
const OUTB = IMG.slice(1).map(f => readFileSync(f));
const MIME = IMG[0]?.endsWith('.jpg') ? 'image/jpeg' : 'image/png';
const SHOTS = process.env.SHOTS ?? '';
const API = 'https://api.test', R2 = 'https://r2.test';

async function mock(page: Page, o: { vid?: boolean; owner?: boolean } = {}): Promise<Record<string, unknown>[]> {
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
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { ...(o.vid === false ? {} : { magi2: { coins: 5 }, hwan: { coins: 8 } }), fast: { coins: 1 }, pro: { coins: 2 }, pro4k: { coins: 4 }, nb3: { coins: 2 }, up2: { coins: 1 } }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner: !!o.owner, parallel: 4 });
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

test('12.12 Taxta: ulagichni tortib yangi amal — render natijadan, animatsiya, roʻyxat', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load|status of 40[124]/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.setItem('ren-mode', 'taxta'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  const posted = await mock(page);
  const shot = async (n: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async ([b64, mime]) => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: 'render-src', v: [{ id: 'sMR1', name: 'Hovli tomondan', from: 'mr', subj: 'reja', hint: 'Inner residential courtyard at eye level (1.6 m)', t: new Date().toISOString(), img: `data:${mime};base64,${b64}`, w: 1600, h: 900 }], t: Date.now() }); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  }, [B64, MIME]);
  await page.goto('./render.html?asosiy=1#/s/sMR1');
  const board = page.locator('#rsBoard');
  await expect(board.locator('.rs-node.base')).toHaveCount(1);
  await expect(board.locator('.rs-port')).toHaveCount(1);
  await page.waitForTimeout(300);
  await shot('1-asos-ulagich');

  // 1) asos ulagichini bosish — amal roʻyxati
  await board.locator('.rs-port[data-port=sMR1]').click();
  await expect(page.locator('#rsDraft [data-act]')).toHaveCount(3);   // natija emas: ×2 va «Rejaga» yoʻq
  await shot('2-amal-royxati');
  await page.locator('#rsDraft [data-act=render]').click();
  await page.locator('#rsDraft textarea').fill('kechki yorugʻlik, hovlida odamlar');
  await shot('3-render-tuguni');
  await page.locator('#rsDraftGo').click();
  await expect.poll(() => posted.length, { timeout: 15_000 }).toBe(1);
  expect(posted[0].extra).toBe('kechki yorugʻlik, hovlida odamlar');
  if (process.env.SLOW) await shot('4-yaratilmoqda');
  await expect(board.locator('.rs-node.res')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('#rsDraft')).toHaveCount(0);

  // 2) natija ulagichini boʻsh joyga tortish — natijadan render (zanjir: par)
  const resId = await board.locator('.rs-node.res').first().getAttribute('data-node');
  const p = board.locator(`.rs-port[data-port="${resId}"]`), pb = (await p.boundingBox())!;
  await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2); await page.mouse.down();
  await page.mouse.move(pb.x + 120, pb.y - 40, { steps: 6 }); await page.mouse.move(pb.x + 200, pb.y - 70, { steps: 6 });
  await expect(board.locator('.rs-wires path.tmp')).toHaveCount(1);
  await shot('5-sim-tortilmoqda');
  await page.mouse.up();
  await expect(page.locator('#rsDraft [data-act]')).toHaveCount(4);   // + Kattalashtirish ×2
  await page.locator('#rsDraft [data-act=render]').click();
  await page.locator('#rsDraft textarea').fill('qish, qor');
  await page.locator('#rsDraftGo').click();
  await expect.poll(() => posted.length, { timeout: 15_000 }).toBe(2);
  await expect(board.locator('.rs-node.res')).toHaveCount(2, { timeout: 20_000 });
  await expect(board.locator('.rs-wires path.d')).toHaveCount(1);   // ikkinchi natija birinchisiga ulangan

  // 3) ikkinchi natijadan animatsiya
  const res2 = await board.locator('.rs-node.res').nth(1).getAttribute('data-node');
  await board.locator(`.rs-port[data-port="${res2}"]`).click();
  await page.locator('#rsDraft [data-act=video]').click();
  await page.locator('#rsDraft textarea').fill('Bir tekis harakat');
  await page.locator('#rsDraft .dmv button', { hasText: 'Dron uchishi' }).click();
  await expect(page.locator('#rsDraft .df')).toContainText('Magi 2');
  await shot('6-animatsiya-tuguni');
  await page.locator('#rsDraftGo').click();
  await expect.poll(() => { const b = posted[posted.length - 1]; return `${b.engine}:${b.motion}`; }, { timeout: 15_000 }).toBe('magi2:dron');
  await expect(board.locator('.rs-node.vid')).toHaveCount(1, { timeout: 20_000 });
  expect(posted[2].extra).toBe('Bir tekis harakat');
  expect(posted[2]).not.toHaveProperty('hint'); // qayta renderda rakurs tasdiqlanmagan
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ren-state')!).extra)).toBe('qish, qor');
  await expect(board.locator('.rs-wires path.d')).toHaveCount(2);
  await page.locator('#rsBoard .rs-zoom button[aria-label="Sigʻdirish"]').click();
  await page.waitForTimeout(300);
  await shot('7-zanjir');
  // Birinchi natija asos rakursida yaratilgan. Ulanadigan tugunning oʻz tavsifi saqlanadi.
  await p.click();
  await page.locator('#rsDraft [data-act=video]').click();
  await page.locator('#rsDraftGo').click();
  await expect.poll(() => posted[3]).toMatchObject({ engine: 'magi2', hint: 'Inner residential courtyard at eye level (1.6 m)' });
  expect(posted[3]).not.toHaveProperty('extra');
  await expect(page.locator('#rsMode [data-mode=taxta]')).toHaveAttribute('aria-pressed', 'true');   // taxtadan chiqmaydi
  expect(errs).toEqual([]);
});
