import { test, expect, pickLang } from './fx';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Dizayn-kod (eski sahifalar, ds2 qobigʻi): ekotizim sarlavhasi, 5 qadam (Joy tipi → Peshlavha), til, tungi rejim, ds2 boshqaruvlari */
const ROOT = resolve(process.cwd(), '..'), PORT = 4192;
let srv: Server;
test.beforeAll(async () => {
  srv = createServer((q, s) => {
    let p = join(ROOT, decodeURIComponent((q.url ?? '/').split('?')[0]));
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) { s.statusCode = 404; s.end(''); return; }
    const ext = p.split('.').pop()!;
    s.setHeader('content-type', ({ html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml' } as Record<string, string>)[ext] ?? 'application/octet-stream');
    s.end(readFileSync(p));
  });
  await new Promise<void>(r => srv.listen(PORT, '127.0.0.1', () => r()));
});
test.afterAll(() => { srv?.close(); });

test('peshlavha studiyasi: sarlavha, qadamlar, tungi rejim, til', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|cdnjs|jsdelivr|unpkg|openstreetmap|arcgis|overpass/, r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/dizaynkod.html?asosiy=1`);   // 23.11: namuna rejimi (loyihasiz)
  await expect(page.locator('header.eko .eko-svc a.on')).toHaveText(/Dizayn-kod/);
  await expect(page.locator('header.eko .eko-svc a')).toHaveCount(9);   // 23.12: + Binokor; Dizayn-kod faqat oʻz sahifasida
  await expect(page.locator('#kpsLang [data-lang]')).toHaveCount(10);   // 10 til menyusi
  const steps = page.locator('#steps li');
  await expect(steps).toHaveCount(5);
  await expect(steps.first().locator('a')).toHaveAttribute('href', 'dizaynkod-joy.html');
  await expect(page.locator('#card')).not.toBeEmpty();
  // 14.11 audit: sarlavha va oʻzbekcha tutuq belgilari (ʻ/ʼ, ASCII ' emas)
  await expect(page.locator('.top h1')).toHaveText('Dizayn-kod · Peshlavha');
  expect(await page.evaluate(() => /[A-Za-z]'[A-Za-z]/.test(document.body.innerText))).toBe(false);
  // brauzerning oʻz checkbox/range koʻrinishi yoʻq (ds2)
  const ap = await page.evaluate(() => [...document.querySelectorAll('input[type=checkbox],input[type=range]')].map(e => getComputedStyle(e).appearance));
  expect(ap.every(a => a === 'none')).toBe(true);
  // tungi rejim saqlanadi
  await page.click('#themeBtn');
  const t = await page.locator('html').getAttribute('data-theme');
  await page.reload(); await expect(page.locator('html')).toHaveAttribute('data-theme', t!);
  // til: en — ikkala kalit
  await pickLang(page, 'en', '#kpsLang');
  await page.waitForLoadState('domcontentloaded');
  expect(await page.evaluate(() => [localStorage.getItem('kps_lang'), localStorage.getItem('mr-lang')])).toEqual(['en', 'en']);
  await expect(page.locator('.top h1')).toHaveText('Design code · Signs');
  expect(errs).toEqual([]);
});

test('joy tipi: sarlavha va qadamlar, Peshlavhaga oʻtish', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|cdnjs|jsdelivr|unpkg|openstreetmap|arcgis|overpass/, r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/dizaynkod-joy.html`);
  await expect(page.locator('header.eko .eko-svc a.on')).toHaveText(/Dizayn-kod/);
  await expect(page.locator('.dkj-top .steps li')).toHaveCount(5);
  await expect(page.locator('.dkj-top .steps [aria-current=step]')).toContainText('Joy tipi');
  await page.locator('.dkj-top .steps a', { hasText: 'Peshlavha' }).click();
  await expect(page).toHaveURL(/dizaynkod\.html$/);
  expect(errs).toEqual([]);
});

/** 23.11 (egasi: «har bir peshlavha alohida loyiha»): loyihalar paneli, yangi peshlavha boʻsh, holat saqlanadi */
test('peshlavha loyihalari: panel, yangi loyiha boʻsh, rasm va qadam saqlanadi, roʻyxatda koʻrinadi', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|cdnjs|jsdelivr|unpkg|openstreetmap|arcgis|overpass/, r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/dizaynkod.html`);
  await expect(page.locator('#dkWin')).toBeVisible();
  await expect(page.locator('#dkWin .dkw-card')).toHaveCount(0);
  await page.click('#dkNew');
  await page.waitForURL(/dizaynkod\.html\?p=s_\w+/);
  const id = new URL(page.url()).searchParams.get('p')!;
  await expect(page.locator('#dkWin')).toHaveCount(0);
  await expect(page.locator('#file')).toHaveCount(1);   // 1-qadam: rasm yuklash, namuna yoʻq
  expect(await page.evaluate(() => (window as any).eval('S.sample'))).toBe(false);
  await page.evaluate(() => { const C = document.createElement('canvas'); C.width = 900; C.height = 600; const g = C.getContext('2d')!; g.fillStyle = '#b9a98f'; g.fillRect(0, 0, 900, 600); g.fillStyle = '#334'; g.fillRect(380, 260, 140, 300); (window as any).eval('newPhoto')(C); (window as any).eval('S').uz = 1; });
  await page.evaluate(() => (window as any).__dk.save());
  await page.waitForTimeout(400);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!(window as any).eval('S.src')), { timeout: 10_000 }).toBe(true);
  expect(await page.evaluate(() => (window as any).eval('S.src.width'))).toBe(900);
  await page.goto(`http://127.0.0.1:${PORT}/dizaynkod.html`);
  await expect(page.locator(`#dkWin [data-dk="${id}"]`)).toHaveCount(1);
  await expect(page.locator(`#dkWin [data-dk="${id}"] img`)).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('1-qadam sahifasi (Joy tipi) ham umumiy koʻrinishda: sarlavha, sakkiz xizmat, bitta tungi tanlov', async ({ page }) => {
  await page.route(/fonts\.g|cdnjs|jsdelivr|unpkg|openstreetmap|arcgis|overpass/, r => r.abort());
  await page.addInitScript(() => localStorage.setItem('mr-theme', 'dark'));
  await page.goto(`http://127.0.0.1:${PORT}/dizaynkod-joy.html`);
  const h = page.locator('header.eko');
  await expect(h.locator('.eko-svc a')).toHaveCount(9);
  await expect(h.locator('.eko-svc a.on')).toHaveText(/Dizayn-kod/);
  expect(await h.evaluate(e => Math.round(e.getBoundingClientRect().height))).toBe(52);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); await expect(page.locator('html')).toHaveClass(/sodda/);
  await expect(page.locator('h1')).toHaveText('Dizayn-kod · Peshlavha');
});
