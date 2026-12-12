/**
 * 08.12 (X1, egasi 19:45: «xorijda hech boʻlmaganda feasibility darajasida»): mamlakatlar qurilish narxi darajasi.
 * Usul — `claude/xalqaro-ekonomika-metodika-08-12.md`, 2-boʻlim, 2-pogʻona: k = PLI(mamlakat) ÷ PLI(Oʻzbekiston);
 * Lab narx kitobining dollar qiymati × k. Belgi — P (usul): ICP qurilish resurslari savati (material, ish haqi, texnika ijarasi)
 * boʻyicha nisbiy narx darajasi, aniq bino turi narxi emas. «2021 dan beri nisbat oʻzgarmagan» — faraz, izohda aytiladi.
 *
 * Manba: Jahon banki, International Comparison Program (ICP) 2021 — «Price level index (World = 100)», 1501200 «CONSTRUCTION»;
 * DataBank, oxirgi yangilanish 04.08.2024 (api.worldbank.org/v2/sources/90). 173 ta iqtisodiyot (qiymati boʻlganlari;
 * Eron, Turkmaniston, Afgʻoniston va b. — yoʻq). Rossiya — «RUT» (MDH taqqoslashi). Kalit — ISO 3166-1 alfa-2 (`core/place.ts`).
 */
export const ICP_SRC = 'Jahon banki, ICP 2021: qurilish narxi darajasi indeksi (World = 100), 1501200 «Construction»';
export const ICP_REF = 'databank.worldbank.org/source/icp-2021';
export const ICP_AT = '2021';
export const ICP_UPDATED = '2024-08-04';

/** PLI (World = 100), 2 xonagacha yaxlitlangan */
export const ICP_PLI: Record<string, number> = {
  AE: 67.06, AG: 102.27, AI: 130.75, AL: 65.99, AM: 40.88, AO: 38.69, AR: 67.56, AT: 176.71, AU: 264.08, AW: 189.23,
  AZ: 41.59, BA: 65.78, BD: 44.95, BE: 147.63, BF: 55.19, BG: 80.12, BH: 65.44, BI: 52.09, BJ: 57.65, BM: 279.92,
  BN: 52.31, BO: 48.09, BR: 54.06, BT: 44.02, BW: 69.45, BY: 38.73, BZ: 95.34, CA: 217.01, CD: 67.88, CF: 59.04,
  CG: 69.65, CH: 237.43, CI: 55.23, CL: 135.76, CM: 62.61, CN: 92.25, CO: 80.23, CR: 75.82, CV: 74.22, CW: 121.54,
  CY: 105.33, CZ: 104.84, DE: 211.8, DJ: 71.98, DK: 185.46, DM: 83.12, DO: 56.07, DZ: 59.58, EC: 56.88, EE: 104.73,
  EG: 59.33, ES: 112.6, ET: 67.04, FI: 192.08, FJ: 57.9, FR: 163.33, GA: 70.3, GB: 155.28, GD: 122.51, GE: 37.98,
  GH: 68.15, GM: 66.12, GN: 70.41, GQ: 80.64, GR: 94.5, GT: 55.47, GW: 58.91, GY: 61.57, HK: 141.85, HN: 53.53,
  HR: 70.09, HU: 89.66, ID: 37.35, IE: 152.83, IL: 269.44, IN: 37.69, IQ: 61.16, IS: 185.17, IT: 114.34, JM: 94.1,
  JO: 68.71, JP: 250.94, KE: 64.9, KG: 26.84, KH: 38.18, KM: 60.23, KN: 110.25, KR: 127.56, KW: 87.69, KY: 171.39,
  KZ: 47.45, LA: 45.92, LB: 81.39, LC: 98.71, LK: 40.2, LR: 84.71, LS: 79.87, LT: 95.91, LU: 170.52, LV: 111.12,
  MA: 78.54, MD: 49.68, ME: 75.27, MG: 61.39, MK: 67.59, ML: 73.76, MN: 48.37, MR: 76.91, MS: 154.45, MT: 113.21,
  MU: 68.75, MV: 70.91, MW: 70.42, MX: 135.7, MY: 44.54, MZ: 61.02, NA: 60.66, NE: 63.41, NG: 72.79, NI: 45.52,
  NL: 167.44, NO: 207.4, NP: 41.8, NZ: 361.98, OM: 52.92, PA: 78.43, PE: 62.01, PH: 49.27, PK: 39.99, PL: 90.17,
  PS: 101.96, PT: 104.56, PY: 59.95, QA: 68.26, RO: 73.39, RS: 72.23, RU: 46.41, RW: 62.18, SA: 66.15, SC: 81.83,
  SD: 44.99, SE: 218.87, SG: 97.63, SI: 96.4, SK: 107.39, SL: 79.64, SN: 58.25, SO: 75.45, SR: 58.3, SS: 58.53,
  ST: 79.68, SV: 51.66, SY: 38.43, SZ: 60.35, TD: 64.75, TG: 52.87, TH: 41.7, TJ: 28.9, TN: 54.05, TR: 56.33,
  TT: 84.73, TW: 85.56, TZ: 71.54, UA: 34.99, UG: 58.56, US: 307.84, UY: 115.46, UZ: 34.61, VC: 84.67, VN: 42.81,
  ZA: 71.3, ZM: 72.85, ZW: 78.9,
};

export interface CountryK {
  /** k = PLI(mamlakat) ÷ PLI(Oʻzbekiston) */
  k: number; pli: number; pliUz: number;
  src: string; ref: string; at: string; t: 'P';
}

/** Mamlakat qurilish narxi koeffitsiyenti Oʻzbekistonga nisbatan; maʼlumot yoʻq — null */
export function constructionK(country: string | null | undefined): CountryK | null {
  const uz = ICP_PLI.UZ, p = country ? ICP_PLI[country.toUpperCase()] : undefined;
  if (!(p && p > 0) || !(uz > 0)) return null;
  return { k: p / uz, pli: p, pliUz: uz, src: ICP_SRC, ref: ICP_REF, at: ICP_AT, t: 'P' };
}
