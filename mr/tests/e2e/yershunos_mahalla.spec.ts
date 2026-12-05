import { test, expect } from './fx';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Yershunos · viloyat → tuman → mahalla (01.12): OSM mahallalari bor tumanda karta va xarita qatlami; foydalanuvchi GeoJSON/KML yuklaydi,
 *  notoʻgʻri koordinatali fayl rad etiladi, yuklangan chegara Lab hisobiga yoziladi va qayta ochilganda qaytadi. */
const ROOT = resolve(process.cwd(), '..'), PORT = 4195, API = `http://127.0.0.1:${PORT}/api`;
let srv: Server;
test.beforeAll(async () => {
  srv = createServer((q, s) => {
    let p = join(ROOT, decodeURIComponent((q.url ?? '/').split('?')[0]));
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) { s.statusCode = 404; s.end(''); return; }
    const ext = p.split('.').pop()!;
    s.setHeader('content-type', ({ html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', geojson: 'application/json', svg: 'image/svg+xml', png: 'image/png' } as Record<string, string>)[ext] ?? 'application/octet-stream');
    s.end(readFileSync(p));
  });
  await new Promise<void>(r => srv.listen(PORT, '127.0.0.1', () => r()));
});
test.afterAll(() => { srv?.close(); });


const KML = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Sinov mahallasi</name><Polygon><outerBoundaryIs><LinearRing><coordinates>67.30,39.70 67.34,39.70 67.34,39.73 67.30,39.73 67.30,39.70</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>`;
const BAD = JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'X' }, geometry: { type: 'Polygon', coordinates: [[[500000, 4400000], [500100, 4400000], [500100, 4400100], [500000, 4400000]]] } }] });

for (const lang of ['uz', 'ru'] as const) {
  test(`Yershunos · mahalla (${lang}): OSM qatlami, yuklash, bulut`, async ({ page }) => {
    test.setTimeout(150_000);
    const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
    page.on('dialog', d => d.accept('Tuman hokimligi, 2026'));
    await page.addInitScript(([api, l]) => { try { localStorage.setItem('kps_api', api); localStorage.setItem('mr-lang', l); localStorage.setItem('ys-kirgan', '1'); } catch { /* */ } }, [API, lang]);
    await page.route(/fonts\.g|nominatim/, r => r.abort());
    await page.route(/unpkg\.com/, r => r.fulfill({ path: join(process.cwd(), 'node_modules/maplibre-gl/dist/maplibre-gl.js'), contentType: 'text/javascript' }));
    let cloud: Buffer | null = null, ver = 0, put: any = null;
    await page.route(/\/api\//, async (r) => {
      const q = r.request(), p = new URL(q.url()).pathname.replace('/api', ''), body = q.method() === 'POST' ? q.postDataJSON() : null;
      const j = (json: unknown, status = 200) => r.fulfill({ status, json });
      if (p === '/me') return j({ id: 7, email: 'hokim@baxmal.uz', balance: 10 });
      if (p === '/agent/config') return j({ enabled: true, services: ['ys'], scenarios: {}, freeLeft: 3 });
      if (p === '/projects/ys_mahalla_v1' && q.method() === 'GET') return cloud ? j({ project: { id: 'ys_mahalla_v1', version: ver }, version: ver, url: `${API}/r2get` }) : j({ error: 'not_found' }, 404);
      if (p === '/projects/ys_mahalla_v1/upload') { expect(body).toMatchObject({ type: 'yershunos', base_version: ver }); return j({ key: 'k1', put: { url: `${API}/r2put`, headers: {} } }); }
      if (p === '/r2put') { cloud = q.postDataBuffer(); return r.fulfill({ status: 200, body: '' }); }
      if (p === '/projects/ys_mahalla_v1/commit') { put = body; ver++; return j({ project: { id: 'ys_mahalla_v1', version: ver } }); }
      if (p === '/r2get') return r.fulfill({ status: 200, body: cloud!, contentType: 'application/gzip' });
      return j({ error: 'not_found' }, 404);
    });
    await page.goto(`http://127.0.0.1:${PORT}/app/yershunos/`);
    await expect(page.locator('#uzd .big')).toBeVisible({ timeout: 60_000 });
    // viloyat chegaralari qatlami
    await expect.poll(() => page.evaluate(() => (window as any).YSM._.vis('ys-vil')), { timeout: 20_000 }).toBe('visible');
    expect(await page.evaluate(() => (window as any).YSM._.vis('ys-dav'))).toBe('visible');
    // ierarxiya: mahalla tuman chizigʻi ostida, viloyat va davlat ustida
    const ord = await page.evaluate(`map.getStyle().layers.map(l => l.id).filter(i => ['ys-mh', 'uz-l', 'ys-vil', 'ys-dav', 'uz-s0'].includes(i))`);
    expect(ord).toEqual(['ys-mh', 'uz-l', 'ys-vil', 'ys-dav', 'uz-s0']);
    // OSM mahallalari bor tuman
    await page.evaluate(() => (window as any).YSM._.osm());
    await page.evaluate(() => (window as any).uzPick('Namangan shahri', false));
    await expect(page.locator('#uzd')).toContainText(lang === 'uz' ? 'Mahallalar · 118 ta (OpenStreetMap)' : 'Махалли · 118 (OpenStreetMap)');
    expect(await page.evaluate(() => (window as any).YSM._.vis('ys-mh'))).toBe('visible');
    // OSM yoʻq tuman — yuklash
    await page.evaluate(() => (window as any).uzPick('Baxmal tumani', false));
    await expect(page.locator('#uzd')).toContainText(lang === 'uz' ? "Bu tumanda mahalla chegaralari yo'q." : 'Границ махаллей по этому району нет.');
    // notoʻgʻri koordinata (UTM) — rad
    const [fc1] = await Promise.all([page.waitForEvent('filechooser'), page.click('#uzd a[data-ym]')]);
    await fc1.setFiles({ name: 'utm.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(BAD) });
    await expect(page.locator('#uzd [data-ym-msg]')).toContainText('WGS84');
    expect(ver).toBe(0);
    // KML — saqlanadi
    const [fc2] = await Promise.all([page.waitForEvent('filechooser'), page.click('#uzd a[data-ym]')]);
    await fc2.setFiles({ name: 'baxmal.kml', mimeType: 'application/vnd.google-earth.kml+xml', buffer: Buffer.from(KML) });
    await expect.poll(() => ver).toBe(1);
    expect(put.meta).toMatchObject({ kind: 'mahalla', soni: 1 });
    await expect(page.locator('#uzd')).toContainText(lang === 'uz' ? 'Mahallalar · 1 ta (yuklangan: Tuman hokimligi, 2026)' : 'Махалли · 1 (загружено: Tuman hokimligi, 2026)');
    // qayta ochilganda bulutdan qaytadi
    await page.reload();
    await expect(page.locator('#uzd .big')).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => page.evaluate(() => (window as any).YSM._.Y.rows.length), { timeout: 20_000 }).toBe(1);
    await page.evaluate(() => (window as any).uzPick('Baxmal tumani', false));
    await expect(page.locator('#uzd')).toContainText('Tuman hokimligi, 2026');
    // oʻchirish
    await page.click('#uzd a[data-ym-x]');
    await expect.poll(() => ver).toBe(2);
    expect(await page.evaluate(() => Object.keys((window as any).T.yoq))).toEqual([]);
    expect(errs).toEqual([]);
  });
}
