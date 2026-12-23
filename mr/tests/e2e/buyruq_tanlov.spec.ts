import { test, expect, type Page } from './fx';
import path from 'node:path';

/**
 * 23.12 (egasi: B-21 ni belgilab, panelga «tanlangan binoni fasadini qizil gʻishtli qil» yozdi — panel «binoni bosib turing» dedi):
 * panelda «Tanlangan B-…» turganda obyektning oʻziga aytilgan buyruq oʻshanga bajariladi va oq chizma uslubida ham koʻrinadi.
 */
type W = { __mr: any; __sorov: string[] };

/** Koʻrsatmaga amal qiladigan «model»: binoning oʻz amallari taklif qilingan boʻlsa — korinish, boʻlmasa (eski koʻrsatma) — «bosib turing» */
const model = (): void => {
  const w = window as unknown as W & { claude: unknown }; w.__sorov = [];
  w.claude = { use: async (n: string) => (n !== 'sample' ? null : { json: async (s: string) => {
    w.__sorov.push(s); const gap = JSON.parse(s.match(/FOYDALANUVCHI JUMLASI[^:]*: (".*?")(\n|$)/)![1]) as string;
    if (/oshmasin/.test(gap)) return { turi: 'buyruq', amallar: [{ amal: 'qavat', qamrov: { hammasi: true }, tur: 'kopi', n: 7 }] };
    return s.includes('"amal":"korinish"') ? { turi: 'buyruq', amallar: [{ amal: 'korinish', material: 'gisht', rang: '#a8432f' }] } : { turi: 'imkonsiz', sabab: 'Sahnada oʻsha binoni bosib turing, buyruqni oʻsha yerda bering.' };
  } }) };
};
test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem('lab-buyruq', '1')); await page.addInitScript(model); });

const och = async (page: Page): Promise<void> => {
  await page.goto('./'); await page.locator('#file').setInputFiles(path.join(import.meta.dirname, '../fixtures/etalon/etalon-mu.archemistry.json'));
  await page.waitForFunction(() => (window as unknown as W).__mr?.last, null, { timeout: 60_000 });
};
/** Sahnadagi binoni sichqonchaning qisqa bosishi bilan tanlaydi va paneli ochadi */
const tanla = async (page: Page): Promise<string> => {
  const p = await page.evaluate(() => {
    const e = (window as unknown as W).__mr, cv = e.scene.renderer.domElement as HTMLElement, r = cv.getBoundingClientRect(), O: Record<string, [number, number][]> = {};
    for (let y = r.top + 90; y < r.bottom - 120; y += 12) for (let x = r.left + 20; x < r.right - 420; x += 12) { if (document.elementFromPoint(x, y) !== cv) continue; const u = e.obyektTop(x, y); if (u?.tur === 'bino') (O[u.ids[0]] ??= []).push([x, y]); }
    const [id, q] = Object.entries(O).sort((a, b) => b[1].length - a[1].length)[0], c = [0, 1].map(k => q.reduce((t, v) => t + v[k], 0) / q.length); return { id, xy: q.sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]))[0] };
  });
  await page.mouse.click(p.xy[0], p.xy[1]); await expect.poll(() => page.evaluate(() => (window as unknown as W).__mr.sel)).toBe(p.id);
  await page.click('#buyruqTb'); await expect(page.locator('.bq-tan b')).toBeVisible({ timeout: 60_000 }); await expect(page.locator('#bqMatn')).toBeVisible({ timeout: 60_000 }); return p.id;
};
const fasadlar = (page: Page) => page.evaluate(() => (window as unknown as W).__mr.store.doc.buildings.map((b: any) => [b.id, b.mat ?? '', b.col ?? '']) as [string, string, string][]);
const holati = (page: Page) => page.evaluate(() => { const e = (window as unknown as W).__mr; return { sel: e.sel as string | null, material: !!e.scene.fineMat, uslub: e.scene.lk?.id ?? e.scene.style }; });
const yoz = async (page: Page, s: string): Promise<void> => { await page.locator('#bqMatn').fill(s); await page.keyboard.press('Enter'); };

test('tanlangan bino fasadi: panelning oʻzida bajariladi, oq chizmada koʻrinadi, faqat oʻsha bino oʻzgaradi', async ({ page }) => {
  test.setTimeout(240_000); await och(page); const id = await tanla(page), f0 = await fasadlar(page);
  expect((await holati(page)).material).toBe(false);   // oq chizma: material hali koʻrinmaydi
  await yoz(page, 'tanlangan binoni fasadini qizili gishtli qil');   // egasining xato harfli jumlasi — AI yoʻli
  await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 }); await expect(page.locator('.bq-kart .bq-am')).toContainText(/B-\d+: fasad: gʻisht, qizil rang/i);
  expect(await fasadlar(page)).toEqual(f0); expect((await holati(page)).material).toBe(true);   // taklif koʻrinib turibdi, rejaga yozilmagan
  await page.click('#bqQabul'); await expect.poll(async () => (await fasadlar(page)).find(x => x[0] === id)![1], { timeout: 60_000 }).toBe('gisht');
  const f1 = await fasadlar(page); expect(f1.filter((x, i) => x[1] !== f0[i][1] || x[2] !== f0[i][2]).map(x => x[0])).toEqual([id]); expect(f1.find(x => x[0] === id)![2]).toMatch(/^#[0-9a-f]{6}$/);
  await expect.poll(() => holati(page)).toMatchObject({ sel: id, material: true });   // bino yana tanlangan, rang koʻrinib turibdi
  await page.keyboard.press('Control+z'); await expect.poll(() => fasadlar(page)).toEqual(f0); await expect.poll(async () => (await holati(page)).material).toBe(false);
});

test('aniq jumla AI siz oʻqiladi; butun rejaga aytilgani tanlangan binoga yopishib qolmaydi', async ({ page }) => {
  test.setTimeout(240_000); await och(page); await tanla(page);
  await yoz(page, 'belgilangan binoni fasadini qizil gʻishtli qil'); await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 });
  expect(await page.evaluate(() => (window as unknown as W).__sorov.length)).toBe(0);
  await page.click('#bqRad'); await expect.poll(async () => (await holati(page)).material).toBe(false);
  await yoz(page, 'binolar 7 qavatdan oshmasin'); await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 });
  expect(await page.evaluate(() => (window as unknown as W).__sorov.length)).toBe(1); await expect(page.locator('.bq-kart .bq-am')).not.toContainText(/^B-\d+:/);
  expect(await page.evaluate(() => (window as unknown as W).__mr.buyruq.x.ozgargan.length)).toBeGreaterThan(1);
});

/** Har matnning oʻz foniga WCAG kontrasti; shaffoflik (opacity) va rang alfasi hisobga olinadi */
const kontrast = (page: Page, tanlov: string) => page.evaluate(q => {
  const x = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
  const rgba = (c: string) => { x.clearRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return Array.from(x.getImageData(0, 0, 1, 1).data); };
  const yor = (c: number[]) => [0.2126, 0.7152, 0.0722].reduce((t, k, i) => { const v = c[i] / 255; return t + k * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
  const ust = (a: number[], b: number[], k: number) => b.map((v, i) => a[i] * k + v * (1 - k));
  return [...document.querySelectorAll<HTMLElement>(q)].filter(e => e.offsetParent && e.textContent!.trim()).map(e => {
    let a = 1, tugadi = false; const fonlar: number[][] = [];
    for (let n: Element | null = e; n; n = n.parentElement) { const s = getComputedStyle(n), f = rgba(s.backgroundColor); a *= +s.opacity; if (!tugadi && f[3] > 0) { fonlar.push(f); tugadi = f[3] === 255; } }
    const fon = fonlar.reverse().reduce((t, f) => ust(f, t, f[3] / 255), [255, 255, 255]), m = rgba(getComputedStyle(e).color), [p, r] = [yor(ust(m, fon, a * m[3] / 255)), yor(fon)].sort((i, j) => j - i);
    return [e.textContent!.trim(), Math.round((p + 0.05) / (r + 0.05) * 100) / 100] as [string, number];
  });
}, tanlov);

test('taklif koʻrinib turganda pastki koʻrsatkichlar xira boʻlsa ham oʻqiladi (kontrast ≥ 4,5)', async ({ page }) => {
  test.setTimeout(240_000); await och(page); await tanla(page);
  const Q = '.kpibar .kpi > b, .kpibar .kpi > span', sonlar = async () => (await kontrast(page, '.kpibar .kpi > b')).map(k => k[1]);
  const oldin = await sonlar(); expect(oldin.length).toBeGreaterThan(2);
  await yoz(page, 'belgilangan binoni fasadini qizil gʻishtli qil'); await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 });
  for (const mavzu of ['light', 'dark']) {
    await page.evaluate(m => { document.documentElement.dataset.theme = m; }, mavzu);
    await expect.poll(async () => (await kontrast(page, Q)).filter(k => k[1] < 4.5), { message: mavzu }).toEqual([]);
  }
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  expect(Math.max(...await sonlar())).toBeLessThan(Math.max(...oldin) / 2);   // baribir sezilib turadi: bu sonlar taklifniki emas
});
