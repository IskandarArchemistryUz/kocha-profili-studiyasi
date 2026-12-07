import { describe, it, expect } from 'vitest';
import { roofZones, greenLoadT, GREEN_LOAD } from '../../src/core/tomzona';
import { normRoofUse } from '../../src/core/roof';
import { area } from '../../src/core/geo';

/** 07.12 (H2): tom zonalari (terrasa · yashil · quyosh) — maydon ulushga mutanosib; yashil tom yuki */
const R: [number, number][] = [[0, 0], [40, 0], [40, 20], [0, 20]];
const A = (rs: [number, number][][]) => rs.reduce((t, r) => t + area(r), 0);
describe('tom zonalari', () => {
  it('chekka zona ichida, ulushlarga mutanosib', () => {
    const z = roofZones(R, normRoofUse({ pv: 0.5, green: 0.3, terr: 0.2 }, true));
    const inner = 38 * 18;
    expect(A(z.pv)).toBeCloseTo(inner * 0.5, 0);
    expect(A(z.green)).toBeCloseTo(inner * 0.3, 0);
    expect(A(z.terr)).toBeCloseTo(inner * 0.2, 0);
  });
  it('faqat quyosh 100 % — butun ichki qism; boʻsh — zonasiz', () => {
    expect(A(roofZones(R, normRoofUse({ pv: 1 }, true)).pv)).toBeCloseTo(38 * 18, 0);
    const e = roofZones(R, normRoofUse({}, true)); expect(e.pv.length + e.green.length + e.terr.length).toBe(0);
  });
  it('L shakl: zonalar dogʻdan chiqmaydi', () => {
    const L: [number, number][] = [[0, 0], [60, 0], [60, 14], [14, 14], [14, 40], [0, 40]];
    const z = roofZones(L, normRoofUse({ pv: 0.6, green: 0.4 }, true));
    expect(A(z.pv) + A(z.green)).toBeLessThan(area(L));
    expect(A(z.pv) / (A(z.pv) + A(z.green))).toBeCloseTo(0.6, 1);
  });
  it('yashil tom yuki: ekstensiv ~150, intensiv ~400 kg/m²', () => {
    expect(greenLoadT(1000, 'ekstensiv')).toBe(150);
    expect(greenLoadT(100, 'intensiv')).toBe(40);
    expect(GREEN_LOAD.intensiv).toBeGreaterThan(GREEN_LOAD.ekstensiv);
  });
});
