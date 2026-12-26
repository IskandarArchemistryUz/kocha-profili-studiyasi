import { test, expect, type Page } from './fx';

/** Egasi paneli · Foydalanish xaritasi (25.12.2026): dunyo → viloyat → tuman, oylik / 4 oylik / yillik; faqat egasiga */
const API = 'https://api.test';
const C = 'Uzbekistan|Tashkent|Chilanzar', SH = 'Uzbekistan|Tashkent|Shaykhantokhur', SAM = 'Uzbekistan|Samarqand Region|Samarkand city';
const q = (oy: string, h: string, tur: string, nima: string, soni: number, tanga = 0) => ({ oy, h, tur, nima, soni, tanga });
const HUDUD = { at: '2027-02-10T07:00:00Z', oy: '2027-02',
  hudud: [q('2027-01', C, 'loyiha', '', 20), q('2027-01', SH, 'loyiha', '', 7), q('2027-01', 'Kenya', 'loyiha', '', 3), q('2026-12', C, 'loyiha', '', 10), q('2027-02', SAM, 'loyiha', '', 4),
    q('2027-01', C, 'tanga', 'mr.dxf', 5, 60), q('2027-01', C, 'fayl', 'mr.dxf', 5), q('2027-01', 'Kenya', 'tanga', 'mr.site', 1, 14), q('2027-01', SH, 'fayl', 'mr.album', 2), q('2027-02', SAM, 'loyiha', '', 1), q('2027-02', 'Kazakhstan', 'loyiha', '', 2)],
  jami: [{ oy: '2027-01', tur: 'tanga', nima: 'mr.dxf', soni: 7, tanga: 84 }, { oy: '2027-01', tur: 'tanga', nima: 'mr.site', soni: 1, tanga: 14 }, { oy: '2027-01', tur: 'fayl', nima: 'mr.dxf', soni: 7, tanga: 0 }, { oy: '2027-01', tur: 'fayl', nima: 'mr.album', soni: 2, tanga: 0 },
    { oy: '2026-11', tur: 'tanga', nima: 'render', soni: 9, tanga: 18 }] };
async function mock(page: Page, owner = true): Promise<{ n: number }> {
  const hits = { n: 0 };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url()), headers = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, b: unknown) => r.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(b) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'boss@mail.uz', phone: null, name: null, balance: 30, trialsLeft: 3, owner });
    if (u.pathname === '/owner/hudud') { hits.n++; return owner ? json(200, HUDUD) : json(403, { error: 'forbidden' }); }
    return json(404, { message: 'yoʻq' });
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('mr-lang', 'uz'); }, API);
  return hits;
}
const shot = async (page: Page, n: string) => { if (process.env.GX_SHOTS) await page.locator('#ownHudud').screenshot({ path: `${process.env.GX_SHOTS}/${n}.png` }); };

test('foydalanish xaritasi: dunyo, viloyat, tuman; davrlar va tanga sarfi', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await mock(page); await page.goto('./#/egasi');
  const M = page.locator('#hxMap'), K = page.locator('#hxKpi button'), L = page.locator('#hxList');
  await expect(page.locator('#hxNom')).toHaveText('Fevral 2027');
  await expect(K.first().locator('b')).toHaveText('7');                          // 5 Samarqand + 2 Qozogʻiston
  await expect(K.first()).toContainText('oldingi davrda 30');                    // davr tugamagan: foiz yoʻq
  await expect(K.first()).not.toContainText('▼');
  await page.click('#hxOldin');
  await expect(page.locator('#hxTopilma')).toHaveText('Eng koʻp loyiha: Oʻzbekiston (90 %)');
  await expect(K.first()).toContainText('▲ 200 %');
  await expect(M.locator('path[data-n="Kenya"]')).toHaveAttribute('aria-label', 'Keniya: 3');
  await expect(M.locator('path[data-n="Chad"]')).toHaveAttribute('style', /--c0/);   // ish yoʻq davlat — kulrang
  await shot(page, 'xarita_dunyo');
  await page.click('#hxQita [data-k=afrika]');
  await expect(L.locator('button')).toHaveCount(1); await expect(L).toContainText('Keniya');
  await shot(page, 'xarita_afrika');
  await page.click('#hxQita [data-k=dunyo]');
  // tanga: hududi nomaʼlum sarf ham koʻrinadi va jamiga kiradi
  await K.nth(1).click();
  await expect(K.nth(1).locator('b')).toHaveText('98');
  await expect(L.locator('[data-n="?"]')).toContainText('24');
  await L.locator('[data-n="Kenya"]').click();
  await expect(page.locator('#hxSarf')).toContainText('Katta uchastkani ochish');
  await expect(page.locator('#hxSarf')).not.toContainText('DXF');
  await L.locator('[data-n="Uzbekistan"]').click(); await K.first().click();
  await page.click('#hxKir');                                                    // viloyatlar
  await expect(L.locator('[data-n="Uzbekistan|Tashkent"]')).toContainText('27');
  await shot(page, 'xarita_viloyat');
  await L.locator('[data-n="Uzbekistan|Tashkent"]').click(); await page.click('#hxKir');
  await expect(L.locator('button')).toHaveCount(13);                             // ish yoʻq tumanlar ham roʻyxatda
  await expect(M.locator(`path[data-n="${SH}"]`)).toHaveAttribute('aria-label', 'Shayxontohur tumani: 7');
  await M.locator(`path[data-n="${C}"]`).focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#hxSarf')).toContainText('DXF');
  await shot(page, 'xarita_toshkent');
  await page.click('#hxDavr [data-k=chorak]');
  await expect(page.locator('#hxNom')).toHaveText('Yanvar–aprel 2027');
  await page.click('#hxDavr [data-k=yil]'); await page.click('#hxOldin');
  await expect(page.locator('#hxNom')).toHaveText('2026');
  await expect(K.first().locator('b')).toHaveText('10');
  expect(errs).toEqual([]);
});

test('foydalanish xaritasi: telefon va tungi rejim — sahifa yonga siljimaydi', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('mr-theme', 'dark'));
  await mock(page); await page.goto('./#/egasi');
  await page.click('#hxOldin');
  await expect(page.locator('#hxMap path').first()).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await shot(page, 'xarita_telefon');
});

test('foydalanish xaritasi: oddiy foydalanuvchida soʻrov ham, xarita ham yoʻq', async ({ page }) => {
  const hits = await mock(page, false);
  await page.goto('./#/egasi');
  await expect(page.locator('#ownDenied')).toBeVisible();
  await expect(page.locator('#ownHudud')).toBeHidden();
  expect(hits.n).toBe(0);
});
