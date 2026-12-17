import { test, expect, type Page } from './fx';
// @ts-expect-error — turlarsiz CommonJS (maplibre bogʻliqligi)
import vtpbf from 'vt-pbf';
import geojsonvt from 'geojson-vt';
import { ngisTiles } from './ngis';

/**
 * «Reja» guruhi (17.12, egasi: «bosh reja va kadastrni Joyshunosga… faqat bor joylarini koʻrsatadi»): bosh reja zonalari va qizil chiziqlar
 * (dshk.shaffofqurilish.uz plitkalari) va yer uchastkalari (open.ngis.uz plitkalari) — ikkalasi sunʼiy. Karta — nuqta xulosasi va pasport,
 * faol qatlamda doira ichida bosish — zona/uchastka tanlanadi (nuqta koʻchmaydi); maʼlumot yoʻq joyda — «yoʻq» deb yoziladi.
 */
test.use({ reducedMotion: 'reduce' });
const C: [number, number] = [69.2797, 41.3111];
const kx = 111320 * Math.cos(C[1] * Math.PI / 180), ky = 111132;
const at = (x: number, y: number): [number, number] => [C[0] + x / kx, C[1] + y / ky];
const box = (x0: number, y0: number, x1: number, y1: number) => [[at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1), at(x0, y0)]];
const zone = (id: string, color: string, props: Record<string, unknown>, coordinates: number[][][]) => ({ type: 'Feature', properties: { id, color, props_json: JSON.stringify(props) }, geometry: { type: 'Polygon', coordinates } });

async function open(page: Page, o: { gp: boolean; on: string[]; act: string }): Promise<void> {
  await page.route(/\/private\//, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ layers: [], features: [] }) }));
  await page.route(/fonts\.g|openfreemap|arcgis|gibs\.earthdata|elevation-tiles-prod|nominatim|landsat|usgs|overpass|kumi\.systems|mail\.ru|private\.coffee/, r => r.abort());
  const idx = geojsonvt({ type: 'FeatureCollection', features: o.gp ? [
    zone('{Z1}', '#FD8A04', { funksiya: 'Aralash_foydalanish', strategiya: 'Konservatsiya', strategiya_ishlari_turi: 'ML_Maxsus_Loyiha_Hududi', qurilish_maydonining_yer_maydon: 30, maydoni: 5.06 }, box(-100, -100, 100, 60)),
    zone('{Q1}', '#E60000', { funksiya: 'Qizil_chiziqlar' }, box(-300, 130, 300, 170)),
    zone('{Z2}', '#FFB190', { funksiya: 'Aholi_yashash_joyi', strategiya: 'Rekonstruksiya', qavatlilik: 2, qurilish_maydonining_yer_maydon: 60, umumiy_maydonning_yer_maydoniga: 1, maydoni: 6.96 }, box(-300, -300, -110, 120)),
    // doiradan tashqarida (yaqin burchagi 354 m): xaritada faqat xira kontur, sanalmaydi
    zone('{Z3}', '#9DC3E6', { funksiya: 'Jamoat_binolari', maydoni: 0.25 }, box(250, 250, 300, 300)),
  ] : [] } as never, { maxZoom: 16, indexMaxZoom: 16, buffer: 64, tolerance: 0 });
  const h = { 'access-control-allow-origin': '*' };
  await page.route(/api-dshk\.shaffofqurilish\.uz\/api\/genplan/, r => { const q = new URL(r.request().url()).searchParams, t = idx.getTile(+q.get('z')!, +q.get('x')!, +q.get('y')!);
    return r.fulfill({ status: 200, contentType: 'application/x-protobuf', headers: h, body: Buffer.from(vtpbf.fromGeojsonVt({ genplan: t ?? { features: [] } }, { version: 2 })) }); });
  await ngisTiles(page, [{ id: 1, scope: 'IZHS', fund: 'SETTLEMENTS', c: box(-12, -12, 12, 12) }, { id: 2, scope: 'NON_RESIDENTIAL', fund: 'INDUSTRY_TRANSPORT_DEFENSE', c: box(-250, -250, -150, -150) },
    { id: 3, scope: 'IZHS', fund: 'SETTLEMENTS', c: box(260, 260, 290, 290) }],   // doiradan tashqarida (368 m)
    { origin: C, mahalla: [{ name: 'Sinov MFY', c: box(-400, -400, 400, 400) }] });
  await page.addInitScript(([c, on, act]) => { try { if (!sessionStorage.getItem('joyInit')) { sessionStorage.setItem('joyInit', '1'); localStorage.setItem('joy-state', JSON.stringify({ c, r: 300, on, act, cat: 'cafe', base: 'stil' })); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } }, [C, o.on, o.act] as const);
  await page.goto('./joyshunos.html?asosiy=1');
}
const proj = (page: Page, c: [number, number]) => page.evaluate(([x, y]) => (window as unknown as { joyMap: { project: (c: [number, number]) => { x: number; y: number } } }).joyMap.project([x, y]), c);
async function clickAt(page: Page, c: [number, number]): Promise<void> { const p = await proj(page, c), b = (await page.locator('.maplibregl-canvas').boundingBox())!; await page.mouse.click(b.x + p.x, b.y + p.y); }
const SHOT = process.env.GX_SHOTS;

test('reja: bosh reja — nuqta xulosasi, zona pasporti, uslub; yer uchastkalari — soni va nuqtadagi uchastka', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|AJAXError|Failed to load|AbortError/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, { gp: true, on: ['boshreja', 'uchastka'], act: 'boshreja' });
  const gp = page.locator('[data-card=boshreja]');
  await expect(gp.locator('.big')).toHaveText('Aralash foydalanish', { timeout: 30_000 });
  await expect(gp).toContainText('Konservatsiya · ML Maxsus Loyiha Hududi');
  await expect(gp).toContainText('qavat chegarasi belgilanmagan · zichlik ≤ 30 %');
  await expect(gp).toContainText(/Qizil chiziqqacha 1[23]\d m/);
  await expect(gp.locator('#joyGpFit')).toContainText('mos');
  await expect(gp).toContainText('Doirada 2 zona, 1 ta qizil chiziq yoʻlagi');
  await expect(gp).toContainText('rasmiy koʻchirma emas');
  // xaritada: zonalar va qizil chiziq; afsona
  const map = (fn: string, ...a: unknown[]) => page.evaluate(([f, args]) => { const m = (window as any).joyMap; if (typeof m?.getSource !== 'function' || !(f === 'n' ? m.getSource(args[0]) : m.getLayer(args[0]))) return 'tayyor emas'; if (f !== 'n') return m.getLayoutProperty(args[0], 'visibility');
    // C varianti: p = o — hamma obyektning xira konturi, p = i — doiraga tegadiganlarning kesilgan qismi
    const fs: { properties: { p: string } }[] = m.getSource(args[0])._data?.features ?? []; return ['o', 'i'].map(p => fs.filter(x => x.properties.p === p).length).join('/'); }, [fn, a] as const);
  await expect.poll(() => map('n', 'joy-gp')).toBe('4/3');
  await expect.poll(() => map('v', 'joy-gp-o')).toBe('visible');
  await expect.poll(() => map('v', 'joy-gp-rl')).toBe('visible');
  await expect(page.locator('.joy-legend')).toContainText('Bosh reja: funksional zonalar');
  await expect(page.locator('.joy-legend')).toContainText('Aholi yashash joyi');
  await expect(page.locator('.joy-legend')).toContainText('Qizil chiziq — koʻcha koridori');
  await expect(page.locator('.joy-legend')).not.toContainText('Jamoat binolari');   // doiradan tashqaridagi zona — afsonada yoʻq
  // zonani bosish — pasport, nuqta koʻchmaydi; «Butun hudud» — qaytish
  await clickAt(page, at(-200, -50));
  await expect(gp.locator('.big')).toHaveText('Aholi yashash joyi');
  await expect(gp).toContainText('≤ 2 qavat · zichlik ≤ 60 % · FAR 1');
  await expect.poll(() => map('v', 'joy-rjsel')).toBe('visible');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('joy-state') || '{}').c)).toEqual(C);
  if (SHOT) await page.screenshot({ path: `${SHOT}/joy_reja_zona.png` });
  await gp.locator('#joyRjAll').click();
  await expect(gp.locator('.big')).toHaveText('Aralash foydalanish');
  // uslub: strategiya — afsona oʻzgaradi
  await page.locator('.jv-st button', { hasText: 'Strategiya' }).click();
  await expect(page.locator('.joy-legend')).toContainText('Bosh reja: strategiya');
  await expect(page.locator('.joy-legend')).toContainText('Rekonstruksiya');
  // yer uchastkalari: yorliq; soni, turar/noturar, nuqtadagi uchastka; bosh reja yoqiq — uchastkalar faqat kontur
  await page.locator('.joy-tabs [data-tab=uchastka]').click();
  const kd = page.locator('[data-card=uchastka]');
  await expect(kd.locator('.big')).toHaveText('2 uchastka', { timeout: 30_000 });   // 3-uchastka doiradan tashqarida — sanalmaydi
  await expect.poll(() => map('n', 'joy-kd')).toBe('3/2');
  // tashqi kontur koʻrinib tursin (17.12, saytdagi sinovdan keyin): quyuqroq va fon binolari ustida — joy-kd-f dan yuqorida
  expect(await page.evaluate(() => { const m = (window as any).joyMap, ids: string[] = m.getStyle().layers.map((l: { id: string }) => l.id); return [m.getPaintProperty('joy-kd-o', 'line-opacity'), ids.indexOf('joy-kd-o') > ids.indexOf('joy-kd-f')]; })).toEqual([0.85, true]);
  await expect(kd).toContainText('turar: 1, noturar: 1');
  await expect(kd.locator('#joyKdAt')).toContainText('Yakka tartibdagi uy');
  await expect(kd).toContainText('kadastr raqami koʻrsatilmaydi');
  await expect.poll(() => page.evaluate(() => (window as any).joyMap.getPaintProperty('joy-kd-f', 'fill-opacity'))).toBe(0);
  // uchastkani bosish — pasport (toifa sarlavhada, mahalla)
  await clickAt(page, at(-200, -200));
  await expect(kd.locator('.big')).toHaveText('Noturar');
  await expect(kd).toContainText('Yer toifasi: Sanoat, transport, aloqa, mudofaa va boshqa maqsadlarga moʻljallangan yerlar'); await expect(kd).toContainText('Mahalla: Sinov MFY');
  if (SHOT) await page.screenshot({ path: `${SHOT}/joy_reja_uchastka.png` });
  // doiradan tashqariga bosish (≈ 350 m, oʻng panel ostida emas) — yangi nuqta (odatdagidek)
  await clickAt(page, at(250, -250));
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('joy-state') || '{}').c[0])).toBeGreaterThan(C[0] + 0.002);
  expect(errs).toEqual([]);
});

test('reja: bosh rejasi yoʻq joy — «yoʻq» deb yoziladi, xaritada chizilmaydi', async ({ page }) => {
  test.setTimeout(90_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await open(page, { gp: false, on: ['boshreja'], act: 'boshreja' });
  const gp = page.locator('[data-card=boshreja]');
  await expect(gp.locator('.big')).toHaveText('—', { timeout: 30_000 });
  await expect(gp).toContainText('Bu joy uchun shahar bosh rejasi geoportalda yoʻq.');
  // #joyMap — xarita konteyneri ham: MapLibre obyekti tayyor boʻlguncha kutamiz
  await expect.poll(() => page.evaluate(() => { const m = (window as any).joyMap; return typeof m?.getLayer === 'function' && m.getLayer('joy-gp-f') ? m.getLayoutProperty('joy-gp-f', 'visibility') : 'yoq'; })).toBe('none');
  await expect(page.locator('.joy-legend')).not.toContainText('Bosh reja');
  if (SHOT) await page.screenshot({ path: `${SHOT}/joy_reja_yoq.png` });
  expect(errs).toEqual([]);
});
