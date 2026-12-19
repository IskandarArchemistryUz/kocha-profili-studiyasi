import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { fromPglite, fromPool, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';
import { cleanWho, mentions } from '../src/collab.js';

let db, app, sent, clock, r2, mails, mailFail;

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
const makeApp = (projects) => buildApp({
  db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false,
  send: async (t, code) => { sent.push({ ...t, code }); }, origins: ['https://archemistry.uz'],
  owners: ['boss@mail.uz'], now: () => clock, projects,
  invite: async (o) => { if (mailFail) throw new Error('smtp'); mails.push(o); },
});
beforeEach(async () => {
  if (process.env.TEST_DATABASE_URL) {
    db = fromPool(new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 5 }));
    await db.query('DROP TABLE IF EXISTS team_inbox, project_approvals, project_pass, project_assign, project_comments, project_members, project_share, project_uploads, project_versions, projects, render_assets, render_jobs, holds, agent_free, agent_runs, events, private_features, private_layers, project_spend, multicard_tx, kv, click_tx, payme_tx, orders, trials, exports, ledger, sessions, otp, users CASCADE');
  } else db = fromPglite(new PGlite());
  await migrate(db);
  sent = []; mails = []; mailFail = false; r2 = fakeR2();
  clock = new Date('2026-12-01T06:00:00Z');
  app = await makeApp({ r2, sweep: false });
});
afterEach(async () => { await app.close(); await db.close(); });

const req = (method, url, body, cookie, ip) => app.inject({ method, url, payload: body ?? undefined, headers: cookie ? { cookie } : {}, remoteAddress: ip });
let ipN = 0;
async function login(target) {
  const ip = `10.0.${Math.floor(ipN / 250)}.${(ipN++ % 250) + 1}`;   // har kirish — alohida IP (kod soʻrash chegarasi)
  await req('POST', '/auth/code', { target }, null, ip);
  const r = await req('POST', '/auth/verify', { target, code: sent.at(-1).code }, null, ip);
  return `${COOKIE}=${r.cookies.find((x) => x.name === COOKIE).value}`;
}
async function save(ck, base, { id = ID, via = `/projects/${id}`, name = 'Yunusobod 14', bytes = 5000 } = {}) {
  const u = await req('POST', `${via}/upload`, { type: 'master', bytes, base_version: base }, ck);
  if (u.statusCode !== 200) return u;
  r2.objs.set(u.json().key, bytes);
  return req('POST', `${via}/commit`, { key: u.json().key, base_version: base, name, type: 'master', meta: { ha: 2.4 } }, ck);
}
const ID = 'p_abcdef12';
/** Ali — egasi; Vali — muharrir; Sami — izohchi; Gʻani — begona */
async function team() {
  const ali = await login('ali@mail.uz'), vali = await login('vali@mail.uz'), sami = await login('sami@mail.uz'), gani = await login('gani@mail.uz');
  expect((await save(ali, 0)).statusCode).toBe(200);
  await req('POST', `/projects/${ID}/share/members`, { email: 'Vali@Mail.uz', role: 'edit' }, ali);
  const s = (await req('POST', `/projects/${ID}/share/members`, { email: 'sami@mail.uz', role: 'comment' }, ali)).json();
  return { ali, vali, sami, gani, sk: s.sk };
}
const inbox = async (ck) => (await req('GET', '/inbox', null, ck)).json();

describe('jamoa 1-bosqich (18.12) — yordamchilar', () => {
  it('cleanWho: pochta yoki telefon', () => {
    expect(cleanWho(' Vali@Mail.UZ ')).toBe('vali@mail.uz');
    expect(cleanWho('90 123-45-67')).toBe('+998901234567');
    expect(cleanWho('+998 90 123 45 67')).toBe('+998901234567');
    for (const x of ['', 'vali', '12345', '+7 900 123 45 67', '<a@b.uz>']) expect(cleanWho(x)).toBeNull();
  });
  it('@eslatish: pochta boshi, toʻliq pochta, telefon oxiri; begona eʼtiborsiz', () => {
    const team = ['ali@mail.uz', 'vali@mail.uz', '+998901234567'];
    expect(mentions('@vali qarang, @ali@mail.uz ham', team).sort()).toEqual(['ali@mail.uz', 'vali@mail.uz']);
    expect(mentions('@901234567 tekshiring', team)).toEqual(['+998901234567']);
    expect(mentions('@gani va pochta vali@mail.uz (eslatmasiz)', team)).toEqual([]);
  });
});

describe('telefon raqami bilan taklif', () => {
  it('telefon aʼzo kiradi, «Men bilan ulashilgan» da koʻradi, izoh yozadi; xat yuborilmaydi', async () => {
    const { ali, sk } = await team();
    const r = (await req('POST', `/projects/${ID}/share/members`, { email: '90 123 45 67', role: 'edit' }, ali)).json();
    expect(r.invited).toBe(false);
    expect(r.members.map((m) => m.email)).toContain('+998901234567');
    expect(mails.some((m) => m.to.startsWith('+'))).toBe(false);
    const tel = await login('+998901234567');
    const sh = (await req('GET', '/shared', null, tel)).json();
    expect(sh.items.map((x) => x.sk)).toEqual([sk]);
    const o = await req('GET', `/collab/${sk}`, null, tel);
    expect(o.statusCode).toBe(200); expect(o.json().role).toBe('edit');
    expect(o.json().people.map((p) => p.email)).toContain('+998901234567');
    const c = await req('POST', `/collab/${sk}/comments`, { body: 'telefondan', anchor: { x: 1, y: 2 } }, tel);
    expect(c.json().comment.author).toBe('+998901234567');
    expect((await save(tel, 1, { via: `/collab/${sk}` })).statusCode).toBe(200);
    // chiqib ketish
    expect((await req('POST', `/collab/${sk}/leave`, {}, tel)).statusCode).toBe(200);
    expect((await req('GET', `/collab/${sk}`, null, tel)).statusCode).toBe(404);
  });
  it('notoʻgʻri raqam — 400', async () => {
    const { ali } = await team();
    expect((await req('POST', `/projects/${ID}/share/members`, { email: '12345', role: 'comment' }, ali)).statusCode).toBe(400);
  });
});

describe('bildirishnomalar', () => {
  it('@eslatish, masʼul, javob, «hal qilindi»; oʻziga yozilmaydi; oʻqildi', async () => {
    const { ali, vali, sami, gani, sk } = await team();
    const t = (await req('POST', `/collab/${sk}/comments`, { body: '@vali yoʻlakni 6 m qiling', anchor: { x: 1, y: 2, unit: 'D-1' }, assignee: 'sami@mail.uz' }, ali)).json().comment;
    let v = await inbox(vali), s = await inbox(sami);
    expect(v.unread).toBe(1); expect(v.items[0]).toMatchObject({ kind: 'mention', actor: 'ali@mail.uz', ref: { cid: t.cid, unit: 'D-1' }, project: { id: ID, mine: false, sk } });
    expect(s.items[0].kind).toBe('assign');
    expect((await inbox(ali)).unread).toBe(0);
    expect((await inbox(gani)).items).toEqual([]);
    await req('POST', `/collab/${sk}/comments`, { body: 'qildim', parent: t.cid }, vali);
    const a = await inbox(ali);
    expect(a.items[0]).toMatchObject({ kind: 'reply', actor: 'vali@mail.uz', project: { mine: true } });
    expect((await inbox(sami)).items[0].kind).toBe('reply');   // masʼul ham javobni biladi
    await req('PATCH', `/collab/${sk}/comments/${t.cid}`, { resolved: true }, vali);
    expect((await inbox(ali)).items[0].kind).toBe('resolved');
    await req('POST', '/inbox/read', { all: true }, ali);
    expect((await inbox(ali)).unread).toBe(0);
    await req('POST', '/inbox/read', { nids: [s.items[0].nid] }, sami);
    expect((await inbox(sami)).unread).toBe(1);
  });
  it('biriktirish va holat: masʼulga va egasiga; jamoadan chiqarilgan aʼzo eski xabarlarni koʻrmaydi', async () => {
    const { ali, vali, sami, sk } = await team();
    await req('POST', `/collab/${sk}/assign`, { unit: 'q/kocha', email: 'sami@mail.uz' }, vali);
    expect((await inbox(sami)).items[0]).toMatchObject({ kind: 'assign', ref: { unit: 'q/kocha' } });
    await req('POST', `/collab/${sk}/assign`, { unit: 'q/kocha', status: 'review' }, sami);
    expect((await inbox(ali)).items[0]).toMatchObject({ kind: 'status', text: 'review' });
    expect((await inbox(vali)).items[0].kind).toBe('status');   // oldingi oʻzgartirgan
    await req('DELETE', `/projects/${ID}/share/members?email=sami@mail.uz`, null, ali);
    expect((await inbox(sami)).items).toEqual([]);
  });
});

describe('versiyalar tarixi', () => {
  it('soatning birinchi nusxasi saqlanadi, kim saqlagani koʻrinadi, nomlash', async () => {
    const { ali, vali, sami, sk } = await team();
    for (let b = 1; b <= 9; b++) { clock = new Date(clock.getTime() + 5e3); expect((await save(b % 2 ? vali : ali, b, { via: b % 2 ? `/collab/${sk}` : `/projects/${ID}` })).statusCode).toBe(200); }
    let vs = (await req('GET', `/collab/${sk}/versions`, null, sami)).json().items;
    expect(vs.map((x) => x.version)).toEqual([10, 9, 8, 7, 6, 1]);   // oxirgi 5 + birinchi (muhim)
    expect(vs.find((x) => x.version === 1).keep).toBe(true);
    expect(vs[0]).toMatchObject({ by: 'vali@mail.uz', keep: false });
    expect(vs[1].by).toBe('ali@mail.uz');
    clock = new Date(clock.getTime() + 61 * 60e3);
    await save(ali, 10);
    vs = (await req('GET', `/projects/${ID}/versions`, null, ali)).json().items;
    expect(vs[0]).toMatchObject({ version: 11, keep: true });
    // nomlash: izohchi — yoʻq, muharrir — ha; nomlangan nusxa tozalanmaydi
    expect((await req('POST', `/collab/${sk}/versions/8/label`, { label: 'x' }, sami)).statusCode).toBe(403);
    expect((await req('POST', `/collab/${sk}/versions/8/label`, { label: 'Buyurtmachiga <v8>' }, vali)).json()).toEqual({ version: 8, label: 'Buyurtmachiga v8' });
    for (let b = 11; b <= 16; b++) { clock = new Date(clock.getTime() + 5e3); await save(ali, b); }
    vs = (await req('GET', `/collab/${sk}/versions`, null, sami)).json().items;
    expect(vs.map((x) => x.version)).toEqual([17, 16, 15, 14, 13, 11, 8, 1]);
    expect(vs.find((x) => x.version === 8).label).toBe('Buyurtmachiga v8');
    // eski nusxani jamoa aʼzosi ochadi
    const o = (await req('GET', `/collab/${sk}?version=8`, null, sami)).json();
    expect(o.version).toBe(8);
  });
});

describe('buyurtmachi havolasi (review)', () => {
  it('koʻrish rejimida izoh yoʻq; review — izoh, javob, maʼqullash; ichki muhokama berilmaydi', async () => {
    const { ali, vali, sk } = await team();
    const st = (await req('POST', `/projects/${ID}/share/link`, { on: true }, ali)).json();
    expect(st.linkMode).toBe('view');
    const T = st.link;
    expect((await req('GET', `/link/${T}/comments`)).statusCode).toBe(403);
    expect((await req('POST', `/projects/${ID}/share/link`, { on: true, mode: 'review' }, ali)).json().linkMode).toBe('review');
    expect((await req('GET', `/link/${T}`)).json().mode).toBe('review');
    await req('POST', `/collab/${sk}/comments`, { body: 'ichki: narxni oshiramiz', anchor: { x: 0, y: 0 } }, ali);
    expect((await req('POST', `/link/${T}/comments`, { name: '', body: 'x' })).statusCode).toBe(400);
    const g = (await req('POST', `/link/${T}/comments`, { name: 'Akmal T.', body: 'D-03 da vitrina kerak', anchor: { x: 5, y: 5 } })).json().comment;
    expect(g).toMatchObject({ author: 'Akmal T.', team: false });
    expect((await inbox(ali)).items[0]).toMatchObject({ kind: 'client', actor: 'Akmal T. (buyurtmachi)' });
    expect((await inbox(vali)).items[0].kind).toBe('client');
    // jamoa koʻradi (ext belgisi bilan) va javob beradi
    const tc = (await req('GET', `/collab/${sk}/comments`, null, vali)).json().items;
    expect(tc.find((c) => c.cid === g.cid).ext).toBe(true);
    await req('POST', `/collab/${sk}/comments`, { body: 'qoʻshamiz', parent: g.cid }, vali);
    const pub = (await req('GET', `/link/${T}/comments`)).json();
    expect(pub.items.map((c) => c.body)).toEqual(['D-03 da vitrina kerak', 'qoʻshamiz']);
    expect(pub.items[1]).toMatchObject({ author: 'vali', team: true });
    expect(JSON.stringify(pub)).not.toContain('@mail.uz');
    // buyurtmachi ichki mavzuga javob yoza olmaydi
    const inner = tc.find((c) => !c.ext && c.parent == null).cid;
    expect((await req('POST', `/link/${T}/comments`, { name: 'A', body: 'x', parent: inner })).statusCode).toBe(400);
    // maʼqullash: joriy versiya; eskisi — 409
    expect((await req('POST', `/link/${T}/approve`, { name: 'Akmal T.', version: 0 })).statusCode).toBe(409);
    expect((await req('POST', `/link/${T}/approve`, { name: 'Akmal T.', note: 'Maʼqul' })).json()).toEqual({ ok: true, version: 1 });
    expect((await inbox(ali)).items[0]).toMatchObject({ kind: 'approve', text: 'Maʼqul' });
    expect((await req('GET', `/collab/${sk}/versions`, null, vali)).json().approvals[0]).toMatchObject({ version: 1, name: 'Akmal T.' });
    // havola oʻchsa — hammasi 404
    await req('POST', `/projects/${ID}/share/link`, { on: false }, ali);
    expect((await req('POST', `/link/${T}/comments`, { name: 'A', body: 'x' })).statusCode).toBe(404);
  });
});
