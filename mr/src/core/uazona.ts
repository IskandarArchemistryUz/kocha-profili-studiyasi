/**
 * 22.12.2026 (egasi: DBN 2-toʻplam, 8-qabul testi) — Ukrainaning fizik-geografik zonalari va turar joyda kishi boshiga koʻkalamzor talabi.
 *  - ДБН Б.2.2-12:2019, табл. 8.1, «Житлових районів, мікрорайонів», від 10 тис. осіб, м²/особу: І–ІІ зони 6, ІІІ 6, ІV 7, V va VI 8;
 *  - п. 8.1.3: zona — додаток А (обов’язковий) xaritasi boʻyicha. data/ua-zona.json shu xaritadan raqamlashtirilgan (tools/chegara/ua_zona.py),
 *    xatosi oʻrtacha 3 km, eng koʻpi 8 km: shuning uchun talab oʻzgaradigan chiziqqa 10 km dan yaqin joyda ikkala zona ham koʻrsatiladi;
 *  - п. 6.1.5: «не менше ніж 6 м2 на одну особу» — zonadan qatʼi nazar.
 * Faqat UA toʻplami (norms/ua, core/tep) ishlatadi.
 */
import data from '../data/ua-zona.json';
import type { Project } from './doc';
import { UA_GREEN_PP } from './uanum';

const IDS = ['I', 'II', 'III', 'IV', 'V', 'VI'] as const;
export type UaZone = typeof IDS[number];
/** 8.1-jadval ustunlari: zona nomi va talab, m²/kishi */
export const UA_ZONES: Readonly<Record<UaZone, { name: string; green: number }>> = {
  I: { name: 'aralash va keng bargli oʻrmonlar', green: 6 }, II: { name: 'aralash va keng bargli oʻrmonlar', green: 6 }, III: { name: 'oʻrmon-dasht', green: 6 },
  IV: { name: 'dasht', green: 7 }, V: { name: 'Karpat togʻlari', green: 8 }, VI: { name: 'Qrim togʻlari', green: 8 },
};
const NEAR_KM = 10;

/** Halqa — [x0, y0, x1, y1, …], birlik 1/q gradus (faylda birinchi nuqtadan keyingilari — farqlar) */
let R: Record<UaZone, number[]> | null = null;
function rings(): Record<UaZone, number[]> {
  return R ??= Object.fromEntries(IDS.map(z => { const o = data[z].slice(); for (let i = 2; i < o.length; i++) o[i] += o[i - 2]; return [z, o]; })) as Record<UaZone, number[]>;
}
/** Koordinata (uzunlik, kenglik) → zona; Ukrainadan 12 km dan uzoqda — null */
export function uaZoneAt(lng: number, lat: number): UaZone | null {
  const x = lng * data.q, y = lat * data.q;
  return IDS.find(z => {
    const r = rings()[z]; let c = false;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
    return c;
  }) ?? null;
}
/** Nuqtadan zona chegarasigacha, km */
function zoneKm(z: UaZone, lng: number, lat: number): number {
  const r = rings()[z], ky = 111.2 / data.q, kx = ky * Math.cos(lat * Math.PI / 180), X = (i: number) => (r[i] - lng * data.q) * kx, Y = (i: number) => (r[i + 1] - lat * data.q) * ky;
  let m = Infinity;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ax = X(j), ay = Y(j), dx = X(i) - ax, dy = Y(i) - ay, t = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(ax + dx * t, ay + dy * t));
  }
  return m;
}

export interface GreenNeed { zone: UaZone | null; /** talab, m²/kishi */ need: number; /** 10 km ichidagi talabi boshqa zona (need — ikkisining kattasi) */ near?: UaZone }
/** Turar joy tumani va mikrorayon uchun koʻkalamzor talabi. Xaritadan tashqarida zona yoʻq — п. 6.1.5 */
export function uaGreenNeed([lng, lat]: readonly [number, number]): GreenNeed {
  const zone = uaZoneAt(lng, lat); if (!zone) return { zone, need: UA_GREEN_PP };
  const own = UA_ZONES[zone].green;
  const near = IDS.filter(z => UA_ZONES[z].green !== own).map(z => ({ z, km: zoneKm(z, lng, lat) })).filter(x => x.km <= NEAR_KM).sort((a, b) => a.km - b.km)[0]?.z;
  return near ? { zone, need: Math.max(own, UA_ZONES[near].green), near } : { zone, need: own };
}
/** TEP izohi: manba va talab */
export const uaGreenNote = (doc: Pick<Project, 'origin'>): string => { const n = uaGreenNeed(doc.origin); return `ДБН Б.2.2-12:2019, ${n.zone ? 'табл. 8.1' : 'п. 6.1.5'}: ≥ ${n.need}`; };
