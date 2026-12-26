import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { fromPglite, fromPool, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';
import { makeWallet } from '../src/wallet.js';
import { hududNomi } from '../src/hudud.js';

/* 25.12.2026 (egasi: «Faqat hudud nomi, hisobsiz»): foydalanish xaritasi. Hudud yozuvida kimniki ekani, loyiha raqami,
   koordinata va aniq vaqt boʻlmaydi; faqat oy, hudud nomi, nima va soni. */
const SHAYX = 'Uzbekistan|Tashkent|Shaykhantokhur', KENIYA = 'Kenya';
let db, app, sent, wallet;
const NOW = new Date('2026-12-31T20:30:00Z');   // Toshkentda 01.01.2027 01:30
beforeEach(async () => {
  if (process.env.TEST_DATABASE_URL) {
    db = fromPool(new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 5 }));
    await db.query('DROP TABLE IF EXISTS hudud_oy, project_pass, private_features, private_layers, project_spend, multicard_tx, kv, click_tx, payme_tx, orders, trials, exports, ledger, sessions, otp, users CASCADE');
  } else db = fromPglite(new PGlite());
  await migrate(db);
  sent = [];
  app = await buildApp({ db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, origins: [], owners: ['boss@archemistry.uz'], now: () => NOW,
    send: async (t, code) => { sent.push(code); } });
  wallet = makeWallet({ db, secret: 's'.repeat(40) });
});
afterEach(async () => { await app.close(); await db.close(); });

const post = (url, payload, cookie) => app.inject({ method: 'POST', url, payload, headers: cookie ? { cookie } : {} });
const panel = (cookie) => app.inject({ method: 'GET', url: '/owner/hudud', headers: cookie ? { cookie } : {} });
async function login(target) {
  await post('/auth/code', { target });
  const r = await post('/auth/verify', { target, code: sent.at(-1) });
  return `${COOKIE}=${r.cookies.find((c) => c.name === COOKIE).value}`;
}
async function boy(target, coins = 100) {
  const c = await login(target);
  const { rows: [u] } = await db.query('SELECT id FROM users WHERE email = $1', [target]);
  await wallet.credit(u.id, coins, 'payment', 'order:' + target);
  return c;
}
const yozuv = async () => (await db.query('SELECT * FROM hudud_oy ORDER BY hudud, tur, nima')).rows;
const h16 = (x) => x.repeat(16);

describe('foydalanish xaritasi', () => {
  it('hudud nomi faqat roʻyxatdan: koordinata, matn va begona nom oʻtmaydi', () => {
    expect(hududNomi(SHAYX)).toBe(SHAYX);
    expect(hududNomi(KENIYA)).toBe(KENIYA);
    for (const x of ['41.32,69.23', 'Uzbekistan|Tashkent|Chorsu', 'ali@mail.uz', '', null, undefined, 5, {}, [KENIYA]]) expect(hududNomi(x)).toBeNull();
  });

  it('jadvalda faqat oy, hudud, tur, nima, soni va tanga ustunlari bor', async () => {
    const { rows } = await db.query(`SELECT column_name AS c FROM information_schema.columns WHERE table_name = 'hudud_oy' ORDER BY 1`);
    expect(rows.map((r) => r.c)).toEqual(['hudud', 'nima', 'oy', 'soni', 'tanga', 'tur']);
  });

  it('loyiha hisobsiz ham sanaladi; oy Toshkent vaqtida; egasining loyihasi sanalmaydi; notoʻgʻri nomda javob baribir 204', async () => {
    expect((await post('/hudud', { h: KENIYA })).statusCode).toBe(204);
    await post('/hudud', { h: SHAYX, oy: '2026-11' });            // loyiha noyabrda ochilgan
    await post('/hudud', { h: SHAYX, oy: '2031-01' });            // kelajak: joriy oy
    await post('/hudud', { h: SHAYX, oy: '2020-01' });            // Labdan oldin: joriy oy
    await post('/hudud', { h: KENIYA }, await login('boss@archemistry.uz'));
    expect((await post('/hudud', { h: '41.3,69.2' })).statusCode).toBe(204);
    expect(await yozuv()).toEqual([
      { oy: '2027-01', hudud: KENIYA, tur: 'loyiha', nima: '', soni: 1, tanga: 0 },
      { oy: '2026-11', hudud: SHAYX, tur: 'loyiha', nima: '', soni: 1, tanga: 0 },
      { oy: '2027-01', hudud: SHAYX, tur: 'loyiha', nima: '', soni: 2, tanga: 0 }].sort((a, b) => (a.hudud + a.oy < b.hudud + b.oy ? -1 : 1)));
  });

  it('toza fayl: tanga va fayl hududga yoziladi, shu holatni qayta yuklash ikkinchi marta sanalmaydi', async () => {
    const c = await boy('ali@mail.uz'), b = { items: ['mr.dxf'], areaHa: 1, stateHash: h16('a'), project: 'p_sir', hudud: SHAYX };
    expect((await post('/export/ticket', b, c)).json()).toMatchObject({ charged: 12 });
    expect((await post('/export/ticket', b, c)).json()).toMatchObject({ charged: 0, repeat: true });
    expect(await yozuv()).toEqual([
      { oy: '2027-01', hudud: SHAYX, tur: 'fayl', nima: 'mr.dxf', soni: 1, tanga: 0 },
      { oy: '2027-01', hudud: SHAYX, tur: 'tanga', nima: 'mr.dxf', soni: 1, tanga: 12 }]);
    expect(JSON.stringify(await yozuv())).not.toMatch(/ali|p_sir|aaaa/);
  });

  it('katta uchastkani ochish: tanga sanaladi, fayl emas', async () => {
    const c = await boy('ali@mail.uz');
    await post('/export/ticket', { items: ['mr.site'], areaHa: 5, stateHash: h16('b'), project: 'p_a', hudud: KENIYA }, c);
    const y = await yozuv();
    expect(y.map((r) => [r.tur, r.nima])).toEqual([['tanga', 'mr.site']]);
    expect(y[0].tanga).toBeGreaterThan(0);
  });

  it('paket bilan olingan fayl: tangasiz, lekin fayl sifatida bir marta sanaladi', async () => {
    const c = await boy('ali@mail.uz');
    await db.query(`INSERT INTO project_pass (user_id, project, kind, tier, max_ha, starts_at, expires_at) SELECT id, 'p_a', 'pass', 't1', 3, '2026-12-01', '2027-06-01' FROM users WHERE email = 'ali@mail.uz'`);
    const b = { items: ['mr.album'], areaHa: 1, stateHash: h16('c'), project: 'p_a', hudud: KENIYA };
    for (let i = 0; i < 2; i++) expect((await post('/export/ticket', b, c)).json()).toMatchObject({ pass: 'pass', charged: 0 });
    expect(await yozuv()).toEqual([{ oy: '2027-01', hudud: KENIYA, tur: 'fayl', nima: 'mr.album', soni: 1, tanga: 0 }]);
  });

  it('ogʻir hisob: bepuli yozilmaydi, pullisi hududga tushadi; hudud kelmasa hech narsa yozilmaydi', async () => {
    const c = await boy('ali@mail.uz');
    for (let i = 0; i < 3; i++) await post('/trial', { kind: 'sun', areaHa: 1, hudud: SHAYX }, c);
    expect(await yozuv()).toEqual([]);
    await post('/trial', { kind: 'sun', areaHa: 1 }, c);
    expect(await yozuv()).toEqual([]);
    await post('/trial', { kind: 'sun', areaHa: 1, hudud: SHAYX }, c);
    await post('/ctx/area', { areaHa: 2000, ref: 'p_a:doira', hudud: SHAYX }, c);
    expect((await yozuv()).map((r) => [r.nima, r.tanga])).toEqual([['ctx', 2], ['sun', 4]]);
  });

  it('hudud yozilmay qolsa ham toʻlov va yuklash ishlaydi', async () => {
    const c = await boy('ali@mail.uz');
    await db.query('DROP TABLE hudud_oy');
    const r = await post('/export/ticket', { items: ['mr.dxf'], areaHa: 1, stateHash: h16('d'), hudud: SHAYX }, c);
    expect(r.statusCode).toBe(200); expect(r.json().ticket).toBeTruthy();
  });

  it('panel faqat egasiga ochiladi', async () => {
    expect((await panel()).statusCode).toBe(401);
    expect((await panel(await login('ali@mail.uz'))).statusCode).toBe(403);
    const r = await panel(await login('boss@archemistry.uz'));
    expect(r.statusCode).toBe(200); expect(r.headers['cache-control']).toBe('no-store');
  });

  it('panel: hududlar va umumiy hisob (joyi nomaʼlum sarf ham jamida); qaytarilgan render va toʻlov qaytarish sarf emas', async () => {
    const c = await boy('ali@mail.uz');
    await post('/export/ticket', { items: ['mr.dxf'], areaHa: 1, stateHash: h16('a'), hudud: SHAYX }, c);
    const { rows: [u] } = await db.query(`SELECT id FROM users WHERE email = 'ali@mail.uz'`);
    await db.query(`INSERT INTO ledger (user_id, delta, reason, ref, created_at) VALUES
      ($1, -3, 'render', 'render:1', '2026-11-05'), ($1, -5, 'render', 'render:2', '2026-11-06'), ($1, 5, 'render_refund', 'render:2', '2026-11-06'),
      ($1, -4, 'trial', 'sun@2026-W45@x', '2026-11-07'), ($1, -10, 'refund', 'order:9', '2026-11-08')`, [u.id]);
    const j = (await panel(await login('boss@archemistry.uz'))).json();
    expect(j.hudud).toEqual(expect.arrayContaining([{ oy: '2027-01', h: SHAYX, tur: 'tanga', nima: 'mr.dxf', soni: 1, tanga: 12 }]));
    const nov = j.jami.filter((r) => r.oy === '2026-11').map((r) => [r.tur, r.nima, r.soni, r.tanga]);
    expect(nov).toEqual(expect.arrayContaining([['tanga', 'render', 1, 3], ['tanga', 'sun', 1, 4]]));
    expect(nov).toHaveLength(2);
    expect(JSON.stringify(j)).not.toMatch(/ali@|user/);
  });
});
