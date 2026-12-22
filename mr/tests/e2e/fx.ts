/* Umumiy test asosi: sukut tili inglizcha boʻlgani uchun testlar oʻzbekcha matnlar bilan yozilgan —
   har kontekstda til tanlanmagan boʻlsa «uz» qoʻyiladi (test oʻzi boshqa til qoʻysa — oʻsha qoladi). */
import { test as base, expect, type Page, type BrowserContext } from '@playwright/test';

export const UZ_INIT = () => { try {
  if (!localStorage.getItem('mr-lang') && !localStorage.getItem('kps_lang')) { localStorage.setItem('mr-lang', 'uz'); localStorage.setItem('kps_lang', 'uz'); }
  // eksport testlari fayl tarkibini tekshiradi — sukut boʻyicha «egasi» (belgisiz); belgining oʻzi wm.spec.ts da
  // Esri kaliti testda olinmaydi (kalitsiz zaxira manzil; tarmoqqa chiqilmaydi)
  if (sessionStorage.getItem('kps_esri') == null) sessionStorage.setItem('kps_esri', '');
  // 11.11: 1-qadam yigʻiladigan boʻlimlari testlarda sukut boʻyicha oʻchiq (eski koʻrinish — hammasi ochiq); oʻz testi — akkordeon.spec.ts
  if (localStorage.getItem('mr-acc') == null) localStorage.setItem('mr-acc', '0');
  if (!sessionStorage.getItem('wm-test') && localStorage.getItem('kps_owner') == null) localStorage.setItem('kps_owner', '1');
  // 24.11: yuqori panel testlarda sukut boʻyicha qadalgan (eski koʻrinish); avtomatik yashirishning oʻz testi — joyshunos-yuqori-panel.spec.ts
  if (!sessionStorage.getItem('ah-test') && localStorage.getItem('top-pin') == null) localStorage.setItem('top-pin', '1');
  // 10.12: «Albom tarkibi» oynasi testlarda sukut boʻyicha oʻchiq — Varaqlar avvalgidek hamma sukut varaqlari bilan ochiladi; oynaning oʻz testi — varaq_tanlash.spec.ts
  if (!sessionStorage.getItem('alb-test') && localStorage.getItem('mr-albom-tanlash') == null) localStorage.setItem('mr-albom-tanlash', '0');
  // 16.12: Chizmadon sodda koʻrinishi — eski testlar eski koʻrinishda; sodda koʻrinishning oʻz testi — chizmadon_sodda.spec.ts
  if (!sessionStorage.getItem('chz-sodda-test') && localStorage.getItem('chz-ui') == null) localStorage.setItem('chz-ui', 'eski');
  // 17.12: akso varagʻi qisqa roʻyxati — eski testlar eski koʻrinishda; yangisining oʻz testi — akso_royxat.spec.ts
  if (!sessionStorage.getItem('akso-ui-test') && localStorage.getItem('sh-akso-ui') == null) localStorage.setItem('sh-akso-ui', 'eski');
  // 22.12: sodda koʻrinish (public/sodda.js) — testlarda izohlar va yigʻiq boʻlimlar sukut boʻyicha ochiq; yashirilishining oʻz testi — sodda.spec.ts
  if (!sessionStorage.getItem('sodda-test')) {
    if (localStorage.getItem('lab-izoh') == null) localStorage.setItem('lab-izoh', '1');
    if (localStorage.getItem('lab-yigma') == null) localStorage.setItem('lab-yigma', '{"costRes":1,"feasRes":1,"flowRes":1,"sensRes":1,"swotRes":1,"costSet":1,"reg-pass":1,"reg-na":1}');
  }
} catch { /* */ } };

/** Sarlavha menyularidagi boshqaruvlar → menyu tugmasi */
const MENU_HOST: Record<string, string> = { '#gxOpen': '#presPop', '#chOpen': '#presPop', '#themeBtn': '#prefPop', '#langSw': '#prefPop', '[aria-label="Tungi rejim"]': '#prefPop', '[aria-label="Yorugʻ rejim"]': '#prefPop' };

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(UZ_INIT);
    // 31.10: tashqi tarmoq (shriftlar, sunʼiy yoʻldosh plitkalari, OSM, relyef) testda oʻchiq — CI va mahalliy muhit bir xil:
    // CI da kech kelgan javoblar sahnani testning oʻrtasida qayta chizar edi (sahnadagi bosishlar beqaror boʻlardi).
    // Birinchi roʻyxatga olinadi — keyingi aniq (route) va sahifa (page.route) qoidalari undan ustun.
    await context.route(u => !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) && /^https?:$/.test(u.protocol), r => r.abort());
    // Overture binolari (oʻz serverimiz) testda soʻralmaydi — alohida test oʻz javobini beradi (page.route ustun)
    await context.route(/\/data\/overture\//, r => r.fulfill({ status: 404, body: '' }));
    // ERA5 shamol (oʻz serverimiz) — sukut: ulanmagan (503); alohida test oʻz javobini beradi
    await context.route(/\/data\/wind\?/, r => r.fulfill({ status: 503, json: { error: 'disabled' } }));
    await use(context);
  },
  // 27.10: 1-qadam («Joy va uchastka») yangi loyihada allaqachon ochiq — faol qadamni qayta bosish panelni yigʻadi.
  // Testlardagi page.click('[data-step=…]') — «shu qadamga oʻtish» maʼnosida: qadam ochiq boʻlsa bosilmaydi.
  page: async ({ page }, use) => {
    const orig = page.click.bind(page);
    page.click = (async (sel: string, opts?: Parameters<Page['click']>[1]) => {
      // 31.10 (A variant): Grafika va Chizmadon — «Taqdimot» menyusida, til va tema — «Sozlamalar» (⚙) da: menyu yopiq boʻlsa avval ochiladi
      const host = MENU_HOST[sel];
      // 14.11: avval menyu tugmasi (muharrir ochilgan) kutiladi — loyihalar sahifasida ham «Tungi rejim» tugmasi bor
      if (host && await page.locator(host).first().waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false) && !(await page.locator(sel).first().isVisible().catch(() => false))) await orig(host);
      if (/^\[data-step=[a-z]+\]$/.test(sel) && (await page.locator(sel).first().getAttribute('aria-expanded', { timeout: 5000 }).catch(() => null)) === 'true') return;
      // 27.10: ikkinchi darajali boshqaruvlar yigʻiq <details> ichida — foydalanuvchi kabi avval ochiladi
      await page.evaluate((q) => { try { const e = document.querySelector(q); if (!e || e.closest('summary')) return; let d = e.closest('details:not([open])'); while (d) { (d as HTMLDetailsElement).open = true; d = d.parentElement?.closest('details:not([open])') ?? null; } } catch { /* Playwright selektori */ } }, sel).catch(() => {});
      return orig(sel, opts);
    }) as Page['click'];
    // 04.11 (A): «Batafsil» ichidagi maydon — foydalanuvchi kabi avval yigʻiq boʻlim ochiladi
    const origFill = page.fill.bind(page);
    page.fill = (async (sel: string, v: string, opts?: Parameters<Page['fill']>[2]) => {
      await page.evaluate((q) => { try { const e = document.querySelector(q); let d = e?.closest('details:not([open])') ?? null; while (d) { (d as HTMLDetailsElement).open = true; d = d.parentElement?.closest('details:not([open])') ?? null; } } catch { /* */ } }, sel).catch(() => {});
      return origFill(sel, v, opts);
    }) as Page['fill'];
    await use(page);
  },
});
export { expect, type Page, type BrowserContext };

/** 22.12: Master reja «Nozik» uslubida ochiladi. «Yengil»ning oʻz tuzilishini (deraza teksturasi, hajmli toj va tana) tekshiradigan sinovlar uslubni oʻzi tanlaydi — sahifa ochilishidan oldin chaqiriladi */
export async function yengilda(page: Page): Promise<void> {
  await page.addInitScript(() => { try { if (!localStorage.getItem('mr-style')) { localStorage.setItem('mr-style', 'yengil'); localStorage.setItem('mr-style-v', '2'); } } catch { /* */ } });
}

/** Til menyusi (10 til): menyuni ochib, tilni tanlash. Ilovalarda — #langSw, eski sahifalar sarlavhasida — #kpsLang */
export async function pickLang(page: Page, l: string, root = '#langSw'): Promise<void> {
  const r = page.locator(root).first();
  // 08.12: xizmatlarda til — sarlavhadagi bitta tugma menyusida (ui/settings.ts userMenu, .um-btn)
  if (root === '#langSw' && !(await r.count()) && await page.locator('.um-btn').count()) {
    if (!(await page.locator('.um-pop').isVisible().catch(() => false))) await page.locator('.um-btn').first().click();
    await page.locator(`.um-pop [data-lang=${l}]`).click(); return;
  }
  if (root === '#langSw' && !(await r.isVisible().catch(() => false)) && await page.locator('#prefPop').count()) await page.locator('#prefPop').click();
  await r.locator('.lm-btn, .eko-lb, .kl-btn').first().click();
  // ilovalarda menyu body ga koʻchadi (.lm-pop), eski sahifalarda — sarlavha ichida
  const inRoot = r.locator(`[data-lang=${l}]`);
  if (await inRoot.count() && await inRoot.first().isVisible()) await inRoot.first().click();
  else await page.locator(`.lm-pop:not([hidden]) [data-lang=${l}]`).click();
}

/** Joyshunos 6B2 (28.10): qatlamlar toifa relsida — boshqa toifadagi qatlamni bosishdan oldin oʻsha toifa ochiladi */
export async function joyGroup(page: Page, id: string): Promise<void> {
  const g = await page.locator(`[data-layer=${id}]`).first().evaluate(e => { const s = e.closest('.joy-g') as HTMLElement | null; return s && s.hidden ? s.dataset.g ?? null : null; });
  if (g) await page.locator(`.joy-rail [data-g=${g}]`).click();
}
/** qatlam qatoridagi boshqaruvni bosish (.switch, .lt, .nm) */
export async function joyClick(page: Page, id: string, sel: string): Promise<void> { await joyGroup(page, id); await page.locator(`[data-layer=${id}] ${sel}`).click(); }
/** «Hisobot» menyusidagi band: PDF, SVG, Chizmadonga, Albom */
export async function joyRep(page: Page, id: 'repPdf' | 'repSvg' | 'repChz' | 'albOpen'): Promise<void> {
  if (!(await page.locator('#repMenu').isVisible())) await page.locator('#repBtn').click();
  await page.locator(`#${id}`).click();
}
/** oʻng paneldagi yorliq — boshqa yoqilgan qatlam kartasini ochish */
export async function joyTab(page: Page, id: string): Promise<void> { await page.locator(`.joy-tabs [data-tab=${id}]`).click(); }

/** 01.11 (beqaror testlar): «Qoʻyish» bilan toʻgʻri toʻrtburchak uchastka — panel qayta chizilib qiymat yoʻqolsa, qayta kiritiladi */
export async function rectSite(page: Page, w: number, hgt: number): Promise<void> {
  const siteW = () => page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), xs = (ed.store.doc.site?.rings[0] ?? []).map((p: number[]) => (p[0] - o[0]) * mx); return xs.length ? Math.round(Math.max(...xs) - Math.min(...xs)) : 0; });
  const ok = async () => Math.abs((await siteW()) - w) <= 2;
  for (let k = 0; k < 6 && !(await ok()); k++) {
    await page.fill('#rw', String(w)); await page.fill('#rh', String(hgt)); await page.waitForTimeout(150);
    if ((await page.inputValue('#rw')) !== String(w) || (await page.inputValue('#rh')) !== String(hgt)) continue;
    await page.click('#rectSite'); await page.waitForTimeout(300);
  }
  if (!(await ok())) throw new Error(`uchastka ${w} m boʻlmadi (${await siteW()})`);
}

/** 08.12: tema almashtirish — xizmatlarda sarlavhadagi bitta tugma menyusidan (Yorugʻ ↔ Tungi), boshqa joyda — #themeBtn */
export async function themeToggle(page: Page): Promise<void> {
  const um = page.locator('.um-btn').first();
  if (!(await um.count())) { await page.locator('#themeBtn').click(); return; }
  const dark = (await page.locator('html').getAttribute('data-theme')) === 'dark';
  if (!(await page.locator('.um-pop').isVisible().catch(() => false))) await um.click();
  await page.locator(`.um-pop [data-theme-k=${dark ? 'light' : 'dark'}]`).click();
  await page.keyboard.press('Escape');
}

/** 08.12: Master reja sahna sozlamalari (#liteSeg, #detOn, #paperOn) — Sozlamalar › Koʻrinish oynasida */
export async function sceneSettings(page: Page): Promise<void> {
  if (await page.locator('#settings #liteSeg').isVisible().catch(() => false)) return;
  if (await page.locator('.pop').count()) await page.mouse.click(5, 300);
  await page.locator('#prefPop').click(); await page.locator('#setOpen').click(); await page.locator('#setNav-korinish').click();
}
export async function closeSettings(page: Page): Promise<void> { if (await page.locator('#settings').count()) await page.locator('#setClose').click(); }

/** 22.12: Koʻchalar qadamida yorliq yoʻq — «Toʻr» tugmasi blokni ochadi va yopadi */
export async function tor(page: Page, ochiq = true): Promise<void> {
  const b = page.locator('[data-ktab=tor]'); await b.waitFor();
  if (((await b.getAttribute('aria-pressed')) === 'true') !== ochiq) await b.click();
}
/** 22.12: yangi koʻcha profili chizish boshlangach tanlanadi: roʻyxat ochiladi, id berilsa — tanlanadi va chizish davom etadi */
export async function chizProfil(page: Page, id?: string): Promise<void> {
  await page.locator('#drawStreet').click(); await page.locator('.panel .pf-q[data-ktab=prof]').click(); await page.locator('#profNarvon').waitFor();
  if (id) await page.locator(`[data-prof=${id}]`).click();
}
