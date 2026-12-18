import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { fromPglite, fromPool, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';
import { cleanAnchor, cleanEmail, cleanUnit, COLLAB_LIMITS } from '../src/collab.js';
import { inviteText, makeInviter } from '../src/mailer.js';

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
    await db.query('DROP TABLE IF EXISTS project_pass, project_assign, project_comments, project_members, project_share, project_uploads, project_versions, projects, render_assets, render_jobs, holds, agent_free, agent_runs, events, private_features, private_layers, project_spend, multicard_tx, kv, click_tx, payme_tx, orders, trials, exports, ledger, sessions, otp, users CASCADE');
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

describe('jamoa — tozalash funksiyalari', () => {
  it('pochta, daha kodi, izoh nuqtasi', () => {
    expect(cleanEmail(' Vali@Mail.UZ ')).toBe('vali@mail.uz');
    for (const x of ['', 'vali', 'a@b', 'a b@c.uz', 'a@b.uz, c@d.uz', '<a@b.uz>']) expect(cleanEmail(x)).toBeNull();
    expect(cleanUnit('D-1.2')).toBe('D-1.2');
    expect(cleanUnit('Д-3')).toBe('Д-3');
    for (const x of ['', '<b>', 'x'.repeat(40), "D-1'; DROP"]) expect(cleanUnit(x)).toBeNull();
    expect(cleanAnchor({ x: 12.3456789, y: -4, unit: 'D-2', step: 5, junk: 1 })).toEqual({ x: 12.345679, y: -4, unit: 'D-2', step: 5 });
    expect(cleanAnchor(null)).toBeNull();
    expect(() => cleanAnchor({ x: 1 })).toThrow();
    expect(() => cleanAnchor({ x: 'a', y: 1 })).toThrow();
    expect(() => cleanAnchor({ unit: '<script>' })).toThrow();
  });
});

describe('jamoa — ulashish', () => {
  it('kirmagan — 401; R2 oʻchiq — 503', async () => {
    expect((await req('GET', '/shared')).statusCode).toBe(401);
    expect((await req('GET', `/projects/${ID}/share`)).statusCode).toBe(401);
    await app.close(); app = await makeApp(null);
    const ck = await login('ali@mail.uz');
    expect((await req('GET', '/shared', null, ck)).statusCode).toBe(503);
    expect((await req('GET', '/link/' + 'a'.repeat(32))).statusCode).toBe(503);
  });

  it('egasi aʼzo qoʻshadi; aʼzo «Men bilan ulashilgan» da koʻradi va ochadi', async () => {
    const { ali, vali, sami, sk } = await team();
    const st = (await req('GET', `/projects/${ID}/share`, null, ali)).json();
    expect(st.sk).toBe(sk);
    expect(st.link).toBeNull();
    expect(st.members.map((m) => [m.email, m.role]).sort()).toEqual([['sami@mail.uz', 'comment'], ['vali@mail.uz', 'edit']]);   // soat qotgan — tartib pochta boʻyicha
    const sh = (await req('GET', '/shared', null, vali)).json().items;
    expect(sh).toHaveLength(1);
    expect(sh[0]).toMatchObject({ sk, id: ID, name: 'Yunusobod 14', role: 'edit', owner: 'ali@mail.uz', version: 1 });
    expect((await req('GET', '/shared', null, ali)).json().items).toEqual([]);   // oʻz loyihasi bu roʻyxatda emas
    const o = (await req('GET', `/collab/${sk}`, null, sami)).json();
    expect(o).toMatchObject({ role: 'comment', owner: 'ali@mail.uz', project: { id: ID, version: 1 } });
    expect(o.url).toContain('https://r2.test/get/projects/');
    expect(o.people[0]).toEqual({ email: 'ali@mail.uz', role: 'owner' });
    expect(o.people.map((p) => p.role).sort()).toEqual(['comment', 'edit', 'owner']);
    expect((await req('GET', `/collab/${sk}`, null, ali)).json().role).toBe('owner');
  });

  it('begona odam: loyihani ochmaydi, saqlamaydi, izohlarni koʻrmaydi — hammasi 404', async () => {
    const { gani, sk } = await team();
    for (const [m, url, body] of [
      ['GET', `/collab/${sk}`], ['GET', `/collab/${sk}/comments`], ['GET', `/collab/${sk}/assign`],
      ['POST', `/collab/${sk}/upload`, { type: 'master', bytes: 5000, base_version: 1 }],
      ['POST', `/collab/${sk}/comments`, { body: 'salom' }], ['POST', `/collab/${sk}/assign`, { unit: 'D-1', status: 'done' }],
      ['GET', `/projects/${ID}/share`], ['POST', `/projects/${ID}/share/members`, { email: 'gani@mail.uz', role: 'edit' }],
      ['POST', `/projects/${ID}/share/link`, { on: true }], ['GET', `/projects/${ID}`],
    ]) expect((await req(m, url, body, gani)).statusCode, `${m} ${url}`).toBe(404);
    expect((await req('GET', '/shared', null, gani)).json().items).toEqual([]);
    expect((await req('GET', '/collab/notogri', null, gani)).statusCode).toBe(404);
  });

  it('aʼzo egasining sozlamalariga tega olmaydi (oʻz id si ostida loyiha yoʻq — 404)', async () => {
    const { vali } = await team();
    expect((await req('POST', `/projects/${ID}/share/members`, { email: 'x@mail.uz', role: 'edit' }, vali)).statusCode).toBe(404);
    expect((await req('DELETE', `/projects/${ID}/share/members?email=sami@mail.uz`, null, vali)).statusCode).toBe(404);
    expect((await req('DELETE', `/projects/${ID}`, null, vali)).statusCode).toBe(404);
  });

  it('notoʻgʻri pochta, rol, oʻz manzili; rolni oʻzgartirish; chegara', async () => {
    const { ali, sk } = await team();
    const add = (email, role) => req('POST', `/projects/${ID}/share/members`, { email, role }, ali);
    expect((await add('vali', 'edit')).json().error).toBe('bad_email');
    expect((await add('x@mail.uz', 'owner')).json().error).toBe('bad_role');
    expect((await add('ALI@mail.uz', 'edit')).json().error).toBe('bad_email');
    const r = (await add('vali@mail.uz', 'comment')).json();
    expect(r.members.find((m) => m.email === 'vali@mail.uz').role).toBe('comment');
    expect(r.members).toHaveLength(2);
    expect(r.sk).toBe(sk);
    for (let i = r.members.length; i < COLLAB_LIMITS.members; i++) {
      await db.query(`INSERT INTO project_members (owner_id, id, email, role) SELECT user_id, id, $1, 'comment' FROM projects WHERE id = $2`, [`u${i}@mail.uz`, ID]);
    }
    expect((await add('ortiqcha@mail.uz', 'comment')).json().error).toBe('max_members');
    expect((await add('sami@mail.uz', 'edit')).statusCode).toBe(200);   // bor aʼzoning roli chegarada ham oʻzgaradi
  });

  it('aʼzo olib tashlansa — darhol kira olmaydi; oʻzi chiqib ketishi ham mumkin', async () => {
    const { ali, vali, sami, sk } = await team();
    await req('POST', `/collab/${sk}/assign`, { unit: 'D-1', email: 'vali@mail.uz' }, ali);
    const r = await req('DELETE', `/projects/${ID}/share/members?email=VALI@mail.uz`, null, ali);
    expect(r.json().members.map((m) => m.email)).toEqual(['sami@mail.uz']);
    expect((await req('GET', `/collab/${sk}`, null, vali)).statusCode).toBe(404);
    expect((await req('GET', '/shared', null, vali)).json().items).toEqual([]);
    expect((await req('GET', `/collab/${sk}/assign`, null, ali)).json().items[0]).toMatchObject({ unit: 'D-1', email: null });
    expect((await req('POST', `/collab/${sk}/leave`, {}, ali)).statusCode).toBe(400);
    expect((await req('POST', `/collab/${sk}/leave`, {}, sami)).json()).toEqual({ ok: true });
    expect((await req('GET', `/collab/${sk}`, null, sami)).statusCode).toBe(404);
  });

  it('loyiha savatga tushsa — aʼzolarga va havolaga 404; tiklansa qaytadi', async () => {
    const { ali, vali, sk } = await team();
    const link = (await req('POST', `/projects/${ID}/share/link`, { on: true }, ali)).json().link;
    await req('DELETE', `/projects/${ID}`, null, ali);
    expect((await req('GET', `/collab/${sk}`, null, vali)).statusCode).toBe(404);
    expect((await req('GET', `/link/${link}`)).statusCode).toBe(404);
    expect((await req('GET', '/shared', null, vali)).json().items).toEqual([]);
    await req('POST', `/projects/${ID}/restore`, {}, ali);
    expect((await req('GET', `/collab/${sk}`, null, vali)).statusCode).toBe(200);
  });

  it('savatdan butunlay oʻchganda jamoa yozuvlari ham tozalanadi', async () => {
    const { ali, vali, sk } = await team();
    await req('POST', `/collab/${sk}/comments`, { body: 'izoh' }, vali);
    await req('POST', `/collab/${sk}/assign`, { unit: 'D-1', email: 'vali@mail.uz' }, ali);
    await req('DELETE', `/projects/${ID}`, null, ali);
    clock = new Date(clock.getTime() + 31 * 864e5);
    expect((await app.projects.sweep()).purged).toBe(1);
    for (const t of ['project_share', 'project_members', 'project_comments', 'project_assign']) {
      expect(Number((await db.query(`SELECT COUNT(*) AS n FROM ${t}`)).rows[0].n), t).toBe(0);
    }
  });
});

describe('jamoa — havola bilan koʻrish', () => {
  it('yoqish, hisobsiz ochish, yangilash, oʻchirish', async () => {
    const { ali, sk } = await team();
    const on = (b) => req('POST', `/projects/${ID}/share/link`, b, ali);
    const t1 = (await on({ on: true })).json().link;
    expect(t1).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect((await on({ on: true })).json().link).toBe(t1);            // qayta yoqish — oʻsha havola
    const v = await req('GET', `/link/${t1}`);
    expect(v.statusCode).toBe(200);
    expect(v.json()).toMatchObject({ role: 'view', project: { id: ID, name: 'Yunusobod 14', version: 1 } });
    expect(JSON.stringify(v.json())).not.toMatch(/mail\.uz/);          // pochta manzillari berilmaydi
    expect((await req('GET', `/link/${sk}`)).statusCode).toBe(404);    // jamoa kaliti havola emas
    const t2 = (await on({ on: true, rotate: true })).json().link;
    expect(t2).not.toBe(t1);
    expect((await req('GET', `/link/${t1}`)).statusCode).toBe(404);
    expect((await req('GET', `/link/${t2}`)).statusCode).toBe(200);
    expect((await on({ on: false })).json().link).toBeNull();
    expect((await req('GET', `/link/${t2}`)).statusCode).toBe(404);
  });
  it('havola bilan yozib boʻlmaydi: /collab unga ochilmaydi', async () => {
    const { ali, gani } = await team();
    const t = (await req('POST', `/projects/${ID}/share/link`, { on: true }, ali)).json().link;
    expect((await req('GET', `/collab/${t}`, null, gani)).statusCode).toBe(404);
    expect((await req('POST', `/collab/${t}/comments`, { body: 'x' }, gani)).statusCode).toBe(404);
  });
});

describe('jamoa — muharrir saqlashi', () => {
  it('muharrir saqlaydi: versiya +1, egasining hisobida; nom va meta oʻzgarmaydi', async () => {
    const { ali, vali, sk } = await team();
    const r = await save(vali, 1, { via: `/collab/${sk}`, name: 'Boshqa nom', bytes: 7000 });
    expect(r.statusCode).toBe(200);
    expect(r.json().project).toMatchObject({ id: ID, version: 2, name: 'Yunusobod 14', meta: { ha: 2.4 } });
    const mine = (await req('GET', '/projects', null, ali)).json();
    expect(mine.items[0]).toMatchObject({ id: ID, version: 2, bytes: 7000, name: 'Yunusobod 14' });
    expect((await req('GET', '/projects', null, vali)).json().items).toEqual([]);   // muharrir hisobiga yozilmaydi
    const { rows } = await db.query(`SELECT v.version, u.email FROM project_versions v JOIN users u ON u.id = v.by_user ORDER BY v.version`);
    expect(rows.map((x) => [x.version, x.email])).toEqual([[1, 'ali@mail.uz'], [2, 'vali@mail.uz']]);
  });
  it('eski versiya ustidan yozilmaydi: 409 (egasi oraliqda saqlagan)', async () => {
    const { ali, vali, sk } = await team();
    expect((await save(ali, 1)).statusCode).toBe(200);
    const r = await save(vali, 1, { via: `/collab/${sk}` });
    expect(r.statusCode).toBe(409);
    expect(r.json()).toMatchObject({ error: 'conflict', version: 2 });
  });
  it('izohchi saqlay olmaydi — 403', async () => {
    const { sami, sk } = await team();
    const r = await req('POST', `/collab/${sk}/upload`, { type: 'master', bytes: 5000, base_version: 1 }, sami);
    expect(r.statusCode).toBe(403);
    expect((await req('POST', `/collab/${sk}/commit`, { key: 'x', base_version: 1, name: 'a', type: 'master' }, sami)).statusCode).toBe(403);
  });
  it('egasining joyi tugagan boʻlsa muharrir ham saqlay olmaydi', async () => {
    await app.close(); app = await makeApp({ r2, sweep: false, quotaBytes: 6000 });
    const { vali, sk } = await team();
    const r = await req('POST', `/collab/${sk}/upload`, { type: 'master', bytes: 6500, base_version: 1 }, vali);
    expect(r.statusCode).toBe(403);
    expect(r.json().error).toBe('quota');
  });
});

describe('jamoa — izohlar', () => {
  it('mavzu, javob, roʻyxat; izohchi ham yozadi', async () => {
    const { ali, vali, sami, sk } = await team();
    const c1 = (await req('POST', `/collab/${sk}/comments`, { body: '  Bu yerda yoʻlak tor \u0007 ', anchor: { x: 10.5, y: -3, unit: 'D-1.2', step: 3 }, assignee: 'vali@mail.uz' }, sami)).json().comment;
    expect(c1).toMatchObject({ parent: null, author: 'sami@mail.uz', body: 'Bu yerda yoʻlak tor', anchor: { x: 10.5, y: -3, unit: 'D-1.2', step: 3 }, assignee: 'vali@mail.uz', resolved: null });
    const c2 = (await req('POST', `/collab/${sk}/comments`, { body: 'Kengaytiraman', parent: c1.cid, anchor: { x: 1, y: 1 } }, vali)).json().comment;
    expect(c2).toMatchObject({ parent: c1.cid, author: 'vali@mail.uz', anchor: null, assignee: null });
    expect((await req('POST', `/collab/${sk}/comments`, { body: 'x', parent: c2.cid }, ali)).json().error).toBe('bad_parent');
    expect((await req('POST', `/collab/${sk}/comments`, { body: '   ' }, ali)).json().error).toBe('bad_body');
    expect((await req('POST', `/collab/${sk}/comments`, { body: 'x', assignee: 'gani@mail.uz' }, ali)).json().error).toBe('bad_assignee');
    const l = (await req('GET', `/collab/${sk}/comments`, null, ali)).json();
    expect(l.items.map((c) => c.cid)).toEqual([c1.cid, c2.cid]);
    expect(l).toMatchObject({ role: 'owner', me: 'ali@mail.uz' });
  });
  it('matn 2000 belgidan oshmaydi; HTML oʻzgarishsiz matn sifatida saqlanadi', async () => {
    const { ali, sk } = await team();
    const c = (await req('POST', `/collab/${sk}/comments`, { body: '<img src=x onerror=alert(1)>' + 'a'.repeat(3000) }, ali)).json().comment;
    expect(c.body).toHaveLength(2000);
    expect(c.body.startsWith('<img src=x')).toBe(true);   // brauzer textContent bilan chiqaradi
  });
  it('tahrir — faqat muallif; hal qilindi va biriktirish — jamoadagi har kim', async () => {
    const { ali, vali, sami, sk } = await team();
    const c = (await req('POST', `/collab/${sk}/comments`, { body: 'Birinchi' }, vali)).json().comment;
    const url = `/collab/${sk}/comments/${c.cid}`;
    expect((await req('PATCH', url, { body: 'buzaman' }, ali)).statusCode).toBe(403);
    expect((await req('PATCH', url, { body: 'Tuzatilgan' }, vali)).json().comment).toMatchObject({ body: 'Tuzatilgan', edited: clock.toISOString() });
    const r = (await req('PATCH', url, { resolved: true, assignee: 'ali@mail.uz' }, sami)).json().comment;
    expect(r).toMatchObject({ resolved: clock.toISOString(), resolvedBy: 'sami@mail.uz', assignee: 'ali@mail.uz', body: 'Tuzatilgan' });
    expect((await req('PATCH', url, { resolved: false }, ali)).json().comment).toMatchObject({ resolved: null, resolvedBy: null });
    expect((await req('PATCH', `/collab/${sk}/comments/999999`, { resolved: true }, ali)).statusCode).toBe(404);
  });
  it('oʻchirish — muallif yoki egasi; mavzu bilan javoblari ham ketadi', async () => {
    const { ali, vali, sami, sk } = await team();
    const c = (await req('POST', `/collab/${sk}/comments`, { body: 'Mavzu' }, vali)).json().comment;
    await req('POST', `/collab/${sk}/comments`, { body: 'Javob', parent: c.cid }, sami);
    expect((await req('DELETE', `/collab/${sk}/comments/${c.cid}`, null, sami)).statusCode).toBe(403);
    expect((await req('DELETE', `/collab/${sk}/comments/${c.cid}`, null, ali)).json()).toEqual({ ok: true });
    expect((await req('GET', `/collab/${sk}/comments`, null, ali)).json().items).toEqual([]);
  });
  it('boshqa loyihaning izohiga oʻz loyihasi kaliti bilan tegib boʻlmaydi', async () => {
    const { ali, gani, sk } = await team();
    const c = (await req('POST', `/collab/${sk}/comments`, { body: 'Maxfiy' }, ali)).json().comment;
    expect((await save(gani, 0, { id: 'p_ganiniki1' })).statusCode).toBe(200);
    const sk2 = (await req('POST', '/projects/p_ganiniki1/share', {}, gani)).json().sk;
    expect((await req('PATCH', `/collab/${sk2}/comments/${c.cid}`, { resolved: true }, gani)).statusCode).toBe(404);
    expect((await req('DELETE', `/collab/${sk2}/comments/${c.cid}`, null, gani)).statusCode).toBe(404);
    expect((await req('POST', `/collab/${sk2}/comments`, { body: 'x', parent: c.cid }, gani)).json().error).toBe('bad_parent');
    expect((await req('GET', `/collab/${sk2}/comments`, null, gani)).json().items).toEqual([]);
  });
});

describe('jamoa — dahani biriktirish', () => {
  it('egasi va muharrir biriktiradi, holatni oʻzgartiradi, olib tashlaydi', async () => {
    const { ali, vali, sk } = await team();
    const a = (await req('POST', `/collab/${sk}/assign`, { unit: 'D-1.2', email: 'SAMI@mail.uz', note: 'Hovli va avtoturargoh' }, ali)).json().item;
    expect(a).toMatchObject({ unit: 'D-1.2', email: 'sami@mail.uz', status: 'todo', note: 'Hovli va avtoturargoh', by: 'ali@mail.uz' });
    const b = (await req('POST', `/collab/${sk}/assign`, { unit: 'D-1.2', status: 'review' }, vali)).json().item;
    expect(b).toMatchObject({ email: 'sami@mail.uz', status: 'review', note: 'Hovli va avtoturargoh', by: 'vali@mail.uz' });
    expect((await req('POST', `/collab/${sk}/assign`, { unit: 'D-1.2', status: 'tayyor' }, ali)).json().error).toBe('bad_status');
    expect((await req('POST', `/collab/${sk}/assign`, { unit: 'D-2', email: 'gani@mail.uz' }, ali)).json().error).toBe('bad_assignee');
    expect((await req('POST', `/collab/${sk}/assign`, { unit: '<b>' }, ali)).json().error).toBe('bad_unit');
    const l = (await req('GET', `/collab/${sk}/assign`, null, vali)).json();
    expect(l.items).toHaveLength(1);
    expect(l.people.map((p) => p.email).sort()).toEqual(['ali@mail.uz', 'sami@mail.uz', 'vali@mail.uz']);
    expect((await req('POST', `/collab/${sk}/assign`, { unit: 'D-1.2', clear: true }, vali)).json()).toEqual({ item: null });
    expect((await req('GET', `/collab/${sk}/assign`, null, ali)).json().items).toEqual([]);
  });
  it('izohchi: faqat oʻziga biriktirilgan daha holatini oʻzgartiradi', async () => {
    const { ali, sami, sk } = await team();
    await req('POST', `/collab/${sk}/assign`, { unit: 'D-1', email: 'sami@mail.uz' }, ali);
    await req('POST', `/collab/${sk}/assign`, { unit: 'D-2', email: 'vali@mail.uz' }, ali);
    expect((await req('POST', `/collab/${sk}/assign`, { unit: 'D-1', status: 'doing' }, sami)).json().item).toMatchObject({ status: 'doing', email: 'sami@mail.uz' });
    expect((await req('POST', `/collab/${sk}/assign`, { unit: 'D-2', status: 'done' }, sami)).statusCode).toBe(403);
    expect((await req('POST', `/collab/${sk}/assign`, { unit: 'D-3', status: 'done' }, sami)).statusCode).toBe(403);
    expect((await req('POST', `/collab/${sk}/assign`, { unit: 'D-1', email: 'vali@mail.uz' }, sami)).statusCode).toBe(403);
    expect((await req('POST', `/collab/${sk}/assign`, { unit: 'D-1', clear: true }, sami)).statusCode).toBe(403);
  });
});

describe('jamoa — taklif xati', () => {
  it('yangi aʼzoga bir marta ketadi; rol oʻzgarsa qayta ketmaydi; notify:false — ketmaydi', async () => {
    const ali = await login('ali@mail.uz');
    await save(ali, 0);
    const add = (b) => req('POST', `/projects/${ID}/share/members`, b, ali);
    const r = (await add({ email: 'Vali@Mail.uz', role: 'edit', lang: 'ru' })).json();
    expect(r.invited).toBe(true);
    expect(mails).toEqual([{ to: 'vali@mail.uz', from: 'ali@mail.uz', name: 'Yunusobod 14', role: 'edit', url: `https://archemistry.uz/app/#/s/${r.sk}`, lang: 'ru' }]);   // havola — toʻgʻri shu loyihaga
    expect((await add({ email: 'vali@mail.uz', role: 'comment' })).json().invited).toBe(false);
    expect((await add({ email: 'sami@mail.uz', role: 'comment', notify: false })).json().invited).toBe(false);
    expect(mails).toHaveLength(1);
  });
  it('xat ketmasa ham aʼzo qoʻshiladi (invited: false)', async () => {
    const ali = await login('ali@mail.uz');
    await save(ali, 0);
    mailFail = true;
    const r = await req('POST', `/projects/${ID}/share/members`, { email: 'vali@mail.uz', role: 'edit' }, ali);
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ invited: false, members: [{ email: 'vali@mail.uz', role: 'edit' }] });
  });
  it('kunlik chegara: 20 tadan keyin xat ketmaydi, aʼzolik ishlaydi', async () => {
    const ali = await login('ali@mail.uz');
    for (let i = 0; i < 2; i++) await save(ali, 0, { id: `p_loyiha00${i}` });
    let n = 0, last;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 11; j++) { last = (await req('POST', `/projects/p_loyiha00${i}/share/members`, { email: `u${i}x${j}@mail.uz`, role: 'comment' }, ali)).json(); n++; if (n === 20) expect(last.invited).toBe(true); }
    expect(last.invited).toBe(false);
    expect(last.members).toHaveLength(11);
    expect(mails).toHaveLength(COLLAB_LIMITS.invitesPerDay);
  });
  it('matn: uch til, nom bir qatorga keltiriladi; SMTP orqali yuborish', async () => {
    const t = inviteText('uz', { from: 'ali@mail.uz', name: 'Yunus\nobod\r\nBcc: x@y.uz <b>', role: 'edit', url: 'https://archemistry.uz/app/' });
    expect(t.subject).toBe('Archemistry Lab: «Yunus obod Bcc: x@y.uz b» loyihasiga taklif');
    expect(t.subject).not.toMatch(/[\r\n<>]/);
    expect(t.text).toContain('rolingiz: muharrir');
    expect(inviteText('ru', { from: 'a@b.uz', name: 'X', role: 'comment', url: 'u' }).text).toContain('ваша роль: комментатор');
    expect(inviteText('xx', { from: 'a@b.uz', name: 'X', role: 'zzz', url: 'u' }).text).toContain('rolingiz: izohchi');
    const out = [];
    const inv = makeInviter('smtp', { MAIL_FROM: 'A <a@archemistry.uz>' }, { sendMail: async (m) => { out.push(m); } });
    await inv({ to: 'v@mail.uz', from: 'ali@mail.uz', name: 'Loyiha', role: 'edit', url: 'https://archemistry.uz/app/', lang: 'en' });
    expect(out[0]).toMatchObject({ from: 'A <a@archemistry.uz>', to: 'v@mail.uz', subject: 'Archemistry Lab: invitation to “Loyiha”' });
    expect(() => makeInviter('smtp', {})).toThrow(/SMTP_URL/);
  });
});
