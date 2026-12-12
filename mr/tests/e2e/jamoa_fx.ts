import { type Page } from './fx';

/** 01.12 (jamoa ishi): soxta server — /me, /projects/*, /projects/:id/share*, /shared, /collab/:sk*, /link/:token va R2.
    Egasi loyihani ulashadi → muharrir ochadi va saqlaydi → mehmon havola bilan faqat koʻradi. */
export const API = 'https://api.test', R2 = 'https://r2.test';
export const SK = 'sk_AbCdEfGh12345678', TOKEN = 'tk_AbCdEfGh1234567890abcdef';
interface Row { id: string; type: string; name: string; meta: unknown; version: number; key: string; bytes: number; updated: string }
export interface Cm { cid: number; parent: number | null; author: string; body: string; anchor: unknown; assignee: string | null; resolved: string | null; resolvedBy: string | null; created: string; edited: string | null }
export interface As { unit: string; email: string | null; status: string; note: string | null; by: string; updated: string }
export interface Store { rows: Map<string, Row>; blobs: Map<string, Buffer>; members: Map<string, string>; link: string | null; shared: string | null; mails: string[]; calls: string[]; comments: Cm[]; assigns: Map<string, As>; cid: number }
export const newStore = (): Store => ({ rows: new Map(), blobs: new Map(), members: new Map(), link: null, shared: null, mails: [], calls: [], comments: [], assigns: new Map(), cid: 0 });

/** who — kirgan foydalanuvchi pochtasi (null — hisobsiz); egasi — ali@mail.uz */
export async function mock(page: Page, st: Store, who: string | null): Promise<void> {
  let n = 0;
  const item = (r: Row) => ({ id: r.id, type: r.type, name: r.name, meta: r.meta, version: r.version, bytes: r.bytes, created: r.updated, updated: r.updated, deleted: null });
  const state = () => ({ sk: st.shared ? SK : null, link: st.link, members: [...st.members].map(([email, role]) => ({ email, role, added: '2026-12-01T06:00:00Z' })), limits: { members: 20 } });
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET,POST,PATCH,DELETE', 'access-control-allow-headers': 'content-type' } });
    if (m !== 'GET' || u.pathname.startsWith('/collab') || u.pathname.startsWith('/link')) st.calls.push(`${who ?? 'mehmon'} ${m} ${u.pathname}`);
    const nf = () => json(404, { error: 'not_found', message: 'loyiha topilmadi' });
    const owner = who === 'ali@mail.uz';
    const row = () => (st.shared ? st.rows.get(st.shared) : undefined);
    let mm;
    /* havola — hisobsiz */
    if ((mm = /^\/link\/([\w-]+)$/.exec(u.pathname))) { const x = row(); return x && st.link === mm[1] ? json(200, { project: item(x), role: 'view', url: `${R2}/get/${x.key}` }) : nf(); }
    if (u.pathname === '/me') return who ? json(200, { id: owner ? 1 : 2, email: who, phone: null, name: null, balance: 20, trialsLeft: 1, owner: false }) : json(401, { error: 'auth', message: 'tizimga kiring' });
    if (!who) return json(401, { error: 'auth', message: 'tizimga kiring' });
    /* jamoa */
    if (u.pathname === '/shared') { const x = row(), role = st.members.get(who); return json(200, { items: x && role ? [{ sk: SK, ...item(x), role, owner: 'ali@mail.uz' }] : [] }); }
    /* izohlar va biriktirish (server/src/collab.js qoidalari qisqartirilgan) */
    if ((mm = /^\/collab\/([\w-]+)\/(comments|assign)(?:\/(\d+))?$/.exec(u.pathname))) {
      const x = row(), role = owner ? 'owner' : st.members.get(who);
      if (!x || mm[1] !== SK || !role) return nf();
      const people = [{ email: 'ali@mail.uz', role: 'owner' }, ...[...st.members].map(([email, r2]) => ({ email, role: r2 }))];
      const now = new Date().toISOString(), b = m === 'GET' || m === 'DELETE' ? {} : r.request().postDataJSON();
      if (mm[2] === 'comments') {
        if (m === 'GET') return json(200, { items: st.comments, role, me: who });
        if (m === 'POST') { const c: Cm = { cid: ++st.cid, parent: b.parent ?? null, author: who, body: String(b.body).trim(), anchor: b.parent ? null : (b.anchor ?? null), assignee: b.parent ? null : (b.assignee ?? null), resolved: null, resolvedBy: null, created: now, edited: null }; st.comments.push(c); return json(200, { comment: c }); }
        const c = st.comments.find(q => q.cid === Number(mm![3])); if (!c) return nf();
        if (m === 'DELETE') { if (c.author !== who && role !== 'owner') return json(403, { error: 'forbidden', message: 'izohni muallifi yoki loyiha egasi oʻchiradi' }); st.comments = st.comments.filter(q => q.cid !== c.cid && q.parent !== c.cid); return json(200, { ok: true }); }
        if (b.resolved !== undefined) { c.resolved = b.resolved ? now : null; c.resolvedBy = b.resolved ? who : null; }
        if (b.assignee !== undefined) c.assignee = b.assignee;
        return json(200, { comment: c });
      }
      if (m === 'GET') return json(200, { items: [...st.assigns.values()], people, role, me: who });
      const cur = st.assigns.get(b.unit);
      if (role === 'comment' && (!cur || cur.email !== who || b.email !== undefined || b.clear)) return json(403, { error: 'forbidden', message: 'bu daha sizga biriktirilmagan' });
      if (b.clear) { st.assigns.delete(b.unit); return json(200, { item: null }); }
      const it: As = { unit: b.unit, email: b.email !== undefined ? b.email : (cur?.email ?? null), status: b.status ?? cur?.status ?? 'todo', note: b.note !== undefined ? b.note : (cur?.note ?? null), by: who, updated: now };
      st.assigns.set(b.unit, it); return json(200, { item: it });
    }
    if ((mm = /^\/collab\/([\w-]+)(\/upload|\/commit|\/leave)?$/.exec(u.pathname))) {
      const x = row(), role = owner ? 'owner' : st.members.get(who);
      if (!x || mm[1] !== SK || !role) return nf();
      if (!mm[2]) return json(200, { project: item(x), role, owner: 'ali@mail.uz', people: [], url: `${R2}/get/${x.key}` });
      if (mm[2] === '/leave') { st.members.delete(who); return json(200, { ok: true }); }
      if (role === 'comment') return json(403, { error: 'forbidden', message: 'bu loyihada faqat izoh yozishingiz mumkin' });
      const b = r.request().postDataJSON();
      if (mm[2] === '/upload') {
        if (x.version !== b.base_version) return json(409, { error: 'conflict', message: 'x', version: x.version });
        const key = `projects/1/${x.id}/${++n}-${who}.json.gz`;
        return json(200, { key, put: { url: `${R2}/put/${key}`, headers: { 'content-type': 'application/gzip' } }, expires: 300 });
      }
      const nx: Row = { ...x, version: x.version + 1, key: b.key, bytes: st.blobs.get(b.key)!.length, updated: new Date().toISOString() };   // nom va meta oʻzgarmaydi
      st.rows.set(x.id, nx); return json(200, { project: item(nx) });
    }
    if (!owner) { if (u.pathname === '/projects') return json(200, { items: [], usage: { bytes: 0, count: 0, quota: 524288000, max: 300 } }); return nf(); }
    /* egasi */
    if (u.pathname === '/projects') return json(200, { items: [...st.rows.values()].map(item), usage: { bytes: 0, count: st.rows.size, quota: 524288000, max: 300 } });
    if ((mm = /^\/projects\/([\w-]+)\/share(\/members|\/link)?$/.exec(u.pathname))) {
      if (!st.rows.has(mm[1])) return nf();
      if (m === 'GET' && !mm[2]) return json(200, state());
      st.shared = mm[1];
      if (mm[2] === '/members' && m === 'POST') { const b = r.request().postDataJSON(); const fresh = !st.members.has(b.email); st.members.set(String(b.email).toLowerCase(), b.role); if (fresh) st.mails.push(b.email); return json(200, { ...state(), invited: fresh }); }
      if (mm[2] === '/members' && m === 'DELETE') { st.members.delete(u.searchParams.get('email')!); return json(200, state()); }
      if (mm[2] === '/link') { const b = r.request().postDataJSON(); st.link = b.on ? TOKEN : null; return json(200, state()); }
      return json(200, state());
    }
    if ((mm = /^\/projects\/([\w-]+)\/upload$/.exec(u.pathname))) {
      const b = r.request().postDataJSON(), cur = st.rows.get(mm[1]);
      if ((cur?.version ?? 0) !== b.base_version) return json(409, { error: 'conflict', message: 'x', version: cur?.version ?? 0 });
      const key = `projects/1/${mm[1]}/${++n}-ali.json.gz`;
      return json(200, { key, put: { url: `${R2}/put/${key}`, headers: { 'content-type': 'application/gzip' } }, expires: 300 });
    }
    if ((mm = /^\/projects\/([\w-]+)\/commit$/.exec(u.pathname))) {
      const b = r.request().postDataJSON(), cur = st.rows.get(mm[1]);
      const nx: Row = { id: mm[1], type: b.type, name: b.name, meta: b.meta, version: (cur?.version ?? 0) + 1, key: b.key, bytes: st.blobs.get(b.key)!.length, updated: new Date().toISOString() };
      st.rows.set(mm[1], nx); return json(200, { project: item(nx) });
    }
    if ((mm = /^\/projects\/([\w-]+)$/.exec(u.pathname)) && m === 'GET') { const x = st.rows.get(mm[1]); return x ? json(200, { project: item(x), version: x.version, url: `${R2}/get/${x.key}` }) : nf(); }
    return json(404, {});
  });
  await page.route(`${R2}/**`, async r => {
    const u = new URL(r.request().url()), cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,PUT', 'access-control-allow-headers': 'content-type' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (r.request().method() === 'PUT') { st.blobs.set(decodeURIComponent(u.pathname.slice(5)), r.request().postDataBuffer()!); return r.fulfill({ status: 200, headers: cors, body: '' }); }
    const b = st.blobs.get(decodeURIComponent(u.pathname.slice(5)));
    return b ? r.fulfill({ status: 200, headers: cors, contentType: 'application/gzip', body: b }) : r.fulfill({ status: 404, headers: cors, body: '' });
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('mr-lang', 'uz'); localStorage.setItem('mr-tour-done', '1'); }, API);
  await page.route(/fonts\.g/, r => r.abort());
}


/** yuqori paneldagi «Jamoa» belgisi → menyu qatori (01.12: ikkita tugma panelga sigʻmaydi — bitta menyu) */
export async function openShare(page: Page): Promise<void> { await page.locator('#teamPop').click(); await page.locator('#shareBtn').click(); }
export async function openTeam(page: Page): Promise<void> { await page.locator('#teamPop').click(); await page.locator('#teamBtn').click(); }
