import * as fs from 'node:fs';
import { test, expect } from './fx';
import { PROTO, NOM, holat, joyga, joylashuvXato, kut, kuzat, loyihaOch, menyudan, qaysiBino, renderQoy, siljish, t, taqOch, tezSoat } from './taq';

/* Mijozga taqdimot · 1-bosqich: loyihani koʻrsatish. Sinov nomi — qabul sharti: egasi «shu kerakmi» degan savolga shu nomlar
   boʻyicha javob beradi (CLAUDE.md §8). Tasdiqlangan namuna — «Taqdimot rejimi prototipi» (22.12.2026). */
const LABDA = 'faqat Labda: menyu, muharrir va til prototipda yoʻq';

test.describe('Mijozga taqdimot · koʻrinishlar', () => {
  test.beforeEach(() => { test.setTimeout(150_000); });

  test('«Taqdimot» menyusidagi «Mijozga koʻrsatish» loyihani toʻliq ekranda ochadi', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await loyihaOch(page); await page.locator('#presPop').click();
    await expect(page.getByRole('button', { name: /^Mijozga koʻrsatish/ })).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape'); await menyudan(page);
    expect(await t(page, 'taqdimot').boundingBox()).toEqual({ x: 0, y: 0, width: 1440, height: 900 });
    await expect(t(page, 'nom')).toHaveText(NOM); await expect(t(page, 'sarlavha')).not.toBeEmpty();
    // muharrir panellari ustidan chiqib turmaydi
    for (const [x, y] of [[6, 6], [1434, 6], [6, 894], [1434, 894], [720, 450]]) expect(await page.evaluate(([a, b]) => !!document.elementFromPoint(a, b)?.closest('[data-t="taqdimot"]'), [x, y]), `${x}, ${y}`).toBe(true);
  });

  test('Binosi yoʻq loyihada «Mijozga koʻrsatish» oʻchiq turadi va sababi yozilgan', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
    await page.locator('#presPop').click();
    await expect(t(page, 'mijozga')).toBeDisabled({ timeout: 5000 }); await expect(t(page, 'mijozga')).toContainText(/bino/i);
  });

  test('Esc va «Yopish» muharrirni avvalgi joyiga qaytaradi, loyihada hech narsa oʻzgarmaydi', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await loyihaOch(page); await page.click('[data-step=hajm]');
    const muharrir = () => page.evaluate(() => { const m = (window as any).__mr; return JSON.stringify([m.store.doc, m.store.canUndo, m.scene.getCamera(), document.querySelector('[data-step][aria-expanded="true"]')?.getAttribute('data-step')]); });
    const oldin = await muharrir();
    for (const yop of ['Escape', 'Yopish']) {
      await menyudan(page); await t(page, 'keyingi').click(); await kut(page);
      if (yop === 'Escape') await page.keyboard.press('Escape'); else await page.getByRole('button', { name: 'Yopish', exact: true }).click();
      await expect(t(page, 'taqdimot')).toHaveCount(0); expect(await muharrir(), yop).toBe(oldin);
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
    const E = JSON.parse(fs.readFileSync('tests/fixtures/etalon/etalon-yt.expected.json', 'utf8')); await tezSoat(page); await taqOch(page); await joyga(page, 'akso');
    const raqamlar = (await t(page, 'raqam').innerText()).replace(/[\s\u00a0\u202f]+/g, ' ').match(/\d[\d ]*(,\d+)?/g)!.map(q => +q.replace(/ /g, '').replace(',', '.'));
    for (const k of ['siteHa', 'apartments', 'population', 'yardGreen']) expect(raqamlar.some(q => Math.abs(q - E[k]) <= E[k] * 0.005), `${k} = ${E[k]}; ekranda: ${raqamlar.join('; ')}`).toBe(true);
  });

  test('Koʻrinishdan koʻrinishga uchganda kamera bino ichidan oʻtmaydi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const n = (await holat(page)).joylar.length, kesdi: string[] = [];
    for (let i = 1; i < n; i++) { await t(page, 'keyingi').click(); for (const h of (await kuzat(page, 9000, 50)).iz) { const b = qaysiBino(h.x, h.y, h.h); if (h.band && b) kesdi.push(`${i}-uchish: ${b}-bino`); } }
    expect([...new Set(kesdi)]).toEqual([]);
  });

  test('Koʻcha, kirish va hovli koʻrinishi odam boʻyidan: yerdan 1,6 m', async ({ page }) => {
    test.fail(!!PROTO, 'prototipda renderlar Labning hozirgi kamerasiga moslangan: koʻcha 5,5 m, hovli 7 m');
    await tezSoat(page); await taqOch(page);
    for (const id of ['kocha', 'kirish', 'hovli']) { await joyga(page, id); const { h } = await holat(page); expect(h, id).toBeGreaterThan(1.4); expect(h, id).toBeLessThan(1.8); }
  });

  test('Koʻrinishga tayyor render qoʻyiladi: server kerak emas, loyiha qayta ochilganda ham turadi', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await page.route(/archemistry\.uz/, r => r.abort()); await taqOch(page); await joyga(page, 'hovli'); expect((await holat(page)).render).toBe(false); await renderQoy(page);
    await joyga(page, 'kocha'); expect((await holat(page)).render, 'boshqa koʻrinishga tegilmaydi').toBe(false);
    await page.reload(); await page.waitForFunction(() => !!(window as any).__mr?.store); await menyudan(page); await joyga(page, 'hovli'); expect((await holat(page)).render, 'qayta ochilganda').toBe(true);
  });

  test('Render 3D model bilan ustma-ust tushadi: parda surilganda bino chetlari siljimaydi (2 pikselgacha)', async ({ page }) => {
    await taqOch(page);
    for (const id of ['qush', 'hovli', 'ichkari']) {
      await joyga(page, id); if (!PROTO) await renderQoy(page);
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
    test('Hamma tugma ekranda, ustma-ust emas, telefonda barmoqqa yetarli (40 px)', async ({ page }) => {
      test.fail(!!PROTO && !!tel, 'prototipda «Kunduzi» va «Oqshom» tugmalari telefonda 34–38 px');
      await tezSoat(page); await taqOch(page);
      for (const j of (await holat(page)).joylar) { await joyga(page, j.id); await page.clock.runFor(800); expect(await joylashuvXato(page), j.nom).toEqual([]); }
    });
  });

  test('Internetsiz va serversiz ochiladi, tashqariga soʻrov yubormaydi', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await loyihaOch(page); const tashqi: string[] = []; page.on('request', r => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) tashqi.push(u.host + u.pathname); });
    await menyudan(page); await t(page, 'keyingi').click(); await kut(page); expect(tashqi).toEqual([]);
  });

  test('Interfeys tanlangan tilda: inglizchada oʻzbekcha soʻz qolmaydi', async ({ page }) => {
    test.skip(!!PROTO, LABDA);
    await page.addInitScript(() => { localStorage.setItem('mr-lang', 'en'); localStorage.setItem('kps_lang', 'en'); });
    await loyihaOch(page); await menyudan(page); const { joylar } = await holat(page);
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
