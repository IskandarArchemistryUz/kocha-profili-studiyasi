/**
 * 08.12: TIA (feasibility) rejimi — ekonomika yuqori darajada, rus KRT master-rejasi namunasi kabi bitta varaq
 * (egasi 08.12, 08:11 va 08:17; tahlil — `claude/feasibility-ekonomika-swot-tahlil-04-12.md`, 2-boʻlim).
 *
 * Namuna (Nijniy Novgorod KRT, 44-bet; metodik tavsiyalar 3.3.8): xarajat satrlari — koʻchirish va buzish, muhandislik tarmoqlari,
 * obodonlashtirish, tutash koʻcha-yoʻl tarmogʻi, qurilish, jami; daromad; soliqqacha foyda; rentabellik = foyda ÷ xarajat;
 * majburiyatlar taqsimoti (byudjet hisobidan — maktab). Namunada yoʻq, Labda bor (egasi tavsiyani qabul qildi): yumshoq xarajatlar
 * (loyiha, nazorat, boshqaruv, sotuv) alohida satr — usiz foyda oshib chiqadi.
 *
 * Hisob — batafsil smeta bilan **bir xil** (`Estimate` + `Feas`): faqat bandlar 6 satrga yigʻiladi, raqam oʻzgarmaydi —
 * etalon ikkala rejimni bitta raqamlar bilan qoʻriqlaydi. Pul oqimi va sezgirlik TIA rejimida koʻrsatilmaydi (namunada yoʻq).
 */
import type { Estimate, Tri, CostLine } from './cost';
import type { Feas } from './feas';

export type TiaK = 'kochirish' | 'tarmoq' | 'obod' | 'kocha' | 'qurilish' | 'yumshoq';
export const TIA_NAME: Record<TiaK, string> = {
  kochirish: 'Koʻchirish va buzish',
  tarmoq: 'Muhandislik tarmoqlari',
  obod: 'Obodonlashtirish va yer ishlari',
  kocha: 'Tutash koʻchalar',
  qurilish: 'Qurilish (binolar, yer osti qismi, turargoh)',
  yumshoq: 'Loyiha, nazorat, boshqaruv va sotuv',
};
export const TIA_ORDER: TiaK[] = ['kochirish', 'tarmoq', 'obod', 'kocha', 'qurilish', 'yumshoq'];

export interface TiaLine {
  k: TiaK; n: string; sum: Tri;
  /** narxi yoʻq (summaga kirmagan) bandlar soni — satr «toʻliq emas» */
  un: number;
  /** jami xarajatdagi ulushi (oʻrta qiymat, 0..1) */
  share: number;
}
export interface Tia {
  lines: TiaLine[];
  /** investor xarajati = satrlar yigʻindisi (= `Feas.X`) */
  X: Tri;
  /** byudjet hisobidan quriladigan obyektlar (majburiyatlar taqsimoti; investor xarajatiga kirmaydi) */
  budget: { n: string; sum: Tri }[];
  budgetSum: Tri;
  T: Tri; /** 11.12: sotuvdagi QQS (feas bilan bir xil) */ vat: import('./feas').Feas['vat']; F0: Tri; land: number | null; landSample: boolean; F: Tri | null; net: Tri | null; tax: number;
  /** rentabellik: foyda ÷ xarajat (namuna taʼrifi, yer bilan) va foyda ÷ tushum */
  mCost: number | null; mRev: number | null;
  complete: boolean;
  /** 11.12 (albom 9-A): narxi topilmagan investor bandlari va foizlar (nomlari) — varaqdagi «Smetaga kirmagan» */
  missing: string[];
}

const tri = (lo: number, mid: number, hi: number): Tri => ({ lo, mid, hi });
const plus = (a: Tri, b: Tri): Tri => tri(a.lo + b.lo, a.mid + b.mid, a.hi + b.hi);
const ZERO = tri(0, 0, 0);
/** turargoh inshootlari «koʻchalar» boʻlimida — TIA da qurilishga */
const PARK_KEYS = new Set(['turargoh_stilobat', 'turargoh_kop', 'turargoh_ochiq']);

/** Smeta bandi → TIA satri */
export function tiaGroup(l: Pick<CostLine, 'k' | 'sec'>): Exclude<TiaK, 'yumshoq'> {
  switch (l.sec) {
    case 'kochirish': return 'kochirish';
    case 'tarmoq': return 'tarmoq';
    case 'obod': case 'yer': return 'obod';
    case 'kocha': return PARK_KEYS.has(l.k) ? 'qurilish' : 'kocha';
    default: return 'qurilish';   // bino, yerosti
  }
}

/** Batafsil hisobdan TIA satrlari: investor bandlari 5 satrga, ustamalar va sotuv xarajati — «yumshoq» satrga; byudjet — alohida */
export function tia(e: Estimate, f: Feas): Tia {
  const sums = new Map<TiaK, Tri>(TIA_ORDER.map(k => [k, ZERO])), un = new Map<TiaK, number>(TIA_ORDER.map(k => [k, 0]));
  const budget: Tia['budget'] = [];
  for (const l of e.lines) {
    if (l.payer === 'byudjet') { if (l.sum) budget.push({ n: l.n, sum: l.sum }); continue; }
    const g = tiaGroup(l);
    if (l.sum) sums.set(g, plus(sums.get(g)!, l.sum)); else un.set(g, un.get(g)! + 1);
  }
  // ustamalar (loyiha, nazorat, boshqaruv, ekspertiza, kutilmagan, QQS) — butun smetadan; sotuv xarajati — tushumdan
  let soft = e.pct.reduce((t, p) => (p.sum ? plus(t, p.sum) : t), ZERO);
  if (f.sales) soft = plus(soft, f.sales);
  sums.set('yumshoq', soft); un.set('yumshoq', e.pct.filter(p => p.on && p.sum == null).length);
  const X = TIA_ORDER.reduce((t, k) => plus(t, sums.get(k)!), ZERO);
  // 10.12 (TIK): koʻchirish va tutash koʻchalar TIK rejimida smetaga kirmaydi (`cost.ts tikQuantities`) — boʻsh satr chizilmaydi
  const keep = (k: TiaK) => !(k === 'kochirish' || k === 'kocha') || sums.get(k)!.hi > 0 || un.get(k)! > 0;
  const lines: TiaLine[] = TIA_ORDER.filter(keep).map(k => ({ k, n: TIA_NAME[k], sum: sums.get(k)!, un: un.get(k)!, share: X.mid > 0 ? sums.get(k)!.mid / X.mid : 0 }));
  const budgetSum = budget.reduce((t, b) => plus(t, b.sum), ZERO);
  const missing = [...e.lines.filter(l => l.payer !== 'byudjet' && !l.sum).map(l => l.n), ...e.pct.filter(p => p.on && p.sum == null).map(p => p.n)];
  return { lines, X, budget, budgetSum, T: f.T, vat: f.vat, F0: f.F0, land: f.land, landSample: f.landSample, F: f.F, net: f.net, tax: f.tax, mCost: f.mCost, mRev: f.mRev, complete: f.complete, missing };
}
