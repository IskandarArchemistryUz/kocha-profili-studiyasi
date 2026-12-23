/* Joyshunos telefon va planshet sinovlari uchun joy: 250 m li koʻcha toʻri, uylar, maktab, doʻkon, bekat; relyef, narx va aholi — kichik fayllar. */
import { expect, type Page } from './fx';
import { readFileSync } from 'fs';
import { deflateSync } from 'zlib';
export const doc = JSON.parse(readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8')).project;
const F = (n: string) => new URL(`./fixtures/${n}`, import.meta.url).pathname, C = doc.origin as [number, number], KX = 111320 * Math.cos(C[1] * Math.PI / 180);
const g = (x: number, y: number) => ({ lon: C[0] + x / KX, lat: C[1] + y / 110574 });
let id = 1; const yol = (t: Record<string, string>, ...p: [number, number][]) => ({ type: 'way', id: id++, tags: t, geometry: p.map(q => g(...q)) }), nuq = (t: Record<string, string>, x: number, y: number) => ({ type: 'node', id: id++, tags: t, ...g(x, y) });
const QT = Array.from({ length: 13 }, (_, i) => i * 250 - 1500);   // chorrahalar umumiy nuqta, haqiqiy OSM dagidek
const KOCHA = QT.flatMap(k => [yol({ highway: k === 500 ? 'primary' : 'residential', name: `Koʻcha ${k}` }, ...QT.map(q => [k, q] as [number, number])), yol({ highway: 'residential' }, ...QT.map(q => [q, k] as [number, number]))]);
const UY = Array.from({ length: 20 }, (_, i) => Array.from({ length: 20 }, (_, j) => [i * 110 - 1045, j * 110 - 1045] as const)).flat().filter(([x, y]) => Math.abs(x) > 260 || Math.abs(y) > 260).map(([x, y]) => yol({ building: 'apartments', 'building:levels': '4' }, [x, y], [x + 34, y], [x + 34, y + 14], [x, y + 14], [x, y]));
const XIZ = [nuq({ amenity: 'school', name: '12-maktab' }, 640, 20), nuq({ shop: 'supermarket' }, -300, 12), nuq({ highway: 'bus_stop', name: 'Bekat' }, 505, 260), nuq({ amenity: 'pharmacy' }, -520, 480)];
function ghs(): Buffer {
  const px = 3 / 3600, T = 512, H: Buffer[] = []; for (let k = 0; k < 4; k++) { const b = Buffer.alloc(T * T * 8); for (let p = 0; p < T * T; p++) b.writeDoubleLE(p % 7 ? 30 + p % 50 : 0, p * 8); H.push(deflateSync(b)); }
  const teg: [number, number, number[]][] = [[256, 3, [1024]], [257, 3, [1024]], [258, 3, [64]], [259, 3, [8]], [322, 3, [T]], [323, 3, [T]], [324, 4, [0, 0, 0, 0]], [325, 4, H.map(t => t.length)], [339, 3, [3]], [33550, 12, [px, px, 0]], [33922, 12, [0, 0, 0, C[0] - T * px, C[1] + T * px, 0]]];
  const b = Buffer.alloc(8 + 2 + teg.length * 12 + 4 + 104); b.writeUInt16LE(0x4949, 0); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4); b.writeUInt16LE(teg.length, 8); let ext = 14 + teg.length * 12, o = b.length; const joy = H.map(t => (o += t.length) - t.length);
  teg.forEach(([k, typ, v], i) => { const e = 10 + i * 12, w = k === 324 ? joy : v, s = typ === 3 ? 2 : typ === 4 ? 4 : 8; b.writeUInt16LE(k, e); b.writeUInt16LE(typ, e + 2); b.writeUInt32LE(w.length, e + 4); const put = (at: number) => w.forEach((x, n) => (typ === 3 ? b.writeUInt16LE(x, at + n * s) : typ === 4 ? b.writeUInt32LE(x, at + n * s) : b.writeDoubleLE(x, at + n * s))); if (s * w.length <= 4) put(e + 8); else { b.writeUInt32LE(ext, e + 8); put(ext); ext += s * w.length; } });
  return Buffer.concat([b, ...H]);
}
export async function soxta(page: Page, o: { xarita?: boolean } = {}): Promise<{ xarita: boolean }> {
  const h = { xarita: o.xarita ?? true }, tif = ghs(), cors = { 'access-control-allow-origin': '*' }, json = (x: unknown) => ({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(x) });
  await page.route(/overpass|kumi\.systems|mail\.ru|private\.coffee/, r => (!h.xarita ? r.fulfill({ status: 500, headers: cors, body: '' }) : r.fulfill(json({ elements: decodeURIComponent(r.request().postData() ?? r.request().url()).includes('way["building"]') ? [...UY, ...KOCHA] : [...KOCHA, ...XIZ] }))));
  await page.route(/elevation-tiles-prod/, r => r.fulfill({ path: F('terrarium.png'), headers: cors, contentType: 'image/png' })); await page.route(/toshkent_hex\.json/, r => r.fulfill({ path: F('narx_hex.json'), headers: cors, contentType: 'application/json' }));
  await page.route(/nominatim/, r => r.fulfill(json(r.request().url().includes('/reverse') ? { address: { road: 'Amir Temur koʻchasi', city: 'Toshkent' } } : [])));
  await page.route(/jrc-ghsl\.s3/, r => { const m = /bytes=(\d+)-(\d+)/.exec(r.request().headers().range ?? ''), a = m ? +m[1] : 0, z = m ? Math.min(+m[2], tif.length - 1) : tif.length - 1; return r.fulfill({ status: 206, headers: { ...cors, 'content-range': `bytes ${a}-${z}/${tif.length}` }, body: tif.subarray(a, z + 1) }); });
  return h;
}
export async function och(page: Page, ild: string, kut = true): Promise<void> {
  await page.goto('./#/'); await page.waitForFunction(async () => (await indexedDB.databases()).some(d => d.name === 'archemistry-mr'));
  await page.evaluate(async d => { const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); await new Promise<void>(ok => { const t = db.transaction('projects', 'readwrite'); t.objectStore('projects').put(d); t.oncomplete = () => ok(); }); db.close(); }, doc);
  await page.goto(`joyshunos.html?p=${doc.id}`); await expect(page.locator(ild)).toBeVisible({ timeout: 40_000 }); if (kut) { await expect(page.locator('.joykut')).toBeHidden({ timeout: 40_000 }); await expect(page.locator('.kb-parda:not(.ket)')).toHaveCount(0, { timeout: 3000 }); /* sahifa tayyor: parda uni yopib turmaydi (23.12 da 9 s turardi) */ await page.waitForTimeout(900); }
}
export const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
export const yomon = (page: Page, ild: string) => page.evaluate(ild => { const o: string[] = []; for (const e of document.querySelectorAll<HTMLElement>(`${ild} button, ${ild} [role=slider]`)) { const r = e.getBoundingClientRect(), s = getComputedStyle(e, '::after'), q = s.content !== 'none' && s.position === 'absolute' ? -2 * Math.min(0, parseFloat(s.top) || 0) : 0; if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('[hidden],.bgns,.jyqa:not(.och) .jyqi')) continue;
  if (r.left < -.5 || r.right > innerWidth + .5) o.push(`chiqdi: ${e.textContent || e.ariaLabel}`); if (e.tagName === 'BUTTON' && (r.height + q < 43.5 || r.width + q < 43.5)) o.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.textContent || e.ariaLabel}`); } if (document.documentElement.scrollWidth > innerWidth) o.push('yon skroll'); return o; }, ild);
/** xaritada chizilgan nuqtalar ulushi */
export const boyoq = (page: Page, s = 'canvas.joyx') => page.evaluate(s => { const c = document.querySelector<HTMLCanvasElement>(s); if (!c?.width) return 0; const p = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0, k = 0; for (let i = 0; i < p.length; i += 64) { k++; if (p[i + 3] > 60 && Math.max(p[i], p[i + 1], p[i + 2]) < 236) n++; } return n / k; }, s);
export const son = (s: string): number => Number(/[\d ]+(,\d+)?/.exec(s.replace(/\u00a0|\u202f/g, ' '))?.[0].replace(/ /g, '').replace(',', '.') ?? NaN);
