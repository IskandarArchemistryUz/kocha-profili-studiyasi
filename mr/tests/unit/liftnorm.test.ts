import { describe, it, expect } from 'vitest';
import { liftRule, liftTraffic, liftDim } from '../../src/core/liftnorm';

describe('liftlar soni — ShNQ 2.08.01-24, 222, 224, 228-bandlar, 6-ilova (06.12)', () => {
  it('222: yuqori qavat poli < 13 m — lift shart emas (4 qavat × 3,3 = 9,9 m); 5 qavat (13,2 m) — kerak', () => {
    expect(liftRule({ floors: 4, topZ: 9.9 }).n).toBe(0);
    expect(liftRule({ floors: 5, topZ: 13.2 }).min).toBe(1);
  });
  it('6-ilova: ≤ 9 — 1 (min), 10–12 — 2, 13–16 — 2; sukut (egasi) — 2; 630 kg; qavat maydoni chegarasi 600 / 500', () => {
    const r9 = liftRule({ floors: 9, topZ: 26.4, pref: 'norma' }); expect(r9.n).toBe(1); expect(r9.kg).toEqual([630]); expect(r9.areaCap).toBe(600); expect(r9.calc).toBe(false);
    expect(liftRule({ floors: 9, topZ: 26.4 }).n).toBe(2);
    expect(liftRule({ floors: 12, topZ: 36.3, pref: 'norma' }).n).toBe(2);
    const r16 = liftRule({ floors: 16, topZ: 49.5, pref: 'norma' }); expect(r16.n).toBe(2); expect(r16.areaCap).toBe(500);
  });
  // 07.12 (egasi eskizi): 1000 kg shaxta koʻndalang — eshik uzun (3,0 m) tomonda, chuqurligi 2,4 m; 630 kg bilan zina yonida 5,2 m
  it('228: > 28 m — bittasi yongʻin lifti 1000 kg (shaxta 3,0 × 2,4 rejada, eshik uzun tomonda); 9-jadval — 630 kg 2,2 × 2,2', () => {
    const r = liftRule({ floors: 12, topZ: 36.3 }); expect(r.fire).toBe(true); expect(r.kg).toEqual([1000, 630]);
    expect(liftRule({ floors: 8, topZ: 23.1 }).fire).toBe(false);
    expect(liftDim(1000)).toEqual({ w: 3.0, d: 2.4 }); expect(liftDim(630)).toEqual({ w: 2.2, d: 2.2 });
  });
  it('3-izoh: qavat maydoni jadvaldan katta — hisob belgisi; 17+ qavat — hisob (jadval yoʻq)', () => {
    expect(liftRule({ floors: 9, topZ: 26.4, floorArea: 650 }).calc).toBe(true);
    expect(liftRule({ floors: 9, topZ: 26.4, floorArea: 550 }).calc).toBe(false);
    const r20 = liftRule({ floors: 20, topZ: 62.7, floorArea: 450, floorH: 3.3 });
    expect(r20.calc).toBe(true); expect(r20.traffic).toBeTruthy(); expect(r20.n).toBeGreaterThanOrEqual(2); expect(r20.src).toContain('17+');
  });
  it('aylanma vaqt hisobi: interval ≤ 100 s va ≥ 6 % — qavat oshsa liftlar soni oshadi, tezlik 1,6 m/s kamaytiradi', () => {
    const t9 = liftTraffic({ floors: 8, floorH: 3.0, popPerFloor: 20, kg: 630, speed: 1.0 });
    expect(t9.interval).toBeLessThanOrEqual(100); expect(t9.hc5pct).toBeGreaterThanOrEqual(6); expect(t9.n).toBe(1);   // 9 qavatli oddiy seksiya — 1 lift (jadval bilan mos)
    const t25 = liftTraffic({ floors: 24, floorH: 3.0, popPerFloor: 20, kg: 630, speed: 1.0 }), t25f = liftTraffic({ floors: 24, floorH: 3.0, popPerFloor: 20, kg: 630, speed: 1.6 });
    expect(t25.n).toBeGreaterThan(t9.n); expect(t25f.rtt).toBeLessThan(t25.rtt); expect(t25f.n).toBeLessThanOrEqual(t25.n);
    expect(t25.interval).toBeLessThanOrEqual(100); expect(t25.hc5pct).toBeGreaterThanOrEqual(6);
  });
});
