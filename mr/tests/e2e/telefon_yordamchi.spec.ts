import { test, expect, type Page } from './fx';
import { readFileSync } from 'fs';

/* 23.12 (egasi: «iPhone telefon versiyasida ichiga ham kirgan boʻlish kerak») — «Yordamchi» telefonda.
   Tugma «Hajm» ostida, panel varaqda; taklif chiqqanda varaq tushib, chizma koʻrinadi; reja faqat «Qoʻllash» bilan oʻzgaradi va qaytariladi. */
const ETALON = new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url);
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const T = (page: Page, s: string) => page.locator(`.tel ${s}`);
const qavatlar = (page: Page) => page.evaluate(() => (window as any).__mr.store.doc.buildings.map((b: any) => b.floors) as number[]);
const varaq = (page: Page) => page.evaluate(() => Math.round(document.querySelector('.tel .tel-past')!.getBoundingClientRect().top - document.querySelector('.tel .tel-vq')!.getBoundingClientRect().top));
async function och(page: Page): Promise<void> {
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'e.archemistry.json', mimeType: 'application/json', buffer: readFileSync(ETALON) });
  await page.waitForFunction(() => (window as any).__mr?.last && document.querySelector('.tel .tel-past'), null, { timeout: 90_000 });
  await page.waitForTimeout(900);
}
/** varaqdagi tugmalar barmoqqa mos, hech narsa yon tomondan chiqmaydi, matn maydoni iPhone da oʻzi yaqinlashmaydi (≥ 16 px) */
const yomon = (page: Page): Promise<string[]> => page.evaluate(() => {
  const out: string[] = [];
  for (const e of document.querySelectorAll<HTMLElement>('.tel button, .tel summary, .tel textarea')) {
    const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden') continue; const n = `${Math.round(r.width)}×${Math.round(r.height)} ${e.id || e.textContent || e.ariaLabel}`;
    if (r.left < -.5 || r.right > innerWidth + .5) out.push(`chiqdi: ${n}`); if (r.height < 43.5 || r.width < 43.5) out.push(`kichik: ${n}`);
  }
  if (parseFloat(getComputedStyle(document.querySelector('#bqMatn')!).fontSize) < 16) out.push('maydon yozuvi 16 px dan kichik');
  return out;
});

test('telefon: «Yordamchi» varaqda ochiladi, taklif chizmada koʻrinadi, qoʻllash va bekor qilish ishlaydi', async ({ page }) => {
  test.setTimeout(240_000); const errs: string[] = []; page.on('pageerror', x => errs.push(String(x))); await och(page);
  const oldin = await qavatlar(page), tug = T(page, '#telYordam'), haj = (await T(page, '#telHajm').boundingBox())!, yo = (await tug.boundingBox())!;
  expect(yo.y).toBeGreaterThan(haj.y + haj.height); expect(Math.round(yo.x)).toBe(Math.round(haj.x)); expect(yo.width).toBeGreaterThanOrEqual(44);
  await expect(tug).toHaveAttribute('aria-label', 'Yordamchi');

  await tug.tap(); await expect(T(page, '.bq-tay').first()).toBeEnabled({ timeout: 60_000 }); await page.waitForTimeout(500);
  await expect(T(page, '.tel-sr h2')).toHaveText('Yordamchi'); expect(await varaq(page)).toBeGreaterThan(380);
  expect(await page.evaluate(() => document.activeElement?.id)).not.toBe('bqMatn');   // klaviatura oʻzi ochilmaydi
  expect(await yomon(page)).toEqual([]);

  await T(page, '.bq-tay').first().tap();   // «Binolar … qavatdan oshmasin»
  await expect(T(page, '#bqQabul')).toBeEnabled({ timeout: 90_000 }); await expect.poll(() => varaq(page)).toBe(92);
  await expect(T(page, '#bqPill')).toBeVisible();   // Hozir / Taklif varaqning koʻrinib turgan qismida
  expect(await qavatlar(page)).toEqual(oldin); expect(await yomon(page)).toEqual([]);
  await T(page, '#telTaklifKor').tap(); await page.waitForTimeout(500);
  await expect(T(page, '#bqQabul')).toBeInViewport(); await expect(T(page, '#bqRad')).toBeInViewport(); expect(await yomon(page)).toEqual([]);
  await T(page, '#bqQabul').tap();
  await expect.poll(() => qavatlar(page)).not.toEqual(oldin);
  await expect(T(page, '.tel-sr h2')).toHaveText('Yordamchi'); await page.waitForTimeout(500); expect(await yomon(page)).toEqual([]);
  const bekor = T(page, '.ag-note button', ).filter({ hasText: 'Bekor qilish' }); await expect(bekor).toBeInViewport(); await bekor.tap();
  await expect.poll(() => qavatlar(page)).toEqual(oldin);

  await T(page, '[data-yop]').tap(); await expect(T(page, '#buyruqPanel')).toHaveCount(0); await expect.poll(() => varaq(page)).toBe(92);
  expect(errs).toEqual([]);
});

test('telefon: «Yordamchi» ochiqligida bosilgan bino tanlanadi, buyruq faqat shunga; boshqa boʻlimga oʻtilsa taklif kutib turadi', async ({ page }) => {
  test.setTimeout(240_000); await och(page); await T(page, '#telYordam').tap(); await expect(T(page, '.bq-tay').first()).toBeEnabled({ timeout: 60_000 }); await page.waitForTimeout(600);
  const b = await page.evaluate(() => {
    const m = (window as any).__mr, d = m.store.doc, [ox, oy] = d.origin, kx = 111320 * Math.cos(oy * Math.PI / 180), past = document.querySelector('.tel .tel-vq')!.getBoundingClientRect().top;
    for (const q of d.buildings) { const x = q.footprint.reduce((s: number, p: number[]) => s + (p[0] - ox) * kx, 0) / q.footprint.length, y = q.footprint.reduce((s: number, p: number[]) => s + (p[1] - oy) * 111320, 0) / q.footprint.length, s = m.scene.toScreen(x, y, 0);
      if (s.x > 40 && s.x < 330 && s.y > 90 && s.y < past - 20 && m.scene.pickBuilding(s.x, s.y) === q.id) return { id: q.id as string, x: s.x as number, y: s.y as number, f: q.floors as number }; }
    throw new Error('bino topilmadi');
  });
  await page.touchscreen.tap(b.x, b.y);
  await expect(T(page, '#bqTan')).toContainText(/Tanlangan\s*B-/); await expect(T(page, '[data-cz=qavat]')).toHaveCount(0);   // bino kartasi emas, tanlov
  const nom = (await T(page, '#bqTan b').innerText()).trim(), oldin = await qavatlar(page);
  await T(page, '.bq-tay').filter({ hasText: `${nom}: 1 qavat qoʻsh` }).tap();
  await expect(T(page, '#bqQabul')).toBeEnabled({ timeout: 90_000 });
  await T(page, '.tel-past [data-b=meyor]').tap(); await expect(T(page, '#buyruqPanel')).toHaveCount(0); expect(await qavatlar(page)).toEqual(oldin);
  await T(page, '#telYordam').tap(); await T(page, '#bqQabul').tap({ timeout: 10_000 });
  await expect.poll(() => page.evaluate(id => (window as any).__mr.store.doc.buildings.find((x: any) => x.id === id).floors, b.id)).toBe(b.f + 1);
  const keyin = await qavatlar(page); expect(keyin.filter((f, i) => f !== oldin[i])).toHaveLength(1);
});

test('telefon: ruscha koʻrinishda yozish maydoni, mikrofon va narxli tugma ekranga sigʻadi, buyruq yozib ham beriladi', async ({ page }) => {
  test.setTimeout(240_000); const API = 'https://api.test';
  await page.route(`${API}/**`, r => {
    const y = new URL(r.request().url()).pathname, cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type' };
    const json = (b: unknown, status = 200) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(b) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (y === '/me') return json({ id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 20, trialsLeft: 1, owner: false });
    if (y === '/agent/config') { const q = { svc: 'mr', tier: 'short', coins: 1 }; return json({ enabled: true, services: ['mr'], freeLeft: 3, freePerWeek: 3, maxSteps: 10, scenarios: { 'mr.ask': q, 'mr.why_fail': q, 'mr.buyruq': q } }); }
    if (y === '/agent/run') return json({ run: '1', free: true, charged: 0, capped: false, balance: 20, freeLeft: 2, maxSteps: 10 });
    if (y === '/agent/step') return json({ content: [{ type: 'text', text: '{"turi":"buyruq","amallar":[{"amal":"qavat","qamrov":{"hammasi":true},"tur":"farq","n":1}]}' }], stop: 'end_turn', status: 'open', stepsLeft: 1 });
    return json({}, 404);
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); localStorage.setItem('mr-lang', 'ru'); }, API);
  await och(page); const oldin = await qavatlar(page); await T(page, '#telYordam').tap(); await expect(T(page, '#bqYubor')).toContainText('бесплатно', { timeout: 60_000 }); await expect(T(page, '#bqOvoz')).toBeVisible(); await expect(T(page, '#bqMatn')).toHaveAttribute('placeholder', 'Напишите или скажите задачу'); await page.waitForTimeout(500);
  expect(await yomon(page)).toEqual([]);
  await T(page, '#bqMatn').tap(); await expect.poll(() => varaq(page)).toBeGreaterThan(700);   // yozayotganda varaq toʻliq ochiladi
  await T(page, '#bqMatn').fill('добавь этаж всем домам'); expect(await yomon(page)).toEqual([]); await T(page, '#bqYubor').tap();
  await expect(T(page, '#bqQabul')).toBeEnabled({ timeout: 90_000 }); await expect.poll(() => varaq(page)).toBe(92); await page.waitForTimeout(400); expect(await yomon(page)).toEqual([]);
  await T(page, '#telTaklifKor').tap(); await T(page, '#bqRad').tap(); expect(await qavatlar(page)).toEqual(oldin); await expect(T(page, '.tel-sr h2')).toHaveText('Помощник');
});

test('telefon: faqat koʻrish yoki izoh huquqi borlarda «Yordamchi» tugmasi yoʻq', async ({ page }) => {
  test.setTimeout(150_000); await och(page); await expect(T(page, '#telYordam')).toBeVisible();
  // loyiha boshqa odamniki: shu brauzerda faqat izoh huquqi
  await page.evaluate(() => new Promise<void>((ok, no) => {
    const id = (window as any).__mr.store.doc.id as string, r = indexedDB.open('archemistry-mr'); r.onerror = () => no(r.error);
    r.onsuccess = () => { const t = r.result.transaction('cache', 'readwrite'); t.objectStore('cache').put({ k: `via:${id}`, v: { sk: 'x', role: 'comment' }, t: Date.now() }); t.oncomplete = () => { r.result.close(); ok(); }; };
  }));
  await page.reload(); await page.waitForFunction(() => document.querySelector('.tel .tel-past'), null, { timeout: 90_000 });
  await expect(T(page, '#telHajm')).toBeVisible(); await expect(T(page, '#telYordam')).toBeHidden();
});
