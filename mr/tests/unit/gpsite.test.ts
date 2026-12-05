import { describe, it, expect } from 'vitest';
import { gpFit, gpSiteParts, gpSummary, cleanGpSite, siteSig } from '../../src/core/gpsite';
import type { LngLat } from '../../src/core/doc';

describe('uchastka × bosh reja zonalari (04.12, sinov 17-band)', () => {
  it('zona mosligi', () => {
    expect(gpFit({ zona: 'Qishloq xoʻjaligi maqsadlarida foydalaniladigan zonalar', strategiya: 'Konservatsiya', ish: 'Muhofaza qilish' })).toBe('no');
    expect(gpFit({ zona: 'Yashil hudud' })).toBe('no');
    expect(gpFit({ zona: 'Aholi yashash joyi' })).toBe('ok');
    expect(gpFit({ zona: 'Aralash foydalanish', strategiya: 'Rekonstruksiya' })).toBe('ok');
    expect(gpFit({ zona: 'Aholi yashash joyi', strategiya: 'Konservatsiya', ish: 'M Muhofaza qilish' })).toBe('no');
    expect(gpFit({ zona: 'Qizil chiziq — koʻcha koridori' })).toBe('street');
    expect(gpFit({ zona: 'Funksiya koʻrsatilmagan' })).toBe('?');
  });
  it('kesishma maydoni va xulosa', () => {
    const o: LngLat = [69.44, 41.29], d = 0.001;   // ≈ 84 × 111 m
    const sq = (x0: number, y0: number, x1: number, y1: number): LngLat[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const site = { rings: [sq(o[0], o[1], o[0] + d, o[1] + d)] };
    const parts = gpSiteParts(o, site, [
      { polys: [[sq(o[0] - d, o[1] - d, o[0] + d / 2, o[1] + 2 * d)]], p: { zona: 'Qishloq xoʻjaligi maqsadlarida foydalaniladigan zonalar', strategiya: 'Konservatsiya' } },
      { polys: [[sq(o[0] + d / 2, o[1] - d, o[0] + 2 * d, o[1] + 2 * d)]], p: { zona: 'Aholi yashash joyi' } },
    ]);
    expect(parts).toHaveLength(2);
    const tot = parts.reduce((t, p) => t + p.m2, 0);
    const sm = gpSummary({ layer: 'L', n: 2, site: siteSig(site), parts, at: '' }, tot)!;
    expect(sm.badShare).toBeCloseTo(0.5, 1);
    expect(cleanGpSite({ layer: 'L', n: 2, site: 'x', parts, at: '' })!.parts).toHaveLength(2);
    expect(cleanGpSite({ foo: 1 })).toBeUndefined();
  });
});
