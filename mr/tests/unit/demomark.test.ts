import { describe, it, expect } from 'vitest';
import { applyMarks, classify, compensation, COMP_DEFAULT, type DemoBuilding, type MarkArea } from '../../src/core/compensation';
import { newMrProject, migrate } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import type { XY } from '../../src/core/geo';

const rect = (w: number, l: number, x = 0, y = 0): XY[] => [[x, y], [x + l, y], [x + l, y + w], [x, y + w]];
/** xaritada qavati yozilmagan bino: ilova izi boʻyicha 5 qavat deb taxmin qilgan */
const bld = (id: number, w: number, l: number, x = 0, y = 0, extra: Partial<DemoBuilding> = {}): DemoBuilding =>
  ({ id, area: w * l, h: 15, kind: 'yes', guess: true, rings: [rect(w, l, x, y)], ...extra });
const P = { ...COMP_DEFAULT, priceFlat: 2000, priceHouse: 1000, priceNonres: 1500, movingPerHh: 300 };
const mahalla: MarkArea = { ring: rect(100, 100), turi: 'mahalla' };
const jadval = (list: DemoBuilding[]) => compensation(list, P).rows.map(r => [r.kind, r.n, r.households, Math.round(r.floorArea)]);

describe('Qoʻlda belgilangan hudud: mahalla (23.12, egasi)', () => {
  it('katta tom — bir qavatli hovli uylar: har ≈ 200 m² ga bir xonadon', () => {
    expect(jadval(applyMarks([bld(1, 30, 30, 10, 10)], [mahalla]))).toEqual([['hovli', 1, 5, 900]]);
  });
  it('40 m² dan kichik qurilma xonadon emas', () => {
    expect(jadval(applyMarks([bld(1, 5, 6, 10, 10, { h: 4 })], [mahalla]))).toEqual([['yordamchi', 1, 0, 30]]);
  });
  it('konturdan tashqaridagi bino oʻzgarmaydi', () => {
    const [b] = applyMarks([bld(1, 14, 80, 300, 300)], [mahalla]);
    expect(classify(b)).toBe('kvartira');
  });
  it('belgi kadastr va shakl taxminidan ustun', () => {
    expect(classify(applyMarks([bld(1, 14, 80, 0, 0, { kad: 'noturar' })], [mahalla])[0])).toBe('hovli');
    expect(classify(applyMarks([bld(1, 40, 90, 0, 0)], [mahalla])[0])).toBe('hovli');
  });
  it('mahallaga kirgan maktab noturarligicha qoladi', () => {
    expect(classify(applyMarks([bld(1, 20, 30, 0, 0, { kind: 'school' })], [mahalla])[0])).toBe('noturar');
  });
});

describe('Qoʻlda belgilangan hudud: koʻp qavatli va noturar', () => {
  const blok = (floors: number): MarkArea => ({ ring: rect(20, 50), turi: 'kop', floors });
  it('ichidagi bino aytilgan qavatda sanaladi', () => {
    expect(jadval(applyMarks([bld(1, 20, 50)], [blok(9)]))).toEqual([['kvartira', 1, 120, 9000]]);
  });
  it('ichida bino yoʻq (xaritada chizilmagan yangi blok) — konturning oʻzi bino boʻladi', () => {
    expect(jadval(applyMarks([], [blok(9)]))).toEqual([['kvartira', 1, 120, 9000]]);
  });
  it('konturning yarmidan kamini egallagan qurilma blok hisoblanmaydi: blok qoʻshiladi, qurilma oʻzgarmaydi', () => {
    expect(jadval(applyMarks([bld(1, 10, 10, 1, 1, { h: 3.2 })], [blok(9)]))).toEqual([['hovli', 1, 1, 100], ['kvartira', 1, 120, 9000]]);
  });
  it('noturar kontur ichida xonadon yoʻq', () => {
    const r = compensation(applyMarks([bld(1, 14, 80)], [{ ring: rect(100, 100), turi: 'noturar' }]), P);
    expect(r.households).toBe(0); expect(r.rows.map(x => x.kind)).toEqual(['noturar']);
  });
  it('har bino qaysi belgidan kelgani yoziladi (panel roʻyxati uchun)', () => {
    const out = applyMarks([bld(1, 10, 10, 300, 300), bld(2, 20, 50)], [mahalla, blok(9), { ring: rect(20, 20, 500, 500), turi: 'kop', floors: 5 }]);
    expect(out.map(x => x.markN)).toEqual([undefined, 1, 2]);
  });
  it('ustma-ust belgilarda oxirgisi ustun', () => {
    expect(classify(applyMarks([bld(1, 14, 80)], [mahalla, { ring: rect(100, 100), turi: 'noturar' }])[0])).toBe('noturar');
  });
});

describe('40 m² dan kichik, turi yozilmagan qurilma — belgisiz ham yordamchi', () => {
  it('xonadon emas; uy deb yozilgani uy boʻlib qoladi', () => {
    expect(classify(bld(1, 5, 5, 0, 0, { h: 4 }))).toBe('yordamchi');
    expect(classify(bld(1, 5, 5, 0, 0, { h: 4, kind: 'house' }))).toBe('hovli');
  });
  it('qiymati hovli narxida qoladi, koʻchirish va qaytariladigan turar maydonga kirmaydi', () => {
    const r = compensation([bld(1, 5, 5, 0, 0, { h: 4 })], P);
    expect(r.market).toBe(25 * 1000); expect(r.moving).toBe(0); expect(r.resArea).toBe(0); expect(r.households).toBe(0); expect(r.missing).toEqual([]);
  });
});

describe('Belgilar loyihada saqlanadi', () => {
  const ring = [[69.2, 41.3], [69.201, 41.3], [69.201, 41.301]] as [number, number][];
  it('yaroqli belgi qayta ochilganda qoladi, yaroqsizi tushib qoladi', () => {
    const d = newMrProject('x');
    const doc = migrate({ ...d, demoMarks: [{ id: 'a', ring, turi: 'mahalla' }, { id: 'b', ring, turi: 'kop', floors: 9 }, { id: 'c', ring: [ring[0]], turi: 'mahalla' }, { id: 'e', ring, turi: 'boshqa' }] });
    expect(doc.demoMarks).toEqual([{ id: 'a', ring, turi: 'mahalla' }, { id: 'b', ring, turi: 'kop', floors: 9 }]);
  });
  it('buyruq belgilarni yozadi va boʻsh roʻyxatda maydonni olib tashlaydi', () => {
    const d = newMrProject('x'), a = apply(d, { type: 'setDemoMarks', marks: [{ id: 'a', ring, turi: 'noturar' }] });
    expect(a.demoMarks).toHaveLength(1);
    expect(apply(a, { type: 'setDemoMarks', marks: [] }).demoMarks).toBeUndefined();
  });
});
