import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { fromPglite, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';
import { makeFal } from '../src/render/fal.js';

const quotePath = '/render/sayr/quote', jobsPath = '/render/sayr/jobs';
const project = 'dormon-1', stops = 5, plan = { project, stops };
let db, app, clock, sent, requests, owner, member, frame, nextFrame, failSubmit;
const post = (url, payload, cookie = owner) => app.inject({ method: 'POST', url, payload, headers: cookie ? { cookie } : {} });
const get = (url, cookie) => app.inject({ method: 'GET', url, headers: { cookie } });

async function login(target) {
  await post('/auth/code', { target }, null);
  const r = await post('/auth/verify', { target, code: sent }, null);
  return COOKIE + '=' + r.cookies.find(c => c.name === COOKIE).value;
}
async function input(cookie) {
  const r = await post('/render/upload-url', { type: 'image/webp', bytes: 1000 }, cookie);
  return { key: r.json().key, w: 1280, h: 720 };
}
const quote = async opts => (await post(quotePath, { ...plan, ...opts })).json();
const job = (q, kind, opts = {}) => ({ project, quote: q.quote, kind, index: 0, input: frame, confirmed: true, ...opts });

function callbackPath(request) {
  const url = new URL(new URL(request.url).searchParams.get('fal_webhook'));
  return url.pathname + url.search;
}
async function callback(url, rid, header = rid, signature = 'ok') {
  const response = await app.inject({ method: 'POST', url,
    headers: { 'x-test-hook': signature, 'x-fal-webhook-request-id': header },
    payload: { request_id: rid, status: 'OK', payload: { video: { url: 'https://cdn.test/out.mp4' } } } });
  await app.render.flush();
  return response;
}

beforeEach(async () => {
  clock = new Date('2026-12-27T10:00:00Z');
  requests = [];
  failSubmit = false;
  const output = new Map();
  db = fromPglite(new PGlite());
  await migrate(db);
  const fal = makeFal({ key: 'test', fetchImpl: async (url, options) => {
    if (options.method !== 'POST') return Response.json({ status: 'IN_QUEUE' });
    requests.push({ url, body: JSON.parse(options.body) });
    if (failSubmit === 'timeout') throw new DOMException('timeout', 'TimeoutError');
    if (failSubmit === 'lost') return Response.json({});
    if (failSubmit === 'rush') await callback(callbackPath(requests.at(-1)), 'req-' + requests.length);
    if (failSubmit && failSubmit !== 'rush') return Response.json({ detail: 'provider error' }, { status: Number.isInteger(failSubmit) ? failSubmit : 422 });
    return Response.json({ request_id: 'req-' + requests.length });
  } });
  fal.verifyWebhook = async headers => headers['x-test-hook'] === 'ok';
  app = await buildApp({
    db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false,
    send: async (_, code) => { sent = code; }, owners: ['owner@example.org'],
    origins: ['https://archemistry.uz'], now: () => clock,
    render: { fal,
      fetchImpl: async url => url.endsWith('.png') ? new Response('fake-image', { headers: { 'content-type': 'image/png' } })
        : new Response('fake-video', { headers: { 'content-type': 'video/mp4' } }),
      thumb: async () => ({ buf: Buffer.from('thumb'), w: 512, h: 288, srcW: 1280, srcH: 720 }),
      r2: {
        put: async (key, bytes, opts) => { output.set(key, new Response(bytes, { headers: { 'content-type': opts.type } })); },
        get: async key => output.get(key)?.clone() ?? new Response('input'),
        presignGet: key => 'https://r2.test/' + key,
        head: async () => ({ type: 'image/webp', bytes: 1000 }),
        presignPut: key => ({ url: 'https://r2.test/' + key, headers: {} }),
      }, dailyUsd: 5, sweep: false, hookUrl: 'https://example.org/render/hook' },
  });
  owner = await login('owner@example.org');
  member = await login('member@example.org');
  frame = await input(owner);
  nextFrame = await input(owner);
}, 30000);
afterEach(async () => { vi.restoreAllMocks(); await app.close(); await db.close(); });

describe('AI sayr — egasi uchun', () => {
  it.each(['timeout', 'lost', 408, 503])('javob mavhum (%s) — summa band, yangi hisobda ham qayta yuborilmaydi', async reason => {
    failSubmit = reason;
    const body = job(await quote(), 'loop');
    const result = (await post(jobsPath, body)).json();
    expect(result).toMatchObject({ status: 'uncertain', uncertain: true, id: expect.any(String) });
    const { id } = result;
    expect((await post(jobsPath, body)).json()).toMatchObject({ id, uncertain: true });
    expect((await get('/render/jobs/' + id, owner)).json()).toMatchObject({ id, uncertain: true });
    expect((await get('/render/history', owner)).json().items[0]).toMatchObject({ id, uncertain: true });
    clock = new Date(+clock + 86400000);
    expect(await app.render.sweep()).toEqual({ checked: 0 });
    const retry = await quote({ kind: 'loop', index: 0 });
    expect(retry.availableUsd).toBe(4.6);
    expect((await post(jobsPath, job(retry, 'loop', { input: nextFrame }))).json()).toMatchObject({ id, uncertain: true });
    expect(requests).toHaveLength(1);
    const path = callbackPath(requests[0]);
    expect(path).toMatch(/\?sayr=/);
    expect((await callback(path, 'req-1', 'req-1', 'bad')).statusCode).toBe(401);
    expect((await callback(path + 'x', 'req-1')).statusCode).toBeGreaterThanOrEqual(400);
    expect((await callback(path, 'req-1', 'other')).statusCode).toBeGreaterThanOrEqual(400);
    expect((await callback('/render/hook', 'req-1')).json().unknown).toBe(true);
    expect((await get('/render/jobs/' + id, owner)).json().uncertain).toBe(true);
    expect((await callback(path, 'req-1')).json()).toEqual({ ok: true });
    expect((await callback(path, 'req-1')).json().repeat).toBe(true);
    expect((await get('/render/jobs/' + id, owner)).json().status).toBe('done');
    expect((await quote()).availableUsd).toBe(4.6);
    expect(requests).toHaveLength(1);
  });
  it('server ish raqamini yozishdan oldin uzilsa, tekshiruvchi band summani boʻshatmaydi', async () => {
    const body = job(await quote(), 'loop');
    const { id } = (await post(jobsPath, body)).json();
    await db.query("UPDATE render_jobs SET status = 'queued', fal_request_id = NULL, submitted_at = NULL WHERE id = $1", [id]);
    clock = new Date(+clock + 6 * 60000);
    expect(await app.render.sweep()).toEqual({ checked: 1 });
    expect((await get('/render/jobs/' + id, owner)).json()).toMatchObject({ status: 'uncertain', uncertain: true });
    expect((await quote()).availableUsd).toBe(4.6);
    await callback(callbackPath(requests[0]), 'req-1');
    expect((await get('/render/jobs/' + id, owner)).json().status).toBe('done');
    expect(requests).toHaveLength(1);
  });
  it('raqami bor ish ham muddatdan oʻtgach toʻxtaydi, notoʻgʻri webhook summani boʻshatmaydi', async () => {
    const { id } = (await post(jobsPath, job(await quote(), 'loop'))).json();
    const path = callbackPath(requests[0]);
    expect((await callback('/render/hook', 'req-1')).json().unknown).toBe(true);
    expect((await callback(path, 'req-2')).statusCode).toBe(400);
    clock = new Date(+clock + 31 * 60000);
    expect(await app.render.sweep()).toEqual({ checked: 1 });
    expect(await app.render.sweep()).toEqual({ checked: 0 });
    expect((await get('/render/jobs/' + id, owner)).json().uncertain).toBe(true);
    const invalid = await app.inject({ method: 'POST', url: path,
      headers: { 'x-test-hook': 'ok', 'x-fal-webhook-request-id': 'req-1' },
      payload: { request_id: 'req-1', status: 'OK', payload_error: 'could not get result' } });
    expect(invalid.statusCode).toBe(200);
    await app.render.flush();
    expect((await quote()).availableUsd).toBe(4.6);
    expect((await get('/render/jobs/' + id, owner)).json().uncertain).toBe(true);
    await callback(path, 'req-1');
    expect((await get('/render/jobs/' + id, owner)).json().status).toBe('done');
    expect(requests).toHaveLength(1);
  });

  it('javobdan oldin kelgan webhook tayyor ishni navbatga qaytarmaydi', async () => {
    failSubmit = 'rush';
    const { id } = (await post(jobsPath, job(await quote(), 'loop'))).json();
    expect((await get('/render/jobs/' + id, owner)).json().status).toBe('done');
    expect(requests).toHaveLength(1);
  });
  it('5 ta rasm, 5 ta halqa va 5 ta parvoz hisobga mos, oxirgi parvoz balkonga qaytadi', async () => {
    vi.spyOn(Date, 'now').mockImplementation(() => +clock);
    const q = await quote();
    const views = ['balkon', 'hovli', 'kirish', 'dron', 'detal'];
    const anchors = [];
    for (const kind of ['image', 'loop', 'flight']) {
      for (const [index, view] of views.entries()) {
        const next = (index + 1) % stops;
        const payload = job(q, kind, { index, view, input: anchors[index] ?? await input(owner),
          ...(kind === 'flight' ? { end: anchors[next], toView: views[next] } : {}) });
        const result = (await post(jobsPath, payload)).json();
        expect(result).toMatchObject({ status: 'running', coins: 0 });
        const out = kind === 'image' ? { images: [{ url: 'https://cdn.test/out.png' }] } : { video: { url: 'https://cdn.test/out.mp4' } };
        await app.inject({ method: 'POST', url: callbackPath(requests.at(-1)),
          headers: { 'x-test-hook': 'ok', 'x-fal-webhook-request-id': 'req-' + requests.length },
          payload: { status: 'OK', request_id: 'req-' + requests.length, payload: out } });
        await app.render.flush();
        expect((await get('/render/jobs/' + result.id, owner)).json().status).toBe('done');
        if (kind === 'image') anchors.push(await input(owner));
        clock = new Date(+clock + 30000);
      }
    }
    expect(requests).toHaveLength(15);
    expect(requests.at(-1).body).toMatchObject({ start_image_url: 'https://r2.test/' + anchors[4].key,
      end_image_url: 'https://r2.test/' + anchors[0].key });
    expect((await quote()).availableUsd).toBe(0.55);
  });
  it('narx va topshiriqni faqat egasiga ochadi, tasdiqsiz provayderga murojaat qilmaydi', async () => {
    const q = await quote();
    expect(q).toMatchObject({ stops, images: 5, loops: 5, flights: 5, seconds: 4, imageUsd: 0.09,
      videoUsd: 0.40, totalUsd: 4.45, coins: 0, availableUsd: 5, allowed: true, quote: expect.any(String) });
    for (const [user, status] of [[null, 401], [member, 403]]) {
      expect((await post(quotePath, plan, user)).statusCode).toBe(status);
      expect((await post(jobsPath, job(q, 'image'), user)).statusCode).toBe(status);
    }
    expect((await post(jobsPath, job(q, 'image', { confirmed: false }))).statusCode).toBe(400);
    expect((await post(jobsPath, job(q, 'image', { project: 'another' }))).statusCode).toBe(409);
    expect((await post(jobsPath, job(q, 'image', { quote: 'unknown' }))).statusCode).toBe(409);
    expect((await post(jobsPath, job(q, 'image', { quote: q.quote + 'a' }))).statusCode).toBe(409);
    expect((await post(quotePath, { ...plan, stops: 15 })).statusCode).toBe(400);
    expect((await post(quotePath, { ...plan, stops: 1 })).statusCode).toBe(400);
    clock = new Date(+clock + 5 * 3600_000);
    expect((await post(jobsPath, job(q, 'image'))).statusCode).toBe(409);
    expect(requests).toHaveLength(0);
  });
  it('video oddiy webhookdan keyin shaxsiy faylda ochiladi, shu soʻrov qayta ishlanmaydi', async () => {
    const q = await quote({ kind: 'flight', index: 1 });
    const body = job(q, 'flight', { index: 1, end: nextFrame, view: 'dron', toView: 'detal' });
    expect((await post(jobsPath, { ...body, index: 0 })).statusCode).toBe(409);
    const { id } = (await post(jobsPath, body)).json();
    const result = { status: 'OK', request_id: 'req-1', payload: { video: { url: 'https://cdn.test/out.mp4' } } };
    expect((await post('/render/hook', result)).statusCode).toBe(401);
    const ok = await callback(callbackPath(requests[0]), 'req-1');
    expect(ok.json()).toEqual({ ok: true });
    await app.render.flush();
    const url = '/render/jobs/' + id + '/file';
    expect((await get(url, owner)).body).toBe('fake-video');
    expect((await get(url, member)).statusCode).toBe(404);
    expect((await post(jobsPath, body)).json()).toMatchObject({ id, status: 'done' });
    expect(requests).toHaveLength(1);
  });
  it('hisob berilgach byudjet kamayganda ham qulf ostida tekshiradi', async () => {
    const q = await quote();
    await db.query("INSERT INTO render_jobs (user_id, engine, status, params, prompt, usd_micro, created_at) SELECT id, 'hwan', 'done', '{}', 'test', 4500000, $1 FROM users WHERE email = 'owner@example.org'", [clock]);
    const results = await Promise.all([0, 1].map(index => post(jobsPath, job(q, 'loop', { index }))));
    expect(results.map(x => x.statusCode).sort()).toEqual([200, 503]);
    expect(results.find(x => x.statusCode === 503).json().error).toBe('render_budget');
    expect((await quote()).availableUsd).toBe(0.1);
    expect(requests).toHaveLength(1);
  });
  it('provayder rad etgan ishni yangi tasdiqsiz takrorlamaydi', async () => {
    const q = await quote({ kind: 'image' });
    failSubmit = true;
    expect((await post(jobsPath, job(q, 'image'))).statusCode).toBe(503);
    failSubmit = false;
    expect((await post(jobsPath, job(q, 'image'))).json()).toMatchObject({ status: 'failed' });
    expect(requests).toHaveLength(1);
    const retry = await quote({ kind: 'image' });
    expect((await post(jobsPath, job(retry, 'image'))).json()).toMatchObject({ status: 'running' });
    expect(requests).toHaveLength(2);
  });
  it('Nano Banana 3 va Happy Wan kadrlarini bitta navbatda saqlaydi, parvozda ikkala tayanchni yuboradi', async () => {
    const q = await quote();
    const still = await post(jobsPath, job(q, 'image', { view: 'kirish', tag: 's1' }));
    expect(still.json()).toMatchObject({ id: expect.any(String), engine: 'nb3', coins: 0, status: 'running' });
    expect(requests[0].url).toContain('/google/nano-banana-3/edit?fal_webhook=');
    expect(requests[0].body).toMatchObject({ resolution: '2K', aspect_ratio: '16:9', image_urls: ['https://r2.test/' + frame.key] });
    const flight = await post(jobsPath, job(q, 'flight', { end: nextFrame, view: 'kirish', toView: 'dron' }));
    expect(flight.json()).toMatchObject({ engine: 'hwan', coins: 0, status: 'running' });
    const { id } = flight.json();
    expect(requests[1].url).toContain('/alibaba/happy-wan/image-to-video?fal_webhook=');
    expect(requests[1].body).toMatchObject({ start_image_url: 'https://r2.test/' + frame.key,
      end_image_url: 'https://r2.test/' + nextFrame.key, duration: 4, resolution: '720p', aspect_ratio: '16:9', audio: false });
    expect(requests[1].body.prompt).toMatch(/open courtyard/i);
    expect((await get('/render/jobs/' + id, owner)).json()).toMatchObject({ status: 'running', params: { dur: 4 } });
    expect((await get('/render/jobs/' + id, member)).statusCode).toBe(404);
    expect((await quote()).availableUsd).toBe(4.51);
    expect((await post(jobsPath, job(q, 'loop'))).statusCode).toBe(429);
    expect(requests).toHaveLength(2);
  });
  it('qayta yuborilganda ish takrorlanmaydi, bir martalik hisob bilan faqat bitta bo‘lak yaratiladi', async () => {
    const q = await quote({ kind: 'loop' });
    expect(q).toMatchObject({ images: 0, loops: 1, flights: 0, totalUsd: 0.40 });
    const body = job(q, 'loop', { index: 2, view: 'balkon' });
    const [a, b] = await Promise.all([post(jobsPath, body), post(jobsPath, body)]);
    expect(a.statusCode).toBe(200);
    expect(b.json().id).toBe(a.json().id);
    expect(requests).toHaveLength(1);
    expect(requests[0].body.start_image_url).toBe(requests[0].body.end_image_url);
    expect((await post(jobsPath, { ...body, input: nextFrame })).statusCode).toBe(409);
    expect((await post(jobsPath, { ...body, index: 3 })).statusCode).toBe(409);
    expect((await post(jobsPath, { ...body, kind: 'image' })).statusCode).toBe(409);
    expect(requests).toHaveLength(1);
  });
  it('chegarani, tasvir o‘lchamini va boshqa foydalanuvchi kalitini tekshiradi', async () => {
    const blocked = await quote({ stops: 6 });
    expect(blocked).toMatchObject({ allowed: false, totalUsd: 5.34 });
    expect((await post(jobsPath, job(blocked, 'image'))).statusCode).toBeGreaterThanOrEqual(400);
    const q = await quote();
    const foreign = await input(member);
    for (const end of [undefined, frame, foreign, { ...nextFrame, key: 'https://example.org/input.png' },
      { ...nextFrame, key: nextFrame.key + '/../a' }, { ...nextFrame, h: 90 }]) {
      expect((await post(jobsPath, job(q, 'flight', { end }))).statusCode).toBe(400);
    }
    expect((await post(jobsPath, job(q, 'image', { index: stops }))).statusCode).toBe(400);
    expect(requests).toHaveLength(0);
  });
  it('oddiy video uchun 5 s, 1080p va birinchi kadr tartibi o‘zgarmaydi', async () => {
    const body = { engine: 'hwan', subj: 'reja', motion: 'statik', input: frame, end: nextFrame, sayr: true };
    expect((await post('/render/jobs', { ...body, dur: 4 })).statusCode).toBe(400);
    expect((await post('/render/jobs', body)).statusCode).toBe(200);
    expect(requests[0].body).toMatchObject({ duration: 5, resolution: '1080p', audio: false });
    expect(requests[0].body).not.toHaveProperty('end_image_url');
  });
});
