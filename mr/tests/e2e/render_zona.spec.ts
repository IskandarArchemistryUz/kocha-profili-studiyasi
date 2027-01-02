import { test, expect, type Page } from './fx';
import { deflateSync } from 'node:zlib';

/* 16.12 — zona tekshiruvi: Koʻchasoz zona xaritasi bilan kelgan asosdan natija → «Zona aniqligi %», yiqilgan zonalar roʻyxati,
   xatolar qatlami va «Tuzatish» (faqat yiqilgan joy niqobda Nano Banana 3 bilan qayta chiziladi → asl ustiga → qayta tekshiruv).
   Sintetik koʻcha: trotuar, velo, yashil tasma, qatnov qismi, velo, trotuar; oʻtish joyi trotuardan trotuargacha. Soxta server. */
const API = 'https://api.test', R2 = 'https://r2.test';
const W = 600, H = 400, CY0 = 160, CY1 = 240, X0 = 90, X1 = 510;
const BANDS: [string, string, string, number, number, string?][] = [
  ['P1', 'piy', '#ffe0a0', 0, 90], ['V1', 'velo', '#ff8080', 90, 180, 'zebra'], ['Y1', 'yash', '#a0ffa0', 180, 270, 'plita'],
  ['Q1', 'qat', '#a0a0ff', 270, 420, 'zebra'], ['V2', 'velo', '#ff60c0', 420, 510, 'zebra'], ['P2', 'piy', '#ffff60', 510, 600],
];
const SURF: Record<string, number[]> = { piy: [182, 178, 170], velo: [190, 62, 50], yash: [78, 140, 58], qat: [58, 60, 62] };

function png(paint: (x: number, y: number) => number[]): Buffer {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const rows: Buffer[] = [];
  for (let y = 0; y < H; y++) { const r = [0]; for (let x = 0; x < W; x++) r.push(...paint(x, y)); rows.push(Buffer.from(r)); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}
const band = (x: number) => BANDS.find(b => x >= b[3] && x < b[4])!;
const cross = (x: number, y: number) => y >= CY0 && y < CY1 && x >= X0 && x < X1;
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
/** toʻgʻri render: zebra 10 px oq / 10 px asos, yashil tasmada plita */
const good = (x: number, y: number) => { const b = band(x); return cross(x, y) ? (b[1] === 'yash' ? [196, 194, 188] : Math.floor(x / 10) % 2 ? [240, 240, 238] : SURF[b[1]]) : SURF[b[1]]; };
const GOOD = png(good);
/** xato render: oʻng velo yoʻlak (V2) oʻt bilan qoplangan, oʻtish joyi ham uzilgan */
const BAD = png((x, y) => (band(x)[0] === 'V2' ? SURF.yash : good(x, y)));
const ZONA = png(x => hex(band(x)[2])), OTISH = png((x, y) => (cross(x, y) ? [255, 255, 255] : [0, 0, 0]));
const url = (b: Buffer) => `data:image/png;base64,${b.toString('base64')}`;

async function mock(page: Page, owner: boolean, nb3m = true): Promise<Record<string, unknown>[]> {
  const posted: Record<string, unknown>[] = [];
  const jobs = new Map<string, { n: number; body: Record<string, unknown> }>();
  const view = (id: string) => {
    const j = jobs.get(id)!, done = j.n >= 2;
    return { id, status: done ? 'done' : 'running', engine: j.body.engine, source: j.body.source, coins: 0, created: new Date().toISOString(), finished: null, downgraded: false,
      params: { refs: 0 }, tag: j.body.tag ?? 'x', ...(done ? { thumb: `${R2}/get/th/${id}.png`, out: `${R2}/get/out/${id}.png`, w: W, h: H, prompt: '…' } : {}) };
  };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'boss@mail.uz', phone: null, name: null, balance: 40, trialsLeft: 0, owner });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { fast: { coins: 1 }, pro: { coins: 2 }, nb3: { coins: 2 }, up2: { coins: 1 }, ...(nb3m ? { nb3m: { coins: 2 } } : {}) }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner, parallel: 4 });
    if (u.pathname === '/render/upload-url') return json(200, { key: `in/u1/${Math.random().toString(36).slice(2, 8)}.png`, url: `${R2}/put/1`, method: 'PUT', headers: { 'content-type': 'image/png' } });
    if (u.pathname === '/render/jobs' && m === 'POST') { const b = r.request().postDataJSON(); posted.push(b); const id = String(posted.length); jobs.set(id, { n: 0, body: b }); return json(200, { id, status: 'running', engine: b.engine, coins: 0, downgraded: false, balance: 40 }); }
    const jm = /^\/render\/jobs\/(\d+)$/.exec(u.pathname);
    if (jm && jobs.has(jm[1])) { jobs.get(jm[1])!.n++; return json(200, view(jm[1])); }
    // model «tuzatdi»: toʻgʻri koʻcha (asl ustiga faqat niqob ichida qoʻyiladi)
    if (/^\/render\/jobs\/\d+\/file$/.test(u.pathname)) return r.fulfill({ status: 200, headers: cors, contentType: 'image/png', body: GOOD });
    if (u.pathname === '/render/history') return json(200, { items: [] });
    return json(404, {});
  });
  await page.route(`${R2}/**`, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'image/png', body: r.request().method() === 'PUT' ? '' : GOOD }));
  await page.addInitScript(([a, o]) => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', o ? '1' : '0'); }, [API, owner] as const);
  return posted;
}

async function seed(page: Page, zona = true): Promise<void> {
  // 16.12 17:23 (egasi): «Zona aniqligi» saytda hozircha yashirin — sinovlarda localStorage «ren-zona» bilan yoqiladi
  await page.addInitScript(z => { if (z) localStorage.setItem('ren-zona', '1'); else localStorage.removeItem('ren-zona'); }, zona);
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.removeItem('ren-mode'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  const zones = BANDS.map(([id, t, c, , , x]) => ({ id, t, c, ...(x ? { x } : {}) }));
  await page.evaluate(async ([bad, zona, otish, zs, w, h]) => {
    const t = new Date().toISOString();
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const put = (k: string, v: unknown) => new Promise<void>((ok, no) => { const tx = db.transaction('cache', 'readwrite'); tx.objectStore('cache').put({ k, v, t: Date.now() }); tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); });
    await put('render-src', [{ id: 'sKS1', name: 'Magistral · aksonometriya', from: 'ks', subj: 'kocha', t, img: otish, w, h, mask: zona, hint: 'ZONES …', zmap: { zona, otish, zones: zs } }]);
    await put('render-out', [{ id: 'r1', srcId: 'sKS1', src: bad, orig: bad, name: 'Magistral · Foto', prompt: '…', model: 'Nano Banana 3', t, sty: 'foto', fid: 'qatiy', refs: 0 }]);
  }, [url(BAD), url(ZONA), url(OTISH), zones, W, H] as const);
  await page.goto('./render.html?asosiy=1#/s/sKS1');
  await page.locator('#rsRail [data-out]').first().click();
}

test('16.12 zona tekshiruvi (egasi): natijada «Zona aniqligi», yiqilgan V2, xatolar qatlami, «Tuzatish» → niqobda Nano Banana 3 → 100 %', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load|status of 40[124]/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g/, r => r.abort());
  const posted = await mock(page, true);
  await seed(page);

  const z = page.locator('#rsZona');
  // 6 sirt + 4 oʻtish + velo ikki tomoni = 11; yiqilgan: V2 sirti, V2 oʻtishi, ikki tomon → 8 / 11 = 73 %
  await expect(z.locator('.zh b')).toHaveText('73 %');
  await expect(z.locator('.zh')).toHaveClass(/bad/);
  await z.locator('.zh').click();
  await expect(z.locator('li')).toHaveCount(3);
  await expect(z.locator('li').first()).toContainText('V2');
  await expect(z.locator('li').first()).toContainText('Velo yoʻlak — qoplama notoʻgʻri');
  await expect(z.locator('li').nth(1)).toContainText('oʻtish joyi uzilgan');
  await expect(z.locator('li').nth(2)).toContainText('V1 / V2');

  // xatolar qatlami — natija rasmi qizil belgili nusxaga almashadi
  const src0 = await page.locator('#rsStage .ren-img').getAttribute('src');
  await z.locator('[data-z=ov]').click();
  await expect(z.locator('[data-z=ov]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#rsStage .ren-img')).toHaveAttribute('src', /^data:image\/jpeg/);
  expect(await page.locator('#rsStage .ren-img').getAttribute('src')).not.toBe(src0);

  // «Tuzatish»: Belgilab dvigateli (nb3m), niqob + turga qarab koʻrsatmalar, yoʻl-yoʻriq rasmisiz
  await expect(z.locator('[data-z=fix]')).toContainText('Nano Banana 3');
  await z.locator('[data-z=fix]').click();
  await expect.poll(() => posted.length).toBe(1);
  const b = posted[0] as { engine: string; mask: { key: string; w: number; h: number }; input: { w: number; h: number }; marks: { text: string; whole: boolean }[]; guide?: unknown; source: string; tag: string };
  expect(b.engine).toBe('nb3m');
  expect(b.source).toBe('natija'); expect(b.tag).toBe('sKS1');
  expect([b.input.w, b.input.h, b.mask.w, b.mask.h]).toEqual([W, H, W, H]);
  expect(b.guide).toBeUndefined();
  expect(b.marks.map(m => m.whole)).toEqual(b.marks.map(() => false));
  expect(b.marks.map(m => m.text).join(' ')).toMatch(/zebra.*red asphalt/s);

  // yangi natija: ota natijaga ulangan, qayta tekshirilgan — 100 %
  await expect(page.locator('#rsRail [data-out]')).toHaveCount(2, { timeout: 15000 });
  await expect(page.locator('#rsStage .rs-tag b')).toContainText('Zonalar tuzatildi');
  await expect(z.locator('.zh b')).toHaveText('100 %');
  await expect(z.locator('.zok')).toHaveText('Hamma zonalar joyida');
  const saved = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    return new Promise<{ par?: string; model: string; edit?: string }[]>((ok, no) => { const q = db.transaction('cache').objectStore('cache').get('render-out'); q.onsuccess = () => ok(q.result.v); q.onerror = () => no(q.error); });
  });
  expect(saved[0]).toMatchObject({ par: 'r1', model: 'Nano Banana 3', edit: '1' });
  expect(errs).toEqual([]);
});

test('16.12 zona tekshiruvi: boshqa foydalanuvchiga foiz, roʻyxat va «Tuzatish» narxi bilan; dvigatel yopiq boʻlsa — «Tuzatish» yoʻq', async ({ page }) => {
  await page.route(/fonts\.g/, r => r.abort());
  await mock(page, false);
  await seed(page);
  const z = page.locator('#rsZona');
  await expect(z.locator('.zh b')).toHaveText('73 %');
  await z.locator('.zh').click();
  await expect(z.locator('[data-z=ov]')).toBeVisible();
  await expect(z.locator('[data-z=fix]')).toContainText('Nano Banana 3 · 2 tanga');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.route(/fonts\.g/, r => r.abort());
  await mock(page, false, false);
  await page.reload();
  await page.locator('#rsRail [data-out]').first().click();
  await z.locator('.zh').click();
  await expect(z.locator('[data-z=ov]')).toBeVisible();
  await expect(z.locator('[data-z=fix]')).toHaveCount(0);
  // asos koʻrinishida tekshiruv yoʻq
  await page.locator('#rsView button').first().click();
  await expect(z).toHaveCount(0);
});

test('16.12 Koʻchasoz zona xaritasi bilan asos: Nano Banana 3 oʻzi tanlanadi, xarita «zonalar» referensi, zona roʻyxati promptga', async ({ page }) => {
  const uploaded: string[] = [];
  page.on('request', r => { if (r.url() === `${API}/render/upload-url` && r.method() === 'POST') uploaded.push(r.postDataJSON().type); });
  await page.route(/fonts\.g/, r => r.abort());
  const posted = await mock(page, true);
  await seed(page, false);
  // sukut: natija ustida «Zona aniqligi» yoʻq (egasi, 16.12 17:23)
  await expect(page.locator('#rsStage .ren-img')).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.locator('#rsZona')).toHaveCount(0);
  await page.locator('#rsView button').first().click();   // asos koʻrinishi: yangi render asosdan
  await expect(page.locator('#rsGo')).toBeEnabled();
  await page.locator('#rsGo').click();
  await expect.poll(() => posted.length).toBe(1);
  const b = posted[0] as { engine: string; refs: { role: string }[]; hint?: string; subj: string; source: string };
  expect(b.engine).toBe('nb3');
  expect(b.refs.map(r => r.role)).toEqual(['zonalar']);
  expect(uploaded).toEqual(['image/webp', 'image/png']);
  expect(b.hint).toBe('ZONES …');
  expect([b.subj, b.source]).toEqual(['kocha', 'ks']);
});
