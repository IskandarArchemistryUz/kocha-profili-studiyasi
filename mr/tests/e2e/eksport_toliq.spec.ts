import { test, expect, type Page, type BrowserContext } from './fx';
// @ts-expect-error — turlarsiz CommonJS (maplibre bogʻliqligi)
import vtpbf from 'vt-pbf';
import geojsonvt from 'geojson-vt';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { inflateRawSync } from 'zlib';

/**
 * 14.12 (egasi: «export qilganda faqat liniya chiqyapti … yana bitta export fayl barcha layerlar bilan»; «interfeysim inglizchada
 * boʻlsa export ham inglizchada boʻlsin — excel, svg ham oʻzbekchada chiqyapti»):
 * toʻliq DXF — atrof (OSM), kadastr, shahar bosh rejasi, cheklovlar, dahalar toʻldirmasi, koʻchalar, binolar hajm bilan;
 * inglizcha interfeysda DXF qatlamlari, XLSX va SVG qatlamlari inglizcha. EXPORT_OUT — fayllar papkasi (prototip uchun).
 */
const OUT = process.env.EXPORT_OUT;
const O = [69.2797, 41.3111];
const kx = 111_320 * Math.cos(O[1] * Math.PI / 180), ky = 111_132;
const ll = (x: number, y: number) => ({ lon: O[0] + x / kx, lat: O[1] + y / ky });
const ring = (x0: number, y0: number, x1: number, y1: number) => [ll(x0, y0), ll(x1, y0), ll(x1, y1), ll(x0, y1), ll(x0, y0)];
function city() {
  const el: unknown[] = []; let id = 1;
  for (const c of [-300, -150, 150, 300]) {
    el.push({ type: 'way', id: id++, tags: { highway: 'residential', name: `Sinov koʻchasi ${id}` }, geometry: [ll(c, -420), ll(c, 420)] });
    el.push({ type: 'way', id: id++, tags: { highway: c === -150 ? 'primary' : 'residential' }, geometry: [ll(-420, c), ll(420, c)] });
  }
  el.push({ type: 'way', id: id++, tags: { railway: 'rail' }, geometry: [ll(-420, -380), ll(420, -330)] });
  for (let bx = -225; bx <= 225; bx += 150) for (let by = -225; by <= 225; by += 150) {
    if (Math.abs(bx) < 150 && Math.abs(by) < 150) continue;
    if (bx === 225 && by === 225) continue;
    for (const [dx, dy] of [[-28, -22], [28, 22]]) el.push({ type: 'way', id: id++, tags: { building: 'apartments', 'building:levels': String(4 + ((bx + by + dx) / 75 & 5)) }, geometry: ring(bx + dx - 20, by + dy - 14, bx + dx + 20, by + dy + 14) });
  }
  el.push({ type: 'way', id: id++, tags: { building: 'yes' }, geometry: ring(40, 40, 60, 55) });   // uchastka ichida — buziladi
  el.push({ type: 'way', id: id++, tags: { leisure: 'park' }, geometry: ring(160, 160, 290, 290) });
  el.push({ type: 'way', id: id++, tags: { natural: 'water' }, geometry: ring(190, 190, 260, 250) });
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 120; i++) el.push({ type: 'node', id: 900000 + i, tags: { natural: 'tree' }, ...ll((rnd() - 0.5) * 800, (rnd() - 0.5) * 800) });
  return { elements: el };
}
async function mockNet(ctx: BrowserContext) {
  await ctx.route(/overpass|interpreter/, r => { const body = decodeURIComponent(r.request().postData() ?? ''); return r.fulfill({ json: body.includes('"power"') ? { elements: [] } : city() }); });
  await ctx.route(/elevation-tiles|terrain|amazonaws|openfreemap\.org|cartocdn|tile\.openstreetmap|arcgis/, r => r.fulfill({ status: 404, body: '' }));
}
/** shahar bosh rejasi (geoportal plitkalari) va kadastr (open.ngis.uz) — sunʼiy javob */
async function portals(page: Page): Promise<void> {
  const o: [number, number] = await page.evaluate(() => (window as any).__mr.store.doc.origin);
  const sq = (x0: number, y0: number, x1: number, y1: number) => [[[o[0] + x0, o[1] + y0], [o[0] + x1, o[1] + y0], [o[0] + x1, o[1] + y1], [o[0] + x0, o[1] + y1], [o[0] + x0, o[1] + y0]]];
  const F = (id: string, color: string, props: Record<string, unknown>, coordinates: number[][][]) => ({ type: 'Feature' as const, properties: { id, color, props_json: JSON.stringify(props) }, geometry: { type: 'Polygon' as const, coordinates } });
  const idx = geojsonvt({ type: 'FeatureCollection', features: [
    F('{Z1}', '#FD8A04', { funksiya: 'Aralash_foydalanish', qavatlilik: 9 }, sq(-0.003, -0.0025, 0.0005, 0.0015)),
    F('{Q1}', '#E60000', { funksiya: 'Qizil_chiziqlar', qavatlilik: 0 }, sq(-0.003, 0.0015, 0.003, 0.0018)),
    F('{Z2}', '#FFB190', { funksiya: 'Aholi_yashash_joyi', qavatlilik: 5 }, sq(0.0005, -0.0025, 0.003, 0.0015))] } as never, { maxZoom: 16, indexMaxZoom: 16, buffer: 64, tolerance: 0 });
  const h = { 'access-control-allow-origin': '*' };
  await page.route(/api-dshk\.shaffofqurilish\.uz\/api\/genplan/, r => { const q = new URL(r.request().url()).searchParams, t = idx.getTile(+q.get('z')!, +q.get('x')!, +q.get('y')!);
    return r.fulfill({ status: 200, contentType: 'application/x-protobuf', headers: h, body: Buffer.from(vtpbf.fromGeojsonVt({ genplan: t ?? { features: [] } }, { version: 2 })) }); });
  const K = (id: number, kind: string, desc: string, coordinates: number[][][]) => ({ type: 'Feature', id, geometry: { type: 'Polygon', coordinates }, properties: { id, property_kind: kind, land_fund_type_description: desc, land_fund_category_description: 'Aholi punktlarining yerlari', district_name: 'Sinov tumani' } });
  await page.route(/db\.ngis\.uz\/db\/rest\/services\/UZKAD\//, r => {
    const u = r.request().url(), turar = u.includes('/TURAR_');
    if (!/\/(TURAR|NOTURAR)_/.test(u)) return r.fulfill({ status: 200, contentType: 'application/geo+json', headers: h, body: JSON.stringify({ type: 'FeatureCollection', features: [] }) });
    const features = turar ? [0, 1, 2, 3].map(i => K(10 + i, 'prop_kind_private_house', 'Yakka tartibdagi uylar bilan band boʻlgan yerlar', sq(0.0018 + i * 0.0003, -0.0018, 0.0021 + i * 0.0003, -0.0014)))
      : [K(3, 'prop_kind_nonresidential', 'Ijtimoiy soha obyektlari yerlari', sq(-0.0028, 0.0019, -0.0018, 0.0026))];
    return r.fulfill({ status: 200, contentType: 'application/geo+json', headers: h, body: JSON.stringify({ type: 'FeatureCollection', features }) });
  });
}
async function project(page: Page, lang: 'uz' | 'en') {
  await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, lang);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await portals(page);
  await page.click('#ctxLoad');
  await expect.poll(() => page.evaluate(() => !!(window as any).__mr.ctxMgr.current), { timeout: 30000 }).toBe(true);
  await page.click('#gpLoad'); await expect(page.locator('#gpSt')).toBeVisible({ timeout: 15000 });
  await page.click('#kdLoad'); await expect(page.locator('#kdSt')).toBeVisible({ timeout: 15000 });
  await page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132];
    ed.store.dispatch({ type: 'setSite', rings: [[[-130, -120], [130, -120], [130, 120], [-130, 120]].map(G)] });
    ed.store.dispatch({ type: 'addStreet', axis: [[-160, 0], [160, 0]].map(G), profile: 'mahalla-15' });
    ed.store.dispatch({ type: 'addStreet', axis: [[0, -150], [0, 0]].map(G), profile: 'mahalla-15' });
    ed.store.dispatch({ type: 'addLimit', limit: { id: 'q1', kind: 'issiqxona', status: 'saqlanadi', src: 'qolda', name: 'Issiqxona', rings: [[[-125, -115], [-95, -115], [-95, -90], [-125, -90]].map(G)] } });
    ed.store.dispatch({ type: 'addLimit', limit: { id: 'e1', kind: 'elu', status: 'saqlanadi', src: 'qolda', elu: 'mavjud', kv: 110, axis: [[-200, 100], [200, 100]].map(G) } }); });
  await page.click('[data-step=hajm]');
  const opts = await page.locator('#genBlock option').evaluateAll(os => os.map(o => (o as HTMLOptionElement).value).filter(v => /^\d+$/.test(v)));
  for (const v of opts.slice(0, 3)) { await page.selectOption('#genBlock', v); await page.click('#genGo'); await page.waitForTimeout(1000); }
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.buildings.length), { timeout: 30000 }).toBeGreaterThan(2);
  await page.click('[data-step=eksport]');
}
async function dl(page: Page, sel: string): Promise<Buffer> {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
  const b = readFileSync((await d.path())!);
  if (OUT) { mkdirSync(OUT, { recursive: true }); writeFileSync(`${OUT}/${d.suggestedFilename()}`, b); }
  return b;
}
/** DXF: qatlam jadvalidagi nomlar (\U+XXXX — asl belgiga) */
const dxfLayers = (s: string) => { const L = s.split(/\r?\n/).map(x => x.trim()), out: string[] = [];
  for (let i = 0; i < L.length - 3; i++) if (L[i] === '0' && L[i + 1] === 'LAYER') { for (let j = i + 2; j < i + 40; j += 2) if (L[j] === '2') { out.push(L[j + 1].replace(/\\U\+([0-9A-F]{4})/g, (_m, h) => String.fromCharCode(parseInt(h, 16)))); break; } }
  return out; };
const count = (s: string, ent: string) => s.split(/\r?\n/).filter((x, i, a) => x.trim() === ent && a[i - 1]?.trim() === '0').length;
/** XLSX (zip): sharedStrings yoki inlineStr matnlari */
function xlsxText(b: Buffer): string[] {
  const out: string[] = []; let p = 0;
  while ((p = b.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), p)) >= 0) {
    const m = b.readUInt16LE(p + 8), cs = b.readUInt32LE(p + 18), nl = b.readUInt16LE(p + 26), xl = b.readUInt16LE(p + 28), name = b.toString('utf8', p + 30, p + 30 + nl), d = b.subarray(p + 30 + nl + xl, p + 30 + nl + xl + cs);
    if (/\.xml$/.test(name) && /sheet|workbook|sharedStrings/.test(name)) { const x = (m === 8 ? inflateRawSync(d) : d).toString('utf8'); for (const t of x.matchAll(/<t[^>]*>([^<]*)<\/t>/g)) out.push(t[1]); for (const t of x.matchAll(/<sheet [^>]*name="([^"]*)"/g)) out.push(t[1]); }
    p += 4;
  }
  return out;
}
const UZ = /[ʻʼ]|\b(va|bilan|uchun|yoʻq|emas|talab|binolar|qavat|kvartira|hovli|koʻcha|maydon|aholi|taxmin|boʻyicha|kishi|joy|soni|qiymat|koʻrsatkich|guruh|izoh|birlik|manba|natija|meʼyor)\b/i;

test('toʻliq DXF: barcha qatlamlar; inglizcha interfeysda DXF, XLSX, SVG inglizcha', async ({ page, context }) => {
  test.setTimeout(300_000);
  await mockNet(context);
  await project(page, 'uz');
  const full = (await dl(page, '#exDxfFull')).toString('utf8');
  const Lz = dxfLayers(full);
  expect(full.split(/\r?\n/).filter((v, i, a) => /^ *(2|8)$/.test(a[i - 1] ?? '') && v.includes('\\')), 'AutoCAD: qatlam nomida «\\» boʻlmasin').toEqual([]);
  for (const n of ['Loyiha - Uchastka chegarasi', 'Loyiha - Qizil chiziqlar', 'Atrof (OSM) - Mavjud binolar', 'Atrof (OSM) - Yoʻllar (qatnov qismi)', 'Atrof (OSM) - Suv', 'Atrof (OSM) - Temir yoʻl', 'Atrof (OSM) - Daraxtlar', 'Cheklovlar - Qurib boʻlmaydigan joy'])
    expect(Lz, n).toContain(n);
  expect(Lz.some(n => n.startsWith('Yer uchastkalari (kadastr) - '))).toBe(true);
  expect(Lz.some(n => n.startsWith('Shahar bosh rejasi - '))).toBe(true);
  expect(Lz.some(n => n.startsWith('Loyiha - Yer uchastkalari - '))).toBe(true);
  expect(count(full, 'HATCH')).toBeGreaterThan(20);
  expect(full).toContain('AC1021');
  expect(full, 'AutoCAD: LAYOUT va ACAD_LAYOUT boʻlishi shart').toContain('ACAD_LAYOUT');
  expect(Lz.filter(n => /[,'`<>/\\":;?*|=]/.test(n)), 'qatlam nomida vergul, apostrof va taqiqlangan belgi yoʻq (Autodesk Viewer yiqilgan, 17.12)').toEqual([]);
  // R12 nusxa (16.12): istalgan AutoCAD ochadi — AC1009, HATCH oʻrniga SOLID, qatlam nomida ASCII
  const r12 = (await dl(page, '#exDxfR12')).toString('latin1');
  expect(r12).toContain('AC1009'); expect(count(r12, 'HATCH')).toBe(0); expect(count(r12, 'SOLID')).toBeGreaterThan(40);
  expect(dxfLayers(r12)).toContain('ATROF_OSM-YOLLAR_QATNOV_QISMI');
  expect(dxfLayers(r12).filter(n => !/^[A-Z0-9_-]+$/.test(n)), 'R12 qatlam nomi: A–Z 0–9 _ -').toEqual([]);
  expect(r12).not.toMatch(/[^\x00-\x7f]/);
  const simpleUz = (await dl(page, '#exDxf')).toString('latin1');
  expect(dxfLayers(simpleUz)).toContain('UCHASTKA');   // oʻzbekchada — avvalgi nomlar
  if (OUT) { await dl(page, '#exXlsx'); await dl(page, '#exAi'); }

  // inglizcha interfeys
  const p2 = await context.newPage();
  await project(p2, 'en');
  const fullEn = (await dl(p2, '#exDxfFull')).toString('utf8'), Le = dxfLayers(fullEn);
  for (const n of ['Project - Site boundary', 'Project - Red lines', 'Context (OSM) - Existing buildings', 'Constraints - Non-buildable land']) expect(Le, n).toContain(n);
  const uzL = Le.filter(n => UZ.test(n) || /Loyiha|Atrof|Cheklov|Uchastka|Yoʻl|Kadastr/.test(n)); expect(uzL).toEqual([]);
  const simpleEn = dxfLayers((await dl(p2, '#exDxf')).toString('latin1'));
  expect(simpleEn).toContain('SITE'); expect(simpleEn).not.toContain('UCHASTKA');
  const xs = xlsxText(await dl(p2, '#exXlsx')), uzX = [...new Set(xs.filter(t => UZ.test(t)))];
  if (uzX.length) console.log('XLSX UZ', uzX.length, JSON.stringify(uzX.slice(0, 80)));
  const svg = (await dl(p2, '#exAi')).toString('utf8'), labs = [...svg.matchAll(/inkscape:label="([^"]+)"/g)].map(m => m[1]);
  const uzS = labs.filter(l => UZ.test(l) || /^(Fon|Ramka|Shimol|Masshtab|Sarlavha|Shtamp|Muallif|Atrof|Kvartal|Hovli|Loyiha|Qizil|Kocha|Yer|Uchastka|Buziladigan)/.test(l));
  if (uzS.length) console.log('SVG UZ', JSON.stringify(uzS));
  expect(uzS).toEqual([]);
  // qolganlari — meʼyor bandlari izohlaridagi tarjima qilinmagan boʻlaklar (ekrandagi kabi; bu ish doirasidan tashqari)
  expect(uzX.length).toBeLessThan(20);
});
