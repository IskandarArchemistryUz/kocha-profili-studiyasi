import { test, expect, type Page } from './fx';

const API = 'https://api.test', PROJECT = 'test_sayr';

async function openRender(page: Page, owner: boolean, scenario?: 'uncertain' | 'expired') {
  const quotes: unknown[] = [], writes: string[] = [], jobs: unknown[] = [], polls: string[] = [];
  await page.addInitScript(({ api, owner }) => {
    localStorage.setItem('kps_auth', '1');
    localStorage.setItem('kps_api', api);
    localStorage.setItem('kps_owner', owner ? '0' : '1'); // Eskirgan mahalliy belgi.
  }, { api: API, owner });
  await page.route(`${API}/**`, async r => {
    const req = r.request(), path = new URL(req.url()).pathname;
    const headers = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const ok = (json: object) => r.fulfill({ headers, json });
    if (path === '/me') return ok({ id: 1, owner, email: 'ali@example.test', balance: 40, trialsLeft: 0 });
    if (path === '/render/config') return ok({
      owner, enabled: true, engines: { nb3: { coins: 2 }, hwan: { coins: 8 }, fast: { coins: 1 }, pro: { coins: 2 } },
      maxBytes: 8388608, maxSide: 2048, maxRefs: 4, types: ['image/webp', 'image/png'], parallel: 4,
    });
    if (path === '/render/history') return ok({ items: [] });
    if (path === '/render/sayr/quote') {
      const body = req.postDataJSON(), n = body.stops;
      quotes.push(body);
      const single = body.kind === 'image';
      return ok({ stops: n, images: single ? 1 : n, loops: single ? 0 : n, flights: single ? 0 : n, seconds: 4,
        imageUsd: .09, videoUsd: .30, totalUsd: single ? .09 : .69 * n, coins: 0, allowed: true,
        quote: single ? 'image-' + body.index : 'test-quote-' + n, availableUsd: 5 });
    }
    if (['POST', 'PUT'].includes(req.method())) writes.push(path);
    if (path === '/render/upload-url') return ok({ key: 'in/u1/1.webp', url: API + '/put', method: 'PUT', headers: { 'content-type': 'image/webp' } });
    if (path === '/put') return ok({});
    if (path === '/render/sayr/jobs') {
      jobs.push(req.postDataJSON());
      if (jobs.length === 1 && scenario) return ok({ id: 'job-42', uncertain: scenario === 'uncertain' });
      if (jobs.length === 2 && scenario === 'expired') return r.fulfill({ status: 409, headers, json: {} });
    }
    if (path === '/render/jobs/job-42') {
      polls.push(path);
      const uncertain = scenario === 'uncertain' && polls.length === 1;
      return ok({ id: 'job-42', status: uncertain ? 'running' : 'done', uncertain });
    }
    if (path === '/render/jobs/job-42/file') {
      return r.fulfill({ headers, contentType: 'image/png', body: Buffer.from(png, 'base64') });
    }
    return r.fulfill({ status: 403, headers, json: {} });
  });
  await page.goto('./render.html?asosiy=1');
  await page.locator('#rsBody').waitFor({ state: 'attached' });
  const png = await seedFrames(page);
  await Promise.all([
    page.waitForResponse(API + '/render/config'),
    page.goto(`./render.html?asosiy=1&p=${PROJECT}#/t/s2,s1,s0`),
  ]);
  await page.locator('#rsBody').waitFor({ state: 'attached' });
  return { quotes, writes, jobs, polls };
}

async function seedFrames(page: Page, removeFirst = false) {
  return page.evaluate(async ({ project, removeFirst }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 160; canvas.height = 90;
    const ctx = canvas.getContext('2d')!;
    const items = ['Hovli', 'Fasad', 'Kirish'].map((name, i) => {
      ctx.fillStyle = ['red', 'blue', 'green'][i];
      ctx.fillRect(0, 0, 160, 90);
      return { id: 's' + i, name, hint: name, from: 'mr', subj: 'reja', t: new Date().toISOString(), img: canvas.toDataURL(), w: 160, h: 90 };
    });
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open('archemistry-mr');
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    const tx = db.transaction('cache', 'readwrite');
    const k = removeFirst ? 'render-src@' + project : 'render-inbox';
    tx.objectStore('cache').put({ k, v: removeFirst ? items.slice(1) : items, t: Date.now() });
    await new Promise<void>((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = () => no(tx.error); });
    db.close();
    return items[0].img.split(',')[1];
  }, { project: PROJECT, removeFirst });
}

async function startTour(page: Page) {
  await page.locator('#ren-sayr').click();
  const tour = page.locator('#ai-sayr');
  await tour.getByRole('button', { name: 'Xarajatni hisoblash' }).click();
  await tour.locator('#sy-consent').check();
  await tour.getByRole('button', { name: 'Yaratishni boshlash' }).click();
  return tour;
}

test('AI Sayr odatiy hisobda mahalliy egasi belgisi bilan ham ochilmaydi', async ({ page }) => {
  const { quotes, writes } = await openRender(page, false);
  await expect(page.locator('#ren-sayr')).toHaveCount(0);
  expect(quotes).toEqual([]);
  expect(writes).toEqual([]);
});

test('AI Sayr egasi rakurslarni tartiblaydi, faqat tasdiqdan keyin ish boshlanadi', async ({ page }) => {
  const { quotes, writes, jobs } = await openRender(page, true);
  await page.locator('#ren-sayr').click();
  const tour = page.locator('#ai-sayr');
  const price = tour.getByRole('button', { name: 'Xarajatni hisoblash' });
  const route = tour.locator('.sy-left .sy-line');
  const consent = tour.locator('#sy-consent');
  await expect(route).toHaveText(/Hovli.*Fasad.*Kirish.*Hovli/);
  await price.click();
  await expect(tour.locator('.sy-price')).toContainText('$2.07');
  await consent.check();
  await tour.getByRole('button', { name: 'Orqaga', exact: true }).click();
  await tour.getByRole('checkbox', { name: 'Fasad' }).uncheck();
  await tour.getByRole('checkbox', { name: 'Kirish' }).uncheck();
  await expect(price).toBeDisabled();
  await tour.getByRole('checkbox', { name: 'Kirish' }).check();
  await tour.getByRole('button', { name: 'Kirish oldinga' }).click();
  await expect(route).toHaveText(/Kirish.*Hovli.*Kirish/);
  await price.click();
  const start = tour.getByRole('button', { name: 'Yaratishni boshlash' });
  await expect(tour.locator('.sy-price')).toContainText('$1.38');
  expect(quotes).toEqual([{ project: PROJECT, stops: 3 }, { project: PROJECT, stops: 2 }]);
  await expect(consent).not.toBeChecked();
  await expect(start).toBeDisabled();
  expect(writes).toEqual([]);
  await consent.check();
  await expect(start).toBeEnabled();
  expect(writes).toEqual([]);
  await start.click();
  await expect.poll(() => jobs.length).toBe(1);
  expect(jobs[0]).toMatchObject({ project: PROJECT, quote: 'test-quote-2', confirmed: true, kind: 'image', index: 0, view: 'custom', hint: 'Kirish' });
});

test('AI Sayr noaniq buyurtmani qayta yubormaydi, eski kadrni ham tiklaydi', async ({ page }) => {
  const { polls, jobs, writes, quotes } = await openRender(page, true, 'uncertain');
  const tour = await startTour(page);
  const resume = tour.getByRole('button', { name: 'Davom etish' });
  await expect(tour.locator('.sy-warn')).toContainText('Buyurtma holati aniqlanmadi');
  expect(polls).toEqual([]);
  await resume.click();
  await expect.poll(() => polls.length).toBe(1);
  await expect(resume).toBeVisible({ timeout: 8000 });
  // Birinchi manba o‘chirilsa ham, qayta ochilganda saqlangan buyurtma va tasdiqlangan kadr ishlatiladi.
  await seedFrames(page, true);
  await page.reload();
  await page.locator('#ren-sayr').click();
  await expect(tour.locator('.sy-warn')).toContainText('avval tasdiqlangan kadrlar');
  await expect(tour.locator('.sy-pick span')).toHaveText(['Hovli', 'Fasad', 'Kirish']);
  await expect(resume).toBeVisible();
  expect(polls).toEqual(['/render/jobs/job-42', '/render/jobs/job-42']);
  expect(quotes).toHaveLength(1);
  expect(jobs).toHaveLength(1);
  expect(writes).toEqual(['/render/upload-url', '/put', '/render/sayr/jobs']);
});

test('AI Sayr 409 javobidan keyin faqat rad etilgan kadrga yangi hisob va tasdiq oladi', async ({ page }) => {
  const { quotes, jobs, writes } = await openRender(page, true, 'expired');
  const tour = await startTour(page);
  await expect(tour.locator('.sy-warn')).toContainText('Hisobni yangilang');
  await expect(tour.getByRole('button', { name: 'Davom etish' })).toHaveCount(0);
  expect(jobs).toHaveLength(2);
  expect(jobs[1]).toMatchObject({ quote: 'test-quote-3', kind: 'image', index: 1, hint: 'Fasad' });
  const before = writes.slice();
  await tour.getByRole('button', { name: /Qayta hisoblash/ }).click();
  await expect(tour.locator('.sy-price')).toContainText('$0.09');
  expect(quotes).toEqual([{ project: PROJECT, stops: 3 }, { project: PROJECT, stops: 3, kind: 'image', index: 1 }]);
  const start = tour.getByRole('button', { name: 'Yaratishni boshlash' });
  await expect(start).toBeDisabled();
  await tour.locator('#sy-consent').check();
  expect(writes).toEqual(before);
  await start.click();
  await expect.poll(() => jobs.length).toBe(3);
  expect(jobs[2]).toMatchObject({ quote: 'image-1', kind: 'image', index: 1, hint: 'Fasad', confirmed: true });
});
