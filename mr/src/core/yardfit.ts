/**
 * Hovlidagi ochiq (yer usti) joylar — bitta hisob (22.12.2026; yer osti va stilobat uchun — core/garagefit).
 *
 * Generator, muharrir va panel izohlari shu natijaga tayanadi: joylar soni, kirish yoʻli va kamomad chizilgan rejadan (core/yardlot) olinadi.
 * NORMA: binolardan masofa — ShNQ 2.07.01-23, 418-band, 30-jadval (Ukraina toʻplamida DBN jadvali; xalqaro toʻplamda 3 m, ANDOZA);
 * chiqish burchakdan ≥ 20 m — 414-band; kirish yoʻli 5,5 m — ShNQ 2.07.06-24, 106-band. ANDOZA: joylar hovlining koʻpi bilan 35 % ida.
 */
import type { XY } from './geo';
import { M2_PER, needNote } from './garagefit';
import { CAP_COL_NAME, COL_MAX, obsNeed, type T30Obs } from './mlpark';
import { PARK_MOD, stallGross, sumNeed, type ParkModule } from './parking';
import { area, dist } from './parkgeo';
import { hasGate, yardLot, type YardAsk, type YardLot } from './yardlot';
import { EXIT_MIN } from './yardroad';

export interface YardBld extends T30Obs { /** arka: ostidan yoʻl oʻtadi */ pass?: boolean }
export interface YardFitAsk {
  /** daha chegarasi — koʻcha shu yerda */ block: XY[]; /** joylar uchun ruxsat etilgan kontur */ A: XY[]; blds: YardBld[]; mod: ParkModule;
  /** 29-jadval qismlari; null — talab yoʻq (xalqaro toʻplam) */ parts: Record<string, number> | null;
  /** true — talabgacha, false — sigʻimicha */ fit: boolean; /** koʻpi bilan shuncha joy; berilmasa — hovlining 35 % i (savdo markazida — ∞) */ most?: number;
  norms?: 'UZ' | 'UA' | 'intl'; /** daha qirrasi koʻchaga qaraydimi (yoʻq — hammasi) */ street?: boolean[];
}
export interface YardFit { P: YardLot | null; need: number | null; notes: string[] }

/** joylar hovlining shuncha ulushida; 30-jadval masofasiga zaxira, m (reja aniq geometriyada, 0,2 m — chizma yaxlitlashi uchun); jadvalda yoʻq toʻsiqdan masofa, m (ANDOZA) */
export const YARD_SHARE = 0.35;
const SPARE = 0.2, PLAIN = 3, num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

export function fitYard(q: YardFitAsk): YardFit {
  const M = PARK_MOD[q.mod], intl = q.norms === 'intl', need = q.parts ? sumNeed(q.parts) : null, notes: string[] = [];
  const free = Math.max(0, area(q.A) - q.blds.reduce((t, b) => t + (b.terr || b.pass ? 0 : area(b.ring)), 0)), cap = q.most ?? Math.floor(free * YARD_SHARE / stallGross(q.mod)), want = Math.min(cap, q.fit && need != null ? need : Infinity);
  const buf = (b: YardBld) => (c: number) => { const n = intl ? null : obsNeed(b, c, q.norms === 'UA'); return n == null ? PLAIN : n + SPARE; };
  const ask: YardAsk = { block: q.block, A: q.A, mod: q.mod, want: Math.max(3, want), obs: q.blds.map(b => ({ ring: b.ring, buf: buf(b), ...(b.pass || b.terr ? { pass: true } : {}) })), ...(q.street ? { street: q.street } : {}) };
  let P = want > 0 ? yardLot(ask) : null;
  if (P && P.n > want) P = { ...P, n: want, stalls: P.stalls.slice(0, want), islands: [...P.islands, ...P.stalls.slice(want)] };   // 1–2 joylik talab
  if (!P) {
    if (want > 0) notes.push(hasGate(ask) ? 'Yer usti avtoturargoh uchun hovlida joy yoʻq — yer osti variantini tanlang' : 'Hovliga avtomobil kira olmaydi: koʻcha tomonda 5,7 m li oʻtish yoki arka yoʻq — oʻtish qoldiring yoki yer osti variantini tanlang');
  } else {
    if (!intl && want > P.n && P.n === COL_MAX[P.col]) notes.push(`30-jadval (418-band): ochiq avtoturargoh ${CAP_COL_NAME[P.col]} joy guruhi boʻyicha binolardan meʼyoriy masofada joylandi; kattaroq guruh uchun masofa oshadi va hovliga sigʻmaydi`);
    notes.push(`Avtoturargoh (Yer usti): ${P.n} joy (${M.name}, ${num(M.W)} × ${num(M.L)} m, boʻlak ${num(M.A)} m)`);
    const far = Math.min(...P.exits.map(e => Math.min(...q.block.map(p => dist(p, e)))));
    notes.push(far >= EXIT_MIN - 0.1 ? `Kirish yoʻli: ${num(P.len)} m, eni 5,5 m (ShNQ 2.07.06-24, 106-band); chiqish kvartal burchagidan ≥ 20 m (ShNQ 2.07.01-23, 414-band)`
      : `Kirish yoʻli: ${num(P.len)} m, eni 5,5 m (ShNQ 2.07.06-24, 106-band); chiqish kvartal burchagidan ${num(far)} m — chorraha boʻlsa kamida 20 m kerak (ShNQ 2.07.01-23, 414-band), qirra bunga yetmaydi`);
  }
  if (need) {
    notes.push(needNote(q.parts!)); const n = P?.n ?? 0;
    if (n < need) notes.push(`Yetishmaydi: ${need - n} joy — yer osti avtoturargoh (≈ ${Math.ceil((need - n) / Math.max(1, Math.floor(area(q.A) / M2_PER)))} sath) yoki «Avtoturargoh» yer uchastkasi kerak`);
  }
  return { P, need, notes };
}
