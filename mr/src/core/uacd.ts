/**
 * 22.12.2026 (egasi: DBN 1-toʻplam) — Ukraina: pana (укриття) va elektromobil quvvatlash joylari talabi.
 *  - Закон України № 3038-VI, ст. 31 ч. 10 (№ 4778-IX tahririda): «багатоквартирних будинків … на яких постійно перебуватимуть понад 50 фізичних осіб» —
 *    chegara har bir uy boʻyicha (egasi, 22.12: DBN 2-toʻplam), uchastkadagi jami aholi boʻyicha emas;
 *  - ДБН В.2.2-5:2023, п. 6.18: turar joy binosi panasi doimiy yashovchilarning 100 % ini sigʻdiradi; п. 7.3.1, дод. Б — asosiy xona 0,6 m²/kishi;
 *  - ДБН Б.2.2-12:2019 (Зміна № 1), п. 10.8.34: joylarning kamida 10 % — elektromobil quvvatlash uchun.
 * Faqat UA toʻplami (norms/ua, core/tep) ishlatadi.
 */
import type { Derived } from './derive';
import type { Project } from './doc';
import { closest } from './firedist';
import { area, frame } from './geo';
import { homeIds, rowGroups } from './lowhome';
import { tieredGfa } from './tiers';
import { resShare, useDef } from './uses';

export const UA_SHELTER_M2 = 0.6, UA_SHELTER_MIN = 50, UA_EV_SHARE = 0.1;

/** Koʻp kvartirali uylardagi doimiy yashovchilar (yakka va bloklangan uylar — ayiriladi): aholi × koʻp kvartirali xonadonlar ulushi */
function multiPersons(d: Pick<Derived, 'population' | 'apartments'>, doc: Project): number {
  if (!(d.apartments > 0) || !(d.population > 0)) return 0;
  const homes = homeIds(doc), houses = doc.buildings.filter(b => b.floors > 0 && homes.has(b.id) && useDef(b.use).res > 0).length;
  return d.population * Math.max(0, d.apartments - houses) / d.apartments;
}
interface Multi { bids: string[]; w: number }
const MULTI = new WeakMap<Project, Multi[]>();
/** Koʻp kvartirali uylar: tegib turgan (< 0,5 m) seksiyalar va bitta stilobat ustidagi minoralar — bitta uy (core/firedist dagi «bitta blok» bilan bir xil).
 *  w — turar maydoni: aholi uylarga shunga mutanosib boʻlinadi. Xonadon rejasi olinmaydi: qoida har tahrirda asosiy oqimda chaqiriladi, reja esa ogʻir hisob */
function multiHouses(doc: Project): Multi[] {
  const m = MULTI.get(doc); if (m) return m;
  const fr = frame(doc.origin), homes = homeIds(doc);
  const bs = doc.buildings.filter(b => b.floors > 0 && !homes.has(b.id) && b.use !== 'yakka').map(b => {
    const r = b.footprint.map(fr.toLocal), xs = r.map(p => p[0]), ys = r.map(p => p[1]), a = b.tiers?.length ? tieredGfa(r, b.floors, b.tiers) / b.floors : area(r);
    return { id: b.id, r, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], w: a * Math.max(0, b.floors - b.nonRes) * resShare(b.use, b.nonRes) };
  });
  const touch: [number, number][] = [];
  bs.forEach((A, i) => { for (let j = i + 1; j < bs.length; j++) { const B = bs[j];
    if (A.bb[0] - 0.5 < B.bb[2] && B.bb[0] - 0.5 < A.bb[2] && A.bb[1] - 0.5 < B.bb[3] && B.bb[1] - 0.5 < A.bb[3] && closest(A.r, B.r).d < 0.5) touch.push([i, j]); } });
  const g = rowGroups(bs.length, touch), by = new Map<number, Multi>();
  bs.forEach((x, i) => { if (!(x.w > 0)) return; const e = by.get(g[i]); if (e) { e.bids.push(x.id); e.w += x.w; } else by.set(g[i], { bids: [x.id], w: x.w }); });
  const out = [...by.values()]; MULTI.set(doc, out); return out;
}
/** Bitta koʻp kvartirali uy: binolari (seksiyalari) va doimiy yashovchilari */
export interface ShelterHouse { bids: string[]; n: number }
/** Pana talabi: 50 kishidan koʻp yashaydigan uylar (big), ularning aholisi va asosiy xona maydoni, m² (0 — majburiy emas) */
export function uaShelterNeed(d: Pick<Derived, 'population' | 'apartments'>, doc: Project): { houses: ShelterHouse[]; big: ShelterHouse[]; n: number; m2: number } {
  const hs = multiHouses(doc), W = hs.reduce((t, h) => t + h.w, 0), all = multiPersons(d, doc);
  const houses = all > 0 ? hs.map(h => ({ bids: h.bids, n: Math.round(all * h.w / W) })) : [], big = houses.filter(h => h.n > UA_SHELTER_MIN), n = big.reduce((t, h) => t + h.n, 0);
  return { houses, big, n, m2: uaShelterArea(n) };
}
/** Pana asosiy xonasi talabi, m² (0 — majburiy emas) */
const uaShelterArea = (persons: number): number => persons > UA_SHELTER_MIN ? Math.ceil(persons * UA_SHELTER_M2 - 1e-9) : 0;
/** Elektromobil joylari talabi (kamida 10 %) */
export const uaEvNeed = (spaces: number): number => spaces > 0 ? Math.ceil(spaces * UA_EV_SHARE - 1e-9) : 0;
