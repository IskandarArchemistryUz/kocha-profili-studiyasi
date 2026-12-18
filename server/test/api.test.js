import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { fromPglite, fromPool, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';
import { normalizeTarget } from '../src/auth.js';
import { priceOf, areaK, projectCap, PACKS } from '../src/prices.js';
import { weekKey } from '../src/wallet.js';

let db, app, sent, clock;
const H = 'a'.repeat(40);

beforeEach(async () => {
  // CI da haqiqiy PostgreSQL (TEST_DATABASE_URL) — qulflar (FOR UPDATE) haqiqatan tekshiriladi; aks holda PGlite
  if (process.env.TEST_DATABASE_URL) {
    db = fromPool(new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 5 }));
    await db.query('DROP TABLE IF EXISTS project_pass, private_features, private_layers, project_spend, multicard_tx, kv, click_tx, payme_tx, orders, trials, exports, ledger, sessions, otp, users CASCADE');
  } else db = fromPglite(new PGlite());
  await migrate(db);
  sent = [];
  clock = new Date('2026-10-21T10:00:00Z'); // chorshanba
  app = await buildApp({
    db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false,
    send: async (t, code) => { sent.push({ ...t, code }); }, origins: ['https://archemistry.uz'],
    owners: [' Boss@Mail.uz '], now: () => clock,
  });
});
afterEach(async () => { await app.close(); await db.close(); });

const post = (url, body, cookie) => app.inject({ method: 'POST', url, payload: body, headers: cookie ? { cookie } : {} });
const get = (url, cookie) => app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });
async function login(target = 'ali@mail.uz') {
  await post('/auth/code', { target });
  const r = await post('/auth/verify', { target, code: sent.at(-1).code });
  expect(r.statusCode).toBe(200);
  const c = r.cookies.find((x) => x.name === COOKIE);
  return `${COOKIE}=${c.value}`;
}
const tick = (sec) => { clock = new Date(clock.getTime() + sec * 1000); };

describe('narx', () => {
  it('koeffitsiyent k = max(1, √(ga/3)), 0,1 gacha', () => {
    expect([areaK(2), areaK(3), areaK(12), areaK(27), areaK(48), areaK(15)]).toEqual([1, 1, 2, 3, 4, 2.2]);
  });
  it('«Qoʻmitaga topshirish» (albom + DXF + TIK + hisobot = 43) × k', () => {
    const kom = ['mr.album', 'mr.dxf', 'mr.tik', 'mr.norm'];
    expect([priceOf(kom, 3).coins, priceOf(kom, 10).coins, priceOf(kom, 30).coins, priceOf(kom, 80).coins]).toEqual([43, 77, 138, 224]);
  });
  it('koeffitsiyent faqat MR amallarga; takror bir marta', () => {
    expect(priceOf(['chz.album', 'mr.png', 'mr.png'], 80).coins).toBe(88);
    // E3 (11.11): Joyshunos PNG 4K — 2, toʻliq pasport — 15; mikro toʻplam 5 tanga ≈ 21 000 soʻm
    expect(priceOf(['joy.png'], 80).coins).toBe(2);
    expect(priceOf(['joy.passport.all'], 0).coins).toBe(15);
    expect(priceOf(['joy.video'], 80).coins).toBe(5);
    expect(PACKS.find(p => p.id === 'p5')).toMatchObject({ coins: 5, uzs: 29000 });
    expect(priceOf(['ks.dxf', 'joy.passport'], 80).coins).toBe(10);
    expect([priceOf(['mr.site'], 4).coins, priceOf(['mr.site'], 30).coins, priceOf(['mr.site'], 80).coins]).toEqual([12, 32, 52]);
  });
  it('loyiha shifti maydon boʻyicha', () => {
    expect([projectCap(2), projectCap(10), projectCap(25), projectCap(60), projectCap(150), projectCap(400)]).toEqual([195, 245, 345, 495, 745, 1000]);
  });
  it('nomaʼlum fayl — xato', () => { expect(() => priceOf(['x'])).toThrow(); });
});

describe('kirish', () => {
  it('raqam va pochtani bir xil koʻrinishga keltiradi', () => {
    expect(normalizeTarget('90 123-45-67').value).toBe('+998901234567');
    expect(normalizeTarget('+998 (90) 123 45 67').value).toBe('+998901234567');
    expect(normalizeTarget(' Ali@Mail.UZ ').value).toBe('ali@mail.uz');
    expect(() => normalizeTarget('12345')).toThrow();
  });
  it('kod → sessiya → /me; chiqish', async () => {
    const c = await login();
    const me = (await get('/me', c)).json();
    expect(me).toMatchObject({ email: 'ali@mail.uz', balance: 0, trialsLeft: 3, owner: false });
    await post('/auth/logout', {}, c);
    expect((await get('/me', c)).statusCode).toBe(401);
  });
  it('egasi pochtasi (OWNER_EMAILS) — /me da owner: true; telefon bilan kirgan — egasi emas', async () => {
    expect((await get('/me', await login('boss@mail.uz'))).json().owner).toBe(true);
    expect((await get('/me', await login('+998901234567'))).json().owner).toBe(false);
  });
  it('notoʻgʻri kod 5 martadan keyin bloklanadi', async () => {
    await post('/auth/code', { target: '+998901234567' });
    const good = sent.at(-1).code, bad = good === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) expect((await post('/auth/verify', { target: '+998901234567', code: bad })).statusCode).toBe(400);
    const r = await post('/auth/verify', { target: '+998901234567', code: good });
    expect(r.json().error).toBe('attempts');
  });
  it('eskirgan kod va qayta soʻrash oraligʻi', async () => {
    await post('/auth/code', { target: 'b@b.uz' });
    expect((await post('/auth/code', { target: 'b@b.uz' })).statusCode).toBe(429);
    tick(11 * 60);
    expect((await post('/auth/verify', { target: 'b@b.uz', code: sent.at(-1).code })).json().error).toBe('expired');
  });
  it('kod bazada ochiq saqlanmaydi', async () => {
    await post('/auth/code', { target: 'c@c.uz' });
    const { rows } = await db.query('SELECT code_hash FROM otp');
    expect(rows[0].code_hash).not.toContain(sent.at(-1).code);
    expect(rows[0].code_hash).toHaveLength(64);
  });
});

describe('hamyon va eksport', () => {
  it('tanga yetmasa 402, yetsa yechiladi; shu holatni qayta yuklash bepul', async () => {
    const c = await login();
    const body = { items: ['mr.album', 'mr.dxf', 'mr.tik', 'mr.norm'], areaHa: 30, stateHash: H };
    const r0 = await post('/export/ticket', body, c);
    expect(r0.statusCode).toBe(402);
    expect(r0.json()).toMatchObject({ error: 'insufficient', need: 138, balance: 0 });
    const uid = (await get('/me', c)).json().id;
    await app.wallet.credit(uid, 150, 'gift', 't1');
    const r1 = (await post('/export/ticket', body, c)).json();
    expect(r1).toMatchObject({ price: 138, charged: 138, balance: 12, repeat: false });
    const r2 = (await post('/export/ticket', { ...body, items: [...body.items].reverse() }, c)).json();
    expect(r2).toMatchObject({ charged: 0, balance: 12, repeat: true });
    const v = (await post('/export/verify', { ticket: r2.ticket })).json();
    expect(v).toMatchObject({ valid: true, stateHash: H });
  });
  it('soxta yoki eskirgan ruxsatnoma oʻtmaydi', async () => {
    const c = await login();
    const uid = (await get('/me', c)).json().id;
    await app.wallet.credit(uid, 5, 'gift', 't1');
    const { ticket } = (await post('/export/ticket', { items: ['mr.png'], stateHash: H }, c)).json();
    const [b] = ticket.split('.');
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(b, 'base64url')), i: ['mr.ifc'] })).toString('base64url') + '.' + ticket.split('.')[1];
    expect((await post('/export/verify', { ticket: forged })).json().valid).toBe(false);
    tick(16 * 60);
    expect((await post('/export/verify', { ticket })).json().valid).toBe(false);
  });
  it('bir vaqtdagi soʻrovlar balansni minusga tushirmaydi', async () => {
    const c = await login();
    const uid = (await get('/me', c)).json().id;
    await app.wallet.credit(uid, 15, 'gift', 't1');
    const rs = await Promise.all([1, 2, 3].map((i) => post('/export/ticket', { items: ['chz.album'], stateHash: String(i).repeat(16) }, c)));
    expect(rs.filter((r) => r.statusCode === 200)).toHaveLength(1);
    expect((await get('/me', c)).json().balance).toBe(0);
  });
  it('takroriy kirim (bir xil toʻlov xabari) bir marta yoziladi', async () => {
    const c = await login();
    const uid = (await get('/me', c)).json().id;
    expect((await app.wallet.credit(uid, 30, 'payme', 'tx-1')).applied).toBe(true);
    expect((await app.wallet.credit(uid, 30, 'payme', 'tx-1')).applied).toBe(false);
    expect((await get('/me', c)).json().balance).toBe(30);
  });
  it('kirishsiz ruxsatnoma berilmaydi', async () => {
    expect((await post('/export/ticket', { items: ['mr.png'], stateHash: H })).statusCode).toBe(401);
  });
});

describe('atrof hududi (09.12)', () => {
  it('narx: 400 ga gacha bepul, keyin har boshlangan 900 ga +1; bir hudud bir marta; shift', async () => {
    const c = await login();
    const uid = (await get('/me', c)).json().id;
    expect((await post('/ctx/area', { areaHa: 266, ref: 'p_a:1' }, c)).json()).toMatchObject({ free: true, charged: 0 });
    expect((await post('/ctx/area', { areaHa: 1600, ref: 'p_a:2' }, c)).statusCode).toBe(402);   // 2 tanga, balans 0
    await app.wallet.credit(uid, 5, 'gift', 't1');
    expect((await post('/ctx/area', { areaHa: 1600, ref: 'p_a:2', project: 'p_a' }, c)).json()).toMatchObject({ charged: 2, price: 2, balance: 3 });
    expect((await post('/ctx/area', { areaHa: 1600, ref: 'p_a:2', project: 'p_a' }, c)).json()).toMatchObject({ already: true, charged: 0, balance: 3 });
    expect((await post('/ctx/area', { areaHa: 452, ref: 'p_a:3' }, c)).json()).toMatchObject({ charged: 1, balance: 2 });
    expect((await post('/ctx/area', { areaHa: 99999, ref: 'p_a:4' }, c)).statusCode).toBe(400);
    expect((await post('/ctx/area', { areaHa: 900, ref: 'x' }, c)).statusCode).toBe(400);
    expect((await get('/me', c)).json().trialsLeft).toBe(3);   // haftalik sinovga kirmaydi
    expect((await post('/ctx/area', { areaHa: 900, ref: 'p_a:5' })).statusCode).toBe(401);
    expect((await get('/prices')).json().ctxArea).toMatchObject({ freeHa: 400, stepHa: 900 });
  });
});

describe('haftalik sinovlar', () => {
  it('hafta — Toshkent vaqti boʻyicha dushanbadan', () => {
    expect(weekKey(new Date('2026-10-18T18:59:00Z'))).toBe('2026-10-12'); // yakshanba 23:59 Toshkent
    expect(weekKey(new Date('2026-10-18T19:00:00Z'))).toBe('2026-10-19'); // dushanba 00:00 Toshkent
  });
  it('haftasiga 3 tasi bepul, keyingisi narx × k, dushanba yangilanadi', async () => {
    const c = await login();
    const uid = (await get('/me', c)).json().id;
    for (let i = 0; i < 3; i++) expect((await post('/trial', { kind: 'flats' }, c)).json().free).toBe(true);
    expect((await post('/trial', { kind: 'flats' }, c)).statusCode).toBe(402);
    await app.wallet.credit(uid, 20, 'gift', 't1');
    expect((await post('/trial', { kind: 'wind', areaHa: 12 }, c)).json()).toMatchObject({ free: false, charged: 10, balance: 10 });   // 5 × 2
    expect((await post('/trial', { kind: 'view', areaHa: 12 }, c)).json()).toMatchObject({ free: false, charged: 4, balance: 6 });    // koʻrinish: 2 × 2
    clock = new Date('2026-10-26T01:00:00Z');
    expect((await get('/me', c)).json().trialsLeft).toBe(3);
  });
  it('generatsiya: har loyihada 3 tasi bepul, keyin 1 × k', async () => {
    const c = await login();
    const uid = (await get('/me', c)).json().id;
    await app.wallet.credit(uid, 10, 'gift', 't1');
    for (let i = 0; i < 3; i++) expect((await post('/trial', { kind: 'gen', project: 'p_a', areaHa: 12 }, c)).json().free).toBe(true);
    expect((await post('/trial', { kind: 'gen', project: 'p_a', areaHa: 12 }, c)).json()).toMatchObject({ free: false, charged: 2, balance: 8 });
    expect((await post('/trial', { kind: 'gen', project: 'p_b', areaHa: 12 }, c)).json().free).toBe(true);
    expect((await post('/trial', { kind: 'gen' }, c)).statusCode).toBe(400);
  });
  it('loyiha shifti: jami sarf shiftdan oshmaydi, keyin bepul', async () => {
    const c = await login();
    const uid = (await get('/me', c)).json().id;
    await app.wallet.credit(uid, 1000, 'gift', 't1');
    const ex = (h, items) => post('/export/ticket', { items, areaHa: 2, stateHash: h, project: 'p_cap' }, c).then(r => r.json());
    let spent = 0;
    for (let i = 0; i < 12; i++) spent += (await ex(String(i).padStart(2, '0') + 'a'.repeat(30), ['mr.album'])).charged;
    expect(spent).toBe(195);
    const last = await ex('ff' + 'a'.repeat(30), ['mr.ifc']);
    expect(last).toMatchObject({ charged: 0, capped: true, balance: 805 });
    expect((await post('/project/info', { project: 'p_cap', areaHa: 2 }, c)).json()).toMatchObject({ spent: 195, cap: 195, k: 1, genFree: 3 });
  });
});

describe('roʻyxatdan oʻtish sovgʻasi', () => {
  it('yangi hisobga bir marta beriladi, qayta kirishda yoʻq; sotuv emas', async () => {
    await app.close();
    app = await buildApp({
      db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, signupBonus: 15,
      send: async (t, code) => { sent.push({ ...t, code }); }, origins: ['https://archemistry.uz'], now: () => clock,
    });
    await post('/auth/code', { target: 'yangi@mail.uz' });
    const r = await post('/auth/verify', { target: 'yangi@mail.uz', code: sent.at(-1).code });
    expect(r.json()).toMatchObject({ ok: true, isNew: true, bonus: 15 });
    const c = `${COOKIE}=${r.cookies.find((x) => x.name === COOKIE).value}`;
    expect((await get('/me', c)).json().balance).toBe(15);
    tick(120);
    await post('/auth/code', { target: 'yangi@mail.uz' });
    const r2 = await post('/auth/verify', { target: 'yangi@mail.uz', code: sent.at(-1).code });
    expect(r2.json()).toMatchObject({ isNew: false, bonus: 0 });
    expect((await get('/me', c)).json().balance).toBe(15);
    const { rows } = await db.query(`SELECT reason, delta FROM ledger`);
    expect(rows).toEqual([{ reason: 'signup', delta: 15 }]);
    expect((await get('/prices')).json().signupBonus).toBe(15);
    expect((await get('/prices')).json().variantFree).toBe(20);   // 18.11: «Boshqa variant» bepul chegarasi
  });
});

describe('sovgʻa xabarnomalari', () => {
  it('orqaga sovgʻa: hammaga bir marta (egasidan tashqari), /me da xabar, koʻrilgach yoʻqoladi', async () => {
    await app.close();
    app = await buildApp({
      db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, signupBonus: 15,
      send: async (t, code) => { sent.push({ ...t, code }); }, origins: ['https://archemistry.uz'],
      owners: [' Boss@Mail.uz '], now: () => clock,
    });
    // «eski» hisoblar — sovgʻasiz (bevosita bazaga)
    await db.query(`INSERT INTO users (email) VALUES ('eski1@mail.uz'), ('eski2@mail.uz'), ('boss@mail.uz')`);
    const boss = await login('boss@mail.uz');
    expect((await post('/owner/gift-signup', {}, await login('eski1@mail.uz'))).statusCode).toBe(403);
    const r = await post('/owner/gift-signup', {}, boss);
    expect(r.json()).toEqual({ credited: 2, coins: 15 });
    expect((await post('/owner/gift-signup', {}, boss)).json()).toEqual({ credited: 0, coins: 15 });   // qayta — yoʻq

    const c = await login('eski2@mail.uz');
    const me = (await get('/me', c)).json();
    expect(me.balance).toBe(15);
    expect(me.notices).toHaveLength(1);
    expect(me.notices[0]).toMatchObject({ coins: 15, kind: 'signup' });
    expect(JSON.stringify(me.notices)).not.toMatch(/orqaga|by /);   // izoh yuborilmaydi
    expect((await post('/me/notices/seen', { upTo: me.notices[0].id }, c)).json()).toEqual({ ok: true });
    expect((await get('/me', c)).json().notices).toEqual([]);
    expect((await get('/me', boss)).json().balance).toBe(0);
  });

  it('sinov kirishi (promo) ham xabar boʻladi; begona id koʻrilgan deb belgilanmaydi', async () => {
    const boss = await login('boss@mail.uz');
    const a = await login('ali@mail.uz');
    await post('/owner/grant', { email: 'ali@mail.uz', coins: 100, note: 'test', key: 'k-12345678' }, boss);
    const n = (await get('/me', a)).json().notices;
    expect(n).toMatchObject([{ coins: 100, kind: 'promo' }]);
    // boshqa hisobning katta id si bilan — oʻz yozuvlarigacha siljiydi, xolos
    await post('/me/notices/seen', { upTo: 999999 }, await login('vali@mail.uz'));
    expect((await get('/me', a)).json().notices).toHaveLength(1);
    expect((await post('/me/notices/seen', { upTo: 'x' }, a)).json()).toEqual({ ok: false });
  });
});

describe('Loyiha paketi — hisob-faktura (18.12)', () => {
  it('egasi pochta va loyiha boʻyicha paket yozadi; foydalanuvchida loyiha ochiq', async () => {
    const c = await login();
    const b = await login('boss@mail.uz');
    expect((await post('/owner/pass', { email: 'yoq@mail.uz', project: 'p_inv' }, b)).statusCode).toBe(404);
    const r = (await post('/owner/pass', { email: 'ali@mail.uz', project: 'p_inv', areaHa: 5 }, b)).json();
    expect(r).toMatchObject({ tier: 'm', amount: 1740000, founder: true });
    expect((await post('/project/info', { project: 'p_inv' }, c)).json().pass).toMatchObject({ tier: 'm', covers: true });
    expect((await post('/export/ticket', { items: ['mr.album'], areaHa: 5, stateHash: H, project: 'p_inv' }, c)).json()).toMatchObject({ charged: 0, pass: 'pass' });
    expect((await get('/me', c)).json().balance).toBe(30);
  });
});

describe('toʻlov teshiklari (17.12)', () => {
  const credit = async (c, n, ref) => app.wallet.credit((await get('/me', c)).json().id, n, 'gift', ref);
  it('egasi — server hisobidan bepul (ruxsatnoma, ogʻir hisob, atrof); oddiy foydalanuvchi — pullik', async () => {
    const b = await login('boss@mail.uz');
    const t = (await post('/export/ticket', { items: ['mr.album'], areaHa: 30, stateHash: H }, b)).json();
    expect(t).toMatchObject({ charged: 0, owner: true });
    expect((await post('/export/verify', { ticket: t.ticket })).json().valid).toBe(true);
    for (let i = 0; i < 5; i++) expect((await post('/trial', { kind: 'wind', areaHa: 30 }, b)).json()).toMatchObject({ free: true, charged: 0 });
    expect((await post('/ctx/area', { areaHa: 5000, ref: 'p_o:1' }, b)).json()).toMatchObject({ free: true, charged: 0 });
    const c = await login();
    expect((await post('/export/ticket', { items: ['mr.album'], stateHash: H }, c)).statusCode).toBe(402);
  });
  it('loyiha maydoni kamaymaydi: keyin 0 yuborsa ham narx va shift eng katta maydondan', async () => {
    const c = await login(); await credit(c, 500, 'g1');
    expect((await post('/export/ticket', { items: ['mr.dxf'], areaHa: 27, stateHash: 'b'.repeat(16), project: 'p_m' }, c)).json()).toMatchObject({ k: 3, charged: 36 });
    expect((await post('/export/ticket', { items: ['mr.dxf'], areaHa: 0, stateHash: 'c'.repeat(16), project: 'p_m' }, c)).json()).toMatchObject({ k: 3, charged: 36 });
    expect((await post('/trial', { kind: 'gen', project: 'p_m', areaHa: 0 }, c)).json().price).toBe(3);
    expect((await post('/project/info', { project: 'p_m', areaHa: 0 }, c)).json()).toMatchObject({ k: 3, cap: 495 });
  });
  it('bepul generatsiya: loyihada 3, hammasi boʻlib haftasiga 9 — yangi loyiha raqami bilan cheksiz emas', async () => {
    const c = await login();
    for (let p = 0; p < 3; p++) for (let i = 0; i < 3; i++) expect((await post('/trial', { kind: 'gen', project: `p_g${p}` }, c)).json().free).toBe(true);
    expect((await post('/trial', { kind: 'gen', project: 'p_g9' }, c)).statusCode).toBe(402);
    expect((await post('/project/info', { project: 'p_g9' }, c)).json().genFree).toBe(0);
    tick(7 * 86400);
    expect((await post('/trial', { kind: 'gen', project: 'p_g9' }, c)).json().free).toBe(true);
  });
  it('atrof hududi: shu ref bilan kattaroq hudud — faqat farq yechiladi, bepul emas', async () => {
    const c = await login(); await credit(c, 30, 'g2');
    expect((await post('/ctx/area', { areaHa: 1000, ref: 'p_c:1' }, c)).json()).toMatchObject({ charged: 1, balance: 29 });
    expect((await post('/ctx/area', { areaHa: 1000, ref: 'p_c:1' }, c)).json()).toMatchObject({ already: true, charged: 0 });
    expect((await post('/ctx/area', { areaHa: 14000, ref: 'p_c:1' }, c)).json()).toMatchObject({ charged: 15, price: 16, balance: 14 });
    expect((await post('/ctx/area', { areaHa: 14000, ref: 'p_c:1' }, c)).json()).toMatchObject({ already: true, charged: 0, balance: 14 });
  });
  it('katta uchastka: kattalashtirsa farq yechiladi, ochilgan maydon serverda', async () => {
    const c = await login(); await credit(c, 100, 'g3');
    const site = (ha, h) => post('/export/ticket', { items: ['mr.site'], areaHa: ha, stateHash: h, project: 'p_s' }, c).then(r => r.json());
    expect(await site(3, 'd'.repeat(16))).toMatchObject({ charged: 10, siteHa: 3 });
    expect(await site(3, 'd'.repeat(16))).toMatchObject({ charged: 0, repeat: true });
    expect(await site(27, 'd'.repeat(16))).toMatchObject({ price: 30, charged: 20, siteHa: 27 });   // k 3: 30 − 10
    expect((await post('/project/info', { project: 'p_s' }, c)).json().siteHa).toBe(27);
    // loyiha raqamisiz (eski mijoz): bir xil xesh bilan kattaroq maydon — ham farq
    expect((await post('/export/ticket', { items: ['mr.site'], areaHa: 3, stateHash: 'e'.repeat(16) }, c)).json()).toMatchObject({ charged: 10 });
    expect((await post('/export/ticket', { items: ['mr.site'], areaHa: 12, stateHash: 'e'.repeat(16) }, c)).json()).toMatchObject({ price: 20, charged: 10 });
  });
  it('soʻrovlar chegarasi: daqiqasiga 60 tadan koʻp ruxsatnoma — 429', async () => {
    const c = await login(); await credit(c, 1000, 'g4');
    let last;
    for (let i = 0; i < 61; i++) last = await post('/export/ticket', { items: ['mr.png'], stateHash: H }, c);
    expect(last.statusCode).toBe(429);
  });
});

describe('xavfsizlik auditi (18.12)', () => {
  it('C44: mijoz yozgan X-Forwarded-For IP chegarasini chetlab oʻtmaydi (nginx qoʻshgan oxirgi manzil olinadi)', async () => {
    const codes = [];
    for (let i = 1; i <= 6; i++) {
      // nginx $proxy_add_x_forwarded_for: mijozning soxta qiymati + nginx koʻrgan haqiqiy manzil
      const r = await app.inject({ method: 'POST', url: '/auth/code', payload: { target: `u${i}@mail.uz` }, headers: { 'x-forwarded-for': `10.0.0.${i}, 203.0.113.7` } });
      codes.push(r.statusCode);
    }
    expect(codes.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(codes[5]).toBe(429);
  });

  it('C21: ref dagi «_» LIKE da istalgan belgi boʻlib, boshqa hudud toʻlovini «toʻlangan» qilmaydi', async () => {
    const c = await login();
    const uid = (await get('/me', c)).json().id;
    await app.wallet.credit(uid, 10, 'gift', 't1');
    expect((await post('/ctx/area', { areaHa: 1600, ref: 'p_a:2', project: 'p_a' }, c)).json()).toMatchObject({ charged: 2, balance: 8 });
    // shu hudud kattalashdi — farq «ctx@p_a:2#3» yozuvi bilan yechiladi
    expect((await post('/ctx/area', { areaHa: 2500, ref: 'p_a:2', project: 'p_a' }, c)).json()).toMatchObject({ charged: 1, price: 3, balance: 7 });
    // «p_a_2» — «p_a:2» dan bitta belgiga farq qiladi; avval LIKE 'ctx@p_a_2#%' oldingi farq toʻloviga mos kelib, narx kamayardi
    expect((await post('/ctx/area', { areaHa: 2500, ref: 'p_a_2', project: 'p_a' }, c)).json()).toMatchObject({ charged: 3, price: 3, balance: 4 });
  });
});
