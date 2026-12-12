/**
 * 06.12 (B5, E5): uy-joy sotuv narxi joyga qarab — tuman / shahar boʻyicha sukut.
 * Muammo (`claude/master-reja-99-tahlil-06-12.md`, E5): sotuv narxi faqat sinf × Toshkent shahri edi — Yangihayot (11 mln) va
 * Shayxontohur (25 mln) bir xil, shahar tashqarisida ham Toshkent narxi.
 *
 * Manba (M): Kadastr agentligi huzuridagi Koʻchmas mulkni ommaviy baholash milliy markazi — elektron savdo platformalaridagi
 * eʼlonlar boʻyicha koʻp kvartirali uylarda 1 m² ning oʻrtacha taklif narxi (bitim narxi emas):
 *  · Toshkent tumanlari — 01.07.2026 holati (podrobno.uz, 06.07.2026; shahar oʻrtachasi 16,5 mln — spot.uz, 04.07.2026);
 *  · viloyat shaharlari — 01.09.2026 holati (anhor.uz).
 * Usul (P, Lab): tuman oʻrtachasi — asosan ikkilamchi bozor; chekka tumanlarda yangi uy bilan farq kichik, markazda katta
 * (kun.uz, 07.04.2026, IIV/CERR sharhi). Shuning uchun:
 *  · komfort = [d; 1,2 × d] — d tuman / shahar oʻrtachasi (yangi uy oʻrtachadan past emas, ≤ 20 % yuqori);
 *    tekshiruv: Yangihayot d = 11,0 → 11,0–13,2; Yangi Toshkent «Sharq bahori» 10,9–13,9 (spot.uz, 30.11.2026) — mos;
 *  · ekonom = komfort × (ekonom ÷ komfort, CMWP sinf oʻrtalari nisbati);
 *  · biznes va premium: Toshkent shahrida — CMWP sinf narxi (markaz narxi allaqachon shu); boshqa shaharlarda — komfort × sinf nisbati.
 * Toshkent shahri tumani tanlanmagan (1726) — oʻzgarishsiz, CMWP sinf narxi. Maʼlumoti yoʻq hudud — viloyat markazi narxi (P);
 * u ham yoʻq — narx yoʻq («—»): foydalanuvchi oʻz narxini kiritadi. Raqam oʻylab topilmaydi.
 */
import { CLASS0, type ClassRange, type HousingClass } from './cost';
import { inYangiToshkent } from './yangitoshkent';

export interface Place { code: string; n: string; d: number; /** 07.12: oʻz manbasi boʻlgan joy — komfort yuqori chegarasi, manba, sana, belgi (yoʻq — umumiy jadval) */ hi?: number; src?: string; at?: string; t?: 'M' | 'P' }
/** 07.12: Yangi Toshkent — Prezidentning 10.11.2026 farmoni bilan hokimligi tuzildi (maxsus huquqiy rejim, maʼmuriy-hududiy birlik
 *  tashkil etilgunga qadar) — stat.uz kodi va Ommaviy baholash markazi oʻrtachasi hali yoʻq. Narx — bitta loyiha eʼloni (P). */
export const YT_CODE = 'yangi-toshkent';
/** 1 m² oʻrtacha taklif narxi, mln soʻm */
export const MARKET_AT = { city: '2026-07', region: '2026-09' };
export const MARKET_SRC = {
  city: 'Koʻchmas mulkni ommaviy baholash milliy markazi (Kadastr agentligi): koʻp kvartirali uylar, 1 m² oʻrtacha taklif narxi, 01.07.2026 (podrobno.uz, 06.07.2026)',
  region: 'Koʻchmas mulkni ommaviy baholash milliy markazi (Kadastr agentligi): koʻp kvartirali uylar, 1 m² oʻrtacha taklif narxi, 01.09.2026 (anhor.uz)',
};
export const CITY_AVG = 16.5;
export const PLACES: Place[] = [
  // Toshkent shahri tumanlari (stat.uz kodlari — data/uz_demo.json)
  { code: '1726277', n: 'Shayxontohur tumani', d: 25.3 }, { code: '1726273', n: 'Mirobod tumani', d: 23.2 },
  { code: '1726287', n: 'Yakkasaroy tumani', d: 20.5 }, { code: '1726269', n: 'Mirzo Ulugʻbek tumani', d: 19.6 },
  { code: '1726266', n: 'Yunusobod tumani', d: 17.0 }, { code: '1726294', n: 'Chilonzor tumani', d: 16.7 },
  { code: '1726290', n: 'Yashnobod tumani', d: 14.2 }, { code: '1726280', n: 'Olmazor tumani', d: 14.2 },
  { code: '1726262', n: 'Uchtepa tumani', d: 13.7 }, { code: '1726264', n: 'Bektemir tumani', d: 11.5 },
  { code: '1726283', n: 'Sergeli tumani', d: 11.45 }, { code: '1726292', n: 'Yangihayot tumani', d: 11.0 },
  // 07.12: Yangi Toshkent — alohida shahar (2026, hokimlik tuzildi), stat.uz kodi hali yoʻq
  { code: YT_CODE, n: 'Yangi Toshkent', d: 10.9, hi: 13.9, src: 'Yangi Toshkent: «Sharq bahori» turar joy majmuasi eʼloni 10,9–13,9 mln soʻm/m² (spot.uz, 30.11.2026) — bitta loyiha; Ommaviy baholash markazi oʻrtachasi hali yoʻq', at: '2026-11', t: 'P' },
  // 10.12 (egasi, 09.12: «Keles Toshkentga yaqin, u yerda qimmatroq»): Toshkent tumani (viloyat) — Ommaviy baholash markazi roʻyxatida yoʻq,
  // avval viloyat medianasi (Angren/Olmaliq 7,1) olinardi. OLX «Keles» eʼlonlari, 09.12.2026: 23 ta kvartira (hovli uylar va xato raqamlar chiqarilgan),
  // mediana 12,4, oʻrtadagi yarmi 10,5–13,6 mln soʻm/m² — soʻralgan narx, P. Tumanning Kelesdan uzoq qishloq qismi arzonroq boʻlishi mumkin.
  { code: '1727265', n: 'Toshkent tumani', d: 12.4, hi: 13.6, src: 'Toshkent tumani (Keles): OLX eʼlonlari, 23 ta kvartira — mediana 12,4, oʻrtadagi yarmi 10,5–13,6 mln soʻm/m² (09.12.2026); Ommaviy baholash markazi oʻrtachasi yoʻq', at: '2026-12', t: 'P' },
  // viloyat shaharlari
  { code: '1718401', n: 'Samarqand shahri', d: 11.8 }, { code: '1727419', n: 'Chirchiq shahri', d: 9.0 },
  { code: '1706401', n: 'Buxoro shahri', d: 8.4 }, { code: '1727424', n: 'Yangiyoʻl shahri', d: 8.2 },
  { code: '1710405', n: 'Shahrisabz shahri', d: 7.6 }, { code: '1722401', n: 'Termiz shahri', d: 7.6 },
  { code: '1712401', n: 'Navoiy shahri', d: 7.5 }, { code: '1727407', n: 'Angren shahri', d: 7.1 },
  { code: '1727404', n: 'Olmaliq shahri', d: 7.1 }, { code: '1733401', n: 'Urganch shahri', d: 6.9 },
  { code: '1722210', n: 'Denov tumani', d: 6.6 }, { code: '1710401', n: 'Qarshi shahri', d: 6.4 },
  { code: '1718406', n: 'Kattaqoʻrgʻon shahri', d: 6.3 }, { code: '1727256', n: 'Chinoz tumani', d: 6.3 },
  { code: '1706403', n: 'Kogon shahri', d: 6.0 }, { code: '1735401', n: 'Nukus shahri', d: 5.6 },
  { code: '1730412', n: 'Margʻilon shahri', d: 5.6 }, { code: '1710229', n: 'Koson tumani', d: 4.8 },
  { code: '1733406', n: 'Xiva shahri', d: 4.8 }, { code: '1730408', n: 'Quvasoy shahri', d: 4.5 },
];
/** 08.12 (jonli sinov, 10-qadam): narx joyi joydan — Yangi Toshkent chegarasi ichida (stat.uz da «Yuqorichirchiq», viloyat markazi Angren
 *  narxi chiqardi) — `YT_CODE`; aks holda undefined (loyiha tumani boʻyicha). Foydalanuvchi tanlagan joy (`place`) bundan ustun. */
export function autoPlace(origin: readonly [number, number] | undefined): string | undefined {
  return origin && inYangiToshkent(origin[0], origin[1]) ? YT_CODE : undefined;
}
/** viloyat → markazi (maʼlumoti yoʻq tuman uchun, P). Toshkent viloyati — markaz (Nurafshon) maʼlumoti yoʻq: viloyat shaharlari medianasi (Angren/Olmaliq 7,1) */
const REGION_CENTRE: Record<string, string> = { '1718': '1718401', '1706': '1706401', '1712': '1712401', '1722': '1722401', '1733': '1733401', '1710': '1710401', '1735': '1735401', '1727': '1727407' };

/** Komfort oraligʻi — tuman oʻrtachasidan ≤ 20 % yuqori */
export const NEW_BUILD_UP = 0.2;

/**
 * 07.12 (S4, jonli sinov): tijorat va xizmat koʻrsatish maydonlari (1-qavat noturar) — sotuv narxi sukuti. Avval narx yoʻq edi —
 * sinov lotida 13,6 ming m² tijorat tushumga kirmasdi («toʻliq emas»).
 * Manba (M): Koʻchmas mulkni ommaviy baholash milliy markazi — noturar obyektlar, 1 m² oʻrtacha taklif narxi (eʼlonlar, bitim emas),
 * 01.07.2026: Toshkent shahri 16 mln; 8 tuman (spot.uz, 04.07.2026). Chilonzor, Olmazor, Uchtepa, Yashnobod, viloyat shaharlari va
 * Yangi Toshkent uchun eʼlon qilinmagan.
 * Usul (P, Lab — turar joy bilan bir xil): yangi uy = [d; 1,2 × d]; tuman noturar maʼlumoti yoʻq — oʻsha joyning turar joy
 * oraligʻi × shahar nisbati (noturar 16 ÷ turar joy 16,5 ≈ 0,97). Tuman tanlanmagan Toshkent shahri — komfort yangi uy narxi
 * (CMWP, turar joy sukuti bilan bir xil) × 0,97: shahar noturar oʻrtachasi markaz hisobiga baland (chekkada noturar turar joydan
 * arzon: Yangihayot 9,8 ↔ 11,0, Sergeli 9,9 ↔ 11,45) — ehtiyotkor sukut. Uy-joy sinfiga bogʻliq emas. Oʻz narxi kiritilsa — u ustun.
 */
export const COM_AT = '2026-07';
export const COM_SRC = 'Koʻchmas mulkni ommaviy baholash milliy markazi (Kadastr agentligi): noturar obyektlar, 1 m² oʻrtacha taklif narxi, 01.07.2026 (spot.uz, 04.07.2026)';
export const COM_CITY_AVG = 16.0;
/** tuman → noturar oʻrtacha, mln soʻm/m² (01.07.2026) */
export const COM_D: Record<string, number> = {
  '1726269': 24.4, '1726273': 23.0, '1726287': 18.6, '1726277': 18.6, '1726266': 18.6,   // Mirzo Ulugʻbek, Mirobod, Yakkasaroy, Shayxontohur, Yunusobod
  '1726283': 9.9, '1726292': 9.8, '1726264': 8.3,                                         // Sergeli, Yangihayot, Bektemir
};
/** noturar ÷ turar joy — Toshkent shahri oʻrtachalari nisbati (tuman noturar maʼlumoti yoʻq joy uchun, P) */
export const COM_RATIO = COM_CITY_AVG / CITY_AVG;

const mlnTxt = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');
const r4 = (v: number) => Math.round(v / 1e4) * 1e4;
const NB = `Yangi uy: oʻrtachadan 0–20 % yuqori (Lab usuli, P)`;
const rng = (lo: number, hi: number, src: string, t: 'M' | 'P', at: string): ClassRange => ({ lo: r4(lo * 1e6), hi: r4(hi * 1e6), src, ref: 'ommaviy baholash markazi', at, t });
const K = COM_RATIO.toFixed(2).replace('.', ','), RATIO_TXT = `× ${K} (Toshkent shahri: noturar ${mlnTxt(COM_CITY_AVG)} ÷ turar joy ${mlnTxt(CITY_AVG)} mln soʻm/m²; ${COM_SRC})`;

/** Tijorat (noturar) sotuv narxi, soʻm/m² — joy (stat.uz kodi) yoki foydalanuvchi tanlagan joy boʻyicha; maʼlumot yoʻq — null («—») */
export function marketCom(code: string | undefined, place?: string): { range: ClassRange | null; place: string | null } {
  const pick = place ? PLACES.find(p => p.code === place) : undefined, c = pick ? pick.code : code ?? '1726';
  if (c === '1726') {
    const k = CLASS0.komfort.sale!;
    return { range: rng(k.lo / 1e6 * COM_RATIO, k.hi / 1e6 * COM_RATIO, `Toshkent shahri (tuman tanlanmagan): komfort yangi uy ${mlnTxt(k.lo / 1e6)}–${mlnTxt(k.hi / 1e6)} mln soʻm/m² (${k.src}) ${RATIO_TXT} — Lab usuli, P`, 'P', COM_AT), place: null };
  }
  const own = PLACES.find(p => p.code === c), P = own ?? PLACES.find(p => p.code === REGION_CENTRE[c.slice(0, 4)]);
  if (!P) return { range: null, place: null };
  const d = COM_D[P.code];
  if (d != null) return { range: rng(d, d * (1 + NEW_BUILD_UP), `${P.n}: noturar oʻrtacha ${mlnTxt(d)} mln soʻm/m² (${COM_SRC}). ${NB}`, own ? 'M' : 'P', COM_AT), place: P.n };
  const tash = P.code.startsWith('1726'), hi = P.hi ?? P.d * (1 + NEW_BUILD_UP);
  const resSrc = P.src ? P.src : `turar joy oʻrtachasi ${mlnTxt(P.d)} mln soʻm/m² (${tash ? MARKET_SRC.city : MARKET_SRC.region}); ${NB}`;
  const src = `${P.n}: noturar narxi eʼlon qilinmagan — turar joy oraligʻi ${mlnTxt(P.d)}–${mlnTxt(hi)} mln ${RATIO_TXT}. Turar joy: ${resSrc}${own ? '' : ' — viloyat markazi narxi (tuman maʼlumoti yoʻq)'} — Lab usuli, P`;
  return { range: rng(P.d * COM_RATIO, hi * COM_RATIO, src, 'P', P.at ?? (tash ? COM_AT : MARKET_AT.region)), place: P.n };
}

/**
 * 08.12 (B3): yer toʻlovi sukuti — Toshkent shahri yer auksionlari. Manba (M, oʻrtacha): Toshkent shahar hokimligi maʼlumoti
 * (anhor.uz soʻroviga, 2026): 2024-yil boshidan 01.08.2026 gacha 967 uchastka, 204,1 ga, 4,951 trln soʻm; 1 sotix oʻrtacha
 * boshlangʻich $15 737, yakuniy $20 215 (12 000 soʻm/$ — maqola kursi). Maqsad (uy-joy, tijorat) va tuman boʻyicha boʻlinish
 * berilmagan — shuning uchun lotga qoʻllash P (shahar oʻrtachasi). Tekshiruv: Mirzo Ulugʻbek, Alisherobod 25,5 ga — 522,7 mlrd soʻm
 * (2,05 mln soʻm/m², 01.2025, 4–6 qavatli uy-joy, 49 yil ijara) — oraliq ichida.
 * Usul: yakuniy oʻrtacha × uchastka maydoni (oʻrta va yuqori); boshlangʻich oʻrtacha — pastki chegara. Toshkent shahridan tashqarida
 * (Yangi Toshkent, viloyatlar) — maʼlumot yoʻq, sukut yoʻq: natija yersiz foyda boʻyicha, foydalanuvchi oʻzi kiritadi.
 * Hokimning tumanlar va iqtisodiy zonalar kesimidagi eng past narx qarori (auksion boshlangʻich narxi shundan) — ochiq raqamlari topilmadi.
 */
export const LAND_AT = '2026-08';
/** soʻm / m² yer: 1 sotix = 100 m², 12 000 soʻm/$ */
export const LAND_TASH = { lo: 15_737 * 120, v: 20_215 * 120 };
export const LAND_SRC = 'Toshkent shahar hokimligi: yer auksionlari, 2024 – 01.08.2026 — 967 uchastka, 204,1 ga, 4,951 trln soʻm; 1 sotix oʻrtacha boshlangʻich $15 737, yakuniy $20 215 (anhor.uz, 2026)';
export interface LandBook { perM2: number; lo: number; t: 'P'; src: string; at: string }

/** Yer toʻlovi sukuti (soʻm / m² yer) — joy boʻyicha; Toshkent shahridan tashqarida — null */
export function marketLand(code: string | undefined, place?: string): LandBook | null {
  const pick = place ? PLACES.find(p => p.code === place) : undefined, c = pick ? pick.code : code ?? '1726';
  if (!c.startsWith('1726')) return null;
  return { perM2: LAND_TASH.v, lo: LAND_TASH.lo, t: 'P', at: LAND_AT,
    src: `${LAND_SRC}. Yakuniy oʻrtacha ${mlnTxt(LAND_TASH.v / 1e6)} mln soʻm/m² (boshlangʻich ${mlnTxt(LAND_TASH.lo / 1e6)}) × uchastka maydoni — shahar oʻrtachasi, barcha maqsadlar; tuman va maqsad boʻyicha maʼlumot yoʻq — Lab usuli, P` };
}

export interface MarketSale { range: ClassRange | null; place: string | null; kind: 'city' | 'district' | 'region' | 'none' }

/** Sotuv narxi (soʻm/m²) — sinf va joy (stat.uz kodi) boʻyicha */
export function marketSale(cls: HousingClass, code: string | undefined, place?: string): MarketSale {
  const base = CLASS0[cls].sale, pick = place ? PLACES.find(p => p.code === place) : undefined, c = pick ? pick.code : code ?? '1726';   // 07.12: foydalanuvchi tanlagan joy ustun
  if (c === '1726') return { range: base, place: null, kind: 'city' };
  const own = PLACES.find(p => p.code === c), reg = own ? null : PLACES.find(p => p.code === REGION_CENTRE[c.slice(0, 4)]);
  const P = own ?? reg;
  if (!P) return { range: null, place: null, kind: 'none' };
  const tash = c.startsWith('1726');
  if (tash && (cls === 'biznes' || cls === 'premium')) return { range: base, place: P.n, kind: 'district' };
  const kmf = CLASS0.komfort.sale!, mid = (r: ClassRange) => r.mid ?? (r.lo + r.hi) / 2, ratio = mid(base!) / mid(kmf);
  const lo = P.d * 1e6 * ratio, hi = (P.hi ?? P.d * (1 + NEW_BUILD_UP)) * 1e6 * ratio;
  const kindSrc = own ? '' : ` — ${P.n} narxi (viloyat markazi; tuman maʼlumoti yoʻq)`;
  const tail = cls === 'komfort' ? '' : `, sinf nisbati × ${ratio.toFixed(2).replace('.', ',')}`;
  const src = P.src ? `${P.src}${tail ? ` (Lab usuli${tail}, P)` : ''}`
    : `${P.n}: oʻrtacha ${P.d.toString().replace('.', ',')} mln soʻm/m² (${tash ? MARKET_SRC.city : MARKET_SRC.region})${kindSrc}. Yangi uy: oʻrtachadan 0–20 % yuqori${tail} (Lab usuli, P)`;
  const t = P.t ? (cls === 'komfort' ? P.t : 'P') : own && cls === 'komfort' ? 'M' : 'P';
  return { range: { lo: Math.round(lo / 1e4) * 1e4, hi: Math.round(hi / 1e4) * 1e4, src, ref: P.src ? 'spot.uz' : 'ommaviy baholash markazi', at: P.at ?? (tash ? MARKET_AT.city : MARKET_AT.region), t }, place: P.n, kind: own ? 'district' : 'region' };
}
