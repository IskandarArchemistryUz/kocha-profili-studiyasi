import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* 16.12 (egasi, «Avtomat rakurslar»): Master reja sahnasidan 6 kanon kadr → tasma oynasi → Render «Rakurslar toʻplami»
   (har kadr oʻz asosi, prompti va faktlari bilan). Soxta server — tanga sarflanmaydi. */
const B64 = readFileSync(join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
const API = 'https://api.test', R2 = 'https://r2.test';

test('Master reja: Render tabi → «Rakurslar toʻplami» oynasi (6 kadr) → Render studiyasi toʻplam andozasi bilan', async ({ page }) => {
  test.setTimeout(180_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.filter((b: any) => b.floors > 0).length >= 2, null, { timeout: 60_000 });
  const cam0 = await page.evaluate(() => JSON.stringify((window as any).__mr.scene.getCamera()));
  await page.click('#svcTab-ren');
  await expect(page.locator('#renPick [data-ren-view]')).toHaveCount(2);   // rakurs saqlanmagan: «Joriy koʻrinish» + «Rakurslar toʻplami»
  await page.locator('#renPick [data-ren-view="toplam"]').click();
  const win = page.locator('#rkw');
  await expect(win).toBeVisible({ timeout: 60_000 });
  await expect(win.locator('#rkwGrid .rkw-k')).toHaveCount(6);
  // qoʻshimcha kadrlar: alohida qatorda, sukut boʻyicha belgilanmagan
  await expect(win.locator('#rkwQosh .rkw-k')).toHaveCount(6);
  for (const id of ['kech', 'ichkari', 'kirish', 'tun', 'kesimp', 'akso']) { await expect(win.locator(`#rkwQosh [data-rk="${id}"] img`)).toHaveAttribute('src', /^data:image\/png;base64,/); await expect(win.locator(`[data-rk="${id}"] input`)).not.toBeChecked(); }
  await expect(win.locator('[data-rk="akso"]')).toContainText('Akso');
  for (const id of ['kocha', 'hovli', 'balkon', 'detal', 'dron', 'qush']) await expect(win.locator(`[data-rk="${id}"] img`)).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(win.locator('[data-rk="kocha"]')).toContainText('1,6 m · 28 mm · 2 nuqta');
  await expect(win.locator('[data-rk="dron"]')).toContainText('100 m · 35 mm');
  await expect(page.locator('#rkwSend')).toContainText('6 kadr');
  // kamera avvalgi holatiga qaytdi
  expect(await page.evaluate(() => JSON.stringify((window as any).__mr.scene.getCamera()))).toBe(cam0);
  // bitta kadrni olib tashlash, joriy koʻrinishni qoʻshish
  await win.locator('[data-rk="detal"] input').uncheck();
  await expect(page.locator('#rkwSend')).toContainText('5 kadr');
  await page.click('#rkwCur');
  await expect(win.locator('#rkwGrid .rkw-k')).toHaveCount(7);
  await expect(page.locator('#rkwN')).toHaveText('6 / 13 kadr');
  // qoʻshimchadan bittasini qoʻshish (tun) → 7 kadr
  await win.locator('[data-rk="tun"] input').check();
  await expect(page.locator('#rkwSend')).toContainText('7 kadr');
  // 16.12 (saytda sinov): hamma qoʻshimcha kadrlar → 12 kadr; oxirgilari (kesim, akso) ham studiyaga yetib borsin (avval inbox 10 ta bilan kesilardi)
  for (const k of ['kech', 'ichkari', 'kirish', 'kesimp', 'akso']) await win.locator(`[data-rk="${k}"] input`).check();
  await expect(page.locator('#rkwSend')).toContainText('12 kadr');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/rakurs-oyna.png` });
  await page.click('#rkwSend');
  await page.waitForURL(/render\.html\?p=/, { timeout: 60_000 });
  await expect(page.locator('#rsTpl')).toContainText('Rakurslar toʻplami · 12 kadr', { timeout: 30_000 });
  await expect(page.locator('#rsGo')).toContainText('Render · 12 ta rasm');
  const st = await page.evaluate(() => (window as any).renderStudio.state);
  // 22.12: har kadr tavsifida loyiha pasporti, server chegarasi (1500) ichida
  const hints = await page.evaluate(async () => { const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    return new Promise<string[]>((ok, no) => { const q = db.transaction('cache').objectStore('cache').getAll(); q.onsuccess = () => ok(q.result.filter((r: any) => String(r.k).startsWith('render-src')).flatMap((r: any) => r.v.map((x: any) => x.hint ?? ''))); q.onerror = () => no(q.error); }); });
  expect(hints.length).toBeGreaterThanOrEqual(12); for (const t of hints) { expect(t).toContain('DO NOT ADD'); expect(t.length).toBeLessThanOrEqual(1500); }
  expect(st.andoza).toBe('toplam'); expect(st.toplam).toHaveLength(12); expect(st.src).toBeGreaterThanOrEqual(12); expect(st.A.sty).toBe('foto');
  expect(errs).toEqual([]);
});

async function mock(page: Page): Promise<Record<string, unknown>[]> {
  const posted: Record<string, unknown>[] = [];
  const jobs = new Map<string, { n: number; body: Record<string, unknown> }>();
  const view = (id: string, full: boolean) => {
    const j = jobs.get(id)!, done = j.n >= 2;
    return { id, status: done ? 'done' : 'running', engine: j.body.engine, source: j.body.source, coins: 2, created: new Date(Date.UTC(2026, 11, 16, 9, 0, Number(id))).toISOString(), finished: null, downgraded: false,
      params: { subj: j.body.subj, style: j.body.style, fid: j.body.fid, refs: 0 }, tag: j.body.tag ?? 'x',
      ...(done ? { thumb: `${R2}/get/th/${id}.png`, ...(full ? { out: `${R2}/get/out/${id}.png`, w: 256, h: 256, prompt: '…' } : {}) } : {}) };
  };
  let up = 0;
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 40, trialsLeft: 0, owner: false });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { fast: { coins: 1 }, pro: { coins: 2 }, nb3: { coins: 2 } }, maxSide: 2048, owner: false });
    if (u.pathname === '/render/upload-url') { up++; return json(200, { key: `in/u1/${up}.webp`, url: `${R2}/put/${up}`, method: 'PUT', headers: { 'content-type': 'image/webp' } }); }
    if (u.pathname === '/render/jobs' && m === 'POST') { const b = r.request().postDataJSON(); posted.push(b); const id = String(posted.length); jobs.set(id, { n: 0, body: b }); return json(200, { id, status: 'running', engine: b.engine, coins: 2, downgraded: false }); }
    const jm = /^\/render\/jobs\/(\d+)$/.exec(u.pathname);
    if (jm && jobs.has(jm[1])) { jobs.get(jm[1])!.n++; return json(200, view(jm[1], true)); }
    if (u.pathname === '/render/history') return json(200, { items: [...jobs.keys()].reverse().map(id => view(id, false)) });
    return json(404, {});
  });
  await page.route(`${R2}/**`, async r => {
    const cors = { 'access-control-allow-origin': '*' };
    if (r.request().method() === 'PUT') return r.fulfill({ status: 200, headers: cors, body: '' });
    if (new URL(r.request().url()).pathname.startsWith('/get/')) return r.fulfill({ status: 200, headers: cors, contentType: 'image/png', body: Buffer.from(B64, 'base64') });
    return r.fulfill({ status: 404, headers: cors, body: '' });
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); }, API);
  return posted;
}

test('Render: #/t/ toʻplami — har kadr oʻz asosi, tavsifi (hint) va faktlari bilan, bir bosishda 3 rasm', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.removeItem('ren-mode'); } } catch { /* */ } });
  const posted = await mock(page);
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async b64 => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const mk = (id: string, name: string, hint: string, facts: Record<string, number>) => ({ id, name, from: 'mr', subj: 'reja', t: new Date().toISOString(), img: `data:image/png;base64,${b64}`, w: 256, h: 256, hint, facts });
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: 'render-inbox', v: [
      mk('sK1', 'Loyiha · Koʻcha, odam boʻyi', 'Street view at pedestrian eye level (1.6 m), 28 mm lens.', { floorsMin: 6, floorsMax: 9 }),
      mk('sB1', 'Loyiha · Balkondan', 'View from an upper-floor balcony. FOREGROUND (add): railing, table, two chairs, one person.', { floorsMin: 9, floorsMax: 9 }),
      mk('sD1', 'Loyiha · Dron, qiya', 'Oblique drone view from about 100 m.', { floorsMin: 5, floorsMax: 12, buildings: 40 }),
    ] }); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  }, B64);
  await page.goto('./render.html?asosiy=1#/t/sK1,sB1,sD1');
  await expect(page.locator('#rsTpl')).toContainText('Rakurslar toʻplami · 3 kadr · Fotorealistik kunduz');
  // 16.12 (egasi): «Odamlar bilan» kartasi oʻrniga — toʻplamda hamma kadrga bir xil personajlar
  const ppl = page.locator('#rsRow [data-pop=ppl]');
  await expect(ppl).toBeVisible(); await expect(ppl).toContainText('0');
  await ppl.click(); await expect(page.locator('#ppl')).toBeVisible();
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/toplam-odamlar.png` });
  await page.keyboard.press('Escape'); await expect(page.locator('#ppl')).toHaveCount(0);
  await expect(page.locator('#rsGo')).toContainText('Render · 3 ta rasm');
  await expect(page.locator('#rsGo .ren-price')).toHaveText('6 tanga');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/rakurs-render.png` });
  await page.click('#rsGo');
  await expect.poll(() => posted.length, { timeout: 30_000 }).toBe(3);
  expect(posted.map(p => p.tag)).toEqual(['sK1', 'sB1', 'sD1']);
  expect(posted.map(p => p.style)).toEqual(['foto', 'foto', 'foto']);
  expect(posted.every(p => p.source === 'mr' && !p.view)).toBe(true);
  expect(String(posted[1].hint)).toContain('FOREGROUND (add)');
  expect(posted[2].facts).toEqual({ floorsMin: 5, floorsMax: 12, buildings: 40 });
  expect(new Set(posted.map(p => (p.input as { key: string }).key)).size).toBe(3);   // har kadr — oʻz yuklangan rasmi
  await expect(page.locator('#rsRail .rs-th, #rsRail [data-out]').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#rsTpl')).toHaveCount(0);   // toʻplam tugadi — andoza olib tashlandi
});
