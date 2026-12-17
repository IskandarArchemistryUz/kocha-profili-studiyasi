import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

/* 16.12 prototip — «Belgilab tahrirlash»: natijada joy belgilanadi, izoh yoziladi → Nano Banana 3 (niqob, engine nb3m) →
   natija asl rasm ustiga faqat belgilangan joyda qoʻyiladi. Soxta server — tanga sarflanmaydi. Egasiga ochiq, boshqalarga «tez orada». */
const B64 = readFileSync(join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
const API = 'https://api.test', R2 = 'https://r2.test';

/** bir rangli PNG (model «hamma joyni qizil qilib yubordi» — belgidan tashqarisi baribir asl qolishi kerak) */
function solidPng(w: number, h: number, rgb: [number, number, number]): Buffer {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgb).flat())]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk('IEND', Buffer.alloc(0))]);
}
const RED = solidPng(256, 256, [230, 20, 20]);

async function mock(page: Page, owner: boolean): Promise<Record<string, unknown>[]> {
  const posted: Record<string, unknown>[] = [];
  const jobs = new Map<string, { n: number; body: Record<string, unknown> }>();
  const view = (id: string) => {
    const j = jobs.get(id)!, done = j.n >= 2;
    return { id, status: done ? 'done' : 'running', engine: j.body.engine, source: j.body.source, coins: 0, created: new Date().toISOString(), finished: null, downgraded: false,
      params: { refs: 0 }, tag: j.body.tag ?? 'x', ...(done ? { thumb: `${R2}/get/th/${id}.png`, out: `${R2}/get/out/${id}.png`, w: 256, h: 256, prompt: '…' } : {}) };
  };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'boss@mail.uz', phone: null, name: null, balance: 40, trialsLeft: 0, owner });
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { fast: { coins: 1 }, pro: { coins: 2 }, nb3: { coins: 2 }, up2: { coins: 1 }, nb3m: { coins: 2 } }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner, parallel: 4 });
    if (u.pathname === '/render/upload-url') return json(200, { key: `in/u1/${posted.length}-${Math.random().toString(36).slice(2, 6)}.webp`, url: `${R2}/put/1`, method: 'PUT', headers: { 'content-type': 'image/webp' } });
    if (u.pathname === '/render/jobs' && m === 'POST') { const b = r.request().postDataJSON(); posted.push(b); const id = String(posted.length); jobs.set(id, { n: 0, body: b }); return json(200, { id, status: 'running', engine: b.engine, coins: 0, downgraded: false, balance: 40 }); }
    const jm = /^\/render\/jobs\/(\d+)$/.exec(u.pathname);
    if (jm && jobs.has(jm[1])) { jobs.get(jm[1])!.n++; return json(200, view(jm[1])); }
    const fm = /^\/render\/jobs\/(\d+)\/file$/.exec(u.pathname);
    if (fm && jobs.has(fm[1])) return r.fulfill({ status: 200, headers: cors, contentType: 'image/png', body: jobs.get(fm[1])!.body.engine === 'nb3m' ? RED : Buffer.from(B64, 'base64') });
    if (u.pathname === '/render/history') return json(200, { items: [] });
    return json(404, {});
  });
  await page.route(`${R2}/**`, async r => {
    const cors = { 'access-control-allow-origin': '*' };
    if (r.request().method() === 'PUT') return r.fulfill({ status: 200, headers: cors, body: '' });
    return r.fulfill({ status: 200, headers: cors, contentType: 'image/png', body: Buffer.from(B64, 'base64') });
  });
  await page.addInitScript(([a, o]) => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', o ? '1' : '0'); }, [API, owner] as const);
  return posted;
}

async function seed(page: Page): Promise<void> {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('renInit')) { sessionStorage.setItem('renInit', '1'); localStorage.removeItem('ren-state'); localStorage.removeItem('render-base'); localStorage.removeItem('ren-mode'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  await page.goto('./render.html?asosiy=1');
  await page.waitForSelector('#rsBody', { state: 'attached' });
  await page.evaluate(async b64 => {
    const img = `data:image/png;base64,${b64}`, t = new Date().toISOString();
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const put = (k: string, v: unknown) => new Promise<void>((ok, no) => { const tx = db.transaction('cache', 'readwrite'); tx.objectStore('cache').put({ k, v, t: Date.now() }); tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); });
    await put('render-src', [{ id: 'sMR1', name: 'Hovli tomondan', from: 'mr', subj: 'reja', t, img, w: 256, h: 256 }]);
    await put('render-out', [{ id: 'r1', srcId: 'sMR1', src: img, orig: img, name: 'Hovli tomondan · Foto', prompt: '…', model: 'Nano Banana 3', t, sty: 'foto', fid: 'qatiy', refs: 0 }]);
  }, B64);
  await page.goto('./render.html?asosiy=1#/s/sMR1');
  await page.locator('#rsRail [data-out]').first().click();
}

test('16.12 Belgilab tahrirlash (egasi): moʻyqalam + izoh → niqob bilan Nano Banana 3 → faqat belgilangan joy oʻzgaradi, yangi natija ota natijaga ulanadi', async ({ page }) => {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load|status of 40[124]/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g/, r => r.abort());
  const posted = await mock(page, true);
  await seed(page);

  await expect(page.locator('#rsTools [data-tool=belgilab]')).toBeEnabled();
  await page.locator('#rsTools [data-tool=belgilab]').click();
  await expect(page.locator('#bgTitle')).toHaveText('Belgilab tahrirlash');
  await expect(page.locator('#bgGo')).toBeDisabled();
  await expect(page.locator('#bgWhy')).toHaveText('Rasmda oʻzgartiriladigan joyni belgilang');

  // rasm markazini moʻyqalam bilan boʻyash
  const cv = page.locator('#bgCv'); await page.waitForTimeout(300);
  const box = (await cv.boundingBox())!, cx = box.x + box.width / 2, cy = box.y + box.height / 2, s = Math.min(box.width, box.height) * 0.12;
  await page.mouse.move(cx - s, cy - s / 2); await page.mouse.down();
  for (let i = 0; i <= 10; i++) await page.mouse.move(cx - s + (2 * s * i) / 10, cy - s / 2 + (s * (i % 2)));
  await page.mouse.up();
  await expect(page.locator('#bgWhy')).toHaveText('1-belgiga izoh yozing');
  // yaqinlashtirish: tugma, gʻildirak (kursor atrofida), «0» / foiz tugmasi — butun rasm
  const pct = async () => parseInt((await page.locator('#bgZFit').textContent())!, 10);
  const p0 = await pct();
  await page.locator('#bgZIn').click(); expect(await pct()).toBeGreaterThan(p0);
  await page.mouse.move(cx + s, cy); await page.mouse.wheel(0, -400); await page.waitForTimeout(100);
  expect(await pct()).toBeGreaterThan(p0 * 1.5);
  await page.locator('#bgZFit').click(); expect(await pct()).toBe(p0);
  await page.locator('.bg-mark[data-i="0"] .bg-quick .chip', { hasText: 'Realistik daraxtlar' }).click();
  await expect(page.locator('.bg-mark[data-i="0"] textarea')).toHaveValue(/haqiqiy, tabiiy barg/);
  await expect(page.locator('#bgGo')).toBeEnabled();
  await expect(page.locator('#bgGo')).toContainText('Nano Banana 3');   // egasiga — tangasiz, model nomi

  // ikkinchi belgi: kontur
  await page.locator('#bgAdd').click();
  await page.locator('[data-tool=lasso]').click();
  const L = (Math.min(box.width, box.height) - 32) / 2;   // rasm (kvadrat) yarmi
  await page.mouse.move(cx - L * 0.9, cy + L * 0.5); await page.mouse.down();
  await page.mouse.move(cx - L * 0.5, cy + L * 0.5); await page.mouse.move(cx - L * 0.5, cy + L * 0.85); await page.mouse.move(cx - L * 0.9, cy + L * 0.85);
  await page.mouse.up();
  await expect(page.locator('#bgWhy')).toHaveText('2-belgiga izoh yozing');
  await page.locator('.bg-mark[data-i="1"] textarea').fill('bu joyni ham oʻzgartir');
  // keyin oʻylab — orqaga (Ctrl+Z ham ishlaydi): kontur olib tashlanadi, ikkinchi belgi izohsiz boʻsh qoladi va yuborilmaydi
  await page.locator('#bgUndo').click();
  await expect(page.locator('.bg-mark[data-i="1"] .bg-mrow b')).toHaveText('Hali chizilmagan');
  await page.screenshot({ path: 'test-results/belgilab-1-chizish.png' });

  await page.locator('#bgGo').click();
  await expect(page.locator('#bgSave')).toBeVisible({ timeout: 20_000 });
  const b = posted.at(-1)!;
  expect(b.engine).toBe('nb3m');
  expect(b.marks).toEqual([{ text: expect.stringMatching(/haqiqiy, tabiiy barg/), whole: true }]);   // «Butun obyektga yoyish» — sukut boʻyicha yoqiq
  expect(b.mask).toMatchObject({ w: 256, h: 256 }); expect(b.input).toMatchObject({ w: 256, h: 256 });
  expect((b.guide as { key: string }).key).toBeTruthy();
  await expect(page.locator('#bgOut')).toContainText('asl holiga qaytarildi');   // model hamma joyni qizil qilgan
  await expect(page.locator('#bgOut')).toContainText('butun obyektga yoyildi');   // belgiga tutash qizil joy — chegarali masofagacha qabul
  await page.screenshot({ path: 'test-results/belgilab-2-natija.png' });
  await page.locator('#bgView button', { hasText: 'Model natijasi' }).click();
  await page.locator('#bgSave').click();
  await expect(page.locator('#bgOv')).toHaveCount(0);

  // yangi natija: nomi, ota natija; markaz qizil, burchak — asl piksel
  await expect(page.locator('#rsRail [data-out]')).toHaveCount(2);
  const px = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const outs = await new Promise<{ name: string; par?: string; edit?: string; src: string; orig: string }[]>((ok, no) => { const q = db.transaction('cache').objectStore('cache').get('render-out'); q.onsuccess = () => ok(q.result.v); q.onerror = () => no(q.error); });
    const e = outs.find(o => o.name.includes('Belgilab'))!;
    const read = async (src: string) => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d')!; g.drawImage(im, 0, 0); return (x: number, y: number) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)]; };
    const a = await read(e.src), o = await read(outs.find(x => x.name === 'Hovli tomondan · Foto')!.src);
    return { name: e.name, par: e.par, edit: e.edit, mid: a(128, 128), corner: a(4, 4), cornerO: o(4, 4), far: a(250, 250), farO: o(250, 250) };
  });
  expect(px.name).toBe('Hovli tomondan · Foto · Belgilab tahrir');
  expect(px.par).toBe('r1'); expect(px.edit).toBe(String(posted.length));
  expect(px.mid[0]).toBeGreaterThan(200); expect(px.mid[1]).toBeLessThan(60);
  expect(px.corner).toEqual(px.cornerO); expect(px.far).toEqual(px.farO);   // aynan asl piksel (PNG, siqishsiz)

  // 16.12: tahrirlangan natija (server ishi yoʻq) ham serverda kattalashtiriladi — rasmning oʻzi yuklanadi
  await page.locator('#rsRail [data-out]').first().click();
  const up = page.locator('#rsTools [data-tool=up]');
  await expect(up).toBeEnabled(); await up.click();
  await expect.poll(() => posted.at(-1)!.engine).toBe('up2');
  const ub = posted.at(-1)!;
  expect(ub.from).toBeUndefined(); expect(ub.source).toBe('natija'); expect(ub.tag).toBe('sMR1');
  expect(ub.input).toMatchObject({ w: 256, h: 256 });
  await expect(page.locator('#rsRail [data-out]')).toHaveCount(3, { timeout: 20_000 });
  expect(errs).toEqual([]);
});

test('16.12 Belgilab tahrirlash hammaga: oddiy foydalanuvchiga ochiq, narxi 2 tanga; inglizcha matnlar', async ({ page }) => {
  await page.route(/fonts\.g/, r => r.abort());
  await mock(page, false);
  await seed(page);
  const btn = page.locator('#rsTools [data-tool=belgilab]');
  await expect(btn).toBeEnabled(); await expect(btn).not.toContainText('tez orada');
  await btn.click();
  await expect(page.locator('#bgGo')).toContainText('2 tanga');
  await expect(page.locator('.bg-proto')).toHaveCount(0);
  await page.keyboard.press('Escape');
  // inglizcha
  await page.evaluate(() => localStorage.setItem('mr-lang', 'en'));
  await page.reload(); await page.locator('#rsRail [data-out]').first().click();
  await page.locator('#rsTools [data-tool=belgilab]').click();
  await expect(page.locator('#bgTitle')).toHaveText('Mark and edit');
  await expect(page.locator('#bgWhy')).toHaveText('Mark the area to change on the image');
  await expect(page.locator('.bg-whole')).toContainText('Spread to the whole object');
});

test('16.12 solishtirish surgichi: oyna oʻlchami oʻzgarsa ham asl rasm natija bilan ustma-ust, chiziq toʻliq balandlikda va kursor ostida', async ({ page }) => {
  await page.route(/fonts\.g/, r => r.abort());
  await mock(page, false);
  await seed(page);
  await page.getByRole('button', { name: 'Solishtirish', exact: true }).click();
  const box = page.locator('.ren-cmp').first(); await expect(box).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 700 }); await page.waitForTimeout(400);
  const g = await box.evaluate(el => {
    const a = el.querySelector<HTMLImageElement>(':scope > img')!.getBoundingClientRect(), b = el.querySelector<HTMLImageElement>('.b img')!.getBoundingClientRect();
    return { aw: a.width, ah: a.height, bw: b.width, bh: b.height, bar: el.querySelector<HTMLElement>('.bar')!.getBoundingClientRect().height };
  });
  expect(Math.abs(g.bw - g.aw)).toBeLessThan(1.5); expect(Math.abs(g.bh - g.ah)).toBeLessThan(1.5);
  expect(g.bar).toBeGreaterThan(g.ah - 2);
  const r = (await box.boundingBox())!;
  await page.mouse.move(r.x + r.width * 0.3, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + r.width * 0.3 + 1, r.y + r.height / 2); await page.mouse.up();
  const barX = () => box.evaluate(el => { const b = el.querySelector<HTMLElement>('.bar')!.getBoundingClientRect(); return b.left + b.width / 2; });
  expect(Math.abs(await barX() - (r.x + r.width * 0.3 + 1))).toBeLessThan(3);
  // qoʻyib yuborilgach sichqoncha qayerga borsa ham ajratgich joyida qoladi (egasi: «uzib boʻlmayapti»)
  await page.mouse.move(r.x + r.width * 0.8, r.y + r.height / 2, { steps: 4 });
  expect(Math.abs(await barX() - (r.x + r.width * 0.3 + 1))).toBeLessThan(3);

  // sahnada yaqinlashtirish: gʻildirak — kursor atrofida, % — butun rasm
  await expect(page.locator('#rsZFit')).toHaveText('100 %');
  await page.mouse.move(r.x + r.width * 0.6, r.y + r.height * 0.4); await page.mouse.wheel(0, -500);
  await expect.poll(async () => parseInt((await page.locator('#rsZFit').textContent())!, 10)).toBeGreaterThan(150);
  const tf = await box.evaluate(el => getComputedStyle(el).transform); expect(tf).not.toBe('none');
  // yaqinlashtirilganda ajratgichdan uzoqroqdan ushlab surish — rasm suriladi, ajratgich emas
  const before = await barX();
  const fr = (await page.locator('.rs-frame').boundingBox())!;
  const gx = before > fr.x + fr.width / 2 ? fr.x + 60 : fr.x + fr.width - 60;
  await page.mouse.move(gx, fr.y + fr.height / 2); await page.mouse.down(); await page.mouse.move(gx + 40, fr.y + fr.height / 2 + 20, { steps: 3 }); await page.mouse.up();
  expect(Math.abs(await barX() - before - 40)).toBeLessThan(3);   // ajratgich rasm bilan birga siljidi
  await page.locator('#rsZFit').click(); await expect(page.locator('#rsZFit')).toHaveText('100 %');
});
