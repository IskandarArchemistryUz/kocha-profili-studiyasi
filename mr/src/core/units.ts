/**
 * Dahalar roʻyxati (01.12.2026, jamoa ishi): biriktirish va izoh birligi. Kod — varaqlardagi bilan bir xil qoida (core/sheet.ts):
 * kvartal — «D-<k>», parsellarga boʻlingan boʻlsa — «D-<k>.<n>».
 * Kod tartib raqamidan olinadi: koʻchalar yoki parsellar qayta chizilsa kodlar siljishi mumkin — biriktirish kodga bogʻlangan.
 */
import type { Project } from './doc';
import type { XY } from './geo';
import { computePlan } from './plan';

export interface Unit { code: string; use: string; area: number; centroid: XY; rings: XY[][] }

export function unitList(doc: Project): Unit[] {
  const idx = new Map<number, number>();
  return computePlan(doc).blocks.map(b => {
    const n = (idx.get(b.blockKey) ?? 0) + 1; idx.set(b.blockKey, n);
    return { code: b.parcelId ? `D-${b.blockKey + 1}.${n}` : `D-${b.blockKey + 1}`, use: b.use, area: b.area, centroid: b.centroid, rings: b.rings };
  });
}
const inRing = (p: XY, r: XY[]): boolean => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
/** nuqta qaysi dahada (tashqi halqa ichida, teshiklardan tashqarida); yoʻq — null */
export function unitAt(units: Unit[], p: XY): Unit | null {
  return units.find(u => u.rings.length > 0 && inRing(p, u.rings[0]) && !u.rings.slice(1).some(h => inRing(p, h))) ?? null;
}
