import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * 16.12 (PROTOTIP): Render → «Bosh reja taxtasi» kartasi. Taxta loyihadan kod bilan chiziladi (render/taxta.ts), tanga sarflanmaydi:
 * bino raqamlari va «Binolar roʻyxati», TEP, shartli belgilar. Yozuvsiz qatlam asos rasm boʻladi (AI bilan boyitish uchun),
 * natijada «Yozuvni qoʻyish» — AI rasm ustiga loyihadagi haqiqiy yozuv (yangi natija, ota natijaga ulangan). Soxta server.
 * SHOTS=<papka> berilsa — kadrlar shu papkaga yoziladi.
 */
const B64 = readFileSync(join(process.cwd(), 'tests/e2e/fixtures/terrarium.png')).toString('base64');
const API = 'https://api.test', R2 = 'https://r2.test', SHOTS = process.env.SHOTS;

async function mock(page: Page, o: { vid?: boolean; owner?: boolean } = {}): Promise<Record<string, unknown>[]> {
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
    if (u.pathname === '/render/config') return json(200, { enabled: true, message: null, engines: { ...(o.vid === false ? {} : { magi2: { coins: 5 }, hwan: { coins: 8 } }), fast: { coins: 1 }, pro: { coins: 2 }, pro4k: { coins: 4 }, nb3: { coins: 2 }, up2: { coins: 1 } }, maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], owner: !!o.owner, parallel: 4 });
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

test('Render: «Bosh reja taxtasi» kartasi — loyihadan taxta, bino raqamlari, asos rasm, AI natija ustiga yozuv', async ({ page }) => {
  test.setTimeout(300_000);
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g/, r => r.abort());
  const posted = await mock(page);
  await page.goto('./');
  await page.setInputFiles('#file', join(process.cwd(), 'tests/fixtures/etalon/etalon-yt.archemistry.json'));
  await page.waitForURL(/#\/p\/p_/);
  await page.waitForFunction(() => !!(window as unknown as { __mr?: { store?: unknown } }).__mr?.store);
  const pid = await page.evaluate(() => (window as unknown as { __mr: { store: { doc: { id: string } } } }).__mr.store.doc.id);
  await page.waitForTimeout(1500);   // avtosaqlash — loyiha bazaga yoziladi
  await page.goto(`./render.html?p=${encodeURIComponent(pid)}`);
  await page.waitForSelector('#rsBody', { state: 'attached' });

  // karta endi «tez orada» emas
  const card = page.locator('[data-card=taxta]');
  await expect(card).toBeEnabled();
  await expect(card).toContainText('bepul');
  await expect(card.locator('em.soon')).toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/1-karta.png` });
  await card.click();
  const dlg = page.locator('#renTaxta'), svg = dlg.locator('svg.ren-txsvg');
  await expect(svg).toBeVisible({ timeout: 150_000 });
  // yozuv va raqamlar loyihadan; sukut — bino raqamlari va roʻyxat
  await expect(svg).toContainText('SHARTLI BELGILAR');
  await expect(svg).toContainText('118 846 m²');
  await expect(svg).toContainText('BINOLAR ROʻYXATI');
  await expect(svg).toContainText('39–40');
  await expect(dlg.locator('#txMarks button[data-v=raqam]')).toHaveAttribute('aria-pressed', 'true');
  await expect(dlg.locator('#txPal button[data-v=albom]')).toHaveAttribute('aria-pressed', 'true');   // sukut — albom uslubi (Chizmadon bilan bir xil)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/2-oyna-raqam.png` });
  await dlg.locator('#txMarks button[data-v=qavat]').click();
  await expect(svg).not.toContainText('BINOLAR ROʻYXATI');
  await expect(svg).toContainText('JOYLASHUV');
  await dlg.locator('#txMarks button[data-v=raqam]').click();
  await dlg.locator('#txTitle').fill('Yangi Toshkent · 8-mavze'); await dlg.locator('#txTitle').dispatchEvent('change');
  await expect(svg).toContainText('Yangi Toshkent · 8-mavze');
  if (SHOTS) {
    // toʻliq oʻlchamli PNG (yuklab olinadigan fayl)
    const dl = page.waitForEvent('download'); await dlg.locator('#txPng').click(); await (await dl).saveAs(`${SHOTS}/3-taxta.png`);
  }
  // yozuvsiz qatlam — asos rasm, uslub akvarel
  await dlg.locator('#txBase').click();
  await expect(dlg).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('#rsRow [data-pop=asos]')).toContainText('Bosh reja taxtasi');
  // render (soxta server) → natija → «Yozuvni qoʻyish»
  await page.locator('#rsGo').click();
  await expect.poll(() => posted.length, { timeout: 15_000 }).toBe(1);
  expect(posted[0].style).toBe('akvarel'); expect(posted[0].fid).toBe('qatiy');
  await expect(page.locator('#rsTools [data-tool=yozuv]')).toBeVisible({ timeout: 30_000 });
  await page.locator('#rsTools [data-tool=yozuv]').click();
  await expect(page.locator('.rs-tag b')).toContainText('yozuv bilan', { timeout: 60_000 });
  await expect(page.locator('#rsTools [data-tool=yozuv]')).toHaveCount(0);   // yozuvli natijada qayta qoʻyilmaydi
  expect(posted.length).toBe(1);   // yozuv — tangasiz
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/4-natija-yozuv-bilan.png` });
  expect(errs).toEqual([]);
});
