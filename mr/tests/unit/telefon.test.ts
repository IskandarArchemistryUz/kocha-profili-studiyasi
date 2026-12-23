import { describe, it, expect } from 'vitest';
import { qurilmaTuri } from '../../src/ui/telefon/qurilma';
import { farq } from '../../src/ui/telefon/farq';
import { newMrProject, type Building, type Project } from '../../src/core/doc';
import { frame } from '../../src/core/geo';

describe('qurilma turi', () => {
  const q = (w: number, h: number, barmoq: boolean, x: { param?: string | null; tanlov?: string | null; desktop?: boolean } = {}) => qurilmaTuri({ w, h, barmoq, param: null, tanlov: null, desktop: false, ...x });
  it('telefon tik va yotiq holatda ham telefon', () => { expect(q(390, 844, true)).toBe('telefon'); expect(q(844, 390, true)).toBe('telefon'); expect(q(360, 640, true)).toBe('telefon'); });
  it('planshet', () => { expect(q(820, 1180, true)).toBe('planshet'); expect(q(1180, 820, true)).toBe('planshet'); expect(q(744, 1133, true)).toBe('planshet'); });
  it('sichqonchali kichik oyna kompyuter boʻlib qoladi', () => { expect(q(390, 844, false)).toBe('kompyuter'); expect(q(1440, 900, false)).toBe('kompyuter'); });
  it('desktop ilova doim kompyuter', () => expect(q(820, 1180, true, { desktop: true })).toBe('kompyuter'));
  it('«Toʻliq koʻrinish» tanlovi va manzildagi ?qurilma= ustun', () => {
    expect(q(390, 844, true, { tanlov: 'toliq' })).toBe('kompyuter');
    expect(q(1440, 900, false, { param: 'telefon' })).toBe('telefon');
    expect(q(390, 844, true, { tanlov: 'toliq', param: 'telefon' })).toBe('telefon');
    expect(q(390, 844, true, { param: 'boshqa' })).toBe('telefon');
  });
});

describe('ikki versiya farqi', () => {
  const p0 = newMrProject(), fr = frame(p0.origin);
  const uy = (id: string, x: number, y: number, floors: number): Building => ({ id, footprint: ([[x, y], [x + 20, y], [x + 20, y + 12], [x, y + 12]] as [number, number][]).map(fr.toGeo), floors, nonRes: 0, use: 'turar' }) as Building;
  const loyiha = (b: Building[]): Project => ({ ...p0, buildings: b });
  it('oʻzgarmagan loyihada farq yoʻq', () => { const a = loyiha([uy('a', 0, 0, 5)]); expect(farq(a, loyiha([uy('a', 0, 0, 5)]))).toEqual([]); });
  it('bir xil oʻzgargan qavatlar bitta kartada', () => {
    const r = farq(loyiha([uy('a', 0, 0, 9), uy('b', 40, 0, 9), uy('c', 80, 0, 7)]), loyiha([uy('a', 0, 0, 8), uy('b', 40, 0, 8), uy('c', 80, 0, 5)]));
    expect(r.map(x => [x.tur, x.ids, x.eski, x.yangi])).toEqual([['qavat', ['a', 'b'], 9, 8], ['qavat', ['c'], 7, 5]]);
    expect(r[0].halqalar).toHaveLength(2);
  });
  it('yangi, olib tashlangan va surilgan bino', () => {
    const r = farq(loyiha([uy('a', 0, 0, 5), uy('b', 40, 0, 5)]), loyiha([uy('b', 46, 0, 5), uy('z', 90, 0, 5)]));
    expect(r.map(x => [x.tur, x.ids])).toEqual([['joy', ['b']], ['yangi', ['z']], ['yoq', ['a']]]);
  });
  it('qayta yaratilgan bino (kodi boshqa, joyi oʻsha) yangi deb sanalmaydi', () => {
    expect(farq(loyiha([uy('a', 0, 0, 5)]), loyiha([uy('q', 0, 0, 5)]))).toEqual([]);
    expect(farq(loyiha([uy('a', 0, 0, 5)]), loyiha([uy('q', 0, 0, 7)])).map(x => [x.tur, x.ids, x.eski, x.yangi])).toEqual([['qavat', ['q'], 5, 7]]);
  });
});
