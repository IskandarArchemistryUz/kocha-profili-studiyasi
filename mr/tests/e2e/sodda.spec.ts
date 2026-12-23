import { test, expect, type Page } from './fx';
import { fileURLToPath } from 'node:url';

/** 22.12 Sodda koʻrinish (public/sodda.js, sodda.css, harakat.js). Qabul mezonlari:
    1) tushuntirish yozuvlari yashirin, bitta «Izohlar» tugmasi hammasini qaytaradi va tanlov eslab qolinadi;
    2) qiymat, ogohlantirish va boshqaruv hech qachon yashirinmaydi, eski koʻrinishdagi har tugma joyida;
    3) uzun tugma nomi qisqa, toʻliq nomi ustida; 4) hamma tilda bir xil izohlar yashirinadi;
    5) uzun boʻlimlar yigʻiq va bosilganda ochiladi; 6) har belgi harakatlanadi, «harakatni kamaytirish»da — yoʻq;
    7) egasining noutbukida (1024 × 498) hech narsa chetidan chiqmaydi. */
const SAMPLE = fileURLToPath(new URL('../../../data/namuna-mahalla.archemistry.json', import.meta.url)), MAPLIBRE = fileURLToPath(new URL('../../node_modules/maplibre-gl/dist/maplibre-gl.js', import.meta.url));
/** fx.ts da izohlar va boʻlimlar sukut boʻyicha ochiq — bu yerda birinchi kirgan foydalanuvchi holati; ikkinchi ochilishda tanlov saqlanadi */
const yangi = (page: Page, til = 'uz') => page.addInitScript(l => { if (sessionStorage.getItem('sodda-test')) return; sessionStorage.setItem('sodda-test', '1'); localStorage.removeItem('lab-izoh'); localStorage.removeItem('lab-yigma'); localStorage.setItem('mr-lang', l); localStorage.setItem('kps_lang', l); }, til);
async function namuna(page: Page, til = 'uz'): Promise<void> {
  await yangi(page, til);
  await page.route('**/data/namuna-mahalla.archemistry.json', r => r.fulfill({ path: SAMPLE, contentType: 'application/json' }));
  await page.goto('./#/namuna'); await page.waitForURL(/#\/p\//); await expect(page.locator('.rb[data-step=uchastka]')).toBeVisible();
}
/** qadam tugmasi — chapdagi qatorda (.rb): panelning oʻzida ham data-step bor */
const qadam = async (page: Page, s: string) => { await page.click(`[data-step=${s}]`); await expect(page.locator(`.rb[data-step=${s}]`)).toHaveAttribute('aria-expanded', 'true'); await page.waitForTimeout(500); };
const YASHIRIN = () => [...document.querySelectorAll('.sd-iz')].filter(e => !e.parentElement!.closest('.sd-iz') && !e.closest('.sd-bor'));
/** yashirin izohlarning oʻzbekcha asli (sonlar olib tashlangan) */
const izohlar = (page: Page) => page.evaluate(`(${YASHIRIN})().map(e => SODDA.asl(e).replace(/\\d+(?:[ \\u00a0\\u202f]\\d{3})*(?:[.,]\\d+)?/g, '#')).filter(Boolean).sort()`) as Promise<string[]>;

const XIZMAT: [string, string, string][] = [
  ['Master reja', 'mr', './#/namuna'], ['Koʻchasoz', 'ks', './kochasoz.html?asosiy=1#/b'], ['Joyshunos', 'joy', './joyshunos.html'], ['Bogʻshunos', 'bg', './bogshunos.html'],
  ['Render', 'ren', './render.html'], ['Binokor', 'bin', './binokor.html'], ['Yershunos', 'ys', './yershunos/index.html'],
];
for (const [nom, kod, url] of XIZMAT)
  test(`Izohlar tugmasi · ${nom}: izohlar yashirin, bir bosishda qaytadi, eslab qolinadi`, async ({ page }) => {
    const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
    await yangi(page); await page.route('**/data/namuna-mahalla.archemistry.json', r => r.fulfill({ path: SAMPLE, contentType: 'application/json' }));
    if (kod === 'ys') await page.route(/unpkg\.com/, r => r.fulfill({ path: MAPLIBRE, contentType: 'text/javascript' }));   // xarita kutubxonasi saytda tashqi manzildan keladi
    const ich = async () => { await page.locator('.pw #pwNew, .bkp #bkpNew').or(page.locator('.sd-q:visible')).first().waitFor(); const n = page.locator('.pw #pwNew, .bkp #bkpNew'); if (await n.isVisible()) await n.click(); };   // «Loyihalar» sahifasidan xizmat ichiga
    await page.goto(url); await ich();
    await expect(page.locator('html')).toHaveAttribute('data-sd', kod); await expect(page.locator('html')).toHaveClass(/sodda/);
    const q = page.locator('.sd-q:visible'); await expect(q).toHaveCount(1); await expect(q).toHaveAttribute('aria-pressed', 'false'); await expect(q).toHaveAttribute('title', 'Izohlar');
    const kor = () => page.evaluate(`(${YASHIRIN})().filter(e => e.getClientRects().length).length`);
    expect(await kor()).toBe(0);
    // yashiringan joyda boshqaruv, ogohlantirish yoki xato yoʻq
    expect(await page.evaluate(() => document.querySelectorAll('.sd-iz :is(button,input,select,textarea,a[href]), .sd-iz.warn, .sd-iz.bad, .sd-iz.err, .sd-iz[role=alert], .sd-iz [role=alert]').length)).toBe(0);
    await q.click(); await expect(q).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('html')).toHaveClass(/izohli/);
    if (kod === 'ks') expect(await kor()).toBeGreaterThan(0);
    expect(await page.evaluate(() => localStorage.getItem('lab-izoh'))).toBe('1');
    await page.reload(); await ich(); await expect(page.locator('.sd-q:visible')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.sd-q:visible').click(); await expect(page.locator('html')).not.toHaveClass(/izohli/); expect(await kor()).toBe(0);
    expect(errs.filter(e => !/Failed to fetch|maplibregl|mapboxgl/.test(e))).toEqual([]);   // xarita kutubxonasi testda yuklanmaydi
  });

/** Boʻsh turgan qutida faqat «… tanlang» degan izoh boʻladi va u bilan birga quti ham yashirinadi; keyin shu qutiga tuman kartasi yoziladi */
test('Yershunos: izohlar yashirin boʻlsa ham mamlakat va tuman kartasi koʻrinadi', async ({ page }) => {
  await yangi(page); await page.route(/unpkg\.com/, r => r.fulfill({ path: MAPLIBRE, contentType: 'text/javascript' }));
  await page.goto('./yershunos/index.html');
  await expect(page.locator('#uzd .big')).toBeVisible({ timeout: 45_000 });
  await page.evaluate(() => (window as any).uzPick('Baxmal tumani', false));
  await expect(page.locator('#uzd')).toContainText('Baxmal'); await expect(page.locator('#uzd .big')).toBeVisible();
  // quti ichidagi yozuvga qarab yopiladi va ochiladi
  expect(await page.evaluate(async () => {
    const q = document.createElement('div'), o: boolean[] = [], izoh = '<div class="k">Xaritadan tuman yoki shaharni tanlang.</div>'; document.body.appendChild(q);
    for (const t of [izoh, '<b>Baxmal tumani</b><div class="big">+40 %</div>', izoh, izoh + '<div class="big">+40 %</div>']) { q.innerHTML = t; await new Promise(r => setTimeout(r, 0)); o.push(q.classList.contains('sd-iz')); }
    q.remove(); return o;
  })).toEqual([true, false, true, false]);
  // izoh oʻrniga natija yozilsa (faqat element, matnsiz) — oʻsha qatorning oʻzi ham ochiladi
  expect(await page.evaluate(async () => {
    const q = document.createElement('div'), o: boolean[] = [], izoh = 'Xaritadan tuman yoki shaharni tanlang.'; q.className = 't-small'; document.body.appendChild(q);
    for (const t of [izoh, '<b>1 234 m²</b>', izoh]) { q.innerHTML = t; await new Promise(r => setTimeout(r, 0)); o.push(q.classList.contains('sd-iz')); }
    q.remove(); return o;
  })).toEqual([true, false, true]);
});

/** Yershunosda `.k` — son yoki roʻyxatning nomi; uni izoh deb yashirsak, «1 088 km²» nimaligi bilinmay qoladi */
for (const til of ['uz', 'ru']) test(`Yershunos (${til}): izohlar yashirin boʻlsa ham har sonning nomi oʻz joyida`, async ({ page }) => {
  test.setTimeout(150_000);
  await yangi(page, til); await page.route(/unpkg\.com/, r => r.fulfill({ path: MAPLIBRE, contentType: 'text/javascript' }));
  await page.goto('./yershunos/index.html');
  await expect(page.locator('#uzd .big')).toBeVisible({ timeout: 45_000 }); await page.evaluate(() => (window as any).uzPick('Baxmal tumani', false));
  const nomsiz = () => page.evaluate(() => [...document.querySelectorAll('.k.sd-iz + :is(.val,.big,.lst,.uzx,.grad,.leg,table,div:not([class],#uzl))')].filter(e => e.getClientRects().length).map(e => `${e.previousElementSibling!.textContent} ⇒ ${e.textContent!.slice(0, 40)}`));
  const nomlar = () => page.evaluate(() => [...document.querySelectorAll('.k + :is(.val,.big,.lst,.uzx)')].filter(e => e.getClientRects().length && e.previousElementSibling!.getClientRects().length).length);
  expect(await nomsiz(), 'mamlakat').toEqual([]); expect(await nomlar()).toBeGreaterThan(6);
  for (const [v, sel, soni] of [['toshqin', '#hq', 4], ['jala', '#jq', 4], ['iqlim', '#it1', 3], ['keng', '#ka', 2], ['hudud', '#hdb .big', 1]] as [string, string, number][]) {
    await page.click(`#rejim button[data-v=${v}]`); await expect(page.locator(sel).first()).not.toHaveText('—', { timeout: 45_000 });
    expect(await nomsiz(), v).toEqual([]); expect(await nomlar(), v).toBeGreaterThanOrEqual(soni);
  }
  // xarita belgilari va tanlangan ssenariy nomi koʻrinadi, tushuntirish gapi esa yashirin qoladi
  const holat = (ota: string, i: number) => page.locator(`${ota} .k`).nth(i).evaluate(e => e.classList.contains('sd-iz'));
  expect([await holat('#tqp', 0), await holat('#tqp', 2), await holat('#jlp', 3), await holat('#kgp', 1)]).toEqual([false, true, false, false]);
  // matn rangi kunduzgi mavzuda ham fon bilan qoʻshilib ketmaydi
  expect(await page.evaluate(() => { document.body.classList.add('stil'); const b = document.createElement('b'); b.style.color = 'var(--txt)'; document.body.appendChild(b); const o = getComputedStyle(b).color === getComputedStyle(document.body).color; b.remove(); return o; })).toBe(true);
});

/** Boshqaruvning nomi uzun boʻlsa ham izoh emas: qatlam oynasida «Panalar roʻyxati: uylardan masofa tekshirilsin» tugmachasi nomsiz qolardi */
test('Master reja: tugmacha va maydonlarning nomi, «maʼlumoti yoʻq» degan yozuvlar izoh deb yashirilmaydi', async ({ page }) => {
  test.setTimeout(90_000);
  await yangi(page); await page.route(/^(?!http:\/\/127\.0\.0\.1)/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.setInputFiles('#file', fileURLToPath(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url)));
  await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
  const kochir = (o: [number, number]) => page.evaluate(p => { (window as any).__mr.store.dispatch({ type: 'moveProject', origin: p, carry: true }); }, o);
  await page.evaluate(() => { const m = (window as any).__mr; m.store.dispatch({ type: 'setSettings', patch: { normSet: 'UA' } }); });
  await kochir([30.2506, 50.5218]); await page.click('[data-step=uchastka]'); if (!(await page.locator('#demoBox').isVisible())) await page.click('#ctxMore > summary');
  await expect(page.locator('#demoBox')).toContainText('1000 kishidan'); await expect(page.locator('#demoBox .t-small', { hasText: '1000 kishidan' })).toBeVisible();
  await expect(page.locator('#hromModel')).toBeHidden();                                                                     // usul izohi yashirinligicha
  await expect.poll(() => page.locator('#ulOpen').evaluate(e => parseFloat(getComputedStyle(e).paddingLeft)).catch(() => NaN)).toBeGreaterThanOrEqual(8);   // ochiladigan qator ichidagi tugma: yozuvi chetiga tegmaydi (panel qayta chizilib tugma almashsa — qayta oʻqiladi: uzilgan elementda hisoblangan uslub boʻsh)
  await kochir([34.1024, 44.9521]); await expect(page.locator('#demoAbroad')).toBeVisible();                                  // «… maʼlumoti yoʻq» — holat
  await kochir([30.2506, 50.5218]);
  await page.click('#kMore'); if (!(await page.locator('.drawer #seisPga').isVisible())) await page.click('#regSet > summary');
  expect(await page.locator('.drawer #seisPga').evaluate((e: HTMLElement) => e.offsetWidth)).toBeGreaterThanOrEqual(90);      // «PGA, g» soni qirqilmaydi: maydon oʻramini toʻldiradi
  await page.keyboard.press('Escape'); await page.click('#layPop');
  const F = [[30.2506, 50.5228], [30.2546, 50.5202], [30.2446, 50.5191]].map((c, i) => ({ type: 'Feature', properties: { nomi: `Pana ${i}`, type: i % 2 ? 'Oddiy pana' : 'Metro bekati' }, geometry: { type: 'Point', coordinates: c } }));
  await page.setInputFiles('#ulFile', { name: 'panalar.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(JSON.stringify({ type: 'FeatureCollection', features: F })) });
  await expect(page.locator('#ulForm')).toBeVisible();
  for (const t of ['Panalar roʻyxati: uylardan masofa tekshirilsin', 'Toifa maydoni (rang va alohida yoqish)', 'Koordinata tizimi']) await expect(page.locator('#ulForm').getByText(t, { exact: true }).first(), t).toBeVisible();
  await expect(page.locator('#ulForm').getByText('pana, bekat, maktab kabi joylar')).toBeHidden();                            // tushuntirish yashirinligicha
});

/** Holat, natija, narx va huquqiy ogohlantirish — izoh emas (23.12: koddagi 453 yozuv shu qoidadan oʻtkazildi, 52 tasi notoʻgʻri yashiringan ekan) */
test('holat, natija va huquqiy ogohlantirish yashirilmaydi, tushuntirish yashirinligicha qoladi', async ({ page }) => {
  await yangi(page); await page.route(/^(?!http:\/\/127\.0\.0\.1)/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.setInputFiles('#file', fileURLToPath(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url)));
  await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
  const KOR = ['Loyiha oʻzgardi — natija eskirgan.', 'Loyiha oʻzgargan — qayta hisoblang.', 'Koʻchalar yoʻq. Uchastkani kesib oʻtadigan oʻqni chizing — kvartallar avtomatik hosil boʻladi.',
    'Derazalar insolyatsiyasi hali hisoblanmagan (22 mart, SanQvaN 0102-25).', 'Kirish nuqtasi qoʻyilmagan — qoidalar «koʻrib chiqish» holatida.', 'Bu qavatdagi barcha kvartiralar talabga mos.',
    'Jami: qazish 1 240 m³ · toʻkish 980 m³', 'GSHAP 1999 boʻyicha ≈ 7 ball · taxmin', 'Shundan stilobat tomida 340 m² (92-band)', '4 ga gacha bepul, keyin har 2 ga uchun +1 tanga',
    'Bu qismga uy, maktab, bogʻcha, park qoʻyilmaydi (SanQvaN 0103-25, 12-band). Ruxsat etilgan funksiyaga ajrating:',
    'Maʼlumot uchun: bu rasmiy koʻchirma emas. Uchastka chegarasi va maqsadi — kadastr hujjatlari va joyidagi oʻlchov bilan aniqlanadi.', 'Bu baholovchi xulosasi emas (OʻRQ-781, 29-modda: qiymatni baholovchi tashkilot belgilaydi).'];
  const YASH = ['Loyiha oʻzgarsa bu element oʻzi yangilanadi.', 'Amaldagi SanQvaN 0103-25 da talab yoʻq. Yoqilsa — bekor qilingan SanPiN 0350-17, 2.19 boʻyicha tekshiriladi.', 'Fon va uslub faqat koʻrinishga taʼsir qiladi — loyiha, hisob-kitob va meʼyorlar oʻzgarmaydi.',
    'Atrof belgilangan hudud ichida yuklanadi.', 'Chegaralar meʼyordan, meʼyor boʻlmasa — Lab qoidasidan; maʼlumoti yoʻq omil chiqmaydi.', 'Varaqlar loyihadan avtomatik tuziladi, istalgan vaqtda tahrirlash mumkin.',
    'Oshxona umumiy xonada (oshxona qatori), alohida oshxona yoʻq. Xona eni ≥ 3 m (ShNQ 2.08.01-24, 36-band), chuqurligi ≤ 6 m (SanQvaN 0102-25, 97-band); sigʻmasa — oddiy reja.'];
  await page.evaluate(M => { const q = document.createElement('div'); q.className = 'panel'; q.id = 'sinovQ'; document.querySelector('.app')!.append(q); for (const t of M) { const d = document.createElement('div'), s = document.createElement('span'); d.className = 'col'; s.className = 't-small'; s.textContent = t; d.append(s); q.append(d); } }, [...KOR, ...YASH]);
  const yashirin = () => page.evaluate(() => [...document.querySelectorAll('#sinovQ .t-small')].filter(e => e.closest('.sd-iz')).map(e => e.textContent));
  await expect.poll(yashirin, { timeout: 5000 }).toEqual(YASH);
});

/** Tanlangan tugma foni eskisidan yangisiga siljiydi. Fon rangini Element.animate bilan yashirish Chrome 156 da sahifani qulatardi (Yershunos, GitHub mashinasi, 23.12.2026) */
test('tanlov tugmasi: fon siljiydi, rang animatsiyasisiz; tez-tez bosilganda ham hech narsa qolib ketmaydi', async ({ page }) => {
  await yangi(page); await page.goto('./kochasoz.html?asosiy=1#/b'); await expect(page.locator('.ws')).toBeVisible();
  await page.evaluate(() => {
    const w = window as any, asl = Element.prototype.animate; w.__k = [];
    Element.prototype.animate = function (k: any, o: any) { w.__k.push([this.className, JSON.stringify(k)]); return asl.call(this, k, o); } as any;
    document.body.insertAdjacentHTML('beforeend', '<style>#sinov{left:300px;top:200px;z-index:99999;background:#fff}#sinov button{width:90px;height:32px;border:0;background:transparent;transition:background .2s}#sinov button.on{background:rgb(20,20,20);box-shadow:0 0 0 1px red}</style><div id="sinov" style="position:fixed"><button class="on">A</button><button>B</button><button>C</button></div>');
    const g = document.getElementById('sinov')!; g.addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b) [...g.children].forEach(x => x.classList.toggle('on', x === b)); });
  });
  const t = (i: number) => page.locator('#sinov button').nth(i), rang = (i: number) => t(i).evaluate(e => getComputedStyle(e).backgroundColor);
  const holat = () => page.evaluate(() => { const g = document.getElementById('sinov')!; return { sil: g.querySelectorAll('.hx-sil').length, fon: g.querySelectorAll('[data-hx-fon]').length, uslub: g.getAttribute('style'), ichi: [...g.children].map(e => e.getAttribute('style')).filter(Boolean).length }; });
  await t(1).click(); await expect.poll(async () => (await holat()).sil).toBe(1); expect(await rang(1)).toBe('rgba(0, 0, 0, 0)');   // oʻz foni siljiyotgan fon yetib kelguncha koʻrinmaydi
  await expect.poll(async () => (await holat()).sil, { timeout: 3000 }).toBe(0); expect(await rang(1)).toBe('rgb(20, 20, 20)');      // yetib keldi: rang darhol joyida
  for (const i of [2, 0, 1, 2, 0]) { await t(i).click(); await page.waitForTimeout(60); }
  await expect.poll(async () => JSON.stringify(await holat()), { timeout: 4000 }).toBe(JSON.stringify({ sil: 0, fon: 0, uslub: 'position: fixed;', ichi: 0 }));
  expect([await rang(0), await rang(1), await rang(2)]).toEqual(['rgb(20, 20, 20)', 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']);
  const k = await page.evaluate(() => (window as any).__k as [string, string][]); expect(k.some(([c]) => c === 'hx-sil')).toBe(true); expect(k.filter(([, f]) => /background|boxShadow/i.test(f))).toEqual([]);
});

test('Master reja: 13 qadamning hammasida eski koʻrinishdagi har boshqaruv joyida, ogohlantirishlar koʻrinadi', async ({ page }) => {
  test.setTimeout(150_000);
  await namuna(page);
  const qadamlar = await page.locator('.rb[data-step]').evaluateAll(a => [...new Set(a.map(e => (e as HTMLElement).dataset.step!))]); expect(qadamlar.length).toBeGreaterThanOrEqual(12);
  for (const s of qadamlar) {
    await qadam(page, s);
    const farq = await page.evaluate(() => {
      const R = document.documentElement, D = document;
      // yigʻiq boʻlimlar ochilgan holat: hech bir boshqaruv butunlay yoʻqolmasligi kerak
      D.querySelectorAll<HTMLElement>('.sd-yb[aria-expanded=false]').forEach(b => b.setAttribute('aria-expanded', 'true'));
      // faqat matnli yordam («Qanday ishlaydi») va yashirin izohning oʻz «Batafsil»i — boshqaruv emas, izoh: «Izohlar» bilan qaytadi
      const T = 'button,input,select,textarea,summary,a[href],[role=button]', yordam = (e: Element) => { if (e.matches('.clamp-more') && e.previousElementSibling?.matches('.sd-iz')) return true; const d = e.closest('details.how'); return !!d && !d.querySelector('button,input,select,textarea,a[href]'); };
      const kor = () => [...D.querySelectorAll(T)].filter(e => !e.closest('.sd-q,.sd-yb') && !yordam(e) && (e as HTMLElement).getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
      const yangisi = new Set(kor()), ogoh = [...D.querySelectorAll('.warn,.bad,.err,[role=alert],.toast')].filter(e => e.getClientRects().length).length;
      R.classList.remove('sodda'); const eski = kor(), ogohE = [...D.querySelectorAll('.warn,.bad,.err,[role=alert],.toast')].filter(e => e.getClientRects().length).length; R.classList.add('sodda');
      return { yoq: eski.filter(e => !yangisi.has(e)).map(e => `${e.tagName}.${e.className} ${(e.textContent ?? '').trim().slice(0, 40)}`), eski: eski.length, ogoh, ogohE };
    });
    expect(farq.eski, s).toBeGreaterThan(10); expect(farq.yoq, s).toEqual([]); expect(farq.ogoh, s).toBeGreaterThanOrEqual(farq.ogohE);
  }
});

test('Master reja · Iqtisodiyot va Meʼyorlar: boʻlimlar sarlavha va bitta raqam, bosilganda ochiladi, eslab qolinadi', async ({ page }) => {
  await namuna(page); await qadam(page, 'iqtisod');
  const yb = page.locator('.sd-yb:visible'); await expect.poll(() => yb.count()).toBeGreaterThanOrEqual(5);
  for (const b of await yb.all()) await expect(b).toHaveAttribute('aria-expanded', 'false');
  const c = page.locator('#costRes'), b = c.locator('> .sd-yb'); await expect(b.locator('> span')).toHaveText(/\d/);
  const ichi = () => c.evaluate(e => [...e.children].filter(x => !x.matches('.sd-yb') && x.getClientRects().length).length);
  expect(await ichi()).toBe(0); await b.click(); await expect(b).toHaveAttribute('aria-expanded', 'true'); expect(await ichi()).toBeGreaterThan(0);
  await page.reload(); await expect(page.locator('.rb[data-step=iqtisod]')).toBeVisible();
  if ((await page.locator('.rb[data-step=iqtisod]').getAttribute('aria-expanded')) !== 'true') await qadam(page, 'iqtisod');
  await expect(page.locator('#costRes > .sd-yb')).toHaveAttribute('aria-expanded', 'true');
});

test('Tugma nomlari qisqa, toʻliq nomi ustida; tilga mos', async ({ page }) => {
  await yangi(page); await page.goto('./');
  const b = page.locator('.home2 h1 ~ .row button, .home2 h1 ~ .row a').filter({ hasText: /^Namuna$/ }); await expect(b).toHaveCount(1); await expect(b).toHaveAttribute('title', 'Namuna loyihani ochish');
  await page.evaluate(() => { localStorage.setItem('mr-lang', 'ru'); localStorage.setItem('kps_lang', 'ru'); }); await page.reload();
  await expect(page.locator('.home2 h1 ~ .row').first()).toContainText('Пример'); await expect(page.locator('.home2 h1 ~ .row').first()).not.toContainText('Открыть пример');
});

test('10 til: har tilda oʻzbekchadagi bilan bir xil izohlar yashirinadi', async ({ page, context }) => {
  test.setTimeout(200_000);
  const natija: Record<string, string[]> = {};
  for (const til of ['uz', 'en', 'ru', 'kk', 'tr']) {
    const p = til === 'uz' ? page : await context.newPage(); await namuna(p, til); const a: string[] = [];
    for (const s of ['kocha', 'bino', 'iqtisod']) if (await p.locator(`.rb[data-step=${s}]`).count()) { await qadam(p, s); a.push(...(await izohlar(p)).map(x => `${s}: ${x}`)); }
    natija[til] = a; if (p !== page) await p.close();
  }
  expect(natija.uz!.length).toBeGreaterThan(3);
  for (const til of ['en', 'ru', 'kk', 'tr']) expect(natija[til], til).toEqual(natija.uz);
});

test('Har belgi oʻz harakatini oʻynaydi; «harakatni kamaytirish»da hech narsa qimirlamaydi', async ({ page }) => {
  await namuna(page); await qadam(page, 'uchastka');
  const jim = await page.evaluate(() => {
    const H = (window as any).HARAKAT, o: string[] = []; let n = 0;
    for (const b of document.querySelectorAll<HTMLElement>('button,summary,a.btn,[role=button]')) { if (!b.getClientRects().length) continue; for (const s of H.belgilar(b) as SVGElement[]) { n++; H.ijro(s); if (!s.getAnimations({ subtree: true }).length) o.push((b.id || b.className) + ' ' + (b.textContent ?? '').trim().slice(0, 30)); } }
    return { o, n };
  });
  expect(jim.n).toBeGreaterThan(20); expect(jim.o).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(1500);
  await page.locator('.sd-q:visible').hover(); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(60);
  expect(await page.locator('.sd-q:visible').evaluate(e => e.getAnimations({ subtree: true }).filter(a => !(a instanceof CSSTransition)).length)).toBe(0);
  await expect(page.locator('.hx-nur')).toBeHidden();
});

test('1024 × 498 (egasining noutbuki): sarlavha va panel chetidan hech narsa chiqmaydi, yozuv kesilmaydi', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 498 });
  const tekshir = () => page.evaluate(() => {
    const o: string[] = []; if (document.documentElement.scrollWidth > innerWidth + 1) o.push('sahifa gorizontal aylanadi');
    for (const b of document.querySelectorAll<HTMLElement>('header button, header a, .panel button, .panel summary')) {
      const r = b.getBoundingClientRect(); if (r.width < 3 || r.height < 3 || getComputedStyle(b).visibility === 'hidden' || b.closest('.svc,.eko-svc')) continue;
      const t = (b.innerText || b.title).trim().slice(0, 40); if (r.right > innerWidth + 1 || r.left < -1) o.push('chetda: ' + t);
      if (b.scrollWidth > b.clientWidth + 1 && getComputedStyle(b).overflowX !== 'visible' && getComputedStyle(b).textOverflow !== 'ellipsis') o.push('kesilgan: ' + t);
    }
    return o;
  });
  await namuna(page); for (const s of ['uchastka', 'hajm', 'iqtisod']) { await qadam(page, s); expect(await tekshir(), s).toEqual([]); }
  await page.goto('./kochasoz.html?asosiy=1#/b'); await expect(page.locator('.ws')).toBeVisible(); await page.waitForTimeout(800); expect(await tekshir(), 'Koʻchasoz').toEqual([]);
});

test('Koʻchasoz sarlavhasi: loyiha ochiq boʻlganda ham ish turlari xizmat nuqtalari va oʻng tugmalar ustiga tushmaydi', async ({ page }) => {
  await namuna(page); const id = page.url().match(/#\/p\/([\w-]+)/)![1];
  await page.goto(`./kochasoz.html?p=${id}#/b`); await expect(page.locator('#mrBack')).toBeVisible();
  const tablar = page.locator('#ks .mtabs .mtab:visible'); await expect(tablar.first()).toBeVisible(); const nechta = await tablar.count(); expect(nechta).toBeGreaterThan(2);
  for (const [w, h] of [[1440, 800], [1280, 720], [1024, 498]] as const) {
    await page.setViewportSize({ width: w, height: h });
    // sarlavha oʻlchami oʻzgargach joylashuv keyingi kadrda tuzatiladi
    await expect.poll(() => page.evaluate(() => {
      const r = (q: string) => document.querySelector(q)!.getBoundingClientRect(), t = r('#ks .mtabs'), n = r('#ks .eko .svc'), o = r('#ks .eko .sp~*');
      return [t.left >= n.right ? '' : 'nuqtalar ustida', t.right <= o.left ? '' : 'oʻng tugmalar ustida', document.documentElement.scrollWidth <= innerWidth ? '' : 'sahifa siljiydi'].filter(Boolean);
    }), { message: `${w} × ${h}` }).toEqual([]);
    await expect(tablar).toHaveCount(nechta);
  }
});

test('Xizmat nuqtalari: ustiga borilganda nomi tagida chiqadi, qator surilmaydi', async ({ page }) => {
  await yangi(page); await page.goto('./kochasoz.html?asosiy=1#/b'); await expect(page.locator('.ws')).toBeVisible();
  const a = page.locator('#ks .eko .svc a:not(.on)'), joy = () => a.evaluateAll(x => x.map(e => Math.round(e.getBoundingClientRect().left)));
  const oldin = await joy(); expect(oldin.length).toBeGreaterThan(3);
  await a.nth(1).hover(); await expect(a.nth(1)).toHaveAttribute('data-nm', /\p{L}{4,}/u);
  expect(await a.nth(1).evaluate(e => getComputedStyle(e, '::after').content.length)).toBeGreaterThan(4); expect(await joy()).toEqual(oldin);
});

test('Desktop boshlash ekrani — egasi tanlagan maket: unga chizma, «Izohlar» va qisqa nomlar qoʻyilmaydi', async ({ page }) => {
  await page.addInitScript(() => { (window as any).__ARCHEMISTRY_DESKTOP__ = { version: '0.1.0' }; });
  await yangi(page); await page.goto('./'); await expect(page.locator('#launcher h1')).toHaveText('Bugun nima qilasiz?'); await page.waitForTimeout(600);
  await expect(page.locator('#openFile')).toHaveText('Fayldan ochish'); await expect(page.locator('#launcher .dl-bar #projQ')).toBeVisible();
  expect(await page.locator('.sd-jonli, #launcher .sd-q, #launcher .sd-iz').count()).toBe(0);
});

/** tugma yozuvining oʻz fonidagi kontrasti (WCAG): fon — yozuvdan yuqoriga, toʻliq qoplovchi qatlamgacha */
const kontrast = (page: Page, sel: string) => page.locator(sel).first().evaluate((e: Element) => {
  const R = (s: string): number[] => { const m = s.match(/^(rgba?|color\(srgb)[ (]+([^)]*)\)/); if (!m) return [0, 0, 0, 0]; const a = m[2].split(/[ ,/]+/).filter(Boolean).map(Number), k = m[1] === 'color(srgb' ? 255 : 1; return [a[0] * k, a[1] * k, a[2] * k, a.length > 3 ? a[3] : 1]; };
  const qo = (c: number[], b: number[]) => [c[0] * c[3] + b[0] * (1 - c[3]), c[1] * c[3] + b[1] * (1 - c[3]), c[2] * c[3] + b[2] * (1 - c[3])];
  const L = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const qat: number[][] = []; for (let x: Element | null = e; x; x = x.parentElement) { const c = R(getComputedStyle(x).backgroundColor); if (c[3] > 0) { qat.push(c); if (c[3] > .999) break; } }
  let fon = [255, 255, 255]; for (const c of qat.reverse()) fon = qo(c, fon);
  const a = L(qo(R(getComputedStyle(e).color), fon)), b = L(fon); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
});
const OQILADI = 4.5;

test('tugma oʻz fonida koʻrinadi: tipologiya roʻyxati ochilganda «Almashtirish» (umumiy shaffof qoida uni yoʻqotmasin)', async ({ page }) => {
  await namuna(page); await qadam(page, 'hajm');
  await page.locator('#typoPick > summary').click(); await expect(page.locator('#typoPick')).toHaveAttribute('open', '');
  await expect.poll(() => kontrast(page, '#typoPick > summary .tp-ch'), { message: '«Almashtirish»' }).toBeGreaterThan(OQILADI);
});

test('tugma oʻz fonida koʻrinadi: bino tanlanganda tanlangan qavat raqami (qobiq.css ning oq tugma qoidasi uni oqqa oqlamasin)', async ({ page }) => {
  await namuna(page); await qadam(page, 'hajm');
  await page.evaluate(() => { const m = (window as any).__mr, b = m.store.doc.buildings.find((x: any) => x.floors >= 6) ?? m.store.doc.buildings[0]; m.sel = b.id; m.scene.select(b.id); m.renderAll(); });
  await page.click('[data-itab=qavat]'); await expect(page.locator('#iFloorList')).toBeVisible(); await page.click('#iFloorList [data-floor="5"]');
  await expect(page.locator('#iFloorList [data-floor="5"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => kontrast(page, '#iFloorList [data-floor="5"]'), { message: 'tanlangan qavat' }).toBeGreaterThan(OQILADI);
  await expect.poll(() => kontrast(page, '#iFloorList [data-floor]:not([aria-pressed=true])'), { message: 'tanlanmagan qavat' }).toBeGreaterThan(OQILADI);
});

test('Joyshunos Maslahatchisi: tanishuvdagi «Sinab koʻrish» va «Bekor qilish» tugmalari toʻq fonda koʻrinadi', async ({ page }) => {
  const API = 'https://api.test';
  await page.route(`${API}/**`, r => {
    const p = new URL(r.request().url()).pathname, cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (p === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 20, trialsLeft: 1, owner: false });
    if (p === '/agent/config') return json(200, { enabled: true, services: ['mr', 'joy'], scenarios: { 'joy.ask': { svc: 'joy', tier: 'short', coins: 1 } }, freePerWeek: 3, maxSteps: 10, freeLeft: 3 });
    return json(404, {});
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); }, API);
  await page.route(/fonts\.g|openfreemap|arcgis|overpass|kumi\.systems|nominatim|gibs|elevation-tiles|githubusercontent/, r => r.abort());
  await page.goto('./joyshunos.html?asosiy=1'); await expect(page.locator('#agTry')).toBeVisible();   // 23.12: Master rejada alohida Maslahatchi yoʻq, tanishuv faqat Joyshunosda
  await expect.poll(() => kontrast(page, '#agTry'), { message: '«Sinab koʻrish»' }).toBeGreaterThan(OQILADI);
  // Joyshunos va boshqa xizmatlardagi «Bekor qilish» baloni (main.ts: styleUndo) — xuddi shu belgilash
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div class="ag-undo" id="agUndo" role="status">Maslahatchi oʻzgartirdi<button type="button" class="btn btn-sm" id="agUndoBtn">Bekor qilish</button></div>'));
  await expect.poll(() => kontrast(page, '#agUndoBtn'), { message: '«Bekor qilish»' }).toBeGreaterThan(OQILADI);
});
