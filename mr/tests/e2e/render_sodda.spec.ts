import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/* 11.12 (egasi: «1-2-5-6-8») — Render «sodda» koʻrinishi prototipi: bitta yozish qatori, andoza kartalari,
   Sahna | Taxta, natija ustida asboblar, «/» koʻnikmalar. 23:03: «Avvalgi» yoʻq; Animatsiya va rasmli uslublar. Soxta server — tanga sarflanmaydi. */
const B64 = readFileSync(join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
const API = 'https://api.test', R2 = 'https://r2.test';

async function mock(page: Page, o: { vid?: boolean; owner?: boolean; muse?: boolean } = {}): Promise<Record<string, unknown>[]> {
  const posted: Record<string, unknown>[] = [];
  const jobs = new Map<string, { n: number; body: Record<string, unknown> }>();
  const view = (id: string, full: boolean) => {
    const j = jobs.get(id)!, done = j.n >= 2;
    return { id, status: done ? 'done' : 'running', engine: j.body.engine, source: j.body.source, coins: 2, created: new Date(Date.UTC(2026, 11, 11, 17, 0, Number(id))).toISOString(), finished: null, downgraded: false,
      params: { subj: j.body.subj, style: j.body.style, fid: j.body.fid, refs: 0 }, tag: j.body.tag ?? 'x',
      ...(done ? { thumb: `${R2}/get/th/${id}.png`, ...(full ? { out: `${R2}/get/out/${id}.png`, w: 256, h: 256, prompt: '…' } : {}) } : {}) };
  };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 40, trialsLeft: 0, owner: false });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { ...(o.vid === false ? {} : { magi2: { coins: 5 }, hwan: { coins: 8 } }), ...(o.muse ? { muse2: { coins: 4 }, vup: { coins: 1 }, vup4k: { coins: 3 } } : {}), fast: { coins: 1 }, pro: { coins: 2 }, pro4k: { coins: 4 }, nb3: { coins: 2 }, up2: { coins: 1 } }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner: !!o.owner, parallel: 4 });
    if (u.pathname === '/render/upload-url') return json(200, { key: 'in/u1/1.webp', url: `${R2}/put/1`, method: 'PUT', headers: { 'content-type': 'image/webp' } });
    if (u.pathname === '/render/jobs' && m === 'POST') { const b = r.request().postDataJSON(); posted.push(b); const id = String(posted.length); jobs.set(id, { n: 0, body: b }); return json(200, { id, status: 'running', engine: b.engine, coins: 2, downgraded: false, balance: 38 }); }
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

test('Animatsiya tanlangan toʻliq kadr va alohida tavsifni oladi', async ({ page }) => {
  const posted = await mock(page);
  const requested: string[] = [];
  await page.route(`${API}/render/jobs/8*`, async r => {
    const job = new URL(r.request().url()).pathname.split('/').pop()!;
    requested.push(job);
    await r.fulfill({ headers: { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' },
      json: { id: job, status: 'done', out: `${R2}/get/out/${job}.png` } });
  });
  await page.goto('./render.html?asosiy=1');
  await page.locator('#rsStart').waitFor();
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const t = new Date().toISOString(), c = document.createElement('canvas');
    c.width = 140; c.height = 80;
    const src = { id: 's1', name: 'Asos', from: 'mr', subj: 'reja', hint: 'View from inside a living room, eye height 1.5 m', t, img: c.toDataURL(), w: c.width, h: c.height };
    c.width = c.height = 12;
    const outs = ['81', '82'].map(job => ({ id: 'j' + job, job, srcId: src.id, hint: job === '82' ? src.hint : undefined, name: job, t, src: c.toDataURL(), orig: src.img, model: 'Test', sty: 'foto', fid: 'qatiy', prompt: '', refs: 0 }));
    await new Promise<void>((ok, no) => {
      const tx = db.transaction('cache', 'readwrite'), store = tx.objectStore('cache');
      store.put({ k: 'render-src', v: [src], t: Date.now() });
      store.put({ k: 'render-out', v: outs, t: Date.now() });
      tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error);
    });
  });
  await page.reload();
  await expect(page.locator('#rsStage .rs-frame>img.ren-img')).toHaveAttribute('src', `${R2}/get/out/81.png`);
  expect(requested).toEqual(['81']); // faqat ochiq kadr
  const ta = page.locator('#rsTa');
  await ta.fill('Fasad qizil gʻisht');
  await page.locator('#rsRail .bs').click();
  await page.locator('#rsAndoza [data-andoza=video]').click();
  await expect(page.locator('#rsFrom [data-from=asos]')).toHaveAttribute('aria-pressed', 'true');
  await expect(ta).toHaveValue('');
  await ta.fill('Sekin harakat');
  await page.locator('#rsRail [data-out=j82]').click();
  await expect(page.locator('#rsStage .rs-frame>img.ren-img')).toHaveAttribute('src', `${R2}/get/out/82.png`);
  await page.locator('#rsVid .rl').click();
  await expect(page.locator('#rsFrom [data-from=j82]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#rsGo').click();
  await expect.poll(() => posted[0]).toMatchObject({ engine: 'magi2', extra: 'Sekin harakat', hint: 'View from inside a living room, eye height 1.5 m', input: { w: 256, h: 256 } });
  await expect(ta).toHaveValue('Fasad qizil gʻisht', { timeout: 15_000 });
  await page.locator('#rsRail [data-out=j81]').click();
  await page.locator('#rsTools [data-tool=video]').click();
  await page.route(`${R2}/get/out/81.png`, r => r.abort());
  await page.locator('#rsGo').click();
  await expect(page.locator('#renErr')).toBeVisible();
  expect(posted).toHaveLength(1); // eskizni pullik ishga oʻtkazmaydi
});

test('11.12 sodda Render: andoza → 4 uslub bir bosishda, natija asboblari, «/», Nozik sozlash, Animatsiya, Taxta, rasmli uslublar', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => { errs.push(`dialog: ${d.message()}`); void d.dismiss(); });
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load|status of 40[124]/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.removeItem('ren-mode'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  const posted = await mock(page);
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async b64 => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: 'render-src', v: [{ id: 'sMR1', name: 'Hovli tomondan', from: 'mr', subj: 'reja', hint: 'Inner residential courtyard at eye level (1.6 m)', t: new Date().toISOString(), img: `data:image/png;base64,${b64}`, w: 256, h: 256 }], t: Date.now() }); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  }, B64);
  await page.goto('./render.html?asosiy=1#/s/sMR1');

  // boʻsh holat: andoza kartalari, eski uch ustun yashirin
  await expect(page.locator('#rsStart h1')).toHaveText('Bugun nimani koʻrsatamiz?');
  await expect(page.locator('#rsCards .rs-card')).toHaveCount(6);   // 16.12: + «Rakurslar toʻplami», + «Bosh reja taxtasi», − «Odamlar bilan» (egasi)
  await expect(page.locator('#rsCards [data-card=odamlar]')).toHaveCount(0);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/sodda-kartalar.png` });
  await expect(page.locator('#rsStyles .rs-sty')).toHaveCount(18);   // 16.12: 13 + 4 foto (AI for Architecture) + kesim grafikasi
  await expect(page.locator('.ren-body')).toBeHidden();
  await expect(page.locator('#rsUi')).toHaveCount(0);   // «Avvalgi» yoʻq
  await expect(page.locator('#rsRow [data-pop=asos]')).toContainText('Hovli tomondan');

  // Nozik sozlash: eski oʻng paneldagi tanlovlar shu yerda
  await page.locator('#rsRow [data-pop=tune]').click();
  await expect(page.locator('#rsSubj button[aria-pressed=true]')).toHaveText('Master reja');
  await expect(page.locator('#rsFid button')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(page.locator('#rsPop')).toBeHidden();

  // «/» koʻnikmalar
  await page.locator('#rsTa').click();
  await page.keyboard.type('/');
  await expect(page.locator('.rs-pop.p-slash')).toContainText('/uslub');
  await page.keyboard.press('Escape');

  // andoza «Kun vaqti va fasl»: 4 uslub, narx 4 × 2 = 8 tanga
  await page.locator('[data-card=kun]').click();
  await expect(page.locator('#rsTpl')).toContainText('Kun vaqti va fasl');
  await expect(page.locator('#rsGo')).toContainText('4 ta rasm');
  await expect(page.locator('#rsGo .ren-price')).toContainText('8');
  await page.locator('#rsGo').click();
  await expect.poll(() => posted.map(b => b.style).join(','), { timeout: 15_000 }).toBe('foto,oltin,kech,qish');

  // 16.12: natija asboblaridan «Rakurslar toʻplami» — bir uslub (foto), 3 kamera (view), narx 3 × 2 = 6 tanga
  await expect(page.locator('#rsRail [data-out]')).toHaveCount(4, { timeout: 20_000 });
  await page.locator('#rsTools [data-tool=rakurs]').click();
  await expect(page.locator('#rsTpl')).toContainText('Rakurslar toʻplami');
  await expect(page.locator('#rsGo')).toContainText('3 ta rasm');
  await expect(page.locator('#rsGo .ren-price')).toContainText('6');
  const n0 = posted.length;
  await page.locator('#rsGo').click();
  await expect.poll(() => posted.slice(n0).map(b => `${b.style}:${b.view}`).join(','), { timeout: 15_000 }).toBe('foto:dron,foto:detal,foto:ichkari');
  expect(posted[0].hint).toBe('Inner residential courtyard at eye level (1.6 m)');
  expect(posted.slice(n0).every(b => !('hint' in b))).toBe(true);
  await expect(page.locator('#rsRail [data-out]')).toHaveCount(7, { timeout: 20_000 });

  // natija: tasma, asboblar
  await expect(page.locator('#rsTools [data-tool=up]')).toBeEnabled();
  await expect(page.locator('#rsTpl')).toHaveCount(0);   // andoza bir martalik
  await page.locator('#rsView button', { hasText: 'Solishtirish' }).click();
  await expect(page.locator('#rsStage .ren-cmp')).toBeVisible();

  // Animatsiya: natija ustidagi tugma → harakat, davomiylik, narx → video natija
  await page.locator('#rsView button', { hasText: 'Natija' }).click();
  await expect(page.locator('#rsTools [data-tool=rejaga]')).toHaveCount(0);   // 12.12: «Rejaga qaytarish» hozircha faqat egasiga
  await page.locator('#rsTools [data-tool=video]').click();
  await expect(page.locator('.rs-pop.p-video')).toBeVisible();
  await page.locator('#rsMove [data-move=yaqinlashish]').click();
  await expect(page.locator('#rsVid')).toContainText('Yaqinlashish · 5 s');
  await expect(page.locator('#rsGo')).toContainText('Video yaratish');
  // 12.12 (egasi): ikki model — sukut boʻyicha Magi 2, Happy Wan ga oʻtish narxni oʻzgartiradi
  await expect(page.locator('#rsVEng button')).toHaveText(['Magi 2 · 1080p', 'Happy Wan · 1080p']);
  await expect(page.locator('#rsVEng [data-eng=magi2]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#rsGo .ren-price')).toContainText('5 tanga');
  await page.locator('#rsVEng [data-eng=hwan]').click();
  await expect(page.locator('#rsGo .ren-price')).toContainText('8 tanga');
  await page.locator('#rsVEng [data-eng=magi2]').click();
  // 12.12: yozish qatoridagi model chipi ham bosiladi — Magi 2 / Happy Wan
  await page.locator('#rsRow [data-pop=vmodel]').click();
  await expect(page.locator('.rs-pop.p-vmodel [data-eng]')).toHaveCount(2);
  await page.locator('.rs-pop.p-vmodel [data-eng=hwan]').click();
  await expect(page.locator('#rsRow [data-pop=vmodel]')).toContainText('Happy Wan');
  await expect(page.locator('#rsGo .ren-price')).toContainText('8 tanga');
  await page.locator('#rsRow [data-pop=vmodel]').click();
  await page.locator('.rs-pop.p-vmodel [data-eng=magi2]').click();
  await page.locator('#rsGo').click();
  await expect.poll(() => { const b = posted[posted.length - 1]; return `${b.engine}:${b.motion}:${b.dur}`; }, { timeout: 15_000 }).toBe('magi2:yaqinlashish:5');
  expect(posted.at(-1)).not.toHaveProperty('hint'); // yangi rakursga eski hovli tavsifi qaytmaydi
  await expect(page.locator('#rsRail button.v')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('#rsVideo')).toBeAttached();
  await expect(page.locator('#rsView button', { hasText: 'Solishtirish' })).toBeDisabled();
  await expect(page.locator('#rsVid')).toHaveCount(0);   // bir martalik

  // Taxta: asos, 4 rasm va video (video oʻz natijasiga ulangan), tanlanganda pastda asboblar
  await page.locator('#rsMode [data-mode=taxta]').click();
  await expect(page.locator('#rsBoard .rs-node.base')).toHaveCount(1);
  await expect(page.locator('#rsBoard .rs-node.res')).toHaveCount(8);   // 4 uslub + 3 rakurs + 1
  await expect(page.locator('#rsBoard .rs-node.vid')).toHaveCount(1);
  await expect(page.locator('#rsBoard .rs-wires path')).toHaveCount(8);
  await expect(page.locator('#rsBoard .rs-wires path.d')).toHaveCount(1);
  await page.locator('#rsBoard .rs-node.res').first().click();
  await expect(page.locator('#rsNodeBar')).toBeVisible();

  // rasmli uslublar
  await page.locator('#rsMode [data-mode=sahna]').click();
  await page.locator('#rsRow [data-pop=uslub]').click();
  await expect(page.locator('.rs-pop.p-uslub .rs-sty')).toHaveCount(18);
  await page.locator('.rs-pop.p-uslub [data-sty=akvarel]').click();
  await expect(page.locator('#rsRow [data-pop=uslub]')).toContainText('Akvarel eskiz');
  expect(errs).toEqual([]);
});

/* 11.12 23:12 egasi: «landshaftni rasmdan CAD ga — Master reja va Bogʻshunosga qaytarish» → «Rejaga qaytarish» (prototip, brauzerda, tanga yoʻq) */
test('12.12 Animatsiya: server video dvigatelini bermasa — karta va «/video» «tez orada»', async ({ page }) => {
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { localStorage.removeItem('ren-state'); localStorage.setItem('mr-lang', 'uz'); } catch { /* */ } });
  await mock(page, { vid: false });
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async b64 => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: 'render-src', v: [{ id: 'sMR1', name: 'Hovli', from: 'mr', subj: 'reja', t: new Date().toISOString(), img: `data:image/png;base64,${b64}`, w: 256, h: 256 }], t: Date.now() }); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  }, B64);
  await page.goto('./render.html?asosiy=1#/s/sMR1');
  // konfig kelgach karta yopiladi
  await expect(page.locator('#rsCards [data-card=video]')).toBeDisabled({ timeout: 10_000 });
  await expect(page.locator('#rsCards [data-card=video] .soon')).toHaveText('tez orada');
  await expect(page.locator('#rsCards [data-card=kun]')).toBeEnabled();
});

test('11.12 Rejaga qaytarish: tepadan natija → qatlamlar, daraxtlar → DXF (UTM 42N, Master reja daraxt importi oʻqiydi)', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load|status of 40[124]/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.setItem('ren-mode', 'sahna'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  await mock(page, { owner: true });   // 12.12: egasi koʻrigigacha faqat egasiga
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async b64 => {
    // sintetik tepadan hovli: maysa, yoʻlka, bino, 5 daraxt
    const c = document.createElement('canvas'); c.width = 400; c.height = 240; const g = c.getContext('2d')!;
    g.fillStyle = 'rgb(150,185,120)'; g.fillRect(0, 0, 400, 240);
    g.fillStyle = 'rgb(236,228,206)'; g.fillRect(0, 110, 400, 14);
    g.fillStyle = 'rgb(205,125,112)'; g.fillRect(20, 20, 120, 70);
    g.fillStyle = 'rgb(88,112,58)'; for (const [x, y] of [[200, 40], [260, 40], [320, 40], [200, 180], [300, 180]]) { g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); }
    const out = c.toDataURL('image/png'), t = new Date().toISOString();
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>((ok, no) => {
      const tx = db.transaction('cache', 'readwrite'), st = tx.objectStore('cache');
      st.put({ k: 'render-src', v: [{ id: 'sLS1', name: 'Hovli (tepadan)', from: 'mr', subj: 'reja', t, img: `data:image/png;base64,${b64}`, w: 400, h: 240, geo: { bbox: [69.4400, 41.2900, 69.4400 + 0.001913, 41.2900 + 0.000865] } }], t: Date.now() });
      st.put({ k: 'render-out', v: [{ id: 'oLS1', srcId: 'sLS1', src: out, orig: '', name: 'Hovli · landshaft', prompt: '', model: 'Nano Banana 3', t, sty: 'akvarel', fid: 'qatiy', refs: 0 }], t: Date.now() });
      tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error);
    });
  }, B64);
  await page.goto('./render.html?asosiy=1#/s/sLS1');
  await page.locator('#rsTools [data-tool=rejaga]').click();
  await expect(page.locator('#lsOv')).toBeVisible();
  await expect(page.locator('#lsGeoSt')).toContainText('Master reja kadridan');
  await expect(page.locator('#lsRows [data-k=daraxt] b')).toHaveText('5 ta');
  await expect(page.locator('#lsRows [data-k=bino] input')).not.toBeChecked();   // bino — faqat tekshiruv uchun, sukut boʻyicha oʻchiq
  await page.locator('#lsSeg [data-v=chizma]').click();
  await expect(page.locator('#lsSeg [data-v=chizma]')).toHaveAttribute('aria-pressed', 'true');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#lsDxf').click()]);
  expect(dl.suggestedFilename()).toMatch(/landshaft\.dxf$/);
  const dxf = readFileSync((await dl.path())!, 'utf8');
  expect(dxf).toContain('L-DARAXT'); expect(dxf).toContain('L-MAYSA'); expect(dxf).toContain('L-YOLKA');
  expect(dxf).not.toContain('L-BINO-TEKSHIRUV');
  // daraxt — CIRCLE markazi UTM 42N da (Master rejaning parseTreesDxf shu oraliqni oʻqiydi; unit: landshaft.test.ts)
  const L = dxf.split(/\r?\n/).map(x => x.trim()), cs: [number, number][] = [];
  for (let i = 0; i + 1 < L.length; i += 2) if (L[i] === '0' && L[i + 1] === 'CIRCLE') { let x = NaN, y = NaN; for (let j = i + 2; j + 1 < L.length && L[j] !== '0'; j += 2) { if (L[j] === '10') x = +L[j + 1]; if (L[j] === '20') y = +L[j + 1]; } cs.push([x, y]); }
  expect(cs).toHaveLength(5);
  for (const [E, N] of cs) { expect(E).toBeGreaterThan(536800); expect(E).toBeLessThan(537200); expect(N).toBeGreaterThan(4570900); expect(N).toBeLessThan(4571300); }
  await page.keyboard.press('Escape');
  await expect(page.locator('#lsOv')).toHaveCount(0);
  await page.locator('#rsTa').fill('/rej');
  await expect(page.locator('.rs-pop.p-slash')).toContainText('/rejaga');
  expect(errs).toEqual([]);
});

test('12.12 Animatsiya asos rasmsiz: chip bosilsa oyna ochiladi, «Rasm yuklash» va model tanlovi bor', async ({ page }) => {
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.setItem('ren-mode', 'sahna'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  await mock(page);
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  page.on('filechooser', fc => void fc.setFiles([]));
  await page.locator('#rsCards [data-card=video]').click();   // karta oynani oʻzi ochadi (avval asos yoʻqda boʻsh edi)
  await expect(page.locator('.rs-pop.p-video #rsFrom')).toContainText('Rasm yuklash');
  await expect(page.locator('.rs-pop.p-video #rsVEng button')).toHaveCount(2);
  await page.locator('#rsRow [data-pop=video]').click();
  await expect(page.locator('#rsPop')).toBeHidden();
  await page.locator('#rsRow [data-pop=video]').click();
  await expect(page.locator('.rs-pop.p-video')).toBeVisible();
  await page.locator('#rsRow [data-pop=vmodel]').click();
  await expect(page.locator('.rs-pop.p-vmodel [data-eng]')).toHaveCount(2);
});

test('17.12 prototip: Muse Video 2 bilan video → «1080p ga kattalashtirish» (vup, ota video id si bilan); Magi 2 videosida tugma yoʻq', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { try { localStorage.removeItem('ren-state'); localStorage.setItem('mr-lang', 'uz'); } catch { /* */ } });
  const posted = await mock(page, { muse: true });
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async b64 => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>((ok, no) => { const t = db.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: 'render-src', v: [{ id: 'sMR1', name: 'Kesim', from: 'mr', subj: 'reja', hint: 'Architectural section perspective, one-point perspective', t: new Date().toISOString(), img: `data:image/png;base64,${b64}`, w: 256, h: 256 }], t: Date.now() }); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  }, B64);
  await page.goto('./render.html?asosiy=1#/s/sMR1');
  await page.locator('#rsCards [data-card=video]').click();
  await expect(page.locator('#rsVEng button')).toHaveText(['Magi 2 · 1080p', 'Happy Wan · 1080p', 'Muse Video 2 · 720p']);
  await page.locator('#rsVEng [data-eng=muse2]').click();
  await expect(page.locator('#rsGo .ren-price')).toContainText('4 tanga');
  await page.locator('#rsGo').click();
  await expect.poll(() => posted.at(-1)?.engine, { timeout: 15_000 }).toBe('muse2');
  expect(posted.at(-1)).toMatchObject({ source: 'mr', subj: 'reja', hint: 'Architectural section perspective, one-point perspective' });
  await expect(page.locator('#rsRail button.v')).toHaveCount(1, { timeout: 20_000 });
  const up = page.locator('#rsTools [data-tool=vup]');
  await expect(up).toBeEnabled();
  await expect(up).toHaveAttribute('title', '1080p ga kattalashtirish · 1 tanga');
  await expect(page.locator('#rsTools [data-tool=vup4k]')).toHaveAttribute('title', '4K ga kattalashtirish · 3 tanga');
  await page.locator('#rsStage').screenshot({ path: 'test-results/vup-tugma.png' }).catch(() => { /* faqat koʻrish uchun */ });
  await up.click();
  await expect.poll(() => JSON.stringify(posted.at(-1)), { timeout: 15_000 }).toBe(JSON.stringify({ engine: 'vup', from: String(posted.length - 1) }));
  await expect(page.locator('#rsRail button.v')).toHaveCount(2, { timeout: 20_000 });
  // kattalashtirilgan videoda tugmalar yoʻq
  await expect(page.locator('#rsTools [data-tool=vup]')).toHaveCount(0);
  await expect(page.locator('#rsTools [data-tool=vup4k]')).toHaveCount(0);
  expect(errs).toEqual([]);
});
