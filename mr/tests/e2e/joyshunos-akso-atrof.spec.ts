import { test, expect, type Page } from './fx';
import { join } from 'node:path';

/** 03.12 (egasi): aksonometriyada doiradan tashqari atrof och rangda koʻrinib turadi (kesilgan disk oʻrniga) va
 *  quyosh sxemasi — faqat tanlangan kun yoʻli, undan ufqqacha shaffof yuza («soyabon»). Tarmoq soxtalashtirilgan. */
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
type Ax = { farCount: number; farGroup: { children: unknown[]; visible: boolean }; day: number; groups: Map<string, { children: { length: number }; traverse: (f: (o: { userData: Record<string, unknown>; visible: boolean }) => void) => void }>; setExplode: (on: boolean) => void };
const ax = (page: Page) => page.evaluateHandle(() => (window as unknown as { joyAxo: Ax }).joyAxo);

test('aksonometriya: atrof och rangda va quyosh soyaboni', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; await open(page, errs);
  await expect.poll(() => page.evaluate(() => { const a = (window as unknown as { joyAxo?: Ax }).joyAxo; return a ? a.groups.get('binolar')!.children.length : 0; }), { timeout: 90_000 }).toBeGreaterThan(0);
  const a = await ax(page);
  // atrof: sukut — yoqilgan; kontekst doirasidan tashqaridagi binolar chizilgan
  await expect(page.locator('#axFar button', { hasText: 'Och rangda' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => a.evaluate(x => x.farCount), { timeout: 30_000 }).toBeGreaterThan(200);
  expect(await a.evaluate(x => x.farGroup.children.length)).toBeGreaterThan(0);
  // yoyilgan rejimda atrof yashirin, qaytganda — yana koʻrinadi
  await a.evaluate(x => x.setExplode(true)); expect(await a.evaluate(x => x.farGroup.visible)).toBe(false);
  await a.evaluate(x => x.setExplode(false)); expect(await a.evaluate(x => x.farGroup.visible)).toBe(true);
  // «Yashirin» — avvalgidek kesilgan disk; tanlov saqlanadi
  await page.locator('#axFar button', { hasText: 'Yashirin' }).click();
  await expect.poll(() => a.evaluate(x => x.farCount)).toBe(0);
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find(k2 => k2.includes('joy-axo'))!) ?? '{}')).far).toBe(false);
  await page.locator('#axFar button', { hasText: 'Och rangda' }).click();
  await expect.poll(() => a.evaluate(x => x.farCount)).toBeGreaterThan(200);
  // quyosh: faqat tanlangan kun koʻrinadi, bitta shaffof yuza va qovurgʻalar
  const sun = await a.evaluate(x => { let sweep = 0, ribs = 0, other = 0; x.groups.get('quyosh')!.traverse(o => { if (o.userData.sweep) sweep++; if (o.userData.ribs) ribs++; if (o.userData.day != null && o.userData.day !== x.day && o.visible) other++; }); return { sweep, ribs, other }; });
  expect(sun).toEqual({ sweep: 1, ribs: 1, other: 0 });
  await expect(page.locator('.axo-hour.off').first()).toBeHidden();
  expect(errs).toEqual([]);
});
