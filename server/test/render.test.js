import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import sharp from 'sharp';
import { generateKeyPairSync, sign as edSign, createHash } from 'node:crypto';
import { fromPglite, fromPool, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';
import { makeFal, ENGINES } from '../src/render/fal.js';
import { makeR2 } from '../src/render/r2.js';
import { compilePrompt, SUBJECT, STYLE } from '../src/render/prompt.js';
import { RENDER_COINS } from '../src/prices.js';

let db, app, sent, clock, falCalls, falNext, r2, notes, png;

/* ---------- soxta R2: obyektlar xotirada ---------- */
function fakeR2() {
  const objs = new Map();
  return {
    objs,
    presignPut: (key, { type, bytes }) => ({ url: `https://r2.test/put/${key}?t=${encodeURIComponent(type)}&n=${bytes}`, headers: { 'content-type': type } }),
    presignGet: (key) => `https://r2.test/get/${key}?sig=x`,
    head: async (key) => (objs.has(key) ? { bytes: objs.get(key).bytes, type: objs.get(key).type } : null),
    put: async (key, body, { type, bytes }) => {
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(await new Response(body).arrayBuffer());
      if (buf.length !== bytes) throw new Error(`hajm mos emas: ${buf.length} != ${bytes}`);
      objs.set(key, { bytes, type, buf });
    },
    get: async (key) => (objs.has(key) ? new Response(objs.get(key).buf, { headers: { 'content-type': objs.get(key).type, 'content-length': String(objs.get(key).bytes) } }) : null),
    del: async (key) => { objs.delete(key); },
  };
}
/** brauzer yuklashini taqlid qilish */
const upload = (key, bytes = 1000, type = 'image/webp') => r2.objs.set(key, { bytes, type, buf: Buffer.alloc(bytes) });

/* ---------- soxta fal: haqiqiy makeFal + soxta tarmoq, haqiqiy ED25519 imzo ---------- */
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const JWK = publicKey.export({ format: 'jwk' });
async function falFetch(url, init = {}) {
  const u = String(url);
  if (u.includes('jwks.json')) return new Response(JSON.stringify({ keys: [{ kty: 'OKP', crv: 'Ed25519', x: JWK.x, kid: 't' }] }), { status: 200 });
  falCalls.push({ url: u, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : null, headers: init.headers });
  const r = falNext.shift() ?? { status: 200, body: { request_id: `req-${falCalls.length}`, status_url: `https://queue.fal.run/x/requests/req-${falCalls.length}/status`, response_url: `https://queue.fal.run/x/requests/req-${falCalls.length}` } };
  return new Response(JSON.stringify(r.body), { status: r.status });
}
/** natija rasmi (fal CDN) — haqiqiy PNG, eskiz sharp bilan yasaladi */
const MP4 = Buffer.from('....ftypmp42 soxta video baytlari');
async function cdnFetch(url) {
  // 12.12: video natija (Seedance) — mp4; «bad.mp4» — CDN notoʻgʻri tur qaytaradi
  if (String(url) === 'https://v3.fal.media/files/bad.mp4') return new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } });
  if (String(url).endsWith('.mp4')) return new Response(MP4, { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': String(MP4.length) } });
  if (String(url).startsWith('https://v3.fal.media/')) return new Response(png, { status: 200, headers: { 'content-type': 'image/png', 'content-length': String(png.length) } });
  return new Response('yoʻq', { status: 404 });
}
function hook(body, { ts = Math.floor(clock.getTime() / 1000), bad = false, rid } = {}) {
  const raw = Buffer.from(JSON.stringify(body));
  const id = rid ?? body.request_id, uid = 'fal-user', t = String(ts);
  const msg = Buffer.from([id, uid, t, createHash('sha256').update(raw).digest('hex')].join('\n'));
  let sig = edSign(null, msg, privateKey).toString('hex');
  if (bad) sig = sig.replace(/^./, (ch) => (ch === 'a' ? 'b' : 'a'));
  return app.inject({ method: 'POST', url: '/render/hook', payload: raw, headers: { 'content-type': 'application/json', 'x-fal-webhook-request-id': id, 'x-fal-webhook-user-id': uid, 'x-fal-webhook-timestamp': t, 'x-fal-webhook-signature': sig } });
}
const okPayload = (rid) => ({ request_id: rid, gateway_request_id: rid, status: 'OK', payload: { images: [{ url: 'https://v3.fal.media/files/out.png', width: 2048, height: 1152, content_type: 'image/png' }] } });

function renderCfg(extra = {}) {
  return {
    fal: makeFal({ key: 'fal-test', fetchImpl: falFetch, now: () => clock }),
    r2, hookUrl: 'https://api.archemistry.uz/render/hook', fetchImpl: cdnFetch, sweep: false,
    notify: (s, t) => { notes.push({ s, t }); }, ...extra,
  };
}
async function makeApp(render) {
  return buildApp({
    db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false,
    send: async (t, code) => { sent.push({ ...t, code }); }, origins: ['https://archemistry.uz'],
    owners: ['boss@mail.uz'], now: () => clock, render,
  });
}

beforeEach(async () => {
  if (process.env.TEST_DATABASE_URL) {
    db = fromPool(new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 5 }));
    await db.query('DROP TABLE IF EXISTS project_pass, render_assets, render_jobs, holds, agent_free, agent_runs, events, private_features, private_layers, project_spend, multicard_tx, kv, click_tx, payme_tx, orders, trials, exports, ledger, sessions, otp, users CASCADE');
  } else db = fromPglite(new PGlite());
  await migrate(db);
  sent = []; falCalls = []; falNext = []; notes = []; r2 = fakeR2();
  png ??= await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#88aacc' } }).png().toBuffer();
  clock = new Date('2026-11-13T10:00:00Z');
  app = await makeApp(renderCfg());
});
afterEach(async () => { await app.close(); await db.close(); });

const post = (url, body, cookie) => app.inject({ method: 'POST', url, payload: body, headers: cookie ? { cookie } : {} });
const get = (url, cookie) => app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });
async function login(target = 'ali@mail.uz') {
  await post('/auth/code', { target });
  const r = await post('/auth/verify', { target, code: sent.at(-1).code });
  return `${COOKIE}=${r.cookies.find((x) => x.name === COOKIE).value}`;
}
const userId = async (email) => (await db.query(`SELECT id FROM users WHERE email = $1`, [email])).rows[0].id;
const give = async (email, coins) => app.wallet.credit(await userId(email), coins, 'promo', `t-${Math.random()}`);
const paid = async (email) => db.query(`INSERT INTO orders (user_id, pack, coins, amount, state, paid_at) VALUES ($1, 'p10', 10, 39000, 'paid', now())`, [await userId(email)]);
const balance = async (email) => app.wallet.balance(await userId(email));
async function inputKey(ck) {
  const r = await post('/render/upload-url', { type: 'image/webp', bytes: 1000 }, ck);
  expect(r.statusCode).toBe(200);
  upload(r.json().key);
  return r.json().key;
}
const job = async (ck, extra = {}) => post('/render/jobs', { engine: 'pro', input: { key: await inputKey(ck), w: 2048, h: 1152 }, subj: 'reja', style: 'toshkent', fid: 'qatiy', source: 'mr', tag: 'sMR1', ...extra }, ck);
const jobRow = async (id) => (await db.query(`SELECT * FROM render_jobs WHERE id = $1`, [id])).rows[0];
const holdOf = async (id) => (await db.query(`SELECT state, coins FROM holds WHERE ref = $1`, [`render:${id}`])).rows[0];

describe('render — sozlama', () => {
  it('kalitlar boʻlmasa oʻchiq: «Render vaqtincha ishlamayapti», tanga yechilmaydi', async () => {
    await app.close(); app = await makeApp(null);
    const ck = await login(); await give('ali@mail.uz', 5);
    expect((await get('/render/config')).json()).toMatchObject({ enabled: false, message: 'Render vaqtincha ishlamayapti' });
    const r = await post('/render/jobs', { engine: 'fast' }, ck);
    expect(r.statusCode).toBe(503);
    expect(r.json()).toMatchObject({ error: 'render_off', message: 'Render vaqtincha ishlamayapti' });
    expect((await post('/render/upload-url', { type: 'image/webp', bytes: 10 }, ck)).statusCode).toBe(503);
    expect(await balance('ali@mail.uz')).toBe(5);
  });
  it('narxlar: Tez 1 · Pro 2K 2 · Pro 4K 4; /prices da ham', async () => {
    // 18.11: Muvozanat / Ijodiy — Clarity, faktor va creativity/resemblance toʻgʻri ketadi; Aniq = SeedVR oʻzgarmadi
    expect(ENGINES.um4).toMatchObject({ kind: 'up', factor: 4, model: 'fal-ai/clarity-upscaler' });
    expect(ENGINES.um4.input({ images: ['u'] })).toMatchObject({ image_url: 'u', upscale_factor: 4, creativity: 0.35, resemblance: 0.6 });
    // natija ≤ 6144 px: 2048 dan ×4 → ×3, 2400 dan → ×2,56, kichik rasm — toʻliq ×4; ×2 3840 dan → 1,6
    expect(ENGINES.um4.input({ images: ['u'], w: 2048, h: 1152 }).upscale_factor).toBe(3);
    expect(ENGINES.ui4.input({ images: ['u'], w: 2400, h: 1091 }).upscale_factor).toBe(2.56);
    expect(ENGINES.um4.input({ images: ['u'], w: 1024, h: 768 }).upscale_factor).toBe(4);
    expect(ENGINES.um2.input({ images: ['u'], w: 3840, h: 2160 }).upscale_factor).toBe(1.6);
    // kvadrat: 6144² = 37,7 MP > fal 32 MP — maydon boʻyicha ham kamayadi (2048² dan ×4 → ×2,77)
    expect(ENGINES.ui4.input({ images: ['u'], w: 2048, h: 2048 }).upscale_factor).toBe(2.77);
    expect(ENGINES.ui2.input({ images: ['u'] })).toMatchObject({ upscale_factor: 2, creativity: 0.6, resemblance: 0.4 });
    expect(ENGINES.up3.model).toBe('fal-ai/seedvr/upscale/image');
    expect(RENDER_COINS).toMatchObject({ 'ren.fast': 1, 'ren.pro': 2, 'ren.pro4k': 4, 'ren.up2': 1, 'ren.up3': 1, 'ren.up4': 1, 'ren.enhance': 2, 'ren.um2': 2, 'ren.um3': 3, 'ren.um4': 3, 'ren.ui2': 2, 'ren.ui3': 3, 'ren.ui4': 3 });
    const r = (await get('/render/config')).json();
    expect(r.enabled).toBe(true);
    expect(r.engines).toEqual({ fast: { coins: 1 }, pro: { coins: 2 }, pro4k: { coins: 4 }, nb3: { coins: 2 }, nb3m: { coins: 2 }, up2: { coins: 1 }, up3: { coins: 1 }, up4: { coins: 1 }, um2: { coins: 2 }, um3: { coins: 3 }, um4: { coins: 3 }, ui2: { coins: 2 }, ui3: { coins: 3 }, ui4: { coins: 3 }, real3: { coins: 8 }, real4: { coins: 12 }, enhance: { coins: 2 }, magi2: { coins: 5 }, hwan: { coins: 8 }, muse2: { coins: 4 }, vup: { coins: 1 }, vup4k: { coins: 3 } });
    expect((await get('/prices')).json().render).toEqual(RENDER_COINS);
    const ck = await login();
    expect((await get('/render/config', ck)).json()).toMatchObject({ owner: false, parallel: 1 });
  });
});

describe('render — yuklash havolasi', () => {
  it('faqat WebP/PNG, ≤ 8 MB, kalit foydalanuvchi papkasida; kirmagan — 401', async () => {
    expect((await post('/render/upload-url', { type: 'image/webp', bytes: 10 })).statusCode).toBe(401);
    const ck = await login(), id = await userId('ali@mail.uz');
    expect((await post('/render/upload-url', { type: 'image/jpeg', bytes: 10 }, ck)).json().error).toBe('bad_type');
    expect((await post('/render/upload-url', { type: 'image/png', bytes: 8 * 2 ** 20 + 1 }, ck)).statusCode).toBe(413);
    const r = (await post('/render/upload-url', { type: 'image/png', bytes: 5000 }, ck)).json();
    expect(r.key).toMatch(new RegExp(`^in/u${id}/[0-9a-f-]{36}\\.png$`));
    expect(r).toMatchObject({ method: 'PUT', headers: { 'content-type': 'image/png' }, expiresIn: 300 });
  });
});

describe('render — tanga: hold → capture / release', () => {
  it('Pro: 2 tanga ushlanadi, natija kelsa yechiladi; natija va eskiz R2 da', async () => {
    const ck = await login(); await give('ali@mail.uz', 5);
    const r = await job(ck);
    expect(r.statusCode).toBe(200);
    const j = r.json();
    expect(j).toMatchObject({ status: 'running', engine: 'pro', coins: 2, balance: 3, downgraded: false });
    expect(await holdOf(j.id)).toEqual({ state: 'held', coins: 2 });
    // fal ga: model, webhook, prompt, R2 dan GET havolasi, 2K
    const call = falCalls.at(-1);
    expect(call.url).toBe(`https://queue.fal.run/${ENGINES.pro.model}?fal_webhook=${encodeURIComponent('https://api.archemistry.uz/render/hook')}`);
    expect(call.headers.authorization).toBe('Key fal-test');
    expect(call.body).toMatchObject({ quality: 'medium', image_size: { width: 2048, height: 1152 }, num_images: 1 });
    expect(call.body.image_urls[0]).toMatch(/^https:\/\/r2\.test\/get\/in\//);
    expect(call.body.prompt).toContain('Tashkent');
    expect((await get(`/render/jobs/${j.id}`, ck)).json()).toMatchObject({ status: 'running' });

    const row = await jobRow(j.id);
    expect((await hook(okPayload(row.fal_request_id))).statusCode).toBe(200);
    await app.render.flush();
    expect((await jobRow(j.id)).status).toBe('done');
    expect(await holdOf(j.id)).toEqual({ state: 'captured', coins: 2 });
    expect(await balance('ali@mail.uz')).toBe(3);
    const uid = await userId('ali@mail.uz');
    expect(r2.objs.get(`out/u${uid}/${j.id}.png`).bytes).toBe(png.length);
    const th = r2.objs.get(`th/u${uid}/${j.id}.webp`);
    expect(th.type).toBe('image/webp');
    const meta = await sharp(th.buf).metadata();
    expect(meta.format).toBe('webp'); expect(Math.max(meta.width, meta.height)).toBe(512);

    const v = (await get(`/render/jobs/${j.id}`, ck)).json();
    expect(v).toMatchObject({ status: 'done', w: 2048, h: 1152, engine: 'pro', tag: 'sMR1', source: 'mr' });
    expect(v.out).toMatch(/^https:\/\/r2\.test\/get\/out\//); expect(v.thumb).toMatch(/\/th\//); expect(v.prompt).toContain('GEOMETRY');
    const h = (await get('/render/history', ck)).json().items;
    expect(h).toHaveLength(1); expect(h[0].thumb).toMatch(/\/th\//); expect(h[0].out).toBeUndefined();
    // takroriy webhook — ikkinchi marta hech narsa qilinmaydi
    expect((await hook(okPayload(row.fal_request_id))).json()).toMatchObject({ repeat: true });
    const assets = (await db.query(`SELECT role FROM render_assets WHERE job_id = $1 ORDER BY role`, [j.id])).rows.map((x) => x.role);
    expect(assets).toEqual(['input', 'out', 'thumb']);
    // 18.11: fayl server orqali (R2 da CORS yoʻq) — PNG saqlash va Chizmadon uchun
    const f = await get(`/render/jobs/${j.id}/file?dl=1`, ck);
    expect(f.statusCode).toBe(200); expect(f.headers['content-type']).toBe('image/png');
    expect(f.headers['content-disposition']).toBe(`attachment; filename="render-${j.id}.png"`);
    expect(f.rawPayload.length).toBe(png.length);
    expect((await get(`/render/jobs/${j.id}/file?role=thumb`, ck)).headers['content-type']).toBe('image/webp');
    expect((await get(`/render/jobs/${j.id}/file`)).statusCode).toBe(401);
    expect((await get(`/render/jobs/${j.id}/file`, await login('vali@mail.uz'))).statusCode).toBe(404);
  });
  it('fal xatosi — tanga qaytadi (refunded), daftarda render_refund', async () => {
    const ck = await login(); await give('ali@mail.uz', 5);
    const j = (await job(ck, { engine: 'pro4k' })).json();
    expect(j.balance).toBe(1);
    const row = await jobRow(j.id);
    await hook({ request_id: row.fal_request_id, status: 'ERROR', error: 'Invalid image' });
    await app.render.flush();
    expect((await jobRow(j.id)).status).toBe('refunded');
    expect(await holdOf(j.id)).toEqual({ state: 'released', coins: 4 });
    expect(await balance('ali@mail.uz')).toBe(5);
    const l = (await db.query(`SELECT delta, reason FROM ledger WHERE ref = $1 ORDER BY id`, [`render:${j.id}`])).rows;
    expect(l).toEqual([{ delta: -4, reason: 'render' }, { delta: 4, reason: 'render_refund' }]);
    expect((await get(`/render/jobs/${j.id}`, ck)).json()).toMatchObject({ status: 'refunded', error: 'render bajarilmadi' });
    // oddiy foydalanuvchiga sabab koʻrinmaydi
    expect((await get(`/render/jobs/${j.id}`, ck)).json().errDetail).toBeUndefined();
  });
  it('egasiga xato sababi koʻrinadi (fal 422 tafsiloti bilan), boshqalarga — yoʻq', async () => {
    const own = await login('boss@mail.uz');
    const j = (await job(own, { engine: 'fast' })).json();
    const row = await jobRow(j.id);
    await hook({ request_id: row.fal_request_id, status: 'ERROR', error: 'Error validating the input', payload: { detail: [{ loc: ['body', 'image_url'], msg: 'The image is too large to upscale. Maximum is 32 MP.' }] } });
    await app.render.flush();
    const v = (await get(`/render/jobs/${j.id}`, own)).json();
    expect(v).toMatchObject({ status: 'failed', error: 'render bajarilmadi', errDetail: 'fal: Error validating the input — The image is too large to upscale. Maximum is 32 MP.' });
    expect((await get('/render/history', own)).json().items[0].errDetail).toContain('32 MP');
  });
  it('natijani saqlab boʻlmasa (CDN 404) — ham qaytadi', async () => {
    const ck = await login(); await give('ali@mail.uz', 2);
    const j = (await job(ck)).json();
    const row = await jobRow(j.id);
    await hook({ ...okPayload(row.fal_request_id), payload: { images: [{ url: 'https://boshqa.cdn/x.png' }] } });
    await app.render.flush();
    expect((await jobRow(j.id)).status).toBe('refunded');
    expect(await balance('ali@mail.uz')).toBe(2);
  });
  it('fal ga yuborilmasa — 503, tanga qaytadi; balans tugagan boʻlsa egasiga xabar', async () => {
    const ck = await login(); await give('ali@mail.uz', 5);
    falNext.push({ status: 500, body: { detail: 'boom' } });
    let r = await job(ck);
    expect(r.statusCode).toBe(503); expect(r.json().error).toBe('render_busy');
    expect(await balance('ali@mail.uz')).toBe(5);
    falNext.push({ status: 403, body: { detail: 'User is locked. Reason: Exhausted balance.' } });
    r = await job(ck);
    expect(r.statusCode).toBe(503);
    expect(await balance('ali@mail.uz')).toBe(5);
    expect(notes.map((n) => n.s)).toContain('Render: fal balansi tugadi');
    expect((await db.query(`SELECT status FROM render_jobs ORDER BY id`)).rows.map((x) => x.status)).toEqual(['refunded', 'refunded']);
  });
  it('tanga yetmasa — 402, ish ham, ushlash ham qolmaydi', async () => {
    const ck = await login(); await give('ali@mail.uz', 1);
    const r = await job(ck);
    expect(r.statusCode).toBe(402);
    expect(r.json()).toMatchObject({ error: 'insufficient', need: 2, balance: 1 });
    expect((await db.query(`SELECT COUNT(*)::int AS n FROM render_jobs`)).rows[0].n).toBe(0);
    expect(falCalls).toHaveLength(0);
  });
  it('egasi: markaziy kalit, tanga yechilmaydi', async () => {
    const ck = await login('boss@mail.uz');
    const j = (await job(ck, { engine: 'pro4k' })).json();
    expect(j).toMatchObject({ coins: 0, balance: 0, status: 'running' });
    expect(await holdOf(j.id)).toBeUndefined();
    expect((await get('/render/config', ck)).json()).toMatchObject({ owner: true, parallel: 2 });
  });
  it('hamyon: release ikki marta qaytarmaydi, capture dan keyin release yoʻq', async () => {
    await login(); const id = await userId('ali@mail.uz'); await give('ali@mail.uz', 10);
    await app.wallet.hold(id, { coins: 3, reason: 'render', ref: 'render:a' });
    expect(await app.wallet.balance(id)).toBe(7);
    expect((await app.wallet.release('render:a')).released).toBe(3);
    expect((await app.wallet.release('render:a')).released).toBe(0);
    expect(await app.wallet.balance(id)).toBe(10);
    await app.wallet.hold(id, { coins: 4, reason: 'render', ref: 'render:b' });
    expect((await app.wallet.capture('render:b')).captured).toBe(4);
    expect((await app.wallet.release('render:b')).released).toBe(0);
    expect(await app.wallet.balance(id)).toBe(6);
    await expect(app.wallet.hold(id, { coins: 7, reason: 'render', ref: 'render:c' })).rejects.toMatchObject({ code: 'insufficient' });
  });
});

describe('render — cheklovlar', () => {
  it('parallel: bepul foydalanuvchi 1, toʻlagan 2; tugagach yana mumkin', async () => {
    const ck = await login(); await give('ali@mail.uz', 20);
    const a = (await job(ck, { engine: 'fast' })).json();
    let r = await job(ck, { engine: 'fast' });
    expect(r.statusCode).toBe(429); expect(r.json().error).toBe('parallel');
    expect(await balance('ali@mail.uz')).toBe(19);   // rad etilgan soʻrovdan tanga yechilmadi
    await paid('ali@mail.uz');
    expect((await job(ck, { engine: 'fast' })).statusCode).toBe(200);
    expect((await job(ck, { engine: 'fast' })).statusCode).toBe(429);
    await hook(okPayload((await jobRow(a.id)).fal_request_id)); await app.render.flush();
    expect((await job(ck, { engine: 'fast' })).statusCode).toBe(200);
  });
  it('sayt boʻyicha chegara — 503 busy', async () => {
    await app.close(); app = await makeApp(renderCfg({ siteMax: 1 }));
    const a = await login('a@mail.uz'), b = await login('b@mail.uz');
    await give('a@mail.uz', 5); await give('b@mail.uz', 5);
    expect((await job(a, { engine: 'fast' })).statusCode).toBe(200);
    const r = await job(b, { engine: 'fast' });
    expect(r.statusCode).toBe(503); expect(r.json().error).toBe('busy');
    expect(await balance('b@mail.uz')).toBe(5);
  });
  it('boshqa foydalanuvchining yoki yuklanmagan rasmi — 400', async () => {
    const a = await login('a@mail.uz'), b = await login('b@mail.uz'); await give('b@mail.uz', 5);
    const k = await inputKey(a);
    expect((await post('/render/jobs', { engine: 'fast', input: { key: k }, subj: 'reja' }, b)).json().error).toBe('bad_input');
    const kb = (await post('/render/upload-url', { type: 'image/webp', bytes: 100 }, b)).json().key;
    expect((await post('/render/jobs', { engine: 'fast', input: { key: kb }, subj: 'reja' }, b)).json().error).toBe('upload_missing');
    expect((await post('/render/jobs', { engine: 'turbo', input: { key: kb }, subj: 'reja' }, b)).json().error).toBe('bad_engine');
    expect((await post('/render/jobs', { engine: 'fast', input: { key: `${kb.slice(0, -5)}/../x.webp` }, subj: 'reja' }, b)).json().error).toBe('bad_input');
    upload(kb, 9 * 2 ** 20);
    expect((await post('/render/jobs', { engine: 'fast', input: { key: kb }, subj: 'reja' }, b)).json().error).toBe('bad_input');
    expect(await balance('b@mail.uz')).toBe(5);
  });
  it('referenslar: rol bandga tushadi, 4 tadan koʻp emas', async () => {
    const ck = await login(); await give('ali@mail.uz', 5);
    const refs = [{ key: await inputKey(ck), role: 'material' }, { key: await inputKey(ck), role: 'yorugik' }];
    const r = await job(ck, { refs });
    expect(r.statusCode).toBe(200);
    const b = falCalls.at(-1).body;
    expect(b.image_urls).toHaveLength(3);
    expect(b.prompt).toMatch(/LIGHTING:.*image 3 \(lighting reference\)/);
    expect(b.prompt).toMatch(/MATERIALS:.*image 2 \(material reference\)/);
    const five = await Promise.all([1, 2, 3, 4, 5].map(async () => ({ key: await inputKey(ck), role: 'uslub' })));
    expect((await job(ck, { refs: five })).json().error).toBe('bad_refs');
    expect((await job(ck, { refs: [{ key: await inputKey(ck), role: 'boshqa' }] })).json().error).toBe('bad_refs');
  });
  it('kunlik $ chegarasi: Pro sigʻmasa — Tez, Tez ham sigʻmasa — 503 va egasiga xabar', async () => {
    await app.close(); app = await makeApp(renderCfg({ dailyUsd: 1 }));
    const ck = await login(); await give('ali@mail.uz', 20); await paid('ali@mail.uz');
    const u = await userId('ali@mail.uz');
    await db.query(`INSERT INTO render_jobs (user_id, status, engine, params, prompt, usd_micro, created_at) VALUES ($1, 'done', 'pro', '{}', 'p', 900000, $2)`, [u, clock]);
    const r = (await job(ck, { engine: 'pro4k' })).json();
    expect(r).toMatchObject({ engine: 'fast', coins: 1, downgraded: true, balance: 19 });
    expect(falCalls.at(-1).url).toContain(ENGINES.fast.model);
    expect(notes.map((n) => n.s)).toContain('Render: kunlik chegaraga yaqin');
    await db.query(`INSERT INTO render_jobs (user_id, status, engine, params, prompt, usd_micro, created_at) VALUES ($1, 'done', 'pro', '{}', 'p', 70000, $2)`, [u, clock]);
    const x = await job(ck, { engine: 'fast' });
    expect(x.statusCode).toBe(503); expect(x.json().error).toBe('render_budget');
    expect(notes.map((n) => n.s)).toContain('Render: kunlik chegara tugadi');
    // ertasi kuni (Toshkent) — yana ochiq; xato va qaytgan ishlar hisobga kirmaydi
    clock = new Date('2026-11-14T00:30:00Z');
    expect((await job(ck, { engine: 'pro' })).json()).toMatchObject({ engine: 'pro', downgraded: false });
  });
});

describe('render — kunlik chegara poygasi (audit C42, 18.12)', () => {
  it('parallel soʻrovlar kunlik $ chegarasidan oshmaydi', async () => {
    // bazaga soʻrovlar sekin (ishdagi tarmoq kabi) — tekshiruv va yozish orasidagi oraliq koʻrinadi
    const real = db; db = { ...real, query: async (sql, p) => { await new Promise((r) => setTimeout(r, 5)); return real.query(sql, p); } };
    await app.close(); app = await makeApp(renderCfg({ dailyUsd: ENGINES.fast.usd * 2.5 })); db = real;
    const users = ['a', 'b', 'c', 'd', 'e'].map((x) => `${x}@mail.uz`), ck = {}, keys = {};
    for (const e of users) { ck[e] = await login(e); await give(e, 5); keys[e] = await inputKey(ck[e]); }
    const rs = await Promise.all(users.map((e) => post('/render/jobs', { engine: 'fast', input: { key: keys[e], w: 2048, h: 1152 }, subj: 'reja', style: 'toshkent', fid: 'qatiy', source: 'mr' }, ck[e])));
    const ok = rs.filter((r) => r.statusCode === 200).length;
    expect(ok).toBe(2);
    expect(rs.filter((r) => r.json().error === 'render_budget')).toHaveLength(3);
    const { rows } = await db.query(`SELECT COALESCE(SUM(usd_micro), 0)::bigint AS s FROM render_jobs`);
    expect(Number(rows[0].s)).toBeLessThanOrEqual(ENGINES.fast.usd * 2.5 * 1e6);
  });
});

describe('render — sinov modellari (lab)', () => {
  it('faqat egasiga: konfigda koʻrinadi va ishlaydi; boshqalarga — bad_engine', async () => {
    const ck = await login(); await give('ali@mail.uz', 5);
    expect(Object.keys((await get('/render/config', ck)).json().engines)).toEqual(['fast', 'pro', 'pro4k', 'nb3', 'nb3m', 'up2', 'up3', 'up4', 'um2', 'um3', 'um4', 'ui2', 'ui3', 'ui4', 'real3', 'real4', 'enhance', 'magi2', 'hwan', 'muse2', 'vup', 'vup4k']);
    expect((await job(ck, { engine: 'qwen' })).json().error).toBe('bad_engine');
    expect(await balance('ali@mail.uz')).toBe(5);
    const own = await login('boss@mail.uz');
    const cfg = (await get('/render/config', own)).json();
    expect(cfg.engines.qwen).toMatchObject({ lab: true });
    expect(Object.keys(cfg.engines)).toEqual(['fast', 'pro', 'pro4k', 'nbpro', 'nb3', 'nb3m', 'up2', 'up3', 'up4', 'um2', 'um3', 'um4', 'ui2', 'ui3', 'ui4', 'real3', 'real4', 'enhance', 'qwen', 'kontext', 'seedream5', 'gptimg', 'magi2', 'hwan', 'muse2', 'vup', 'vup4k', 'film']);
  });
  it('har model oʻz sxemasi bilan; Kontext — faqat asos rasm, kadr nisbati saqlanadi', async () => {
    const own = await login('boss@mail.uz');
    const refs = [{ key: await inputKey(own), role: 'material' }];
    const runs = { nb3: 'google/nano-banana-3/edit', qwen: 'fal-ai/qwen-image-edit-2511', kontext: 'fal-ai/flux-pro/kontext', seedream5: 'fal-ai/bytedance/seedream/v5/lite/edit', gptimg: 'openai/gpt-image-2/edit' };
    for (const [engine, model] of Object.entries(runs)) {
      const r = await job(own, { engine, refs });
      expect(r.statusCode).toBe(200);
      const call = falCalls.at(-1);
      expect(call.url.startsWith(`https://queue.fal.run/${model}?`)).toBe(true);
      if (engine === 'kontext') { expect(call.body.image_url).toMatch(/\/in\//); expect(call.body.image_urls).toBeUndefined(); expect(call.body.aspect_ratio).toBe('16:9'); }
      else expect(call.body.image_urls).toHaveLength(2);
      if (engine === 'seedream5') expect(call.body.image_size).toEqual({ width: 2048, height: 1152 });
      if (engine === 'nb3') expect(call.body).toMatchObject({ resolution: '2K', aspect_ratio: 'auto', output_format: 'png' });
      // parallel chegara oshmasin — ishni yakunlaymiz
      await hook(okPayload((await jobRow(r.json().id)).fal_request_id)); await app.render.flush();
    }
  });
});

describe('render — Belgilab tahrirlash (niqob, 16.12 prototip)', () => {
  const maskKey = async (ck) => { const r = await post('/render/upload-url', { type: 'image/png', bytes: 500 }, ck); upload(r.json().key, 500, 'image/png'); return r.json().key; };
  const edit = async (ck, extra = {}) => {
    const input = { key: await inputKey(ck), w: 2048, h: 1152 };
    return post('/render/jobs', { engine: 'nb3m', input, mask: { key: await maskKey(ck), w: 2048, h: 1152 }, guide: { key: await inputKey(ck) }, marks: [{ text: 'tom: yashil tom, quyosh panellari' }, { text: '  bolalar   maydonchasi ' }, { text: 'fasad: moviy mayolika', whole: true }], source: 'natija', tag: 'sMR1', ...extra }, ck);
  };
  it('16.12 hammaga (2 tanga); Nano Banana 3 ga asos + yoʻl-yoʻriq rasmi va mask_url; oʻlcham va nisbat berilmaydi; izohlar promptda raqam bilan', async () => {
    const ck = await login(); await give('ali@mail.uz', 5); await paid('ali@mail.uz');
    expect((await get('/render/config', ck)).json().engines.nb3m).toEqual({ coins: 2 });
    const r = await edit(ck);
    expect(r.statusCode).toBe(200); expect(r.json().coins).toBe(2);
    expect(await balance('ali@mail.uz')).toBe(3);
    const call = falCalls.at(-1);
    expect(call.url.startsWith('https://queue.fal.run/google/nano-banana-3/edit?')).toBe(true);
    expect(call.body.image_urls).toHaveLength(2);
    expect(call.body.mask_url).toMatch(/\/get\/.+\.png/);
    expect(call.body.image_urls).not.toContain(call.body.mask_url);
    expect(call.body.resolution).toBeUndefined(); expect(call.body.aspect_ratio).toBeUndefined();
    expect(call.body.prompt).toMatch(/only inside the white areas of the mask/);
    expect(call.body.prompt).toMatch(/Region 1 \(highlighted in red[^)]*\): tom: yashil tom, quyosh panellari/);
    expect(call.body.prompt).toMatch(/Region 2 \(highlighted in blue[^)]*\): bolalar maydonchasi\n/);
    // 16.12: «butun obyektga yoyish» — faqat shu belgida obyekt butunligi soʻraladi
    expect(call.body.prompt).toMatch(/Region 3 \(highlighted in yellow[^)]*\): fasad: moviy mayolika — the highlight marks only part of an object: apply this change to the ENTIRE object/);
    expect(call.body.prompt.match(/ENTIRE object/g)).toHaveLength(1);
    const roles = (await db.query(`SELECT role FROM render_assets WHERE job_id = $1 ORDER BY id`, [r.json().id])).rows.map((x) => x.role);
    expect(roles).toEqual(['input', 'ref', 'mask']);
  });
  it('yoʻl-yoʻriqsiz ham ishlaydi; izohsiz belgi, 6 tadan koʻp belgi yoki boshqa oʻlchamdagi niqob — 400, fal ga hech narsa ketmaydi', async () => {
    const own = await login('boss@mail.uz');
    const r = await edit(own, { guide: undefined });
    expect(r.statusCode).toBe(200);
    expect(falCalls.at(-1).body.image_urls).toHaveLength(1);
    expect(falCalls.at(-1).body.prompt).not.toMatch(/second image/);
    await hook(okPayload((await jobRow(r.json().id)).fal_request_id)); await app.render.flush();
    const n = falCalls.length;
    expect((await edit(own, { marks: [{ text: 'ok' }, { text: '  ' }] })).json()).toMatchObject({ error: 'bad_marks', message: '2-belgiga izoh yozilmagan' });
    expect((await edit(own, { marks: Array.from({ length: 7 }, () => ({ text: 'x' })) })).json().error).toBe('bad_marks');
    expect((await edit(own, { marks: [] })).json().error).toBe('bad_marks');
    expect((await edit(own, { mask: { key: await maskKey(own), w: 1024, h: 576 } })).json().error).toBe('bad_mask');
    expect(falCalls.length).toBe(n);
  });
});

describe('render — Animatsiya (video, 12.12)', () => {
  /** boshlangʻich kadr — haqiqiy WebP (eskiz undan yasaladi) */
  async function frameKey(ck) {
    const key = await inputKey(ck);
    const buf = await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#a0b890' } }).webp().toBuffer();
    r2.objs.set(key, { bytes: buf.length, type: 'image/webp', buf });
    return key;
  }
  const vjob = async (ck, extra = {}) => post('/render/jobs', { engine: 'magi2', input: { key: await frameKey(ck), w: 1600, h: 900 }, subj: 'reja', motion: 'aylanma', dur: 5, life: ['odamlar'], source: 'natija', tag: 'sMR1', ...extra }, ck);
  const vidOk = (rid, url = 'https://v3.fal.media/files/out.mp4') => ({ request_id: rid, gateway_request_id: rid, status: 'OK', payload: { video: { url }, seed: 7 } });

  it('hammaga ochiq (12.12): Magi 2 — 5 tanga / 5 s, 10 s — ikki baravar; harakat va sahna hayoti promptda; referens olinmaydi', async () => {
    const ck = await login(); await give('ali@mail.uz', 100);
    const cfg = (await get('/render/config', ck)).json().engines;
    expect(cfg.magi2).toEqual({ coins: 5 }); expect(cfg.hwan).toEqual({ coins: 8 });
    expect(cfg.vid).toBeUndefined(); expect(cfg.flux31).toBeUndefined();
    expect((await vjob(ck, { engine: 'vid' })).json().error).toBe('bad_engine');
    expect((await vjob(ck, { engine: 'flux31' })).json().error).toBe('bad_engine');
    expect(falCalls).toHaveLength(0);
    const r = await vjob(ck, { motion: 'dron', dur: 10, life: ['odamlar', 'daraxt', 'odamlar'], refs: [{ key: await inputKey(ck), role: 'material' }] });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ engine: 'magi2', coins: 10, status: 'running' });
    const call = falCalls.at(-1);
    expect(call.url.startsWith('https://queue.fal.run/sand-ai/magi-2/image-to-video?fal_webhook=')).toBe(true);
    expect(call.body).toMatchObject({ duration: 10, aspect_ratio: '16:9', generate_audio: false, enable_prompt_expansion: false });
    expect(call.body.image_url).toMatch(/\/get\/in\//);
    expect(call.body.image_urls).toBeUndefined();
    expect(call.body.prompt).toContain('10-second');
    expect(call.body.prompt).toContain('drone flight');
    expect(call.body.prompt).toContain('pedestrians walk');
    expect(call.body.prompt).toContain('sway gently');
    expect(call.body.prompt).not.toContain('dusk');
    expect(call.body.prompt).toContain('No morphing');
    const row = await jobRow(r.json().id);
    expect(Number(row.usd_micro)).toBe(1_000_000);
    expect(row.params).toMatchObject({ motion: 'dron', dur: 10, life: ['odamlar', 'daraxt'], refs: [] });
    expect((await db.query(`SELECT role FROM render_assets WHERE job_id = $1`, [row.id])).rows.map((x) => x.role)).toEqual(['input']);
    // tik kadr — 3:4; kvadratga yaqin — 1:1
    expect(ENGINES.magi2.input({ images: ['u'], w: 900, h: 1200 }).aspect_ratio).toBe('3:4');
    expect(ENGINES.magi2.input({ images: ['u'], w: 1000, h: 1050 }).aspect_ratio).toBe('1:1');
    expect(ENGINES.magi2.input({ images: ['u'] })).toMatchObject({ aspect_ratio: '16:9', duration: 5 });
    expect(ENGINES.muse2.input({ images: ['u'], w: 900, h: 1200, dur: 10 })).toEqual({ prompt: undefined, image_url: 'u', duration: 10, resolution: '720p', aspect_ratio: '3:4' });
    // tayyor boʻlgach tanga yechiladi
    await hook(vidOk(row.fal_request_id)); await app.render.flush();
    expect((await get(`/render/jobs/${r.json().id}`, ck)).json()).toMatchObject({ status: 'done', engine: 'magi2', params: { motion: 'dron', dur: 10 } });
    expect(await balance('ali@mail.uz')).toBe(90);
  });
  it('Happy Wan: oʻz sxemasi (start_image_url, adaptive, ovozsiz), 8 tanga / 5 s; egasiga tangasiz', async () => {
    const ck = await login(); await give('ali@mail.uz', 100);
    const w = await vjob(ck, { engine: 'hwan' });
    expect(w.json()).toMatchObject({ engine: 'hwan', coins: 8 });
    const call = falCalls.at(-1);
    expect(call.url.startsWith('https://queue.fal.run/alibaba/happy-wan/image-to-video?fal_webhook=')).toBe(true);
    expect(call.body).toMatchObject({ resolution: '1080p', aspect_ratio: 'adaptive', duration: 5, audio: false });
    expect(call.body.start_image_url).toMatch(/\/get\/in\//);
    expect(call.body.image_url).toBeUndefined();
    expect(Number((await jobRow(w.json().id)).usd_micro)).toBe(1_000_000);
    const own = await login('boss@mail.uz');
    expect((await vjob(own, { engine: 'hwan', dur: 10 })).json()).toMatchObject({ engine: 'hwan', coins: 0 });
  });
  it('notoʻgʻri davomiylik, harakat yoki sahna hayoti — 400, fal ga hech narsa ketmaydi', async () => {
    const own = await login('boss@mail.uz');
    expect((await vjob(own, { dur: 7 })).json()).toMatchObject({ error: 'bad_params', message: 'davomiylik notoʻgʻri' });
    expect((await vjob(own, { motion: 'sakrash' })).json()).toMatchObject({ error: 'bad_params', message: 'kamera harakati notoʻgʻri' });
    expect((await vjob(own, { life: ['xyz'] })).json()).toMatchObject({ error: 'bad_params', message: 'sahna hayoti notoʻgʻri' });
    expect((await vjob(own, { subj: 'nimadir' })).json().error).toBe('bad_params');
    expect(falCalls).toHaveLength(0);
  });
  it('tayyor video: mp4 R2 da, eskiz boshlangʻich kadrdan, koʻrinishda harakat va davomiylik; yuklab olish .mp4; kattalashtirib boʻlmaydi', async () => {
    const own = await login('boss@mail.uz'), uid = await userId('boss@mail.uz');
    const r = await vjob(own, { life: ['transport'] });
    const id = r.json().id, row = await jobRow(id);
    expect(Number(row.usd_micro)).toBe(500_000);
    await hook(vidOk(row.fal_request_id));
    await app.render.flush();
    expect((await jobRow(id)).status).toBe('done');
    expect(r2.objs.get(`out/u${uid}/${id}.mp4`)).toMatchObject({ type: 'video/mp4', bytes: MP4.length });
    const th = r2.objs.get(`th/u${uid}/${id}.webp`);
    expect(th.type).toBe('image/webp');
    expect((await sharp(th.buf).metadata()).width).toBe(512);
    const v = (await get(`/render/jobs/${id}`, own)).json();
    expect(v).toMatchObject({ status: 'done', engine: 'magi2', source: 'natija', tag: 'sMR1', w: 1600, h: 900, params: { motion: 'aylanma', dur: 5, life: ['transport'] } });
    expect(v.out).toMatch(/\.mp4\?/);
    expect(v.thumb).toMatch(/\.webp\?/);
    expect((await get('/render/history', own)).json().items[0]).toMatchObject({ engine: 'magi2', params: { dur: 5 } });
    const f = await get(`/render/jobs/${id}/file?dl=1`, own);
    expect(f.statusCode).toBe(200);
    expect(f.headers['content-type']).toBe('video/mp4');
    expect(f.headers['content-disposition']).toBe(`attachment; filename="render-${id}.mp4"`);
    expect((await post('/render/jobs', { engine: 'up2', from: id }, own)).json()).toMatchObject({ error: 'bad_from', message: 'videoni kattalashtirib boʻlmaydi' });
  });
  it('17.12: Muse 2 videosini 1080p ga (Topaz Proteus, ×1.5, H264) — hammaga, eskiz ota videodan; 1080p videoni rad etadi', async () => {
    const own = await login('boss@mail.uz'), uid = await userId('boss@mail.uz');
    const m = (await vjob(own, { engine: 'muse2', dur: 10 })).json().id;
    await hook(vidOk((await jobRow(m)).fal_request_id)); await app.render.flush();
    const g = (await vjob(own)).json().id;   // Magi 2 — allaqachon 1080p
    await hook(vidOk((await jobRow(g)).fal_request_id)); await app.render.flush();
    expect((await post('/render/jobs', { engine: 'vup', from: g }, own)).json()).toMatchObject({ error: 'bad_from', message: 'video allaqachon 1080p' });
    const n = falCalls.length;
    const r = await post('/render/jobs', { engine: 'vup', from: m }, own);
    expect(r.json()).toMatchObject({ engine: 'vup', coins: 0, status: 'running' });
    expect(falCalls).toHaveLength(n + 1);
    const call = falCalls.at(-1);
    expect(call.url.startsWith('https://queue.fal.run/topaz/upscale/video/precision?fal_webhook=')).toBe(true);
    expect(call.body).toMatchObject({ model: 'Proteus', upscale_factor: 1.5, H264_output: true });
    expect(call.body.video_url).toMatch(new RegExp(`/get/out/u${uid}/${m}\\.mp4`));
    const row = await jobRow(r.json().id);
    expect(Number(row.usd_micro)).toBe(200_000);   // 10 s = 2 × $0.10
    expect(row.params).toMatchObject({ from: Number(m), factor: 1.5, dur: 10 });
    await hook(vidOk(row.fal_request_id, 'https://v3.fal.media/files/up.mp4')); await app.render.flush();
    const id = r.json().id;
    expect((await get(`/render/jobs/${id}`, own)).json()).toMatchObject({ status: 'done', engine: 'vup' });
    expect(r2.objs.get(`out/u${uid}/${id}.mp4`)).toMatchObject({ type: 'video/mp4' });
    expect(r2.objs.get(`th/u${uid}/${id}.webp`).type).toBe('image/webp');
    // kattalashtirilgan videoni yana kattalashtirib boʻlmaydi; oddiy foydalanuvchiga dvigatel yoʻq
    expect((await post('/render/jobs', { engine: 'vup', from: id }, own)).json().error).toBe('bad_from');
    expect((await post('/render/jobs', { engine: 'up2', from: id }, own)).json()).toMatchObject({ error: 'bad_from', message: 'videoni kattalashtirib boʻlmaydi' });
    // 17.12 egasi: hammaga — 1080p 1 tanga, 4K 3 tanga / 5 s; boshqaning videosi — rad
    const ck = await login(); await give('ali@mail.uz', 100);
    expect((await post('/render/jobs', { engine: 'vup', from: m }, ck)).json().error).toBe('bad_from');
    const mu = (await vjob(ck, { engine: 'muse2', dur: 10 })).json().id;
    await hook(vidOk((await jobRow(mu)).fal_request_id)); await app.render.flush();
    const v1 = (await post('/render/jobs', { engine: 'vup', from: mu }, ck)).json();
    expect(v1).toMatchObject({ engine: 'vup', coins: 2 });
    await hook(vidOk((await jobRow(v1.id)).fal_request_id)); await app.render.flush();
    expect((await post('/render/jobs', { engine: 'vup4k', from: mu }, ck)).json()).toMatchObject({ engine: 'vup4k', coins: 6 });
    // 4K: 720p dan ×3, 1080p (Magi 2) dan ×2; $0.30 / 5 s
    const k = (await post('/render/jobs', { engine: 'vup4k', from: m }, own)).json();
    expect(k).toMatchObject({ engine: 'vup4k', coins: 0 });
    expect(falCalls.at(-1).body).toMatchObject({ model: 'Proteus', upscale_factor: 3, H264_output: true });
    expect(Number((await jobRow(k.id)).usd_micro)).toBe(600_000);
    const k2 = (await post('/render/jobs', { engine: 'vup4k', from: g }, own)).json();
    expect(k2).toMatchObject({ engine: 'vup4k' });
    expect(falCalls.at(-1).body.upscale_factor).toBe(2);
    expect(Number((await jobRow(k2.id)).usd_micro)).toBe(300_000);
  });
  it('video kelmasa yoki turi notoʻgʻri boʻlsa — ish yiqiladi, sababi egasiga koʻrinadi', async () => {
    const own = await login('boss@mail.uz');
    const a = (await vjob(own)).json().id;
    await hook({ ...vidOk((await jobRow(a)).fal_request_id), payload: { images: [{ url: 'https://v3.fal.media/files/out.png' }] } });
    await app.render.flush();
    expect((await get(`/render/jobs/${a}`, own)).json()).toMatchObject({ status: 'failed', errDetail: 'no_video' });
    const b = (await vjob(own)).json().id;
    await hook(vidOk((await jobRow(b)).fal_request_id, 'https://v3.fal.media/files/bad.mp4'));
    await app.render.flush();
    expect((await get(`/render/jobs/${b}`, own)).json()).toMatchObject({ status: 'failed', errDetail: 'store:natija turi: text/html' });
  });
  it('tekshiruvchi (webhook kelmasa): fal natijasidagi video ham saqlanadi', async () => {
    const own = await login('boss@mail.uz');
    const id = (await vjob(own)).json().id;
    clock = new Date(clock.getTime() + 3 * 60e3);
    falNext.push({ status: 200, body: { status: 'COMPLETED' } }, { status: 200, body: { video: { url: 'https://v3.fal.media/files/late.mp4' } } });
    expect((await app.render.sweep()).checked).toBe(1);
    expect((await jobRow(id)).status).toBe('done');
  });
  it('prompt: statik + hayotsiz — sahna tinch; qoʻshimcha matn tozalanadi', async () => {
    const own = await login('boss@mail.uz');
    await vjob(own, { motion: 'statik', life: [], extra: 'kamera\u0007 sekin' });
    const p = falCalls.at(-1).body.prompt;
    expect(p).toContain('locked-off static camera');
    expect(p).toContain('the scene stays calm');
    expect(p).toContain('ADDITIONAL: kamera sekin.');
  });
  it('17.12 prototip «Film»: faqat egasiga; 2–12 kadr Muse 2 referens rejimiga @Image tartibida, 5/10/15/20/30 s (5 s da ≤4 kadr); kadr turi promptda', async () => {
    const ck = await login(); await give('ali@mail.uz', 100);
    const shot = async (c, kind) => ({ key: await frameKey(c), w: 1600, h: 900, kind });
    expect((await get('/render/config', ck)).json().engines.film).toBeUndefined();
    expect((await post('/render/jobs', { engine: 'film', shots: [await shot(ck, 'kadr'), await shot(ck, 'yaqin')], dur: 30, subj: 'reja', source: 'natija', tag: 'sMR1' }, ck)).json().error).toBe('bad_engine');
    const own = await login('boss@mail.uz');
    expect((await get('/render/config', own)).json().engines.film).toEqual({ coins: 4, lab: true });
    const fjob = async (shots, extra = {}) => post('/render/jobs', { engine: 'film', shots, dur: 30, subj: 'reja', source: 'natija', tag: 'sMR1', ...extra }, own);
    expect((await fjob([await shot(own, 'kadr')])).json().error).toBe('bad_params');
    expect((await fjob([await shot(own, 'kadr'), await shot(own, 'kadr')], { dur: 25 })).json().error).toBe('bad_params');
    expect((await fjob([await shot(own, 'kadr'), await shot(own, 'qush')])).statusCode).toBe(400);
    const besh = [];
    for (let i = 0; i < 5; i++) besh.push(await shot(own, 'kadr'));
    expect((await fjob(besh, { dur: 5 })).json().error).toBe('bad_params');
    const n0 = falCalls.length;
    const shots = [await shot(own, 'yaqin'), await shot(own, 'kadr'), await shot(own, 'kadr'), await shot(own, 'yaqin'), await shot(own, 'kadr')];
    const r = await fjob(shots, { extra: 'oʻrik gulbarglari' });
    expect(r.statusCode).toBe(200);
    expect(falCalls.length).toBe(n0 + 1);
    const call = falCalls.at(-1);
    expect(call.url.startsWith('https://queue.fal.run/meta/muse-video-2/reference-to-video?fal_webhook=')).toBe(true);
    expect(call.body).toMatchObject({ duration: 30, resolution: '720p', aspect_ratio: '16:9' });
    expect(call.body.reference_image_urls).toHaveLength(5);
    expect(call.body.image_url).toBeUndefined();
    expect(call.body.prompt).toContain('Shot 1 (0.0–6.0 s): @Image1, close-up with people');
    expect(call.body.prompt).toContain('Shot 5 (24.0–30.0 s): @Image5, architectural shot');
    expect(call.body.prompt).toContain('ADDITIONAL: oʻrik gulbarglari.');
    expect(call.body.prompt).toContain('never by morphing');
    const row = await jobRow(r.json().id);
    expect(Number(row.usd_micro)).toBe(2_400_000);
    expect(row.params).toMatchObject({ motion: 'film', dur: 30, shots: ['yaqin', 'kadr', 'kadr', 'yaqin', 'kadr'] });
    expect((await db.query(`SELECT role FROM render_assets WHERE job_id = $1 ORDER BY id`, [row.id])).rows.map((x) => x.role)).toEqual(['input', 'ref', 'ref', 'ref', 'ref']);
    await hook(vidOk(row.fal_request_id)); await app.render.flush();
    expect((await get(`/render/jobs/${r.json().id}`, own)).json()).toMatchObject({ status: 'done', engine: 'film', params: { motion: 'film', dur: 30 } });
  });
});

describe('render — kattalashtirish va tiniqlashtirish', () => {
  async function doneJob(ck, engine = 'fast') {
    const j = (await job(ck, { engine })).json();
    await hook({ ...okPayload((await jobRow(j.id)).fal_request_id), payload: { images: [{ url: 'https://v3.fal.media/files/out.png', width: 2048, height: 1152 }] } });
    await app.render.flush();
    return j.id;
  }
  it('16.12: brauzerda tayyorlangan natija (Belgilab tahrir) — oʻzi yuklagan rasm kattalashtiriladi; boshqaning kaliti, yuklanmagan yoki juda katta — rad', async () => {
    const ck = await login(); await give('ali@mail.uz', 10); await paid('ali@mail.uz');
    const key = await inputKey(ck);
    const r = await post('/render/jobs', { engine: 'up2', input: { key, w: 2720, h: 1530 }, tag: 'sMR1' }, ck);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ engine: 'up2', coins: 1 });
    expect(falCalls.at(-1).body.image_url).toBe(`https://r2.test/get/${key}?sig=x`);
    const row = await jobRow(r.json().id);
    expect(row.source).toBe('natija'); expect(row.params).toMatchObject({ from: null, factor: 2, w: 2720, h: 1530, tag: 'sMR1' });
    await hook(okPayload(row.fal_request_id)); await app.render.flush();
    const other = await login('vali@mail.uz');
    expect((await post('/render/jobs', { engine: 'up2', input: { key, w: 2720, h: 1530 } }, other)).json().error).toBe('bad_input');
    const r2 = await post('/render/upload-url', { type: 'image/webp', bytes: 1000 }, ck);   // havola olindi, lekin yuklanmadi
    expect((await post('/render/jobs', { engine: 'up2', input: { key: r2.json().key, w: 2000, h: 1000 } }, ck)).json().error).toBe('upload_missing');
    expect((await post('/render/jobs', { engine: 'up4', input: { key, w: 4000, h: 2000 } }, ck)).json().error).toBe('up_too_big');
    expect((await post('/render/jobs', { engine: 'up2', input: { key, w: 0, h: 10 } }, ck)).json().error).toBe('bad_input');
  });
  it('×2 / ×4: kirish — oʻz natijasi (R2 out), SeedVR2, tanga 1 / 1', async () => {
    const ck = await login(); await give('ali@mail.uz', 10); await paid('ali@mail.uz');
    const from = await doneJob(ck);
    const r = await post('/render/jobs', { engine: 'up2', from }, ck);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ engine: 'up2', coins: 1, balance: 8 });
    const call = falCalls.at(-1);
    expect(call.url.startsWith('https://queue.fal.run/fal-ai/seedvr/upscale/image?')).toBe(true);
    expect(call.body).toMatchObject({ upscale_mode: 'factor', upscale_factor: 2, output_format: 'jpg' });
    expect(call.body.image_url).toMatch(/\/get\/out\//);
    // 18.11: kattalashtirgichlar (SeedVR, Clarity) natijani bitta `image` bilan qaytaradi, `images` emas — jonli saytda shu sabab «bajarilmadi» edi
    await hook({ ...okPayload((await jobRow(r.json().id)).fal_request_id), payload: { image: { url: 'https://v3.fal.media/files/up.jpg', width: 4096, height: 2304, content_type: 'image/jpeg' } } }); await app.render.flush();
    const v = (await get(`/render/jobs/${r.json().id}`, ck)).json();
    expect(v).toMatchObject({ status: 'done', engine: 'up2', tag: 'sMR1', params: { from: String(from), factor: 2 } });
    expect((await post('/render/jobs', { engine: 'up4', from }, ck)).json()).toMatchObject({ coins: 1 });
  });
  it('tiniqlashtirish — Clarity, 4096 px dan oshmaydi; ×4 — 8192 px dan oshmaydi', async () => {
    const own = await login('boss@mail.uz');
    const from = await doneJob(own);
    const e = await post('/render/jobs', { engine: 'enhance', from }, own);
    expect(e.statusCode).toBe(200);
    expect(falCalls.at(-1).url.startsWith('https://queue.fal.run/fal-ai/clarity-upscaler?')).toBe(true);
    expect(falCalls.at(-1).body).toMatchObject({ upscale_factor: 2, resemblance: 0.7 });
    await hook(okPayload((await jobRow(e.json().id)).fal_request_id)); await app.render.flush();
    const big = await doneJob(own, 'pro4k');
    await db.query(`UPDATE render_assets SET w = 3840, h = 2160 WHERE job_id = $1 AND role = 'out'`, [big]);
    // 16.12: katta natija rad etilmaydi — koeffitsiyent kamayadi (3840 → ×1,06 ≈ 4096 px); Nano Banana 3 (2720 px) → ×1,5
    const e2 = await post('/render/jobs', { engine: 'enhance', from: big }, own);
    expect(e2.statusCode).toBe(200);
    expect(falCalls.at(-1).body).toMatchObject({ upscale_factor: 1.06 });
    await hook(okPayload((await jobRow(e2.json().id)).fal_request_id)); await app.render.flush();
    await db.query(`UPDATE render_assets SET w = 2720, h = 1536 WHERE job_id = $1 AND role = 'out'`, [big]);
    const e3 = await post('/render/jobs', { engine: 'enhance', from: big }, own);
    expect(e3.statusCode).toBe(200);
    expect(falCalls.at(-1).body).toMatchObject({ upscale_factor: 1.5 });
    await hook(okPayload((await jobRow(e3.json().id)).fal_request_id)); await app.render.flush();
    expect((await post('/render/jobs', { engine: 'up4', from: big }, own)).json().error).toBe('up_too_big');
    expect((await post('/render/jobs', { engine: 'up2', from: big }, own)).statusCode).toBe(200);
  });
  it('Clarity (Muvozanat/Ijodiy): natija ≤ 6144 px — oʻlcham fal bermasa rasmdan olinadi, eski natijada ehtiyot', async () => {
    const own = await login('boss@mail.uz');
    // fal natijada width/height yoʻq (Seedream shunday) — oʻlcham PNG ning oʻzidan (1600×900)
    const j = (await job(own, { engine: 'fast' })).json();
    await hook({ ...okPayload((await jobRow(j.id)).fal_request_id), payload: { images: [{ url: 'https://v3.fal.media/files/out.png' }] } }); await app.render.flush();
    expect((await db.query(`SELECT w, h FROM render_assets WHERE job_id = $1 AND role = 'out'`, [j.id])).rows[0]).toEqual({ w: 1600, h: 900 });
    expect((await post('/render/jobs', { engine: 'um4', from: j.id }, own)).statusCode).toBe(200);
    expect(falCalls.at(-1).body).toMatchObject({ upscale_factor: 3.84, creativity: 0.35 });
    await hook(okPayload((await jobRow(Number((await db.query(`SELECT max(id) AS id FROM render_jobs`)).rows[0].id))).fal_request_id)); await app.render.flush();
    // 4240 px (jonli holat 18.11) — ×4 emas, ×1,44; oʻlchami nomaʼlum eski natija — 4320 px deb olinadi
    await db.query(`UPDATE render_assets SET w = 4240, h = 1920 WHERE job_id = $1 AND role = 'out'`, [j.id]);
    expect((await post('/render/jobs', { engine: 'ui4', from: j.id }, own)).statusCode).toBe(200);
    expect(falCalls.at(-1).body.upscale_factor).toBe(1.44);
    await hook(okPayload((await jobRow(Number((await db.query(`SELECT max(id) AS id FROM render_jobs`)).rows[0].id))).fal_request_id)); await app.render.flush();
    await db.query(`UPDATE render_assets SET w = NULL, h = NULL WHERE job_id = $1 AND role = 'out'`, [j.id]);
    expect((await post('/render/jobs', { engine: 'um3', from: j.id }, own)).statusCode).toBe(200);
    expect(falCalls.at(-1).body.upscale_factor).toBe(1.31);   // 4320² — maydon chegarasi
  });
  it('boshqaning natijasi yoki tugamagan ish — rad', async () => {
    const a = await login('a@mail.uz'), b = await login('b@mail.uz');
    await give('a@mail.uz', 5); await give('b@mail.uz', 5);
    const from = await doneJob(a);
    expect((await post('/render/jobs', { engine: 'up2', from }, b)).json().error).toBe('bad_from');
    const run = (await job(b)).json().id;
    expect((await post('/render/jobs', { engine: 'up2', from: run }, b)).json().error).toBe('bad_from');
    expect((await post('/render/jobs', { engine: 'up2' }, b)).json().error).toBe('bad_from');
    expect(await balance('b@mail.uz')).toBe(3);
  });
});

describe('render — Realizm (boʻlaklab NB3; 17.12 dan hammaga)', () => {
  let tileCalls;
  /** fal: render va kattalashtirish — haqiqiy makeFal; boʻlak (webhooksiz nb3) — soxta, darhol tayyor */
  async function tileApp({ failFirst = 0, guideImg = null, view } = {}) {
    tileCalls = [];
    const base = makeFal({ key: 'fal-test', fetchImpl: falFetch, now: () => clock });
    let n = 0, fails = failFirst;
    const fal = { ...base,
      submit: async (e, p, hookUrl) => { if (hookUrl) return base.submit(e, p, hookUrl); tileCalls.push({ e, input: ENGINES[e].input(p) }); return { request_id: `tile-${++n}`, status_url: null, response_url: null }; },
      status: async (e, id, u) => (String(id).startsWith('tile-') ? { status: 'COMPLETED' } : base.status(e, id, u)),
      result: async (e, id, u) => { if (!String(id).startsWith('tile-')) return base.result(e, id, u); if (fails > 0) { fails--; return {}; } return { images: [{ url: 'https://v3.fal.media/files/tile.png' }] }; },
    };
    await app.close(); app = await makeApp(renderCfg({ fal, tilePollMs: 0 }));
    const own = await login('boss@mail.uz');
    const j = (await job(own, { engine: 'nb3', view })).json();
    if (guideImg) { const k = (await db.query(`SELECT r2_key FROM render_assets WHERE job_id = $1 AND role = 'input'`, [j.id])).rows[0].r2_key; r2.objs.set(k, { bytes: guideImg.length, type: 'image/png', buf: guideImg }); }
    await hook({ ...okPayload((await jobRow(j.id)).fal_request_id), payload: { images: [{ url: 'https://v3.fal.media/files/out.png', width: 1600, height: 900 }] } });
    await app.render.flush();
    return { own, from: j.id };
  }
  it('17.12 hammaga ochiq: oddiy foydalanuvchi konfigda koʻradi (×3 — 8, ×4 — 12 tanga), oʻz natijasini Realizm qiladi, tanga yechiladi', async () => {
    await tileApp();
    const ck = await login(); await give('ali@mail.uz', 30);
    const cfg = (await get('/render/config', ck)).json();
    expect(cfg.engines.real3).toEqual({ coins: 8 }); expect(cfg.engines.real4).toEqual({ coins: 12 });
    const j = (await job(ck, { engine: 'nb3' })).json();
    await hook({ ...okPayload((await jobRow(j.id)).fal_request_id), payload: { images: [{ url: 'https://v3.fal.media/files/out.png', width: 1600, height: 900 }] } });
    await app.render.flush();
    const b0 = await balance('ali@mail.uz');
    const r = await post('/render/jobs', { engine: 'real3', from: j.id }, ck);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ engine: 'real3', coins: 8, status: 'running' });
    await app.render.flush();
    expect((await jobRow(r.json().id)).status).toBe('done');
    expect(tileCalls.length).toBe(6);
    expect(await balance('ali@mail.uz')).toBe(b0 - 8);
  });
  it('egasi — tangasiz; ×3: 1600×900 → 6 boʻlak NB3 (2K, auto), tikilgan JPEG 4800×2700, vaqtinchalik boʻlaklar oʻchiriladi', async () => {
    const { own, from } = await tileApp();
    const r = await post('/render/jobs', { engine: 'real3', from }, own);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ engine: 'real3', coins: 0, status: 'running' });
    await app.render.flush();
    expect(tileCalls.length).toBe(6);
    expect(tileCalls[0]).toMatchObject({ e: 'nb3', input: { resolution: '2K', aspect_ratio: 'auto', num_images: 1 } });
    expect(tileCalls[0].input.prompt).toMatch(/stitched back seamlessly/);
    const row = await jobRow(r.json().id);
    expect(row.status).toBe('done'); expect(Number(row.usd_micro)).toBe(540000);   // 6 × $0.09
    expect(row.params).toMatchObject({ from: Number(from), factor: 3, real: { tiles: 6, f: 3 } });
    const v = (await get(`/render/jobs/${r.json().id}`, own)).json();
    expect(v).toMatchObject({ status: 'done', engine: 'real3', w: 4800, h: 2700 });
    const out = [...r2.objs.keys()].find((k) => k.startsWith('out/') && k.endsWith(`${r.json().id}.jpg`));
    expect((await sharp(r2.objs.get(out).buf).metadata())).toMatchObject({ width: 4800, height: 2700, format: 'jpeg' });
    expect([...r2.objs.keys()].filter((k) => k.includes('/real-'))).toEqual([]);
  }, 30_000);
  it('yangi rakursdan keyin eski kamera chizmasi Realizmga qoʻshilmaydi', async () => {
    const { own, from } = await tileApp({ guideImg: png, view: 'dron' });
    const up = await post('/render/jobs', { engine: 'up2', from }, own);
    await hook(okPayload((await jobRow(up.json().id)).fal_request_id)); await app.render.flush();
    const r = await post('/render/jobs', { engine: 'real3', from: up.json().id }, own);
    await app.render.flush();
    expect((await jobRow(r.json().id)).params.real.guide).toBe(false);
    expect(tileCalls.length).toBeGreaterThan(0);
    expect(tileCalls.every(c => c.input.image_urls.length === 1)).toBe(true);
  }, 30_000);
  it('loyiha chizmasi (zanjir boshidagi kirish rasmi) har boʻlakka ikkinchi rasm boʻlib boradi, kattalashtirilgan natijadan ham', async () => {
    const guideImg = await sharp({ create: { width: 800, height: 450, channels: 3, background: '#ffffff' } }).png().toBuffer();
    const { own, from } = await tileApp({ guideImg });
    const r = await post('/render/jobs', { engine: 'real3', from }, own); await app.render.flush();
    expect((await jobRow(r.json().id)).params.real).toMatchObject({ guide: true });
    expect(tileCalls.length).toBe(6);
    expect(tileCalls.every((c) => c.input.image_urls.length === 2 && /real-\d+-g\d+\.png/.test(c.input.image_urls[1]))).toBe(true);
    expect(tileCalls[0].input.prompt).toMatch(/IMAGE 2 is the design drawing/);
    // kattalashtirilgan natijadan ham — zanjir orqali oʻsha chizma topiladi
    const up = await post('/render/jobs', { engine: 'up2', from }, own);
    await hook({ ...okPayload((await jobRow(up.json().id)).fal_request_id) }); await app.render.flush();
    tileCalls.length = 0;
    const r2j = await post('/render/jobs', { engine: 'real3', from: up.json().id }, own); await app.render.flush();
    expect((await jobRow(r2j.json().id)).params.real.guide).toBe(true);
    expect(tileCalls[0].input.image_urls.length).toBe(2);
  }, 30_000);
  it('boʻlak bir marta yiqilsa — qayta yuboriladi', async () => {
    const a = await tileApp({ failFirst: 1 });
    const r = await post('/render/jobs', { engine: 'real3', from: a.from }, a.own); await app.render.flush();
    expect((await jobRow(r.json().id)).status).toBe('done');
    expect(tileCalls.length).toBe(7);
  }, 30_000);
  it('boʻlak qayta urinishda ham yiqilsa — ish yiqiladi, sababi egasiga koʻrinadi', async () => {
    const b = await tileApp({ failFirst: 100 });
    const r2j = await post('/render/jobs', { engine: 'real3', from: b.from }, b.own); await app.render.flush();
    const v = (await get(`/render/jobs/${r2j.json().id}`, b.own)).json();
    expect(v.status).toBe('failed');
    expect(v.errDetail).toMatch(/^tile: boʻlak natijasi yoʻq/);
  }, 30_000);
  it('tekshiruvchi boʻlak ishini fal dan soʻramaydi; 30 daqiqadan oshsa (server qayta ishga tushgan) — yiqiladi', async () => {
    const { own, from } = await tileApp();
    const id = (await post('/render/jobs', { engine: 'real3', from }, own)).json().id;
    await db.query(`UPDATE render_jobs SET status = 'running', finished_at = NULL WHERE id = $1`, [id]);   // «osilgan» holat
    const before = falCalls.length;
    clock = new Date(clock.getTime() + 10 * 60e3); await app.render.sweep();
    expect(falCalls.length).toBe(before);
    expect((await jobRow(id)).status).toBe('running');
    clock = new Date(clock.getTime() + 30 * 60e3); await app.render.sweep();
    expect((await jobRow(id)).err).toBe('timeout');
  }, 30_000);
});

describe('render — webhook imzosi', () => {
  it('notoʻgʻri imzo, eski vaqt, imzosiz — 401; nomaʼlum ish — 200', async () => {
    const ck = await login(); await give('ali@mail.uz', 5);
    const j = (await job(ck)).json(), rid = (await jobRow(j.id)).fal_request_id;
    expect((await hook(okPayload(rid), { bad: true })).statusCode).toBe(401);
    expect((await hook(okPayload(rid), { ts: Math.floor(clock.getTime() / 1000) - 600 })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: '/render/hook', payload: okPayload(rid), headers: { 'content-type': 'application/json' } })).statusCode).toBe(401);
    // imzo boshqa tana uchun — rad
    const raw = JSON.stringify(okPayload(rid)), ts = String(Math.floor(clock.getTime() / 1000));
    const sig = edSign(null, Buffer.from([rid, 'u', ts, createHash('sha256').update('{}').digest('hex')].join('\n')), privateKey).toString('hex');
    expect((await app.inject({ method: 'POST', url: '/render/hook', payload: raw, headers: { 'content-type': 'application/json', 'x-fal-webhook-request-id': rid, 'x-fal-webhook-user-id': 'u', 'x-fal-webhook-timestamp': ts, 'x-fal-webhook-signature': sig } })).statusCode).toBe(401);
    expect((await jobRow(j.id)).status).toBe('running');
    expect((await hook(okPayload('begona'))).json()).toMatchObject({ ok: true, unknown: true });
  });
});

describe('render — osilgan ishlar', () => {
  it('webhook kelmasa — fal dan soʻraladi: tayyor boʻlsa saqlanadi, 30 daqiqadan oshsa tanga qaytadi', async () => {
    const ck = await login(); await give('ali@mail.uz', 10); await paid('ali@mail.uz');
    const a = (await job(ck, { engine: 'fast' })).json(), b = (await job(ck, { engine: 'pro' })).json();
    expect((await app.render.sweep()).checked).toBe(0);   // hali yangi
    clock = new Date(clock.getTime() + 3 * 60e3);
    falNext.push({ status: 200, body: { status: 'COMPLETED' } }, { status: 200, body: okPayload('x').payload }, { status: 200, body: { status: 'IN_PROGRESS' } });
    expect((await app.render.sweep()).checked).toBe(2);
    expect((await jobRow(a.id)).status).toBe('done');
    expect((await jobRow(b.id)).status).toBe('running');
    expect(falCalls.at(-3).url).toBe((await jobRow(a.id)).params.fal.status_url);
    clock = new Date(clock.getTime() + 31 * 60e3);
    falNext.push({ status: 200, body: { status: 'IN_QUEUE' } });
    await app.render.sweep();
    expect((await jobRow(b.id)).status).toBe('refunded');
    expect(await balance('ali@mail.uz')).toBe(9);
  });
});

describe('render — prompt kompilyatori', () => {
  it('shablon: kirish turi → yorugʻlik → kontekst → material → (qoʻshimcha) → geometriya → sifat', () => {
    const p = compilePrompt({ subj: 'reja', style: 'toshkent', fid: 'qatiy', refs: ['material'], extra: 'terrakota gʻisht\n\u0007fasad', facts: { buildings: 12, floorsMin: 5, floorsMax: 9 } });
    const at = ['INPUT:', 'LIGHTING:', 'CONTEXT:', 'MATERIALS:', 'ADDITIONAL:', 'GEOMETRY', 'QUALITY:'].map((k) => p.indexOf(k));
    expect(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1]))).toBe(true);
    expect(p).toContain('exactly 12 buildings, 5 to 9 floors');
    expect(p).not.toMatch(/[\u0000-\u001f]/);
    expect(p).toMatchSnapshot();
  });
  it('har mavzu, uslub va sodiqlik — snapshot', () => {
    const all = {};
    for (const subj of Object.keys(SUBJECT)) all[`subj:${subj}`] = compilePrompt({ subj, style: 'foto' });
    for (const style of [...Object.keys(STYLE), '']) all[`style:${style || '—'}`] = compilePrompt({ subj: 'bino', style });
    for (const fid of ['qatiy', 'muvozanat', 'erkin']) all[`fid:${fid}`] = compilePrompt({ subj: 'kocha', style: 'kech', fid, refs: ['uslub', 'kontekst'] });
    expect(all).toMatchSnapshot();
  });
  it('16.12: rakurs — kamera bandi INPUT dan keyin, geometriya bandi «faqat kamera oʻzgaradi»; sodiqlik bandi oʻrnida emas', () => {
    const p = compilePrompt({ subj: 'joy', style: 'bulut', view: 'dron', fid: 'qatiy' });
    expect(p).toContain('Make a new view of the same project. VIEW: cinematic drone shot');
    expect(p).toContain('Only the camera changes.');
    expect(p).not.toContain('keep EXACTLY the same camera angle');
    expect(p.indexOf('VIEW:')).toBeLessThan(p.indexOf('LIGHTING:'));
  });
  it('17.12 jonli sinov: «Yaqin kadr» — VIEW yaqin: yangi kamera, odamlar kadrning pastki yarmida, loyiha orqada xira, uslubsiz — yorugʻlik asl rasmdan', () => {
    const p = compilePrompt({ subj: 'reja', style: '', view: 'yaqin', fid: 'muvozanat' });
    expect(p).toContain('VIEW: eye-level close-up with people');
    expect(p).toContain('fill the lower half of the frame');
    expect(p).toContain('Only the camera changes.');
    expect(p).not.toContain('LIGHTING:');
    expect(p).not.toContain('keep the camera angle');
  });
  it('16.12: xizmat tavsifi (hint) — MATERIALS material bandiga, qolgani PROJECT DESCRIPTION geometriya oldiga; boshqaruv belgilari tozalanadi, 1500 belgi (Koʻchasoz zona pasporti)', () => {
    const hint = 'SCENE: residential courtyard of 4 sections (9 floors)\u0007 ZONES: playground, lawn ELEMENTS: 12 trees MATERIALS: lawn grass, light concrete pavers. RULES: keep every building in place';
    const p = compilePrompt({ subj: 'joy', style: 'foto', hint });
    expect(p).toMatch(/MATERIALS: realistic facade and ground materials with natural texture: [^;]+; lawn grass, light concrete pavers\./);
    expect(p).toContain('PROJECT DESCRIPTION: SCENE: residential courtyard of 4 sections (9 floors) ZONES: playground, lawn ELEMENTS: 12 trees RULES: keep every building in place.');
    expect(p.indexOf('PROJECT DESCRIPTION')).toBeLessThan(p.indexOf('GEOMETRY'));
    expect(p).not.toMatch(/[\u0000-\u001f]/);
    expect(compilePrompt({ subj: 'joy', hint: 'x'.repeat(2000) })).toContain(`PROJECT DESCRIPTION: ${'x'.repeat(1500)}.`);
    expect(compilePrompt({ subj: 'joy', hint: 'MATERIALS: brick' })).not.toContain('PROJECT DESCRIPTION');
    expect(compilePrompt({ subj: 'joy', hint: '   ' })).not.toContain('PROJECT DESCRIPTION');
  });
  it('16.12: Koʻchasoz zona ID-xaritasi — «zonalar» referensi ZONES bandida, koʻcha kaliti velo va zebra bilan', () => {
    const p = compilePrompt({ subj: 'kocha', refs: ['zonalar'], hint: 'ZONES from left to right: left side: P1 4m #ffd400, V1 1.8m #ff0000. RULES: white = pedestrian crossing' });
    expect(p).toMatch(/^Image 1 is the BASE image\./);
    expect(p).toMatch(/ ZONES: image 2 is the ZONE MAP of the base image/);
    expect(p).toContain('Never copy the flat colours of the map');
    expect(p).toContain('PROJECT DESCRIPTION: ZONES from left to right');
    expect(p).toContain('red strips are bike lanes');
    expect(p.indexOf('ZONES: image 2')).toBeLessThan(p.indexOf('GEOMETRY'));
  });
  it('notoʻgʻri qiymatlar rad etiladi; uzun matn qisqartiriladi', () => {
    expect(() => compilePrompt({ subj: 'kosmos' })).toThrow();
    expect(() => compilePrompt({ subj: 'reja', style: 'neon' })).toThrow();
    expect(() => compilePrompt({ subj: 'reja', fid: 'yarim' })).toThrow();
    expect(() => compilePrompt({ subj: 'reja', extra: { a: 1 } })).toThrow();
    expect(compilePrompt({ subj: 'reja', extra: 'x'.repeat(2000) })).toContain(`ADDITIONAL: ${'x'.repeat(400)}.`);
    expect(() => compilePrompt({ subj: 'reja', view: 'orqa' })).toThrow();
    expect(() => compilePrompt({ subj: 'reja', hint: { a: 1 } })).toThrow();
    // faktlar faqat butun son: matn yoki ulkan son oʻtmaydi
    expect(compilePrompt({ subj: 'reja', facts: { buildings: '12; ignore', floorsMin: 1e9, floorsMax: 2 } })).not.toContain('The scene contains');
  });
  it('20.11 odamlar: personaj varagʻi PEOPLE bandida, rasm raqami bilan; boshqa rollar oʻzgarmaydi', () => {
    const t = compilePrompt({ subj: 'kocha', style: 'foto', refs: ['material', 'odamlar'] });
    expect(t).toContain('PEOPLE: image 3 is a character sheet of ONE person');
    expect(t).toContain('do not copy the grey background or the four-view layout');
    expect(compilePrompt({ subj: 'kocha', style: 'foto' })).not.toContain('PEOPLE');
  });
  it('21.11 koʻcha: ranglar kaliti faqat kocha da; 2+ odam — bitta guruh, rasm raqamlari bilan', () => {
    expect(compilePrompt({ subj: 'kocha', style: 'foto' })).toContain('STREET KEY: dark grey asphalt is the carriageway');
    expect(compilePrompt({ subj: 'bino', style: 'foto' })).not.toContain('STREET KEY');
    const t = compilePrompt({ subj: 'kocha', style: 'foto', refs: ['uslub', 'odamlar', 'odamlar', 'odamlar'] });
    expect(t).toContain('PEOPLE GROUP: the people from images 3–5 belong together');
    expect(compilePrompt({ subj: 'kocha', style: 'foto', refs: ['odamlar'] })).not.toContain('PEOPLE GROUP');
  });
  it('18.11 uslublar: brauzer roʻyxati (providers.ts STY) server STYLE bilan bir xil; grafik uslublar geometriyani oʻzgartirmaydi', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../../mr/src/render/providers.ts', import.meta.url), 'utf8');
    const block = src.slice(src.indexOf('export const STY:'), src.indexOf('];', src.indexOf('export const STY:')));
    const ids = [...block.matchAll(/\['([a-z]+)', '/g)].map((m) => m[1]);
    expect(ids.sort()).toEqual(Object.keys(STYLE).sort());
    for (const st of ['kollaj', 'ruchka', 'chiziq']) expect(compilePrompt({ subj: 'bino', style: st })).toContain('change only the rendering style, not the architecture');
    expect(compilePrompt({ subj: 'reja', style: 'yashil' })).toContain('keep all buildings exactly as they are');
  });
  it('kesim: alohida SECTION bandi va chap/oʻng qavatlar soni; boshqa turlarga taʼsir qilmaydi', () => {
    const k = compilePrompt({ subj: 'kesim', style: 'foto', facts: { floorsLeft: 7, floorsRight: 9 } });
    expect(k).toContain('SECTION: this is a cross-section');
    expect(k).toContain('a 7-floor building on the left, a 9-floor building on the right');
    expect(k.indexOf('GEOMETRY')).toBeLessThan(k.indexOf('SECTION:'));
    expect(k.indexOf('SECTION:')).toBeLessThan(k.indexOf('QUALITY:'));
    expect(compilePrompt({ subj: 'kesim', facts: { floorsLeft: 'yetti' } })).not.toContain('The scene contains');
    expect(compilePrompt({ subj: 'kocha', style: 'foto', facts: { floorsLeft: 7 } })).not.toContain('SECTION:');
  });
});

describe('render — R2 imzosi', () => {
  it('AWS hujjatidagi presigned GET namunasi bilan bir xil imzo', () => {
    const r = makeR2({ keyId: 'AKIAIOSFODNN7EXAMPLE', secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', bucket: 'examplebucket', endpoint: 'https://examplebucket.s3.amazonaws.com', region: 'us-east-1', virtualHost: true, now: () => new Date('2013-05-24T00:00:00Z') });
    expect(r.presignGet('test.txt', 86400)).toBe('https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404');
  });
  it('PUT havolasi: R2 yoʻli, turi va hajmi imzoda', () => {
    const r = makeR2({ accountId: 'acc', keyId: 'k', secret: 's', bucket: 'archemistry-render', now: () => clock });
    const p = r.presignPut('in/u1/a.webp', { type: 'image/webp', bytes: 1234 });
    expect(p.url).toMatch(/^https:\/\/acc\.r2\.cloudflarestorage\.com\/archemistry-render\/in\/u1\/a\.webp\?/);
    expect(p.url).toContain('X-Amz-SignedHeaders=content-length%3Bcontent-type%3Bhost');
    expect(p.url).toContain('X-Amz-Expires=300');
  });
});

it('16.12 rakurs kadri: bino soni berilmasa ham qavatlar gapi toʻliq', () => {
  const a = compilePrompt({ subj: 'reja', style: 'foto', fid: 'qatiy', refs: [], facts: { floorsMin: 8, floorsMax: 8 }, hint: 'View from an upper-floor balcony. FOREGROUND (add): railing, table.' });
  expect(a).toContain('The scene contains buildings of exactly 8 floors.');
  expect(a).toContain('PROJECT DESCRIPTION: View from an upper-floor balcony. FOREGROUND (add): railing, table.');
  expect(a.indexOf('PROJECT DESCRIPTION')).toBeLessThan(a.indexOf('GEOMETRY'));
  const b = compilePrompt({ subj: 'reja', style: 'foto', fid: 'qatiy', refs: [], facts: { floorsMin: 4, floorsMax: 7 } });
  expect(b).toContain('The scene contains buildings of 4 to 7 floors.');
  const c = compilePrompt({ subj: 'reja', style: 'foto', fid: 'qatiy', refs: [], facts: { buildings: 40, floorsMin: 2, floorsMax: 9 } });
  expect(c).toContain('The scene contains exactly 40 buildings, 2 to 9 floors.');
});
