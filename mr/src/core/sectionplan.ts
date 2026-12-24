/**
 * Qavat rejasi — SEKSIYALAR va QOIDA boʻyicha:
 *   1) bino seksiyalarga boʻlinadi: L tutashuvi — burchak seksiyasi, T tutashuvi — tanasi alohida, uzun qanot tutashuvda
 *      boʻlinadi, toʻgʻri qismlar ≤ 36 m (TAXMIN). Seksiyalar orasida yongʻin devori, koridorlar uzilgan — har seksiyaning
 *      oʻz zina-lift yadrosi va kirishi bor; uzun umumiy koridor yoʻq;
 *   2) yadro seksiyaning eng «foydasiz» joyida: burchak seksiyasida — ichki burchakda (zina hovli fasadida, kirish hovlidan),
 *      boshqalarida — hovli tomonda, avvalo derazasiz (boshqa qanotga tegib turgan) fasad qismida;
 *   3) yadro → koridor (MOP) → qolgan maydon koridorga perpendikulyar, fasad modullari toʻrida kesiladi: har kvartira
 *      koridorga eshik va fasadga deraza bilan;
 *   4) tekshiruv: eshik oʻz seksiyasi MOP idan (≥ 0,9 m); deraza bor; kvartira chuqurligi (maydon / deraza fasadi eni) ≤ 10,5 m
 *      — «qorongʻi» kvartira boʻlmasin (TAXMIN; xona chuqurligi ≤ 6 m — SanQvaN 0102-25, 97-band); shart bajarilmasa qoʻshni
 *      kvartiraga qoʻshiladi, boʻlmasa — texnik.
 *
 * Qanot chuqurligi ≥ 13 m — ikki tomonlama (oʻrta koridor), < 13 m — bir tomonlama (koridor hovli fasadi boʻylab).
 * Meʼyorlar (ShNQ 2.01.02-04, asl matn): 5.13 — seksiya qavatidagi kvartiralar > 500 m² boʻlsa ≥ 2 evakuatsiya chiqishi;
 * 5.27 — koridor eni ≥ 1,2 m; 5.31 — lift oldi ≥ 1,6 m; 5.25 — koridor > 60 m boʻlinadi; 5.40 — > 28 m da tutunsiz zina.
 * Yadro oʻlchami, lift soni, kvartira maydonlari, seksiya uzunligi — TAXMIN (ShNQ 2.08.01-19 matni kerak).
 */
import polygonClipping, { type Polygon, type MultiPolygon } from 'polygon-clipping';
import { area, obb2, signedArea, type XY } from './geo';
import { splitAtReflex } from './roof';
import { pickInteriorK, ownInterior, deepLit, furnKey, noFurniture } from './aptplan';
import { snapMarks, stepSet, fillSpan, jointWidthMm, type StructGrid, type GridSystem } from './axes';
import { liftRule, liftDim, liftHallW, type LiftPref, type LiftRule } from './liftnorm';
import { chainPlan, cornerN2, newRejects, wingChain, type ChainOpts, type ChainResult } from './chainplan';
import { towerPlans } from './towerplan';
import { faceLen, lenLimit } from './seysmik';
import { liftAdj, fixLiftAdj } from './liftadj';
import { finalPlan } from './finalplan';
import { starOf, starRing, veeNode, type AxisOpts, type NodePlan } from './axisplan';
import { hubVars, type HubPlan } from './hubplan';
import { crossVars, isPlus } from './crossplan';
import { combOf, teeOf, teeVars, zedOf, type Tee } from './teeplan';
import { band, stripAt, stripNode, stripOf, stripVars, type StripVar } from './stripplan';
import { convex, cornerBodies, heated, ringNode, spineBody, spineNear, spines, type Body, type RingPlan, type Spine } from './ringplan';
import { planFrame } from './planframe';
import { isTall, onPN, pnKey, pnUA, withPN } from './plannorm';
import { uaPlanChecks } from './planua';

export interface FacadeMod { a: XY; b: XY; az: number; blind: boolean; /** 05.11: modul konstruktiv oʻqlar oraligʻida (chegaralari oʻqda) */ grid?: true }
export interface RuleApt {
  /** 19.12: DBN toʻplami bilan tuzilgan (boshqalarida maydon yoʻq) */ ns?: 'UA';
  rooms: number; ring: XY[]; area: number;
  /** eshik: MOP bilan umumiy chegara oʻrtasi */ door: XY;
  /** shu umumiy kesma uzunligi (eshik faqat shu oraliqda turishi mumkin) */ doorLen?: number;
  /** fasad modullari (derazalar) */ mods: number[];
  /** sanuzel + dahliz — eshik yonida */ wet: XY[];
  /** xona boʻlinmalari */ walls: [XY, XY][];
  /** qanot va seksiya */ wing: number; sec: number;
  /** hovli tomonidagi tasmada (1-qavatda — yashovchilar xonalari) */ court?: boolean;
  /** qiyshiq devor yonidagi ponasimon qoʻshimcha (lodjiya) — kvartira halqasiga kiritilgan */ loggia?: XY[][];
  /** ichki reja qoʻlda sozlamalari (V2, 31.10) — aptplan */ inner?: InnerOv;
  /** 05.11: koridor uchidagi C/L torets kvartirasi (dahlizi — koridor qoldigʻi) */ torets?: boolean;
  /** 07.12: xonalar soni rejada belgilangan (burchak ustuni — egasi: «3x»), maydon boʻyicha qayta hisoblanmaydi (1-jadval va derazalar chegarasi qoladi) */ kFix?: boolean;
  /** 22.12: zanjir bergan xona soni. Oraliq hisobda deraza oraliqlari toʻri hali kvartira devorlariga moslanmagan boʻladi (95 m² li oʻtma kvartirada 4 oʻrniga 2) — yakuniy hisob shu sondan boshlanadi; qoʻlda oʻzgartirilsa — oʻchadi */ k0?: number;
  /** 22.12: pogʻona qavatidagi kvartira — andozalar shakliga tushmadi, ichki reja chizilmaydi (core/stepplan.ts) */ bare?: boolean;
  /** 07.12: burchak seksiyasining qisqa qoʻli — bitta tekis kvartira (ikki qarama-qarshi fasadli boʻlishi mumkin) */ endArm?: boolean;
  /** 11.12 (egasi): eshik lift xolliga — yoʻlak uchidagi eshikdan zinagacha > 12 m boʻlganda zanjir rejasi tanlagan nuqta (yakuniy tekshiruv ham shundan oʻlchaydi) */ hallDoor?: XY; /** 24.12: hallDoor Binokorda qoʻyilgan eshik — kvartira va yoʻlak chetida turgan boʻlsa, joyi qayta tanlanmaydi */ doorFix?: boolean;
  /** 11.12: 28 m dan baland binoning uch kvartirasi zina yonidagi qoldiqni olgan (egasi: «4x») — torets cheklovi 3 emas, 4 xona (miks ruxsat bersa) */ grown?: boolean;
  /** 07.12: haqiqiy sof maydon (ichki reja xonalari yigʻindisi, 34-band) — 0,85 andozasi xonalar sonini kamaytirgan chegaraviy holatda hisoblanadi */ net?: number;
}
/** Kvartira ichki rejasi qoʻlda: flip — umumiy xona qarama-qarshi tomonda; dK — umumiy xona devori siljishi, m; master — master-blok majburan yoqilgan/oʻchirilgan; slide — hoʻl xonalar eshigi surma */
export interface InnerOv { /** 04.11 (egasi): 1 xonali — studiya formati (oshxona umumiy xonada) */ studio?: boolean; flip?: boolean; /** 23.12: koʻzgudagi seksiya — reja asl tomonda tuzilib, qaytariladi */ mir?: boolean; dK?: number; master?: boolean; slide?: boolean; /** 31.10: qoʻlda surilgan ichki devorlar — [oʻq (0: u, 1: v), asl koordinata, oraliq boshi, oxiri, siljish m] (mahalliy reja tizimida) */ mv?: [number, number, number, number, number][]; /** eshiklar: [devor, kesma, s (m, devor boshidan), tomon ±1, ilgak 0/1] */ dr?: [number, number, number, number, number][]; /** xona turlari: [xona tartibi, tur] */ rk?: [number, string][] }
/** Kvartira boʻlmagan xona: texnik / ombor, 1-qavatda — savdo, velo-kolyaska, zal, tozalash anjomlari ombori (ShNQ 2.08.01-19, 3.14) */
export type RoomKind = 'texnik' | 'ombor' | 'savdo' | 'velo' | 'zal' | 'tozalash';
export interface PlanRoom { ring: XY[]; kind: RoomKind; sec: number; door: XY; /** 07.12: eshik yadro tuzilganda belgilangan (orolcha omborlari — lift tomonida), qayta hisoblanmaydi */ doorFix?: boolean }
export interface RuleSection { mop: XY[][]; stairs: XY[][]; lifts: XY[][]; apts: number[]; corridorLen: number; corner: boolean; /** 1-qavatda koʻcha tomondan kirish (skvoznoy kirish xolli) */ entry?: XY[][]; /** 07.12: zina oldidagi tamburlar (MOP ning qismi; evakuatsiya masofasi tambur eshigigacha) */ tambur?: XY[][]; /** 07.12: yorugʻlik choʻntagi — fasaddagi oynasi poldan shiftgacha */ glaze?: XY[][]; /** 11.12: lift xolli (MOP qismi) — 328-band «umumiy yoʻlaklar» poliga kirmaydi (TALQIN, egasi) */ hall?: XY[][] }
export interface RulePlan {
  /** 19.12: DBN toʻplami bilan tuzilgan — tekshiruv va ichki reja keyin ham shu toʻplamda */ ns?: 'UA';
  kind: 'ikki' | 'bir' | 'aralash';
  /** 08.11: fasadga chiqarilgan, lekin marsh uzunligi (≥ 5,7 m) sigʻmagan zina kataklari soni — «koʻrib chiqish» */
  shortStairs?: number;
  /** 12.11: miksdagi eng katta kvartira turi (< 3 boʻlsa) — torets kvartirasi xonalari shundan oshmaydi */
  kMax?: number;
  /** 06.12: liftlar qoidasi (ShNQ 2.08.01-24, 6-ilova / hisob) — har seksiya yadrosi uchun; liftShort — sigʻmagan liftlar soni (hammasi boʻyicha) */
  liftRule?: LiftRule; liftShort?: number;
  /** 06.12: bitta yadroli seksiyaning chegaraviy uzunligi, m (173–175-bandlar, secMaxLen) */
  secMax?: number;
  /** 08.12 (egasi, seysmik 1-variant): qanotlar zanjiri generatorida qurilmagan qoldiq uzunligi, m — burchak seksiyasidan keyingi qism kichik seksiyaga yetmadi */
  chainDrop?: number;
  /** 08.12 (egasi, seysmik 1-variant): antiseysmik choklar — generator tanlagan seksiyalar chegarasi (core/axes structGrid shulardan boʻlmalar tuzadi) */
  joints?: [XY, XY][];
  /** 08.12: qurilmagan qoldiq (bino uchi) — rest ichida ham; konstruktiv toʻr shu qismsiz quriladi */
  unbuilt?: XY[][];
  /** 08.12 (egasi): qoldiq oʻrniga bino uchi uzaytirildi — reja shu kontur boʻyicha (layoutSection va chizma shundan); uzunlik, m */
  extRing?: XY[]; chainExt?: number;
  /** 12.12 (egasi, Z «zerkalno»): ikkinchi L blok — birinchisining koʻzgusi (180°); uzunroq blokdan kesilgan qism, m */
  mirrorCut?: number;
  /** 23.12 (egasi, «Qayerdan?» E3): Z — ikkinchi korpus birinchisidan 6 m chiqib turguncha surilgan, m */
  slid?: number;
  /** 22.12: umurtqaga yopishgan oʻrta qanot (E, T) rejaga kirmadi — yuzasi, m² (tekshiruvda yoziladi) */
  wingOff?: number;
  /** 12.12 17:38 (egasi): bino 9 qavatdan baland va qavatda ≥ 8 kvartira boʻlgan seksiyalar — 4 lift (2 + 2) kerak, rejada kam: [seksiyadagi liftlar] */
  lift4?: number[];
  /** 23.12 (egasi, «Qayerdan?» albomi, K2 va K4): balkonlar — oʻtkir burchakning uchi va egri fasad qoldiqlari. extRing dan (isitiladigan devorlar konturidan) tashqarida:
   *  kvartira maydoniga kirmaydi, derazalar va konstruktiv toʻr balkon devori boʻyicha */
  balc?: XY[][];
  /** 08.12: konstruktiv toʻr boʻlaklari chegarasi — har qanotning oʻz toʻri (qiya kesim chizigʻi; 90° da burchak kvadrati cheti) */
  gridCuts?: [XY, XY][];
  /** 23.12 (egasi, K10): yoysimon bino — raqamli oʻqlar radial: kvartira devorlari (axisLines) fasadga tik, fasad har gridCuts da sinadi */
  radial?: boolean;
  /** 23.12 (egasi, K9): uch va undan koʻp qanotli bino — raqamli oʻqlar 6 m li kalta boʻlakda ham qanot oʻqi boʻylab (kvartira devorlari axisLines shunga tik) */
  armGrid?: boolean;
  /** 09.12 (egasi): bosimli tutunsiz zinalar (N2/N3, derazasiz — 197-band) — tabiiy yoritilish talab qilinmaydi, «muhandislik» belgisi */
  pressStairs?: XY[][];
  /** 09.12 (egasi): minora oilasi (core/towerplan) */
  tower?: 'T1' | 'T2' | 'T3';
  stairs: XY[][]; lifts: XY[][];
  /** 07.12 (egasi: «liftdan chiqish eshigiga ombor toʻgʻri kelmoqda»): har lift eshigi qirrasi — lift oldi xolliga qaragan tomon (lifts bilan bir tartibda) */
  liftDoors?: [XY, XY][];
  /** koridor + lift oldi (MOP), barcha seksiyalar */ mop: XY[][];
  apts: RuleApt[];
  sections: RuleSection[];
  /** seksiyalar orasidagi yongʻin devorlari */ fireWalls: XY[][];
  /** kvartiraga aylanmagan qism — texnik / ombor */ rest: XY[][];
  /** kvartira boʻlmagan xonalar */ rooms: PlanRoom[];
  corridorLen: number; corridorW: number;
  /** 05.11 (egasi, «toʻr birinchi»): koʻndalang konstruktiv oʻqlar — kvartiralararo devorlar va yadro shu chiziqlarda; fasad modullari (derazalar) shu oraliqlarga moslanadi */
  axisLines?: [XY, XY][];
  /** 05.11: yadro oraliqlari (zina, liftlar, lift oldi xolli, texnik xona) — har biri ikki chegara chizigʻi */
  axisCores?: [[XY, XY], [XY, XY]][];
}
/** 05.11: reja toʻrga quriladi — tizim (devor-pilonli / karkas) va seysmiklik qadam toʻplamini tanlaydi (core/axes stepSet) */
export interface GridSys { system: GridSystem; seismic: number }
/**
 * 06.12 (egasi, qayta tahlil): bino koʻrsatkichlari — seksiya uzunligi chegarasi va liftlar soni shulardan (ShNQ 2.08.01-24):
 *  floors — binoning qavatlari (6-ilova); topZ — yuqori qavat polining sathi yer sathidan, m (222, 175, 228-bandlar);
 *  floorH — qavat balandligi (lift hisobi); popPerFloor — qavatdagi yashovchilar (hisob, 6-ilova 3-izoh); lifts — sukut 'ikki' (egasi 06.12)
 */
export interface SecOpts { /** 12.12 kech: loyiha kvartira miksi (zanjir naqshi va bahosi uchun; planOnce qoʻyadi) */ mix?: number[]; floors?: number; topZ?: number; floorH?: number; popPerFloor?: number; lifts?: LiftPref }

export let CORR_W = 1.6;                 // TAXMIN: umumiy koridor 1,6 m (5.27 — ≥ 1,2 m; lift oldi 5.31 — ≥ 1,6 m)
const STAIR_D = 2.8, LIFT = 2.2; let STAIR_W = 2.8;
/** zina katagi uzunligi, m: 3,3 m qavat — 22 × 150 mm, marshda 10 × 300 mm + ikki maydoncha 1,35 m (andoza; ShNQ 2.01.02-04, 5.30) */
export const STAIR_LEN = 5.7;   // TAXMIN: yadro 6 m; zina 2,8 m; lift 2,2 × 2,2 m
/** 07.12 (egasi: «zinalar oʻz standartlari bor, hohlagan razmerda boʻlmaydi; bitta qavatda turli razmerda boʻlmaydi»): zina katagi uzunligi
 *  qavat balandligidan — ShNQ 2.08.01-24, 178 (bitta zinada pogʻonalar bir xil; marshda 3–18 pogʻona), 179 va 8-jadval (seksiyali ≥ 3 qavat:
 *  marsh eni ≥ 1,05 m, qiyalik ≤ 1:1,75; yoʻlakli — 1,2 m), 8-jadval 3–4-izohlar (maydoncha ≥ marsh eni). Andoza: koʻtarilish ≤ 150 mm
 *  (qiyalik 1:2 — 1:1,75 dan yotiq), qadam 300 mm, ikki marsh, ikki maydoncha 1,35 m; 3,3 m qavat — 5,7 m, 3,0 m — 5,4 m.
 *  Bitta binoning barcha oddiy zinalari shu bitta oʻlchamda: ortgan chuqurlik — zina oldidagi xoll (tambur), qisqa zina yoʻq */
export const stairLen = (fh = 3.3): number => Math.round(((Math.ceil(fh / 0.15 / 2 - 1e-9) - 1) * 0.3 + 2 * 1.35) * 100) / 100;
/**
 * 3.11: torets (butun qanot chuqurligi boʻylab, ikki-uch fasadli) kvartiraning eng kichik eni — ANDOZA 5,4 m (≈ 1,5 modul).
 * 1 modulli (3,3–3,7 m) torets kvartirasi 12–15 m chuqurlikda 45–55 m² li «koridor» boʻlib, ichki rejasi faqat uzunasiga
 * tasmalar bilan sigʻardi (egasi, 3-bino: 1,6 m enli «xona»). 5,4 m da fasadda umumiy xona (ShNQ 2.08.01-24, 36-band: sof eni
 * ≥ 3 m) yonida yotoqxona / oshxona yoki dahliz (40-band: ≥ 1,4 m) va sanuzel (43-band: ≥ 2,2 m) bir qatorda sigʻadi.
 * Tor (≥ 3,1 m) kvartira baribir chiqsa (qoʻlda boʻlish, kichik qanot) — aptplan ikki fasadli shablon bilan xonani butun eni boʻylab beradi.
 */
export const TORETS_MIN = 5.4;
/** 05.11 (egasi chizmasi: «S 27 m²»): koridor uchidagi studiya (bitta oraliq + koridor qoldigʻi) — eng kichik maydon, m² (ANDOZA; boshqa kvartiralar ≥ 28) */
const TOR_STUDIO = 25;
/**
 * 05.11 (egasi, 20:26): seksiya uchida BITTA kvartira (P/C). split = true — avvalgi yoʻl: uch ikki toʻgʻri toʻrtburchakka
 * (narigi tomon + koridor qoldigʻi studiya va hovli tomoni 1x) boʻlinadi. Funksiya saqlangan, sukut — oʻchiq.
 */
export const TORETS = { split: false };
/** 07.12 (egasi, 3-misol L chizmasi): burchak seksiyasining tashqi burchak zonasi — burchak kvadrati va undan har ikki qanot boʻylab bitta
 *  kvartira eni (≈ 2 oraliq). `bitta` — zona bitta burchak kvartirasi (ikki fasadli); `ikki` (sukut) — ikki kvartira, oʻrtada fasadga
 *  perpendikulyar devor bilan ajraladi (ikkalasi ham burchakka chiqadi) */
export const CORNER = { flats: 'ikki' as 'ikki' | 'bitta' };
const MOD = 3.3, MAX_DEPTH = 10.5; // kvartira chuqurligi ≤ 10,5 m — TAXMIN
const N2_MAX = 50;   // ShNQ 2.08.01-24, 197-band: N2 / N3 zina — balandligi 50 m gacha binoda
const DARK_D = 7.5, DARK_MIN = 10;   // 10.12 (egasi): derazali fasaddan 7,5 m dan uzoq qism > 10 m² — ichki reja bilan tekshiriladi (darkInfo)
/**
 * 06.12 (egasi: 3- va 4-misolda 42 va 34,5 m li binoda ikki yadro chiqardi — «bitta seksiya = bitta yadro»): avvalgi SEC_MAX = 32 (Strelka
 * tavsiyasi 25–30 m, TAXMIN) oʻrniga bitta zina-lift yadroli seksiyaning chegaraviy uzunligi meʼyordan hisoblanadi — ShNQ 2.08.01-24:
 *  173 — derazasiz yoʻlakda eng olis kvartira eshigidan zinagacha ≤ 12 m; 174 — yoʻlakda deraza yoki tutun chiqarish klapani boʻlsa
 *  7-jadval «boshi berk yoʻlak» ustuni: I, II daraja, C0 — 25 m (egasi qarori 06.12: 12 m dan uzun yoʻlak uchiga deraza / klapan);
 *  175 — 28 m va undan baland binoda ≤ 12 m. Zina seksiya oʻrtasida: L₁ = zina eni + 2 × (masofa + 3 m — chetki kvartira eshigi
 *  yoʻlak uchidan 3 m ichkarida). Uzunroq boʻlma — n = ⌈L / L₁⌉ seksiya (REI 45 devor, 6-jadval), har birida oʻz yadrosi.
 *  Seysmik boʻlma (QMQ 3.1-jadval) choklari — layoutSection `walls` orqali, undan oldin.
 */
export function secMaxLen(o?: SecOpts): number { const dMax = !pnUA() && isTall(o?.topZ ?? 0) ? 12 : 25; return STAIR_W + 2 * (dMax + 3); }
/** kvartira yalpi maydoni (m²) — TAXMIN: S / M / L */
const AREA: Record<'S' | 'M' | 'L', number[]> = { S: [0, 36, 52, 70, 88], M: [0, 42, 60, 80, 100], L: [0, 50, 72, 95, 118] };
/** ShNQ 2.08.01-24, 34-band, 1-jadval: kvartiraning minimal normalanadigan maydoni (yashash + yordamchi xonalar), m², xonalar soni boʻyicha */
export const MIN_AREA = [0, 28, 48, 64, 80, 96, 114];
// 19.12 (egasi: «kvartira ichki rejasi DBN boʻyicha»): ДБН В.2.2-15:2019 (Зм. 1) — 5.7: yoʻlak sof eni ≥ 1,8 m (oʻqlarda 2,0); 5.8: marsh ≥ 1,35 m
// (ikki marsh + oraliq + devorlar = 3,0 m); 1-jadval: kvartira maydonining quyi chegarasi 28 / 44 / 56 / 70 / 84 m² (6 xonali — jadvalda yoʻq, ANDOZA 98)
onPN(ua => { CORR_W = ua ? 2.0 : 1.6; STAIR_W = ua ? 3.0 : 2.8; (ua ? [0, 28, 44, 56, 70, 84, 98] : [0, 28, 48, 64, 80, 96, 114]).forEach((v, i) => { MIN_AREA[i] = v; }); });
/** oʻqlar orasidagi (brutto) maydondan devorlar ulushi chiqarilgach qolgan normalanadigan maydon — ANDOZA 0,85 (totalArea va sinov darvozasi bilan bir xil) */
export const NET_OF_GROSS = 0.85;
/** 06.12: shu maydonga sigʻadigan eng koʻp xonalar soni (1-jadval); 1 dan kam emas */
export const roomsFit = (grossArea: number, k: number): number => { let r = Math.max(1, Math.min(6, k)); while (r > 1 && grossArea * NET_OF_GROSS < MIN_AREA[r] - 0.05) r--; return r; };

/** koordinatalar 1 mm ga yaxlitlanadi — polygon-clipping suzuvchi nuqta xatolarida yiqilmasin */
const q3 = (v: number) => Math.round(v * 1000) / 1000;
const close = (r: XY[]): [number, number][] => [...r, r[0]].map(p => [q3(p[0]), q3(p[1])]);
const openR = (r: [number, number][]): XY[] => r.slice(0, -1).map(p => [p[0], p[1]]);
const perim = (q: XY[]) => q.reduce((s, p, i) => { const n = q[(i + 1) % q.length]; return s + Math.hypot(n[0] - p[0], n[1] - p[1]); }, 0);
/** tashqi halqalar; teshikli boʻlak (yon-atrofi suzuvchi xatodan qolgan ingichka «ramka») va ingichka tasmalar tashlanadi */
/** yonma-yon < 2 sm uchlar birlashtiriladi (polygon-clipping keyingi amallarda «halqani yopolmadi» xatosi bermasin) */
const dedupe = (q: XY[]): XY[] => { const o: XY[] = []; for (const p of q) { const l = o[o.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.02) o.push(p); } while (o.length > 3 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) <= 0.02) o.pop(); return o; };
/**
 * 06.12 (burilgan kvartalda 35 m seksiya, torets kvartirasi): polygon-clipping qirqimlaridan halqada 2–3 sm enli «tikan» qoladi —
 * chiziq boʻylab chiqib, shu chiziq boʻylab qaytadi (burchak ≈ 180°). Ichki reja va mebel yoʻli shunda buziladi. Qaytish uchi olib tashlanadi,
 * qolgan takror uchlar ham. Faqat tayyor kvartira halqalariga (finishPlan) — kesish amallari oʻrtasida qoʻllansa qiyshiq burchakda
 * birlashtirish tartibi oʻzgarib, 135 m² li «ilon» kvartira chiqdi (seksiya_mantiq sinovi).
 */
const despike = (q: XY[]): XY[] => {
  const o = q.slice();
  for (let g = 0; g < 50 && o.length > 3; g++) {
    let hit = -1;
    for (let i = 0; i < o.length; i++) {
      const a = o[(i - 1 + o.length) % o.length], b = o[i], c = o[(i + 1) % o.length], x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = c[0] - b[0], y2 = c[1] - b[1], l1 = Math.hypot(x1, y1), l2 = Math.hypot(x2, y2);
      if (l1 < 1e-9 || l2 < 1e-9) { hit = i; break; }
      const sin = Math.abs(x1 * y2 - y1 * x2) / (l1 * l2), dot = x1 * x2 + y1 * y2;
      if (dot < 0 && sin < 0.01) { hit = i; break; }   // qaytish: yoʻnalish teskari, chiziqdan chetlanish < 1 %
      if (dot > 0 && sin < 0.002) { hit = i; break; }   // bir chiziqdagi oraliq uch (toʻgʻri qirra ikkiga boʻlingan) — eshik kesmasini ikkiga boʻlib qoʻyadi (torets kvartirasi, 35 m seksiya)
    }
    if (hit < 0) break;
    o.splice(hit, 1);
    for (let i = o.length - 1; i >= 0 && o.length > 3; i--) { const a = o[i], b = o[(i + 1) % o.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= 0.02) o.splice(i, 1); }
  }
  return o;
};
const pieces = (mp: MultiPolygon): XY[][] => mp.filter(pp => pp.slice(1).reduce((s, h) => s + area(openR(h)), 0) < 0.5).map(pp => dedupe(openR(pp[0]))).filter(q => q.length >= 3 && area(q) > 0.3 && area(q) / perim(q) > 0.12);
const MP = (a: XY[][]): MultiPolygon => a.map(q => [close(q)] as Polygon);
export const diff = (a: XY[][], subs: XY[][], onErr: 'a' | 'none' = 'a'): XY[][] => { if (!a.length) return []; if (!subs.length) return a; try { return pieces(polygonClipping.difference(MP(a), ...subs.map(q => [close(q)] as Polygon))); } catch { return onErr === 'a' ? a : []; } };
const inter = (a: XY[][], b: XY[][]): XY[][] => { if (!a.length || !b.length) return []; try { return pieces(polygonClipping.intersection(MP(a), MP(b))); } catch { return []; } };
const union = (a: XY[][]): XY[][] => { if (a.length < 2) return a; try { return pieces(polygonClipping.union(MP(a))); } catch { return a; } };
/** 07.12: MOP birlashmasi — yoʻlak yadroni (lift, ombor) aylanib oʻtsa union teshikli boʻladi va `pieces` uni butunlay tashlab yuborardi
 *  (seksiyada MOP yoʻq → hech bir kvartiraga eshik yoʻq → hammasi texnik). Teshik tashqi konturga eng yaqin uchlar orasidagi nol enli
 *  «koʻprik» bilan ulanadi: MOP bitta halqa boʻlib qoladi (seksiyada bitta MOP), teshik chegarasi (lift, ombor eshiklari) saqlanadi */
const keyhole = (outer: XY[], holes: XY[][]): XY[] => {
  let o = signedArea(outer) < 0 ? [...outer].reverse() : [...outer];
  for (const h0 of holes) {
    const h = signedArea(h0) > 0 ? [...h0].reverse() : [...h0];
    let bi = 0, bj = 0, bd = Infinity;
    o.forEach((p, i) => h.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; bi = i; bj = j; } }));
    o = [...o.slice(0, bi + 1), ...h.slice(bj), ...h.slice(0, bj + 1), ...o.slice(bi)];
  }
  return o;
};
const keyPieces = (mp: MultiPolygon): XY[][] => mp.map(pp => {
  const holes = pp.slice(1).map(openR).filter(h => area(h) >= 0.5), q = dedupe(openR(pp[0]));
  return holes.length ? keyhole(q, holes.map(dedupe)) : q;
}).filter(q => q.length >= 3 && area(q) > 0.3 && area(q) / perim(q) > 0.12);
export const unionOuter = (a: XY[][]): XY[][] => { if (a.length < 2) return a; try { return keyPieces(polygonClipping.union(MP(a))); } catch { return a; } };
/** MOP uchun ayirish: teshikli natija ham saqlanadi (koʻprik bilan) */
export const diffK = (a: XY[][], subs: XY[][]): XY[][] => { if (!a.length) return []; if (!subs.length) return a; try { return keyPieces(polygonClipping.difference(MP(a), ...subs.map(q => [close(q)] as Polygon))); } catch { return a; } };
/** MOP uchun kesish: teshikli natija ham saqlanadi (koʻprik bilan) */
const interK = (a: XY[][], b: XY[][]): XY[][] => { if (!a.length || !b.length) return []; try { return keyPieces(polygonClipping.intersection(MP(a), MP(b))); } catch { return []; } };
const cen = (r: XY[]): XY => { const n = r.length || 1; return [r.reduce((s, p) => s + p[0], 0) / n, r.reduce((s, p) => s + p[1], 0) / n]; };
const pointIn = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

/** Ikki koʻpburchak umumiy chegarasi uzunligi va oʻrtasi */
export function sharedEdge(a: XY[], b: XY[], tol = 0.12): { len: number; mid: XY; best: number } {
  let len = 0, sx = 0, sy = 0, bl = 0;   // mid — eng uzun umumiy kesma oʻrtasi (eshik)
  for (let i = 0; i < a.length; i++) {
    const p = a[i], q = a[(i + 1) % a.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-6) continue;
    const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
    for (let j = 0; j < b.length; j++) {
      const r = b[j], s = b[(j + 1) % b.length];
      const d1 = Math.abs((r[0] - p[0]) * uy - (r[1] - p[1]) * ux), d2 = Math.abs((s[0] - p[0]) * uy - (s[1] - p[1]) * ux); if (d1 > tol || d2 > tol) continue;
      const t1 = (r[0] - p[0]) * ux + (r[1] - p[1]) * uy, t2 = (s[0] - p[0]) * ux + (s[1] - p[1]) * uy;
      const lo = Math.max(0, Math.min(t1, t2)), hi = Math.min(L, Math.max(t1, t2)); if (hi - lo < 0.05) continue;
      len += hi - lo; const m = (lo + hi) / 2;
      if (hi - lo > bl) { bl = hi - lo; sx = p[0] + ux * m; sy = p[1] + uy * m; }
    }
  }
  return { len, mid: [sx, sy], best: bl };
}
/**
 * Kvartira eshigi (05.11): MOP bilan umumiy kesmalar ichidan (≥ 1,0 m) fasad derazalaridan eng uzoqdagisi — orqa (koridor) devori.
 * Yadro tartibi «zina | liftlar | xoll» da lift oldi xolli kvartiraning yon devoriga ham tegadi — eshik yon devorga tushmasin.
 */
export function doorEdge(a: XY[], list: XY[][], wins: FacadeMod[], end = false): { len: number; mid: XY; best: number } {
  const all = sharedAny(a, list), segs: { mid: XY; len: number; d: XY }[] = [];
  for (const b of list) for (let i = 0; i < a.length; i++) {
    const p = a[i], q = a[(i + 1) % a.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-6) continue;
    const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
    for (let j = 0; j < b.length; j++) {
      const r = b[j], t = b[(j + 1) % b.length];
      if (Math.abs((r[0] - p[0]) * uy - (r[1] - p[1]) * ux) > 0.12 || Math.abs((t[0] - p[0]) * uy - (t[1] - p[1]) * ux) > 0.12) continue;
      const t1 = (r[0] - p[0]) * ux + (r[1] - p[1]) * uy, t2 = (t[0] - p[0]) * ux + (t[1] - p[1]) * uy, lo = Math.max(0, Math.min(t1, t2)), hi = Math.min(L, Math.max(t1, t2)); if (hi - lo < 1.0) continue;
      const m = (lo + hi) / 2; segs.push({ mid: [p[0] + ux * m, p[1] + uy * m], len: hi - lo, d: [ux, uy] });
    }
  }
  if (segs.length < 2) return all;
  // asosiy fasad yoʻnalishi — derazali modullar uzunligi eng koʻp yoʻnalish; eshik shu yoʻnalishga parallel (orqa) devorda
  const dirs: { d: XY; l: number }[] = [];
  for (const m of wins) { if (m.blind) continue; const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy); if (l < 0.3) continue; const g = dirs.find(x => Math.abs(x.d[0] * dx + x.d[1] * dy) / l > 0.95); if (g) g.l += l; else dirs.push({ d: [dx / l, dy / l], l }); }
  const F = dirs.sort((x, y) => y.l - x.l)[0]; if (!F) return all;
  // 12.11 (P/C torets kvartirasi): eshik koridor uchida (fasadga perpendikulyar devorda) — dahliz koridor qoldigʻi boʻladi
  if (end) {
    // koridor oʻqi — MOP ning eng uzun qirrasi; eshik shunga perpendikulyar (koridor uchidagi) devorda
    let cd: XY | null = null, cl = 0; for (const b of list) for (let j = 0; j < b.length; j++) { const r = b[j], t = b[(j + 1) % b.length], l = Math.hypot(t[0] - r[0], t[1] - r[1]); if (l > cl) { cl = l; cd = [(t[0] - r[0]) / l, (t[1] - r[1]) / l]; } }
    const pe = cd ? segs.filter(x => Math.abs(x.d[0] * cd![0] + x.d[1] * cd![1]) < 0.2 && x.len >= 1.2).sort((x, y) => y.len - x.len)[0] : undefined;
    if (pe) return { len: all.len, mid: pe.mid, best: pe.len };
  }
  const par = segs.filter(x => Math.abs(x.d[0] * F.d[0] + x.d[1] * F.d[1]) > 0.95).sort((x, y) => y.len - x.len)[0];
  if (!par || Math.abs(par.len - all.best) < 0.05) return all;
  return { len: all.len, mid: par.mid, best: par.len };
}
/** a ning list bilan umumiy kesmalari (har biri ≥ minLen): boshi, uzunligi, yoʻnalishi */
function sharedSegs(a: XY[], list: XY[][], minLen = 0.9): { p: XY; len: number; d: XY }[] {
  const out: { p: XY; len: number; d: XY }[] = [];
  for (const b of list) for (let i = 0; i < a.length; i++) {
    const p = a[i], q = a[(i + 1) % a.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-6) continue;
    const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
    for (let j = 0; j < b.length; j++) {
      const r = b[j], t = b[(j + 1) % b.length];
      if (Math.abs((r[0] - p[0]) * uy - (r[1] - p[1]) * ux) > 0.12 || Math.abs((t[0] - p[0]) * uy - (t[1] - p[1]) * ux) > 0.12) continue;
      const t1 = (r[0] - p[0]) * ux + (r[1] - p[1]) * uy, t2 = (t[0] - p[0]) * ux + (t[1] - p[1]) * uy, lo = Math.max(0, Math.min(t1, t2)), hi = Math.min(L, Math.max(t1, t2)); if (hi - lo < minLen) continue;
      out.push({ p: [p[0] + ux * lo, p[1] + uy * lo], len: hi - lo, d: [ux, uy] });
    }
  }
  return out;
}
/**
 * 07.12 (egasi, 14:15: «ombor eshigi liftga qaragan boʻlsin degandim»): yashovchilar ombori eshigi — MOP bilan umumiy kesmada, iloji boʻlsa
 * lift eshiklariga qaragan tomonda (kutish joyidan kiriladi); boshqa xonalar (texnik) — avvalgidek eng uzun umumiy kesma oʻrtasi.
 */
export function roomDoor(a: XY[], list: XY[][], lds: [XY, XY][] = [], toLift = false): XY {
  const all = sharedAny(a, list); if (!toLift || !lds.length) return all.mid;
  const faces = (x: XY, d: XY) => lds.some(([p, q]) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, e: XY = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; if (Math.abs(e[0] * d[0] + e[1] * d[1]) < 0.95) return false;
    const t = (x[0] - p[0]) * e[0] + (x[1] - p[1]) * e[1], h = Math.abs((x[0] - p[0]) * e[1] - (x[1] - p[1]) * e[0]);
    return h > 0.05 && h <= 4 && t > -1.5 && t < L + 1.5;
  });
  let best: { x: XY; sc: number } | null = null;
  for (const sg of sharedSegs(a, list, 0.9)) {
    const n = Math.max(1, Math.floor((sg.len - 0.9) / 0.3) + 1);
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? sg.len / 2 : 0.45 + (sg.len - 0.9) * k / (n - 1), x: XY = [sg.p[0] + sg.d[0] * t, sg.p[1] + sg.d[1] * t];
      const sc = (faces(x, sg.d) ? 1000 : 0) + sg.len * 10 - Math.abs(t - sg.len / 2);
      if (!best || sc > best.sc) best = { x, sc };
    }
  }
  return best ? best.x : all.mid;
}
/**
 * 07.12 (egasi: «qisqa qoʻl — bitta tekis kvartira»): ikki qarama-qarshi fasadli (skvoznoy) kvartira, kirish yon devorda — eshik iloji
 * boricha ikki fasad oʻrtasida: xonalar ikki uchda (derazali), hoʻl zona va prixojaya oʻrtada (aptplan throughInterior)
 */
function throughDoor(a: RuleApt, mop: XY[][], mods: FacadeMod[]): XY | null {
  const ms = a.mods.map(i => mods[i]).filter(m => m && !m.blind); if (ms.length < 2) return null;
  const dir = (m: FacadeMod): XY => { const L = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1; return [(m.b[0] - m.a[0]) / L, (m.b[1] - m.a[1]) / L]; };
  const d0 = dir(ms[0]); if (!ms.every(m => Math.abs(dir(m)[0] * d0[0] + dir(m)[1] * d0[1]) > 0.995)) return null;
  const N: XY = [-d0[1], d0[0]], vs = ms.map(m => m.a[0] * N[0] + m.a[1] * N[1]), v0 = Math.min(...vs), v1 = Math.max(...vs);
  if (v1 - v0 < 8 || !vs.every(v => Math.abs(v - v0) < 0.4 || Math.abs(v - v1) < 0.4)) return null;
  const vc = (v0 + v1) / 2; let best: { x: XY; e: number } | null = null;
  for (const sg of sharedSegs(a.ring, mop, 0.9)) {
    const dn = sg.d[0] * N[0] + sg.d[1] * N[1]; if (Math.abs(dn) < 0.95) continue;
    const t0 = sg.p[0] * N[0] + sg.p[1] * N[1], t1 = t0 + dn * sg.len, lo = Math.min(t0, t1) + 0.45, hi = Math.max(t0, t1) - 0.45; if (lo > hi) continue;
    const v = Math.max(lo, Math.min(hi, vc)), e = Math.abs(v - vc), k = (v - t0) / dn, x: XY = [sg.p[0] + sg.d[0] * k, sg.p[1] + sg.d[1] * k];
    if (!best || e < best.e) best = { x, e };
  }
  return best ? best.x : null;
}
/**
 * Kvartira eshigining yakuniy joyi (22.12, egasi A1…I1 va J–L varaqlarida chizgan 57 + 35 kvartira): eshik oldida kamida 1,1 m yoʻlak boʻladi (zina yonidagi
 * 0,3–0,7 m li tasmaga qaramaydi); G shaklli kvartirada — ichki burchakdan 0,8–2,3 m; oʻtma kvartirada — chuqurlik oʻrtasidan ± 0,75 m. Shartlar allaqachon
 * bajarilgan boʻlsa — eshik joyida qoladi. solid — zina va lift katagi (yoʻlak emas)
 */
function doorSpot(a: RuleApt, mop: XY[][], solid: XY[][], mods: FacadeMod[]): { x: XY; len: number } | null {
  const r = signedArea(a.ring) > 0 ? a.ring : [...a.ring].reverse(), n = r.length, on = (x: XY) => mop.some(q => pointIn(x, q)) && !solid.some(q => pointIn(x, q));
  const clear = (x: XY, u: XY) => [0.3, 0.7, 1.1].every(k => [-0.4, 0, 0.4].every(w => on([x[0] + u[1] * k + u[0] * w, x[1] - u[0] * k + u[1] * w])));
  // ichki burchak (G shakli): kvartira konturining botiq burchagi yoʻlak chetida
  const nearMop = (x: XY) => ([[0.15, 0.15], [0.15, -0.15], [-0.15, 0.15], [-0.15, -0.15]] as XY[]).some(d => on([x[0] + d[0], x[1] + d[1]]));
  const refl = r.filter((p, i) => { const o = r[(i - 1 + n) % n], q = r[(i + 1) % n], l1 = Math.hypot(p[0] - o[0], p[1] - o[1]), l2 = Math.hypot(q[0] - p[0], q[1] - p[1]); return l1 > 1 && l2 > 1 && ((p[0] - o[0]) * (q[1] - p[1]) - (p[1] - o[1]) * (q[0] - p[0])) / (l1 * l2) < -0.3 && nearMop(p); });
  // oʻtma kvartira: ikki parallel fasad orasi > 10 m — oʻrta chizigʻi
  let mid: { n: XY; v: number } | null = null, wide = 0;
  if (!refl.length) {
    const F = a.mods.map(i => mods[i]).filter(m => m && !m.blind).map(m => { const L = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1; return { d: [(m.b[0] - m.a[0]) / L, (m.b[1] - m.a[1]) / L] as XY, m: [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2] as XY, L }; });
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
      if (Math.abs(F[i].d[0] * F[j].d[0] + F[i].d[1] * F[j].d[1]) < 0.995) continue; const N: XY = [-F[i].d[1], F[i].d[0]], v0 = F[i].m[0] * N[0] + F[i].m[1] * N[1], v1 = F[j].m[0] * N[0] + F[j].m[1] * N[1];
      if (Math.abs(v1 - v0) > 10 && F[i].L + F[j].L > wide) { wide = F[i].L + F[j].L; mid = { n: N, v: (v0 + v1) / 2 }; }
    }
  }
  const rule = (x: XY): number => {
    if (refl.length) { const d = Math.min(...refl.map(p => Math.hypot(p[0] - x[0], p[1] - x[1]))); return d < 0.8 ? (0.8 - d) * 10 : d > 2.3 ? (d - 2.3) * 3 : 0; }
    if (mid) { const e = Math.abs(x[0] * mid.n[0] + x[1] * mid.n[1] - mid.v); return e > 0.75 ? (e - 0.75) * 3 : 0; }
    return 0;
  };
  const cur = a.door; let best: { x: XY; sc: number; len: number } | null = null;
  const edge = (i: number) => { const p = r[i], q = r[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); return { p, L, u: [(q[0] - p[0]) / (L || 1), (q[1] - p[1]) / (L || 1)] as XY }; };
  if (rule(cur) < 0.15) for (let i = 0; i < n; i++) {
    const { p, L, u } = edge(i), t0 = (cur[0] - p[0]) * u[0] + (cur[1] - p[1]) * u[1];
    if (L >= 1 && t0 > -0.05 && t0 < L + 0.05 && Math.abs((cur[0] - p[0]) * u[1] - (cur[1] - p[1]) * u[0]) < 0.08 && clear(cur, u)) return null;
  }
  for (let i = 0; i < n; i++) {
    const { p, L, u } = edge(i); if (L < 1) continue;
    let run: [number, number] | null = null;
    const flush = (hi: number) => { if (!run) return; const [lo] = run; run = null; for (let t = lo; t <= hi + 1e-6; t += 0.1) { const x: XY = [p[0] + u[0] * t, p[1] + u[1] * t], sc = rule(x) + 0.05 * Math.hypot(x[0] - cur[0], x[1] - cur[1]) + 0.2 * Math.max(0, 0.3 - Math.min(t - lo, hi - t)); if (!best || sc < best.sc - 1e-9) best = { x, sc, len: 2 * Math.min(t - lo, hi - t) + 1.2 }; } };
    for (let t = 0.5; t <= L - 0.5 + 1e-6; t += 0.1) { const x: XY = [p[0] + u[0] * t, p[1] + u[1] * t]; if (clear(x, u)) { if (!run) run = [t, t]; else run[1] = t; } else if (run) flush(run[1]); }
    if (run) flush(run[1]);
  }
  return best;
}
export function sharedAny(a: XY[], list: XY[][]): { len: number; mid: XY; best: number } { let best = { len: 0, mid: [0, 0] as XY, best: 0 }; for (const m of list) { const s = sharedEdge(a, m); if (s.len > best.len) best = s; } return best; }

interface Wing { ring: XY[]; U: XY; V: XY; u0: number; u1: number; v0: number; v1: number; S: number; L: number; double: boolean; court: 1 | -1; mw: number }
type EndKind = 'free' | 'wall' | 'corner' | 'base';
interface LJoint { A: number; B: number; endA: 0 | 1; baseB: 0 | 1; uX: number; uAx: number; bu0: number; bu1: number; sB: 1 | -1 }
interface Part { wing: number; sec: number; ua: number; ub: number; k0: EndKind; k1: EndKind; t0: number; t1: number; /** 05.11 (egasi): shu uchida C torets kvartirasi — koridor uchigacha bormaydi */ c0?: boolean; c1?: boolean }

const acen = (r: XY[]): XY => { let a = 0, x = 0, y = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; } return a ? [x / (3 * a), y / (3 * a)] : cen(r); };
/** a ning b ga tegib turgan eng uzun qirrasi yoʻnalishi */
function edgeDir(a: XY[], b: XY[]): XY | null {
  let best: XY | null = null, bl = 1;
  for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1) continue; const s = sharedEdge([p, q], b).len / 2; if (s > bl) { bl = s; best = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; } }
  return best;
}

/**
 * court — hovli (xususiy hudud) tomonidagi nuqta (kvartal markazi); berilmasa — bino ogʻirlik markazi (L/T da ichki tomon),
 * u ham aniq boʻlmasa — qoʻshni bino tegib turgan yoki shimoliy tomon.
 */
/** walls — 05.11: majburiy seksiya devorlari (antiseysmik choklar, core/axes) — seksiya chegarasi va yadrolar shu chiziqlarga moslanadi (QMQ 2.01.03-19, 3.1.4: chok xonadan oʻtmaydi) */
export function rulePlan(ring0: XY[], mods: FacadeMod[], mix: number[], size: 'S' | 'M' | 'L' = 'M', court: XY | null = null, walls: [XY, XY][] = [], gs?: GridSys, so?: SecOpts): RulePlan {
  return planVariants(ring0, mods, mix, size, court, 3, walls, gs, so)[0].plan;
}

export interface PlanVariant { plan: RulePlan; score: number; eff: number; mix: number[]; mixDev: number; /** 12.11: kengaytirilgan P/C torets bilan (ichki rejalari chiqqan) */ tor?: boolean }
/** Amaldagi aralashma (1x…4x ulushlari) */
export function planMix(pl: RulePlan): number[] { const n = pl.apts.length || 1; return [1, 2, 3, 4].map(k => pl.apts.filter(a => Math.min(4, Math.max(1, a.rooms)) === k).length / n); }
const normMix = (m: number[]) => { const t = m.reduce((a, b) => a + b, 0) || 1; return m.map(v => v / t); };
const mixDevOf = (real: number[], want: number[]) => { const w = normMix(want); return real.reduce((t, v, i) => t + Math.abs(v - (w[i] ?? 0)), 0) / 2; };
/**
 * Variantlar: generator kirish aralashmasini natijaga qarab tuzatib (birlashtirish va boʻlish ulushlarni siljitadi) bir necha
 * reja yasaydi va umumiy baho boʻyicha saralaydi: kvartiralar ulushi − 0,3 × aralashmadan chetlanish − qorongʻi/notekis jarimalari.
 */
/** kvartira ichki rejasi chiqmadi: zaxira reja yoki xonalar soni kamaydi */
const ringSig = (a: RuleApt) => `${a.rooms}|${a.ring.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(';')}`;
const BAD_MEMO = new Map<string, boolean>();
/** 07.12: chegaraviy kvartiraning ichki reja boʻyicha sof maydoni (finishPlan koʻp marta chaqiriladi) */
const NET_MEMO = new Map<string, number>();
/** 07.12: tor modulli 3+ xonali kvartirada «bir xona kam» qarori (kalit — xonalar, kontur, eshik, modullar) */
const KDOWN_MEMO = new Map<string, boolean>();
/** finishPlan dagi ichki reja tekshiruvlari (sof maydon, tor modul) faqat shu maydongacha — liftadj.ts INTERIOR_MAX_M2 (S11, 07.12) bilan bir xil:
 *  chuqur korpusdagi 384–1 754 m² li «kvartira» uchun ichki reja soniyalab vaqt oladi */
const INTERIOR_CAP = 250;
const aptBad = (a: RuleApt, mods: FacadeMod[]): boolean => {
  const key = `${a.rooms}${pnKey()}|${JSON.stringify([a.ring, a.door ?? null, a.mods.map(i => { const m = mods[i]; return m ? [m.a, m.b, m.blind ? 1 : 0] : 0; })])}`;
  const hit = BAD_MEMO.get(key); if (hit !== undefined) return hit;
  const I = pickInteriorK(a, mods), bad = !I || !!I.simple || (I.kFit !== undefined && I.kFit < a.rooms);
  if (BAD_MEMO.size > 3000) BAD_MEMO.clear(); BAD_MEMO.set(key, bad); return bad;
};
/** torets kvartiralari yoki ularning qoʻshnilaridan birining ichki rejasi chiqmadi (ichki reja qimmat — faqat shu kvartiralar tekshiriladi) */
/** kengaytirilgan torets (ikki oraliqli yoki chuqur uch) qoʻyilgan seksiyalar — planCore toʻldiradi */
const EXT_SECS = new Set<number>();
/** shu seksiyalardagi kvartiralardan birining ichki rejasi chiqmadi (ichki reja qimmat — faqat shu seksiyalarda, avvalgi tartibdagi rejada aynan shunday boʻlmagan kvartiralar tekshiriladi) */
const torSick = (pl: RulePlan, mods: FacadeMod[], secs: Set<number>, base: RulePlan): boolean => { const same = new Set(base.apts.map(ringSig)); return pl.apts.some(a => a.mods.length && secs.has(a.sec) && !same.has(ringSig(a)) && aptBad(a, mods)); };
export function planVariants(ring0: XY[], mods: FacadeMod[], mix: number[], size: 'S' | 'M' | 'L' = 'M', court: XY | null = null, n = 3, walls: [XY, XY][] = [], gs?: GridSys, so?: SecOpts): PlanVariant[] {
  const r = signedArea(ring0) < 0 ? [...ring0].reverse() : ring0, want = normMix(mix);
  // 12.12 kech (Olmaota): zanjir loyiha miksiga boʻysunsin — asl miks (tuzatish sikli inMix ni oʻzgartiradi; zanjir uni oʻzi baholaydi, eslab qolish buzilmasin)
  so = { ...(so ?? {}), mix: so?.mix ?? mix };   // loyiha miksi (apartments planOne qoʻyadi) — loyiha boʻyicha tuzatish oʻtishlarida eslab qolingan reja qayta ishlatiladi
  const ev = (pl: RulePlan): PlanVariant => { const real = planMix(pl), dev = mixDevOf(real, want), eff = pl.apts.reduce((t, a) => t + a.area, 0) / (area(r) || 1); return { plan: pl, score: planScore(pl, r, mods) - 0.3 * dev, eff, mix: real, mixDev: dev }; };
  const out: PlanVariant[] = [];
  // 09.12 (egasi): minora — T1 / T2 / T3 oilalari (core/towerplan), meʼyorni buzmaydiganlari variant sifatida
  const tw = towerOnce(r, mods, size, so);
  if (tw) return tw.map(ev).sort((a, b) => b.score - a.score);
  let inMix = mix, split: number | undefined;
  for (let k = 0; k < n; k++) {
    // 12.11 (P/C torets 12–13 m va 18 m qanotlarda): kengaytirilgan torets qoʻyilgan seksiyada biror kvartiraning ichki rejasi chiqmasa
    // (zaxira «ustunli» reja yoki xonalar soni sigʻmadi) — reja avvalgi tartibda (14–17 m qanot, bitta oraliq) qayta tuziladi
    // aralashma tuzatish ketma-ketligi avvalgi tartibdagi reja boʻyicha (variantlar tanlovi kengaytirilgan torets tufayli oʻzgarmasin)
    EXT_SECS.clear();
    const pE = planOnce(r, mods, inMix, size, court, split, walls, gs, true, so), ext = new Set(EXT_SECS);
    const pN = ext.size ? planOnce(r, mods, inMix, size, court, split, walls, gs, false, so) : pE;
    const okE = ext.size > 0 && !torSick(pE, mods, ext, pN), v = ev(okE ? pE : pN), vN = pN === v.plan ? v : ev(pN);
    if (okE) v.tor = true;
    if (!out.some(o => o.plan.apts.length === v.plan.apts.length && Math.abs(o.eff - v.eff) < 1e-6 && o.mix.every((x, i) => Math.abs(x - v.mix[i]) < 1e-6))) out.push(v);
    if (vN.mixDev < 0.04) break;
    // tuzatish: kam chiqqan tur ogʻirligi oshiriladi, koʻp chiqqani kamaytiriladi
    inMix = normMix(inMix.map((w, i) => want[i] > 0 ? w * Math.min(3, Math.max(0.33, want[i] / Math.max(0.03, vN.mix[i]))) : 0));
    // 4 xonalilar koʻp — katta kvartiralar 3x andozasidan boshlab boʻlinadi
    if (vN.mix[3] > (want[3] ?? 0) + 0.05) split = AREA[size][3] * 1.12;
  }
  // geometriyasi keyingi kesish amallarida yiqiladigan variantlar tashlanadi (birinchisi har doim qoladi)
  // 12.11 (egasi, 06.11: «P/C torets barcha chuqurliklarda»): ichki rejalari chiqqan P/C torets variantlari birinchi
  return out.filter((v, i) => i === 0 || robust(v.plan)).sort((a, b) => (b.tor ? 1 : 0) - (a.tor ? 1 : 0) || b.score - a.score);
}

/** Kvartira va MOP konturlari oʻzaro kesishganda polygon-clipping yiqilmasligini tekshiradi (mm yaxlitlash bilan) */
function robust(pl: RulePlan): boolean {
  const mm = (q: XY[]): Polygon => [[...q, q[0]].map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000] as [number, number])];
  const rs = [...pl.apts.map(a => a.ring), ...pl.mop, ...pl.stairs], bx = rs.map(q => [Math.min(...q.map(p => p[0])), Math.min(...q.map(p => p[1])), Math.max(...q.map(p => p[0])), Math.max(...q.map(p => p[1]))]);
  try {
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = bx[i], b = bx[j]; if (a[0] > b[2] + 0.01 || b[0] > a[2] + 0.01 || a[1] > b[3] + 0.01 || b[1] > a[3] + 0.01) continue;
      polygonClipping.intersection(mm(rs[i]), mm(rs[j]));
    }
  } catch { return false; }
  return true;
}

/** 08.12 (egasi): yangi generator — qanotlar zanjiri (blok, L, qiyshiq L, U, Z) prototip qoidalari bilan (core/chainplan); oʻchirib qoʻyish — CHAIN.on = false */
export const CHAIN = { on: true, /** qoldiq kesilgan reja oʻrniga eski generator (egasi 09.12: kesish maqbul — false) */ dropFallback: false, /** qoldiq oʻrniga bino uchini uzaytirish (false: qoldiq kesiladi) */ extend: true };
const CHAIN_MEMO = new Map<string, RulePlan | null>();
/** 23.12: zanjir rejasida har seksiyaning oʻz yadrosi bor, shuning uchun lift soni butun bino emas, bitta seksiya boʻyicha hisoblanadi (6-ilova:
 *  qavatdagi kvartiralar maydoni va yashovchilar). Avval 12–16 qavatli katta L, U va E da har seksiyaga uchinchi lift qoʻshilib, shaxtasi
 *  fasaddan 0,7 m chiqib ketardi */
function chainLifts(r: XY[], so?: SecOpts): LiftRule | null {
  if (so?.floors == null || so.topZ == null) return null;
  const A = area(r) * 0.85, k = Math.min(1, (pnUA() || isTall(so.topZ) ? 500 : 550) / A);   // seksiyada kvartiralar ≤ 550 m² (28 m dan baland binoda 500)
  return liftRule({ floors: so.floors, topZ: so.topZ, floorArea: A * k, pref: so.lifts, floorH: so.floorH, ...(so.popPerFloor != null ? { popPerFloor: so.popPerFloor * k } : {}) });
}
/** 09.12 (egasi: «100 lab generatsiya»): qanotlar zanjirida burchak seksiyasining barcha yaroqli variantlari — butun bino rejasi bilan
 *  (chainOnce dagi kabi: liftlar qoidasi, qisqartirilgan / uzaytirilgan kontur, finishPlan). Tadqiqot va variantlar sahifasi uchun */
export function chainExplore(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts, tipOvers = [75, 95, 130], oneLift = false): { plan: RulePlan; desc: string; gen: string[] }[] {
  const tall = isTall(so?.topZ ?? 0);
  const LR = chainLifts(r, so);
  const chok = !!gs && gs.seismic >= 7, maxLen = gs ? lenLimit(gs.system === 'frame' ? 'karkas' : 'monolit', gs.seismic) : null;
  const out: { plan: RulePlan; desc: string; gen: string[] }[] = [];
  // 1 lift — «meʼyor minimumi» (≤ 9 qavat, 6-ilova); sukut — 2 lift (egasi 06.12); liftBuf — 230-band: lift orqasida ombor (chainOnce dagi ikkinchi oʻtish)
  for (const liftBuf of [false, true]) chainPlan(r, { tall, kgs: oneLift ? [630] : LR && LR.kg.length === 2 ? LR.kg : undefined, chok, maxLen, liftBuf, extend: CHAIN.extend, jointW: chok ? jointWidthMm((so?.topZ ?? 0) + (so?.floorH ?? 3)) / 1000 : 0, explore: { tipOvers, onPlan: (res, desc0, gen) => {
    const desc = liftBuf ? `${desc0}|lb` : desc0;
    const p = res.plan;
    p.liftRule = LR ?? { n: 2, kg: [630, 630], fire: false, min: 1, calc: false, areaCap: null, src: 'qavat soni berilmagan — sukut 2 lift (630 kg)' };
    p.secMax = secMaxLen(so);
    if (res.dropped > 0.05) p.chainDrop = Math.round(res.dropped * 10) / 10;
    if (res.ext) { p.extRing = res.ext.ring; if (res.ext.len > 0) p.chainExt = Math.round(res.ext.len * 10) / 10; }
    if (oneLift) p.liftRule = { ...p.liftRule, n: 1, kg: [630], src: '1 lift — meʼyor minimumi (6-ilova)' };
    finishPlan(p, res.ext ? facadeModsFor(res.ext.ring, mods) : mods, size);
    out.push({ plan: p, desc: oneLift ? `${desc}|1L` : desc, gen });
  } } });
  return out;
}
/** 09.12 (egasi): minora rejalari — oʻchirib qoʻyish TOWER.on = false (eski towerPlan) */
export const TOWER = { on: true };
function towerOnce(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', so?: SecOpts): RulePlan[] | null {
  if (!TOWER.on) return null;
  const LR: LiftRule | null = so?.floors != null && so.topZ != null ? liftRule({ floors: so.floors, topZ: so.topZ, floorArea: area(r) * 0.85, pref: so.lifts, floorH: so.floorH, popPerFloor: so.popPerFloor }) : null;
  const blind = mods.filter(m => m.blind), blindAt = blind.length ? (p: XY) => blind.some(m => { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - m.a[0]) * dx + (p[1] - m.a[1]) * dy) / L2)); return Math.hypot(m.a[0] + dx * t - p[0], m.a[1] + dy * t - p[1]) < 0.3; }) : undefined;
  const res = towerPlans(r, { topZ: so?.topZ, kgs: LR?.kg, stairL: stairLen(so?.floorH ?? 3.3), blindAt });
  if (!res) return null;
  return res.map(({ plan }) => {
    plan.liftRule = LR ?? { n: 2, kg: [630, 630], fire: false, min: 1, calc: false, areaCap: null, src: 'qavat soni berilmagan — sukut 2 lift (630 kg)' };
    plan.secMax = secMaxLen(so);
    finishPlan(plan, mods, size);
    return plan;
  });
}
/** 22.12 (egasi, L7.11: «yarmini yech, ikkinchisiga koʻchir»): teng seksiyalar bir xil reja oladi. Reja zanjir yoʻnalishiga (qaysi uchdan boshlanishiga)
 *  bogʻliq edi: koʻzgu kabi teng ikki burchak seksiyasida 6 va 7 kvartira chiqardi. Kontur qirralari (uzunlik, burilish, berk joylari) boʻyicha bitta
 *  koʻrinish tanlanadi — koʻzgu kerakmi va halqa qaysi uchdan boshlanadi. Simmetrik konturda (toʻgʻri toʻrtburchak) bir nechta teng koʻrinish chiqadi —
 *  berilgan halqaning oʻz yoʻnalishidagisi olinadi: zina-lift tomoni behuda almashmaydi. Qarama-qarshi tomonlari 1–2 sm ga farq qiladigan (yaxlitlangan
 *  koordinatali) bino ham simmetrik sanaladi: aks holda bir qatordagi 13 uydan 3 tasida yadro boshqa tomonga tushib, yer osti avtoturargohi 18 % kamayardi */
function canonOf(r: XY[], mods: FacadeMod[]): { s: string; mir: boolean; i: number } {
  // 23.12: hamma fasadi ochiq binoda modullar soni kirmaydi — 33 × 15 da ikki uzun fasad turlicha boʻlingani uchun yadro tomoni almashib qolardi
  const n = r.length, anyB = mods.some(m => m.blind), views: { s: string; mir: boolean; i: number; t: [number, number, string][] }[] = [];
  for (const mir of [false, true]) {
    const F = (p: XY): XY => mir ? [-p[0], p[1]] : p, R = mir ? r.map(F).reverse() : r, ms = mods.map(m => ({ c: F([(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2]), b: m.blind ? '1' : '0' }));
    const tk = R.map((p, k): [number, number, string] => {
      const b = R[(k + 1) % n], c = R[(k + 2) % n], L = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, u: XY = [(b[0] - p[0]) / L, (b[1] - p[1]) / L], M = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
      const on = ms.map(m => ({ t: (m.c[0] - p[0]) * u[0] + (m.c[1] - p[1]) * u[1], d: Math.abs((m.c[0] - p[0]) * u[1] - (m.c[1] - p[1]) * u[0]), b: m.b })).filter(m => m.d < 0.3 && m.t > 0 && m.t < L).sort((x, y) => x.t - y.t);
      return [Math.round(L * 100), Math.round((u[0] * (c[1] - b[1]) - u[1] * (c[0] - b[0])) / M * 100) + 200, anyB ? on.map(m => m.b).join('') : ''];
    });
    for (let i = 0; i < n; i++) { const t = [...tk.slice(i), ...tk.slice(0, i)]; views.push({ mir, i, t, s: t.map(q => `${String(q[0]).padStart(6, '0')},${q[1]},${q[2]}`).join('|') }); }
  }
  const best = views.reduce((p, q) => q.s < p.s ? q : p), eq = views.filter(v => v.t.every(([l, w, b], k) => Math.abs(l - best.t[k][0]) <= 5 && Math.abs(w - best.t[k][1]) <= 1 && b === best.t[k][2]));
  const o = (k: number) => wingChain([...r.slice(k), ...r.slice(0, k)])?.arms[0].o, a = eq.length > 1 ? o(0) : undefined;
  const { mir, i } = (a && eq.find(e => { const b = e.mir ? undefined : o(e.i); return !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5; })) || best;
  return { s: best.s, mir, i };
}
const DIR_MEMO = new Map<string, [number, number]>();
/** 23.12 (tezlik): boshqa variant bor joyda undan yaxshi boʻla olmaydigan yechim qidirilmaydi — uchi drop metrdan koʻp kesiladigani va ext moduldan koʻp uzaytiriladigani */
type ChainLim = { drop: number; ext: number };
/** zanjir rejasi bitta (kanonik) koʻrinishda tuziladi va joyiga qaytariladi; tekshiruvdan oʻtmasa yoki uchi qolsa — teskari yoʻnalishda ham tuzilib, yaxshisi olinadi */
function chainOnce(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts, stub?: { poly: XY[]; ring: XY[]; mir?: boolean; endBlind?: boolean }, stemEnds = false, forceBuf = false, lim?: ChainLim): RulePlan | null {
  if (!CHAIN.on) return null;
  if (stub || r.length < 4) return chainRaw(r, mods, size, gs, so, stub, stemEnds, forceBuf, 0, lim);
  const { s, mir, i } = canonOf(r, mods), F = (p: XY): XY => mir ? [-p[0], p[1]] : p, R0 = mir ? r.map(F).reverse() : r, M0 = mir ? mods.map(m => ({ ...m, a: F(m.b), b: F(m.a), az: (360 - m.az) % 360 })) : mods;
  const from = (k: number, pocket = 0): RulePlan | null => {
    const R = [...R0.slice(k), ...R0.slice(0, k)], L = R.map((p, q) => { const b = R[(q + 1) % R.length]; return Math.hypot(b[0] - p[0], b[1] - p[1]) || 1; });
    const at = (m: FacadeMod) => { const c: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2]; let w = 0, d = Infinity, z = 0; R.forEach((p, q) => { const b = R[(q + 1) % R.length], t = Math.max(0, Math.min(1, ((c[0] - p[0]) * (b[0] - p[0]) + (c[1] - p[1]) * (b[1] - p[1])) / L[q] ** 2)), e = Math.hypot(p[0] + (b[0] - p[0]) * t - c[0], p[1] + (b[1] - p[1]) * t - c[1]); if (e < d - 1e-6) { d = e; w = z + t * L[q]; } z += L[q]; }); return w; };
    const loc = chainRaw(R, k || mir ? M0.map(m => ({ m, w: at(m) })).sort((x, y) => x.w - y.w).map(x => x.m) : mods, size, gs, so, undefined, stemEnds, forceBuf, pocket, lim); if (!loc || (!k && !mir)) return loc;
    const p = xformPlan(loc, F, '', mir), pm = planMods(p, mods); for (const a of p.apts) a.mods = winsIn(a.ring, pm);
    return p;
  };
  const key = pnKey() + s + JSON.stringify([size, so?.mix ?? null, so?.floors ?? null, so?.topZ ?? null, so?.floorH ?? null, so?.lifts ?? null, gs ?? null, stemEnds, forceBuf, cornerN2(), CHAIN.extend, CHAIN.dropFallback, lim ?? 0]), hit = DIR_MEMO.get(key);
  if (hit) return from((i + hit[0]) % R0.length, hit[1]);
  const p1 = from(i); let k = i, best = p1, pocket = 0;
  // berk joylar — modullardan (nuqtaga eng yaqin modul)
  const blindAt = (x: XY) => { let d = Infinity, b = false; for (const m of mods) { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], t = Math.max(0, Math.min(1, ((x[0] - m.a[0]) * dx + (x[1] - m.a[1]) * dy) / (dx * dx + dy * dy || 1))), e = Math.hypot(m.a[0] + dx * t - x[0], m.a[1] + dy * t - x[1]); if (e < d) { d = e; b = m.blind; } } return b; };
  const grade = (p: RulePlan): { bad: boolean; sc: number } => {
    if (!gs || !so?.floors) { const pm = planMods(p, mods); return { bad: planChecks(p, so?.topZ ?? 0, pm).some(c => c.ok === false), sc: gradePlan(p, r, pm, so) }; }
    const v = finalPlan(p, r, blindAt, size, gs, so); return { bad: v.fails.length + v.lift > 0, sc: gradePlan(v.plan, r, v.mods, so, v.lift) + 150 * v.fails.filter(q => q.startsWith('ax-')).length };
  };
  const g1 = p1 && grade(p1); let gb = g1;
  if (p1 && g1 && ((p1.chainDrop ?? 0) > 0.3 || (g1.bad && mods.length))) {   // fasad modullari berilmagan boʻlsa (faqat yadro joyi kerak) yorugʻlikni tekshirib boʻlmaydi
    const o = (q: number) => wingChain([...R0.slice(q), ...R0.slice(0, q)])?.arms[0].o, a = o(i);
    // qidiruv kanonik uchdan boshlanadi (halqa qaysi uchdan berilgani natijaga taʼsir qilmasin)
    const j = a ? R0.map((_, q) => (i + q) % R0.length).find(q => { const b = o(q); return !!b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.5; }) ?? -1 : -1, p2 = j >= 0 ? from(j) : null, g2 = p2 && grade(p2);
    if (g2 && g2.sc < g1.sc - 1e-6) { k = j; best = p2; gb = g2; }
  }
  // 22.12 (egasi: «bitta seksiya — bitta yadro»): orqasi berk binoda yadrolar soni uzunlik va maydon talab qilganidan koʻp boʻlsa — zina yonidagi yorugʻ
  // choʻntak bilan ham sinaladi (yoʻl 12 oʻrniga 25 m); yadrosi kam va bahosi yaxshi boʻlsa olinadi
  if (best && gb && best.sections.length > 1 && mods.some(m => m.blind)) {
    const L = (wingChain(r)?.arms ?? []).reduce((t, a) => t + a.L, 0), net = best.apts.reduce((t, a) => t + a.area, 0) * 0.85, n = best.sections.length - 1;
    if (L > 0 && L <= n * (best.secMax ?? secMaxLen(so)) && net <= n * 550) { const p3 = from(k, n), g3 = p3 && p3.sections.length <= n ? grade(p3) : null; if (g3 && g3.sc < gb.sc - 1e-6) { best = p3; pocket = n; } }
  }
  if (DIR_MEMO.size > 400) DIR_MEMO.delete(DIR_MEMO.keys().next().value!);
  DIR_MEMO.set(key, [(k - i + R0.length) % R0.length, pocket]);     // kanonik uchdan surilish: teng seksiyaning halqasi boshqa uchdan boshlanishi mumkin
  return best;
}
function chainRaw(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts, stub?: { poly: XY[]; ring: XY[]; mir?: boolean; endBlind?: boolean }, stemEnds = false, forceBuf = false, pocket = 0, cap?: ChainLim): RulePlan | null {
  // 12.12 kech (tezlik, Olmaota: 48 binodan 8 xil shakl): reja bino oʻz koordinatasida (chap-past burchak — 0) quriladi va eslab qolinadi —
  // bir xil shakl va berk fasadli binolar qayta hisoblanmaydi; natija joyiga surib qaytariladi
  { let ox = Infinity, oy = Infinity; for (const p of r) { if (p[0] < ox) ox = p[0]; if (p[1] < oy) oy = p[1]; }
    if (Math.abs(ox) > 1e-9 || Math.abs(oy) > 1e-9) {
      const T = (q: XY): XY => [q[0] - ox, q[1] - oy];
      const loc = chainRaw(r.map(T), mods.map(m => ({ ...m, a: T(m.a), b: T(m.b) })), size, gs, so, stub ? { ...stub, poly: stub.poly.map(T), ring: stub.ring.map(T) } : undefined, stemEnds, forceBuf, pocket, cap);
      return loc ? xformPlan(loc, q => [q[0] + ox, q[1] + oy]) : null;
    } }
  const tall = isTall(so?.topZ ?? 0);
  const key = pnKey() + JSON.stringify([r.map(p => [Math.round(p[0] * 1e3), Math.round(p[1] * 1e3)]), mods.map(m => m.blind ? 1 : 0).join(''), mods.filter(m => m.blind).map(m => [...m.a, ...m.b].map(v => Math.round(v * 100))), tall, gs?.seismic ?? 8, CHAIN.dropFallback, CHAIN.extend, cornerN2(), stemEnds, forceBuf, pocket, cap ?? 0, size, so?.mix ?? null, so?.floors ?? null, so?.topZ ?? null, stub ? [stub.poly.map(p => [Math.round(p[0] * 1e3), Math.round(p[1] * 1e3)]), stub.mir ?? -1, stub.endBlind ? 1 : 0] : 0]);
  if (CHAIN_MEMO.has(key)) { const hit = CHAIN_MEMO.get(key); return hit ? structuredClone(hit) : null; }
  const LR = chainLifts(stub ? stub.ring : r, so);
  const blind = mods.filter(m => m.blind), blindAt = blind.length ? (p: XY) => blind.some(m => { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - m.a[0]) * dx + (p[1] - m.a[1]) * dy) / L2)); return Math.hypot(m.a[0] + dx * t - p[0], m.a[1] + dy * t - p[1]) < 0.3; }) : undefined;
  // seysmik 1-variant (egasi 08.12): chok — seksiyalar chegarasida; konstruktiv tizim berilmagan (eski sinovlar) — choksiz, butun bino
  const chok = !!gs && gs.seismic >= 7, maxLen = gs ? lenLimit(gs.system === 'frame' ? 'karkas' : 'monolit', gs.seismic) : null;
  const rej = newRejects(), deepLog = { hit: false };   // 22.12 (tezlik): chuqur kvartira sababli rad etilgan reja boʻlmagan boʻlsa, deepOk bilan qayta hisob keraksiz — natija aynan bir xil
  let mixW: number | undefined, deepOk = false, quick: ChainOpts['quick'], resume: ChainOpts['resume'], cornerOff = pnUA(), maxDrop = cap?.drop;   // 22.12: burchak qoidasi (egasining J5 / K4 varaqlari) — faqat Oʻzbekiston toʻplamida
  const make = (liftBuf: boolean): RulePlan | null => {
    // 12.12: liftlar soni qoidadan (sukut 2; «norma» — meʼyor minimumi, 9 qavatgacha 1 lift)
    const res = chainPlan(r, { tall, ...(tall && (so?.topZ ?? 0) <= N2_MAX && !pnUA() ? { n2: true } : {}), ...(cornerOff ? { cornerOff } : {}), rej, ...(maxDrop != null ? { maxDrop } : {}), ...(cap ? { maxExt: cap.ext } : {}), ...(deepOk ? { deepOk } : { deepLog }), ...(pocket ? { pocket } : {}), ...(quick ? { quick: liftBuf === forceBuf ? quick : { hit: false } } : {}), ...(resume && liftBuf === forceBuf ? { resume } : {}), ...(size !== 'M' ? { size } : {}), ...(mixW != null ? { mixW } : {}), kgs: LR && LR.kg.length >= 1 ? LR.kg : undefined, chok, maxLen, blindAt, liftBuf, extend: stub || stemEnds ? false : CHAIN.extend, ...(stub ? { stub } : {}), ...(stemEnds ? { stemEnds } : {}), ...(so?.mix ? { mix: so.mix } : {}), ...((so?.floors ?? 0) > 9 ? { lifts4: true } : {}), jointW: chok ? jointWidthMm((so?.topZ ?? 0) + (so?.floorH ?? 3)) / 1000 : 0 }); if (!res) return null;
    return post(res);
  };
  const resOf = new Map<RulePlan, ChainResult>(), post = (res: ChainResult): RulePlan => {
    const p = res.plan; resOf.set(p, res);
    p.liftRule = LR ?? { n: 2, kg: [630, 630], fire: false, min: 1, calc: false, areaCap: null, src: 'qavat soni berilmagan — sukut 2 lift (630 kg)' };
    if (LR) { const kam = p.sections.reduce((t, sc) => t + Math.max(0, LR.n - sc.lifts.length), 0); if (kam) p.liftShort = kam; }   // 23.12: yadroga sigʻmagan lift — tekshiruvda «koʻrib chiqish»
    p.secMax = secMaxLen(so);
    // 12.12 17:38 (egasi: «qavatda kvartira koʻp, bino 10 qavatdan baland boʻlsa liftga navbat boshlanadi — shu seksiyada liftlar koʻpaytiriladi»)
    if ((so?.floors ?? 0) > 9) { const l4 = p.sections.filter(sc => sc.apts.length >= 8 && sc.lifts.length < 4).map(sc => sc.lifts.length); if (l4.length) p.lift4 = l4; }
    if (res.dropped > 0.05) p.chainDrop = Math.round(res.dropped * 10) / 10;
    if (res.ext) { p.extRing = res.ext.ring; if (res.ext.len > 0) p.chainExt = Math.round(res.ext.len * 10) / 10; }
    // 12.12: lift talab qilinmaydi (ShNQ 2.08.01-24, 222 — past qavatli) — zanjir yadrosidagi lift shaxtalari xolldan kiriladigan omborga
    if (LR && LR.n === 0 && p.lifts.length) {
      p.sections.forEach((sc, si) => { for (const q of sc.lifts) p.rooms.push({ ring: q, kind: 'ombor', sec: si, door: cen(q) }); sc.lifts = []; });
      p.lifts = []; p.liftDoors = [];
    }
    finishPlan(p, res.ext ? facadeModsFor(res.ext.ring, mods) : mods, size);
    return p;
  };
  // 230-band (egasi 08.12): avval qoʻshni kvartira ichki rejasi aylantiriladi (lift devoriga sanuzel / dahliz / oshxona); yetmasa — lift orqasida ombor
  const hitApts = (p: RulePlan) => { const m = p.extRing ? facadeModsFor(p.extRing, mods) : mods; fixLiftAdj(p, m); return [...new Set(liftAdj(p, m).lift.map(h => h.apt))]; }, hits = (p: RulePlan) => hitApts(p).length;
  // lift shaxtasi kvartira devoriga tegadimi (0,1 m devor orqali); tegsa — ichki reja bilan tekshiriladi, yetmasa ombor rejimi
  const touch = (p: RulePlan) => p.apts.filter(a => p.lifts.some(l => sharedEdge(a.ring, l, 0.16).len > 0.5)).length;
  const pick = (first?: RulePlan | null): RulePlan | null => {
    let pl = first ?? make(forceBuf);
    if (pl && touch(pl) > 0) {
      const a1 = hitApts(pl), h1 = a1.length;
      // 22.12: lift yonidagi xona uchun (gradePlan da har biri 200) bino uchi shundan qimmatga (1 m ≈ 60) kesilmaydi — E 78 × 15 da 21 m qolib ketardi
      if (h1 > 0) {
        const lim = maxDrop, d1 = pl.chainDrop ?? 0; maxDrop = Math.min(lim ?? Infinity, d1 + 3 * h1); const p2 = make(true); maxDrop = lim;
        if (p2) { const h2 = touch(p2) === 0 ? 0 : hits(p2); if (h2 < h1 && (p2.chainDrop ?? 0) - d1 < 3 * (h1 - h2) + 0.3) pl = p2; }
        // butun binoda ombor bilan yechim yoʻq (yoki uchi kesiladi) — faqat lifti tegib turgan seksiyalar oʻz joyida qayta
        if (pl !== p2) { const r3 = resOf.get(pl)?.clear?.([...new Set(a1.map(i => pl!.apts[i].sec))]), p3 = r3 && post(r3); if (p3 && (touch(p3) === 0 ? 0 : hits(p3)) < h1) pl = p3; }
      }
    }
    return pl;
  };
  // 12.12 kech: loyiha miksiga intilish qiyshiq uch / oʻtkir burchakda qorongʻi kvartira bersa — shu bino miks ogʻirligi pasaytirilib qayta
  // (meʼyor miksdan ustun; 99 % aniqlik toʻsigʻi)
  const dk = (p: RulePlan) => mods.length ? darkInfo(p, p.extRing ? facadeModsFor(p.extRing, mods) : mods).dark : 0;
  let pl: RulePlan | null = null, done = false, qDeep: ChainOpts['resume'], pDeep: RulePlan | null | undefined;
  if (pocket) { pl = pick(); done = true; if (!pl || dk(pl) > 0) { deepOk = true; const p5 = pick(); deepOk = false; if (p5 && dk(p5) === 0) pl = p5; } }
  else if (blind.length) {
    // 23.12 (tezlik, 15 × 42 m, orqasi berk: 1 → 0,1 s): avval faqat uchi kesilmaydigan (≤ 0,3 m) yechim — oddiy, u boʻlmasa chuqur kvartira bilan. Ikkinchisi
    // yorugʻlikdan oʻtsa, shu olinadi: uchi koʻp kesiladigan seksiyalarni hisoblash shart emas
    const lim = maxDrop, whole = () => { maxDrop = Math.min(lim ?? Infinity, 0.3); quick = { hit: false }; const p = make(forceBuf); quick = undefined; maxDrop = lim; return p; };
    const full = (p?: RulePlan | null): boolean => !!p && !p.chainDrop && dk(p) === 0;
    const p0 = whole(); let p5: RulePlan | null | undefined;
    if (!p0 && deepLog.hit) { deepOk = true; const a = whole(); if (a) { quick = { hit: false }; p5 = pick(a); quick = undefined; } deepOk = false; }
    if (p0) pl = pick(p0);
    else if (full(p5)) { pl = p5!; done = true; }
    else {
      // 22.12 (tezlik, 120 × 16 m, orqasi ikki chetda berk): birinchi natija uchni kesgan boʻlsa — pastdagi deepOk urinishi oldinga olinadi. U uchni toʻliq yopib,
      // yorugʻlikdan oʻtsa, tartib bilan ham aynan shu natija tanlanardi — qolgan urinishlar kerak emas
      const q0: ChainOpts['quick'] = quick = { hit: false }, p1 = make(forceBuf);
      if (deepLog.hit && (!p1 || (p1.chainDrop ?? 0) > 0.3)) {
        if (p5 !== undefined) pDeep = p5;
        else { const q5: ChainOpts['quick'] = quick = { hit: false }; deepOk = true; p5 = pick(); deepOk = false; qDeep = q5.st; if (!q5.hit) pDeep = p5; if (full(p5)) { pl = p5; done = true; } }
      }
      quick = undefined; if (!done) { resume = q0.st; pl = pick(q0.hit ? null : p1); resume = undefined; }
    }
  } else pl = pick();
  if (!done && pl && so?.mix) { const d1 = dk(pl); if (d1 > 0) { mixW = 10; const p3 = pick(); if (p3 && dk(p3) < d1) pl = p3; mixW = undefined; } }
  // 22.12: burchak qoidasi (egasi, J5 / K4) qiyaroq (80–100°) burchakda ichki rejasi chiqmaydigan kvartira bersa — avvalgi baho bilan qayta
  if (!done && pl && !cornerOff) { const d1 = dk(pl); if (d1 > 0) { cornerOff = true; const p4 = pick(); if (p4 && dk(p4) < d1) pl = p4; cornerOff = false; } }
  // 22.12 (egasi, L7): orqasi berk binoda uch boʻsh qolsa — chuqur kvartira ham olinadi, faqat ichki rejasi yorugʻlikdan oʻtsa (qorongʻi qismda dahliz va hoʻl xonalar)
  if (!done && deepLog.hit && (!pl || (pl.chainDrop ?? 0) > 0.3)) { deepOk = true; resume = qDeep; const p5 = pDeep !== undefined ? pDeep : pick(); resume = undefined; if (p5 && (p5.chainDrop ?? 0) < (pl ? pl.chainDrop! - 0.3 : Infinity) && dk(p5) <= (pl ? dk(pl) : 0)) pl = p5; deepOk = false; }
  // egasi 09.12: qoldiq seksiyaga yetmasa (kichik L) — kesiladi, reja qisqartirilgan kontur boʻyicha (tekshiruvda yoziladi)
  if (pl?.chainDrop && CHAIN.dropFallback) pl = null;
  if (CHAIN_MEMO.size > 200) CHAIN_MEMO.delete(CHAIN_MEMO.keys().next().value!);
  CHAIN_MEMO.set(key, pl);
  return pl ? structuredClone(pl) : null;
}
/**
 * 12.12 (egasi, 11.12 21:52, 12–14-rasmlar: «T obrazda bitta seksiya, qolganlari oʻzlari alohida generatsiya boʻladi, yonidan ulanadi»;
 * «Z — seksiya koʻzgu qilib ulanaveradi, burchak seksiyalaridan foydalaniladi, tayyor ishlangan seksiyalardan»): zanjirga tushmaydigan
 * shakl (T, Z) antiseysmik chok bilan qismlarga boʻlinadi — chok ichki burchak qirrasining davomida (QMQ 2.01.03-19, 3.1.3); har qism
 * oʻzi zanjir generatorida (toʻgʻri qanot yoki L — burchak seksiyasining qisqa qoʻllari ≤ 6 m, 3.1.1), chok tomoni — berk fasad.
 * Qismlar orasida chok eni (jointWidthMm) — yongʻin devori; qism zanjirga tushmasa — u ham shu yoʻl bilan (jami ≤ 3 qism)
 */
function decompCuts(r: XY[], nMax = 14): [XY, XY][] {
  const R = signedArea(r) > 0 ? r : [...r].reverse(), n = R.length, out: [XY, XY][] = [];
  if (n < 6 || n > nMax) return out;
  for (let i = 0; i < n; i++) {
    const pv = R[(i - 1 + n) % n], c = R[i], nx = R[(i + 1) % n];
    const e1: XY = [c[0] - pv[0], c[1] - pv[1]], e2: XY = [nx[0] - c[0], nx[1] - c[1]];
    if (e1[0] * e2[1] - e1[1] * e2[0] > -1e-6) continue;                 // faqat ichki (reflex) burchak
    for (const d0 of [e1, [-e2[0], -e2[1]] as XY]) {
      const L = Math.hypot(d0[0], d0[1]); if (L < 1e-6) continue; const d: XY = [d0[0] / L, d0[1] / L];
      let best = Infinity;
      for (let j = 0; j < n; j++) {
        if (j === i || (j + 1) % n === i) continue;
        const a = R[j], b = R[(j + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-9) continue;
        const t = ((a[0] - c[0]) * ey - (a[1] - c[1]) * ex) / den, u = ((a[0] - c[0]) * d[1] - (a[1] - c[1]) * d[0]) / den;
        if (t > 0.05 && u > -1e-6 && u < 1 + 1e-6 && t < best) best = t;
      }
      if (!isFinite(best) || best < 6) continue;
      const q: XY = [c[0] + d[0] * best, c[1] + d[1] * best], m: XY = [(c[0] + q[0]) / 2, (c[1] + q[1]) / 2];
      if (!pointIn(m, R)) continue;
      if (!out.some(([x, y]) => Math.hypot(x[0] - c[0], x[1] - c[1]) + Math.hypot(y[0] - q[0], y[1] - q[1]) < 0.2 || Math.hypot(x[0] - q[0], x[1] - q[1]) + Math.hypot(y[0] - c[0], y[1] - c[1]) < 0.2)) out.push([c, q]);
    }
  }
  return out;
}
/** chok chizigʻi boʻyicha ikki qism: chok eni bir tomonga beriladi — chiziq davomi qaysi qismning fasadiga toʻgʻri kelmasa, oʻsha qism
 *  qisqaradi (T da tana fasadi chok chizigʻining davomi — u siljimaydi). Natija: qismlar va chok oʻqi (eni oʻrtasi) */
function splitAt(r: XY[], cut: [XY, XY], jw: number): { parts: [XY[], XY[]]; axis: [XY, XY] } | null {
  const [c, q] = cut, dx = q[0] - c[0], dy = q[1] - c[1], L = Math.hypot(dx, dy), u: XY = [dx / L, dy / L], nrm: XY = [-u[1], u[0]], B = 1e4, A0 = area(r);
  const half = (sg: number, off: number): XY[] => { const o: XY = [c[0] + nrm[0] * sg * off, c[1] + nrm[1] * sg * off], f = (s: number, v: number): XY => [o[0] + u[0] * s + nrm[0] * sg * v, o[1] + u[1] * s + nrm[1] * sg * v]; return ccwR([f(-B, 0), f(B, 0), f(B, B), f(-B, B)]); };
  for (const [oa, ob] of [[jw, 0], [0, jw]] as const) {
    const A = inter([r], [half(1, oa)]), Bp = inter([r], [half(-1, ob)]);
    if (A.length !== 1 || Bp.length !== 1) continue;
    if (Math.abs(A0 - area(A[0]) - area(Bp[0]) - L * jw) > 0.03 * L * jw + 0.05) continue;
    const m = (oa - ob) / 2, sh = (p: XY): XY => [p[0] + nrm[0] * m, p[1] + nrm[1] * m];
    return { parts: [A[0], Bp[0]], axis: [sh(c), sh(q)] };
  }
  return null;
}
const ccwR = (q: XY[]): XY[] => signedArea(q) > 0 ? q : [...q].reverse();
/** 12.12 (egasi, Z «zerkalno»): reja nuqtalarini f bilan almashtiradi (nuqta boʻlmagan roʻyxatlar — mods, seksiya apts, lift kg, lift4 — oʻzgarmaydi) */
export function xformPlan<T>(o: T, f: (q: XY) => XY, key = '', flip = false): T {
  if (Array.isArray(o)) {
    if (key === 'mods' || key === 'kg' || key === 'lift4' || (key === 'apts' && typeof o[0] === 'number')) return o.slice() as T;
    if (o.length === 2 && typeof o[0] === 'number' && typeof o[1] === 'number') return f(o as unknown as XY) as unknown as T;
    const m = o.map(x => xformPlan(x, f, key, flip));
    // koʻzgu (flip) koʻpburchak aylanish yoʻnalishini teskari qiladi — halqalar yana soat strelkasiga qarshi
    if (flip && m.length >= 3 && m.every(x => Array.isArray(x) && x.length === 2 && typeof x[0] === 'number')) m.reverse();
    return m as unknown as T;
  }
  if (o && typeof o === 'object') { const r: Record<string, unknown> = {}; for (const k of Object.keys(o)) r[k] = xformPlan((o as Record<string, unknown>)[k], f, k, flip); return r as T; }
  return o;
}
function mergePlans(ps: RulePlan[], cuts: [XY, XY][], jw: number, rings: XY[][]): RulePlan {
  const out = structuredClone(ps[0]);
  for (const p0 of ps.slice(1)) {
    const p = structuredClone(p0), ao = out.apts.length, so = out.sections.length, wo = Math.max(-1, ...out.apts.map(a => a.wing)) + 1;
    p.apts.forEach(a => { a.sec += so; a.wing += wo; }); p.sections.forEach(sc => { sc.apts = sc.apts.map(i => i + ao); }); p.rooms.forEach(x => { x.sec += so; });
    out.apts.push(...p.apts); out.sections.push(...p.sections); out.rooms.push(...p.rooms);
    out.stairs.push(...p.stairs); out.lifts.push(...p.lifts); out.mop.push(...p.mop); out.fireWalls.push(...p.fireWalls); out.rest.push(...p.rest);
    if (p.liftDoors) out.liftDoors = [...(out.liftDoors ?? []), ...p.liftDoors];
    if (p.pressStairs) out.pressStairs = [...(out.pressStairs ?? []), ...p.pressStairs];
    if (p.joints) out.joints = [...(out.joints ?? []), ...p.joints];
    if (p.gridCuts) out.gridCuts = [...(out.gridCuts ?? []), ...p.gridCuts];
    if (p.radial) out.radial = true;
    if (p.armGrid) out.armGrid = true;
    if (p.unbuilt) out.unbuilt = [...(out.unbuilt ?? []), ...p.unbuilt];
    if (p.balc) out.balc = [...(out.balc ?? []), ...p.balc];
    if (p.axisLines) out.axisLines = [...(out.axisLines ?? []), ...p.axisLines];
    if (p.axisCores) out.axisCores = [...(out.axisCores ?? []), ...p.axisCores];
    out.corridorLen = Math.max(out.corridorLen, p.corridorLen);   // 5.25: eng uzun yoʻlak
    if (p.shortStairs) out.shortStairs = (out.shortStairs ?? 0) + p.shortStairs;
    if (p.liftShort) out.liftShort = (out.liftShort ?? 0) + p.liftShort;
    if (p.chainDrop) out.chainDrop = Math.round(((out.chainDrop ?? 0) + p.chainDrop) * 10) / 10;
    if (p.chainExt) out.chainExt = Math.round(((out.chainExt ?? 0) + p.chainExt) * 10) / 10;
    if (p.mirrorCut) out.mirrorCut = Math.round(((out.mirrorCut ?? 0) + p.mirrorCut) * 10) / 10;
    if (p.slid) out.slid = p.slid;
    if (p.lift4) out.lift4 = [...(out.lift4 ?? []), ...p.lift4];
    if (p.kMax != null) out.kMax = Math.max(out.kMax ?? 0, p.kMax);
  }
  const strips = cuts.map(([c, q]) => { const dx = q[0] - c[0], dy = q[1] - c[1], L = Math.hypot(dx, dy), nx = -dy / L * jw / 2, ny = dx / L * jw / 2; return ccwR([[c[0] + nx, c[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [c[0] - nx, c[1] - ny]] as XY[]); });
  out.fireWalls.push(...strips);
  out.joints = [...(out.joints ?? []), ...cuts]; out.gridCuts = [...(out.gridCuts ?? []), ...cuts];
  if (ps.some(p => p.extRing)) { const u = union([...ps.map((p, k) => p.extRing ?? rings[k]), ...strips.map(q => grow(q))]); if (u.length === 1) out.extRing = u[0]; }
  return out;
}
/** kesma (c, u) dan sg tomonga t0 masofadan boshlab, eni L, uzunligi len boʻlgan toʻrtburchak */
const stripAlong = (c: XY, u: XY, nr: XY, sg: number, L: number, t0: number, len: number): XY[] => { const f = (sv: number, v: number): XY => [c[0] + u[0] * sv + nr[0] * sg * v, c[1] + u[1] * sv + nr[1] * sg * v]; return [f(0, t0), f(L, t0), f(L, t0 + len), f(0, t0 + len)]; };
const grow = (q: XY[]): XY[] => { const c = cen(q); return q.map(p => [c[0] + (p[0] - c[0]) * 1.01, c[1] + (p[1] - c[1]) * 1.01] as XY); };
/**
 * 23.12: kesish chiziqlari bino qirralarining davomida yotadi. Koʻcha boʻylab burilgan binoda 1 mm ga yaxlitlash shu chiziq boʻylab 0,5 mm li «til»
 * qoldirar, tana eni oʻlchovdan oʻtmay, qoida ishlamay qolardi (66 m li E: 24 burchakdan 18 tasida qavatda 22 oʻrniga 18 xonadon). Shuning uchun boʻlish
 * bino oʻqlarida bajariladi, natija asl joyiga qaytariladi: reja koʻchaning yoʻnalishiga bogʻliq emas
 */
function decompOnce(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts): RulePlan | null {
  if (!CHAIN.on || !DECOMP.on) return null;
  const F = planFrame(r, [r]), loc = decompIn(r.map(F.to), mods.map(m => ({ ...m, a: F.to(m.a), b: F.to(m.b), az: (m.az + F.deg + 360) % 360 })), size, gs, so); if (!loc) return null;
  const pl = xformPlan(loc, F.back), fm = pl.extRing ? facadeModsFor(pl.extRing, mods, pl.joints ?? []) : mods; for (const a of pl.apts) a.mods = winsIn(a.ring, fm);
  return pl;
}
function decompIn(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts, depth = 0): RulePlan | null {
  const chok = !!gs && gs.seismic >= 7, jw = chok ? jointWidthMm((so?.topZ ?? 0) + (so?.floorH ?? 3)) / 1000 : 0.05;
  let best: [number, RulePlan] | null = null;
  // qismlar birlashgach: derazalar, eshiklar butun bino fasadi boʻyicha qayta (finishPlan); chok orqali lift — kvartira (230-band) — jarima
  const consider = (m: RulePlan) => {
    const fm = m.extRing ? facadeModsFor(m.extRing, mods, m.joints ?? []) : mods; finishPlan(m, fm, size);
    fixLiftAdj(m, fm); const sc = gradePlan(m, r, fm, so, new Set(liftAdj(m, fm).lift.map(h => h.apt)).size); if (!best || sc < best[0]) best = [sc, m];
  };
  // T: ikkala uchi ichki burchakda boʻlgan kesma — tana asosi. Tana tomondan ≤ 6 m chiqiq tutashuv seksiyasiga (coreS), qolgani — alohida qism
  const R0 = signedArea(r) > 0 ? r : [...r].reverse(), nR = R0.length;
  const reflex = R0.filter((c, i) => { const pv = R0[(i - 1 + nR) % nR], nx = R0[(i + 1) % nR]; return (c[0] - pv[0]) * (nx[1] - c[1]) - (c[1] - pv[1]) * (nx[0] - c[0]) < -1e-6; });
  const isRef = (p: XY) => reflex.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.05);
  // 22.12 (egasi, L7.40 va L7.58: «katta boʻsh qism alohida seksiya, oʻz yadrosi bilan»; L2.3 da E ning oʻrta qanoti chizib tashlangan, qolgani uch
  // seksiyali U): tana (E ning oʻrta qanoti, T ning poyasi) umurtqadan chok bilan ajralib oʻz seksiyasi boʻladi, umurtqa esa oddiy zanjir — tana
  // tutashgan joyi berk fasad (chainplan u yerga lift va omborni qoʻyadi). Parallel tanalar birga ajratiladi
  if (depth === 0) {
    type Stem = { rest: XY[]; S: XY[]; c: XY; q: XY; u: XY; nr: XY; sg: number; L: number; len: number };
    const stems: Stem[] = [];
    for (const [c, q] of decompCuts(r, 22)) {
      if (!isRef(c) || !isRef(q)) continue;
      const L = Math.hypot(q[0] - c[0], q[1] - c[1]), u: XY = [(q[0] - c[0]) / L, (q[1] - c[1]) / L], nr: XY = [-u[1], u[0]], P = (sv: number, v: number): XY => [c[0] + u[0] * sv + nr[0] * v, c[1] + u[1] * sv + nr[1] * v];
      for (const sg of [1, -1]) {
        const hp = (off: number) => ccwR([P(-1e4, sg * off), P(1e4, sg * off), P(1e4, sg * 1e4), P(-1e4, sg * 1e4)]), S = inter([r], [hp(0)]).filter(z => z.some(p => Math.hypot(p[0] - c[0], p[1] - c[1]) < 0.05));
        if (S.length !== 1) continue;
        const pu = S[0].map(p => (p[0] - c[0]) * u[0] + (p[1] - c[1]) * u[1]); if (Math.max(...pu) > L + 0.1 || Math.min(...pu) < -0.1) continue;      // tana — kesma enida
        const rest = inter([S[0]], [hp(jw)]); if (rest.length !== 1) continue;
        const len = Math.max(...S[0].map(p => sg * ((p[0] - c[0]) * nr[0] + (p[1] - c[1]) * nr[1])));
        stems.push({ rest: rest[0], S: S[0], c, q, u, nr, sg, L, len });
      }
    }
    for (const g of stems.map((s, i) => stems.filter((t, j) => j === i || Math.abs(s.u[0] * t.u[1] - s.u[1] * t.u[0]) < 0.02)).filter((g, i, G) => G.findIndex(h => h.length === g.length && h.every(x => g.includes(x))) === i)) {
      const C = diff([r], g.map(s => s.S), 'none').filter(z => area(z) > 1); if (C.length !== 1) continue;
      const on = (s: Stem, m: FacadeMod, v0: number, v1: number) => { const x = (m.a[0] + m.b[0]) / 2 - s.c[0], y = (m.a[1] + m.b[1]) / 2 - s.c[1], t = x * s.u[0] + y * s.u[1], v = s.sg * (x * s.nr[0] + y * s.nr[1]); return t > -0.1 && t < s.L + 0.1 && v > v0 - 0.1 && v < v1 + 0.1; };
      const ps: RulePlan[] = [], rs: XY[][] = []; let ext = 0;
      for (const s of g) {
        if (s.len <= 6 + 1e-6) break;             // ≤ 6 m chiqiq alohida seksiya boʻlmaydi: tutashuv seksiyasida (pastda) yoki qurilmaydi
        const good = (p: RulePlan | null) => !!p && p.apts.length >= 4;
        let pl: RulePlan | null = null, ring = s.rest;
        // seksiyaga ozgina yetmagan tana (≥ 275 m², egasi 09.12) — uchi 0,5 m qadam bilan 3 m gacha uzaytiriladi
        for (let k = area(ring) >= SECMIN_A - 1e-6 ? 0 : Math.ceil((SECMIN_A - area(ring)) / s.L * 2 - 1e-6); !pl && k <= 6; k++) {
          ring = k ? union([s.rest, ccwR(stripAlong(s.c, s.u, s.nr, s.sg, s.L, s.len - 0.05, k / 2 + 0.05))])[0] ?? s.rest : s.rest;
          const rm = facadeModsFor(ring, mods).map(m => on(s, m, jw, jw) ? { ...m, blind: true } : m), p1 = chainOnce(ring, rm, size, gs, so, undefined, true), p2 = good(p1) && !p1!.chainDrop ? p1 : chainOnce(ring, rm, size, gs, so);
          pl = good(p2) ? p2 : good(p1) ? p1 : null; if (pl) ext += k / 2;
          if (!k) break;
        }
        if (!pl) break;
        ps.push(pl); rs.push(ring);
      }
      // tana oʻz seksiyasi boʻla olmasa yoki umurtqaning yorugʻligini toʻssa — qurilmaydi (egasi L2.3 va L7.40 da oʻrta qanotni chizib tashlagan).
      // «+» shaklda (tanalar umurtqaning ikki yonida) — emas: bu minora, uni markaziy yadroli reja (planCore) butun holda yechadi
      const side = (s: Stem) => [s.nr[0] * s.sg, s.nr[1] * s.sg], p0 = g.every(s => side(s)[0] * side(g[0])[0] + side(s)[1] * side(g[0])[1] > 0) ? chainOnce(C[0], facadeModsFor(C[0], mods), size, gs, so) : null;
      if (p0) { const m = structuredClone(p0); m.unbuilt = [...(m.unbuilt ?? []), ...g.map(s => s.S)]; m.wingOff = Math.round(g.reduce((t, s) => t + area(s.S), 0)); m.extRing ??= C[0]; consider(m); }
      if (ps.length < g.length) continue;
      // berk joy chegarasi fasad modullari chegarasiga tushsin: kesma uchlari kontur nuqtasi sifatida qoʻshiladi
      let Rm = C[0]; for (const s of g) for (const p of [s.c, s.q]) { const k = Rm.findIndex((a, i) => { const b = Rm[(i + 1) % Rm.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l; return t > 0.05 && t < l - 0.05 && Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l < 0.05; }); if (k >= 0) Rm = [...Rm.slice(0, k + 1), p, ...Rm.slice(k + 1)]; }
      // tanasiz variantdan (yuqorida) yaxshi boʻlishi uchun umurtqa shundan ortiq kesilmasin: baho — 40/m, qolgan joy 1,5/m², seksiya 60, kvartira maydoni −0,5/m² (≤ 85 %)
      const D = wingChain(C[0])?.D ?? 15, bs0 = best ? (best as [number, RulePlan])[0] : null, lim = bs0 == null ? undefined : { drop: Math.max(0, Math.round((bs0 - 60 * (1 + ps.length) + 0.425 * (area(r) + 6.6 * D)) / (40 + 1.925 * D) * 10) / 10), ext: 2 };
      const pc = chainOnce(C[0], facadeModsFor(Rm, mods).map(m => g.some(s => on(s, m, 0, 0)) ? { ...m, blind: true } : m), size, gs, so, undefined, false, false, lim); if (!pc) continue;
      const ax = g.map(s => [[s.c[0] + s.nr[0] * s.sg * jw / 2, s.c[1] + s.nr[1] * s.sg * jw / 2], [s.q[0] + s.nr[0] * s.sg * jw / 2, s.q[1] + s.nr[1] * s.sg * jw / 2]] as [XY, XY]);
      const m = mergePlans([pc, ...ps], ax, jw, [C[0], ...rs]);
      if (ext > 0) { m.chainExt = Math.round(((m.chainExt ?? 0) + ext) * 10) / 10; const ur = union([pc.extRing ?? C[0], ...rs, ...m.fireWalls.slice(-g.length).map(grow)]); if (ur.length === 1) m.extRing = ur[0]; }
      consider(m);
    }
  }
  if (depth === 0) for (const cut of decompCuts(r)) {
    if (!isRef(cut[0]) || !isRef(cut[1])) continue;
    const [c, q] = cut, L = Math.hypot(q[0] - c[0], q[1] - c[1]), u: XY = [(q[0] - c[0]) / L, (q[1] - c[1]) / L], nr: XY = [-u[1], u[0]];
    const hp = (sg: number, off: number, far = 1e4): XY[] => { const o: XY = [c[0] + nr[0] * sg * off, c[1] + nr[1] * sg * off], f = (sv: number, v: number): XY => [o[0] + u[0] * sv + nr[0] * sg * v, o[1] + u[1] * sv + nr[1] * sg * v]; return ccwR([f(-1e4, 0), f(1e4, 0), f(1e4, far), f(-1e4, far)]); };
    for (const sg of [1, -1]) {
      const S = inter([r], [hp(sg, 0)]), C = inter([r], [hp(-sg, 0)]); if (S.length !== 1 || C.length !== 1) continue;
      const pu = S[0].map(p => (p[0] - c[0]) * u[0] + (p[1] - c[1]) * u[1]); if (Math.max(...pu) - Math.min(...pu) > L + 0.1) continue;      // tana — kesma enida
      const Ls = Math.max(...S[0].map(p => sg * ((p[0] - c[0]) * nr[0] + (p[1] - c[1]) * nr[1])));
      let d = Math.min(6, Ls); if (Ls - d < 0.5) d = Ls;
      const stub = inter([r], [hp(sg, 0, d)]), cen = union([C[0], ...stub]); if (stub.length !== 1 || cen.length !== 1) continue;
      const rest = Ls - d > 0.05 ? inter([r], [hp(sg, d + jw)]) : [];
      const ax: [XY, XY] = [[c[0] + nr[0] * sg * (d + jw / 2), c[1] + nr[1] * sg * (d + jw / 2)], [q[0] + nr[0] * sg * (d + jw / 2), q[1] + nr[1] * sg * (d + jw / 2)]];
      const onAx = (m: FacadeMod) => { const mx = (m.a[0] + m.b[0]) / 2, my = (m.a[1] + m.b[1]) / 2, t = (mx - ax[0][0]) * u[0] + (my - ax[0][1]) * u[1]; return t > -0.1 && t < L + 0.1 && Math.abs((mx - ax[0][0]) * nr[0] + (my - ax[0][1]) * nr[1]) < jw / 2 + 0.1; };
      const cm = facadeModsFor(cen[0], mods).map(m => rest.length && onAx(m) ? { ...m, blind: true } : m);
      // qolgan tana avval: oʻzi seksiya boʻlsa (≥ 275 m², ≥ 4 kvartira, egasi 09.12); aks holda uchi uzaytiriladi (uzaytirish kesishdan
      // qisqa boʻlsa) yoki kesiladi — kesilsa chiqiq uchi fasad boʻladi (tutashuv seksiyasi shunga koʻra)
      let pr: RulePlan | null = null, ring = rest[0], ext = 0;
      if (rest.length) {
        const rm = facadeModsFor(rest[0], mods).map(m => onAx(m) ? { ...m, blind: true } : m), rl = Ls - d - jw;
        const okRest = (q: XY[], p: RulePlan | null) => !!p && area(q) >= SECMIN_A - 1e-6 && p.apts.length >= 4;
        // 12.12 15:24 (egasi, 24-rasm): poyada yoʻlak uchigacha — uchidagi kvartira yoʻlakning ikki tomoniga boʻlinadi; boʻlmasa — oddiy uchlar
        const restPlan = (q: XY[], ms: FacadeMod[]) => { const p1 = chainOnce(q, ms, size, gs, so, undefined, true); return okRest(q, p1) ? p1 : chainOnce(q, ms, size, gs, so); };
        pr = restPlan(rest[0], rm); if (!okRest(rest[0], pr)) pr = null;
        for (let k = 1; !pr && k * MOD < rl - 1e-6 && k <= 4; k++) {
          const re = union([rest[0], ccwR(stripAlong(c, u, nr, sg, L, Ls - 0.05, k * MOD + 0.05))]);
          if (re.length !== 1 || area(re[0]) < SECMIN_A - 1e-6) continue;
          const pe = restPlan(re[0], facadeModsFor(re[0], mods).map(m => onAx(m) ? { ...m, blind: true } : m)); if (okRest(re[0], pe)) { pr = pe; ring = re[0]; ext = k * MOD; }
        }
      }
      // 12.12 17:38 (egasi, 24-rasm: «oʻng seksiya — tepadagi seksiyaning koʻzgusi»): tana qanoti alohida seksiya boʻladigan boʻlsa, u poya
      // seksiyasining ichki burchak diagonaliga nisbatan koʻzgusi. Poya qanot uzunligiga moslanadi (uzaytiriladi yoki kesiladi — tekshiruvda)
      if (rest.length) {
        const UU = (p: XY) => (p[0] - c[0]) * u[0] + (p[1] - c[1]) * u[1], VV = (p: XY) => sg * ((p[0] - c[0]) * nr[0] + (p[1] - c[1]) * nr[1]);
        const W0 = (uu: number, vv: number): XY => [c[0] + u[0] * uu + nr[0] * sg * vv, c[1] + u[1] * uu + nr[1] * sg * vv];
        const rUV = (u0: number, u1: number, v0: number, v1: number) => ccwR([W0(u0, v0), W0(u1, v0), W0(u1, v1), W0(u0, v1)]);
        const cu = C[0].map(UU), cv = C[0].map(VV), umin = Math.min(...cu), umax = Math.max(...cu), Wb = -Math.min(...cv), rl = Ls - d - jw;
        let mirrored = false;
        const okRest = (q: XY[], p: RulePlan | null) => !!p && area(q) >= SECMIN_A - 1e-6 && p.apts.length >= 4;
        const restPlan = (q: XY[], ms: FacadeMod[]) => { const p1 = chainOnce(q, ms, size, gs, so, undefined, true); return okRest(q, p1) ? p1 : chainOnce(q, ms, size, gs, so); };
        if (Math.abs(Wb - L) < 0.3 && Math.max(...cv) < 0.05 && Math.abs(area(rest[0]) - L * rl) < 0.5) for (const side of ([1, -1] as const).slice().sort((x, y) => W0(y > 0 ? umax : umin, 0)[0] - W0(x > 0 ? umax : umin, 0)[0])) {   // avval sharqdagi (rasmda — oʻngdagi) qanot
          const La = side > 0 ? umax - L - jw : -umin - jw; if (La < 9 - 1e-6 || La * L < SECMIN_A - 1e-6) continue;
          const Aq = inter([C[0]], [side > 0 ? rUV(L + jw, umax + 1, -Wb - 1, 1) : rUV(umin - 1, -jw, -Wb - 1, 1)]);
          if (Aq.length !== 1 || Math.abs(area(Aq[0]) - La * Wb) > 0.5) continue;                       // qanot — toʻla toʻrtburchak
          const Cc = inter([C[0]], [side > 0 ? rUV(umin - 1, L, -Wb - 1, 1) : rUV(0, umax + 1, -Wb - 1, 1)]); if (Cc.length !== 1) continue;
          const cenC = union([Cc[0], ...stub]); if (cenC.length !== 1) continue;
          const stemR = rUV(0, L, d + jw, d + jw + La), ua = side > 0 ? L + jw / 2 : -jw / 2, axA: [XY, XY] = [W0(ua, 0), W0(ua, -Wb)];
          const onAxA = (m: FacadeMod) => { const mx = (m.a[0] + m.b[0]) / 2, my = (m.a[1] + m.b[1]) / 2, pm: XY = [mx, my]; return Math.abs(UU(pm) - ua) < jw / 2 + 0.1 && VV(pm) < 0.1 && VV(pm) > -Wb - 0.1; };
          const ps = restPlan(stemR, facadeModsFor(stemR, mods).map(m => onAx(m) ? { ...m, blind: true } : m)); if (!okRest(stemR, ps)) continue;
          const f = (p: XY): XY => { const a0 = UU(p), b0 = VV(p); return side > 0 ? W0(L + b0 - d, a0 - L) : W0(-(b0 - d), -a0); };
          const pa = xformPlan(ps!, f, '', true);
          const pc = chainOnce(Cc[0], facadeModsFor(cenC[0], mods).map(m => onAx(m) || onAxA(m) ? { ...m, blind: true } : m), size, gs, so, { poly: stub[0], ring: cenC[0], endBlind: true }); if (!pc) continue;
          const m = mergePlans([pc, ps!, pa], [ax, axA], jw, [cenC[0], stemR, Aq[0]]);
          const ur = union([cenC[0], stemR, Aq[0], ...m.fireWalls.slice(-2).map(grow)]); if (ur.length === 1) m.extRing = ur[0];
          if (La > rl + 0.05) m.chainExt = Math.round(((m.chainExt ?? 0) + La - rl) * 10) / 10;
          if (La < rl - 0.05) m.mirrorCut = Math.round(((m.mirrorCut ?? 0) + rl - La) * 10) / 10;
          consider(m);
          // lift — yashash xonasi (230-band) qolsa: avval lift orqasida ombor bilan (forceBuf), boʻlmasa koʻzgusiz variantlar ham koʻriladi
          const fmM = m.extRing ? facadeModsFor(m.extRing, mods, m.joints ?? []) : mods;
          if (liftAdj(m, fmM).lift.length) {
            const pc2 = chainOnce(Cc[0], facadeModsFor(cenC[0], mods).map(q => onAx(q) || onAxA(q) ? { ...q, blind: true } : q), size, gs, so, { poly: stub[0], ring: cenC[0], endBlind: true }, false, true); if (!pc2) continue;
            const m2 = mergePlans([pc2, ps!, pa], [ax, axA], jw, [cenC[0], stemR, Aq[0]]); m2.extRing = m.extRing; m2.chainExt = m.chainExt; if (m.mirrorCut) m2.mirrorCut = m.mirrorCut;
            consider(m2); if (liftAdj(m2, fmM).lift.length) continue;
          }
          mirrored = true; break;   // egasi chizgani — oʻng qanot; oʻngi chiqmasa — chapi
        }
        if (mirrored) continue;
      }
      const cm2 = pr ? cm : facadeModsFor(cen[0], mods);
      {
        const pc = chainOnce(C[0], cm2, size, gs, so, { poly: stub[0], ring: cen[0], endBlind: !!pr }); if (!pc) continue;
        if (!rest.length) { consider(pc); continue; }
        if (pr) { const m = mergePlans([pc, pr], [ax], jw, [cen[0], ring]); if (ext > 0) { m.chainExt = Math.round(((m.chainExt ?? 0) + ext) * 10) / 10; const ur = union([cen[0], ring, ...m.fireWalls.slice(-1).map(grow)]); if (ur.length === 1) m.extRing = ur[0]; } consider(m); }
        else { const m = structuredClone(pc); m.chainDrop = Math.round(((m.chainDrop ?? 0) + Ls - d) * 10) / 10; m.unbuilt = [...(m.unbuilt ?? []), ...inter([r], [hp(sg, d)])]; m.extRing = cen[0]; consider(m); }
      }
    }
  }
  // 12.12 (egasi, 14-rasm «ok»): Z — ikki qanot orasidagi qisqa ulama (< 12 m) oʻrtasida chok; har blokda kalta tomoni 6 m (burchak
  // seksiyasi), ikkinchi blok — koʻzgusi. Ulama 6 + 6 m ga yetguncha ikkinchi blok suriladi (massiv oʻzgaradi — tekshiruvda yoziladi)
  if (!best && depth === 0) {
    const cuts = decompCuts(r), A0 = area(r);
    for (let i = 0; i < cuts.length; i++) for (let j = i + 1; j < cuts.length; j++) {
      const [a1, b1] = cuts[i], [a2, b2] = cuts[j], L1 = Math.hypot(b1[0] - a1[0], b1[1] - a1[1]), u: XY = [(b1[0] - a1[0]) / L1, (b1[1] - a1[1]) / L1];
      const L2 = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]), u2: XY = [(b2[0] - a2[0]) / L2, (b2[1] - a2[1]) / L2];
      if (Math.abs(u[0] * u2[1] - u[1] * u2[0]) > 0.01) continue;
      const nr: XY = [-u[1], u[0]], g0 = (a2[0] - a1[0]) * nr[0] + (a2[1] - a1[1]) * nr[1], g = Math.abs(g0);
      if (g < 0.5 || g > 11.9) continue;
      const n: XY = [nr[0] * Math.sign(g0), nr[1] * Math.sign(g0)];
      const T = (q: XY) => (q[0] - a1[0]) * u[0] + (q[1] - a1[1]) * u[1], ta = [T(a2), T(b2)];
      const lo = Math.max(0, Math.min(...ta)), hi = Math.min(L1, Math.max(...ta)); if (hi - lo < 9) continue;
      const Q = (t: number, v: number): XY => [a1[0] + u[0] * t + n[0] * v, a1[1] + u[1] * t + n[1] * v];
      const rect = (v0: number, v1: number) => ccwR([Q(lo, v0), Q(hi, v0), Q(hi, v1), Q(lo, v1)]);
      if (Math.abs(inter([r], [rect(0, g)]).reduce((t, q) => t + area(q), 0) - (hi - lo) * g) > 0.5) continue;     // ulama — toʻla toʻrtburchak
      const hp = (v0: number, dir: number): XY[] => ccwR([Q(-1e4, v0), Q(1e4, v0), Q(1e4, v0 + dir * 1e4), Q(-1e4, v0 + dir * 1e4)]);
      const A = inter([r], [hp(0, -1)]), Bq = inter([r], [hp(g, 1)]); if (A.length !== 1 || Bq.length !== 1) continue;
      if (area(A[0]) + area(Bq[0]) + (hi - lo) * g - A0 > 1 || A0 - area(A[0]) - area(Bq[0]) - (hi - lo) * g > 1) continue;
      const D = 12 + jw - g, sh = (q: XY): XY => [q[0] + n[0] * D, q[1] + n[1] * D];
      const PA = union([A[0], rect(-0.01, 6)]), PB = union([Bq[0].map(sh), rect(6 + jw, 12 + jw + 0.01)]); if (PA.length !== 1 || PB.length !== 1) continue;
      const ax: [XY, XY] = [Q(lo, 6 + jw / 2), Q(hi, 6 + jw / 2)];
      const onAx = (m: FacadeMod) => { const mx = (m.a[0] + m.b[0]) / 2, my = (m.a[1] + m.b[1]) / 2, t = T([mx, my]); return t > lo - 0.1 && t < hi + 0.1 && Math.abs((mx - a1[0]) * n[0] + (my - a1[1]) * n[1] - 6 - jw / 2) < jw / 2 + 0.1; };
      // 12.12 15:24 (egasi, 25-rasm «zerkalno»): ikkinchi blok — kichigining aynan koʻzgusi (chok markaziga nisbatan 180°); kattasining ortigʻi kesiladi
      {
        const c = Q((lo + hi) / 2, 6 + jw / 2), rot = (q: XY): XY => [2 * c[0] - q[0], 2 * c[1] - q[1]];
        const refA = area(PA[0]) <= area(PB[0]), Pr = refA ? PA[0] : PB[0], Po = refA ? PB[0] : PA[0], Pm = Pr.map(rot);
        const pr = chainOnce(Pr, facadeModsFor(Pr, mods).map(m => onAx(m) ? { ...m, blind: true } : m), size, gs, so);
        if (pr) {
          const pm = xformPlan(pr, rot); if (pm.extRing) pm.extRing = ccwR(pm.extRing);
          const [p1, p2, R1, R2] = refA ? [pr, pm, Pr, Pm] : [pm, pr, Pm, Pr];
          const m = mergePlans([p1, p2], [ax], jw, [R1, R2]);
          const ur = union([R1, R2, ...m.fireWalls.slice(-1).map(grow)]); if (ur.length === 1) m.extRing = ur[0];
          m.chainExt = Math.round(((m.chainExt ?? 0) + D) * 10) / 10;
          const cutA = diff([Po], [Pm]).reduce((t, q) => t + area(q), 0), extA = diff([Pm], [Po]).reduce((t, q) => t + area(q), 0);
          if (cutA > 1) m.mirrorCut = Math.round(cutA / (hi - lo) * 10) / 10;
          if (extA > 1) m.chainExt = Math.round(((m.chainExt ?? 0) + extA / (hi - lo)) * 10) / 10;
          consider(m); if (cutA <= 1) continue;          // 22.12 (egasi, L7.37: «ortiqcha uch keyingi seksiyaga»): kesilsa — koʻzgusiz variant ham solishtiriladi
        }
      }
      const pa = chainOnce(PA[0], facadeModsFor(PA[0], mods).map(m => onAx(m) ? { ...m, blind: true } : m), size, gs, so); if (!pa) continue;
      const pb = chainOnce(PB[0], facadeModsFor(PB[0], mods).map(m => onAx(m) ? { ...m, blind: true } : m), size, gs, so); if (!pb) continue;
      const m = mergePlans([pa, pb], [ax], jw, [PA[0], PB[0]]);
      const ur = union([PA[0], PB[0], ...m.fireWalls.slice(-1).map(grow)]); if (ur.length === 1) m.extRing = ur[0];
      m.chainExt = Math.round(((m.chainExt ?? 0) + D) * 10) / 10;
      consider(m);
    }
  }
  if (best || !DECOMP.generic) return best ? (best as [number, RulePlan])[1] : null;
  for (const cut of decompCuts(r)) {
    const sp = splitAt(r, cut, jw);
    if (!sp) continue;
    const ax = sp.axis;
    const parts: RulePlan[] = [], rings: XY[][] = []; let ok = true;
    for (const q of sp.parts) {
      const onCut = (m: FacadeMod) => { const mx = (m.a[0] + m.b[0]) / 2, my = (m.a[1] + m.b[1]) / 2, [c, e] = ax, dx = e[0] - c[0], dy = e[1] - c[1], L = Math.hypot(dx, dy), t = ((mx - c[0]) * dx + (my - c[1]) * dy) / L; return t > -0.1 && t < L + 0.1 && Math.abs(((mx - c[0]) * dy - (my - c[1]) * dx) / L) < jw / 2 + 0.1; };
      const qm = facadeModsFor(q, mods).map(m => onCut(m) ? { ...m, blind: true } : m);
      let pl = chainOnce(q, qm, size, gs, so);
      if (!pl && depth === 0) pl = decompIn(q, qm, size, gs, so, 1);
      if (!pl) { ok = false; break; }
      parts.push(pl); rings.push(q);
    }
    if (!ok) continue;
    consider(mergePlans(parts, [ax], jw, rings));
  }
  return best ? (best as [number, RulePlan])[1] : null;
}
/** egasi 09.12: eng kichik seksiya — qavat maydoni ≥ 275 m² (chainplan SECMIN) */
const SECMIN_A = 275;
/** 23.12: yoʻlak bino oʻqi boʻylab yuradigan reja (axisplan) — sinov uchun oʻchirish: STAR.on = false */
export const STAR = { on: true, /** ichki burchak shundan kichik boʻlsa (°), reja doim shu usulda (egasi, K2 va K4: «qolganlariyam shunday») */ acute: 70 };
/**
 * 23.12 (egasi, «Qayerdan?» albomining qogʻoz nusxasi, K2 va K4): oʻtkir burchakda burchak seksiyasi — uchi balkon, liftlar ichki burchakda, zina ikkinchi
 * qanotning 6 m li boʻlagida chok yonida; qanotlarning qolgani chokdan keyin oʻz seksiyasi. Seksiyaga yetmagan (< 275 m²) qoldiq uzaytiriladi, boʻlmasa qurilmaydi.
 * Hisob bino oʻqlarida (planFrame), natija asl joyiga qaytariladi: koʻchaga burilgan binoda ham reja bir xil
 */
function starOnce(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts): RulePlan | null { return STAR.on ? axisFrame('v', starIn, northFirst(r), mods, size, gs, so) : null; }
/** toʻrt qanoti bir xil plyusda qaysi oʻq uzun qolishi maydonga taʼsir qilmaydi: shimoldan janubga yaqini birinchi boʻladi — uzun korpus kvartiralari sharq va
 *  gʻarbga qaraydi, shimolga qaragan (quyosh tushmaydigan) kvartira kam (reja bino oʻqlarida hisoblanadi va shimolni bilmaydi, tartib shu yerda beriladi) */
function northFirst(r: XY[]): XY[] {
  const st = r.length === 12 ? starOf(r) : null; if (!st || !isPlus(st) || Math.max(...st.arms.map(a => a.L)) - Math.min(...st.arms.map(a => a.L)) > 0.1) return r;
  return Math.abs(st.arms[0].u[1]) >= Math.abs(st.arms[1].u[1]) ? r : [...r.slice(3), ...r.slice(0, 3)];
}
const AXIS_MEMO = new Map<string, RulePlan | null>();
/** hisob bino oʻqlarida, natija asl joyiga: bir xil shakl (kvartaldagi takrorlangan uylar, miks oʻtishlari) bir marta hisoblanadi */
function axisFrame(id: string, fn: (r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts) => RulePlan | null, r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts): RulePlan | null {
  if (!CHAIN.on || !gs || pnUA()) return null;
  const F = planFrame(r, [r]), rl = ccwR(r.map(F.to)), ml = mods.map(m => ({ ...m, a: F.to(m.a), b: F.to(m.b), az: (m.az + F.deg + 360) % 360 }));
  const key = id + pnKey() + JSON.stringify([rl, ml.filter(m => m.blind).map(m => [...m.a, ...m.b].map(v => Math.round(v * 100))), size, gs, so ?? null]);
  let loc = AXIS_MEMO.get(key); if (loc === undefined) { loc = fn(rl, ml, size, gs, so ?? {}); if (AXIS_MEMO.size > 100) AXIS_MEMO.delete(AXIS_MEMO.keys().next().value!); AXIS_MEMO.set(key, loc); }
  if (!loc) return null; const pl = xformPlan(loc, F.back), fm = planMods(pl, mods); for (const a of pl.apts) a.mods = winsIn(a.ring, fm);
  return pl;
}
const onSegm = (p: XY, a: XY, b: XY, off: number): boolean => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L; return t > -0.05 && t < L + 0.05 && Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / L < off; };
/** oʻq boʻylab rejalar uchun oʻlchamlar: yoʻlak, zina, liftlar (qoida boʻyicha), xoll, chok eni, bitta zinaga sof maydon (188 va 190-bandlar) */
function axisOpts(r: XY[], size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts): AxisOpts & { LR: LiftRule | null } {
  const topZ = so.topZ ?? 0, tall = isTall(topZ), LR = chainLifts(r, so), kgs = LR ? LR.kg : [630, 630], jw = gs.seismic >= 7 ? jointWidthMm(topZ + (so.floorH ?? 3)) / 1000 : 0.05;
  return { cw: 1.6, sw: STAIR_W, sl: STAIR_LEN, lifts: kgs.map(kg => kg >= 1000 ? { kg, w: 3.0, d: 2.4 } : { kg, w: LIFT, d: LIFT }), lob: tall ? 2.1 : 1.6, n2: tall, capNet: tall ? 500 : 550, areas: AREA[size].slice(1), mix: so.mix ?? [45, 35, 15, 5], jw, LR };
}
function starIn(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts): RulePlan | null { return starAll(r, mods, size, gs, so, 1)[0] ?? null; }
/** max — nechta reja kerak (taroqda boʻlaklar birga tekshiriladi: birinchisi toʻgʻri kelmasa, keyingisi); eng yaxshisi oldinda */
function starAll(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts, max: number): RulePlan[] {
  const st = starOf(r), topZ = so.topZ ?? 0, tall = isTall(topZ); if (!st || tall && topZ > N2_MAX) return [];
  const o = axisOpts(r, size, gs, so), { jw, LR } = o, bl = mods.filter(m => m.blind);
  const blindBy = (js: [XY, XY][]) => (p: XY): boolean => bl.some(m => onSegm(p, m.a, m.b, 1)) || js.some(([a, b]) => onSegm(p, a, b, 1.1));
  const blinded = (ms: FacadeMod[], js: [XY, XY][]) => ms.map(m => js.some(([a, b]) => onSegm([(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], a, b, jw / 2 + 0.1)) ? { ...m, blind: true } : m);
  const flip = (p: XY): XY => [-p[0], p[1]];
  // ---- burchak seksiyasi: har uzunlik uchun eng yaxshi variant ----
  type Node = { plan: RulePlan; ring: XY[]; tip: [XY, XY] | null; cuts: { k: number; /** null — chok yoʻq: ortiqcha uzunlik qurilmaydi */ ax: [XY, XY] | null; S: number }[]; sc: number; /** bir xil shakl variantlari: toʻliq binoda birinchi benuqsoni yetadi */ set?: number };
  const nodes: Node[] = []; let farOut = 0;     // farOut — binoni chizilgan konturdan tashqariga uzaytirish jarimasi (1 m ga)
  if (st.arms.length > 2) {
    const lim = gs.seismic >= 7 ? lenLimit(gs.system === 'frame' ? 'karkas' : 'monolit', gs.seismic) : null, sig = (k: number) => st.arms.map((_, i) => { const a = st.arms[(k + i) % st.arms.length], g = st.gaps[(k + i) % st.arms.length]; return [a.L, a.hl, a.hr, g.al].map(v => v.toFixed(1)).join('/'); }).join('|');
    const N = st.arms.length, eq = (a: number, b: number) => Math.abs(a - b) < 0.1, at = (k: number) => ({ a: st.arms[(k % N + N) % N], al: st.gaps[(k % N + N) % N].al }), fits = (q: XY[]) => !lim || faceLen(q) <= lim;
    const mirr = (k: number) => st.arms.every((_, i) => { const p = at(k + i), q = at(k - i); return eq(p.a.L, q.a.L) && eq(p.a.hl, q.a.hr) && eq(p.a.hr, q.a.hl) && eq(p.al, at(k - i - 1).al); });
    const arms = st.arms.map((_, k) => k).filter(k => bl.length || st.arms.findIndex((_, i) => sig(i) === sig(k)) === k).map(k => ({ k, both: bl.length > 0 || !mirr(k) }));      // bir xil qanotlardan (qoʻshni devor boʻlmasa) bittasi yetadi
    const pick = (vs: HubPlan[], clean?: Node[]): { node: Node; bad: number } | null => {
      let best: Node | null = null, bad = 0;   // clean — baho boʻyicha tartiblangan variantlardan birinchi uchta benuqsoni (toʻliq binoda qayta tekshiriladi)
      for (const v of vs) {
        const js = v.cuts.filter((c): c is [XY, XY] => !!c); if (LR) v.plan.liftRule = LR; v.plan.secMax = secMaxLen(so);
        const g = finalPlan(v.plan, v.ring, blindBy(js), size, gs, so), n = g.fails.length + g.lift, sc = n * 400 - g.plan.apts.reduce((t, a) => t + a.area, 0) * 0.5 + v.score * 20;
        const node: Node = { plan: v.plan, ring: v.ring, tip: null, sc, cuts: v.cuts.flatMap((c, k) => v.v.S[k] < st.arms[k].L - 0.01 ? [{ k, ax: c, S: v.v.S[k] }] : []) };
        if (!best || sc < best.sc) { best = node; bad = n; }
        if (clean && !n) { clean.push(node); if (clean.length > 2) break; }
      }
      return best && { node: best, bad };
    };
    const T = teeOf(st);
    if (T) {
      // T: tana butunligicha bitta boʻlmaga sigʻsa, ustunning 6 m gacha boʻlagi unga qoʻshiladi (3.1.1); qoldiq seksiyaga yetishi uchun boʻlak 5,4 m gacha
      // qisqaradi; qoldiq seksiya boʻlmasa, ustun 6 m da tugaydi. Aks holda — avvalgi yoʻl: chok ustun tubida, tana zanjir usulida
      const a = st.arms[T.S], foot = a.L - T.t, hs: [number, boolean][] = T.t <= 6.5 ? [[T.t, true]] : [[6, true], ...[6 - jw / 2, ...[0, 1, 2, 3, 4].map(e => T.t - jw - SECMIN_A / (a.hl + a.hr) + e * MOD - 0.005).filter(x => x >= 5.4 && x < 6 - jw / 2 - 0.02)].map((x): [number, boolean] => [x, false])];
      const wall = blindBy([]), shut = T.b.map(x => { const y = T.w / 2; return wall([T.o[0] + T.u[0] * x + T.n[0] * y, T.o[1] + T.u[1] * x + T.n[1] * y]); }) as [boolean, boolean];   // tana uchi berk: qoʻshni bino yoki chok
      hs.forEach(([h, open], set) => {
        if (!fits(starRing(st, st.arms.map((q, k) => k === T.S ? foot + h : q.L)))) return;
        const ok: Node[] = [], b = pick(teeVars(st, T, o, h, open, shut).slice(0, 24), ok); if (b) nodes.push(...(ok.length ? ok : [b.node]).map(n => ({ ...n, set })));
      });
    } else if (isPlus(st)) {
      // plyus: chokkacha boʻlak 6 m gacha; qoldiq seksiyaga (275 m²) yetishi uchun 5,4 m gacha qisqarishi mumkin — bino uchi kamroq uzaytiriladi. Ikki moduldan koʻp
      // uzaytirish kerak boʻlsa, qoldiq alohida seksiya emas: bir oʻqning qanotlari 6 m da tugaydi, ikkinchisi toʻliq uzunlikda (egasi, 23.12 13:01)
      const ends = st.arms.map((a, k) => { const f = Math.max(...[st.gaps[k].K, st.gaps[(k + N - 1) % N].K].map(K => (K[0] - st.O[0]) * a.u[0] + (K[1] - st.O[1]) * a.u[1])), hi = f + 6 - jw / 2; if (a.L - hi - jw + 2 * MOD < SECMIN_A / (a.hl + a.hr)) return []; return [hi, ...[0, 1, 2, 3, 4].map(e => a.L - jw - SECMIN_A / (a.hl + a.hr) + e * MOD - 0.005).filter(x => x >= f + 5.4 && x < hi - 0.02)]; });
      farOut = 40; for (const q of crossVars(st, o, lim, arms, ends)) { const b = pick(q.vars.slice(0, 16)); if (b) nodes.push(b.node); }
    } else for (const vs of hubVars(st, o, fits, arms)) { const b = pick(vs.slice(0, 10)); if (b) nodes.push(b.node); }
  } else for (const mir of [false, true]) {
    const s = mir ? starOf(ccwR(r.map(flip))) : st; if (!s) continue; const gi = s.gaps.findIndex(g => g.al < 180), A = s.arms[gi], B = s.arms[1 - gi], K = s.gaps[gi].K, foot = (a: { u: XY }) => (K[0] - s.O[0]) * a.u[0] + (K[1] - s.O[1]) * a.u[1], fA = foot(A), fB = foot(B);
    const p6 = 6 - jw / 2, SB: [number, boolean] = B.L - fB > 6.5 ? [fB + p6, true] : [B.L, false], SAs: [number, boolean][] = [[A.L, false]]; for (let x = fA + p6; A.L - x - jw >= 9; x += MOD) SAs.push([x, true]);
    for (const SA of SAs) {
      const vs: NodePlan[] = []; for (const dO of [6.7, 7.0, 7.3, 7.7]) for (const we of SA[1] ? [0] : [0, 5.4, 6.0, 6.6]) { const n = veeNode(s, { S: [SA[0], SB[0]], joint: [SA[1], SB[1]], dO, core: tall ? 'xoll' : 'fasad', end: we ? 'otma' : 'ikki', we }, o); if (n) vs.push(n); }
      let best: Node | null = null;
      const list = vs.sort((x, y) => x.score - y.score).slice(0, 6);
      for (const v of list) {
        const f = (p: XY): XY => mir ? flip(p) : p, two = (c: [XY, XY]) => c.map(f) as [XY, XY], js = v.cuts.filter((c): c is [XY, XY] => !!c).map(two), plan = mir ? xformPlan(v.plan, flip, '', true) : v.plan, ring = ccwR(v.ring.map(f));
        if (LR) plan.liftRule = LR; plan.secMax = secMaxLen(so);
        const g = finalPlan(plan, ring, blindBy(js), size, gs, so), sc = (g.fails.length + g.lift) * 400 - g.plan.apts.reduce((t, a) => t + a.area, 0) * 0.5 + v.score * 20;
        // lift yonida yashash xonasi qolsa (ShNQ 2.08.01-24, 230-band) — lift orqasida ombor bilan ham koʻriladi
        if ((g.lift || tall && g.fails.includes('evac')) && !v.v.buf && list.length < 12) { const n = veeNode(s, { ...v.v, buf: true }, o); if (n) list.push(n); }
        const armOf = (k: number) => { const u = f(s.arms[k].u); return st.arms.findIndex(a => a.u[0] * u[0] + a.u[1] * u[1] > 0.999); };
        if (!best || sc < best.sc) best = { plan, ring, tip: v.tip && (mir ? [f(v.tip[1]), f(v.tip[0])] : v.tip), sc, cuts: [gi, 1 - gi].flatMap((k, q) => v.cuts[q] ? [{ k: armOf(k), ax: two(v.cuts[q]!), S: q ? SB[0] : SA[0] }] : []) };
      }
      if (best) nodes.push(best);
    }
  }
  // ---- qolgan boʻlaklar: oʻz seksiyasi; yetmasa uchi uzaytiriladi, boʻlmasa qurilmaydi ----
  const at = (k: number, p: number, q: number): XY => { const a = st.arms[k]; return [st.O[0] + a.u[0] * p + a.n[0] * q, st.O[1] + a.u[1] * p + a.n[1] * q]; }, strip = (k: number, p0: number, p1: number): XY[] => ccwR([at(k, p0, -st.arms[k].hr), at(k, p1, -st.arms[k].hr), at(k, p1, st.arms[k].hl), at(k, p0, st.arms[k].hl)]);
  const memo = new Map<string, { plan: RulePlan; ring: XY[]; ext: number } | null>();
  const restOf = (k: number, S: number, ax: [XY, XY]): { plan: RulePlan; ring: XY[]; ext: number } | null => {
    const id = `${k}|${S.toFixed(3)}`; if (memo.has(id)) return memo.get(id)!; const L = st.arms[k].L, rl = L - S - jw; let got: { plan: RulePlan; ring: XY[]; ext: number } | null = null;
    for (let e = 0; !got && e <= 4 && (e === 0 || e * MOD < rl + MOD); e++) {
      const ring = strip(k, S + jw, L + e * MOD); if (area(ring) < SECMIN_A - 1e-6) continue;
      const ms = blinded(facadeModsFor(ring, mods), [ax]), ok = (p: RulePlan | null) => !!p && p.apts.length >= 4, p1 = chainOnce(ring, ms, size, gs, so, undefined, true), p = ok(p1) ? p1 : chainOnce(ring, ms, size, gs, so);
      if (ok(p)) got = { plan: p!, ring, ext: e * MOD };
    }
    memo.set(id, got); return got;
  };
  const all: { sc: number; m: RulePlan; bad: number }[] = [];
  const outer = st.gaps.findIndex(g => g.al > 180), tee = !!teeOf(st);
  const done = new Set<number>();
  for (const n of nodes) {
    if (n.set != null && done.has(n.set)) continue;
    const ps: RulePlan[] = [n.plan], rings: XY[][] = [n.ring], axs: [XY, XY][] = [], off: XY[][] = [], ends = st.arms.map(a => a.L); let ext = 0, drop = 0;
    for (const c of n.cuts) { const q = c.ax && restOf(c.k, c.S, c.ax); if (q && c.ax) { ps.push(q.plan); rings.push(q.ring); axs.push(c.ax); ext += q.ext; ends[c.k] += q.ext; } else { off.push(strip(c.k, c.S, st.arms[c.k].L)); drop += st.arms[c.k].L - c.S; ends[c.k] = c.S; } }
    const m = ps.length > 1 ? mergePlans(ps, axs, jw, rings) : structuredClone(n.plan);
    if (ext > 0) m.chainExt = Math.round(((m.chainExt ?? 0) + ext) * 10) / 10; if (drop > 0) { m.chainDrop = Math.round(((m.chainDrop ?? 0) + drop) * 10) / 10; m.unbuilt = [...(m.unbuilt ?? []), ...off]; }
    if (ext > 0 || drop > 0 || n.tip) m.extRing = ccwR(starRing(st, ends, n.tip ? new Map([[outer, n.tip]]) : undefined));
    const fm = m.extRing ? facadeModsFor(m.extRing, mods, m.joints ?? []) : mods; finishPlan(m, fm, size); fixLiftAdj(m, fm);
    const f = finalPlan(m, m.extRing ?? r, blindBy([]), size, gs, so), sc = gradePlan(m, r, fm, so, f.lift) + 400 * f.fails.length + farOut * ext; all.push({ sc, m, bad: f.fails.length + f.lift });
    if (max < 2 && n.set != null && !f.fails.length && !f.lift) done.add(n.set);
  }
  // T: chizilgan yechim toza chiqmasa, avvalgi usul ishlaydi (chok ustun tubida)
  all.sort((a, b) => a.sc - b.sc); return all.filter(q => (!tee || !q.bad) && q.sc < all[0].sc + 150).slice(0, max).map(q => q.m);   // ancha yomoni (masalan, ustunni qurmaydigani) — variant emas
}
/**
 * 23.12 (egasi, «Qayerdan?» albomining qogʻoz nusxasi, E6): taroq — chok tana boʻylab tishlar orasida, har boʻlak oʻz T si (tana va tishning 6 m li boʻlagi bitta
 * seksiya); simmetrik taroqda ikkinchi yarmi birinchisining koʻzgusi («ZERKALNO»). Biror boʻlagi yechilmasa — null, avvalgi usul ishlaydi
 */
function combOnce(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts): RulePlan | null { return STAR.on ? axisFrame('k', combIn, r, mods, size, gs, so) : null; }
function combIn(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts): RulePlan | null {
  const K = combOf(r); if (!K) return null; const { jw } = axisOpts(r, size, gs, so), T = K.teeth, P = (x: number, y: number): XY => [K.o[0] + K.u[0] * x + K.n[0] * y, K.o[1] + K.u[1] * x + K.n[1] * y], axis = (x: number): [XY, XY] => [P(x, 0), P(x, K.w)];
  const bl = mods.filter(m => m.blind), eq = (a: number, b: number) => Math.abs(a - b) < 0.05, sym = !bl.length && T.every((t, i) => { const q = T[T.length - 1 - i]; return eq(t.x0, K.L - q.x1) && eq(t.t, q.t); }), flip = (p: XY): XY => { const d = 2 * ((p[0] - K.o[0]) * K.u[0] + (p[1] - K.o[1]) * K.u[1]) - K.L; return [p[0] - K.u[0] * d, p[1] - K.u[1] * d]; };
  const ringOf = (i: number, a: number, b: number): XY[] => { const t = T[i]; return ccwR([P(a, 0), P(b, 0), P(b, K.w), P(t.x1, K.w), P(t.x1, K.w + t.t), P(t.x0, K.w + t.t), P(t.x0, K.w), P(a, K.w)]); };
  const near = (m: FacadeMod, [a, b]: [XY, XY]) => onSegm([(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], a, b, jw / 2 + 0.1);
  const memo = new Map<string, RulePlan[]>(), part = (i: number, a: number, b: number): RulePlan[] => {
    const id = `${i}|${a.toFixed(2)}|${b.toFixed(2)}`; if (memo.has(id)) return memo.get(id)!; let p: RulePlan[] = [];
    if (sym && a + b > K.L + 0.01) p = part(T.length - 1 - i, K.L - b, K.L - a).map(m => { const q = xformPlan(m, flip, '', true); for (const x of q.apts) x.inner = { ...(x.inner ?? {}), mir: true }; return q; });
    else if (Math.min(T[i].x0 - a, b - T[i].x1) > -0.01) { const js = [...(i ? [axis(a - jw / 2)] : []), ...(i < T.length - 1 ? [axis(b + jw / 2)] : [])], ring = ringOf(i, a, b); p = starAll(ring, facadeModsFor(ring, mods).map(m => js.some(q => near(m, q)) ? { ...m, blind: true } : m), size, gs, so, 6); }
    memo.set(id, p); return p;
  };
  // choklar: tishlar oraligʻining oʻrtasi, boʻlmasa modul qadami bilan suriladi
  const mids = T.slice(1).map((t, i) => (T[i].x1 + t.x0) / 2);
  for (const d of sym ? [0] : [0, MOD, -MOD]) {
    const xs = [0, ...mids.map(x => x + d), K.L], se = T.map((_, i) => [xs[i] + (i ? jw / 2 : 0), xs[i + 1] - (i < T.length - 1 ? jw / 2 : 0)]), vs = T.map((_, i) => part(i, se[i][0], se[i][1])); if (vs.some(v => !v.length)) continue;
    // boʻlaklar birlashgach qayta tekshiriladi: birinchi variantlar toʻgʻri kelmasa, keyingilari
    for (let k = 0; k < Math.max(...vs.map(v => v.length)); k++) {
      const m = mergePlans(vs.map(v => v[Math.min(k, v.length - 1)]), xs.slice(1, -1).map(axis), jw, T.map((_, i) => ringOf(i, se[i][0], se[i][1]))), fm = m.extRing ? facadeModsFor(m.extRing, mods, m.joints ?? []) : mods; finishPlan(m, fm, size); fixLiftAdj(m, fm);
      const f = finalPlan(m, m.extRing ?? r, p => bl.some(q => onSegm(p, q.a, q.b, 1)), size, gs, so);
      if (!f.fails.length && !f.lift) return m;
    }
  }
  return null;
}
/**
 * 23.12 (egasi, «Qayerdan?» albomining qogʻoz nusxasi, E3): Z — yonma-yon siljigan ikki korpus. Birinchisi va uning uchidagi 6 m li chiqiq bitta seksiya (3.1.1), chok
 * uning uchida; ikkinchi korpus shu chiqiq bilan bir chiziqqa surilib, seksiyaga yetguncha (275 m²) uzaytiriladi. Yadro chiqiq tagidagi derazasiz joyda, past binoda
 * zina orqa fasadda. Ikki oʻqishdan (qaysi korpus birinchi) yaxshisi olinadi; toza chiqmasa — null, avvalgi usul ishlaydi
 */
function zedOnce(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts): RulePlan | null { return STAR.on ? axisFrame('z', zedIn, r, mods, size, gs, so) : null; }
function zedIn(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts): RulePlan | null {
  const zs = zedOf(r), topZ = so.topZ ?? 0; if (!zs.length || isTall(topZ) && topZ > N2_MAX) return null;
  const o = axisOpts(r, size, gs, so), { jw, LR } = o, bl = mods.filter(m => m.blind), wall = (p: XY): boolean => bl.some(m => onSegm(p, m.a, m.b, 1)), lim = gs.seismic >= 7 ? lenLimit(gs.system === 'frame' ? 'karkas' : 'monolit', gs.seismic) : null;
  let best: { sc: number; m: RulePlan } | null = null;
  for (const z of zs) {
    const h = 6, y0 = z.w + h - z.w2, slid = z.s - y0, P = (x: number, y: number): XY => [z.o[0] + z.u[0] * x + z.n[0] * y, z.o[1] + z.u[1] * x + z.n[1] * y], box = (x0: number, x1: number, a: number, b: number) => ccwR([P(x0, a), P(x1, a), P(x1, b), P(x0, b)]);
    if (slid < 0.05 || y0 < 0 || lim && z.L > lim) continue;                                              // chiqiq 6 m dan oshmaydigan pogʻonali bino — boshqa qoida
    const ws = z.L - z.x, ax: [XY, XY] = [P(z.L + jw / 2, y0), P(z.L + jw / 2, z.w + h)], T: Tee = { o: P(z.x + ws / 2, 0), u: z.u, n: z.n, b: [-z.x - ws / 2, ws / 2], w: z.w, s: [-ws / 2, ws / 2], t: h, L: 0, R: 1, S: 2, shut: { k: 1, y: y0 } };
    // ikkinchi korpus: chokdan keyin, chiqiq bilan bir chiziqda; seksiyaga yetmasa uzaytiriladi
    const b0 = z.L + jw, need = Math.ceil((SECMIN_A / z.w2 - (z.X - b0)) * 10) / 10, onAx = (m: FacadeMod) => onSegm([(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], ax[0], ax[1], jw / 2 + 0.1);
    let two: { plan: RulePlan; ring: XY[]; ext: number } | null = null;
    for (const e of need > 0 ? [need, need + MOD] : [0]) {
      const ring = box(b0, z.X + e, y0, z.w + h), ms = facadeModsFor(ring, mods).map(m => onAx(m) ? { ...m, blind: true } : m), ok = (p: RulePlan | null) => !!p && p.apts.length >= 4, p1 = chainOnce(ring, ms, size, gs, so, undefined, true), p = ok(p1) ? p1 : chainOnce(ring, ms, size, gs, so);
      if (ok(p)) { two = { plan: p!, ring, ext: e }; break; }
    }
    if (!two) continue;
    const one = ccwR([P(0, 0), P(z.L, 0), P(z.L, z.w + h), P(z.x, z.w + h), P(z.x, z.w), P(0, z.w)]), whole = union([one, two.ring, box(z.L - 0.01, b0 + 0.01, y0, z.w + h)]); if (whole.length !== 1) continue;
    let clean = 0;
    for (const v of teeVars(null, T, o, h, true, [wall(P(0, z.w / 2)), true]).slice(0, 24)) {
      if (LR) v.plan.liftRule = LR; v.plan.secMax = secMaxLen(so); const g = finalPlan(v.plan, v.ring, p => wall(p) || onSegm(p, ax[0], ax[1], 1.1), size, gs, so);
      if (g.fails.length || g.lift) continue;
      const m = mergePlans([v.plan, two.plan], [ax], jw, [one, two.ring]); m.extRing = ccwR(whole[0]); m.slid = Math.round(slid * 10) / 10; if (two.ext) m.chainExt = Math.round(((m.chainExt ?? 0) + two.ext) * 10) / 10;
      const fm = facadeModsFor(m.extRing, mods, m.joints ?? []); finishPlan(m, fm, size); fixLiftAdj(m, fm);
      const f = finalPlan(m, m.extRing, wall, size, gs, so), sc = gradePlan(m, r, fm, so, f.lift);
      if (f.fails.length || f.lift) continue; if (!best || sc < best.sc - 0.5) best = { sc, m }; if (++clean > 2) break;
    }
  }
  return best?.m ?? null;
}
/**
 * 23.12 (egasi, «Qayerdan?» albomining qogʻoz nusxasi, K10): yoysimon bino — fasadlarga konsentrik yoʻlak, yadro ichki fasad oʻrtasida, radial devorlar, uchlari
 * oʻtma kvartira. Boʻlma uzunligi (QMQ 2.01.03-19, 3.1-jadval), bitta zinaga maydon (ShNQ 2.08.01-24, 188 va 190) yoki yoʻl masofasi (173–175) oshsa — radial
 * chok bilan teng seksiyalar, eng kam soni olinadi
 */
function stripOnce(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts): RulePlan | null { return STAR.on ? axisFrame('t', stripIn, r, mods, size, gs, so) : null; }
function stripIn(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts): RulePlan | null {
  const S = stripOf(r), topZ = so.topZ ?? 0, tall = isTall(topZ); if (!S || tall && topZ > N2_MAX) return null;
  const o = axisOpts(r, size, gs, so), { jw, LR } = o, bl = mods.filter(m => m.blind), lim = gs.seismic >= 7 ? lenLimit(gs.system === 'frame' ? 'karkas' : 'monolit', gs.seismic) : null;
  const axis = (t: number): [XY, XY] => { const q = stripAt(S, t); return [q.o, q.i]; }, blindBy = (js: [XY, XY][]) => (p: XY): boolean => bl.some(m => onSegm(p, m.a, m.b, 1)) || js.some(([a, b]) => onSegm(p, a, b, 1.1));
  // yoy simmetrik boʻlsa, ikkinchi yarmi birinchisining koʻzgusi
  const f = S.fr, sym = f.every((q, k) => { const p = f[f.length - 1 - k]; return Math.abs(q.t + p.t - S.L) < 0.05 && !!q.v === !!p.v; });
  type Sec = { v: StripVar; sc: number; bad: number }; const memo = new Map<string, Sec | null>();
  const sec = (t0: number, t1: number, j0: boolean, j1: boolean): Sec | null => {
    const id = `${t0.toFixed(2)}|${t1.toFixed(2)}`; if (memo.has(id)) return memo.get(id)!; let best: Sec | null = null; const ring = band(S, t0, t1, 0, S.D);
    if (sym && t0 + t1 > S.L + 0.01) { const m = sec(S.L - t1, S.L - t0, j1, j0); best = m && { ...m, v: { ...m.v, t0, t1, joint: [j0, j1], rev: !m.v.rev } }; }
    else if (area(ring) >= (j0 || j1 ? SECMIN_A : 0) && !(lim && faceLen(ring) > lim)) {
      const js = [...(j0 ? [axis(t0 - jw / 2)] : []), ...(j1 ? [axis(t1 + jw / 2)] : [])];
      for (const q of stripVars(S, t0, t1, [j0, j1], o, 8)) {
        const n = stripNode(S, q.v, o); if (!n) continue; if (LR) n.plan.liftRule = LR; n.plan.secMax = secMaxLen(so);
        const g = finalPlan(n.plan, n.ring, blindBy(js), size, gs, so), bad = g.fails.length + g.lift, sc = bad * 400 - g.plan.apts.reduce((t, a) => t + a.area, 0) * 0.5 + q.score * 20;
        if (!best || sc < best.sc) best = { v: q.v, sc, bad };
      }
    }
    memo.set(id, best); return best;
  };
  let best: { sc: number; m: RulePlan; bad: number } | null = null;
  for (let n = 1; n <= 8 && !(best && !best.bad); n++) {
    const eq = Array.from({ length: n - 1 }, (_, k) => S.L * (k + 1) / n);
    for (const cs of n === 2 ? [eq, [eq[0] - MOD], [eq[0] + MOD]] : [eq]) {
      const xs = [0, ...cs, S.L], ss = xs.slice(1).map((x, k) => sec(xs[k] + (k ? jw / 2 : 0), x - (k < n - 1 ? jw / 2 : 0), k > 0, k < n - 1)); if (ss.some(q => !q)) continue;
      const ns = ss.map(q => stripNode(S, q!.v, o)); if (ns.some(q => !q)) continue;
      for (const q of ns) { if (LR) q!.plan.liftRule = LR; q!.plan.secMax = secMaxLen(so); }
      const m = n > 1 ? mergePlans(ns.map(q => q!.plan), cs.map(axis), jw, ns.map(q => q!.ring)) : ns[0]!.plan; finishPlan(m, mods, size); fixLiftAdj(m, mods);
      const g = finalPlan(m, r, blindBy([]), size, gs, so), bad = g.fails.length + g.lift, sc = gradePlan(m, r, mods, so, g.lift) + 400 * g.fails.length; if (!best || sc < best.sc) best = { sc, m, bad };
    }
  }
  return best && best.m;
}
/** 140 m² dan katta kvartira bormi */
const bigFlat = (p: RulePlan) => p.apts.some(a => a.area > 140);
/**
 * 23.12.2026 (egasi, «Qayerdan?» J7, K6, K9, J2.3): zanjirga ham, oʻq boʻylab rejaga ham tushmaydigan ixcham shakl — kichik villa va minora, pona, trapetsiya, beshburchak,
 * chuqur toʻgʻri toʻrtburchak. Umumiy joylar bitta jism, kvartiralar uning atrofida halqa (ringplan.ts). Bino 8 holatda (toʻrt burilish va koʻzgu) sinaladi
 */
function ringOnce(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs?: GridSys, so?: SecOpts): RulePlan | null { return RING.on ? axisFrame('r', ringIn, r, mods, size, gs, so) : null; }
export const RING = { on: true, /** toʻliq tekshiriladigan nomzodlar */ keep: 160 };
function ringIn(r0: XY[], mods0: FacadeMod[], size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts): RulePlan | null {
  if (!convex(ccwR(r0)) && !shallowStep(r0)) return null; const F = planFrame(r0, [r0]), h = heated(ccwR(r0).map(F.to))?.map(F.back), A = h && area(h) > 300 ? ringSolve(h, facadeModsFor(h, mods0), size, gs, so) : null; if (h && A) { A.m.extRing = h; A.m.balc = diff([r0], [h]).filter(q => area(q) > 0.3); if (!A.bad) return A.m; }
  const B = ringSolve(r0, mods0, size, gs, so); return A && (!B || B.bad >= A.bad) ? A.m : B && B.m;
}
/** Sayoz pogʻonali blok (egasi, J2.1: 36 × 15 m, yarmi 3 m chuqurroq): bitta ichki burchak, pogʻona 4 m gacha, qavat bitta seksiyaga sigʻadi */
function shallowStep(r: XY[]): boolean {
  const q = ccwR(r), n = q.length; if (n !== 6 || area(q) > 650) return false; const e = q.map((p, i): XY => [q[(i + 1) % n][0] - p[0], q[(i + 1) % n][1] - p[1]]), k = e.map((a, i) => a[0] * e[(i + 1) % n][1] - a[1] * e[(i + 1) % n][0]).findIndex(c => c < 0);
  return k >= 0 && Math.min(Math.hypot(...e[k]), Math.hypot(...e[(k + 1) % n])) <= 4;
}
function ringSolve(r: XY[], mods: FacadeMod[], size: 'S' | 'M' | 'L', gs: GridSys, so: SecOpts): { m: RulePlan; bad: number } | null {
  const topZ = so.topZ ?? 0, A = area(r); if (isTall(topZ) && topZ > N2_MAX || A < 110 || A > 1100) return null;
  const o0 = axisOpts(r, size, gs, so), { LR } = o0, bl = mods.filter(m => m.blind), blindAt = (p: XY) => bl.some(m => onSegm(p, m.a, m.b, 1)), all: { p: RingPlan; sc: number; back: (p: XY) => XY; mir: boolean; fam: string }[] = [], seen = new Set<string>();
  // yoʻnalishlar: devorlari eng koʻp parallel yoki tik tushadigan oʻq (ponada — toʻgʻri tomon, qiya fasad emas)
  const dirs: { a: number; w: number }[] = []; r.forEach((p, i) => { const q = r[(i + 1) % r.length], a = ((Math.atan2(q[1] - p[1], q[0] - p[0]) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2), l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = dirs.find(v => { const e = Math.abs(v.a - a); return Math.min(e, Math.PI / 2 - e) < 0.02; }); if (d) d.w += l; else dirs.push({ a, w: l }); });
  const mw = Math.max(...dirs.map(d => d.w)), use = dirs.filter(d => d.w > mw - 0.5).slice(0, 2);
  for (const { a: al } of use) for (let k = 0; k < 8; k++) {
    const an = k % 4 * Math.PI / 2 - al, c = Math.cos(an), q = Math.sin(an), g = k > 3 ? -1 : 1, rot = (p: XY): XY => { const x = p[0] * c - p[1] * q; return [g * x, p[0] * q + p[1] * c]; }, R = r.map(rot), x0 = Math.min(...R.map(p => p[0])), y0 = Math.min(...R.map(p => p[1]));
    const to = (p: XY): XY => { const v = rot(p); return [v[0] - x0, v[1] - y0]; }, back = (p: XY): XY => { const x = g * (p[0] + x0), y = p[1] + y0; return [x * c + y * q, y * c - x * q]; }, P = ccwR(r.map(to)), W = Math.max(...P.map(p => p[0])), H = Math.max(...P.map(p => p[1]));
    const i0 = P.reduce((b, p, i) => p[0] + p[1] * 1e-3 < P[b][0] + P[b][1] * 1e-3 - 1e-3 ? i : b, 0), key = JSON.stringify([...P.slice(i0), ...P.slice(0, i0)].map(p => p.map(v => Math.round(v * 20)))); if (!bl.length && seen.has(key)) continue; seen.add(key);
    const o = { ...o0, shapes: new Map<string, { thin: number; deep: number }>(), ...(bl.length ? { open: (p: XY) => !blindAt(back(p)) } : {}) }, rectP = Math.abs(W * H - A) < 0.02 * A, mir = k > 3;
    const put = (b: Body | null): number | null => { const p = b && ringNode(P, b, o); if (!p) return null; const sc = p.score * 20 - p.plan.apts.reduce((t, a) => t + a.area, 0) * 0.5; all.push({ p, back, mir, sc, fam: `${b!.id}${al.toFixed(2)}${k}n${p.plan.apts.length}` }); return sc; };
    if (rectP && Math.max(W, H) < 21) for (const b of cornerBodies(W, H, o)) put(b);
    const s1 = spines(P, o).map(q => ({ q, sc: put(spineBody(P, o, q)) })).filter((v): v is { q: Spine; sc: number } => v.sc != null).sort((x, y) => x.sc - y.sc); for (const v of s1.slice(0, 2)) for (const q of spineNear(v.q)) put(spineBody(P, o, q));
  }
  all.sort((a, b) => a.sc - b.sc); let best: { sc: number; m: RulePlan; bad: number } | null = null;
  // bir oiladagi deyarli bir xil rejalardan beshtadan ortigʻi tekshirilmaydi: nuqson odatda oilaning hammasida bir xil
  const fams = new Map<string, number>(); let n = 0;
  for (const c of all) {
    if (best && c.sc >= best.sc || n >= RING.keep) break; const f = fams.get(c.fam) ?? 0; if (f >= 8) continue; fams.set(c.fam, f + 1); n++; const m = xformPlan(c.p.plan, c.back, '', c.mir); if (LR) m.liftRule = LR; m.secMax = secMaxLen(so); finishPlan(m, mods, size); fixLiftAdj(m, mods);
    const g = finalPlan(m, r, blindAt, size, gs, so), sc = (g.fails.length + g.lift) * 400 + c.sc; if (!best || sc < best.sc) best = { sc, m, bad: g.fails.length + g.lift };
  }
  return best;
}
/** 12.12: T / Z qismlarga boʻlish (sinov uchun oʻchirish — DECOMP.on = false) */
export const DECOMP = { on: true, /** T dan boshqa shakllar (Z, oʻtkir L) — kesimlar boʻyicha; hozircha oʻchiq: qismlar zanjirga tushmaydi */ generic: false };
function planOnce(r: XY[], mods: FacadeMod[], mix: number[], size: 'S' | 'M' | 'L', court: XY | null, splitAbove?: number, walls: [XY, XY][] = [], gs?: GridSys, torExt = true, so?: SecOpts): RulePlan {
  // 23.12 (egasi, K2 va K4): oʻtkir burchakda zanjir yechim topmaydi yoki uchida ponasimon kvartira qoldiradi — yoʻlak oʻqi boʻyicha reja
  // va uch (Y, T) yoki toʻrt (plyus) qanotli binoda: zanjir markazni choklar bilan kesadi, qorongʻi uchburchaklar qoladi
  const star = starOf(r); if (star?.gaps.some(g => g.al < STAR.acute) || star && star.arms.length > 2 && (star.gaps.every(g => g.al > 95 && g.al < 175) || isPlus(star) || teeOf(star))) {
    const sp = starOnce(r, mods, size, gs, so);
    // T da ichki burchakni oʻragan kvartira 140 m² dan oshsa (45 + 24 m, 9 qavat: 178 m²), zanjir esa nuqsonsiz va bunday kvartirasiz chiqsa — zanjir
    if (sp && teeOf(star) && bigFlat(sp)) { const cp = chainOnce(r, mods, size, gs, so) ?? decompOnce(r, mods, size, gs, so); if (cp && !bigFlat(cp) && !cp.chainDrop && !planChecks(cp, so?.topZ ?? 0, planMods(cp, mods)).some(c => c.ok === false)) return cp; }
    if (sp) return sp;
  }
  if (!star && combOf(r)) { const sp = combOnce(r, mods, size, gs, so); if (sp) return sp; }
  if (!star && zedOf(r).length) { const sp = zedOnce(r, mods, size, gs, so); if (sp) return sp; }
  // 23.12 (egasi, K10): yoysimon binoda (ikki va undan koʻp egilish) — konsentrik yoʻlakli tasma
  if ((stripOf(r)?.fr.filter(f => f.v).length ?? 0) > 1) { const sp = stripOnce(r, mods, size, gs, so); if (sp) return sp; }
  const cp = chainOnce(r, mods, size, gs, so);
  if (shallowStep(r)) { const rp = ringOnce(r, mods, size, gs, so); if (rp && (!cp || cp.sections.length > 1 && gradePlan(rp, r, mods, so) < gradePlan(cp, r, planMods(cp, mods), so))) return rp; }
  // 22.12 (egasi, L7: «bino uchi rejasiz qolmasin», «katta boʻsh qism — alohida seksiya»): zanjir seksiyaga yetadigan (≥ 275 m²) joyni tashlab ketsa (orqasi uzun
  // berk 78 × 16 m blok: 4 kvartira va 885 m² boʻsh joy), qolgan usullar ham sinaladi va bahosi eng yaxshisi olinadi
  if (cp && area(r) - area(cp.extRing ?? r) >= SECMIN_A) {
    const dc = decompOnce(r, mods, size, gs, so), od = planOld(r, mods, mix, size, court, splitAbove, walls, gs, torExt, so);
    let best = cp, bs = gradePlan(cp, r, planMods(cp, mods), so);
    for (const [p, fm] of [[dc, dc?.extRing ? facadeModsFor(dc.extRing, mods, dc.joints ?? []) : mods], [od, mods]] as const) if (p) { const g = gradePlan(p, r, fm, so); if (g < bs) { best = p; bs = g; } }
    return best;
  }
  const dec = cp ?? decompOnce(r, mods, size, gs, so); if (dec) return dec;
  // oddiy burchakda (ichki burchagi 70° dan katta) yoʻlak oʻqi boʻyicha reja eski usuldan yaxshi boʻlsagina olinadi: 21 × 23 m li kalta L da u 2,3 m ni kesib, 46 m² kam kvartira berardi
  const sp = starOnce(r, mods, size, gs, so), rp = sp ? null : ringOnce(r, mods, size, gs, so); if (rp && planChecks(rp, so?.topZ ?? 0, planMods(rp, mods)).every(c => c.ok !== false)) return rp;
  const old = planOld(r, mods, mix, size, court, splitAbove, walls, gs, torExt, so);
  // halqa rejasi hamma tekshiruvdan oʻtmasa (tomonlari teng katta beshburchak) — eski usuldan yaxshi boʻlsagina olinadi
  if (rp) return gradePlan(rp, r, planMods(rp, mods), so) < gradePlan(old, r, mods, so) ? rp : old;
  return sp && gradePlan(sp, r, sp.extRing ? facadeModsFor(sp.extRing, mods, sp.joints ?? []) : mods, so) < gradePlan(old, r, mods, so) ? sp : old;
}
/** reja bahosi (kichik — yaxshi): rejasiz joy, oʻtmagan tekshiruvlar, seksiya soni, lift yonidagi xonalar (la), kvartiralar maydoni.
 *  fm — `apt.mods` ishora qiladigan fasad modullari */
function gradePlan(m: RulePlan, r: XY[], fm: FacadeMod[], so?: SecOpts, la = 0): number {
  const net = m.apts.reduce((t, a) => t + a.area, 0), bad = planChecks(m, so?.topZ ?? 0, fm).filter(c => c.ok === false).length;
  // 22.12 (egasi, L7.40: E ning uchta qanoti rejasiz qolgan, 807 m²): konturdan tashlab ketilgan yuza ham jarima — avval faqat zanjir uchidagi qoldiq sanalardi
  const bare = diff([r], [...m.apts.map(a => a.ring), ...m.mop, ...m.stairs, ...m.lifts, ...m.rooms.map(q => q.ring), ...m.fireWalls, ...(m.balc ?? [])]).reduce((t, q) => t + area(q), 0);
  return (m.chainDrop ?? 0) * 40 + (m.chainExt ?? 0) * 15 + (bare + (m.wingOff ?? 0)) * 1.5 + bad * 150 + m.sections.length * 60 + la * 200 - net * 0.5;
}
/** zanjirga tushmaydigan shakllar uchun eski usul (planCore): kerak boʻlsa toʻgʻrilangan konturda */
function planOld(r: XY[], mods: FacadeMod[], mix: number[], size: 'S' | 'M' | 'L', court: XY | null, splitAbove?: number, walls: [XY, XY][] = [], gs?: GridSys, torExt = true, so?: SecOpts): RulePlan {
  // ozgina qiyshiq devorlar: reja ichki toʻgʻri burchakli shaklda quriladi, devor yonidagi ponasimon qoldiq — kvartiraga (lodjiya)
  const R = rectify(r), p0 = planCore(r, mods, mix, size, court, splitAbove, false, walls, gs, torExt, so);
  if (slimApts(p0, r, mods)) finishPlan(p0, mods, size);
  if (!R) return p0;
  const pl = planCore(R, facadeModsFor(R, mods), mix, size, court, splitAbove, false, walls, gs, torExt, so);
  // toʻgʻrilangan shakl asl konturdan chiqqan joylari kesiladi
  const clip = (qs: XY[][]) => qs.flatMap(q => inter([q], [r]));
  pl.apts = pl.apts.flatMap(a => { const ps = inter([a.ring], [r]).sort((x, y) => area(y) - area(x)); return ps[0] && area(ps[0]) > 2 ? [{ ...a, ring: ps[0] }] : []; });
  const clipK = (qs: XY[][]) => qs.flatMap(q => interK([q], [r]));   // 07.12: MOP teshikli boʻlsa ham tushib qolmasin
  pl.mop = clipK(pl.mop); pl.stairs = clip(pl.stairs); pl.lifts = clip(pl.lifts); pl.rest = clip(pl.rest); pl.fireWalls = clip(pl.fireWalls);
  pl.rooms = pl.rooms.flatMap(q => inter([q.ring], [r]).slice(0, 1).map(z => ({ ...q, ring: z })));
  pl.sections = pl.sections.map(sc => ({ ...sc, mop: clipK(sc.mop), stairs: clip(sc.stairs), lifts: clip(sc.lifts), ...(sc.entry ? { entry: clip(sc.entry) } : {}), ...(sc.tambur ? { tambur: clip(sc.tambur) } : {}), ...(sc.glaze ? { glaze: clip(sc.glaze) } : {}) }));
  // ponasimon qoldiq fasad boʻylab kvartiralar chegarasida boʻlinadi: har kvartira oʻz fasadi oldidagi boʻlagini oladi
  const th = axisAngle(R), c = Math.cos(th), s = Math.sin(th), toL = (p: XY): XY => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c], toG = (p: XY): XY => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  const bb = (q: XY[]) => { const l = q.map(toL); return [Math.min(...l.map(p => p[0])), Math.min(...l.map(p => p[1])), Math.max(...l.map(p => p[0])), Math.max(...l.map(p => p[1]))]; };
  const give = (i: number, wq: XY[]) => { const u = union([pl.apts[i].ring, wq]); if (u.length !== 1) return false; pl.apts[i].ring = u[0]; (pl.apts[i].loggia ??= []).push(wq); return true; };
  for (const wq of diff([r], [R], 'none').filter(q => area(q) > 0.3)) {
    const [wx0, wy0, wx1, wy1] = bb(wq), horiz = wx1 - wx0 >= wy1 - wy0;
    let left: XY[][] = [wq];
    pl.apts.forEach((a, i) => {
      const [ax0, ay0, ax1, ay1] = bb(a.ring);
      const strip = (horiz ? [[ax0, wy0 - 1], [ax1, wy0 - 1], [ax1, wy1 + 1], [ax0, wy1 + 1]] : [[wx0 - 1, ay0], [wx1 + 1, ay0], [wx1 + 1, ay1], [wx0 - 1, ay1]]).map(p => toG(p as XY));
      const got: XY[][] = [];
      for (const pc of inter(left, [strip])) if (area(pc) > 0.05 && sharedEdge(a.ring, pc).len > 0.3 && give(i, pc)) got.push(pc);
      if (got.length) left = diff(left, got, 'none');
    });
    for (const pc of left) { if (area(pc) < 0.3) continue; let best = -1, bl = 0.5; pl.apts.forEach((a, i) => { const l = sharedEdge(a.ring, pc).len; if (l > bl) { bl = l; best = i; } }); if (best < 0 || !give(best, pc)) pl.rest.push(pc); }
  }
  slimApts(pl, r, mods);
  finishPlan(pl, mods, size);
  // toʻgʻrilangan reja faqat asl rejadan yaxshi boʻlsa: kvartiralar ulushi, qorongʻi (deraza fasadi yetmaydigan) va notekis kvartiralar uchun jarima
  return planScore(pl, r, mods) > planScore(p0, r, mods) ? pl : p0;
}
/**
 * 1.11 (egasi: «bunday kolbasalar aslida xato»): kvartiraga yopishib qolgan ingichka tasma (eni < 1,1 m, uzunligi ≥ 2 m) —
 * odatda boʻlish chizigʻi seksiya ichki burchagidan bir necha sm siljiganda qoladi. Tasma morfologik ochilish
 * (kvadrat, R = 0,55 m) bilan topiladi va u bilan eng uzun umumiy devorga ega qoʻshni kvartiraga beriladi (qoʻshni
 * kvartira boʻyi boʻlagi); qoʻshni boʻlmasa joyida qoladi. Lodjiya (ponasimon fasad qoldigʻi) tegilmaydi.
 * Qaytaradi: oʻzgardimi.
 */
export function slimApts(pl: RulePlan, r: XY[], mods: FacadeMod[] = []): boolean {
  const th = axisAngle(r), c = Math.cos(th), sn = Math.sin(th), toL = (p: XY): XY => [p[0] * c + p[1] * sn, -p[0] * sn + p[1] * c], toG = (p: XY): XY => [p[0] * c - p[1] * sn, p[0] * sn + p[1] * c];
  const R = 0.55, sh: XY[] = [[R, R], [R, -R], [-R, R], [-R, -R], [R, 0], [-R, 0], [0, R], [0, -R]];
  const mv = (q: XY[], d: XY): XY[] => q.map(p => [p[0] + d[0], p[1] + d[1]]);
  const bbL = (q: XY[]) => { const l = q.map(toL); return [Math.min(...l.map(p => p[0])), Math.min(...l.map(p => p[1])), Math.max(...l.map(p => p[0])), Math.max(...l.map(p => p[1]))]; };
  let changed = false;
  for (let i = 0; i < pl.apts.length; i++) {
    const P = pl.apts[i].ring.map(toL);
    let E: XY[][] = [P]; for (const d of sh) { E = inter(E, [mv(P, [-d[0], -d[1]])]); if (!E.length) break; }
    if (!E.length) continue;
    const O = inter(union(E.flatMap(e => [e, ...sh.map(d => mv(e, d))])), [P]);
    // tasmalar uchun alohida ayirma: umumiy «pieces» ingichka boʻlaklarni (maydon/perimetr < 0,12) tashlab yuboradi
    let raw: XY[][] = []; try { raw = polygonClipping.difference(MP([P]), ...MP(O.length ? O : [P])).filter(pp => pp.length === 1).map(pp => dedupe(openR(pp[0]))).filter(q => q.length >= 3); } catch { raw = []; }
    const thin = raw.filter(q => {
      const [x0, y0, x1, y1] = [Math.min(...q.map(p => p[0])), Math.min(...q.map(p => p[1])), Math.max(...q.map(p => p[0])), Math.max(...q.map(p => p[1]))];
      const L = Math.max(x1 - x0, y1 - y0), S = Math.min(x1 - x0, y1 - y0);
      return L >= 2 && S <= 1.1 && area(q) >= 0.3 && area(q) / (L * S) > 0.7;
    }).map(q => q.map(toG));
    for (const pc of thin) {
      if ((pl.apts[i].loggia ?? []).some(lg => inter([lg], [pc]).reduce((t, z) => t + area(z), 0) > 0.3 * area(pc))) continue;
      let best = -1, bl = 0.5; pl.apts.forEach((a, j) => { if (j === i) return; const l = sharedEdge(a.ring, pc).len; if (l > bl) { bl = l; best = j; } });
      if (best < 0) {
        // qoʻshnisi yoʻq tasma kvartirani ikki boʻlakka ulab turgan boʻlsa (yadroni aylanib oʻtgan «taqa») — tasma kesiladi:
        // katta boʻlak shu kvartira, qolganlari — derazali va ≥ 20 m² boʻlsa yangi kvartira, aks holda qoʻshniga yoki qoldiqqa
        let parts: XY[][] = []; try { parts = polygonClipping.difference(MP([pl.apts[i].ring]), MP([pc])).map(pp => dedupe(openR(pp[0]))).filter(q => q.length >= 3 && area(q) > 0.3).sort((a, b) => area(b) - area(a)); } catch { parts = []; }
        if (parts.length < 2) continue;
        pl.apts[i].ring = parts[0]; pl.rest.push(pc); changed = true;
        for (const q of parts.slice(1)) {
          if (area(q) >= 20 && winsIn(q, mods).length) { pl.apts.push({ ...structuredClone(pl.apts[i]), ring: q, inner: undefined, loggia: undefined }); continue; }
          let nb = -1, nl = 0.5; pl.apts.forEach((a, j) => { const l = sharedEdge(a.ring, q).len; if (l > nl) { nl = l; nb = j; } });
          const u = nb >= 0 ? union([pl.apts[nb].ring, q]) : [];
          if (u.length === 1) pl.apts[nb].ring = u[0]; else pl.rest.push(q);
        }
        continue;
      }
      // qoʻshni kvartiraning tasma yoʻnalishidagi boʻyi boʻylab kesiladi — qoʻshni toʻgʻri burchakli qoladi
      const [px0, py0, px1, py1] = bbL(pc), [ax0, ay0, ax1, ay1] = bbL(pl.apts[best].ring), horiz = px1 - px0 >= py1 - py0;
      const band = (horiz ? [[ax0, py0 - 1], [ax1, py0 - 1], [ax1, py1 + 1], [ax0, py1 + 1]] : [[px0 - 1, ay0], [px1 + 1, ay0], [px1 + 1, ay1], [px0 - 1, ay1]]).map(p => toG(p as XY));
      const give = inter([pc], [band]).filter(z => area(z) > 0.3);
      if (!give.length) continue;
      const u = union([pl.apts[best].ring, ...give]), rest = diff([pl.apts[i].ring], give, 'none').sort((a, b) => area(b) - area(a));
      if (u.length !== 1 || !rest.length) continue;
      pl.apts[best].ring = u[0]; pl.apts[i].ring = rest[0]; changed = true;
    }
  }
  return changed;
}
function planScore(pl: RulePlan, r: XY[], mods: FacadeMod[]): number {
  const A = area(r) || 1;
  let s = pl.apts.reduce((t, a) => t + a.area, 0) / A;
  for (const a of pl.apts) {
    const f = winCredit(a.ring, mods);
    if (!f || a.area / f > MAX_DEPTH) s -= 0.08;
    const o = obb2(a.ring); if (o.L / Math.max(0.1, o.S) > 3.2 || a.area / (o.L * o.S) < 0.7 && !a.loggia?.length) s -= 0.01;
  }
  return s;
}

/** Bosh yoʻnalish (radian, 90° gacha): uzunlik bilan tortilgan qirralar burchaklari modasi */
function axisAngle(r: XY[]): number {
  const es = r.map((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { l, a: ((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI) % 90 + 90) % 90 }; }).filter(e => e.l > 0.5);
  const dist = (x: number, y: number) => { const d = Math.abs(x - y) % 90; return Math.min(d, 90 - d); };
  let best = 0, bs = -1;
  for (const c of es) { const sc = es.reduce((t, e) => t + (dist(e.a, c.a) < 1.5 ? e.l : 0), 0); if (sc > bs) { bs = sc; best = c.a; } }
  return best * Math.PI / 180;
}
/**
 * Ozgina (≤ 12°) qiyshiq qirralarni bosh oʻqlarga toʻgʻrilaydi: har qirra uchlari oʻrtasidan oʻtuvchi oʻqqa parallel chiziq boʻladi
 * (qanot chuqurligi saqlanadi). Hammasi toʻgʻri boʻlsa, qirra farqi > maxOff boʻlsa yoki maydon > 10 % oʻzgarsa — null.
 */
export function rectify(r0: XY[], maxDeg = 12, maxOff = 3.0): XY[] | null {
  const r = signedArea(r0) < 0 ? [...r0].reverse() : r0, th = axisAngle(r), c = Math.cos(th), s = Math.sin(th);
  const toL = (p: XY): XY => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c], toG = (p: XY): XY => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  const q = r.map(toL), n = q.length;
  type Ln = { k: 'h' | 'v'; c: number } | { k: 'g'; p: XY; d: XY };
  let skew = false, bigSkew = false;
  const lines: Ln[] = q.map((a, i) => {
    const b = q[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], ang = Math.atan2(dy, dx) * 180 / Math.PI;
    const k90 = Math.round(ang / 90), dev = Math.abs(ang - k90 * 90);
    if (dev > maxDeg) return { k: 'g', p: a, d: [dx, dy] };
    // ponasimon qoldiq qalinligi (qirra uchlari orasidagi koʻndalang farq) > maxOff — toʻgʻrilanmaydi: lodjiya emas, xona boʻlib qoladi
    const off = k90 % 2 === 0 ? Math.abs(dy) : Math.abs(dx);
    if (off > maxOff) { if (Math.hypot(dx, dy) > 6) bigSkew = true; return { k: 'g', p: a, d: [dx, dy] }; }
    if (dev > 0.2) skew = true;
    const dir = ((k90 % 4) + 4) % 4;   // 0 — sharq, 1 — shimol, 2 — gʻarb, 3 — janub; ichkari — chap tomonda
    // oʻrta chiziq: qanot chuqurligi saqlanadi (ichki chiziq tor qanotni yanada toraytirardi), farq ikki tomonga ± yarim
    return dir % 2 === 0 ? { k: 'h', c: (a[1] + b[1]) / 2 } : { k: 'v', c: (a[0] + b[0]) / 2 };
  });
  if (!skew || bigSkew) return null;
  const asG = (L: Ln): { p: XY; d: XY } => L.k === 'g' ? { p: L.p, d: L.d } : L.k === 'h' ? { p: [0, L.c], d: [1, 0] } : { p: [L.c, 0], d: [0, 1] };
  const out: XY[] = [];
  for (let i = 0; i < n; i++) {
    const A = lines[(i - 1 + n) % n], B = lines[i], sv = q[i];
    if (A.k !== 'g' && A.k === B.k) {
      if (Math.abs(A.c - B.c) < 0.05) continue;
      if (A.k === 'h') out.push([sv[0], A.c], [sv[0], B.c]); else out.push([A.c, sv[1]], [B.c, sv[1]]);
      continue;
    }
    const a = asG(A), b = asG(B), den = a.d[0] * b.d[1] - a.d[1] * b.d[0];
    if (Math.abs(den) < 1e-9) { out.push(sv); continue; }
    const t = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / den;
    out.push([a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t]);
  }
  if (out.length < 3) return null;
  const R = union([out.map(toG)]).sort((x, y) => area(y) - area(x))[0];
  if (!R || Math.abs(area(R) - area(r)) > 0.1 * area(r)) return null;
  return R;
}
/** Toʻgʻrilangan shakl fasadi modullari: kenglik ~3,3 m; berk devor — asl rejadagi eng yaqin modulga qarab */
/** cuts — 12.12 kech: birlashgan rejadagi choklar; fasad qirrasi chok chizigʻida boʻlinadi (har qism oʻz modullari bilan — T poyasi uzaysa
 *  ham chiqiq yon fasadidagi derazalar oʻzgarmaydi) */
/** 12.12: rejaning fasad modullari — zanjir bino uchini kesgan / uzaytirgan boʻlsa (extRing), `apt.mods` shu roʻyxatga ishora qiladi */
export function planMods(pl: RulePlan, mods: FacadeMod[]): FacadeMod[] { return pl.extRing ? facadeModsFor(pl.extRing, mods) : mods; }
function facadeModsFor(R0: XY[], mods: FacadeMod[], cuts: [XY, XY][] = []): FacadeMod[] {
  const out: FacadeMod[] = [], mid = (m: FacadeMod): XY => [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2];
  let R = R0;
  if (cuts.length) {
    R = [];
    for (let i = 0; i < R0.length; i++) {
      const a = R0[i], b = R0[(i + 1) % R0.length], dx = b[0] - a[0], dy = b[1] - a[1]; R.push(a);
      const ts: number[] = [];
      for (const [p, q] of cuts) {
        const ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
        const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / den, sC = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / den, L = Math.hypot(ex, ey);
        if (t > 0.02 && t < 0.98 && sC > -0.6 / L && sC < 1 + 0.6 / L) ts.push(t);
      }
      for (const t of ts.sort((x, y) => x - y)) R.push([a[0] + dx * t, a[1] + dy * t]);
    }
  }
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    const cnt = Math.floor(l / MOD + 0.2); if (cnt < 1) continue;
    const nx = dy / l, ny = -dx / l, w = l / cnt, az = ((Math.atan2(nx, ny) * 180 / Math.PI) + 360) % 360;
    for (let k = 0; k < cnt; k++) {
      const ma: XY = [a[0] + dx * k / cnt, a[1] + dy * k / cnt], mb: XY = [a[0] + dx * (k + 1) / cnt, a[1] + dy * (k + 1) / cnt], c: XY = [(ma[0] + mb[0]) / 2, (ma[1] + mb[1]) / 2];
      let nb: FacadeMod | null = null, nd = 3;
      for (const m of mods) { const p = mid(m), d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < nd) { nd = d; nb = m; } }
      out.push({ a: ma, b: mb, az, blind: (nb ? nb.blind : false) || w < 2.4 });
    }
  }
  return out;
}

/** «+» shakl: 12 uch, 4 ta ichki (reflex) burchak, ularning toʻrtburchagi (markaz) bino ichida va ikkala oʻq boʻylab qanotlar bor */
function isCross(r: XY[]): boolean {
  if (r.length !== 12) return false;
  const n = r.length, sgn = signedArea(r) > 0 ? 1 : -1, refl: XY[] = [];
  for (let i = 0; i < n; i++) { const a = r[(i - 1 + n) % n], b = r[i], c = r[(i + 1) % n], cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (cr * sgn < -1e-6) refl.push(b); }
  if (refl.length !== 4) return false;
  const cx = refl.reduce((t, p) => t + p[0], 0) / 4, cy = refl.reduce((t, p) => t + p[1], 0) / 4;
  if (!pointIn([cx, cy], r)) return false;
  const d = refl.map(p => Math.hypot(p[0] - cx, p[1] - cy)), dm = Math.max(...d), dn = Math.min(...d);
  return dn > 3 && dm / dn < 1.6;   // markaz kvadratga yaqin
}
/** 08.11: koʻpburchakning barcha burchaklari 90° / 270° (± 2°) — toʻgʻri burchakli bino (qiyshiq L da burchak zinasi chorakda qoladi) */
// (ringOrtho — butun kontur 90° tekshiruvi; 07.12 dan burchak yadrosida faqat shu burchak tekshiriladi)
function planCore(r: XY[], mods: FacadeMod[], mix: number[], size: 'S' | 'M' | 'L' = 'M', court: XY | null = null, splitAbove?: number, strictT = false, walls: [XY, XY][] = [], gs?: GridSys, torExt = true, so?: SecOpts): RulePlan {
  const W = CORR_W, SEC_MAX = secMaxLen(so), SL = stairLen(so?.floorH ?? 3.3);
  // 06.12: liftlar soni va sigʻimi qavatdan (ShNQ 2.08.01-24, 222, 224, 228-bandlar, 6-ilova); koʻrsatkich berilmagan (eski sinovlar) —
  // sukut 2 ta 630 kg (egasi 06.12; avvalgi xulq: joy boʻlsa 2)
  const LR: LiftRule = so?.floors != null && so.topZ != null
    ? liftRule({ floors: so.floors, topZ: so.topZ, floorArea: area(r) * 0.85, pref: so.lifts, floorH: so.floorH, popPerFloor: so.popPerFloor })
    : { n: 2, kg: [630, 630], fire: false, min: 1, calc: false, areaCap: null, src: 'qavat soni berilmagan — sukut 2 lift (630 kg)' };
  const LDs = LR.kg.map(k => liftDim(k).d);   // har liftning chuqurligi (eshikka perpendikulyar, 9-jadval)
  const target = (k: number) => AREA[size][Math.max(1, Math.min(4, k))];
  // 06.12 (2-PR, q-xona): k xonali kvartira uchun oraliqlar soni — maydon 1-jadval minimumidan (34-band) kam boʻlmasin (brutto = minimum / 0,85)
  const bays = (k: number, perBay: number) => Math.max(1, Math.ceil(MIN_AREA[Math.max(1, Math.min(6, k))] / NET_OF_GROSS / Math.max(1, perBay) - 1e-6));
  // tasma (m oraliq) kvartiralarga: miksdan k, oraliqlar soni — andoza (AREA) va 1-jadval minimumi boʻyicha; oxirida oraliq yetmasa —
  // qolganiga sigʻadigan eng katta k (1-jadval), 1 oraliq qolsa — avvalgisiga qoʻshiladi (chaqiruvchi)
  const pickBays = (perBay: number, m: number): { k: number; n: number }[] => {
    const pk: { k: number; n: number }[] = []; let used = 0;
    while (used < m) {
      const rem = m - used; let k = wantK(), nk = Math.max(1, Math.round(target(k) / perBay), bays(k, perBay));
      if (nk > rem) { let kk = Math.min(4, k); while (kk > 1 && bays(kk, perBay) > rem) kk--; if (kk !== k) { wantK.take(kk); k = kk; } nk = Math.min(rem, Math.max(1, Math.round(target(k) / perBay), bays(k, perBay))); }
      pk.push({ k, n: nk }); used += nk;
    }
    return pk;
  };
  const wantK = mixPicker(mix);
  // 1) qanotlar (toʻgʻri toʻrtburchaklar)
  const wingsR: XY[][] = [];
  const rec = (q: XY[], d: number) => { const o = obb2(q); if (area(q) / (o.L * o.S) >= 0.9 || d > 3) { wingsR.push(q); return; } const sp = splitAtReflex(q); if (!sp || sp.some(x => area(x) < 60 || obb2(x).S < 4)) { wingsR.push(q); return; }   /* mayda qanot (< 60 m² yoki eni < 4 m) — alohida seksiya emas, butun shakl bitta qanot */ sp.forEach(x => rec(x, d + 1)); };
  rec(r, 0);
  // 13-band: minora (deyarli kvadrat, bitta qanot) — markaziy yadro atrofida «parrak» (pinwheel) tartibi
  if (wingsR.length === 1) { const o = obb2(r); if (o.S >= 16 && o.L / o.S <= 1.4 && area(r) / (o.L * o.S) >= 0.85) return towerPlan(r, mods, mix, size); }
  // «+» shakl (30.10): toʻrtta ichki burchak, markazda kvadrat — minora rejasi: yadro markazda, kvartiralar qanotlarda (uch tomonlama derazali)
  if (isCross(r)) { const o = obb2(r); if (o.S >= 24 && o.L / o.S <= 1.3) return towerPlan(r, mods, mix, size); }
  const rc = acen(r);
  const blindNear = (p: XY) => mods.some(m => m.blind && Math.hypot((m.a[0] + m.b[0]) / 2 - p[0], (m.a[1] + m.b[1]) / 2 - p[1]) < 2.5);
  const wings: Wing[] = wingsR.map((q, qi) => {
    const o = obb2(q); let U = o.U;
    // boshqa qanotga UZUN tomoni bilan tegib turgan qisqa «qoʻl» — oʻqi tutashuvga perpendikulyar
    if (wingsR.length > 1) { const others = wingsR.filter((_, j) => j !== qi); for (const ob of others) { const d = edgeDir(q, ob); if (!d) continue; const sl = sharedEdge(q, ob).len; if (sl >= o.L * 0.8 && Math.abs(d[0] * U[0] + d[1] * U[1]) > 0.7) U = [-d[1], d[0]]; } }
    // kvadratga yaqin boʻlak (15 × 15 qanot boʻlagi) va bitta tomoni berk (antiseysmik chok): oʻq chokka perpendikulyar — koridor chokdan qarshi fasadga,
    // xoll koʻcha va hovli fasadlariga (ikki yon) chiqadi; yadro chok devori boʻyida (1b, egasi 30.10)
    if (wingsR.length === 1 && o.L / o.S < 1.25) {
      const bl = mods.filter(m => m.blind), dirs: XY[] = [];
      for (const m of bl) { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy) || 1; if (!dirs.some(d => Math.abs(d[0] * dx + d[1] * dy) / l > 0.9)) dirs.push([dx / l, dy / l]); }
      if (dirs.length === 1) U = [-dirs[0][1], dirs[0][0]];
    }
    const V: XY = [-U[1], U[0]];
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of q) { const u = p[0] * U[0] + p[1] * U[1], v = p[0] * V[0] + p[1] * V[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const P = (u: number, v: number): XY => [U[0] * u + V[0] * v, U[1] * u + V[1] * v], vm = (v0 + v1) / 2;
    const sd = (p: XY | null) => { if (!p) return 0; const d = p[0] * V[0] + p[1] * V[1] - vm; return Math.abs(d) > 1 ? Math.sign(d) : 0; };
    const score = (v: number, out: number) => { let s = 0; for (const t of [0.25, 0.5, 0.75]) if (blindNear(P(u0 + (u1 - u0) * t, v))) s += 3; const az = ((Math.atan2(V[0] * out, V[1] * out) * 180 / Math.PI) + 360) % 360; if (az >= 300 || az <= 60) s += 1; return s; };
    const court1 = (sd(court) || (wingsR.length > 1 ? sd(rc) : 0) || (score(v1, 1) >= score(v0, -1) ? 1 : -1)) as 1 | -1;
    const L = u1 - u0;
    return { ring: q, U, V, u0, u1, v0, v1, S: v1 - v0, L, double: v1 - v0 >= 11.5 /* 12 m qanot — ikki tomonlama koridor, kvartira chuqurligi 5,2 m (30.10; bir tomonlama boʻlsa 10,4 m — qorongʻi) */, court: court1, mw: L / Math.max(1, Math.floor(L / MOD + 0.2)) };
  });
  const P = (w: Wing, u: number, v: number): XY => [w.U[0] * u + w.V[0] * v, w.U[1] * u + w.V[1] * v];
  const uOf = (w: Wing, p: XY) => p[0] * w.U[0] + p[1] * w.U[1], vOf = (w: Wing, p: XY) => p[0] * w.V[0] + p[1] * w.V[1];
  const box = (w: Wing, ua: number, ub: number, va: number, vb: number): XY[] => { const a = Math.min(ua, ub), b = Math.max(ua, ub), c = Math.min(va, vb), d = Math.max(va, vb); return [P(w, a, c), P(w, b, c), P(w, b, d), P(w, a, d)]; };
  const axisV = (w: Wing) => w.double ? (w.v0 + w.v1) / 2 : (w.court > 0 ? w.v1 - W / 2 : w.v0 + W / 2);
  const grid = (w: Wing, u: number) => w.u0 + Math.round((u - w.u0) / w.mw) * w.mw;

  // 2) tutashuvlar: L (burchak), T (tana), devor (davomi)
  const Ls: LJoint[] = [], tWalls: { w: number; u: number }[] = [], endKind: EndKind[][] = wings.map(() => ['free', 'free']);
  for (let i = 0; i < wings.length; i++) for (let j = i + 1; j < wings.length; j++) {
    const s = sharedEdge(wings[i].ring, wings[j].ring); if (s.len < 2) continue;
    const d = edgeDir(wings[i].ring, wings[j].ring); if (!d) continue;
    const pi = Math.abs(d[0] * wings[i].U[0] + d[1] * wings[i].U[1]) > 0.7, pj = Math.abs(d[0] * wings[j].U[0] + d[1] * wings[j].U[1]) > 0.7;
    if (pi === pj) {   // bir chiziqda davom — seksiya devori
      for (const k of [i, j]) { const w = wings[k], u = uOf(w, s.mid); if (u - w.u0 < 1) endKind[k][0] = 'wall'; else if (w.u1 - u < 1) endKind[k][1] = 'wall'; else tWalls.push({ w: k, u }); }
      continue;
    }
    const A = pi ? i : j, B = pi ? j : i, wa = wings[A], wb = wings[B];
    let bu0 = Infinity, bu1 = -Infinity; for (const p of wb.ring) { const u = uOf(wa, p); bu0 = Math.min(bu0, u); bu1 = Math.max(bu1, u); }
    const uX = uOf(wa, P(wb, (wb.u0 + wb.u1) / 2, axisV(wb))), uAx = uOf(wb, P(wa, (wa.u0 + wa.u1) / 2, axisV(wa)));
    const um = uOf(wb, s.mid), baseB: 0 | 1 = Math.abs(um - wb.u0) < Math.abs(um - wb.u1) ? 0 : 1;
    const sB = (vOf(wa, cen(wb.ring)) > (wa.v0 + wa.v1) / 2 ? 1 : -1) as 1 | -1;
    // 1.11 (egasi: «bitta kichik seksiyada ikkita podyezd»): qiyshiq burchakda qoʻl qanot uchidan 2–5 m ichkarida boshlanadi —
    // bu T emas (narigi tomonda kvartira tasmasi uchun joy yoʻq), L burchak: yaqin uchiga
    const m0 = bu0 - wa.u0, m1 = wa.u1 - bu1;
    if (m0 < 1.5 || m1 < 1.5 || (!strictT && Math.min(m0, m1) < 6)) {
      const endA: 0 | 1 = m0 <= m1 ? 0 : 1;
      Ls.push({ A, B, endA, baseB, uX, uAx, bu0, bu1, sB }); endKind[A][endA] = 'corner'; endKind[B][baseB] = 'base';
    } else { tWalls.push({ w: A, u: uX }); endKind[B][baseB] = 'wall'; }
  }

  // 05.11: antiseysmik choklar (core/axes) — qanotga koʻndalang chiziq seksiya devori boʻladi (chok xonadan oʻtmaydi — 3.1.4)
  for (const [wa0, wb0] of walls) {
    const m: XY = [(wa0[0] + wb0[0]) / 2, (wa0[1] + wb0[1]) / 2], d: XY = [wb0[0] - wa0[0], wb0[1] - wa0[1]], dl = Math.hypot(d[0], d[1]) || 1;
    wings.forEach((w, k) => { if (!pointIn(m, w.ring) && !w.ring.some(p => Math.hypot(p[0] - m[0], p[1] - m[1]) < 0.5)) return; if (Math.abs((d[0] * w.U[0] + d[1] * w.U[1]) / dl) > 0.3) return; const u = uOf(w, m); if (u - w.u0 > 1 && w.u1 - u > 1 && !tWalls.some(t => t.w === k && Math.abs(t.u - u) < 1)) tWalls.push({ w: k, u }); });
  }
  // 3) seksiyalar: burchak seksiyalari (L), qolgan uzunlik — ≤ 36 m boʻlaklar
  const corners: LJoint[] = [], claims: { w: number; a: number; b: number; sec: number }[] = [];
  let nSec = 0;
  for (const J of Ls) {
    const sec = nSec++, wa = wings[J.A], wb = wings[J.B]; corners[sec] = J;
    // 07.12 (egasi, 09-misol 16 qavat: «qoʻlni qisqartir»): 28 m dan baland binoda eng uzoq kvartira eshigidan zinagacha ≤ 12 m (ShNQ 2.08.01-24,
    // 175-band) — burchak seksiyasi qoʻli burchakdan ≤ 9 m (qolgan qism — alohida seksiya, oʻz yadrosi bilan); pastroq binoda avvalgidek (< 21 m — butun qoʻl)
    const tall = isTall(so?.topZ ?? 0), remA = J.endA === 0 ? wa.u1 - J.bu1 : J.bu0 - wa.u0, eA = remA < (tall ? 10.5 : 21) ? remA : 9;
    claims.push(J.endA === 0 ? { w: J.A, a: wa.u0, b: Math.min(wa.u1, grid(wa, J.bu1 + eA)), sec } : { w: J.A, a: Math.max(wa.u0, grid(wa, J.bu0 - eA)), b: wa.u1, sec });
    const eB = wb.L < (tall ? 10.5 : 21) ? wb.L : 9;
    claims.push(J.baseB === 0 ? { w: J.B, a: wb.u0, b: Math.min(wb.u1, grid(wb, wb.u0 + eB)), sec } : { w: J.B, a: Math.max(wb.u0, grid(wb, wb.u1 - eB)), b: wb.u1, sec });
  }
  // 07.12 (egasi: «seksiya chegarasi chokdan oʻtadi»; QMQ 2.01.03-19, 3.1.1 — burchak boʻlmasi L, qoʻli ≤ 6 m): burchak seksiyasining qoʻli
  // qanotdagi chokdan oshmaydi — chok burchak tomonidagi birinchi chok devorida tugaydi
  for (const c of claims) {
    const ws = tWalls.filter(t => t.w === c.w && t.u > c.a + 1 && t.u < c.b - 1).map(t => t.u); if (!ws.length) continue;
    const w = wings[c.w], atLo = Math.abs(c.a - w.u0) < 0.5; if (atLo) c.b = Math.min(...ws); else c.a = Math.max(...ws);
  }
  const parts: Part[] = [];
  wings.forEach((w, wi) => {
    const cl = claims.filter(c => c.w === wi).sort((x, y) => x.a - y.a);
    // 07.12 (egasi, 07-misol Z: «texnik appenditsit qayerdan keldi?»): ikki burchak seksiyasi orasida chok boʻlsa — chegara aynan chokda
    // (avval oʻrtadagi toʻr chizigʻiga surilardi: chok 21 m da, chegara 19,6 m da — 1,4 m tasma qoldiq boʻlib qolardi)
    for (let k = 0; k + 1 < cl.length; k++) if (cl[k + 1].a - cl[k].b < 12) { const jw = tWalls.find(t => t.w === wi && t.u >= Math.min(cl[k].b, cl[k + 1].a) - 0.05 && t.u <= Math.max(cl[k].b, cl[k + 1].a) + 0.05); const m = jw ? jw.u : grid(w, (cl[k].b + cl[k + 1].a) / 2); cl[k].b = m; cl[k + 1].a = m; }
    let runs: [number, number][] = [], u = w.u0;
    for (const c of cl) { if (c.a - u > 0.3) runs.push([u, c.a]); u = Math.max(u, c.b); }
    if (w.u1 - u > 0.3) runs.push([u, w.u1]);
    // qisqa qoldiq (< 10 m) — qoʻshni burchak seksiyasiga
    runs = runs.filter(([a, b]) => { if (b - a >= 10) return true; const L = cl.find(c => Math.abs(c.b - a) < 0.05), R = cl.find(c => Math.abs(c.a - b) < 0.05); if (L) { L.b = b; return false; } if (R) { R.a = a; return false; } return true; });
    for (const c of cl) parts.push({ wing: wi, sec: c.sec, ua: c.a, ub: c.b, k0: 'free', k1: 'free', t0: 0, t1: 0 });
    for (const [a, b] of runs) {
      const cuts = [a, ...tWalls.filter(t => t.w === wi && t.u > a + 8 && t.u < b - 8).map(t => t.u).sort((x, y) => x - y), b];
      for (let k = 0; k + 1 < cuts.length; k++) {
        const ra = cuts[k], rb = cuts[k + 1];
        // boʻlaklar soni: uzunlik ≤ SEC_MAX (06.12: secMaxLen — 173–175-bandlardan, chetki kvartira 3 m hisobga olingan, qoʻshimcha 2 m yumshatish yoʻq);
        // har boʻlakda kamida ~250 m² (qiyshiq uchli qismlar yadrosiz qolmasin)
        let n = Math.max(1, Math.ceil((rb - ra) / SEC_MAX - 1e-6));
        while (n > 1 && Array.from({ length: n }, (_, q) => inter([w.ring], [box(w, ra + (rb - ra) * q / n, ra + (rb - ra) * (q + 1) / n, w.v0 - 1, w.v1 + 1)]).reduce((t, z) => t + area(z), 0)).some(A => A < 250)) n--;
        let prev = ra;
        for (let q = 1; q <= n; q++) { const nx = q === n ? rb : grid(w, ra + (rb - ra) * q / n); parts.push({ wing: wi, sec: nSec++, ua: prev, ub: nx, k0: 'free', k1: 'free', t0: 0, t1: 0 }); prev = nx; }
      }
    }
  });
  // uch turlari va koridor oraligʻi
  // torets kvartirasi butun chuqurlik boʻylab: eni chuqurlikning ≥ 1/3 (aks holda 1 modulli «koridor» kvartira chiqadi);
  // ≥ 24 m uzun qanotda torets kvartirasi yoʻq — yon tasmalar qanot uchigacha boradi (ikki burchak kvartirasi); qisqa qanotda
  // torets eni ≥ chuqurlikning 1/3.
  // 3+ qanotli (T, +) shakllarda — avvalgi qoida (sinovda yaxshiroq)
  const cap0 = (w: Wing) => Math.min((w.S - W) / 2, Math.max(1, Math.min(w.L >= 36 ? 2 : 1, Math.round(target(wantK()) / w.S / w.mw))) * w.mw);
  // 3.11 (egasi, 3-bino: 3,66 m enli torets kvartirasi uzunasiga ikki tasmaga boʻlinib, 1,6 m enli «xona» chiqdi): torets kvartirasi
  // eni ≥ TORETS_MIN (modul toʻriga yaxlitlanadi, (S − koridor) / 2 dan oshmaydi) — 1 modulli (3,3–3,7 m) «koridor» kvartira boʻlmaydi
  const torW = (w: Wing, c: number) => c <= 0 ? 0 : Math.min((w.S - W) / 2, Math.max(c, Math.ceil(TORETS_MIN / w.mw - 0.05) * w.mw));
  const capW = (w: Wing) => !w.double ? 0 : torW(w, wings.length > 2 ? cap0(w) : w.L >= 24 ? 0 : Math.max(cap0(w), Math.ceil(w.S / 3 / w.mw - 0.15) * w.mw));
  for (const p of parts) {
    const w = wings[p.wing];
    p.k0 = Math.abs(p.ua - w.u0) < 0.05 ? endKind[p.wing][0] : 'wall';
    p.k1 = Math.abs(p.ub - w.u1) < 0.05 ? endKind[p.wing][1] : 'wall';
    const J0 = Ls.find(J => (J.A === p.wing && J.endA === 0) || (J.B === p.wing && J.baseB === 0)), J1 = Ls.find(J => (J.A === p.wing && J.endA === 1) || (J.B === p.wing && J.baseB === 1));
    // tutashuv boshqa seksiyaga tushib qolsa — devor
    if (p.k0 === 'corner' || p.k0 === 'base') { if (!J0 || corners.indexOf(J0) !== p.sec) p.k0 = 'wall'; }
    if (p.k1 === 'corner' || p.k1 === 'base') { if (!J1 || corners.indexOf(J1) !== p.sec) p.k1 = 'wall'; }
    // torets berk (antiseysmik chok devori, 30.10): torets kvartirasi qoʻyilmaydi — koridor devorgacha, yadro shu yerga tushadi (xoll koʻcha va hovliga chiqadi)
    const blindEnd = (end: 0 | 1): boolean => { const uE = end ? w.u1 : w.u0, ms = mods.filter(m => { const c: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], v = vOf(w, c); return Math.abs(uOf(w, c) - uE) < 0.6 && v > w.v0 - 0.3 && v < w.v1 + 0.3; }); return ms.length > 0 && ms.every(m => m.blind); };
    p.t0 = p.k0 === 'free' ? p.ua + (blindEnd(0) ? 0.1 : capW(w)) : p.k0 === 'wall' ? p.ua + 0.1 : p.k0 === 'corner' ? J0!.uX - W / 2 : J0!.uAx - W / 2;
    p.t1 = p.k1 === 'free' ? p.ub - (blindEnd(1) ? 0.1 : capW(w)) : p.k1 === 'wall' ? p.ub - 0.1 : p.k1 === 'corner' ? J1!.uX + W / 2 : J1!.uAx + W / 2;
    // 05.11 (egasi chizmasi, «koridor uchi isrof»): uzun ikki tomonlama qanotda (torets qopqogʻi yoʻq) va seksiya devori uchida koridor
    // seksiya uchigacha bormaydi — chetki oraliq butun chuqurlikda (koridor qoldigʻi bilan) torets kvartirasiga beriladi; 5-bosqichda
    // unga bir tomondan yana bitta oraliq qoʻshiladi (C/L shakl, ikki fasad + torets). AMALIYOT
    // uchdagi studiya (bitta oraliq × (yarim chuqurlik + koridor)) ≥ 25 m² va ≤ 8,5 m chuqur boʻlsa (≈ 14–15 m qanot — Toshkentdagi odatiy seksiya);
    // sayoz (≈ 12–13 m) va chuqur (≥ 16 m) qanotda — avvalgi tartib (koridor uchigacha): u yerda C/L kvartira ichki rejasi sinovda yiqildi
    // 07.11 (egasi, 06.11 17:36: «P/C torets barcha chuqurliklarda»): chegara 14–15 m dan 14–17 m gacha kengaytirildi (uch chuqurligi
    // ≤ 9,4 m; P/C rejasida ortgan chuqurlik ichki yoʻlakka, xona ≤ 6 m). Sayoz (≤ 13 m) qanotda uch studiyasi < 25 m² va P oyogʻi
    // ≤ 5,7 m — C/L reja oddiy zaxira rejaga tushadi (sinov: 33 × 12, 33 × 13); chuqur (≥ 18 m) perimetr qanotlarida uchda 1 oraliqli
    // (3,3 × 18 m) «koridor» kvartira qolib ketardi (mebel tekshiruvi) — u yerda avvalgi tartib
    // 12.11 (eski navbat, 1-band): sayoz (12–13 m) qanot uchida — ikki oraliqli P/C (studiya < 25 m² boʻlgani uchun), faqat ochiq uchda;
    // chuqur (18 m gacha, uch ≤ 10,1 m) — bitta oraliq, tor oyoqda xona ≤ 6 m, orqada sanuzel / yoʻlak / kiyimxona (aptplan.wingsInterior).
    // Seksiyada ichki rejasi chiqmagan kvartira paydo boʻlsa — planVariants avvalgi tartibga qaytadi (torSick).
    const dTor = (w.S - W) / 2 + W, nb = w.mw * dTor >= TOR_STUDIO ? 1 : 2;
    if (w.double && nb * w.mw * dTor >= TOR_STUDIO && dTor <= (torExt ? 10.1 : 9.4) && (torExt || nb === 1)) {
      // 12.11: kengaytirilgan holat (ikki oraliq yoki chuqur uch) — tekshiruvdagi capW() aralashma tanlovini surmasin (avvalgi rejalar oʻzgarmasin)
      const extOnly = nb === 2 || dTor > 9.4, mixSt = extOnly ? wantK.save() : null;
      // 07.12 (egasi, 3-misol L, qoʻl uchi qoʻshni blokka tegib turadi): burchak seksiyasida berk uchda ham chetki kvartira yoʻlak uchini
      // oʻrab oladi — derazalari ikki boʻylama fasadda (oʻtma), yoʻlak berk devorga borib taqalmaydi (eskizlar, 8.1-4). Faqat bitta oraliqli
      // (nb = 1). Oddiy (qator) seksiyalarda hozircha yoʻq: bunday C kvartiralarning ichki rejasi andozaga tushmaydi (zaxira reja 7 → 17 %) —
      // kvartira ichi bosqichida
      const cOk = (k: EndKind, e: 0 | 1) => (k === 'free' && ((capW(w) === 0 && !blindEnd(e)) || (blindEnd(e) && nb === 1 && !!corners[p.sec]))) || (k === 'wall' && dTor <= 8.5 && nb === 1 && (!blindEnd(e) || !!corners[p.sec]));   // 07.11: 16–17 m qanotda seksiyalar orasidagi devor uchida — avvalgi tartib (u yerda P/C reja zaxiraga tushardi); 12.11: ikki oraliqli (sayoz qanot) torets — faqat ochiq uchda (devor uchida qoʻshni kvartiralar zaxira rejaga tushardi)
      // yadro + har tomonda kamida bitta oraliq qolsin (kalta seksiyada — faqat bitta uchida, avval ochiq uch)
      // 07.12 (egasi, 3-misol L: «chetki kvartira yoʻlak uchini oʻrab olsin»): burchak seksiyasi qismida yadro ichki burchakda — qism
      // ichida yadro uchun joy kerak emas, faqat torets kvartirasi va kamida 2 oraliq
      const need0 = corners[p.sec] && wings[corners[p.sec].A]?.double && wings[corners[p.sec].B]?.double ? 2 * w.mw : LIFT + 2.4 + STAIR_W + 0.2 + 3 * w.mw;
      const cw2 = nb * w.mw;
      const try2 = (n0: boolean, n1: boolean) => { const t0c = n0 ? p.ua + cw2 : p.t0, t1c = n1 ? p.ub - cw2 : p.t1; if ((n0 || n1) && t1c - t0c >= need0) { p.t0 = t0c; p.t1 = t1c; p.c0 = n0; p.c1 = n1; return true; } return false; };
      const o0 = cOk(p.k0, 0), o1 = cOk(p.k1, 1);
      if (!try2(o0, o1)) { const f0 = o0 && p.k0 === 'free', f1 = o1 && p.k1 === 'free'; if (!(f0 && try2(true, false)) && !(f1 && try2(false, true)) && !(o0 && try2(true, false))) { if (o1) try2(false, true); } }
      if ((p.c0 || p.c1) && extOnly) EXT_SECS.add(p.sec);
      if (mixSt) wantK.load(mixSt);
    }
    // kichik boʻlak (15 × 15 qanot boʻlagi, 30.10): torets qopqoqlari yadroga joy qoldirmasa — qopqoqlar qisqartiriladi, yadro (lift | xoll | zina, 7,4 m) sigʻsin; zinasiz seksiya boʻlmaydi
    const need = LIFT + 2.4 + STAIR_W + 0.2, lack = need - (p.t1 - p.t0);
    if (lack > 0 && w.double) {
      const f0 = p.k0 === 'free' && !blindEnd(0), f1 = p.k1 === 'free' && !blindEnd(1), room0 = f0 ? p.t0 - (p.ua + 0.1) : 0, room1 = f1 ? (p.ub - 0.1) - p.t1 : 0;
      if (room0 + room1 >= lack) { const h0 = Math.min(room0, lack / 2 + Math.max(0, lack / 2 - room1)); p.t0 -= h0; p.t1 += Math.min(room1, lack - h0); }
    }
  }
  const secParts = (s: number) => parts.filter(p => p.sec === s);
  const corrOf = (p: Part): XY[][] => { if (p.t1 - p.t0 < 0.5) return []; const w = wings[p.wing], ax = axisV(w); return inter([box(w, p.t0, p.t1, ax - W / 2, ax + W / 2)], [r]); };

  // 4) yadrolar
  const SECS: { corr: XY[][]; stairs: XY[][]; lifts: XY[][]; halls: XY[][]; rooms: XY[][]; /** 06.12: berk fasad qismidagi yashovchilar omborlari */ ombor: XY[][]; /** 07.12: berk qismning 15 m² dan ortgan qoldigʻi (texnik, nuqson) */ waste: XY[][]; /** 07.12: uzun lift oldi xolli (MOP, oʻqlar ichidan oʻtadi) */ xhall: XY[][]; corner: boolean; entry?: XY[][]; /** 07.12: andoza zina oldidagi tambur (zina katagining qismi, kirish eshigi koridor tomonida) */ tambur: XY[][]; /** 07.12: yorugʻlik choʻntagi (poldan shiftgacha oyna) */ glaze: XY[][] }[] = [];
  let shortN = 0;   // 08.11: fasadga chiqqan, lekin qisqa (< 5,7 m) zina kataklari
  let liftShort = 0;   // 06.12: meʼyor boʻyicha kerak, lekin yadroga sigʻmagan liftlar (tekshiruvda «koʻrib chiqish»)
  // 06.12 (2-PR): qanot fasadining bir tomonidagi berk (qoʻshni seksiya tegib turgan — derazasiz) modullar qatorlari, u boʻyicha [a, b] ichida.
  // Tor (< 1,2 m) modullar ham «berk» belgilanadi (facadeMods) — ular qator hisoblanmaydi: qator uzunligi ≥ 3 m boʻlsin
  const blindRuns = (w: Wing, side: 1 | -1, a: number, b: number): [number, number][] => {
    const vF = side > 0 ? w.v1 : w.v0, runs: [number, number][] = [];
    const ms = mods.map(m => { const c: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], ua = uOf(w, m.a), ub = uOf(w, m.b); return { m, u: (ua + ub) / 2, v: vOf(w, c), ua: Math.min(ua, ub), ub: Math.max(ua, ub) }; })
      .filter(x => Math.abs(x.v - vF) < 0.6 && x.ub > a + 0.3 && x.ua < b - 0.3).sort((x, y) => x.u - y.u);
    for (const x of ms) { if (x.ub - x.ua < 1.2) continue; /* tor modul — berk/ochiq nomaʼlum, qatorni uzmaydi */ if (!x.m.blind) continue; const u0 = Math.max(a, x.ua), u1 = Math.min(b, x.ub), l = runs[runs.length - 1]; if (l && u0 <= l[1] + 1.3) l[1] = Math.max(l[1], u1); else runs.push([u0, u1]); }
    // qisqa (< 6 m) berk qism yadroni koʻchirishga arzimaydi — u yerga lost() baribir yadroni tortadi (deraza yoʻqotilmaydi)
    return runs.filter(([x, y]) => y - x >= 6);
  };
  const HALL_W = 1.6, OMBOR_MAX = 15;   // yashovchilar omborlari seksiya qavatida ≤ 15 m² (egasi 07.12)   // lift oldi maydonchasi eni (ShNQ 2.08.01-24, 229-band: 630 kg — 1,5–1,6 m); 1000 kg uchun 2,1 m — liftDim bilan
  /** 07.12: berk qator torets uchiga tutashganda torets kvartirasi berk tomon boʻylab majburan kengayadi — qism, uch (0/1), tomon, chegara */
  const torBlind = new Map<Part, { end: 0 | 1; side: 1 | -1; to: number }>();
  const blindTor = new Set<RuleApt>();   // berk tomon boʻylab kengaytirilgan torets kvartiralari — L shakl ataylab, «xunuk» deb boʻlinmaydi
  const endZones: { sec: number; ring: XY[] | undefined; pocket?: XY[] }[] = [];
  const pockets: { sec: number; ring: XY[]; alt?: XY[]; used: boolean }[] = [];
  const pocketCut = new Set<RuleApt>();   // choʻntak kesib olingan kvartiralar (yorugʻlik — fasad uzunligi boʻyicha)   // 07.12: burchak yadrosi yorugʻlik choʻntaklari (qisqa qoʻl boʻlmasa — qoʻshni kvartiradan)   // 07.12: burchak seksiyasining qisqa qoʻli — bitta tekis kvartira
  const coreOmb = new Set<XY[]>();
  const voidsAll: XY[][] = [];   // 07.12 (egasi: «lift yuzalari bitta tekislikda, orqasida boʻshliq qolsa hech nima qilmaydi»): shaxtalar orqasidagi / yonidagi berk boʻshliqlar
  const roomDoorHint = new Map<XY[], XY>();   // 07.12 (egasi: «ombor eshigi liftga qaragan boʻlsin»): orolcha omborlari eshigi — kutish joyi (liftlar) tomonida
  const liftDoorHint = new Map<XY[], [XY, XY]>();   // 07.12: yadro tuzilganda maʼlum boʻlgan lift eshigi qirrasi (taxmin emas)   // 07.12: burchak yadrosi choragidagi ombor — yadro oraligʻining qismi (tasmani uzadi, kvartira u yerga kirmaydi)
  const LOBBY_MAX = 4.5;   // derazasiz lift oldi xollining berk qator ichidagi eng katta uzunligi (lift oldi 1,6–2,1 + kolyaskaxona)
  // 07.12 (egasi: «liftlar razmeri toʻgʻrimi?»): har lift oʻz sigʻimi boʻyicha (ShNQ 2.08.01-24, 226-band, 9-jadval: 630 kg — shaxta 1850 × 1850,
  // 1000 kg — 2000 × 2600 mm; rejada devorlari bilan 2,2 × 2,2 va 2,4 × 3,0 m). Eshik devori — eni (w), chuqurligi (d) eshikka perpendikulyar;
  // ustunda shaxtalarning orqa devorlari bir chiziqda, sayozroq shaxta oldida qolgan joy — lift oldi xollining choʻntagi (MOP), lift kattalashtirilmaydi
  // va orqasida texnik «appenditsit» qolmaydi (egasi 07.12). LC — ustun eni (eshikka perpendikulyar): eng chuqur lift
  const LC = Math.max(LIFT, ...LDs);
  const stackLifts = (S: (typeof SECS)[number], w: Wing, u0: number, u1: number, uDoor: number, kgs: number[], vIn: number, vF: number, d: number, side: number): { n: number; v: number } => {
    let v = vIn, n = 0;
    for (const kg of kgs) {
      const { w: lw, d: ld } = liftDim(kg); if (Math.abs(v - vIn) + lw + (n ? 0.3 : 0) > d + 1e-6) break;
      // eshik tomoni (uDoor) — barcha liftlar yuzasi bitta tekislikda; sayozroq shaxta orqasida berk boʻshliq
      const lo = Math.min(u0, u1), hi = Math.max(u0, u1), atHi = Math.abs(uDoor - hi) < Math.abs(uDoor - lo), a = atHi ? hi - ld : lo, b = atHi ? hi : lo + ld;
      const lf = box(w, a, b, v, v + side * lw); S.lifts.push(lf); liftDoorHint.set(lf, [P(w, atHi ? b : a, v), P(w, atHi ? b : a, v + side * lw)]);
      if (hi - lo - ld > 0.05) voidsAll.push(box(w, atHi ? lo : b, atHi ? a : hi, v, v + side * lw));
      v += side * lw; n++;
    }
    void vF; return { n, v };
  };
  const blindCore = (S: (typeof SECS)[number], p: Part, w: Wing, lo: number, hi: number): boolean => {
    if (w.S > 18 || w.L < 12) return false;   // faqat odatiy ikki tomonlama qanot (chuqurlik ≤ 18 m): kvadratga yaqin / notekis boʻlakda avvalgi tartib
    const ax = axisV(w), hw = Math.max(HALL_W, ...LR.kg.map(k => liftHallW(k)));   // 229-band: 630 kg — 1,6, 1000 kg — 2,1 m
    for (const side of [w.court, -w.court] as (1 | -1)[]) {
      const runs = blindRuns(w, side, lo, hi); if (!runs.length) continue;
      const R = runs.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0];
      const vIn = ax + side * W / 2, vF = side > 0 ? w.v1 : w.v0, d = Math.abs(vF - vIn);
      const vInO = ax - side * W / 2, vFO = side > 0 ? w.v0 : w.v1, dO = Math.abs(vFO - vInO);
      if (d < Math.max(LIFT, LDs[0] ?? 0) + 0.3 || dO < STAIR_D + 0.3) continue;
      // 07.12 (egasi, 08:29: «bunday seksiyalar boʻlmasin — yonida seksiya ulangan boʻlsa seksiya burchakli boʻlsin; katta maydon texnikka
      // chiqib ketyapti»). Berk qator torets qopqogʻiga tutashsa (qoʻshni seksiya uchidan tegib turadi — burchak holati) seksiya uchi
      // burchak tuguni kabi yechiladi: torets kvartirasi berk tomon boʻylab 1–2 oraliqqa kengayadi (derazalar uch fasadida, orqasi —
      // yordamchi xonalar; egasining 4-misol eskizi: «uchlar L», yadro x ≈ 9–15), keyin lift ustuni, derazasiz lift oldi xolli (≤ 4,5 m)
      // berk qator oxirigacha va ochiq modulga chiqadi (174 — xollda deraza; kirish), zina shu tomonda ochiq fasadda (168/325),
      // 1-qavat kirishi xoll roʻparasida qarshi fasaddan. Texnik qoldiq yoʻq.
      {
        const atLo = R[0] - lo < 0.5 && lo - p.ua > 0.5, atHi = hi - R[1] < 0.5 && p.ub - hi > 0.5;
        const dir = atLo ? 1 : -1, uT = atLo ? R[0] : R[1], uB = atLo ? R[1] : R[0], len = R[1] - R[0];
        const seg = (start: number, L: number): [number, number] => dir > 0 ? [start, start + L] : [start - L, start];
        const openRun = atLo ? hi - uB : uB - lo;
        // faqat toʻlaqonli seksiya uzunligida (≥ 30 m); kichik bloklarda (12–30 m) umumiy tartib — lobbi va kengaytma u yerda ortiqcha (etalon kichik L bloklari yomonlashdi)
        if (w.L >= 30 && (atLo || atHi) && !(atLo && atHi) && openRun >= hw + STAIR_W - 0.05 && d >= Math.max(LIFT, LDs[0] ?? 0) + 0.3) {
          // kengaytma ≤ 1 oraliq: 2 oraliqli kengaytma (egasi eskizi) 98–112 m² li uch kvartira beradi — loyiha miksi siljib qoʻshni binolarda mayda
          // kvartiralar koʻpayadi (sinov: 65 → 68 / 111); qolgan berk uzunlik — ≤ 15 m² ombor + lift oldi xolli (≤ 4,5 m, kolyaskaxona bilan)
          const EXT_MAX = 1; let e = 0; while (e < EXT_MAX && len - e * w.mw - LC > LOBBY_MAX + 0.05) e++;
          const ext = e * w.mw;
          const [uL0, uL1] = seg(uT + dir * ext, LC), [uS0, uS1] = seg(uB + dir * hw, STAIR_W);
          const sl = Math.min(d, SL), vS = vF - side * sl;   // 07.12: andoza zina fasad tomonda, koridor tomonidagi ortiqcha — xoll (tambur)
          const st = inter([box(w, uS0, uS1, vS, vF)], [r]);
          if (!blindRuns(w, side, Math.min(uS0, uS1), Math.max(uS0, uS1)).length && st.length && area(st[0]) >= STAIR_W * sl * 0.9) {
            const { n, v } = stackLifts(S, w, uL0, uL1, atLo ? uL1 : uL0, LR.kg, vIn, vF, d, side);
            if (n) { const rem = Math.abs(vF - v); if (rem >= 1.2) S.ombor.push(box(w, uL0, uL1, v, vF)); else if (rem > 0.05) S.rooms.push(box(w, uL0, uL1, v, vF)); }
            liftShort += Math.max(0, LR.n - n);
            // liftdan berk qator oxirigacha: ombor (≤ 15 m²) → texnik qoldiq → xoll (≤ LOBBY_MAX), keyin ochiq modulda xoll (hw)
            let cur = atLo ? uL1 : uL0, remB = Math.abs(uB - cur);
            let omb = S.ombor.reduce((t, q) => t + area(q), 0);
            if (remB > LOBBY_MAX + 0.05) { const wOm = Math.min(remB - LOBBY_MAX, Math.max(0, OMBOR_MAX - omb) / d); if (wOm >= 1.2) { S.ombor.push(box(w, ...seg(cur, wOm), vIn, vF)); cur += dir * wOm; remB -= wOm; omb += wOm * d; } }
            if (remB > LOBBY_MAX + 0.05) { const wW = remB - LOBBY_MAX; S.waste.push(box(w, ...seg(cur, wW), vIn, vF)); cur += dir * wW; remB = LOBBY_MAX; }
            const landing = seg(cur, hw);   // lift oldi maydonchasi — yadro oraligʻi; qolgani (xhall) — oʻqlar ichidan oʻtadigan MOP
            S.halls.push(box(w, Math.min(...landing) - 0.02, Math.max(...landing) + 0.02, vIn - side * 0.02, vF));
            if (remB > 0.3) { const [x0, x1] = seg(cur + dir * hw, remB); S.xhall.push(box(w, Math.min(x0, x1) - 0.02, Math.max(x0, x1) + 0.02, vIn - side * 0.02, vF)); }
            S.stairs.push(st[0]); if (sl < SL - 0.3) shortN++;
            if (d - sl > 0.25) { const tb = box(w, Math.min(uS0, uS1) - 0.02, Math.max(uS0, uS1) + 0.02, vIn - side * 0.02, vS); S.halls.push(tb); S.tambur.push(tb); }
            // 1-qavat kirishi — xollning ochiq qismi roʻparasida, qarshi fasaddan koridorgacha (u yer ochiq boʻlsa), aks holda zina yonidan
            const [e0, e1] = seg(uB, hw), eo = !blindRuns(w, -side as 1 | -1, Math.min(e0, e1), Math.max(e0, e1)).length;
            S.entry = eo ? inter([box(w, Math.min(e0, e1), Math.max(e0, e1), vInO + side * 0.02, vFO)], [r]) : inter([box(w, ...seg(uB + dir * (hw + STAIR_W), hw), vIn - side * 0.02, vF)], [r]);
            if (e > 0) torBlind.set(p, { end: atLo ? 0 : 1, side, to: uT + dir * ext });
            return true;
          }
        }
      }
      const mid = (p.ua + p.ub) / 2;
      // nomzodlar: lift ustuni berk qator chetida, xoll undan tashqarida (ochiq modul); zaxira — xoll berk qator ichida
      type C = { uL0: number; uH0: number; open: boolean; cost: number };
      const cands: C[] = [];
      if (R[0] - lo >= hw - 0.05) cands.push({ uL0: R[0], uH0: R[0] - hw, open: true, cost: Math.abs(R[0] - mid) });
      if (hi - R[1] >= hw - 0.05) cands.push({ uL0: R[1] - LC, uH0: R[1], open: true, cost: Math.abs(R[1] - mid) });
      if (R[1] - R[0] >= LC + hw) { cands.push({ uL0: R[0], uH0: R[0] + LC, open: false, cost: 50 + Math.abs(R[0] - mid) }); cands.push({ uL0: R[1] - LC, uH0: R[1] - LC - hw, open: false, cost: 50 + Math.abs(R[1] - mid) }); }
      for (const c of cands.sort((x, y) => x.cost - y.cost)) {
        const uL1 = c.uL0 + LC, uH1 = c.uH0 + hw, hallLeft = c.uH0 < c.uL0;
        // zina qarshi tomonda, liftlar va xoll roʻparasida — zinadan chiqqan odam koridor orqali toʻgʻri lift oldiga. U yer ochiq (berk emas) va koridor ichida boʻlsin
        const uS0 = Math.min(c.uL0, c.uH0), uS1 = Math.max(uL1, uH1);   // zina katagi eni = lift ustuni + xoll (≈ 3,8 m): yadro ikkala tomonda bir oraliq, chetlari oʻqda (T1)
        if (uS0 < lo - 0.05 || uS1 > hi + 0.05) continue;
        if (blindRuns(w, -side as 1 | -1, uS0, uS1).length) continue;
        // 07.12: andoza zina (STAIR_W × SL) — fasadda, liftlar roʻparasida; yonidagi va koridor tomonidagi ortiqcha — xoll
        const sl = Math.min(dO, SL), vFOs = vInO - side * dO, vSO = vFOs + side * sl, zs0 = hallLeft ? uS1 - STAIR_W : uS0, zs1 = zs0 + STAIR_W;
        const st = inter([box(w, zs0, zs1, vSO, vFOs)], [r]); if (!st.length || area(st[0]) < STAIR_W * sl * 0.9) continue;
        // liftlar: koridordan fasadga ustma-ust; sigʻmasa — ikkinchi ustun berk qator ichida (xolldan nari), baribir sigʻmasa — liftShort
        const col = (u0: number, u1: number, kgs: number[]): number => {
          const { n, v } = stackLifts(S, w, u0, u1, hallLeft ? u0 : u1, kgs, vIn, vF, d, side);
          if (n) { const rem = Math.abs(vF - v); if (rem >= 1.2) S.ombor.push(box(w, u0, u1, v, vF)); else if (rem > 0.05) S.rooms.push(box(w, u0, u1, v, vF)); }
          return n;
        };
        let placed = LR.n ? col(c.uL0, uL1, LR.kg) : 0, uL0x = c.uL0, uL1x = uL1;
        if (placed < LR.n) { const u2 = hallLeft ? uL1 : c.uL0 - LC; if (u2 >= R[0] - 0.05 && u2 + LC <= R[1] + 0.05) { const n2 = col(u2, u2 + LC, LR.kg.slice(placed)); if (n2) { placed += n2; uL0x = Math.min(uL0x, u2); uL1x = Math.max(uL1x, u2 + LC); } } }
        liftShort += Math.max(0, LR.n - placed);
        S.stairs.push(st[0]); if (sl < SL - 0.3) shortN++;
        if (dO - sl > 0.25) { const tb = box(w, zs0 - 0.02, zs1 + 0.02, vInO + side * 0.02, vSO); S.halls.push(tb); S.tambur.push(tb); }
        // (zina yonidagi ortgan eni — MOP emas: qoʻshni kvartira tasmasiga qoladi; MOP halqa/choʻntak boʻlmasin)
        S.halls.push(box(w, c.uH0 - 0.02, uH1 + 0.02, vIn - side * 0.02, vF));
        // berk qatorning qolgani — omborlar (≥ 1,2 m; torroq boʻlsa xollga qoʻshiladi), lekin seksiya qavatida ≤ OMBOR_MAX (egasi 07.12:
        // «katta musor chiqib ketishiga yoʻl qoʻyib boʻlmaydi»); ortigʻi — texnik qoldiq (q-texnik nuqsoni, tekshiruv «berk» — bu hajm
        // bosqichi masalasi: seksiya burchakli, ortiqcha qism qoʻshni seksiyaga yoki ochiq qoladi)
        const taken = ([[uL0x, uL1x], [c.uH0, uH1]] as [number, number][]).sort((x, y) => x[0] - y[0]);
        let u = R[0]; const rest: [number, number][] = [];
        for (const [a, b] of taken) { if (a - u > 0.05) rest.push([u, Math.min(a, R[1])]); u = Math.max(u, b); }
        if (R[1] - u > 0.05) rest.push([u, R[1]]);
        let omb = S.ombor.reduce((t, q) => t + area(q), 0);   // lift ustuni orqasidagi ombor ham hisobda
        for (const [a, b] of rest.sort((x, y) => Math.min(Math.abs(x[0] - c.uL0), Math.abs(x[1] - uL1)) - Math.min(Math.abs(y[0] - c.uL0), Math.abs(y[1] - uL1)))) { if (b - a >= 1.2) { const A = (b - a) * d, room = OMBOR_MAX - omb; if (A <= room + 0.05) { S.ombor.push(box(w, a, b, vIn, vF)); omb += A; } else if (room / d >= 1.2) { const wOm = room / d, nearL = Math.abs(a - uL1) < Math.abs(b - c.uL0); const [o0, o1] = nearL ? [a, a + wOm] : [b - wOm, b]; S.ombor.push(box(w, o0, o1, vIn, vF)); S.waste.push(box(w, nearL ? o1 : a, nearL ? b : o0, vIn, vF)); omb = OMBOR_MAX; } else S.waste.push(box(w, a, b, vIn, vF)); } else if (b - a > 0.05) { const h = S.halls[S.halls.length - 1]; const hu = h.map(q => uOf(w, q)); S.halls[S.halls.length - 1] = box(w, Math.min(a, ...hu), Math.max(b, ...hu), vIn - side * 0.02, vF); } }
        // 1-qavat kirishi — zina yonida, ochiq fasaddan koridorgacha (xoll roʻparasida)
        const uE0 = hallLeft ? uS0 - hw : uS1, uE1 = uE0 + hw;
        S.entry = inter([box(w, Math.max(p.ua, Math.min(uE0, uE1)), Math.min(p.ub, Math.max(uE0, uE1)), vInO + side * 0.02, vFO)], [r]);
        return true;
      }
    }
    return false;
  };
  for (let s = 0; s < nSec; s++) {
    const ps = secParts(s), S: (typeof SECS)[number] = { corr: ps.flatMap(corrOf), stairs: [], lifts: [], halls: [], rooms: [], ombor: [], waste: [], xhall: [], corner: false, tambur: [], glaze: [] };
    SECS.push(S); if (!ps.length) continue;
    const J = corners[s];
    if (J && wings[J.A].double && wings[J.B].double) {
      // burchak seksiyasi: yadro ichki burchakda — ikki koridor orasidagi chorakda; zina B qanotning hovli fasadida (kirish hovlidan)
      const A = wings[J.A], uR = J.endA === 0 ? J.bu1 : J.bu0, vR = J.sB > 0 ? A.v1 : A.v0, dirU = Math.sign(uR - J.uX) || 1;
      const qu0 = J.uX + dirU * W / 2, qv0 = axisV(A) + J.sB * W / 2;
      // qisqa qoʻlli burchak (seysmik kichik L, qoʻl ≤ ~6 m): ichki burchak yadrosi oʻrniga qanot oxiridagi (chok devori boʻyidagi) oddiy yadro — xoll koʻcha va hovli fasadiga chiqadi (egasi, 30.10, 1b)
      if (Math.abs(uR - qu0) >= 6.4 && Math.abs(vR - qv0) >= 4.0) {
        // 07.12 (egasi tasdiqlagan sxema «burchak-yadro-taklif», 11:54 va 12:2x): burchak yadrosi bitta umumiy tartibda —
        //   (1) bitta zina «oʻrtada»: uzun qoʻlning hovli tasmasida, burchak yonida; tor tomoni (2,8 m) hovli fasadida (derazali), andoza
        //       uzunlik SL (stairLen), qolgan joy koridor tomonida tambur;
        //   (2) liftlar zina yonida — chorakda, zinaning uzun devori boʻylab (tambur uchidan boshlab), eshiklari zinadan teskari tomonga —
        //       kutish joyiga (lift oldi, 229-band: 630 kg — 1,6, 1000 kg — 2,1 m; chorak eni boʻylab, koridorga ochiq);
        //   (3) kutish joyidan keyin — ombor (≤ 15 m²) va texnik «orolcha», qisqa qoʻl tomonida oʻtish tasmasi (1,6 m) — koridor orolchani
        //       aylanib oʻtadi (egasi: «koridor esa atrofidan aylanib oʻtsa boʻladi»);
        //   (4) qisqa qoʻl (chokkacha ≤ 7,6 m) — bitta tekis toʻrtburchak kvartira (pastda: endZones), zina va koridor unga kirmaydi.
        // Mahalliy koordinatalar: s — chorakdan zina tomonga (σ), t — chorakdan qisqa qoʻl tomonga (τ). 1-tur: zina B tasmasida (s = v, t = u),
        // 2-tur (A qoʻli uzun): zina A tasmasida burchakdan keyin (s = u, t = v).
        const B = wings[J.B], perp = Math.abs(A.U[0] * B.U[0] + A.U[1] * B.U[1]) < 0.035;
        const pB = ps.find(q => q.wing === J.B), lenB = pB ? pB.ub - pB.ua : 0;
        const pA = ps.find(q => q.wing === J.A), aEnd = pA ? (dirU > 0 ? pA.ub : pA.ua) : (dirU > 0 ? A.u1 : A.u0), lenA = Math.abs(aEnd - uR);
        const fitL = (len: number) => len - STAIR_W >= 4.5 || Math.abs(len - STAIR_W) < 0.6;
        const mode: 1 | 2 | 0 = !perp ? 0 : (lenB >= lenA && fitL(lenB)) ? 1 : fitL(lenA) ? 2 : fitL(lenB) ? 1 : 0;
        const s0 = mode === 2 ? qu0 : qv0, sR = mode === 2 ? uR : vR, t0 = mode === 2 ? qv0 : qu0, tR = mode === 2 ? vR : uR;
        const sg = mode === 2 ? dirU : J.sB, tg = mode === 2 ? J.sB : dirU;
        const bx = (sa: number, sb: number, ta: number, tb: number): XY[] => mode === 2 ? box(A, sa, sb, ta, tb) : box(A, ta, tb, sa, sb);
        const qT = Math.abs(tR - t0);
        const lobby = Math.max(1.6, ...LR.kg.map(k => liftHallW(k)));
        let stairDone = false;
        if (mode && qT >= SL + 0.25) {
          const st = inter([bx(sR, sR + sg * STAIR_W, tR - tg * SL, tR)], [r]);
          if (st.length && area(st[0]) >= SL * STAIR_W * 0.9) {
            S.stairs.push(st[0]);
            if (qT - SL > 0.25) { const tb = inter([bx(sR - sg * 0.02, sR + sg * STAIR_W, t0 - tg * 0.02, tR - tg * SL)], [r]); S.halls.push(...tb); S.tambur.push(...tb); }
            stairDone = true;
          }
        }
        // liftlar: zinaning uzun devori boʻylab (tambur uchidan), sigʻmasa — t0 tomonga suriladi
        // 07.12 (egasi: «liftlar razmeri toʻgʻrimi?»): har lift oʻz sigʻimi boʻyicha (9-jadval) — eni w (eshik devori, t boʻylab), chuqurligi d (s boʻylab);
        // 07.12 14:15 (egasi): lift yuzalari (eshik devori) bitta tekislikda (sL) — kutish joyidan tekis devor; sayozroq shaxta orqasida berk boʻshliq
        const LWs = LR.kg.map(k => liftDim(k).w), LDk = LR.kg.map(k => liftDim(k).d);
        let nL = 0, wSum = 0; while (nL < LR.n && wSum + LWs[nL] <= qT - 0.3 + 1e-6) wSum += LWs[nL++];
        if (!nL && LR.n) { nL = 1; wSum = LWs[0]; }
        liftShort += LR.n - nL;
        // 07.12 (175-band: 28 m dan baland binoda eshikdan zinagacha ≤ 12 m): baland binoda liftlar qatori bilan fasad orasida 1,2 m tambur —
        // zina eshigi shu yerdan (kutish joyi va yorugʻlik choʻntagi yonida), liftlar yuzasi baribir bitta tekislikda
        const vest = isTall(so?.topZ ?? 0) && stairDone && qT - wSum >= 1.2 + 0.2 - 1e-6 ? 1.2 : 0;
        let tL0 = stairDone ? tR - tg * SL : t0; if (Math.abs(tR - tL0) < wSum + vest) tL0 = tR - tg * (wSum + vest);
        const tL1 = tL0 + tg * wSum, LDn = Math.max(LIFT, ...LDk.slice(0, nL)), sL = sR - sg * LDn;
        const pt = (ss: number, tt: number): XY => mode === 2 ? P(A, ss, tt) : P(A, tt, ss);
        for (let k = 0, tc = tL0; k < nL; k++) {
          const ta = tc, tb = tc + tg * LWs[k]; tc = tb;
          const sB = sL + sg * LDk[k], lf = bx(sL, sB, ta, tb); S.lifts.push(lf); liftDoorHint.set(lf, [pt(sL, ta), pt(sL, tb)]);
          if (LDn - LDk[k] > 0.05) voidsAll.push(bx(sB, sR, ta, tb));
        }
        if (Math.abs(tL0 - t0) > 0.25) S.halls.push(bx(sL - sg * 0.02, sR + sg * 0.02, t0 - tg * 0.02, tL0 + tg * 0.02));
        // liftlar qatori bilan fasad / qisqa qoʻl orasidagi tasma — kutish joyiga ochilmaydi (egasi: «yuza tomondan tekis devor»): tor boʻlsa berk boʻshliq,
        // ≥ 1,2 m boʻlsa — texnik xona (eshigi kutish joyidan)
        if (Math.abs(tR - tL1) > 0.05) { if (vest || !stairDone) S.halls.push(bx(sL - sg * 0.02, sR + sg * 0.02, tL1 - tg * 0.02, tR + tg * 0.02)); else { const z = bx(sL, sR, tL1, tR); if (Math.abs(tR - tL1) >= 1.2) S.rooms.push(z); else voidsAll.push(z); } }
        // kutish joyi (lift oldi) — chorak eni boʻylab
        const sLb = sL - sg * lobby;
        S.halls.push(bx(sLb - sg * 0.02, sL + sg * 0.02, t0 - tg * 0.02, tR + tg * 0.02));
        // orolcha (ombor + texnik) va oʻtish tasmasi qisqa qoʻl tomonida
        const isl = Math.abs(sLb - s0);
        if (isl >= 1.2) {
          const tI1 = qT - 1.6 >= 2 ? tR - tg * 1.6 : tR, wI = Math.abs(tI1 - t0), wo = Math.min(wI, OMBOR_MAX / isl);
          // 07.12 (egasi chizmasi: orolchada 2–3 ta ombor, har birining eshigi kutish joyiga — liftlarga qaragan): ombor boʻlinadi (har biri eni ≥ 1,8 m)
          const nO = Math.max(1, Math.min(3, Math.floor(wo / 1.8 + 1e-6)));
          for (let k = 0; k < nO; k++) { const ta = t0 + tg * wo * k / nO, tb = t0 + tg * wo * (k + 1) / nO, ob = bx(s0, sLb, ta, tb); S.ombor.push(ob); coreOmb.add(ob); roomDoorHint.set(ob, pt(sLb, (ta + tb) / 2)); }
          if (wI - wo > 0.3) S.rooms.push(bx(s0, sLb, t0 + tg * wo, tI1));
          if (Math.abs(tR - tI1) > 0.05) S.halls.push(bx(s0 - sg * 0.02, sLb + sg * 0.02, tI1 - tg * 0.02, tR + tg * 0.02));
        } else if (isl > 0.05) S.halls.push(bx(s0 - sg * 0.02, sLb + sg * 0.02, t0 - tg * 0.02, tR + tg * 0.02));
        // zina joylashmasa — chorak ichida (derazasiz, «koʻrib chiqish»)
        if (!stairDone) { S.stairs.push(bx(s0, s0 + sg * STAIR_W, t0, t0 + tg * Math.min(qT, SL))); shortN++; }
        // qisqa qoʻl — bitta tekis kvartira (rejaning oxirida endZones)
        // 07.12 15:07 (egasi: «lift xolli uchun oyna ochsa boʻladi; 2 metr boʻlsa, qolgani kvartiraga»): qisqa qoʻl kvartirasining burchagidan
        // 2 m enli yorugʻlik choʻntagi — kutish joyidan hovli fasadigacha (poldan shiftgacha oyna; ShNQ 2.08.01-24, 325, 328-bandlar — 1:16)
        const pocket = inter([bx(sLb, sR, tR - tg * 0.02, tR + tg * 2)], [r])[0];
        // zaxira: fasad moduli chegarasigacha (2,0–3,8 m) — 2 m da qolgan modul boʻlagida deraza boʻlmaydi, kvartira qorongʻi qolsa shu olinadi
        const tOfP = (p: XY) => mode === 2 ? vOf(A, p) : uOf(A, p), sOfP = (p: XY) => mode === 2 ? uOf(A, p) : vOf(A, p);
        const bnd = mods.flatMap(m => [m.a, m.b]).filter(p => Math.abs(sOfP(p) - sR) < 0.3).map(p => (tOfP(p) - tR) * tg).filter(x => x >= 2.05 && x <= 3.8 + 1e-6).sort((a, b) => a - b)[0];
        const pocketM = bnd ? inter([bx(sLb, sR, tR - tg * 0.02, tR + tg * bnd)], [r])[0] : undefined;
        if (pocket && stairDone) pockets.push({ sec: s, ring: pocket, ...(pocketM ? { alt: pocketM } : {}), used: false });
        if (mode === 1 && lenA <= 7.6 && lenA > 2) endZones.push({ sec: s, ring: inter([box(A, uR, aEnd, A.v0, A.v1)], [r])[0], pocket });
        if (mode === 2 && lenB <= 7.6 && lenB > 2 && pB) endZones.push({ sec: s, ring: inter([box(B, pB.ua, pB.ub, B.v0, B.v1)], [r])[0], pocket });
        S.entry = inter([box(A, J.uX - 1.2, J.uX + 1.2, axisV(A) - J.sB * W / 2 + J.sB * 0.02, J.sB > 0 ? A.v0 : A.v1)], [r]);
        if (S.stairs.length) { S.corner = true; continue; }
      }
    }
    // oddiy yadro: koridori eng uzun qism, hovli tomonida; derazasiz fasad qismi birinchi navbatda
    const p = [...ps].sort((a, b) => (b.t1 - b.t0) - (a.t1 - a.t0))[0], w = wings[p.wing];
    const lo = Math.max(p.t0, p.ua), hi = Math.min(p.t1, p.ub); if (hi - lo < 3) continue;
    // 06.12 (egasi, 2-PR: «berk zona boʻlsa kvartira qoʻymayman — yadro shu yerga»; #877 gʻoyalari): ikki tomonlama qanot fasadining bir
    // tomonida berk qator (qoʻshni seksiya tegib turadi, deraza yoʻq) boʻlsa — u yerga kvartira qoʻyilmaydi (ShNQ 2.08.01-24, 334-band:
    // har yashash xonasi va oshxonada ochiladigan deraza). Yadro: lift ustuni berk qator chetida (liftga deraza shart emas; 230-band —
    // shaxta yonida xoll va ombor, kvartira emas), lift oldi xolli uning yonida berk qatordan tashqarida — ochiq modulga chiqadi (174-band:
    // xollda deraza; kirish ikki tomondan), zina koridorning qarshi (ochiq) tomonida, liftlar roʻparasida — derazali (168, 325-bandlar);
    // 1-qavat kirishi zina yonidan (ochiq fasad). Berk qatorning qolgani — yashovchilar omborlari (kladovkalar), eshigi koridordan.
    if (w.double && blindCore(S, p, w, lo, hi)) continue;
    const side = (w.double ? w.court : -w.court) as 1 | -1, ax = axisV(w), vIn = ax + side * W / 2;
    // haqiqiy fasad: u chizigʻi bilan bino konturi kesishuvi (trapetsiya va qiyshiq shakllarda yadro tashqariga chiqmasin)
    const facadeAt = (uu: number): number => { if (!pointIn(P(w, uu, vIn - side * 0.05), r)) return vIn; let best = side > 0 ? w.v1 + 1e3 : w.v0 - 1e3; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], ua = uOf(w, a), ub = uOf(w, b); if ((ua - uu) * (ub - uu) > 0 || Math.abs(ub - ua) < 1e-9) continue; const v = vOf(w, a) + (vOf(w, b) - vOf(w, a)) * (uu - ua) / (ub - ua); if ((v - vIn) * side > 0.01 && Math.abs(v - vIn) < Math.abs(best - vIn)) best = v; } return Math.abs(best - vIn) > 500 ? vIn : best; };
    // 07.12: lift ustuni eni LC — eng chuqur lift (630 kg — 2,2; 1000 kg — 3,0 m; eshik lift oldi tomonida), lift shart boʻlmasa (≤ 4 qavat, 222-band) — ustun yoʻq
    const cwL = LR.n ? LC : 0, cw = Math.min(hi - lo, cwL + 2.4 + STAIR_W);   // liftlar | lift oldi (≥ lift chuqurligi) | zina
    // chuqurlik — yadroning uch qismi (lift ustuni, xoll, zina) oʻrtasida: xoll tutashuv ichiga (tupik) tushmasin (30.10)
    const depthAt = (u: number) => Math.min(Math.abs(facadeAt(u + 0.15) - vIn), Math.abs(facadeAt(u + cw - 0.15) - vIn), Math.abs(facadeAt(u + cwL / 2) - vIn), Math.abs(facadeAt(u + (cwL + cw - STAIR_W) / 2) - vIn), Math.abs(facadeAt(u + cw - STAIR_W / 2) - vIn));
    const cand = new Set<number>([lo, hi - cw]); for (let u = grid(w, lo); u + cw <= hi + 0.01; u += w.mw) if (u >= lo - 0.01) cand.add(u);
    for (const u of [...cand]) if (depthAt(u) < Math.max(LIFT, LDs[0] ?? 0) + 2.4) cand.delete(u);   // yadro sigʻmaydi
    if (!cand.size) continue;
    let vOut = vIn, d = 0;
    const lost = (u: number) => mods.filter(m => { if (m.blind) return false; const c: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy) || 1, q: XY = [c[0] - dy / l * 0.4, c[1] + dx / l * 0.4], qu = uOf(w, q), qv = vOf(w, q); return qu > u && qu < u + cw && (qv - vIn) * side > 0 && (qv - vOut) * side < 0.5; }).length;
    // yadro bilan devor / koridor uchi orasida kvartira sigʻmaydigan tor boʻlak qolmasin
    // devor yonidagi tor boʻlak (qoʻshni kvartira yoʻq) torets yonidagidan yomonroq
    // 07.12: tor boʻlak chegarasi — shu tasma chuqurligida 1 xonali (1-jadval 28 m² / 0,85) sigʻmaydigan eni (kamida 4,5 m)
    // ≥ 28 m binoda (175-band, zina oʻrtada) tor boʻlak baribir xoll/omborga ketadi — chegara avvalgidek 4,5 m, evakuatsiya ustun
    const minW1 = isTall(so?.topZ ?? 0) ? 4.5 : Math.max(4.5, MIN_AREA[1] / NET_OF_GROSS / Math.max(3, (w.S - W) / 2));
    const gap = (g: number, k: EndKind) => g > 0.3 && g < minW1 - 0.05 ? (k === 'wall' ? 60 : 50) : 0, hallDepth = (u: number) => Math.abs(facadeAt(u + (cwL + cw - STAIR_W) / 2) - vIn), deadEnd = (u: number) => hallDepth(u) > LIFT + 1.4 + STAIR_D + MOD + 0.5 ? 200 : 0;   // lift oldi xolli fasadga yetmaydi (qarshisi boshqa qanot ichi) — kirish/yorugʻlik yoʻq (30.10)
    // 05.11: C torets uchiga yopishgan yadro torets kvartirasiga ikkinchi oraliqni bermaydi — kamida 1,5 oraliq nari
    // (yadro bilan C uchi orasidagi bitta oraliq — aynan torets kvartirasining ikkinchi oraligʻi, tor boʻlak emas)
    const gC = (g: number, k: EndKind, c?: boolean) => !c ? gap(g, k) : g < w.mw * 0.9 ? 45 : Math.abs(g - w.mw) < 0.6 ? 0 : gap(g - w.mw, k);
    // 06.12 (2-PR, evac): eng uzoq kvartira eshigidan (koridor uchi — lo / hi) zina eshigigacha ≤ 12 m (28 m va undan baland bino — 175-band)
    // yoki ≤ 25 m (174-band, 7-jadval); zina yadroning boshida (us0 = uc0) — oshgan har metr uchun 30 (deraza yoʻqotish 10 dan ustun)
    const hi28 = !pnUA() && isTall(so?.topZ ?? 0), farMax = hi28 ? 12 : 25, evacPen = (u: number) => { const uS = u + STAIR_W / 2; return Math.max(0, Math.max(uS - lo, hi - uS) - farMax) * (hi28 ? 100 : 30); };   // ≥ 28 m — 175-band qatʼiy (tor boʻlak jarimasi 60 dan ustun); < 28 m — 174-band TALQIN
    const cost = (u: number) => lost(u) * 10 + gC(u - lo, p.k0, p.c0) + gC(hi - u - cw, p.k1, p.c1) + deadEnd(u) + evacPen(u) + Math.abs(u + cw / 2 - mid) * 0.05;
    const mid = (p.ua + p.ub) / 2;
    { const d0 = depthAt(lo); vOut = vIn + side * Math.min(d0, LIFT + 1.4 + STAIR_D + MOD); }
    const uc0 = [...cand].sort((a, b) => cost(a) - cost(b))[0], uc1 = uc0 + cw;
    { const dd = depthAt(uc0); d = dd > LIFT + 1.4 + STAIR_D + MOD ? LIFT + 1.4 + STAIR_D : dd; vOut = vIn + side * d; }
    // yadro (koridordan fasadga): liftlar ustuni | lift oldi xolli (eni ≥ lift chuqurligi, fasadgacha — tabiiy yorugʻlik va kirish) | zina (marshlar fasadga perpendikulyar, derazali)
    // 05.11 (ShNQ 2.08.01-24, 230-band: «Lift shaxtalari yashash xonalari bilan yonma-yon joylashishiga yoʻl qoʻyilmaydi»): yadro tartibi
    // zina | liftlar | lift oldi xolli — lift shaxtasi zina, xoll, koridor va texnik xona bilan oʻralgan, kvartiraga tegmaydi
    // (avval: liftlar | xoll | zina — lift ustuni qoʻshni kvartira devoriga tegardi)
    // 06.12: liftlar soni qavatdan (LR): koridordan fasadga qarab ustma-ust (chuqurliklari 2,2 / 3,0 m); ustunga sigʻmasa — ikkinchi ustun
    // yonma-yon (joy boʻlsa), baribir sigʻmasa — liftShort («koʻrib chiqish»)
    const us0 = uc0, us1 = uc0 + STAIR_W, ul0 = us1; let ul1 = us1 + cwL;
    // 31.10 (egasi): zina katagi qavat balandligi boʻyicha — 3,3 m qavatda 22 koʻtarilish, marshda 10 pogʻona × 0,3 = 3,0 m + 2 maydoncha × 1,35 = 5,7 m (andoza);
    // ortgan qism (≥ 0,8 m) koridor tomonida texnik xona, zina fasadda qoladi (derazali)
    // zina koridorga tegib turadi (kirish koridordan); ortgan qism zina katagiga qoʻshiladi (kengroq maydoncha) — texnik xona koridorga chiqolmasdi
    { const rS = Math.abs(vOut - vIn) - SL;   // 07.12: andoza zina fasadda, koridor tomonidagi ortiqcha — xoll (tambur); boshqa zinalar bilan bir oʻlchamda
      if (rS > 0.25) { S.stairs.push(box(w, us0, us1, vOut - side * SL, vOut)); const tb = box(w, us0 - 0.02, us1 + 0.02, vIn - side * 0.02, vOut - side * SL); S.halls.push(tb); S.tambur.push(tb); }
      else S.stairs.push(box(w, us0, us1, vIn, vOut));
      if (rS < -0.3) shortN++; }
    const column = (u0: number, u1: number, kgs: number[]): number => {
      const { n, v } = stackLifts(S, w, u0, u1, u1, kgs, vIn, vOut, d, side);
      // 07.12: liftlar orqasidagi qoldiq — texnik emas, lift oldi xollining davomi (fasadgacha — deraza; q-texnik «musor» emas), lift kattalashtirilmaydi
      if (n) { const rem = Math.abs(vOut - v); if (rem > 0.05) S.halls.push(box(w, u0 - 0.02, u1 + 0.02, v - side * 0.02, vOut)); }
      return n;
    };
    let placed = LR.n ? column(ul0, ul1, LR.kg) : 0;
    if (placed < LR.n && hi - lo >= cw + LC + 0.01 && uc0 + cw + LC <= hi + 0.01) { const k0 = S.lifts.length - placed; const n2 = column(ul1, ul1 + LC, LR.kg.slice(placed)); if (n2) { for (const lf of S.lifts.slice(k0, k0 + placed)) liftDoorHint.delete(lf); ul1 += LC; placed += n2; } }
    liftShort += Math.max(0, LR.n - placed);
    let uh1 = Math.max(ul1 + 1.6, uc1 + (ul1 - us1 - cwL)); const uh0 = ul1;
    // 07.12 (egasi: «katta musor yoʻq»): yadro bilan koridor uchi / seksiya devori orasida 1 xonali sigʻmaydigan tor boʻlak qolsa —
    // xoll tomonda xoll shu uchigacha kengayadi (MOP, derazali), zina tomonda ≤ 15 m² yashovchilar ombori, qolgani — texnik qoldiq
    // torets qopqogʻi (capW > 0) bor uchda bu oraliq P/C torets kvartirasining kengaytmasi (05.11) — tegilmaydi
    if (hi - uh1 > 0.3 && hi - uh1 < minW1 - 0.05 && p.ub - hi < 0.5) uh1 = hi;
    if (uc0 - lo > 0.3 && uc0 - lo < minW1 - 0.05 && lo - p.ua < 0.5) { const dS = Math.abs(vOut - vIn), wOm = Math.min(uc0 - lo, 15 / Math.max(1, dS)); S.ombor.push(box(w, uc0 - wOm, uc0, vIn, vOut)); if (uc0 - wOm - lo > 0.3) S.waste.push(box(w, lo, uc0 - wOm, vIn, vOut)); }
    S.halls.push(box(w, uh0 - 0.02, uh1 + 0.02, vIn - side * 0.02, vOut));
    // skvoznoy kirish (1-qavat): koridorning narigi tomonidan koʻcha fasadigacha, xoll enida
    if (w.double) { const vo = side > 0 ? w.v0 : w.v1; S.entry = inter([box(w, uh0, uh1, ax - side * W / 2 + side * 0.02, vo)], [r]); }
  }
  // L burchakning yumshoq talqini (qoʻl uchdan < 6 m) yadro sigʻdirmasa — avvalgi qatʼiy T qoidasi bilan qayta (zinasiz seksiya boʻlmasin)
  if (!strictT && SECS.some((S, s) => secParts(s).length && !S.stairs.length)) return planCore(r, mods, mix, size, court, splitAbove, true, walls, gs, torExt, so);
  const blockers = SECS.flatMap(S => [...S.corr, ...S.stairs, ...S.lifts, ...S.halls, ...S.rooms, ...S.ombor, ...S.waste, ...S.xhall]);
  const secMop = SECS.map(S => unionOuter([...S.corr, ...S.halls, ...S.xhall]));
  // yadro egallagan oraliqlar (qanot, tomon) — tasmani uzadi
  const ivOf = (w: Wing, side: number, qs: XY[][]): [number, number][] => qs.flatMap(q => inter([q], [w.ring])).filter(q => area(q) > 0.5 && (vOf(w, cen(q)) - axisV(w)) * side > 0).map(q => { const us = q.map(p => uOf(w, p)); return [Math.min(...us), Math.max(...us)] as [number, number]; });
  const coreIv = (w: Wing, side: number): [number, number][] => ivOf(w, side, SECS.flatMap(S => [...S.stairs, ...S.lifts, ...S.halls, ...S.rooms, ...S.ombor.filter(q => coreOmb.has(q))]));
  // 06.12: berk qismdagi omborlar — tasmadan ayiriladi, lekin yadro oraligʻi (oʻqsiz boʻlak) emas: ularning ichidan oʻqlar odatdagidek oʻtadi
  const omborIv = (w: Wing, side: number): [number, number][] => ivOf(w, side, SECS.flatMap(S => [...S.ombor.filter(q => !coreOmb.has(q)), ...S.waste, ...S.xhall]));

  // 4b) 05.11 (egasi: «toʻr birinchi»): har qanot boʻyicha koʻndalang konstruktiv oʻqlar — qatʼiy: qanot uchlari, seksiya devorlari,
  // yadro chegaralari; yumshoq: torets kvartirasi chegarasi (qatʼiydan < 2,4 m boʻlsa tashlanadi); orasi qadam toʻplami bilan
  // (core/axes stepSet: devorli 3,0–4,2, karkas 6,0–7,2 m). Kvartiralar faqat shu chiziqlarda kesiladi (kvartira = butun oraliqlar),
  // fasad modullari (derazalar) keyin shu oraliqlarga moslanadi (apartments.layoutSection) — devor derazaga tegmaydi.
  const SS = gs ? stepSet(gs.system, gs.seismic) : null;
  const wLines: number[][] = wings.map(() => []), wCores: [number, number][][] = wings.map(() => []);
  if (SS) wings.forEach((w, wi) => {
    const ps = parts.filter(p => p.wing === wi); if (!ps.length) return;
    const cores = [...coreIv(w, 1), ...coreIv(w, -1)].sort((x, y) => x[0] - y[0]), cm: [number, number][] = [];
    for (const c of cores) { const l = cm[cm.length - 1]; if (l && c[0] <= l[1] + 0.3) l[1] = Math.max(l[1], c[1]); else cm.push([c[0], c[1]]); }
    // karkas: yadrolar orasi qadamdan tor — bitta yadro oraligʻi (AMALIYOT)
    for (let i = cm.length - 1; i > 0; i--) if (cm[i][0] - cm[i - 1][1] < SS.min - 0.05) { cm[i - 1][1] = cm[i][1]; cm.splice(i, 1); }
    wCores[wi] = cm;
    // 07.12: burchak seksiyasida qoʻl (B) koridorining chetlari ham A qanot oʻqlari — tashqi burchak kvartirasi devori shu chiziqda (T1)
    const jx = corners.filter(J => J && J.A === wi && wings[J.B]?.double && w.double).flatMap(J => [J.uX - W / 2, J.uX + W / 2]).filter(u => u > w.u0 + 0.5 && u < w.u1 - 0.5);
    const hard: number[] = [w.u0, w.u1, ...ps.flatMap(p => [p.ua, p.ub]), ...cm.flatMap(c => c), ...jx].sort((x, y) => x - y).filter((u, i, a) => i === 0 || u - a[i - 1] > 0.3);
    const soft = ps.flatMap(p => [p.t0, p.t1]).filter(t => t > w.u0 + 0.5 && t < w.u1 - 0.5 && !cm.some(c => t > c[0] - 0.05 && t < c[1] + 0.05) && hard.every(h => Math.abs(h - t) >= Math.max(2.4, SS.min - 0.05)));
    const A = [...hard, ...soft].sort((x, y) => x - y).filter((u, i, a) => i === 0 || u - a[i - 1] > 0.3);
    const out: number[] = [A[0]];
    for (let i = 1; i < A.length; i++) {
      const lo = A[i - 1], hi = A[i], inCore = cm.some(c => lo >= c[0] - 0.05 && hi <= c[1] + 0.05);
      if (!inCore) { let u = lo; const st = fillSpan(hi - lo, SS); for (const x of st.slice(0, -1)) { u += x; out.push(u); } }
      out.push(hi);
    }
    wLines[wi] = out;
  });
  const snapL = (wi: number, u: number) => { const L = wLines[wi]; if (!L.length) return u; let b = L[0]; for (const x of L) if (Math.abs(x - u) < Math.abs(b - u)) b = x; return b; };

  // 5) kvartiralar: har qism — torets va tomon tasmalari, modul toʻrida
  const apts: RuleApt[] = [];
  const mk = (ring: XY[], k: number, wi: number, sec: number, court?: boolean): RuleApt => ({ rooms: k, ring, area: area(ring), door: cen(ring), mods: [], wet: [], walls: [], wing: wi, sec, court: court ?? (vOf(wings[wi], cen(ring)) - axisV(wings[wi])) * wings[wi].court > 1.5 });
  for (const p of parts) {
    const w = wings[p.wing], wi = p.wing, cut = (bx: XY[]) => diff(inter([w.ring], [bx]), blockers);
    let a = Math.min(p.ub, Math.max(p.ua, p.t0)), b = Math.max(p.ua, Math.min(p.ub, p.t1));
    if (SS && wLines[wi].length) { a = Math.min(p.ub, Math.max(p.ua, snapL(wi, a))); b = Math.max(p.ua, Math.min(p.ub, snapL(wi, b))); }
    const n0 = apts.length;
    if (a > p.ua + 0.5) for (const z of cut(box(w, p.ua, a, w.v0 - 1, w.v1 + 1))) if (area(z) > 2) apts.push(mk(z, 0, wi, p.sec, false));
    const fd0 = apts.slice(n0).sort((x, y) => y.area - x.area)[0], n1 = apts.length;
    if (b < p.ub - 0.5) for (const z of cut(box(w, b, p.ub, w.v0 - 1, w.v1 + 1))) if (area(z) > 2) apts.push(mk(z, 0, wi, p.sec, false));
    const fd1 = apts.slice(n1).sort((x, y) => y.area - x.area)[0];
    const ax = axisV(w), sides: (1 | -1)[] = w.double ? [1, -1] : [(-w.court) as 1 | -1];
    // 05.11 (egasi): C torets kvartirasi — butun chuqurlikdagi uch oraligʻiga hovli tomondan yana bitta oraliq (yadro tegmasa)
    const nextL = (u: number, dir: 1 | -1): number => { const L = SS && wLines[wi].length ? wLines[wi].filter(x => dir > 0 ? x > u + 0.3 : x < u - 0.3).sort((x, y) => dir * (x - y)) : []; return L.length ? L[0] : u + dir * w.mw; };
    const cSide = (w.court || 1) as 1 | -1, cExt: { m0?: number; m1?: number } = {};
    const coreHit = (u0: number, u1: number) => [...coreIv(w, cSide), ...omborIv(w, cSide)].some(([c0, c1]) => c1 > Math.min(u0, u1) + 0.05 && c0 < Math.max(u0, u1) - 0.05);
    if (p.c0 && fd0) { const m = nextL(a, 1); if (m < b - w.mw * 0.9 && !coreHit(a, m)) cExt.m0 = m; }
    if (p.c1 && fd1) { const m = nextL(b, -1); if (m > a + w.mw * 0.9 && !coreHit(m, b) && (cExt.m0 == null || m > cExt.m0 + w.mw * 0.9)) cExt.m1 = m; }
    // 05.11 (egasi, 20:30): uchda BITTA kvartira — P (bir tomonga qoʻshimcha oraliq) yoki C (ikkala tomonga). P maydoni 2x/3x
    // chegarasidan kichik boʻlsa va C 3x dan ~15 % dan oshmasa — narigi tomonga ham bitta oraliq (C). AMALIYOT
    const oSide = (-cSide) as 1 | -1, oExt: { m0?: number; m1?: number } = {};
    if (w.double && !TORETS.split) {
      const dep = (sd: 1 | -1) => Math.abs((sd > 0 ? w.v1 : w.v0) - (ax + sd * W / 2));
      const oHit = (u0: number, u1: number) => [...coreIv(w, oSide), ...omborIv(w, oSide)].some(([c0, c1]) => c1 > Math.min(u0, u1) + 0.05 && c0 < Math.max(u0, u1) - 0.05);
      const pArea = (fd: RuleApt, u0: number, u1: number) => fd.area + Math.abs(u1 - u0) * dep(cSide);
      const lim2 = (target(2) + target(3)) / 2, lim3 = target(3) * 1.15;
      if (fd0 && cExt.m0 != null) { const m = nextL(a, 1), pa = pArea(fd0, a, cExt.m0); if (m < b - w.mw * 0.9 && !oHit(a, m) && pa < lim2 && pa + (m - a) * dep(oSide) <= lim3) oExt.m0 = m; }
      if (fd1 && cExt.m1 != null) { const m = nextL(b, -1), pa = pArea(fd1, cExt.m1, b); if (m > a + w.mw * 0.9 && !oHit(m, b) && (oExt.m0 == null || m > oExt.m0 + w.mw * 0.9) && pa < lim2 && pa + (b - m) * dep(oSide) <= lim3) oExt.m1 = m; }
    }
    for (const side of sides) {
      const vIn = ax + side * W / 2, vOut = side > 0 ? w.v1 : w.v0, depth = Math.abs(vOut - vIn); if (depth < 3 || b - a < 0.5) continue;
      const E: { m0?: number; m1?: number } = { ...(side === cSide ? cExt : side === oSide ? oExt : {}) };
      const BX = torBlind.get(p); if (BX && BX.side === side) { if (BX.end === 0) E.m0 = BX.to; else E.m1 = BX.to; if (BX.end === 0 && fd0) blindTor.add(fd0); if (BX.end === 1 && fd1) blindTor.add(fd1); }   // 07.12: berk qator boʻylab majburiy kengaytma
      const sa = E.m0 != null ? E.m0 : a, sb = E.m1 != null ? E.m1 : b;
      for (const [fd, u0, u1] of [[fd0, a, E.m0], [fd1, E.m1, b]] as [RuleApt | undefined, number | undefined, number | undefined][]) {
        if (!fd || u0 == null || u1 == null) continue;
        const ext = cut(box(w, u0, u1, Math.min(vIn, vOut) - 0.01, Math.max(vIn, vOut) + 0.01));
        // TORETS.split (sukut oʻchiq, 05.11 20:26 egasi rad etdi): ikki toʻgʻri toʻrtburchak kvartira: hovli tomoni (uch + qoʻshimcha oraliq) va narigi tomon + koridor
        // qoldigʻi (dahliz) (yuqori 1–3, pastki 1–2); narigi tomon < 28 m² boʻlsa (sayoz qanot) — bitta C/L kvartira (ikki fasad + torets)
        if (TORETS.split && side === cSide) {
          const ue0 = fd === fd0 ? p.ua : b, ue1 = fd === fd0 ? a : p.ub, vo = cSide > 0 ? w.v0 : w.v1;
          const pa = cut(box(w, ue0, ue1, cSide > 0 ? vo - 1 : vIn, cSide > 0 ? vIn : vo + 1)).filter(z => area(z) > 2).sort((x, y) => area(y) - area(x))[0];
          const pc = union([...cut(box(w, Math.min(ue0, u0), Math.max(ue1, u1), cSide > 0 ? vIn : vOut - 1, cSide > 0 ? vOut + 1 : vIn))]);
          if (pa && pc.length === 1 && area(pa) >= TOR_STUDIO && area(pc[0]) >= MIN_AREA[1] / NET_OF_GROSS && sharedAny(pa, secMop[p.sec] ?? []).len >= 0.9 && sharedAny(pc[0], secMop[p.sec] ?? []).len >= 0.9) { fd.ring = pa; fd.area = area(pa); fd.court = false; fd.torets = true; fd.rooms = 1; apts.push(mk(pc[0], 1, wi, p.sec, true)); continue; }
        }
        const u = union([fd.ring, ...ext]);
        if (u.length === 1) { if (!fd.torets) wantK.take(fd === fd0 ? (cExt.m0 != null && oExt.m0 != null ? 3 : 2) : (cExt.m1 != null && oExt.m1 != null ? 3 : 2)); fd.ring = u[0]; fd.area = area(u[0]); fd.court = false; fd.torets = true; }
      }
      if (sb - sa < 0.5) continue;
      // tasma oraligʻi minus yadrolar
      let ivs: [number, number][] = [[sa, sb]];
      for (const [c0, c1] of [...coreIv(w, side), ...omborIv(w, side)]) ivs = ivs.flatMap(([x, y]) => c1 <= x + 0.05 || c0 >= y - 0.05 ? [[x, y] as [number, number]] : [[x, c0], [c1, y]].filter(([m, n]) => n - m > 0.3) as [number, number][]);
      for (const [ia, ib] of ivs) {
        if (SS && wLines[wi].length) {
          // toʻr boʻyicha: oraliqlar — shu qanot oʻqlari; kvartira = butun oraliqlar soni (AMALIYOT: studiya 1, 1x 2, 2x 3, 3x 4 — maydon andozasidan)
          const L = [ia, ...wLines[wi].filter(u => u > ia + 0.3 && u < ib - 0.3), ib], m = L.length - 1; if (m < 1 || ib - ia < 0.5) continue;
          const bay = (ib - ia) / m, pk = pickBays(bay * depth, m);
          if (pk.length > 1) { const l = pk[pk.length - 1]; if ((L[m] - L[m - l.n]) * depth < MIN_AREA[1] / NET_OF_GROSS) { pk[pk.length - 2].n += l.n; pk.pop(); } }
          let acc = 0;
          pk.forEach(q => { const u = L[acc]; acc += q.n; const nx = L[acc]; for (const z of cut(box(w, u, nx, Math.min(vIn, vOut) - 0.01, Math.max(vIn, vOut) + 0.01))) if (area(z) > 2) apts.push(mk(z, q.k, wi, p.sec, side === w.court)); });
          continue;
        }
        const Lb = ib - ia, m = Math.round(Lb / w.mw); if (m < 1) continue;
        const pk = pickBays(w.mw * depth, m);
        if (pk.length > 1) { const l = pk[pk.length - 1]; if (l.n * w.mw * depth < MIN_AREA[1] / NET_OF_GROSS) { pk[pk.length - 2].n += l.n; pk.pop(); } }
        let u = ia, acc = 0;
        pk.forEach((q, i) => { acc += q.n; const nx = i === pk.length - 1 ? ib : ia + acc * Lb / m; for (const z of cut(box(w, u, nx, Math.min(vIn, vOut) - 0.01, Math.max(vIn, vOut) + 0.01))) if (area(z) > 2) apts.push(mk(z, q.k, wi, p.sec, side === w.court)); u = nx; });
      }
    }
    for (const z of cut(box(w, p.ua, p.ub, w.v0 - 1, w.v1 + 1)).flatMap(z => diff([z], apts.filter(x => x.sec === p.sec).map(x => x.ring)))) if (area(z) > 2) apts.push(mk(z, 0, wi, p.sec));
  }

  // 6) tekshiruv va tuzatish (seksiya ichida)
  const front = (ring: XY[]) => winCredit(ring, mods);
  const door = (a: RuleApt) => sharedAny(a.ring, secMop[a.sec] ?? []).len >= 0.9;
  const lit = (ring: XY[]) => { const f = front(ring); return f > 0 && area(ring) / f <= MAX_DEPTH; };
  // 07.12 (#907 bilan bir xil qoida): oddiy kvartira — 1-jadval (34-band) 1 xonali minimumi 28 m² netto (≈ 33 m² oʻqlar orasida, NET_OF_GROSS); torets — avvalgidek TOR_STUDIO
  const ok = (a: RuleApt) => door(a) && lit(a.ring) && area(a.ring) >= (a.torets ? TOR_STUDIO : MIN_AREA[1] / NET_OF_GROSS - 0.1);
  // shakl: choʻziq (eni:boʻyi > 1:3,2) yoki notekis (oʻrab turgan toʻrtburchakning < 70 %) — qoʻshni bilan birlashtirishga urinish
  const shapeOk = (q: XY[]) => { const o = obb2(q); return o.L / Math.max(0.1, o.S) <= 3.2 && area(q) / (o.L * o.S) >= 0.7; };
  // 06.12 (2-PR): mayda qoldiqni yutgan kvartira (L shakl) — keyingi bosqichda toʻr chizigʻida ikkiga boʻlib koʻriladi (avval bu faqat
  // «4 xonalilar koʻp» holatida splitAbove orqali tasodifan boʻlardi; 1-jadval boʻyicha qayta sanalgach 93 m² L kvartira 3x boʻlib qoladi)
  const merged = new Set<RuleApt>();
  for (let g = 0; g < 6; g++) {
    let changed = false;
    for (let i = apts.length - 1; i >= 0; i--) {
      const a = apts[i], bad = !ok(a), ugly = !bad && !shapeOk(a.ring); if (!bad && !ugly) continue;
      // shu seksiyadagi, eshigi bor, birlashganda yorugʻ qoladigan eng uzun chegarali qoʻshni
      const cands = apts.map((o, j) => ({ j, s: j === i || o.sec !== a.sec || !door(o) ? 0 : sharedEdge(a.ring, o.ring).len })).filter(c => c.s > 0.8).sort((x, y) => y.s - x.s);
      for (const c of cands) {
        // 07.12 (egasi: «burchak seksiyasining tashqi tomonini nega yopyapsan»): burchak seksiyasida eshiksiz boʻlak (tashqi burchak) qoldiq
        // boʻlib qolmasin — kattaroq birlashmaga ruxsat (keyingi bosqich uni toʻr chizigʻida ikki fasadli burchak kvartirasi + qoʻshniga boʻladi)
        const cap = bad && SECS[a.sec]?.corner ? target(4) * 1.9 : target(4) * 1.35;
        const u = union([apts[c.j].ring, a.ring]); if (u.length !== 1 || area(u[0]) > cap || !lit(u[0])) continue;
        if (ugly && (!shapeOk(u[0]) || area(u[0]) > target(4) * 1.1)) continue;   // shakl uchun birlashma faqat natija toʻgʻri va oʻlchovli boʻlsa
        apts[c.j].ring = u[0]; apts[c.j].area = area(u[0]); apts[c.j].rooms = 0; merged.add(apts[c.j]); apts.splice(i, 1); changed = true; break;
      }
    }
    if (!changed) break;
  }
  // juda katta (> 4x × 1,15) yoki notekis (L shaklidagi burchak) kvartira — modul chizigʻi boʻyicha ikkiga: ikkalasi ham
  // koridorga eshikli, yorugʻ, ≥ 28 m², toʻgʻri shaklli boʻlsa; maydonlar andozaga eng yaqin kesim tanlanadi
  const tgtErr = (A: number) => Math.min(...[1, 2, 3, 4].map(k => Math.abs(A - target(k)) / target(k)));
  for (let g = 0; g < 3; g++) {
    let changed = false;
    for (let i = apts.length - 1; i >= 0; i--) {
      const a = apts[i]; if (!ok(a)) continue;
      // 07.12: berk tomon boʻylab kengaytirilgan torets kvartirasi ataylab L shaklda — «xunuk» deb boʻlinmaydi, faqat katta boʻlsa
      const big = a.area > (splitAbove ?? target(4) * 1.15), ugly = !blindTor.has(a) && !shapeOk(a.ring), mg = !blindTor.has(a) && merged.has(a) && area(a.ring) / (obb2(a.ring).L * obb2(a.ring).S) < 0.9; if (!big && !ugly && !mg) continue;
      const o = obb2(a.ring), U = o.U, V: XY = [-U[1], U[0]], uu = a.ring.map(p => p[0] * U[0] + p[1] * U[1]), vv = a.ring.map(p => p[0] * V[0] + p[1] * V[1]);
      const u0 = Math.min(...uu), u1 = Math.max(...uu), v0 = Math.min(...vv), v1 = Math.max(...vv);
      const Pt = (u: number, v: number): XY => [U[0] * u + V[0] * v, U[1] * u + V[1] * v];
      const bx = (a0: number, a1: number, b0: number, b1: number): XY[] => [Pt(a0, b0), Pt(a1, b0), Pt(a1, b1), Pt(a0, b1)];
      let best: { p: XY[]; q: XY[]; e: number } | null = null;
      for (const ax of [0, 1]) {
        const lo = ax ? v0 : u0, hi = ax ? v1 : u1, D = ax ? V : U, w = wings[a.wing];
        // 05.11: koʻndalang kesim faqat konstruktiv oʻqda (kvartiralararo devor oʻqda)
        const onGrid = !!SS && !!w && wLines[a.wing]?.length > 0 && Math.abs(D[0] * w.U[0] + D[1] * w.U[1]) > 0.99;
        const ts = onGrid ? wLines[a.wing].map(u => { const q = P(w, u, w.v0); return q[0] * D[0] + q[1] * D[1]; }).filter(t => t >= lo + MOD * 0.9 && t <= hi - MOD * 0.9) : [];
        for (let t = lo + MOD * 0.9, ti = 0; onGrid ? ti < ts.length : t <= hi - MOD * 0.9; onGrid ? ti++ : (t += 0.55)) {
          if (onGrid) t = ts[ti];
          const A = ax ? bx(u0 - 1, u1 + 1, v0 - 1, t) : bx(u0 - 1, t, v0 - 1, v1 + 1), B = ax ? bx(u0 - 1, u1 + 1, t, v1 + 1) : bx(t, u1 + 1, v0 - 1, v1 + 1);
          const pa = inter([a.ring], [A]), pb = inter([a.ring], [B]); if (pa.length !== 1 || pb.length !== 1) continue;
          const ta: RuleApt = { ...a, ring: pa[0], area: area(pa[0]) }, tb: RuleApt = { ...a, ring: pb[0], area: area(pb[0]) };
          if (!ok(ta) || !ok(tb) || !shapeOk(pa[0]) || !shapeOk(pb[0])) continue;
          const e = tgtErr(ta.area) + tgtErr(tb.area);
          if (!best || e < best.e) best = { p: pa[0], q: pb[0], e };
        }
      }
      if (!best) continue;
      apts.splice(i, 1, { ...a, ring: best.p, area: area(best.p), rooms: 0 }, { ...a, ring: best.q, area: area(best.q), rooms: 0 }); changed = true;
    }
    if (!changed) break;
  }
  // 07.12 (egasi, 3-misol L chizmasi: «burchak joyi — ikkita kvartira, oʻrtada perpendikulyar devor bilan fasadga ulanadi; ikkinchi variantda
  // burchak fasad alohida bitta kvartira hududi»): toʻgʻri burchakli (90°) burchak seksiyasida tashqi burchak zonasi qayta boʻlinadi —
  // zona = A qanot tashqi tasmasidan bitta kvartira eni + burchak ustuni (B qanot tashqi tasmasi A ning tashqi fasadigacha) + B qanot
  // tashqi tasmasidan bitta kvartira eni; chegaralari konstruktiv oʻqlarda. Zonaga tushgan kvartiralar qayta kesiladi; qoldiq kvartira
  // shartlarni (eshik, yorugʻlik, maydon) bajarmasa — oʻzgarish bekor qilinadi (avvalgi reja qoladi)
  SECS.forEach((S, si) => {
    const J = corners[si]; if (!S.corner || !J) return; const A = wings[J.A], B = wings[J.B]; if (!A?.double || !B?.double || Math.abs(A.U[0] * B.U[0] + A.U[1] * B.U[1]) > 0.035) return;   // qanotlar oʻzaro 90° (tashqi burchakdagi kesik — mumkin)
    const dirOut = J.endA === 0 ? -1 : 1, uE = J.endA === 0 ? A.u0 : A.u1, uBo = J.uX + dirOut * W / 2;
    const vOut = J.sB > 0 ? A.v0 : A.v1, vCi = axisV(A) - J.sB * W / 2, vCo = axisV(A) + J.sB * W / 2;
    // bitta kvartira eni — oʻqlar (4,5–9 m); bir nechta nomzod: qoldiq kvartiralar shartlarni bajaradiganlari olinadi
    const near = (cands: number[], base: number, dir: number): number[] => cands.map(t => ({ t, d: (t - base) * dir })).filter(x => x.d >= 4.5 && x.d <= 9).sort((x, y) => Math.abs(x.d - 6.6) - Math.abs(y.d - 6.6)).map(x => x.t);
    // 07.12 (egasi: «tanlovga qarab — foizda 3x koʻproq boʻlsa 3x, 2x koʻproq boʻlsa ikkita yonma-yon 2x»): burchak kvartiralari turi —
    // miksdagi 2x / 3x / 4x dan eng katta ulushlisi (teng boʻlsa kattarogʻi); 1x burchakka berilmaydi
    const kc = [2, 3, 4].reduce((b, k) => ((mix[k - 1] ?? 0) >= (mix[b - 1] ?? 0) ? k : b), 2), tCol = target(Math.max(kc, (mix[2] ?? 0) > 0 ? 3 : 2));
    // chegaralar faqat konstruktiv oʻqlarda (T1) — mos oʻq boʻlmasa zona oʻzgartirilmaydi
    const uRc = J.endA === 0 ? J.bu1 : J.bu0, uTs = near([...(wLines[J.A] ?? []), uRc], uBo, -dirOut).filter((x, k, arr) => arr.findIndex(y => Math.abs(y - x) < 0.05) === k), vRs = near((wLines[J.B] ?? []).map(u => vOf(A, P(B, u, axisV(B)))), vCo, J.sB);
    if (!uTs.length || !vRs.length) return;
    const bxA = (u0: number, u1: number, v0: number, v1: number) => box(A, Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1));
    const blk = [...S.corr, ...S.stairs, ...S.lifts, ...S.halls, ...S.rooms, ...S.ombor, ...S.waste, ...S.xhall];
    let best: { keep: { i: number; ring: XY[] }[]; drop: number[]; fresh: RuleApt[]; e: number } | null = null;
    for (const uT of uTs) for (const vR of vRs) {
      const zone = diff(inter([r], union([bxA(uBo, uT, vOut, vCi), bxA(uE, uBo, vOut, vR)])), blk);
      if (zone.length !== 1 || area(zone[0]) < 2 * 33) continue;
      const Z = zone[0], mine = apts.map((a, i) => ({ a, i })).filter(x => x.a.sec === si && inter([x.a.ring], [Z]).reduce((t, q) => t + area(q), 0) > 1);
      if (!mine.length) continue;
      const keep: { i: number; ring: XY[] }[] = []; let bad = false;
      // 07.12 (04-misol, kesik burchak): zonadan qolgan boʻlak shartlarni bajarmasa (masalan, 5,6 m li tor qoldiq) — shu tasmadagi qoʻshni
      // kvartiraga qoʻshiladi (natija bitta toʻgʻri toʻrtburchak va shartlarni bajarsa); aks holda variant bekor
      for (const { a, i } of mine) { const d = diff([a.ring], [Z]).filter(q => area(q) > 1); if (!d.length) continue; if (d.length > 1) { bad = true; break; } const t: RuleApt = { ...a, ring: d[0], area: area(d[0]) };
        if (!ok(t)) {
          const nb = apts.map((o, j) => ({ o, j })).filter(x => x.o.sec === si && !mine.some(m => m.i === x.j) && !keep.some(k => k.i === x.j) && sharedEdge(d[0], x.o.ring).len >= 2.5)
            .map(x => ({ ...x, u: union([x.o.ring, d[0]]) })).filter(x => x.u.length === 1 && area(x.u[0]) / (obb2(x.u[0]).L * obb2(x.u[0]).S) > 0.97 && ok({ ...x.o, ring: x.u[0], area: area(x.u[0]) }))[0];
          if (!nb) { bad = true; break; }
          keep.push({ i: nb.j, ring: nb.u[0] }); continue;
        }
        keep.push({ i, ring: d[0] }); }
      if (bad) continue;
      const base = mine[0].a, mk2 = (ring: XY[]): RuleApt => ({ ...base, ring, area: area(ring), rooms: 0, torets: false, court: false, door: cen(ring), mods: [], wet: [], walls: [] });
      const opts: RuleApt[][] = [];
      // bitta (egasi 07.12, 10:01 chizmasi): faqat burchak kvadrati + A yoʻlagi uchidagi tasma (eshik A yoʻlagining uchidan) — alohida burchak
      // kvartirasi; zonaning qolgani (A tasmasidagi va B ustunidagi qismlar) — oddiy kvartiralar
      if (CORNER.flats === 'bitta') {
        const zc = diff(inter([Z], [bxA(uE, uBo, vOut, vCo)]), blk).filter(q => area(q) > 1), restZ = diff([Z], zc).filter(q => area(q) > 1);
        if (zc.length === 1) { const f = [mk2(zc[0]), ...restZ.map(mk2)]; opts.push(f); }
      }
      else {
        // 07.12 (egasi, 08/09-misollar ustidagi boʻlinish): ikki kvartira — devor B koridorining tashqi devori chizigʻida (uBo) davom etadi:
        // (1) «ustun» — burchak kvadrati bilan B qanotining tashqi tasmasi (ikki fasadli, katta: miksda 3x boʻlsa 3x), eshigi B koridoriga;
        // (2) «tasma» — A qanotining tashqi tasmasi, B koridori chizigʻidan uT gacha (2x), eshigi A koridoriga. Chiziqlar koridor devorlarining davomi.
        const col = inter([Z], [bxA(uE, uBo, vOut, vR)]).filter(q => area(q) > 1), band = inter([Z], [bxA(uBo, uT, vOut, vCi)]).filter(q => area(q) > 1);
        // ustun — miksda 3x boʻlsa 3x (egasi belgisi; 1-jadval: ≥ 64 m², maydoni katta boʻlsa ham 4x ga oʻtkazilmaydi), tasma — maydoni boʻyicha (2x / 1x)
        // 07.12 14:15 (egasi, 06/07-misollar: 15 × 6,7 m ustunga «4x»): toʻgʻri burchakli ustun — xonalar soni maydonidan (85 m² sof — 4x).
        // 07.12 15:07 (egasi, 01 va 04 chizmasi: «kvartirani burchakdagi devorga perpendikulyar boʻl»): kesik (qiya) burchakda ikki kvartira
        // chegarasi — koridorlar tutashuvining tashqi burchagidan qiya fasadga perpendikulyar devor; qiya fasad ikki kvartiraga boʻlinadi
        const rectCol = col.length === 1 && area(col[0]) / Math.max(1, obb2(col[0]).L * obb2(col[0]).S) > 0.97;
        if (rectCol && band.length === 1) opts.push([mk2(col[0]), mk2(band[0])]);
        else if (!rectCol) {
          let ch: [XY, XY] | null = null, cl = 0;
          for (let k = 0; k < Z.length; k++) { const p = Z[k], q = Z[(k + 1) % Z.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1) continue; const du = Math.abs((q[0] - p[0]) * A.U[0] + (q[1] - p[1]) * A.U[1]) / L; if (du > 0.2 && du < 0.98 && L > cl) { cl = L; ch = [p, q]; } }
          if (ch) {
            const L = cl, d: XY = [(ch[1][0] - ch[0][0]) / L, (ch[1][1] - ch[0][1]) / L], n: XY = [-d[1], d[0]], P0 = P(A, uBo, vCi), F = 500;
            const half = (sg: number): XY[] => [[P0[0] - n[0] * F, P0[1] - n[1] * F], [P0[0] + n[0] * F, P0[1] + n[1] * F], [P0[0] + n[0] * F + sg * d[0] * F, P0[1] + n[1] * F + sg * d[1] * F], [P0[0] - n[0] * F + sg * d[0] * F, P0[1] - n[1] * F + sg * d[1] * F]];
            const f1 = inter([Z], [half(1)]).filter(q => area(q) > 1), f2 = inter([Z], [half(-1)]).filter(q => area(q) > 1);
            if (f1.length === 1 && f2.length === 1) opts.push([mk2(f1[0]), mk2(f2[0])]);
          }
        }
      }
      for (const f of opts) { if (!f.every(ok)) continue; const e = CORNER.flats === 'bitta' ? Math.abs(f[0].area - 50) : f.length > 1 ? Math.abs(f[0].area - tCol) + Math.abs(f[1].area - target(2)) : 0; if (!best || e < best.e) best = { keep, drop: mine.map(x => x.i).filter(i => !keep.some(k => k.i === i)), fresh: f, e }; }
    }
    if (!best) return;
    for (const k of best.keep) { apts[k.i].ring = k.ring; apts[k.i].area = area(k.ring); apts[k.i].rooms = 0; }
    for (const i of [...best.drop].sort((x, y) => y - x)) apts.splice(i, 1);
    apts.push(...best.fresh);
  });
  // 07.12 (egasi, 02/09-misollar: «2x kvartirada koridor kvartira ichiga kirishi shart emas»): koridor uchi bitta kvartira bilan uch tomondan
  // oʻralgan boʻlsa (C/P oʻrash) — u boʻlak kvartiraning dahliziga qoʻshiladi, koridor kvartira chegarasida tugaydi; kvartira toʻgʻri toʻrtburchak
  for (const a of apts) {
    const S = SECS[a.sec]; if (!S || !S.corr.length) continue;
    const { U } = obb2(a.ring), V: XY = [-U[1], U[0]], pu = a.ring.map(p => p[0] * U[0] + p[1] * U[1]), pv = a.ring.map(p => p[0] * V[0] + p[1] * V[1]);
    const u0 = Math.min(...pu), u1 = Math.max(...pu), v0 = Math.min(...pv), v1 = Math.max(...pv), Q = (u: number, v: number): XY => [U[0] * u + V[0] * v, U[1] * u + V[1] * v];
    const rect = [Q(u0, v0), Q(u1, v0), Q(u1, v1), Q(u0, v1)], RA = (u1 - u0) * (v1 - v0);
    const notch = diff([rect], [a.ring], 'none').filter(q => area(q) > 0.3), sa = notch.reduce((t, q) => t + area(q), 0);
    if (!notch.length || sa > 8 || Math.abs(area(a.ring) + sa - RA) > 0.03 * RA) continue;
    // kemtik faqat MOP (koridor uchi, xoll) — zina, lift, boshqa kvartira yoki xona emas; seksiya MOP i kemtikka tegib turishi shart
    const others = [...SECS.flatMap(Z => [...Z.stairs, ...Z.lifts, ...Z.rooms, ...Z.ombor, ...Z.waste]), ...apts.filter(o => o !== a).map(o => o.ring)];
    if (inter(notch, others).reduce((t, q) => t + area(q), 0) > 0.2 || inter(notch, S.corr).reduce((t, q) => t + area(q), 0) < 0.3) continue;
    const ua = union([a.ring, ...notch]); if (ua.length !== 1 || area(ua[0]) < 0.97 * RA) continue;
    const mopN = diffK(secMop[a.sec], notch); if (sharedAny(ua[0], mopN).len < 0.9) continue;
    a.ring = ua[0]; a.area = area(ua[0]);
    SECS.forEach((Z, zi) => { Z.corr = diff(Z.corr, notch, 'none'); Z.halls = diff(Z.halls, notch, 'none'); Z.xhall = diff(Z.xhall, notch, 'none'); if (inter(secMop[zi], notch).length) secMop[zi] = diffK(secMop[zi], notch); });
  }
  // 07.12 (egasi: «oʻngdagi kvartira tekis toʻrtburchak; lift bilan orasida koridor qoʻysang mayli»): burchak seksiyasining qisqa qoʻli
  // (chokkacha ≤ 7,6 m) — bitta kvartira: ichidagi kvartira boʻlaklari, koridor va qoldiqlar shu bitta tekis toʻrtburchakka birlashadi
  const endFlats = new Set<RuleApt>();
  for (const z of endZones) {
    const E = z.ring; if (!E || area(E) < 30 || obb2(E).S < 5) continue;   // egasi: kvartiraning hech bir boʻlagi 3 m dan tor emas — tor tasma yigʻilmaydi
    if (inter([E], SECS.flatMap(Z => [...Z.stairs, ...Z.lifts])).reduce((t, q) => t + area(q), 0) > 0.5) continue;
    const inE = (q: XY[]) => inter([q], [E]).reduce((t, x) => t + area(x), 0);
    const keep: RuleApt[] = []; let bad = false;
    for (const a of apts) { const o = inE(a.ring); if (o < 0.5) { keep.push(a); continue; } if (o >= 0.9 * area(a.ring)) continue; const d = diff([a.ring], [E], 'none').filter(q => area(q) > 1); if (d.length !== 1) { bad = true; break; } keep.push({ ...a, ring: d[0], area: area(d[0]) }); }
    if (bad) continue;
    const S = SECS[z.sec]; let mopN = diffK(secMop[z.sec], [E]); if (sharedAny(E, mopN).len < 0.9) continue;
    apts.length = 0; apts.push(...keep);
    // yorugʻlik choʻntagi: kvartira halqasidan ayriladi (qolgani — bitta boʻlak, ≥ 30 m²), MOP ga qoʻshiladi
    let EF = E, pk: XY[] | null = null;
    if (z.pocket && area(z.pocket) > 2) { const d = diff([E], [z.pocket], 'none').filter(q => area(q) > 1); if (d.length === 1 && area(d[0]) >= 30) { EF = d[0]; pk = z.pocket; for (const pz of pockets) if (pz.ring === z.pocket) pz.used = true; } }
    const w0 = wings.findIndex(w => pointIn(cen(EF), w.ring)), fa: RuleApt = { rooms: 0, ring: EF, area: area(EF), door: cen(EF), mods: [], wet: [], walls: [], wing: Math.max(0, w0), sec: z.sec, endArm: true };
    apts.push(fa); endFlats.add(fa);
    SECS.forEach((Z, zi) => { Z.corr = diff(Z.corr, [E], 'none'); Z.halls = diff(Z.halls, [E], 'none'); Z.xhall = diff(Z.xhall, [E], 'none'); if (zi === z.sec || inter(secMop[zi], [E]).length) secMop[zi] = zi === z.sec ? mopN : diffK(secMop[zi], [E]); });
    if (pk) { const pq = inter([pk], [r]); S.halls.push(...pq); S.glaze.push(...pq); mopN = unionOuter([...secMop[z.sec], ...pq]); secMop[z.sec] = mopN; }
  }
  // 07.12 15:07 (egasi: «lift xolli uchun oyna»): qisqa qoʻl kvartirasi boʻlmagan burchak yadrosida — 2 m choʻntak qoʻshni (hovli tasmasidagi)
  // kvartiradan olinadi; qolgan kvartira shartlarni (eshik, yorugʻlik, maydon) bajarsa. Choʻntak ochiq (berk emas) fasadga chiqishi shart
  for (const pz of pockets) {
    if (pz.used) continue;
    for (const PK of [pz.ring, ...(pz.alt ? [pz.alt] : [])]) {
      if (sharedAny(PK, [r]).len < 1.5 || mods.some(m => m.blind && sharedAny([m.a, m.b, [(m.a[0] + m.b[0]) / 2 + (m.b[1] - m.a[1]) * 0.01, (m.a[1] + m.b[1]) / 2 - (m.b[0] - m.a[0]) * 0.01]], [PK]).len >= 0.9)) continue;
      if (inter([PK], SECS.flatMap(Z => [...Z.stairs, ...Z.lifts])).reduce((t, q) => t + area(q), 0) > 0.5) continue;
      const hits = apts.map((a, i) => ({ a, i })).filter(x => inter([x.a.ring], [PK]).reduce((t, q) => t + area(q), 0) > 0.5);
      // 07.12 kech (egasi, 07-misol: choʻntak qoʻshni seksiya kvartirasidan olinib, yongʻin devoridan oʻtib ketgan edi) — faqat oʻz seksiyasidan
      let good = hits.length > 0 && hits.every(h => h.a.sec === pz.sec); const nr: [number, XY[]][] = [];
      // qolgan kvartira — eshik, maydon va yorugʻlik (derazali modullar boʻyicha, ShNQ 2.08.01-24: chuqurlik ≤ 10,5 m — TAXMIN) shartlari
      for (const h of hits) { const d = diff([h.a.ring], [PK], 'none').filter(q => area(q) > 1); if (d.length !== 1 || !ok({ ...h.a, ring: d[0], area: area(d[0]) })) { good = false; break; } nr.push([h.i, d[0]]); }
      if (!good) continue;
      for (const [i, ring] of nr) { apts[i].ring = ring; apts[i].area = area(ring); apts[i].rooms = 0; pocketCut.add(apts[i]); }
      const S = SECS[pz.sec], pq = diff([PK], SECS.flatMap(Z => [...Z.stairs, ...Z.lifts, ...Z.rooms, ...Z.ombor]), 'none').filter(q => area(q) > 0.5);
      S.halls.push(...pq); S.glaze.push(...pq); secMop[pz.sec] = unionOuter([...secMop[pz.sec], ...pq]); pz.used = true; break;
    }
  }
  const rest: XY[][] = [];
  // yakuniy saralash: yorugʻlik chegarasi 10 % yumshoq (qiyshiq uchdagi kvartira 10,7 m chuqurlik uchun texnikka aylanmasin)
  const okFinal = (a: RuleApt) => { if (!SECS[a.sec]?.stairs.length) return ok(a); const f = pocketCut.has(a) ? Math.max(front(a.ring), sharedEdge(a.ring, r).len) : front(a.ring); return door(a) && area(a.ring) >= (a.torets ? TOR_STUDIO : MIN_AREA[1] / NET_OF_GROSS) && f > 0 && area(a.ring) / f <= MAX_DEPTH * (a.endArm ? 1.3 : 1.1); };   // 07.12: qisqa qoʻl kvartirasi ikki qarama-qarshi fasaddan yoritiladi (choʻntak fasadning 2 m ini oladi)   // zinasiz (arka ustidagi) boʻlakda — avvalgi qatʼiy qoida
  for (let i = apts.length - 1; i >= 0; i--) if (!okFinal(apts[i])) {
    // 07.12 (egasi: «katta maydon foydasizga chiqib ketyapti»): mayda (≤ 4 m²) qoldiq qoʻshni kvartiraga qoʻshiladi — burchak seksiyasida
    // tashqi burchak birlashtirilgach qoladigan 1–2 m² burchakchalar; qoʻshni: shu seksiyadagi, umumiy qirrasi eng uzun va natijasi bitta halqa
    const q = apts[i].ring, A = area(q);
    if (A <= 4) { const nb = apts.map((o, j) => ({ j, s: j === i || o.sec !== apts[i].sec ? 0 : sharedEdge(q, o.ring).len })).filter(c => c.s >= 0.9).sort((x, y) => y.s - x.s);
      let done = false; for (const c of nb) { const u = union([apts[c.j].ring, q]); if (u.length === 1) { apts[c.j].ring = u[0]; apts[c.j].area = area(u[0]); done = true; break; } }
      if (done) { apts.splice(i, 1); continue; } }
    rest.push(q); apts.splice(i, 1);
  }
  // 5.13 (ShNQ 2.01.02-04): seksiya qavatida kvartiralar > 500 m² — ikkinchi evakuatsiya zinasi. Birinchi zinadan eng uzoq,
  // koridorga tegib turgan kvartiraning koridor tomonidan zina oʻrni olinadi (qolgani kvartira boʻlib qolsa — kvartira, aks holda qoldiq)
  SECS.forEach((S, si) => {
    const aA = apts.filter(a => a.sec === si).reduce((t, a) => t + area(a.ring), 0); if (S.stairs.length >= 2 || !S.stairs.length) return;
    const c0 = cen(S.stairs[0]), mop = secMop[si];
    // 07.12 (egasi, 02/08/09-misollar: «ikkinchi zina burchakka emas — koridor oxiriga»): ikki yoʻnalishda derazali (burchak, torets)
    // kvartiralar nomzod emas — zina qanot uchiga yaqin oddiy (bir fasadli) kvartira oʻrnida, birinchisidan eng uzoqda
    const twoDir = (a: RuleApt) => { const ds = a.mods.map(k => mods[k]).filter(m => m && !m.blind).map(m => { const L = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1; return [(m.b[0] - m.a[0]) / L, (m.b[1] - m.a[1]) / L] as XY; }); return ds.some(x => ds.some(y => Math.abs(x[0] * y[1] - x[1] * y[0]) > 0.5)); };
    // masofa — MOP boʻylab yoʻl (0,5 m katakli toʻr, BFS), toʻgʻri chiziq emas: L da qarama-qarshi qoʻl uchi «yaqin» koʻrinmasin
    const mopD = (() => { const G = 0.5, xs = mop.flat().map(p => p[0]), ys = mop.flat().map(p => p[1]); if (!xs.length) return (_p: XY) => 0;
      const x0 = Math.min(...xs), y0 = Math.min(...ys), nx = Math.ceil((Math.max(...xs) - x0) / G) + 1, ny = Math.ceil((Math.max(...ys) - y0) / G) + 1;
      const ins = new Uint8Array(nx * ny), dist = new Float32Array(nx * ny).fill(Infinity);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const pt: XY = [x0 + (i + 0.5) * G, y0 + (j + 0.5) * G]; if (mop.some(q => pointIn(pt, q))) ins[j * nx + i] = 1; }
      const cell = (p: XY) => { let bi = -1, bd = Infinity; const ci = Math.floor((p[0] - x0) / G), cj = Math.floor((p[1] - y0) / G); for (let j = cj - 3; j <= cj + 3; j++) for (let i = ci - 3; i <= ci + 3; i++) { if (i < 0 || j < 0 || i >= nx || j >= ny || !ins[j * nx + i]) continue; const d = Math.hypot(x0 + (i + 0.5) * G - p[0], y0 + (j + 0.5) * G - p[1]); if (d < bd) { bd = d; bi = j * nx + i; } } return bi; };
      const st0 = cell(sharedAny(S.stairs[0], mop).mid), Q: number[] = []; if (st0 >= 0) { dist[st0] = 0; Q.push(st0); }
      for (let h = 0; h < Q.length; h++) { const c = Q[h], i = c % nx, j = (c - i) / nx; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue; const k = b * nx + a; if (!ins[k] || dist[k] <= dist[c] + G) continue; dist[k] = dist[c] + G; Q.push(k); } }
      return (p: XY) => { const k = cell(p); return k >= 0 && isFinite(dist[k]) ? dist[k] : Math.hypot(p[0] - c0[0], p[1] - c0[1]); }; })();
    // 07.12 (egasi: «koridorda masofa uzayotgan boʻlsa — zina koridor oxiriga; meʼyor boʻyicha kerak boʻlmasa — olib tashla»): ikkinchi zina
    // faqat kvartiralar > 500 m² (190-band) yoki eng uzoq kvartira eshigidan zinagacha masofa chegaradan oshsa (≥ 28 m — 12 m, 175; aks holda 25 m, 7-jadval)
    const farMax = !pnUA() && isTall(so?.topZ ?? 0) ? 12 : 25, far = Math.max(0, ...apts.filter(a => a.sec === si).map(a => mopD(sharedAny(a.ring, mop).mid)));
    // 190-band (01/2-13, 06.04.2026 tahriri): 500–550 m² da bitta zina — toʻliq manzilli yongʻin signalizatsiyasi va 188-band ochiq balkon/lodjiya
    // bilan (egasi 07.12 shu yoʻlni tanladi; tekshiruvda «koʻrib chiqish»); > 550 m² — ikkinchi zina koridor oxirida
    if (aA * 0.85 <= (pnUA() ? 499.9 : 550)) return;   // egasi 07.12: «2 ta zina kerak emas» — masofa (173/175) oshsa tekshiruv koʻrsatadi, zina qoʻshilmaydi
    void far; void farMax;
    const cand = apts.map((a, i) => ({ a, i, d: mopD(sharedAny(a.ring, mop).mid) })).filter(x => x.a.sec === si && sharedAny(x.a.ring, mop).len >= STAIR_W && !twoDir(x.a) && !endFlats.has(x.a)).sort((x, y) => y.d - x.d);
    // 07.11 (ShNQ 2.08.01-24, 325, 168-bandlar): ikkinchi zina avval koridordan fasadgacha (derazali) — kvartira chuqurligi ≤ 7,5 m boʻlsa;
    // bunday joy topilmasa — avvalgidek koridor yonida STAIR_W × STAIR_D
    const openTouch = (q: XY[]) => mods.some(m => !m.blind && sharedAny([m.a, m.b, [(m.a[0] + m.b[0]) / 2 + (m.b[1] - m.a[1]) * 0.01, (m.a[1] + m.b[1]) / 2 - (m.b[0] - m.a[0]) * 0.01]], [q]).len >= 0.9);
    const dFar = cand.length ? cand[0].d : 0;   // 07.12: faqat koridor oxiri yaqinida (eng uzoq masofaning ≥ 70 %) — burchak yoki yadro yonida emas
    for (const full of [true, false]) { let done = false;
    for (const { a, i, d: dC } of cand) {
      if (dC < 0.7 * dFar) break;
      // koridor bilan umumiy eng uzun qirra: uning birinchi zinadan uzoq uchida STAIR_W × STAIR_D
      let best: { p: XY; q: XY; l: number } | null = null;
      for (let k = 0; k < a.ring.length; k++) { const p = a.ring[k], q = a.ring[(k + 1) % a.ring.length], l = sharedAny([p, q, p], mop).len; if (l >= STAIR_W && (!best || l > best.l)) best = { p, q, l }; }
      if (!best) continue;
      let { p, q } = best; if (Math.hypot(p[0] - c0[0], p[1] - c0[1]) > Math.hypot(q[0] - c0[0], q[1] - c0[1])) [p, q] = [q, p];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
      let nx = -uy, ny = ux; const mid: XY = [q[0] - ux * STAIR_W / 2 + nx * 0.5, q[1] - uy * STAIR_W / 2 + ny * 0.5]; if (!pointIn(mid, a.ring)) { nx = -nx; ny = -ny; }
      const dMax = Math.max(...a.ring.map(z => (z[0] - q[0]) * nx + (z[1] - q[1]) * ny)), SD = full ? dMax + 0.02 : Math.min(SL, dMax);
      // 06.12: chuqurlik chegarasi 7,5 → 9 m (17–18 m qanot, 7,7–8,2 m tasma): katak uzunroq — maydoncha kengroq, zina fasadda derazali (168-band);
      // avval bunday tasmada zina koridor yonidagi 2,8 × 2,8 kemtik boʻlib, qoʻshni kvartira L shaklga tushardi (umumiy xona 34 m²)
      if (full && (dMax < SL - 0.05 || dMax > 9.0)) continue;   // 07.12: andoza zina (SL) sigʻmasa — boshqa nomzod
      // 06.12 (bitta seksiya 42 m — ikkinchi zina endi odatiy): kesim konstruktiv oʻqda (T1) — zina uchidan eng yaqin oʻqgacha
      // (≥ 2,8 m, ≤ 7,6 m); oʻq zinadan uzoqroq (karkas 5,65–7,4 m oraligʻi) boʻlsa — oraliqning qolgani texnik xona (zina yonida)
      const w2 = wings[a.wing], uq = w2 ? uOf(w2, q) : 0, sgn = w2 ? (Math.sign(uOf(w2, p) - uq) || 1) : 1;
      const axT = w2 && SS && wLines[a.wing]?.length ? wLines[a.wing].map(x => (x - uq) * sgn).filter(t => t >= STAIR_W - 0.05 && t <= 7.6).sort((x, y) => x - y)[0] : undefined;
      const cutW = axT ?? STAIR_W, techW = cutW - STAIR_W >= 1.2 ? cutW - STAIR_W : 0, stW = STAIR_W, xW = cutW - techW - STAIR_W;   // 07.12: zina eni andoza (2,8 m); < 1,2 m ortiqcha — xoll
      const st: XY[] = [[q[0] - ux * stW, q[1] - uy * stW], q, [q[0] + nx * SD, q[1] + ny * SD], [q[0] - ux * stW + nx * SD, q[1] - uy * stW + ny * SD]];
      const stIn = inter([st], [a.ring]); if (!stIn.length || area(stIn[0]) < stW * Math.min(SD, dMax) * 0.9) continue;
      if (full && !openTouch(stIn[0])) continue;
      const tq: XY = [q[0] - ux * stW, q[1] - uy * stW], tech: XY[][] = techW ? inter([[[tq[0] - ux * techW, tq[1] - uy * techW], tq, [tq[0] + nx * SD, tq[1] + ny * SD], [tq[0] - ux * techW + nx * SD, tq[1] - uy * techW + ny * SD]]], [a.ring]).filter(z => area(z) > 1) : [];
      const xq: XY = [q[0] - ux * stW, q[1] - uy * stW], xh: XY[][] = !techW && xW > 0.25 ? inter([[[xq[0] - ux * xW, xq[1] - uy * xW], xq, [xq[0] + nx * SD, xq[1] + ny * SD], [xq[0] - ux * xW + nx * SD, xq[1] - uy * xW + ny * SD]]], [a.ring]).filter(z => area(z) > 0.5) : [];
      const restA = diff([a.ring], [stIn[0], ...tech, ...xh], 'none').sort((x, y) => area(y) - area(x));
      const na: RuleApt = { ...a, ring: restA[0] ?? a.ring, area: restA[0] ? area(restA[0]) : 0, rooms: 0 };
      // 08.11: fasadgacha zina kvartirani yoʻqotmasin — qolgan qismi kvartira boʻlib qolmasa, keyingi nomzod
      // qolgan qismi toʻla kvartira (ichki reja sigʻsin); boʻlmasa — qoʻshni kvartiraga qoʻshiladi (egasi, 09: «kvartira zina hisobiga surilib, kengayadi»)
      let mergeTo = -1;
      if (full && !(restA[0] && ok(na) && na.area >= 36 && obb2(restA[0]).S >= 5.2)) {
        if (!restA[0]) continue;
        const nbs = apts.map((o, j) => ({ j, l: j === i || o.sec !== si ? 0 : sharedEdge(restA[0], o.ring).len })).filter(x => x.l >= 2).sort((x, y) => y.l - x.l);
        for (const nbx of nbs) { const u = union([apts[nbx.j].ring, restA[0]]); if (u.length === 1 && area(u[0]) <= target(4) * 1.3 && shapeOk(u[0])) { mergeTo = nbx.j; break; } }
        if (mergeTo < 0) continue;
      }
      // 07.12: andoza oʻlcham — zina fasad tomonda SL uzunlikda, koridor tomonidagi ortiqcha — xoll (tambur, MOP)
      const h0 = SD - SL; let stF = stIn[0];
      if (full && h0 > 0.25) { const cutL: XY[] = [[q[0] - ux * stW, q[1] - uy * stW], q, [q[0] + nx * h0, q[1] + ny * h0], [q[0] - ux * stW + nx * h0, q[1] - uy * stW + ny * h0]];
        const hz = inter([stIn[0]], [cutL]), sz = diff([stIn[0]], [cutL], 'none').sort((x, y) => area(y) - area(x)); if (hz.length && sz.length) { stF = sz[0]; const e = 0.03, hzE: XY[] = [[q[0] - ux * stW - nx * e, q[1] - uy * stW - ny * e], [q[0] - nx * e, q[1] - ny * e], [q[0] + nx * h0, q[1] + ny * h0], [q[0] - ux * stW + nx * h0, q[1] - uy * stW + ny * h0]]; S.halls.push(hzE); S.tambur.push(hzE); secMop[si] = unionOuter([...secMop[si], hzE]); } }   // koridorga 3 sm kirib turadi — MOP bitta boʻlak
      S.stairs.push(stF); S.rooms.push(...tech); if (xh.length) { const xhE = xh.map(z => z.map(p => [p[0] - nx * 0.03 * ((p[0] - q[0]) * nx + (p[1] - q[1]) * ny < 0.05 ? 1 : 0), p[1] - ny * 0.03 * ((p[0] - q[0]) * nx + (p[1] - q[1]) * ny < 0.05 ? 1 : 0)] as XY)); S.halls.push(...xhE); secMop[si] = unionOuter([...secMop[si], ...xhE]); }
      if (mergeTo >= 0) { const u = union([apts[mergeTo].ring, restA[0]])[0]; apts[mergeTo] = { ...apts[mergeTo], ring: u, area: area(u), rooms: 0 }; apts.splice(i, 1); }
      else if (restA[0] && ok(na)) apts[i] = na; else { apts.splice(i, 1); if (restA[0]) rest.push(restA[0]); }
      for (const z of restA.slice(1)) if (area(z) > 0.5) rest.push(z);
      done = true; break;
    }
    if (done) break; }
  });
  // yongʻin devorlari (seksiyalar orasida)
  const fireWalls: XY[][] = [];
  for (const p of parts) { const w = wings[p.wing]; if (p.k0 === 'wall') fireWalls.push(box(w, p.ua, p.ua + 0.1, w.v0, w.v1)); if (p.k1 === 'wall') fireWalls.push(box(w, p.ub - 0.1, p.ub, w.v0, w.v1)); }
  // 07.12 15:07 (egasi: «lift xolli uchun oyna ochsa boʻladi»): yoʻlak derazasi pol yuzasining 1:16 iga yetmasa (ShNQ 2.08.01-24, 325, 328),
  // MOP ning ochiq (berk boʻlmagan) fasaddagi qismi poldan shiftgacha oynalanadi (balandligi 2,4 m, oddiy deraza 1,5 m — ANDOZA, planChecks bilan bir xil)
  SECS.forEach((S, s) => {
    const M = secMop[s]; if (!M?.length) return;
    const fl = M.reduce((t, q) => t + area(q), 0);
    const seg = (m: FacadeMod): XY[] => [m.a, m.b, [(m.a[0] + m.b[0]) / 2 + (m.b[1] - m.a[1]) * 0.01, (m.a[1] + m.b[1]) / 2 - (m.b[0] - m.a[0]) * 0.01]];
    let wa = 0;
    for (const m of mods) { if (m.blind) continue; const e = sharedAny(seg(m), M); if (e.len < 0.9) continue; const g = S.glaze.length ? Math.min(e.len, sharedAny(seg(m), S.glaze).len) : 0; wa += g * 2.4 + (e.len - g) * 1.5; }
    if (wa >= fl / 16 - 1e-6) return;
    for (const q of M) if (!S.glaze.includes(q) && mods.some(m => !m.blind && sharedEdge(seg(m), q).len >= 0.9)) S.glaze.push(q);
    wa = 0; for (const m of mods) { if (m.blind) continue; const e = sharedAny(seg(m), M); if (e.len < 0.9) continue; const g = Math.min(e.len, sharedAny(seg(m), S.glaze).len); wa += g * 2.4 + (e.len - g) * 1.5; }
    if (wa >= fl / 16 - 1e-6 || !S.stairs.length) return;
    // 07.12 kech (egasi, 07-misol): xoll fasadga chiqmasa — yoʻlak uchi derazasi (174-band): MOP ga tegib turgan oʻz seksiyasidagi kvartiradan
    // MOP bilan umumiy oraliq chekkasida 2,2 m enli tasma qarama-qarshi ochiq fasadgacha olinadi (oyna poldan shiftgacha). Qolgan kvartira
    // shartlarni bajarsa va oyna 1:16 ga yetsa; eng kichik, teng boʻlsa liftlarga yaqin tasma
    {
      let best: { i: number; rest: XY[]; strip: XY[]; sc: number } | null = null;
      const lc = S.lifts.length ? cen(S.lifts[0]) : cen(S.stairs[0]);
      apts.forEach((a, i) => {
        if (a.sec !== s) return;
        const R = a.ring, n = R.length, c = cen(R);
        for (let k = 0; k < n; k++) {
          const p = R[k], q = R[(k + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 2.2) continue;
          const e: XY = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; let nv: XY = [-e[1], e[0]]; if ((c[0] - p[0]) * nv[0] + (c[1] - p[1]) * nv[1] < 0) nv = [-nv[0], -nv[1]];
          const onM = (t: number) => { const u: XY = [p[0] + e[0] * t, p[1] + e[1] * t], w: XY = [u[0] + e[0] * 2.2, u[1] + e[1] * 2.2]; return sharedAny([u, w, [(u[0] + w[0]) / 2 + (w[1] - u[1]) * 0.001, (u[1] + w[1]) / 2 - (w[0] - u[0]) * 0.001]], M).len >= 2.15; };
          // tasma butun eni bilan MOP ga tegishi shart (yoʻlakdan fasadgacha): MOP bilan umumiy oraliqning ikki chekkasi sinanadi
          const ts: number[] = []; for (let t = 0; t <= L - 2.2 + 1e-6; t += 0.1) if (onM(t)) ts.push(t);
          if (!ts.length) continue;
          for (const t0 of [...new Set([ts[0], ts[ts.length - 1]])]) {
            const a0: XY = [p[0] + e[0] * t0, p[1] + e[1] * t0], a1: XY = [a0[0] + e[0] * 2.2, a0[1] + e[1] * 2.2];
            const big: XY[] = [a0, a1, [a1[0] + nv[0] * 30, a1[1] + nv[1] * 30], [a0[0] + nv[0] * 30, a0[1] + nv[1] * 30]];
            const st = inter([big], [R]).filter(x => area(x) > 0.5); if (st.length !== 1 || area(st[0]) > 18) continue;
            if (!mods.some(m => !m.blind && sharedEdge(seg(m), st[0]).len >= 2.0)) continue;
            // boshqa kvartiraga tegmasin (aks holda uning eshigi tasmaga koʻchib, ichki reja buziladi)
            if (apts.some((o, j) => j !== i && sharedEdge(st[0], o.ring).len >= 0.9)) continue;
            const rs = diff([R], [st[0]], 'none').filter(x => area(x) > 1); if (rs.length !== 1 || !ok({ ...a, ring: rs[0], area: area(rs[0]) })) continue;
            const M2 = unionOuter([...M, st[0]]), fl2 = M2.reduce((t, x) => t + area(x), 0), G2 = [...S.glaze, st[0]];
            let w2 = 0; for (const m of mods) { if (m.blind) continue; const ee = sharedAny(seg(m), M2); if (ee.len < 0.9) continue; const g = Math.min(ee.len, sharedAny(seg(m), G2).len); w2 += g * 2.4 + (ee.len - g) * 1.5; }
            if (w2 < fl2 / 16 - 1e-6) continue;
            // eng kichik tasma, teng boʻlsa — lift xolliga yaqini (egasi: «lift xoll uchun oyna»)
            const cs = cen(st[0]), sc = area(st[0]) + 0.5 * Math.hypot(cs[0] - lc[0], cs[1] - lc[1]);
            if (!best || sc < best.sc) best = { i, rest: rs[0], strip: st[0], sc };
          }
        }
      });
      const B = best as { i: number; rest: XY[]; strip: XY[]; sc: number } | null;
      if (B) { const a = apts[B.i]; a.ring = B.rest; a.area = area(B.rest); a.rooms = 0; pocketCut.add(a); S.halls.push(B.strip); S.glaze.push(B.strip); secMop[s] = unionOuter([...M, B.strip]); return; }
    }
    // xoll baribir derazasiz — 173-band: eng uzoq kvartira eshigidan zinagacha ≤ 12 m (uzoqdagisi qoʻshnisiga qoʻshiladi)
    mergeFarFlats(apts, s, M, S.stairs, target(4) * 1.15);
  });
  const sections: RuleSection[] = SECS.map((S, s) => ({ mop: secMop[s], stairs: S.stairs, lifts: S.lifts, apts: apts.map((a, i) => a.sec === s ? i : -1).filter(i => i >= 0), corridorLen: S.corr.reduce((t, q) => t + area(q), 0) / W, corner: S.corner, ...(S.tambur.length ? { tambur: S.tambur } : {}), ...(S.glaze.length ? { glaze: S.glaze } : {}), ...(S.entry?.length ? { entry: S.entry } : {}) }));
  const mop = secMop.flat(), stairs = SECS.flatMap(S => S.stairs), lifts = SECS.flatMap(S => S.lifts);
  const rooms: PlanRoom[] = SECS.flatMap((S, s) => [...S.rooms.map(q => ({ ring: q, kind: 'texnik' as RoomKind, sec: s, door: cen(q) })), ...S.ombor.map(q => ({ ring: q, kind: 'ombor' as RoomKind, sec: s, door: roomDoorHint.get(q) ?? cen(q), ...(roomDoorHint.has(q) ? { doorFix: true } : {}) })), ...S.waste.map(q => ({ ring: q, kind: 'texnik' as RoomKind, sec: s, door: cen(q) }))]);
  for (const z of voidsAll) { const q = inter([z], [r]).filter(x => area(x) > 0.05); rest.push(...q); }
  const plan: RulePlan = { kind: wings.every(w => w.double) ? 'ikki' : wings.every(w => !w.double) ? 'bir' : 'aralash', stairs, lifts, mop, apts, sections, fireWalls, rest, rooms, corridorLen: Math.max(0, ...sections.map(s => s.corridorLen)), corridorW: W };
  // 07.12: lift eshigi — lift oldi xolliga (S.halls) qaragan, oldida MOP eng chuqur boʻlgan qirra; koridor faqat xoll boʻlmasa
  {
    const halls = SECS.flatMap(S => [...S.halls, ...S.xhall]), corr = SECS.flatMap(S => S.corr);
    const pin = (p: XY, q: XY[]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > p[1]) !== (q[j][1] > p[1]) && p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
    const inMop = (p: XY) => mop.some(q => pin(p, q)) || halls.some(q => pin(p, q));
    plan.liftDoors = lifts.map(lf => { const hnt = liftDoorHint.get(lf); if (hnt) return hnt;
      const c = cen(lf); let best: [XY, XY] = [lf[0], lf[1 % lf.length]], bs = -1;
      for (let i = 0; i < lf.length; i++) {
        const a = lf[i], b = lf[(i + 1) % lf.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
        const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let n: XY = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; if ((m[0] - c[0]) * n[0] + (m[1] - c[1]) * n[1] < 0) n = [-n[0], -n[1]];
        const shH = halls.reduce((t, q) => t + sharedEdge([a, b], q).len, 0), shC = corr.reduce((t, q) => t + sharedEdge([a, b], q).len, 0);
        let dep = 0; for (let t = 0.15; t <= 4; t += 0.15) { if (!inMop([m[0] + n[0] * t, m[1] + n[1] * t])) break; dep = t; }
        const sc = (shH >= 0.6 * L ? 2 : shH + shC >= 0.6 * L ? 1 : 0) * 100 + dep * 10 + shH + shC;
        if (sc > bs) { bs = sc; best = [a, b]; }
      }
      return best;
    });
  }
  if (shortN) plan.shortStairs = shortN;
  plan.liftRule = LR; if (liftShort) plan.liftShort = liftShort; plan.secMax = SEC_MAX;
  // 12.11: torets kvartirasi xonalari soni miksdagi eng katta turdan oshmaydi (masalan, faqat 2 xonali miks — P/C ham 2 xonali)
  // 11.12: 3 ham yoziladi (torets uchun sukut bilan bir xil) — qoldiqni olgan uch kvartirasi (grown) 4x boʻlishi faqat miksda 4x boʻlsa
  { const kM = mix.reduce((m, v, i) => (v > 0 ? i + 1 : m), 0); if (kM > 0 && kM < 4) plan.kMax = kM; }
  if (SS) { plan.axisLines = wings.flatMap((w, wi) => wLines[wi].map(u => [P(w, u, w.v0), P(w, u, w.v1)] as [XY, XY])); plan.axisCores = wings.flatMap((w, wi) => wCores[wi].map(([c0, c1]) => [[P(w, c0, w.v0), P(w, c0, w.v1)], [P(w, c1, w.v0), P(w, c1, w.v1)]] as [[XY, XY], [XY, XY]])); }
  plan.rest.push(...diff([r], [...mop, ...stairs, ...lifts, ...apts.map(a => a.ring), ...rest, ...fireWalls, ...rooms.map(q => q.ring)], 'none').filter(q => area(q) > 1.5));
  finishPlan(plan, mods, size);
  return plan;
}

/** 07.12 (mebel sinovi: «yoʻl toʻsilgan» zaxira rejalar): kvartira konturidagi ingichka (< 0,65 m) va kichik (< 4 m²) boʻrtma — qoʻshni
 *  kesimlardan qolgan tasma (0,03–0,6 m) — botiq uchdan oʻtgan kesim boʻyicha ajratiladi; kvartira toʻgʻriroq qoladi, boʻlak qoldiqqa */
function trimSlivers(ring0: XY[], keep: (q: XY[]) => boolean): { ring: XY[]; cut: XY[][] } | null {
  let r = ring0; const cut: XY[][] = [];
  for (let g = 0; g < 4; g++) {
    const n = r.length; if (n < 5) break; let done = false;
    for (let i = 0; i < n && !done; i++) {
      const a = r[(i - 1 + n) % n], b = r[i], c = r[(i + 1) % n], cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (signedArea(r) > 0 ? cr >= -1e-6 : cr <= 1e-6) continue;   // qavariq uch
      if ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > Math.abs(cr) * 1.74) continue;   // 23.12: salgina egilish (≤ 30°) — yoysimon fasad yoki yoʻlak devori, boʻrtma emas
      for (const [dx, dy] of [[b[0] - a[0], b[1] - a[1]], [b[0] - c[0], b[1] - c[1]]]) {
        const l = Math.hypot(dx, dy); if (l < 1e-6) continue; const u: XY = [dx / l, dy / l], nn: XY = [-u[1], u[0]], B = 1e3;
        const hp = (sg: number): XY[] => [[b[0] - u[0] * B, b[1] - u[1] * B], [b[0] + u[0] * B, b[1] + u[1] * B], [b[0] + u[0] * B + nn[0] * B * sg, b[1] + u[1] * B + nn[1] * B * sg], [b[0] - u[0] * B + nn[0] * B * sg, b[1] - u[1] * B + nn[1] * B * sg]];
        const P1 = inter([r], [hp(1)]).filter(q => area(q) > 1e-4), P2 = inter([r], [hp(-1)]).filter(q => area(q) > 1e-4);
        if (P1.length + P2.length !== 2 || !P1.length || !P2.length) continue;
        const [big, sm] = area(P1[0]) >= area(P2[0]) ? [P1[0], P2[0]] : [P2[0], P1[0]], o = obb2(sm);
        if (o.S >= 0.65 || area(sm) >= 4 || area(big) < 0.85 * area(r) || !keep(big)) continue;   // eshik (MOP bilan ≥ 0,9 m) qolishi shart
        r = signedArea(big) > 0 === signedArea(r) > 0 ? big : [...big].reverse(); cut.push(sm); done = true; break;
      }
    }
    if (!done) break;
  }
  return cut.length ? { ring: r, cut } : null;
}
/** 07.12: torets kvartirasining kirish eshigi fasadga perpendikulyar yon devorda va fasadga juda yaqin (< 3 m — old xona tasmasi ichida)
 *  boʻlsa — shu umumiy (MOP) kesma boʻylab xizmat tasmasi (old xonalar orqasi, ≥ 3 m) oʻrtasiga suriladi (dahliz va sanuzel xonalar orqasida) */
function sideDoorBack(a: RuleApt, mop: XY[][], mods: FacadeMod[]): XY | null {
  const m0 = a.mods.map(i => mods[i]).find(m => m && !m.blind); if (!m0) return null;
  const dx = m0.b[0] - m0.a[0], dy = m0.b[1] - m0.a[1], l = Math.hypot(dx, dy); if (l < 0.3) return null;
  const U: XY = [dx / l, dy / l]; let N: XY = [-U[1], U[0]]; const c = cen(a.ring); if ((c[0] - m0.a[0]) * N[0] + (c[1] - m0.a[1]) * N[1] < 0) N = [-N[0], -N[1]];
  const dv = (p: XY) => (p[0] - m0.a[0]) * N[0] + (p[1] - m0.a[1]) * N[1];
  if (dv(a.door) >= 3.0) return null;
  const Dm = Math.max(...a.ring.map(dv)), tgt = Dm - 3.4 < 2.0 ? Dm : Math.max(3.0, (3.4 + Dm) / 2);   // xizmat tasmasi (old xonalar orqasi) oʻrtasi; sayoz (< 2 m) boʻlsa — orqa burchakka yaqin
  const onB = (p: XY) => mop.some(q => q.some((s0, k) => { const s1 = q[(k + 1) % q.length], ex = s1[0] - s0[0], ey = s1[1] - s0[1], L2 = ex * ex + ey * ey || 1, t = ((p[0] - s0[0]) * ex + (p[1] - s0[1]) * ey) / L2; return t >= -1e-6 && t <= 1 + 1e-6 && Math.hypot(p[0] - s0[0] - ex * t, p[1] - s0[1] - ey * t) < 0.03; }));
  for (let k = 0; k < a.ring.length; k++) {
    const p = a.ring[k], q = a.ring[(k + 1) % a.ring.length], ex = q[0] - p[0], ey = q[1] - p[1], L = Math.hypot(ex, ey); if (L < 1.2) continue;
    const e: XY = [ex / L, ey / L]; if (Math.abs(e[0] * U[0] + e[1] * U[1]) > 0.2) continue;   // fasadga perpendikulyar qirra
    const t0 = (a.door[0] - p[0]) * e[0] + (a.door[1] - p[1]) * e[1]; if (t0 < -0.05 || t0 > L + 0.05 || Math.hypot(p[0] + e[0] * t0 - a.door[0], p[1] + e[1] * t0 - a.door[1]) > 0.05) continue;
    let best: XY | null = null;
    for (let t = 0.45; t <= L - 0.45 + 1e-6; t += 0.1) { const x: XY = [p[0] + e[0] * t, p[1] + e[1] * t]; if (dv(x) < 3.0 || !onB(x) || !onB([x[0] - e[0] * 0.45, x[1] - e[1] * 0.45]) || !onB([x[0] + e[0] * 0.45, x[1] + e[1] * 0.45])) continue; if (!best || Math.abs(dv(x) - tgt) < Math.abs(dv(best) - tgt)) best = x; }
    return best;
  }
  return null;
}
/** 08.12 (egasi, 1-bosqich): evakuatsiya yoʻli — MOP (yoʻlak, xoll, tambur) ichidagi eng qisqa yoʻl (koʻrinish grafi + Dijkstra).
 *  Avval global oʻqlarda Manxetten masofa olinardi: burilgan binoda 1,4 martagacha oshib ketar, U / burchak koridorida aylanib oʻtishni
 *  sezmasdi. Nuqta «ichida» — MOP halqalaridan birining ichida yoki chegarasidan ≤ 6 sm (eshiklar devor ustida turadi).
 *  Manbalardan (zina eshiklari) bir marta hisoblanadi; har kvartira eshigi uchun — koʻrinadigan tugunlar orqali. Yoʻl topilmasa — null. */
export function mopPaths(rings: XY[][], sources: XY[]): (p: XY) => number | null {
  const R = rings.filter(r => r.length >= 3); if (!R.length || !sources.length) return () => null;
  const TOL = 0.06, STEP = 0.2, hy = (x: number, y: number) => Math.sqrt(x * x + y * y);   // 22.12 (tezlik): Math.hypot oʻnlab marta sekin
  const nearRing = (q: XY, r: XY[]) => r.some((a, k) => { const b = r[(k + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)); return hy(a[0] + t * dx - q[0], a[1] + t * dy - q[1]) <= TOL; });
  // 12.12 kech (tezlik, T chiqigʻi seksiyasi: 50 s → …): halqa gabariti (± TOL) oldi tekshiruvi — natija oʻzgarmaydi
  const BB = R.map(r => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of r) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; } return [x0 - TOL, y0 - TOL, x1 + TOL, y1 + TOL]; });
  const inR = (q: XY, k: number) => { const bb = BB[k]; return q[0] >= bb[0] && q[0] <= bb[2] && q[1] >= bb[1] && q[1] <= bb[3] && (pointIn(q, R[k]) || nearRing(q, R[k])); };
  const ins = (q: XY) => { for (let k = 0; k < R.length; k++) if (inR(q, k)) return true; return false; };
  // qavariq halqa ichidagi (yoki TOL chegarasidagi) ikki nuqta orasidagi kesma ham shu halqada — namunalarsiz koʻrinadi
  const cvx = R.map(r => { let sg = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], c = r[(i + 2) % r.length], cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(cr) < 1e-9) continue; if (sg === 0) sg = Math.sign(cr); else if (Math.sign(cr) !== sg) return false; } return true; });
  const vis = (a: XY, b: XY) => {
    for (let k = 0; k < R.length; k++) if (cvx[k] && inR(a, k) && inR(b, k)) return true;
    const L = hy(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / STEP)); for (let k = 1; k < n; k++) { const t = k / n; if (!ins([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false; } return true; };
  const V: XY[] = []; for (const r of R) for (const v of r) if (!V.some(w => hy(w[0] - v[0], w[1] - v[1]) < 0.02)) V.push(v);
  const S = sources.filter(ins); if (!S.length) return () => null;
  const dist = (a: XY, b: XY) => hy(b[0] - a[0], b[1] - a[1]);
  // eng yaqin koʻrinadigan manba — masofa boʻyicha tartibda birinchi koʻringani (min bilan bir xil natija, vis kam chaqiriladi)
  const nearestVis = (v: XY) => { const o = S.map(c => [dist(c, v), c] as [number, XY]).sort((x, y) => x[0] - y[0]); for (const [d, c] of o) if (vis(c, v)) return d; return Infinity; };
  const D = V.map(nearestVis);
  const done = V.map(() => false);
  for (;;) {
    let i = -1; for (let k = 0; k < V.length; k++) if (!done[k] && D[k] < Infinity && (i < 0 || D[k] < D[i])) i = k;
    if (i < 0) break; done[i] = true;
    for (let k = 0; k < V.length; k++) if (!done[k]) { const w = D[i] + dist(V[i], V[k]); if (w < D[k] - 1e-9 && vis(V[i], V[k])) D[k] = w; }
  }
  const QM = new Map<string, number | null>();   // 12.12 kech (tezlik): bir xil eshik nuqtasi qayta soʻralsa
  return (p: XY) => {
    const qk = `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`, hit = QM.get(qk); if (hit !== undefined) return hit;
    let res: number | null = null;
    if (ins(p)) {
      let best = nearestVis(p);
      for (let k = 0; k < V.length; k++) if (D[k] < Infinity && D[k] + dist(p, V[k]) < best && vis(p, V[k])) best = D[k] + dist(p, V[k]);
      res = best < Infinity ? best : null;
    }
    QM.set(qk, res); return res;
  };
}
/** 07.12: derazasiz xollli seksiya (ShNQ 2.08.01-24, 173-band — eng uzoq kvartira eshigidan zina katagigacha ≤ 12 m): eshigi zinadan
 *  uzoq (> 12 m) kvartira — odatda boʻlinishdan qolgan yarmi — eshigi yaqinroq qoʻshnisiga qoʻshiladi (birlashma bitta halqa, ≤ cap m²).
 *  Masofa — MOP bilan eng uzun umumiy qirra oʻrtasidan zina eshigigacha (Manxetten; 08.12 dan planChecks MOP yoʻlidan oʻlchaydi — bu yerda
 *  hali Manxetten: generatsiya natijasi oʻzgarmasin, keyingi bosqichda) */
function mergeFarFlats(apts: RuleApt[], sec: number, M: XY[][], stairs: XY[][], cap: number) {
  const stD = stairs.map(q => sharedAny(q, M)).filter(e => e.len >= 0.5).map(e => e.mid); if (!stD.length) return;
  const dist = (q: XY[]) => { const e = sharedAny(q, M); return e.len < 0.9 ? 0 : Math.min(...stD.map(c => Math.abs(e.mid[0] - c[0]) + Math.abs(e.mid[1] - c[1]))); };
  for (let g = 0; g < 4; g++) {
    const far = apts.map((a, i) => ({ a, i, d: a.sec === sec ? dist(a.ring) : 0 })).filter(x => x.d > 12.05).sort((x, y) => y.d - x.d)[0]; if (!far) return;
    const nb = apts.map((o, j) => ({ o, j })).filter(({ o, j }) => j !== far.i && o.sec === sec && sharedEdge(far.a.ring, o.ring).len >= 2 && dist(o.ring) <= 12.05)
      .map(({ o }) => ({ o, u: union([o.ring, far.a.ring]) })).filter(x => { if (x.u.length !== 1 || area(x.u[0]) > cap) return false; const o = obb2(x.u[0]); return area(x.u[0]) / Math.max(1e-6, o.L * o.S) >= 0.9; }).sort((x, y) => area(x.u[0]) - area(y.u[0]))[0];
    if (!nb) return;
    nb.o.ring = nb.u[0]; nb.o.area = area(nb.u[0]); nb.o.rooms = 0; apts.splice(far.i, 1);
  }
}
/**
 * 13-band: minora qavat rejasi — nuqtali uy (point block) tartibi.
 *   - markazda yadro: liftlar | lift oldi xolli | zina (oddiy seksiyadagi bilan bir xil oʻlchamlar), atrofida halqa koridor (1,6 m);
 *   - MOP toʻrtburchagi atrofidagi maydon toʻrtta «parrak» boʻlagiga (pinwheel) boʻlinadi: har boʻlak MOP ning bitta tomoniga
 *     toʻliq tegadi va bitta burchakni oʻz ichiga oladi — burchak kvartirasi ikki fasadli;
 *   - har boʻlak miks boʻyicha 1–3 kvartiraga fasadga tik kesiladi; har kvartira MOP ga ≥ 1,2 m tegadi (eshik).
 * Yadro va koridor oʻlchamlari — TAXMIN (sxema); > 28 m da tutunsiz zina va 2 evakuatsiya chiqishi (5.40, 5.13) — loyihada aniqlanadi.
 */
function towerPlan(r: XY[], mods: FacadeMod[], mix: number[], size: 'S' | 'M' | 'L'): RulePlan {
  const W = CORR_W, target = (k: number) => AREA[size][Math.max(1, Math.min(4, k))], wantK = mixPicker(mix);
  const cross = isCross(r);
  // «+» shaklda oʻq — qanot yoʻnalishi (OBB 45° burilib ketmasin): birinchi qirra boʻylab
  const o = obb2(r), U: XY = cross ? (() => { const dx = r[1][0] - r[0][0], dy = r[1][1] - r[0][1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l] as XY; })() : o.U, V: XY = [-U[1], U[0]];
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const p of r) { const u = p[0] * U[0] + p[1] * U[1], v = p[0] * V[0] + p[1] * V[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const P = (u: number, v: number): XY => [U[0] * u + V[0] * v, U[1] * u + V[1] * v];
  const box = (a: number, b: number, c: number, d: number): XY[] => { const x0 = Math.min(a, b), x1 = Math.max(a, b), y0 = Math.min(c, d), y1 = Math.max(c, d); return [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)]; };
  // berk tomonlar (antiseysmik chok — gʻisht 17 × 17 burchak boʻlmasi, 30.10): yadro va halqa koridor berk devorlarga suriladi —
  // berk tomonda kvartira qolmaydi (derazasiz), koʻcha/hovli fasadlarida ≈ 6 m chuqurlikdagi kvartiralar
  const blindSide = (uu: number, vv: number, du: number): boolean => { const ms = mods.filter(m => { const c: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], mu = c[0] * U[0] + c[1] * U[1], mv = c[0] * V[0] + c[1] * V[1]; return du ? Math.abs(mu - uu) < 0.6 : Math.abs(mv - vv) < 0.6; }); return ms.length > 0 && ms.every(m => m.blind); };
  const aH = (LIFT + 2.4 + STAIR_W) / 2 + CORR_W, bH = 3 + CORR_W;   // yadro + halqa yarmi
  const rectFull = area(r) / ((u1 - u0) * (v1 - v0)) > 0.97;   // faqat toʻliq toʻrtburchakda (kichik L da yadro kesikka tushib qolmasin)
  const bU = !rectFull ? 0 : blindSide(u1, 0, 1) ? 1 : blindSide(u0, 0, 1) ? -1 : 0, bV = !rectFull ? 0 : blindSide(0, v1, 0) ? 1 : blindSide(0, v0, 0) ? -1 : 0;
  const cu = bU > 0 ? u1 - aH - 0.05 : bU < 0 ? u0 + aH + 0.05 : (u0 + u1) / 2, cv = bV > 0 ? v1 - bH - 0.05 : bV < 0 ? v0 + bH + 0.05 : (v0 + v1) / 2;
  // yadro: liftlar (2 × 2,2) | xoll 2,4 | zina 2,8 — eni 7,4; chuqurligi 6,0 (zina marshi + maydonchalar); MOP — yadro + 1,6 m halqa
  const armH0 = cross ? (() => { const rs: XY[] = []; const n = r.length; for (let i = 0; i < n; i++) { const a2 = r[(i - 1 + n) % n], b2 = r[i], c2 = r[(i + 1) % n]; if (((b2[0] - a2[0]) * (c2[1] - b2[1]) - (b2[1] - a2[1]) * (c2[0] - b2[0])) < -1e-6) rs.push(b2); } return rs.length === 4 ? Math.min(...rs.map(q => Math.abs(q[0] * U[0] + q[1] * U[1] - cu)), ...rs.map(q => Math.abs(q[0] * V[0] + q[1] * V[1] - cv))) : 0; })() : 0;
  // «+»: xoll halqasi markaz kvadratigacha kengaytiriladi (qanotlar MOP ga tegsin) — vestibyul
  const cw = LIFT + 2.4 + STAIR_W, ch = Math.max(2 * LIFT + 1.6, 6.0), a = armH0 > cw / 2 + W ? armH0 : cw / 2 + W, b = armH0 > ch / 2 + W ? armH0 : ch / 2 + W;
  const c0u = cu - cw / 2, c1u = cu + cw / 2, c0v = cv - ch / 2, c1v = cv + ch / 2;
  const lifts = [box(c0u, c0u + LIFT, c0v, c0v + LIFT), box(c0u, c0u + LIFT, c0v + LIFT, c0v + 2 * LIFT)];
  const openTouchT = (q: XY[]) => mods.some(m => !m.blind && sharedAny([m.a, m.b, [(m.a[0] + m.b[0]) / 2 + (m.b[1] - m.a[1]) * 0.01, (m.a[1] + m.b[1]) / 2 - (m.b[0] - m.a[0]) * 0.01]], [q]).len >= 0.9);
  // 07.11 (egasi, bino 47: yadro markazda — zinaga tabiiy yorugʻlik tushmaydi): ShNQ 2.08.01-24, 325-band — zinapoya katagi tabiiy yoritiladi,
  // 168-band — 28 m gacha uyda har qavatda tashqi devorda derazali L1 zinapoya. Toʻrtburchak (krest emas) minorada zina yadrodan
  // koʻr boʻlmagan yon fasadga chiqariladi: zina katagi (6 × 2,8 m) fasadda, halqa koridordan unga xoll tasmasi; yadrodagi zina oʻrni — lift oldi xolli
  const SL = Math.max(6.0, ch), inR = (q: XY[]) => inter([q], [r]).reduce((t, z) => t + area(z), 0) >= area(q) * 0.98;
  // nomzodlar: halqaning bir chetidan (zina eni boʻyicha) fasadgacha tasma — oxirida zina katagi; ±u (yon) va ±v (old/orqa) fasadlar
  type SC = { tag: 'u+' | 'u-' | 'v+' | 'v-'; len: number; full: XY[]; st: XY[]; strip: XY[] | null; blind: boolean };
  const SW = STAIR_W, scs: SC[] = [
    { tag: 'u+', len: u1 - (cu + a), full: box(cu + a, u1, cv - b, cv - b + SW), st: box(u1 - SL, u1, cv - b, cv - b + SW), strip: u1 - SL - (cu + a) > 0.05 ? box(cu + a, u1 - SL, cv - b, cv - b + SW) : null, blind: blindSide(u1, 0, 1) },
    { tag: 'u-', len: (cu - a) - u0, full: box(u0, cu - a, cv + b - SW, cv + b), st: box(u0, u0 + SL, cv + b - SW, cv + b), strip: (cu - a) - (u0 + SL) > 0.05 ? box(u0 + SL, cu - a, cv + b - SW, cv + b) : null, blind: blindSide(u0, 0, 1) },
    { tag: 'v+', len: v1 - (cv + b), full: box(cu + a - SW, cu + a, cv + b, v1), st: box(cu + a - SW, cu + a, v1 - SL, v1), strip: v1 - SL - (cv + b) > 0.05 ? box(cu + a - SW, cu + a, cv + b, v1 - SL) : null, blind: blindSide(0, v1, 0) },
    { tag: 'v-', len: (cv - b) - v0, full: box(cu - a, cu - a + SW, v0, cv - b), st: box(cu - a, cu - a + SW, v0, v0 + SL), strip: (cv - b) - (v0 + SL) > 0.05 ? box(cu - a, cu - a + SW, v0 + SL, cv - b) : null, blind: blindSide(0, v0, 0) },
  ];
  // 08.11 (egasi: zina doim fasadga perpendikulyar — tor tomoni fasadda): fasadgacha < 6 m (kichik minora, burchak boʻlmasi) — katak
  // halqa koridor ichiga kiradi (halqa shu burchakda uziladi, aylanib oʻtiladi); 5,7 m sigʻmasa — eng yaqin yechim, «koʻrib chiqish»
  const ext = (tag: SC['tag'], len: number): SC => { const L2 = len + CORR_W + 0.1;   // halqani butun eni boʻyicha kesadi (MOP teshiksiz boʻlib qoladi; 0,1 m — yadro chetiga kiradi)
    return tag === 'u+' ? { tag, len, full: box(u1 - L2, u1, cv - b, cv - b + SW), st: box(u1 - L2, u1, cv - b, cv - b + SW), strip: null, blind: blindSide(u1, 0, 1) }
      : tag === 'u-' ? { tag, len, full: box(u0, u0 + L2, cv + b - SW, cv + b), st: box(u0, u0 + L2, cv + b - SW, cv + b), strip: null, blind: blindSide(u0, 0, 1) }
      : tag === 'v+' ? { tag, len, full: box(cu + a - SW, cu + a, v1 - L2, v1), st: box(cu + a - SW, cu + a, v1 - L2, v1), strip: null, blind: blindSide(0, v1, 0) }
      : { tag, len, full: box(cu - a, cu - a + SW, v0, v0 + L2), st: box(cu - a, cu - a + SW, v0, v0 + L2), strip: null, blind: blindSide(0, v0, 0) }; };
  const exts = scs.map(c => ext(c.tag, c.len));
  const okC = (c: SC, need: number) => c.len >= need && !c.blind && inR(c.full) && openTouchT(c.st);
  const pick0 = cross ? null : scs.find(c => okC(c, SL)), pick1 = cross || pick0 ? null : exts.filter(c => okC(c, 4.0 - CORR_W)).sort((x, y) => y.len - x.len)[0] ?? null;
  // 12.11 (eski navbat, 8-band; 06.11 egasi, bino 47): «+» minorada ham zina fasadga — qanotning ichki burchak yonidagi yon devoriga
  // (tor tomoni fasadda, 08.11 qoidasi): katak qanot boshida, vestibyulga tegadi; qanotning qolgan eni boʻyicha shu tasma — MOP (kvartiralar eshigi)
  type XC = { tag: 'v+' | 'u+' | 'v-' | 'u-'; st: XY[]; strip: XY[] };
  const armHc = cross ? armH0 : 0;
  const xcs: XC[] = armHc > 0 ? [
    { tag: 'v+', st: box(cu + armHc - SL, cu + armHc, cv + b, cv + b + SW), strip: box(cu - armHc, cu + armHc - SL, cv + b, cv + b + SW) },
    { tag: 'u+', st: box(cu + a, cu + a + SW, cv - armHc, cv - armHc + SL), strip: box(cu + a, cu + a + SW, cv - armHc + SL, cv + armHc) },
    { tag: 'v-', st: box(cu - armHc, cu - armHc + SL, cv - b - SW, cv - b), strip: box(cu - armHc + SL, cu + armHc, cv - b - SW, cv - b) },
    { tag: 'u-', st: box(cu - a - SW, cu - a, cv + armHc - SL, cv + armHc), strip: box(cu - a - SW, cu - a, cv - armHc, cv + armHc - SL) },
  ] : [];
  const armLen = (t: XC['tag']) => (t === 'v+' ? v1 - (cv + b) : t === 'v-' ? (cv - b) - v0 : t === 'u+' ? u1 - (cu + a) : (cu - a) - u0);
  const okX = (c: XC) => 2 * armHc - SL >= 3.3 && armLen(c.tag) - SW >= 6 && inR(c.st) && openTouchT(c.st);
  const pickX = xcs.find(okX) ?? null;
  // katta qavat (> 500 m², ShNQ 2.01.02-04, 5.13) — ikkinchi zina ham fasadga: qarama-qarshi (boʻlmasa qoʻshni) qanotda
  const OPP: Record<string, string> = { 'v+': 'v-', 'v-': 'v+', 'u+': 'u-', 'u-': 'u+' };
  const bigX = !!pickX && area(r) - (LIFT + 2.4 + STAIR_W) * Math.max(2 * LIFT + 1.6, 6.0) > 560;
  const pickX2 = bigX ? (xcs.find(c => c.tag === OPP[pickX!.tag] && okX(c)) ?? xcs.find(c => c !== pickX && okX(c)) ?? null) : null;
  const XT = new Set<string>([pickX?.tag ?? '', pickX2?.tag ?? ''].filter(Boolean)), xT = (t: string) => XT.has(t);
  const pickS = pick0 ?? pick1 ?? (pickX ? { tag: pickX.tag, len: 0, full: pickX.st, st: pickX.st, strip: pickX.strip, blind: false } : null), OFF = STAIR_W, towerShort = pick1 && pick1.len + CORR_W < STAIR_LEN - 0.3 ? 1 : 0;
  const sSide = pickS?.tag ?? '';
  // halqa ichiga kirgan zina: qoʻshni boʻlakning MOP ga tegish oraligʻi zina boshlangan joygacha qisqaradi (har kvartira koridorga tegsin)
  const eT = pick1?.tag ?? '', eL = !pick1 ? 0 : eT === 'u+' ? u1 - (pick1.len + CORR_W + 0.1) : eT === 'u-' ? u0 + pick1.len + CORR_W + 0.1 : eT === 'v+' ? v1 - (pick1.len + CORR_W + 0.1) : v0 + pick1.len + CORR_W + 0.1;
  const stairF = pickS?.st ?? null, stripF = pickS?.strip ?? null;
  const stairs = [stairF ?? box(c1u - STAIR_W, c1u, c0v, c1v)];
  // «+» katta qavat (> 500 m² — ShNQ 2.01.02-04, 5.13): ikkinchi zina vestibyulning yuqori tasmasida (halqa eni ≥ 2,8 m boʻlsa)
  const stair2 = pickX2 ? null : cross && b - ch / 2 >= STAIR_W && area(r) - cw * ch > 560 ? box(c0u, c0u + 6, c1v, c1v + STAIR_W) : null; if (stair2) stairs.push(stair2);
  if (pickX2) stairs.push(pickX2.st);
  const tech = c1v - (c0v + 2 * LIFT) >= 1.2 ? [box(c0u, c0u + LIFT, c0v + 2 * LIFT, c1v)] : [];
  // MOP — teshiksiz toʻrtburchaklar: halqa koridorning 4 tomoni + lift oldi xolli (polygon-clipping teshikli halqasini «pieces» tashlaydi)
  const mop0 = [...(stair2 ? [box(cu - a, c0u, c1v, cv + b), box(c0u, c0u + 6, c1v + STAIR_W, cv + b), box(c0u + 6, cu + a, c1v, cv + b)] : [box(cu - a, cu + a, c1v, cv + b)]), box(cu - a, cu + a, cv - b, c0v), box(cu - a, c0u, c0v, c1v), box(c1u, cu + a, c0v, c1v), box(c0u + LIFT, stairF ? c1u : c1u - STAIR_W, c0v, c1v), ...(stripF ? [stripF] : []), ...(pickX2 ? [pickX2.strip] : [])];
  // halqa ichiga kirgan zina (pick1) — MOP dan ayiriladi
  const mop = pick1 && stairF ? mop0.flatMap(q => diff([q], [stairF], 'a')).filter(q => area(q) > 0.3) : mop0;   // har toʻrtburchak alohida (birlashma teshikli halqa boʻlib tushib qolmasin)
  // «parrak» boʻlaklari: [u0, cu+a]×[cv+b, v1] (yuqori), [cu+a, u1]×[cv-b, v1] (oʻng), [cu-a, u1]×[v0, cv-b] (past), [u0, cu-a]×[v0, cv+b] (chap)
  type Piece = { box: [number, number, number, number]; axis: 'u' | 'v'; lo: number; hi: number; dir: 1 | -1 };
  // axis — boʻlak boʻylab kesish oʻqi; [lo, hi] — MOP tomoni (kesimlar shu oraliqdan chiqmasin); dir — burchak qaysi uchida (−1 — boshida)
  // «+»: boʻlaklar — toʻrt qanot (halqa koridordan qanot uchigacha, qanot eni boʻyicha boʻlinadi: har kvartira yon fasad + torets yarmi)
  const armH = armH0;
  const pieces: Piece[] = cross && armH > 0 ? [
    { box: [cu - armH, cu + armH, xT('v+') ? cv + b + SW : cv + b, v1], axis: 'u', lo: cu - a, hi: xT('v+') ? cu + armH - SL : cu + a, dir: -1 },
    { box: [xT('u+') ? cu + a + SW : cu + a, u1, cv - armH, cv + armH], axis: 'v', lo: xT('u+') ? cv - armH + SL : cv - b, hi: cv + b, dir: 1 },
    { box: [cu - armH, cu + armH, v0, xT('v-') ? cv - b - SW : cv - b], axis: 'u', lo: xT('v-') ? cu - armH + SL : cu - a, hi: cu + a, dir: 1 },
    { box: [u0, xT('u-') ? cu - a - SW : cu - a, cv - armH, cv + armH], axis: 'v', lo: cv - b, hi: xT('u-') ? cv + armH - SL : cv + b, dir: -1 },
  ] : [
    { box: [u0, sSide === 'v+' ? cu + a - OFF : cu + a, cv + b, v1], axis: 'u', lo: eT === 'u-' ? eL : cu - a, hi: sSide === 'v+' ? cu + a - OFF : cu + a, dir: -1 },
    { box: [cu + a, u1, sSide === 'u+' ? cv - b + OFF : cv - b, v1], axis: 'v', lo: sSide === 'u+' ? cv - b + OFF : cv - b, hi: eT === 'v+' ? eL : cv + b, dir: 1 },
    { box: [sSide === 'v-' ? cu - a + OFF : cu - a, u1, v0, cv - b], axis: 'u', lo: sSide === 'v-' ? cu - a + OFF : cu - a, hi: eT === 'u+' ? eL : cu + a, dir: 1 },
    { box: [u0, cu - a, v0, sSide === 'u-' ? cv + b - OFF : cv + b], axis: 'v', lo: eT === 'v-' ? eL : cv - b, hi: sSide === 'u-' ? cv + b - OFF : cv + b, dir: -1 },
  ];
  const apts: RuleApt[] = [], rest: XY[][] = [];
  const mk = (ring: XY[], k: number): RuleApt => ({ rooms: k, ring, area: area(ring), door: cen(ring), mods: [], wet: [], walls: [], wing: 0, sec: 0 });
  for (const pc of pieces) {
    const [pa, pb, pc0, pc1] = pc.box, along0 = pc.axis === 'u' ? pa : pc0, along1 = pc.axis === 'u' ? pb : pc1, depth = pc.axis === 'u' ? pc1 - pc0 : pb - pa;
    const full = inter([box(pa, pb, pc0, pc1)], [r]).reduce((t, q) => t + area(q), 0); if (full < 20) continue;
    // miks: boʻlakka sigʻadigan kvartiralar (≤ 3, har biri MOP ga tegishi uchun MOP tomoni uzunligi cheklaydi)
    const maxN = Math.max(1, Math.min(3, Math.floor((pc.hi - pc.lo - 1.2) / 3.3) + 1));
    const ks: number[] = []; let acc = 0;
    while (ks.length < maxN && acc < full * 0.8) { const k = wantK(); ks.push(k); acc += target(k); }
    // burchak kvartirasi (dir uchida) eng kattasi boʻlsin
    ks.sort((x, y) => y - x); if (pc.dir > 0) ks.reverse();
    const tot = ks.reduce((t, k) => t + target(k), 0);
    const cuts: number[] = []; let c = along0;
    for (let i = 0; i < ks.length - 1; i++) { c += (along1 - along0) * target(ks[i]) / tot; cuts.push(c); }
    // har kvartira MOP tomoniga ≥ 1,3 m tegsin; eni — kamida 28 m² va yorugʻlik uchun (chuqurlik / 2,6, ≥ 3,3 m)
    const wmin = Math.max(3.3, 28 / Math.max(1, depth) + 0.2, depth / 2.6);
    for (let i = 0; i < cuts.length; i++) cuts[i] = Math.max(pc.lo + 1.3 + i * wmin, Math.min(pc.hi - 1.3 - (cuts.length - 1 - i) * wmin, cuts[i]));
    const edges = [along0, ...cuts, along1];
    const zs: { ring: XY[]; k: number }[] = [];
    for (let i = 0; i + 1 < edges.length; i++) {
      if (edges[i + 1] - edges[i] < 0.3) continue;
      const bx = pc.axis === 'u' ? box(edges[i], edges[i + 1], pc0, pc1) : box(pa, pb, edges[i], edges[i + 1]);
      const z = inter([bx], [r]).sort((x, y) => area(y) - area(x))[0]; if (z && area(z) > 2) zs.push({ ring: z, k: ks[i] });
    }
    // qorongʻi (maydon / derazali fasad > 10,5 m) yoki < 28 m² kvartira — qoʻshnisiga qoʻshiladi
    const front = (q: XY[]) => winCredit(q, mods);
    const bad = (q: XY[]) => area(q) < 28 || front(q) <= 0 || area(q) / front(q) > MAX_DEPTH;
    for (let g = 0; g < 4 && zs.length > 1; g++) {
      const i = zs.findIndex(z => bad(z.ring)); if (i < 0) break;
      const j = i === zs.length - 1 ? i - 1 : i === 0 ? 1 : (area(zs[i - 1].ring) <= area(zs[i + 1].ring) ? i - 1 : i + 1);
      const u = union([zs[i].ring, zs[j].ring]); if (u.length !== 1) break;
      zs[Math.min(i, j)] = { ring: u[0], k: Math.max(zs[i].k, zs[j].k) }; zs.splice(Math.max(i, j), 1);
    }
    for (const z of zs) { if (area(z.ring) >= 28) apts.push(mk(z.ring, z.k)); else rest.push(z.ring); }
  }
  // 07.12: minora xolli derazasiz — 173-band (≤ 12 m) — uzoqdagi kvartira qoʻshnisiga qoʻshiladi
  mergeFarFlats(apts, 0, mop, stairs, target(4) * 1.15);
  // kirish: koʻcha va hovli — xoll halqa koridoridan ikki qarama-qarshi (koʻr boʻlmagan) fasadga chiqadi;
  // nomzod: koʻr boʻlmagan har fasad moduli (oʻrtasi halqa tashqi chetidan ≤ 6 m) → halqadan fasadgacha 2,4 m karnay
  const cands = mods.filter(m => !m.blind).map(m => {
    const mid: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], n: XY = [Math.sin(m.az * Math.PI / 180), Math.cos(m.az * Math.PI / 180)];   /* tashqi normal (az: 0 = shimol) */
    const mu = mid[0] * U[0] + mid[1] * U[1], mv = mid[0] * V[0] + mid[1] * V[1], nu = n[0] * U[0] + n[1] * U[1], nv = n[0] * V[0] + n[1] * V[1];
    let d = Infinity;   /* fasaddan halqa tashqi chetigacha (−n yoʻnalishda) */
    if (Math.abs(nu) > 0.5) d = Math.min(d, (nu > 0 ? mu - (cu + a) : (cu - a) - mu) / Math.abs(nu));
    if (Math.abs(nv) > 0.5) d = Math.min(d, (nv > 0 ? mv - (cv + b) : (cv - b) - mv) / Math.abs(nv));
    const dep = Math.max(0.3, d + 0.02), t: XY = [n[1], -n[0]];
    const q: XY[] = [[mid[0] - t[0] * 1.2, mid[1] - t[1] * 1.2], [mid[0] + t[0] * 1.2, mid[1] + t[1] * 1.2], [mid[0] + t[0] * 1.2 - n[0] * dep, mid[1] + t[1] * 1.2 - n[1] * dep], [mid[0] - t[0] * 1.2 - n[0] * dep, mid[1] - t[1] * 1.2 - n[1] * dep]];
    return { d: Math.max(0, d), q, ang: m.az };
  }).filter(c => c.d <= 8 && pointIn([(c.q[0][0] + c.q[2][0]) / 2, (c.q[0][1] + c.q[2][1]) / 2], r)).sort((x, y) => x.d - y.d);
  const adiff = (x: number, y: number) => Math.abs(((x - y + 180) % 360 + 360) % 360 - 180);
  let pick: XY[][] = [];
  if (cands.length) { let best = -1, bi = 0, bj = -1; for (let i = 0; i < cands.length; i++) for (let j = i + 1; j < cands.length; j++) { const dd = adiff(cands[i].ang, cands[j].ang) - (cands[i].d + cands[j].d); if (dd > best) { best = dd; bi = i; bj = j; } } pick = bj >= 0 && adiff(cands[bi].ang, cands[bj].ang) >= 60 ? [cands[bi].q, cands[bj].q] : [cands[0].q]; }
  const entry = inter(pick.length ? pick : [box(cu - 1.2, cu + 1.2, v0, cv - b + 0.02)], [r]);
  const sections: RuleSection[] = [{ mop, stairs, lifts, apts: apts.map((_, i) => i), corridorLen: (2 * a + 2 * b) * 2 - 4 * W, corner: false, ...(entry.length ? { entry } : {}) }];
  const rooms: PlanRoom[] = tech.map(q => ({ ring: q, kind: 'texnik' as RoomKind, sec: 0, door: cen(q) }));
  const plan: RulePlan = { kind: 'ikki', stairs, lifts, mop, apts, sections, fireWalls: [], rest, rooms, corridorLen: sections[0].corridorLen, corridorW: W };
  if (towerShort) plan.shortStairs = towerShort;
  plan.rest.push(...diff([r], [...mop, ...stairs, ...lifts, ...apts.map(q => q.ring), ...rest, ...tech], 'none').filter(q => area(q) > 1.5));
  finishPlan(plan, mods, size);
  return plan;
}

/** kvartiralar umumiy maydoni ≈ yalpi × 0,85 (TAXMIN: devorlar) */
export const totalArea = (pl: RulePlan, idx?: number[]) => (idx ? idx.map(i => pl.apts[i]) : pl.apts).reduce((s, a) => s + a.area, 0) * 0.85;

/** 07.12 (egasi: «2 metr boʻlsa, qolgani kvartiraga»): derazali fasad uzunligi — modul oʻrtasi halqada boʻlsa butun modul, aks holda
 *  halqaga tegishli boʻlagi (≥ 0,9 m — deraza sigʻadi). Yorugʻlik choʻntagi modulning bir qismini olsa, qolgani kvartiraga hisoblanadi */
export const winCredit = (ring: XY[], mods: FacadeMod[]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  let t = 0;
  for (const m of mods) {
    if (m.blind) continue;
    const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy); if (l < 1e-6) continue;
    if (Math.max(m.a[0], m.b[0]) < x0 - 0.5 || Math.min(m.a[0], m.b[0]) > x1 + 0.5 || Math.max(m.a[1], m.b[1]) < y0 - 0.5 || Math.min(m.a[1], m.b[1]) > y1 + 0.5) continue;
    const at = (f: number): XY => [m.a[0] + dx * f - dy / l * 0.4, m.a[1] + dy * f + dx / l * 0.4];
    if (pointIn(at(0.5), ring)) { t += l; continue; }
    const n = Math.max(4, Math.ceil(l / 0.25)); let c = 0; for (let j = 0; j < n; j++) if (pointIn(at((j + 0.5) / n), ring)) c++;
    const cov = c / n * l; if (cov >= 0.9) t += cov;
  }
  return t;
};
const winsIn = (ring: XY[], mods: FacadeMod[]) => mods.map((m, i) => ({ m, i })).filter(({ m }) => { if (m.blind) return false; const c: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy) || 1; return pointIn([c[0] - dy / l * 0.4, c[1] + dx / l * 0.4], ring); }).map(x => x.i);
// 10.12: kvartira oʻz seksiyasi MOP iga ≥ 0,9 m tegsa — oʻsha seksiyada qoladi (chok ortidagi qoʻshni seksiya xolli uzunroq tegsa ham:
// 70°·45 da T3 uch kvartirasi qoʻshni seksiyaga oʻtib, seksiya 3 kvartira / 200 m² qolardi)
const secOfRing = (pl: RulePlan, ring: XY[], fallback: number) => { if (pl.sections[fallback] && sharedAny(ring, pl.sections[fallback].mop).len >= 0.9) return fallback; let bs = fallback, bl = -1; pl.sections.forEach((s, k) => { const l = sharedAny(ring, s.mop).len; if (l > bl + 0.01) { bl = l; bs = k; } }); return bs; };
/**
 * Kvartiralarning hosila maydonlari: maydon, derazalar, xonalar soni (maydonga koʻra, derazalardan koʻp emas), eshik
 * (oʻz seksiyasi MOP i bilan eng uzun umumiy chegara), sanuzel, xona boʻlinmalari; seksiyalar roʻyxati. Tahrirdan keyin ham chaqiriladi.
 */
export function finishPlan(plan: RulePlan, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M', keepRooms = false): RulePlan {
  if (plan.ns === 'UA' && !pnUA()) return withPN('UA', () => finishPlan(plan, mods, size, keepRooms));
  if (pnUA()) { plan.ns = 'UA'; for (const a of plan.apts) a.ns = 'UA'; }
  for (const a of plan.apts) { const q = despike(a.ring); if (q.length !== a.ring.length) { a.ring = q; a.area = area(q); } }
  for (const a of plan.apts) { const M = plan.sections[secOfRing(plan, a.ring, a.sec)]?.mop ?? plan.mop, t = trimSlivers(a.ring, q => sharedAny(q, M).len >= 0.9); if (t) { a.ring = t.ring; a.area = area(t.ring); plan.rest.push(...t.cut); } }
  const target = (k: number) => AREA[size][Math.max(1, Math.min(4, k))];
  for (const a of plan.apts) {
    a.sec = secOfRing(plan, a.ring, a.sec);
    a.area = area(a.ring); a.mods = winsIn(a.ring, mods);
    if (a.k0) { if (a.rooms) a.rooms = a.k0; else delete a.k0; }
    const byArea = a.area <= (target(1) + target(2)) / 2 ? 1 : a.area <= (target(2) + target(3)) / 2 ? 2 : a.area <= (target(3) + target(4)) / 2 ? 3 : 4;
    if (!a.rooms || (!keepRooms && !a.kFix && Math.abs(target(a.rooms) - a.area) > 0.2 * target(a.rooms))) a.rooms = byArea;
    a.rooms = Math.max(1, Math.min(a.rooms, a.mods.length));   // har yashash xonasi derazali
    // 22.12 (egasi, A1…I1 varaqlari: fasadda har yorugʻ xonaga, oshxona bilan, 3 m; «sigʻmasa son kamaysin»): zanjir kvartirasida fasad 10 % dan koʻp yetmasa xona kamayadi.
    // Orqasi berk blok burchagidagi 66 m² kvartirada faqat torets derazasi (6,5 m) bor — 2x emas, 1x
    if (a.k0 && !pnUA()) { const lit = a.mods.reduce((t, i) => t + (mods[i].blind ? 0 : Math.hypot(mods[i].b[0] - mods[i].a[0], mods[i].b[1] - mods[i].a[1])), 0); while (a.rooms > 1 && lit < 2.7 * (a.rooms + 1)) a.rooms--; }
    // 05.11: C/L torets kvartirasida bitta deraza oraligʻi dahliz (koridor qoldigʻi) yonida qoladi — xonalar derazadan bitta kam
    // 05.11 (egasi, 20:30): uch (P/C) kvartirasi — 2x/3x
    if (a.torets) a.rooms = Math.max(1, Math.min(a.rooms, a.mods.length - 1, plan.kMax ?? (a.grown ? 4 : 3)));
    // 06.12 (2-PR, q-xona): xonalar soni 1-jadvalga sigʻsin — «3 xonali 55,9 m²» boʻlmaydi (34-band)
    const kWant = a.rooms; a.rooms = roomsFit(a.area, a.rooms); delete a.net;
    const sd = doorEdge(a.ring, plan.sections[a.sec]?.mop ?? plan.mop, a.mods.map(i => mods[i]).filter(Boolean), !!a.torets); a.door = sd.mid; a.doorLen = sd.best;
    if (a.endArm) { const td = throughDoor(a, plan.sections[a.sec]?.mop ?? plan.mop, mods); if (td) a.door = td; }
    if (a.torets) { const bd = sideDoorBack(a, plan.sections[a.sec]?.mop ?? plan.mop, mods); if (bd) a.door = bd; }
    // 11.12: zanjir rejasidagi lift xolliga eshik — nuqta hali kvartira chegarasida va MOP bilan umumiy devorda boʻlsa (tahrirdan keyin ham)
    if (a.hallDoor) { const hd = a.hallDoor, M = plan.sections[a.sec]?.mop ?? plan.mop, on = (r: XY[]) => r.some((p, k) => { const q = r[(k + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((hd[0] - p[0]) * dx + (hd[1] - p[1]) * dy) / L2)); return Math.hypot(p[0] + dx * t - hd[0], p[1] + dy * t - hd[1]) < 0.06; });
      if (on(a.ring) && M.some(on)) a.door = hd; else delete a.hallDoor; }
    if (!pnUA() && !(a.doorFix && a.hallDoor)) { const sc = plan.sections[a.sec], ds = doorSpot(a, sc?.mop ?? plan.mop, [...(sc?.stairs ?? plan.stairs), ...(sc?.lifts ?? plan.lifts)], mods); if (ds) { a.door = ds.x; a.doorLen = ds.len; delete a.hallDoor; } }
    a.wet = wetZone(a.ring, a.door);
    if (a.rooms === 1 && a.area * NET_OF_GROSS < MIN_AREA[1] - 0.05 && a.area <= INTERIOR_CAP) {
      const key = `N1${pnKey()}${furnKey()}|${JSON.stringify([a.ring, a.door, a.mods.map(i => { const m = mods[i]; return m ? [m.a, m.b, m.blind ? 1 : 0] : 0; })])}`;
      let net = NET_MEMO.get(key);
      if (net === undefined) { const I = pickInteriorK({ ...a, rooms: 1, walls: [] }, mods); net = I && !I.simple ? I.rooms.reduce((t, r) => t + (r.area ?? 0), 0) : 0; if (NET_MEMO.size > 3000) NET_MEMO.clear(); NET_MEMO.set(key, net); }
      if (net >= MIN_AREA[1] - 0.05) a.net = Math.round(net * 10) / 10;
    }
    // 07.12 (egasi: «0,7 m² yetmayapti xolos — 2x qilsakchi?»): 1-jadval maydoni — kvartiraning sof maydoni (yashash + yordamchi xonalar,
    // 34-band). 0,85 ANDOZA koeffitsiyenti bitta xonaga kam chiqarsa (chegaraviy, ≤ 4 m²) — shu xonalar soni bilan ichki reja tuziladi va
    // xonalar yigʻindisi tekshiriladi: yetsa — xonalar soni saqlanadi, sof maydon (net) yoziladi
    if (a.rooms < kWant && a.rooms < 6 && a.area <= INTERIOR_CAP && a.area * NET_OF_GROSS >= MIN_AREA[a.rooms + 1] - 4) {
      const k1 = a.rooms + 1, key = `${k1}${pnKey()}${furnKey()}|${JSON.stringify([a.ring, a.door, a.mods.map(i => { const m = mods[i]; return m ? [m.a, m.b, m.blind ? 1 : 0] : 0; })])}`;
      let net = NET_MEMO.get(key);
      if (net === undefined) { const okI = (I: ReturnType<typeof pickInteriorK>) => I && !I.simple && !(I.kFit && I.kFit < k1) ? I.rooms.reduce((t, r) => t + (r.area ?? 0), 0) : 0;
        // tezlik: avval mebelsiz (arzon) — yetmasa, mebelli tekshirilmaydi; yetsa — mebelli (yakuniy reja bilan bir xil) bilan tasdiqlanadi
        net = okI(noFurniture(() => pickInteriorK({ ...a, rooms: k1, walls: [] }, mods))) >= MIN_AREA[k1] - 0.05 ? okI(pickInteriorK({ ...a, rooms: k1, walls: [] }, mods)) : 0; if (NET_MEMO.size > 3000) NET_MEMO.clear(); NET_MEMO.set(key, net); }
      if (net >= MIN_AREA[k1] - 0.05) { a.rooms = k1; a.net = Math.round(net * 10) / 10; }
    }
    // 07.12 kech (egasi: «1»): 3+ xonali kvartirada derazali modullar tor (< 3,0 m — umumiy xona eni) va andoza reja sigʻmasa
    // (zaxira reja yoki kamroq xona), bir xona kami bilan andoza chiqsa — kvartira bir xona kam (1-jadval maydoni bu xonalar soniga ham mos)
    // 22.12 (egasi, A1…I1 varaqlari: fasadda har yorugʻ xonaga, oshxona bilan, 3 m — 3x 12 m, 4x 15 m): fasadi yetadigan kvartirada xona kamaymaydi
    // (45 × 15 m, 12 qavatda 95 m² li oʻtma kvartira 2 xonali boʻlib qolardi)
    const lit = a.mods.reduce((t, i) => t + (mods[i] && !mods[i].blind ? Math.hypot(mods[i].b[0] - mods[i].a[0], mods[i].b[1] - mods[i].a[1]) : 0), 0);
    if (a.rooms >= 3 && (pnUA() || lit < 3 * (a.rooms + 1) - 0.1) && a.area <= INTERIOR_CAP && a.mods.some(i => mods[i] && Math.hypot(mods[i].b[0] - mods[i].a[0], mods[i].b[1] - mods[i].a[1]) < 3.0 - 1e-6)) {
      const key = `K${a.rooms}${pnKey()}${furnKey()}|${JSON.stringify([a.ring, a.door, a.mods.map(i => { const m = mods[i]; return m ? [m.a, m.b, m.blind ? 1 : 0] : 0; })])}`;
      let down = KDOWN_MEMO.get(key);
      if (down === undefined) {
        const I = pickInteriorK({ ...a, walls: [] }, mods), bad = !I || I.simple || (!!I.kFit && I.kFit < a.rooms);
        const J = bad ? pickInteriorK({ ...a, rooms: a.rooms - 1, walls: [] }, mods) : null;
        down = bad && !!J && !J.simple && !(J.kFit && J.kFit < a.rooms - 1);
        if (KDOWN_MEMO.size > 3000) KDOWN_MEMO.clear(); KDOWN_MEMO.set(key, down);
      }
      if (down) { a.rooms -= 1; delete a.net; }
    }
    a.walls = roomWalls(a, mods);
  }
  for (const q of plan.rooms) { q.sec = secOfRing(plan, q.ring, q.sec); if (!q.doorFix) q.door = roomDoor(q.ring, plan.sections[q.sec]?.mop ?? plan.mop, plan.liftDoors, q.kind === 'ombor'); }
  plan.sections.forEach((s, k) => { s.apts = plan.apts.map((a, i) => a.sec === k ? i : -1).filter(i => i >= 0); });
  return plan;
}

/** V2 (31.10): kvartira ichki rejasini qoʻlda sozlash — umumiy xona tomoni, uning devori, master-blok, surma eshiklar */
export function editInner(pl: RulePlan, i: number, patch: InnerOv): EditResult {
  if (!pl.apts[i]) return { ok: false, why: 'Kvartira tanlanmagan' };
  const n = clone(pl), cur = { ...(n.apts[i].inner ?? {}), ...patch };
  for (const k of Object.keys(cur) as (keyof InnerOv)[]) if (cur[k] === undefined || cur[k] === 0 || cur[k] === false && k !== 'master') delete cur[k];
  if (Object.keys(cur).length) n.apts[i].inner = cur; else delete n.apts[i].inner;
  return { ok: true, plan: n };
}

/* ---------------- qavat turlari ---------------- */
/**
 * 'ground' — 1-qavat noturar: koʻcha tomoni savdo / xizmat, hovli tomoni yashovchilar xonalari (zal, velo-kolyaska, omborlar,
 *   tozalash anjomlari ombori — ShNQ 2.08.01-19, 3.14, 2022-y. 22-son buyruq tahririda); 'nonres' — 2-qavat va yuqori noturar;
 * 'first' — 1-qavat turar (kvartiralar, texnik xona — velo / kolyaska); 'typical' — turar qavat.
 */
export type FloorType = 'ground' | 'nonres' | 'first' | 'typical';
export function floorVariant(pl: RulePlan, t: FloorType, mods: FacadeMod[] = [], size: 'S' | 'M' | 'L' = 'M'): RulePlan {
  if (t === 'typical') return pl;
  // skvoznoy kirish (Strelka katalogi, «Входная группа»: chiziqli uylarda ikki tomonlama kirish — koʻcha va hovli): koʻcha tomondagi xoll
  const entries = pl.sections.flatMap(s => s.entry ?? []);
  const frags: { ring: XY[]; sec: number }[] = [];
  /** kirish xolli kesib oʻtgan xona: eng katta boʻlagi qoladi, qolganlari — alohida (keyin xona yoki qoʻshniga) */
  const cutE = (ring: XY[], sec = 0): XY[] | null => { if (!entries.length) return ring; const ps = diff([ring], entries, 'none').sort((x, y) => area(y) - area(x)); for (const f of ps.slice(1)) if (area(f) > 1.5) frags.push({ ring: f, sec }); return ps[0] ?? null; };
  const placeFrags = (rooms: PlanRoom[], mop: XY[][], sections: RuleSection[]) => { for (const f of frags) {
    if (sharedAny(f.ring, sections[f.sec]?.mop ?? mop).len >= 0.9) { rooms.push({ ring: f.ring, kind: 'ombor', sec: f.sec, door: cen(f.ring) }); continue; }
    const nb = rooms.map((q, i) => ({ i, l: sharedEdge(f.ring, q.ring).len })).sort((a, b) => b.l - a.l)[0];
    if (nb && nb.l > 0.5) { const u = union([rooms[nb.i].ring, f.ring]); if (u.length === 1) { rooms[nb.i].ring = u[0]; continue; } }
    rooms.push({ ring: f.ring, kind: 'texnik', sec: f.sec, door: cen(f.ring) }); } };
  const sections = pl.sections.map(s => ({ ...s, mop: s.entry?.length ? unionOuter([...s.mop, ...s.entry]) : s.mop }));
  const mop = sections.flatMap(s => s.mop);
  const rooms: PlanRoom[] = pl.rooms.map(q => ({ ...q, ring: cutE(q.ring, q.sec) ?? q.ring, kind: (t === 'nonres' ? 'savdo' : 'velo') as RoomKind }));
  if (t === 'first') {
    const apts: RuleApt[] = [];
    for (const a of pl.apts) { const r2 = cutE(a.ring, a.sec); if (!r2) continue; if (area(r2) >= 28 && sharedAny(r2, sections[a.sec]?.mop ?? mop).len >= 0.9 && winsIn(r2, mods).length) apts.push({ ...a, ring: r2 }); else rooms.push({ ring: r2, kind: 'velo', sec: a.sec, door: a.door }); }
    placeFrags(rooms, mop, sections);
    return finishPlan({ ...pl, apts, rooms, mop, sections }, mods, size, true);
  }
  const amen: RuleApt[] = [];
  for (const a of pl.apts) { const r2 = cutE(a.ring, a.sec); if (!r2 || area(r2) < 3) continue; if (t === 'ground' && a.court) amen.push({ ...a, ring: r2, area: area(r2) }); else rooms.push({ ring: r2, kind: 'savdo', sec: a.sec, door: a.door }); }
  // hovli tomoni: eng kattasi — zal, eng kichigi — tozalash anjomlari ombori (3.14), qolganlari — velo / kolyaska va omborlar navbat bilan
  amen.sort((x, y) => y.area - x.area).forEach((a, i, arr) => rooms.push({ ring: a.ring, kind: i === arr.length - 1 && arr.length > 1 ? 'tozalash' : i === 0 ? 'zal' : i % 2 ? 'velo' : 'ombor', sec: a.sec, door: a.door }));
  if (t === 'ground' && amen.length < 2) { const sm = rooms.filter(q => q.kind === 'velo' || q.kind === 'savdo').sort((x, y) => area(x.ring) - area(y.ring))[0]; if (sm) sm.kind = 'tozalash'; }
  placeFrags(rooms, mop, sections);
  const n: RulePlan = { ...pl, apts: [], rooms, mop, sections: sections.map(s => ({ ...s, apts: [] })) };
  for (const q of n.rooms) if (!q.doorFix) q.door = roomDoor(q.ring, n.sections[q.sec]?.mop ?? mop, n.liftDoors, q.kind === 'ombor');
  return n;
}

/* ---------------- qoʻlda tahrir ---------------- */
const clone = (pl: RulePlan): RulePlan => ({ ...pl, apts: pl.apts.map(a => ({ ...a, ring: a.ring.map(p => [p[0], p[1]] as XY), ...(a.inner ? { inner: { ...a.inner } } : {}) })), rooms: pl.rooms.map(q => ({ ...q })), sections: pl.sections.map(s => ({ ...s })) });
export type EditResult = { ok: true; plan: RulePlan } | { ok: false; why: string };
/** i va j kvartiralarni birlashtirish */
export function editMerge(pl: RulePlan, i: number, j: number, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M'): EditResult {
  const a = pl.apts[i], b = pl.apts[j]; if (!a || !b || i === j) return { ok: false, why: 'ikki kvartira tanlang' };
  if (sharedEdge(a.ring, b.ring).len < 0.9) return { ok: false, why: 'kvartiralar yonma-yon emas' };
  const u = union([a.ring, b.ring]); if (u.length !== 1) return { ok: false, why: 'birlashma bitta xona boʻlmadi' };
  const n = clone(pl); n.apts[i].ring = u[0]; n.apts[i].rooms = 0; n.apts.splice(j, 1); return { ok: true, plan: finishPlan(n, mods, size) };
}
/** Kvartirani ikkiga boʻlish: koridor devoriga perpendikulyar, oʻrtaga eng yaqin modul chegarasidan; har yarmiga eshik va deraza shart */
export function editSplit(pl: RulePlan, i: number, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M'): EditResult {
  const a = pl.apts[i]; if (!a) return { ok: false, why: 'kvartira tanlang' };
  const mop = pl.sections[a.sec]?.mop ?? pl.mop;
  let d: XY | null = null, bl = 0;
  for (let k = 0; k < a.ring.length; k++) { const p = a.ring[k], q = a.ring[(k + 1) % a.ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1) continue; const s = sharedAny([p, q], mop).len / 2; if (s > bl) { bl = s; d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; } }
  if (!d) return { ok: false, why: 'kvartiraning koridorga chegarasi yoʻq' };
  const D = d, t = (p: XY) => p[0] * D[0] + p[1] * D[1], ts = a.ring.map(t), t0 = Math.min(...ts), t1 = Math.max(...ts);
  const marks = a.mods.flatMap(m => [mods[m].a, mods[m].b]).map(t).filter(x => x > t0 + 2 && x < t1 - 2);
  const mid = (t0 + t1) / 2, tc = marks.length ? marks.sort((x, y) => Math.abs(x - mid) - Math.abs(y - mid))[0] : mid;
  return editSplitAt(pl, i, D, tc, mods, size);
}
/** Kvartirani U yoʻnalishi boʻyicha t nuqtadan perpendikulyar devor bilan ikkiga boʻlish */
export function editSplitAt(pl: RulePlan, i: number, U: XY, tc: number, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M'): EditResult {
  const a = pl.apts[i]; if (!a) return { ok: false, why: 'kvartira tanlang' };
  const mop = pl.sections[a.sec]?.mop ?? pl.mop;
  const N: XY = [-U[1], U[0]], c = cen(a.ring), n0 = c[0] * N[0] + c[1] * N[1], ts = a.ring.map(p => p[0] * U[0] + p[1] * U[1]), t0 = Math.min(...ts), t1 = Math.max(...ts);
  const P = (tt: number, nn: number): XY => [U[0] * tt + N[0] * nn, U[1] * tt + N[1] * nn];
  const half = (s0: number, s1: number): XY[] => [P(s0, n0 - 200), P(s1, n0 - 200), P(s1, n0 + 200), P(s0, n0 + 200)];
  const A = inter([a.ring], [half(t0 - 1, tc)]).sort((x, y) => area(y) - area(x)), B = inter([a.ring], [half(tc, t1 + 1)]).sort((x, y) => area(y) - area(x));
  if (!A.length || !B.length) return { ok: false, why: 'chiziq kvartirani kesmaydi' };
  if (A.length > 1 || B.length > 1) return { ok: false, why: 'chiziq kvartirani ikkidan koʻp boʻlakka boʻladi' };
  for (const h of [A[0], B[0]]) { if (area(h) < 12) return { ok: false, why: 'boʻlaklardan biri juda kichik' }; if (sharedAny(h, mop).len < 0.9) return { ok: false, why: 'boʻlaklardan biri koridorga tegmaydi (eshik yoʻq)' }; if (!winsIn(h, mods).length) return { ok: false, why: 'boʻlaklardan birida deraza yoʻq' }; }
  const n = clone(pl); n.apts[i] = { ...n.apts[i], ring: A[0], rooms: 0 }; n.apts.splice(i + 1, 0, { ...n.apts[i], ring: B[0], rooms: 0 });
  return { ok: true, plan: finishPlan(n, mods, size) };
}
/**
 * Devor chizish (magnitli): kursorga eng yaqin kvartira qirrasi yoʻnalishida, perpendikulyar devor; oʻrni modul chegarasiga
 * (0,6 m gacha) yoki 0,1 m qadamga tortiladi. Qaytaradi: devor chizigʻi va ikki tomondagi masofalar.
 */
/** grid — 05.11 (V2): devor konstruktiv oʻq yoki yarim oraliqqa yopishadi (modul chegarasi oʻrniga) */
export function wallPreview(pl: RulePlan, i: number, cur: XY, mods: FacadeMod[], grid?: StructGrid): { U: XY; t: number; line: [XY, XY]; w1: number; w2: number; snapped: boolean } | null {
  const a = pl.apts[i]; if (!a) return null;
  let U: XY | null = null, bd = Infinity;
  for (let k = 0; k < a.ring.length; k++) { const p = a.ring[k], q = a.ring[(k + 1) % a.ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 2) continue; const ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l, tt = Math.max(0, Math.min(l, (cur[0] - p[0]) * ux + (cur[1] - p[1]) * uy)), d = Math.hypot(p[0] + ux * tt - cur[0], p[1] + uy * tt - cur[1]); if (d < bd) { bd = d; U = [ux, uy]; } }
  if (!U) return null;
  const T = (p: XY) => p[0] * U![0] + p[1] * U![1], N: XY = [-U[1], U[0]], ts = a.ring.map(T), t0 = Math.min(...ts), t1 = Math.max(...ts);
  let t = T(cur), snapped = false;
  const gm = grid ? snapMarks(grid, a.ring, U) : [];
  const marks = gm.length ? gm : mods.flatMap(m => [m.a, m.b]).filter(p => pointIn(p, a.ring) || a.ring.some((q, k) => { const r2 = a.ring[(k + 1) % a.ring.length]; return Math.abs((p[0] - q[0]) * (r2[1] - q[1]) - (p[1] - q[1]) * (r2[0] - q[0])) < 0.05 * Math.hypot(r2[0] - q[0], r2[1] - q[1]); })).map(T);
  const near = marks.sort((x, y) => Math.abs(x - t) - Math.abs(y - t))[0];
  if (near != null && Math.abs(near - t) < (gm.length ? 0.9 : 0.6)) { t = near; snapped = true; } else t = Math.round(t * 10) / 10;
  t = Math.max(t0 + 1.2, Math.min(t1 - 1.2, t));
  const ns = a.ring.map(p => p[0] * N[0] + p[1] * N[1]), n0 = Math.min(...ns), n1 = Math.max(...ns), P = (nn: number): XY => [U![0] * t + N[0] * nn, U![1] * t + N[1] * nn];
  return { U, t, line: [P(n0), P(n1)], w1: t - t0, w2: t1 - t, snapped };
}
/** i va j orasidagi devorni j tomonga step metrga surish (i kattalashadi) */
export function editShift(pl: RulePlan, i: number, j: number, step: number, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M'): EditResult {
  const a = pl.apts[i], b = pl.apts[j]; if (!a || !b || i === j) return { ok: false, why: 'ikki kvartira tanlang' };
  const se = sharedEdge(a.ring, b.ring); if (se.len < 0.9) return { ok: false, why: 'kvartiralar yonma-yon emas' };
  let d: XY | null = null, bl = 0;
  for (let k = 0; k < a.ring.length; k++) { const p = a.ring[k], q = a.ring[(k + 1) % a.ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.5) continue; const s = sharedEdge([p, q], b.ring).len / 2; if (s > bl) { bl = s; d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; } }
  if (!d) return { ok: false, why: 'chegara topilmadi' };
  let N: XY = [-d[1], d[0]]; const cb = cen(b.ring); if ((cb[0] - se.mid[0]) * N[0] + (cb[1] - se.mid[1]) * N[1] < 0) N = [-N[0], -N[1]];
  const m = se.mid, slab: XY[] = [[m[0] - d[0] * 200, m[1] - d[1] * 200], [m[0] + d[0] * 200, m[1] + d[1] * 200], [m[0] + d[0] * 200 + N[0] * step, m[1] + d[1] * 200 + N[1] * step], [m[0] - d[0] * 200 + N[0] * step, m[1] - d[1] * 200 + N[1] * step]];
  const strip = inter([b.ring], [slab]); if (!strip.length) return { ok: false, why: 'surib boʻlmadi' };
  const na = union([a.ring, ...strip]), nb = diff([b.ring], strip).sort((x, y) => area(y) - area(x));
  if (na.length !== 1 || !nb.length || area(nb[0]) < 20) return { ok: false, why: 'qoʻshni kvartira juda kichrayadi' };
  const mop = pl.sections[b.sec]?.mop ?? pl.mop;
  if (sharedAny(nb[0], mop).len < 0.9) return { ok: false, why: 'qoʻshni kvartira koridordan uziladi' };
  if (!winsIn(nb[0], mods).length) return { ok: false, why: 'qoʻshni kvartira derazasiz qoladi' };
  const n = clone(pl); n.apts[i].ring = na[0]; n.apts[i].rooms = 0; n.apts[j].ring = nb[0]; n.apts[j].rooms = 0;
  return { ok: true, plan: finishPlan(n, mods, size) };
}
/** xonalar soni (derazalar sonidan koʻp emas) */
export function editRooms(pl: RulePlan, i: number, k: number, mods: FacadeMod[]): EditResult {
  const a = pl.apts[i]; if (!a) return { ok: false, why: 'kvartira tanlang' };
  if (k > a.mods.length) return { ok: false, why: `${a.mods.length} ta deraza — ${k} xona sigʻmaydi (har xona derazali)` };
  const n = clone(pl); n.apts[i].rooms = k; delete n.apts[i].k0; n.apts[i].walls = roomWalls(n.apts[i], mods); return { ok: true, plan: n };
}
/** kvartirani texnik / ombor xonasiga aylantirish */
export function editKind(pl: RulePlan, i: number, kind: RoomKind, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M'): EditResult {
  const a = pl.apts[i]; if (!a) return { ok: false, why: 'kvartira tanlang' };
  const n = clone(pl); n.apts.splice(i, 1); n.rooms.push({ ring: a.ring, kind, sec: a.sec, door: a.door }); return { ok: true, plan: finishPlan(n, mods, size) };
}
/** xonani kvartiraga qaytarish (derazasi boʻlsa) */
export function editRoomToApt(pl: RulePlan, r: number, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M'): EditResult {
  const q = pl.rooms[r]; if (!q) return { ok: false, why: 'xona tanlang' };
  if (!winsIn(q.ring, mods).length) return { ok: false, why: 'derazasiz xona kvartira boʻla olmaydi' };
  const n = clone(pl); n.rooms.splice(r, 1); n.apts.push({ rooms: 0, ring: q.ring, area: area(q.ring), door: q.door, mods: [], wet: [], walls: [], wing: 0, sec: q.sec }); return { ok: true, plan: finishPlan(n, mods, size) };
}
/** Saqlangan tahrir: kvartiralar va xonalar halqalari bilan generatsiya qilingan rejaga qoʻllash */
export interface PlanEditLocal { apts: { ring: XY[]; rooms: number; inner?: InnerOv; /** eshik joyi (Binokorda qoʻyilgan) */ door?: XY }[]; rooms: { ring: XY[]; kind: RoomKind; door?: XY }[] }
export function applyEdit(pl: RulePlan, e: PlanEditLocal, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M'): RulePlan {
  const n: RulePlan = { ...pl, apts: e.apts.map(a => ({ rooms: a.rooms, ring: a.ring, area: area(a.ring), door: cen(a.ring), mods: [], wet: [], walls: [], wing: 0, sec: 0, ...(a.inner ? { inner: { ...a.inner } } : {}), ...(a.door ? { hallDoor: a.door, doorFix: true } : {}) })), rooms: e.rooms.map(q => ({ ring: q.ring, kind: q.kind, sec: 0, door: q.door ?? cen(q.ring), ...(q.door ? { doorFix: true } : {}) })), sections: pl.sections.map(s => ({ ...s })) };
  const all = [...n.apts.map(a => a.ring), ...n.rooms.map(q => q.ring)];
  n.rest = diff(diff(pl.rest, all, 'none'), [], 'none');
  return finishPlan(n, mods, size, true);
}

/** Sanuzel + dahliz: eshik yonida, eshik devoriga parallel 3 × 2,2 m, kvartira ichida */
function wetZone(ring: XY[], door: XY): XY[] {
  let ei = 0, bd = Infinity;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((door[0] - a[0]) * dx + (door[1] - a[1]) * dy) / L2)), d = Math.hypot(a[0] + t * dx - door[0], a[1] + t * dy - door[1]); if (d < bd) { bd = d; ei = i; } }
  const a = ring[ei], b = ring[(ei + 1) % ring.length], tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / tl, ty = (b[1] - a[1]) / tl;
  let nx = -ty, ny = tx; if (!pointIn([door[0] + nx * 0.3, door[1] + ny * 0.3], ring)) { nx = -nx; ny = -ny; }
  const w = 1.5, d = 2.2, z: XY[] = [[door[0] - tx * w, door[1] - ty * w], [door[0] + tx * w, door[1] + ty * w], [door[0] + tx * w + nx * d, door[1] + ty * w + ny * d], [door[0] - tx * w + nx * d, door[1] - ty * w + ny * d]];
  return inter([z], [ring]).sort((x, y) => area(y) - area(x))[0] ?? [];
}

/** Xona boʻlinmalari: qoʻshni fasad modullari orasidan ichkariga (kvartira chuqurligining ~55 %) */
function roomWalls(a: RuleApt, mods: FacadeMod[]): [XY, XY][] {
  const out: [XY, XY][] = [], ms = [...a.mods].sort((x, y) => x - y).map(i => mods[i]), c = cen(a.ring);
  for (let j = 1; j < ms.length; j++) {
    const m = ms[j], pm = ms[j - 1]; if (Math.hypot(m.a[0] - pm.b[0], m.a[1] - pm.b[1]) > 0.05) continue;
    const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, dep = Math.abs((c[0] - m.a[0]) * nx + (c[1] - m.a[1]) * ny) * 1.1;
    out.push([m.a, [m.a[0] + nx * dep, m.a[1] + ny * dep]]);
  }
  return out;
}

/** Kvartira turlari ketma-ketligi: har qadamda ulushidan eng koʻp orqada qolgan tur */
function mixPicker(mix: number[]): (() => number) & { take: (k: number) => void; save: () => [number, number[]]; load: (st: [number, number[]]) => void } {
  const tot = mix.reduce((a, b) => a + b, 0) || 1, w = mix.map(v => v / tot), placed = mix.map(() => 0); let n = 0;
  const f = () => { n++; let k = 0, best = -Infinity; w.forEach((s, i) => { const d = s * n - placed[i]; if (s > 0 && d > best) { best = d; k = i; } }); placed[k]++; return k + 1; };
  // 05.11: tanlovsiz qoʻyilgan kvartira (seksiya uchidagi P / C) ham miksga hisoblanadi — qolgan oraliqlar kichikroq turlarga
  // 12.11: save/load — tekshiruv uchun chaqirilgan tanlov (capW) ketma-ketlikni surmasin
  return Object.assign(f, { take: (k: number) => { n++; placed[Math.max(0, Math.min(placed.length - 1, k - 1))]++; }, save: (): [number, number[]] => [n, placed.slice()], load: (st: [number, number[]]) => { n = st[0]; placed.splice(0, placed.length, ...st[1]); } });
}

/* ---------------- qoidalar tekshiruvi ---------------- */
export interface PlanCheck { id: string; title: string; ok: boolean | null; value: string; norm: string; source: string }
const f1 = (v: number) => v.toFixed(1).replace('.', ',');
/** h — yuqori turar qavat poli sathi (m); mods — fasad modullari (yorugʻlik tekshiruvi uchun) */
/** 12.12 kech: qorongʻi va chuqur kvartiralar («light» tekshiruvi) — planChecks va zanjir (miks ogʻirligi zaxirasi) uchun bitta hisob */
function darkInfo(pl: RulePlan, mods: FacadeMod[]): { maxDeep: number; deepN: number; dark: number } {
  const fr = (a: RuleApt) => mods.length && a.mods.every(i => mods[i]) ? winCredit(a.ring, mods) : a.mods.reduce((t, i) => t + (mods[i] ? Math.hypot(mods[i].b[0] - mods[i].a[0], mods[i].b[1] - mods[i].a[1]) : MOD), 0);
  const deep = pl.apts.map(a => a.area / Math.max(0.1, fr(a))), maxDeep = Math.max(0, ...deep);
  // 10.12 (egasi): chuqur kvartira — ichki rejada yashash xonalari va oshxona derazali, qorongʻi qismida faqat dahliz, yoʻlak, hoʻl xonalar,
  // kiyimxona boʻlsa yaroqli (aptplan.deepLit); fasad modullari boʻlmasa — eski qoida
  // 10.12 (egasi: «ikkalasiyam bizni qoidalarga zid» — 87,5 m² li 1 xonali va 18,5 m² kir yuvish xonali «4x → 2x»): chuqurligi ≤ 10,5 m
  // boʻlsa ham, derazali fasaddan 7,5 m (15 m qanotning yarmi) dan uzoq qismi > 10 m² kvartira — ichki reja bilan tekshiriladi
  // 0,5 m katakli tanlov (polygon-clipping qoʻshni modul tasmalarida yiqiladi): katak markazi kvartira ichida va hech bir derazali modulga
  // DARK_D dan yaqin emas — qorongʻi
  const darkPart = (a: RuleApt): number => {
    const segs = a.mods.map(i => mods[i]).filter(m => m && !m.blind), S = 0.5, xs = a.ring.map(p => p[0]), ys = a.ring.map(p => p[1]);
    const pin = (x: number, y: number) => { let c = false; for (let i = 0, j = a.ring.length - 1; i < a.ring.length; j = i++) { const [xi, yi] = a.ring[i], [xj, yj] = a.ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const near = (x: number, y: number) => segs.some(m => { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - m.a[0]) * dx + (y - m.a[1]) * dy) / L2)); return Math.hypot(x - m.a[0] - t * dx, y - m.a[1] - t * dy) <= DARK_D; });
    let n = 0;
    for (let x = Math.min(...xs) + S / 2; x < Math.max(...xs); x += S) for (let y = Math.min(...ys) + S / 2; y < Math.max(...ys); y += S) if (pin(x, y) && !near(x, y)) n++;
    return n * S * S;
  };
  // qiyshiq qirrali kvartira (oʻtkir / qiyshiq burchak ponasi) — qorongʻi qism geometriyadan koʻrinmaydi (pona deraza boshiga yaqin, lekin
  // xona devori ortida): har doim ichki reja bilan tekshiriladi
  const skew = (q: XY[]): boolean => { let L = 0, u: XY = [1, 0]; for (let i = 0; i < q.length; i++) { const p = q[i], r = q[(i + 1) % q.length], l = Math.hypot(r[0] - p[0], r[1] - p[1]); if (l > L) { L = l; u = [(r[0] - p[0]) / l, (r[1] - p[1]) / l]; } }
    return q.some((p, i) => { const r = q[(i + 1) % q.length], l = Math.hypot(r[0] - p[0], r[1] - p[1]); if (l < 0.5) return false; const c = Math.abs(((r[0] - p[0]) * u[0] + (r[1] - p[1]) * u[1]) / l); return c > 0.05 && c < 0.999; }); };
  const dpart = pl.apts.map(a => !mods.length ? 0 : skew(a.ring) ? Infinity : darkPart(a));
  const deepN = pl.apts.filter((_a, i) => deep[i] > MAX_DEPTH + 0.05 || dpart[i] > DARK_MIN).length;
  const dark = pl.apts.filter((a, i) => { const dp = deep[i] > MAX_DEPTH + 0.05; if (!dp && dpart[i] <= DARK_MIN) return false; return !(mods.length && deepLit(ownInterior(a, mods), a, mods, dp)); }).length;
  return { maxDeep, deepN, dark };
}
export function planChecks(pl: RulePlan, h: number, mods: FacadeMod[] = []): PlanCheck[] {
  if (pl.ns === 'UA' && !pnUA()) return withPN('UA', () => planChecks(pl, h, mods));
  const secs = pl.sections.length ? pl.sections : [{ mop: pl.mop, stairs: pl.stairs, lifts: pl.lifts, apts: pl.apts.map((_, i) => i), corridorLen: pl.corridorLen, corner: false }];
  const secOf = (i: number) => secs.find(s => s.apts.includes(i));
  // kirish: seksiya MOP + 1-qavat xolli tashqi (berk boʻlmagan) fasad modullariga qayerda tegadi — ikki yoʻnalish (≥ 120° farq) kerak
  // burchak boʻlmasi: ikki qoʻshni tomoni berk (chok) — koʻcha va hovli fasadlari 120° dan kam farq qiladi; hovliga chiqish qoʻshni boʻlma xolli orqali (tekshiruv qoʻllanmaydi)
  const difAz = (a: number, b: number) => Math.abs(((a - b + 180) % 360 + 360) % 360 - 180);
  const openAz = mods.filter(m => !m.blind).map(m => m.az), twoSided = openAz.some(a => openAz.some(b => difAz(a, b) >= 60));
  const entryNa = !mods.length || !twoSided;
  const entryBad = entryNa ? [] : secs.filter(sc => {
    if (!sc.apts.length) return false;
    // 07.12: burchak seksiyasida zina hovli fasadida — 1-qavatda zina katagidan bevosita tashqariga chiqish (ShNQ 2.08.01-24, 171) hovli kirishi
    const rings = [...sc.mop, ...((sc as RuleSection).entry ?? []), ...(sc.corner ? sc.stairs : [])], azs: number[] = [];
    for (const m of mods) { if (m.blind) continue; const seg: XY[] = [m.a, m.b, [(m.a[0] + m.b[0]) / 2 + (m.b[1] - m.a[1]) * 0.01, (m.a[1] + m.b[1]) / 2 - (m.b[0] - m.a[0]) * 0.01]]; if (sharedAny(seg, rings).len >= 0.9) azs.push(m.az); }
    const dif = (a: number, b: number) => Math.abs(((a - b + 180) % 360 + 360) % 360 - 180);   // 0..180
    return !azs.some(a => azs.some(b => dif(a, b) >= 60));   // burchak seksiyasida hovli fasadi koʻchaga perpendikulyar (90°) — ikki tomonlama sanaladi (30.10)
  });
  const noStair = secs.filter(s => s.apts.length && !s.stairs.length).length;   // kvartirali seksiyada zina yoʻq — mos emas (kichik boʻlaklar: 15 × 15 qanot)
  const noDoor = pl.apts.filter((a, i) => sharedAny(a.ring, secOf(i)?.mop ?? []).len < 0.9).length;
  const noWin = pl.apts.filter(a => !a.mods.length).length;
  const { maxDeep, deepN, dark } = darkInfo(pl, mods);
  let overlap = 0; for (let i = 0; i < pl.apts.length; i++) for (let j = i + 1; j < pl.apts.length; j++) overlap += inter([pl.apts[i].ring], [pl.apts[j].ring]).reduce((s, q) => s + area(q), 0);
  const big = secs.map(s => totalArea(pl, s.apts)), over = big.filter((A, k) => A > 550 && secs[k].stairs.length < 2).length, mid550 = big.filter((A, k) => A > 500 && A <= 550 && secs[k].stairs.length < 2).length;
  const perSec = secs.map(s => s.apts.length), maxPer = Math.max(0, ...perSec);
  // 05.11: kvartira eshigi (koridor bilan umumiy qirra oʻrtasi) → zina katagi eshigi (koridor bilan umumiy qirra); 08.12 dan — MOP ichidagi eng qisqa yoʻl (mopPaths)
  // 07.12: zina katagining MOP bilan umumiy qirralari bir nechta boʻlishi mumkin (koridor + liftlar orqasidagi xoll) — eshik sifatida
  // kvartira eshigiga eng yaqini olinadi (avval eng uzun umumiy qirra — xoll tomoni — olinib masofa 2–3 m ga oshib ketardi)
  // 07.12 (TALQIN): andoza zina oldidagi tambur — zina katagining qismi (yongʻinga chidamli eshik bilan); eshik tamburning koridor tomonida —
  // masofa shu eshikkacha (ShNQ 2.08.01-24, 173–175-bandlar: «kvartira eshigidan zina katagigacha»)
  const viaTambur = (d: XY, q: XY[], tb: XY[][]): XY => {
    for (const T of tb) {
      if (!T.some((p, k) => { const n = T[(k + 1) % T.length], L = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1; return Math.abs((d[0] - p[0]) * (n[1] - p[1]) - (d[1] - p[1]) * (n[0] - p[0])) / L < 0.15 && (d[0] - p[0]) * (n[0] - p[0]) + (d[1] - p[1]) * (n[1] - p[1]) > -0.15 * L && (d[0] - n[0]) * (p[0] - n[0]) + (d[1] - n[1]) * (p[1] - n[1]) > -0.15 * L; })) continue;
      const c = cen(q); let nx = d[0] - c[0], ny = d[1] - c[1];
      // zina qirrasining normali (zinadan tashqariga)
      let best = Infinity; for (let k = 0; k < q.length; k++) { const p = q[k], n = q[(k + 1) % q.length], L = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, h = Math.abs((d[0] - p[0]) * (n[1] - p[1]) - (d[1] - p[1]) * (n[0] - p[0])) / L; if (h < best) { best = h; const ex = (n[0] - p[0]) / L, ey = (n[1] - p[1]) / L; nx = -ey; ny = ex; if ((d[0] - c[0]) * nx + (d[1] - c[1]) * ny < 0) { nx = -nx; ny = -ny; } } }
      const dep = Math.max(0, ...T.map(v => (v[0] - d[0]) * nx + (v[1] - d[1]) * ny));
      if (dep > 0.2 && dep < 6) return [d[0] + nx * dep, d[1] + ny * dep];
    }
    return d;
  };
  const stairDoors = (q: XY[], mop: XY[][], tb: XY[][] = []): XY[] => {
    const out: XY[] = [];
    for (let k = 0; k < q.length; k++) {
      const p = q[k], n = q[(k + 1) % q.length], L = Math.hypot(n[0] - p[0], n[1] - p[1]); if (L < 1e-6) continue;
      const ux = (n[0] - p[0]) / L, uy = (n[1] - p[1]) / L;
      for (const b of mop) for (let j = 0; j < b.length; j++) {
        const r = b[j], t = b[(j + 1) % b.length];
        if (Math.abs((r[0] - p[0]) * uy - (r[1] - p[1]) * ux) > 0.12 || Math.abs((t[0] - p[0]) * uy - (t[1] - p[1]) * ux) > 0.12) continue;
        const t1 = (r[0] - p[0]) * ux + (r[1] - p[1]) * uy, t2 = (t[0] - p[0]) * ux + (t[1] - p[1]) * uy, lo = Math.max(0, Math.min(t1, t2)), hi = Math.min(L, Math.max(t1, t2)); if (hi - lo < 0.5) continue;
        // 07.12: eshik umumiy qism (maydoncha devori) boʻylab istalgan joyda (chetlaridan 0,45 m) — har 0,3 m da nomzod; masofa eng yaqinigacha
        const a0 = lo + Math.min(0.45, (hi - lo) / 2), a1 = hi - Math.min(0.45, (hi - lo) / 2);
        for (let m = a0; m <= a1 + 1e-6; m += Math.max(0.3, (a1 - a0) / 20)) out.push([p[0] + ux * m, p[1] + uy * m]);
      }
    }
    return out.length ? out.map(d => viaTambur(d, q, tb)) : [cen(q)];
  };
  // kvartira eshigi — finishPlan/doorEdge tanlagan oʻrin (koridor tomonidagi devor), MOP bilan eng uzun umumiy qirra emas (u xoll tomoniga tushib masofani oshirardi)
  // 08.12 (egasi, 1-bosqich): masofa MOP ichidagi eng qisqa yoʻl boʻylab (mopPaths); yoʻl topilmasa — avvalgi Manxetten (zaxira)
  const pathOf = new Map<number, (p: XY) => number | null>();
  const far = Math.max(0, ...pl.apts.map((a, i) => {
    const s = secOf(i), mop = s?.mop ?? pl.mop, d = a.door; const sc = (s?.stairs ?? pl.stairs).flatMap(q => stairDoors(q, mop, s?.tambur ?? [])); if (!sc.length) return 0;
    const key = s ? secs.indexOf(s) : -1;
    if (!pathOf.has(key)) pathOf.set(key, mopPaths([...mop, ...(s?.tambur ?? [])], sc));
    const g = pathOf.get(key)!(d);
    return g ?? Math.min(...sc.map(c => Math.abs(d[0] - c[0]) + Math.abs(d[1] - c[1])));
  }));
  // ShNQ 2.08.01-24: 173-band — derazasiz yoʻlakda eng uzoq kvartira eshigidan zinagacha ≤ 12 m; 174-band — yoʻlakda deraza yoki tutun chiqarish
  // klapani boʻlsa 7-jadvalning «boshi berk yoʻlak» ustuni (I, II olovbardoshlik, CO — 25 m; daraja sukuti TALQIN); 175-band — 28 m va undan baland binoda ≤ 12 m
  // 07.12: baho koʻrsatilgan (0,1 m gacha yaxlitlangan) qiymat boʻyicha — «≈ 12,1 m» yozilib «mos» chiqmasin
  const farR = +far.toFixed(1), evacOk = farR <= 12.05 ? true : h < 28 && farR <= 25.05 ? null : false;
  const rest = pl.rest.reduce((t, q) => t + area(q), 0);
  // 07.11 (egasi: «koridorga umuman insolyatsiya qilinmayapti — tabiiy yorugʻlik kerakmi?»): ShNQ 2.08.01-24, 325-band — zinapoya kataklari
  // (kvartira ichidagidan tashqari) tabiiy yoritiladi; 168-band — 28 m gacha uyda har qavatda tashqi devorda derazasi bor L1 zinapoya.
  // Fasad moduli (koʻr emas) zina katagi bilan ≥ 0,9 m umumiy boʻlsa — deraza bor deb olinadi
  const openSeg = (m: FacadeMod): XY[] => [m.a, m.b, [(m.a[0] + m.b[0]) / 2 + (m.b[1] - m.a[1]) * 0.01, (m.a[1] + m.b[1]) / 2 - (m.b[0] - m.a[0]) * 0.01]];
  const winLen = (rs: XY[][]) => mods.filter(m => !m.blind).reduce((t, m) => { const e = sharedAny(openSeg(m), rs); return t + (e.len >= 0.9 ? e.len : 0); }, 0);
  const stairsAll = secs.flatMap(sc => sc.apts.length ? sc.stairs : []);
  const cenQ = (q: XY[]): XY => [q.reduce((t, p) => t + p[0], 0) / q.length, q.reduce((t, p) => t + p[1], 0) / q.length];
  const isPress = (q: XY[]) => (pl.pressStairs ?? []).some(p => { const a = cenQ(p), b = cenQ(q); return Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.2; });
  const darkStairs = mods.length ? stairsAll.filter(q => !isPress(q) && winLen([q]) < 0.9).length : 0;
  // 325, 328-bandlar — «yoʻlakli turdagi» binolarda umumiy yoʻlak tabiiy yoritiladi, deraza yuzasi ≥ pol yuzasining 1/16.
  // TALQIN: 173-band seksiyada derazasiz xollga ruxsat beradi (eng uzoq kvartira eshigidan zinagacha ≤ 12 m) — shunday seksiya
  // «seksiya turi»; masofa > 12 m boʻlsa — «yoʻlakli tur» (174-band ham yoʻlakda deraza talab qiladi). Deraza balandligi 1,5 m — ANDOZA
  const WIN_H = 1.5;
  // 11.12: «yoʻlakli tur» (> 12 m) ham evakuatsiya bilan bitta oʻlchovda — MOP ichidagi eng qisqa yoʻl (mopPaths; topilmasa — Manxetten).
  // Avval Manxetten edi: oʻtkir / 90° burchak yadrosida (xoll orqali 11,7 m) seksiya «yoʻlakli» deb hisoblanib, 1:16 oyna talab qilinardi
  const farOf = (sc: (typeof secs)[number]) => Math.max(0, ...sc.apts.map(i => { const a = pl.apts[i], d = a.door; const tb = (sc as { tambur?: XY[][] }).tambur ?? [], st = sc.stairs.flatMap(q => stairDoors(q, sc.mop, tb)); if (!st.length) return 0;
    const k = secs.indexOf(sc); if (!pathOf.has(k)) pathOf.set(k, mopPaths([...sc.mop, ...tb], st)); const g = pathOf.get(k)!(d);
    return g ?? Math.min(...st.map(c => Math.abs(d[0] - c[0]) + Math.abs(d[1] - c[1]))); }));
  const corrSecs = secs.filter(sc => sc.apts.length && farOf(sc) > 12.05);
  // 07.12: yorugʻlik choʻntagidagi oyna poldan shiftgacha (balandligi 2,4 m — ANDOZA, 3,0–3,3 m qavatda); boshqalari 1,5 m
  const FULL_H = 2.4;
  const winArea = (sc: (typeof secs)[number]) => { const gz = (sc as { glaze?: XY[][] }).glaze ?? []; return mods.filter(m => !m.blind).reduce((t, m) => { const e = sharedAny(openSeg(m), sc.mop); if (e.len < 0.9) return t; const g = gz.length ? sharedAny(openSeg(m), gz).len : 0; return t + g * FULL_H + (e.len - Math.min(g, e.len)) * WIN_H; }, 0); };
  // 11.12: lift xolli (sc.hall) 328-band «umumiy yoʻlaklar» poliga kirmaydi — TALQIN (egasi: «zinaga yorugʻlik uchun bitta koridor ochamiz»)
  const corrFl = (sc: RuleSection) => sc.mop.reduce((t, q) => t + area(q), 0) - (sc.hall ?? []).reduce((t, q) => t + area(q), 0);
  const corrBad = mods.length ? corrSecs.filter(sc => winArea(sc) < corrFl(sc) / 16 - 1e-6) : [];
  const corrRatio = corrSecs.map(sc => { const fl = corrFl(sc); return fl > 0 ? winArea(sc) / fl : 0; });
  const ratioTxt = corrRatio.map(x => x > 0 ? '1:' + Math.round(1 / x) : '0').join(' / '), nStairs = stairsAll.length;
  // 07.12 (egasi): berk tutashuv (qoʻshni seksiya devori fasad boʻylab) uzunligi — yadro (lift ustuni + xoll ≈ 3,8 m) va ≤ 15 m² ombor
  // (≈ 2,2 m) dan ortsa, qolgani «musor» — bu hajm bosqichi (5-qadam) masalasi: seksiya burchakli qilinadi (choʻzilmasdan), ortiqcha
  // qism qoʻshni seksiyaga beriladi (u choʻzilmasa) yoki ochiq qoladi; qoʻshni boʻlmasa va joy yetsa — alohida seksiya
  const blindLen = (() => { let best = 0, cur = 0, dir: XY | null = null; for (const m of mods) { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy); if (l < 1.2) continue; const u: XY = [dx / l, dy / l], same = !!dir && Math.abs(dir[0] * u[0] + dir[1] * u[1]) > 0.98; if (m.blind) { cur = same ? cur + l : l; dir = u; best = Math.max(best, cur); } else { cur = 0; dir = null; } } return best; })();
  const BERK_MAX = 6.5;
  const list: PlanCheck[] = [
    ...(mods.length ? [{ id: 'berk', title: 'Berk tutashuv (qoʻshni seksiya devori) uzunligi', ok: blindLen <= BERK_MAX ? true : null, value: blindLen ? `eng uzuni ≈ ${f1(blindLen)} m` : 'berk tutashuv yoʻq', norm: `≤ ${f1(BERK_MAX)} m (yadro + ≤ 15 m² ombor); uzunroq — seksiya burchakli, ortiqcha qism qoʻshni seksiyaga yoki ochiq qoladi (5-qadam)`, source: 'Rejalash qoidasi (egasi, 07.12); ShNQ 2.08.01-24, 334-band (berk devorda yashash xonasi yoʻq)' } as PlanCheck] : []),
    { id: 'mop', title: 'Har kvartiraga eshik oʻz seksiyasi koridoridan', ok: noDoor === 0 && overlap < 0.5, value: noDoor ? `${noDoor} ta kvartiraga MOP dan kirish yoʻq` : `${pl.apts.length} / ${pl.apts.length}, boshqa kvartira orqali kirish yoʻq`, norm: 'kirish → zina-lift → koridor → kvartira', source: 'Rejalash qoidasi (evakuatsiya yoʻli faqat umumiy joylar orqali)' },
    { id: 'win', title: 'Har kvartirada deraza', ok: noWin === 0, value: noWin ? `${noWin} ta derazasiz` : 'hammasida', norm: 'har yashash xonasi fasadda', source: 'Rejalash qoidasi; insolyatsiya — SanQvaN 0102-25, 94–95' },
    { id: 'light', title: 'Kvartira chuqurligi va qorongʻi qismi', ok: dark === 0, value: dark ? `${dark} ta qorongʻi kvartira` : deepN ? `${deepN} ta chuqur kvartira — qorongʻi qismida faqat dahliz, yoʻlak, hoʻl xonalar, kiyimxona` : `eng chuquri ≈ ${f1(maxDeep)} m`, norm: `maydon / deraza fasadi ≤ ${f1(MAX_DEPTH)} m (TAXMIN); chuqurroq — yashash xonalari va oshxona derazali (≤ 6 m), xonalar soni sigʻgan; fasaddan ${f1(DARK_D)} m dan uzoq qismi > ${DARK_MIN} m² boʻlsa ham — qorongʻi qismida faqat dahliz, yoʻlak, hoʻl xonalar (≤ 12 m²), kiyimxona (≤ 14 m²) (egasi, 10.12)`, source: 'Rejalash qoidasi; ShNQ 2.08.01-24, 325, 330-bandlar; xona chuqurligi ≤ 6 m — SanQvaN 0102-25, 97-band' },
    { id: 'sec', title: 'Seksiyalar va kvartiralar soni seksiyada', ok: maxPer <= 8 ? true : null, value: `${secs.length} seksiya; seksiyada ${perSec.join(' / ')} kvartira`, norm: `bitta zina-lift yadroli seksiya ≤ ${pl.secMax ? f1(pl.secMax) : '—'} m (eshikdan zinagacha ${h >= 28 ? '12' : '25'} m + chetki kvartira); ≤ 8 kvartira — tavsiya`, source: 'ShNQ 2.08.01-24, 173–175-bandlar, 7-jadval; Strelka katalogi (≤ 8 kvartira — tavsiya)' },
    // 06.12 (egasi, 4-talab): liftlar soni qavatdan — 222 (13 m), 224 + 6-ilova (jadval), 228 (> 28 m — yongʻin lifti), 3-izoh (hisob)
    { id: 'liftn', title: 'Liftlar soni va sigʻimi', ok: !pl.liftRule ? null : pl.liftShort ? null : pl.liftRule.calc ? null : true,
      value: !pl.liftRule ? `${pl.lifts.length} ta (minora rejasi — jadval bilan solishtirilmagan)` : `${pl.liftRule.n} ta${pl.liftRule.kg.length ? ` (${pl.liftRule.kg.join(' + ')} kg)` : ''}${pl.liftRule.fire ? ', bittasi yongʻin lifti' : ''}${pl.liftShort ? `; ${pl.liftShort} tasi yadroga sigʻmadi — koʻrib chiqish` : ''}${pl.liftRule.traffic ? `; hisob: aylanma ${pl.liftRule.traffic.rtt} s, interval ${pl.liftRule.traffic.interval} s, 5 daq. ${pl.liftRule.traffic.hc5pct} % (${pl.liftRule.traffic.pop} kishi)` : ''}`,
      norm: '≤ 9 qavat — 1; 10–16 — 2 (qavatda kvartiralar ≤ 600 / 500 m², aks holda hisob); yuqori qavat poli < 13 m — lift shart emas; > 28 m — bittasi yongʻin lifti', source: pl.liftRule?.src ?? 'ShNQ 2.08.01-24, 222, 224, 228-bandlar, 6-ilova' },
    { id: 'corr', title: 'Umumiy koridor eni', ok: pl.corridorW >= 1.2, value: `${f1(pl.corridorW)} m`, norm: '≥ 1,2 m', source: 'ShNQ 2.01.02-04, 5.27' },
    { id: 'lift', title: 'Lift oldi maydonchasi eni', ok: pl.corridorW >= 1.6, value: `${f1(pl.corridorW)} m`, norm: '≥ 1,6 m', source: 'ShNQ 2.01.02-04, 5.31' },
    { id: 'stairs', title: 'Evakuatsiya zinalari (seksiya boʻyicha)', ok: over || noStair ? false : mid550 ? null : true, value: `${noStair ? `${noStair} seksiyada zina yoʻq; ` : ''}seksiya qavatida kvartiralar ≈ ${big.map(A => Math.round(A)).join(' / ')} m²${mid550 ? ' · 500–550 m² da bitta zina — toʻliq manzilli yongʻin signalizatsiyasi va barcha kvartiralarda ochiq balkon/lodjiya (188) shart' : ''}`, norm: '> 500 m² — kamida 2 ta zina; 500–550 m² — bitta zina shartli (190, 2-xatboshi); ≤ 500 m² — 1 ta (> 15 m da kvartirada avariya chiqishi)', source: 'ShNQ 2.08.01-24, 188, 190 (01/2-13, 06.04.2026 tahriri); ShNQ 2.01.02-04, 5.13' },
    { id: 'len', title: 'Umumiy koridor uzunligi', ok: pl.corridorLen <= 60, value: `eng uzuni ≈ ${Math.round(pl.corridorLen)} m`, norm: '> 60 m — 2-tur yongʻinga qarshi toʻsiq bilan boʻlinadi', source: 'ShNQ 2.01.02-04, 5.25' },
    { id: 'h28', title: 'Tutunsiz zina', ok: h > 28 ? null : true, value: `yuqori qavat ≈ ${Math.round(h)} m`, norm: h > 28 ? '> 28 m — tutunsiz zina kerak: N1 yoki bino ≤ 50 m, qavatda kvartiralar ≤ 500 m² va yongʻin lifti boʻlsa N2' : '≤ 28 m — oddiy zina', source: h > 28 ? 'ShNQ 2.01.02-04, 5.40; ShNQ 2.08.01-24, 194, 197-bandlar' : 'ShNQ 2.01.02-04, 5.40' },
    // kirish (egasi, 30.10): har seksiya xolli (1-qavatda skvoznoy kirish bilan) kamida ikki qarama-qarshi fasadga — koʻcha va hovli — chiqadi
    { id: 'kirish', title: 'Kirish: koʻcha va hovli tomondan', ok: entryBad.length ? false : entryNa ? null : true, value: entryBad.length ? `${entryBad.length} seksiya faqat bir tomonga chiqadi` : entryNa ? (mods.length ? 'burchak boʻlmasi — ochiq fasadlar bir tomonda; hovliga chiqish qoʻshni boʻlma orqali' : 'fasad modullari berilmagan') : `${secs.length} seksiya — ikki tomonlama`, norm: 'seksiya xolli (skvoznoy kirish) ikki qarama-qarshi fasadga chiqadi', source: 'Rejalash qoidasi (Strelka, «Kirish guruhi»)' },
    { id: 'evac', title: 'Eng uzoq kvartira eshigidan zinagacha (boshi berk yoʻlak)', ok: evacOk, value: `≈ ${f1(far)} m`, norm: h >= 28 ? '≤ 12 m (28 m va undan baland bino)' : evacOk === null ? '≤ 12 m derazasiz yoʻlakda; yoʻlakda deraza yoki tutun chiqarish klapani boʻlsa ≤ 25 m (I, II daraja, CO — TALQIN)' : '≤ 12 m derazasiz yoʻlakda (deraza yoki tutun chiqarish klapani bilan ≤ 25 m)', source: 'ShNQ 2.08.01-24, 172–175-bandlar, 7-jadval' },
    ...(pl.pressStairs?.length ? [{ id: 'zina-n2', title: 'Bosimli tutunsiz zina (N2, derazasiz)', ok: null, value: `${pl.pressStairs.length} ta — havo bosimi tizimi muhandislik loyihasida; liftlar alohida shaxtada, eshiklari xollga`, norm: 'bino ≤ 50 m, qavatda kvartiralar ≤ 500 m², liftlardan biri yongʻin lifti; tutunsiz zina hajmida lift yoʻq', source: 'ShNQ 2.08.01-24, 197, 185-bandlar' } as PlanCheck] : []),
    { id: 'stairlight', title: 'Zinapoya katagining tabiiy yoritilishi', ok: !mods.length || !stairsAll.length ? null : darkStairs ? false : pl.shortStairs ? null : true, value: !mods.length ? 'fasad modullari berilmagan' : !stairsAll.length ? 'zina yoʻq' : darkStairs ? 'zina katagi tashqi devorga chiqmaydi (derazasiz)' : pl.shortStairs ? 'zina katagi fasadda, lekin marsh uzunligi 5,7 m dan kam — koʻrib chiqish' : `zina katagi tashqi devorda derazali: ${nStairs} ta`, norm: h < 28 ? 'har qavatda tashqi devorda deraza (L1 zinapoya)' : 'tabiiy yoritilgan zinapoya katagi; > 28 m — tutunsiz zina turi ShNQ 2.01.02-04 boʻyicha (TALQIN)', source: h < 28 ? 'ShNQ 2.08.01-24, 325, 168-bandlar' : 'ShNQ 2.08.01-24, 325-band' },
    { id: 'corrlight', title: 'Umumiy yoʻlakning tabiiy yoritilishi', ok: !mods.length ? null : corrBad.length ? false : true, value: !mods.length ? 'fasad modullari berilmagan' : !corrSecs.length ? 'seksiya turi — derazasiz xoll (eshikdan zinagacha ≤ 12 m)' : corrBad.length ? 'yoʻlakli seksiyada yoʻlak derazasi pol yuzasining 1:16 dan kam' : `yoʻlakli seksiya: deraza / pol ${ratioTxt}`, norm: 'yoʻlakli turda deraza yuzasi ≥ umumiy yoʻlaklar pol yuzasining 1:16 (deraza balandligi 1,5 m — ANDOZA); lift xolli yoʻlak poliga kirmaydi — TALQIN (egasi 11.12); seksiya turida (eshikdan zinagacha ≤ 12 m) derazasiz xollga ruxsat — TALQIN', source: 'ShNQ 2.08.01-24, 325, 328, 173, 174-bandlar' },
    ...(rest > 3 ? [{ id: 'rest', title: 'Kvartiraga aylanmagan maydon (texnik)', ok: rest < 15 ? true : null, value: `≈ ${Math.round(rest)} m²`, norm: 'kam boʻlsin', source: 'Rejalash qoidasi' } as PlanCheck] : []),
    // 08.12 (egasi, seysmik 1-variant): chok seksiyalar chegarasida, burchak seksiyasining ikkinchi qanoti ≤ 6 m — qolgan qism kichik seksiyaga yetmasa qurilmaydi
    ...(pl.chainExt ? [{ id: 'chainext', title: 'Bino uchi seksiyaga moslab uzaytirildi', ok: null, value: `${f1(pl.chainExt)} m uzaytirildi — chokdan keyingi qoldiq kichik seksiyaga yetmadi, oʻrniga eng kichik seksiya (qavat maydoni ≥ 275 m², ≥ 4 kvartira); bino massivini ham shu uzunlikka oʻzgartiring`, norm: 'seksiya chegarasi = antiseysmik chok; burchakdan chiqqan qism ≤ 6 m; seksiya qavat maydoni ≥ 275 m² va ≥ 4 kvartira', source: 'QMQ 2.01.03-19, 3.1.1, 3.1.5; egasi qarori 08.12' } as PlanCheck] : []),
    ...(pl.lift4?.length ? [{ id: 'lift4', title: 'Koʻp kvartirali seksiyada liftlar', ok: null, value: `${pl.lift4.length} seksiyada qavatda ≥ 8 kvartira va bino 9 qavatdan baland — 4 lift (2 + 2) kerak, rejada ${pl.lift4.join(' / ')} ta; yadroni kengaytiring`, norm: 'qavatda ≥ 8 kvartira, > 9 qavat — 4 lift (liftga navbat)', source: 'egasi qarori 12.12' } as PlanCheck] : []),
    ...(pl.wingOff ? [{ id: 'tana', title: 'Oʻrta qanot rejaga kirmadi', ok: null, value: `${pl.wingOff} m² li qanot umurtqaga yopishgan: umurtqadagi kvartiralarning yorugʻligini toʻsadi yoki oʻzi seksiyaga yetmaydi`, norm: 'oʻrta qanot umurtqadan kamida 9 m uzoqda yoki qavat maydoni ≥ 275 m² li alohida seksiya', source: 'Rejalash qoidasi (egasi belgilari 22.12); ShNQ 2.07.01-23 (yongʻin masofasi)' } as PlanCheck] : []),
    ...(pl.slid ? [{ id: 'surildi', title: 'Ikkinchi korpus surildi', ok: null, value: `${f1(pl.slid)} m — birinchi korpusdan 6 m chiqib turadigan boʻldi, chok birinchisining uchida; bino massivini ham shunday oʻzgartiring`, norm: 'boʻlmadan chiqqan qism ≤ 6 m', source: 'QMQ 2.01.03-19, 3.1.1; egasi chizmasi 23.12' } as PlanCheck] : []),
    ...(pl.mirrorCut ? [{ id: 'zerkal', title: 'Ikkinchi blok birinchisining koʻzgusi', ok: null, value: `${f1(pl.mirrorCut)} m kesildi — Z binoning ikki L bloki bir xil (koʻzgu), uzunroq blokning ortigʻi olib tashlandi; bino massivini ham shunday oʻzgartiring`, norm: 'Z: chok chiqiqlar orasida, ikki blok — koʻzgu', source: 'egasi qarori 12.12' } as PlanCheck] : []),
    ...(pl.chainDrop ? [{ id: 'chaindrop', title: 'Bino uchi seksiyaga moslab qisqartirildi', ok: null, value: `${f1(pl.chainDrop)} m kesildi — chokdan keyingi qoldiq kichik seksiyaga (qavat maydoni ≥ 275 m², ≥ 4 kvartira) yetmaydi; bino massivini ham shu uzunlikka qisqartiring`, norm: 'seksiya chegarasi = antiseysmik chok; burchakdan chiqqan qism ≤ 6 m (chok kerak emas); seksiya qavat maydoni ≥ 275 m² va ≥ 4 kvartira', source: 'QMQ 2.01.03-19, 3.1.1, 3.1.5; egasi qarori 09.12' } as PlanCheck] : []),
  ];
  return pnUA() ? uaPlanChecks(list, { h, big, stairs: secs.map(s => s.stairs.length), noStair, corridorW: pl.corridorW, far: farR, secMax: pl.secMax ?? null, longCorr: corrSecs.length, darkCorr: corrBad.length, hasMods: mods.length > 0 }) : list;
}

/** Kvartira halqasining tashqi devor (bino konturi) ustidagi qismlari — bino konturi yoʻnalishida (CCW, tashqi normal oʻngda) */
export function facadeSegs(ring: XY[], outer0: XY[], tol = 0.12): [XY, XY][] {
  const outer = signedArea(outer0) < 0 ? [...outer0].reverse() : outer0, out: [XY, XY][] = [];
  for (let i = 0; i < outer.length; i++) {
    const p = outer[i], q = outer[(i + 1) % outer.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-6) continue;
    const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L, iv: [number, number][] = [];
    for (let j = 0; j < ring.length; j++) {
      const r = ring[j], s = ring[(j + 1) % ring.length];
      if (Math.abs((r[0] - p[0]) * uy - (r[1] - p[1]) * ux) > tol || Math.abs((s[0] - p[0]) * uy - (s[1] - p[1]) * ux) > tol) continue;
      const t1 = (r[0] - p[0]) * ux + (r[1] - p[1]) * uy, t2 = (s[0] - p[0]) * ux + (s[1] - p[1]) * uy, lo = Math.max(0, Math.min(t1, t2)), hi = Math.min(L, Math.max(t1, t2));
      if (hi - lo > 0.05) iv.push([lo, hi]);
    }
    iv.sort((a, b) => a[0] - b[0]);
    for (const [lo, hi] of iv) out.push([[p[0] + ux * lo, p[1] + uy * lo], [p[0] + ux * hi, p[1] + uy * hi]]);
  }
  return out;
}
