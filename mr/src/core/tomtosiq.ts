/**
 * Tom toʻsigʻi — parapet va uning ustidagi panjara (07.12, egasi: «parapet balandligi 1,2 kam, unga yana qoʻshish kerak» —
 * baland parapet ham, 1,2 m ustiga toʻsiq ham).
 * ShNQ 2.03.10-24 (01/2-10, 18.03.2026 tahriri): 65-band — foydalaniladigan tomda toʻsiq kamida 1,2 m;
 * 66 — toʻsiq oʻrniga anker xavfsizlik tizimiga yoʻl qoʻyiladi; 68 — 3+ qavatli turar joy, 10 m dan baland jamoat binolari
 * tomi perimetri boʻylab toʻsiq, kamida 0,6 m; 69 — foydalaniladigan tomda «kamida 1,1 m» (65 bilan ziddiyat — qatʼiyrogʻi 1,2 m);
 * 351 — nishabi 12 % gacha, parapet/karnizgacha 10 m dan baland (nishab > 12 % da — karnizgacha 7 m) binoda yonmaydigan toʻsiq;
 * 352 — ichki suv oqizishda toʻsiq — parapet, 0,6 m dan past boʻlsa panjara bilan 0,6 m gacha; 353 — foydalaniladigan tomda
 * balandligidan qatʼiy nazar toʻsiq; 7-ilova, 12-band — sport maydonchalari 4 m gacha metall toʻr bilan.
 * ShNQ 2.08.01-24, 180-band: tomdagi toʻsiq kamida 1,2 m.
 */
import { projNorm } from './projnorm';
import { uaRoofRail } from './uanum';
import { bLevels } from './levels';
import { useDef } from './uses';
import { roofUseOf, shapeOf } from './roof';
import type { Building, Project } from './doc';

export type RailType = 'metall' | 'shisha' | 'tor';
export interface Rail { t: RailType; h: number }
export const RAIL_TYPES: { id: RailType; name: string; max: number }[] = [
  { id: 'metall', name: 'Metall panjara', max: 1.5 },
  { id: 'shisha', name: 'Shisha toʻsiq', max: 1.5 },
  { id: 'tor', name: 'Metall toʻr (sport)', max: 4 },
];
export const isRail = (v: unknown): v is Rail => !!v && typeof v === 'object' && RAIL_TYPES.some(r => r.id === (v as Rail).t) && typeof (v as Rail).h === 'number' && (v as Rail).h > 0 && (v as Rail).h <= 4;
/** Toʻsiqning tom sathidan umumiy balandligi: parapet + panjara */
export const fenceH = (b: Pick<Building, 'parapet' | 'rail'>): number => Math.round(((b.parapet ?? 0) + (isRail(b.rail) ? b.rail.h : 0)) * 100) / 100;
/** Foydalaniladigan tom: terrasa ulushi bor yoki intensiv yashil (odamlar chiqadi) */
export const exploited = (b: Pick<Building, 'roof' | 'roofUse'>): boolean => { const u = roofUseOf(b); return u.terr > 0 || (u.green > 0 && u.gt === 'intensiv'); };

export interface FenceRow { id: string; need: number; have: number; status: 'pass' | 'review' | 'fail' | 'na'; why: string }
export function roofFence(doc: Project): FenceRow[] {
  // Ukraina: ДБН В.1.1-7:2016, п. 8.12 — toʻsiq kerakmi; balandligi ДСТУ Б В.2.6-49 ga yuborilgan (DBN da son yoʻq): need 0, holat «koʻrib chiqish»
  if (projNorm(doc) === 'UA') return doc.buildings.map(b => {
    const top = bLevels(doc.settings, b).top, have = fenceH(b), flat = shapeOf(b.roof) === 'tekis', on = uaRoofRail(top, flat, flat && exploited(b));
    return { id: b.id, need: 0, have, status: on ? 'review' : 'na', why: on ? 'tom toʻsigʻi kerak (ДБН В.1.1-7:2016, п. 8.12); balandligi — ДСТУ Б В.2.6-49' : '' };
  });
  return doc.buildings.map(b => {
    const top = bLevels(doc.settings, b).top, have = fenceH(b), flat = shapeOf(b.roof) === 'tekis', res = useDef(b.use).res > 0 && b.use !== 'yakka';
    if (flat && exploited(b)) return { id: b.id, need: 1.2, have, status: have >= 1.2 - 1e-6 ? 'pass' : 'fail', why: 'foydalaniladigan tom — kamida 1,2 m (65, 353-bandlar; ShNQ 2.08.01-24, 180)' };
    if (!flat) return top > 7 ? { id: b.id, need: 0, have, status: 'review', why: 'qiya tom — karniz boʻylab yonmaydigan toʻsiq (351-band) yoki anker xavfsizlik tizimi (66-band)' } : { id: b.id, need: 0, have, status: 'na', why: '' };
    const need68 = (res && b.floors >= 3) || (!res && top > 10);
    if (!need68) return { id: b.id, need: 0, have, status: 'na', why: '' };
    return { id: b.id, need: 0.6, have, status: have >= 0.6 - 1e-6 ? 'pass' : 'review', why: 'tom perimetri — kamida 0,6 m (68, 352-bandlar) yoki anker xavfsizlik tizimi (66-band)' };
  });
}
