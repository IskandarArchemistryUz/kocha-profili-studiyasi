/**
 * Qavat rejasida insolyatsiya (dizayn V5): har kvartira — 94–95-band holati, har deraza — uzluksiz quyosh soati.
 * Deraza soatlari «Kvartiralar» qadamidagi hisobdan (windowSun) olinadi; reja tahrir qilinsa ham derazalar (fasad modullari)
 * oʻzgarmaydi — yangi kvartira chegaralari boʻyicha qayta baholanadi. Variantda derazalar boshqa boʻlinadi — matchMods.
 * Yashash xonalari — kvartiraning eng yaxshi yoʻnalishdagi derazalari (evaluateApts bilan bir xil «optimistik» sxema).
 */
import type { Module } from './apartments';
import { badness, roomsNeeded, isWest, UA_INSOL } from './apartments';
import type { RulePlan } from './sectionplan';

export type InsolStatus = 'ok' | 'edge' | 'bad' | 'na';
export interface AptInsol {
  /** RulePlan.apts indeksi */ i: number; rooms: number;
  /** 94-band: kerakli xonalar soni */ need: number; /** talabga yetgan yashash xonalari */ ok: number;
  /** yashash xonalaridagi eng uzun uzluksiz davr, soat */ best: number;
  status: InsolStatus; living: number[];
  /** barcha derazalari shimoliy sektorda (> 290° yoki < 67,5°) — bir tomonlama shimoliy kvartira */ north: boolean;
}
/** chegarada: talabga yetmagan, lekin eng yaxshi xona ≥ 1,5 soat (V5 legendasi) */
export const EDGE_H = 1.5;
/** meʼyor va «chegarada» soati: UZ 2 / 1,5; UA 2,5 / 2 */
export const insolH = (ua: boolean): { need: number; edge: number } => (ua ? { need: UA_INSOL, edge: 2 } : { need: 2, edge: EDGE_H });

export function floorInsol(P: RulePlan, mods: Module[], hours: (m: number) => number | null, need = P.ns === 'UA' ? UA_INSOL : 2): { apts: AptInsol[]; ok: number; total: number } {
  const apts = P.apts.map((a, i): AptInsol => {
    const living = [...a.mods].sort((x, y) => badness(mods[x].az) - badness(mods[y].az)).slice(0, a.rooms);
    const hs = living.map(hours), known = hs.filter((x): x is number => x != null);
    const nd = roomsNeeded(a.rooms, P.ns === 'UA'), ok = known.filter(x => x >= need - 1e-6).length, best = known.length ? Math.max(...known) : 0;
    const north = a.mods.length > 0 && a.mods.every(m => { const z = mods[m].az; return (z > 290 || z < 67.5) && !isWest(z); });
    const status: InsolStatus = !known.length ? 'na' : ok >= nd ? 'ok' : best >= insolH(P.ns === 'UA').edge - 1e-6 ? 'edge' : 'bad';
    return { i, rooms: a.rooms, need: nd, ok, best, status, living, north };
  });
  return { apts, ok: apts.filter(a => a.status === 'ok').length, total: apts.filter(a => a.status !== 'na').length };
}

/** 23.12: hisob qilingan reja (from) va variant (to) derazalari bir devorda boshqa-boshqa boʻlingan — har derazaga shu devorning eng yaqin
 *  hisoblangan derazasi (raqami; yoʻq boʻlsa −1). Farq yarim moduldan oshmaydi, qayta hisob shart emas */
export function matchMods(to: Module[], from: Module[]): number[] {
  if (to === from) return to.map((_, i) => i);
  return to.map(t => { let b = -1, bd = 3.5;
    from.forEach((q, i) => { if (q.blind || Math.abs((q.az - t.az + 540) % 360 - 180) > 2) return; const d = Math.hypot(q.p[0] - t.p[0], q.p[1] - t.p[1]); if (d < bd) { bd = d; b = i; } });
    return b; });
}
