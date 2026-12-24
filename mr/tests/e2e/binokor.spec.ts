/* Yangi Binokor (public/binokor.html): hammaga ochiq va tekin.
   Loyihalar roʻyxati, yozma va ovozli buyruq, saqlash, varaq va PDF, uch til, uch oʻlchamdagi ekran, eski (toʻliq muharrir) loyihalari. */
import { readFile } from 'node:fs/promises';
import { test, expect as kutish, type Page } from './fx';

/* CI da 3D sahnani protsessor chizadi va boshqa xizmatlarning ogʻir sinovlari bilan yonma-yon yuradi: sahifa bir necha baravar sekin
   ochiladi va javob beradi. Shuning uchun bu faylda kutish vaqtlari keng; tekshiriladigan narsa oʻzgarmaydi */
test.describe.configure({ timeout: 180_000 });
const expect = kutish.configure({ timeout: 30_000 });

interface Bino { S: { v: number }; n: number; nom: string; tab: string }
declare const BINOKOR: { holat(): unknown; ekran(): { tab: string; bolim: string; sel: unknown }; buyruq(b: unknown): void; qabul(t: { S: unknown; matnlar: string[] }): void };
declare const BP: { nQ(S: unknown): number; apply(S: unknown, op: unknown): unknown };
declare const VR: { loyihasi(S: unknown): string };
declare const TIL: { til: string; yoqlar: Set<string> };
declare const OQ: { yasa(o: unknown): unknown };

const bino = (page: Page): Promise<Bino> => page.evaluate(() => { const S = BINOKOR.holat() as Bino['S']; return { S, n: BP.nQ(S), nom: VR.loyihasi(S), tab: BINOKOR.ekran().tab }; });
const begona = (page: Page) => page.addInitScript(() => localStorage.setItem('kps_owner', '0'));
const xatolar = (page: Page) => { const L: string[] = []; page.on('pageerror', e => L.push(String(e.message))); return L; };
async function yangi(page: Page): Promise<string> {
  await page.goto('./binokor.html'); await page.click('#bkpNamuna'); await page.waitForURL(/binokor\.html\?p=s_[a-z0-9]+&bosh=namuna$/);   // tayyor bino bilan; boʻsh loyiha binokor_bosh.spec.ts da
  await page.waitForFunction(() => typeof BINOKOR !== 'undefined' && !!BINOKOR.holat()); await expect(page.locator('#uch')).toBeVisible();
  return new URL(page.url()).searchParams.get('p')!;
}
const yoz = async (page: Page, t: string) => { await page.locator('#soz').fill(t); await page.locator('#soz').press('Enter'); };

test('Binokor hammaga ochiq: loyihalar sahifasi, yangi loyiha va bino', async ({ page }) => {
  await begona(page); const X = xatolar(page);
  await page.goto('./binokor.html');
  await expect(page).toHaveURL(/binokor\.html$/);
  await expect(page.locator('.bkp h1')).toContainText('Binokor');
  await expect(page.locator('.bkp-card')).toHaveCount(0);
  await expect(page.locator('#bkpHome')).toHaveAttribute('href', '../index.html');
  const id = await yangi(page);
  expect(id).toMatch(/^s_/);
  await expect(page.locator('.bkp')).toHaveCount(0);
  expect((await bino(page)).nom).toBe('Yangi loyiha 1');
  await expect(page).toHaveTitle('Yangi loyiha 1 · Binokor');
  await expect(page.locator('#bosh .svc a.on')).toHaveText('Binokor');
  await expect(page.locator('#bosh .eko-brand')).toHaveAttribute('href', '../index.html');
  expect(X).toEqual([]);
});

test('Yozilgan buyruq binoni oʻzgartiradi, loyiha saqlanadi va roʻyxatda rasmi bilan turadi', async ({ page }) => {
  await begona(page); const id = await yangi(page), n = (await bino(page)).n;
  await yoz(page, `${n + 2} qavat qil`);
  await expect.poll(async () => (await bino(page)).n).toBe(n + 2);
  await expect(page.locator('#soz')).toHaveValue('');
  await page.click('.loy'); await page.fill('#loyNom', 'Chilonzor uyi'); await page.press('#loyNom', 'Enter'); await page.keyboard.press('Escape');
  await expect(page).toHaveTitle('Chilonzor uyi · Binokor');
  await expect.poll(() => page.evaluate(i => (localStorage.getItem('svcthumb@' + i) || '').slice(0, 15), id)).toBe('data:image/jpeg');
  await page.reload();
  await expect.poll(async () => bino(page).then(b => [b.n, b.nom]).catch(() => null)).toEqual([n + 2, 'Chilonzor uyi']);
  await page.goto('./binokor.html');
  const karta = page.locator(`.bkp-card[data-bk="${id}"]`);
  await expect(karta.locator('b')).toHaveText('Chilonzor uyi');
  await expect(karta.locator('img')).toBeVisible();
  await karta.click(); await page.waitForURL(new RegExp(id));
});

test('Tushunilmagan soʻz katalogdan qidiriladi, topilmasa misol aytiladi', async ({ page }) => {
  await yangi(page);
  await yoz(page, 'pardadevor');
  await expect(page.locator('body')).toHaveClass(/ochiq/);
  await yoz(page, 'qwxz qwxz');
  await expect(page.locator('#xabar')).toHaveClass(/bor/);
  await expect(page.locator('#xabar')).toContainText('qwxz');
  await expect(page.locator('#soz')).toHaveValue('qwxz qwxz');
});

test('Ikki loyiha bir-biriga aralashmaydi, nomi oʻzgaradi, oʻchirish soʻraladi', async ({ page }) => {
  await begona(page); const a = await yangi(page), n = (await bino(page)).n; await yoz(page, 'qavat qoʻsh'); await expect.poll(async () => (await bino(page)).n).toBe(n + 1);
  const b = await yangi(page); expect(b).not.toBe(a); expect((await bino(page)).n).toBe(n);
  await page.goto(`./binokor.html?p=${a}`); await expect.poll(async () => bino(page).then(x => x.n).catch(() => 0)).toBe(n + 1);
  await page.goto('./binokor.html'); await expect(page.locator('.bkp-card')).toHaveCount(2);
  await page.hover(`.bkp-card[data-bk="${b}"]`); await page.click(`[data-ren="${b}"]`);
  await page.fill('.bkp-inp', 'Ikkinchi uy'); await page.press('.bkp-inp', 'Enter');
  await expect(page.locator(`.bkp-card[data-bk="${b}"] b`)).toHaveText('Ikkinchi uy');
  await expect(page).toHaveURL(/binokor\.html$/);
  await page.hover(`.bkp-card[data-bk="${b}"]`); await page.click(`[data-del="${b}"]`);
  await expect(page.locator('.bkp-sor')).toContainText('Ikkinchi uy');
  await page.click('.bkp-sor button:not(.asosiy)'); await expect(page.locator('.bkp-card')).toHaveCount(2);
  await page.hover(`.bkp-card[data-bk="${b}"]`); await page.click(`[data-del="${b}"]`); await page.click('.bkp-sor .asosiy');
  await expect(page.locator('.bkp-card')).toHaveCount(1);
  expect(await page.evaluate(i => Object.keys(localStorage).filter(k => k.endsWith('@' + i)), b)).toEqual([]);
});

test('Varaqlar PDF boʻlib yuklab olinadi', async ({ page }) => {
  test.setTimeout(150_000);
  await yangi(page); await page.click('.kor [data-v=varaq]');
  const tugma = page.locator('#panel [data-amal=varPdf]'); await expect(tugma).toBeEnabled();
  await expect(page.locator('#varaqQogoz .kutish')).toHaveCount(0, { timeout: 60_000 });
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 90_000 }), tugma.click()]);
  expect(d.suggestedFilename()).toBe('Yangi loyiha 1.pdf');
  const f = await readFile((await d.path())!); expect(f.subarray(0, 5).toString('latin1')).toBe('%PDF-'); expect(f.length).toBeGreaterThan(50_000);
  await expect(tugma).toHaveText('PDF yuklab olish');
});

for (const [nom, width, height] of [['katta ekran', 1440, 900], ['kichik noutbuk', 1024, 498], ['telefon', 390, 844]] as const) test(`Sahifa ${nom}ga sigʻadi (${width}×${height})`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  const sigadi = () => page.evaluate(() => { const L = [document.documentElement.scrollWidth <= innerWidth ? '' : 'sahifa yonga suriladi'], ichida = (s: string) => document.querySelectorAll<HTMLElement>(s).forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)) L.push(s + ' ' + (e.title || e.textContent)); });
    ichida('#bosh button'); ichida('#bosh .svc a.on'); ichida('#satr'); ichida('#satr button:not([hidden])'); ichida('#bolimlar button'); return L.filter(Boolean); });
  await page.goto('./binokor.html'); await expect(page.locator('#bkpNew')).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await yangi(page); expect(await sigadi()).toEqual([]);
  for (const v of ['fasad', 'reja', 'kesim', 'varaq', '3d']) { await page.click(`.kor [data-v="${v}"]`); await expect.poll(async () => (await bino(page)).tab).toBe(v); expect(await sigadi(), v).toEqual([]); }
  await yoz(page, 'Tekis tom'); await expect(page.locator('#panel')).toBeVisible(); expect(await sigadi(), 'panel ochiq').toEqual([]);
  await page.click('.um-btn'); await expect(page.locator('.um-pop')).toBeVisible();
  const p = (await page.locator('.um-pop').boundingBox())!; expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x + p.width).toBeLessThanOrEqual(width); expect(p.y + p.height).toBeLessThanOrEqual(height);
});

/* Kesim va montaj oynasining joyi ochilganda bir marta hisoblanadi. «Montaj» ga oʻtganda, bosqich almashganda yoki matn tarjima
   boʻlganda oyna balandlashadi: shunda ham pastki qatorlari (manbalar izohi) ekran ichida qolsin */
for (const [width, height, til] of [[1366, 768, 'uz'], [1536, 730, 'uz'], [1280, 720, 'ru']] as const) test(`Kesim va montaj oynasi ekrandan chiqmaydi: ${width}×${height}, ${til}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, til);
  await yangi(page);
  await page.click('#bolimlar [data-v=fasad]'); await page.click('#panel [data-amal=ich][data-v=modul]'); await page.locator('#panel .panja button').nth(1).click(); // «Daryo»: montaj izohi devor kesimidan uzun
  await page.click('#bolimlar [data-v=konstr]'); await page.click('#panel [data-amal=fasadTugun]');
  const ichida = () => expect.poll(() => page.locator('#oyna').evaluate(o => { const r = o.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight ? '' : `oyna ${Math.round(r.top)}…${Math.round(r.bottom)}, ekran ${innerHeight}`; })).toBe('');
  await ichida();
  await page.click('#oyna [data-amal=tugBet][data-v=montaj]'); await ichida();
  const bosqich = page.locator('#oyna ol [data-amal=tugBosqich]'), soni = await bosqich.count(); expect(soni).toBeGreaterThan(2);
  for (let i = 0; i < soni; i++) { await bosqich.nth(i).click(); await ichida(); }
});

test('Sozlamalar: til va mavzu, toʻliq muharrir faqat egasida', async ({ page }) => {
  await yangi(page);
  await page.click('.um-btn'); await expect(page.locator('.um-pop a[href="./binokor-toliq.html"]')).toBeVisible();
  await page.click('.um-pop [data-theme-k=dark]'); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => localStorage.getItem('mr-theme'))).toBe('dark');
  await page.click('.um-pop [data-lang=ru]'); await page.waitForFunction(() => document.documentElement.lang === 'ru');
  expect(await page.evaluate(() => [localStorage.getItem('mr-lang'), localStorage.getItem('kps_lang')])).toEqual(['ru', 'ru']);
  await expect(page.locator('.kor [data-v=varaq]')).toHaveText('Листы');
  await page.evaluate(() => localStorage.setItem('kps_owner', '0')); await page.reload();
  await page.click('.um-btn'); await expect(page.locator('.um-pop [data-lang=uz]')).toBeVisible(); await expect(page.locator('.um-pop a')).toHaveCount(0);
});

test('Toʻliq muharrir loyihalari yoʻqolmaydi: egasi koʻradi va oʻsha yerda ochadi', async ({ page }) => {
  const eski = [{ id: 's_eskiuy1234', name: 'Eski uy', created: '2026-11-26T08:00:00.000Z', updated: '2026-11-27T08:00:00.000Z' }];
  await page.addInitScript(e => { if (!localStorage.getItem('svcp:bk')) localStorage.setItem('svcp:bk', JSON.stringify(e)); }, eski);
  await page.goto('./binokor.html');
  const k = page.locator('.bkp-card[data-bk=s_eskiuy1234]'); await expect(k).toContainText('Eski uy'); await expect(k.locator('em')).toHaveText('Toʻliq muharrir');
  await expect(k).toHaveAttribute('href', './binokor-toliq.html?p=s_eskiuy1234');
  await page.goto('./binokor.html?p=s_eskiuy1234'); await page.waitForURL(/binokor-toliq\.html\?p=s_eskiuy1234/);
  await page.evaluate(() => localStorage.setItem('kps_owner', '0')); await page.goto('./binokor.html');
  await expect(page.locator('#bkpNew')).toBeVisible(); await expect(page.locator('.bkp-card')).toHaveCount(0);
  await yangi(page); expect(await page.evaluate(() => JSON.parse(localStorage.getItem('svcp:bk')!).some((p: { id: string }) => p.id === 's_eskiuy1234'))).toBe(true);
});

/* Oldingi toʻliq muharrir oʻz manzilida (binokor-toliq.html). Ikkala sahifa bitta roʻyxatdan (svcp:bk) foydalanadi: u yangi Binokor loyihalarini koʻrsatmaydi va oʻchirib ham yubormaydi. */
test('Toʻliq muharrir oʻz manzilida ishlaydi va yangi loyihalarga tegmaydi', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('svcp:bk')) localStorage.setItem('svcp:bk', JSON.stringify([{ id: 's_yangiuy123', name: 'Yangi uy', created: '2026-12-23T08:00:00Z', updated: '2026-12-23T09:00:00Z', v: 3 }, { id: 's_eskiuy1234', name: 'Eski uy', created: '2026-12-01T08:00:00Z', updated: '2026-12-02T08:00:00Z' }])); });
  await page.goto('./binokor-toliq.html'); const k = page.locator('.bkp-card'); await expect(k).toHaveCount(1);
  await expect(k).toContainText('Eski uy'); expect(await k.getAttribute('href')).toMatch(/^binokor-toliq\.html\?p=s_eskiuy1234$/);
  await page.click('#bkpNew'); await page.waitForURL(/binokor-toliq\.html\?p=s_[a-z0-9]+$/);
  const R = await page.evaluate(() => (JSON.parse(localStorage.getItem('svcp:bk') || '[]') as { id: string; name: string }[]).map(x => x.name)); expect(R).toEqual(['Yangi loyiha 2', 'Yangi uy', 'Eski uy']);
});

test('Sarlavhada xizmat nomi tanlangan tilda; Dizayn-kod yoʻq, desktop ilovada Yershunos ham yoʻq', async ({ page }) => {
  await begona(page);
  await page.addInitScript(() => { localStorage.setItem('mr-lang', 'ru'); localStorage.setItem('kps_lang', 'ru'); if (sessionStorage.getItem('desk')) (window as unknown as Record<string, unknown>).__ARCHEMISTRY_DESKTOP__ = { version: '0' }; });
  await yangi(page);
  await expect(page.locator('#bosh .svc a.on')).toHaveText('Конструктор зданий');
  await expect(page).toHaveTitle(/ · Конструктор зданий$/);
  await expect(page.locator('#bosh .svc [data-svc=dk]')).toHaveCount(0);
  await expect(page.locator('#bosh .svc [data-svc=ys]')).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('desk', '1')); await page.reload();
  await expect(page.locator('#bosh .svc [data-svc=ys]')).toBeHidden();
  await expect(page.locator('#bosh .svc [data-svc=ks]')).toBeVisible();
});

test('Telefonda uzun tarjima nomi sarlavhani buzmaydi: tugmalar ustma-ust tushmaydi (390 va 360 px, uch tilda)', async ({ page }) => {
  await begona(page);
  await page.addInitScript(() => { const t = sessionStorage.getItem('til') || 'uz'; localStorage.setItem('mr-lang', t); localStorage.setItem('kps_lang', t); });
  await page.setViewportSize({ width: 390, height: 800 });
  await yangi(page);
  for (const til of ['uz', 'ru', 'en']) for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 800 }); await page.evaluate(t => sessionStorage.setItem('til', t), til); await page.reload();
    await page.waitForFunction(() => typeof BINOKOR !== 'undefined' && !!BINOKOR.holat());
    const X = await page.evaluate(() => {
      const R = [...document.querySelectorAll<HTMLElement>('#bosh .bchap > a, #bosh .svc a.on, #bosh .loy, #bosh .amallar button')].filter(e => e.getClientRects().length)
        .map(e => { const r = e.getBoundingClientRect(); return { n: e.getAttribute('aria-label') || e.textContent!.trim(), l: r.left, r: r.right, w: r.width, h: r.height, e }; }).sort((a, b) => a.l - b.l);
      const L: string[] = [];
      for (let i = 1; i < R.length; i++) if (R[i].l < R[i - 1].r - .5) L.push(`ustma-ust: ${R[i - 1].n} | ${R[i].n}`);
      if (R.at(-1)!.r > innerWidth + .5) L.push('ekrandan chiqdi');
      const nom = R.find(x => x.e.matches('.svc a.on'))!, loy = R.find(x => x.e.matches('.loy'))!;
      if (nom.e.scrollWidth > nom.e.clientWidth + 1 || nom.h > 44) L.push(`nom sigʻmadi: ${Math.round(nom.w)}×${Math.round(nom.h)}`);
      if (loy.w < 30) L.push(`loyiha tugmasi tor: ${Math.round(loy.w)}`);
      return L;
    });
    expect(X, `${til} ${width}`).toEqual([]);
  }
});

test('Gapirib buyruq berish: brauzer nutqi tanigan gap bajariladi', async ({ page }) => {
  await page.addInitScript(() => {
    class Nutq { lang = ''; continuous = false; interimResults = false; onstart?: () => void; onresult?: (e: unknown) => void; onend?: () => void; onerror?: (e: unknown) => void;
      start() { setTimeout(() => { this.onstart?.(); setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'uchinchi qavatni belgila', confidence: .9 }], { isFinal: true })] }), 60); }, 20); }
      stop() { setTimeout(() => this.onend?.(), 20); } abort() { this.stop(); } }
    Object.assign(window, { SpeechRecognition: Nutq, webkitSpeechRecognition: Nutq });
  });
  await yangi(page); const m = page.locator('#satr .mik'); await expect(m).toBeVisible(); await m.click();
  await expect.poll(() => page.evaluate(() => { const s = BINOKOR.ekran().sel as { t: string; q: number } | null; return s && [s.t, s.q]; })).toEqual(['katak', 3]);
  await page.keyboard.press('Escape'); await expect(m).toHaveAttribute('aria-pressed', 'false');
});

test('Inglizcha sahifada ham topilgan boshqaruv belgilanadi, raqam yozilganda fokus joyida qoladi', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('mr-lang', 'en'); localStorage.setItem('kps_lang', 'en'); });
  await yangi(page); await page.locator('#soz').click();
  // belgi 2,4 soniyada oʻchadi, sekin mashinada esa 3D kadrlari sahifani band qilib, tekshiruv kech qoladi: shuning uchun paydo boʻlgan paytida yozib olinadi
  await page.evaluate(() => { const L: string[] = ((window as unknown as { belgilangan: string[] }).belgilangan = []);
    new MutationObserver(M => M.forEach(m => { const e = m.target as Element; if (e.matches('#panel .topildi')) L.push(e.textContent ?? ''); })).observe(document.body, { subtree: true, attributeFilter: ['class'] }); });
  await page.locator('#misollar button', { hasText: 'Balcony with glass railing' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { belgilangan: string[] }).belgilangan.join('\n'))).toContain('glass railing');
  await expect(page.locator('#soz')).toHaveValue('');
  await yoz(page, 'xyzzy window'); await expect(page.locator('#xabar')).toHaveText('“xyzzy window” not found. For example: Select floor 3');
  await yoz(page, 'Bino'); const q = page.locator('#panel .qadam input').first(); await q.focus(); const oldin = await q.inputValue();
  await page.keyboard.press('ArrowUp'); await expect.poll(() => page.locator('#panel .qadam input').first().inputValue()).not.toBe(oldin);
  expect(await page.evaluate(() => document.activeElement === document.querySelector('#panel .qadam input'))).toBe(true);
  // bitta kamchilik birlikda yoziladi: zinasiz boʻsh binoda undan boshqa kamchilik yoʻq
  await page.evaluate(() => BINOKOR.qabul({ S: OQ.yasa({ x: [6000, 6000, 6000], y: [6000, 6000], qavat: 5 }), matnlar: ['Yangi loyiha'] }));
  await expect(page.locator('#ogohB')).toHaveText('1 issue');
  expect(await page.evaluate(() => [...TIL.yoqlar])).toEqual([]);
});

/* Fasad tizimi yozuvlari quyidagi umumiy sinovda chiqmaydi: tizim qoʻllangan, bir qismi oldinga chiqqan, bir qavati boshqa balandlikdagi
   bino. Faqat shu yozuvlar chiqadigan boʻlimlar ochiladi: hamma boʻlimni yurib chiqish CI da daqiqalab choʻziladi */
for (const til of ['en', 'ru']) test(`Fasad tizimi qoʻllangan binoda hamma yozuv tarjima qilingan: ${til}`, async ({ page }) => {
  await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, til);
  await yangi(page);
  await page.evaluate(() => { let S = BINOKOR.holat(); for (const op of [{ a: 'chiqiq', f: 'K', o: [1, 2], d: 1500 }, { a: 'balandlik', q: [3, 3], h: 3200 }]) S = BP.apply(S, op); BINOKOR.qabul({ S, matnlar: ['sinov'] }); });
  const fasad = async (tur: string) => { await page.click('.kor [data-v="3d"]'); await page.click('#bolimlar [data-v=fasad]'); await page.click(`#panel [data-amal=ich][data-v=${tur}]`); await page.locator('#panel .panja button').nth(1).click(); };
  const och = async (...L: string[]) => { for (const v of L) { await page.click(`#bolimlar [data-v=${v}]`); await page.waitForTimeout(120); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); } };
  await fasad('modul'); await och('deraza', 'balkon', 'bino', 'element');
  await page.click('#bolimlar [data-v=konstr]'); await page.click('#panel [data-amal=fasadTugun]'); for (const t of await page.locator('#oyna [data-amal=tugBet]').all()) await t.click(); await page.keyboard.press('Escape');
  await fasad('uslub'); await och('deraza', 'balkon', 'qoplama');
  expect(await page.evaluate(() => [...TIL.yoqlar].sort())).toEqual([]);
});

/* 24.12.2026: qismli fasad. Bino qismlarga boʻlinadi, har qismning oʻz karkasi bor (binokor/karkas.js) */
interface Qismli { uf: { qism: ({ t: string; qadam?: number } | null)[] } | null; qism: number[] }
const qismli = (page: Page): Promise<Qismli> => page.evaluate(() => { const S = BINOKOR.holat() as { uf?: Qismli['uf']; qism?: number[] }; return { uf: S.uf || null, qism: S.qism || [] }; });
const baland = (page: Page) => page.evaluate(() => { let S = BINOKOR.holat(); for (const op of [{ a: 'qavat', n: 15 }, { a: 'chekin', f: 'K', q: 5, d: 1900, ust: 'terrassa' }]) S = BP.apply(S, op); BINOKOR.qabul({ S, matnlar: ['sinov'] }); });

test('Qismli fasad: qidiruvdan ochiladi, bir bosishda uch qismga boʻlinadi, har qism tugmalar bilan sozlanadi', async ({ page }) => {
  await begona(page); const X = xatolar(page); await yangi(page); await baland(page);
  await page.click('#bosh [data-amal=katalog]'); await page.fill('#ktS', 'qismli fasad'); await page.locator('#panel button', { hasText: 'Qismli fasad' }).first().click();
  await page.locator('#panel .panja.bitta .plitka').click();
  await expect.poll(async () => (await qismli(page)).qism).toEqual([5, 10]);
  expect((await qismli(page)).uf!.qism.map(k => k!.t)).toEqual(['ramka', 'katak', 'bukla']);
  await expect(page.locator('#panel .qismlar button')).toHaveText([/10–15-qavat.*Buklangan karkas/, /5–9-qavat.*Chuqur katak/, /1–4-qavat.*Gʻisht ramka/]);

  const qator = (yozuv: string) => page.locator('#panel .qadam', { hasText: yozuv });
  await page.locator('#panel .qismlar button', { hasText: '5–9-qavat' }).click();
  await qator('Katak eni').locator('[data-amal=kop]').click(); await expect.poll(async () => (await qismli(page)).uf!.qism[1]!.qadam).toBe(3000);
  await qator('Boshlanadigan qavati').locator('[data-amal=kop]').click(); await expect.poll(async () => (await qismli(page)).qism).toEqual([6, 10]);
  await qator('Tugaydigan qavati').locator('input').fill('11'); await page.keyboard.press('Enter'); await expect.poll(async () => (await qismli(page)).qism).toEqual([6, 12]);
  await page.locator('#panel button', { hasText: 'Ikkiga boʻlish' }).click(); await expect(page.locator('#panel .qismlar button')).toHaveCount(4);
  await page.locator('#panel button', { hasText: 'Olib tashlash' }).click(); await expect(page.locator('#panel .qismlar button')).toHaveCount(3);
  await page.locator('#panel button', { hasText: 'Oddiy fasadga qaytish' }).click(); await expect.poll(async () => (await qismli(page)).uf).toBeNull();
  await expect(page.locator('#panel .panja.bitta .plitka')).toBeVisible();
  expect(X).toEqual([]);
});

test('Qismli fasadda binoning oʻzi bosilsa, shu qavat qaysi qismda boʻlsa, oʻsha qism ochiladi: balkon bosilsa ham', async ({ page }) => {
  await begona(page); await yangi(page); await baland(page);
  await page.click('#bolimlar [data-v=fasad]'); await page.click('#panel [data-amal=ich][data-v=uslub]'); await page.locator('#panel .panja.bitta .plitka').click();
  await expect(page.locator('#panel .qismlar button')).toHaveCount(3); await page.waitForTimeout(1500);
  const bosildi = new Set<string>();
  for (const y of [250, 315, 445, 510, 640]) for (const x of [600, 660]) {   // 575 da terrasa: u «Hajm»ni ochadi
    await page.mouse.click(x, y);
    const e = await page.evaluate(() => { const E = BINOKOR.ekran() as unknown as { bolim: string; sel: { q: number } | null }; return { bolim: E.bolim, q: E.sel && E.sel.q }; });
    if (!e.q) continue;
    expect(e.bolim).toBe('fasad');
    const matn = e.q >= 10 ? '10–15-qavat' : e.q >= 5 ? '5–9-qavat' : '1–4-qavat'; bosildi.add(matn);
    await expect(page.locator('#panel .qismlar [aria-pressed=true]')).toContainText(matn);
  }
  expect(bosildi.size).toBe(3);
});

for (const til of ['en', 'ru']) test(`Qismli fasadli binoda hamma yozuv tarjima qilingan: ${til}`, async ({ page }) => {
  await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, til);
  await yangi(page); await baland(page);
  await page.click('#bolimlar [data-v=fasad]'); await page.click('#panel [data-amal=ich][data-v=uslub]'); await page.locator('#panel .panja.bitta .plitka').click();
  await expect(page.locator('#panel .qismlar button')).toHaveCount(3);
  for (const i of [0, 1, 2]) { await page.click(`#panel [data-amal=qismTanla][data-v="${i}"]`); for (const t of await page.locator('#panel [data-amal=tanoch]').all()) await t.click(); }
  for (const v of ['tom', 'deraza', 'balkon', 'vitrina', 'eshik', 'bino', 'hajm', 'qoplama', 'element', 'qavat1', 'konstr']) await page.click(`#bolimlar [data-v=${v}]`);
  for (const t of ['fasad', 'reja', 'kesim', 'varaq']) { await page.click(`.kor [data-v="${t}"]`); await page.waitForTimeout(600); }
  expect(await page.evaluate(() => [...TIL.yoqlar].sort())).toEqual([]);
});

/* Sahifadagi hamma yozuv lugʻatdan oʻtadi: tarjimasi topilmagan boʻlak qolsa, TIL.yoqlar da turadi */
for (const til of ['en', 'ru']) test(`Hamma yozuv tarjima qilingan: ${til}`, async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(l => { localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, til);
  await yangi(page); expect(await page.evaluate(() => TIL.til)).toBe(til);
  const bos = async (s: string) => { for (const e of await page.locator(s).elementHandles()) await e.evaluate(x => (x as HTMLElement).click()).catch(() => null); };
  for (const v of ['3d', 'reja', 'kesim']) { await page.click(`.kor [data-v="${v}"]`); await page.waitForTimeout(300);
    const L = await page.locator('#bolimlar button').evaluateAll(B => B.map(b => [(b as HTMLElement).dataset.v, (b as HTMLElement).dataset.ich || '']));
    for (const [b, ich] of L) { if ((await bino(page)).tab !== v) await page.click(`.kor [data-v="${v}"]`); await page.locator(`#bolimlar [data-v="${b}"]${ich ? `[data-ich="${ich}"]` : ''}`).first().click(); await page.waitForTimeout(120); await bos('#panel [data-amal=tanoch]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); } }
  await page.click('.kor [data-v=varaq]'); await expect(page.locator('#varaqQogoz .kutish')).toHaveCount(0, { timeout: 90_000 });
  await page.click('.kor [data-v="3d"]'); await page.click('[data-amal=katalog]'); await page.waitForTimeout(200); await page.click('.loy'); await page.keyboard.press('Escape'); await page.click('.um-btn');
  expect(await page.evaluate(() => [...TIL.yoqlar].sort())).toEqual([]);
});
