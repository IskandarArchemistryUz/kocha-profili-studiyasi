import { test, expect, type Page } from './fx';

/**
 * QABUL TESTI (19.12.2026, egasi): desktop soddalashtirish, 1-bosqich — CLAUDE.md §8: avval test, egasi tasdiqlagach kod.
 * Kelishilgan yoʻnalish: «Ishdan boshlash» (vazifa kartalari) + xizmat ichida rejimlar; har xizmat oʻz oynasida (desktop).
 * Hech bir funksiya oʻchirilmaydi: «Toʻliq loyiha» doim 1 bosishda; saytdagi hozirgi «Yangi loyiha» menyusi oʻzgarmaydi.
 * Desktop belgisi: qobiq sahifaga window.__ARCHEMISTRY_DESKTOP__ = { version } qoʻyadi (Tauri initialization_script).
 */

const offline = (page: Page) => page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
const asDesktop = (page: Page) => page.addInitScript(() => { (window as any).__ARCHEMISTRY_DESKTOP__ = { version: '0.1.0' }; });
/** desktopda xizmat oynasi: window.open(url, 'lab-<xizmat>') — qobiq uni alohida oynaga aylantiradi */
const spyOpen = (page: Page) => page.addInitScript(() => { (window as any).__opened = []; window.open = ((u?: string | URL, n?: string) => { (window as any).__opened.push([String(u), n]); return null; }) as typeof window.open; });
const STEPS = (page: Page) => page.locator('[data-step]').evaluateAll(els => els.filter(e => (e as HTMLElement).offsetParent !== null).map(e => e.getAttribute('data-step')));

test.describe('Ishga tushirish oynasi — «Bugun nima qilasiz?»', () => {
  test('Loyihalarim tepasida 4 vazifa kartasi va «Yana» qatori', async ({ page }) => {
    await page.goto('./');
    const cards = page.locator('#ishlar [data-ish]');
    await expect(cards).toHaveCount(4);
    await expect(page.locator('#ishlar [data-ish=feas]')).toContainText('Feasibility hisobi');
    await expect(page.locator('#ishlar [data-ish=tez]')).toContainText('Dastlabki master reja');      // «Sodda» emas — MR da «Sodda/Toʻliq» sahna tafsiloti bor
    await expect(page.locator('#ishlar [data-ish=kesim]')).toContainText('Koʻcha kesimi');
    await expect(page.locator('#ishlar [data-ish=joy]')).toContainText('Joy pasporti');
    // har karta qaysi xizmatni ochishini koʻrsatadi (rangli nuqta + nom)
    await expect(page.locator('#ishlar [data-ish=kesim] .svcbadge')).toContainText('Koʻchasoz');
    // «Yana»: qolgan desktop xizmatlari
    await expect(page.locator('#ishlarYana [data-svc]')).toHaveText(['Bogʻshunos', 'Chizmadon', 'Render']);
    // eski yoʻl ham joyida
    await expect(page.locator('#newP')).toBeVisible();
    await expect(page.locator('#sampleP')).toBeVisible();
  });

  test('Desktopda Dizayn-kod va Yershunos koʻrinmaydi, saytda — koʻrinadi', async ({ page }) => {
    await page.goto('./'); await page.click('#newP');
    await expect(page.locator('#newP-dk')).toBeVisible();          // sayt: oʻzgarishsiz
    await asDesktop(page); await page.reload(); await page.click('#newP');
    await expect(page.locator('#newP-dk')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('Yershunos');
  });
});

test.describe('Master reja rejimlari', () => {
  test('Feasibility: 1 bosishda yangi loyiha, faqat 6 qadam, «Toʻliq loyiha» — 13 qadam', async ({ page }) => {
    await offline(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=feas]');
    await expect(page).toHaveURL(/#\/p\/[\w-]+$/);
    await expect(page.locator('#rejim')).toContainText('Feasibility');
    expect(await STEPS(page)).toEqual(['uchastka', 'parsel', 'hajm', 'iqtisod', 'tekshiruv', 'eksport']);
    await page.click('#rejimToliq');
    expect(await STEPS(page)).toHaveLength(13);
  });

  test('Dastlabki master reja: 8 qadam', async ({ page }) => {
    await offline(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=tez]');
    expect(await STEPS(page)).toEqual(['uchastka', 'kocha', 'parsel', 'yashil', 'hajm', 'quyosh', 'tekshiruv', 'eksport']);
  });

  test('Rejim loyihada saqlanadi va natijaga taʼsir qilmaydi', async ({ page }) => {
    await offline(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=feas]');
    await page.click('[data-step=uchastka]'); await page.fill('#rw', '300'); await page.fill('#rh', '200'); await page.click('#rectSite');
    await page.click('[data-step=hajm]'); await page.click('#genAll');
    const tep = async () => page.evaluate(() => JSON.stringify((window as any).__mr.tepSummary()));
    const a = await tep();
    await page.click('#rejimToliq'); const b = await tep();
    expect(b).toBe(a);                                              // rejim faqat koʻrinish: TIK bir xil
    await page.reload();
    await expect(page.locator('#rejim')).toContainText('Toʻliq');   // oxirgi tanlov loyihada
  });
});

test.describe('Koʻchasoz va Joyshunos — toʻgʻridan-toʻgʻri', () => {
  test('Koʻcha kesimi: yangi loyiha Kesim taxtasida ochiladi', async ({ page }) => {
    await offline(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=kesim]');
    await expect(page).toHaveURL(/kochasoz\.html\?p=[\w-]+.*rejim=kesim/);
    await expect(page.locator('[data-board=b][aria-pressed=true], .board-b.on')).toBeVisible();
  });

  test('Joy pasporti: Joyshunos yangi loyiha bilan', async ({ page }) => {
    await offline(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=joy]');
    await expect(page).toHaveURL(/joyshunos\.html\?p=[\w-]+/);
  });

  test('Saytda: Chorraha va Tarmoq rejim tanlovida «beta» belgisi bilan', async ({ page }) => {
    await offline(page);
    await page.goto('./kochasoz.html?rejim=tanlov');
    await expect(page.locator('#ksRejim [data-rejim=kesim] .beta')).toHaveCount(0);
    await expect(page.locator('#ksRejim [data-rejim=chorraha] .beta')).toBeVisible();
    await expect(page.locator('#ksRejim [data-rejim=tarmoq] .beta')).toBeVisible();
  });

  // egasi 19.12: desktop Koʻchasozda Chorraha va Koʻcha muhiti yoʻq; «Yana» qatorida ham Chorraha yoʻq
  test('Desktopda Koʻchasoz: Chorraha va Koʻcha muhiti koʻrinmaydi', async ({ page }) => {
    await offline(page); await asDesktop(page);
    await page.goto('./');
    await expect(page.locator('#ishlarYana [data-ish=chorraha]')).toHaveCount(0);
    await page.goto('./kochasoz.html?rejim=tanlov');
    await expect(page.locator('#ksRejim [data-rejim=kesim]')).toBeVisible();
    await expect(page.locator('#ksRejim [data-rejim=chorraha]')).toHaveCount(0);
    await expect(page.locator('#ksRejim [data-rejim=muhit]')).toHaveCount(0);
    await expect(page.locator('.mode[data-k=C], .mode[data-k=D]')).toHaveCount(0);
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
    await expect(page).toHaveURL(/#\/?$/);                          // ishga tushirish oynasi joyida qoladi
  });

  test('Master reja ichidan Render — oʻsha loyiha bilan alohida oynada', async ({ page }) => {
    await offline(page); await asDesktop(page); await spyOpen(page);
    await page.goto('./'); await page.click('#ishlar [data-ish=tez]');
    const pid = page.url().match(/#\/p\/([\w-]+)/)![1];
    await page.click('[data-svctab=ren]');
    const opened = await page.evaluate(() => (window as any).__opened as [string, string][]);
    expect(opened.at(-1)![1]).toBe('lab-ren');
    expect(opened.at(-1)![0]).toContain(pid);
  });
});
