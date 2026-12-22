/* Qatlamlarga ajratilgan sxema — qabul sinovi (22.12.2026, CLAUDE.md §8). Egasi toʻrt variantdan ikkitasini tanladi: A «Ustma-ust» va
   B «Yonma-yon». Sinov nomi — shart. Loyiha: etalon-yt (40 bino, 3 koʻcha, uchastkadan tashqarida elektr liniyalari va kanallar). */
import { test, expect, type Locator, type Page } from './fx';
import { PROTO, LABDA, t, holat, kut, loyihaOch, menyudan, och, shaklga, oraliq, quti, ustmaUst, ochiqUlush, joylashuvXato, tugmaXato, rasmOl, type Shakl, type XY } from './qatlam';

const EKRAN = { kompyuter: [1440, 900], ThinkPad: [1024, 498], telefon: [390, 844], 'yotiq telefon': [844, 390] } as const;
const olcham = (page: Page, e: keyof typeof EKRAN) => page.setViewportSize({ width: EKRAN[e][0], height: EKRAN[e][1] });
/* Sinovlar harakatsiz yuradi (tez va barqaror); harakatning oʻz sinovi — «Harakat 1,5 soniyada tugaydi» */
test.use({ contextOptions: { reducedMotion: 'reduce' } });
const eni = (v: XY[]) => { const q = quti(v); return q[2] - q[0]; };

test.describe('Ochish va yopish', () => {
  test('«Taqdimot» menyusidagi «Qatlamlarga ajratish» butun oynada ochiladi; eski kalit va surgich yoʻq', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await loyihaOch(page); await page.locator('#presPop').click();
    await expect(t(page, 'qatlamlar')).toContainText('Qatlamlarga ajratish'); await expect(page.locator('#exOn, #exGap')).toHaveCount(0);
    await t(page, 'qatlamlar').click(); await kut(page);
    expect(await t(page, 'oyna').boundingBox()).toEqual({ x: 0, y: 0, width: 1440, height: 900 }); expect((await holat(page)).yoyilgan).toBe(true);
  });

  test('Esc yoki «Yopish» muharrirga qaytaradi: loyiha va sahna qanday boʻlsa, shundayligicha', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await loyihaOch(page); await page.click('[data-step=kocha]');
    const iz = () => page.evaluate(() => { const m = (window as any).__mr, e = (x: number, y: number) => m.scene.toScreen(x, y, 0); return JSON.stringify([m.store.doc, e(0, 0), e(100, 50), document.querySelector('[data-step][aria-expanded=true]')?.getAttribute('data-step')]); }), avval = await iz();
    for (const yop of [() => page.keyboard.press('Escape'), () => t(page, 'yop').click()]) {
      await menyudan(page); await expect(t(page, (await holat(page)).shakl)).toBeFocused();   // klaviatura: Tab oynaning ichidan boshlanadi, yopilgach «Taqdimot» ga qaytadi
      await shaklga(page, 'ustma'); await yop(); await expect(t(page, 'oyna')).toHaveCount(0); await expect(page.locator('#presPop')).toBeFocused(); await expect(page.locator('#mr-tip')).toHaveCount(0); expect(await iz()).toBe(avval);   // sichqoncha bilan ochilgan: yopilgach sahna ustida qora izoh ochilib qolmaydi
    }
  });

  test('Faqat uchastka chizilgan loyihada tugma bosilmaydi va nega ekani yozilgan', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await loyihaOch(page, 'etalon-mu', p => { p.buildings = []; p.streets = []; p.limits = []; }); await page.locator('#presPop').click();
    const q = t(page, 'qatlamlar'), rang = (l: Locator) => l.locator('b').evaluate(e => getComputedStyle(e).color); await expect(q).toBeDisabled(); await expect(q.getByText('Avval koʻcha yoki bino chizing')).toBeVisible();
    expect(await rang(q)).not.toBe(await rang(page.locator('#chOpen')));   // bosilmasligi koʻrinib turadi: nomi yonidagi qatorlardan xira
  });

  test('Keng oynada «Yonma-yon», tik telefonda «Ustma-ust» ochiladi; oxirgi tanlov eslab qolinadi', async ({ page }) => {
    await och(page); expect((await holat(page)).shakl).toBe('yonma');
    await t(page, 'yop').click(); await olcham(page, 'telefon'); await menyudan(page); expect((await holat(page)).shakl).toBe('ustma');
    await t(page, 'yop').click(); await olcham(page, 'kompyuter'); await menyudan(page); expect((await holat(page)).shakl).toBe('yonma');
    await shaklga(page, 'ustma'); await t(page, 'yop').click(); await menyudan(page); expect((await holat(page)).shakl).toBe('ustma');
  });
});

test.describe('Koʻrinish', () => {
  test('Toʻrt qatlam: mavjud holat, koʻchalar, hovlilar, binolar; raqamlari Lab hisobidan', async ({ page }) => {
    await och(page); const q = (await holat(page)).qatlamlar.map(x => [x.nom, ...x.sonlar.map(s => s.replaceAll('\u00a0', ' '))]);
    expect(q).toEqual([['Mavjud holat', 'Bogʻ 4,85 ga', 'Ekin maydoni 2,11 ga'], ['Koʻchalar', '3 ta koʻcha, 820 m', '157 daraxt'], ['Hovlilar', '13 ta maydoncha', '152 daraxt'], ['Binolar', '39 ta seksiya, 1 ta bogʻcha', '118 846 m²']]);
  });

  test('Yonma-yon: varaqlar bir xil kattalikda, qator turadi va bir-birini yopmaydi', async ({ page }) => {
    await och(page); await shaklga(page, 'yonma');
    for (const v of [0, 0.5, 1]) {
      await oraliq(page, v); const q = (await holat(page)).qatlamlar;
      q.forEach((x, i) => { expect(eni(x.varaq)).toBeCloseTo(eni(q[0].varaq), 0); for (const y of q.slice(i + 1)) expect(ustmaUst(x.varaq, y.varaq), `${x.nom} va ${y.nom}`).toBeLessThan(1); });
    }
  });

  test('Ustma-ust: varaqlar bir ustunda, har pastki qatlamning yarmidan koʻpi ochiq', async ({ page }) => {
    await och(page); await shaklga(page, 'ustma'); const q = (await holat(page)).qatlamlar;
    q.forEach((x, i) => {
      expect(quti(x.varaq)[0]).toBeCloseTo(quti(q[0].varaq)[0], 0); if (i) expect(quti(x.varaq)[1]).toBeLessThan(quti(q[i - 1].varaq)[1]);
      expect(ochiqUlush(x.varaq, q.slice(i + 1).map(y => y.varaq)), `${x.nom} ochiq ulushi`).toBeGreaterThan(0.5);
    });
  });

  for (const e of Object.keys(EKRAN) as (keyof typeof EKRAN)[]) test(`${e} (${EKRAN[e].join(' × ')}): chizma ekranga toʻliq sigʻadi va uni toʻldiradi, yozuvlar hech narsani bosmaydi`, async ({ page }) => {
    await olcham(page, e); await och(page);
    for (const s of ['yonma', 'ustma'] as Shakl[]) { await shaklga(page, s); for (const v of [0.5, 0, 1]) { await oraliq(page, v); expect(await joylashuvXato(page), `${s}, oraliq ${v}`).toEqual([]); } }
    expect(await tugmaXato(page)).toEqual([]);
  });

  test('Boshqa loyihalar: besh burchakli uchastka, 48 bino, 114 nuqtali uchastka', async ({ page }) => {
    test.skip(!!PROTO, LABDA); test.setTimeout(120_000);
    for (const [nom, q] of [['etalon-mu', ['kocha', 'hovli', 'bino']], ['etalon-olmaota', ['kocha', 'hovli', 'bino']], ['sintetik-4bino', ['mavjud', 'hovli', 'bino']]] as [string, string[]][]) {
      await och(page, nom); expect((await holat(page)).qatlamlar.map(x => x.id), nom).toEqual(q);
      for (const s of ['yonma', 'ustma'] as Shakl[]) { await shaklga(page, s); expect(await joylashuvXato(page), `${nom}, ${s}`).toEqual([]); }
    }
  });
});

test.describe('Boshqarish', () => {
  test('«Yigʻish» qatlamlarni bitta loyihaga qaytaradi, «Yoyish» yana ajratadi', async ({ page }) => {
    await och(page);
    for (const s of ['yonma', 'ustma'] as Shakl[]) {
      await shaklga(page, s); await t(page, 'yigish').click(); await kut(page); let h = await holat(page); expect(h.yoyilgan).toBe(false);
      for (const x of h.qatlamlar) x.varaq.forEach((p, i) => expect(Math.hypot(p[0] - h.qatlamlar[0].varaq[i][0], p[1] - h.qatlamlar[0].varaq[i][1])).toBeLessThan(2));
      await expect(t(page, 'oraliq')).toBeDisabled(); for (const y of await t(page, 'yozuv').all()) await expect(y).toBeHidden();
      await t(page, 'yigish').click(); await kut(page); h = await holat(page); expect([h.yoyilgan, h.shakl]).toEqual([true, s]);
    }
  });

  test('«Oraliq» varaqlarni uzoqlashtiradi va yaqinlashtiradi', async ({ page }) => {
    await och(page);
    for (const s of ['yonma', 'ustma'] as Shakl[]) {   // masofa varaq kattaligiga nisbatan: uzoqlashganda butun chizma kichrayadi
      await shaklga(page, s); const nisbat = async (v: number) => { await oraliq(page, v); const [a, b] = (await holat(page)).qatlamlar; return Math.hypot(b.varaq[0][0] - a.varaq[0][0], b.varaq[0][1] - a.varaq[0][1]) / eni(a.varaq); };
      const yaqin = await nisbat(0), orta = await nisbat(0.5), uzoq = await nisbat(1); expect(orta).toBeGreaterThan(yaqin * 1.05); expect(uzoq).toBeGreaterThan(orta * 1.05);
    }
  });

  test('Surib aylantiriladi, gʻildirak bilan kattalashadi, ikki marta bosilsa asl koʻrinish qaytadi', async ({ page }) => {
    await och(page); const a = await holat(page), s = (await t(page, 'sahna').boundingBox())!, x = s.x + s.width * 0.2, y = s.y + s.height * 0.85;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 160, y - 30, { steps: 6 }); await page.mouse.up(); await kut(page);
    const b = await holat(page); expect(Math.abs(b.az - a.az)).toBeGreaterThan(20); expect(b.el).not.toBe(a.el);
    await page.mouse.wheel(0, -400); await kut(page); expect((await holat(page)).kattalik).toBeGreaterThan(1.3);
    await page.mouse.dblclick(x, y); await kut(page); const c = await holat(page); expect([c.az, c.el, c.kattalik]).toEqual([a.az, a.el, 1]); expect(quti(c.qatlamlar[0].varaq)[0]).toBeCloseTo(quti(a.qatlamlar[0].varaq)[0], 0);
  });

  test('Sichqoncha ustiga kelgan qatlam ajralib turadi, qolganlari xiralashadi', async ({ page }) => {
    await och(page); const q = (await holat(page)).qatlamlar, [x0, y0, x1, y1] = quti(q[1].varaq), aniq = () => t(page, 'yozuv').evaluateAll(l => l.map(e => +getComputedStyle(e).opacity > 0.9));
    await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2); await expect.poll(aniq).toEqual([false, true, false, false]);
    await page.mouse.move(x0 + 4, y1 + 60); await expect.poll(aniq).toEqual([true, true, true, true]);
  });
});

test.describe('Telefonda', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('Ikki barmoq bilan kattalashadi; bosilgan qatlam ajralib turadi, yana bosilsa hammasi qaytadi; tugmalar barmoqqa mos', async ({ page }) => {
    await och(page); expect(await tugmaXato(page)).toEqual([]); const cdp = await page.context().newCDPSession(page), y = 420;
    const barmoq = (type: 'touchStart' | 'touchMove' | 'touchEnd', d: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195 - d, y, id: 1 }, { x: 195 + d, y, id: 2 }] });
    await barmoq('touchStart', 40); for (const d of [50, 60, 70, 80]) await barmoq('touchMove', d); await barmoq('touchEnd', 0); await kut(page); expect((await holat(page)).kattalik).toBeGreaterThan(1.6);
    await page.reload(); if (!PROTO) { await page.waitForFunction(() => !!(window as any).__mr?.store); await menyudan(page); } await kut(page);
    const [x0, y0, x1, y1] = quti((await holat(page)).qatlamlar[0].varaq), aniq = () => t(page, 'yozuv').evaluateAll(l => l.map(e => +getComputedStyle(e).opacity > 0.9)), bos = () => page.touchscreen.tap((x0 + x1) / 2, y0 + (y1 - y0) * 0.7);
    await bos(); await expect.poll(aniq).toEqual([true, false, false, false]); await bos(); await expect.poll(aniq).toEqual([true, true, true, true]);
  });
});

test.describe('Rasm, tun, til', () => {
  test('«Rasmni saqlash» — uzun tomoni 3 840 pikselli PNG: oq fon, yozuvlari bilan, tugmalarsiz', async ({ page }) => {
    await och(page); const s = (await t(page, 'sahna').boundingBox())!;
    for (const sh of ['yonma', 'ustma'] as Shakl[]) {
      await shaklga(page, sh); const r = await rasmOl(page); expect(r.nom).toMatch(/\.png$/); expect(Math.max(r.en, r.boy)).toBe(3840); expect(r.en / r.boy).toBeCloseTo(s.width / s.height, 2);
      expect(r.burchak).toEqual(Array(4).fill('255,255,255')); expect(r.yozuv).toHaveLength(4); for (const y of r.yozuv) expect(y).toBeGreaterThan(0.04);
      expect(await joylashuvXato(page)).toEqual([]);   // rasm olingach ekran avvalgi holatida
    }
  });

  test('Tungi koʻrinishda fon toʻq, yozuvlar oʻqiladi', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' }); if (!PROTO) await page.addInitScript(() => localStorage.setItem('mr-theme', 'dark')); await och(page);
    const c = await t(page, 'yozuv').first().evaluate(e => { const L = (s: string) => { const [r, g, b] = s.match(/[\d.]+/g)!.map(v => { const x = +v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, fon = L(getComputedStyle(document.querySelector('[data-t="oyna"]')!).backgroundColor), k = (q: Element) => (L(getComputedStyle(q).color) + 0.05) / (fon + 0.05); return { fon, nom: k(e.querySelector('b')!), son: k(e.querySelector('span')!) }; });
    expect(c.fon).toBeLessThan(0.05); expect(c.nom).toBeGreaterThan(7); expect(c.son).toBeGreaterThan(4.5);
  });

  test('Harakat 1,5 soniyada tugaydi, yoʻl-yoʻlakay chizma ekrandan chiqmaydi; harakat oʻchirilgan kompyuterda darhol almashadi', async ({ page }) => {
    // sahifa soati sinov qoʻlida va WebGL chizmaydi: harakat kompyuter tezligiga bogʻliq boʻlmay, qadam-baqadam tekshiriladi
    await page.addInitScript(() => { const g = WebGL2RenderingContext.prototype as any; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) g[n] = () => {}; });
    await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.clock.install(); if (PROTO) await page.goto(PROTO); else { await loyihaOch(page); await page.locator('#presPop').click(); await t(page, 'qatlamlar').click(); }
    const band = () => page.evaluate(() => (window as any).__qat?.holat().band ?? true), sahna = async () => { const s = (await t(page, 'sahna').boundingBox())!; return [s.x, s.y, s.x + s.width, s.y + s.height]; };
    for (let i = 0; i < 60 && await band(); i++) await page.clock.runFor(100); expect(await band()).toBe(false); const S = await sahna();
    for (const n of ['ustma', 'yigish', 'yigish', 'yonma', 'yigish', 'yonma']) {
      await t(page, n).click(); let ms = 0; do { await page.clock.runFor(100); ms += 100; for (const x of (await holat(page)).qatlamlar) if (x.koz > 0.5) { const q = quti(x.chizma); expect(Math.min(q[0] - S[0], q[1] - S[1], S[2] - q[2], S[3] - q[3]), `${n}, ${ms} ms, ${x.nom}`).toBeGreaterThan(-1); } } while (await band() && ms < 5000);
      expect(ms, n).toBeLessThanOrEqual(1500);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' }); await t(page, 'ustma').click(); await page.clock.runFor(50); expect(await band()).toBe(false); expect((await holat(page)).shakl).toBe('ustma');
  });

  test('Ingliz tilida ochilsa, oʻzbekcha soʻz qolmaydi', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await page.addInitScript(() => { localStorage.setItem('mr-lang', 'en'); localStorage.setItem('kps_lang', 'en'); }); await och(page);
    const matn = await t(page, 'oyna').evaluate(e => [e, ...e.querySelectorAll('*')].flatMap(x => [x.getAttribute('aria-label') ?? '', x.getAttribute('title') ?? '', ...[...x.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent ?? '')]).join(' '));
    expect(matn).not.toMatch(/ʻ|\bta\b|daraxt|maydon|holat|seksiya|yigʻ|oraliq|saqla|yopish|ustma|yonma/i); expect(matn).toMatch(/118[\s,.]846/);
  });

  test('Internetsiz ishlaydi: oyna tashqi manzilga murojaat qilmaydi', async ({ page }) => {
    const tash: string[] = []; page.on('request', r => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname) && !/^fonts\./.test(u.hostname)) tash.push(r.url()); });
    await och(page);
    if (PROTO) { await shaklga(page, 'ustma'); expect(tash).toEqual([]); return; }
    // Labda muharrir xaritasi ham soʻrov yuboradi, ularni ajratib boʻlmaydi — internet uzib koʻriladi: kodi yuklangan oyna qayta ochiladi, almashadi, rasm saqlaydi
    await t(page, 'yop').click(); await page.context().setOffline(true); await menyudan(page);
    for (const s of ['ustma', 'yonma'] as Shakl[]) { await shaklga(page, s); expect(await joylashuvXato(page)).toEqual([]); } expect((await rasmOl(page)).yozuv).toHaveLength(4);
  });
});
