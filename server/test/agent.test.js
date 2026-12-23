import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { fromPglite, fromPool, migrate } from '../src/db.js';
import { buildApp, COOKIE } from '../src/app.js';
import { costMicro, dayStart, sanitizeMessages } from '../src/agent.js';
import { SERVICES, SCENARIOS } from '../src/agent-tools.js';

let db, app, sent, clock, calls, upstream, gate = null;

/** Soxta model: navbatdagi javobni qaytaradi va soʻrovni yozib oladi */
const fakeFetch = async (url, init) => {
  calls.push({ url, body: JSON.parse(init.body), headers: init.headers });
  if (gate) await gate;
  const r = upstream.shift() ?? { status: 200, body: { content: [{ type: 'text', text: 'javob' }], stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 200 } } };
  return { ok: r.status === 200, status: r.status, json: async () => r.body };
};

async function makeApp(agent) {
  return buildApp({
    db, pepper: 'p'.repeat(20), secret: 's'.repeat(40), secure: false,
    send: async (t, code) => { sent.push({ ...t, code }); }, origins: ['https://archemistry.uz'],
    owners: ['boss@mail.uz'], now: () => clock, agent: agent && { retryMs: [], ...agent },
  });
}

beforeEach(async () => {
  if (process.env.TEST_DATABASE_URL) {
    db = fromPool(new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 5 }));
    await db.query('DROP TABLE IF EXISTS project_pass, agent_free, agent_runs, events, private_features, private_layers, project_spend, multicard_tx, kv, click_tx, payme_tx, orders, trials, exports, ledger, sessions, otp, users CASCADE');
  } else db = fromPglite(new PGlite());
  await migrate(db);
  sent = []; calls = []; upstream = [];
  clock = new Date('2026-11-13T10:00:00Z'); // juma
  app = await makeApp({ apiKey: 'sk-test', fetchImpl: fakeFetch, services: ['mr', 'joy'] });
});
afterEach(async () => { await app.close(); await db.close(); });

const post = (url, body, cookie) => app.inject({ method: 'POST', url, payload: body, headers: cookie ? { cookie } : {} });
const get = (url, cookie) => app.inject({ method: 'GET', url, headers: cookie ? { cookie } : {} });
async function login(target = 'ali@mail.uz') {
  await post('/auth/code', { target });
  const r = await post('/auth/verify', { target, code: sent.at(-1).code });
  const c = r.cookies.find((x) => x.name === COOKIE);
  return `${COOKIE}=${c.value}`;
}
const userId = async (email) => (await db.query(`SELECT id FROM users WHERE email = $1`, [email])).rows[0].id;
const give = async (email, coins) => app.wallet.credit(await userId(email), coins, 'promo', `t-${Math.random()}`);
const ask = (run, cookie, text = 'Nega 3-bino FAIL?') => post('/agent/step', { run, lang: 'uz', messages: [{ role: 'user', content: text }] }, cookie);

describe('agent — sozlama', () => {
  it('kalit boʻlmasa oʻchiq, yurish boshlanmaydi', async () => {
    await app.close();
    app = await makeApp(null);
    const ck = await login();
    expect((await get('/agent/config', ck)).json()).toMatchObject({ enabled: false, services: [] });
    expect((await post('/agent/run', { scenario: 'mr.ask' }, ck)).statusCode).toBe(503);
  });
  it('yoqilgan xizmatlar, ssenariy narxi va bepul qoldiq', async () => {
    const ck = await login();
    const r = (await get('/agent/config', ck)).json();
    expect(r.enabled).toBe(true);
    expect(r.services).toEqual(['mr', 'joy']);
    expect(r.scenarios['mr.audit'].coins).toBe(3);
    expect(r.scenarios['mr.ask'].coins).toBe(1);
    expect(r.scenarios['ks.ask']).toBeUndefined();
    expect(r.freeLeft).toBe(3);
  });
  it('har ssenariy mavjud xizmatga tegishli; buyruq nomlari takrorlanmaydi', () => {
    for (const s of Object.values(SCENARIOS)) expect(SERVICES[s.svc]).toBeTruthy();
    for (const s of Object.values(SERVICES)) expect(new Set(s.tools.map((t) => t.name)).size).toBe(s.tools.length);
  });
});

describe('agent — pul', () => {
  it('haftasiga 3 ta qisqa savol bepul, keyin 1 tanga; tanga yoʻq — 402', async () => {
    const ck = await login();
    for (let i = 0; i < 3; i++) expect((await post('/agent/run', { scenario: 'mr.ask' }, ck)).json()).toMatchObject({ free: true, charged: 0, freeLeft: 2 - i });
    expect((await post('/agent/run', { scenario: 'mr.ask' }, ck)).statusCode).toBe(402);
    await give('ali@mail.uz', 5);
    expect((await post('/agent/run', { scenario: 'mr.ask' }, ck)).json()).toMatchObject({ free: false, charged: 1, balance: 4 });
  });
  it('xulosa (long) bepulga kirmaydi — 3 tanga; 17.12: loyiha shiftiga kirmaydi (shift toʻlgan soxta loyiha bilan ham yechiladi)', async () => {
    const ck = await login();
    await give('ali@mail.uz', 10);
    const r = (await post('/agent/run', { scenario: 'mr.audit', project: 'p1', areaHa: 30 }, ck)).json();
    expect(r).toMatchObject({ free: false, charged: 3, balance: 7, freeLeft: 3 });
    expect((await post('/project/info', { project: 'p1', areaHa: 30 }, ck)).json().spent).toBe(0);
    await db.query(`INSERT INTO project_spend (user_id, project, spent) SELECT id, 'p1', 9999 FROM users WHERE email = 'ali@mail.uz'`);
    expect((await post('/agent/run', { scenario: 'mr.audit', project: 'p1', areaHa: 0 }, ck)).json()).toMatchObject({ charged: 3, balance: 4, capped: false });
  });
  it('egasi — bepul va cheksiz', async () => {
    const ck = await login('boss@mail.uz');
    for (let i = 0; i < 5; i++) expect((await post('/agent/run', { scenario: 'mr.audit' }, ck)).json()).toMatchObject({ free: true, charged: 0 });
  });
  it('bepul byudjet tugasa — bepul savol berilmaydi (tanga bilan ishlaydi)', async () => {
    const ck = await login();
    const id = await userId('ali@mail.uz');
    await db.query(`INSERT INTO agent_runs (user_id, svc, scenario, tier, free, cost_micro, created_at) VALUES ($1, 'mr', 'mr.ask', 'short', true, 2000000, $2)`, [id, clock]);
    expect((await post('/agent/run', { scenario: 'mr.ask' }, ck)).statusCode).toBe(402);
  });
  it('kunlik umumiy chegara — 503', async () => {
    const ck = await login();
    const id = await userId('ali@mail.uz');
    await db.query(`INSERT INTO agent_runs (user_id, svc, scenario, tier, cost_micro, created_at) VALUES ($1, 'mr', 'mr.ask', 'short', 20000000, $2)`, [id, clock]);
    expect((await post('/agent/run', { scenario: 'mr.ask' }, ck)).json().error).toBe('agent_budget');
  });
  it('yoqilmagan xizmat ssenariysi rad etiladi', async () => {
    const ck = await login();
    expect((await post('/agent/run', { scenario: 'ks.ask' }, ck)).statusCode).toBe(400);
  });
});

describe('agent — kunlik chegara poygasi (audit C41, 18.12)', () => {
  it('parallel qadamlar kunlik $ chegarasidan oshmaydi; rezerv keyin boʻshatiladi', async () => {
    // qisqa (Haiku) qadam rezervi ≈ $0,008 — chegara $0,02 ga ikkitasi sigʻadi
    await app.close(); app = await makeApp({ apiKey: 'sk-test', fetchImpl: fakeFetch, services: ['mr', 'joy'], dailyUsd: 0.02 });
    const runs = [], ck = await login(); await give('ali@mail.uz', 10);
    for (let i = 0; i < 6; i++) runs.push({ ck, run: (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json().run });
    expect(runs.every((r) => r.run)).toBe(true);
    // model javobi kechikadi — hamma qadamlar bir vaqtda «uchishda»
    let open; gate = new Promise((r) => { open = r; });
    const pending = Promise.all(runs.map((r) => ask(r.run, r.ck)));
    await new Promise((r) => setTimeout(r, 300));
    expect(calls).toHaveLength(2);
    open(); gate = null;
    const rs = await pending;
    expect(rs.filter((r) => r.statusCode === 200)).toHaveLength(2);
    expect(rs.filter((r) => r.json().error === 'agent_budget')).toHaveLength(4);
    const { rows } = await db.query(`SELECT SUM(reserve_micro)::bigint AS r, SUM(cost_micro)::bigint AS c FROM agent_runs`);
    expect(Number(rows[0].r)).toBe(0);
    expect(Number(rows[0].c)).toBeGreaterThan(0);
  });
  it('model xatosida rezerv boʻshatiladi', async () => {
    const ck = await login();
    const run = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json().run;
    upstream.push({ status: 400, body: { error: { type: 'invalid_request_error' } } });
    expect((await ask(run, ck)).statusCode).toBe(502);
    expect(Number((await db.query(`SELECT reserve_micro FROM agent_runs WHERE id = $1`, [run])).rows[0].reserve_micro)).toBe(0);
  });
});

describe('agent — qadam', () => {
  it('server oʻz yoʻriqnomasi, xizmat buyruqlari va kalitni qoʻshadi; hisob yoziladi', async () => {
    const ck = await login();
    const { run } = (await post('/agent/run', { scenario: 'mr.why_fail' }, ck)).json();
    upstream.push({ status: 200, body: { content: [{ type: 'thinking', thinking: 'x' }, { type: 'tool_use', id: 't1', name: 'run_norm_check', input: { status: 'FAIL' } }], stop_reason: 'tool_use', usage: { input_tokens: 5000, output_tokens: 100, cache_read_input_tokens: 3000 } } });
    const r = (await ask(run, ck)).json();
    expect(r).toMatchObject({ stop: 'tool_use', status: 'open', stepsLeft: 9 });
    expect(r.content).toEqual([{ type: 'tool_use', id: 't1', name: 'run_norm_check', input: { status: 'FAIL' } }]);
    const b = calls[0].body;
    expect(calls[0].headers['x-api-key']).toBe('sk-test');
    expect(b.model).toBe('claude-haiku-5-5');
    expect(b.system[0].text).toMatch(/Never invent a number/);
    expect(b.system[1].text).toMatch(/Master reja.*Uzbek/);
    expect(b.tools.map((t) => t.name)).toContain('run_norm_check');
    expect(b.tools.map((t) => t.name)).not.toContain('joyshunos_layers');
    expect(b.tools.at(-1).cache_control).toEqual({ type: 'ephemeral' });
    expect(b.messages.at(-1).content.at(-1).cache_control).toEqual({ type: 'ephemeral' });

    // ikkinchi qadam: buyruq natijasi bilan; yakunlanadi
    const r2 = (await post('/agent/step', { run, lang: 'uz', messages: [
      { role: 'user', content: 'Nega 3-bino FAIL?' },
      { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'run_norm_check', input: { status: 'FAIL' } }] },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: { items: [{ clause: '86', actual: 22, required: 30 }] } }] },
    ] }, ck)).json();
    expect(r2).toMatchObject({ stop: 'end_turn', status: 'done' });
    const row = (await db.query(`SELECT steps, in_tok, out_tok, cost_micro, status FROM agent_runs WHERE id = $1`, [run])).rows[0];
    expect(row).toMatchObject({ steps: 2, in_tok: 9000, out_tok: 300, status: 'done' });
    expect(Number(row.cost_micro)).toBe(costMicro('claude-haiku-5-5', { input_tokens: 5000, output_tokens: 100, cache_read_input_tokens: 3000 }) + costMicro('claude-haiku-5-5', { input_tokens: 1000, output_tokens: 200 }));
    // yakunlangan yurishda yangi qadam yoʻq
    expect((await ask(run, ck)).statusCode).toBe(409);
  });
  it('xulosa — katta model', async () => {
    const ck = await login('boss@mail.uz');
    const { run } = (await post('/agent/run', { scenario: 'mr.audit' }, ck)).json();
    await ask(run, ck, 'Audit');
    expect(calls[0].body.model).toBe('claude-sonnet-5-5');
  });
  it('begona buyruq nomi va notoʻgʻri blok rad etiladi', async () => {
    const ck = await login();
    const { run } = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    const bad = await post('/agent/step', { run, messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: [{ type: 'tool_use', id: 'x', name: 'delete_project', input: {} }] }, { role: 'user', content: 'b' }] }, ck);
    expect(bad.json().error).toBe('bad_tool');
    const img = await post('/agent/step', { run, messages: [{ role: 'user', content: [{ type: 'image', source: {} }] }] }, ck);
    expect(img.statusCode).toBe(400);
    expect(calls.length).toBe(0);
  });
  it('boshqa foydalanuvchining yurishi — 404', async () => {
    const a = await login('ali@mail.uz');
    const { run } = (await post('/agent/run', { scenario: 'mr.ask' }, a)).json();
    const b = await login('vali@mail.uz');
    expect((await ask(run, b)).statusCode).toBe(404);
  });
  it('qadam chegarasi (10)', async () => {
    const ck = await login();
    const { run } = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    for (let i = 0; i < 10; i++) {
      upstream.push({ status: 200, body: { content: [{ type: 'tool_use', id: `t${i}`, name: 'get_tep', input: {} }], stop_reason: 'tool_use', usage: { input_tokens: 100, output_tokens: 10 } } });
      expect((await ask(run, ck)).statusCode).toBe(200);
    }
    expect((await ask(run, ck)).json().error).toBe('run_limit');
  });
  it('30 daqiqadan keyin yurish yopiladi', async () => {
    const ck = await login();
    const { run } = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    clock = new Date(clock.getTime() + 31 * 60e3);
    expect((await ask(run, ck)).json().error).toBe('run_expired');
  });
  it('birinchi qadamda model xatosi — tanga va bepul savol qaytadi', async () => {
    const ck = await login();
    await give('ali@mail.uz', 5);
    const paid = (await post('/agent/run', { scenario: 'mr.audit' }, ck)).json();
    expect(paid.balance).toBe(2);
    upstream.push({ status: 529, body: { error: { type: 'overloaded_error' } } });
    const r = await ask(paid.run, ck);
    expect(r.statusCode).toBe(503);
    expect((await get('/me', ck)).json().balance).toBe(5);
    const free = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    expect(free.freeLeft).toBe(2);
    upstream.push({ status: 500, body: {} });
    await ask(free.run, ck);
    expect((await get('/agent/config', ck)).json().freeLeft).toBe(3);
  });
  it('tarmoq xatosi ham qaytariladi', async () => {
    await app.close();
    app = await makeApp({ apiKey: 'k', services: ['mr'], fetchImpl: async () => { throw new Error('ECONNRESET'); } });
    const ck = await login();
    const { run } = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    expect((await ask(run, ck)).json().error).toBe('agent_busy');
    expect((await db.query(`SELECT status FROM agent_runs WHERE id = $1`, [run])).rows[0].status).toBe('failed');
  });
  it('tarmoq uzilishi va 529 — qayta urinib, javob beradi', async () => {
    await app.close();
    let n = 0;
    app = await makeApp({ apiKey: 'k', services: ['mr'], retryMs: [0, 0], fetchImpl: async (url, init) => {
      n++;
      if (n === 1) { const e = new TypeError('fetch failed'); e.cause = { code: 'UND_ERR_SOCKET' }; throw e; }
      return fakeFetch(url, init);
    } });
    const ck = await login();
    const { run } = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    upstream.push({ status: 529, body: { error: { type: 'overloaded_error' } } });
    const r = await ask(run, ck);
    expect(r.statusCode).toBe(200);
    expect(r.json().content[0].text).toBe('javob');
    expect(n).toBe(3);
  });
  it('2-qadamda uzilish — agent_interrupted, tanga qaytarilmaydi', async () => {
    const ck = await login();
    const { run } = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    upstream.push({ status: 200, body: { content: [{ type: 'tool_use', id: 't1', name: 'get_tep', input: {} }], stop_reason: 'tool_use', usage: { input_tokens: 10, output_tokens: 5 } } });
    expect((await ask(run, ck)).statusCode).toBe(200);
    upstream.push({ status: 500, body: {} });
    const r = await ask(run, ck);
    expect(r.json().error).toBe('agent_interrupted');
    expect((await get('/agent/config', ck)).json().freeLeft).toBe(2);
  });
  it('manbasiz raqam: model bir marta tuzatishga soʻraladi', async () => {
    const ck = await login();
    const { run } = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    const msgs = [
      { role: 'user', content: 'Zichlik qancha?' },
      { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'get_tep', input: {} }] },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: JSON.stringify({ density: 499.4412, limit: 400 }) }] },
    ];
    upstream.push({ status: 200, body: { content: [{ type: 'text', text: 'Zichlik 499,44 kishi/ga (84-band), talab 400; maktab 777 oʻrin yetmaydi.' }], stop_reason: 'end_turn', usage: { input_tokens: 100, output_tokens: 20 } } });
    upstream.push({ status: 200, body: { content: [{ type: 'text', text: 'Zichlik 499,44 kishi/ga (84-band), talab 400 — ogʻish 24,9 %.' }], stop_reason: 'end_turn', usage: { input_tokens: 120, output_tokens: 20 } } });
    const r = await post('/agent/step', { run, messages: msgs, lang: 'uz' }, ck);
    expect(r.statusCode).toBe(200);
    expect(r.json().content[0].text).toContain('24,9');
    expect(r.json().unsourced).toBeUndefined();
    expect(calls.length).toBe(2);
    const fix = calls[1].body.messages.at(-1).content[0].text;
    expect(fix).toContain('777');
    expect(calls[1].body.messages.at(-2).role).toBe('assistant');
  });
  it('tuzatishdan keyin ham manbasiz raqam qolsa — brauzerga roʻyxat', async () => {
    const ck = await login();
    const { run } = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    upstream.push({ status: 200, body: { content: [{ type: 'text', text: 'Taxminan 1 234 kishi yashaydi.' }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } } });
    upstream.push({ status: 200, body: { content: [{ type: 'text', text: 'Taxminan 1 234 kishi.' }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } } });
    const r = await ask(run, ck);
    expect(r.json().unsourced).toEqual(['1 234']);
  });
});


describe('agent — Binokor', () => {
  beforeEach(async () => { await app.close(); app = await makeApp({ apiKey: 'sk-test', fetchImpl: fakeFetch, services: ['mr', 'bk'] }); });
  it('narxlar: savol 1 (bepulga kiradi), tahrir 2, rasmdan model 5 tanga', async () => {
    const ck = await login();
    const cfg = (await get('/agent/config', ck)).json();
    expect(cfg.scenarios['bk.ask'].coins).toBe(1);
    expect(cfg.scenarios['bk.edit'].coins).toBe(2);
    expect(cfg.scenarios['bk.plan'].coins).toBe(5);
    await give('ali@mail.uz', 10);
    expect((await post('/agent/run', { scenario: 'bk.edit' }, ck)).json()).toMatchObject({ free: false, charged: 2, balance: 8, freeLeft: 3 });
    expect((await post('/agent/run', { scenario: 'bk.plan' }, ck)).json()).toMatchObject({ free: false, charged: 5, balance: 3 });
    expect((await post('/agent/run', { scenario: 'bk.ask' }, ck)).json()).toMatchObject({ free: true, charged: 0 });
  });
  it('Binokor yoʻriqnomasi, buyruqlari va katta model; Master reja buyruqlari yoʻq', async () => {
    const ck = await login('boss@mail.uz');
    const { run } = (await post('/agent/run', { scenario: 'bk.edit' }, ck)).json();
    await ask(run, ck, '8 qavatli uy koʻtar');
    const b = calls[0].body;
    expect(b.model).toBe('claude-sonnet-5-5');
    expect(b.max_tokens).toBe(8000);
    expect(b.system[0].text).toMatch(/binokor_try/);
    expect(b.system[1].text).toMatch(/Binokor/);
    const names = b.tools.map((t) => t.name);
    expect(names).toEqual(['get_norm_clause', 'binokor_model', 'binokor_language', 'binokor_checks', 'binokor_references', 'binokor_selection', 'binokor_try']);
    const { run: r2 } = (await post('/agent/run', { scenario: 'bk.plan' }, ck)).json();
    await ask(r2, ck, 'Tayanch chizmadan model');
    expect(calls[1].body.max_tokens).toBe(16000);
  });
  it('uzun buyruq roʻyxati (Binokor) qabul qilinadi, boshqa xizmatda — 413', async () => {
    const ck = await login('boss@mail.uz');
    const lines = Array.from({ length: 2500 }, (_, i) => `wall M200 ${i}.125,0.375 ${i}.875,5.625 h=3.0 layer=Devorlar L1`);
    const msgs = [{ role: 'user', content: 'reja' }, { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'binokor_try', input: { lines, summary: 'x' } }] },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] }];
    const { run } = (await post('/agent/run', { scenario: 'bk.edit' }, ck)).json();
    expect((await post('/agent/step', { run, lang: 'uz', messages: msgs }, ck)).statusCode).toBe(200);
    expect(() => sanitizeMessages(msgs, new Set(['binokor_try']))).toThrow(/uzun/);
  });
  it('referenslar: Binokorda 6 tagacha rasm, boshqa xizmatda 2', async () => {
    const ck = await login('boss@mail.uz');
    const img = { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD'.repeat(50) } };
    const content = (n) => [...Array.from({ length: n }, () => img), { type: 'text', text: 'reja, kesim, fasad' }];
    const { run } = (await post('/agent/run', { scenario: 'bk.edit' }, ck)).json();
    expect((await post('/agent/step', { run, lang: 'uz', messages: [{ role: 'user', content: content(6) }] }, ck)).statusCode).toBe(200);
    const { run: r2 } = (await post('/agent/run', { scenario: 'bk.edit' }, ck)).json();
    expect((await post('/agent/step', { run: r2, lang: 'uz', messages: [{ role: 'user', content: content(7) }] }, ck)).statusCode).toBe(413);
    const { run: r3 } = (await post('/agent/run', { scenario: 'mr.ask' }, ck)).json();
    expect((await post('/agent/step', { run: r3, lang: 'uz', messages: [{ role: 'user', content: content(3) }] }, ck)).statusCode).toBe(413);
  });
});

describe('agent — band matni', () => {
  it('/agent/clause — kirishsiz, soʻzma-soʻz', async () => {
    const r = (await get('/agent/clause?doc=ShNQ%202.07.01-23&clause=86')).json();
    expect(r).toMatchObject({ found: true, clause: '86-band', doc: 'ShNQ 2.07.01-23' });
    expect(r.text).toContain('30 foizdan');
  });
});

describe('agent — Yershunos', () => {
  beforeEach(async () => { await app.close(); app = await makeApp({ apiKey: 'sk-test', fetchImpl: fakeFetch, services: ['mr', 'ys'] }); });
  it('narxlar: savol 1 (bepulga kiradi), maʼlumot kiritish 2 tanga', async () => {
    const ck = await login();
    const cfg = (await get('/agent/config', ck)).json();
    expect(cfg.services).toContain('ys');
    expect(cfg.scenarios['ys.ask'].coins).toBe(1);
    expect(cfg.scenarios['ys.kirit'].coins).toBe(2);
    await give('ali@mail.uz', 5);
    expect((await post('/agent/run', { scenario: 'ys.kirit' }, ck)).json()).toMatchObject({ free: false, charged: 2, balance: 3 });
    expect((await post('/agent/run', { scenario: 'ys.ask' }, ck)).json()).toMatchObject({ free: true, charged: 0 });
  });
  it('Yershunos yoʻriqnomasi va faqat oʻz buyruqlari', async () => {
    const ck = await login('boss@mail.uz');
    const { run } = (await post('/agent/run', { scenario: 'ys.kirit' }, ck)).json();
    await ask(run, ck, 'Baxmal tumani: ichimlik suvi 71 %, 2026, manba hokimlik');
    const b = calls[0].body;
    expect(b.model).toBe('claude-sonnet-5-5');
    expect(b.system[0].text).toContain('Yershunos');
    expect(b.system[0].text).toContain('Never invent');
    expect(b.system[1].text).toContain('Service: Yershunos');
    expect(b.tools.map((t) => t.name)).toEqual(['ys_context', 'ys_find_units', 'ys_unit', 'ys_propose']);
  });
  it('boshqa xizmat buyrugʻi qabul qilinmaydi; oʻz buyrugʻi oʻtadi', async () => {
    const ck = await login('boss@mail.uz');
    const { run } = (await post('/agent/run', { scenario: 'ys.kirit' }, ck)).json();
    const conv = (name) => [{ role: 'user', content: 'Baxmal: suv 71 %' }, { role: 'assistant', content: [{ type: 'tool_use', id: 't1', name, input: {} }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: '{}' }] }];
    expect((await post('/agent/step', { run, lang: 'uz', messages: conv('get_tep') }, ck)).statusCode).toBe(400);
    expect((await post('/agent/step', { run, lang: 'uz', messages: conv('ys_context') }, ck)).statusCode).toBe(200);
  });
  it('manbasiz raqam: foydalanuvchi bermagan son belgilanadi', async () => {
    const ck = await login('boss@mail.uz');
    const { run } = (await post('/agent/run', { scenario: 'ys.kirit' }, ck)).json();
    const bad = { status: 200, body: { content: [{ type: 'text', text: 'Ichimlik suvi 71 %, kanalizatsiya 38 % kiritishga tayyor.' }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 10 } } };
    upstream.push(bad, bad);
    const r = (await ask(run, ck, 'Baxmal tumani: ichimlik suvi 71 %, 2026-yil, manba tuman hokimligi')).json();
    expect(r.unsourced).toEqual(['38']);
  });
});

describe('agent — Buyruq (mr.buyruq)', () => {
  const javob = (text) => ({ status: 200, body: { content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 6000, output_tokens: 80 } } });
  // 16 va 25 savolda ham, maʼlumotda ham yoʻq: «manbasiz raqam» filtri ishlasa, modeldan qayta soʻraladi va JSON buziladi
  const AMAL = '{"turi":"buyruq","amallar":[{"amal":"joylash","qamrov":{"daha":["D-1"]},"maxQavat":16,"chekinish":25}]}';
  const boshla = async (ck) => (await post('/agent/run', { scenario: 'mr.buyruq' }, ck)).json();

  it('narx — 1 tanga, haftalik bepul savolga kiradi', async () => {
    const ck = await login();
    expect((await get('/agent/config', ck)).json().scenarios['mr.buyruq']).toEqual({ svc: 'mr', tier: 'short', coins: 1 });
    expect(await boshla(ck)).toMatchObject({ free: true, charged: 0, freeLeft: 2 });
  });
  it('oʻz yoʻriqnomasi va katta model; buyruqlar yuborilmaydi; JSON dagi sonlar qayta soʻralmaydi', async () => {
    const ck = await login();
    const { run } = await boshla(ck);
    upstream.push(javob(AMAL));
    const r = (await ask(run, ck, 'Yoʻriqnoma va holat. FOYDALANUVCHI JUMLASI: "D-1 balandroq boʻlsin"')).json();
    expect(r.content).toEqual([{ type: 'text', text: AMAL }]);
    expect(r.unsourced).toBeUndefined();
    expect(calls).toHaveLength(1);
    const b = calls[0].body;
    expect(b.model).toBe('claude-sonnet-5-5');
    expect(b.output_config).toEqual({ effort: 'low' });
    expect(b.tools).toBeUndefined();
    expect(b.system[0].text).toMatch(/exactly one JSON object/);
    expect(b.system[0].text).not.toMatch(/read-only advisor/);
    expect(b.system[1].text).toMatch(/Master reja.*Uzbek/);
  });
  it('bitta yurishda bir marta tekin tuzatish: ikkinchi qadam bor, uchinchisi yoʻq, qayta yechilmaydi', async () => {
    const ck = await login();
    const { run, freeLeft } = await boshla(ck);
    upstream.push(javob('tushunarsiz'), javob(AMAL));
    expect((await ask(run, ck)).json()).toMatchObject({ status: 'open', stepsLeft: 1 });
    expect((await ask(run, ck)).json()).toMatchObject({ status: 'done', stepsLeft: 0 });
    expect((await ask(run, ck)).statusCode).toBe(409);
    expect((await get('/agent/config', ck)).json().freeLeft).toBe(freeLeft);
  });
  it('javob «maslahat» (savol maslahatchiga oʻtadi) — yoʻnaltirish tekin: bepul savol qaytadi, ortiqcha matn berilmaydi', async () => {
    const ck = await login();
    const { run, freeLeft } = await boshla(ck);
    expect(freeLeft).toBe(2);
    upstream.push(javob('{"turi":"maslahat","matn":"uzun insho"}'));
    const r = (await ask(run, ck, 'Nega 3-bino mos emas?')).json();
    expect(r).toMatchObject({ status: 'done', stepsLeft: 0 });
    expect(r.content).toEqual([{ type: 'text', text: '{"turi":"maslahat"}' }]);
    expect((await get('/agent/config', ck)).json().freeLeft).toBe(3);
    expect((await ask(run, ck)).statusCode).toBe(409);
  });
  it('javob «maslahat» — tanga bilan boshlangan boʻlsa tanga qaytadi', async () => {
    const ck = await login();
    for (let i = 0; i < 3; i++) await boshla(ck);
    await give('ali@mail.uz', 2);
    const r = await boshla(ck);
    expect(r).toMatchObject({ free: false, charged: 1, balance: 1 });
    upstream.push(javob('{"turi":"maslahat"}'));
    await ask(r.run, ck, 'Audit qilib ber');
    expect(await app.wallet.balance(await userId('ali@mail.uz'))).toBe(2);
  });
  it('parallel ikki qadam bilan aldab boʻlmaydi: biri «maslahat», biri buyruq olsa — qaytarilmaydi', async () => {
    const ck = await login();
    const { run } = await boshla(ck);
    let open; gate = new Promise((r) => { open = r; });
    upstream.push(javob('{"turi":"maslahat"}'), javob(AMAL));
    const pending = Promise.all([ask(run, ck), ask(run, ck)]);
    await new Promise((r) => setTimeout(r, 300));
    expect(calls).toHaveLength(2);
    open(); gate = null;
    await pending;
    expect((await get('/agent/config', ck)).json().freeLeft).toBe(2);
  });
});

describe('agent — yordamchilar', () => {
  it('Toshkent kuni boshi', () => {
    expect(dayStart(new Date('2026-11-13T20:30:00Z')).toISOString()).toBe('2026-11-13T19:00:00.000Z');
    expect(dayStart(new Date('2026-11-13T10:00:00Z')).toISOString()).toBe('2026-11-12T19:00:00.000Z');
  });
  it('narx: nomaʼlum model qimmat hisoblanadi', () => {
    expect(costMicro('claude-sonnet-5-5', { input_tokens: 1e6 })).toBe(2e6);
    expect(costMicro('nomaʼlum', { output_tokens: 1e6 })).toBe(25e6);
  });
  it('rasm: JPEG/PNG/WebP base64, ≤ 2 ta; matn chegarasiga kirmaydi', () => {
    const names = new Set(['get_tep']);
    const img = (data, media_type = 'image/jpeg') => ({ type: 'image', source: { type: 'base64', media_type, data } });
    const big = 'A'.repeat(600_000);
    const ok = sanitizeMessages([{ role: 'user', content: [img(big), { type: 'text', text: 'shu uslubda' }] }], names);
    expect(ok[0].content[0]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: big } });
    expect(() => sanitizeMessages([{ role: 'user', content: [img('AAAA', 'image/gif'), { type: 'text', text: 'x' }] }], names)).toThrow();
    expect(() => sanitizeMessages([{ role: 'user', content: [img('<script>'), { type: 'text', text: 'x' }] }], names)).toThrow();
    expect(() => sanitizeMessages([{ role: 'user', content: [img('A'.repeat(1_500_000)), { type: 'text', text: 'x' }] }], names)).toThrow();
    expect(() => sanitizeMessages([{ role: 'user', content: [img('AA'), img('AA'), img('AA'), { type: 'text', text: 'x' }] }], names)).toThrow();
    expect(() => sanitizeMessages([{ role: 'user', content: 'x' }, { role: 'assistant', content: [img('AA')] }, { role: 'user', content: 'y' }], names)).toThrow();
  });
  it('suhbat: oxirgi xabar foydalanuvchidan; matn uzunligi cheklangan', () => {
    const names = new Set(['get_tep']);
    expect(() => sanitizeMessages([{ role: 'assistant', content: 'x' }], names)).toThrow();
    expect(() => sanitizeMessages([{ role: 'user', content: 'x'.repeat(130_000) }], names)).toThrow();
    expect(sanitizeMessages([{ role: 'user', content: 'salom', extra: 1 }], names)).toEqual([{ role: 'user', content: [{ type: 'text', text: 'salom', cache_control: { type: 'ephemeral' } }] }]);
  });
});
