/**
 * 22.12.2026 (egasi: DBN 1-toʻplam) — Ukraina: pana (укриття) va elektromobil quvvatlash joylari talabi.
 *  - Закон України № 3038-VI, ст. 31 ч. 10: koʻp kvartirali uyda doimiy yashovchilar 50 kishidan koʻp boʻlsa — pana majburiy;
 *  - ДБН В.2.2-5:2023, п. 6.18: turar joy binosi panasi doimiy yashovchilarning 100 % ini sigʻdiradi; п. 7.3.1, дод. Б — asosiy xona 0,6 m²/kishi;
 *  - ДБН Б.2.2-12:2019 (Зміна № 1), п. 10.8.34: joylarning kamida 10 % — elektromobil quvvatlash uchun.
 * Faqat UA toʻplami (norms/ua, core/tep) ishlatadi.
 */
import type { Derived } from './derive';
import type { Project } from './doc';
import { homeIds } from './lowhome';
import { useDef } from './uses';

export const UA_SHELTER_M2 = 0.6, UA_SHELTER_MIN = 50, UA_EV_SHARE = 0.1;

/** Koʻp kvartirali uylardagi doimiy yashovchilar (yakka va bloklangan uylar — ayiriladi): aholi × koʻp kvartirali xonadonlar ulushi */
export function uaShelterPersons(d: Pick<Derived, 'population' | 'apartments'>, doc: Project): number {
  if (!(d.apartments > 0) || !(d.population > 0)) return 0;
  const homes = homeIds(doc), houses = doc.buildings.filter(b => b.floors > 0 && homes.has(b.id) && useDef(b.use).res > 0).length;
  const multi = doc.buildings.some(b => b.floors > 0 && !homes.has(b.id) && b.use !== 'yakka' && useDef(b.use).res > 0);
  return multi ? d.population * Math.max(0, d.apartments - houses) / d.apartments : 0;
}
/** Pana asosiy xonasi talabi, m² (0 — majburiy emas) */
export const uaShelterArea = (persons: number): number => persons > UA_SHELTER_MIN ? Math.ceil(persons * UA_SHELTER_M2 - 1e-9) : 0;
/** Elektromobil joylari talabi (kamida 10 %) */
export const uaEvNeed = (spaces: number): number => spaces > 0 ? Math.ceil(spaces * UA_EV_SHARE - 1e-9) : 0;
