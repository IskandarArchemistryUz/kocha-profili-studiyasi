import { describe, expect, it } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { profileById } from '../../src/core/profiles';
import { endShapes } from '../../src/core/streetends';
import { Buf, inRings, type ProjStreet } from '../../src/scene/streets3d';
import { roundLayout } from '../../src/scene/roundRoads';
import { transitRing } from '../../src/scene/transitRing';

const doc = blankProject(), origin = frame(doc.origin).toGeo([0, 0]);
const center: XY = [0, 0];
const arm = (profile: string, end: XY, reverse = false): ProjStreet =>
  ({ id: profile + end.join(':'), axis: reverse ? [end, center] : [center, end], parts: profileById(profile).parts });
const east = arm('s-r4brt', [80, 0]), west = arm('s-r4brt', [-80, 0], true);
const north = arm('s-r4brt', [0, 80]), south = arm('s-r4brt', [0, -80]);
const run = (streets: ProjStreet[], mode: Parameters<typeof transitRing>[2] = 'auto', r = 22) => {
  const e = endShapes({ ...doc, rounds: [{ id: 'a', at: origin, r }] })[0];
  const { arms } = roundLayout(e, streets);
  const buf = () => new Buf(() => 0, 0);
  const bus = buf(), tram = buf(), marks = buf();
  const result = transitRing(e, arms, mode, bus, tram, marks);
  return { ...result, arms, bus: bus.p, tram: tram.p, marks: marks.p };
};

describe('Halqadagi markaziy jamoat transporti', () => {
  it('BRT oʻq yoʻnalishidan qatʼi nazar profilning oʻzida uzluksiz tutashadi', () => {
    const a = run([east, west], 'through', 14);
    expect(a.kind).toBe('avtobus');
    expect(a.half).toBeCloseTo(3.5);
    expect(a.coupled).toHaveLength(2);
    expect(a.marks.length).toBeGreaterThan(0);
    for (let i = 0; i < a.marks.length; i += 18)
      expect(Math.abs(a.marks[i] - a.marks[i + 6])).toBeLessThanOrEqual(2.001);
    expect(a.tram.length).toBe(0);
    for (const arm of a.arms) for (const side of [-1, 1]) {
      const [x, y] = arm.at(arm.len, side * a.half);
      expect(a.cut[0].some(([u,v]) => Math.hypot(x-u, y-v) < 1e-6)).toBe(true);
    }
    for (let x = -35; x < 36; x++) {
      expect(inRings([x, 3.49], a.cut)).toBe(true);
      expect(inRings([x, 3.51], a.cut)).toBe(false);
    }
    const reverse = run([arm('s-r4brt', [80,0], true), arm('s-r4brt', [-80,0])], 'through', 14);
    expect(reverse.bus).toEqual(a.bus);
  });

  it('oʻng va chap burilishlarning ikkala cheti ham yoʻnalishga urinma', () => {
    for (const side of [-1,1]) {
      const a = run([west, side > 0 ? north : south], 'turn');
      expect(a.kind).toBe('avtobus');
      const m = 22 * (1 - Math.SQRT1_2);
      expect(inRings([-m, side * m], a.cut)).toBe(true);
      expect(inRings(center, a.cut)).toBe(false);
      expect(inRings([-22, 0], a.cut)).toBe(true);
      expect(inRings([0, side * 22], a.cut)).toBe(true);
      for (const [x, y] of a.cut[0]) if (x > -22 && side * y < 22) {
        const d = Math.hypot(x + 22, y - side * 22);
        expect(Math.abs(d - 22)).toBeCloseTo(3.5);
      }
    }
  });

  it('tramvay yoʻli va ikkala izning relslari egri qismda saqlanadi', () => {
    const a = run([arm('s-tram', [-90,0]), arm('s-tramm', [0,100], true)]);
    expect(a.kind).toBe('tramvay');
    expect(a.half).toBeCloseTo(3.2);
    expect(a.bus).toHaveLength(0);
    expect(a.tram.length).toBeGreaterThan(0);
    expect(a.marks.length).toBe(4 * a.tram.length);
    expect(a.marks.every(Number.isFinite)).toBe(true);
    expect(a.tram.every(Number.isFinite)).toBe(true);
  });

  it('mos kelmaydigan yoki sigʻmaydigan yoʻlak orolni kesmaydi', () => {
    const tram = arm('s-tram', [-80, 0]);
    for (const a of [run([tram,east]),run([east,north], 'through'), run([east,west], 'turn')])
      expect(a.issue).toBe('pair');
    expect(run([east,north,west,south], 'turn').issue).toBe('ambiguous');
    expect(run([east,west,north]).issue).toBe('ambiguous');
    expect(run([east,west], 'around').coupled).toEqual([]);
    for (const a of [run([east,north],'turn',14),run([east,west],'through',8),
      run([tram,arm('s-tram', [0,80])],'turn',14)]) {
      expect(a.issue).toBe('radius');
      expect(a.cut).toEqual([]);
      expect([...a.bus,...a.tram,...a.marks]).toEqual([]);
    }
  });

  it('chet polosasini yoki bekat platformasini markaziy yoʻlak deb olmaydi', () => {
    for (const profile of ['s-r4bus','s-r6bus','s-brtst']) {
      const a = run([arm(profile, [80,0]), arm(profile, [-80,0])]);
      expect(a.coupled).toEqual([]);
      expect(a.bus).toHaveLength(0);
    }
  });
});
