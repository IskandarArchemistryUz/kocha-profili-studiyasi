/**
 * Meʼyorlar toʻplamlari — 1-bosqich (11.11.2026, egasi: «xorijda Lab juda qattiq, boshqa shaharlarda ancha erkin»).
 * Inventar va tasnif: claude/normalar-toplamlar-inventar-11-11.md (egasi tasdiqladi).
 *
 * Tekshiruv va generator kodi bitta qoladi — qiymat va daraja toʻplamdan olinadi:
 *  - UZ   — barcha qoidalar majburiy, generator ShNQ boʻyicha (oʻzgarishsiz);
 *  - intl — A (fizik va xavfsizlik), C (loyiha konverti), D (cheklovlar) — tavsiya; B (mintaqaviy siyosat) — oʻchiq.
 *
 * Xalqaro andoza masofalari — NSW Apartment Design Guide (2015), 3F «Visual privacy», 3F-1 design criteria 1:
 * yon va orqa chegaragacha — H ≤ 12 m (4 qavat): 6 m yashash xonalari va balkonlar / 3 m boshqa xonalar; ≤ 25 m (5–8): 9 / 4,5 m;
 * > 25 m (9+): 12 / 6 m. Izoh: bir uchastkadagi binolar orasi — talablar yigʻindisi (3F.2-rasm).
 * 11.11: asl PDF (planning.nsw.gov.au, Part 3 «Siting the development») bilan solishtirildi — mos.
 */
export type NormSet = 'UZ' | 'intl' | 'UA';
/** A — fizik va xavfsizlik; B — mintaqaviy siyosat (UZ/MDH); C — loyiha konverti (zonalash); D — cheklovlar (zona va bufer) */
export type RuleKind = 'A' | 'B' | 'C' | 'D';
export type Level = 'majburiy' | 'tavsiya' | 'andoza' | 'ochiq' | 'tekshirilmagan';

/**
 * 17.12.2026 (PROTOTIP, egasi: «Ukraina normasini saytga qanday koʻrsatamiz; oʻzbek normasi bilan aralashmasin»): UA toʻplami —
 * Ukraina DBN qoidalari (norms/ua.ts). Oʻzbekiston qoidalari bu toʻplamda umuman koʻrsatilmaydi (abroadRules: UA — olib tashlanadi),
 * generator geometriyasi — DBN masofalari (dbnSep, 19.12.2026). Har qoida darajasi:
 *  majburiy — DBN normativ qiymati, matn bilan tekshirilgan; tavsiya — DBN «рекомендовані» jadvali;
 *  tekshirilmagan — qiymat DBN dan, lekin qoʻllanish sharti (zona, yongʻin darajasi, derazali fasad) loyihada maʼlum emas.
 */
export const UA_LEVEL: Readonly<Record<string, Level>> = {
  'ua-cover-62': 'majburiy', 'ua-redline-6117': 'majburiy', 'ua-green-82': 'majburiy', 'ua-play-64': 'majburiy', 'ua-sport-64': 'majburiy',
  'ua-fire-152': 'tekshirilmagan', 'ua-gap-6118': 'tekshirilmagan', 'ua-park-105': 'majburiy', 'ua-density-66': 'tavsiya',
  'ua-park-106': 'majburiy', 'ua-radius': 'majburiy', 'ua-szz-510': 'majburiy', 'ua-water-88': 'majburiy',
  'ua-seis-a': 'majburiy', 'ua-seis-g1': 'majburiy', 'ua-seis-len': 'majburiy', 'ua-seis-6124': 'majburiy', 'ua-green-81': 'majburiy',
  'ua-ev-10834': 'majburiy', 'ua-shelter-618': 'majburiy', 'ua-shelter-138': 'majburiy', 'ua-drive-6120': 'tekshirilmagan', 'ua-deadend-1536': 'tekshirilmagan',
};
/* ---- 19.12.2026 (egasi: «binolar DBN boʻyicha joylashsin»): UA masofalari — ДБН Б.2.2-12:2019 (Зміна № 1) ---- */
export const DBN_SRC = 'ДБН Б.2.2-12:2019';
/** 3 qavatgacha (6.1.18 «до 4 поверхів» va 6.1.26 «2–3 поверхи» — kattasi, 6.1.16.2), balandlik bilan: 3 qavat × 3,7 m gacha, 4 × 2,8 m dan past */
export const UA_LOW_H = 11.1;
/** Binolar orasi, m: derazali uzun fasadlar — 15 (≤ 3 qavat) / 20 (6.1.18, 6.1.26); torets — yongʻin masofasi 6 (15.2-jadval, I–II daraja) */
export const dbnSep = (H: number, long = true): number => !long ? 6 : H <= UA_LOW_H ? 15 : 20;
/** d masofada ruxsat etilgan eng katta balandlik, m (0 — sigʻmaydi; Infinity — cheklanmaydi); sunK > 0 — quyosh uchun d ≥ sunK·H ham shart */
export function dbnMaxH(d: number, long = true, sunK = 0): number {
  const x = d + 1e-6, h = !long ? (x >= 6 ? Infinity : 0) : x >= 20 ? Infinity : x >= 15 ? UA_LOW_H : 0;
  return long && sunK > 0 ? Math.min(h, d / sunK) : h;
}
/** Qizil chiziqdan chekinish, m: magistral koʻcha 6, turar joy koʻchasi 3 (6.1.17) */
export const dbnStreet = (main: boolean): number => main ? 6 : 3;
/** Qoʻshni uchastka tomoni, m — DBN umumiy qiymat bermaydi: maishiy masofaning yarmi (ANDOZA, teng boʻlinadi) */
export const dbnSide = (H: number, longWin = true): number => dbnSep(H, longWin) / 2;

export const RULE_KIND: Readonly<Record<string, RuleKind>> = {
  // A — fizik va xavfsizlik
  'street-profiles': 'A', 'park-413': 'A', 'park-411': 'A', 'park-20507': 'A', 'park-414': 'A', 'street-overlap': 'A',
  'seismic-blocks': 'A', 'seismic-height': 'A', 'fire-56': 'A', 'arch-159': 'A', 'dead-end-57': 'A', 'fire-666': 'A', 'fire-666-low': 'A', 'fire-podium': 'A', 'fasad-yongin-6191': 'A', 'tom-tosiq-65': 'A', 'tom-grunt': 'A',
  // B — mintaqaviy siyosat
  'pop-61': 'B', school: 'B', mtm: 'B', 'school-plot': 'B', 'mtm-plot': 'B', 'park-30': 'B', 'ug-park-415': 'B', 'velo-88': 'B',
  'tp-257': 'B', 'red-line-39': 'B', 'west-facing': 'B', 'renov-green-7': 'B', 'green-86': 'B', 'green-474': 'B', 'trees-474': 'B',
  'green-36': 'B', 'spacing-79': 'B', 'hovli-79-3': 'B', 'waste-346': 'B', 'play-89': 'B', 'quyosh-116': 'B', 'play-91': 'B', 'low-green-96': 'B',
  // C — loyiha konverti
  'density-84': 'C', 'umn-66': 'C', 'housing-82': 'C', parking: 'C', 'redline-79': 'C', 'qoshni-79': 'C',
  // D — cheklovlar
  'szz-217': 'D', 'qab-szz': 'D', 'qab-100': 'D', 'elu-1050': 'D', 'elu-251': 'D', 'water-981': 'D', 'szz-manual': 'D',
  'szz-219': 'D', 'szz-belt': 'D', 'prod-146': 'D', 'prod-147': 'D', 'prod-12': 'D', 'logi-174': 'D', 'genplan-zone': 'D',
};

/** qoida darajasi; null — qoida tasniflanmagan (masalan insolyatsiya, reja qoidalari) — eski xatti-harakat */
/** 02.12 (egasi): UZ toʻplamida meʼyoriy hujjatga tayanmagan qoidalar — majburiy emas, «Tavsiya» belgisi bilan koʻrsatiladi
 *  (street-overlap — «Rejalash qoidasi»; szz-belt — AMALIYOT, bekor qilingan SanPiN 0350-17). Baholash oʻzgarmaydi. */
export const UZ_TAVSIYA: ReadonlySet<string> = new Set(['street-overlap', 'szz-belt']);

export function levelOf(id: string, set: NormSet): Level | null {
  if (set === 'UA') return UA_LEVEL[id] ?? (RULE_KIND[id] ? 'ochiq' : null);
  const k = RULE_KIND[id]; if (!k) return null;
  if (set === 'UZ') return UZ_TAVSIYA.has(id) ? 'tavsiya' : 'majburiy';
  return k === 'B' ? 'ochiq' : 'tavsiya';
}

export const ADG_SRC = 'NSW Apartment Design Guide (2015), 3F-1, design criteria 1';
export const ADG_URL = 'https://www.planning.nsw.gov.au/sites/default/files/2023-03/apartment-design-guide-part-3-siting-the-development.pdf';

/** ADG 3F-1: binolar orasi, m — H ≤ 12 m (4 qavat) / ≤ 25 m (5–8) / > 25 m (9+);
 *  hab — yashash xonalari va balkonlar bir-biriga qaraydi, non — yashashga moʻljallanmagan (torets, zina) */
const ADG_SEP = { hab: [12, 18, 24], non: [6, 9, 12] } as const;
const ADG_H = [12, 25] as const;

/** ADG: H balandlikdagi binolar orasidagi masofa, m */
export function adgSep(H: number, hab = true): number {
  const t = hab ? ADG_SEP.hab : ADG_SEP.non;
  return H <= ADG_H[0] ? t[0] : H <= ADG_H[1] ? t[1] : t[2];
}
/** ADG: d masofada ruxsat etilgan eng katta balandlik, m (0 — eng past pogʻona ham sigʻmaydi; Infinity — cheklanmaydi) */
export function adgMaxH(d: number, hab = true): number {
  const t = hab ? ADG_SEP.hab : ADG_SEP.non;
  return d >= t[2] ? Infinity : d >= t[1] ? ADG_H[1] : d >= t[0] ? ADG_H[0] : 0;
}

/**
 * Qarshidagi bino tomonidan ruxsat etilgan balandlik, m.
 * UZ: uzun tomon ↔ uzun tomon — d / k2 (k2 = 2·H, 8-izoh; rekonstruksiyada 1·H); torets — d < 6 m boʻlsa 0, aks holda d / 0,3 / k2 (2-jadval).
 * intl: ADG — uzun tomonlar (derazali) hab, torets — non. UA: DBN (dbnMaxH), k2 — quyosh koeffitsiyenti (0 — oʻchiq).
 */
export function facingMaxH(set: NormSet | undefined, d: number, long: boolean, k2: number): number {
  if (set === 'UA') return dbnMaxH(d, long, k2);
  if (set === 'intl') return adgMaxH(d, long);
  return long ? d / k2 : d < 6 ? 0 : d / 0.3 / k2;
}

/** Parallel qatorlar orasi, m. UZ — oʻzgarishsiz (chaqiruvchida); intl — ADG (yashash xonalari bir-biriga qaraydi) */
export const intlRowGap = (H: number): number => adgSep(H, true);

/** Chegaragacha chekinish (qoʻshni uchastka) — ADG: binolar orasining yarmi (masofa «teng boʻlinadi», 3F-1) */
export const intlSideSetback = (H: number, longWin: boolean): number => adgSep(H, longWin) / 2;

/** ADG 3F-1: binoning oʻz balandligi boʻyicha chegaragacha ulushi, m (yashash xonalari): 6 / 9 / 12 */
export const adgHalf = (H: number): number => adgSep(H, true) / 2;
/** ADG: oʻz ulushi r m boʻlsa ruxsat etilgan eng katta balandlik, m (0 — sigʻmaydi; Infinity — cheklanmaydi) */
export const adgMaxHHalf = (r: number): number => adgMaxH(2 * r, true);

/**
 * 12.11 (meʼyorlar toʻplami, 3-bosqich, 1-band; kanvas «Me'yorlar to'plami — interfeys maketi», «Uchastka shartlari»):
 * zonalash xaritasi yoki buyurtmachi brifidagi raqamlar. Kiritilgan qiymat — majburiy tekshiruv (har ikki toʻplamda),
 * generator ham shunga amal qiladi; boʻsh qolgani — toʻplam andozasi (UZ — ShNQ, intl — ADG 3F-1).
 */
export interface SiteCond {
  far?: number; cover?: number; hMax?: number;
  sbStreet?: number; sbSide?: number; sbRear?: number; gap?: number;
  parkMin?: number; parkMax?: number; green?: number;
  src?: string;
}
export type SiteCondKey = Exclude<keyof SiteCond, 'src'>;
/** maydonlar: kalit, nom, izoh, birlik, chegara [min, max], kasr xonasi */
export const SITE_COND_FIELDS: { k: SiteCondKey; g: 'hajm' | 'chek' | 'orq'; t: string; sub?: string; u: string; lim: [number, number]; dg: number }[] = [
  { k: 'far', g: 'hajm', t: 'UMN (FAR), eng koʻp', u: '', lim: [0.05, 30], dg: 2 },
  { k: 'cover', g: 'hajm', t: 'Qurilish zichligi, eng koʻp', u: '%', lim: [1, 100], dg: 0 },
  { k: 'hMax', g: 'hajm', t: 'Balandlik, eng koʻp', u: 'm', lim: [3, 500], dg: 1 },
  { k: 'sbStreet', g: 'chek', t: 'Koʻcha tomoni', sub: 'qizil chiziqdan', u: 'm', lim: [0, 100], dg: 1 },
  { k: 'sbSide', g: 'chek', t: 'Yon tomoni', sub: 'boʻsh — toʻplam andozasi', u: 'm', lim: [0, 100], dg: 1 },
  { k: 'sbRear', g: 'chek', t: 'Orqa tomoni', sub: 'boʻsh — toʻplam andozasi', u: 'm', lim: [0, 100], dg: 1 },
  { k: 'gap', g: 'orq', t: 'Binolar orasi, eng kam', sub: 'boʻsh — toʻplam andozasi', u: 'm', lim: [0, 200], dg: 1 },
  { k: 'parkMin', g: 'orq', t: 'Parkovka, xonadonga — kamida', u: '', lim: [0, 5], dg: 2 },
  { k: 'parkMax', g: 'orq', t: 'Parkovka, xonadonga — koʻpi bilan', u: '', lim: [0, 5], dg: 2 },
  { k: 'green', g: 'orq', t: 'Yashil ulush, kamida', u: '%', lim: [0, 100], dg: 0 },
];
/** saqlangan loyihadan oʻqish: notoʻgʻri qiymatlar tashlanadi; hech narsa qolmasa — undefined */
export function cleanSiteCond(x: unknown): SiteCond | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const o = x as Record<string, unknown>, r: SiteCond = {};
  for (const f of SITE_COND_FIELDS) { const v = o[f.k]; if (typeof v === 'number' && Number.isFinite(v) && v >= f.lim[0] && v <= f.lim[1]) r[f.k] = v; }
  if (r.parkMin !== undefined && r.parkMax !== undefined && r.parkMax < r.parkMin) delete r.parkMax;
  if (typeof o.src === 'string' && o.src.trim()) r.src = o.src.trim().slice(0, 240);
  return Object.keys(r).length ? r : undefined;
}
/** kiritilgan raqamli shartlar soni */
export const siteCondCount = (c: SiteCond | undefined): number => c ? SITE_COND_FIELDS.filter(f => c[f.k] !== undefined).length : 0;
