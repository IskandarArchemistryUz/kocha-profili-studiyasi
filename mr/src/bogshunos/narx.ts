/**
 * Bogʻshunos — narxlar kitobi (22.12.2026, egasi: «albom va smeta»).
 *
 * Qoidalar:
 *  · har bandda past va yuqori narx, manba (savdo maydonchasi nomi), oy va belgi: P — Toshkent eʼloni, T — hisobiy norma aralashgan;
 *  · `p` — past va yuqorining oʻrtasi (manbada yozilmagan, hisoblangan). Smeta har doim oraliq bilan koʻrsatiladi;
 *  · narx nimani qamrab olmasligi manba matnida yozilgan (asos, oʻrnatish, poydevor);
 *  · ishonchli eʼlon topilmagan bandda narx yoʻq va sababi yozilgan. Raqam oʻylab topilmaydi;
 *  · Master reja smetasida ham bor bandlar (qoplama, asfalt, maysa, rezina, daraxt, jihoz, yer ishlari) — oʻsha qiymatlar
 *    (`core/cost.ts`); tengligini `bogshunos_smeta` sinovi tekshiradi. Kitob koʻchirilgan, chunki core/cost.ts hisob worker'iga ortiqcha modullarni tortadi.
 *
 * Transheya: Lab bazasidagi qazish narxi (150 ming soʻm/m³) × kesim (T): suv 0,5 × 1,2 m, kanalizatsiya 0,7 × 1,5 m, sugʻorish 0,3 × 0,5 m, kabel 0,35 × 0,8 m, aloqa 0,3 × 0,5 m.
 */
import { FURN, tarmoqda } from './library';

export interface Price { k: string; n: string; u: string; p: number | null; lo?: number; hi?: number; src: string; at: string; t: 'P' | 'N' | 'A' | 'T' }

const orta = (lo: number, hi: number): number => { const r = hi >= 1e6 ? 1000 : hi >= 1e4 ? 100 : 10; return Math.min(hi, Math.max(lo, Math.round((lo + hi) / 2 / r) * r)); };
const bor = (k: string, n: string, u: string, lo: number, hi: number, src: string, at: string, t: Price['t'] = 'P'): Price => ({ k, n, u, p: orta(lo, hi), lo, hi, src, at, t });
const yoq = (k: string, n: string, u: string, src = 'narx topilmadi, taklif soʻraladi'): Price => ({ k, n, u, p: null, src, at: '', t: 'P' });

/* ---- bir necha bandda takrorlanadigan narxlar ---- */
type Asos = [lo: number, hi: number, src: string, at: string];
const BRUS: Asos = [73_000, 123_500, 'material 48 000–98 500 soʻm/m² (olx.uz), terish 25 000 soʻm/m² (bizorg.su); asos va bordyur alohida', '2026-10'];
const ASFALT: Asos = [130_000, 450_000, 'asos bilan 5 sm asfalt 130 ming soʻm/m² dan (asfalt.uz), yoʻl asfaltlash 450 ming soʻm/m² dan (prom.uz)', '2025-11'];
const REZINA: Asos = [190_000, 310_000, 'rezina plita 190–310 ming soʻm/m² (stroyka.uz); yotqizish bilan takliflar 220–300 ming (prom.uz); asos alohida', '2026-12'];
const TAXTA: Asos = [327_000, 484_000, 'yogʻoch-polimer taxta (prom.uz, olx.uz); eʼlonda birligi yozilmagan, m² deb olindi, tekshirilsin', '2026-12'];
const MAYSA: Asos = [40_000, 45_000, 'rulonli maysa (prom.uz)', '2026'];
const USTUN: Asos = [1_300_000, 4_400_000, 'bogʻ chirogʻi va 4 m ustun, LED bilan (prom.uz); poydevor va oʻrnatish kirmagan', '2026-12'];
const PAST: Asos = [1_000_000, 1_000_000, 'landshaft chirogʻi 1 mln soʻmdan (prom.uz); oʻrnatish kirmagan', '2026-12'];
const SKAMEYKA: Asos = [800_000, 1_650_000, 'koʻcha skameykasi (prom.uz)', '2026-12'];
const URNA3: Asos = [800_000, 1_200_000, 'uch boʻlimli urna (prom.uz)', '2026-12'];
const SOYA: Asos = [4_800_000, 15_000_000, 'metall shiypon 4,8 mln soʻmdan, gumbazli 15 mln soʻmgacha (prom.uz)', '2026-12'];
const STOL: Asos = [3_400_000, 3_800_000, 'skameykali bogʻ stoli toʻplami (prom.uz)', '2026-12'];
const WORKOUT: Asos = [5_300_000, 10_300_000, 'workout majmuasi (turnik.uz, flagma.uz)', '2026-12'];

export const PRICE0: Price[] = [
  // yoʻllar va qoplamalar
  bor('yol_asosiy', 'Asosiy yoʻl qoplamasi (bruschatka)', 'm²', ...BRUS),
  bor('yol_ikkinchi', 'Ikkinchi darajali yoʻl qoplamasi (bruschatka)', 'm²', ...BRUS),
  bor('yol_soqmoq', 'Soʻqmoq (chaqiq tosh, 15 sm)', 'm²', 34_500, 43_500, 'chaqiq tosh va qum-shagʻal 230–290 ming soʻm/m³ (prom.uz) × 0,15 m; yoyish ishi kirmagan', '2026-12', 'T'),
  bor('yol_sohil', 'Sohil yoʻli (taxta pol)', 'm²', ...TAXTA),
  bor('yol_promenada', 'Promenada (tabiiy tosh)', 'm²', 135_000, 225_000, 'granit plita 110–200 ming soʻm/m² (prom.uz), terish 25 000 soʻm/m² (bizorg.su); asos alohida', '2026-12'),
  bor('yol_velo', 'Velo yoʻlak (asfalt, asos bilan)', 'm²', ...ASFALT),
  bor('yol_yugurish', 'Yugurish yoʻlagi (rezina qoplama)', 'm²', ...REZINA),
  bor('yol_servis', 'Yongʻin-qutqaruv yoʻli (avtomobil yuki koʻtaradigan plitka, asosi bilan)', 'm²', 165_000, 239_500, 'plitka va terish 73–123,5 ming soʻm/m² (olx.uz, bizorg.su) + asos 0,4 m × 230–290 ming soʻm/m³ (prom.uz); 8 sm qalin plitka narxi aniqlashtirilsin', '2026-12', 'T'),
  bor('z_maydon', 'Maydon qoplamasi (bruschatka)', 'm²', ...BRUS),
  bor('z_avto', 'Avtoturargoh (asfalt)', 'm²', ...ASFALT),
  bor('z_xizmat', 'Xizmat hovlisi (asfalt)', 'm²', ...ASFALT),
  bor('asos', 'Yoʻl va maydoncha asosi (chaqiq tosh, 15 sm)', 'm³', 230_000, 290_000, 'chaqiq tosh 230–240 ming, qum-shagʻal 270–290 ming soʻm/m³ (prom.uz); zichlash ishi kirmagan', '2026-12', 'T'),
  bor('bordyur', 'Bordyur (yoʻlak chetlari)', 'm', 52_900, 67_200, '1 m li bordyur toshi (prom.uz); oʻrnatish ishi kirmagan', '2026-12'),
  yoq('zina_rampa', 'Zina va rampalar (beton, tosh)', 'm', 'narx topilmadi: beton, qolip va ish ishchi loyihada hisoblanadi'),
  yoq('koprik', 'Piyoda koʻprigi', 'm²', 'narx topilmadi: konstruksiya loyihasidan keyin'),
  // koʻkalamzor
  bor('maysa', 'Maysa (rulonli)', 'm²', ...MAYSA),
  bor('otloq', 'Oʻtloq (urugʻ ekish)', 'm²', 40_000, 40_000, 'urugʻ ekish 40 ming soʻm/m² (prom.uz)', '2026'),
  bor('z_gulzor', 'Gulzor (koʻp yillik gullar, 5 tup/m²)', 'm²', 50_000, 175_000, 'lavanda koʻchati 10–35 ming soʻm/tup (olx.uz) × 5 tup/m²', '2026-12', 'T'),
  bor('daraxt_yirik', 'Yirik daraxt koʻchati (3 m va undan baland)', 'dona', 250_000, 700_000, 'chinor koʻchati 250–700 ming soʻm (olx.uz); ekish ishi kirmagan', '2026-05'),
  bor('daraxt_kichik', 'Kichik daraxt koʻchati', 'dona', 100_000, 240_000, 'pitomnik eʼlonlari (olx.uz); ekish ishi kirmagan', '2026-12'),
  bor('igna', 'Igna bargli koʻchat (1,5 m dan)', 'dona', 380_000, 650_000, 'qrim qaragʻayi 380 ming, Arizona sarvi 650 ming soʻm (prom.uz); ekish ishi kirmagan', '2026-12'),
  bor('buta', 'Buta koʻchati', 'dona', 75_000, 200_000, 'ligustrum 75 ming, zirk 200 ming soʻm (prom.uz); ekish ishi kirmagan', '2026-12'),
  yoq('kochirish', 'Daraxtni koʻchirib oʻtqazish', 'dona', 'narx topilmadi: eʼlonlarda (olx.uz, 12.2026) narx kelishiladi'),
  yoq('kesish', 'Daraxt kesish va toʻnka olish', 'dona', 'narx topilmadi: eʼlonlarda (olx.uz, 12.2026) narx kelishiladi'),
  yoq('botqoq', 'Botqoq qirgʻoq (qamish, gil, tosh)', 'm²'),
  yoq('yomgir', 'Yomgʻir bogʻi (drenaj qatlami, oʻsimlik)', 'm²'),
  // maydonchalar
  bor('bolalar', 'Bolalar maydonchasi qoplamasi (rezina)', 'm²', ...REZINA),
  bor('jihoz_bolalar', 'Bolalar maydonchasi jihozlari', 'm²', 60_000, 180_000, 'oʻyin majmuasi 10,5–30 mln soʻm (tkmd.gl.uz, joymax.uz) ÷ 168 m² li maydoncha', '2026-12', 'T'),
  bor('sport', 'Sport maydonchasi qoplamasi (rezina)', 'm²', ...REZINA),
  bor('jihoz_sport', 'Sport maydonchasi jihozlari', 'm²', 16_000, 50_000, 'workout va sport majmualari 10–30 mln soʻm (turnik.uz, flagma.uz) ÷ 608 m² li maydoncha', '2026-12', 'T'),
  bor('z_workout', 'Workout maydoni qoplamasi (rezina)', 'm²', ...REZINA),
  bor('z_piknik', 'Piknik joyi (maysa)', 'm²', ...MAYSA),
  bor('terrasa', 'Kafe terrasasi (taxta pol)', 'm²', ...TAXTA),
  yoq('amfiteatr', 'Amfiteatr (beton yoki tosh pogʻonalar)', 'm²'),
  yoq('z_skeyt', 'Skeyt-park (beton)', 'm²'),
  yoq('z_suv_oyin', 'Suv oʻyin maydoni (favvora, drenaj)', 'm²'),
  yoq('z_it', 'It sayr maydoni (toʻsiq, qoplama)', 'm²'),
  yoq('z_jamoat', 'Jamoat bogʻi (ekin pushtalari, sugʻorish)', 'm²'),
  yoq('z_mevazor', 'Mevazor (koʻchatlar bilan)', 'm²'),
  yoq('z_suv_maydon', 'Suv bosadigan maydon (qoplama, drenaj)', 'm²'),
  yoq('z_tozalash', 'Tozalash hovuzi (qazish, gil ekran, suv oʻsimliklari)', 'm²'),
  yoq('z_qumlik', 'Qumli yoki shagʻalli sohil', 'm²'),
  yoq('z_ormoncha', 'Zich oʻrmoncha (koʻchatlar, mulcha)', 'm²'),
  yoq('z_tepalik', 'Manzara tepaligi (maysa bilan)', 'm²'),
  yoq('z_yovvoyi', 'Qoplamani kesish va tuproq qoʻshish', 'm²'),
  yoq('z_pogona', 'Suvga tushuvchi pogʻonalar (beton yoki tosh)', 'm²'),
  bor('yer', 'Yer ishlari (qazish va toʻkish)', 'm³', 150_000, 250_000, 'Archemistry Lab narx bazasi (Toshkent): qazish va tashish 150 ming, grunt keltirilsa 250 ming soʻm/m³', '2026-12', 'P'),
  // muhandislik tarmoqlari
  bor('suv', 'Suv quvuri (PE Ø50–63, transheya bilan)', 'm', 98_200, 116_300, 'quvur 8,2–26,3 ming soʻm/m (prom.uz) + transheya 0,6 m³/m (Archemistry Lab narx bazasi)', '2026-12', 'T'),
  bor('kanal', 'Kanalizatsiya (PVX Ø160–200, transheya bilan)', 'm', 224_000, 227_500, 'quvur 66,5–70 ming soʻm/m (prom.uz) + transheya 1,05 m³/m (Archemistry Lab narx bazasi); quduqlar kirmagan', '2026-12', 'T'),
  bor('sugorish', 'Sugʻorish magistrali (PE Ø50–63, transheya bilan)', 'm', 30_700, 48_800, 'quvur 8,2–26,3 ming soʻm/m (prom.uz) + transheya 0,15 m³/m (Archemistry Lab narx bazasi)', '2026-12', 'T'),
  bor('sug_klapan', 'Sugʻorish elektr klapani', 'dona', 180_000, 187_100, 'elektr klapan (prom.uz, olx.uz)', '2026-12'),
  bor('sug_sepgich', 'Sugʻorish sepgichi (20 m² maysaga bitta)', 'dona', 27_200, 31_600, 'yerga oʻrnatiladigan sepgich (prom.uz, olx.uz)', '2026-12', 'T'),
  bor('sug_pult', 'Sugʻorish boshqaruv pulti', 'dona', 768_000, 1_719_000, 'avtomatik pult (prom.uz, olx.uz)', '2026-12'),
  bor('kabel', 'Elektr kabeli 0,4 kV (4×16, transheyada)', 'm', 48_000, 52_000, 'zirhli kabel 6–10 ming soʻm/m (flagma.uz) + transheya 0,28 m³/m (Archemistry Lab narx bazasi)', '2026-12', 'T'),
  bor('aloqa', 'Optik kabel (transheyada)', 'm', 27_000, 28_800, 'optik kabel 4,5–6,3 ming soʻm/m (prom.uz) + transheya 0,15 m³/m (Archemistry Lab narx bazasi)', '2026-12', 'T'),
  // jihozlar
  bor('ustun', 'Yoritish ustuni 4 m (LED)', 'dona', ...USTUN),
  bor('past', 'Past yoritkich 1 m (LED)', 'dona', ...PAST),
  bor('kamera', 'Kuzatuv kamerasi', 'dona', 297_000, 741_000, 'tashqi kamera (prom.uz); ustun va oʻrnatish kirmagan', '2026-12'),
  yoq('wc', 'Hojatxona moduli', 'dona', 'narx topilmadi: eʼlonlarda faqat koʻchma kabina bor (3,2–5,5 mln soʻm, prom.uz, 12.2026)'),
  yoq('favvora', 'Ichimlik favvorasi', 'dona', 'narx topilmadi: koʻcha favvorasi eʼloni yoʻq (prom.uz, olx.uz, 12.2026)'),
  bor('uya', 'Uya qutisi (qush yoki koʻrshapalak)', 'dona', 120_000, 300_000, 'yogʻoch qush uyasi (olx.uz); oʻrnatish kirmagan', '2026-12'),
];

/** Kutubxona jihozlari (dona): eʼlon topilgan turlar. Qolganlari narxsiz, sababi bilan */
const JIHOZ: Record<string, Asos> = {
  skameyka: SKAMEYKA, skameyka_s: SKAMEYKA,
  skameyka_beton: [999_000, 1_346_000, 'oddiy beton skameyka (prom.uz); yuqori mustahkam beton turi topilmadi', '2026-10'],
  podium: [1_470_000, 2_180_000, 'taxta pol 327–484 ming soʻm/m² (prom.uz) × 4,5 m²; ramkasi va oʻrnatish kirmagan', '2026-12'],
  urna: [225_000, 700_000, 'koʻcha urnasi (prom.uz)', '2026-12'], it_urna: [225_000, 700_000, 'alohida eʼlon topilmadi, koʻcha urnasi narxi olindi (prom.uz)', '2026-12'], urna_2: URNA3, urna_3: URNA3,
  pergola: SOYA, shiypon: SOYA,
  soyabon: [2_784_000, 9_682_000, 'bogʻ soyaboni 3 × 3 dan 4 × 6 m gacha (prom.uz)', '2026-12'],
  piknik_stol: STOL, stol_aylana: STOL, stol_birikkan: STOL,
  piknik_mgn: [3_400_000, 3_800_000, 'skameykali bogʻ stoli toʻplami (prom.uz); aravacha joyi bor turi alohida topilmadi', '2026-12'],
  tennis_stol: [7_503_000, 13_420_000, 'koʻcha tennis stoli (prom.uz), sotuvda tugagan', '2026-12'],
  trenajyor: [1_000_000, 3_000_000, 'koʻcha trenajyori (prom.uz)', '2026-11'],
  turnik: WORKOUT, workout_modul: WORKOUT,
  basket: [4_650_000, 4_819_000, 'basketbol ustuni, halqa balandligi 2,3–3,05 m (olx.uz)', '2026-12'],
  darvoza: [1_400_000, 1_780_000, 'mini-futbol darvozasi 1,4 mln, toʻri 380 ming soʻm (olx.uz)', '2026-12'],
  velo_turargoh: [6_325_000, 6_325_000, 'velo turargoh, buyurtma bilan (glotr.uz)', '2026-12'],
  majmua: [10_500_000, 30_000_000, 'koʻcha oʻyin majmuasi (tkmd.gl.uz, joymax.uz)', '2026-12'],
  arg: [10_000_000, 10_000_000, 'ikki oʻrinli argʻimchoq 10 mln soʻmdan (prom.uz)', '2026-12'],
  tepalik: [10_000_000, 10_000_000, 'sirpanchiq 10 mln soʻmdan (prom.uz)', '2026-12'],
  karusel: [9_000_000, 9_000_000, 'karusel 9 mln soʻmdan (prom.uz)', '2026-12'],
  qumdon: [2_280_000, 2_280_000, 'qumdon (prom.uz)', '2026-12'],
};
const JIHOZ_YOQ: Record<string, string> = {
  shaxmat: 'narx topilmadi: koʻcha uchun beton shaxmat stoli eʼloni yoʻq (prom.uz, olx.uz, 12.2026)',
  stend: 'narx topilmadi: eʼlonlarda faqat koʻchma va xona ichidagi stendlar bor (prom.uz, 12.2026)',
};
PRICE0.push(...FURN.filter(f => !tarmoqda(f.id)).map(f => { const a = JIHOZ[f.id]; return a ? bor(`f_${f.id}`, f.n, 'dona', ...a) : yoq(`f_${f.id}`, f.n, 'dona', JIHOZ_YOQ[f.id]); }));

/** Foydalanuvchi narxlari (loyihada saqlanadi): kalit → narx va manba */
export type UserPrices = Record<string, { p: number | null; src: string }>;
/** Kitob + foydalanuvchi narxi. Son kiritilgan bandda foydalanuvchi narxi (oraliqsiz); son oʻchirilgan yoki kiritilmagan bandda kitob narxi */
export const mergePrices = (u: UserPrices = {}): Price[] => PRICE0.map(p => { const x = u[p.k]; return x?.p == null ? p : { ...p, p: x.p, lo: x.p, hi: x.p, src: x.src, at: '' }; });

/* ---- hisob: hajm × narx (panel ham, varaq ham shu yerdan) ---- */
export interface Line { k: string; grp: string; n: string; u: string; q: number; p: number | null; lo: number | null; hi: number | null; sum: number | null; sumLo: number | null; sumHi: number | null; src: string; at: string; t: string }
export interface Smeta { lines: Line[]; /** oʻrta, past va yuqori jami, soʻm */ tot: number; lo: number; hi: number; priced: number; unpriced: number; byGrp: { grp: string; sum: number; lo: number; hi: number; n: number; un: number }[] }

export const GRP: Record<string, string> = { yol: 'Yoʻllar va maydonlar', yashil: 'Koʻkalamzorlashtirish', dastur: 'Dastur elementlari', tarmoq: 'Muhandislik tarmoqlari', jihoz: 'Jihozlar' };

/** «73–123,5»; past va yuqori teng boʻlsa bitta son */
export const oraliq = (lo: number, hi: number, f: (v: number) => string): string => (f(lo) === f(hi) ? f(lo) : `${f(lo)}–${f(hi)}`);
/** Jami oraliq, mln soʻm: «649–1 049». Panel va varaqda bir xil yaxlitlanadi */
export const jamiMln = (S: Pick<Smeta, 'lo' | 'hi'>, fmt: (v: number, d?: number) => string): string => oraliq(S.lo, S.hi, v => fmt(v / 1e6, v < 9.5e6 ? 1 : 0));
/** Bitta band summasi, mln soʻm: 95 mingdan kichigi yuzdan birgacha */
export const bandMln = (lo: number, hi: number, fmt: (v: number, d?: number) => string): string => oraliq(lo, hi, v => fmt(v / 1e6, v < 95_000 ? 2 : 1));
/** «2026-10» yoki «2026-10-05» → «10.2026», «05.10.2026» */
const sana = (s: string): string => s.replace(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/, (_, y: string, m: string, d?: string) => (d ? `${d}.${m}.${y}` : `${m}.${y}`));
/** Narx manbasi sanasi bilan: «Koʻcha skameykasi (prom.uz), 12.2026»; narxi yoʻq bandda — sababi */
export const manbaYoz = (l: Pick<Line, 'src' | 'at'>): string => l.src.charAt(0).toUpperCase() + l.src.slice(1) + (l.at ? `, ${sana(l.at)}` : '');

/** Hajmlar × narxlar kitobi. Kitobda bandi boʻlmagan hajm ham kiradi, narxsiz */
export function hisobla(q: { k: string; grp: string; q: number }[], book: Price[] = PRICE0): Smeta {
  const by = new Map(book.map(p => [p.k, p])), x = (a: number | null | undefined, b: number) => (a == null ? null : a * b);
  const lines: Line[] = q.map(({ k, grp, q }) => { const p = by.get(k) ?? PRICE0.find(z => z.k === k) ?? { k, n: k, u: '', p: null, src: '', at: '', t: 'P' as const }, lo = p.p == null ? null : p.lo ?? p.p, hi = p.p == null ? null : p.hi ?? p.p;
    return { k, grp, n: p.n, u: p.u, q, p: p.p, lo, hi, sum: x(p.p, q), sumLo: x(lo, q), sumHi: x(hi, q), src: p.src, at: p.at, t: p.t }; });
  const S = (L: Line[], k: 'sum' | 'sumLo' | 'sumHi') => L.reduce((s, l) => s + (l[k] ?? 0), 0);
  const byGrp = Object.keys(GRP).map(g => { const L = lines.filter(l => l.grp === g); return { grp: g, sum: S(L, 'sum'), lo: S(L, 'sumLo'), hi: S(L, 'sumHi'), n: L.length, un: L.filter(l => l.sum == null).length }; }).filter(g => g.n);
  return { lines: lines.sort((a, b) => Object.keys(GRP).indexOf(a.grp) - Object.keys(GRP).indexOf(b.grp)), tot: S(lines, 'sum'), lo: S(lines, 'sumLo'), hi: S(lines, 'sumHi'), priced: lines.filter(l => l.sum != null).length, unpriced: lines.filter(l => l.sum == null).length, byGrp };
}
