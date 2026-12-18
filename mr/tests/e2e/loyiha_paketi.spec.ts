import { test, expect, type Page } from './fx';

/** 18.12: Loyiha paketi — katta uchastkada paket taklifi, paket oynasi (asoschilar narxi, toʻlov), faol paket bilan oynasiz */
const API = 'https://api.test';
async function mockApi(page: Page, o: { pass?: boolean } = {}) {
  const st = { orders: [] as Record<string, unknown>[], tickets: [] as Record<string, unknown>[], pass: !!o.pass };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), b = r.request().postDataJSON?.() ?? {};
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST' } });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 5, trialsLeft: 3 });
    if (u.pathname === '/auth/config') return json(200, { email: true, phone: false, google: null });
    if (u.pathname === '/quote') return json(200, { items: b.items, k: 1, coins: 12 });
    if (u.pathname === '/prices') return json(200, { items: {}, trials: {}, trialsPerWeek: 3, genFree: 3 });
    if (u.pathname === '/project/info') return json(200, { spent: 0, cap: 195, k: 1.4, genFree: 3, siteHa: 0, ha: 6, pass: st.pass ? { tier: 'm', maxHa: 10, expiresAt: '2027-06-16T10:00:00Z', covers: true } : null, filesLeft: 0 });
    if (u.pathname === '/pay/config') return json(200, { payme: true, click: true, multicard: false, packs: [] });
    if (u.pathname === '/pass/quote') return json(200, { project: b.project, ha: 6, tier: 'm', maxHa: 10, list: 2900000, founder: true, foundersLeft: 17, credit: 0, uzs: 1740000, days: 180, renderCoins: 30, upgrade: null, file: { uzs: 249000, days: 30 } });
    if (u.pathname === '/pay/order') { st.orders.push(b); return json(200, { orderId: 77, amount: 1740000, coins: 30, url: `${new URL(page.url()).origin}/app/#tolov-sinov` }); }
    if (u.pathname === '/export/ticket') { st.tickets.push(b); return json(200, { ticket: 'x.y', price: 12, k: 1, charged: 0, balance: 5, repeat: false, pass: 'pass', siteHa: 6 }); }
    return json(404, {});
  });
  await page.addInitScript(a => { sessionStorage.setItem('wm-test', '1'); localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); }, API);
  return st;
}
async function bigSite(page: Page) {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '300'); await page.fill('#rh', '200'); await page.click('#rectSite');   // 6 ga
  await expect(page.locator('#kSite b')).toHaveText(/^6,0/);
}

test('katta uchastka: «Loyihani ochish» yonida Loyiha paketi → asoschilar narxi, toʻlovga loyiha va maydon bilan', async ({ page }) => {
  const st = await mockApi(page);
  await bigSite(page);
  await page.click('[data-step=fasad]');
  await expect(page.locator('#kdSite')).toBeVisible();
  await expect(page.locator('#kdPass')).toContainText('Loyiha paketi');
  await page.click('#kdPass');
  const d = page.locator('#kdPass[role=dialog]');
  await expect(d).toBeVisible();
  await expect(d.locator('.pk-founder')).toContainText('qoldi 17 / 20');
  await expect(d.locator('.pk-old')).toContainText('2 900 000');
  await expect(d.locator('.pk-price b')).toContainText('1 740 000');
  await expect(d).toContainText('3–10 ga');
  await expect(d).toContainText('+30 tanga Render uchun');
  await expect(d.locator('#pkInv')).toHaveAttribute('href', /^mailto:info@archemistry\.uz\?subject=.*hisob-faktura/);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/paket_oyna.png` });
  await page.click('#pkGo');
  await expect.poll(() => st.orders.length).toBe(1);
  expect(st.orders[0]).toMatchObject({ pack: 'pass', provider: 'payme' });
  expect(String(st.orders[0].project)).toMatch(/^p_/);
  expect(Number(st.orders[0].areaHa)).toBeGreaterThan(5.9);
});

test('faol paket: 7-qadamga oynasiz oʻtadi', async ({ page }) => {
  await mockApi(page, { pass: true });
  await bigSite(page);
  await page.click('[data-step=quyosh]');
  await page.click('[data-step=fasad]');
  await expect(page.locator('.rb[data-step=fasad]')).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#kdSite')).toHaveCount(0);
});
