/** 23.12 (egasi): «tom formasi tepaga qarab torayib ketsa ham, kvartirografiyada modellar bir xil formada» — hajmlar tom yuzasidan chiqmasin (core/tomkesim.ts) */
import { describe, it, expect } from 'vitest';
import { blankProject, type Building, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { groupRoofs } from '../../src/core/tomguruh';
import { tomKesim, tomYuza, type Kesim } from '../../src/core/tomkesim';

const FL = 9, FH = 3, zAt = (f: number) => f * FH;
const mk = (r: XY[], b: Partial<Building>): Project => { const d = { ...blankProject('t'), origin: [69.28, 41.31] } as Project, fr = frame(d.origin as never); d.settings.floorHeight = FH; return { ...d, buildings: [{ id: 'b', footprint: r.map(fr.toGeo), floors: FL, nonRes: 0, use: 'turar', ...b }] } as unknown as Project; };
const tom = (r: XY[], b: Partial<Building>) => { const d = mk(r, b); return tomYuza(d, d.buildings[0], zAt, groupRoofs(d)); };
const rect = (a: number, b: number): XY[] => [[0, 0], [a, 0], [a, b], [0, b]];
const L: XY[] = [[0, 0], [45, 0], [45, 15], [15, 15], [15, 45], [0, 45]];
const tepa = (k: Kesim) => Math.max(...k.ust.filter((_, i) => i % 3 === 2));
/** ustki yuzaning gorizontal proyeksiyasi, m² */
const yuza = (k: Kesim) => { let s = 0; for (let i = 0; i < k.ust.length; i += 9) { const t = k.ust.slice(i, i + 9); s += Math.abs((t[3] - t[0]) * (t[7] - t[1]) - (t[4] - t[1]) * (t[6] - t[0])) / 2; } return s; };

describe('kvartira hajmlari tom ostida', () => {
  it('tekis tomda kesim yoʻq', () => expect(tom(rect(45, 15), { roof: 'tekis' })).toBeNull());

  it('ikki nishabli tom ichidagi 2 qavat tepaga qarab torayadi, tomdan pastdagi qavat butun qoladi', () => {
    const t = tom(rect(45, 15), { roof: 'ikki', roofF: 2 })!; expect(t.from).toBeCloseTo(21, 3);
    // tizma 21 + 2·3 + 1,8 = 28,8 m; tom z balandlikda qoldiradigan en = 15·(28,8 − z)/7,8
    const en = (z: number) => 15 * (28.8 - z) / 7.8;
    for (const [y0, y1] of [[21, 24], [24, 27]]) { const k = tomKesim(rect(45, 15), y0, y1, t); expect(yuza(k)).toBeCloseTo(45 * en(y0), 0); expect(tepa(k)).toBeCloseTo(y1, 3); }
    const past = tomKesim(rect(45, 15), 18, 21, t); expect(yuza(past)).toBeCloseTo(675, 0); expect(tepa(past)).toBeCloseTo(21, 3);
    const chordoq = tomKesim(t.ring, 27, Infinity, t); expect(tepa(chordoq)).toBeCloseTo(28.8, 2);
  });

  it('fronton devori uchburchak boʻlib kesiladi, karniz tomonda devor qolmaydi', () => {
    const k = tomKesim(rect(45, 15), 21, Infinity, tom(rect(45, 15), { roof: 'ikki', roofF: 2 })!);
    let s = 0; for (let i = 0; i < k.devor.length; i += 9) { const v = k.devor.slice(i, i + 9), a = [v[3] - v[0], v[4] - v[1], v[5] - v[2]], b = [v[6] - v[0], v[7] - v[1], v[8] - v[2]]; s += Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2; }
    expect(s).toBeCloseTo(2 * 15 * 7.8 / 2, 0);
  });

  for (const [nom, r] of [['toʻrtburchak', rect(45, 15)], ['L', L]] as [string, XY[]][]) for (const b of [{ roof: 'ikki' }, { roof: 'ikki', roofF: 1 }, { roof: 'tort', roofF: 2 }, { roof: 'mansard' }, { roof: 'mansard', mStyle: 'zamonaviy' }, { roof: 'bir' }, { slant: { lo: 5, edge: 'avto', mode: 'tizma' } }, { slant: { lo: 5, edge: 'avto', mode: 'siniq' } }] as Partial<Building>[])
    it(`${nom}: ${JSON.stringify(b)} — hajm yoʻqolmaydi va tomdan chiqmaydi`, () => {
      const t = tom(r, b); if (!t) { expect(b.slant).toBeTruthy(); return; }
      const top = Math.max(...t.tris.filter((_, i) => i % 3 === 2)), A = r === L ? 1125 : 675;
      const k = tomKesim(t.ring, t.from, Infinity, t);
      expect(yuza(k)).toBeGreaterThan(A * 0.97); expect(yuza(k)).toBeLessThan(A * 1.01); expect(tepa(k)).toBeCloseTo(top, 1);
      expect([...k.ust, ...k.devor, ...k.chet].every(Number.isFinite)).toBe(true);
      expect(tomKesim(t.ring, top + 0.1, top + 3, t).ust).toHaveLength(0);
    });
});
