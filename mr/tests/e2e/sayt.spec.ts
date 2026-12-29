import { test, expect } from './fx';
import type { Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Bosh sahifa (repo ildizidagi index.html, maket «Sayt v2»): til, tungi rejim, jonli model, asboblar, Chizmadon havolasi */
const ROOT = resolve(process.cwd(), '..'), PORT = 4191;
let srv: Server;
test.beforeAll(async () => {
  srv = createServer((q, s) => {
    let p = join(ROOT, decodeURIComponent((q.url ?? '/').split('?')[0]));
    if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) { s.statusCode = 404; s.end(''); return; }
    const ext = p.split('.').pop()!;
    s.setHeader('content-type', ({ html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp' } as Record<string, string>)[ext] ?? 'application/octet-stream');
    s.end(readFileSync(p));
  });
  await new Promise<void>(r => srv.listen(PORT, '127.0.0.1', () => r()));
});
test.afterAll(() => { srv?.close(); });

test('batafsil (v4): jonli model, ekotizim, til, tungi rejim, eski boʻlimlar', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|nominatim/, r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/haqida.html`);
  await expect(page.locator('h1')).toContainText('Master reja');
  await expect(page.locator('a[href*="dizaynkod"]')).toHaveCount(0);   // 23.12 (egasi): Dizayn-kod saytda yashirin
  // jonli model: 7 qavat — 267 xonadon, 946 kishi, maktab 157 (5-ilova), avtoturargoh 267 (xonadonga 1)
  const num = async (id: string) => Number((await page.locator(id).textContent())!.replace(/\D/g, ''));
  expect(await num('#vPop')).toBe(946); expect(await num('#vSch')).toBe(157); expect(await num('#vPk')).toBe(267);
  await expect(page.locator('#vFlats')).toHaveText('267 xonadon');
  await expect(page.locator('#sDens')).toHaveClass(/ok/);
  await page.click('#flPlus'); expect(await num('#vPop')).toBeGreaterThan(946);
  await page.click('#flSeg [data-fl="12"]'); await expect(page.locator('#fl')).toHaveValue('12');
  await expect(page.locator('#flSeg [data-fl="12"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#kPop')).toHaveClass(/bad/); await expect(page.locator('#sDens')).toHaveClass(/bad/);
  await expect(page.locator('#blds .bl')).toHaveCount(3);
  // menyu va ekotizim: 5 xizmat kartasi, Render — beta
  for (const h of ['app/', 'app/kochasoz.html', 'app/joyshunos.html', 'app/render.html', 'app/#/chizmadon', 'narxlar.html'])
    await expect(page.locator(`header nav a[href="${h}"]`)).toHaveCount(1);
  await expect(page.locator('a.stretch[href="app/render.html"]')).toHaveCount(1);
  // eski boʻlimlar saqlangan (Qoida 0): loyihalar va 14 eski sahifa
  await expect(page.locator('#allTools a')).toHaveCount(11);
  for (const a of await page.locator('#allTools a').all()) { const href = (await a.getAttribute('href'))!; expect(existsSync(join(ROOT, href))).toBe(true); }
  for (const a of await page.locator('a[href]').all()) { const h = (await a.getAttribute('href'))!; expect(h).not.toBe('#'); }
  // til: en → sarlavha, raqamlar va menyu tarjima, kalit saqlanadi
  await page.click('#langBtn'); await page.click('#langMenu [data-lang=en]');
  await expect(page.locator('h1')).toContainText('every figure');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('header nav a[href="narxlar.html"]')).toHaveText('Pricing');
  expect(await page.evaluate(() => [localStorage.getItem('mr-lang'), localStorage.getItem('kps_lang')])).toEqual(['en', 'en']);
  await page.click('footer [data-lang=ru]'); await expect(page.locator('#ctaTop')).toHaveText('Открыть');
  await page.click('footer [data-lang=uz]'); await expect(page.locator('h1')).toContainText('har raqami');
  // tungi rejim
  const th0 = await page.locator('html').getAttribute('data-theme');
  await page.click('#themeBtn'); await expect(page.locator('html')).not.toHaveAttribute('data-theme', th0!);
  await page.reload(); await expect(page.locator('html')).not.toHaveAttribute('data-theme', th0!);
  await expect(page.locator('#plist .pempty')).toBeVisible();
  expect(errs).toEqual([]);
});

// 25.12 (egasi): eski tanga narxlari sahifasi olib tashlandi — eski manzil joriy narxlarga oʻtkazadi
test('narxlar batafsil: eski manzil joriy narxlar sahifasiga oʻtkazadi', async ({ page }) => {
  await page.route(/fonts\.g/, r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/narxlar-batafsil.html`);
  await page.waitForURL(/\/narxlar\.html$/);
  await expect(page.locator('#pkNow')).toBeVisible();
});

test('bosh sahifa · minimal: xizmatlar, Boshlash, fikr, til, tungi rejim', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  await expect(page.locator('h1')).toContainText('meʼyor bilan');
  await expect(page.locator('#ctaNew')).toHaveAttribute('href', 'app/#/')   // 23.11: «Boshlash» — «Loyihalarim» paneli (servis tanlanadi);
  const hrefs = await page.locator('nav.dots a.d').evaluateAll(a => a.map(x => x.getAttribute('href')));
  expect(hrefs).toEqual(['app/kochasoz.html', 'app/joyshunos.html', 'app/binokor.html', 'app/bogshunos.html', 'app/yershunos/', 'app/#/chizmadon', 'app/render.html']);   // 23.11: Bogʻshunos; 25.11: Yershunos ochildi; 23.12: Binokor
  for (const a of await page.locator('a[href]').all()) expect(await a.getAttribute('href')).not.toBe('#');
  for (const h of ['haqida.html', 'haqida.html#hammasi']) await expect(page.locator(`footer a[href="${h}"]`)).toHaveCount(1);
  for (const h of ['narxlar.html', 'app/']) await expect(page.locator(`header.mnav a[href="${h}"]`)).toHaveCount(1);   // 22.12: bir havola — bir joyda (futerda takrorlanmaydi)
  // suzuvchi «Fikr» tugmasi chiqmaydi — sahifaning oʻz «Fikr» tugmasi bor; beta davri qoldiqlari (sariq qator, qahva, kod) yoʻq
  await expect(page.locator('#kbBtn')).toBeHidden(); await expect(page.locator('#kbBar')).toHaveCount(0);
  await page.locator('.fab').hover(); await page.click('[data-fb="Xato topdim"]');
  await expect(page.locator('[data-fb="Xato topdim"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#fbBeta, #fbCof, #kbCofS, #kbLim')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Qahva');
  // til va tungi rejim
  await page.click('#langBtn'); await page.click('#langMenu [data-lang=ru]');
  await expect(page.locator('h1')).toContainText('по нормам'); await expect(page.locator('#ctaNew')).toHaveText('Начать');
  const th0 = await page.locator('html').getAttribute('data-theme');
  await page.click('#themeBtn'); await expect(page.locator('html')).not.toHaveAttribute('data-theme', th0!);
  // avvalgi versiya loyihalari — eslatma
  await page.evaluate(() => localStorage.setItem('kps_projects', JSON.stringify({ active: null, list: [{ id: 'a', name: 'X', t: 1 }] })));
  await page.reload(); await expect(page.locator('#oldNote')).toBeVisible();
  await expect(page.locator('#oldNote a')).toHaveAttribute('href', 'haqida.html#loyihalar');
  expect(errs).toEqual([]);
});

test('bosh sahifa telefonda: asosiy amallar bir ekranda, ogʻir fayllar faqat kengayganda yuklanadi', async ({ page }) => {
  const yuk: string[] = [], xato: string[] = [];
  page.on('pageerror', e => xato.push(e.message));
  page.on('request', r => {
    const p = new URL(r.url()).pathname;
    if (/\/(sahna|chizma(-fasad)?|film-bosh|xizmat|ren-bosh|bayram|harakat|kolba)\.js$|\.(webp|mp4)$|\/(ds2|min|bosh|bayram)\.css$/.test(p)) yuk.push(p);
  });
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  await expect(page.locator('#ctaNew')).toHaveAttribute('href', 'app/#/');
  await expect(page.locator('#ctaNamuna')).toHaveAttribute('href', 'app/#/namuna');
  await expect(page.locator('#quickLinks a')).toHaveAttribute('href', 'app/');
  for (const sel of ['#ctaNew', '#ctaNamuna', '#quickLinks a', '#phoneServices'])
    await expect(page.locator(sel)).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#phoneOld')).toHaveCount(0);
  await page.click('#langBtn'); await page.click('#langMenu [data-lang=ru]');
  await expect(page.locator('#ctaNamuna')).toHaveText('Посмотреть пример');
  await page.click('#phoneMenu');
  const theme = await page.locator('html').getAttribute('data-theme');
  await page.click('#phoneTheme');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', theme!);
  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.setItem('kps_projects', JSON.stringify({ list: [{ id: 'a' }] })));
  await page.reload();
  await page.click('#phoneMenu');
  await expect(page.locator('#phoneOld')).toHaveAttribute('href', 'haqida.html#loyihalar');
  await expect(page.locator('#phoneOld')).toBeVisible();
  expect(yuk).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('#phoneLinks')).toBeHidden();
  await expect(page.locator('.xg')).toBeVisible();
  await expect.poll(() => page.evaluate(() => !!(window as any).SAHNA)).toBe(true);
  expect(yuk.filter(x => x === '/js/sahna.js')).toHaveLength(1);
  expect(xato).toEqual([]);
});

test('narxlar (18.12): Loyiha paketi — maydon → pogʻona va narx, asoschilar narxi, jadval, tanga, til', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  await page.route(/\/pass\/founders/, r => r.fulfill({ json: { used: 3, left: 17 } }));
  await page.addInitScript(() => { try { localStorage.setItem('kps_lang', 'uz'); localStorage.setItem('mr-lang', 'uz'); } catch { /* */ } });
  await page.goto(`http://127.0.0.1:${PORT}/narxlar.html`);
  await expect(page.locator('.mpc')).toHaveCount(4);
  await expect(page.locator('#pkTier')).toHaveText('3–10 ga');
  await expect(page.locator('#pkNow')).toHaveText(/1\s740\s000/);
  await expect(page.locator('#pkList')).toHaveText(/2\s900\s000/);
  await page.locator('#pkHa').fill('14');
  await expect(page.locator('#pkTier')).toHaveText('10–25 ga');
  await expect(page.locator('#pkNow')).toHaveText(/2\s940\s000/);
  await expect(page.locator('.pkt tr.on td').first()).toHaveText('10–25 ga');
  await expect(page.locator('.pkt tbody tr')).toHaveCount(5);
  await expect(page.locator('.pkc > div')).toHaveCount(5);
  await page.click('footer [data-lang=ru]');
  await expect(page.locator('h1')).toContainText('разовая оплата');
  await expect(page.locator('#pkTier')).toHaveText('10–25 га');
  expect(errs).toEqual([]);
});

test('narxlar (18.12): asoschilar joyi qolmasa — belgi va eski narx yashiriladi', async ({ page }) => {
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  await page.route(/\/pass\/founders/, r => r.fulfill({ json: { used: 20, left: 0 } }));
  await page.goto(`http://127.0.0.1:${PORT}/narxlar.html`);
  await expect(page.locator('#pkF')).toBeHidden();
  await expect(page.locator('#pkList')).toBeHidden();
  await expect(page.locator('#pkNow')).toHaveText(/2[\s,]900[\s,]000/);
});

test('sukut tili — inglizcha; xizmat nomlari tarjima qilinadi; nuqtali fon', async ({ page }) => {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('fresh')) { sessionStorage.setItem('fresh', '1'); localStorage.removeItem('mr-lang'); localStorage.removeItem('kps_lang'); } } catch { /* */ } });
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toContainText('with the norms');
  await expect(page.locator('html')).not.toHaveClass(/i18n/);
  const names = await page.locator('nav.dots a.d .nm').allTextContents();
  expect(names).toEqual(['Street Designer', 'Site Explorer', 'Building Designer', 'Landscape Designer', 'Terrain Explorer', 'Sheet Studio', 'Render']);
  await expect(page.locator('.st.dotbg canvas.dotcv')).toHaveCount(1);
  await page.click('#langBtn'); await page.click('#langMenu [data-lang=ru]');
  expect(await page.locator('nav.dots a.d .nm').first().textContent()).toBe('Конструктор улиц');
});

test('bosh sahifa (22.12): hero va 13 qadam — bitta jonli vektor chizma, faqat sarlavhalar, 10 til', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  // shahar maʼlumoti yuklandi, ochilish harakati tugadi; chizma oʻngda, sarlavha ostida chiziq yoʻq
  await expect(page.locator('#yol')).toHaveAttribute('data-tayyor', '1');
  await expect.poll(() => page.evaluate(() => (window as any).SAHNA.holat().I), { timeout: 15_000 }).toBe(1);
  const ink = await page.evaluate(() => {
    const c = document.querySelector('.sh-cv') as HTMLCanvasElement, x = c.getContext('2d')!, d = c.width / c.clientWidth;
    const n = (x0: number, y0: number, w: number, h: number) => { const a = x.getImageData(x0 * d, y0 * d, w * d, h * d).data; let k = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 60) k++; return k; };
    const r = document.querySelector('.hero5 .hz')!.getBoundingClientRect();
    return { right: n(innerWidth * .5, 120, innerWidth * .45, 560), text: n(r.left, r.top, r.width, r.height) };
  });
  expect(ink.right).toBeGreaterThan(20_000); expect(ink.text).toBe(0);
  await expect(page.locator('#ctaNamuna')).toHaveAttribute('href', 'app/#/namuna');
  // ortiqcha yozuv yoʻq: qadamda faqat sarlavha, 5 soʻzdan oshmaydi; raqamlar va materiallar bundan mustasno
  await expect(page.locator('.hikoya .beat')).toHaveCount(13);
  await expect(page.locator('.hikoya .tx p, .hikoya .step, .hero5 .free, .hero5 .leadL')).toHaveCount(0);
  for (const h of await page.locator('.hikoya h2').allTextContents()) expect(h.split(/\s+/).length, h).toBeLessThanOrEqual(5);
  // scroll chizmani boshqaradi: chapdagi 13 nuqta, 9-qadamda oltita material, 11-qadamda sanoq, 12-qadamda render kadri
  const qadam = async (n: number) => { await page.locator('.hikoya .beat').nth(n - 1).evaluate(e => { const r = e.getBoundingClientRect(); scrollTo({ top: r.top + scrollY + r.height / 2 - innerHeight / 2, behavior: 'instant' as ScrollBehavior }); }); await expect(page.locator('.sh-rail button').nth(n - 1)).toHaveClass(/on/); };
  await expect(page.locator('.sh-rail button')).toHaveCount(13);
  await qadam(9); await expect(page.locator('.fv button')).toHaveCount(6);
  const tanlangan = () => page.locator('.fv button').evaluateAll(b => b.findIndex(x => x.classList.contains('on')));
  await page.locator('.fv button').nth(4).click(); await expect.poll(tanlangan, { timeout: 10_000 }).toBe(4);
  await qadam(11); await expect.poll(async () => (await page.locator('.nums b').allTextContents()).map(t => t.replace(/\s/g, ' ')), { timeout: 10_000 }).toEqual(['40', '1 273', '118,8', '37 %', '872', '134']);
  await qadam(12); await expect.poll(() => page.locator('.sh-ren').evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth)).toBeGreaterThan(300);
  // Render boʻlimi sudrovchisining 2 surati yuklanadi (lazy)
  await expect(page.locator('.lavha img')).toHaveCount(2);
  for (const img of await page.locator('.lavha img').all()) { await img.scrollIntoViewIfNeeded(); await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth)).toBeGreaterThan(300); }
  // tarjima: ru (HOME_D) va kk (js/i18n/kk.json); yangi yozuvlarda oʻzbekcha qolmaydi
  const left = async () => (await page.locator('.hero5, .hikoya .tx, .lavha, .xizmat').allInnerTexts()).join('\n').split('\n').filter(t => /ʻ|ʼ|\b(va|bilan|boʻyicha|uchun|qadam|natija|bino|yashil)\b/i.test(t));
  await page.click('#langBtn'); await page.click('#langMenu [data-lang=ru]');
  await expect(page.locator('#hkH')).toHaveText('От пустого участка до города');
  await expect(page.locator('.hikoya .beat h2').nth(3)).toHaveText('Участок делится на кварталы');
  await expect(page.locator('.fv button').nth(1)).toHaveText('Кирпич');
  expect(await left()).toEqual([]);
  await page.evaluate(() => localStorage.setItem('mr-lang', 'kk')); await page.reload();
  await expect(page.locator('#hkH')).toHaveText('Бос жерден қалаға дейін');
  await expect(page.locator('#ctaNamuna')).toHaveText('Үлгі');
  expect(await left()).toEqual([]);
  expect(errs).toEqual([]);
});

/* Yangi yil bezagi (25.12, egasi): kunduzgi mavzuda qorli mahalla, tungi mavzuda chiroqli kecha va salyut; −40 % belgisi — asoschilar narxi */
const bayramOch = async (page: Page, kun: string, left = 17, til = 'uz', mavzu = 'light') => {
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  await page.route(/\/pass\/founders/, r => r.fulfill({ json: { used: 20 - left, left } }));
  await page.clock.setFixedTime(new Date(kun));   // faqat sana: animatsiya soati (performance.now) oʻz holicha yuradi
  await page.addInitScript(([l, m]) => { try { if (!sessionStorage.getItem('by')) { sessionStorage.setItem('by', '1'); localStorage.setItem('mr-lang', l); localStorage.setItem('mr-theme', m); } } catch { /* */ } }, [til, mavzu]);
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  await expect.poll(() => page.evaluate(() => (window as any).SAHNA.holat().I), { timeout: 15_000 }).toBe(1);
};
/** chizma oʻng yarmining xeshi: bezakli va bezaksiz shahar farq qilishini tekshirish uchun */
const bayramRang = (page: Page) => page.evaluate(() => {
  const c = document.querySelector('.sh-cv') as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(c.width / 2, 0, c.width / 2, c.height).data; let h = 5381;
  for (let i = 0; i < d.length; i += 4) h = ((h * 33) ^ d[i] ^ (d[i + 1] << 8) ^ (d[i + 2] << 16)) >>> 0;
  return h;
});

test('yangi yil bezagi (25.12): tabrik 10 tilda, «Narxlar» tugmasi −40 % bilan, tungi rejimda ham, qor tugagach sahifa tinch', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await bayramOch(page, '2026-12-31T12:00:00+05:00');
  await expect(page.locator('.by-salom')).toHaveText('Yangi yilingiz bilan!');
  const tugma = page.locator('header.mnav a[href="narxlar.html"]');
  await expect(tugma).toHaveClass(/by-tugma/); await expect(tugma).toHaveText('Narxlar−40 %');
  await expect(tugma.locator('.by-n')).toHaveAttribute('title', 'Ilk 20 ta Loyiha paketi −40 %');   // chegirma sharti: faqat paket, ilk 20 ta
  const SALOM: Record<string, string> = { en: 'Happy New Year!', ru: 'С Новым годом!', es: '¡Feliz Año Nuevo!', pt: 'Feliz Ano-Novo!', fr: 'Bonne année !', az: 'Yeni iliniz mübarək!', uk: 'З Новим роком!', tr: 'Mutlu yıllar!', kk: 'Жаңа жылыңызбен!', uz: 'Yangi yilingiz bilan!' };
  for (const [l, s] of Object.entries(SALOM)) {
    await page.click('#langBtn'); await page.click(`#langMenu [data-lang=${l}]`);
    await expect(page.locator('.by-salom')).toHaveText(s); await expect(tugma.locator('.by-n')).toHaveText(/40/);
  }
  await expect(page.locator('.by-cv')).toHaveCount(0, { timeout: 20_000 });   // qor yogʻishi 8 soniyada tugaydi
  await page.click('#themeBtn'); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.by-cv')).toHaveCount(1);   // tungi rejim yoqilganda salyut bir marta
  await expect(page.locator('.by-salom')).toBeVisible();
  await expect(page.locator('.by-cv')).toHaveCount(0, { timeout: 20_000 });
  await tugma.click(); await expect(page).toHaveURL(/narxlar\.html$/);
  expect(errs).toEqual([]);
});

test('yangi yil bezagi: 15-yanvardan boshlab yoʻqoladi, chegirma belgisi qoladi', async ({ page }) => {
  await bayramOch(page, '2027-01-14T23:59:00+05:00'); await expect(page.locator('.by-salom')).toHaveCount(1); const qish = await bayramRang(page);
  await page.clock.setFixedTime(new Date('2027-01-15T00:00:00+05:00')); await page.reload();
  await expect.poll(() => page.evaluate(() => (window as any).SAHNA.holat().I), { timeout: 15_000 }).toBe(1);
  await expect(page.locator('.by-salom, .by-cv')).toHaveCount(0);
  await expect(page.locator('.by-n')).toHaveText('−40 %');
  expect(await bayramRang(page)).not.toBe(qish);   // shahar odatdagi rangda chizildi
});

test('yangi yil bezagi: asoschilar paketlari tugasa −40 % belgisi chiqmaydi, telefonda narxlar menyuda', async ({ page }) => {
  await bayramOch(page, '2026-12-31T12:00:00+05:00', 0);
  await expect(page.locator('.by-n, .by-tugma')).toHaveCount(0);
  await expect(page.locator('header.mnav a[href="narxlar.html"]')).toHaveText('Narxlar');
  await page.unroute(/\/pass\/founders/); await page.route(/\/pass\/founders/, r => r.abort());   // server javob bermasa belgi turadi
  await page.reload();
  await expect(page.locator('.by-n')).toBeVisible();
  for (const w of [360, 390]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.reload();
    await expect(page.locator('.by-n, .by-salom, .by-cv')).toHaveCount(0);
    await page.click('#phoneMenu');
    await expect(page.locator('#phoneLinks a[href="narxlar.html"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

/* Binokor filmi boʻlimidagi yozuvlar: oʻzbekcha asl matn (index.html) — tarjimasi 7 ta json lugʻatda ham boʻlishi shart */
const FILM_YOZUV = ['Binokor’ni ochish', 'Filmni koʻrish', 'Binokor haqida bir daqiqalik film', 'Bepul', 'AI agent hozircha sinovda'];

test('bosh sahifa (24.12): Binokor filmi — faqat bosilganda yuklanadi, tovushi bilan ijro etiladi, tugagach muqovasi qaytadi', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  // 60 soniyalik film oʻrniga 3 soniyalik kichik video: sinov tez tugaydi va brauzerda H.264 boʻlishi shart emas
  let sorov = 0;
  await page.route(/binokor-film\.mp4/, r => { sorov++; return r.fulfill({ contentType: 'video/webm', body: readFileSync(join(process.cwd(), 'tests/e2e/film-3s.webm')) }); });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  const b = page.locator('section.film'), v = b.locator('video'), k = b.getByRole('button', { name: /Filmni koʻrish|Watch the film/ });
  await k.scrollIntoViewIfNeeded();
  await expect(b.locator('h2')).toHaveText('Binokor.');
  await expect(b.locator('a.cta')).toHaveAttribute('href', 'app/binokor.html');
  // filmda koʻrinib, saytda hali yoʻq narsa ochiq aytiladi: uch qismli fasad saytda, sinovda faqat AI agent qoldi
  await expect(b.locator('.rmod span')).toHaveText(['Bepul', 'AI agent hozircha sinovda']);
  // film ham, muqovasi ham repoda bor; bosilmaguncha film soʻralmaydi
  for (const a of ['data-src', 'poster']) expect(existsSync(join(ROOT, (await v.getAttribute(a))!)), a).toBe(true);
  await expect(k).toBeVisible(); await page.waitForTimeout(600); expect(sorov).toBe(0);
  // bosildi: tugma yoʻqoladi, tovush oʻchirilmagan, brauzerning oʻz boshqaruvi chiqadi
  await k.click();
  await expect.poll(() => v.evaluate((e: HTMLVideoElement) => e.currentTime)).toBeGreaterThan(.2);
  await expect(k).toBeHidden(); expect(sorov).toBeGreaterThan(0);
  expect(await v.evaluate((e: HTMLVideoElement) => [e.muted, e.controls])).toEqual([false, true]);
  // tugadi: muqova va tugma qaytadi, qayta koʻrish mumkin
  await expect(k).toBeVisible();
  expect(await v.evaluate((e: HTMLVideoElement) => [e.currentTime, e.controls])).toEqual([0, false]);
  // iPhone da `document.fullscreenElement` yoʻq, video oʻzining webkit… usuli bilan toʻliq ekranga chiqadi: film tugasa, sahifaga oʻzi qaytadi
  await v.evaluate((e: HTMLVideoElement) => { Object.assign(e, { webkitExitFullscreen: () => { document.body.dataset.chiqdi = '1'; } }); Object.defineProperty(e, 'webkitDisplayingFullscreen', { value: true }); });
  await k.click(); await expect.poll(() => v.evaluate((e: HTMLVideoElement) => e.currentTime)).toBeGreaterThan(.2);
  await expect(k).toBeVisible(); await expect(page.locator('body')).toHaveAttribute('data-chiqdi', '1');
  // tarjima: inglizcha — bosh lugʻatda, qolgan 7 til — json fayllarda
  await page.click('#langBtn'); await page.click('#langMenu [data-lang=en]');
  await expect(b.locator('h2')).toHaveText('Building Designer.');
  await expect(b.locator('a.cta')).toHaveText('Open Building Designer');
  await expect(b.locator('.fkadr button span')).toHaveText('Watch the film');
  await expect(b.locator('.rmod span')).toHaveText(['Free', 'AI agent: still in testing']);
  for (const l of ['az', 'es', 'fr', 'kk', 'pt', 'tr', 'uk']) {
    const t = JSON.parse(readFileSync(join(ROOT, `js/i18n/${l}.json`), 'utf8')).t as Record<string, string>;
    for (const y of FILM_YOZUV) expect(t[y], `${l}: ${y}`).toBeTruthy();
  }
  expect(errs).toEqual([]);
});

test('bosh sahifa (24.12): Binokor filmi yuklanmasa muqova va tugma joyida qoladi, kadr planshet ekraniga sigʻadi', async ({ page }) => {
  await page.route(/fonts\.g|goatcounter|gc\.zgo|binokor-film\.mp4/, r => r.abort());
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  const b = page.locator('section.film'), k = b.locator('.fkadr button');
  await k.scrollIntoViewIfNeeded(); await k.click();
  await expect(k).toBeVisible();
  expect(await b.locator('video').evaluate((e: HTMLVideoElement) => e.controls)).toBe(false);
  const g = await b.locator('.fkadr').evaluate(e => { const r = e.getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, nisbat: r.width / r.height, sahifa: document.documentElement.scrollWidth }; });
  expect(g.l).toBeGreaterThanOrEqual(16); expect(g.r).toBeGreaterThanOrEqual(16);
  expect(Math.abs(g.nisbat - 16 / 9)).toBeLessThan(.03); expect(g.sahifa).toBeLessThanOrEqual(1024);
});

test('bosh sahifa (07.12, 22.12): keng ekranda hero sahifa ustunida, chizma ham shu ustunda, menyu ochilsa hero yashirinadi', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  await page.setViewportSize({ width: 2560, height: 1260 });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  await expect(page.locator('#yol')).toHaveAttribute('data-tayyor', '1');
  await expect.poll(() => page.evaluate(() => (window as any).SAHNA.holat().I), { timeout: 20_000 }).toBe(1);
  const g = await page.evaluate(() => { const r = (q: string) => document.querySelector(q)!.getBoundingClientRect(); return { heroL: r('.hero5 .hL').left, qadamL: r('.hikoya h2').left, xL: r('.xizmat h2').left }; });
  expect(Math.abs(g.heroL - g.qadamL)).toBeLessThan(2); expect(Math.abs(g.heroL - g.xL)).toBeLessThan(2);   // hero, qadamlar va «Xizmatlar» — bitta ustun
  expect(g.heroL).toBeGreaterThan(600);                                                                       // 2560 da chap chekkaga yopishmaydi
  const ink = await page.evaluate(() => {
    const c = document.querySelector('.sh-cv') as HTMLCanvasElement, x = c.getContext('2d')!, d = c.width / c.clientWidth;
    const n = (x0: number, w: number) => { const a = x.getImageData(x0 * d, 100 * d, w * d, 900 * d).data; let k = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 60) k++; return k; };
    const L = (innerWidth - 1500) / 2; return { inCol: n(L + 700, 780), outside: n(L + 1500 + 60, 200) };
  });
  expect(ink.inCol).toBeGreaterThan(20_000); expect(ink.outside).toBe(0);
  // menyu ochilganda — fonsiz; hero matni deyarli yashirinadi (nomlar va sarlavha ustma-ust aralashmaydi)
  await page.hover('nav.dots a.d >> nth=2'); await page.waitForTimeout(400);
  expect(+(await page.locator('.hero5 .hz').evaluate(e => getComputedStyle(e).opacity))).toBeLessThan(0.1);
  await page.mouse.move(1800, 900); await page.waitForTimeout(400);
  expect(+(await page.locator('.hero5 .hz').evaluate(e => getComputedStyle(e).opacity))).toBe(1);
  expect(errs).toEqual([]);
});

test('bosh sahifa (07.12, 17.12): «tirik» xizmat kartalari — 8 karta, vektor maydon xizmat rangida, doim harakatda, tarjima, telefonda xizmatlar roʻyxati', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  await page.addInitScript(() => { try { localStorage.setItem('mr-lang', 'uz'); } catch { /* */ } });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  const cards = page.locator('.xizmat .xk');
  await expect(cards).toHaveCount(8);
  expect(await cards.evaluateAll(a => a.map(e => e.getAttribute('href')))).toEqual(['app/#/', 'app/kochasoz.html', 'app/joyshunos.html', 'app/binokor.html', 'app/bogshunos.html', 'app/yershunos/', 'app/#/chizmadon', 'app/render.html']);
  await page.locator('.xizmat').scrollIntoViewIfNeeded(); await page.waitForTimeout(1900);
  // har maydon chizilgan (17.12: tiniq vektor, yarim shaffof chiziqlar); Koʻchasoz maydonida koʻk strelkalar
  const ink = await page.evaluate(() => [...document.querySelectorAll('.xk .xf canvas')].map(c => {
    const cv = c as HTMLCanvasElement, d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data; let n = 0, blue = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60) { n++; if (d[i + 2] > d[i] + 60) blue++; }
    return { n, blue };
  }));
  for (const k of ink) expect(k.n).toBeGreaterThan(1500);
  expect(ink[1].blue).toBeGreaterThan(200);
  // 17.12: sichqonchasiz ham sekin harakatda
  const idle = page.locator('.xk .xf').nth(2), shot0 = () => idle.evaluate(e => (e.querySelector('canvas') as HTMLCanvasElement).toDataURL());
  const i1 = await shot0(); await page.waitForTimeout(500); expect(await shot0()).not.toBe(i1);
  // sichqoncha ustida — harakat (kadr oʻzgaradi)
  const f = page.locator('.xk .xf').nth(1), shot = () => f.evaluate(e => (e.querySelector('canvas') as HTMLCanvasElement).toDataURL());
  await f.hover(); await page.waitForTimeout(150); const a1 = await shot(); await page.waitForTimeout(500); expect(await shot()).not.toBe(a1);
  // tarjima
  await page.click('#langBtn'); await page.click('#langMenu [data-lang=ru]');
  await expect(page.locator('#xH')).toHaveText('Сервисы.');
  await expect(page.locator('.xk .xd')).toHaveCount(0);   // 22.12: kartada faqat jonli chizma va nom
  await expect(cards.nth(1).locator('b')).not.toHaveText('Koʻchasoz');
  // Telefon menyusida joriy tildagi nomlar va xuddi shu havolalar.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.xg')).toBeHidden();
  await page.click('#phoneServices');
  const xizmat = page.locator('#phoneTools nav a');
  await expect(xizmat).toHaveText(await cards.locator('b').allTextContents());
  expect(await xizmat.evaluateAll(a => a.map(e => (e as HTMLAnchorElement).href))).toEqual(await cards.evaluateAll(a => a.map(e => (e as HTMLAnchorElement).href)));
  await page.keyboard.press('Escape');
  await expect(page.locator('#phoneTools')).toBeHidden();
  expect(errs).toEqual([]);
});

test('oferta va maxfiylik: uch til, rekvizitlar, oʻzaro havolalar, futer', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(() => { if (!localStorage.getItem('mr-lang')) localStorage.setItem('mr-lang', 'uz'); });
  await page.goto(`http://127.0.0.1:${PORT}/oferta.html`);
  await expect(page.locator('.legal:visible h1')).toContainText('ommaviy oferta');
  await expect(page.locator('.legal:visible')).toContainText('STIR 563413523');
  await expect(page.locator('.legal:visible')).toContainText('MFO 01028');
  await expect(page.locator('.legal:visible')).not.toContainText('[ ]');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/oferta_uz.png`, fullPage: false });
  await page.click('footer [data-lang=en]');
  await expect(page.locator('.legal:visible h1')).toContainText('public offer');
  await expect(page.locator('footer a[href="maxfiylik.html"]')).toHaveText('Privacy');
  await page.click('footer [data-lang=ru]');
  await expect(page.locator('.legal:visible h1')).toContainText('публичная оферта');
  await page.click('.legal:visible a[href="maxfiylik.html"] >> nth=0');
  await expect(page.locator('.legal:visible h1')).toContainText('персональных данных');
  await page.setViewportSize({ width: 1024, height: 768 }); await page.click('#themeBtn');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/maxfiylik_ru_1024_dark.png` });
  for (const f of ['index.html', 'narxlar.html', 'haqida.html']) {
    await page.goto(`http://127.0.0.1:${PORT}/${f}`);
    await expect(page.locator('footer a[href="oferta.html"]')).toHaveCount(1);
  }
  expect(errs).toEqual([]);
});

test('atamalar: «Istisnolar» boʻlimi — iqtiboslar, jadval, 3 til, 1024 px tungi', async ({ page }) => {
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/fonts\.g/, r => r.abort());
  const open = async (lang: string, w: number, dark = false) => {
    await page.addInitScript(([l, d]) => { try { localStorage.setItem('kps_lang', l as string); if (d) localStorage.setItem('kps-theme', 'dark'); } catch { /* */ } }, [lang, dark] as const);
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`http://127.0.0.1:${PORT}/atamalar.html?${lang}-${w}#istisno`);
    if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  };
  await open('uz', 1440);
  const sec = page.locator('#istisno');
  await expect(sec.locator('h2')).toHaveText('Binolar orasidagi masofani qachon qisqartirish mumkin?');
  await expect(sec.locator('blockquote').first()).toContainText('ikki barobargacha qisqartirishga yoʻl qoʻyiladi');
  await expect(sec.locator('tbody tr')).toHaveCount(5);
  await expect(page.locator('.chips a[href="#istisno"]')).toBeVisible();
  if (process.env.SHOT_DIR) await sec.screenshot({ path: `${process.env.SHOT_DIR}/atam_ist_uz.png` });
  await open('en', 1024, true);
  await expect(sec.locator('h2')).toHaveText('When can the distance between buildings be reduced?');
  await expect(sec.locator('blockquote').nth(1)).toContainText('twice the height of the tallest building');
  await expect(sec.locator('td.no')).toHaveText('none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1024);
  if (process.env.SHOT_DIR) await sec.screenshot({ path: `${process.env.SHOT_DIR}/atam_ist_en_1024d.png` });
  await open('es', 1024);
  await expect(sec.locator('h2')).toHaveText('¿Cuándo se puede reducir la distancia entre edificios?');
  await expect(sec.locator('blockquote').first()).toContainText('hasta dos veces');
  expect(errs).toEqual([]);
});

test('Yershunos (25.11): bosh sahifa va narxlar havolasi, sahifa ochiladi, 6 rejim tugmasi, Lab logotipi', async ({ page }) => {
  await page.route(/fonts\.g|goatcounter|gc\.zgo/, r => r.abort());
  for (const p of ['index.html', 'narxlar.html']) {
    await page.goto(`http://127.0.0.1:${PORT}/${p}`);
    const a = page.locator('nav.dots a.d.ys');
    await expect(a).toHaveAttribute('href', 'app/yershunos/');
    await expect(a.locator('.nm')).toHaveText('Yershunos');
    await expect(a.locator('svg .ys-r')).toHaveCount(1); await expect(a.locator('svg .ys-d')).toHaveCount(1);   // moviy oqim va bitta magenta nuqta
    // rang: kunduz #0f8aa0, tun #3ad1e8
    const rang = (th: string) => page.evaluate(t => { document.documentElement.setAttribute('data-theme', t); return getComputedStyle(document.querySelector('nav.dots a.ys i')!, '::after').backgroundColor; }, th);   // 22.12: nuqta oʻrniga «Qalin chiziq» belgisi, rangi ::after da
    expect(await rang('light')).toBe('rgb(15, 138, 160)'); expect(await rang('dark')).toBe('rgb(63, 179, 200)');
  }
  // 22.12: bosh sahifadagi roʻyxatda faqat nom (tagida izoh yoʻq); nomi tarjima qilinadi
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  await expect(page.locator('nav.dots .mut')).toHaveCount(0);
  await page.click('#langBtn'); await page.click('#langMenu [data-lang=en]');
  await expect(page.locator('nav.dots a.ys .nm')).toHaveText('Terrain Explorer');
  // xizmat sahifasi (xarita kutubxonasi tashqi CDN dan — test uni kutmaydi)
  await page.route(/unpkg\.com/, r => r.abort());
  const r = await page.goto(`http://127.0.0.1:${PORT}/app/yershunos/`);
  expect(r!.status()).toBe(200);
  await expect(page).toHaveTitle(/Yershunos/);
  await expect(page.locator('#rejim button[data-v]')).toHaveCount(7);   // 26.11: «Mamlakat» — kirishdagi rejim
  expect(await page.locator('#rejim button[data-v]').evaluateAll(b => b.map(x => (x as HTMLElement).dataset.v))).toEqual(['uz', 'relyef', 'toshqin', 'jala', 'iqlim', 'keng', 'hudud']);
  await expect(page.locator('#rejim button.on')).toHaveAttribute('data-v', 'uz'); await expect(page.locator('body')).toHaveClass(/uz-on/);
  // sarlavha: faqat Lab logotipi (SVG), «Archemistry Lab» yozuvisiz; bosh sahifaga havola. 22.12: nomi — hamma xizmatdagidek xizmatlar qatorida
  const brand = page.locator('.top a.brand');
  await expect(brand.locator('svg.logo path')).toHaveCount(1); await expect(brand).toHaveText('');
  await expect(page.locator('.top nav.svc a.on')).toHaveText('Terrain Explorer');   // yuqorida ingliz tili tanlangan
  await expect(brand).toHaveAttribute('href', '../../index.html');
  await expect(page.locator('[data-lab-logo]')).toHaveCount(0);
  // maʼlumot fayllari joyida va geojson ≤ 2 MB
  for (const f of ['funksional.geojson', 'vodiy_tubi.geojson']) {
    const p = join(ROOT, 'app/yershunos', f); expect(existsSync(p)).toBe(true); expect(statSync(p).size).toBeLessThanOrEqual(2 * 1024 * 1024);
  }
  for (const f of ['uzb_birliklar.geojson', 'hududlar.json', 'iqlim.json', 'tiles/8/178/95.png', 'jala/P50_max.png', 'hudud/angren/meta.json']) expect((await page.request.get(`http://127.0.0.1:${PORT}/app/yershunos/${f}`)).status()).toBe(200);
});

test('Yershunos · istalgan hudud (25.11): global DEM, brauzerda relyef skriningi — chizish, natija paneli, qatlamlar', async ({ page }) => {
  test.setTimeout(180_000);   // dasturiy GL da xarita sekin «idle» boʻladi
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => { try { localStorage.setItem('mr-lang', 'uz'); } catch { /* */ } });   // 27.11: sahifa tilga ulangan — bu sinov oʻzbekcha matnni tekshiradi (en/ru — yershunos_til.spec.ts)
  await page.route(/fonts\.g/, r => r.abort());
  // tashqi manbalar testda mahalliy: xarita kutubxonasi — node_modules dan, global DEM — repodagi bitta plitka (takror mozaika)
  await page.route(/unpkg\.com/, r => r.fulfill({ path: join(process.cwd(), 'node_modules/maplibre-gl/dist/maplibre-gl.js'), contentType: 'text/javascript' }));
  let aws = 0;
  await page.route(/elevation-tiles-prod/, r => { aws++; return r.fulfill({ path: join(ROOT, 'app/yershunos/tiles/11/1426/760.png'), contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }); });
  await page.goto(`http://127.0.0.1:${PORT}/app/yershunos/`);
  await page.waitForFunction(() => (window as any).map?.loaded?.() || document.querySelector('.maplibregl-canvas'));
  await page.click('#rejim button[data-v=hudud]');
  await expect(page.locator('#hlst button')).toHaveCount(3, { timeout: 40_000 });   // rejim xarita «idle» boʻlgach almashadi
  await expect(page.locator('#hgoq')).toBeVisible();
  // Chorvoqdan tashqarida (Olmaota yonida) — oldindan hisoblangan maʼlumot yoʻq joy
  const r = await page.evaluate(() => (window as any).hbHisob(76.75, 43.0, 77.15, 43.3));
  expect(aws).toBeGreaterThan(0);
  expect(r.maydon).toBeGreaterThan(1000); expect(r.maydon).toBeLessThan(1200);
  expect(r.zmax).toBeGreaterThan(r.zmin); expect(r.uz).toBeGreaterThan(0);
  await expect(page.locator('#hdt')).toContainText('Yangi hudud');
  await expect(page.locator('#hdb')).toContainText('Oqim tarmog'); await expect(page.locator('#hdb')).toContainText('BRAUZERDA SKRINING');
  await expect(page.locator('#hdb .big')).toContainText('km²');
  await expect(page.locator('#kpibar')).toContainText('Vodiy tubi');
  // sichqoncha bilan chizish ham hisobni ishga tushiradi
  await page.locator('#hnew').scrollIntoViewIfNeeded(); await page.click('#hnew');
  await page.waitForTimeout(900);
  await page.mouse.move(700, 300); await page.mouse.down(); await page.mouse.move(1000, 600, { steps: 6 }); await page.mouse.up();
  await expect(page.locator('#hreqi')).toContainText(/tayyor|oralig/, { timeout: 30_000 });
  // 26.11: hisobot (A4 portret/albom) — chizilgan hudud, respublika va tuman; hech bir sahifa toshmaydi
  const tosh = () => page.evaluate(() => [...document.querySelectorAll('#hbd .hb-body')].map(b => b.scrollHeight - b.clientHeight).filter(x => x > 1).length);
  await page.evaluate(() => (window as any).hbHisob(76.75, 43.0, 77.15, 43.3));
  await expect(page.locator('#hdb')).toContainText('Jala: asosiy soylarda');   // 27.11: jala skriningi (SCS-CN) — jadval yoki «hisoblanmaydi»
  expect(await page.evaluate(() => Array.isArray((window as any).HBR.jal) && (window as any).HBR.jal.every((j: any) => j.q80 >= j.q50 && j.tc > 0))).toBe(true);
  await page.evaluate(() => (window as any).uzHisobot('h'));
  await expect(page.locator('#hbd .pg').first()).toContainText('Relyef va suv yo'); expect(await tosh()).toBe(0);
  await page.click('#hbo button[data-o=al]'); await expect(page.locator('#hbd .pg').first().locator('.hb-cols')).toHaveCount(1);   // 27.11: albomda 1-sahifa bo'sh qolmaydi (xarita sig'adi)
  await page.click('#hbo button[data-o=pt]');
  for (const o of ['al', 'pt']) {
    await page.click(`#hbo button[data-o=${o}]`); await page.click('#hbs button[data-s=r]');
    await expect(page.locator('#hbd .pg').first()).toContainText('197 tuman va shahar');
    expect(await page.locator('#hbd .pg').count()).toBeGreaterThan(8); expect(await tosh()).toBe(0);
    expect(await page.locator('#hbd .pg').first().evaluate(e => Math.round(e.getBoundingClientRect().width / e.getBoundingClientRect().height * 100))).toBe(o === 'al' ? 141 : 71);
  }
  await page.click('#hbx');
  expect(errs).toEqual([]);
});
