/** Tutash seksiyalar (bir xil qavat va qiya tom turi, pogʻonasiz) — bitta yaxlit tom (endova, uzluksiz tizma). Sahna va kvartira hajmlari uchun bitta hisob */
import type { Project } from './doc';
import { frame } from './geo';
import { ROOF_RISE_MAX } from './roof';
import { roofGroups } from './roofsk';

export const groupRoofs = (doc: Project): ReturnType<typeof roofGroups> => {
  const fr = frame(doc.origin);
  return roofGroups(doc.buildings.flatMap(b => (b.roof === 'ikki' || b.roof === 'tort') && !b.tiers?.length && !b.roofF && !b.eave ? [{ id: b.id, ring: b.footprint.map(fr.toLocal), kind: b.roof, key: `${(b.z0 ?? 0) + b.floors}` }] : []), ROOF_RISE_MAX);
};
