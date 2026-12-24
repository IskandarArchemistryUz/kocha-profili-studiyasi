import { test, expect, type Page } from './fx';

/**
 * QABUL TESTI (19.12.2026, egasi): desktop soddalashtirish, 1-bosqich — CLAUDE.md §8: avval test, egasi tasdiqlagach kod.
 * Kelishilgan yoʻnalish: «Ishdan boshlash» (vazifa kartalari) + xizmat ichida rejimlar; har xizmat oʻz oynasida (desktop).
 * Hech bir funksiya oʻchirilmaydi: «Toʻliq loyiha» doim 1 bosishda; saytdagi «Loyihalarim» sahifasi oʻzgarmaydi.
 * 22.12 (egasi: «oldin bunday kelishmagan edik»): boshlash ekrani — Gemini «C · Ishdan boshlash» maketi, faqat desktopda (ui/launcher.ts).
 * Desktop belgisi: qobiq sahifaga window.__ARCHEMISTRY_DESKTOP__ = { version } qoʻyadi (Tauri initialization_script).
 */

const offline = (page: Page) => page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
const asDesktop = (page: Page) => page.addInitScript(() => { (window as any).__ARCHEMISTRY_DESKTOP__ = { version: '0.1.0' }; });
/** desktopda xizmat oynasi: window.open(url, 'lab-<xizmat>') — qobiq uni alohida oynaga aylantiradi */
const spyOpen = (page: Page) => page.addInitScript(() => { (window as any).__opened = []; window.open = ((u?: string | URL, n?: string) => { (window as any).__opened.push([String(u), n]); return null; }) as typeof window.open; });
/** Koʻchasozning yangi loyihasida rejim tanlovi (?rejim=tanlov) — loyihasiz ochilsa avval loyihalar oynasi chiqadi */
const ksTanlov = async (page: Page) => {
  await page.goto('./'); await page.click('#newP'); await page.click('#newP-ks');
  await page.waitForURL(/kochasoz\.html\?p=/);
  await page.goto(page.url().replace(/#.*$/, '') + '&rejim=tanlov');
};
const STEPS = (page: Page) => page.locator('.rb[data-step]').evaluateAll(els => els.filter(e => (e as HTMLElement).offsetParent !== null).map(e => e.getAttribute('data-step')));

test.describe('Desktop boshlash ekrani — «C · Ishdan boshlash» maketi', () => {
  // 24.12 (egasi, surat): hisob tugmasi chap pastda, menyusi esa tugma tagida ochilib, ekrandan chiqib ketardi; ruschada uzun xizmat nomi kesilardi
  test('Hisob menyusi ekran ichida ochiladi, xizmat nomlari kesilmaydi', async ({ page }) => {
    await asDesktop(page);
    await page.goto('./'); await expect(page.locator('#launcher h1')).toBeVisible();
    for (const [width, height] of [[1910, 1000], [1024, 600]]) {
      await page.setViewportSize({ width, height });
      await page.click('#homeMe'); const pop = page.locator('.um-pop'); await expect(pop).toBeVisible();
      const b = (await pop.boundingBox())!, t = (await page.locator('#homeMe').boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width); expect(b.y + b.height).toBeLessThanOrEqual(height);
      expect(b.y + b.height, 'menyu tugmani yopmaydi').toBeLessThanOrEqual(t.y);
      await page.keyboard.press('Escape'); await expect(pop).toHaveCount(0);
    }
    await page.click('#homeMe'); await page.click('.um-pop [data-lang=ru]');
    await expect(page.locator('#newP-bg')).toContainText('Ландшафтный конструктор');
    expect(await page.locator('#launcher .dl-side').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('Chapda xizmatlar, oʻrtada «Bugun nima qilasiz?»: 4 vazifa kartasi, «Yana» va oxirgi loyihalar', async ({ page }) => {
    await asDesktop(page);
    await page.goto('./');
    await expect(page.locator('#launcher h1')).toHaveText('Bugun nima qilasiz?');
    // chap panel: Loyihalarim, Namuna loyiha va 7 xizmat (23.12: Binokor ham; Dizayn-kod va Yershunos yoʻq)
    await expect(page.locator('#launcher .dl-side [aria-current=page]')).toHaveText('Loyihalarim');
    await expect(page.locator('#sampleP')).toBeVisible();
    await expect(page.locator('.dl-side [data-svc]')).toHaveText(['Master reja', 'Koʻchasoz↗', 'Joyshunos↗', 'Bogʻshunos↗', 'Binokor↗', 'Chizmadon', 'Render↗']);
    const cards = page.locator('#ishlar [data-ish]');
    await expect(cards).toHaveCount(4);
    await expect(page.locator('#ishlar [data-ish=feas]')).toContainText('Tezkor TIA');
    await expect(page.locator('#ishlar [data-ish=tez]')).toContainText('Dastlabki master reja');      // «Sodda» emas — MR da «Sodda/Toʻliq» sahna tafsiloti bor
    await expect(page.locator('#ishlar [data-ish=kesim]')).toContainText('Koʻcha kesimi');
    await expect(page.locator('#ishlar [data-ish=joy]')).toContainText('Joy pasporti');
    await expect(page.locator('#ishlar [data-ish=kesim] .svcbadge')).toContainText('Koʻchasoz');
    await expect(page.locator('#ishlarYana [data-svc]')).toHaveText(['Bogʻshunos', 'Binokor', 'Chizmadon', 'Render']);
    // 23.12: sayt bilan bir koʻrinish — izoh matni yoʻq, har kartada jonli chizma
    await expect(cards.locator('.xk canvas')).toHaveCount(4);
    await expect(page.locator('#launcher .ish-d, #launcher .dl-main p:not(#cards)')).toHaveCount(0);
    await expect(page.locator('#projQ')).toBeVisible();
    await expect(page.locator('#openFile')).toBeVisible();
    await expect(page.locator('.dl-sec h2')).toHaveText('Oxirgi loyihalar');
    // marketing sahifasiga qaytish havolasi yoʻq
    await expect(page.locator('a[href="../index.html"]')).toHaveCount(0);
  });

  // 23.12 (egasi: «boshidagi sahifada unaqa scroll shart emas. Kirding, ishlading»)
  for (const [w, h] of [[1024, 498], [1280, 680], [1536, 820], [1920, 1000]] as const) test(`Bitta ekran: ${w} × ${h} da sahifa surilmaydi, vazifalar ham, oxirgi loyihalar ham koʻrinadi`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await asDesktop(page); await page.goto('./');
    await page.evaluate(() => { const t = new Date().toISOString(); localStorage.setItem('svcp:ks', JSON.stringify([1, 2, 3, 4, 5, 6].map(i => ({ id: `s_t${i}`, name: `Koʻcha kesimi, juda uzun nomli loyiha ${i}`, created: t, updated: t })))); });
    await page.reload(); await expect(page.locator('#cards > .card:visible')).toHaveCount(4);
    const o = await page.evaluate(() => { const m = document.querySelector('.dl-main')!, d = document.querySelector('.dl-side')!, H = innerHeight; return { sahifa: document.documentElement.scrollHeight - H, ish: m.scrollHeight - m.clientHeight, yon: d.scrollHeight - d.clientHeight, past: [...document.querySelectorAll('.ish, #cards > .card:not([hidden])')].every(e => e.getBoundingClientRect().bottom <= H) }; });
    expect(o).toEqual({ sahifa: 0, ish: 0, yon: 0, past: true });
    await page.click('#dlAll'); await expect(page.locator('#cards > .card:visible')).toHaveCount(6);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 'hammasi ochilganda ham faqat roʻyxat suriladi').toBe(0);
  });

  test('Saytdan oʻrnatilgan ilova ham shu ekrandan boshlanadi, xizmat shu oynada ochiladi', async ({ page }) => {
    await page.addInitScript(() => { const m = window.matchMedia.bind(window); window.matchMedia = q => /display-mode: standalone/.test(q) ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : m(q); });
    await page.goto('./'); await expect(page.locator('#launcher h1')).toHaveText('Bugun nima qilasiz?');
    await expect(page.locator('a[href="../index.html"]')).toHaveCount(0); await expect(page.locator('.dl-side')).not.toContainText('↗');
    await page.click('#newP-ks'); await page.waitForURL(/kochasoz\.html\?p=/);
  });

  test('Oxirgi loyihalar: 4 tasi, «Hammasi» bilan qolganlari, qidiruv', async ({ page }) => {
    await asDesktop(page);
    await page.goto('./');
    await page.evaluate(() => {
      const t = (i: number) => new Date(Date.now() - i * 6e4).toISOString();
      localStorage.setItem('svcp:ks', JSON.stringify([1, 2, 3, 4, 5, 6].map(i => ({ id: `s_t${i}`, name: `Koʻcha ${i}`, created: t(i), updated: t(i) }))));
    });
    await page.reload();
    const vis = page.locator('#cards > .card:visible');
    await expect(vis).toHaveCount(4);
    await page.click('#dlAll');
    await expect(vis).toHaveCount(6);
    await page.fill('#projQ', 'Koʻcha 5');
    await expect(vis).toHaveCount(1);
  });

  test('Chap paneldagi xizmat — yangi loyiha oʻz oynasida', async ({ page }) => {
    await offline(page); await asDesktop(page); await spyOpen(page);
    await page.goto('./'); await page.click('.dl-side [data-svc=bg]');
    const opened = await page.evaluate(() => (window as any).__opened as [string, string][]);
    expect(opened.at(-1)![1]).toBe('lab-bg');
    expect(opened.at(-1)![0]).toMatch(/bogshunos\.html\?p=/);
  });

  test('Binokor ham oʻz oynasida ochiladi', async ({ page }) => {
    await offline(page); await asDesktop(page); await spyOpen(page);
    await page.goto('./'); await page.click('.dl-side [data-svc=bin]');
    const opened = await page.evaluate(() => (window as any).__opened as [string, string][]);
    expect(opened.at(-1)).toEqual([expect.stringMatching(/binokor\.html/), 'lab-bin']);
  });

  test('Saytda «Loyihalarim» oʻzgarmagan (Dizayn-kod yashirin); desktopda Dizayn-kod va Yershunos yoʻq', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('#launcher')).toHaveCount(0);
    await expect(page.locator('#ishlar')).toHaveCount(0);
    await page.click('#newP');
    await expect(page.locator('#newP-ren')).toBeVisible(); await expect(page.locator('#newP-dk')).toHaveCount(0);   // 23.12 (egasi): Dizayn-kod saytda ham yashirin
    await asDesktop(page); await page.reload();
    await expect(page.locator('[id=newP-dk], [data-svc=dk]')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Yershunos');
    await expect(page.locator('body')).not.toContainText('Dizayn-kod');
  });
});

test.describe('Master reja rejimlari', () => {
  test('Tezkor TIA: 1 bosishda yangi loyiha, faqat 6 qadam, «Toʻliq loyiha» — 13 qadam', async ({ page }) => {
    await offline(page); await asDesktop(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=feas]');
    await expect(page).toHaveURL(/#\/p\/[\w-]+$/);
    await expect(page.locator('#rejim')).toContainText('Tezkor TIA');
    expect(await STEPS(page)).toEqual(['uchastka', 'parsel', 'hajm', 'iqtisod', 'tekshiruv', 'eksport']);
    await page.click('#rejimToliq');
    expect(await STEPS(page)).toHaveLength(13);
  });

  test('Dastlabki master reja: 8 qadam', async ({ page }) => {
    await offline(page); await asDesktop(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=tez]');
    await expect(page.locator('#rejim')).toContainText('Dastlabki master reja');
    expect(await STEPS(page)).toEqual(['uchastka', 'kocha', 'parsel', 'yashil', 'hajm', 'quyosh', 'tekshiruv', 'eksport']);
  });

  test('Rejim loyihada saqlanadi va natijaga taʼsir qilmaydi', async ({ page }) => {
    await offline(page); await asDesktop(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=feas]');
    await page.click('[data-step=uchastka]'); await page.fill('#rw', '300'); await page.fill('#rh', '200'); await page.click('#rectSite');
    await page.click('[data-step=hajm]'); await page.click('#genAll');
    const tep = async () => page.evaluate(() => { const d = (window as any).__mr.store.doc; return JSON.stringify({ site: d.site, b: d.buildings, z: d.zones, s: d.settings }); });
    const a = await tep();
    await page.click('#rejimToliq'); const b = await tep();
    expect(b).toBe(a);                                              // rejim faqat koʻrinish: loyiha (va TIK) bir xil
    await page.reload();
    await expect(page.locator('#rejim')).toContainText('Toʻliq');   // oxirgi tanlov loyihada
  });
});

test.describe('Koʻchasoz va Joyshunos — toʻgʻridan-toʻgʻri', () => {
  test('Koʻcha kesimi: yangi loyiha Kesim taxtasida ochiladi', async ({ page }) => {
    await offline(page); await asDesktop(page); await spyOpen(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=kesim]');
    const url = await page.evaluate(() => ((window as any).__opened as [string, string][]).at(-1)![0]);
    expect(url).toMatch(/kochasoz\.html\?p=[\w-]+.*rejim=kesim/);
    await page.goto(url);
    await expect(page.locator('.mtab[data-k=B][aria-pressed=true]')).toBeVisible();
  });

  test('Joy pasporti: Joyshunos yangi loyiha bilan', async ({ page }) => {
    await offline(page); await asDesktop(page); await spyOpen(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=joy]');
    const opened = await page.evaluate(() => (window as any).__opened as [string, string][]);
    expect(opened.at(-1)).toEqual([expect.stringMatching(/joyshunos\.html\?p=s_\w+/), 'lab-joy']);
  });

  test('Saytda: Chorraha va Tarmoq rejim tanlovida «beta» belgisi bilan', async ({ page }) => {
    await offline(page);
    await ksTanlov(page);
    await expect(page.locator('#ksRejim [data-rejim=kesim] .beta')).toHaveCount(0);
    await expect(page.locator('#ksRejim [data-rejim=chorraha] .beta')).toBeVisible();
    await expect(page.locator('#ksRejim [data-rejim=tarmoq] .beta')).toBeVisible();
  });

  // egasi 19.12: desktop Koʻchasozda Chorraha va Koʻcha muhiti yoʻq; «Yana» qatorida ham Chorraha yoʻq
  test('Desktopda Koʻchasoz: Chorraha va Koʻcha muhiti koʻrinmaydi', async ({ page }) => {
    await offline(page);
    await ksTanlov(page);                                           // loyiha saytdagi menyudan; keyin shu sahifa desktopda
    await asDesktop(page); await page.reload();
    await expect(page.locator('#ishlarYana [data-svc=chorraha]')).toHaveCount(0);
    await expect(page.locator('#ksRejim [data-rejim=kesim]')).toBeVisible();
    await expect(page.locator('#ksRejim [data-rejim=chorraha]')).toHaveCount(0);
    await expect(page.locator('#ksRejim [data-rejim=muhit]')).toHaveCount(0);
    await page.click('#ksRejim [data-rejim=kesim]');
    await expect(page.locator('.mtab[data-k=B]')).toBeVisible();
    await expect(page.locator('.mtab[data-k=C], .mtab[data-k=D]')).toHaveCount(0);
  });
});

test.describe('Desktop: har xizmat oʻz oynasida', () => {
  test('Desktopda vazifa kartasi xizmatni lab-<xizmat> nomli yangi oynada ochadi, saytda — shu varaqda', async ({ page }) => {
    await offline(page); await asDesktop(page); await spyOpen(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=kesim]');
    const opened = await page.evaluate(() => (window as any).__opened as [string, string][]);
    expect(opened).toHaveLength(1);
    expect(opened[0][1]).toBe('lab-ks');
    expect(opened[0][0]).toMatch(/kochasoz\.html\?p=/);
    await expect(page).toHaveURL(/\/(#\/?)?$/);                     // ishga tushirish oynasi joyida qoladi
  });

  test('Master reja ichidan Render — oʻsha loyiha bilan alohida oynada', async ({ page }) => {
    await offline(page); await asDesktop(page); await spyOpen(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=tez]');
    await page.waitForURL(/#\/p\//);
    const pid = page.url().match(/#\/p\/([\w-]+)/)![1];
    await page.click('[data-svctab=ren]');
    await page.click('[data-ren-view=oyna]');                     // rakurs tanlovida: «Render oynasini ochish» (kadrsiz)
    await expect.poll(() => page.evaluate(() => ((window as any).__opened as unknown[]).length)).toBeGreaterThan(0);
    const opened = await page.evaluate(() => (window as any).__opened as [string, string][]);
    expect(opened.at(-1)![1]).toBe('lab-ren');
    expect(opened.at(-1)![0]).toContain(pid);
  });
});
