/**
 * 21.12.2026 (egasi: DBN tanlansa ShNQ dan hech narsa ishlamasin): Ukraina loyihasidagi hisob SONLARI — har biri DBN bandi bilan.
 * DBN da qiymati yoʻq koʻrsatkich hisoblanmaydi va NOT_DBN bilan koʻrsatiladi; Oʻzbekiston qiymatiga qaytilmaydi.
 * Oʻzbekiston va xalqaro toʻplam bu fayldan foydalanmaydi (chaqiruvchi projNorm yoki pnUA bilan ajratadi).
 */
import type { Building, Project } from './doc';
import { frame, area, type XY } from './geo';
import { resShare, useDef } from './uses';
import { homeIds } from './lowhome';

/** uk: «Не перевіряється за ДБН» (i18n) */
export const NOT_DBN = 'DBN boʻyicha tekshirilmaydi';
const B = 'ДБН Б.2.2-12:2019', G = 'ДБН В.2.3-15:2007';

/** табл. 8.2: «Території житлової та громадської забудови (житловий мікрорайон, житловий район) — 25» */
export const UA_GREEN = 25;
export const UA_GREEN_SRC = `${B}, табл. 8.2`;
/** п. 6.1.5: «Площу озеленених територій у мікрорайоні слід приймати не менше ніж 6 м2 на одну особу» */
export const UA_GREEN_PP = 6;
/** Kishi boshiga koʻkalamzor, m² (п. 6.1.5): hovli maysasi, park va maydonchalar (30 % gacha) birga — panel, TEP va albom shu bitta sonni oladi */
export const uaGreenPP = (d: { population: number; greenShareTotal: number; greenBase: number }): number => (d.population > 0 ? d.greenShareTotal * d.greenBase / d.population : 0);
/** п. 6.1.5: доріжки та майданчики «сукупно займають максимум 30 % загальної площі кожного ландшафтно-рекреаційного об’єкта» */
export const uaPlayCap = (green: number, pp: number): number => Math.min(pp, green * 0.3 / 0.7);

/** Maydonchadan uygacha, m. табл. 6.4, примітка 1: sport — «на відстані від житла – (10–40) м»; ***: uy hayvonlari sayri — «на відстані не менше ніж 40 м від вікон житлового будинку»; bolalar va kattalar — jadvalda masofa yoʻq, ANDOZA */
export const UA_GAP = { sport: 10, it: 40, andoza: 10 } as const;

/** п. 6.1.15: «виходити з умови розселення одного домогосподарства в окремій житловій одиниці»; п. 6.1.5: «середньому розмірі домогосподарства 2,5 особи» */
export const UA_HOUSEHOLD = 2.5;
/** Bino aholisi: uy — bitta oila; koʻp kvartirali bino — kvartiralar soni (maydon ÷ oʻrtacha kvartira) × 2,5 */
export function uaPeople(doc: Project): (b: Building, r?: XY[]) => number {
  const homes = homeIds(doc), s = doc.settings, fr = frame(doc.origin);
  return (b, r) => {
    if (b.floors <= 0 || resShare(b.use, b.nonRes) <= 0) return 0;
    if (homes.has(b.id)) return UA_HOUSEHOLD;
    return area(r ?? b.footprint.map(fr.toLocal)) * Math.max(0, b.floors - b.nonRes) * resShare(b.use, b.nonRes) * s.netToGross / Math.max(20, s.aptNet || 65) * UA_HOUSEHOLD;
  };
}

/** п. 15.3.1: «завширшки не менше ніж 3,5 м»; «5-7 м для будинків з умовною висотою до 26,5 м включно і 9-11 м … понад 26,5 м» */
export const UA_FIRE = { w: 3.5, lim: 26.5, low: [5, 7], high: [9, 11] } as const;
export const uaFireBand = (H: number): readonly [number, number] => (H > UA_FIRE.lim + 1e-6 ? UA_FIRE.high : UA_FIRE.low);
/** п. 15.3.1: «До житлових будинків висотою 9 поверхів і вище та до громадських будинків, гаражів висотою 5 поверхів і більше проїзди слід передбачати з усіх сторін» */
export const uaFireAllSides = (b: Pick<Building, 'use' | 'floors' | 'z0'>): boolean => (b.z0 ?? 0) + b.floors >= (useDef(b.use).res > 0 ? 9 : 5);

/** ДБН В.2.3-5:2018, табл. 11.1: «Зовнішня стіна будинку і споруди» — крона до 4 м 3,0; понад 4 м 5,0 (kattasi olinadi) */
export const UA_TREE_WALL = 5;
/** ДБН В.2.3-5:2018, табл. 11.1 (п. 11.2), m — [uy devori, qatnov qismi cheti, yoʻlak cheti]. tree: «до осі стовбура дерева», krona 4 m dan katta — 5,0 · 3,0 · 0,7;
 *  bush: «краю чагарника» — 1,0 · 0,5 · 0,5. Kattaroq krona uchun qoʻshimcha masofa jadvalda yoʻq */
export const UA_PLANT: Record<'tree' | 'bush', readonly [number, number, number]> = { tree: [UA_TREE_WALL, 3, 0.7], bush: [1, 0.5, 0.5] };

/** ДБН В.2.3-15:2007, п. 4.6: «виходячи з норми 25 м2 на розрахунковий автомобіль»; табл. 1 — «Розмір земельної ділянки на 1 машиномісце, м2» */
export const UA_LOT_M2 = 25;
export const uaGarageM2 = (levels: number): number => { const n = Math.max(1, Math.round(levels)); return [30, 20, 14, 12, 10, 8][n - 1] ?? 6; };
/** ДБН В.2.3-15:2007, п. 9.8; ДБН В.2.2-40:2018, п. 5.4.1: «не менше ніж 10 % місць (але не менше одного місця)» */
export const uaAcc = (n: number): number => (n > 0 ? Math.max(1, Math.ceil(n * 0.1 - 1e-9)) : 0);
export const UA_PARK_SRC = `${G}, п. 4.6, табл. 1`;

/** ДСП 173-96, п. 4.6 — 2,5 soat (ДБН Б.2.2-12, п. 14.9.2 shu hujjatga yuboradi) */
export const UA_SUN_H = 2.5;

/** п. 6.1.20, 15.3.6: boshi berk yoʻl ≤ 150 m; aylanish — oʻq boʻyicha R ≥ 10 m yoki maydoncha ≥ 12 × 12 m */
export const UA_DEAD = { len: 150, axisR: 10, sq: 12 } as const;

/** табл. 6.6 (рекомендовані): садибна забудова — від 500 м², блокована — від 150 м²; п. 6.1.41: «відстань від межі слід встановлювати не менше 3 м» */
export const UA_PLOT = { sad: 500, blok: 150, side: 3 } as const;

/** ДБН В.2.2-15:2019, п. 10.4: yorugʻlik oʻrni : pol ≥ 1:8 */
export const UA_DAYLIGHT = 8;
/** ДБН В.1.1-7:2016, п. 8.12: ухил до 12 % і висота понад 10 м; ухил понад 12 % і понад 7 м; експлуатована покрівля — завжди */
export const uaRoofRail = (top: number, flat: boolean, used: boolean): boolean => used || top > (flat ? 10 : 7);

/** ДБН Б.2.2-12, дод. Е.1: «За демографією з розрахунковим рівнем забезпеченості» — 1000 kishiga son yoʻq */
export const UA_SOC_SRC = `${B}, дод. Е.1`;
