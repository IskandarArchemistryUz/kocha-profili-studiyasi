import { test, expect, type Page } from './fx';
import { join } from 'node:path';

/** 17.12 (egasi: «shaharni qatlamlarga ajratamiz — oxirgi qatlam joy bahosi»): aksonometriyada «Joy bahosi» qatlami —
 *  toʻrt mezon (xizmat, yashil, koʻcha, nishab) ogʻirliklari bilan; yoyilganda eng yuqori plastinka. Tarmoq soxtalashtirilgan. */
const FIX = join(process.cwd(), 'tests/e2e/fixtures/terrarium.png');
const C = [69.2797, 41.3111];
let k = 1;
/** Sunʼiy shahar: ±1500 m toʻr — kontekst (600 m) dan ancha tashqarida ham binolar bor */
function city(): unknown[] {
  const kx = 111320 * Math.cos(C[1] * Math.PI / 180), ky = 111132, ll = (x: number, y: number) => ({ lat: C[1] + y / ky, lon: C[0] + x / kx }), el: unknown[] = [];
  for (let i = -15; i <= 15; i++) for (let j = -15; j <= 15; j++) { if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue; const x = i * 100 + 20, y = j * 100 + 20;
    el.push({ type: 'way', id: k++, tags: { building: 'apartments', 'building:levels': String(2 + ((i * 7 + j * 3) & 7)) }, geometry: [ll(x, y), ll(x + 40, y), ll(x + 40, y + 30), ll(x, y + 30), ll(x, y)] }); }
  for (let i = -6; i <= 6; i++) { el.push({ type: 'way', id: k++, tags: { highway: 'residential' }, geometry: [ll(i * 100, -650), ll(i * 100, 650)] }); el.push({ type: 'way', id: k++, tags: { highway: 'residential' }, geometry: [ll(-650, i * 100), ll(650, i * 100)] }); }
  // bogʻ: markazdan shimoli-sharqda
  el.push({ type: 'way', id: k++, tags: { leisure: 'park' }, geometry: [ll(150, 150), ll(350, 150), ll(350, 350), ll(150, 350), ll(150, 150)] });
  return el;
}
async function open(page: Page, errs: string[]): Promise<void> {
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|AJAXError|Failed to load|AbortError/.test(m.text())) errs.push(`console: ${m.text().slice(0, 200)}`); });
  await page.route(/fonts\.g|openfreemap|arcgis|gibs\.earthdata/, r => r.abort());
  await page.route(/elevation-tiles-prod/, r => r.fulfill({ path: FIX, contentType: 'image/png' }));
  await page.route(/nominatim\.openstreetmap\.org/, r => r.fulfill({ contentType: 'application/json', body: r.request().url().includes('/reverse') ? '{"address":{"road":"Amir Temur"}}' : '[]' }));
  await page.route(/overpass|kumi\.systems|mail\.ru|private\.coffee/, async r => {
    const body = decodeURIComponent(r.request().postData() || '');
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ elements: body.includes('way["building"]') ? city() : [] }) });
  });
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('joyInit')) { sessionStorage.setItem('joyInit', '1'); localStorage.removeItem('joy-state'); localStorage.setItem('mr-lang', 'uz'); } } catch { /* */ } });
  await page.goto('./joyshunos.html?asosiy=1#/axo');
}
type Ax = { vis: Record<string, boolean>; bahoW: Record<string, number>; exploded: boolean; groups: Map<string, { children: { length: number; [i: number]: { name: string } }; position: { y: number } }>;
  bahoGrid: () => { n: number; R: number; v: Float32Array } | null; setExplode: (on: boolean) => void; eff: (id: string) => boolean; order: string[] };
const SP = process.env.SHOT_DIR;

test('aksonometriya: joy bahosi qatlami va mezon ogʻirliklari', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; await open(page, errs);
  await expect.poll(() => page.evaluate(() => { const a = (window as unknown as { joyAxo?: Ax }).joyAxo; return a ? a.groups.get('binolar')!.children.length : 0; }), { timeout: 90_000 }).toBeGreaterThan(0);
  // sukut: oʻchiq, roʻyxatda eng yuqorida (oxirgi)
  const li = page.locator('.joy-axlist li[data-ax="baho"]');
  await expect(li).toHaveClass(/off/);
  expect(await page.evaluate(() => { const o = (window as unknown as { joyAxo: Ax }).joyAxo.order; return o[o.length - 1]; })).toBe('baho');
  await expect(page.locator('[data-bw]')).toHaveCount(0);
  await li.locator('button.check').click();
  await expect(li).not.toHaveClass(/off/);
  const st = () => page.evaluate(() => { const a = (window as unknown as { joyAxo: Ax }).joyAxo, g = a.bahoGrid(); let fin = 0, nan = 0, lo = 1, hi = 0, s = 0;
    if (g) for (const v of g.v) { if (Number.isNaN(v)) nan++; else { fin++; lo = Math.min(lo, v); hi = Math.max(hi, v); s += v; } }
    const gr = a.groups.get('baho')!; return { fin, nan, lo, hi, mean: fin ? s / fin : 0, mesh: gr.children.length ? gr.children[0].name : '', w: { ...a.bahoW } }; });
  const s0 = await st();
  expect(s0.mesh).toBe('joy-bahosi');
  expect(s0.fin).toBeGreaterThan(2000); expect(s0.nan).toBeGreaterThan(500);   // bino ichi va doiradan tashqari — baholanmaydi
  expect(s0.lo).toBeGreaterThanOrEqual(0); expect(s0.hi).toBeLessThanOrEqual(1); expect(s0.hi - s0.lo).toBeGreaterThan(0.2);
  await expect(page.locator('#axBahoLeg')).toContainText('Joy bahosi');
  // ogʻirlik: faqat koʻcha muhim, qolganlari yoʻq — oʻrtacha oʻzgaradi
  await expect(page.locator('[data-bw]')).toHaveCount(4);
  for (const k of ['xizmat', 'yashil', 'nishab']) await page.locator(`[data-bw="${k}"] button`, { hasText: 'Yoʻq' }).click();
  await page.locator('[data-bw="kocha"] button', { hasText: 'Muhim' }).click();
  await expect(page.locator('[data-bw="kocha"] button', { hasText: 'Muhim' })).toHaveAttribute('aria-pressed', 'true');
  const s1 = await st();
  expect(s1.w).toEqual({ xizmat: 0, yashil: 0, kocha: 2, nishab: 0 });
  expect(Math.abs(s1.mean - s0.mean)).toBeGreaterThan(0.02);
  const saved = JSON.parse(await page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find(k2 => k2.includes('joy-axo'))!) ?? '{}'));
  expect(saved.bw).toEqual({ xizmat: 0, yashil: 0, kocha: 2, nishab: 0 });
  // yoyilgan: joy bahosi — eng yuqori plastinka
  await page.evaluate(() => (window as unknown as { joyAxo: Ax }).joyAxo.setExplode(true));
  const ys = await page.evaluate(() => { const a = (window as unknown as { joyAxo: Ax }).joyAxo; return a.order.filter(id => a.eff(id)).map(id => [id, a.groups.get(id)!.position.y] as [string, number]); });
  expect(ys[ys.length - 1][0]).toBe('baho'); expect(ys[ys.length - 1][1]).toBe(Math.max(...ys.map(v => v[1])));
  if (SP) await page.screenshot({ path: `${SP}/akso_joy_bahosi.png` });
  expect(errs).toEqual([]);
});
