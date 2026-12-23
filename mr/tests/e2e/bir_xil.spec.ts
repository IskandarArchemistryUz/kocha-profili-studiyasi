import { test, expect, type Page } from './fx';
import { fileURLToPath } from 'node:url';
// @ts-ignore
import * as fs from 'node:fs';

/** 22.12 Bir xil koʻrinish (egasi: «dizaynni bir xil koʻrinishga keltirib olaylik»). Qabul mezonlari:
    1) har xizmat sarlavhasida bitta xizmatlar qatori: bir xil toʻplam, bir xil tartib, faoli nomi bilan;
    2) sarlavha balandligi, qogʻoz rangi, belgi oʻlchami va qator joyi hamma xizmatda teng; chapda shu xizmatning belgisi va nomi yonma-yon;
    3) bitta kunduzgi yoki tungi tanlov: hech bir xizmat oʻzicha qorongʻi ochilmaydi;
    4) loyihadan ochilgan xizmatda qaytish tugmasi loyiha nomini koʻrsatadi (u «Master reja» deb miltillamaydi);
    5) ochiladigan qatorlar Master rejaning hamma qadamida bitta shaklda: 44 px, ustida ingichka chiziq, 16 px strelka oʻng chetda;
    6) tungi rejimda reja ustidagi yozuvlar och (qora ustida qora emas);
    7) Bogʻshunosning toʻrt katta oynasi (akso, kesim, 3D, albom) «Varaqlar» oynasi qolipida: tekis sarlavha, bitta asosiy tugma, Esc yopadi.
    8) tanlangan holat Master rejaning hamma qadamida siyoh rangda: koʻk faqat xaritadagi tanlov uchun.
    Xizmatlar toʻplami, tartibi va nomi oʻn tilda — birlik sinovida: tests/unit/xizmatlar_qatori.test.ts. */
const SAMPLE = fileURLToPath(new URL('../../../data/namuna-mahalla.archemistry.json', import.meta.url));
const TARTIB = ['mr', 'ks', 'joy', 'bin', 'bg', 'ys', 'chz', 'ren'];   // 23.12 (egasi): Dizayn-kod yashirin, Binokor qaytdi
const NOM: Record<string, string> = { mr: 'Master reja', ks: 'Koʻchasoz', joy: 'Joyshunos', bin: 'Binokor', bg: 'Bogʻshunos', ys: 'Yershunos', chz: 'Chizmadon', dk: 'Dizayn-kod', ren: 'Render' };
/** Dizayn-kod sayt ildizida (vite preview uni bermaydi) — u dizaynkod.spec.ts da tekshiriladi */
const manzil = (id: string): [string, string][] => [['mr', `./#/p/${id}`], ['ks', `./kochasoz.html?p=${id}#/b`], ['joy', `./joyshunos.html?p=${id}`], ['bin', './binokor.html?p=s_birxil00001'], ['bg', `./bogshunos.html?p=${id}`], ['ys', './yershunos/index.html'], ['ren', `./render.html?p=${id}`]];

async function loyiha(page: Page): Promise<string> {
  await page.route(/fonts\.g|unpkg|openstreetmap|arcgis|overpass|open-meteo|carto|maptiler|openfreemap/, r => r.abort());
  await page.route('**/data/namuna-mahalla.archemistry.json', r => r.fulfill({ path: SAMPLE, contentType: 'application/json' }));
  await page.goto('./#/namuna'); await page.waitForURL(/#\/p\//); await expect(page.locator('.rb[data-step=uchastka]')).toBeVisible({ timeout: 30_000 });
  return page.url().match(/#\/p\/([\w-]+)/)![1];
}
/** koʻrinib turgan xizmatlar qatori: Master rejada — faol nom (#svcPop) va belgilar (#svcTabs), boshqalarida — nav.svc */
const qator = (page: Page) => page.evaluate(() => {
  const N = [...document.querySelectorAll<HTMLElement>('nav.svc, #svcTabs')].find(e => e.getBoundingClientRect().width)!, S = (N.closest('.top, .eko, .ch-top, header') ?? N) as HTMLElement;
  const a = [...N.querySelectorAll<HTMLElement>('[data-svc]')], on = (N.id === 'svcTabs' ? document.querySelector<HTMLElement>('#svcPop') : N.querySelector<HTMLElement>('.on'))!;
  const nuqta = a.filter(e => !e.classList.contains('on')).map(e => { const r = e.querySelector('i')!.getBoundingClientRect(); return `${Math.round(r.width)}×${Math.round(r.height)}`; }), r = S.getBoundingClientRect();
  let f: Element | null = S, fon = ''; while (f && (!fon || /, 0\)$/.test(fon))) { fon = getComputedStyle(f).backgroundColor; f = f.parentElement; }
  const B = [...S.querySelectorAll<HTMLElement>('.brand, .eko-brand')].find(e => e.getClientRects().length)!, T = document.createRange(); T.selectNodeContents(on); const L = B.querySelector('svg')!.getBoundingClientRect(), nm = [...T.getClientRects()].find(x => x.width > 4)!;
  const c = document.createElement('canvas').getContext('2d')!; c.fillStyle = fon; c.fillRect(0, 0, 1, 1); const p = c.getImageData(0, 0, 1, 1).data;
  return { ids: a.map(e => e.dataset.svc), nom: on.innerText.trim(), nuqta: [...new Set(nuqta)], h: Math.round(r.height), oraliq: Math.round(nm.left - L.right), belgi: `${Math.round(L.width)}×${Math.round(L.height)}`, birinchi: a.filter(e => !e.classList.contains('on')).every(e => e.getBoundingClientRect().left > nm.right), och: Math.round((p[0] + p[1] + p[2]) / 3), toq: document.documentElement.scrollWidth - innerWidth };
});

test('Har xizmat sarlavhasi bir xil: qator, tartib, faol nom, balandlik va qogʻoz rangi', async ({ page }) => {
  test.setTimeout(120_000);
  const id = await loyiha(page), och: number[] = [];
  for (const [kod, url] of manzil(id)) {
    await page.goto('./transport.html'); await page.goto(url); if (kod === 'joy') await page.evaluate(() => document.documentElement.classList.remove('top-ah'));   // Joyshunosda panel oʻzi yashirinadi (egasi, 24.11)
    await expect.poll(() => qator(page).then(q => q.nom).catch(() => ''), { message: kod, timeout: 20_000 }).toBe(NOM[kod]);
    const q = await qator(page);
    // 23.12 (egasi): Master rejadan Yershunosga oʻtilmaydi
    expect(kod === 'mr' ? ['mr', ...q.ids] : q.ids, kod).toEqual(kod === 'mr' ? TARTIB.filter(x => x !== 'ys') : TARTIB); expect(q.nuqta, kod).toEqual(['18×18']); expect(q.belgi, kod).toBe('21×20'); expect(q.oraliq, `${kod}: belgi va nom orasi`).toBeGreaterThanOrEqual(6); expect(q.oraliq, kod).toBeLessThanOrEqual(12); expect(q.birinchi, `${kod}: nom qatorning boshida`).toBe(true); expect(q.h, kod).toBe(52); expect(q.toq, kod).toBeLessThanOrEqual(0); och.push(q.och);
  }
  expect(Math.max(...och) - Math.min(...och), `qogʻoz rangi: ${och}`).toBeLessThanOrEqual(3); expect(Math.min(...och)).toBeGreaterThan(225);
});

test('Bitta kunduzgi yoki tungi tanlov: kunduzgi ekranda hammasi och, «Tungi» tanlansa hammasi qorongʻi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ colorScheme: 'light' });
  const id = await loyiha(page);
  for (const mavzu of ['light', 'dark'] as const) {
    await page.evaluate(m => { if (m === 'dark') localStorage.setItem('mr-theme', 'dark'); else localStorage.removeItem('mr-theme'); }, mavzu);
    for (const [kod, url] of manzil(id)) {
      await page.goto('./transport.html'); await page.goto(url);
      await expect.poll(() => qator(page).then(q => (q.och > 225 ? 'light' : q.och < 60 ? 'dark' : String(q.och))).catch(() => ''), { message: `${kod} · ${mavzu}`, timeout: 20_000 }).toBe(mavzu);
    }
  }
});

test('Loyihadan ochilgan xizmatda qaytish tugmasi loyiha nomini koʻrsatadi', async ({ page }) => {
  const id = await loyiha(page), nom = await page.evaluate(() => document.querySelector<HTMLInputElement>('.top .pname')!.value || document.querySelector<HTMLElement>('.top .pname')!.innerText);
  expect(nom.length).toBeGreaterThan(2);
  for (const [kod, url] of manzil(id).filter(x => !['mr', 'ys', 'bin'].includes(x[0]))) {   // Yershunos va Binokor Master reja loyihasiga hali bogʻlanmagan
    await page.goto('./transport.html'); await page.goto(url);
    await expect(page.locator('#mrBack'), kod).toContainText(nom.slice(0, 12), { timeout: 20_000 });
  }
});

test('Ochiladigan qatorlar hamma qadamda bitta shaklda: balandlik, chiziq, oʻng chetdagi strelka', async ({ page }) => {
  await page.addInitScript(() => { if (sessionStorage.getItem('bx')) return; sessionStorage.setItem('bx', '1'); localStorage.removeItem('lab-izoh'); });
  await loyiha(page);
  const qadamlar = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.rb[data-step]')].map(e => e.dataset.step!)), bor = new Map<string, string>();
  expect(qadamlar.length).toBeGreaterThan(11);
  for (const q of qadamlar) {
    await page.evaluate(s => document.querySelector<HTMLElement>(`.rb[data-step=${s}]`)!.click(), q); await page.waitForTimeout(250);
    for (const [nom, shakl] of await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('details:is(.how, .gen-more)>summary')].filter(e => e.getClientRects().length).map(e => {
      const d = e.parentElement!, a = getComputedStyle(e, '::after'), r = e.getBoundingClientRect(), chap = [...e.childNodes].map(n => { const x = document.createRange(); x.selectNodeContents(n); return x.getBoundingClientRect().right; });
      return [d.id || e.innerText.trim(), JSON.stringify({ h: Math.round(r.height), strelka: `${a.width}×${a.height}`, ong: a.marginRight, siqilmagan: Math.max(0, ...chap) <= r.right - 16, chiziq: [getComputedStyle(d).borderTopWidth, getComputedStyle(d).boxShadow !== 'none' ? 'soya' : '-'].join() })] as const;
    }))) bor.set(`${q} · ${nom}`, shakl);
  }
  expect(bor.size, [...bor.keys()].join('; ')).toBeGreaterThan(8);
  const turlar = new Map<string, string[]>(); bor.forEach((v, k) => turlar.set(v, [...(turlar.get(v) ?? []), k]));
  expect([...turlar.keys()], JSON.stringify([...turlar], null, 1)).toHaveLength(1);
  expect(JSON.parse([...turlar.keys()][0])).toMatchObject({ h: 44, strelka: '16px×16px', ong: '0px', siqilmagan: true });
});

test('Tanlangan holat hamma qadamda siyoh, koʻk emas', async ({ page }) => {
  await loyiha(page); const koklar: string[] = [];
  for (const q of await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.rb[data-step]')].map(e => e.dataset.step!))) {
    await page.evaluate(s => document.querySelector<HTMLElement>(`.rb[data-step=${s}]`)!.click(), q); await page.waitForTimeout(250);
    koklar.push(...(await page.evaluate(() => {
      for (const d of document.querySelectorAll<HTMLDetailsElement>('.panel details:not([open])')) d.open = true;
      const kok = (s: string) => [...s.matchAll(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/g)].some(m => +(m[4] ?? 1) > 0.05 && +m[3] > +m[1] + 12 && +m[3] > +m[2] + 5);
      return [...document.querySelectorAll<HTMLElement>('.app :is([aria-pressed=true], [aria-checked=true], [aria-selected=true])')].filter(e => e.getClientRects().length)
        .filter(e => { const c = getComputedStyle(e); return kok(c.backgroundColor) || kok(c.boxShadow) || kok(c.color) || (parseFloat(c.borderTopWidth) > 0 && kok(c.borderTopColor)); }).map(e => e.innerText.trim().split('\n')[0].slice(0, 30));
    })).map(x => `${q}: ${x}`));
  }
  expect(koklar).toEqual([]);
});

test('Tungi rejimda reja ustidagi yozuvlar och', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mr-theme', 'dark'));
  await loyiha(page);
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-view="plan"]')!.click());
  /** har yozuv: rasmdagi eng och harf rangi × material rangi = ekranda koʻrinadigan yorqinlik (0…255) */
  const yorqin = () => page.evaluate(() => {
    const s = (window as any).__mr.scene, out: number[] = [];
    for (const g of s.glabs) { const T = g.level && g.tex[g.level]; if (!T || !g.mesh?.visible) continue;
      const c = T.t.image as HTMLCanvasElement, d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, m = g.mesh.material.color; let top = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) top = Math.max(top, (d[i] * Math.sqrt(m.r) + d[i + 1] * Math.sqrt(m.g) + d[i + 2] * Math.sqrt(m.b)) / 3); out.push(Math.round(top)); }
    return { dark: !!s.lk?.dark, out };
  });
  await expect.poll(() => yorqin().then(y => y.dark && y.out.length > 2), { timeout: 20_000 }).toBe(true);
  expect(Math.min(...(await yorqin()).out)).toBeGreaterThan(170);
});

test('Bogʻshunosning toʻrt katta oynasi bitta qolipda: tekis sarlavha, hech narsa chetga chiqmaydi, Esc yopadi', async ({ page }) => {
  test.setTimeout(150_000); await page.setViewportSize({ width: 1024, height: 600 });
  await page.addInitScript(() => localStorage.removeItem('lab-izoh'));   // izohlar yashirin (saytdagi boshlangʻich holat)
  const doc = JSON.parse(fs.readFileSync('tests/fixtures/etalon/etalon-yt.archemistry.json', 'utf8')).project, json = (body: string) => ({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body });
  await page.route(/\/data\/overpass/, r => r.fulfill(json('{"elements":[]}'))); await page.route(/\/data\/trees/, r => r.fulfill(json('{"trees":[]}')));
  await page.goto('./#/'); await page.waitForFunction(async () => (await indexedDB.databases()).some(d => d.name === 'archemistry-mr'));
  await page.evaluate(async d => {
    const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('archemistry-mr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    await new Promise<void>(ok => { const t = db.transaction('projects', 'readwrite'); t.objectStore('projects').put(d); t.oncomplete = () => ok(); }); db.close();
  }, doc);
  await page.goto(`bogshunos.html?p=${doc.id}`);
  const tinch = () => expect(page.locator('#bgStatus')).toBeHidden({ timeout: 60_000 });
  const bosqich = async (n: number) => { await page.click(`[data-step="${n}"]`); await expect(page.locator(`[data-step="${n}"]`)).toHaveAttribute('aria-current', 'step', { timeout: 40_000 }); await tinch(); };
  await page.click('[data-mr="hovli:3"]', { timeout: 40_000 }); await bosqich(2); await page.click('#bgLoad'); await expect(page.locator('[data-step="3"]')).toHaveAttribute('aria-current', 'step', { timeout: 60_000 }); await tinch();
  await bosqich(5); await expect(page.locator('.bg-var')).toHaveCount(3, { timeout: 60_000 }); await tinch();
  const qolip = (w: string) => page.evaluate(s => {
    const t = document.querySelector<HTMLElement>(`${s} .bg-sh-top`)!, r = t.getBoundingClientRect(), c = getComputedStyle(t);
    const chetda = [...t.querySelectorAll<HTMLElement>('button, summary, input, b')].filter(e => e.getClientRects().length && !e.closest('.bg-yuk-m')).filter(e => { const q = e.getBoundingClientRect(); return q.top < r.top || q.bottom > r.bottom || q.right > innerWidth || q.left < 0; });
    return { joy: [r.left, r.top, r.width, r.height].map(Math.round), soya: c.boxShadow, burchak: c.borderRadius, chetda: chetda.map(e => e.id || e.textContent), asosiy: t.querySelectorAll('.btn-primary').length <= 1 };
  }, w);
  const QOLIP = { joy: [0, 0, 1024, 52], soya: 'none', burchak: '0px', chetda: [], asosiy: true };
  // 1) akso: toʻrt eksport bitta menyuda, tomonlar belgi bilan
  await page.locator('#bgViewSeg button').nth(1).click(); await expect(page.locator('#bgAksoImg')).toBeVisible({ timeout: 40_000 }); expect(await qolip('#bgAkso')).toEqual(QOLIP);
  await expect(page.locator('.bg-yuk-m')).toBeHidden(); await page.click('.bg-yuk summary'); await expect(page.locator('.bg-yuk-m button')).toHaveText(['SVG', 'PNG', 'Chuqurlik', 'Maska']);
  await page.keyboard.press('Escape'); await expect(page.locator('.bg-yuk-m')).toBeHidden(); await expect(page.locator('#bgAkso')).toBeVisible();
  await expect(page.locator('.bg-tomon [aria-pressed=true]')).toHaveAttribute('aria-label', 'Janubi-gʻarbdan');
  await page.locator('#bgAksoRender').focus(); await page.keyboard.press('Escape'); await expect(page.locator('#bgAkso')).toBeHidden();
  // 2) kesim (relyef tarmoqsiz yuklanmaydi, shuning uchun roʻyxat boʻsh boʻlishi mumkin: bu yerda qolip tekshiriladi)
  await page.locator('#bgViewSeg button').nth(2).click(); await expect(page.locator('#bgKesim')).toBeVisible(); await expect(page.locator('.bg-kesim-list')).not.toContainText('Chizilmoqda', { timeout: 40_000 }); expect(await qolip('#bgKesim')).toEqual(QOLIP);
  await page.keyboard.press('Escape'); await expect(page.locator('#bgKesim')).toBeHidden();
  // 3) 3D: rakurs sarlavhada, yil, oy va soat pastki qatorda; manba izohi «Izohlar» bilan ochiladi
  await page.click('#bg3dBtn'); await expect(page.locator('#bg3dCam [aria-pressed=true]')).toHaveText('Umumiy', { timeout: 40_000 }); expect(await qolip('#bg3d')).toEqual(QOLIP);
  await expect(page.locator('#bg3d .bg-oq input[type=range]')).toHaveCount(2); await expect(page.locator('.bg-3d-facts em')).toBeHidden(); await page.click('#bg3d .sd-q'); await expect(page.locator('.bg-3d-facts em')).toBeVisible(); await page.click('#bg3d .sd-q');
  await page.keyboard.press('Escape'); await expect(page.locator('#bg3d')).toBeHidden(); await expect(page.locator('#bgTop .sd-q')).toBeVisible();
  // 4) albom
  await bosqich(10); await page.click('#bgOpenSheets'); await expect(page.locator('#bgShImg')).toBeVisible({ timeout: 60_000 }); expect(await qolip('#bgSheets')).toEqual(QOLIP);
  // telefonda ham varaq tili, Chizmadon, DXF va PDF ekrandan chiqmaydi
  await page.setViewportSize({ width: 390, height: 844 }); await expect(page.locator('#bgShTil button, #bgShChz, #bgDxf, #bgPdf')).toHaveCount(6); expect((await qolip('#bgSheets')).chetda).toEqual([]); await page.setViewportSize({ width: 1024, height: 600 });
  await page.keyboard.press('Escape'); await expect(page.locator('#bgSheets')).toBeHidden();
});
