/**
 * Yiriklashtirilgan smeta — yadro (02.12.2026, egasi: «umumiy smetani avtomatlashtirish, Oʻzbekiston bozoridagi qurilish va
 * material narxlari asosida … svay, konstruksiya turi, yer osti qurilishlariga qarab ham oʻzgarsin»).
 *
 * Usul: hajm × birlik narxi (konsepsiya bosqichi). Ekspertizaga topshiriladigan resurs smetasi EMAS.
 *  · Hajmlar — faqat loyihadan (`derive.ts`, garajlar, koʻcha profillari, vertikal reja); bu faylda hech narsa chizmadan qayta oʻlchanmaydi.
 *  · Narx kitobi ochiq: har bandda past va yuqori narx, birlik, manba, sana va belgi (M — manbali, P — eʼlon yoki taxmin).
 *  · Narxi topilmagan band «—» boʻlib qoladi va jami «toʻliq emas» deb belgilanadi — raqam oʻylab topilmaydi (Bogʻshunos `cost.ts` qoidasi).
 *  · Oʻrta qiymat manbada boʻlmasa — past va yuqorining oʻrtasi, `midCalc` belgisi bilan (manba emas, hisob).
 *  · Natija uch ustunda (past / oʻrta / yuqori), soʻm va dollarda; kurs — sozlama (sukut: Markaziy bank, 02.12.2026).
 *
 * Narxga taʼsir qiluvchi uch omil (egasi soʻragan) — har biri alohida band, koeffitsiyent emas:
 *  1) konstruksiya turi — `settings.construct` (QMQ 2.01.03-19, 3.1-jadval tizimlari) → toʻrtta «bino_*» bandi;
 *  2) yer osti qismi — yer osti avtoturargoh maydoni (garaj halqasi × sathlar) → «yerosti_turargoh»;
 *  3) svay poydevor — yoqilsa sotiladigan maydon (yalpi × netto ulushi) → «poydevor_svay».
 * Uchala omil uchun Oʻzbekiston boʻyicha ochiq narx topilmadi (yer osti, svay) yoki farq koʻrsatilmagan (temirbeton tizimlari) —
 * quruvchi maʼlumoti kelganda faqat narx kitobi toʻldiriladi, kod oʻzgarmaydi. Manbalar: loyiha hujjati `claude/smeta-holat.md`.
 */
import type { Project, ConstructSys } from './doc';
import { stagePlan } from './phasing';
import { marketSale, marketCom, marketLand, autoPlace, type MarketSale } from './market';
import { intlSale, intlTax } from './intlmarket';
import { cityCode } from './district';
import { placeOf } from './place';
import { constructionK, ICP_REF, ICP_AT } from './icp';
import type { Derived } from './derive';
import { frame, ringLocal, area, type XY } from './geo';
import { profileById, type PartKind } from './profiles';
import { facadeDelta } from './fasadnarx';

export type PTag = 'M' | 'P';
export type SecId = 'kochirish' | 'bino' | 'yerosti' | 'kocha' | 'obod' | 'yer' | 'tarmoq';
export const SEC_NAME: Record<SecId, string> = { kochirish: 'Koʻchirish va buzish', bino: 'Binolar', yerosti: 'Yer osti qismi va poydevor', kocha: 'Koʻchalar va avtoturargohlar', obod: 'Obodonlashtirish', yer: 'Yer ishlari', tarmoq: 'Muhandislik tarmoqlari' };
export const SEC_ORDER: SecId[] = ['kochirish', 'bino', 'yerosti', 'kocha', 'obod', 'yer', 'tarmoq'];

/** Narx kitobi bandi: narxlar soʻmda, QQS holati manbada koʻrsatilmagan. lo / hi — manbadagi chegaralar; null — narx topilmadi */
export interface PriceItem { k: string; sec: SecId; n: string; u: string; lo: number | null; hi: number | null; /** manbadagi oʻrta qiymat (boʻlsa) */ mid?: number; src: string; /** qisqa manba belgisi — tilga bogʻliq emas (interfeys uchun) */ ref?: string; at: string; t: PTag }

/** Markaziy bankning rasmiy kursi — sukut; foydalanuvchi oʻzgartiradi */
export const RATE0 = { v: 12021.82, at: '2026-12-02', src: 'Markaziy bank rasmiy kursi' };

const RC_SRC = 'Archemistry Lab narx bazasi (Toshkent, 2025–2026): komfort sinf, white-box, QQS bilan — 8,0–9,2 mln soʻm / m² sotiladigan maydon; biznes sinf va qimmat fasad — 12,5 mln gacha';
const RC = (k: ConstructSys, n: string): PriceItem => ({ k: `bino_${k}`, sec: 'bino', n, u: 'm² sotiladigan maydon', lo: 8_000_000, hi: 9_200_000, src: RC_SRC, ref: 'archemistry lab', at: '2026-12', t: 'M' });
/**
 * 04.12 (egasi): uy-joy sinfi — ekonom · komfort · biznes · premium (sukut komfort). Sinf faqat temirbeton «bino_*» bandlariga taʼsir qiladi
 * (gʻisht uy — oʻz narxi). Komfort — manbali baza (M). Qolganlari — nisbat usuli (P): komfort × sinf koeffitsiyenti; koeffitsiyentlar sinflar
 * orasidagi tannarx nisbatidan (tashqi manbalar), Toshkent chegaralari bilan tekshirilgan. Metodika: loyiha hujjati
 * `claude/tia-ekonomika-benchmark-04-12.md`, 7a. Sotuv narxi — 4b tushum uchun; hozir varaqda maʼlumot sifatida.
 */
export type HousingClass = 'ekonom' | 'komfort' | 'biznes' | 'premium';
export const HOUSING_CLASS: HousingClass[] = ['ekonom', 'komfort', 'biznes', 'premium'];
export interface ClassRange { lo: number; hi: number; mid?: number; src: string; ref: string; at: string; t: PTag }
export interface ClassPrice { n: string; /** koeffitsiyent komfortga (koʻrsatish uchun) */ k: [number, number]; /** null — narx kitobidagi baza */ build: ClassRange | null; sale: ClassRange | null }
export const CLASS0: Record<HousingClass, ClassPrice> = {
  ekonom: { n: 'Ekonom', k: [0.75, 0.85], build: { lo: 6_000_000, hi: 7_800_000, src: 'Lab hisobi: komfort × 0,75–0,85 (sinflar nisbati); pastki chegara — yersiz tannarx boʻsagʻasi 4,6–5,6 mln soʻm/m² dan yuqori', ref: 'archemistry lab', at: '2026-12', t: 'P' },
    sale: { lo: 9_600_000, hi: 12_600_000, src: 'Arzon tumanlar (Sergeli, Yangihayot, Bektemir): 800–1 050 $/m² (realting.uz, 05.2026)', ref: 'realting.uz', at: '2026-05', t: 'P' } },
  komfort: { n: 'Komfort', k: [1, 1], build: null,
    sale: { lo: 12_000_000, hi: 13_200_000, src: 'CMWP, Toshkent 2025 yakuni: ekonom va komfort 1 000–1 100 $/m² (spot.uz, 06.01.2026)', ref: 'cmwp · spot.uz', at: '2026-01', t: 'M' } },
  biznes: { n: 'Biznes', k: [1.3, 1.5], build: { lo: 10_400_000, hi: 13_800_000, src: 'Lab hisobi: komfort × 1,3–1,5 (sinflar nisbati); Lab bazasidagi namuna (12,5 mln gacha) oraliq ichida', ref: 'archemistry lab', at: '2026-12', t: 'P' },
    sale: { lo: 21_600_000, hi: 26_400_000, src: 'CMWP, Toshkent 2025 yakuni: biznes 1 800–2 200 $/m² (spot.uz, 06.01.2026)', ref: 'cmwp · spot.uz', at: '2026-01', t: 'M' } },
  premium: { n: 'Premium', k: [1.6, 2.2], build: { lo: 12_800_000, hi: 20_200_000, src: 'Lab hisobi: komfort × 1,6–2,2 (sinflar nisbati: ommaviy ↔ yuqori segment 1,6–1,9, ekonom ↔ biznes ≈ 2)', ref: 'archemistry lab', at: '2026-12', t: 'P' },
    sale: { lo: 33_700_000, hi: 39_700_000, src: 'CMWP, Toshkent 2025 yakuni: premium 2 800–3 300 $/m² (spot.uz, 06.01.2026)', ref: 'cmwp · spot.uz', at: '2026-01', t: 'M' } },
};
const RC_KEYS = new Set(['bino_monolit', 'bino_karkas', 'bino_toldirgich']);
/** Sinfga koʻra narx kitobi: temirbeton bino bandlari sinf narxiga almashtiriladi (komfort — oʻzgarishsiz) */
export function classBook(cls: HousingClass = 'komfort', book: PriceItem[] = PRICE0): PriceItem[] {
  const b = CLASS0[cls]?.build;
  return b ? book.map(p => (RC_KEYS.has(p.k) ? { ...p, lo: b.lo, hi: b.hi, mid: b.mid, src: b.src, ref: b.ref, at: b.at, t: b.t } : p)) : book;
}

const ASPHALT = { lo: 130_000, hi: 450_000, src: 'Past: asos tayyorlash bilan 5 sm asfalt — 130 ming soʻm/m² dan (asfalt.uz). Yuqori: yoʻl asfaltlash — 450 ming soʻm/m² dan (prom.uz eʼloni, 11.2025)', ref: 'asfalt.uz · prom.uz', at: '2025-11', t: 'P' as const };

/** Boshlangʻich narx kitobi — ochiq manbalar (02.12.2026 qidiruvi) va Archemistry Lab narx bazasi (02.12: quruvchi smetalari tahlili; manbalar koʻrsatilmaydi) */
export const PRICE0: PriceItem[] = [
  // 04.12 (4a): koʻchirish — «Koʻchirish xarajati» boʻlimidagi hisob (core/compensation.ts, OʻRQ-781 / OʻRQ-1149) bitta band boʻlib keladi; buzish — narx topilmadi
  { k: 'kochirish_komp', sec: 'kochirish', n: 'Koʻchirish kompensatsiyasi (OʻRQ-781 / OʻRQ-1149)', u: 'butun hudud', lo: null, hi: null, src: 'Koʻchirish xarajati boʻlimidagi dastlabki baho: bozor narxi — eʼlonlardagi soʻralgan narx yoki qoʻlda; baholovchi xulosasi emas', ref: 'compensation', at: '', t: 'P' },
  { k: 'buzish', sec: 'kochirish', n: 'Mavjud binolarni buzish va chiqindini olib ketish', u: 'm² qavatlar maydoni', lo: null, hi: null, src: 'Narx topilmadi (eʼlonlarda faqat «kelishilgan narx»)', at: '', t: 'P' },
  RC('monolit', 'Turar joy binosi — monolit temirbeton devorlar yoki yirik panel'),
  RC('karkas', 'Turar joy binosi — monolit karkas'),
  RC('toldirgich', 'Turar joy binosi — toʻldiruvchili karkas (gʻisht, blok)'),
  { k: 'bino_gisht', sec: 'bino', n: 'Turar joy binosi — gʻisht devorlar', u: 'm² sotiladigan maydon', lo: 5_600_000, hi: 7_500_000, src: 'Past: «sof tannarx» boʻsagʻasi, gʻishtli uy — 5,6 mln soʻm/m² (upl.uz, taklif, 12.2025). Yuqori: yakka uy, gʻisht quti — 5,5–7,5 mln soʻm/m² (ustabor.uz, 04.2026)', ref: 'upl.uz · ustabor.uz', at: '2026-04', t: 'P' },
  { k: 'bino_noturar', sec: 'bino', n: 'Alohida noturar bino (savdo, ofis, mehmonxona va boshqa)', u: 'm² yalpi maydon', lo: null, hi: null, src: 'Narx topilmadi', at: '', t: 'P' },
  // 08.12: fasad — tanlangan material farqi; asos (keramogranit ventfasad) bino narxi ichida, material tanlanmagan bino — farqsiz. Narx — loyihadan (core/fasadnarx.ts, projectEstimate)
  { k: 'fasad_farq', sec: 'bino', n: 'Fasad — tanlangan material farqi (asos: keramogranit ventfasad)', u: 'butun loyiha', lo: null, hi: null, src: 'Fasad materiali tanlangan binolar yoʻq', ref: 'fasad', at: '', t: 'P' },
  { k: 'maktab', sec: 'bino', n: 'Maktab', u: 'oʻrin', lo: 42_800_000, hi: 56_100_000, mid: 54_300_000, src: 'Toshkent dasturi: yangi maktab 1 855 oʻrin — 100,7 mlrd soʻm; qoʻshimcha korpuslar 945 oʻrin — 40,4 mlrd va 1 505 oʻrin — 84,5 mlrd soʻm (anhor.uz)', ref: 'anhor.uz', at: '2026-09', t: 'M' },
  { k: 'mtm', sec: 'bino', n: 'Maktabgacha taʼlim tashkiloti (alohida bino)', u: 'oʻrin', lo: 30_800_000, hi: 30_800_000, src: 'Bitta misol: Buxoro, 120 oʻrin — 3,7 mlrd soʻm (uza.uz)', ref: 'uza.uz', at: '2025-07', t: 'P' },
  { k: 'poliklinika', sec: 'bino', n: 'Poliklinika', u: 'qatnov/smena', lo: 68_600_000, hi: 68_600_000, src: 'Bitta misol: Buxoro, 9-son oilaviy poliklinika, 350 qatnov — 24 mlrd soʻmdan ortiq (buxoroisharif.uz)', ref: 'buxoroisharif.uz', at: '2026-09', t: 'P' },
  { k: 'yerosti_turargoh', sec: 'yerosti', n: 'Yer osti avtoturargoh', u: 'm²', lo: 3_790_000, hi: 4_910_000, src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026): 1 joyga ≈ 33 m² → 1 joy ≈ 126–164 mln soʻm', ref: 'archemistry lab', at: '2026-12', t: 'M' },
  { k: 'poydevor_svay', sec: 'yerosti', n: 'Svay poydevor (qoʻshimcha)', u: 'm² sotiladigan maydon', lo: 320_000, hi: 400_000, src: 'Archemistry Lab narx bazasi (2025–2026): koʻp qavatli monolit uy', ref: 'archemistry lab', at: '2026-12', t: 'M' },
  { k: 'turargoh_stilobat', sec: 'kocha', n: 'Stilobat ichidagi avtoturargoh', u: 'm²', lo: null, hi: null, src: 'Narx topilmadi', at: '', t: 'P' },
  { k: 'turargoh_kop', sec: 'kocha', n: 'Koʻp qavatli avtoturargoh', u: 'm²', lo: null, hi: null, src: 'Narx topilmadi', at: '', t: 'P' },
  { k: 'turargoh_ochiq', sec: 'kocha', n: 'Ochiq avtoturargoh — asfalt', u: 'm²', ...ASPHALT },
  { k: 'kocha_asfalt', sec: 'kocha', n: 'Koʻcha qatnov qismi, toʻxtash boʻlagi va velo yoʻlak — asfalt', u: 'm²', ...ASPHALT },
  { k: 'kocha_trotuar', sec: 'kocha', n: 'Trotuar — bruschatka', u: 'm²', lo: 73_000, hi: 123_500, src: 'Material 48 000–98 500 soʻm/m² (olx.uz eʼlonlari, 10.2026) va terish 25 000 soʻm/m² (bizorg.su); asos qatlami va bordyur kirmagan', ref: 'olx.uz · bizorg.su', at: '2026-10', t: 'P' },
  // 05.12 (sinov 40): qoplama narxlari (asfalt 130–450 ming, bruschatka) faqat ustki qatlam — koʻchaning qolgan qismlari alohida, narxi manbasiz
  // 06.12 (B6, E6): oldin narxsiz — koʻcha faqat qoplama narxida (≈ 165 ming soʻm/m², benchmarkdan 5–7 marta past) edi
  { k: 'kocha_qurilma', sec: 'kocha', n: 'Koʻcha qurilmasi — yoʻl asosi qatlamlari, bordyur, yomgʻir suvi tarmogʻi, yoritish', u: 'm²', lo: 700_000, hi: 1_000_000, src: 'Namuna (P), bitta benchmarkdan: Toshkent, Temur Malik koʻchasi 2 km (6 tasma, piyoda va velo yoʻlaklar, 37 tutashma) — qurilish-montaj ishlari 67,9 mlrd soʻm (kun.uz, 18.07.2024); qizil chiziq kengligi 28–35 m deb olinganda ≈ 0,97–1,21 mln soʻm/m² jami; qoplama (asfalt, trotuar) alohida bandlarda — ayirilgan. Har koʻcha loyihasi alohida — quruvchi yoki loyihachi narxi bilan almashtiring', ref: 'kun.uz', at: '2024-07', t: 'P' },
  { k: 'kocha_tramvay', sec: 'kocha', n: 'Tramvay yoʻli', u: 'm²', lo: null, hi: null, src: 'Narx topilmadi', at: '', t: 'P' },
  { k: 'maysa', sec: 'obod', n: 'Koʻkalamzorlashtirish — maysa (yoʻlak, jihoz va daraxtlarsiz)', u: 'm²', lo: 40_000, hi: 45_000, src: 'Rulonli maysa 40–45 ming soʻm/m² (prom.uz eʼloni)', ref: 'prom.uz', at: '2026', t: 'P' },
  { k: 'maydoncha', sec: 'obod', n: 'Bolalar va sport maydonchalari — rezina qoplama', u: 'm²', lo: 190_000, hi: 310_000, src: 'Rezina plita 190–310 ming soʻm/m² (stroyka.uz eʼloni); faqat qoplama materiali', ref: 'stroyka.uz', at: '2026', t: 'P' },
  // 10.12 (egasi «ok», 2-bosqich): daraxt koʻchati va maydoncha jihozlari — Toshkent eʼlonlari (P)
  { k: 'daraxt', sec: 'obod', n: 'Daraxt koʻchati', u: 'dona', lo: 250_000, hi: 700_000, src: 'Chinor koʻchati 250–700 ming soʻm/dona (olx.uz eʼlonlari, Toshkent, 05.2026); ekish ishi kirmagan', ref: 'olx.uz', at: '2026-05', t: 'P' },
  { k: 'jihoz_bolalar', sec: 'obod', n: 'Bolalar maydonchasi jihozlari — oʻyin majmuasi, argʻimchoq, qumdon', u: 'm²', lo: 60_000, hi: 180_000, src: 'Koʻcha oʻyin majmuasi 10,5–30 mln soʻm (Toshkent sotuvchilari eʼlonlari, 2026) ÷ Lab maydoncha moduli 14 × 12 m (168 m²)', ref: 'tkmd.gl.uz · joymax.uz', at: '2026-12', t: 'P' },
  { k: 'jihoz_sport', sec: 'obod', n: 'Sport maydonchasi jihozlari — workout majmuasi, trenajyorlar', u: 'm²', lo: 16_000, hi: 50_000, src: 'Workout majmuasi 5,3–10,3 mln, sport majmuasi 18–28,5 mln, basketbol ustuni 4,8 mln soʻm (Toshkent eʼlonlari, 2026) — modulga 10–30 mln ÷ Lab sport moduli 32 × 19 m (608 m²)', ref: 'turnik.uz · flagma.uz', at: '2026-12', t: 'P' },
  // 09.12 (egasi «ok»): inshoot ustidagi koʻkalamzorlik «pirogi» — yer osti avtoturargohi va stilobat tomidagi maysa ostida (ShNQ 2.03.10-24, 281-band);
  // tom gidroizolyatsiyasi va styajkasi avtoturargoh narxida. Grunt hajmi = shu maydon × 4-qadamdagi qalinlik (H2, sukut 1,0 m)
  { k: 'inshoot_drenaj', sec: 'obod', n: 'Inshoot ustidagi koʻkalamzorlik — drenaj qatlami va filtr (geotekstil)', u: 'm²', lo: 42_000, hi: 72_000, src: 'Profilli drenaj membranasi 14–22 ming va geotekstil 4 ming soʻm/m² (Toshkent eʼlonlari) + yotqizish 24–46 ming soʻm/m² (Archemistry Lab narx bazasi)', ref: 'prom.uz', at: '2026-12', t: 'P' },
  { k: 'inshoot_grunt', sec: 'obod', n: 'Inshoot ustidagi grunt — olib kelish, toʻkish va zichlash', u: 'm³', lo: 150_000, hi: 250_000, src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026): ish 150 ming soʻm/m³; grunt olib kelinsa + ≈ 100 ming soʻm/m³', ref: 'archemistry lab', at: '2026-12', t: 'M' },
  // 09.12 (egasi): hovlidagi qattiq qoplamalar smetada yoʻq edi — hajm Lab hovli geometriyasidan (Yard.areas.paving + paths, yongʻin yoʻlagi alohida)
  { k: 'hovli_qoplama', sec: 'obod', n: 'Hovli qoplamasi va piyoda yoʻlaklari — bruschatka', u: 'm²', lo: 73_000, hi: 123_500, src: 'Trotuar narxi: material 48 000–98 500 soʻm/m² (olx.uz eʼlonlari, 10.2026) va terish 25 000 soʻm/m² (bizorg.su); asos qatlami va bordyur kirmagan', ref: 'olx.uz · bizorg.su', at: '2026-10', t: 'P' },
  { k: 'hovli_yongin', sec: 'obod', n: 'Hovlidagi yongʻin yoʻlagi — 16 t yukka qoplama (asfalt yoki mustahkamlangan bruschatka)', u: 'm²', ...ASPHALT },
  // 19.12: keng alleya yonlari — gazon panjarasi ichida maysa. 22.12: Toshkent eʼlonlari topildi (flagma.uz) — hovli_qoplama kabi material + terish
  { k: 'hovli_alleya', sec: 'obod', n: 'Yashil alleya — 16 t yuk koʻtaradigan mustahkamlangan maysa (gazon panjarasi)', u: 'm²', lo: 75_000, hi: 150_000, src: 'Gazon panjarasi: termoplast modul 50 000 soʻm/m² (SMART SOLUTIONS, 07.2025), beton 688 × 488 × 80 mm 125 000 soʻm/m² (Durable Stone, 11.2026) — flagma.uz eʼlonlari; terish 25 000 soʻm/m² (bizorg.su, hovli_qoplama bilan bir xil). Asos qatlami (chaqiq tosh), tuproq-qum va maysa urugʻi kirmagan', ref: 'flagma.uz · bizorg.su', at: '2026-11', t: 'P' },
  { k: 'yer_qazish', sec: 'yer', n: 'Yer ishlari — qazish', u: 'm³', lo: 150_000, hi: 150_000, src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026): qazish, yuklash va tashib ketish', ref: 'archemistry lab', at: '2026-12', t: 'M' },
  { k: 'yer_tokish', sec: 'yer', n: 'Yer ishlari — toʻkish va zichlash', u: 'm³', lo: 150_000, hi: 250_000, src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026): ish 150 ming soʻm/m³; grunt olib kelinsa + ≈ 100 ming soʻm/m³', ref: 'archemistry lab', at: '2026-12', t: 'M' },
  { k: 'tarmoq_ulanish', sec: 'tarmoq', n: 'Shahar tarmoqlariga ulanish (texnik shartlar)', u: 'm² sotiladigan maydon', lo: null, hi: null, src: 'Narx topilmadi: texnik shartlar va ulanish toʻlovi har obyekt uchun alohida beriladi', at: '', t: 'P' },
  { k: 'tarmoq', sec: 'tarmoq', n: 'Tashqi muhandislik tarmoqlari (uchastka ichida)', u: 'm² sotiladigan maydon', lo: 240_000, hi: 240_000, src: 'Archemistry Lab narx bazasi (Toshkent, 2025–2026); shahar tarmoqlariga ulanish toʻlovi kirmaydi', ref: 'archemistry lab', at: '2026-12', t: 'M' },
];

/** Bozor koʻrsatkichlari — material narxlari (smetaga kirmaydi; varaqda maʼlumot uchun va keyin indeksatsiya uchun) */
export interface MatPrice { k: string; n: string; u: string; lo: number; hi: number; src: string; at: string; t: PTag }
export const MAT0: MatPrice[] = [
  { k: 'sement', n: 'Sement', u: 't', lo: 490_172, hi: 563_465, src: 'Birja kotirovkasi, 16–20.11.2026: qadoqsiz va qopda (spot.uzex.uz)', at: '2026-11', t: 'M' },
  { k: 'beton', n: 'Tovar beton M300 (B22,5)', u: 'm³', lo: 490_000, hi: 681_000, src: 'Toshkent eʼlonlari (prom.uz, stroyka.uz); bitta sotuvchida 630 507 soʻm, 12.11.2026 gacha', at: '2026-11', t: 'P' },
  { k: 'armatura', n: 'Armatura A500C', u: 't', lo: 8_200_000, hi: 12_180_000, src: 'Toshkent: ulgurji 8,2 mln, chakana 12,2 mln soʻm (flagma.uz, 07.2026); 9,5–9,8 mln (megametal.uz)', at: '2026-07', t: 'P' },
  { k: 'gisht', n: 'Pishiq gʻisht', u: 'dona', lo: 750, hi: 1_100, src: 'Toshkent eʼlonlari (olx.uz, 10.2026; prom.uz)', at: '2026-10', t: 'P' },
  { k: 'asfalt', n: 'Asfalt-beton qorishmasi', u: 't', lo: 570_000, hi: 660_000, src: 'asfalt-master.uz (B turi, II marka — 570 ming soʻmdan), asfalt.uz (660 ming soʻm)', at: '2026', t: 'P' },
];

/**
 * Ustamalar — hisob asosidan foiz. pct = null — foiz manbasi topilmadi («—»); on = false — sukutda qoʻshilmaydi.
 * 06.12 (B1, egasi: «yumshoq xarajatlar sukutda namuna oraligʻi bilan, P belgisi; kompaniya oʻz foizini kiritadi»): loyiha, nazorat va boshqaruv —
 * **namuna foizlar** (`sample`), manbasi — 04.12 da egasi bergan tijorat taklifi (Rossiya, 2024; `claude/feasibility-ekonomika-swot-tahlil-04-12.md`, 1.2–1.3)
 * va UK viability amaliyoti (`claude/tia-ekonomika-benchmark-04-12.md`, 2-boʻlim). Toshkent uchun bevosita manba yoʻq — shuning uchun P, varaqda «namuna»;
 * foydalanuvchi foiz kiritsa namuna belgisi ketadi («Kompaniya sozlamasi» barcha loyihalarga). Sukutda boʻsh qoldirish foydani oshirib koʻrsatardi (04.12 sinovi 39-band).
 */
export interface PctItem { k: string; n: string; pct: number | null; on: boolean; src: string; /** namuna foiz (P) — Toshkent manbasi yoʻq, taqqoslash hujjatlaridan */ sample?: boolean }
export const PCT0: PctItem[] = [
  { k: 'loyiha', n: 'Loyiha-qidiruv ishlari', pct: 4.5, on: true, sample: true, src: 'Namuna (P): tijorat taklifi (Rossiya, 2024) — loyiha ishlari (PPT, AGO, loyihalash) qurilishning 4,5 % i; UK viability amaliyoti 8–10 %. Oʻzbekiston: VM 21.10.2026 y. 584-son qarori (24.01.2027 dan) — qurilish qiymati va murakkablik toifasidan, jadval topilmadi. Kompaniya oʻz foizini kiritadi' },
  { k: 'ekspertiza', n: 'Ekspertiza', pct: null, on: false, src: 'Sukutda loyiha ishlari ichida (namuna taklifda alohida satr emas); foiz topilmadi — kompaniya alohida kiritsa yoqiladi' },
  { k: 'nazorat', n: 'Texnik va mualliflik nazorati', pct: 0.5, on: true, sample: true, src: 'Namuna (P): mualliflik nazorati — loyiha ishlari qiymatining 10 % (584-son qaror, byudjet obyektlari) ≈ qurilishning 0,5 % i; texnik nazorat foizi topilmadi — kompaniya kiritadi' },
  { k: 'boshqaruv', n: 'Ishlab chiquvchining boshqaruv xarajatlari', pct: 4, on: true, sample: true, src: 'Namuna (P): tijorat taklifi (Rossiya, 2024) — loyihani boshqarish jami xarajatning 4,1 % i. Toshkent uchun manba topilmadi (quruvchi smetalarida yoʻq) — kompaniya oʻz foizini kiritadi' },
  { k: 'kutilmagan', n: 'Kutilmagan xarajatlar', pct: 7, on: false, src: 'Archemistry Lab narx bazasi: 7 %. Bino narxlarida allaqachon bor — sukutda qoʻshilmaydi' },
  { k: 'qqs', n: 'QQS', pct: 12, on: false, src: 'QQS stavkasi 12 % (2026-yil soliq siyosati). Lab bazasidagi narxlarda QQS bor; eʼlon narxlarida koʻrsatilmagan — sukutda qoʻshilmaydi' },
];

/** Loyihada saqlanadigan sozlama (2-bosqichda `settings.cost`): kurs, hudud koeffitsiyenti, svay, qoʻlda kiritilgan narx va foizlar */
export interface CostSet {
  rate?: number; rateAt?: string;
  /** hudud koeffitsiyenti — barcha narxli bandlarga (sukut 1) */
  region?: number;
  /** svay poydevor (sukut: yoʻq) */
  piles?: boolean;
  prices?: Record<string, { lo?: number | null; hi?: number | null; mid?: number; src?: string; at?: string }>;
  pct?: Record<string, { pct?: number | null; on?: boolean }>;
  /** 04.12: uy-joy sinfi (sukut komfort) */
  cls?: HousingClass;
  /** 07.12: sotuv narxi joyi — `core/market.ts PLACES` kodi (tuman, shahar, «yangi-toshkent»); yoʻq — loyiha tumanidan */
  place?: string;
  /** 08.12: ekonomika darajasi — 'tia' (yuqori: 6 satr, bitta varaq; sukut) yoki 'batafsil' (smeta bandlari, pul oqimi, sezgirlik) */
  mode?: 'tia' | 'batafsil';
  /** 04.12 (4a): majburiyatlar taqsimoti — ijtimoiy obyektni byudjet qursa (sukut: investor) */
  payer?: Partial<Record<SocialKey, 'byudjet'>>;
  /** 04.12 (4b): tushum va foyda sozlamalari (core/feas.ts) */
  feas?: import('./feas').FeasSet;
  /** 04.12: SWOT — yashirilgan bandlar va foydalanuvchi bandlari (core/swot.ts) */
  swot?: import('./swot').SwotSet;
}

export type SocialKey = 'maktab' | 'mtm' | 'poliklinika';
export const SOCIAL_KEYS: SocialKey[] = ['maktab', 'mtm', 'poliklinika'];
export interface CostQty { k: string; q: number }
/** Vertikal rejadan: qazish va toʻkish hajmi, m³ (hisob boʻlmasa — berilmaydi, band chiqmaydi) */
export interface CostIn { cut?: number; fill?: number; piles?: boolean;
  /** 04.12 (4a): koʻchirish — kompensatsiya jami, $ (null — narxi kiritilmagan toifa bor) va buziladigan qavatlar maydoni, m² */
  comp?: { usd: number | null; area: number } }

const RES_USES = new Set(['turar', 'aralash', 'yakka']);
/** oʻz birligida (oʻrin, qatnov) yoki garajlar orqali hisoblanadigan funksiyalar — «alohida noturar bino» ga kirmaydi */
const OWN_UNIT = new Set(['maktab', 'mtm', 'poliklinika', 'avtoturargoh']);
const STREET_KEY: Record<PartKind, string> = { qatnov: 'kocha_asfalt', parkovka: 'kocha_asfalt', avtobus: 'kocha_asfalt', velo: 'kocha_asfalt', trotuar: 'kocha_trotuar', yashil: 'maysa', ajratuvchi: 'maysa', tramvay: 'kocha_tramvay' };
const lineLen = (p: XY[]): number => p.reduce((t, q, i) => (i ? t + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

/**
 * Hajmlar roʻyxati — loyihadan.
 *  · Turar joy binosi: sotiladigan maydon = kvartiralar (`resNet`) + shu binolardagi noturar qavatlar × netto ulushi; band — konstruksiya tizimiga koʻra.
 *    Manbalardagi «1 m² tannarx» sotiladigan maydonga nisbatan aytiladi (TALQIN) — yalpi maydonga koʻpaytirilsa, natija 1 / netto ulushi marta oshib ketardi.
 *  · Koʻchalar: har koʻcha oʻqi uzunligi × profil tasmalari; yigʻindi qizil chiziqlar orasidagi maydonga (`streetArea`) keltiriladi — chorrahalar ikki marta sanalmaydi.
 *  · Avtoturargoh: garaj halqasi × sathlar; ochiq — «Avtoturargoh» parsellari (koʻp qavatli garaj izi ayirilgan) va yer usti garajlari.
 */
export function costQuantities(doc: Project, D: Derived, o: CostIn = {}): CostQty[] {
  const s = doc.settings, fr = frame(doc.origin), acc = new Map<string, number>();
  const add = (k: string, v: number) => { if (v > 0 && Number.isFinite(v)) acc.set(k, (acc.get(k) ?? 0) + v); };
  const g = D.gfaByUse ?? {};
  const builtIn = Object.entries(g).filter(([u]) => RES_USES.has(u)).reduce((t, [, v]) => t + v, 0);
  add(`bino_${s.construct ?? 'monolit'}`, D.resNet + builtIn * s.netToGross);
  add('bino_noturar', Object.entries(g).filter(([u]) => !RES_USES.has(u) && !OWN_UNIT.has(u)).reduce((t, [, v]) => t + v, 0));
  if (doc.buildings.some(b => b.mat)) add('fasad_farq', 1);   // 08.12: narx — projectEstimate (fasadnarx.facadeDelta)
  add('maktab', D.schoolCap);
  add('mtm', (D.mtmPlots ?? []).reduce((t, p) => t + p.cap, 0));
  add('poliklinika', Math.floor((g.poliklinika ?? 0) / 15));
  let mlFoot = 0;
  for (const q of doc.garages) {
    if (q.truck) continue;
    const a = area(ringLocal(fr, q.ring)), lv = Math.max(1, q.levels || 1);
    if (q.kind === 'yer_osti') add('yerosti_turargoh', a * lv);
    else if (q.kind === 'stilobat') add('turargoh_stilobat', a * lv);
    else if (q.kind === 'kop_qavatli') { add('turargoh_kop', a * lv); mlFoot += a; }
    else add('turargoh_ochiq', a);
  }
  add('turargoh_ochiq', Math.max(0, (D.zoneArea?.avtoturargoh ?? 0) - mlFoot));
  if (o.comp && o.comp.area > 0) { add('kochirish_komp', 1); add('buzish', o.comp.area); }
  if (o.piles) add('poydevor_svay', D.gfa * s.netToGross);   // 02.12: Lab bazasidagi narx 1 m² sotiladigan maydonga
  const bands = new Map<string, number>(); let raw = 0;
  for (const st of doc.streets) {
    const L = lineLen(ringLocal(fr, st.axis));
    for (const p of profileById(st.profile).parts) { bands.set(STREET_KEY[p.k], (bands.get(STREET_KEY[p.k]) ?? 0) + L * p.w); raw += L * p.w; }
  }
  const f = raw > 0 && D.streetArea > 0 ? D.streetArea / raw : 1;
  for (const [k, v] of bands) add(k, v * f);
  add('kocha_qurilma', D.streetArea > 0 ? D.streetArea : raw);
  add('maysa', (D.greenArea ?? 0) + (D.yardGreen ?? 0) + (D.greenSt ?? 0));   // 09.12: stilobat tomidagi maysa ham (86-band hisobiga kirmasa ham, quriladi); 11.12: yongʻin yoʻlagi ostidagisi hovli geometriyasida qirqilgan
  add('maydoncha', D.playGot ?? 0);
  add('daraxt', D.yardTrees ?? 0);
  { const ob = (D.greenUg ?? 0) + (D.greenSt ?? 0); add('inshoot_drenaj', ob); add('inshoot_grunt', ob * (D.soil ?? 1)); }   // 09.12: inshoot ustidagi maysa ostidagi qatlamlar
  add('hovli_qoplama', D.yardPave ?? 0); add('hovli_yongin', Math.max(0, (D.yardFire ?? 0) - (D.yardAlley ?? 0))); add('hovli_alleya', D.yardAlley ?? 0);   // 09.12: hovlidagi qoplamalar (maktab/MTM uchastkalarisiz)
  add('jihoz_bolalar', D.playKids ?? 0); add('jihoz_sport', D.playSport ?? 0);   // 10.12: maydoncha jihozlari (maktab/MTM uchastkalarisiz)
  add('yer_qazish', o.cut ?? 0); add('yer_tokish', o.fill ?? 0);
  add('tarmoq_ulanish', D.gfa * s.netToGross);
  add('tarmoq', D.gfa * s.netToGross);
  const order = new Map(PRICE0.map((p, i) => [p.k, i]));
  return [...acc].map(([k, q]) => ({ k, q })).sort((a, b) => (order.get(a.k) ?? 99) - (order.get(b.k) ?? 99));
}

/** 04.12 (4b): tushum uchun maydonlar — turar joy (kvartiralar, `resNet`), tijorat (noturar qavatlar va binolar × netto ulushi),
 *  turargoh joylari (yer osti, stilobat, koʻp qavatli garajlar maydoni ÷ 33 m²/joy — narx kitobidagi nisbat) */
export function feasQuantities(doc: Project, D: Derived): { res: number; com: number; park: number } {
  const s = doc.settings, g = D.gfaByUse ?? {};
  const com = Object.entries(g).filter(([u]) => !OWN_UNIT.has(u)).reduce((t, [, v]) => t + v, 0) * s.netToGross;
  const P = tikPark(doc, D);
  return { res: Math.max(0, D.resNet), com: Math.max(0, com), park: s.cost?.mode === 'tia' ? Math.min(P.drawn, P.need) : P.drawn };   // 10.12: TIK — talab boʻyicha
}

/**
 * 10.12 (egasi, 09.12: «yengil hisobni rus analogidagi shablon asosida tuzsak»; prototip — claude.ai/artifact/Wc798J9Fe1ZcyRRM5G1TPy):
 * TIK (texnik-iqtisodiy koʻrsatkichlar) rejimi — НЦС 81-02-01 tuzilishi: binolar, turargoh, uchastka ichidagi tarmoqlar va obodonlashtirish,
 * buyurtmachi xarajatlari. Batafsil smetadan farqi:
 *  · koʻchirish va tutash koʻchalar kirmaydi (НЦС: uchastkadan tashqari obyektlar alohida) — ular batafsil smetada qoladi;
 *  · inshootdagi turargoh (yer osti, stilobat, koʻp qavatli) — chizilgan sigʻim emas, ShNQ 2.07.01-23, 29-jadval talabi:
 *    talab − ochiq joylar; chizilgani kam boʻlsa — chizilgani. Sabab: generator garajni butun sathlar bilan quradi (07.12: talabdan 1,9–3 barobar).
 */
export const TIK_DROP_SEC = new Set<SecId>(['kochirish']);
export const TIK_KEEP_KOCHA = new Set(['turargoh_stilobat', 'turargoh_kop', 'turargoh_ochiq']);
export const TIK_PARK_KEYS = new Set(['yerosti_turargoh', 'turargoh_stilobat', 'turargoh_kop']);
/**
 * Inshootdagi turargoh: chizilgan joylar va TIK talabi (29-jadval talabi − ochiq joylar).
 * 22.12 (egasi: «Nimalarni tuzatish kerak parkovkada?»): joylari chizilgan garajda — aynan chizilgan son (avval hammasida maydon ÷ 33 m² edi va
 * tushumga chizmada yoʻq joylar qoʻshilardi: 40 misoldan 16 tasida 2 918 joy). Joylari chizilmagan (eski) loyihada — avvalgidek maydon ÷ 33 m².
 */
export function tikPark(doc: Project, D: Derived): { drawn: number; need: number; k: number } {
  const fr = frame(doc.origin);
  let pm = 0, inStruct = 0, seen = 0;
  for (const q of doc.garages) {
    if (q.truck) continue;
    if (!(q.kind === 'yer_osti' || q.kind === 'stilobat' || q.kind === 'kop_qavatli')) continue;
    if (q.stalls?.length) seen += q.spaces; else pm += area(ringLocal(fr, q.ring)) * Math.max(1, q.levels || 1);
    inStruct += q.spaces;
  }
  const drawn = seen + Math.floor(pm / 33), open = Math.max(0, D.parkingProv - inStruct);
  const need = Math.max(0, D.parkingReq - open);
  return { drawn, need, k: drawn > 0 ? Math.min(1, need / drawn) : 1 };
}
/** TIK hajmlari: koʻchirish va tutash koʻchalar chiqariladi, inshootdagi turargoh — talab boʻyicha */
export function tikQuantities(q: CostQty[], book: PriceItem[], k: number): CostQty[] {
  const sec = new Map(book.map(p => [p.k, p.sec]));
  return q.filter(x => { const s = sec.get(x.k); return !(s && TIK_DROP_SEC.has(s)) && !(s === 'kocha' && !TIK_KEEP_KOCHA.has(x.k)); })
    .map(x => (TIK_PARK_KEYS.has(x.k) ? { ...x, q: x.q * k } : x));
}

/** 04.12 (4c): navbatlar — binolar yalpi maydoni navbat raqami boʻyicha. 06.12 (B4): amaldagi navbatlar — qoʻlda yoki taklif (`core/phasing stagePlan`) */
export function stageGfa(doc: Project): { st: number; gfa: number; auto?: boolean }[] {
  const P = stagePlan(doc); return P.list.map(x => ({ st: x.st, gfa: x.gfa, ...(P.auto ? { auto: true } : {}) }));
}

export interface Tri { lo: number; mid: number; hi: number }
export interface CostLine { k: string; sec: SecId; n: string; u: string; q: number; /** birlik narxi, soʻm (null — narx yoʻq) */ p: Tri | null; /** oʻrta qiymat hisoblangan (manbada yoʻq) */ midCalc: boolean; sum: Tri | null; src: string; ref: string; at: string; t: PTag; /** narx foydalanuvchi tomonidan kiritilgan */ user: boolean; /** 06.12 (B7): narx sanasi `PRICE_STALE_M` oydan eski */ stale: boolean; /** kim toʻlaydi (ijtimoiy obyektlar) */ payer: 'investor' | 'byudjet' }
export interface CostSec { id: SecId; name: string; sum: Tri; n: number; un: number }
export interface PctLine { k: string; n: string; pct: number | null; on: boolean; sum: Tri | null; src: string; /** namuna foiz (P) — foydalanuvchi oʻzgartirmagan */ sample: boolean }
export interface Estimate {
  lines: CostLine[]; secs: CostSec[]; pct: PctLine[];
  /** narxli bandlar yigʻindisi (ustamalarsiz) va jami (ustamalar bilan), soʻm */
  base: Tri; total: Tri; usd: Tri;
  /** narxi yoʻq bandlar va foizi yoʻq (yoqilgan) ustamalar soni; 0 boʻlsa smeta toʻliq */
  unpriced: number; complete: boolean;
  /** 1 m² yer usti yalpi maydonga, soʻm (maydon berilmasa — null) */
  perM2: Tri | null;
  rate: number; rateAt: string; region: number;
  /** 04.12 (4a): byudjet qiladigan bandlar yigʻindisi (ustamalarsiz) va investor ulushi = jami − byudjet */
  budget: Tri; investor: Tri;
  /** uy-joy sinfi va uning bozor sotuv narxi (1 m², soʻm) */
  cls: HousingClass; sale: Tri | null;
  /** 06.12 (B5): sotuv narxi manbasi — belgi, matn, joy (tuman / shahar; null — Toshkent shahri boʻyicha CMWP) */
  saleT: PTag; saleSrc: string; salePlace: string | null;
  /** 07.12 (S4): tijorat (noturar) sotuv narxi, 1 m² soʻm — joy boʻyicha sukut (`market.marketCom`); null — maʼlumot yoʻq («—») */
  saleCom: Tri | null; saleComT: PTag; saleComSrc: string;
  /** 08.12 (B3): yer toʻlovi sukuti — butun uchastka, soʻm: v — oʻrta va yuqori, lo — past; perM2 — 1 m² yer narxi; Toshkent shahridan tashqarida — null */
  land?: { v: number; lo: number; perM2: number; m2: number; t: PTag; src: string; at: string } | null;
  /** 06.12 (B7): eskirgan narxli bandlar — soni, smeta summasidagi ulushi (oʻrta qiymat), eng eski sana; QQS holati (smetaga qoʻshilganmi) */
  stale: { n: number; share: number; oldest: string | null }; vatOn: boolean;
  /** 09.12 (X1): xorijiy loyiha — mamlakat (ISO alfa-2) va narx kitobi koeffitsiyenti k = PLI ÷ PLI(UZ) (ICP 2021, P);
   *  k = null — mamlakat ICP da yoʻq: narxlar «—», oʻz narxi kiritiladi. Oʻzbekistonda — yoʻq */
  intl?: { country: string; k: number | null; pli: number | null; pliUz: number; ref: string; at: string;
    /** 09.12 (X2): foyda soligʻi sukuti, % (OECD, `intlmarket.intlTax`; null — jadvalda yoʻq) va manbasi; sotuv narxi dollarda, 1 m² (null — sukut yoʻq) */
    tax?: number | null; taxSrc?: string; saleUsd?: [number, number] | null } | null;
}

const tri = (lo: number, mid: number, hi: number): Tri => ({ lo, mid, hi });
const mul = (a: Tri, k: number): Tri => tri(a.lo * k, a.mid * k, a.hi * k);
const plus = (a: Tri, b: Tri): Tri => tri(a.lo + b.lo, a.mid + b.mid, a.hi + b.hi);
const ZERO: Tri = tri(0, 0, 0);

/** Narx kitobi + foydalanuvchi narxlari → bandning uchta birlik narxi. Bitta chegara berilgan boʻlsa — uchalasi shu qiymat */
export function unitPrice(it: PriceItem, ov?: NonNullable<CostSet['prices']>[string]): { p: Tri | null; midCalc: boolean; user: boolean } {
  const has = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const user = !!ov && (has(ov.lo) || has(ov.hi) || has(ov.mid));
  // foydalanuvchi bandga tegsa — manba chegaralari aralashtirilmaydi (bitta narx kiritilsa, oraliq yoʻq)
  const lo = user ? (has(ov!.lo) ? ov!.lo : null) : it.lo, hi = user ? (has(ov!.hi) ? ov!.hi : null) : it.hi, m0 = user ? ov!.mid : it.mid;
  if (has(m0) && lo == null && hi == null) return { p: tri(m0, m0, m0), midCalc: false, user };
  if (lo == null && hi == null) return { p: null, midCalc: false, user };
  const a = lo ?? hi!, b = hi ?? lo!, L = Math.min(a, b), H = Math.max(a, b);
  return has(m0) ? { p: tri(L, Math.min(H, Math.max(L, m0)), H), midCalc: false, user } : { p: tri(L, (L + H) / 2, H), midCalc: L !== H, user };
}

/** Smeta: hajmlar × narx kitobi (+ foydalanuvchi narxlari), hudud koeffitsiyenti, ustamalar, dollar. `gfa` — 1 m² ga keltirish uchun */
/** 06.12 (B7, E7): narx sanasi eskirishi — 6 oydan eski narx ogohlantiriladi (2027-yilda narxlar «jim» eskirmasin) */
export const PRICE_STALE_M = 6;
/** «2026-07», «2026» (yil oʻrtasi deb olinadi) → necha oy oldin; sana yoʻq — null */
export function monthsOld(at: string, now: Date = new Date()): number | null {
  const m = /^(\d{4})(?:-(\d{2}))?/.exec(at ?? ''); if (!m) return null;
  const y = +m[1], mo = m[2] ? +m[2] : 6;
  return (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - mo);
}
export const isStale = (at: string, now: Date = new Date()): boolean => { const k = monthsOld(at, now); return k != null && k > PRICE_STALE_M; };

export function estimate(qty: CostQty[], set: CostSet = {}, gfa = 0, book: PriceItem[] = PRICE0, mkt?: MarketSale, now: Date = new Date(), com?: ClassRange | null): Estimate {
  const by = new Map(book.map(p => [p.k, p])), region = set.region && set.region > 0 ? set.region : 1;
  const rate = set.rate && set.rate > 0 ? set.rate : RATE0.v, rateAt = set.rate && set.rate > 0 ? set.rateAt ?? '' : RATE0.at;
  const lines: CostLine[] = [];
  for (const x of qty) {
    const it = by.get(x.k); if (!it || !(x.q > 0)) continue;
    const ov = set.prices?.[x.k], u = unitPrice(it, ov);
    lines.push({ k: it.k, sec: it.sec, n: it.n, u: it.u, q: x.q, p: u.p, midCalc: u.midCalc, sum: u.p ? mul(u.p, x.q * (it.sec === 'kochirish' && it.k === 'kochirish_komp' ? 1 : region)) : null, src: u.user ? ov?.src ?? '' : it.src, ref: u.user ? '' : it.ref ?? '', at: u.user ? ov?.at ?? '' : it.at, t: it.t, user: u.user, stale: !!u.p && isStale(u.user ? ov?.at ?? '' : it.at, now), payer: set.payer?.[it.k as SocialKey] === 'byudjet' ? 'byudjet' : 'investor' });
  }
  const secs: CostSec[] = SEC_ORDER.map(id => { const ls = lines.filter(l => l.sec === id); return { id, name: SEC_NAME[id], sum: ls.reduce((t, l) => (l.sum ? plus(t, l.sum) : t), ZERO), n: ls.length, un: ls.filter(l => !l.sum).length }; }).filter(x => x.n);
  const base = secs.reduce((t, x) => plus(t, x.sum), ZERO);
  // ustamalar: har biri asosdan; QQS — asos va boshqa ustamalar yigʻindisidan
  const P = PCT0.map(p => { const o = set.pct?.[p.k] ?? {}; return { ...p, ...o, sample: !!p.sample && (o.pct == null) }; });
  let extra = ZERO;
  const pct: PctLine[] = P.filter(p => p.k !== 'qqs').map(p => { const ok = p.on && typeof p.pct === 'number' && p.pct >= 0, sum = ok ? mul(base, p.pct! / 100) : null; if (sum) extra = plus(extra, sum); return { k: p.k, n: p.n, pct: p.pct ?? null, on: p.on, sum, src: p.src, sample: p.sample && ok }; });
  const vat = P.find(p => p.k === 'qqs');
  if (vat) { const ok = vat.on && typeof vat.pct === 'number' && vat.pct >= 0, sum = ok ? mul(plus(base, extra), vat.pct! / 100) : null; if (sum) extra = plus(extra, sum); pct.push({ k: vat.k, n: vat.n, pct: vat.pct ?? null, on: vat.on, sum, src: vat.src, sample: false }); }
  const total = plus(base, extra), unpriced = lines.filter(l => !l.sum).length + pct.filter(p => p.on && p.sum == null).length;
  const budget = lines.filter(l => l.payer === 'byudjet' && l.sum).reduce((t, l) => plus(t, l.sum!), ZERO), investor = tri(total.lo - budget.lo, total.mid - budget.mid, total.hi - budget.hi);
  const cls: HousingClass = set.cls && CLASS0[set.cls] ? set.cls : 'komfort', sl = mkt ? mkt.range : CLASS0[cls].sale;
  const cm = com !== undefined ? com : marketCom(undefined).range;   // 07.12 (S4): berilmasa — Toshkent shahri oʻrtachasi
  return { lines, secs, pct, base, total, usd: mul(total, 1 / rate), unpriced, complete: unpriced === 0 && lines.length > 0, perM2: gfa > 0 ? mul(total, 1 / gfa) : null, rate, rateAt, region,
    budget, investor, cls, sale: sl ? tri(sl.lo, sl.mid ?? (sl.lo + sl.hi) / 2, sl.hi) : null,
    saleT: sl?.t ?? 'P', saleSrc: sl?.src ?? 'Bu hudud uchun sotuv narxi topilmadi — oʻz narxingizni kiriting', salePlace: mkt?.place ?? null,
    saleCom: cm ? tri(cm.lo, cm.mid ?? (cm.lo + cm.hi) / 2, cm.hi) : null, saleComT: cm?.t ?? 'P', saleComSrc: cm?.src ?? 'Bu hudud uchun tijorat narxi topilmadi — oʻz narxingizni kiriting',
    stale: (() => { const st = lines.filter(l => l.stale), all = lines.reduce((t, l) => t + (l.sum?.mid ?? 0), 0); const ats = st.map(l => l.at).sort(); return { n: st.length, share: all > 0 ? st.reduce((t, l) => t + l.sum!.mid, 0) / all : 0, oldest: ats[0] ?? null }; })(),
    vatOn: !!pct.find(p => p.k === 'qqs' && p.sum) };
}

/** Loyihadan toʻgʻridan-toʻgʻri: hajmlar va smeta */
export function projectEstimate(doc: Project, D: Derived, set: CostSet = {}, o: CostIn = {}): Estimate {
  const rate = set.rate && set.rate > 0 ? set.rate : RATE0.v, cu = o.comp?.usd;
  // koʻchirish: compensation.ts natijasi ($) bitta bandning narxi boʻladi; narxi kiritilmagan toifa boʻlsa — «—»
  // 08.12: fasad farqi — loyihadan (manfiy boʻlishi mumkin: asosdan arzon material)
  const fd = doc.buildings.some(b => b.mat) ? facadeDelta(doc) : null;
  const book = classBook(set.cls).map(p => (p.k === 'kochirish_komp' && cu != null && cu >= 0 ? { ...p, lo: cu * rate, hi: cu * rate }
    : p.k === 'fasad_farq' && fd ? { ...p, lo: fd.lo, hi: fd.hi, t: fd.t, src: fd.src, at: fd.at, ref: fd.t === 'M' ? 'archemistry lab' : 'archemistry lab · eʼlonlar' } : p));
  const cls: HousingClass = set.cls && CLASS0[set.cls] ? set.cls : 'komfort';
  // 09.12 (X1): xorijda — narx kitobi × k (ICP 2021); X2: sotuv narxi — rasmiy statistika (KZ, KG, TJ), foyda soligʻi — OECD; tijorat va yer sukuti yoʻq
  const cc = doc.origin ? placeOf(doc.origin[0], doc.origin[1]).country : 'UZ', X = cc && cc !== 'UZ' ? intlBook(book, cc) : null;
  if (X) {
    const S = intlSale(cls, cc!, doc.origin, rate), tx = intlTax(cc!);
    const e = estimate(costQuantities(doc, D, { ...o, piles: o.piles ?? set.piles }), set, D.gfa, X.book, S, new Date(), null);
    return { ...e, saleSrc: S.range ? e.saleSrc : 'Xorijiy loyiha: bu mamlakat uchun rasmiy sotuv narxi hali yoʻq — oʻz narxingizni kiriting (yoki zararsizlik narxiga qarang)', land: null,
      intl: { ...X.intl, tax: tx?.v ?? null, taxSrc: tx?.src ?? `${cc}: OECD foyda soligʻi jadvalida yoʻq — sukut Oʻzbekiston stavkasi; oʻz stavkangizni kiriting`, saleUsd: S.usd } };
  }
  const place = set.place ?? autoPlace(doc.origin);   // 08.12: Yangi Toshkent chegarasi ichida — YT narxi (stat.uz da «Yuqorichirchiq» edi)
  const dist = cityCode(doc.settings.district, doc.origin);   // 09.12 (Q1): Toshkent shahri ichidagi uchastka viloyat narxini olmaydi
  const q0 = costQuantities(doc, D, { ...o, piles: o.piles ?? set.piles }), qs = set.mode === 'tia' ? tikQuantities(q0, book, tikPark(doc, D).k) : q0;   // 10.12: TIK
  const e = estimate(qs, set, D.gfa, book, marketSale(cls, dist, place), new Date(), marketCom(dist, place).range);   // 06.12 (B5): tuman narxi; 07.12 (S4): tijorat narxi
  // 08.12 (B3): yer toʻlovi sukuti — Toshkent shahri auksionlari oʻrtachasi × butun uchastka (P)
  const lb = marketLand(dist, place), m2 = D.siteHa * 1e4;
  return { ...e, land: lb && m2 > 0 ? { v: Math.round(lb.perM2 * m2), lo: Math.round(lb.lo * m2), perM2: lb.perM2, m2, t: lb.t, src: lb.src, at: lb.at } : null };
}

/**
 * 09.12 (X1; egasi 08.12, 19:45: «xorijda hech boʻlmaganda feasibility darajasida»; `claude/xalqaro-ekonomika-metodika-08-12.md`, 2-boʻlim):
 * xorijiy loyiha — hisob tuzilmasi oʻsha, faqat narx manbasi almashadi: Lab narx kitobi × k, k = mamlakat qurilish narxi darajasi ÷
 * Oʻzbekistonniki (Jahon banki ICP 2021, `core/icp.ts`, P). Sotuv, tijorat va yer toʻlovi sukuti yoʻq (X2 gacha) — oʻz narxi kiritiladi,
 * aks holda natija — xarajat va zararsizlik narxi. Mamlakat ICP da boʻlmasa — narxlar «—» (oʻylab topilmaydi).
 * Koʻchirish kompensatsiyasi (oʻz hisobi, $) koʻpaytirilmaydi.
 */
export function intlBook(book: PriceItem[], country: string): { book: PriceItem[]; intl: NonNullable<Estimate['intl']> } {
  const ck = constructionK(country), k = ck?.k ?? null;
  const kTxt = k != null ? k.toFixed(2).replace('.', ',') : '';
  const out = book.map(p => p.k === 'kochirish_komp' ? p : k == null ? { ...p, lo: null, hi: null, mid: undefined }
    : { ...p, lo: p.lo != null ? p.lo * k : null, hi: p.hi != null ? p.hi * k : null, mid: p.mid != null ? p.mid * k : undefined, t: 'P' as PTag, ref: `${p.ref ?? 'archemistry lab'} × ICP`,
      src: `${p.src} × ${kTxt} — ${country}: qurilish narxi darajasi ${ck!.pli.toString().replace('.', ',')} ÷ Oʻzbekiston ${ck!.pliUz.toString().replace('.', ',')} (Jahon banki, ICP ${ICP_AT}; Lab usuli, P)` });
  return { book: out, intl: { country, k, pli: ck?.pli ?? null, pliUz: ck?.pliUz ?? constructionK('UZ')!.pliUz, ref: ICP_REF, at: ICP_AT } };
}

/** Pul miqdori uchun oʻlchov: eng katta qiymatga qarab mlrd / mln / ming (interfeys va varaq bir xil yozsin) */
export function moneyScale(v: number): { div: number; unit: 'mlrd' | 'mln' | 'ming' | '' } {
  const a = Math.abs(v);
  return a >= 1e9 ? { div: 1e9, unit: 'mlrd' } : a >= 1e6 ? { div: 1e6, unit: 'mln' } : a >= 1e4 ? { div: 1e3, unit: 'ming' } : { div: 1, unit: '' };
}
