import { test, expect, type Page } from './fx';

/* 16.12 (egasi: «zonalarga oʻz ID si», «faqat kesim emas, tepadan koʻrinishi ham Render, Master reja va Chizmadonga»):
   Koʻchasoz rejasi → Render: toza rasm + zona ID-xaritasi (bir xil kadr) + zona pasporti; Render tekshiruvi uchun zona va
   oʻtish xaritalari (zmap). Oʻtish joyi trotuardan trotuargacha uzluksiz (velo, yashil tasma, ajratuvchi ustidan ham). Soxta server. */
const API = 'https://api.test', R2 = 'https://r2.test';
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

async function mock(page: Page): Promise<Record<string, unknown>[]> {
  const jobs: Record<string, unknown>[] = [];
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 20, trialsLeft: 1, owner: false });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { fast: { coins: 1 }, pro: { coins: 2 }, nb3: { coins: 2 }, nb3m: { coins: 2 } }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner: false, parallel: 2 });
    if (u.pathname === '/render/upload-url') return json(200, { key: `in/u1/${Math.random().toString(36).slice(2, 8)}.webp`, url: `${R2}/put/1`, method: 'PUT', headers: { 'content-type': 'image/webp' } });
    if (u.pathname === '/render/jobs' && m === 'POST') { jobs.push(r.request().postDataJSON()); return json(200, { id: String(jobs.length), status: 'running', engine: 'nb3', coins: 2, downgraded: false, balance: 18 }); }
    if (/^\/render\/jobs\/\d+$/.test(u.pathname)) return json(200, { id: u.pathname.split('/').pop(), status: 'running', engine: 'nb3', coins: 2, created: new Date().toISOString(), params: { refs: 1 }, tag: 'x' });
    if (u.pathname === '/render/history') return json(200, { items: [] });
    return json(404, {});
  });
  await page.route(`${R2}/**`, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'image/png', body: r.request().method() === 'PUT' ? '' : PNG1 }));
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); }, API);
  return jobs;
}

test('16.12 Koʻchasoz rejasidan Render — zona ID-xaritasi, pasport va tekshiruv xaritalari, Nano Banana 3, «zonalar» referensi; Chizmadonga varaq', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g/, r => r.abort());
  await page.goto('./kochasoz.html?asosiy=1#/b');
  await page.waitForFunction(() => (window as any).__ks?.id === 'b');
  await page.waitForFunction(() => ((window as any).__ks.m.inst.state.TPL ?? []).some((x: any) => x[0] === 'Magistral · tramvayli'));
  const jobs = await mock(page);   // Koʻchasoz ochilgandan keyin — eksport darvozasi hisobsiz (kesim sinovidagidek)
  await page.evaluate(() => { const I = (window as any).__ks.m.inst, T = I.state.TPL.find((x: any) => x[0] === 'Magistral · tramvayli'); I.setState({ els: T[2], rl: T[2].reduce((a: number, e: any) => a + e[1], 0), tplName: T[0], view: 1, PL: [], U: [], sel: 0 }); });
  await expect(page.locator('.ws-b svg[role=img] [data-zn^="x"]').first()).toBeAttached();   // uzluksiz oʻtish joyi zona belgisi bilan
  // ID-xarita: asos bilan bir xil kadr, har zona oʻz rangida, oʻtish joyi oq; tekshiruv xaritalari ham shu oʻlchamda
  const z = await page.evaluate(async () => {
    const p = await (window as any).__ksZona(document.querySelector('.ws-b svg[role=img]'), (window as any).__ks.m.inst.state.els, 1200, true);
    const px = async (u: string) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d')!; g.drawImage(im, 0, 0); return { w: c.width, d: g.getImageData(0, 0, c.width, c.height).data }; };
    const [m, zo, ot] = await Promise.all([px(p.map), px(p.chk.zona), px(p.chk.otish)]);
    const cols = new Set<string>(); for (let i = 0; i < m.d.length; i += 4 * 97) cols.add(`${m.d[i]},${m.d[i + 1]},${m.d[i + 2]}`);
    let white = 0; for (let i = 0; i < ot.d.length; i += 4) if (ot.d[i] > 128) white++;
    return { w: p.w, mw: m.w, zw: zo.w, ow: ot.w, cols: cols.size, white: cols.has('255,255,255'), crossPx: white, text: p.text as string, n: p.zones.length, ids: p.zones.map((x: any) => x.id) };
  });
  expect([z.mw, z.zw, z.ow]).toEqual([z.w, z.w, z.w]); expect(z.white).toBe(true); expect(z.cols).toBeGreaterThan(z.n / 2);
  expect(z.crossPx).toBeGreaterThan(1000);
  expect(z.text).toMatch(/^ZONES from left to right/); expect(z.text).toContain('V1'); expect(z.text).toContain('R2');   // velo yoʻlak va tramvay izlari ID bilan
  expect(new Set(z.ids).size).toBe(z.n);

  await page.click('[data-ksexp]');
  await expect(page.locator('.ks-menu [role=menuitem]', { hasText: 'varaq sifatida' })).toBeVisible();   // reja Chizmadonga varaq boʻlib
  await page.locator('.ks-menu [role=menuitem]', { hasText: 'zona xaritasi bilan' }).click();
  await expect(page).toHaveURL(/render\.html/, { timeout: 20_000 });
  await page.click('#pwNew'); await expect(page).toHaveURL(/render\.html\?p=s_\w+#\/s\//, { timeout: 20_000 });
  await expect(page.locator('#rsGo')).toBeEnabled({ timeout: 20_000 });   // asos qutidan loyihaga olindi
  const src = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const v: any = await new Promise((ok, no) => { const q = db.transaction('cache').objectStore('cache').get(`render-src@${new URLSearchParams(location.search).get('p')}`); q.onsuccess = () => ok(q.result?.v); q.onerror = () => no(q.error); });
    const s = v[0];
    return { from: s.from, subj: s.subj, mask: !!s.mask, hint: s.hint as string, zmap: s.zmap ? { zona: s.zmap.zona.slice(0, 22), otish: s.zmap.otish.slice(0, 22), n: s.zmap.zones.length, z0: s.zmap.zones[0] } : null };
  });
  expect([src.from, src.subj, src.mask]).toEqual(['ks', 'reja', true]);
  expect(src.hint).toBe(z.text);
  expect(src.zmap).toMatchObject({ zona: 'data:image/png;base64,', otish: 'data:image/png;base64,', n: z.n });
  expect(Object.keys(src.zmap!.z0).sort()).toEqual(expect.arrayContaining(['c', 'id', 't']));

  await page.locator('#rsGo').click();
  await expect.poll(() => jobs.length, { timeout: 20_000 }).toBe(1);
  const body = jobs[0] as { refs: { role: string }[]; hint?: string; engine: string; subj: string };
  expect(body.refs.map(r => r.role)).toEqual(['zonalar']);
  expect(body.hint).toBe(z.text); expect(body.engine).toBe('nb3'); expect(body.subj).toBe('reja');
  expect(errs).toEqual([]);
});
