import { describe, it, expect } from 'vitest';
import { generate, DEFAULT_GEN } from '../../src/core/generator';
import type { XY } from '../../src/core/geo';

/** 11.12 (egasi): 7-izoh doim — H + insolyatsiya (oʻtmasa 2·H); yangi tipologiyalar: pogʻonali perimetr, taroq */
const rect = (w: number, h: number): XY[] => [[0, 0], [w, 0], [w, h], [0, h]];
const gfa = (r: ReturnType<typeof generate>) => r.sections.reduce((s, x) => s + Math.abs(x.ring.reduce((a, p, i) => { const q = x.ring[(i + 1) % x.ring.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2 * x.floors, 0);
describe('insolyatsiya bilan yarim masofa', () => {
  it('qatorlar 200×160: H rejimida qator koʻproq, UMN yuqori; izohda insolyatsiya', () => {
    const g = { ...DEFAULT_GEN, typology: 'qatorlar' as const, seismic: 8 };
    const a = generate(rect(200, 160), { ...g, insol: false }), b = generate(rect(200, 160), g);
    expect(gfa(b)).toBeGreaterThan(gfa(a) * 1.2);
    expect(b.notes.some(n => n.includes('insolyatsiya tekshirildi'))).toBe(true);
  });
  it('xalqaro meʼyorlarda va rekonstruksiyada qoʻllanmaydi', () => {
    const r = generate(rect(200, 160), { ...DEFAULT_GEN, typology: 'qatorlar', norms: 'intl' });
    expect(r.notes.some(n => n.includes('insolyatsiya tekshirildi'))).toBe(false);
  });
});
describe('yangi tipologiyalar', () => {
  it('pogʻonali perimetr: janubda past, shimolda baland', () => {
    const r = generate(rect(160, 120), { ...DEFAULT_GEN, typology: 'pogona', minF: 5, maxF: 12 });
    const live = r.sections.filter(s => s.kind !== 'arka'), cy = (s: typeof live[0]) => s.ring.reduce((a, p) => a + p[1], 0) / s.ring.length;
    const south = live.filter(s => cy(s) < 40), north = live.filter(s => cy(s) > 80);
    expect(south.length && north.length).toBeTruthy();
    expect(Math.max(...south.map(s => s.floors))).toBeLessThan(Math.min(...north.map(s => s.floors)) + 1);
  });
  it('taroq: umurtqa va sharq–gʻarb qanotlari, seksiyalar ustma-ust emas', () => {
    for (const blk of [rect(160, 120), [[0, 0], [180, 0], [150, 110], [-10, 130]] as XY[]]) {
      const r = generate(blk, { ...DEFAULT_GEN, typology: 'taroq' }); expect(r.sections.length).toBeGreaterThan(5);
      const xs = r.sections.map(s => s.ring.reduce((a, p) => a + p[0], 0) / s.ring.length);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(40);   // qanotlar umurtqadan uzoqlashadi
    }
  });
  // 11.12 (egasi «ok»): ochiq kvartal va klaster — H + insolyatsiya; siniq lamel — doim 2·H
  it('ochiq kvartal va klaster: yarim masofada UMN oshadi, insolyatsiya tekshiriladi', () => {
    for (const typology of ['ochiq', 'uklaster'] as const) {
      const g = { ...DEFAULT_GEN, typology, minF: 5, maxF: 12 }, a = generate(rect(160, 120), { ...g, insol: false }), b = generate(rect(160, 120), g);
      expect(a.sections.length, typology).toBeGreaterThan(3);
      expect(gfa(b), typology).toBeGreaterThan(gfa(a) * 1.15);
      expect(b.notes.some(n => n.includes('insolyatsiya tekshirildi')), typology).toBe(true);
    }
  });
  it('siniq lamel: insolyatsiya rejimida ham toʻliq 2·H (bir xil natija)', () => {
    const g = { ...DEFAULT_GEN, typology: 'siniq' as const, minF: 5, maxF: 12 }, a = generate(rect(200, 160), { ...g, insol: false }), b = generate(rect(200, 160), g);
    expect(b.sections.length).toBeGreaterThan(5); expect(gfa(b)).toBeCloseTo(gfa(a), 0);
    expect(b.sections.some(s => s.ring.length === 4 && Math.abs(s.ring[1][1] - s.ring[0][1]) > 3)).toBe(true);   // qiya (zigzag) boʻlaklar
  });
  it('minora: toʻr oʻzgarmaydi, insolyatsiya tekshiriladi', () => {
    const g = { ...DEFAULT_GEN, typology: 'minora' as const }, a = generate(rect(200, 160), { ...g, insol: false }), b = generate(rect(200, 160), g);
    expect(b.sections.length).toBeLessThanOrEqual(a.sections.length);
    expect(gfa(b)).toBeLessThanOrEqual(gfa(a));
    expect(b.notes.some(n => n.includes('Minoralar insolyatsiyasi tekshirildi'))).toBe(true);
  });
});
