import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readdir, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { fromPglite, migrate } from '../src/db.js';
import { buildApp } from '../src/app.js';
import { makeCache } from '../src/data/cache.js';

let dir, db, app, calls, mode;
const Q = '[out:json][timeout:25];node(1);out;';
const fakeFetch = async (url) => {
  calls.push(url);
  if (mode === 'down' || (mode === 'first-down' && calls.length === 1)) return new Response('busy', { status: 429 });
  return new Response(JSON.stringify({ elements: [{ type: 'node', id: 1 }] }), { status: 200 });
};
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kesh-')); calls = []; mode = 'ok';
  db = fromPglite(new PGlite()); await migrate(db);
  app = await buildApp({ db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, send: async () => {}, origins: ['https://archemistry.uz'],
    data: { cache: makeCache({ dir }), fetchImpl: fakeFetch, servers: ['https://a.test/api', 'https://b.test/api'] } });
});
afterEach(async () => { await app.close(); await db.close(); await rm(dir, { recursive: true, force: true }); });
const ov = (data) => app.inject({ method: 'POST', url: '/data/overpass', payload: `data=${encodeURIComponent(data)}`, headers: { 'content-type': 'application/x-www-form-urlencoded' } });

describe('/data — hudud ma’lumoti keshi', () => {
  it('Overpass: birinchi so‘rov tashqariga, ikkinchisi keshdan; manifestda manba va litsenziya', async () => {
    const r1 = await ov(Q);
    expect(r1.statusCode).toBe(200); expect(r1.headers['x-cache']).toBe('miss'); expect(r1.json().elements).toHaveLength(1);
    const r2 = await ov(Q);
    expect(r2.headers['x-cache']).toBe('hit'); expect(calls).toHaveLength(2);   // birinchi so'rovda ikkala serverga birdan; keshdan — tarmoqsiz
    const meta = (await readdir(dir)).find((n) => n.endsWith('.meta.json'));
    const { readFile } = await import('node:fs/promises');
    const m = JSON.parse(await readFile(join(dir, meta), 'utf8'));
    expect(m).toMatchObject({ source: 'osm', licence: 'ODbL 1.0', attribution: '© OpenStreetMap contributors', odbl: true }); expect(['a.test', 'b.test']).toContain(m.server);
  });
  it('birinchi server band bo‘lsa — boshqasining javobi (parallel); hammasi yiqilsa — 502', async () => {
    mode = 'first-down';
    expect((await ov(Q)).statusCode).toBe(200); expect(calls.sort()).toEqual(['https://a.test/api', 'https://b.test/api']);
    mode = 'down';
    expect((await ov(Q + ' ')).statusCode).toBe(502);
  });
  it('faqat [out:json] so‘rovlari, hajmi cheklangan', async () => {
    expect((await ov('[out:xml];node(1);out;')).statusCode).toBe(400);
    expect((await ov('[out:json];' + 'x'.repeat(9000))).statusCode).toBe(400);
    expect(calls).toHaveLength(0);
  });
  it('18.12 (audit C43): faqat hudud bilan cheklangan soʻrov; katta bbox/around va butun dunyo soʻrovi — 400', async () => {
    for (const q of ['[out:json];node[amenity=cafe];out;', '[out:json];nwr["amenity"~"^(a|b)$"];out;', '[out:json][bbox:30,60,45,75];way[building];out;',
      '[out:json];(way["building"](41.3,69.2,41.31,69.21);node[amenity];);out;', '[out:json];node(around:900000,41,69)[amenity];out;', '[out:json];area[name="X"]->.a;node(area.a);out;']) {
      const r = await ov(q); expect(r.statusCode, q).toBe(400); expect(r.json().error).toBe('bad_scope');
    }
    expect(calls).toHaveLength(0);
    for (const q of ['[out:json][timeout:90][bbox:41.3,69.2,41.33,69.24];(way["building"];node["amenity"];);out geom;',
      '[out:json][timeout:120];(way["building"](41.3,69.2,41.31,69.21);relation["water"](41.3,69.2,41.31,69.21););out geom;',
      '[out:json][timeout:40];is_in(41.3,69.2)->.a;(way(pivot.a)[leisure~"^(park|garden)$"];);out geom tags;',
      '[out:json][timeout:60];way(around:120,41.3,69.2)[highway="primary"];out geom;']) expect((await ov(q)).statusCode, q).toBe(200);
  });
  it('18.12 (audit C43): juda katta javob keshga ham, xotiraga ham olinmaydi — 502', async () => {
    await app.close();
    const big = async (url) => { calls.push(url); return new Response(new ReadableStream({ start(c) { const t = new TextEncoder(); c.enqueue(t.encode('{"elements":[],"pad":"')); for (let i = 0; i < 40; i++) c.enqueue(t.encode('x'.repeat(1024))); c.enqueue(t.encode('"}')); c.close(); } }), { status: 200 }); };
    app = await buildApp({ db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, send: async () => {}, origins: ['https://archemistry.uz'],
      data: { cache: makeCache({ dir }), fetchImpl: big, servers: ['https://a.test/api'], maxBytes: 16 * 1024 } });
    expect((await ov(Q)).statusCode).toBe(502);
    expect((await ov(Q)).headers['x-cache']).not.toBe('hit');
  });
  it('18.12 (audit C43): bir vaqtda tashqi soʻrovlar cheklangan — ortigʻi 503 busy (brauzer ochiq serverlarga oʻtadi)', async () => {
    await app.close();
    let open; const gate = new Promise((r) => { open = r; });
    const slow = async (url) => { calls.push(url); await gate; return new Response(JSON.stringify({ elements: [] }), { status: 200 }); };
    app = await buildApp({ db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, send: async () => {}, origins: ['https://archemistry.uz'],
      data: { cache: makeCache({ dir }), fetchImpl: slow, servers: ['https://a.test/api'], maxJobs: 2 } });
    const p = [1, 2].map((i) => ov(`[out:json];node(${i});out;`));
    await new Promise((r) => setTimeout(r, 50));
    const r3 = await ov('[out:json];node(3);out;');
    expect(r3.statusCode).toBe(503); expect(r3.json().error).toBe('busy');
    open(); expect((await Promise.all(p)).map((r) => r.statusCode)).toEqual([200, 200]);
    expect((await ov('[out:json];node(3);out;')).statusCode).toBe(200);
  });
  it('manbalar reyestri', async () => {
    const r = await app.inject({ method: 'GET', url: '/data/sources' });
    const ids = r.json().sources.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['osm', 'overture', 'worldcover', 'copdem', 'hrsl']));
  });
});

describe('kesh hajmi (LRU)', () => {
  it('chegaradan oshsa eng eski yozuvlar o‘chiriladi', async () => {
    const c = makeCache({ dir, maxBytes: 250 });
    for (let i = 0; i < 4; i++) { await c.put(`k${i}`, 'x'.repeat(100), { source: 'osm' }); const t = new Date(Date.now() - (10 - i) * 1000); await utimes(join(dir, `${c.hash(`k${i}`)}.json`), t, t); }
    const s = await c.sweep();
    expect(s.total).toBeLessThanOrEqual(250); expect(s.removed).toBe(2);
    expect(await c.get('k0')).toBeNull(); expect(await c.get('k3')).not.toBeNull();
  });
  it('eskirgan yozuv (TTL) qaytarilmaydi', async () => {
    let t = Date.parse('2026-10-24T00:00:00Z');
    const c = makeCache({ dir, now: () => t });
    await c.put('a', '{}', { source: 'osm' });
    expect(await c.get('a', 30)).not.toBeNull();
    t += 31 * 864e5; expect(await c.get('a', 30)).toBeNull();
  });
});

describe('/config/maps', () => {
  it('kalit .env dan beriladi, boʻlmasa null', async () => {
    const db2 = fromPglite(new PGlite()); await migrate(db2);
    const mk = (mapKeys) => buildApp({ db: db2, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, send: async () => {}, origins: ['https://archemistry.uz'], mapKeys });
    const a = await mk({ arcgis: 'AAPTxyz' }); expect((await a.inject({ method: 'GET', url: '/config/maps' })).json()).toEqual({ arcgis: 'AAPTxyz' }); await a.close();
    const b = await mk(undefined); expect((await b.inject({ method: 'GET', url: '/config/maps' })).json()).toEqual({ arcgis: null }); await b.close();
    await db2.close();
  });
});
