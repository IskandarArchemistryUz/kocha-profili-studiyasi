/**
 * 10.12 (egasi «ok», maket «Obodonlashtirish smetasi — soddalashtirilgan panel»): smetaning «Obodonlashtirish» boʻlimi 4 guruhda —
 * inshoot ustida (drenaj, filtr, grunt), qoplamalar, maydonchalar, koʻkalamzorlik. Hisob smetaning oʻzidan (`Estimate.lines`):
 * guruh summasi — bandlar yigʻindisi, ulush — qurilish xarajatiga (koʻchirishsiz boʻlimlar yigʻindisi) nisbat.
 * Taqqoslash (Q): obodonlashtirish byudjeti qurilishning 2–3 % i, yoʻllarsiz 1,5–2 % (realty.rbc.ru); koʻkalamzorlashtirish 1,5–3 % (re.hse.ru, 2021).
 */
import type { CostLine, Estimate, Tri } from './cost';

export type ObodGid = 'ug' | 'pave' | 'play' | 'green' | 'boshqa';
export interface ObodGroupDef { id: ObodGid; n: string; sub: string; color: string; ks: string[] }
export const OBOD_GROUPS: ObodGroupDef[] = [
  { id: 'ug', n: 'Inshoot ustida', sub: 'drenaj, filtr va grunt', color: '#0f8a7e', ks: ['inshoot_drenaj', 'inshoot_grunt'] },
  { id: 'pave', n: 'Qoplamalar', sub: 'hovli, yoʻlaklar, yongʻin yoʻlagi', color: '#8a877f', ks: ['hovli_qoplama', 'hovli_yongin'] },
  { id: 'play', n: 'Maydonchalar', sub: 'qoplama va jihozlar', color: '#c0643a', ks: ['maydoncha', 'jihoz_bolalar', 'jihoz_sport'] },
  { id: 'green', n: 'Koʻkalamzorlik', sub: 'maysa va daraxtlar', color: '#7fae5e', ks: ['maysa', 'daraxt'] },
];
const OTHER: ObodGroupDef = { id: 'boshqa', n: 'Boshqa', sub: '', color: '#b9b6ae', ks: [] };
/** bandning qisqa nomi (toʻliq nomi — narx kitobidagi `n`, band ochilganda koʻrinadi) */
export const OBOD_SHORT: Record<string, string> = {
  inshoot_drenaj: 'Drenaj qatlami va filtr', inshoot_grunt: 'Grunt', hovli_qoplama: 'Hovli qoplamasi va yoʻlaklar', hovli_yongin: 'Yongʻin yoʻlagi, 16 t',
  maydoncha: 'Rezina qoplama', jihoz_bolalar: 'Bolalar jihozlari', jihoz_sport: 'Sport jihozlari', maysa: 'Maysa', daraxt: 'Daraxt koʻchati',
};
/** odatiy ulush (Q, qoʻshni bozor): yoʻllarsiz 1,5–2 %; shkala 0–3 % */
export const OBOD_NORM = { lo: 0.015, hi: 0.02, max: 0.03, t: 'Q' as const, src: 'realty.rbc.ru: obodonlashtirish byudjeti qurilishning 2–3 % i, yoʻllarsiz 1,5–2 %; re.hse.ru (2021): koʻkalamzorlashtirish 1,5–3 %' };

export interface ObodGroup extends Omit<ObodGroupDef, 'ks'> { lines: CostLine[]; sum: Tri; /** obodonlashtirish summasidagi ulushi (oʻrta) */ share: number; un: number; stale: number }
export interface ObodSum {
  sum: Tri; groups: ObodGroup[];
  /** qurilish xarajatidagi ulushi (oʻrta qiymatlar): obod ÷ koʻchirishsiz boʻlimlar yigʻindisi; asos 0 boʻlsa null */
  share: number | null;
  /** 1 m² yalpi maydonga (smetaning `perM2` asosi bilan); yalpi maydon yoʻq — null */
  perM2: Tri | null;
  /** grunt qalinligi, m — grunt hajmi ÷ drenaj maydoni (ikkalasi boʻlsa) */
  soil: number | null;
}
const T0: Tri = { lo: 0, mid: 0, hi: 0 };
const add = (a: Tri, b: Tri): Tri => ({ lo: a.lo + b.lo, mid: a.mid + b.mid, hi: a.hi + b.hi });

export function obodSummary(e: Estimate): ObodSum | null {
  const ls = e.lines.filter(l => l.sec === 'obod'); if (!ls.length) return null;
  const sum = ls.reduce((t, l) => (l.sum ? add(t, l.sum) : t), T0);
  const known = new Set(OBOD_GROUPS.flatMap(g => g.ks));
  const defs = [...OBOD_GROUPS, ...(ls.some(l => !known.has(l.k)) ? [OTHER] : [])];
  const groups: ObodGroup[] = defs.map(({ ks, ...g }) => {
    const gl = g.id === 'boshqa' ? ls.filter(l => !known.has(l.k)) : ks.map(k => ls.find(l => l.k === k)).filter((l): l is CostLine => !!l);
    const s = gl.reduce((t, l) => (l.sum ? add(t, l.sum) : t), T0);
    return { ...g, lines: gl, sum: s, share: sum.mid > 0 ? s.mid / sum.mid : 0, un: gl.filter(l => !l.sum).length, stale: gl.filter(l => l.stale).length };
  }).filter(g => g.lines.length);
  const build = e.secs.filter(x => x.id !== 'kochirish').reduce((t, x) => t + x.sum.mid, 0);
  const k = e.perM2 && e.total.mid > 0 ? e.perM2.mid / e.total.mid : 0;
  const dr = ls.find(l => l.k === 'inshoot_drenaj'), gr = ls.find(l => l.k === 'inshoot_grunt');
  return { sum, groups, share: build > 0 ? sum.mid / build : null, perM2: k > 0 ? { lo: sum.lo * k, mid: sum.mid * k, hi: sum.hi * k } : null,
    soil: dr && gr && dr.q > 0 ? Math.round(gr.q / dr.q * 100) / 100 : null };
}
