import { test, expect, type Page } from './fx';
import { fileURLToPath } from 'node:url';

/** 22.12 Bir xil koʻrinish (egasi: «dizaynni bir xil koʻrinishga keltirib olaylik»). Qabul mezonlari:
    1) har xizmat sarlavhasida bitta xizmatlar qatori: bir xil toʻplam, bir xil tartib, faoli nomi bilan;
    2) sarlavha balandligi, qogʻoz rangi, belgi oʻlchami va qator joyi hamma xizmatda teng; chapda shu xizmatning belgisi va nomi yonma-yon;
    3) bitta kunduzgi yoki tungi tanlov: hech bir xizmat oʻzicha qorongʻi ochilmaydi;
    4) loyihadan ochilgan xizmatda qaytish tugmasi loyiha nomini koʻrsatadi (u «Master reja» deb miltillamaydi);
    5) ochiladigan qatorlar Master rejaning hamma qadamida bitta shaklda: 44 px, ustida ingichka chiziq, 16 px strelka oʻng chetda;
    6) tungi rejimda reja ustidagi yozuvlar och (qora ustida qora emas).
    Xizmatlar toʻplami, tartibi va nomi oʻn tilda — birlik sinovida: tests/unit/xizmatlar_qatori.test.ts. */
const SAMPLE = fileURLToPath(new URL('../../../data/namuna-mahalla.archemistry.json', import.meta.url));
const TARTIB = ['mr', 'ks', 'joy', 'bg', 'ys', 'chz', 'dk', 'ren'];
const NOM: Record<string, string> = { mr: 'Master reja', ks: 'Koʻchasoz', joy: 'Joyshunos', bg: 'Bogʻshunos', ys: 'Yershunos', chz: 'Chizmadon', dk: 'Dizayn-kod', ren: 'Render' };
/** Dizayn-kod sayt ildizida (vite preview uni bermaydi) — u dizaynkod.spec.ts da tekshiriladi */
const manzil = (id: string): [string, string][] => [['mr', `./#/p/${id}`], ['ks', `./kochasoz.html?p=${id}#/b`], ['joy', `./joyshunos.html?p=${id}`], ['bg', `./bogshunos.html?p=${id}`], ['ys', './yershunos/index.html'], ['ren', `./render.html?p=${id}`]];

async function loyiha(page: Page): Promise<string> {
  await page.route(/fonts\.g|unpkg|openstreetmap|arcgis|overpass|open-meteo|carto|maptiler|openfreemap/, r => r.abort());
  await page.route('**/data/namuna-mahalla.archemistry.json', r => r.fulfill({ path: SAMPLE, contentType: 'application/json' }));
  await page.goto('./#/namuna'); await page.waitForURL(/#\/p\//); await expect(page.locator('.rb[data-step=uchastka]')).toBeVisible();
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
    expect(kod === 'mr' ? ['mr', ...q.ids] : q.ids, kod).toEqual(TARTIB); expect(q.nuqta, kod).toEqual(['18×18']); expect(q.belgi, kod).toBe('21×20'); expect(q.oraliq, `${kod}: belgi va nom orasi`).toBeGreaterThanOrEqual(6); expect(q.oraliq, kod).toBeLessThanOrEqual(12); expect(q.birinchi, `${kod}: nom qatorning boshida`).toBe(true); expect(q.h, kod).toBe(52); expect(q.toq, kod).toBeLessThanOrEqual(0); och.push(q.och);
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
  for (const [kod, url] of manzil(id).filter(x => !['mr', 'ys'].includes(x[0]))) {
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
