import { test, expect, type Page } from './fx';

/** 01.12 (jamoa ishi): soxta server — /me, /projects/*, /projects/:id/share*, /shared, /collab/:sk*, /link/:token va R2.
    Egasi loyihani ulashadi → muharrir ochadi va saqlaydi → mehmon havola bilan faqat koʻradi. */
const API = 'https://api.test', R2 = 'https://r2.test';
const SK = 'sk_AbCdEfGh12345678', TOKEN = 'tk_AbCdEfGh1234567890abcdef';
interface Row { id: string; type: string; name: string; meta: unknown; version: number; key: string; bytes: number; updated: string }
interface Store { rows: Map<string, Row>; blobs: Map<string, Buffer>; members: Map<string, string>; link: string | null; shared: string | null; mails: string[]; calls: string[] }
const newStore = (): Store => ({ rows: new Map(), blobs: new Map(), members: new Map(), link: null, shared: null, mails: [], calls: [] });

/** who — kirgan foydalanuvchi pochtasi (null — hisobsiz); egasi — ali@mail.uz */
async function mock(page: Page, st: Store, who: string | null): Promise<void> {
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

test('Ulashish: egasi taklif qiladi va havola yoqadi → muharrir saqlaydi → mehmon faqat koʻradi', async ({ page, browser }) => {
  test.setTimeout(180_000);
  const st = newStore();
  await mock(page, st, 'ali@mail.uz');
  page.on('dialog', d => void d.accept());
  await page.goto('./#/yangi');
  await page.waitForURL(/#\/p\/p_/);
  const pid = page.url().split('#/p/')[1];
  await page.waitForFunction(() => !!(window as any).__mr?.store);

  /* egasi: loyiha hali faqat brauzerda — avval bulutga */
  await page.locator('#shareBtn').click();
  const dlg = page.locator('#shareDlg');
  await expect(dlg).toBeVisible();
  await dlg.locator('#shareToCloud').click();
  await expect(dlg.locator('#shareEmail')).toBeVisible({ timeout: 20_000 });
  expect(st.rows.get(pid)).toMatchObject({ version: 1, type: 'master' });

  /* taklif: muharrir */
  await dlg.locator('#shareEmail').fill('Vali@Mail.uz');
  await dlg.locator('#shareRoleNew').selectOption('edit');
  await dlg.locator('#shareAdd').click();
  await expect(dlg.locator('#shareMsg')).toContainText('taklif xati yuborildi');
  await expect(dlg.locator('#shareMembers li')).toHaveCount(1);
  await expect(dlg.locator('#shareMembers li')).toContainText('vali@mail.uz');
  expect(st.mails).toEqual(['Vali@Mail.uz']);
  expect(st.members.get('vali@mail.uz')).toBe('edit');

  /* koʻrish havolasi */
  await dlg.locator('#shareLinkOn').click();
  await expect(dlg.locator('#shareLink')).toHaveValue(new RegExp(`#/l/${TOKEN}$`));
  const linkUrl = await dlg.locator('#shareLink').inputValue();
  await dlg.locator('#shareClose').click();
  await expect(dlg).toHaveCount(0);
  await expect(page.locator('.save')).toContainText('bulutda', { timeout: 20_000 });   // sinxron qayta ulangan

  /* muharrir — boshqa brauzer */
  const base = new URL('.', page.url()).href;
  const c2 = await browser.newContext({ baseURL: base });
  const p2 = await c2.newPage();
  await mock(p2, st, 'vali@mail.uz');
  await p2.goto('./#/');
  const card = p2.locator(`#sharedCards [data-shared-id="${pid}"]`);
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card).toContainText('Muharrir');
  await expect(card).toContainText('ali@mail.uz');
  await card.click();
  await p2.waitForURL(new RegExp(`#/p/${pid}$`), { timeout: 30_000 });
  await p2.waitForFunction(() => !!(window as any).__mr?.store);
  await expect(p2.locator('.save')).toContainText('bulutda', { timeout: 20_000 });
  // oʻzgarish: egasining loyihasiga /collab orqali saqlanadi
  await p2.evaluate(() => (window as any).__mr.store.dispatch({ type: 'rename', name: 'Muharrir oʻzgartirdi' }));
  await expect.poll(() => st.rows.get(pid)?.version, { timeout: 30_000 }).toBe(2);
  expect(st.calls).toContain(`vali@mail.uz POST /collab/${SK}/commit`);
  expect(st.calls.some(c => c.startsWith('vali@mail.uz POST /projects/'))).toBe(false);
  // «Ulashish» — aʼzoga sozlama emas, maʼlumot
  await p2.locator('#shareBtn').click();
  await expect(p2.locator('#shareWho')).toContainText('ali@mail.uz');
  await expect(p2.locator('#shareRole')).toContainText('Muharrir');
  await expect(p2.locator('#shareEmail')).toHaveCount(0);
  await p2.locator('#shareClose').click();
  // loyihalar sahifasida — «ulashilgan» belgisi bilan, «Men bilan ulashilgan» boʻlimida takrorlanmaydi
  await p2.goto('./#/');
  await expect(p2.locator(`[data-pid="${pid}"] [data-shared="edit"]`)).toBeVisible({ timeout: 20_000 });
  await expect(p2.locator('#sharedCards')).toHaveCount(0);
  await c2.close();

  /* mehmon — hisobsiz, havola bilan */
  const c3 = await browser.newContext({ baseURL: base });
  const p3 = await c3.newPage();
  await mock(p3, st, null);
  await p3.goto(linkUrl);
  await p3.waitForURL(new RegExp(`#/p/${pid}$`), { timeout: 30_000 });
  await p3.waitForFunction(() => !!(window as any).__mr?.store);
  await expect(p3.locator('.save')).toContainText('faqat koʻrish', { timeout: 20_000 });
  const before = st.rows.get(pid)!.version;
  await p3.evaluate(() => (window as any).__mr.store.dispatch({ type: 'rename', name: 'Mehmon buzmoqchi' }));
  await p3.waitForTimeout(6000);   // sinxron kechikishi 4 s — hech narsa ketmasligi kerak
  expect(st.rows.get(pid)!.version).toBe(before);
  expect(st.calls.filter(c => c.startsWith('mehmon') && !c.includes(' GET '))).toEqual([]);
  await c3.close();

  /* havola oʻchirilsa — ishlamaydi */
  st.link = null;
  const c4 = await browser.newContext({ baseURL: base });
  const p4 = await c4.newPage();
  await mock(p4, st, null);
  await p4.goto(linkUrl);
  await p4.waitForURL(/#\/$/, { timeout: 30_000 });
  await c4.close();
});

test('Ulashish: izohchi saqlay olmaydi; taklif qilinmagan odamga loyiha ochilmaydi', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const st = newStore();
  await mock(page, st, 'ali@mail.uz');
  await page.goto('./#/yangi');
  await page.waitForURL(/#\/p\/p_/);
  const pid = page.url().split('#/p/')[1];
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.locator('#shareBtn').click();
  await page.locator('#shareToCloud').click();
  await page.locator('#shareEmail').fill('sami@mail.uz');
  await page.locator('#shareAdd').click();
  await expect(page.locator('#shareMembers li')).toHaveCount(1);
  expect(st.members.get('sami@mail.uz')).toBe('comment');
  const base = new URL('.', page.url()).href;

  const c2 = await browser.newContext({ baseURL: base });
  const p2 = await c2.newPage();
  await mock(p2, st, 'sami@mail.uz');
  await p2.goto(`./#/s/${SK}`);
  await p2.waitForURL(new RegExp(`#/p/${pid}$`), { timeout: 30_000 });
  await p2.waitForFunction(() => !!(window as any).__mr?.store);
  await expect(p2.locator('.save')).toContainText('faqat koʻrish', { timeout: 20_000 });
  await p2.evaluate(() => (window as any).__mr.store.dispatch({ type: 'rename', name: 'Izohchi' }));
  await p2.waitForTimeout(6000);
  expect(st.rows.get(pid)!.version).toBe(1);
  expect(st.calls.filter(c => c.startsWith('sami') && c.includes('POST'))).toEqual([]);
  await c2.close();

  const c3 = await browser.newContext({ baseURL: base });
  const p3 = await c3.newPage();
  await mock(p3, st, 'gani@mail.uz');
  await p3.goto(`./#/s/${SK}`);
  await p3.waitForURL(/#\/$/, { timeout: 30_000 });
  await expect(p3.locator('#sharedCards')).toHaveCount(0);
  await c3.close();
});

test('Ulashish: tor ekranda (1024 px) belgi oʻrniga «Sozlamalar» menyusida', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await mock(page, newStore(), 'ali@mail.uz');
  await page.goto('./#/yangi');
  await page.waitForURL(/#\/p\/p_/);
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await expect(page.locator('#shareBtn')).toBeHidden();
  await page.locator('#prefPop').click();
  await expect(page.locator('#shareMenu')).toBeVisible();
  await page.locator('#shareMenu').click();
  await expect(page.locator('#shareDlg #shareToCloud')).toBeVisible();
  // oyna tor ekranga sigʻadi
  const b = await page.locator('#shareDlg').boundingBox();
  expect(b!.x).toBeGreaterThanOrEqual(0); expect(b!.x + b!.width).toBeLessThanOrEqual(1024);
});
