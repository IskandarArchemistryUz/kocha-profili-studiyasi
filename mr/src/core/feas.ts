/**
 * TIA moliyaviy natijasi — 4b (04.12.2026). Tahlil hujjati `claude/feasibility-ekonomika-swot-tahlil-04-12.md`, 7-boʻlim:
 *  · Tushum T = turar joy maydoni × narx + tijorat maydoni × narx + turargoh joylari × joy narxi.
 *    Koʻchirish pul bilan qoplanadi (smetadagi «Koʻchirish kompensatsiyasi») — maydon bilan qoplash varianti keyin; ikkalasi birga emas.
 *  · Xarajat X = smetaning investor ulushi (byudjet qiladigan ijtimoiy obyektlarsiz) + sotuv va reklama (tushumdan foiz, sukutda boʻsh).
 *  · Ikki qatlam (egasi, 04.12): avval **yersiz foyda** F₀ = T − X; ustiga **yer toʻlovi** Y (foydalanuvchi kiritadi): F = F₀ − Y; soliqdan keyin — sof foyda.
 *  · Marja ikki nom bilan: foyda ÷ tushum va foyda ÷ xarajat («rentabellik» soʻzi taʼrifsiz ishlatilmaydi).
 *  · Zararsizlik narxi = (X + Y − turar joydan boshqa tushum) ÷ turar joy maydoni.
 *  · Yerga toʻlash mumkin boʻlgan eng yuqori narx (qoldiq usuli) = F₀ − maqsad marja × T; maqsad kiritilmasa — chiqmaydi.
 *  · Oraliq: past = T past − X yuqori (ehtiyotkor), yuqori = T yuqori − X past.
 * NPV / IRR — yoʻq (egasi, 04.12). Narxi yoʻq tushum turi «—», natija «toʻliq emas». Raqam oʻylab topilmaydi.
 */
import { CLASS0, type Estimate, type PTag, type Tri } from './cost';

/** Turargoh joyi sotuv narxi, $ (smeta-holat 4.4: urbo.uz, domtut.uz, 2025 — P) */
export const PARK_USD = { lo: 8_000, hi: 20_000, src: 'Yer osti avtoturargoh joyi sotuvi: 8 000–20 000 $ (urbo.uz, domtut.uz eʼlonlari, 2025)', ref: 'urbo.uz · domtut.uz', at: '2025', t: 'P' as PTag };
/** Foyda soligʻi, % (2026-yil stavkasi) */
export const PROFIT_TAX = 15;
/** 06.12 (B1): sotuv va reklama — namuna foiz (P), tushumdan; foydalanuvchi kiritmasa shu (0 kiritsa — yoʻq). Manba: tijorat taklifi (Rossiya, 2024) — tushumning 4,1 % i; UK amaliyoti 2,5–3,5 % (`claude/tia-ekonomika-benchmark-04-12.md`, 2-boʻlim) */
export const SALES_PCT0 = { v: 4, src: 'Namuna (P): tijorat taklifi (Rossiya, 2024) — sotuv va reklama tushumning 4,1 % i; UK viability amaliyoti 2,5–3,5 %. Toshkent uchun manba yoʻq — kompaniya oʻz foizini kiritadi' };

/** Loyihada: `settings.cost.feas` */
export interface FeasSet {
  /** oʻz narxi, soʻm/m² (turar joy, tijorat) va soʻm/joy (turargoh); yoʻq — bozor narxi (turar — sinf boʻyicha, tijorat — yoʻq) */
  saleRes?: number; saleCom?: number; salePark?: number;
  /** yer toʻlovi, soʻm (butun uchastka) */
  land?: number;
  /** sotuv va reklama, tushumdan % (sukut — namuna `SALES_PCT0`, P; 0 — yoʻq) */
  salesPct?: number;
  /** foyda soligʻi, % (sukut 15) */
  tax?: number;
  /** maqsad marja (foyda ÷ tushum), % — yer uchun eng yuqori narx shundan */
  target?: number;
  /** 04.12 (4c): navbatlar boʻyicha yillik oqim (core/cashflow.ts) */
  flow?: import('./cashflow').FlowSet;
}
export interface FeasQty { res: number; com: number; park: number }
export interface RevLine { k: 'res' | 'com' | 'park'; n: string; u: string; q: number; p: Tri | null; sum: Tri | null; t: PTag | 'F'; src: string }
export interface Feas {
  rev: RevLine[]; T: Tri;
  /** smeta (investor ulushi), sotuv xarajati (null — 0 % kiritilgan), jami xarajat; salesSample — namuna foiz (P), foydalanuvchi kiritmagan */
  cost: Tri; sales: Tri | null; salesPct: number; salesSample: boolean; X: Tri;
  F0: Tri; land: number | null; F: Tri | null; net: Tri | null; tax: number;
  /** marja (oʻrta qiymatlar boʻyicha), ulush 0..1; yer kiritilmasa — yersiz foydadan */
  mRev: number | null; mCost: number | null;
  /** zararsizlik narxi, soʻm / m² turar joy */
  breakEven: Tri | null;
  /** yerga eng yuqori narx (maqsad marja bilan), soʻm; maqsad yoʻq — null */
  maxLand: Tri | null; target: number | null;
  /** narxsiz tushum turlari + kiritilmagan sotuv foizi; 0 — toʻliq (smetaning oʻzi toʻliqligi alohida) */
  unpriced: number; complete: boolean;
}

const tri = (lo: number, mid: number, hi: number): Tri => ({ lo, mid, hi });
const one = (v: number): Tri => tri(v, v, v);
const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

export function feasibility(e: Estimate, q: FeasQty, f: FeasSet = {}): Feas {
  const rev: RevLine[] = [];
  const line = (k: RevLine['k'], n: string, u: string, qq: number, user: number | undefined, book: { p: Tri; t: PTag; src: string } | null) => {
    if (!(qq > 0)) return;
    const p = ok(user) ? one(user) : book?.p ?? null;
    rev.push({ k, n, u, q: qq, p, sum: p ? tri(p.lo * qq, p.mid * qq, p.hi * qq) : null, t: ok(user) ? 'F' : book?.t ?? 'P', src: ok(user) ? '' : book?.src ?? 'Narx topilmadi — oʻz narxingizni kiriting' });
  };
  line('res', 'Turar joy', 'm²', q.res, f.saleRes, e.sale ? { p: e.sale, t: CLASS0[e.cls].sale!.t, src: CLASS0[e.cls].sale!.src } : null);
  line('com', 'Tijorat va xizmat koʻrsatish maydonlari', 'm²', q.com, f.saleCom, null);
  line('park', 'Turargoh joylari', 'joy', q.park, f.salePark, { p: tri(PARK_USD.lo * e.rate, (PARK_USD.lo + PARK_USD.hi) / 2 * e.rate, PARK_USD.hi * e.rate), t: PARK_USD.t, src: PARK_USD.src });
  const T = rev.reduce((t, r) => (r.sum ? tri(t.lo + r.sum.lo, t.mid + r.sum.mid, t.hi + r.sum.hi) : t), tri(0, 0, 0));
  const salesSample = !(ok(f.salesPct) && f.salesPct <= 100), spv = salesSample ? SALES_PCT0.v : f.salesPct!, sp: number | null = spv > 0 ? spv / 100 : null;
  const sales = sp == null ? null : tri(T.lo * sp, T.mid * sp, T.hi * sp);
  const cost = e.investor, X = sales ? tri(cost.lo + sales.lo, cost.mid + sales.mid, cost.hi + sales.hi) : cost;
  // ehtiyotkor oraliq: past foyda — past tushum va yuqori xarajat
  const F0 = tri(T.lo - X.hi, T.mid - X.mid, T.hi - X.lo);
  const land = ok(f.land) ? f.land : null, F = land == null ? null : tri(F0.lo - land, F0.mid - land, F0.hi - land);
  const tax = ok(f.tax) && f.tax <= 100 ? f.tax : PROFIT_TAX, k = 1 - tax / 100;
  const after = (v: number) => (v > 0 ? v * k : v);
  const base = F ?? F0, net = tri(after(base.lo), after(base.mid), after(base.hi));
  const cMid = X.mid + (land ?? 0);
  const mRev = T.mid > 0 ? base.mid / T.mid : null, mCost = cMid > 0 ? base.mid / cMid : null;
  const resL = rev.find(r => r.k === 'res'), other = rev.filter(r => r.k !== 'res' && r.sum).reduce((t, r) => tri(t.lo + r.sum!.lo, t.mid + r.sum!.mid, t.hi + r.sum!.hi), tri(0, 0, 0));
  // zararsizlik: sotuv foizi turar joy narxiga bogʻliq — (X₀ + Y − boshqa·(1 − s)) ÷ (maydon · (1 − s))
  const s0 = sp ?? 0, L = land ?? 0;   // 06.12: sotuv foizi — namuna yoki kiritilgan; 0 — yoʻq
  const breakEven = resL && s0 < 1 ? tri((cost.lo + L - other.hi * (1 - s0)) / (resL.q * (1 - s0)), (cost.mid + L - other.mid * (1 - s0)) / (resL.q * (1 - s0)), (cost.hi + L - other.lo * (1 - s0)) / (resL.q * (1 - s0))) : null;
  const target = ok(f.target) && f.target < 100 ? f.target : null;
  const maxLand = target == null ? null : tri(F0.lo - T.lo * target / 100, F0.mid - T.mid * target / 100, F0.hi - T.hi * target / 100);
  const unpriced = rev.filter(r => !r.sum).length;
  return { rev, T, cost, sales, salesPct: spv, salesSample, X, F0, land, F, net, tax, mRev, mCost, breakEven, maxLand, target, unpriced, complete: unpriced === 0 && e.complete };
}
