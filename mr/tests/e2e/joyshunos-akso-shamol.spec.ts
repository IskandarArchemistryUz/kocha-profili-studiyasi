import { test, expect, type Page } from './fx';
import { join } from 'node:path';

/** 03.12 (egasi: «strelkalar siyrak va xunuk — jipsroq, shamol yoʻnalishida qimirlab tursin»): aksonometriyada shamol —
 *  binolarni aylanib oʻtuvchi jonli zarra izlari (sukut); avvalgi strelkalar tanlov sifatida qoladi. Tarmoq soxtalashtirilgan. */
const FIX = join(process.cwd(), 'tests/e2e/fixtures/terrarium.png');
const C = [69.2797, 41.3111];
let k = 1;
/** Sunʼiy shahar: ±1500 m toʻr — kontekst (600 m) dan ancha tashqarida ham binolar bor */
function city(): unknown[] {
  const kx = 111320 * Math.cos(C[1] * Math.PI / 180), ky = 111132, ll = (x: number, y: number) => ({ lat: C[1] + y / ky, lon: C[0] + x / kx }), el: unknown[] = [];
  for (let i = -15; i <= 15; i++) for (let j = -15; j <= 15; j++) { if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue; const x = i * 100 + 20, y = j * 100 + 20;
    el.push({ type: 'way', id: k++, tags: { building: 'apartments', 'building:levels': String(2 + ((i * 7 + j * 3) & 7)) }, geometry: [ll(x, y), ll(x + 40, y), ll(x + 40, y + 30), ll(x, y + 30), ll(x, y)] }); }
  for (let i = -6; i <= 6; i++) { el.push({ type: 'way', id: k++, tags: { highway: 'residential' }, geometry: [ll(i * 100, -650), ll(i * 100, 650)] }); el.push({ type: 'way', id: k++, tags: { highway: 'residential' }, geometry: [ll(-650, i * 100), ll(650, i * 100)] }); }
  return el;
}
async function open(page: Page, errs: string[], theme = 'light'): Promise<void> {
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|AJAXError|Failed to load|AbortError/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g|openfreemap|arcgis|gibs\.earthdata/, r => r.abort());
  await page.route(/elevation-tiles-prod/, r => r.fulfill({ path: FIX, contentType: 'image/png' }));
  await page.route(/nominatim\.openstreetmap\.org/, r => r.fulfill({ contentType: 'application/json', body: r.request().url().includes('/reverse') ? '{"address":{"road":"Amir Temur"}}' : '[]' }));
  await page.route(/overpass|kumi\.systems|mail\.ru|private\.coffee/, async r => {
    const body = decodeURIComponent(r.request().postData() || '');
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ elements: body.includes('way["building"]') ? city() : [] }) });
  });
  await page.addInitScript((th: string) => { try { if (!sessionStorage.getItem('joyInit')) { sessionStorage.setItem('joyInit', '1'); localStorage.removeItem('joy-state'); localStorage.setItem('mr-lang', 'uz'); localStorage.setItem('mr-theme', th); } } catch { /* */ } }, theme);
  await page.goto('./joyshunos.html?asosiy=1#/axo');
}
type Obj = { userData: Record<string, unknown>; geometry?: { getAttribute: (n: string) => { array: Float32Array; count: number } } };
type Ax = { windParts: number; windLook: string; flowPick: number; animate: boolean; flows: { deg: number; col: string }[]; inp: { wind: unknown }; setWindLook: (k: string) => void; setExplode: (on: boolean) => void; eff: (id: string) => boolean;
  groups: Map<string, { children: { length: number }; traverse: (f: (o: Obj) => void) => void }> };
const SP = process.env.SHOT_DIR;
/** Sunʼiy shamol guli: ustun — sharq (90°), keyin janubi-gʻarb va shimol */
const WIND = () => { const petals = Array.from({ length: 16 }, () => 1); petals[4] = 30; petals[10] = 16; petals[0] = 9; const tot = petals.reduce((a, b) => a + b, 0); return { petals: petals.map(v => v / tot), rose: petals.map(v => [v * 0.5, v * 0.3, v * 0.2]), bins: [0, 3, 6], mean: 3.2 }; };
const parts = (page: Page) => page.evaluate(() => { const a = (window as unknown as { joyAxo: Ax }).joyAxo; let n = 0, halo = 0, pos: number[] = [], maxR = 0, alpha = 0; a.groups.get('shamol')!.traverse(o => { if (o.userData.halo) halo++; if (o.userData.parts && o.geometry) { n++; const p = o.geometry.getAttribute('position').array, c = o.geometry.getAttribute('color').array; pos = Array.from(p.slice(0, 600)); for (let i = 0; i < p.length; i += 3) maxR = Math.max(maxR, Math.hypot(p[i], p[i + 2])); for (let i = 3; i < c.length; i += 4) alpha = Math.max(alpha, c[i]); } }); return { n, halo, pos, maxR, alpha, count: a.windParts }; });

for (const theme of ['light', 'dark']) test(`aksonometriya: shamol jonli oqim (${theme})`, async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; await open(page, errs, theme);
  await expect.poll(() => page.evaluate(() => { const a = (window as unknown as { joyAxo?: Ax }).joyAxo; return a ? a.groups.get('binolar')!.children.length : 0; }), { timeout: 90_000 }).toBeGreaterThan(0);
  // sukut — «Jonli oqim»
  await expect(page.locator('#axWindLook button', { hasText: 'Jonli oqim' })).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(w => { const a = (window as unknown as { joyAxo: Ax }).joyAxo; a.inp.wind = w; a.setWindLook('oqim'); }, WIND());
  const p0 = await parts(page);
  expect(p0.n).toBe(1); expect(p0.count).toBeGreaterThan(300); expect(p0.halo).toBe(0);
  expect(p0.alpha).toBeGreaterThan(0.3); expect(p0.maxR).toBeLessThanOrEqual(600 * 0.98 + 3);   // doiradan chiqmaydi
  // harakat: bir ozdan keyin izlar joyi oʻzgargan; ustun shamol sharqdan — oʻrtacha siljish gʻarbga (x kamayadi)
  if (await page.evaluate(() => (window as unknown as { joyAxo: Ax }).joyAxo.animate)) await expect.poll(async () => { const p1 = await parts(page); return p1.pos.some((v, i) => Math.abs(v - p0.pos[i]) > 0.5); }, { timeout: 10_000 }).toBe(true);
  const dx = await page.evaluate(() => { const a = (window as unknown as { joyAxo: Ax }).joyAxo; let s = 0; a.groups.get('shamol')!.traverse(o => { if (o.userData.parts && o.geometry) { const p = o.geometry.getAttribute('position').array; for (let i = 0; i < p.length; i += 18) s += p[i + 6] - p[i]; } }); return s; });
  expect(dx).toBeLessThan(0);
  if (SP) await page.screenshot({ path: `${SP}/akso_shamol_oqim_${theme}.png` });
  // afsonadan boshqa shamolni tanlash — oqim oʻsha yoʻnalishga oʻtadi
  await expect(page.locator('li.axflow')).toHaveCount(3);
  await page.locator('li.axflow').nth(2).click();
  await expect(page.locator('li.axflow.on')).toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { joyAxo: Ax }).joyAxo.flowPick)).toBe(2);
  expect((await parts(page)).n).toBe(1);
  // «Strelkalar» — avvalgi lentalar (ushlab burish shu rejimda); tanlov saqlanadi
  await page.locator('#axWindLook button', { hasText: 'Strelkalar' }).click();
  const p2 = await parts(page); expect(p2.n).toBe(0); expect(p2.count).toBe(0); expect(p2.halo).toBeGreaterThan(0);
  await expect(page.locator('li.axflow')).toHaveCount(0);
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find(k2 => k2.includes('joy-axo'))!) ?? '{}')).wl).toBe('strelka');
  if (SP) await page.screenshot({ path: `${SP}/akso_shamol_strelka_${theme}.png` });
  await page.locator('#axWindLook button', { hasText: 'Jonli oqim' }).click();
  expect((await parts(page)).n).toBe(1);
  expect(errs).toEqual([]);
});

/** 16.12 (egasi: «yengil shamol simulyatsiyasi, aynan shamol guli yoʻnalishlari boʻyicha»): «Zich oqim» — zarralar videokartada,
 *  yerda tezlik maydoni (oqim / yillik), uchala shamol birga, bino balandligi boʻyicha pana. Shader xatosi boʻlsa konsolga chiqadi. */
type Gx = Ax & { gpuOk: boolean; windGpuParts: number; windAll: boolean; windField: string; windH: boolean; annBusy: boolean; renderer: { debug: { checkShaderErrors: boolean } }; gpu: { sys: { fr: number }[] } | null };
test('aksonometriya: zich oqim (videokartada)', async ({ page }) => {
  test.setTimeout(200_000);
  const errs: string[] = []; await open(page, errs);
  await expect.poll(() => page.evaluate(() => { const a = (window as unknown as { joyAxo?: Ax }).joyAxo; return a ? a.groups.get('binolar')!.children.length : 0; }), { timeout: 90_000 }).toBeGreaterThan(0);
  const ok = await page.evaluate(w => { const a = (window as unknown as { joyAxo: Gx }).joyAxo; a.renderer.debug.checkShaderErrors = true; a.inp.wind = w; a.setWindLook('oqim'); return a.gpuOk; }, WIND());
  test.skip(!ok, 'Bu brauzerda WebGL2 suzuvchi teksturasi yoʻq — zich oqim tugmasi chiqmaydi');
  const zich = page.locator('#axWindLook button', { hasText: 'Zich oqim' });
  await expect(page.locator('#axWindLook button')).toHaveText(['Jonli oqim', 'Zich oqim', 'Strelkalar']);
  await zich.click();
  await expect(zich).toHaveAttribute('aria-pressed', 'true');
  const gx = () => page.evaluate(() => { const a = (window as unknown as { joyAxo: Gx }).joyAxo; return { n: a.windGpuParts, cpu: a.windParts, all: a.windAll, f: a.windField, h: a.windH, fr: a.gpu?.sys[0]?.fr ?? 0, look: a.windLook }; });
  const g0 = await gx(); expect(g0.look).toBe('zich'); expect(g0.n).toBeGreaterThan(10_000); expect(g0.cpu).toBe(0);
  expect((await parts(page)).n).toBe(0);   // jonli oqim (CPU) zarralari yoʻq
  if (await page.evaluate(() => (window as unknown as { joyAxo: Ax }).joyAxo.animate)) await expect.poll(async () => (await gx()).fr, { timeout: 10_000 }).toBeGreaterThan(g0.fr + 3);
  // harakat tekshirildi — qolgan qadamlarda toʻxtatamiz: SwiftShader da har kadr soniyalab chiziladi, bosishlar kadr kutib qoladi
  await page.evaluate(() => { (window as unknown as { joyAxo: Ax }).joyAxo.animate = false; });
  // yerdagi maydon: oqim tezligi → legenda m/s; yillik → 16 yoʻnalish hisoblangach legenda oʻzgaradi
  await page.locator('#axWindField button', { hasText: 'Oqim tezligi' }).click();
  await expect(page.locator('#axWindLeg')).toContainText('m/s');
  await page.locator('#axWindField button', { hasText: 'Yillik' }).click();
  await expect(page.locator('#axWindLeg')).toContainText('Yillik oʻrtacha', { timeout: 30_000 });
  // uchala shamol birga — hamma bandlar yoniq; bitta shamolni tanlash — qaytadan bittasi
  await page.locator('#axFlowAll').click();
  await expect(page.locator('li.axflow.on')).toHaveCount(4);
  expect((await gx()).all).toBe(true);
  await page.locator('#axWindH button', { hasText: 'Hisobga olinadi' }).click();
  expect((await gx()).h).toBe(true);
  await expect(page.locator('#axWindLeg')).toContainText('Yillik oʻrtacha', { timeout: 30_000 });
  if (SP) await page.screenshot({ path: `${SP}/akso_shamol_zich.png` });
  const st = JSON.parse(await page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find(k2 => k2.includes('joy-axo'))!) ?? '{}'));
  expect([st.wl, st.wa, st.wf, st.wh]).toEqual(['zich', true, 'yillik', true]);
  await page.locator('li.axflow').nth(1).click();
  await expect(page.locator('li.axflow.on')).toHaveCount(1);
  expect((await gx()).all).toBe(false);
  // qaytish — jonli oqim, videokarta zarralari olib tashlanadi
  await page.locator('#axWindLook button', { hasText: 'Jonli oqim' }).click();
  const g1 = await gx(); expect(g1.n).toBe(0); expect((await parts(page)).n).toBe(1);
  await expect(page.locator('#axWindField')).toHaveCount(0);
  expect(errs).toEqual([]);
});
