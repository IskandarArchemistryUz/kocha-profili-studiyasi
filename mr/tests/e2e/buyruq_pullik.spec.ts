import { test, expect, type Page } from './fx';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * 23.12 (egasi): buyruq bilan fasad va tom oʻzgarishi pullik «Fasad va tom» qadamini chetlab oʻtmasin.
 * Taklifni koʻrish — bepul; rejaga yozish — qadamning oʻzidagi shart bilan (3 ga dan katta uchastka — «Loyihani ochish», kirmagan boʻlsa — kirish).
 */
type W = { __mr: any };
const API = 'https://api.test';

async function mockApi(page: Page, o: { kirgan: boolean }) {
  const st = { balance: 30, tickets: 0 };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url());
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST' } });
    if (u.pathname === '/me') return o.kirgan ? json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: st.balance, trialsLeft: 1 }) : json(401, { error: 'unauthorized', message: 'Kiring' });
    if (u.pathname === '/auth/config') return json(200, { email: true, phone: false, google: null });
    if (u.pathname === '/quote') return json(200, { items: ['mr.site'], k: 1, coins: 10 });
    if (u.pathname === '/export/ticket') { st.tickets++; st.balance -= 10; return json(200, { ticket: 'x.y', price: 10, k: 1, charged: 10, balance: st.balance, repeat: false, siteHa: 6 }); }
    if (u.pathname === '/project/info') return json(200, { spent: 0, cap: 195, k: 1, genFree: 3 });
    if (u.pathname === '/prices') return json(200, { items: {}, trials: {}, trialsPerWeek: 3 });
    return json(404, {});
  });
  // fx.ts sukut boʻyicha «egasi» qiladi — bu sinovda oddiy foydalanuvchi, hisob yoqilgan
  await page.addInitScript(a => {
    sessionStorage.setItem('wm-test', '1'); localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); localStorage.setItem('lab-buyruq', '1');
    (window as unknown as { claude: unknown }).claude = { use: async (n: string) => (n === 'sample' ? { json: async () => ({ turi: 'imkonsiz', sabab: 'x' }) } : null) };
  }, API);
  return st;
}

const FIXTURE = path.join(import.meta.dirname, '../fixtures/etalon/etalon-mu.archemistry.json');
/** kichik: uchastka chegarasi markazga nisbatan 0,65 ga kichraytiriladi (≈ 2,4 ga — sayt toʻlovi soʻralmaydi, faqat kirish) */
const och = async (page: Page, kichik = false): Promise<void> => {
  await page.goto('./');
  if (kichik) {
    const f = JSON.parse(readFileSync(FIXTURE, 'utf8')), r: [number, number][] = f.project.site.rings[0], c = [0, 1].map(k => r.reduce((t, q) => t + q[k], 0) / r.length);
    f.project.site.rings[0] = r.map(q => [c[0] + (q[0] - c[0]) * 0.65, c[1] + (q[1] - c[1]) * 0.65]);
    await page.locator('#file').setInputFiles({ name: 'kichik.archemistry.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(f)) });
  } else await page.locator('#file').setInputFiles(FIXTURE);
  await page.waitForFunction(() => (window as unknown as W).__mr?.last, null, { timeout: 60_000 });
};
/** Sahnadagi eng katta koʻrinadigan binoning oʻrta nuqtasi */
const bino = (page: Page) => page.evaluate(() => {
  const e = (window as unknown as W).__mr, cv = e.scene.renderer.domElement as HTMLElement, r = cv.getBoundingClientRect(), O: Record<string, [number, number][]> = {};
  for (let y = r.top + 90; y < r.bottom - 120; y += 12) for (let x = r.left + 20; x < r.right - 420; x += 12) { if (document.elementFromPoint(x, y) !== cv) continue; const u = e.obyektTop(x, y); if (u?.tur === 'bino') (O[u.ids[0]] ??= []).push([x, y]); }
  const [id, q] = Object.entries(O).sort((a, b) => b[1].length - a[1].length)[0], c = [0, 1].map(k => q.reduce((t, v) => t + v[k], 0) / q.length);
  return { id, xy: q.sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]))[0] };
});
/** Binoni qisqa bosish bilan tanlaydi va panelni ochadi */
const tanla = async (page: Page): Promise<string> => {
  const p = await bino(page); await page.mouse.click(p.xy[0], p.xy[1]); await expect.poll(() => page.evaluate(() => (window as unknown as W).__mr.sel)).toBe(p.id);
  await page.click('#buyruqTb'); await expect(page.locator('.bq-tan b')).toBeVisible({ timeout: 60_000 }); await expect(page.locator('#bqMatn')).toBeVisible({ timeout: 60_000 }); return p.id;
};
const holat = (page: Page) => page.evaluate(() => JSON.stringify((window as unknown as W).__mr.store.doc.buildings.map((b: any) => [b.id, b.floors, b.mat ?? '', b.col ?? '', b.roofUse ?? null])));
const yoz = async (page: Page, s: string): Promise<void> => { await page.locator('#bqMatn').fill(s); await page.keyboard.press('Enter'); await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 }); };
const FASAD = 'belgilangan binoni fasadini qizil gʻishtli qil';

test('panelda: fasad buyrugʻi «Loyihani ochish»siz qoʻllanmaydi (bekor — oʻzgarmaydi, toʻlov — qoʻllanadi), qavat buyrugʻi bepul', async ({ page }) => {
  test.setTimeout(240_000); const st = await mockApi(page, { kirgan: true }); await och(page); await tanla(page);
  const h0 = await holat(page);
  await page.locator('.bq-tay', { hasText: '1 qavat qoʻsh' }).click(); await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 });
  await page.click('#bqQabul'); await expect.poll(() => holat(page), { timeout: 60_000 }).not.toBe(h0); await expect(page.locator('#kdSite')).toHaveCount(0);
  const h1 = await holat(page);
  await yoz(page, FASAD); await page.click('#bqQabul'); await expect(page.locator('#kdSite')).toBeVisible({ timeout: 20_000 });
  expect(await holat(page)).toBe(h1);
  await page.keyboard.press('Escape'); await expect(page.locator('#kdSite')).toHaveCount(0); expect(await holat(page)).toBe(h1);
  await expect(page.locator('#bqQabul')).toBeEnabled();   // taklif joyida turibdi
  await page.click('#bqQabul'); await page.click('#kdSiteGo'); await expect.poll(() => holat(page), { timeout: 60_000 }).not.toBe(h1);
  expect(st.tickets).toBe(1);
});

test('bosib turib aytilgan fasad buyrugʻi ham shu shartda', async ({ page }) => {
  test.setTimeout(240_000); await mockApi(page, { kirgan: true }); await och(page);
  const p = await bino(page); await page.mouse.move(p.xy[0], p.xy[1]); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up();
  await expect(page.locator('.oq-k')).toBeVisible({ timeout: 20_000 }); const h0 = await holat(page);
  await page.locator('#oqMatn').fill('fasadini qizil gʻishtli qil'); await page.keyboard.press('Enter'); await expect(page.locator('#oqQabul')).toBeEnabled({ timeout: 90_000 });
  await page.click('#oqQabul'); await expect(page.locator('#kdSite')).toBeVisible({ timeout: 20_000 }); expect(await holat(page)).toBe(h0);
  await page.keyboard.press('Escape'); await expect(page.locator('#kdSite')).toHaveCount(0); expect(await holat(page)).toBe(h0); await expect(page.locator('#oqQabul')).toBeEnabled();
  await page.click('#oqQabul'); await page.click('#kdSiteGo'); await expect.poll(() => holat(page), { timeout: 60_000 }).not.toBe(h0);   // toʻlovdan keyin oʻsha taklif yoziladi
});

test('kirmagan foydalanuvchi: tom va fasad buyrugʻi kirish oynasini ochadi, reja oʻzgarmaydi', async ({ page }) => {
  test.setTimeout(240_000); await mockApi(page, { kirgan: false }); await och(page, true); await tanla(page);
  const h0 = await holat(page);
  await page.locator('.bq-tay', { hasText: 'tomning' }).click(); await expect(page.locator('#bqQabul')).toBeEnabled({ timeout: 90_000 }); await page.click('#bqQabul');
  await expect(page.locator('#kirish')).toBeVisible({ timeout: 20_000 }); expect(await holat(page)).toBe(h0);
  await page.keyboard.press('Escape'); await expect(page.locator('#kirish')).toHaveCount(0); expect(await holat(page)).toBe(h0);
});
