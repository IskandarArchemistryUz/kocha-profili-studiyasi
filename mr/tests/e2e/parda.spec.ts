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
  for (const u of ['./', './#/egasi', './kochasoz.html?asosiy=1#/b', './joyshunos.html', './bogshunos.html', './render.html', './transport.html', './binokor.html', './yershunos/']) {
    await page.goto('about:blank'); await page.goto(u); await expect(page.locator('.kb-parda'), u).toHaveCount(0, { timeout: 12_000 });
    const x = (await iz(page)).at(-1)!; expect(x.ket! - x.t, u).toBeLessThan(8000);
  }
});

test('23.12 parda: loyiha ochilayotganda orqaga qaytilsa, loyihalar oynasi qoladi', async ({ page }) => {
  await page.goto('./#/'); await page.click('#newP'); await page.click('#newP-mr'); await page.waitForURL(/#\/p\//); await expect(page.locator('.top .pname')).toBeVisible({ timeout: 30_000 });
  await page.goto('./#/'); await expect(page.locator('#cards [data-pid]')).toHaveCount(1); await page.reload(); const id = await page.locator('#cards [data-pid]').getAttribute('data-pid');
  // parda loyiha nomini yozgan lahzada — loyiha hali qurilmagan — manzil orqaga qaytadi
  await page.evaluate(id => { const o = new MutationObserver(() => { if (document.querySelector('.kb-parda p b')?.textContent) { o.disconnect(); location.hash = '#/'; } }); o.observe(document, { childList: true, subtree: true, characterData: true }); location.hash = `#/p/${id}`; }, id);
  await page.waitForTimeout(2500);
  await expect(page.locator('#newP')).toBeVisible(); await expect(page.locator('.top .pname')).toHaveCount(0); await expect(page.locator('.kb-parda')).toHaveCount(0);
  expect(await page.evaluate(() => !!(window as unknown as { __mr?: unknown }).__mr), 'kechikkan loyiha qurilmaydi').toBe(false);
});

test('23.12 parda: sahifa endi chizilgan lahzada loyiha bosilsa ham parda loyiha tayyor boʻlguncha turadi', async ({ page }) => {
  await page.goto('./#/'); await page.click('#newP'); await page.click('#newP-mr'); await page.waitForURL(/#\/p\//); await expect(page.locator('.top .pname')).toBeVisible({ timeout: 30_000 });
  await page.goto('./#/'); await expect(page.locator('#cards [data-pid]')).toHaveCount(1);
  // roʻyxat chiqqan zahoti (sahifaning oʻz pardasi hali yopilmagan) loyihaga oʻtiladi; keyingi voqealar tartibi yoziladi
  await page.addInitScript(() => {
    const w = window as unknown as { __voqea: string[] }; w.__voqea = []; const yoz = (s: string): void => { if (!w.__voqea.includes(s)) w.__voqea.push(s); };
    let otdi = false; new MutationObserver(() => {
      const k = document.querySelector<HTMLElement>('#cards [data-pid]'); if (k && !otdi) { otdi = true; location.hash = `#/p/${k.dataset.pid}`; return; }
      if (!otdi) return; if (document.querySelector('.top .pname')) yoz('loyiha'); if (!document.querySelector('.kb-parda:not(.ket)')) yoz('parda ketdi');
    }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.reload(); await expect(page.locator('.top .pname')).toBeVisible({ timeout: 30_000 }); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 15_000 });
  expect(await page.evaluate(() => (window as unknown as { __voqea: string[] }).__voqea)).toEqual(['loyiha', 'parda ketdi']);
});

test('23.12 parda: birinchi tomchi tushmasdan yopilsa, kolba boʻsh yopiladi — suyuqlik miltillab oʻtmaydi', async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver((_, o) => {
      const p = document.querySelector<HTMLElement>('.kb-parda'); if (!p) return; o.disconnect();
      p.querySelector<SVGElement>('.kolba')!.style.setProperty('--kb-d', '60s'); p.dataset.t = String(Date.now() - 700);   // tomchi hali tushmagan lahza
      const l = p.querySelector('.kb-l')!, y: number[] = []; (window as unknown as { __y: number[] }).__y = y;
      const k = (): void => { if (!p.isConnected) return; if (p.classList.contains('ket')) y.push(new DOMMatrix(getComputedStyle(l).transform).m42); requestAnimationFrame(k); }; k();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('./kochasoz.html?asosiy=1#/b'); await expect(page.locator('.ws')).toBeVisible(); await expect(page.locator('.kb-parda')).toHaveCount(0, { timeout: 12_000 });
  const y = await page.evaluate(() => (window as unknown as { __y: number[] }).__y); expect(y.length).toBeGreaterThan(2);
  expect(Math.min(...y), 'suyuqlik yer ostida qoladi').toBeGreaterThan(97);
});
