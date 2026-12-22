import { test, expect } from './fx';
import { PROTO, NAMUNA, ekranda, holat, joylashuvXato, kir, koringan, kut, kuzat, qaysiBino, soatga, t, taqOch, tezSoat, type Namuna } from './taq';

/* Mijozga taqdimot · 2-bosqich: kvartira ichi. Raqamlar Labning oʻz hisobidan (tests/fixtures/taqdimot/etalon-yt.json):
   har seksiyadan bittadan kvartira — xona soni, maydoni, 22-mart quyoshi. Sinov nomi — qabul sharti (CLAUDE.md §8). */
const uyi = ({ bino, qavat, tartib }: Namuna) => ({ bino, qavat, tartib });

test.describe('Mijozga taqdimot · kvartira ichi', () => {
  test.beforeEach(() => { test.setTimeout(150_000); });

  test('Derazasi bosilgan kvartiraning aynan oʻzi ochiladi, «Tashqariga» avvalgi koʻrinishga qaytaradi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const joy = (await holat(page)).joy, bosildi = new Set<number>();
    for (const n of NAMUNA.kvartiralar) {
      if (bosildi.size === 4) break; if (!koringan(await holat(page), n)) continue; const p = await ekranda(page, n.oyna); if (!p) continue;
      await page.mouse.click(...p); await page.clock.runFor(200); await kut(page); expect((await holat(page)).uy, `${n.bino}-bino derazasi`).toEqual(uyi(n)); bosildi.add(n.bino);
      await t(page, 'keyingi').click(); await page.clock.runFor(200); await kut(page); expect((await holat(page)).joy).toBe(joy);
    }
    expect(bosildi.size, 'birinchi koʻrinishdan bosib boʻladigan kvartiralar').toBe(4);
  });

  test('Xona soni, maydoni, rejadagi xonalar va quyosh vaqti Labdagi hisob bilan bir xil (har seksiyada)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page); expect(NAMUNA.kvartiralar.length).toBeGreaterThan(30);
    for (const n of NAMUNA.kvartiralar) {
      await kir(page, n); const nom = `${n.bino}-bino, ${n.qavat}-qavat`; expect((await holat(page)).uy).toEqual(uyi(n));
      await expect(t(page, 'sarlavha')).toHaveText(`${n.xona} xonali kvartira`); const izoh = await t(page, 'izoh').innerText(); expect(izoh).toContain(nom);
      expect(Math.abs(parseFloat(/([\d,.]+) m²/.exec(izoh)![1].replace(',', '.')) - n.maydon), `${izoh}, Labda ${n.maydon} m²`).toBeLessThan(0.11);
      await expect(t(page, 'uyReja').getByRole('button'), nom).toHaveCount(n.xonalar);
      const q = (await t(page, 'uyRaqam').locator('div', { hasText: 'quyosh' }).locator('dd').innerText()).trim(), m = /(?:(\d+) soat)?\s*(?:(\d+) daqiqa)?/.exec(q)!, daqiqa = +(m[1] ?? 0) * 60 + +(m[2] ?? 0);
      expect(Math.abs(daqiqa - n.quyosh), `${nom}: ekranda «${q}», Labda ${n.quyosh} daqiqa`).toBeLessThanOrEqual(10);
    }
  });

  test('Ichki rejasi yoʻq kvartirada sababi yoziladi, koʻrinish joyida qoladi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const a = await holat(page);
    await kir(page, NAMUNA.ichkisiz[0]); await expect(t(page, 'xabar')).toBeVisible(); await expect(t(page, 'xabar')).toContainText('ichki rejasi yoʻq');
    const b = await holat(page); expect(b.uy).toBeNull(); expect(b.joy).toBe(a.joy);
  });

  test('Rejadagi xona bosilsa, kamera oʻsha xonaga oʻtadi va kvartiradan tashqariga chiqib ketmaydi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const n = NAMUNA.kvartiralar.find(q => q.xona === 3)!; await kir(page, n); await page.clock.runFor(4000);
    const x = t(page, 'uyReja').getByRole('button'), joylar = new Set<string>();
    for (let i = 0; i < n.xonalar; i++) {
      await x.nth(i).click(); await page.clock.runFor(200);
      for (let k = 0; k < 30; k++) { await page.clock.runFor(100); const h = await holat(page); expect(qaysiBino(h.x, h.y, h.h), `${i + 1}-xonaga oʻtayotganda`).toBe(n.bino); }
      const h = await holat(page); expect(h.uy).toEqual(uyi(n)); joylar.add(`${h.x.toFixed(0)},${h.y.toFixed(0)}`);
    }
    expect(joylar.size).toBeGreaterThanOrEqual(3);
  });

  test('Qavat almashtirilsa, kamera oʻsha qavatga koʻtariladi va quyosh vaqti qayta hisoblanadi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); const n = NAMUNA.kvartiralar.find(q => q.bino === 18)!; await kir(page, { ...n, qavat: 2 }); await page.clock.runFor(4000); const a = await holat(page);
    await t(page, 'qavatlar').getByRole('button', { name: '6-qavat' }).click(); await page.clock.runFor(4000); const b = await holat(page);
    expect(b.uy).toEqual({ ...uyi(n), qavat: 6 }); expect(b.h - a.h).toBeGreaterThan(12); expect(b.h - a.h).toBeLessThan(15); await expect(t(page, 'izoh')).toContainText('6-qavat');
  });

  test('Soat surilsa, poldagi quyosh dogʻi siljiydi', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await taqOch(page); const n = NAMUNA.kvartiralar.find(q => q.quyosh >= 300 && q.tomon > 90 && q.tomon < 270)!; await kir(page, n);
    const surat = async (soat: number) => { await soatga(page, soat); await page.waitForTimeout(1500); return (await page.screenshot({ clip: { x: 520, y: 90, width: 640, height: 700 } })).toString('base64'); };
    const farq = await page.evaluate(async ([a, b]) => {
      const px = async (s: string) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), g = c.getContext('2d')!; g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
      const [p, q] = [await px(a), await px(b)]; let k = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 36) k++; return k / (p.length / 4);
    }, [await surat(10), await surat(14)]);
    expect(farq, 'kadrning oʻzgargan qismi').toBeGreaterThan(0.02);
  });

  test('«Kvartira tanlash» xona soni boʻyicha ajratadi: soni Labdagi bilan teng, topilganiga bir bosishda kiriladi', async ({ page }) => {
    await tezSoat(page); await taqOch(page);
    for (const xona of [2, 3]) {
      await t(page, 'tanlash').click(); await kut(page); await t(page, 'tanla').getByRole('button', { name: `${xona} xona`, exact: true }).click();
      await expect(t(page, 'tanlaSoni')).toContainText(new RegExp(`(^|\\D)${NAMUNA.soni[xona]}(\\D|$)`));
      await t(page, 'tanlaKir').click(); await page.clock.runFor(200); await kut(page); expect((await holat(page)).uy).not.toBeNull(); await expect(t(page, 'sarlavha')).toHaveText(`${xona} xonali kvartira`);
      await t(page, 'keyingi').click(); await page.clock.runFor(200); await kut(page); await t(page, 'tanlash').click(); await kut(page); await t(page, 'tanla').getByRole('button', { name: `${xona} xona`, exact: true }).click(); await t(page, 'tanlash').click();
    }
  });

  for (const [w, h, tel] of [[1440, 900, 0], [1024, 498, 0], [390, 844, 1], [844, 390, 1]] as const) test.describe(`${w} × ${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: !!tel, isMobile: !!tel });
    test('Kvartirada hamma tugma ekranda, ustma-ust emas, telefonda barmoqqa yetarli (40 px)', async ({ page }) => {
      test.fail(!!PROTO && !!tel, 'prototipda qavat va fasl tugmalari telefonda 30–39 px');
      await page.emulateMedia({ reducedMotion: 'reduce' }); await tezSoat(page); await taqOch(page);
      for (const n of NAMUNA.kvartiralar.slice(0, 5)) { await kir(page, n); await kuzat(page, 1000); expect(await joylashuvXato(page), `${n.bino}-bino`).toEqual([]); }
    });
  });
});
