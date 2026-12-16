import { test, expect, type Page, pickLang, themeToggle } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FIX = join(process.cwd(), 'tests/e2e/fixtures/terrarium.png');
// 11.12: sodda koʻrinish yagona; bu fayl eski uch ustunli koʻrinishni tekshiradi (PR gacha yangi koʻrinishga koʻchiriladi)
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { try { localStorage.setItem('ren-ui-test', 'eski'); } catch { /* */ } }); });
const B64 = readFileSync(FIX).toString('base64');

async function open(page: Page, errs: string[]): Promise<void> {
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => { errs.push(`dialog: ${d.message()}`); void d.dismiss(); });
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load|status of 40[12]/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('kps_air'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#renRight');   // 22.11: xizmat eshik orqali (dinamik) yuklanadi — baza ochilguncha kutamiz
}

/** 13.11 (Render 1-bosqich): soxta server — /render/* va R2. Kalit yoʻq, hamma render serverda, tanga bilan. */
const API = 'https://api.test', R2 = 'https://r2.test';
interface Hits { uploads: { type: string; bytes: number }[]; puts: string[]; jobs: Record<string, unknown>[]; polls: number }
async function mockServer(page: Page, o: { enabled?: boolean; balance?: number; real?: boolean } = {}): Promise<Hits> {
  const hits: Hits = { uploads: [], puts: [], jobs: [], polls: 0 };
  const jobs = new Map<string, { n: number; body: Record<string, unknown> }>();
  const view = (id: string, full: boolean) => {
    const j = jobs.get(id)!, done = j.n >= 2;
    return { id, status: done ? 'done' : 'running', engine: j.body.engine, source: j.body.source, coins: 4, created: new Date(Date.UTC(2026, 10, 13, 10, 0, Number(id))).toISOString(), finished: null, downgraded: false,
      params: { subj: j.body.subj, style: j.body.style, fid: j.body.fid, refs: ((j.body.refs as unknown[]) ?? []).length }, tag: j.body.tag ?? 'x',
      ...(done ? { thumb: `${R2}/get/th/${id}.webp`, ...(full ? { out: `${R2}/get/out/${id}.png`, w: 256, h: 256, prompt: 'INPUT: … GEOMETRY …' } : {}) } : {}) };
  };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: o.balance ?? 20, trialsLeft: 1, owner: false });
    if (u.pathname === '/render/config') return json(200, { enabled: o.enabled !== false, message: o.enabled === false ? 'Render vaqtincha ishlamayapti' : null, engines: { fast: { coins: 1 }, pro: { coins: 2 }, pro4k: { coins: 4 }, nb3: { coins: 2 }, ...(o.real ? { real3: { coins: 8, lab: true }, real4: { coins: 12, lab: true } } : {}) }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner: !!o.real, parallel: 2 });
    if (u.pathname === '/render/upload-url') { const b = r.request().postDataJSON(); hits.uploads.push(b); return json(200, { key: `in/u1/${hits.uploads.length}.webp`, url: `${R2}/put/${hits.uploads.length}`, method: 'PUT', headers: { 'content-type': b.type } }); }
    if (u.pathname === '/render/jobs' && m === 'POST') {
      const b = r.request().postDataJSON(); hits.jobs.push(b);
      if ((o.balance ?? 20) < 4) return json(402, { error: 'insufficient', message: 'tanga yetarli emas', need: 4, balance: o.balance });
      const id = String(hits.jobs.length); jobs.set(id, { n: 0, body: b });
      return json(200, { id, status: 'running', engine: b.engine, coins: 4, downgraded: false, balance: 16 });
    }
    const jm = /^\/render\/jobs\/(\d+)$/.exec(u.pathname);
    if (jm && jobs.has(jm[1])) { hits.polls++; jobs.get(jm[1])!.n++; return json(200, view(jm[1], true)); }
    if (u.pathname === '/render/history') return json(200, { items: [...jobs.keys()].reverse().map(id => view(id, false)) });
    return json(404, {});
  });
  await page.route(`${R2}/**`, async r => {
    const u = new URL(r.request().url()), cors = { 'access-control-allow-origin': '*' };
    if (r.request().method() === 'PUT') { hits.puts.push(r.request().headers()['content-type']); return r.fulfill({ status: 200, headers: cors, body: '' }); }
    if (u.pathname.startsWith('/get/')) return r.fulfill({ status: 200, headers: cors, contentType: 'image/png', body: Buffer.from(B64, 'base64') });
    return r.fulfill({ status: 404, headers: cors, body: '' });
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); }, API);
  return hits;
}

test('Render studiyasi: kalitsiz — server navbati, R2 ga yuklash, 2 variant, holat soʻrovi, solishtirish, Chizmadonga', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = [];
  const hits = await mockServer(page);
  await open(page, errs);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('.eko .svc a[data-svc=ren]')).toHaveClass(/on/);
  await expect(page.locator('.ren-hello')).toBeVisible();
  // kalit va provayder maydonlari yoʻq
  await expect(page.locator('#renKey, #prov, #renModel, .ren-key')).toHaveCount(0);
  // asos rasm — fayldan
  await page.locator('#srcFile').click();
  await page.locator('#renFile').setInputFiles(FIX);
  await expect(page.locator('.ren-base img')).toBeVisible();
  await expect(page.locator('.ren-frame .ren-img')).toBeVisible();
  await expect(page.locator('#srcPick')).toContainText('1');
  // referens — material
  await page.locator('#refAdd').click();
  await page.locator('#renFile').setInputFiles(FIX);
  await expect(page.locator('.ren-refs .ref')).toHaveCount(1);
  await page.locator('.ren-refs .ref .role').click();
  await page.locator('.ren-refs .ren-menu button', { hasText: 'Material' }).click();
  await expect(page.locator('.ren-refs .ref .role')).toContainText('Material');
  // sozlamalar
  await page.locator('#subj button', { hasText: 'Bitta bino' }).click();
  await page.locator('#sty [data-sty=toshkent]').click();
  await page.locator('#fid button', { hasText: 'Muvozanat' }).click();
  await page.locator('#nVar button', { hasText: '2' }).click();
  await expect(page.locator('#eng button')).toHaveCount(4);
  await expect(page.locator('#eng [data-eng=pro] code')).toHaveText('2');
  await expect(page.locator('#eng [data-eng=nb3]')).toContainText('Nano Banana 3');
  await expect(page.locator('#eng [data-eng=nb3] code')).toHaveText('2');
  await page.locator('#eng [data-eng=pro4k]').click();
  await expect(page.locator('#renGo')).toContainText('2 variant');
  await expect(page.locator('#renGo .ren-price')).toHaveText('8 tanga');
  await page.locator('#renGo').click();
  await expect(page.locator('#renView')).toBeVisible({ timeout: 40_000 });
  // asos va referens bir martadan yuklandi (WebP, R2 ga toʻgʻridan-toʻgʻri); ikki ish
  expect(hits.uploads.map(u => u.type)).toEqual(['image/webp', 'image/webp']);
  expect(hits.puts).toEqual(['image/webp', 'image/webp']);
  expect(hits.jobs).toHaveLength(2);
  expect(hits.jobs[0]).toMatchObject({ engine: 'pro4k', subj: 'bino', style: 'toshkent', fid: 'muvozanat', source: 'fayl', input: { key: 'in/u1/1.webp' }, refs: [{ key: 'in/u1/2.webp', role: 'material' }] });
  expect(JSON.stringify(hits.jobs[0])).not.toMatch(/prompt|key":"sk|gemini|openai/i);
  expect(hits.polls).toBeGreaterThanOrEqual(4);
  await expect(page.locator('#vMode button[aria-pressed=true]')).toContainText('solishtirish');
  await expect(page.locator('.ren-va .ren-gal button')).toHaveCount(2);
  await expect(page.locator('.ren-va dd code')).toHaveText('GPT Image 2 · 4K');
  await page.screenshot({ path: 'test-results/render-natija.png' });
  // kattalashtirish ×2 — tayyor natijadan (from), yangi natija sifatida ochiladi
  await expect(page.locator('#vUp button')).toHaveCount(3);
  await page.locator('#vUp [data-up=up2]').click();
  await expect(page.locator('.ren-vh .nm b')).toContainText('×2', { timeout: 30_000 });
  expect(hits.jobs.at(-1)).toMatchObject({ engine: 'up2', from: expect.stringMatching(/^[12]$/) });
  // 18.11: kattalashtirish usuli — standart «Aniq»; «Muvozanat» ×3 → Clarity (um3), tanlov eslab qolinadi
  await expect(page.locator('#vUpM [data-upm=a]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#vUpM [data-upm=r]')).toHaveCount(0);   // 16.12: Realizm — dvigatel konfigda boʻlmasa koʻrinmaydi
  await page.locator('#vUpM [data-upm=m]').click();
  await expect(page.locator('#vUp [data-up=um3]')).toBeVisible();
  await page.locator('#vUp [data-up=um3]').click();
  await expect(page.locator('.ren-vh .nm b')).toContainText('×3 · Muvozanat', { timeout: 30_000 });
  expect(hits.jobs.at(-1)).toMatchObject({ engine: 'um3' });
  expect(await page.evaluate(() => localStorage.getItem('ren-up-mode'))).toBe('m');
  await expect(page.locator('.ren-va .ren-gal button')).toHaveCount(4);
  await page.locator('.ren-va .ren-gal button').first().click();
  await page.setViewportSize({ width: 1024, height: 768 }); await page.screenshot({ path: 'test-results/render-viewer-1024.png' }); await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#vMode button', { hasText: 'Yonma-yon' }).click();
  await expect(page.locator('.ren-yon figure')).toHaveCount(2);
  // referens qilish va orqaga
  await page.locator('#vRef').click();
  await expect(page.locator('.ren-refs .ref')).toHaveCount(2);
  await page.locator('#vBack').click();
  await expect(page.locator('#renGal button')).toHaveCount(4);
  await page.locator('#stView button', { hasText: 'Solishtirish' }).click();
  await expect(page.locator('.ren-frame .ren-cmp')).toBeVisible();
  await page.screenshot({ path: 'test-results/render-studiya.png' });
  // saqlanish: kesh (eskiz) + server tarixi — takrorlanmaydi
  await page.reload();
  await expect(page.locator('#renGal button')).toHaveCount(4);
  await page.waitForTimeout(600);
  await expect(page.locator('#renGal button')).toHaveCount(4);
  await expect(page.locator('.ren-refs .ref')).toHaveCount(2);
  await expect(page.locator('#sty [data-sty=toshkent]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#eng [data-eng=pro4k]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => localStorage.getItem('kps_air'))).toBeNull();
  // tungi rejim va planshet
  await themeToggle(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.screenshot({ path: 'test-results/render-dark-1024.png' });
  // Chizmadonga
  await page.locator('#renGal button').first().click();
  await page.locator('#vChz').click();
  await expect(page).toHaveURL(/#\/p\/[\w-]+\/chizmadon$/, { timeout: 20_000 });
  await expect(page.locator('.gx.ch')).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => localStorage.getItem('ks-chz-inbox'))).toBeNull();
  expect(errs).toEqual([]);
});

test('Render: server kalitsiz — «Render vaqtincha ishlamayapti», tugma oʻchiq', async ({ page }) => {
  const errs: string[] = [];
  const hits = await mockServer(page, { enabled: false });
  await open(page, errs);
  await page.locator('#srcFile').click();
  await page.locator('#renFile').setInputFiles(FIX);
  await expect(page.locator('#renOff')).toHaveText('Render vaqtincha ishlamayapti');
  await expect(page.locator('#renGo')).toBeDisabled();
  expect(hits.uploads).toHaveLength(0);
  expect(errs).toEqual([]);
});

test('Render: tanga yetmasa — xabar va «Tanga sotib olish»', async ({ page }) => {
  const errs: string[] = [];
  const hits = await mockServer(page, { balance: 1 });
  await open(page, errs);
  await page.locator('#srcFile').click();
  await page.locator('#renFile').setInputFiles(FIX);
  await page.locator('#eng [data-eng=pro4k]').click();
  await page.locator('#renGo').click();
  await expect(page.locator('#renErr')).toContainText('Tanga yetmaydi: kerak 4, hisobingizda 1');
  await expect(page.locator('#renBuy')).toBeVisible();
  expect(hits.jobs).toHaveLength(1);
  expect(errs).toEqual([]);
});

test('boshqa xizmatdan yuborilgan kadr asos rasm boʻlib ochiladi (#/s/<id>), inglizcha', async ({ page }) => {
  const errs: string[] = [];
  await open(page, errs);
  await page.evaluate(async b64 => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: 'render-src', v: [{ id: 'sMR1', name: 'Oliy Himmat · 3D', from: 'mr', subj: 'reja', t: new Date().toISOString(), img: `data:image/png;base64,${b64}`, w: 256, h: 256 }], t: Date.now() }); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  }, B64);
  await page.goto('./render.html?asosiy=1#/s/sMR1');
  await expect(page.locator('.ren-base .cap')).toContainText('Oliy Himmat · 3D');
  await expect(page.locator('#subj button[aria-pressed=true]')).toHaveText('Master reja');
  await pickLang(page, 'en');
  await expect(page.locator('#renRight .ttl')).toHaveText('Render');
  await expect(page.locator('#srcFile')).toHaveText('From file');
  expect(errs).toEqual([]);
});

test('Koʻchasoz B kesimidan «Render studiyasiga» — toza kesim, «Koʻcha kesimi», qavatlar soni', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g/, r => r.abort());
  await page.goto('./kochasoz.html?asosiy=1#/b');
  await page.waitForFunction(() => (window as any).__ks?.id === 'b');
  await page.locator('.ws-b main .seg').first().locator('button', { hasText: 'Kesim' }).click();
  await page.evaluate(() => (window as any).__ks.m.inst.setState({ bL: 4, bR: 30, eL: 'bino', eR: 'bino' }));
  await page.click('[data-ksexp]');
  await page.locator('.ks-menu [role=menuitem]', { hasText: 'Render studiyasiga' }).click();
  await expect(page).toHaveURL(/render\.html/, { timeout: 20_000 });
  await page.click('#pwNew'); await expect(page).toHaveURL(/render\.html\?p=s_\w+#\/s\//, { timeout: 20_000 });   // 22.11: Render eshigi
  await expect(page.locator('#subj button[aria-pressed=true]')).toHaveText('Koʻcha kesimi');
  await expect(page.locator('.ren-base .cap code')).toHaveText(/^2400×\d+$/);
  // Koʻchasoz ekrani avvalgi holatda qolgan (noCap saqlanmaydi)
  expect(await page.evaluate(() => JSON.stringify(localStorage)).then(t => t.includes('noCap'))).toBe(false);
  const src = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const v: any = await new Promise((ok, no) => { const q = db.transaction('cache').objectStore('cache').get(`render-src@${new URLSearchParams(location.search).get('p')}`); q.onsuccess = () => ok(q.result?.v); q.onerror = () => no(q.error); });
    const s = v[0], im = new Image(); im.src = s.img; await im.decode();
    return { subj: s.subj, facts: s.facts, w: im.naturalWidth, h: im.naturalHeight };
  });
  expect(src.subj).toBe('kesim');
  // eksportda bino uzilishsiz, toʻliq balandlikda chiziladi — ikkala tomon qavati ham yuboriladi; kadr yuqoriga choʻziladi
  expect(src.facts).toEqual({ floorsLeft: 4, floorsRight: 30 });
  expect(src.h).toBeGreaterThan(src.w * 0.6);
  expect(errs).toEqual([]);
});

test('16.12 prototip: Koʻchasoz rejasidan Render — zona ID-xaritasi va pasporti, Nano Banana 3, «zonalar» referensi', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g/, r => r.abort());
  await page.goto('./kochasoz.html?asosiy=1#/b');
  await page.waitForFunction(() => (window as any).__ks?.id === 'b');
  await page.waitForFunction(() => ((window as any).__ks.m.inst.state.TPL ?? []).some((x: any) => x[0] === 'Magistral · tramvayli'));
  const hits = await mockServer(page);   // Koʻchasoz ochilgandan keyin — eksport darvozasi hisobsiz (kesim sinovidagidek), Render esa soxta server bilan
  await page.evaluate(() => { const I = (window as any).__ks.m.inst, T = I.state.TPL.find((x: any) => x[0] === 'Magistral · tramvayli'); I.setState({ els: T[2], rl: T[2].reduce((a: number, e: any) => a + e[1], 0), tplName: T[0], view: 1, PL: [], U: [], sel: 0 }); });
  await expect(page.locator('.ws-b svg[role=img] [data-zn^="x"]').first()).toBeAttached();   // uzluksiz oʻtish joyi zona belgisi bilan
  // ID-xarita: asos bilan bir xil kadr, har zona oʻz rangida, oʻtish joyi oq
  const z = await page.evaluate(async () => {
    const p = await (window as any).__ksZona(document.querySelector('.ws-b svg[role=img]'), (window as any).__ks.m.inst.state.els, 1200);
    const im = new Image(); im.src = p.map; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d')!; g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, cols = new Set<string>();
    for (let i = 0; i < d.length; i += 4 * 97) cols.add(`${d[i]},${d[i + 1]},${d[i + 2]}`);
    return { w: p.w, mw: im.naturalWidth, cols: cols.size, white: cols.has('255,255,255'), text: p.text as string, n: p.zones.length };
  });
  expect(z.mw).toBe(z.w); expect(z.white).toBe(true); expect(z.cols).toBeGreaterThan(z.n / 2);
  expect(z.text).toMatch(/^ZONES from left to right/); expect(z.text).toContain('V1'); expect(z.text).toContain('R2');   // velo yoʻlak va tramvay izlari ID bilan
  await page.click('[data-ksexp]');
  await expect(page.locator('.ks-menu [role=menuitem]', { hasText: 'Chizmadonga' })).toBeVisible();
  await page.locator('.ks-menu [role=menuitem]', { hasText: 'zona xaritasi bilan' }).click();
  await expect(page).toHaveURL(/render\.html/, { timeout: 20_000 });
  await page.click('#pwNew'); await expect(page).toHaveURL(/render\.html\?p=s_\w+#\/s\//, { timeout: 20_000 });
  await expect(page.locator('#subj button[aria-pressed=true]')).toHaveText('Master reja');
  await expect(page.locator('#eng [data-eng=nb3]')).toHaveAttribute('aria-pressed', 'true');   // Nano Banana 3 oʻzi tanlanadi
  await page.locator('#renGo').click();
  await expect.poll(() => hits.jobs.length, { timeout: 20_000 }).toBe(1);
  const body = hits.jobs[0] as { refs: { role: string }[]; hint?: string; engine: string; subj: string };
  expect(body.refs.map(r => r.role)).toEqual(['zonalar']);
  expect(body.hint).toBe(z.text); expect(body.engine).toBe('nb3'); expect(body.subj).toBe('reja');
  expect(errs).toEqual([]);
});

test('Koʻchasoz varagʻidan «Render studiyasiga» — kesim asos rasm boʻladi', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g/, r => r.abort());
  await page.goto('./kochasoz.html?asosiy=1#/varaq');
  await expect(page.locator('.ws-varaq svg[role=img]')).toBeVisible();
  await page.locator('.ws-varaq button[data-ren]').click();
  await expect(page).toHaveURL(/render\.html/, { timeout: 20_000 });
  // 22.11: alohida Koʻchasozdan — Render eshigi: rasm qaysi loyihada ochilishi tanlanadi (manzildagi #/s/ saqlanadi)
  await page.click('#pwNew'); await expect(page).toHaveURL(/render\.html\?p=s_\w+#\/s\//, { timeout: 20_000 });
  await expect(page.locator('.ren-base .fr')).toHaveText('Koʻchasoz');
  await expect(page.locator('#subj button[aria-pressed=true]')).toHaveText('Koʻcha');
  await expect(page.locator('.ren-base .cap code')).toHaveText(/^2400×\d+$/);
  expect(errs).toEqual([]);
});

test('20.11 Odamlar: personaj tanlovi — fasl, bitta personaj va «Oila» guruhi referens boʻladi (rol «Odamlar»)', async ({ page }) => {
  const errs: string[] = [];
  await mockServer(page);
  await open(page, errs);
  await page.locator('#pplAdd').click();
  await expect(page.locator('#ppl [data-persona]')).toHaveCount(13);
  await page.locator('#pplFasl [data-fasl=qish]').click();
  await expect(page.locator('#ppl [data-persona=erkak] img')).toHaveAttribute('src', 'personajlar/erkak_qish.webp');
  await page.locator('#ppl [data-persona=erkak]').click();
  await expect(page.locator('.ren-refs .ref')).toHaveCount(1);
  await expect(page.locator('.ren-refs .ref .role').first()).toContainText('Odamlar');
  await expect(page.locator('#ppl [data-pgroup=Oila]')).toBeDisabled();   // 1 + 4 > 4
  await page.locator('.ren-refs .ref .del').first().click();
  await expect(page.locator('#ppl [data-pgroup=Oila]')).toBeEnabled();
  await page.locator('#ppl [data-pgroup=Oila]').click();
  await expect(page.locator('.ren-refs .ref')).toHaveCount(4);
  await expect(page.locator('#ppl')).toHaveCount(0);   // 4/4 — tanlov yopildi
  expect(errs).toEqual([]);
});

test('21.11 Foto+: Pro + foto uslubida koʻrinadi, narxga Ijodiy ×2 qoʻshiladi; grafik uslubda yashirin', async ({ page }) => {
  const errs: string[] = [];
  await mockServer(page);
  await open(page, errs);
  await page.locator('#eng [data-eng=pro]').click();
  await page.locator('#sty [data-sty=foto]').click();
  const plus = page.locator('#renPlus');
  await expect(plus).toBeVisible();
  const before = await page.locator('#renGo .ren-price').textContent();
  await plus.click();
  await expect(plus).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#renGo .ren-price')).not.toHaveText(before ?? '');
  await page.locator('#sty [data-sty=kollaj]').click();
  await expect(page.locator('#renPlus')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('16.12 prototip: «Realizm» kattalashtirish usuli — dvigatel konfigda boʻlsa (egasi): ×3 / ×4, natija nomida «Realizm»', async ({ page }) => {
  const errs: string[] = [];
  const hits = await mockServer(page, { real: true });
  await open(page, errs);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#srcFile').click();
  await page.locator('#renFile').setInputFiles(FIX);
  await expect(page.locator('.ren-base img')).toBeVisible();
  await page.locator('#nVar button', { hasText: '1' }).click();
  await page.locator('#renGo').click();
  await expect(page.locator('#renView')).toBeVisible({ timeout: 40_000 });
  await page.locator('#vUpM [data-upm=r]').click();
  await expect(page.locator('#vUpM [data-upm=r]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#vUp button')).toHaveCount(2);
  await page.locator('#vUp [data-up=real3]').click();
  await expect(page.locator('.ren-vh .nm b')).toContainText('×3 · Realizm', { timeout: 30_000 });
  expect(hits.jobs.at(-1)).toMatchObject({ engine: 'real3', from: expect.stringMatching(/^\d+$/) });
  expect(await page.evaluate(() => localStorage.getItem('ren-up-mode'))).toBe('r');
  await page.screenshot({ path: 'test-results/render-realizm.png' });
  expect(errs).toEqual([]);
});
