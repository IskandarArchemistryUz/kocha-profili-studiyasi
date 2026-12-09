/**
 * 09.12 (X2; egasi 08.12, 19:45 — «sotuv narxi sukutda mamlakat yoki shahar oʻrtachasi, P»; 09.12 tanlovi — «Rasmiy statistika»,
 * «Ha, OECD»): xorijiy loyihada sotuv narxi va foyda soligʻi sukuti. Metodika — loyiha hujjati
 * `claude/xalqaro-ekonomika-metodika-08-12.md`, 3- va 5-boʻlim.
 *
 * Sotuv narxi — faqat rasmiy statistika (davlat statistika yoki kadastr idorasi raqami, nashr orqali; M). Numbeo va Global Property
 * Guide ishlatilmaydi (tijorat litsenziyasi kerak). Hozircha uch mamlakat: Qozogʻiston (birinchi xorijiy etalon — Olmaota),
 * Qirgʻiziston, Tojikiston. Boshqa mamlakatda sukut yoʻq — natija xarajat, zararsizlik narxi va yerga eng yuqori narx;
 * foydalanuvchi oʻz narxini kiritadi.
 * Usul (P, Lab — Oʻzbekistondagi `market.ts` bilan bir xil):
 *  · uchastkaga eng yaqin shahar (≤ `NEAR_KM`) narxi; yoʻq boʻlsa — mamlakat oʻrtachasi (eʼlon qilingan boʻlsa, P); u ham yoʻq — sukut yoʻq;
 *  · mahalliy valyuta → dollar: milliy bank rasmiy kursi (sana bilan) → soʻm: loyiha kursi (asosiy valyuta xorijda — dollar);
 *  · komfort oraligʻi: birlamchi bozor oʻrtachasi (`seg: 'new'`) — ±10 %; umumiy oʻrtacha (asosan ikkilamchi, `seg: 'all'`) —
 *    [d; 1,2 × d] (yangi uy oʻrtachadan ≤ 20 % yuqori, Toshkentdagi kabi);
 *  · boshqa sinflar — komfort × sinf nisbati (CMWP sinf oʻrtalari, `CLASS0`), P.
 * Raqam oʻylab topilmaydi: har qiymatda idora, davr va nashr.
 */
import { CLASS0, type ClassRange, type HousingClass } from './cost';
import type { MarketSale } from './market';

export type Cur = 'KZT' | 'KGS' | 'TJS';
/** Milliy bank rasmiy kursi: 1 $ = v mahalliy birlik */
export const FX: Record<Cur, { v: number; sym: string; at: string; src: string }> = {
  KZT: { v: 456.93, sym: '₸', at: '2026-11-30', src: 'Qozogʻiston Milliy banki rasmiy kursi, 30.11.2026' },
  KGS: { v: 87.45, sym: 'som', at: '2026-11-26', src: 'Qirgʻiziston Milliy banki rasmiy kursi, 26.11.2026' },
  TJS: { v: 9.3274, sym: 'TJS', at: '2026-12-03', src: 'Tojikiston Milliy banki rasmiy kursi, 03.12.2026' },
};
export interface IntlSrc { cc: string; cur: Cur; seg: 'new' | 'all'; at: string; src: string; ref: string }
export const SALE_SRC: Record<'KZ' | 'KG' | 'KG_OSH' | 'TJ', IntlSrc> = {
  KZ: { cc: 'KZ', cur: 'KZT', seg: 'new', at: '2026-10', ref: 'stat.gov.kz · zakon.kz',
    src: 'Qozogʻiston Milliy statistika byurosi (Strategik rejalashtirish va islohotlar agentligi): birlamchi uy-joy (yangi uy), 1 m² oʻrtacha narxi, 2026-yil oktyabr (zakon.kz, 09.11.2026)' },
  KG: { cc: 'KG', cur: 'KGS', seg: 'all', at: '2026-09', ref: 'kadastr agentligi · economist.kg',
    src: 'Qirgʻiziston Yer resurslari, kadastr, geodeziya va kartografiya davlat agentligi: kvartiralar, 1 m² oʻrtacha narxi (yangi va ikkilamchi), 2026-yil sentyabr (economist.kg, 09.11.2026)' },
  KG_OSH: { cc: 'KG', cur: 'KGS', seg: 'all', at: '2026-09', ref: 'kadastr agentligi · 24.kg',
    src: 'Qirgʻiziston Yer resurslari, kadastr, geodeziya va kartografiya davlat agentligi: Oʻsh shahri kvartiralari, 1 m² oʻrtacha narxi, 2026-yil sentyabr (24.kg, 01.12.2026)' },
  TJ: { cc: 'TJ', cur: 'TJS', seg: 'all', at: '2026-01', ref: 'qurilish qoʻmitasi · asiaplus',
    src: 'Tojikiston Hukumati huzuridagi Arxitektura va qurilish qoʻmitasi: uy-joy 1 m² oʻrtacha narxi, 2025-yil yakuni (Asia-Plus, 29.01.2026)' },
};
export interface IntlCity { n: string; at: [number, number]; d: number; s: keyof typeof SALE_SRC }
/** Shahar oʻrtachasi, mahalliy valyuta / m² */
export const INTL_CITIES: IntlCity[] = [
  { n: 'Olmaota', at: [76.9286, 43.2567], d: 746_673, s: 'KZ' }, { n: 'Astana', at: [71.4304, 51.1282], d: 746_490, s: 'KZ' },
  { n: 'Chimkent', at: [69.5901, 42.3417], d: 544_641, s: 'KZ' }, { n: 'Aqtoʻbe', at: [57.207, 50.2839], d: 372_750, s: 'KZ' },
  { n: 'Koʻkshetov', at: [69.3964, 53.2833], d: 376_843, s: 'KZ' }, { n: 'Oral', at: [51.3667, 51.2333], d: 349_668, s: 'KZ' },
  { n: 'Bishkek', at: [74.5698, 42.8746], d: 113_502.3, s: 'KG' }, { n: 'Oʻsh', at: [72.7985, 40.5283], d: 74_693.7, s: 'KG_OSH' },
  { n: 'Dushanbe', at: [68.787, 38.5598], d: 8_207, s: 'TJ' }, { n: 'Xoʻjand', at: [69.6227, 40.2833], d: 5_350, s: 'TJ' },
  { n: 'Vahdat', at: [69.0197, 38.5563], d: 5_000, s: 'TJ' }, { n: 'Tursunzoda', at: [68.2306, 38.5108], d: 4_500, s: 'TJ' },
  { n: 'Hisor', at: [68.5517, 38.5263], d: 4_650, s: 'TJ' }, { n: 'Koʻlob', at: [69.7839, 37.9146], d: 4_000, s: 'TJ' },
  { n: 'Boxtar', at: [68.78, 37.8364], d: 4_000, s: 'TJ' },
];
/** Mamlakat oʻrtachasi (eʼlon qilingani): Qozogʻiston — respublika boʻyicha birlamchi uy-joy. Qirgʻiziston va Tojikistonda —
 *  bir xil usuldagi mamlakat raqami yoʻq (Tojikiston «5 000 somonidan yuqori» — aniq son emas) */
export const INTL_COUNTRY: Record<string, { n: string; d: number; s: keyof typeof SALE_SRC }> = {
  KZ: { n: 'Qozogʻiston (respublika oʻrtachasi)', d: 629_463, s: 'KZ' },
};
/** Eng yaqin shahar narxi shu masofagacha (km) olinadi */
export const NEAR_KM = 50;

const km = (a: readonly [number, number], b: readonly [number, number]): number => {
  const r = Math.PI / 180, dLa = (b[1] - a[1]) * r, dLo = (b[0] - a[0]) * r;
  const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
};
const n0 = (v: number) => Math.round(v).toLocaleString('ru-RU').replace(/ /g, ' ');
const n2 = (v: number) => v.toString().replace('.', ',');

/** Sotuv narxi (soʻm/m², asosiy qiymat — dollar × kurs) — xorijiy uchastka uchun; maʼlumot yoʻq — range null */
export function intlSale(cls: HousingClass, cc: string, origin: readonly [number, number] | undefined, rate: number): MarketSale & { usd: [number, number] | null } {
  const none = { range: null, place: null, kind: 'none' as const, usd: null };
  if (!origin) return none;
  let best: IntlCity | null = null, bd = Infinity;
  for (const c of INTL_CITIES) { if (SALE_SRC[c.s].cc !== cc) continue; const d = km(origin, c.at); if (d < bd) { bd = d; best = c; } }
  const city = best && bd <= NEAR_KM ? best : null, ctry = city ? null : INTL_COUNTRY[cc];
  const P = city ?? ctry; if (!P) return none;
  const S = SALE_SRC[P.s], fx = FX[S.cur];
  const kmf = CLASS0.komfort.sale!, mid = (r: ClassRange) => r.mid ?? (r.lo + r.hi) / 2, ratio = mid(CLASS0[cls].sale!) / mid(kmf);
  const [a, b] = S.seg === 'new' ? [0.9, 1.1] : [1, 1.2];
  const uLo = P.d / fx.v * a * ratio, uHi = P.d / fx.v * b * ratio;
  const band = S.seg === 'new' ? 'yangi uy — birlamchi bozor oʻrtachasidan ±10 %' : 'yangi uy — oʻrtachadan 0–20 % yuqori';
  const tail = cls === 'komfort' ? '' : `, sinf nisbati × ${ratio.toFixed(2).replace('.', ',')}`;
  const src = `${city ? city.n : ctry!.n}: oʻrtacha ${n0(P.d)} ${fx.sym}/m² ÷ ${n2(fx.v)} ${fx.sym}/$ ≈ ${n0(P.d / fx.v)} $/m² (${S.src}; ${fx.src}). `
    + `${city ? '' : `Shahar maʼlumoti yoʻq (eng yaqin shahar > ${NEAR_KM} km) — mamlakat oʻrtachasi. `}${band}${tail} (Lab usuli, P)`;
  const t = city && cls === 'komfort' ? 'M' : 'P';
  return { range: { lo: Math.round(uLo * rate / 1e4) * 1e4, hi: Math.round(uHi * rate / 1e4) * 1e4, src, ref: S.ref, at: S.at, t }, place: city ? city.n : ctry!.n, kind: city ? 'city' : 'region', usd: [uLo, uHi] };
}

/**
 * Foyda soligʻi — umumiy (markaziy + mahalliy) korporativ daromad soligʻi stavkasi, %. Manba (M): OECD Corporate Tax Statistics,
 * «Combined corporate income tax rate» (CIT_C, statutory, general government), 2026 — OECD Data Explorer, dataflow
 * OECD.CTP.TPS / DSD_TAX_CIT@DF_CIT v2.0 (olindi 09.12.2026; litsenziya CC BY 4.0). 146 yurisdiksiya; CO, IL, TR — 2025 qiymati
 * (2026 hali yoʻq). Qirgʻiziston, Tojikiston, Rossiya, Turkmaniston va b. — jadvalda yoʻq: sukut Oʻzbekiston stavkasi, izohda aytiladi.
 * Imtiyozli rejimlar (erkin zona, kichik biznes) hisobga olinmaydi — foydalanuvchi oʻz stavkasini kiritadi.
 */
export const CIT_AT = '2026';
export const CIT_SRC = 'OECD Corporate Tax Statistics: umumiy foyda soligʻi stavkasi (markaziy + mahalliy), 2026 (OECD Data Explorer, DSD_TAX_CIT@DF_CIT; CC BY 4.0)';
export const CIT_2025 = new Set(['CO', 'IL', 'TR']);
export const CIT: Record<string, number> = {
  AD: 10, AE: 9, AG: 25, AI: 0, AL: 15, AM: 18, AO: 25, AR: 35, AT: 23, AU: 30, AW: 22, AZ: 20, BA: 10, BB: 9, BE: 25,
  BF: 27.5, BG: 10, BH: 0, BJ: 30, BM: 0, BN: 18.5, BR: 34, BS: 0, BW: 22, BZ: 0, CA: 26, CD: 30, CG: 28, CH: 19.47,
  CI: 25, CK: 20, CL: 27, CM: 33, CN: 25, CO: 35, CR: 30, CV: 20.4, CW: 15, CZ: 21, DE: 30.13, DJ: 25, DK: 22, DM: 25,
  DO: 27, EE: 22, EG: 22.5, ES: 25, FI: 20, FJ: 25, FO: 18, FR: 36.13, GA: 30, GB: 25, GD: 28, GE: 15, GG: 0, GI: 15,
  GL: 26.5, GR: 22, GT: 25, HK: 16.5, HN: 25, HR: 18, HT: 30, HU: 9, ID: 22, IE: 12.5, IL: 23, IM: 0, IN: 25.17, IS: 20,
  IT: 27.81, JE: 0, JM: 25, JO: 20, JP: 29.74, KE: 30, KN: 25, KR: 27.5, KW: 15, KY: 0, KZ: 20, LC: 30, LI: 12.5, LK: 30,
  LR: 25, LT: 17, LU: 23.87, LV: 20, MA: 35, MC: 25, MD: 12, ME: 15, MK: 10, MN: 25, MO: 12, MR: 25, MS: 30, MT: 35,
  MU: 15, MV: 15, MX: 30, MY: 24, NA: 32, NG: 30, NL: 25.8, NO: 22, NZ: 28, OM: 15, PA: 25, PE: 29.5, PG: 30, PH: 25,
  PK: 29, PL: 19, PT: 29.5, PY: 10, QA: 10, RO: 16, RS: 15, SA: 20, SC: 25, SE: 20.6, SG: 17, SI: 22, SK: 24, SL: 25,
  SM: 18, SN: 30, SZ: 25, TC: 0, TG: 27, TH: 20, TN: 20, TR: 25, TT: 30, UA: 18, US: 25.53, UY: 25, UZ: 15, VC: 28,
  VG: 0, VN: 20, WS: 27, ZA: 27, ZM: 30,
};

/** Foyda soligʻi sukuti — mamlakat boʻyicha (null — OECD jadvalida yoʻq) */
export function intlTax(cc: string): { v: number; src: string; at: string } | null {
  const v = CIT[cc]; if (v == null) return null;
  const y = CIT_2025.has(cc) ? '2025' : CIT_AT;
  return { v, at: y, src: `${cc}: ${n2(v)} % — ${y === CIT_AT ? CIT_SRC : CIT_SRC.replace('2026 (', '2025 (2026 qiymati hali yoʻq; ')}` };
}
