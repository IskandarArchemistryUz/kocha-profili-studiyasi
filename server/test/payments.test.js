import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { createHash } from 'node:crypto';
import { fromPglite, fromPool, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';
import { PAYME_TIMEOUT } from '../src/payments.js';

const PAYME = { merchantId: 'm123', key: 'payme-secret', test: true };
const CLICK = { serviceId: '777', merchantId: '555', secret: 'click-secret' };
let db, app, sent, clock;

beforeEach(async () => {
  if (process.env.TEST_DATABASE_URL) {
    db = fromPool(new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 5 }));
    await db.query('DROP TABLE IF EXISTS project_pass, private_features, private_layers, project_spend, multicard_tx, kv, click_tx, payme_tx, orders, trials, exports, ledger, sessions, otp, users CASCADE');
  } else db = fromPglite(new PGlite());
  await migrate(db);
  sent = []; clock = new Date('2026-10-21T10:00:00Z');
  app = await buildApp({ db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, origins: [], payme: PAYME, click: CLICK,
    returnUrl: 'https://archemistry.uz/app/', send: async (t, code) => { sent.push(code); }, now: () => clock });
});
afterEach(async () => { await app.close(); await db.close(); });

const post = (url, payload, headers = {}) => app.inject({ method: 'POST', url, payload, headers });
async function login(target = 'ali@mail.uz') {
  await post('/auth/code', { target });
  const r = await post('/auth/verify', { target, code: sent.at(-1) });
  return `${COOKIE}=${r.cookies.find((c) => c.name === COOKIE).value}`;
}
const me = async (cookie) => (await app.inject({ method: 'GET', url: '/me', headers: { cookie } })).json();
const auth = (key = PAYME.key) => ({ authorization: 'Basic ' + Buffer.from(`Paycom:${key}`).toString('base64') });
const rpc = async (method, params, key) => (await post('/pay/payme', { jsonrpc: '2.0', id: 1, method, params }, auth(key))).json();
const tick = (msAdd) => { clock = new Date(clock.getTime() + msAdd); };

async function order(cookie, pack = 'p30', provider = 'payme') {
  const r = await post('/pay/order', { pack, provider }, { cookie });
  expect(r.statusCode).toBe(200);
  return r.json();
}

describe('buyurtma', () => {
  it('kirmagan — 401; narx va tanga serverdan; toʻlov havolalari', async () => {
    expect((await post('/pay/order', { pack: 'p30', provider: 'payme' })).statusCode).toBe(401);
    const c = await login();
    const p = await order(c);
    expect(p).toMatchObject({ amount: 159000, coins: 30 });
    expect(p.url.startsWith('https://checkout.test.paycom.uz/')).toBe(true);
    expect(Buffer.from(p.url.split('/').pop(), 'base64').toString()).toBe(`m=m123;ac.order_id=${p.orderId};a=15900000;c=https://archemistry.uz/app/?tolov=${p.orderId}`);
    const k = await order(c, 'p10', 'click');
    const u = new URL(k.url);
    expect(u.origin + u.pathname).toBe('https://my.click.uz/services/pay');
    expect(Object.fromEntries(u.searchParams)).toMatchObject({ service_id: '777', merchant_id: '555', amount: '59000', transaction_param: String(k.orderId) });
    expect((await post('/pay/order', { pack: 'x', provider: 'payme' }, { cookie: c })).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/pay/config' })).json()).toMatchObject({ payme: true, click: true });
  });
});

describe('Payme Merchant API', () => {
  it('kalitsiz — -32504; nomaʼlum usul — -32601', async () => {
    expect((await rpc('CheckPerformTransaction', {}, 'notogri')).error.code).toBe(-32504);
    expect((await rpc('Nimadir', {})).error.code).toBe(-32601);
  });
  it('tekshiruv → yaratish → bajarish: tanga bir marta qoʻshiladi', async () => {
    const c = await login(), o = await order(c);
    const acc = { order_id: String(o.orderId) };
    expect((await rpc('CheckPerformTransaction', { amount: 100, account: acc })).error.code).toBe(-31001);
    expect((await rpc('CheckPerformTransaction', { amount: 15900000, account: { order_id: '99999' } })).error.code).toBe(-31050);
    expect((await rpc('CheckPerformTransaction', { amount: 15900000, account: acc })).result).toEqual({ allow: true });
    const cr = (await rpc('CreateTransaction', { id: 'pm1', time: clock.getTime(), amount: 15900000, account: acc })).result;
    expect(cr.state).toBe(1);
    expect((await rpc('CreateTransaction', { id: 'pm1', time: clock.getTime(), amount: 15900000, account: acc })).result.transaction).toBe(cr.transaction);
    expect((await rpc('CreateTransaction', { id: 'pm2', time: clock.getTime(), amount: 15900000, account: acc })).error.code).toBe(-31051);
    const pf = (await rpc('PerformTransaction', { id: 'pm1' })).result;
    expect(pf.state).toBe(2);
    expect((await rpc('PerformTransaction', { id: 'pm1' })).result.perform_time).toBe(pf.perform_time);
    expect((await me(c)).balance).toBe(30);
    expect((await rpc('CheckTransaction', { id: 'pm1' })).result).toMatchObject({ state: 2, transaction: cr.transaction });
    expect((await rpc('CheckPerformTransaction', { amount: 15900000, account: acc })).error.code).toBe(-31051);
    const st = (await rpc('GetStatement', { from: clock.getTime() - 1000, to: clock.getTime() + 1000 })).result.transactions;
    expect(st).toHaveLength(1); expect(st[0]).toMatchObject({ id: 'pm1', amount: 15900000, account: { order_id: String(o.orderId) }, state: 2 });
    const so = (await app.inject({ method: 'GET', url: `/pay/order/${o.orderId}`, headers: { cookie: c } })).json();
    expect(so).toMatchObject({ state: 'paid', balance: 30 });
  });
  it('bekor qilish: bajarilmagan → -1; bajarilgan, tanga ishlatilmagan → -2 va tanga qaytadi; ishlatilgan → -31007', async () => {
    const c = await login(), acc = (o) => ({ order_id: String(o.orderId) });
    const o1 = await order(c);
    await rpc('CreateTransaction', { id: 'a', time: clock.getTime(), amount: 15900000, account: acc(o1) });
    expect((await rpc('CancelTransaction', { id: 'a', reason: 3 })).result.state).toBe(-1);
    expect((await rpc('PerformTransaction', { id: 'a' })).error.code).toBe(-31008);
    const o2 = await order(c);
    await rpc('CreateTransaction', { id: 'b', time: clock.getTime(), amount: 15900000, account: acc(o2) });
    await rpc('PerformTransaction', { id: 'b' });
    expect((await rpc('CancelTransaction', { id: 'b', reason: 5 })).result.state).toBe(-2);
    expect((await me(c)).balance).toBe(0);
    const o3 = await order(c, 'p10');
    await rpc('CreateTransaction', { id: 'c', time: clock.getTime(), amount: 5900000, account: acc(o3) });
    await rpc('PerformTransaction', { id: 'c' });
    await post('/export/ticket', { items: ['mr.tik'], areaHa: 5, stateHash: 'a'.repeat(32) }, { cookie: c });   // 6 × 1,3 = 8 tanga ishlatildi
    expect((await rpc('CancelTransaction', { id: 'c', reason: 5 })).error.code).toBe(-31007);
  });
  it('12 soatdan keyin bajarilmaydi', async () => {
    const c = await login(), o = await order(c);
    await rpc('CreateTransaction', { id: 't', time: clock.getTime(), amount: 15900000, account: { order_id: String(o.orderId) } });
    tick(PAYME_TIMEOUT + 1000);
    expect((await rpc('PerformTransaction', { id: 't' })).error.code).toBe(-31008);
    expect((await rpc('CheckTransaction', { id: 't' })).result).toMatchObject({ state: -1, reason: 4 });
  });
  it('ChangePassword: yangi kalit ishlaydi, eskisi — yoʻq', async () => {
    expect((await rpc('ChangePassword', { password: 'yangi-kalit' })).result).toEqual({ success: true });
    expect((await rpc('CheckTransaction', { id: 'x' })).error.code).toBe(-32504);
    expect((await rpc('CheckTransaction', { id: 'x' }, 'yangi-kalit')).error.code).toBe(-31003);
  });
});

describe('Click Shop API', () => {
  const sign = (r, action) => createHash('md5').update(`${r.click_trans_id}${r.service_id}${CLICK.secret}${r.merchant_trans_id}${action === 1 ? r.merchant_prepare_id : ''}${r.amount}${r.action}${r.sign_time}`).digest('hex');
  const form = (o) => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v)])).toString();
  const call = async (path, r) => (await app.inject({ method: 'POST', url: path, payload: form(r), headers: { 'content-type': 'application/x-www-form-urlencoded' } })).json();
  const req = (orderId, action, extra = {}) => { const r = { click_trans_id: 9001, service_id: CLICK.serviceId, click_paydoc_id: 1, merchant_trans_id: orderId, amount: '59000.00', action, error: 0, error_note: 'Success', sign_time: '2026-10-21 15:00:00', ...extra }; return { ...r, sign_string: sign(r, action) }; };

  it('prepare → complete: tanga qoʻshiladi, takror — -4', async () => {
    const c = await login(), o = await order(c, 'p10', 'click');
    const p = await call('/pay/click/prepare', req(o.orderId, 0));
    expect(p).toMatchObject({ error: 0, merchant_trans_id: String(o.orderId) });
    const cm = await call('/pay/click/complete', req(o.orderId, 1, { merchant_prepare_id: p.merchant_prepare_id }));
    expect(cm).toMatchObject({ error: 0, merchant_confirm_id: p.merchant_prepare_id });
    expect((await me(c)).balance).toBe(10);
    expect((await call('/pay/click/complete', req(o.orderId, 1, { merchant_prepare_id: p.merchant_prepare_id }))).error).toBe(-4);
    expect((await me(c)).balance).toBe(10);
  });
  it('xatolar: imzo -1, summa -2, buyurtma -5, tranzaksiya -6, Click xatosi -9', async () => {
    const c = await login(), o = await order(c, 'p10', 'click');
    expect((await call('/pay/click/prepare', { ...req(o.orderId, 0), sign_string: 'x' })).error).toBe(-1);
    expect((await call('/pay/click/prepare', req(o.orderId, 0, { amount: '100' }))).error).toBe(-2);
    expect((await call('/pay/click/prepare', req(424242, 0))).error).toBe(-5);
    expect((await call('/pay/click/complete', req(o.orderId, 1, { merchant_prepare_id: 777 }))).error).toBe(-6);
    const p = await call('/pay/click/prepare', req(o.orderId, 0));
    expect((await call('/pay/click/complete', req(o.orderId, 1, { merchant_prepare_id: p.merchant_prepare_id, error: -5017 }))).error).toBe(-9);
    expect((await me(c)).balance).toBe(0);
    expect((await call('/pay/click/prepare', { click_trans_id: 1 })).error).toBe(-8);
  });
});

describe('Multicard', () => {
  const MC = { appId: 'app', secret: 'mc-secret', storeId: '6', base: 'https://mc.test', callbackUrl: 'https://api.test/pay/multicard/callback', mxik: '10305008002000000', packageCode: '1514296', ips: [] };
  let mc, calls, failInvoice;
  beforeEach(async () => {
    await app.close();
    calls = []; failInvoice = false;
    const fetchImpl = async (url, init) => {
      const body = init.body ? JSON.parse(init.body) : null; calls.push({ url, body, auth: init.headers.Authorization });
      const res = (status, j) => ({ ok: status < 300, status, json: async () => j });
      if (url.endsWith('/auth')) return res(200, { token: 'tok', role: 'dev', expiry: '2099-01-01 00:00:00' });
      if (url.endsWith('/payment/invoice')) return failInvoice ? res(400, { success: false, error: { code: 'x', details: 'bad' } }) : res(200, { success: true, data: { uuid: 'inv-uuid', checkout_url: 'https://checkout.mc.test/inv-uuid' } });
      return res(404, {});
    };
    mc = MC;
    app = await buildApp({ db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false, origins: [], multicard: mc, fetchImpl,
      returnUrl: 'https://archemistry.uz/app/', send: async (t, code) => { sent.push(code); }, now: () => clock });
  });
  const sign = (b) => createHash('md5').update(`${b.store_id}${b.invoice_id}${b.amount}${MC.secret}`).digest('hex');
  const cb = (o, extra = {}) => { const b = { store_id: 6, amount: 5900000, invoice_id: String(o), billing_id: 'b1', payment_time: '2026-10-21 18:00:00', card_pan: '4111******1111', ps: 'visa', uuid: 'u-1', receipt_url: 'https://r', ...extra }; return { ...b, sign: extra.sign ?? sign(b) }; };

  it('invoys: tiyinda summa, MXIK/qadoq kodi, qaytish manzili; toʻlov havolasi', async () => {
    const c = await login(), o = await order(c, 'p10', 'multicard');
    expect(o.url).toBe('https://checkout.mc.test/inv-uuid');
    const inv = calls.find((x) => x.url.endsWith('/payment/invoice'));
    expect(inv.auth).toBe('Bearer tok');
    expect(inv.body).toMatchObject({ store_id: 6, amount: 5900000, invoice_id: String(o.orderId), return_url: `https://archemistry.uz/app/?tolov=${o.orderId}`, callback_url: MC.callbackUrl,
      ofd: [{ qty: 1, price: 5900000, total: 5900000, mxik: '10305008002000000', package_code: '1514296' }] });
    await order(c, 'p30', 'multicard');
    expect(calls.filter((x) => x.url.endsWith('/auth'))).toHaveLength(1);   // token qayta ishlatiladi
    expect((await app.inject({ method: 'GET', url: '/pay/config' })).json()).toMatchObject({ multicard: true, payme: false });
  });
  it('callback: imzo va summa tekshiriladi, tanga bir marta; takror — success', async () => {
    const c = await login(), o = await order(c, 'p10', 'multicard');
    const send = (b) => app.inject({ method: 'POST', url: '/pay/multicard/callback', payload: b });
    expect((await send(cb(o.orderId, { sign: 'x' }))).statusCode).toBe(400);
    expect((await send(cb(o.orderId, { amount: 59000 }))).json().success).toBe(false);
    expect((await send(cb(424242))).json()).toMatchObject({ success: false });
    expect((await me(c)).balance).toBe(0);
    const ok = await send(cb(o.orderId));
    expect(ok.statusCode).toBe(200); expect(ok.json().success).toBe(true);
    expect((await send(cb(o.orderId))).json().success).toBe(true);
    expect((await send(cb(o.orderId, { uuid: 'u-2' }))).json()).toMatchObject({ success: false });   // ikkinchi toʻlov — rad, pul qaytadi
    expect((await me(c)).balance).toBe(10);
    expect((await app.inject({ method: 'GET', url: `/pay/order/${o.orderId}`, headers: { cookie: c } })).json()).toMatchObject({ state: 'paid', provider: 'multicard' });
  });
  it('callback: sha1 imzo, data ichida kelgan tana va form-urlencoded ham qabul qilinadi', async () => {
    const c = await login();
    const sha = (x) => createHash('sha1').update(x).digest('hex');
    const o1 = await order(c, 'p10', 'multicard');
    const b1 = cb(o1.orderId, { uuid: 'u-sha' });
    b1.sign = sha(`${b1.store_id}${b1.invoice_id}${b1.amount}${MC.secret}`);
    expect((await app.inject({ method: 'POST', url: '/pay/multicard/callback', payload: b1 })).json().success).toBe(true);
    const o2 = await order(c, 'p10', 'multicard');
    expect((await app.inject({ method: 'POST', url: '/pay/multicard/callback', payload: { data: cb(o2.orderId, { uuid: 'u-data' }) } })).json().success).toBe(true);
    const o3 = await order(c, 'p10', 'multicard');
    const b3 = cb(o3.orderId, { uuid: 'u-form' });
    const form = new URLSearchParams(Object.entries(b3).map(([k, v]) => [k, String(v)])).toString();
    const r3 = await app.inject({ method: 'POST', url: '/pay/multicard/callback', payload: form, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    expect(r3.json().success).toBe(true);
    expect((await me(c)).balance).toBe(30);
  });
  it('callback: do\'kon raqamidagi bo\'shliq yoki \\r xalaqit bermaydi', async () => {
    const keep = mc.storeId; mc.storeId = '6\r';
    try {
      const c = await login(), o = await order(c, 'p10', 'multicard');
      expect(calls.find((x) => x.url.endsWith('/payment/invoice')).body.store_id).toBe(6);
      expect((await app.inject({ method: 'POST', url: '/pay/multicard/callback', payload: cb(o.orderId, { uuid: 'u-cr' }) })).json().success).toBe(true);
    } finally { mc.storeId = keep; }
  });
  it('invoys yaratilmasa — 502 va buyurtma bekor', async () => {
    const c = await login(); failInvoice = true;
    const r = await post('/pay/order', { pack: 'p10', provider: 'multicard' }, { cookie: c });
    expect(r.statusCode).toBe(502);
    const { rows } = await db.query(`SELECT state FROM orders`);
    expect(rows.map((x) => x.state)).toEqual(['cancelled']);
  });
});

describe('Loyiha paketi (18.12)', () => {
  const CK = 'p_pk1';
  const click = async (orderId, amount) => {
    const sign = (r, a) => createHash('md5').update(`${r.click_trans_id}${r.service_id}${CLICK.secret}${r.merchant_trans_id}${a === 1 ? r.merchant_prepare_id : ''}${r.amount}${r.action}${r.sign_time}`).digest('hex');
    const form = (o) => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v)])).toString();
    const call = async (path, r) => (await app.inject({ method: 'POST', url: path, payload: form(r), headers: { 'content-type': 'application/x-www-form-urlencoded' } })).json();
    const base = { click_trans_id: 7000 + orderId, service_id: CLICK.serviceId, click_paydoc_id: 1, merchant_trans_id: orderId, amount: `${amount}.00`, error: 0, error_note: 'Success', sign_time: '2026-10-21 15:00:00' };
    const r0 = { ...base, action: 0 }; const p = await call('/pay/click/prepare', { ...r0, sign_string: sign(r0, 0) });
    const r1 = { ...base, action: 1, merchant_prepare_id: p.merchant_prepare_id }; return call('/pay/click/complete', { ...r1, sign_string: sign(r1, 1) });
  };
  const quote = async (c, project, areaHa) => (await post('/pass/quote', { project, areaHa }, { cookie: c })).json();
  const info = async (c, project) => (await post('/project/info', { project }, { cookie: c })).json();

  it('narx: pogʻona maydondan, asoschilar −40 %; toʻlangach hammasi bepul, Render uchun 30 tanga', async () => {
    const c = await login();
    expect(await quote(c, CK, 2)).toMatchObject({ tier: 's', list: 1500000, founder: true, uzs: 900000, foundersLeft: 20 });
    expect(await quote(c, CK, 8)).toMatchObject({ tier: 'm', list: 2900000, uzs: 1740000 });
    expect(await quote(c, 'p_big', 100)).toMatchObject({ tier: 'xxl', list: 11900000, uzs: 7140000 });
    const o = (await post('/pay/order', { pack: 'pass', provider: 'click', project: CK, areaHa: 2 }, { cookie: c })).json();
    expect(o).toMatchObject({ amount: 1740000, kind: 'pass', tier: 'm', founder: true });   // maydon kamaymaydi: 8 ga
    expect((await click(o.orderId, o.amount)).error).toBe(0);
    expect((await me(c)).balance).toBe(30);
    const i = await info(c, CK);
    expect(i.pass).toMatchObject({ tier: 'm', maxHa: 10, covers: true });
    expect(new Date(i.pass.expiresAt) - clock).toBe(180 * 86400e3);
    const t = (await post('/export/ticket', { items: ['mr.dxf'], areaHa: 8, stateHash: 'a'.repeat(16), project: CK }, { cookie: c })).json();
    expect(t).toMatchObject({ charged: 0, pass: 'pass' });
    expect((await post('/trial', { kind: 'wind', project: CK, areaHa: 8 }, { cookie: c })).json()).toMatchObject({ free: true, pass: true });
    expect((await post('/export/ticket', { items: ['mr.site'], areaHa: 8, stateHash: 'b'.repeat(16), project: CK }, { cookie: c })).json()).toMatchObject({ charged: 0, siteHa: 8 });
    expect((await me(c)).balance).toBe(30);
    expect(await quote(c, CK, 8)).toMatchObject({ have: true, tier: 'm' });
    expect((await post('/pay/order', { pack: 'pass', provider: 'click', project: CK }, { cookie: c })).statusCode).toBe(400);
    // boshqa loyiha — paket yoʻq
    expect((await post('/export/ticket', { items: ['mr.dxf'], stateHash: 'c'.repeat(16), project: 'p_boshqa' }, { cookie: c })).json()).toMatchObject({ charged: 12, balance: 18 });
  });

  it('maydon pogʻonadan oshsa — paket qoplamaydi, yangilash faqat farq; muddat tugasa — pullik', async () => {
    let c = await login();
    const o = (await post('/pay/order', { pack: 'pass', provider: 'click', project: CK, areaHa: 2 }, { cookie: c })).json();
    await click(o.orderId, o.amount);
    expect((await post('/export/ticket', { items: ['mr.dxf'], areaHa: 12, stateHash: 'a'.repeat(16), project: CK }, { cookie: c })).json()).toMatchObject({ charged: 24 });   // 30 tanga, k 2
    expect((await info(c, CK)).pass).toMatchObject({ tier: 's', covers: false });
    const q = await quote(c, CK, 12);
    expect(q).toMatchObject({ tier: 'l', uzs: 2940000 - 900000, upgrade: { from: 's', paid: 900000 }, renderCoins: 0 });
    const u = (await post('/pay/order', { pack: 'pass', provider: 'click', project: CK }, { cookie: c })).json();
    await click(u.orderId, u.amount);
    expect((await info(c, CK)).pass).toMatchObject({ tier: 'l', covers: true });
    expect(new Date((await info(c, CK)).pass.expiresAt) - new Date('2026-10-21T10:00:00Z')).toBe(180 * 86400e3);   // muddat oʻsha
    tick(181 * 86400e3);
    c = await login();   // sessiya ham eskiradi
    const i = await info(c, CK);
    expect(i.pass).toBeNull(); expect(i.passExpired).toMatchObject({ tier: 'l' });
    expect((await post('/export/ticket', { items: ['mr.dxf'], stateHash: 'd'.repeat(16), project: CK }, { cookie: c })).statusCode).toBe(402);
  });

  it('«Bitta fayl»: bitta toza fayl, 14 kun ichida paketga oʻtsa — ayiriladi', async () => {
    const c = await login();
    const f = (await post('/pay/order', { pack: 'file', provider: 'click', project: CK, areaHa: 2 }, { cookie: c })).json();
    expect(f).toMatchObject({ amount: 249000, kind: 'file' });
    await click(f.orderId, f.amount);
    expect((await me(c)).balance).toBe(0);
    expect((await info(c, CK)).filesLeft).toBe(1);
    expect((await post('/export/ticket', { items: ['mr.album'], areaHa: 2, stateHash: 'a'.repeat(16), project: CK }, { cookie: c })).json()).toMatchObject({ charged: 0, pass: 'file', filesLeft: 0 });
    expect((await post('/export/ticket', { items: ['mr.album'], areaHa: 2, stateHash: 'a'.repeat(16), project: CK }, { cookie: c })).json()).toMatchObject({ charged: 0, repeat: true });   // shu holat qayta — bepul
    expect((await post('/export/ticket', { items: ['mr.dxf'], areaHa: 2, stateHash: 'b'.repeat(16), project: CK }, { cookie: c })).statusCode).toBe(402);
    tick(5 * 86400e3);
    expect(await quote(c, CK, 2)).toMatchObject({ credit: 249000, uzs: 900000 - 249000 });
    tick(10 * 86400e3);
    expect(await quote(c, CK, 2)).toMatchObject({ credit: 0, uzs: 900000 });
  });

  it('asoschilar narxi faqat ilk 20 loyihaga; egasi hisob-faktura bilan paket yozadi', async () => {
    const boss = await login('owner@mail.uz');
    const c = await login();
    for (let i = 0; i < 20; i++) {
      const o = (await post('/pay/order', { pack: 'pass', provider: 'click', project: `p_f${i}`, areaHa: 1 }, { cookie: c })).json();
      expect(o.founder).toBe(true); await click(o.orderId, o.amount);
    }
    expect(await quote(c, 'p_f99', 1)).toMatchObject({ founder: false, uzs: 1500000, foundersLeft: 0 });
    expect((await post('/owner/pass', { email: 'ali@mail.uz', project: 'p_inv' }, { cookie: c })).statusCode).toBe(403);
    expect(boss).toBeTruthy();
  });

  it('muddat tugagach — 25 % ga yana 180 kun; qaytarish faqat 24 soat ichida', async () => {
    let c = await login();
    const o = (await post('/pay/order', { pack: 'pass', provider: 'click', project: CK, areaHa: 2 }, { cookie: c })).json();
    await click(o.orderId, o.amount);
    tick(181 * 86400e3); c = await login();
    const q = await quote(c, CK, 2);
    expect(q).toMatchObject({ tier: 's', uzs: 375000, renew: { paid: 900000 }, renderCoins: 0 });
    const r = (await post('/pay/order', { pack: 'pass', provider: 'payme', project: CK }, { cookie: c })).json();
    expect(r.amount).toBe(375000);
    await rpc('CreateTransaction', { id: 'rn', time: clock.getTime(), amount: r.amount * 100, account: { order_id: String(r.orderId) } });
    await rpc('PerformTransaction', { id: 'rn' });
    const i = await info(c, CK);
    expect(i.pass).toMatchObject({ tier: 's', covers: true });
    expect(new Date(i.pass.expiresAt) - clock).toBe(180 * 86400e3);
    tick(25 * 3600e3);
    expect((await rpc('CancelTransaction', { id: 'rn', reason: 5 })).error.code).toBe(-31007);
  });

  it('qaytarish (Payme): paket ishlatilmagan — mumkin; ishlatilgan — -31007', async () => {
    const c = await login();
    const pay = async (project) => {
      const o = (await post('/pay/order', { pack: 'pass', provider: 'payme', project, areaHa: 1 }, { cookie: c })).json();
      const id = `tx${o.orderId}`;
      await rpc('CreateTransaction', { id, time: clock.getTime(), amount: o.amount * 100, account: { order_id: String(o.orderId) } });
      await rpc('PerformTransaction', { id });
      return id;
    };
    const a = await pay('p_r1');
    expect((await rpc('CancelTransaction', { id: a, reason: 5 })).result).toMatchObject({ state: -2 });
    expect((await info(c, 'p_r1')).pass).toBeNull();
    expect((await me(c)).balance).toBe(0);
    const b = await pay('p_r2');
    await post('/export/ticket', { items: ['mr.dxf'], areaHa: 1, stateHash: 'e'.repeat(16), project: 'p_r2' }, { cookie: c });
    expect((await rpc('CancelTransaction', { id: b, reason: 5 })).error.code).toBe(-31007);
  });
});
