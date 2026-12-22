import { test, expect } from './fx';
import { PROTO, NAMUNA, ekranda, holat, joylashuvXato, joyga, kir, kut, kuzat, qaysiBino, t, taqOch, tezSoat, type Holat, type Namuna } from './taq';

/* Mijozga taqdimot · 3-bosqich: loyiha ichida yurish — koʻchadan kvartiragacha. Sinov nomi — qabul sharti (CLAUDE.md §8).
   Har seksiyadagi har kvartira uchun yoʻl (devor, eshik, vaqt) ekransiz tekshiriladi: tests/unit/taqdimot_yol.test.ts. */
const uyi = ({ bino, qavat, tartib }: Namuna) => ({ bino, qavat, tartib });
/** Ketma-ket takrorlar olib tashlangan */
const qisqa = <T,>(l: T[]): T[] => l.filter((v, i) => i === 0 || v !== l[i - 1]);
const boshla = async (page: Parameters<typeof holat>[0]) => { await t(page, 'yur').click(); await page.clock.runFor(200); await kut(page); expect((await holat(page)).qayer).toBe('tashqari'); };

test.describe('Mijozga taqdimot · yurish', () => {
  test.beforeEach(() => { test.setTimeout(180_000); });

  test('«Uyga yoʻl»: koʻchadan bino eshigi, lift yoki zina orqali kvartiragacha 40 soniyada, devordan oʻtmasdan', async ({ page }) => {
    await tezSoat(page); await taqOch(page);
    // past, oʻrta va yuqori qavatlar: 2-qavatga zinadan, balandiga liftda chiqiladi
    const l = [...NAMUNA.kvartiralar].sort((a, b) => a.qavat - b.qavat), tanlov = [l[0], l[l.length >> 1], l[l.length - 1]];
    for (const n of tanlov) {
      const nom = `${n.bino}-bino, ${n.qavat}-qavat`; await kir(page, n); await t(page, 'yur').click(); const { vaqt, iz } = await kuzat(page, 60_000);
      expect(iz.at(-1)!.uy, nom).toEqual(uyi(n)); expect(vaqt / 1000, nom).toBeLessThanOrEqual(40);
      // avval derazadan chiqib, tomlar ustidan koʻchaga uchib tushadi: yoʻlida boshqa bino yoʻq
      const yer = iz.findIndex(h => h.qayer === 'tashqari' && h.h < 3); expect(yer, nom).toBeGreaterThan(0);
      for (const h of iz.slice(0, yer)) expect([0, n.bino], `${nom}, koʻchaga tushishda`).toContain(qaysiBino(h.x, h.y, h.h));
      // keyin yayov: koʻcha, bino, kvartira; tashqarida hech bir bino ichida emas, ichkarida faqat oʻz binosida
      const koch = iz.slice(yer); expect(qisqa(koch.map(h => h.qayer)), nom).toEqual(['tashqari', 'bino', 'uy']);
      expect(qisqa(koch.map((h: Holat) => qaysiBino(h.x, h.y, 1))), nom).toEqual([0, n.bino]);
    }
  });

  test('Yurish odam boʻyidan: koʻcha va hovlida koʻz yerdan 1,6 m', async ({ page }) => {
    await tezSoat(page); await taqOch(page); await boshla(page); const h = (await holat(page)).h; expect(h).toBeGreaterThan(1.4); expect(h).toBeLessThan(2);
  });

  test('W, A, S, D va strelkalar yurgizadi; devor oldida toʻxtaydi, bino ichiga devordan kirib boʻlmaydi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); await boshla(page);
    const yur = async (k: string, ms: number) => { const iz: Holat[] = [await holat(page)]; await page.keyboard.down(k); for (let q = 0; q < ms; q += 100) { await page.clock.runFor(100); iz.push(await holat(page)); } await page.keyboard.up(k); await page.clock.runFor(600); return iz; };
    // yoʻnalish: oldinga, orqaga, chapga, oʻngga — qarashga nisbatan
    for (const [k, burchak] of [['w', 0], ['s', 180], ['d', 90], ['a', 270], ['ArrowUp', 0], ['ArrowDown', 180]] as const) {
      const a = await holat(page); await yur(k, 700); const b = await holat(page), dx = b.x - a.x, dy = b.y - a.y; expect(Math.hypot(dx, dy), `${k} bosildi`).toBeGreaterThan(0.4);
      const f = ((Math.atan2(dx, dy) * 180 / Math.PI - a.yaw - burchak + 900) % 360) - 180; expect(Math.abs(f), `${k} yoʻnalishi`).toBeLessThan(25);
    }
    // toʻrt tomonga uzoq yurish: tashqarida turgan odam hech qachon bino izi ichida emas
    for (const k of ['w', 'd', 's', 'a']) for (const h of await yur(k, 15_000)) if (h.qayer === 'tashqari') expect(qaysiBino(h.x, h.y, 1), `${k}: ${h.x.toFixed(1)}, ${h.y.toFixed(1)}`).toBe(0);
  });

  test('Yer bosilsa, odam oʻsha joyga yurib boradi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); await boshla(page); let bordi = 0;
    for (const [oldinga, yonga] of [[7, 0], [6, 2], [6, -2], [9, 0], [5, 1]]) {
      const h = await holat(page), a = h.yaw * Math.PI / 180, x = h.x + Math.sin(a) * oldinga + Math.cos(a) * yonga, y = h.y + Math.cos(a) * oldinga - Math.sin(a) * yonga;
      const p = qaysiBino(x, y, 1) ? null : await ekranda(page, [x, y, 0]); if (!p) continue;
      await page.mouse.click(...p); await page.clock.runFor(200); await kuzat(page, 15_000); const b = await holat(page); expect(Math.hypot(b.x - x, b.y - y), `${oldinga} m oldinga`).toBeLessThan(1.2); bordi++;
    }
    expect(bordi).toBeGreaterThanOrEqual(3);
  });

  test('Rejasi uzilgan kvartiraga ham yetib boradi: uzilgan joyda kadr xiralashadi, ekran qotib qolmaydi', async ({ page }) => {
    // 13-binodagi 1-kvartiraga Lab rejasida yoʻlakdan eshik yoʻq (yolak-topilmalar.md)
    await tezSoat(page); await taqOch(page); const u = { bino: 13, qavat: 4, tartib: 1 }; await kir(page, u); await t(page, 'yur').click();
    const { vaqt, iz } = await kuzat(page, 60_000); expect(iz.at(-1)!.uy).toEqual(u); expect(iz.some(h => h.qayer === 'bino')).toBe(true); expect(vaqt / 1000).toBeLessThanOrEqual(40);
  });

  test('Yoʻlda toʻxtatsa boʻladi, «Qaytish» avvalgi koʻrinishga olib chiqadi', async ({ page }) => {
    await tezSoat(page); await taqOch(page); await joyga(page, 'hovli'); await boshla(page); await t(page, 'keyingi').click(); await page.clock.runFor(5000);
    expect((await holat(page)).band).toBe(true); await t(page, 'keyingi').click(); await page.clock.runFor(1500); const a = await holat(page); expect(a.band).toBe(false);
    await page.clock.runFor(1500); const b = await holat(page); expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(0.05);
    await t(page, 'yurQayt').click(); await page.clock.runFor(200); await kut(page); expect((await holat(page)).joy).toBe('hovli');
  });

  for (const [w, h, tel] of [[1440, 900, 0], [1024, 498, 0], [390, 844, 1], [844, 390, 1]] as const) test.describe(`${w} × ${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: !!tel, isMobile: !!tel });
    test('Yurishda hamma tugma ekranda, ustma-ust emas, telefonda barmoqqa yetarli (40 px)', async ({ page }) => {
      test.fail(!!PROTO && !!tel, 'prototipda qavat tugmalari telefonda 30–39 px');
      await tezSoat(page); await taqOch(page); await boshla(page); await page.clock.runFor(800); expect(await joylashuvXato(page), 'koʻchada').toEqual([]);
      await t(page, 'keyingi').click(); for (let k = 0; k < 400 && (await holat(page)).qayer !== 'bino'; k++) await page.clock.runFor(100);
      await page.clock.runFor(1500); expect((await holat(page)).qayer).toBe('bino'); expect(await joylashuvXato(page), 'zalda').toEqual([]);
    });
  });

  test.describe('telefon', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    test('Telefonda barmoq bilan yer bosilsa, odam oʻsha joyga boradi', async ({ page }) => {
      await tezSoat(page); await taqOch(page); await boshla(page); const h = await holat(page), a = h.yaw * Math.PI / 180, m = [h.x + Math.sin(a) * 7, h.y + Math.cos(a) * 7, 0] as const, p = await ekranda(page, m);
      expect(p).not.toBeNull(); await page.touchscreen.tap(...p!); await page.clock.runFor(200); await kuzat(page, 15_000); const b = await holat(page); expect(Math.hypot(b.x - m[0], b.y - m[1])).toBeLessThan(1.2);
    });
  });
});
