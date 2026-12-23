/* Ovozni matnga aylantirish (23.12.2026, egasi: «Desktop versiyasida ham, brauzer versiyasida ham», iPhone ham):
   brauzer yozgan WAV → R2 → fal Scribe v2 → matn. Ovoz saqlanmaydi, hisob boʻyicha kunlik chegara bor. */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { fromPglite, fromPool, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';
import { makeFal } from '../src/render/fal.js';

let db, app, sent, clock, calls, next, r2, notes;
const RATE = 32000;   // 16 kHz, mono, 16 bit

/** Haqiqiy WAV: sarlavha 44 bayt + jimlik */
function wav(sec, { rate = 16000, ch = 1, bits = 16, fmt = 1, dataLen } = {}) {
  const n = Math.round(sec * rate) * ch * (bits / 8), b = Buffer.alloc(44 + n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(fmt, 20); b.writeUInt16LE(ch, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE((rate * ch * bits) / 8, 28); b.writeUInt16LE((ch * bits) / 8, 32); b.writeUInt16LE(bits, 34); b.write('data', 36); b.writeUInt32LE(dataLen ?? n, 40);
  return b;
}
function fakeR2() {
  const objs = new Map();
  return {
    objs,
    presignPut: (key, { type, bytes }) => ({ url: `https://r2.test/put/${key}?t=${encodeURIComponent(type)}&n=${bytes}`, headers: { 'content-type': type } }),
    presignGet: (key) => `https://r2.test/get/${key}?sig=x`,
    get: async (key) => (objs.has(key) ? new Response(objs.get(key), { headers: { 'content-length': String(objs.get(key).length) } }) : null),
    del: async (key) => { objs.delete(key); },
  };
}
async function falFetch(url, init = {}) {
  calls.push({ url: String(url), body: init.body ? JSON.parse(init.body) : null, headers: init.headers });
  const r = next.shift() ?? { status: 200, body: { text: ' 3-binoni 9 qavatli qil. ', language_code: 'uzb', language_probability: 1, words: [] } };
  if (r.throw) throw r.throw;
  if (r.wait) await r.wait;
  return new Response(JSON.stringify(r.body), { status: r.status });
}
const cfg = (x = {}) => ({ fal: makeFal({ key: 'fal-test', fetchImpl: falFetch, now: () => clock }), r2, notify: (s, t) => { notes.push({ s, t }); }, ...x });
const makeApp = (speech) => buildApp({
  db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, send: async (t, code) => { sent.push({ ...t, code }); },
  origins: ['https://archemistry.uz'], owners: ['boss@mail.uz'], now: () => clock, speech,
});
beforeEach(async () => {
  if (process.env.TEST_DATABASE_URL) {
    db = fromPool(new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 5 }));
    await db.query('DROP TABLE IF EXISTS speech_days, holds, ledger, sessions, otp, users CASCADE');
  } else db = fromPglite(new PGlite());
  await migrate(db);
  sent = []; calls = []; next = []; notes = []; r2 = fakeR2(); clock = new Date('2026-12-23T10:00:00Z');
  app = await makeApp(cfg());
});
afterEach(async () => { await app.close(); await db.close(); });

const post = (url, body, cookie) => app.inject({ method: 'POST', url, payload: body, headers: cookie ? { cookie } : {} });
const get = (url, cookie) => app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });
async function login(target = 'ali@mail.uz') {
  await post('/auth/code', { target });
  const r = await post('/auth/verify', { target, code: sent.at(-1).code });
  return `${COOKIE}=${r.cookies.find((x) => x.name === COOKIE).value}`;
}
/** brauzer yoʻli: havola olish, yuklash */
async function yukla(ck, buf = wav(6)) {
  const r = await post('/speech/url', { bytes: buf.length }, ck);
  expect(r.statusCode).toBe(200);
  r2.objs.set(r.json().key, buf);
  return r.json().key;
}
const matn = async (ck, buf, lang = 'uz') => post('/speech', { key: await yukla(ck, buf), lang }, ck);

describe('ovoz → matn', () => {
  it('kalitlar boʻlmasa oʻchiq: config enabled: false, qolgani 503', async () => {
    await app.close(); app = await makeApp(null);
    expect((await get('/speech/config')).json()).toMatchObject({ enabled: false });
    const ck = await login();
    for (const u of ['/speech/url', '/speech']) { const r = await post(u, {}, ck); expect(r.statusCode).toBe(503); expect(r.json().error).toBe('speech_off'); }
  });

  it('hisobsiz ishlamaydi, config esa ochiq', async () => {
    expect((await get('/speech/config')).json()).toMatchObject({ enabled: true, maxSec: 60, leftSec: null });
    expect((await post('/speech/url', { bytes: 1000 })).statusCode).toBe(401);
    expect((await post('/speech', { key: 'x', lang: 'uz' })).statusCode).toBe(401);
  });

  it('oʻzbekcha yozuv matnga aylanadi, ovoz darhol oʻchiriladi', async () => {
    const ck = await login(), r = await matn(ck, wav(6));
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ text: '3-binoni 9 qavatli qil.', sec: 6, leftSec: 594 });
    expect(r2.objs.size).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://fal.run/fal-ai/elevenlabs/speech-to-text/scribe-v2');
    expect(calls[0].body).toMatchObject({ language_code: 'uzb', tag_audio_events: false, diarize: false });
    expect(calls[0].body.audio_url).toMatch(/^https:\/\/r2\.test\/get\/in\/u\d+\/nutq-/);
    expect((await get('/speech/config', ck)).json().leftSec).toBe(594);
  });

  it('til boʻyicha kod, nomaʼlum til — 400', async () => {
    const ck = await login();
    for (const [a, b] of [['ru', 'rus'], ['en', 'eng'], ['kk', 'kaz']]) { await matn(ck, wav(1), a); expect(calls.at(-1).body.language_code).toBe(b); }
    const r = await matn(ck, wav(1), 'xx');
    expect(r.statusCode).toBe(400); expect(r.json().error).toBe('bad_lang'); expect(calls).toHaveLength(3);
  });

  it('hajm chegarasi: 60 soniyadan uzun yozuvga havola berilmaydi', async () => {
    const ck = await login();
    for (const bytes of [0, 44, 1.5, 'a', 44 + RATE * 61]) { const r = await post('/speech/url', { bytes }, ck); expect(r.statusCode).toBeGreaterThanOrEqual(400); expect(r.statusCode).toBeLessThan(500); }
    expect((await post('/speech/url', { bytes: 44 + RATE * 60 }, ck)).statusCode).toBe(200);
  });

  it('faqat 16 kHz mono PCM WAV: boshqasi pulli xizmatga bormaydi va oʻchiriladi', async () => {
    const ck = await login();
    for (const buf of [Buffer.alloc(5000, 1), wav(3, { rate: 8000 }), wav(3, { ch: 2 }), wav(3, { fmt: 85 }), wav(3, { bits: 8 })]) {
      const r = await matn(ck, buf); expect(r.statusCode).toBe(400); expect(r.json().error).toBe('bad_audio');
    }
    expect(calls).toHaveLength(0); expect(r2.objs.size).toBe(0);
    expect((await get('/speech/config', ck)).json().leftSec).toBe(600);
  });

  it('birovning yozuvi va oʻylab topilgan kalit — 400', async () => {
    const a = await login(), b = await login('vali@mail.uz'), key = await yukla(a);
    const bu = (await post('/speech/url', { bytes: 1000 }, b)).json().key.replace(/nutq-.*/, 'nutq-');   // oʻz papkasidan boshlab birovnikiga chiqib ketish
    for (const k of [key, `${bu}/../../../${key}`, 'in/u1/../u2/nutq-x.wav', 'projects/u1/x.json', '', null]) { const r = await post('/speech', { key: k, lang: 'uz' }, b); expect(r.statusCode).toBe(400); expect(r.json().error).toBe('bad_key'); }
    expect(r2.objs.has(key)).toBe(true); expect(calls).toHaveLength(0);
    // yuklanmagan yozuv
    const q = (await post('/speech/url', { bytes: 1000 }, a)).json().key;
    expect((await post('/speech', { key: q, lang: 'uz' }, a)).json().error).toBe('no_audio');
  });

  it('kunlik chegara: hisob boʻyicha tugaydi, ertasi kuni yangilanadi, egasiga cheksiz', async () => {
    await app.close(); app = await makeApp(cfg({ userSec: 10 }));
    const ck = await login();
    expect((await matn(ck, wav(6))).json().leftSec).toBe(4);
    const r = await matn(ck, wav(6));
    expect(r.statusCode).toBe(429); expect(r.json().error).toBe('speech_limit'); expect(r2.objs.size).toBe(0);
    expect(calls).toHaveLength(1);
    expect((await matn(ck, wav(4))).statusCode).toBe(200);
    expect((await post('/speech/url', { bytes: 40000 }, ck)).json().error).toBe('speech_limit');   // vaqt qolmadi — yozib olishdan oldin aytiladi
    clock = new Date('2026-12-24T10:00:00Z');
    expect((await matn(ck, wav(6))).statusCode).toBe(200);
    const own = await login('boss@mail.uz');
    for (let i = 0; i < 3; i++) expect((await matn(own, wav(6))).json()).toMatchObject({ leftSec: null });
  });

  it('bir vaqtdagi soʻrovlar chegaradan oʻtib ketmaydi', async () => {
    await app.close(); app = await makeApp(cfg({ userSec: 10 }));
    const ck = await login(), keys = [await yukla(ck), await yukla(ck), await yukla(ck)];
    const rs = await Promise.all(keys.map((key) => post('/speech', { key, lang: 'uz' }, ck)));
    expect(rs.map((r) => r.statusCode).sort()).toEqual([200, 429, 429]); expect(calls).toHaveLength(1);
  });

  it('butun sayt boʻyicha kunlik $ chegarasi: xizmat toʻxtaydi, egasiga bir marta xabar', async () => {
    await app.close(); app = await makeApp(cfg({ dailyUsd: 0.0015 }));   // ≈ 11 s
    const a = await login(), b = await login('vali@mail.uz');
    expect((await matn(a, wav(8))).statusCode).toBe(200);
    for (const ck of [b, a]) { const r = await matn(ck, wav(8)); expect(r.statusCode).toBe(503); expect(r.json().error).toBe('speech_budget'); }
    expect(notes).toHaveLength(1);
  });

  it('xizmat xatosi: vaqt qaytariladi, ovoz oʻchiriladi, sabab tashqariga chiqmaydi', async () => {
    const ck = await login();
    next = [{ status: 500, body: { detail: 'ichki sir' } }];
    let r = await matn(ck, wav(6)); expect(r.statusCode).toBe(502); expect(r.json().error).toBe('speech_fail'); expect(r.body).not.toContain('sir');
    next = [{ throw: Object.assign(new Error('x'), { name: 'TimeoutError' }) }];
    r = await matn(ck, wav(6)); expect(r.statusCode).toBe(502);
    next = [{ status: 403, body: { detail: 'Exhausted balance' } }, { status: 403, body: { detail: 'Exhausted balance' } }];
    r = await matn(ck, wav(6)); expect(r.statusCode).toBe(503); await matn(ck, wav(6));
    expect(notes).toHaveLength(1);
    expect(r2.objs.size).toBe(0); expect((await get('/speech/config', ck)).json().leftSec).toBe(600);
  });

  it('jimlik: boʻsh matn — xato emas', async () => {
    const ck = await login(); next = [{ status: 200, body: { text: '', words: [] } }];
    expect((await matn(ck, wav(2))).json()).toMatchObject({ text: '' });
  });

  it('jadvalda faqat soniyalar: na matn, na ovoz manzili', async () => {
    const ck = await login(); await matn(ck, wav(6));
    const { rows } = await db.query('SELECT * FROM speech_days');
    expect(Object.keys(rows[0]).sort()).toEqual(['day', 'n', 'owner', 'seconds', 'user_id']); expect(Number(rows[0].seconds)).toBe(6);
  });
});
