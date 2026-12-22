import { test, expect, type Page } from './fx';

/* 22.12 qabul testi (egasi: «zagruzka vaqtida unga ham animatsiyalar oʻylab top, logotip bilan bogʻliqmi»; tanlovi — «Kolba»): oʻtish pardasi.
   1) xizmatdan xizmatga — bosilishi bilan kolba chiqadi, keyingi sahifada oʻsha lahzasidan davom etadi va sarlavha tayyor boʻlgach oʻzi ketadi;
   2) parda bosishga xalaqit bermaydi, ekranda qolib ketmaydi (orqaga qaytilganda ham); 3) harakat oʻchirilgan boʻlsa oʻtish darhol, pardasiz;
   4) loyiha ochilganda hisob tugaguncha turadi, keyin ketadi. */
type Iz = { t: number; id: string; k: string; ket?: number };
/** Har sahifada parda qachon chiqib, qachon ketganini yozib boradi (sahifa almashsa ham yoʻqolmaydi) */
const kuzat = (page: Page) => page.addInitScript(() => {
  const q = (f: (L: unknown[]) => void) => { const L = JSON.parse(sessionStorage.getItem('iz') || '[]'); f(L); sessionStorage.setItem('iz', JSON.stringify(L)); };
  new MutationObserver(M => { for (const m of M) { for (const n of m.addedNodes) if (n instanceof HTMLElement && n.classList.contains('kb-parda')) q(L => L.push({ t: Date.now(), id: n.dataset.id, k: n.className, p: location.pathname, bosh: getComputedStyle(n).pointerEvents }));
    for (const n of m.removedNodes) if (n instanceof HTMLElement && n.classList.contains('kb-parda')) q(L => { (L[L.length - 1] as { ket: number }).ket = Date.now(); }); } }).observe(document, { childList: true, subtree: true });
});
const iz = (page: Page): Promise<(Iz & { p: string; bosh: string })[]> => page.evaluate(() => JSON.parse(sessionStorage.getItem('iz') || '[]'));

test('22.12 parda: xizmatdan xizmatga oʻtganda kolba chiqadi, keyingi sahifada davom etadi va oʻzi ketadi', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message)); await kuzat(page);
  await page.goto('./kochasoz.html?asosiy=1#/b'); await expect(page.locator('.ws')).toBeVisible(); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 10_000 });
  await page.evaluate(() => sessionStorage.setItem('iz', '[]'));
  await page.locator('a[data-svc=joy]:visible').first().click();
  await page.waitForURL(/joyshunos\.html/); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 15_000 });
  const L = await iz(page); expect(L.map(x => [x.id, /joyshunos/.test(x.p)])).toEqual([['joy', false], ['joy', true]]);
  expect(L[0]!.k).toMatch(/\boch\b/); expect(L[1]!.k).toMatch(/\bbor\b/);   // ikkinchi sahifada qayta boshlanmaydi — davom etadi
  for (const x of L) expect(x.bosh).toBe('none');
  await page.goBack(); await expect(page.locator('.ws')).toBeVisible({ timeout: 15_000 }); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 10_000 });
  expect(errs).toEqual([]);
});

test('22.12 parda: harakat oʻchirilgan boʻlsa oʻtish darhol, pardasiz', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await kuzat(page);
  await page.goto('./kochasoz.html?asosiy=1#/b'); await expect(page.locator('.ws')).toBeVisible(); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 10_000 });
  await page.evaluate(() => sessionStorage.setItem('iz', '[]'));
  await page.locator('a[data-svc=joy]:visible').first().click(); await page.waitForURL(/joyshunos\.html/); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 10_000 });
  expect((await iz(page)).filter(x => /\boch\b|\bbor\b/.test(x.k))).toEqual([]);
});

test('22.12 parda: loyiha ochilganda turadi va hisob tugagach ketadi', async ({ page }) => {
  test.setTimeout(90_000); const errs: string[] = []; page.on('pageerror', e => errs.push(e.message)); await kuzat(page);
  await page.route('**/data/namuna-mahalla.archemistry.json', r => r.fulfill({ path: '../data/namuna-mahalla.archemistry.json' }));
  await page.goto('./#/namuna'); await expect(page.locator('.top .pname')).toBeVisible({ timeout: 45_000 }); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 30_000 });
  const L = await iz(page); expect(L.length).toBeGreaterThanOrEqual(1); expect(L.every(x => x.id === 'mr' && x.ket)).toBe(true);
  await page.click('[data-step=hajm]'); expect(errs).toEqual([]);   // ish maydoni bosiladi
});

test('23.12 parda: loyihadan Joyshunosga — sarlavhasi oʻzi yashirinadigan sahifada ham darhol ketadi', async ({ page }) => {
  test.setTimeout(90_000); await kuzat(page);
  await page.route('**/data/namuna-mahalla.archemistry.json', r => r.fulfill({ path: '../data/namuna-mahalla.archemistry.json' }));
  await page.goto('./#/namuna'); await expect(page.locator('.top .pname')).toBeVisible({ timeout: 45_000 }); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 30_000 });
  await page.evaluate(() => sessionStorage.setItem('iz', '[]')); await page.click('#svcTab-joy');
  await page.waitForURL(/joyshunos\.html\?p=/); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 15_000 }); await expect(page.locator('#topTab')).toBeAttached();
  const x = (await iz(page)).at(-1)!; expect(x.id).toBe('joy'); expect(x.ket! - x.t).toBeLessThan(8000);   // 9 s — zaxira chegarasi: unga yetsa, sahifa tayyorligi sezilmagan
});

test('23.12 parda: hech bir sahifa zaxira chegarasini (9 s) kutib qolmaydi', async ({ page }) => {
  test.setTimeout(90_000); await kuzat(page);
  for (const u of ['./', './kochasoz.html?asosiy=1#/b', './joyshunos.html', './bogshunos.html', './render.html', './transport.html', './binokor.html', './yershunos/']) {
    await page.goto('about:blank'); await page.goto(u); await expect(page.locator('.kb-parda'), u).toHaveCount(0, { timeout: 12_000 });
    const x = (await iz(page)).at(-1)!; expect(x.ket! - x.t, u).toBeLessThan(8000);
  }
});
