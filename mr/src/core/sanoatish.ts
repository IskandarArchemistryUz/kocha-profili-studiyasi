/** Turi tanlangan sanoat binolarining umumiy maydoni va ish oʻrinlari (core/derive uchun): bino turgan zona yorligʻidan. */
import type { Project } from './doc';
import { frame, ringLocal, type XY } from './geo';
import { computePlan } from './plan';
import { binoMaydoni } from './tiers';
import { inRing, sanoatJobs, sanoatType } from './sanoat';

export function sanoatGfa(doc: Project): { gfa: number; jobs: number } {
  const o = { gfa: 0, jobs: 0 };
  if (!doc.zones.some(z => sanoatType(z.sub))) return o;
  const fr = frame(doc.origin), B = computePlan(doc).blocks;
  for (const b of doc.buildings) {
    if (b.use !== 'sanoat') continue;
    const r = ringLocal(fr, b.footprint), c: XY = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
    const bl = B.find(k => k.use === 'sanoat' && inRing(c, k.rings[0])), t = sanoatType(doc.zones.find(z => z.id === bl?.labelId)?.sub);
    if (t) { const g = binoMaydoni(b, r); o.gfa += g; o.jobs += sanoatJobs(t, g); }
  }
  return o;
}
