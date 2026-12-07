import { describe, it, expect } from 'vitest';
import { k0, gcr, yieldOf, pvCalc, pvNeed, withPvMin, PV2 } from '../../src/core/quyosh';
import { RULES } from '../../src/norms/rules';
import { blankProject } from '../../src/core/doc';
import { frame } from '../../src/core/geo';
import { derive } from '../../src/core/derive';

/** 07.12 (egasi: «solar panel qanday hisoblanadi, kilovati»): ShNQ 2.04.15-23, 93-band, 2–3-ilovalar; SanQvaN 0102-25, 116-band (boʻsh qism) */
describe('quyosh panellari — ShNQ 2.04.15-23', () => {
  it('K₀ jadvali: 3-ilova misoli (40°, −15°) = 1,12; tekis tom 10° janub = 1,07; gorizontal = 1', () => {
    expect(k0(40, -15)).toBeCloseTo(1.12, 2);
    expect(k0(10, 0)).toBeCloseTo(1.07, 2);
    expect(k0(0, 50)).toBeCloseTo(1, 3);
    expect(k0(35, 0)).toBeCloseTo(1.13, 2);      // bosma xatosi (1,03) tuzatilgan
    expect(k0(90, 90)).toBeCloseTo(0.64, 2);
  });
  it('3-ilova misoli: 5 kWp, K₀ 1,12 → 7 874 kWh/yil', () => {
    expect(5 * PV2.E * 1.12 * (1 - PV2.Kyoq)).toBeCloseTo(7874.5, 0);
    expect(yieldOf(10, 0)).toBeCloseTo(1684 * 1.07 * 0.835, 1);   // ≈ 1 505 kWh/kWp
  });
  it('soyasiz qatorlar: 10° da GCR ≈ 0,74; 30° da ≈ 0,52', () => {
    expect(gcr(10)).toBeCloseTo(0.74, 2);
    expect(gcr(30)).toBeCloseTo(0.52, 2);
  });
  it('tekis tom: boʻsh qism × ulush × GCR × 0,21 kWp/m²; qiya tom — janubga qaragan qiyaliklar', () => {
    const p0 = blankProject(), fr = frame(p0.origin), r: [number, number][] = [[0, 0], [40, 0], [40, 20], [0, 20]];
    const B = (id: string, o: Record<string, unknown>) => ({ id, footprint: r.map(q => fr.toGeo(q)), floors: 9, nonRes: 0, use: 'turar', ...o }) as any;
    const doc = { ...p0, buildings: [B('tekis', { roofUse: { pv: 0.5 } })] };
    const [row] = pvCalc(doc as any, [{ bid: 'tekis', roof: 800, boxes: 0, edge: 120, other: 40, free: 640 }]);
    expect(row.zone).toBeCloseTo(320, 6); expect(row.kwp).toBeCloseTo(320 * gcr() * 0.21, 6); expect(row.mwh).toBeCloseTo(row.kwp * yieldOf(10, 0) / 1000, 6);
    const ikki = pvCalc({ ...p0, buildings: [B('q', { roof: 'ikki', roofUse: { pv: 1 } })] } as any, []);
    expect(ikki).toHaveLength(1); expect(ikki[0].pitched).toBe(true);
    expect(ikki[0].zone).toBeGreaterThan(800 / 2 * 0.95);           // janubiy qiyalik — tomning yarmidan biroz koʻp (qiyalik maydoni)
    expect(ikki[0].k0).toBeGreaterThan(1.05);
  });
  it('116-band (boʻsh qism): koʻp qavatli turar joyda ≥ 50 %; tuzatish yashil va terrasani sigʻdiradi', () => {
    const p0 = blankProject(), fr = frame(p0.origin), r: [number, number][] = [[0, 0], [40, 0], [40, 20], [0, 20]];
    const B = (id: string, o: Record<string, unknown>) => ({ id, footprint: r.map(q => fr.toGeo(q)), floors: 9, nonRes: 0, use: 'turar', ...o }) as any;
    const doc = { ...p0, buildings: [B('a', { roofUse: { pv: 0.5, green: 0.5 } }), B('b', { roofUse: { green: 1 } }), B('c', { use: 'ofis' })] };
    expect(pvNeed(doc as any).map(x => [x.bid, x.ok])).toEqual([['a', true], ['b', false]]);
    expect(withPvMin({ pv: 0, green: 1, terr: 0, gt: 'ekstensiv' })).toMatchObject({ pv: 0.5, green: 0.5 });
    const rule = RULES.find(x => x.id === 'quyosh-116')!;
    const res = rule.evaluate(derive(doc as any), doc as any);
    expect(res).toMatchObject({ status: 'fail', value: 1 }); expect(res.fix?.id).toBe('pv-50');
    expect(derive(doc as any).pv.kwp).toBeGreaterThan(0);
  });
});
