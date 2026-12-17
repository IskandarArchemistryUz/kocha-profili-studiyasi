import { describe, it, expect } from 'vitest';
import { rejaSum, parcelAt, kdCounts, gpFeatures, kdFeatures, gpLegend, floorsCol, stratCol, zoneCol, GP_NONE, circleRel, clipCircle, inCircle } from '../../src/joyshunos/reja';
import type { GpZone } from '../../src/context/genplan';
import { KD_YAKKA, KD_NOTURAR, KD_ZAXIRA, type KdParcel } from '../../src/context/kadastr';
import type { LngLat } from '../../src/core/doc';

/** 17.12: Joyshunos «Reja» guruhi — nuqta xulosasi, xarita obyektlari, afsona. Raqamlar 17.12 dagi haqiqiy namunadan (Toshkent, Gulbozor) */
const C: LngLat = [69.2413, 41.3232];
const kx = 111_320 * Math.cos(C[1] * Math.PI / 180), ky = 111_132;
const at = (x: number, y: number): LngLat => [C[0] + x / kx, C[1] + y / ky];
const box = (x0: number, y0: number, x1: number, y1: number): LngLat[][][] => [[[at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]]];
const zone = (id: string, fn: string, polys: LngLat[][][], o: Partial<GpZone> = {}): GpZone => ({ id, color: '#FD8A04', fn, street: /Qizil/.test(fn), polys, ...o });
const Z = [
  zone('a', 'Aralash_foydalanish', box(-100, -100, 100, 60), { strategy: 'Konservatsiya', work: 'ML_Maxsus_Loyiha_Hududi', cover: 30, ha: 5.06 }),
  zone('q', 'Qizil_chiziqlar', box(-300, 130, 300, 170), { color: '#E60000', ha: 17.3 }),
  zone('m', 'Aholi_yashash_joyi', box(-300, -300, -110, 120), { color: '#FFB190', strategy: 'Rekonstruksiya', work: 'H1_Shakllangan_hududlar', floors: 2, cover: 60, far: 1, ha: 6.96 }),
];

describe('nuqta xulosasi', () => {
  it('zona, qizil chiziqqacha masofa, yangi qurilish uchun talqin', () => {
    const s = rejaSum(Z, C);
    expect(s.zone?.id).toBe('a'); expect(s.street).toBe(false);
    expect(s.redM).toBeGreaterThan(125); expect(s.redM).toBeLessThan(135);   // nuqtadan koridor chegarasigacha 130 m
    expect(s.fit).toBe('ok');   // Master reja talqini (gpsite.ts): Konservatsiya faqat «muhofaza» ish turi bilan «mos emas»; ML — zona boʻyicha
    expect(rejaSum([{ ...Z[0], work: 'M_ Muhofaza_qilish' }], C).fit).toBe('no');
    expect([s.nZones, s.nRed]).toEqual([2, 1]);
  });
  it('koridor ichida — zona yoʻq, «koʻcha», masofa 0; hech narsa yoʻq — null', () => {
    const s = rejaSum(Z, at(0, 150)); expect(s).toMatchObject({ zone: null, street: true, redM: 0, fit: 'street' });
    expect(rejaSum([], C)).toMatchObject({ zone: null, street: false, redM: null, fit: null, nZones: 0, nRed: 0 });
    expect(rejaSum(Z.slice(0, 1), at(500, 500))).toMatchObject({ zone: null, redM: null, fit: null });
  });
  it('mahalla zonasi — «mos» (aholi yashash, rekonstruksiya)', () => { expect(rejaSum(Z, at(-200, 0)).fit).toBe('ok'); });
});

describe('uchastkalar', () => {
  const P = (turi: string, polys: LngLat[][][]): KdParcel => ({ turi, maqsad: '', toifa: 'Aholi punktlarining yerlari', m2: 100, src: 'land', polys });
  const ps = [P(KD_YAKKA, box(-10, -10, 10, 10)), P(KD_YAKKA, box(20, 0, 40, 20)), P(KD_NOTURAR, box(-200, -200, -100, -100)), P(KD_ZAXIRA, box(300, 300, 320, 320))];
  it('nuqtadagi uchastka; soni turi boʻyicha (doimiy tartibda)', () => {
    expect(parcelAt(ps, C)).toBe(ps[0]); expect(parcelAt(ps, at(0, 50))).toBeNull();
    expect(kdCounts(ps)).toEqual({ n: 4, turar: 2, by: [[KD_YAKKA, 2], [KD_NOTURAR, 1], [KD_ZAXIRA, 1]] });
  });
  it('xarita obyektlari: rang uslub boʻyicha, tartib raqami, halqa yopiq', () => {
    const f = kdFeatures(ps, 'turi');
    expect(f[0].properties).toEqual({ i: 0, col: '#e9a23b', p: 'i' });
    expect(kdFeatures(ps, 'toifa')[0].properties.col).toBe('#E9A23B');
    const r = f[0].geometry.coordinates[0][0]; expect(r[0]).toEqual(r[r.length - 1]);
  });
});

describe('zonalar: uslub va afsona', () => {
  it('funksiya — manba rangi; strategiya va qavat — doimiy shkala; koridor — qizil', () => {
    const f = gpFeatures(Z, 'funksiya');
    expect(f.map(x => [x.properties.col, x.properties.red])).toEqual([['#FD8A04', false], ['#e60000', true], ['#FFB190', false]]);
    expect(zoneCol(Z[0], 'strategiya')).toBe(stratCol('Konservatsiya')); expect(stratCol('Rekonstruksiya')).not.toBe(stratCol('Konservatsiya'));
    expect(zoneCol(Z[0], 'qavat')).toBe(GP_NONE); expect(floorsCol(2)).not.toBe(floorsCol(9)); expect(floorsCol(40)).toBe(floorsCol(17));
  });
  it('funksiya afsonasi — hududdagi zonalar maydoni boʻyicha, koridorsiz', () => {
    expect(gpLegend(Z, 'funksiya')).toEqual([['#FFB190', 'Aholi yashash joyi'], ['#FD8A04', 'Aralash foydalanish']]);
    expect(gpLegend(Z, 'qavat').at(-1)).toEqual([GP_NONE, 'Belgilanmagan']);
  });
});

/** 17.12, egasi (C varianti): doira ichi rangli va doira chizigʻida kesilgan, tashqarisi — xira kontur; son — faqat doiraga tegadiganlar */
describe('doira: ichi, chegarasi, tashqarisi', () => {
  const area = (polys: LngLat[][][]): number => polys.reduce((t, poly) => t + poly.reduce((u, r, k) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += ((r[j][0] - C[0]) * kx) * ((r[i][1] - C[1]) * ky) - ((r[i][0] - C[0]) * kx) * ((r[j][1] - C[1]) * ky); return u + (k ? -1 : 1) * Math.abs(a / 2); }, 0), 0);
  const far = (polys: LngLat[][][]): number => Math.max(...polys.flat(2).map(([x, y]) => Math.hypot((x - C[0]) * kx, (y - C[1]) * ky)));
  it('ichida, kesib oʻtadi, tashqarida; doirani oʻrab turgan katta zona — kesib oʻtadi', () => {
    expect(circleRel(box(-10, -10, 10, 10), C, 300)).toBe('in');
    expect(circleRel(box(250, -20, 400, 20), C, 300)).toBe('cross');
    expect(circleRel(box(290, 290, 320, 320), C, 300)).toBe('out');   // burchak 410 m
    expect(circleRel(box(-280, 290, 280, 320), C, 300)).toBe('cross');  // uchlari tashqarida, qirrasi doiradan oʻtadi
    expect(circleRel(box(-2000, -2000, 2000, 2000), C, 300)).toBe('cross');
  });
  it('kesish: ichidagisi oʻzgarmaydi, tashqaridagi — boʻsh, chegaradagi — doira chizigʻigacha', () => {
    const inb = box(-10, -10, 10, 10); expect(clipCircle(inb, C, 300)).toBe(inb);
    expect(clipCircle(box(290, 290, 320, 320), C, 300)).toEqual([]);
    const half = clipCircle(box(0, -1000, 1000, 1000), C, 300);   // oʻng yarim doira
    expect(area(half) / (Math.PI * 300 * 300 / 2)).toBeCloseTo(1, 1);
    expect(far(half)).toBeLessThan(300.5);
    const all = clipCircle(box(-2000, -2000, 2000, 2000), C, 300); expect(area(all) / (Math.PI * 300 * 300)).toBeCloseTo(1, 1);
  });
  it('xarita: hamma obyektning xira konturi (p = o) va doiraga tegadiganlarning kesilgan rangli qismi (p = i, oʻsha tartib raqami)', () => {
    const f = gpFeatures(Z, 'funksiya', C, 150);   // «m» zonasi (−300…−110) doiraga tegadi, koridor (130…170) ham
    expect(f.filter(x => x.properties.p === 'o').map(x => x.properties.i)).toEqual([0, 1, 2]);
    const inner = f.filter(x => x.properties.p === 'i'); expect(inner.map(x => x.properties.i)).toEqual([0, 1, 2]);
    expect(far(inner[2].geometry.coordinates)).toBeLessThan(150.5);
    const g = gpFeatures(Z, 'funksiya', C, 120);   // «m» 110 m da — tegadi, koridor 130 m da — tegmaydi
    expect(g.filter(x => x.properties.p === 'i').map(x => x.properties.i)).toEqual([0, 2]);
    expect(kdFeatures([{ turi: KD_YAKKA, maqsad: '', toifa: '', m2: 1, src: 'land', polys: box(400, 400, 420, 420) }], 'turi', C, 300).map(x => x.properties.p)).toEqual(['o']);
  });
  it('son — faqat doiraga tegadiganlar', () => {
    expect([rejaSum(Z, C, 120).nZones, rejaSum(Z, C, 120).nRed]).toEqual([2, 0]);
    expect([rejaSum(Z, C, 100).nZones, rejaSum(Z, C, 100).nRed]).toEqual([1, 0]);
    expect([rejaSum(Z, C, 150).nZones, rejaSum(Z, C, 150).nRed]).toEqual([2, 1]);
    const P = (polys: LngLat[][][]): KdParcel => ({ turi: KD_YAKKA, maqsad: '', toifa: '', m2: 1, src: 'land', polys });
    const ps = [P(box(-10, -10, 10, 10)), P(box(280, -10, 320, 10)), P(box(400, 400, 420, 420))];
    expect(inCircle(ps, C, 300)).toEqual([ps[0], ps[1]]);
  });
});
