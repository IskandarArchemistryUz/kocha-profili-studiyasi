/**
 * 05.12 (egasi: «Bogʻshunos Master rejadagi uchastka va obodonlashtirish (park, hovli) hududlarini olsin — yoʻl qoʻyib boʻlmaydigan
 * xato»): loyiha ichida (?p=) ochilgan Bogʻshunos uchun Master reja hujjatidan hudud nomzodlari — park dahalari, turar joy
 * dahalari hovlilari (daha − binolar izi), butun uchastka. Bogʻ chegarasi geografik koordinatada (LngLat).
 */
import polygonClipping, { type Polygon } from 'polygon-clipping';
import type { Project } from '../core/doc';
import { computePlan } from '../core/plan';
import { frame, area, type XY } from '../core/geo';

export type LL = [number, number];
export interface MrCand { id: string; name: string; kind: 'park' | 'hovli' | 'uchastka'; ring: LL[]; ha: number }

const RES = new Set(['turar', 'yakka', 'aralash']);
const close = (r: XY[]): [number, number][] => { const o = r.map(p => [p[0], p[1]] as [number, number]); const a = o[0], b = o[o.length - 1]; return a[0] === b[0] && a[1] === b[1] ? o : [...o, a]; };
const open = (r: [number, number][]): XY[] => { const o = r.map(p => [p[0], p[1]] as XY); const a = o[0], b = o[o.length - 1]; return a && b && a[0] === b[0] && a[1] === b[1] ? o.slice(0, -1) : o; };

/** Hovli: turar joy dahasi halqasidan binolar izi ayiriladi; eng katta yaxlit boʻlak (≥ 300 m²) — hovli */
function courtyard(block: XY[], foot: XY[][]): { ring: XY[]; net: number } | null {
  try {
    const cut = foot.length ? polygonClipping.difference([close(block)] as Polygon, ...foot.map(f => [close(f)] as Polygon)) : [[close(block)]];
    // boʻlak maydoni — teshiklar (ichidagi binolar) ayirilgan holda; chegara — tashqi halqa
    const net = (p: [number, number][][]) => area(open(p[0])) - p.slice(1).reduce((t, q) => t + area(open(q)), 0);
    const best = cut.filter(p => p[0].length >= 4).sort((a, b) => net(b as [number, number][][]) - net(a as [number, number][][]))[0] as [number, number][][] | undefined;
    return best && net(best) >= 300 ? { ring: open(best[0]), net: net(best) } : null;
  } catch { return null; }
}

export function mrCandidates(doc: Project): MrCand[] {
  const fr = frame(doc.origin), out: MrCand[] = [];
  const toLL = (r: XY[]): LL[] => r.map(p => fr.toGeo(p) as LL);
  const site = doc.site?.rings[0];
  let blocks: ReturnType<typeof computePlan>['blocks'] = [];
  try { blocks = computePlan(doc).blocks; } catch { blocks = []; }
  const foot = doc.buildings.filter(b => b.floors > 0).map(b => b.footprint.map(fr.toLocal));
  blocks.forEach((b, i) => {
    const ring = b.rings[0]; if (!ring || ring.length < 3) return;
    const name = `D-${i + 1}`;
    if (b.use === 'yashil') out.push({ id: `park:${i}`, name: `Park · ${name}`, kind: 'park', ring: toLL(ring), ha: area(ring) / 10000 });
    else if (RES.has(b.use)) {
      const inside = foot.filter(f => f.some(p => pointIn(p, ring)));
      const y = courtyard(ring, inside); if (y) out.push({ id: `hovli:${i}`, name: `Hovli · ${name}`, kind: 'hovli', ring: toLL(y.ring), ha: y.net / 10000 });
    }
  });
  if (site && site.length >= 3) out.push({ id: 'uchastka', name: 'Loyiha uchastkasi', kind: 'uchastka', ring: site.map(p => [p[0], p[1]] as LL), ha: area(site.map(fr.toLocal)) / 10000 });
  return out;
}

function pointIn(p: XY, r: XY[]): boolean {
  let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c;
}
