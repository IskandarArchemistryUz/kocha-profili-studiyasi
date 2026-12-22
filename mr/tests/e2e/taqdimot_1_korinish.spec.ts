import * as fs from 'node:fs';
import { test, expect } from './fx';
import { NOM, atrofQoy, binolarEkranda, farq, holat, joyga, joylashuvXato, kut, kuzat, loyihaOch, menyudan, qaysiBino, qoshnida, renderQoy, siljish, t, taqOch, tezSoat } from './taq';

/* Mijozga taqdimot · 1-bosqich: loyihani koʻrsatish. Sinov nomi — qabul sharti: egasi «shu kerakmi» degan savolga shu nomlar
   boʻyicha javob beradi (CLAUDE.md §8). Tasdiqlangan namuna — «Taqdimot rejimi prototipi» (22.12.2026). */

test.describe('Mijozga taqdimot · koʻrinishlar', () => {
  test.beforeEach(() => { test.setTimeout(150_000); });

  test('«Taqdimot» menyusidagi «Mijozga koʻrsatish» loyihani toʻliq ekranda ochadi', async ({ page }) => {
    await loyihaOch(page); await page.locator('#presPop').click();
    await expect(page.getByRole('button', { name: /^Mijozga koʻrsatish/ })).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape'); await menyudan(page);
    expect(await t(page, 'taqdimot').boundingBox()).toEqual({ x: 0, y: 0, width: 1440, height: 900 });
    await expect(t(page, 'nom')).toHaveText(NOM); await expect(t(page, 'sarlavha')).not.toBeEmpty();
    // muharrir panellari ustidan chiqib turmaydi
    for (const [x, y] of [[6, 6], [1434, 6], [6, 894], [1434, 894], [720, 450]]) expect(await page.evaluate(([a, b]) => !!document.elementFromPoint(a, b)?.closest('[data-t="taqdimot"]'), [x, y]), `${x}, ${y}`).toBe(true);
  });

  test('Loyiha nomi egasi yozgandek turadi: Lab atamalari («kvartal» → «daha») unga tegmaydi', async ({ page }) => {
    await loyihaOch(page, 'Yunusobod kvartali, 2-navbat'); await menyudan(page);
    await expect(t(page, 'nom')).toHaveText('Yunusobod kvartali, 2-navbat');
  });

  test('Binosi yoʻq loyihada «Mijozga koʻrsatish» oʻchiq turadi va sababi yozilgan', async ({ page }) => {
    await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
    await page.addStyleTag({ content: '.menu-col .mi > span { display: none }' });   // tayyorlanayotgan umumiy koʻrinish menyudagi izohlarni yashiradi: sabab unda ham koʻrinishi kerak
    await page.locator('#presPop').click();
    await expect(t(page, 'mijozga')).toBeDisabled({ timeout: 5000 }); await expect(t(page, 'mijozga')).toContainText(/bino/i, { useInnerText: true });
  });

  test('Esc va «Yopish» muharrirni avvalgi joyiga qaytaradi, loyihada hech narsa oʻzgarmaydi', async ({ page }) => {
    await loyihaOch(page); await page.click('[data-step=hajm]');
    const muharrir = () => page.evaluate(() => { const m = (window as any).__mr; return JSON.stringify([m.store.doc, m.store.canUndo, m.scene.getCamera(), document.querySelector('[data-step][aria-expanded="true"]')?.getAttribute('data-step')]); });
    const oldin = await muharrir();
    for (const yop of ['Escape', 'Yopish']) {
      await menyudan(page); await t(page, 'keyingi').click(); await kut(page);
      if (yop === 'Escape') await page.keyboard.press('Escape'); else await page.getByRole('button', { name: 'Yopish', exact: true }).click();
      await expect(t(page, 'taqdimot')).toHaveCount(0); expect(await muharrir(), yop).toBe(oldin); await expect(page.locator('#presPop'), 'klaviatura shu tugmadan davom etadi').toBeFocused();
    }
  });

  test('Loyihaning oʻzidan 6–10 ta koʻrinish: har birining nomi va izohi bor, «Keyingi» 6 soniyagacha olib boradi (kesim va raqamlar 8)', async ({ page }) => {
    await tezSoat(page); await taqOch(page);
    const { joylar } = await holat(page), nomlar = new Set(joylar.map(j => j.nom));
    expect(joylar.length).toBeGreaterThanOrEqual(6); expect(joylar.length).toBeLessThanOrEqual(10); expect(nomlar.size).toBe(joylar.length);
    for (let i = 0; i < joylar.length; i++) {
      expect((await holat(page)).joy).toBe(joylar[i].id); await expect(t(page, 'sarlavha')).toHaveText(joylar[i].nom); await expect(t(page, joylar[i].id === 'akso' ? 'raqam' : 'izoh')).not.toBeEmpty();
      if (i === joylar.length - 1) break;
      // kesim va aksonometriyada kamera yetgach, bino kesiladi va kadr tekislanadi — shu bilan birga 8 s
      await t(page, 'keyingi').click(); const y = await kuzat(page, 10_000), chek = ['kesimp', 'akso'].includes(joylar[i + 1].id) ? 8 : 6;
      expect(y.vaqt / 1000, `${joylar[i].nom} → ${joylar[i + 1].nom}`).toBeLessThanOrEqual(chek);
    }
  });

  test('Loyiha raqamlari Labdagi hisob bilan bir xil: maydon, kvartiralar soni, aholi, hovli maysasi', async ({ page }) => {
    // tekshirilgan tayanch raqamlar (etalon.test.ts); ekranda minglik oraligʻi va oʻnlik vergul bilan yoziladi
    const E = JSON.parse(fs.readFileSync('tests/fixtures/etalon/etalon-yt.expected.json', 'utf8')); await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); await joyga(page, 'akso');
    const raqamlar = (await t(page, 'raqam').innerText()).replace(/[\s\u00a0\u202f]+/g, ' ').match(/\d[\d ]*(,\d+)?/g)!.map(q => +q.replace(/ /g, '').replace(',', '.'));
    for (const k of ['siteHa', 'apartments', 'population', 'yardGreen']) expect(raqamlar.some(q => Math.abs(q - E[k]) <= E[k] * 0.005), `${k} = ${E[k]}; ekranda: ${raqamlar.join('; ')}`).toBe(true);
  });

  test('Koʻrinishdan koʻrinishga uchganda kamera bino ichidan oʻtmaydi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const n = (await holat(page)).joylar.length, kesdi: string[] = [];
    for (let i = 1; i < n; i++) { await t(page, 'keyingi').click(); for (const h of (await kuzat(page, 9000, 50)).iz) { const b = qaysiBino(h.x, h.y, h.h); if (h.band && b) kesdi.push(`${i}-uchish: ${b}-bino`); } }
    expect([...new Set(kesdi)]).toEqual([]);
  });

  test('Atrofi yuklangan loyihada kamera qoʻshni binolar ichidan ham oʻtmaydi', async ({ page }) => {
    await tezSoat(page); await loyihaOch(page); await atrofQoy(page); await menyudan(page); const kesdi: string[] = [];
    for (const j of (await holat(page)).joylar.slice(1)) { await t(page, 'keyingi').click(); for (const h of (await kuzat(page, 9000, 50)).iz) if (qoshnida(h.x, h.y, h.h) || (h.band && qaysiBino(h.x, h.y, h.h))) kesdi.push(`${j.id} ga`); }
    expect([...new Set(kesdi)]).toEqual([]);
  });

  test('Koʻcha, kirish va hovli koʻrinishi odam boʻyidan: yerdan 1,6 m', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page);
    for (const id of ['kocha', 'kirish', 'hovli']) { await joyga(page, id); const { h } = await holat(page); expect(h, id).toBeGreaterThan(1.4); expect(h, id).toBeLessThan(1.8); }
  });

  test('Koʻrinishga tayyor render qoʻyiladi: server kerak emas, loyiha qayta ochilganda ham turadi; olib tashlansa, oʻrniga yana 3D model qaytadi', async ({ page }) => {
    await page.route(/archemistry\.uz/, r => r.abort()); await page.emulateMedia({ reducedMotion: 'reduce' }); await taqOch(page); await joyga(page, 'hovli'); expect((await holat(page)).render).toBe(false); await renderQoy(page);
    await joyga(page, 'kocha'); expect((await holat(page)).render, 'boshqa koʻrinishga tegilmaydi').toBe(false);
    await page.reload(); await page.waitForFunction(() => !!(window as any).__mr?.store); await menyudan(page); await joyga(page, 'hovli'); expect((await holat(page)).render, 'qayta ochilganda').toBe(true);
    await t(page, 'render').click(); await page.getByRole('button', { name: 'Renderni olib tashlash' }).click(); await expect.poll(async () => (await holat(page)).render, { message: 'olib tashlandi', timeout: 30_000 }).toBe(false); await expect(t(page, 'pardaQol')).toBeHidden();
    await page.keyboard.press('Escape'); await menyudan(page); await joyga(page, 'hovli'); expect((await holat(page)).render, 'olib tashlangani qayta ochilganda ham yoʻq').toBe(false);
  });

  test('Model toʻliq: loyiha ochilishi bilanoq bosilsa ham tomdagi zina va lift ustqurmalari bor', async ({ page }) => {
    // Lab ustqurmalarni fondagi hisob tugagach chizadi: sinovda shu hisob ushlab turiladi, keyin qoʻyib yuboriladi
    await page.addInitScript(() => { const w = window as any, asl = Worker.prototype.postMessage as any; w.__navbat = []; Worker.prototype.postMessage = function (this: Worker, ...a: any[]) { const ish = () => asl.apply(this, a); if (w.__navbat) w.__navbat.push(ish); else ish(); }; });
    await page.setViewportSize({ width: 1024, height: 498 }); await page.emulateMedia({ reducedMotion: 'reduce' });
    const kadr = async () => { await joyga(page, 'dron'); await page.waitForTimeout(700); return page.screenshot(); };
    await taqOch(page); const erta = await kadr(); await page.keyboard.press('Escape');
    await page.evaluate(() => { const w = window as any, n = w.__navbat; w.__navbat = null; for (const f of n) f(); }); await expect(page.locator('#kStat')).toBeVisible({ timeout: 60_000 });
    await menyudan(page); expect(await farq(page, erta, await kadr()), 'hisobdan oldingi va keyingi model farqi, kadr ulushi').toBeLessThan(0.001);
  });

  test('Render 3D model bilan ustma-ust tushadi: parda surilganda bino chetlari siljimaydi (2 pikselgacha)', async ({ page }) => {
    await taqOch(page);
    for (const id of ['qush', 'hovli', 'ichkari']) {
      await joyga(page, id); await renderQoy(page);
      // parda — slayder: Home faqat modelni, End faqat renderni koʻrsatadi
      const parda = t(page, 'pardaQol'), kadr = async (k: 'Home' | 'End') => { await parda.press(k); await page.waitForTimeout(700); return page.screenshot(); };
      const model = await kadr('Home'), { dx, dy, mos } = await siljish(page, model, await kadr('End')), nom = `${id}: ${dx}, ${dy} px, oʻxshashlik ${mos.toFixed(2)}`;
      expect(mos, nom).toBeGreaterThan(0.1); expect(Math.max(Math.abs(dx), Math.abs(dy)), nom).toBeLessThanOrEqual(2);
    }
  });

  test('Surib atrofga qaraladi, kamera joyidan qoʻzgʻalmaydi, «Kadrga qaytish» asl kadrga qaytaradi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); await joyga(page, 'hovli'); const a = await holat(page), q = (await t(page, 'tuval').boundingBox())!;
    for (let k = 0; k < 3; k++) { await page.mouse.move(q.x + q.width * 0.7, q.y + q.height * 0.4); await page.mouse.down(); await page.mouse.move(q.x + q.width * 0.2, q.y + q.height * 0.4, { steps: 8 }); await page.mouse.up(); }
    await kuzat(page, 1500); const b = await holat(page), burildi = Math.abs(((b.yaw - a.yaw + 540) % 360) - 180);
    expect(burildi).toBeGreaterThan(20); expect(Math.hypot(b.x - a.x, b.y - a.y, b.h - a.h)).toBeLessThan(0.5);
    await page.getByRole('button', { name: 'Kadrga qaytish' }).click(); await page.clock.runFor(1500); expect(Math.abs((await holat(page)).yaw - a.yaw)).toBeLessThan(1);
  });

  test('Rejadagi nuqta bosilsa, oʻsha koʻrinishga boradi', async ({ page }) => {
    await tezSoat(page); await taqOch(page);
    for (const id of ['hovli', 'kocha']) {
      const i = (await holat(page)).joylar.findIndex(j => j.id === id), nom = await t(page, 'yolak').locator('button').nth(i).getAttribute('aria-label');
      await t(page, 'reja').locator('svg g g circle').nth(await page.evaluate(k => (window as any).__taq.holat().joylar.slice(0, k).filter((j: { id: string }) => !['qush', 'akso'].includes(j.id)).length, i)).click();
      await kut(page); expect((await holat(page)).joy, nom ?? id).toBe(id);
    }
  });

  for (const [w, h, tel] of [[1440, 900, 0], [1024, 498, 0], [390, 844, 1], [844, 390, 1]] as const) test.describe(`${w} × ${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: !!tel, isMobile: !!tel });
    test('Hamma tugma ekranda, ustma-ust emas, telefonda barmoqqa yetarli (40 px); «Raqamlar»da butun loyiha koʻrinadi, jadval ostida qolmaydi', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page);   // uchishsiz: bu yerda faqat kadrning oʻzi tekshiriladi
      const chap = async (nom: string) => (await t(page, nom).boundingBox())!.x; expect(Math.abs(await chap('keyingi') - await chap('sarlavha')), 'birinchi koʻrinishda «orqaga» yoʻq, oʻrni ham boʻsh qolmaydi').toBeLessThan(2);
      for (const j of (await holat(page)).joylar) { await joyga(page, j.id); await page.clock.runFor(800); expect(await joylashuvXato(page), j.nom).toEqual([]); }
      const loyiha = async (qachon: string) => {
        await joyga(page, 'akso');
        const T = (await t(page, 'tuval').boundingBox())!, J = (await t(page, 'raqam').boundingBox())!, l = await binolarEkranda(page), q = l.filter(p => !!p) as [number, number][], xs = q.map(p => p[0]), ys = q.map(p => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
        expect(q.length, qachon).toBe(l.length); expect([x0 >= 0, x1 <= T.width, y0 >= 0, y1 <= T.height], `${qachon}: ${[x0, x1, y0, y1].map(Math.round)}, oyna ${T.width} × ${T.height}`).toEqual([true, true, true, true]);
        expect(q.filter(([x, y]) => x + T.x > J.x && x + T.x < J.x + J.width && y + T.y > J.y && y + T.y < J.y + J.height), `${qachon}: jadval ostida`).toEqual([]);
        expect(Math.max((x1 - x0) / T.width, (y1 - y0) / T.height), `${qachon}: kattaligi`).toBeGreaterThan(0.45);
        return [(x0 + x1) / 2, (y0 + y1) / 2];
      };
      const [x, y] = await loyiha('birinchi marta'); await joyga(page, 'qush'); const [x2, y2] = await loyiha('qaytib kelganda'); expect(Math.hypot(x2 - x, y2 - y)).toBeLessThan(1);
    });
  });

  test('Internetsiz va serversiz ochiladi, tashqariga soʻrov yubormaydi', async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort()); await loyihaOch(page);
    // Lab xarita va atrofni fonda yuklab turishi mumkin: faqat taqdimot kodi yuborgan soʻrovlar sanaladi
    const tarmoq = await page.context().newCDPSession(page), tashqi: string[] = []; await tarmoq.send('Network.enable'); await tarmoq.send('Debugger.enable'); await tarmoq.send('Debugger.setAsyncCallStackDepth', { maxDepth: 16 });
    tarmoq.on('Network.requestWillBeSent', e => { if (/^https?:\/\/(?!localhost|127\.0\.0\.1)/.test(e.request.url) && JSON.stringify(e.initiator).includes('/taqdimot')) tashqi.push(e.request.url); });
    await menyudan(page); await renderQoy(page); await t(page, 'keyingi').click(); await kut(page); expect((await holat(page)).joy).toBe('dron'); expect(tashqi).toEqual([]);
  });

  test('Interfeys tanlangan tilda: inglizchada oʻzbekcha soʻz qolmaydi', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('mr-lang', 'en'); localStorage.setItem('kps_lang', 'en'); });
    await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); const { joylar } = await holat(page);
    for (const j of joylar) {
      await joyga(page, j.id);
      const matn = await t(page, 'taqdimot').evaluate(e => { const q = e.cloneNode(true) as HTMLElement; q.querySelector('[data-t="nom"]')?.remove(); return [q.textContent, ...[...q.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label'))].join(' '); });
      expect(matn.match(/\S*ʻ\S*|\b(bino|hovli|qavat|xona|keyingi|kirish|yopish|yurish)\b/gi) ?? [], j.id).toEqual([]);
    }
  });

  test('Tizimda animatsiya oʻchirilgan boʻlsa, uchish oʻrniga kadr darhol almashadi', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page);
    await t(page, 'keyingi').click(); expect((await kuzat(page, 3000)).vaqt).toBeLessThan(1200);
  });
});
