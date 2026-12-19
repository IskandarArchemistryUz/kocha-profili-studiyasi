import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { fromPglite, fromPool, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';

/* Telegram bot (18.12): ulash kodi, webhook, bildirishnoma yuborish. Telegram API — soxta fetch */
let db, app, sent, clock, r2, calls, tgStatus;
const SECRET = 'w'.repeat(48);

function fakeR2() {
  const objs = new Map();
  return {
    objs,
    presignPut: (key, { type, bytes }) => ({ url: `https://r2.test/put/${key}?n=${bytes}`, headers: { 'content-type': type } }),
    presignGet: (key) => `https://r2.test/get/${key}?sig=x`,
    head: async (key) => (objs.has(key) ? { bytes: objs.get(key), type: 'application/gzip' } : null),
    put: async () => {},
    del: async (key) => { objs.delete(key); },
  };
}
const fakeFetch = async (url, init) => {
  calls.push({ method: String(url).split('/').at(-1), token: String(url).split('/bot')[1]?.split('/')[0], body: JSON.parse(init.body) });
  return { status: tgStatus, json: async () => (tgStatus === 200 ? { ok: true, result: {} } : { ok: false, description: 'Forbidden: bot was blocked by the user' }) };
};
const makeApp = (telegram) => buildApp({
  db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false,
  send: async (t, code) => { sent.push({ ...t, code }); }, origins: ['https://archemistry.uz'],
  now: () => clock, projects: { r2, sweep: false }, invite: async () => {}, returnUrl: 'https://archemistry.uz/app/',
  telegram,
});
beforeEach(async () => {
  if (process.env.TEST_DATABASE_URL) {
    db = fromPool(new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 5 }));
    await db.query('DROP TABLE IF EXISTS tg_codes, tg_links, team_inbox, project_approvals, project_pass, project_assign, project_comments, project_members, project_share, project_uploads, project_versions, projects, render_assets, render_jobs, holds, agent_free, agent_runs, events, private_features, private_layers, project_spend, multicard_tx, kv, click_tx, payme_tx, orders, trials, exports, ledger, sessions, otp, users CASCADE');
  } else db = fromPglite(new PGlite());
  await migrate(db);
  sent = []; calls = []; tgStatus = 200; r2 = fakeR2();
  clock = new Date('2026-12-01T06:00:00Z');
  app = await makeApp({ token: '123:ABC', botName: 'ArchLabBot', secret: SECRET, fetchImpl: fakeFetch });
});
afterEach(async () => { await app.close(); await db.close(); });

const req = (method, url, body, cookie, headers = {}) => app.inject({ method, url, payload: body ?? undefined, headers: { ...(cookie ? { cookie } : {}), ...headers }, remoteAddress: `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}` });
async function login(target) {
  await req('POST', '/auth/code', { target });
  const r = await req('POST', '/auth/verify', { target, code: sent.at(-1).code });
  return `${COOKIE}=${r.cookies.find((x) => x.name === COOKIE).value}`;
}
const hook = (text, chatId = 555, extra = {}) => req('POST', '/telegram/webhook', { update_id: 1, message: { message_id: 1, chat: { id: chatId, type: 'private' }, from: { id: chatId, username: 'vali_tg', language_code: 'uz' }, text } }, null, { 'x-telegram-bot-api-secret-token': SECRET, ...extra });
const ID = 'p_abcdef12';
const flush = () => new Promise((r) => setTimeout(r, 30));

async function connect(ck, chatId) {
  const { url } = (await req('POST', '/me/telegram/link', {}, ck)).json();
  expect(url).toMatch(/^https:\/\/t\.me\/ArchLabBot\?start=[a-f0-9]{24}$/);
  expect((await hook(`/start ${url.split('=')[1]}`, chatId)).statusCode).toBe(200);
}

describe('Telegram bot', () => {
  it('ulash: kod → /start → ulangan; kod ikkinchi marta ishlamaydi; /stop uzadi', async () => {
    const vali = await login('vali@mail.uz');
    expect((await req('GET', '/me/telegram', null, vali)).json()).toEqual({ enabled: true, bot: 'ArchLabBot', linked: false, username: null });
    const { url } = (await req('POST', '/me/telegram/link', {}, vali)).json();
    const code = url.split('=')[1];
    await hook(`/start ${code}`);
    expect((await req('GET', '/me/telegram', null, vali)).json()).toMatchObject({ linked: true, username: 'vali_tg' });
    expect(calls.at(-1).body.text).toMatch(/^Ulandi/);
    calls = [];
    await hook(`/start ${code}`, 777);
    expect(calls[0].body.text).toMatch(/eskirgan/);
    await hook('/stop');
    expect((await req('GET', '/me/telegram', null, vali)).json().linked).toBe(false);
  });

  it('kod 15 daqiqadan keyin eskiradi; webhook sirsiz — 401', async () => {
    const vali = await login('vali@mail.uz');
    const { url } = (await req('POST', '/me/telegram/link', {}, vali)).json();
    clock = new Date(clock.getTime() + 16 * 60e3);
    await hook(`/start ${url.split('=')[1]}`);
    expect((await req('GET', '/me/telegram', null, vali)).json().linked).toBe(false);
    expect((await req('POST', '/telegram/webhook', { message: { chat: { id: 1, type: 'private' }, text: '/stop' } })).statusCode).toBe(401);
    expect((await hook('/stop', 555, { 'x-telegram-bot-api-secret-token': 'x'.repeat(48) })).statusCode).toBe(401);
  });

  it('@eslatish Telegramga boradi: matn, loyiha nomi, «Ochish» havolasi; ulanmaganga — yoʻq', async () => {
    const ali = await login('ali@mail.uz'), vali = await login('vali@mail.uz');
    const u = (await req('POST', `/projects/${ID}/upload`, { type: 'master', bytes: 5000, base_version: 0 }, ali)).json();
    r2.objs.set(u.key, 5000);
    await req('POST', `/projects/${ID}/commit`, { key: u.key, base_version: 0, name: 'Yunusobod 14', type: 'master', meta: { ha: 2 } }, ali);
    const { sk } = (await req('POST', `/projects/${ID}/share/members`, { email: 'vali@mail.uz', role: 'edit' }, ali)).json();
    await connect(vali, 555);
    calls = [];
    await req('POST', `/collab/${sk}/comments`, { body: '@vali yoʻlak & ariq 6 m', anchor: { x: 1, y: 2 } }, ali);
    await flush();
    expect(calls).toHaveLength(1);
    const m = calls[0].body;
    expect(calls[0].token).toBe('123:ABC');
    expect(m.chat_id).toBe(555);
    expect(m.text).toBe('<b>ali sizni eslatdi</b>\n«@vali yoʻlak &amp; ariq 6 m»\n<i>Yunusobod 14</i>');
    expect(m.reply_markup.inline_keyboard[0][0]).toEqual({ text: 'Ochish', url: `https://archemistry.uz/app/#/s/${sk}` });
    // Vali javob yozadi → Ali (egasi) ulanmagan — Telegramga hech narsa ketmaydi
    calls = [];
    const t = (await req('GET', `/collab/${sk}/comments`, null, vali)).json().items[0];
    await req('POST', `/collab/${sk}/comments`, { body: 'qildim', parent: t.cid }, vali);
    await flush();
    expect(calls).toHaveLength(0);
    // Ali ham ulansa — egasiga havola /p/<id>
    await connect(ali, 999);
    calls = [];
    await req('POST', `/collab/${sk}/comments`, { body: 'yana', parent: t.cid }, vali);
    await flush();
    expect(calls[0].body.reply_markup.inline_keyboard[0][0].url).toBe(`https://archemistry.uz/app/#/p/${ID}`);
  });

  it('bot bloklangan (403) — ulanish olib tashlanadi', async () => {
    const ali = await login('ali@mail.uz'), vali = await login('vali@mail.uz');
    const u = (await req('POST', `/projects/${ID}/upload`, { type: 'master', bytes: 5000, base_version: 0 }, ali)).json();
    r2.objs.set(u.key, 5000);
    await req('POST', `/projects/${ID}/commit`, { key: u.key, base_version: 0, name: 'X', type: 'master', meta: { ha: 2 } }, ali);
    const { sk } = (await req('POST', `/projects/${ID}/share/members`, { email: 'vali@mail.uz', role: 'edit' }, ali)).json();
    await connect(vali, 555);
    tgStatus = 403;
    await req('POST', `/collab/${sk}/comments`, { body: '@vali qarang', anchor: { x: 1, y: 2 } }, ali);
    await flush();
    expect((await req('GET', '/me/telegram', null, vali)).json().linked).toBe(false);
    // ilovadagi bildirishnoma baribir bor
    expect((await req('GET', '/inbox', null, vali)).json().unread).toBe(1);
  });

  it('sozlanmagan: enabled false, link 503, webhook 401', async () => {
    await app.close();
    app = await makeApp(null);
    const vali = await login('vali@mail.uz');
    expect((await req('GET', '/me/telegram', null, vali)).json()).toEqual({ enabled: false, bot: null, linked: false, username: null });
    expect((await req('POST', '/me/telegram/link', {}, vali)).statusCode).toBe(503);
    expect((await hook('/stop')).statusCode).toBe(401);
  });
});
