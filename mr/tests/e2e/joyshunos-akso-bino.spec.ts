import { test, expect, type Page } from './fx';
import { join } from 'node:path';

/** 17.12 (egasi: «binoni bossangiz — maʼlumot», Gaaga 3D xaritasidagidek): aksonometriyada binoni bosish —
 *  toʻq sariq kontur va kartochka (tur, qavat, balandlik, manba, OSM havolasi); sudrash — kartochka ochmaydi; × va Esc yopadi. */
const FIX = join(process.cwd(), 'tests/e2e/fixtures/terrarium.png');
const C = [69.2797, 41.3111];
const KX = 111320 * Math.cos(C[1] * Math.PI / 180), KY = 111132;
let k = 1;
/** Sunʼiy shahar: 40 × 30 m koʻp kvartirali uylar, qavatlar soni OSM dan; markaziy 3 × 3 katak boʻsh */
function city(): unknown[] {
  const ll = (x: number, y: number) => ({ lat: C[1] + y / KY, lon: C[0] + x / KX }), el: unknown[] = [];
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue; const x = i * 100 + 20, y = j * 100 + 20;
    el.push({ type: 'way', id: 1000 + k++, tags: { building: 'apartments', 'building:levels': String(2 + ((i * 7 + j * 3) & 7)), ...(i === 2 && j === 0 ? { 'addr:housenumber': '12A' } : {}) }, geometry: [ll(x, y), ll(x + 40, y), ll(x + 40, y + 30), ll(x, y + 30), ll(x, y)] }); }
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
const SP = process.env.SHOT_DIR;

/** Mahalliy nuqtaning (m, sharq/shimol, balandlik) ekrandagi oʻrni — sahifa koordinatalarida */
async function screenAt(page: Page, x: number, y: number, up: 'tom' | 'yer'): Promise<{ x: number; y: number; id: number }> {
  return page.evaluate(([x, y, up, KX, KY]) => {
    type V = { set: (a: number, b: number, c: number) => V };
    const a = (window as unknown as { joyAxo: Record<string, any> }).joyAxo, inp = a.inp, C0 = inp.center as [number, number];
    // shu nuqtadagi bino (poydevor markazi boʻyicha)
    let id = -1, h = 0;
    for (const b of inp.bundle.osm.buildings) { const r = b.rings[0]; let cx = 0, cy = 0; for (const q of r) { cx += (q[0] - C0[0]) * KX; cy += (q[1] - C0[1]) * KY; } cx /= r.length; cy /= r.length;
      if (Math.hypot(cx - x, cy - y) < 8) { id = b.id; h = b.h; } }
    const z = a.H(x, y) + (up === 'tom' ? h * 0.98 : 0), host = a.host as HTMLElement, R = host.getBoundingClientRect();
    const v = (a.scene.position.clone() as V).set(x, z, -y);
    const [sx, sy] = a.project(v, 'binolar', a.cam(), host.clientWidth, host.clientHeight);
    return { x: R.left + sx, y: R.top + sy, id };
  }, [x, y, up, KX, KY] as const);
}

test('aksonometriya: binoni bosish — kontur va maʼlumot kartochkasi', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; await open(page, errs);
  await expect.poll(() => page.evaluate(() => { const a = (window as unknown as { joyAxo?: { groups: Map<string, { children: unknown[] }> } }).joyAxo; return a ? a.groups.get('binolar')!.children.length : 0; }), { timeout: 90_000 }).toBeGreaterThan(0);
  const card = page.locator('.axo-bino');
  const sel = () => page.evaluate(() => (window as unknown as { joyAxo: { selected: { id: number } | null } }).joyAxo.selected?.id ?? null);
  // i = 2, j = 0: 40 × 30 m, 8 qavat (2 + (14 & 7)), uy raqami 12A
  const p = await screenAt(page, 240, 35, 'tom');
  expect(p.id).toBeGreaterThan(1000);
  // sudrash (aylantirish) — kartochka ochilmaydi
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 40, p.y + 10, { steps: 4 }); await page.mouse.up();
  await expect(card).toHaveCount(0);
  const q = await screenAt(page, 240, 35, 'tom');
  await page.mouse.click(q.x, q.y);
  await expect(card).toBeVisible();
  expect(await sel()).toBe(q.id);
  await expect(card).toContainText('Koʻp kvartirali uy · 12A');
  await expect(card).toContainText('8 qavat · 26 m');
  await expect(card).toContainText('Manba: OSM: qavatlar soni');
  await expect(card.locator('a')).toHaveAttribute('href', /openstreetmap\.org\/query\?lat=41\.31\d+&lon=69\.28\d+/);
  // kontur: binolar qatlamida toʻq sariq chiziq
  expect(await page.evaluate(() => { const g = (window as unknown as { joyAxo: { groups: Map<string, { children: { userData: { binoSel?: boolean } }[] }> } }).joyAxo.groups.get('binolar')!; return g.children.filter(c => c.userData.binoSel).length; })).toBe(1);
  if (SP) await page.screenshot({ path: `${SP}/akso_bino_kartochka.png` });
  // × — yopadi, kontur ham ketadi
  await card.locator('button.x').click();
  await expect(card).toHaveCount(0);
  expect(await sel()).toBeNull();
  expect(await page.evaluate(() => { const g = (window as unknown as { joyAxo: { groups: Map<string, { children: { userData: { binoSel?: boolean } }[] }> } }).joyAxo.groups.get('binolar')!; return g.children.filter(c => c.userData.binoSel).length; })).toBe(0);
  // boshqa bino: i = -3, j = 2 → 2 + ((-21 + 6) & 7) = 3 qavat; Esc yopadi
  const r = await screenAt(page, -260, 235, 'tom');
  await page.mouse.click(r.x, r.y);
  await expect(card).toBeVisible();
  expect(await sel()).toBe(r.id);
  await expect(card).toContainText('3 qavat · 10 m');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  // boʻsh yerga bosish — ochiq kartochkani yopadi
  await page.mouse.click(q.x, q.y); await expect(card).toBeVisible();
  const g = await screenAt(page, 40, -40, 'yer');
  await page.mouse.click(g.x, g.y);
  await expect(card).toHaveCount(0);
  expect(errs).toEqual([]);
});
