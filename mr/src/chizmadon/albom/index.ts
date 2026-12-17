/**
 * Albom (TIA) — yangi uslubdagi sahifalar Chizmadon materiallari sifatida (17.12, prototip; albom kanvasi tasdiqlangan uslubida).
 * Master reja (editor.chPlans) faqat hisoblarni beradi: smeta, tushum, pul oqimi (oddiy va eskrou bilan), sezgirlik, SWOT, navbatlar;
 * sahifa chizmasi shu papkada. Har sahifa — `role: 'page'` (butun varaq), sukut boʻyicha faqat TIA darajasida va «Loyiha albomi»da.
 */
import type { Project } from '../../core/doc';
import type { Estimate } from '../../core/cost';
import type { Feas } from '../../core/feas';
import type { Flow } from '../../core/cashflow';
import type { Sens } from '../../core/sensitivity';
import type { StageSum } from '../../core/stagesheet';
import { frame, type XY } from '../../core/geo';
import { bLevels } from '../../core/levels';
import { stageOf } from '../../core/sheet';
import { corridor } from '../../core/plan';
import { profileById, profileWidth } from '../../core/profiles';
import type { PlanSrc, PlanMap } from '../materials';
import type { AxoIn } from './axo';
import { pulPage } from './pul';
import { sezPage, type SwotQ } from './sezgir';
import { PW, PH } from './uslub';

export interface AlbomIn {
  doc: Project; e: Estimate; f: Feas; fl: Flow; fe: Flow; sums: StageSum[]; sens: Sens;
  swot: SwotQ[] | null; missing: string[];
}
/** sahifa id lari (darajalar.ts TIA roʻyxatida) */
export const ALBOM_IDS = ['p:page:a:pul', 'p:page:a:sezgir'] as const;

/** loyihadan aksonometriya maʼlumoti (mahalliy metr): uchastka, binolar (balandlik, navbat, bogʻcha), koʻcha koridorlari */
export function axoIn(doc: Project): AxoIn | null {
  const fr = frame(doc.origin), L = (r: [number, number][]) => r.map(p => fr.toLocal(p) as XY);
  const blds = doc.buildings.filter(b => b.floors > 0 && b.footprint.length >= 3).map(b => {
    const lv = bLevels(doc.settings, b);
    return { r: L(b.footprint) as [number, number][], z0: lv.z0, h: lv.h, st: stageOf(b, doc), soc: b.use === 'mtm' };
  });
  if (!blds.length) return null;
  const streets = doc.streets.flatMap(s => { try { return corridor(L(s.axis), profileWidth(profileById(s.profile)) / 2).map(p => p[0] as [number, number][]); } catch { return []; } });
  return { site: doc.site ? doc.site.rings.map(r => L(r) as [number, number][]) : [], blds, streets };
}

export function albomPlans(get: () => AlbomIn | null, tr: (s: string) => string, more: { cheklov?: () => PlanMap | null } = {}): PlanSrc[] {
  let D: AlbomIn | null | undefined;
  const data = () => { if (D === undefined) { try { D = get(); } catch { D = null; } } return D; };
  // ichki hoshiya: sahifa mazmuni katak ramkasiga tegmasin (nisbat ≈ A3 albom katagi, 1,72)
  const page = (svg: string): PlanMap => ({ svg: `<g font-family="Archivo, Arial, sans-serif">${svg}</g>`, vb: [-24, -18, PW + 48, PH + 36], w: PW + 48, h: PH + 36, contain: true });
  return [
    { id: ALBOM_IDS[0], name: tr('Pul oqimi va navbatlar'), on: true, role: 'page', get: () => {
      const d = data(); if (!d) return null;
      const soc = d.doc.buildings.find(b => b.use === 'mtm' && b.floors > 0);
      return page(pulPage({ e: d.e, f: d.f, fl: d.fl, fe: d.fe, sums: d.sums, axo: axoIn(d.doc), socStage: soc ? stageOf(soc, d.doc) : null }, tr));
    } },
    { id: ALBOM_IDS[1], name: tr('Sezgirlik va SWOT'), on: true, role: 'page', get: () => {
      const d = data(); if (!d) return null;
      let map: PlanMap | null = null; try { map = more.cheklov?.() ?? null; } catch { map = null; }
      return page(sezPage({ f: d.f, S: d.sens, swot: d.swot, missing: d.missing, map }, tr));
    } },
  ];
}
