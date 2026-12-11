/**
 * TIA moliyaviy natijasi — 4b (04.12.2026). Tahlil hujjati `claude/feasibility-ekonomika-swot-tahlil-04-12.md`, 7-boʻlim:
 *  · Tushum T = turar joy maydoni × narx + tijorat maydoni × narx + turargoh joylari × joy narxi.
 *    06.12 (B2): turargoh joylarining faqat sotiladigan ulushi (sukut — namuna yarmi, P, `PARK_SOLD0`); ulushi tushumning 15 % idan oshsa — ogohlantirish.
 *    Koʻchirish pul bilan qoplanadi (smetadagi «Koʻchirish kompensatsiyasi») — maydon bilan qoplash varianti keyin; ikkalasi birga emas.
 *  · Xarajat X = smetaning investor ulushi (byudjet qiladigan ijtimoiy obyektlarsiz) + sotuv va reklama (tushumdan foiz, sukutda boʻsh).
 *  · Ikki qatlam (egasi, 04.12): avval **yersiz foyda** F₀ = T − X; ustiga **yer toʻlovi** Y (foydalanuvchi kiritadi): F = F₀ − Y; soliqdan keyin — sof foyda.
 *  · 11.12 (egasi): sotuvdagi QQS — kvartira sotuvi QQS dan ozod emas (Soliq kodeksi, 243-modda roʻyxatida yoʻq), narxlar QQS bilan:
 *    toʻlanadigan QQS = (tushum − QQS li xarajat) × 12/112; QQS siz xarajat — davlat yeri (243-modda 26¹) va aholiga koʻchirish kompensatsiyasi.
 *    Yersiz foyda shundan keyin: F₀ = T − X − QQS. Sukutda yoqiq; oʻchirilsa — QQS siz savdo (bozorda koʻp uchraydi).
 *  · Marja ikki nom bilan: foyda ÷ tushum va foyda ÷ xarajat («rentabellik» soʻzi taʼrifsiz ishlatilmaydi).
 *  · Zararsizlik narxi = (X + Y − turar joydan boshqa tushum) ÷ turar joy maydoni.
 *  · Yerga toʻlash mumkin boʻlgan eng yuqori narx (qoldiq usuli) = F₀ − maqsad marja × T; maqsad kiritilmasa — chiqmaydi.
 *  · Oraliq: past = T past − X yuqori (ehtiyotkor), yuqori = T yuqori − X past.
 * NPV / IRR — yoʻq (egasi, 04.12). Narxi yoʻq tushum turi «—», natija «toʻliq emas». Raqam oʻylab topilmaydi.
 */
import { CLASS0, type Estimate, type PTag, type Tri } from './cost';
import { trust, type Trust } from './trust';

/** Turargoh joyi sotuv narxi, $ (smeta-holat 4.4: urbo.uz, domtut.uz, 2025 — P) */
export const PARK_USD = { lo: 8_000, hi: 20_000, src: 'Yer osti avtoturargoh joyi sotuvi: 8 000–20 000 $ (urbo.uz, domtut.uz eʼlonlari, 2025)', ref: 'urbo.uz · domtut.uz', at: '2025', t: 'P' as PTag };
/** Foyda soligʻi, % (2026-yil stavkasi) */
export const PROFIT_TAX = 15;
/** 06.12 (B1): sotuv va reklama — namuna foiz (P), tushumdan; foydalanuvchi kiritmasa shu (0 kiritsa — yoʻq). Manba: tijorat taklifi (Rossiya, 2024) — tushumning 4,1 % i; UK amaliyoti 2,5–3,5 % (`claude/tia-ekonomika-benchmark-04-12.md`, 2-boʻlim) */
export const SALES_PCT0 = { v: 4, src: 'Namuna (P): tijorat taklifi (Rossiya, 2024) — sotuv va reklama tushumning 4,1 % i; UK viability amaliyoti 2,5–3,5 %. Toshkent uchun manba yoʻq — kompaniya oʻz foizini kiritadi' };
/** 06.12 (B2): turargoh joylarining sotiladigan ulushi, % — namuna (P). Ikki namuna hujjat zid (tijorat taklifi — hammasi sotiladi; KRT master-rejasi — turargoh tushumga kirmaydi);
 *  Toshkent eʼlonlarida yer osti joylar yillar davomida sotilmay qoladi — sukutda yarmi, foydalanuvchi oʻz ulushini kiritadi (0 — turargoh sotilmaydi, 100 — hammasi) */
export const PARK_SOLD0 = { v: 50, src: 'Namuna (P): turargoh joylarining yarmi sotiladi deb olinadi — Toshkentda yer osti joylar toʻliq va eʼlon narxida sotilmaydi; ikki namuna hujjat zid (hammasi / hech biri). Kompaniya oʻz ulushini kiritadi' };
/** turargoh tushumi butun tushumning shu ulushidan oshsa — ogohlantirish (tushum sotilish ulushiga haddan tashqari bogʻliq) */
export const PARK_SHARE_WARN = 0.15;

/** Loyihada: `settings.cost.feas` */
export interface FeasSet {
  /** oʻz narxi, soʻm/m² (turar joy, tijorat) va soʻm/joy (turargoh); yoʻq — bozor narxi (turar — sinf va joy boʻyicha, tijorat — joy boʻyicha noturar narxi, 07.12) */
  saleRes?: number; saleCom?: number; salePark?: number;
  /** turargoh joylarining sotiladigan ulushi, % (sukut — namuna `PARK_SOLD0`, P; 0 — sotilmaydi) */
  parkSold?: number;
  /** yer toʻlovi, soʻm (butun uchastka) */
  land?: number;
  /** sotuv va reklama, tushumdan % (sukut — namuna `SALES_PCT0`, P; 0 — yoʻq) */
  salesPct?: number;
  /** foyda soligʻi, % (sukut 15; 09.12 X2: xorijda — mamlakat stavkasi, OECD) */
  tax?: number;
  /** maqsad marja (foyda ÷ tushum), % — yer uchun eng yuqori narx shundan */
  target?: number;
  /** 11.12: sotuvdagi QQS; false — hisobga olinmaydi (sukut — hisobga olinadi) */
  vatSale?: boolean;
  /** 04.12 (4c): navbatlar boʻyicha yillik oqim (core/cashflow.ts) */
  flow?: import('./cashflow').FlowSet;
}
export interface FeasQty { res: number; com: number; park: number }
export interface RevLine { k: 'res' | 'com' | 'park'; n: string; u: string; q: number; p: Tri | null; sum: Tri | null; t: PTag | 'F'; src: string }
export interface Feas {
  rev: RevLine[]; T: Tri;
  /** 06.12 (B5): turar joy sotuv narxi qaysi joy boʻyicha (null — Toshkent shahri, CMWP sinf narxi) */
  salePlace: string | null;
  /** 06.12 (B7): QQS smetaga qoʻshilganmi */
  vatOn: boolean;
  /** 06.12 (B2): turargoh — loyihadagi joylar, sotiladigan ulush (%), namuna ulushmi (P), tushumdagi ulushi (oʻrta, 0..1; tushum yoʻq — null),
   *  hammasi sotilganda tushum (sezgirlik uchun; narx yoʻq — null), ogohlantirish (ulush > PARK_SHARE_WARN) */
  park: { n: number; sold: number; sample: boolean; share: number | null; full: Tri | null; warn: boolean };
  /** smeta (investor ulushi), sotuv xarajati (null — 0 % kiritilgan), jami xarajat; salesSample — namuna foiz (P), foydalanuvchi kiritmagan */
  cost: Tri; sales: Tri | null; salesPct: number; salesSample: boolean; X: Tri;
  /** 11.12: sotuvdagi QQS — on (katakcha), out — tushum ichidagi, inp — xarajatdan qaytadigan (oʻrta), sum — toʻlanadigan (F₀ oraligʻiga mos);
   *  oʻchiq boʻlsa sum = 0; xorijda — null */
  vat: { on: boolean; rate: number; out: number; inp: number; sum: Tri } | null;
  F0: Tri; land: number | null; F: Tri | null; net: Tri | null; tax: number;
  /** 08.12 (B3): yer toʻlovi sukutdan (Toshkent auksionlari oʻrtachasi, P) — foydalanuvchi kiritmagan; landBook — uning manbasi (kiritilgan boʻlsa — null) */
  landSample: boolean; landBook: { perM2: number; loM2: number; lo: number; m2: number; t: string; src: string } | null;
  /** marja (oʻrta qiymatlar boʻyicha), ulush 0..1; yer kiritilmasa — yersiz foydadan */
  mRev: number | null; mCost: number | null;
  /** zararsizlik narxi, soʻm / m² turar joy */
  breakEven: Tri | null;
  /** yerga eng yuqori narx (qoldiq usuli: yersiz foyda − maqsad marja × tushum), soʻm. 11.12 (egasi: «sukut qolsin + rezidual»): doim hisoblanadi —
   *  maqsad kiritilmasa `TARGET0` (namuna, targetSample); null faqat eski kod uchun */
  maxLand: Tri | null; target: number | null; targetSample: boolean;
  /** narxsiz tushum turlari + kiritilmagan sotuv foizi; 0 — toʻliq (smetaning oʻzi toʻliqligi alohida) */
  unpriced: number; complete: boolean;
  /** 06.12 (B8): ishonch qatori — qaysi tayanch manbali, qaysi namuna (navbatlarsiz; oqim bilan — `withStages`) */
  trust: Trust;
  /** 10.12 (X7): xorijiy loyiha — varaqlarda summalar dollarda, 1 $ = cur soʻm (`costsheet.Cur`); Oʻzbekistonda yoʻq */
  cur?: number;
}

const tri = (lo: number, mid: number, hi: number): Tri => ({ lo, mid, hi });
const one = (v: number): Tri => tri(v, v, v);
const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** 11.12: «Yerga koʻpi bilan» uchun sukut maqsad marja, % (foyda ÷ tushum) — namuna (P): ishlab chiquvchi uchun odatiy chegara, manba emas */
export const TARGET0 = 15;
/** 11.12: QQS stavkasi, % (Soliq kodeksi, 258-modda; 2026) — sotuv narxi ichida */
export const VAT_SALE = 12;
export function feasibility(e: Estimate, q: FeasQty, f: FeasSet = {}): Feas {
  const rev: RevLine[] = [];
  const line = (k: RevLine['k'], n: string, u: string, qq: number, user: number | undefined, book: { p: Tri; t: PTag; src: string } | null) => {
    if (!(qq > 0)) return;
    const p = ok(user) ? one(user) : book?.p ?? null;
    rev.push({ k, n, u, q: qq, p, sum: p ? tri(p.lo * qq, p.mid * qq, p.hi * qq) : null, t: ok(user) ? 'F' : book?.t ?? 'P', src: ok(user) ? '' : book?.src ?? 'Narx topilmadi — oʻz narxingizni kiriting' });
  };
  line('res', 'Turar joy', 'm²', q.res, f.saleRes, e.sale ? { p: e.sale, t: e.saleT ?? CLASS0[e.cls].sale!.t, src: e.saleSrc ?? CLASS0[e.cls].sale!.src } : null);   // 06.12 (B5): tuman narxi
  line('com', 'Tijorat va xizmat koʻrsatish maydonlari', 'm²', q.com, f.saleCom, e.saleCom ? { p: e.saleCom, t: e.saleComT, src: e.saleComSrc } : null);   // 07.12 (S4): noturar narxi joy boʻyicha
  // 06.12 (B2): turargoh — faqat sotiladigan ulushi tushumga kiradi (sukut — namuna yarmi, P); joy narxi — eʼlon (P) yoki oʻz narxi
  const parkSample = !(ok(f.parkSold) && f.parkSold <= 100), psv = parkSample ? PARK_SOLD0.v : f.parkSold!, parkN = Math.max(0, Math.floor(q.park));
  // 09.12 (X1): xorijda Toshkent eʼlon narxi sukut emas — oʻz narxi kiritilmasa «—»
  const parkSold = Math.round(parkN * psv / 100), parkBook = e.intl ? null : { p: tri(PARK_USD.lo * e.rate, (PARK_USD.lo + PARK_USD.hi) / 2 * e.rate, PARK_USD.hi * e.rate), t: PARK_USD.t, src: PARK_USD.src };
  line('park', 'Turargoh joylari', 'joy', parkSold, f.salePark, parkBook);
  const T = rev.reduce((t, r) => (r.sum ? tri(t.lo + r.sum.lo, t.mid + r.sum.mid, t.hi + r.sum.hi) : t), tri(0, 0, 0));
  const parkL = rev.find(r => r.k === 'park'), parkP = ok(f.salePark) ? one(f.salePark) : parkBook?.p ?? null;
  const park: Feas['park'] = { n: parkN, sold: psv, sample: parkSample, share: parkL?.sum && T.mid > 0 ? parkL.sum.mid / T.mid : null,
    full: parkN > 0 && parkP ? tri(parkP.lo * parkN, parkP.mid * parkN, parkP.hi * parkN) : null, warn: false };
  park.warn = (park.share ?? 0) > PARK_SHARE_WARN;
  const salesSample = !(ok(f.salesPct) && f.salesPct <= 100), spv = salesSample ? SALES_PCT0.v : f.salesPct!, sp: number | null = spv > 0 ? spv / 100 : null;
  const sales = sp == null ? null : tri(T.lo * sp, T.mid * sp, T.hi * sp);
  const cost = e.investor, X = sales ? tri(cost.lo + sales.lo, cost.mid + sales.mid, cost.hi + sales.hi) : cost;
  // ehtiyotkor oraliq: past foyda — past tushum va yuqori xarajat
  const P0 = tri(T.lo - X.hi, T.mid - X.mid, T.hi - X.lo);
  // 11.12: sotuvdagi QQS — tushum QQS i − xarajat QQS i; koʻchirish kompensatsiyasi (aholiga) QQS siz, yer F₀ dan keyin. Manfiy boʻlsa 0 (ehtiyotkor)
  const vk = VAT_SALE / (100 + VAT_SALE), vOn = !e.intl && f.vatSale !== false;
  const nv = e.lines.filter(l => l.k === 'kochirish_komp' && l.payer === 'investor' && l.sum).reduce((t, l) => tri(t.lo + l.sum!.lo, t.mid + l.sum!.mid, t.hi + l.sum!.hi), tri(0, 0, 0));
  const pos = (v: number) => Math.max(0, v);
  const V = vOn ? tri(pos((P0.lo + nv.hi) * vk), pos((P0.mid + nv.mid) * vk), pos((P0.hi + nv.lo) * vk)) : tri(0, 0, 0);
  const vat: Feas['vat'] = e.intl ? null : { on: vOn, rate: VAT_SALE, out: T.mid * vk, inp: (X.mid - nv.mid) * vk, sum: V };
  const F0 = tri(P0.lo - V.lo, P0.mid - V.mid, P0.hi - V.hi);
  // 08.12 (B3): yer toʻlovi — kiritilgan (0 — toʻlov yoʻq) yoki sukut (Toshkent auksionlari, P); ehtiyotkor oraliq: past foyda — yuqori yer narxi
  const landIn = ok(f.land) ? f.land : null, lb = landIn == null && e.land ? e.land : null;
  const land = landIn ?? lb?.v ?? null, landLo = lb ? lb.lo : land;
  const F = land == null ? null : tri(F0.lo - land, F0.mid - land, F0.hi - landLo!);
  const landBook: Feas['landBook'] = lb ? { perM2: lb.perM2, loM2: lb.m2 > 0 ? lb.lo / lb.m2 : 0, lo: lb.lo, m2: lb.m2, t: lb.t, src: lb.src } : null;   // lo — butun uchastka, loM2 — 1 m²
  const tax = ok(f.tax) && f.tax <= 100 ? f.tax : e.intl?.tax ?? PROFIT_TAX, k = 1 - tax / 100;   // 09.12 (X2): xorijda — OECD stavkasi
  const after = (v: number) => (v > 0 ? v * k : v);
  const base = F ?? F0, net = tri(after(base.lo), after(base.mid), after(base.hi));
  const cMid = X.mid + (land ?? 0);
  const mRev = T.mid > 0 ? base.mid / T.mid : null, mCost = cMid > 0 ? base.mid / cMid : null;
  const resL = rev.find(r => r.k === 'res'), other = rev.filter(r => r.k !== 'res' && r.sum).reduce((t, r) => tri(t.lo + r.sum!.lo, t.mid + r.sum!.mid, t.hi + r.sum!.hi), tri(0, 0, 0));
  // zararsizlik: sotuv foizi turar joy narxiga bogʻliq — (X₀ + Y − boshqa·(1 − s)) ÷ (maydon · (1 − s))
  // 11.12: QQS bilan zararsizlik — T(1−s) = X₀ + (Y + k·koʻchirish)/(1 − k), k = 12/112
  const s0 = sp ?? 0, L = vOn ? ((land ?? 0) + vk * nv.mid) / (1 - vk) : land ?? 0;   // 06.12: sotuv foizi — namuna yoki kiritilgan; 0 — yoʻq
  const breakEven = resL && s0 < 1 ? tri((cost.lo + L - other.hi * (1 - s0)) / (resL.q * (1 - s0)), (cost.mid + L - other.mid * (1 - s0)) / (resL.q * (1 - s0)), (cost.hi + L - other.lo * (1 - s0)) / (resL.q * (1 - s0))) : null;
  const tIn = ok(f.target) && f.target < 100 ? f.target : null, target = tIn ?? TARGET0;
  const maxLand = tri(F0.lo - T.lo * target / 100, F0.mid - T.mid * target / 100, F0.hi - T.hi * target / 100);
  const unpriced = rev.filter(r => !r.sum).length;
  const out: Omit<Feas, 'trust'> = { rev, T, salePlace: e.salePlace ?? null, vatOn: !!e.vatOn, park, cost, sales, salesPct: spv, salesSample, X, vat, F0, land, landSample: !!lb, landBook, F, net, tax, mRev, mCost, breakEven, maxLand, target, targetSample: tIn == null, unpriced, complete: unpriced === 0 && e.complete };
  return { ...out, trust: trust(e, out as Feas), ...(e.intl ? { cur: e.rate } : {}) };
}
