import { describe, it, expect } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { frame } from '../../src/core/geo';
import { mrCandidates } from '../../src/bogshunos/frommr';

// 05.12 (egasi): Bogʻshunos Master reja hududlarini oladi — park dahasi, turar joy hovlisi, uchastka
describe('mrCandidates', () => {
  it('uchastka va turar joy hovlisi (daha − binolar)', () => {
    const d = blankProject('t'); const fr = frame(d.origin);
    d.site = { rings: [[[-50, -50], [50, -50], [50, 50], [-50, 50]].map(p => fr.toGeo(p as [number, number]))] } as typeof d.site;
    d.buildings = [{ id: 'b1', footprint: [[-40, -40], [40, -40], [40, -25], [-40, -25]].map(p => fr.toGeo(p as [number, number])), floors: 5, use: 'turar' } as (typeof d.buildings)[number]];
    const c = mrCandidates(d);
    expect(c.some(x => x.kind === 'uchastka' && x.ha > 0.9)).toBe(true);
    const y = c.find(x => x.kind === 'hovli');
    if (y) expect(y.ha).toBeLessThan(1 - 0.12 + 0.01);
  });
});
