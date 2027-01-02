import { test, expect } from './fx';
import { readFileSync } from 'node:fs';

// Haqiqiy PNG baytlarini Render → yuklash soʻrovi → R2 yoʻli boʻylab tekshiramiz.
const png = readFileSync('tests/e2e/fixtures/terrarium.png');
const api = 'https://api.test', r2 = 'https://r2.test';
for (const sample of [
  { name: 'Master reja rasmining har bir bayti saqlanadi', from: 'mr', maxSide: 2048, maxBytes: png.length, mime: 'image/png' },
  { name: 'Master reja video kadri ham aynan PNG', from: 'mr', video: true, maxSide: 2048, maxBytes: png.length, mime: 'image/png' },
  { name: 'Katta kadr oʻlchami kichraytiriladi va PNG saqlanadi', from: 'mr', maxSide: 64, maxBytes: 8388608, mime: 'image/png' },
  { name: 'Oddiy fayl uchun WebP qoladi', from: 'fayl', maxSide: 2048, maxBytes: 8388608, mime: 'image/webp' },
  { name: 'Hajm chegarasidan ortiq fayl yuklanmaydi', from: 'mr', maxSide: 2048, maxBytes: 8, mime: '' },
]) test(sample.name, async ({ page }) => {
  const uploads: { type: string; bytes: number }[] = [], puts: Buffer[] = [];
  await page.addInitScript(url => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', url); }, api);
  await page.route(`${api}/**`, r => {
    const path = new URL(r.request().url()).pathname;
    const headers = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    if (path === '/me') return r.fulfill({ headers, json: { id: 1, balance: 20, owner: true } });
    if (path === '/render/config') return r.fulfill({ headers, json: { enabled: true, owner: true,
      engines: { nb3: { coins: 2 }, pro: { coins: 2 }, magi2: { coins: 5 } }, maxBytes: sample.maxBytes, maxSide: sample.maxSide, maxRefs: 4, types: ['image/webp', 'image/png'] } });
    if (path === '/render/upload-url') {
      const b = r.request().postDataJSON(); uploads.push(b);
      return r.fulfill({ headers, json: { key: 'in/u1/f', url: `${r2}/put`, headers: { 'content-type': b.type } } });
    }
    if (path === '/render/history') return r.fulfill({ headers, json: { items: [] } });
    return r.fulfill({ headers, status: 400, json: { error: 'bad_input' } }); // Sinov faqat yuklashgacha
  });
  await page.route(`${r2}/put`, r => {
    if (r.request().method() === 'PUT') puts.push(r.request().postDataBuffer()!);
    return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, body: '' });
  });
  await page.goto('./render.html?asosiy=1');
  await page.locator('#rsStart').waitFor();
  await page.evaluate(async ({ from, img }) => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const req = indexedDB.open('archemistry-mr'); req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error);
    });
    await new Promise<void>((ok, no) => {
      const tx = db.transaction('cache', 'readwrite');
      const frame = { id: 'sRang', name: 'Fasad', from, subj: 'reja', img, w: 256, h: 256, t: new Date().toISOString() };
      tx.objectStore('cache').put({ k: 'render-src', v: [frame], t: Date.now() });
      tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error);
    });
    db.close();
  }, { from: sample.from, img: 'data:image/png;base64,' + png.toString('base64') });
  await page.goto('./render.html?asosiy=1#/s/sRang');
  await expect(page.locator('#rsRow [data-pop=asos]')).toContainText('Fasad');
  if (sample.video) await page.locator('#rsCards [data-card=video]').click();
  await page.locator('#rsGo').click();
  if (!sample.mime) {
    await expect(page.getByText(/Rasm juda katta/).first()).toBeVisible();
    expect(uploads).toHaveLength(0); expect(puts).toHaveLength(0); return;
  }
  await expect.poll(() => puts.length).toBe(1);
  const file = puts[0];
  expect(uploads).toEqual([{ type: sample.mime, bytes: file.length }]);
  expect(file.length).toBeLessThanOrEqual(sample.maxBytes);
  if (sample.mime === 'image/webp') expect(file.toString('ascii', 8, 12)).toBe('WEBP');
  else if (sample.maxSide === 64) expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([64, 64]);
  else expect(file.equals(png)).toBe(true);
});
