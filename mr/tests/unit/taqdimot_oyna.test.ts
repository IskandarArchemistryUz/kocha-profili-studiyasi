/** 22.12 («Mijozga taqdimot», 1-bosqich): oynaning hisoblari — harakat soati, qoʻyiladigan render oʻlchami, reja chegarasi, loyiha raqamlari */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { frame } from '../../src/core/geo';
import type { Project } from '../../src/core/doc';
import { joylar, raqamlar } from '../../src/taqdimot/joylar';
import { Harakat } from '../../src/taqdimot/harakat';
import { kadrga } from '../../src/taqdimot/rasm';
import { nuqtaTop, rejaModel, yozuvlar } from '../../src/taqdimot/reja';
import { aksoHol, joyHol, type Hol } from '../../src/taqdimot/parvoz';
import { AKSO_UZOQ, kadr, moslash, type Orin } from '../../src/taqdimot/sahna';

const och = (f: string): Project => importJSON(fs.readFileSync(`tests/fixtures/etalon/${f}.archemistry.json`, 'utf8'), () => f);

describe('Taqdimot harakatlari bitta soat ustida', () => {
  /** Qoʻlda yuritiladigan kadrlar: qadam(ms) — kutilayotgan kadrni chaqiradi */
  const sinov = () => { let t = 0, navbat: ((t: number) => void) | null = null, chizildi = 0; const h = new Harakat(() => { chizildi++; }, f => { navbat = f; return 1; }, () => { navbat = null; }); return { h, chizildi: () => chizildi, kutadi: () => !!navbat, qadam: (ms: number) => { t += ms; const f = navbat; navbat = null; f?.(t); } }; };

  it('oxirigacha boradi va tugagach kadr soʻramaydi', async () => {
    const s = sinov(), u: number[] = [], p = s.h.yur('yol', 1, v => u.push(v)); for (let i = 0; i < 6; i++) s.qadam(250);
    expect(await p).toBe(true); expect(u[0]).toBe(0); expect(u.at(-1)).toBe(1); expect(u).toEqual([...u].sort((a, b) => a - b)); expect(s.kutadi()).toBe(false); expect(s.h.bormi('yol')).toBe(false);
  });
  it('toʻxtatilgan harakat false qaytaradi, boshqa guruhga tegilmaydi', async () => {
    const s = sinov(); let b = 0; const p = s.h.yur('yol', 1, () => {}), q = s.h.yur('ush', 1, v => { b = v; }); s.qadam(16); s.h.toxta('yol');
    expect(await p).toBe(false); for (let i = 0; i < 6; i++) s.qadam(250); expect(await q).toBe(true); expect(b).toBe(1);
  });
  it('nol soniyalik harakat darhol oxirgi holatga oʻtadi (animatsiya oʻchirilgan tizim)', async () => {
    const s = sinov(); let b = 0; expect(await s.h.yur('yol', 0, v => { b = v; })).toBe(true); expect(b).toBe(1); expect(s.kutadi()).toBe(true); s.qadam(16); expect(s.chizildi()).toBe(1); expect(s.kutadi()).toBe(false);
  });
});

describe('Tayyor render 16:9 kadrga keltiriladi', () => {
  it('nisbati deyarli 16:9 boʻlsa kesilmaydi: AI modellari 1376 × 768 qaytaradi', () => {
    expect(kadrga(1920, 1080, 2560)).toMatchObject({ sx: 0, sy: 0, sw: 1920, sh: 1080, eni: 1920, boyi: 1080, kesildi: false });
    expect(kadrga(1376, 768, 2560)).toMatchObject({ sx: 0, sy: 0, sw: 1376, sh: 768, eni: 1376, boyi: 774, kesildi: false });
  });
  it('boshqa nisbat oʻrtasidan kesiladi va shu aytiladi', () => {
    expect(kadrga(1600, 1600, 2560)).toEqual({ sx: 0, sy: 350, sw: 1600, sh: 900, eni: 1600, boyi: 900, kesildi: true });
    expect(kadrga(3440, 1440, 2560)).toEqual({ sx: 440, sy: 0, sw: 2560, sh: 1440, eni: 2560, boyi: 1440, kesildi: true });
  });
  it('katta rasm kichraytiriladi, kichigi kattalashtirilmaydi', () => {
    expect(kadrga(7680, 4320, 2560)).toMatchObject({ sw: 7680, sh: 4320, eni: 2560, boyi: 1440 }); expect(kadrga(800, 450, 2560)).toMatchObject({ eni: 800, boyi: 450 });
  });
});

describe('Taqdimot rejasi', () => {
  it.each(['etalon-yt', 'etalon-mu', 'etalon-olmaota', 'sintetik-4bino'])('%s: hamma bino va koʻrinish nuqtasi reja ichida', f => {
    const d = och(f), m = rejaModel(d), L = frame(d.origin).toLocal;
    for (const b of d.buildings) for (const p of b.footprint.map(L)) { expect(p[0]).toBeGreaterThan(m.x0); expect(p[0]).toBeLessThan(m.x1); expect(p[1]).toBeGreaterThan(m.y0); expect(p[1]).toBeLessThan(m.y1); }
    for (const j of joylar(d)) { const [x, y] = nuqtaTop(m, j.p); expect(x > m.x0 && x < m.x1 && y > m.y0 && y < m.y1, j.id).toBe(true); }
    expect(m.binolar).toHaveLength(d.buildings.filter(b => b.floors > 0).length); expect(m.kochalar).toHaveLength(d.streets.length);
  });
  it('reja ichidagi nuqta oʻz joyida qoladi, tashqaridagisi chetga suriladi', () => {
    const m = rejaModel(och('etalon-yt')), c: [number, number, number] = [(m.x0 + m.x1) / 2, (m.y0 + m.y1) / 2, 0]; expect(nuqtaTop(m, c)).toEqual([c[0], c[1]]);
    const [x, y] = nuqtaTop(m, [m.x1 + 500, c[1], 0]); expect(x).toBeLessThan(m.x1); expect(y).toBeCloseTo(c[1], 6);
  });
});

describe('Kadrning ekrandagi oʻrni', () => {
  /** Surilish kadr boʻyiga nisbatan yoziladi: kamera qayerda turmasin, ekranda bir xil chiqadi */
  const orinli = (h: Hol, m: Orin) => ({ ...h, ...m, ox: m.ox * h.tv, oy: m.oy * h.tv });
  /** eni, boyi, pastki panellar ulushi (boʻyi), matn panelining oʻng cheti (eni): kompyuter, egasining noutbuki, yotiq va tik telefon */
  const EKRAN = [[1440, 900, 0.28, 0.29], [1024, 498, 0.38, 0.37], [844, 390, 0.4, 0.4], [390, 481, 0.2, 0]] as const, LOYIHA = ['etalon-yt', 'etalon-mu', 'etalon-olmaota', 'sintetik-4bino'];
  it.each(LOYIHA)('%s: kesimda yer chizigʻi pastki panellar ustida, kesilgan binolar tepasi ekranda', f => {
    const j = joylar(och(f)).find(x => x.id === 'kesimp'); if (!j) return; const { a, b, yer, tepa } = j.kesim!, x = b[0] - a[0], y = b[1] - a[1], D = Math.abs((j.p[0] - a[0]) * y - (j.p[1] - a[1]) * x) / Math.hypot(x, y);
    expect(tepa).toBeGreaterThan(yer + 5);
    for (const [eni, boyi, band] of EKRAN) {
      const m = moslash(j, eni, boyi, band), k = kadr(orinli(joyHol(j), m), eni, boyi), pastdan = (z: number): number => ((z - j.p[2]) / D - (k.cy - k.hh)) / (2 * k.hh);
      expect(m.zum).toBe(1); expect(m.oy).toBeLessThanOrEqual(0); expect(pastdan(tepa), `${eni} × ${boyi}: tepasi`).toBeLessThan(0.93);
      if (pastdan(tepa) < 0.885) expect(pastdan(yer), `${eni} × ${boyi}: yer chizigʻi`).toBeGreaterThanOrEqual(band - 1e-6);   // juda baland binoda tomi muhimroq
    }
  });
  it.each(LOYIHA)('%s: aksonometriyada hamma bino ekranda, raqamlar jadvali ostida qolmaydi', f => {
    // ekrandagi aksonometriya: kamera juda uzoqda (AKSO_UZOQ), yaqinida esa unga oʻtish boshlanadi
    const d = och(f), j = joylar(d).find(x => x.id === 'akso')!; for (const h of [joyHol(j), aksoHol(j, j.akso!.uz * AKSO_UZOQ)]) { const c = Math.cos(h.yaw), n = Math.sin(h.yaw), cp = Math.cos(h.pit), sp = Math.sin(h.pit), [X, Y, Z] = j.akso!.markaz, L = frame(d.origin).toLocal;
    for (const [eni, boyi, band, chap] of EKRAN) {
      const k = kadr(orinli(h, moslash(j, eni, boyi, band, chap)), eni, boyi), M = h.uz;
      for (const b of d.buildings.filter(q => q.floors > 0)) for (const p of b.footprint.map(L)) for (const z of [0, b.floors * 3]) {   // parallel proyeksiya: yarim kadr m da = tangens × masofa
        const x = p[0] - X, y = p[1] - Y, e = ((c * x + n * y) / M - k.cx) / k.hw; expect(e, `${eni} × ${boyi}: chap cheti`).toBeGreaterThan(-1 + 2 * chap); expect(e, `${eni} × ${boyi}: oʻng cheti`).toBeLessThan(1); expect(Math.abs((z - Z) * cp - (-n * x + c * y) * sp), `${eni} × ${boyi}: boʻyi`).toBeLessThan(k.hh * M);
      }
    } }
  });
  it('boshqa koʻrinishlarda kadr joyida qoladi', () => { for (const j of joylar(och('etalon-yt'))) if (!j.kesim && !j.akso) expect(moslash(j, 1024, 498, 0.4, 0.37)).toEqual({ ox: 0, oy: 0, zum: 1 }); });
});

describe('Kattalashgan rejadagi nomlar', () => {
  it.each(['etalon-yt', 'etalon-mu', 'etalon-olmaota', 'sintetik-4bino'])('%s: bir-biriga va nuqtalarga tegmaydi, rejadan chiqmaydi', f => {
    const d = och(f), m = rejaModel(d), k = (m.x1 - m.x0) / 350, J = joylar(d).filter(j => !j.akso && j.id !== 'qush'), p = J.map(j => nuqtaTop(m, j.p)), y = yozuvlar(m, p, J.map(j => j.qisqa)), q = y.flatMap(v => v ? [v] : []);
    expect(q.length).toBeGreaterThanOrEqual(Math.min(J.length, 5));
    const ustma = (a: { x0: number; x1: number; y0: number; y1: number }, b: typeof a): boolean => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0;
    q.forEach((a, i) => { q.forEach((b, n) => { if (n > i) expect(ustma(a, b)).toBe(false); }); expect(a.x0 >= m.x0 && a.x1 <= m.x1 && a.y0 >= m.y0 && a.y1 <= m.y1).toBe(true); for (const [x, z] of p) expect(ustma(a, { x0: x - 6 * k, x1: x + 6 * k, y0: z - 6 * k, y1: z + 6 * k })).toBe(false); });
  });
});

describe('Loyiha raqamlari', () => {
  // Labdagi hisob bilan mosligini qabul sinovi (tests/e2e/taqdimot_1_korinish) tekshiradi: bu yerda faqat yozilishi
  const D = { siteHa: 8.004, apartments: 1273, population: 2672.6, yardGreen: 18070.4, greenShareTotal: 0.3712, jobs: 625 };
  it('birligi bilan, yaxlitlab yoziladi', () => {
    expect(raqamlar(D).map(r => r.son.replace(/[^\d.%²]/g, ''))).toEqual(['8', '1273', '2673', '18070²', '37%', '625']);
    expect(raqamlar({ ...D, siteHa: 0.354 })[0].son).toMatch(/^0\.35 /);   // kichik uchastkada yuzdan birgacha
  });
  it('loyihada yoʻq narsa qatori chiqmaydi', () => {
    expect(raqamlar({ ...D, jobs: 0, yardGreen: 0 }).map(r => r.nom)).toEqual(raqamlar(D).map(r => r.nom).filter((_, i) => i !== 3 && i !== 5));
  });
});
