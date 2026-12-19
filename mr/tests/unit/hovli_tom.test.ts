/**
 * 08.12 (egasi, 3-band «tavsiya boʻyicha»; `claude/hovli-balansi-tom-tahlil-08-12.md`): hovli balansi — yer osti avtoturargohi ustidagi maysa
 * (86-band hisobiga kiradi, 92-band) va yer usti stilobat tomi (sukutda kirmaydi; `settings.stGreen` — TALQIN, «koʻrib chiqish»).
 * `tests/fixtures/hovli/stilobat-1q.json` — Labda yaratilgan daha (220 × 160 m, «Blok + burchak minorasi», stilobat 1 qavat), binolar joylashgan.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { migrate, type Project } from '../../src/core/doc';
import { derive } from '../../src/core/derive';
import { landscape, greenBalance, yardHard, SOIL_DEF } from '../../src/core/landscape';
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
import { area, type XY } from '../../src/core/geo';
import { pointIn } from '../../src/core/plan';
import { evaluateAll } from '../../src/norms/rules';
import { greenRows } from '../../src/core/sheet';
import { costQuantities, PRICE0 } from '../../src/core/cost';

const mu = (): Project => importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const soil = (d: Project, v: number): Project => ({ ...d, settings: { ...d.settings, soil: v } });
const st = (on = false): Project => { const d = migrate(JSON.parse(fs.readFileSync(new URL('../fixtures/hovli/stilobat-1q.json', import.meta.url), 'utf8'))); return on ? { ...d, settings: { ...d.settings, stGreen: true } } : d; };
const rule = (doc: Project, id: string) => evaluateAll(derive(doc), doc).find(r => r.id === id)!;
/** 11.12: rejadagi maydon — birlashma va yuza (yopiq halqalarga keltiriladi) */
const cR = (r: [number, number][]) => (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ? [...r, r[0]] : r);
const mm = (r: [number, number][]) => r.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000] as [number, number]);   // landscape kabi — polygon-clipping aniqlik xatolari
const P = (x: unknown) => ((x ?? []) as [number, number][][][]).filter(p => p[0]?.length >= 3).map(p => p.map(r => cR(mm(r)))) as MultiPolygon;
const U = (ms: MultiPolygon[]) => { const m = ms.filter(x => x.length); return m.length ? polygonClipping.union(m[0], ...m.slice(1)) : []; };
const mpA = (m: MultiPolygon) => m.reduce((t, p) => t + p.reduce((u, r, k) => u + (k ? -1 : 1) * area(r.slice(0, -1) as [number, number][]), 0), 0);

describe('hovli balansi: yer osti avtoturargohi va stilobat tomi', { timeout: 60_000 }, () => {
  it('yer osti avtoturargohi ustidagi maysa ajratiladi, hisob oʻzgarmaydi (92-band)', () => {
    const doc = mu(), g = greenBalance(doc, landscape(doc));
    expect(g.ugGreen).toBeGreaterThan(0.6 * g.yardGreen); expect(g.ugGreen).toBeLessThan(g.yardGreen);
    expect(g.share).toBeCloseTo(g.counted / g.base, 6); expect(g.stGreen).toBe(0); expect(g.stIn).toBe(false);
    expect(g.shareNoUg).toBeLessThan(g.share);
    const r = rule(doc, 'green-86');
    expect(r.status).toBe('pass');
    expect(r.note).toContain('Shundan yer osti avtoturargohi ustida'); expect(r.note).toContain('(> 7000)');
    expect(greenRows(doc).some(x => x.t.includes('yer osti avtoturargohi ustida'))).toBe(true);
  });
  it('yer usti stilobat tomi: sukutda kirmaydi, ulush alohida koʻrinadi', () => {
    const doc = st(), g = greenBalance(doc, landscape(doc));
    expect(g.stGreen).toBeGreaterThan(10000); expect(g.stIn).toBe(false);
    expect(g.share).toBeLessThan(0.3); expect(g.shareSt).toBeGreaterThan(0.3);
    const r = rule(doc, 'green-86');
    expect(r.status).toBe('fail'); expect(r.note).toContain('hisobga kirmadi'); expect(r.note).toContain('Ular bilan ulush');
    expect(greenRows(doc).find(x => x.t.startsWith('Stilobat tomi'))?.t).toContain('hisobga kirmaydi');
  });
  it('«Stilobat tomini hisobga olish» yoqilsa — kiradi, holat «koʻrib chiqish» (TALQIN)', () => {
    const off = st(), on = st(true), g0 = greenBalance(off, landscape(off)), g1 = greenBalance(on, landscape(on));
    expect(g1.stIn).toBe(true); expect(g1.share).toBeCloseTo(g0.shareSt, 6); expect(g1.counted - g0.counted).toBeCloseTo(g1.stGreen + g1.stPlay, 3);
    const r = rule(on, 'green-86');
    expect(r.value).toBeGreaterThan(30); expect(r.status).toBe('review'); expect(r.note).toContain('hisobga kiritildi'); expect(r.note).toContain('Usiz ulush');
    expect(greenRows(on).find(x => x.t.startsWith('Stilobat tomi'))?.t).toContain('hisobga kiritildi');
  });
  it('grunt qalinligi (H2): sukut 1,0 m — daraxtlar qoladi; 0,4 m — inshoot ustidan olinadi; 0,2 m — «mos emas»', () => {
    const m0 = mu(), d0 = derive(m0), r0 = rule(m0, 'tom-grunt');
    expect(d0.soil).toBe(SOIL_DEF); expect(d0.treesOff).toBe(0); expect(r0.status).toBe('pass'); expect(r0.note).toContain('Daraxtlar ekiladi');
    expect(d0.soilLoad).toBeCloseTo(d0.greenUg * 1.0 * 0.7, 3);
    const m1 = soil(m0, 0.4), d1 = derive(m1), r1 = rule(m1, 'tom-grunt');
    expect(d1.treesOff).toBeGreaterThan(50); expect(d1.yardTrees).toBe(d0.yardTrees - d1.treesOff);
    expect(r1.status).toBe('pass'); expect(r1.note).toContain('daraxt olib tashlandi');
    const r2 = rule(soil(m0, 0.2), 'tom-grunt');
    expect(r2.status).toBe('fail'); expect(r2.note).toContain('Maysa uchun ham grunt yetmaydi');
    const s1 = derive(soil(st(), 0.4));
    expect(s1.treesOff).toBeGreaterThan(50);
    const yt = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
    expect(rule(yt, 'tom-grunt').status).toBe('na');
    expect(migrate(soil(st(), 9)).settings.soil).toBeUndefined(); expect(migrate(soil(st(), 0.4)).settings.soil).toBe(0.4);
  });
  it('smeta (09.12): inshoot ustidagi drenaj va filtr — m², grunt — m² × qalinlik; inshoot yoʻq boʻlsa — band yoʻq', () => {
    const q = (doc: Project) => { const r = costQuantities(doc, derive(doc)); return (k: string) => r.find(x => x.k === k)?.q ?? 0; };
    const m0 = mu(), d0 = derive(m0), a = q(m0);
    expect(a('inshoot_drenaj')).toBeCloseTo(d0.greenUg + d0.greenSt, 3); expect(a('inshoot_drenaj')).toBeGreaterThan(10_000);
    expect(a('inshoot_grunt')).toBeCloseTo(a('inshoot_drenaj') * 1.0, 3);
    const b = q(soil(m0, 0.4));
    expect(b('inshoot_drenaj')).toBeCloseTo(a('inshoot_drenaj'), 3); expect(b('inshoot_grunt')).toBeCloseTo(a('inshoot_drenaj') * 0.4, 3);
    const s = derive(st()), c = q(st());
    expect(s.greenSt).toBeGreaterThan(0); expect(c('inshoot_drenaj')).toBeCloseTo(s.greenUg + s.greenSt, 3);
    // 09.12: stilobat tomidagi maysa smetadagi «maysa» bandida ham (avval tushib qolardi)
    const m0q = costQuantities(st(), { ...s, greenSt: 0 }).find(x => x.k === 'maysa')?.q ?? 0;
    expect(c('maysa') - m0q).toBeCloseTo(s.greenSt, 3);
    const yt = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
    expect(q(yt)('inshoot_drenaj')).toBe(0); expect(q(yt)('inshoot_grunt')).toBe(0);
  });
  it('smeta (09.12): hovli qoplamasi va yoʻlaklari, hovlidagi yongʻin yoʻlagi — alohida, takrorsiz; maktab/MTM uchastkasi kirmaydi', () => {
    const yt = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
    for (const doc of [mu(), yt]) {
      const d = derive(doc), ys = landscape(doc), r = costQuantities(doc, d), q = (k: string) => r.find(x => x.k === k)?.q ?? 0;
      const own = ys.filter(y => !y.social);
      // 11.12: rejadagi maydon, har m² bir marta — yongʻin yoʻlagi (ogʻizdagi davomi va aylanish maydonchasi bilan) va qolgan qoplama + yoʻlaklar
      const fire = own.reduce((t, y) => t + mpA(U([P(y.fire?.lane), P(y.fire?.turns)])), 0);
      const all = own.reduce((t, y) => t + mpA(U([P(y.paving), P(y.paths), P(y.fire?.lane), P(y.fire?.turns)])), 0);
      const old = own.reduce((t, y) => t + y.areas.paving + y.areas.paths, 0);
      expect(fire).toBeGreaterThan(500); expect(d.yardFire).toBeCloseTo(fire, 0);
      expect(d.yardPave + d.yardFire).toBeCloseTo(all, 0); expect(d.yardPave).toBeGreaterThan(5_000);
      expect(d.yardPave + d.yardFire).toBeCloseTo(old, 0);   // 11.12: qatlamlar qirqilgan — `areas` ham rejadagi maydon (avval davomi qoplama ustida ikki marta sanalardi)
      expect(d.yardPave).toBeCloseTo(own.reduce((t, y) => t + yardHard(y).pave, 0), 3);
      expect(q('hovli_qoplama')).toBeCloseTo(d.yardPave, 3); expect(q('hovli_yongin') + q('hovli_alleya')).toBeCloseTo(d.yardFire, 3); expect(q('hovli_alleya')).toBeCloseTo(d.yardAlley, 3);   // 19.12: alleya maysasi alohida bandda
      // qoplama, yoʻlak, maydoncha va maysa hovlidan katta emas (qatlamlar bir-birini takrorlamaydi)
      for (const y of own) expect(y.areas.paving + y.areas.paths + y.areas.play + y.areas.green).toBeLessThanOrEqual(y.areas.block + 1);
    }
    // 11.12: aylanish maydonchasi (boshi berk yongʻin yoʻlagi uchida) — yongʻin yoʻlagi hajmida; yoʻlak davomi va aylanish maydonchasi
    // maysa, qoplama va yoʻlaklardan qirqilgan, ustidagi daraxtlar olingan — bir joy bitta qatlamda (smeta, 86-band, reja)
    const sb = importJSON(fs.readFileSync(new URL('../fixtures/etalon/sintetik-4bino.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
    const ds = derive(sb), ls = landscape(sb).filter(y => !y.social), rs = costQuantities(sb, ds);
    expect(Math.abs(ds.yardFire - ls.reduce((t, y) => t + yardHard(y).fire, 0))).toBeLessThan(1);
    // 19.12: bitta boshi berk uch — past bino (H < 28 m) yonidagi yoʻlak oxirida bitta maydoncha (666-band, bitta uzun tomon); maydoncha smetaga kirishi qoʻlda qoʻyilgan 12 × 12 m da tekshiriladi
    const fy = ls.find(y => y.fire?.lane.length)!; expect((fy.fire!.turns ?? []).length).toBe(1);
    const tq: XY[] = [[-120, 60], [-108, 60], [-108, 72], [-120, 72]];
    expect(yardHard({ ...fy, fire: { ...fy.fire!, turns: [...fy.fire!.turns!, [tq]] } }).fire - yardHard(fy).fire).toBeCloseTo(144, 0);
    for (const doc of [sb, mu(), yt]) for (const y of landscape(doc)) {
      const F = U([P(y.fire?.lane), P(y.fire?.turns)]); if (!F.length) continue;
      for (const L of [P(y.green), P(y.paving), P(y.paths)]) if (L.length) expect(mpA(polygonClipping.intersection(U([L]), F))).toBeLessThan(0.5);
      expect(y.trees.filter(p => F.some(poly => pointIn(p, poly as XY[][]))).length).toBe(0);
      expect(Math.abs(y.areas.green - mpA(U([P(y.green)])))).toBeLessThan(0.5);
    }
    expect(rs.find(x => x.k === 'maysa')!.q).toBeGreaterThan(0);
    const sy = landscape(yt).filter(y => y.social);
    expect(sy.length).toBeGreaterThan(0);   // etalon-yt da maktab/MTM uchastkasi bor — u maktab narxida
  });
  it('smeta (10.12): maydoncha jihozlari — bolalar va sport maydonchasi maydoni boʻyicha; daraxt koʻchati narxli', () => {
    const doc = mu(), d = derive(doc), r = costQuantities(doc, d), q = (k: string) => r.find(x => x.k === k)?.q ?? 0;
    const own = landscape(doc).filter(y => !y.social).flatMap(y => y.play);
    const kids = own.filter(p => p.kind === 'bolalar').reduce((t, p) => t + p.area, 0), sport = own.filter(p => p.kind === 'sport').reduce((t, p) => t + p.area, 0);
    expect(kids).toBeGreaterThan(1_000); expect(sport).toBeGreaterThan(300);
    expect(d.playKids).toBeCloseTo(kids, 3); expect(d.playSport).toBeCloseTo(sport, 3);
    expect(q('jihoz_bolalar')).toBeCloseTo(kids, 3); expect(q('jihoz_sport')).toBeCloseTo(sport, 3);
    expect(d.playKids + d.playSport).toBeLessThanOrEqual(d.playGot + 1);
    const dar = PRICE0.find(x => x.k === 'daraxt')!; expect(dar.lo).toBeGreaterThan(0); expect(dar.hi).toBeGreaterThan(dar.lo!);
    expect(q('daraxt')).toBeGreaterThan(50);
  });
  it('migratsiya: stGreen faqat true', () => {
    const d = st();
    expect(migrate({ ...d, settings: { ...d.settings, stGreen: 'ha' as never } }).settings.stGreen).toBeUndefined();
    expect(migrate({ ...d, settings: { ...d.settings, stGreen: true } }).settings.stGreen).toBe(true);
  });
});
