import { test, expect, type Page } from './fx';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Saytdan ilova sifatida oʻrnatish (js/ornatish.js, manifest.webmanifest): .exe va doʻkonsiz, brauzerning oʻzi oʻrnatadi */
const ROOT = resolve(process.cwd(), '..');
let srv: Server, URL0 = '';
test.beforeAll(async () => {
  srv = createServer((q, s) => {
    let p = join(ROOT, decodeURIComponent((q.url ?? '/').split('?')[0]));
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) { s.statusCode = 404; s.end(''); return; }
    s.setHeader('content-type', ({ html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' } as Record<string, string>)[p.split('.').pop()!] ?? 'application/octet-stream');
    s.end(readFileSync(p));
  });
  await new Promise<void>(r => srv.listen(0, '127.0.0.1', () => r())); const a = srv.address(); URL0 = `http://127.0.0.1:${typeof a === 'object' ? a!.port : 0}/`;
});
test.afterAll(() => { srv?.close(); });
const och = async (page: Page, til = 'uz'): Promise<void> => {
  await page.route(/fonts\.g|gc\.zgo/, r => r.abort()); await page.addInitScript(t => localStorage.setItem('mr-lang', t), til);
  await page.goto(URL0, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#phoneMenu').isVisible()) await page.tap('#phoneMenu');
  await expect(page.locator('#ornat')).toBeVisible();
};

test('Chrome saytni oʻrnatsa boʻladigan ilova deb taniydi', async ({ page, context }) => {
  await och(page); const s = await context.newCDPSession(page);
  const m = await s.send('Page.getAppManifest'); expect(m.errors).toEqual([]); expect(JSON.parse(m.data!).start_url).toBe('/app/#/');
  // Playwright oynasi doim «inkognito»: bu sinov muhitining belgisi, saytniki emas
  expect((await s.send('Page.getInstallabilityErrors')).installabilityErrors.filter(e => e.errorId !== 'in-incognito')).toEqual([]);
});

test('Kompyuter: brauzer taklifi bor boʻlsa oʻsha chiqadi, boʻlmasa ikki qadam koʻrsatiladi', async ({ page }) => {
  await och(page); const b = page.locator('#ornat'); await expect(b).toHaveText('Kompyuterga oʻrnatish');
  await b.click(); await expect(page.locator('.ornat-v li')).toHaveCount(2); await page.keyboard.press('Escape'); await expect(page.locator('.ornat-v')).toHaveCount(0); await expect(b).toBeFocused();
  await page.evaluate(() => { const e = new Event('beforeinstallprompt') as any; e.prompt = () => { (window as any).__soradi = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
  await b.click(); await expect(b).toHaveText('Oʻrnatildi'); await expect(b).toBeDisabled();
  expect(await page.evaluate(() => (window as any).__soradi)).toBe(true); await expect(page.locator('.ornat-v')).toHaveCount(0);
});

test.describe('iPhone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' });
  test('Safari da «Ulashish» va «Bosh ekranga» qadamlari chiqadi, varaq ekranga sigʻadi', async ({ page }) => {
    await och(page, 'ru'); await expect(page.locator('#ornat')).toHaveText('Установить на телефон'); await page.tap('#ornat');
    await expect(page.locator('.ornat-v li')).toHaveText([/Поделиться/, /На экран/]);
    await page.waitForTimeout(450); const q = (await page.locator('.ornat-v').boundingBox())!; expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x + q.width).toBeLessThanOrEqual(390); expect(q.y + q.height).toBeLessThanOrEqual(844);
    await page.tap('.ornat-x'); await expect(page.locator('.ornat-v')).toHaveCount(0);
  });
});

// 23.12 (egasi: «boshidagi sahifada unaqa scroll shart emas. Kirding, ishlading»)
test('Oʻrnatilgan oynada tanishtiruv sahifasi ochilmaydi: darhol ish oynasi', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: true }); }); await page.route(/fonts\.g|gc\.zgo/, r => r.abort());
  await page.goto(URL0); await expect(page).toHaveURL(/\/app\/#\/$/); await expect(page.locator('.hero5')).toHaveCount(0);
});
