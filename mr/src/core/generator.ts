/**
 * Seksiya generatori: kvartal ichida seksiyalardan iborat binolar.
 * Har bir seksiya — alohida bino yozuvi (oʻz izi, qavati, turi), shuning uchun chegaralari aniq koʻrinadi
 * va har birini alohida tahrirlash mumkin.
 *
 * Meʼyoriy cheklovlar (ShNQ 2.07.01-23, 79-band 2-jadval izohlari; claude/archemistry-bloklar-va-normalar.md):
 *  - izoh 8: seysmik 8+ ball — parallel uzun tomonlar orasi ≥ 2·Hmax  → qatorlar oraligʻi va hovli kengligi qavatni cheklaydi;
 *  - izoh 3: yopiq hovli fasadlari orasi ≥ 2,3·Hmax (yopiq perimetrda).
 */
import { withPN } from './plannorm';
import { insetRobust } from './offset';
import { freeRect } from './labels';
import type { XY } from './geo';
import { signedArea, isSimple } from './geo';
import polygonClipping, { type Polygon } from 'polygon-clipping';
import { squareSections, avoidObstacles, assignEnds, type Obstacle3, dbnPairs } from './genfix';
import { lowriseBlock } from './lowrise';
import { logiLayout } from './logigen';
import { openRing, despike } from './offset';
import { kyOf } from './setback';
import { useDef } from './uses';
import { ugPlan } from './parkplan';
import { blockShape } from './seysmik';
import { daySteps, insolation, type Prism } from './sun'
import { ochiqGen, klasterGen, siniqGen, fireOpen, wingCut } from './gentypo2';
import { layoutStalls, trimStalls, parkAccess, parkingNeed, parkingNeedUA, sumNeed, BUILTIN_CORE, SALES_SHARE, groundShare, stallGross, PARK_MOD, type ParkModule } from './parking';
import { t30Need, COL_MAX, CAP_COL_NAME } from './mlpark';
import { facingMaxH, adgMaxH, intlRowGap, ADG_SRC, dbnMaxH, dbnSep, type NormSet } from '../norms/sets';

export type Typology = 'pogona' | 'taroq' | 'ochiq' | 'uklaster' | 'siniq' | 'avto' | 'yakka' | 'taunhaus' | 'juft' | 'hovli' | 'klaster' | 'villa' | 'perimetr' | 'qatorlar' | 'minora' | 'blok_minora' | 'blok_villa' | 'ofis_plita' | 'ofis_minora' | 'ofis_hovli' | 'meh_plita' | 'meh_minora' | 'savdo_blok' | 'savdo_minora' | 'savdo_qator' | 'ombor';
export type SecKind = 'burchak' | 'oddiy' | 'qator' | 'uy' | 'taunhaus' | 'villa' | 'minora' | 'stilobat' | 'savdo' | 'arka';
export type ParkingKind = 'yoq' | 'yer_osti' | 'stilobat' | 'yer_usti';

export interface GenParams {
  typology: Typology;
  /** 05.12 (egasi): 1-qavat savdosi — «kocha» (sukut): faqat koʻchaga qaragan seksiyada, hovli tomoni yordamchi; «hammasi» — har seksiyada butun qavat */
  ground?: 'kocha' | 'hammasi';
  /** eng koʻp va eng kam qavat */
  maxF: number; minF: number;
  /** 12.11 (uchastka shartlari): binolar orasi, eng kam, m — qator oraligʻi shundan kam boʻlmaydi (xalqaro toʻplamda ADG oʻrniga) */
  gapMin?: number;
  /** seksiya chuqurligi (eni), m */
  depth: number;
  /** seksiya uzunligi (moʻljal), m */
  secLen: number;
  /** seysmik boʻlma uzunligi chegarasi, m (QMQ 2.01.03-19, 3.1-jadval) — seksiya va birlashgan boʻlak shundan oshmaydi */
  maxLen?: number;
  /** seysmik rejim: chiqib turgan qism chegarasi, m (3.1.1) — burchak L qoʻli shundan oshmaydi, burchak seksiyalari birlashtirilmaydi (chok) */
  maxProj?: number;
  /** qizil chiziqdan (kvartal chegarasidan) chekinish, m */
  setback: number;
  /** chekinish fasad balandligiga qarab avtomatik (core/setback, andoza H/W) — setback shu bilan almashtiriladi */
  setbackAuto?: boolean;
  /** avto chekinish: qoʻshimcha andoza — koʻcha kesimi H/W chegarasi (0 / yoʻq — oʻchiq) */
  hw?: number;
  /** avto chekinish: uchastka chetlari (loyiha koʻchasi boʻlmagan qirralar) — mavjud koʻcha yoki qoʻshni hudud (2-jadval) */
  siteEdges?: 'kocha' | 'qoshni';
  /** hisoblangan (saqlanmaydi): har qirra boʻyicha chekinishdan keyingi joylashtirish chegarasi — inset oʻrniga */
  setbackRing?: XY[];
  /** 05.11 (egasi: «yer osti parkovkani chekinishga nima aloqasi bor?»): yer osti avtoturargoh chegarasi kvartal/parsel chegarasidan —
   *  koʻcha tomondan ugStreet, qoʻshni tomondan ugSide, m (ANDOZA; ShNQ 2.07.01-23, 209-band 8-jadval — tarmoqlardan poydevorgacha).
   *  ugRing — hisoblangan (saqlanmaydi): qirra turiga qarab ichkariga surilgan halqa */
  ugStreet?: number;
  ugSide?: number;
  ugRing?: XY[];
  /** hisoblangan (saqlanmaydi): 1-qavat balandligi (settings.groundH, core/levels) — noturar 1-qavatli seksiyalar baland */
  groundH?: number;
  /** 04.11 (audit): maydon seysmikligi, ball — 8+ da qatorlar orasi 2·Hmax (8-izoh), aks holda Hmax·kʏ (2-jadval) */
  seismic?: number;
  /** 05.11 (egasi): rekonstruksiya / renovatsiya / murakkab shaharsozlik sharoiti — ShNQ 2.07.01-23, 79-band 2-jadval, 7-izoh:
   *  jadval masofalari ikki barobargacha qisqaradi (≥ 6 m); 8-izoh (2·Hmax) va 3-izoh (2,3·Hmax) ham yarmiga — TALQIN */
  recon?: boolean;
  /** 11.12 (egasi, kartada «Ha, doim»): 7-izoh doim — masofalar yarmiga (2·H → H), keyin insolyatsiya tekshiruvi (22.03, ≥ 2 soat uzluksiz,
   *  1-turar qavat derazasi, seksiyaning eng quyoshli uzun fasadi); oʻtmasa janubdagi toʻsuvchi pasaytiriladi yoki seksiya olinadi.
   *  false — toʻliq jadval masofasi (2·H). Xalqaro meʼyorlarda qoʻllanmaydi */
  insol?: boolean;
  /** 04.11: past uylar orasidagi yongʻin masofasi, m (ShNQ 2.07.01-23, 56-jadval; core/firedist) — yoʻq boʻlsa 6 */
  lowFire?: number;
  /** perimetrda har ~100 m da oʻtish (arka) qoldirish */
  passages: boolean;
  /** pastki noturar qavatlar (koʻchaga qaragan seksiyalarda) */
  nonRes: number;
  /** maqsadli UMN (FAR); 0 — oʻchiq. Berilsa, qavatlar shu qiymatga yaqinlashtiriladi (maxF — yuqori chegara) */
  far?: number;
  /** minora qavati */
  towerF?: number;
  /** stilobat qavatlari (0 — yoʻq) */
  stylobate?: number;
  parking?: ParkingKind;
  /** yer osti qavatlari (meʼyor boʻyicha oʻchiq boʻlsa) */
  parkLevels?: number;
  /** joylashtirish moduli (dizayn-kod 6.3) */
  parkModule?: ParkModule;
  /** seksiya uzunligi aniq (secLen × depth); oʻchiq — qirra teng boʻlaklarga boʻlinadi (secLen — moʻljal) */
  exact?: boolean;
  /** joylar soni 29-jadval talabi boʻyicha (yer osti sathlari avtomatik) */
  parkNorm?: boolean;
  /** 11.11: hisoblangan (saqlanmaydi): meʼyorlar toʻplami (norms/sets) — 'intl' da masofalar ADG 3F-1, parkovka talabi yoʻq; yoʻq / 'UZ' — ShNQ (oʻzgarishsiz) */
  norms?: NormSet;
  /** 19.12.2026: hisoblangan (saqlanmaydi), faqat UA — quyosh uchun fasadlar orasi ≥ sunK·H (DBN 6.1.18 eng kichik masofasidan tashqari); yoʻq — generator oʻzi tanlaydi */
  sunK?: number;
  /** 12.11 (egasi: «yoqmasa — yoqqan variant chiqquncha yangilab generatsiya»): variant raqami (0 — asosiy). Har raqam — boshqa
   *  joylashuv: boʻlinish qaysi burchakdan boshlanadi va seksiya uzunligi (±20 %, modulga yaxlitlab); meʼyoriy tekshiruvlar oʻzgarmaydi */
  variant?: number;
}
/** Talab hisobi uchun loyiha sozlamalari */
export interface GenOpts { use?: string; /** 02.11: logistika turi (ZoneLabel.sub) va yaqin temir yoʻl (mahalliy metr) — core/logigen */ logi?: string; rails?: XY[][]; aptNet?: number; netToGross?: number; /** 04.11: 29-jadval — Toshkent shahri/viloyati (sukut) yoki boshqa viloyat */ tashkent?: boolean; /** toʻsiqlar (mahalliy metr): saqlanadigan mavjud, qoʻlda chizilgan va boshqa guruh binolari, h — balandlik (m) */ avoid?: Obstacle3[]; /** 05.12: seksiya koʻchaga (loyiha koridori yoki mavjud yoʻl) qaraganmi — 1-qavat savdosi uchun */ onStreet?: (s: GenSection) => boolean; /** 11.12: joy (insolyatsiya uchun), ° — yoʻq boʻlsa Toshkent */ lat?: number; lng?: number }

/** 05.11: yer osti avtoturargoh chegarasi — kvartal chegarasidan, m (ANDOZA) */
export const UG_STREET = 3, UG_SIDE = 1;
/** 22.12 (egasi, J5 / K4 varaqlari: burchakning kalta tomoni chokkacha 6 m): seysmik cheklovsiz hududda ham toʻgʻri burchak qoʻli 6 m (avval 8 m edi —
 *  12 qavatda kvartira chok ustiga tushardi). Seysmik hududda chegara oʻzgarmaydi: QMQ 2.01.03-19, 3.1.1 (maxProj) */
export const CORNER_ARM = 6;
const RIGHT_TOL = Math.sin(10 * Math.PI / 180);
export const DEFAULT_GEN: GenParams = { typology: 'perimetr', maxF: 12, minF: 5, depth: 15, secLen: 30, setback: 6, passages: true, nonRes: 1, far: 0, towerF: 16, stylobate: 0, parking: 'yoq', parkLevels: 1, parkModule: 'p90', parkNorm: true };

/** face — hovliga qaragan fasad oʻrtasi va ichkari normal (qarshidagi binogacha masofa uchun) */
export interface GenSection { ring: XY[]; floors: number; kind: SecKind; nonRes: number; /** past qavatli uy uchastkasi (lowrise) */ plot?: XY[]; /** derazasiz torets qirralari (ring[i]→ring[i+1]); generatsiyada belgilanadi */ blind?: number[]; face?: { p: XY; n: XY }; /** pastki sathi (qavatlarda) — stilobat ustidagi seksiyalar uchun */ z0?: number; use?: string; /** antiseysmik chok (L uy) */ joint?: boolean; /** 02.11: dok darvozalar — ring qirrasi va soni (core/logigen) */ docks?: { edge: number; n: number }[]; /** 02.11: zal balandligi, m (core/levels) */ hall?: number; /** 05.12: noturar qavat — koʻcha tomoni savdo, hovli yordamchi (core/parking: groundShare) */ ground?: 'yarim' | 'yordamchi' }
export interface GenParking { kind: Exclude<ParkingKind, 'yoq'>; ring: XY[]; levels: number; spaces: number; need?: number; module?: ParkModule; stalls?: XY[][]; aisles?: XY[][]; /** 08.12: yer osti / stilobat tipik sathi — rampa, tugunlar, ustunlar */ ramps?: XY[][]; cores?: XY[][]; cols?: XY[][]; /** 02.11: yuk hovlisi — stalls tirkama joylari, aisles apron (yengil avtomobil hisobiga kirmaydi); spur — temir yoʻl shoxobchasi */ truck?: true; spur?: XY[] }
export interface GenResult { sections: GenSection[]; capFloors: number | null; notes: string[]; parking?: GenParking; typology?: Typology; far?: number }

const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]];
const mul = (a: XY, k: number): XY => [a[0] * k, a[1] * k];
const len = (a: XY) => Math.hypot(a[0], a[1]);
const unit = (a: XY): XY => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0];

/** 12-band: aniq oʻlcham statistikasi (generate() da nolga tushiriladi) */
let XS = { full: 0, short: 0, gap: 0, stretch: 0 };
/** 18.11 (T0): variant boʻyicha joylashuv tutqichlari — generate() har chaqiruvda oʻrnatadi. ox/oy — nuqtali binolar toʻrining
 *  boʻsh joyda siljishi (0 — bir chetga, 0,5 — markaz, 1 — ikkinchi chetga); stg — har ikkinchi qatorni yarim qadamga surish (shaxmat);
 *  cs — «blok + minora» da minora burchaklari: 0 — ikkala shimoliy, 1 — shimoli-gʻarbiy, 2 — shimoli-sharqiy. Meʼyoriy masofalar oʻzgarmaydi */
let PV = PV0();
/** 09.12 (egasi: «generatsiya koʻp variant bera olmayapti»): variant 0 — asosiy; qolgan tutqichlar ham shu yerda.
 *  eo — qirralar navbati: qaysi qirra birinchi quriladi (notekis kvartal) / qaysi tomoni ochiq (perimetr: 0 yopiq, 1 janub, 2 sharq, 3 gʻarb);
 *  mir — aniq oʻlchamda qoldiq qirraning boshida (oxirida emas); sc — balandlik sxemasi (varyScheme); ra — qatorlar yoʻnalishi (rows);
 *  fill — perimetr hovlisiga ichki qatorlar (fillCourt; har uchinchi variantda hovli ochiq qoladi) */
function PV0() { return { ox: 0.5, oy: 0.5, stg: false, cs: 0, eo: 0, mir: false, sc: 0, ra: 0, fill: true }; }
/** 11.11 (L3): UMN maqsadi boʻyicha tanlovda erishilgan eng kam / eng koʻp UMN (qavat minF…maxF) */
let farLo = Infinity, farHi = 0;
/**
 * Qirra oraligʻini [c0, c1] seksiyalarga boʻlish.
 * Moʻljal rejimi — teng boʻlaklar (uzunlik ≈ len). Aniq rejim — har seksiya aynan len; qoldiq ≥ 9 m — qisqa seksiya (oxirida),
 * 6–9 m — oraliq (oʻrtada; bitta seksiyada — oxirida), 3–6 m — oxirgi seksiya bilan teng ikki qisqa seksiya, < 3 m — oxirgi seksiyaga qoʻshiladi (izohda koʻrsatiladi).
 */
function spans(c0: number, c1: number, len: number, exact: boolean, maxLen?: number): [number, number][] {
  // 09.12: variant — qoldiq (qisqa seksiya yoki oraliq) qirraning boshida: boʻlaklar teskari tomondan oʻlchanadi
  if (PV.mir && exact) return spansRaw(c0, c1, len, exact, maxLen).map(([a, b]) => [c0 + c1 - b, c0 + c1 - a] as [number, number]).reverse();
  return spansRaw(c0, c1, len, exact, maxLen);
}
function spansRaw(c0: number, c1: number, len: number, exact: boolean, maxLen?: number): [number, number][] {
  const span = c1 - c0, out: [number, number][] = [];
  // teng boʻlaklar: seysmik chegara berilsa — boʻlak undan oshmasin (yaxlitlash 1,5·len gacha chiqarishi mumkin edi)
  if (!exact) { const m = Math.max(1, Math.round(span / len), maxLen ? Math.ceil(span / maxLen - 1e-6) : 1), st = span / m; for (let k = 0; k < m; k++) out.push([c0 + k * st, c0 + (k + 1) * st]); return out; }
  const m = Math.floor(span / len + 1e-6), rem = span - m * len;
  if (m === 0) { XS.short++; return [[c0, c1]]; }
  if (rem < 0.5) { for (let k = 0; k < m; k++) out.push([c0 + k * len, c0 + (k + 1) * len]); XS.full += m; return out; }
  if (rem >= 9) { for (let k = 0; k < m; k++) out.push([c0 + k * len, c0 + (k + 1) * len]); out.push([c0 + m * len, c1]); XS.full += m; XS.short++; return out; }
  // 10.12 (egasi: «yonidan boshqa seksiya generatsiya boʻlaveradi, minimumdan tushmagan m²da»): 3–6 m oraliq yongʻin masofasidan
  // (56-jadval, 6 m) kam — Meʼyorga moslash seksiyani olib tashlardi (burchak yonida teshik). Endi oxirgi toʻliq seksiya + qoldiq
  // teng ikki qisqa seksiyaga boʻlinadi (har biri ≥ (len + 3) / 2 ≥ 9 m)
  if (rem < 6 && rem >= 3) {
    for (let k = 0; k < m - 1; k++) out.push([c0 + k * len, c0 + (k + 1) * len]);
    const t0 = c0 + (m - 1) * len, h = (c1 - t0) / 2; out.push([t0, t0 + h], [t0 + h, c1]);
    XS.full += m - 1; XS.short += 2; return out;
  }
  if (rem >= 3) {
    const a = m >= 2 ? Math.ceil(m / 2) : m; let t = c0;   // bitta seksiyada — oraliq oxirida
    for (let k = 0; k < m; k++) { if (k === a) t += rem; out.push([t, t + len]); t += len; }
    XS.full += m; XS.gap++; return out;
  }
  for (let k = 0; k < m; k++) out.push([c0 + k * len, k === m - 1 ? c1 : c0 + (k + 1) * len]);
  XS.full += m - 1; XS.stretch++; return out;
}

/** CCW halqa; qisqa qirralar va deyarli toʻgʻri burchaksiz uchlarni olib tashlash */
export function clean(r0: XY[], minEdge = 6): XY[] {
  let r = signedArea(r0) < 0 ? r0.slice().reverse() : r0.slice();
  for (let guard = 0; guard < 50 && r.length > 3; guard++) {
    let changed = false;
    for (let i = 0; i < r.length && r.length > 3; i++) {
      const p = r[(i - 1 + r.length) % r.length], c = r[i], n = r[(i + 1) % r.length];
      const a = unit(sub(c, p)), b = unit(sub(n, c));
      if (len(sub(n, c)) < minEdge || Math.abs(cross(a, b)) < 0.12 && a[0] * b[0] + a[1] * b[1] > 0) { r.splice(i, 1); changed = true; break; }
    }
    if (!changed) break;
  }
  return r;
}

/** Ichkariga ofset (CCW halqa, chap tomoni ichkari), uchlarda kesishma (miter) */
export function inset(r: XY[], d: number): XY[] | null {
  return insetMiter(r, d) ?? (d > 0 ? insetRobust(r, d, 20) : null);   // oʻtkir burchak / botiq shakl — tasma ayirish usuli
}
function insetMiter(r: XY[], d: number): XY[] | null {
  const n = r.length, out: XY[] = [];
  for (let i = 0; i < n; i++) {
    const p = r[(i - 1 + n) % n], c = r[i], q = r[(i + 1) % n];
    const u0 = unit(sub(c, p)), u1 = unit(sub(q, c)), n0: XY = [-u0[1], u0[0]], n1: XY = [-u1[1], u1[0]];
    const m = unit(add(n0, n1)), cos = m[0] * n0[0] + m[1] * n0[1];
    if (cos < 0.25) return null; // juda oʻtkir burchak
    out.push(add(c, mul(m, d / cos)));
  }
  if (!isSimple(out) || signedArea(out) <= 0) return null;
  return out;
}

/** Halqa ichidagi eng tor joy (OBB qisqa tomoni) — hovli kengligi taxmini */
export function minWidth(r: XY[]): number {
  let best = Infinity;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], u = unit(sub(b, a)), v: XY = [-u[1], u[0]];
    let v0 = Infinity, v1 = -Infinity; for (const p of r) { const t = p[0] * v[0] + p[1] * v[1]; v0 = Math.min(v0, t); v1 = Math.max(v1, t); }
    best = Math.min(best, v1 - v0);
  }
  return best;
}

const FLOOR_H = 3.3;
/** 01.11: baland 1-qavat qoʻshimchasi (groundH − qavat balandligi), m — 1-qavati noturar boʻlsa (core/levels.tallBase) */
const dgOf = (g: GenParams, floorH: number): number => (g.nonRes > 0 && g.groundH && g.groundH > floorH ? g.groundH - floorH : 0);
/** arka ostidagi ochiq balandlik, qavatlarda (2 × 3,3 = 6,6 m ≥ 4,25 m) */
/** 04.11 (egasi: «arka = portal — faqat 1-qavat ochiq, yuqorisi seksiyaga ulangan»): arka ostida 1 qavat ochiq.
 *  Transport oʻtadigan arka balandligi ≥ 4,25 m (ShNQ 2.08.01-24, 159-band) — 1-qavat balandligi bilan taʼminlanadi, `arch-159` qoidasi tekshiradi */
export const ARCH_F = 1;
/** 04.11 (egasi: «balandligiga qarab — 3,5–4 m da arka kerak emas, 5,7 m qilsam arka va antresol avtomatik»):
 *  1-qavat ≥ 4,25 m — arka (1-qavat ochiq, portal); pastroq — arka qurilmaydi, oʻtish ochiq oraliq boʻlib qoladi (0) */
export const archF = (g: Pick<GenParams, 'groundH'>, floorH: number): number => ((g.groundH ?? floorH) >= 4.25 - 1e-6 ? ARCH_F : 0);

export function generateBase(block: XY[], g: GenParams, floorH = FLOOR_H): GenResult {
  const notes: string[] = [];
  const outer0 = (g.setbackRing ?? inset(clean(block), g.setback));
  if (!outer0) return { sections: [], capFloors: null, notes: ['Kvartal juda tor yoki shakli murakkab — chekinishdan keyin joy qolmadi'] };
  const A = clean(outer0, Math.max(6, g.depth * 0.6));
  if (g.typology === 'qatorlar') return PV.ra ? rowsTurned(A, g, floorH, notes) : rows(A, g, floorH, notes);
  // toza perimetr (L-burchaklar) faqat qavariq va yetarli keng kvartalda; aks holda — istalgan shakl uchun zaxira algoritm
  const allConvex = A.every((_, i) => cross(unit(sub(A[i], A[(i - 1 + A.length) % A.length])), unit(sub(A[(i + 1) % A.length], A[i]))) > -0.05);
  // perimetrning L-burchak mantigʻi ~90° burchak uchun; oʻtkir (< 50°) burchakda burchak seksiyasi qurilmay, qoʻshni seksiyalar
  // ustma-ust tushardi va qatorda oraliq qolardi (egasi, 21.10, 24-band) — bunday kvartal qirralar boʻylab toʻldiriladi
  const minAng = Math.min(...A.map((_, i) => { const u1 = unit(sub(A[i], A[(i - 1 + A.length) % A.length])), u2 = unit(sub(A[(i + 1) % A.length], A[i])); return Math.acos(Math.max(-1, Math.min(1, -(u1[0] * u2[0] + u1[1] * u2[1])))) * 180 / Math.PI; }));
  // toʻgʻri burchakli (90° ± 12°) qavariq kvartal — klassik perimetr; qolgani — faqat toʻgʻri toʻrtburchak seksiyalar (orthoFill):
  // qiya qirrali parselda seksiya chegaradan chekinadi, shakli buzilmaydi (27.10, tester: «qiyshiq, noodatiy formalar»)
  const maxDev = Math.max(...A.map((_, i) => { const u1 = unit(sub(A[i], A[(i - 1 + A.length) % A.length])), u2 = unit(sub(A[(i + 1) % A.length], A[i])); return Math.abs(Math.acos(Math.max(-1, Math.min(1, -(u1[0] * u2[0] + u1[1] * u2[1])))) * 180 / Math.PI - 90); }));
  // 07.11 (egasi: «toʻgʻri kvadrat parseldayam burchak seksiyalari qiyshiq — nega 90° boʻlolmaydi?»): kvartal burchaklari 90° dan
  // ≤ ORTHO_TOL farq qilsa (OSM koʻcha oʻqlari biroz qiya — koʻzga toʻgʻri toʻrtburchak), qirralar eng uzun qirraga nisbatan 0/90° ga
  // tekislanadi va chekinish chizigʻi ichiga suriladi — burchak seksiyalari toʻgʻri burchakli. Kattaroq ogʻishda — avvalgidek kvartal burchagiga ergashadi
  const Aq = allConvex && maxDev > 0.05 && maxDev <= ORTHO_TOL ? orthoSnap(A) : null;
  const AP = Aq ?? A;
  let r = allConvex && minAng >= 50 && maxDev <= PERIM_DEV && insetMiter(AP, g.depth) ? perimeter(AP, g, floorH, notes) : null;
  // hovli shunchalik torki, minimal qavat ham sigʻmaydi — yopiq perimetr oʻrniga qirralar boʻylab (qarshi qatorlar olib tashlanadi)
  if (!r || !r.sections.length || (r.capFloors != null && r.capFloors < g.minF)) { notes.length = 0; r = orthoFill(A, g, notes); }
  facingCap(r, g, floorH);
  return r;
}

/**
 * 10.12 (egasi: «90° va boshqa burchaklarda burchak seksiya qoʻyilmayapti, prototip boʻyicha qoʻyishi kerak»): qavariq kvartalda
 * klassik perimetr (burchak seksiyasi uch burchagiga ergashadi) 90° ± 40° gacha; avval ± 12° edi — qiya kvartal orthoFill ga tushib,
 * burchaklar boʻsh qolardi. Oraliq seksiyalar baribir toʻgʻri toʻrtburchak (qirra boʻylab)
 */
const PERIM_DEV = 40;
/** 07.11: «koʻzga toʻgʻri» kvartal — burchaklari 90° dan shuncha (°) farq qilsa toʻgʻri burchakka tekislanadi (TALQIN) */
export const ORTHO_TOL = 4;
/**
 * Qavariq koʻpburchak qirralarini eng uzun qirra yoʻnalishiga nisbatan 0/90° ga tekislash: har qirra chizigʻi oʻz uchlaridan
 * ichkariroq tomonga suriladi (natija A ichida — chekinish buzilmaydi); uchlar — qoʻshni chiziqlar kesishmasi.
 * Biror qirra ORTHO_TOL dan koʻp ogʻsa yoki ketma-ket qirralar parallel boʻlib qolsa — null.
 */
export function orthoSnap(A: XY[], tol = ORTHO_TOL): XY[] | null {
  const n = A.length; if (n < 4) return null;
  const sg = signedArea(A) >= 0 ? 1 : -1;
  let L0 = -1, th0 = 0;
  for (let i = 0; i < n; i++) { const a = A[i], b = A[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > L0) { L0 = l; th0 = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  const lines: { u: XY; N: XY; c: number; k: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = A[i], b = A[(i + 1) % n], th = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const k = Math.round((th - th0) / (Math.PI / 2)), s = th0 + k * Math.PI / 2;
    if (Math.abs(th - s) * 180 / Math.PI > tol) return null;
    const u: XY = [Math.cos(s), Math.sin(s)], N: XY = [-u[1] * sg, u[0] * sg];   // ichkari normal
    lines.push({ u, N, c: Math.max(N[0] * a[0] + N[1] * a[1], N[0] * b[0] + N[1] * b[1]), k: ((k % 4) + 4) % 4 });
  }
  const out: XY[] = [];
  for (let i = 0; i < n; i++) {
    const p = lines[(i - 1 + n) % n], q = lines[i];
    if (p.k % 2 === q.k % 2) return null;   // parallel qoʻshni qirralar
    const det = p.N[0] * q.N[1] - p.N[1] * q.N[0]; if (Math.abs(det) < 1e-9) return null;
    out.push([(p.c * q.N[1] - p.N[1] * q.c) / det, (p.N[0] * q.c - p.c * q.N[0]) / det]);
  }
  if (!isSimple(out) || Math.abs(signedArea(out)) < 0.85 * Math.abs(signedArea(A))) return null;
  return out;
}

/**
 * Istalgan shakl: uzun qirralardan boshlab qirra boʻylab tasma (chuqurlik D) — kvartalga qirqiladi, oldin joylanganlardan
 * ayiriladi; qolgan BOʻSH qism butunicha seksiyalarga boʻlinadi (oraliq qolmaydi). Burchakda qolgan kichik boʻlak — qoʻshni
 * seksiyaga qoʻshiladi (L-shakl), alohida «uzilgan» boʻlak boʻlib qolmaydi.
 */
export function edgeFill(A: XY[], g: GenParams, notes: string[]): GenResult {
  const D = g.depth, n = A.length, sections: GenSection[] = [];
  const P = (r: XY[]): Polygon => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])];
  const poly: Polygon = P(A);
  const placed: Polygon[] = [];
  const meta: { edge: number; first: boolean; last: boolean }[] = [];
  const order = edgeOrder(A);
  const southward = (N: XY) => N[1] > 0.55; // ichkari normal shimolga → qirra janubda
  const ringsOf = (mp: [number, number][][][]): XY[][] => mp.map(pp => { const r = pp[0].slice(0, -1).map(q => [q[0], q[1]] as XY); return signedArea(r) < 0 ? r.reverse() : r; });
  /** kichik boʻlakni tegib turgan seksiyaga qoʻshish (birlashma — bitta teshiksiz halqa boʻlsa) */
  const attach = (r: XY[]): boolean => {
    for (const sc of sections) {
      let u: [number, number][][][] = [];
      try { u = polygonClipping.union(P(sc.ring), P(r)); } catch { continue; }
      if (u.length !== 1 || u[0].length !== 1) continue;
      const ring = ringsOf(u)[0]; if (!isSimple(ring)) continue;
      sc.ring = ring; if (sc.kind === 'oddiy') sc.kind = 'burchak'; return true;
    }
    return false;
  };
  for (const i of order) {
    const a = A[i], b = A[(i + 1) % n], L = len(sub(b, a)); if (L < Math.min(g.secLen * 0.6, 14)) continue;
    const u = unit(sub(b, a)), N: XY = [-u[1], u[0]];
    const top = southward(N) ? Math.max(g.minF, Math.round((g.maxF + g.minF) / 2)) : g.maxF;
    let strip: [number, number][][][] = [];
    try { strip = polygonClipping.intersection(P([a, b, add(b, mul(N, D)), add(a, mul(N, D))]), poly); if (placed.length && strip.length) strip = polygonClipping.difference(strip, ...placed); } catch { continue; }
    for (const r of ringsOf(strip)) {
      const ar = Math.abs(signedArea(r)); if (ar < 40) continue;
      const ts = r.map(p => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]), t0 = Math.min(...ts), t1 = Math.max(...ts), span = t1 - t0;
      placed.push(P(r));
      // juda qisqa yoki sayoz boʻlak (burchakdagi qoldiq) — qoʻshni seksiyaga
      if (span < Math.max(10, g.secLen * 0.35) || ar < 0.45 * D * Math.min(span, g.secLen)) { if (!attach(r) && ar >= 0.45 * D * Math.max(10, span) && span >= 10) { sections.push({ ring: r, floors: g.minF, kind: 'oddiy', nonRes: g.nonRes }); meta.push({ edge: i, first: false, last: false }); } continue; }
      const sp = spans(t0, t1, g.secLen, !!g.exact, g.maxLen), m = sp.length;
      for (let k = 0; k < m; k++) {
        const [ta, tb] = sp[k];
        const slab = P([add(a, mul(u, ta)), add(a, mul(u, tb)), add(add(a, mul(u, tb)), mul(N, D + 2)), add(add(a, mul(u, ta)), mul(N, D + 2))].map(q => add(q, mul(N, -1))) as XY[]);
        let part: [number, number][][][] = [];
        try { part = polygonClipping.intersection(P(r), slab); } catch { continue; }
        let best: XY[] | null = null, ba = 0;
        for (const q of ringsOf(part)) { const x = Math.abs(signedArea(q)); if (x > ba) { ba = x; best = q; } }
        if (!best || ba < 20) continue;
        const fromEnd = Math.min(ta, L - tb) / Math.max(1, L / 2);
        const oa = add(a, mul(u, ta)), ob = add(a, mul(u, tb));
        sections.push({ ring: best, floors: Math.max(g.minF, Math.round(top - (top - g.minF) * Math.min(1, fromEnd * 1.4))), kind: 'oddiy', nonRes: g.nonRes, face: { p: add(mul(add(oa, ob), 0.5), mul(N, D)), n: N } });
        meta.push({ edge: i, first: k === 0 && ta < D + 2, last: k === m - 1 && tb > L - D - 2 });
      }
    }
  }
  // botiq (ichki) burchak: ikki tasma faqat bir nuqtada tegadi — orasidagi D × D kvadrat qoʻshni seksiyaga qoʻshiladi (uzluksiz L)
  for (let v = 0; v < n; v++) {
    const pv = A[(v - 1 + n) % n], c = A[v], nx = A[(v + 1) % n], u1 = unit(sub(c, pv)), u2 = unit(sub(nx, c));
    if (cross(u1, u2) > -0.2) continue;
    const N1: XY = [-u1[1], u1[0]];
    let sq: [number, number][][][] = [];
    try { sq = polygonClipping.intersection(P([c, add(c, mul(u1, D)), add(add(c, mul(u1, D)), mul(N1, D)), add(c, mul(N1, D))]), poly); if (placed.length && sq.length) sq = polygonClipping.difference(sq, ...placed); } catch { continue; }
    for (const r of ringsOf(sq)) if (Math.abs(signedArea(r)) > 20 && attach(r)) placed.push(P(r));
  }
  if (!sections.length) notes.push('Seksiya joylashmadi — chuqurlik yoki chekinishni kamaytiring');
  // seysmik rejim (QMQ 2.01.03-19, 3.1.1): burchakda ikki toʻrtburchak boʻlma, orasida antiseysmik chok — L ga birlashtirilmaydi
  const merged = g.maxProj != null ? 0 : mergeCorners(A, sections, meta);
  if (merged) notes.push(`${merged} ta burchak — bitta L-shakl bino (ikki seksiya birlashtirildi)`);
  else if (g.maxProj != null) notes.push('Seysmik boʻlmalar: burchaklarda seksiyalar alohida (orasida antiseysmik chok)');
  return { sections, capFloors: null, notes };
}

/** Qirralar navbati: uzunidan qisqasiga; 09.12 (variant, PV.eo): eo-chi uzun qirra birinchi — qolgan qirralar unga moslashadi
 *  (boshqa tomonda qator, boshqa burchakda L). Qisqa (< 20 m) qirralar navbat boshiga chiqarilmaydi */
function edgeOrder(A: XY[]): number[] {
  const n = A.length, L = (i: number) => len(sub(A[(i + 1) % n], A[i]));
  const o = A.map((_, i) => i).sort((a, b) => L(b) - L(a)), ok = o.filter(i => L(i) >= 20).length;
  if (!PV.eo || ok < 2) return o;
  const j = PV.eo % ok; return [o[j], ...o.filter((_, k) => k !== j)];
}
/**
 * Notekis kvartal (27.10, tester izohi «qiyshiq, noodatiy shakllar»): seksiyalar faqat TOʻGʻRI TOʻRTBURCHAK.
 * Har qirra boʻylab chuqurligi D boʻlgan tasma kataklarga (1 m) boʻlinadi; katak kvartal ichida toʻliq yotsa va oldin
 * joylanganlardan ≥ 6 m uzoq boʻlsa (yoki ularga tik — L burchak hosil qiladi) — joylanadi. Ketma-ket kataklar —
 * toʻrtburchak seksiyalar. Qirra parsel chegarasiga qiya boʻlsa, seksiya chegaradan biroz chekinadi, shakli buzilmaydi.
 * Qirralar navbati: uzunidan qisqasiga; qisqa yoki joy qolmagan qirraga bino qoʻyilmaydi (qolgan joy — hovli).
 */
export function orthoFill(A: XY[], g: GenParams, notes: string[]): GenResult {
  const D = g.depth, n = A.length, sections: GenSection[] = [], meta: { edge: number; first: boolean; last: boolean }[] = [];
  const placed: { ring: XY[]; u: XY }[] = [], runs: { edge: number; t0: number; t1: number; off: number }[] = [];
  const inA = (p: XY) => inside(p, A);
  const segD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], ab = sub(b, a), L2 = ab[0] * ab[0] + ab[1] * ab[1], t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L2)) : 0; d = Math.min(d, len(sub(p, add(a, mul(ab, t))))); } return d; };
  const order = edgeOrder(A);
  const minRun = Math.max(12, Math.min(g.secLen * 0.6, 20));
  // tutashmaydigan (qiya) seksiyalar orasi: uzun tomon ↔ torets 2·Hmax·0,3, ≥ 6 m (79-band 2-jadval)
  const gapT = Math.max(6, 0.6 * g.maxF * FLOOR_H);
  for (const i of order) {
    const a = A[i], b = A[(i + 1) % n], L = len(sub(b, a)); if (L < minRun) continue;
    const u = unit(sub(b, a)), N: XY = [-u[1], u[0]];
    const top = N[1] > 0.55 ? Math.max(g.minF, Math.round((g.maxF + g.minF) / 2)) : g.maxF;   // janubiy qirra pastroq — hovliga quyosh
    // chegaradan chekinish: qirra boʻylab tasma ichkariga 0…4 m surilishi mumkin (qiya qoʻshni qirralar)
    const ok = (t: number, off: number): boolean => {
      for (const s of [off + 0.2, off + D / 2, off + D - 0.2]) for (const dt of [0.05, 0.95]) { const p = add(add(a, mul(u, t + dt)), mul(N, s)); if (!inA(p)) return false; }
      const c = add(add(a, mul(u, t + 0.5)), mul(N, off + D / 2));
      for (const q of placed) {
        const perp = Math.abs(q.u[0] * u[0] + q.u[1] * u[1]) < 0.35;   // ~tik (70–110°) — L burchak boʻlib tutashishi mumkin
        for (const s of [off + 0.2, off + D / 2, off + D - 0.2]) for (const dt of [0.05, 0.95]) { const p = add(add(a, mul(u, t + dt)), mul(N, s)); if (inside(p, q.ring)) return false; if (!perp && segD(p, q.ring) < gapT) return false; }
        if (inside(c, q.ring)) return false;
      }
      return true;
    };
    // eng koʻp katak sigʻadigan chekinish (0, 2, 4 m)
    let best: { off: number; runs: [number, number][]; tot: number } | null = null;
    for (const off of [0, 2, 4]) {
      const runs: [number, number][] = []; let s0: number | null = null;
      // botiq uchda tasma qirra tashqarisiga D gacha davom etadi (ichki burchak kvadrati — uzluksiz L)
      const T0 = -Math.ceil(D), T1 = Math.floor(L + D) - 1;
      for (let t = T0; t <= T1; t += 1) { const f = ok(t, off); if (f && s0 === null) s0 = t; if ((!f || t === T1) && s0 !== null) { const e = f ? t + 1 : t; if (e - s0 >= minRun) runs.push([s0, e]); s0 = null; } }
      const tot = runs.reduce((x, r) => x + r[1] - r[0], 0); if (!best || tot > best.tot + 2) best = { off, runs, tot };
    }
    if (!best || !best.runs.length) continue;
    for (const [r0, r1] of best.runs) {
      const base = add(a, mul(N, best.off));
      const rect = (t0: number, t1: number): XY[] => { const oa = add(base, mul(u, t0)), ob = add(base, mul(u, t1)); return [oa, ob, add(ob, mul(N, D)), add(oa, mul(N, D))]; };
      placed.push({ ring: rect(r0, r1), u }); runs.push({ edge: i, t0: r0, t1: r1, off: best.off });
      // hovliga oʻtish (arka) — keyingi bosqichda seksiya ichida; bu yerda tasma uzluksiz (L/T kvartal bitta zanjir)
      const cuts: [number, number][] = [], arches: XY[][] = [];
      if (g.passages && r1 - r0 > 70) {
        const m = Math.max(1, Math.floor((r1 - r0) / 100)); let s1 = r0;
        for (let k = 1; k <= m; k++) { const gp = r0 + (r1 - r0) * k / (m + 1); cuts.push([s1, gp - 3]); s1 = gp + 3; arches.push(rect(gp - 3, gp + 3)); }
        cuts.push([s1, r1]);
      } else cuts.push([r0, r1]);
      for (const [c0, c1] of cuts) {
        const sp = spans(c0, c1, g.secLen, !!g.exact, g.maxLen);
        sp.forEach(([ta, tb], k) => {
          const ring = rect(ta, tb), oa = ring[0], ob = ring[1];
          const fromEnd = Math.min(ta, L - tb) / Math.max(1, L / 2);
          sections.push({ ring, floors: Math.max(g.minF, Math.round(top - (top - g.minF) * Math.min(1, fromEnd * 1.4))), kind: 'oddiy', nonRes: g.nonRes, face: { p: add(mul(add(oa, ob), 0.5), mul(N, D + best!.off)), n: N } });
          meta.push({ edge: i, first: k === 0 && c0 === r0, last: k === sp.length - 1 && c1 === r1 });
        });
      }
      if (archF(g, FLOOR_H)) for (const ar of arches) { sections.push({ ring: ar, floors: 1, kind: 'arka', nonRes: 0, z0: archF(g, FLOOR_H) }); meta.push({ edge: i, first: false, last: false }); }   // arkalar — tasma seksiyalaridan keyin (facingCap tartibi oʻzgarmasin)
    }
  }
  if (!sections.length) { notes.push('Seksiya joylashmadi — kvartal bu chuqurlik uchun juda kichik yoki tor'); return { sections, capFloors: null, notes }; }
  // 10.12 (egasi: «90° va boshqa burchaklarda burchak seksiya qoʻyilmayapti»): ikki qirra tasmasi uchda bir-biriga yetmay qolsa
  // (qiya burchakda torets oraligʻi tufayli, tik burchakda — chekinish chizigʻi sinig'i) — orasidagi joy burchak seksiyasi bilan toʻldiriladi
  const chev = cornerChevron(A, D, runs, sections, Math.min(g.maxProj ?? 8, g.secLen * 0.3), g.nonRes, g.maxProj);
  const nc = cornerFill(A, D, runs, sections, chev) + chev.size;
  if (nc) notes.push(`${nc} ta burchak seksiyasi qoʻshildi — ikki qirradagi binolar burchakda tutashtirildi`);
  // tik tutashgan qoʻshni seksiyalar — bitta L-shakl burchak binosi
  const merged = mergeTouching(sections, D, g.secLen, g.maxLen, g.maxProj);
  if (merged) notes.push(`${merged} ta burchak — bitta L-shakl bino (ikki seksiya birlashtirildi)`);
  const wedges = endWedges(A, sections, D, gapT, g.maxLen);
  if (wedges) notes.push(`${wedges} ta seksiya uchi qiya chegaragacha davom ettirildi — uchburchak (ponasimon) kvartiralar`);
  return { sections, capFloors: null, notes };
}

/**
 * 14.12 (egasi: «burchakda ikki seksiya kelsa ulaymiz deb kelishgandik»): qiya (90° ± 15° dan tashqari) qavariq uchda ikki qirra tasmasi
 * perimeter() dagi kabi «oʻq»simon burchak seksiyasi bilan ulanadi: tashqi uch Co, ichki uch Ci (ikki tasma ichki chiziqlari kesishgani),
 * har qanot ichki uchdan proj m chiqadi (QMQ 2.01.03-19, 3.1.1 chiqiq). Avval cornerFill tasmalar orasidagi boʻshliqni «ayirma» bilan
 * toʻldirardi — qanot seksiyasi burchak boʻlagiga faqat qiya tegib turar, boʻlak notekis (tishli) chiqardi. Qanot oʻrnidagi seksiyalar
 * shu chiziqqacha qisqartiriladi (minSec dan qisqa qolsa — olib tashlanib, qanot uzayadi); tasma qanotdan oldin tugasa — oraliq
 * ≤ minSec qanotga qoʻshiladi, uzunroq boʻlsa alohida seksiya. Qaytaradi: shunday ulangan uchlar (cornerFill ularni oʻtkazib yuboradi)
 */
function cornerChevron(A: XY[], D: number, runs: { edge: number; t0: number; t1: number; off: number }[], S: GenSection[], proj: number, nonRes: number, maxProj?: number): Set<number> {
  // seysmik rejimda qanot uzaytirilmaydi (chiqiq ≤ maxProj); qisqa qoldiq (< 6 m) olib tashlanadi
  const minSec = maxProj != null ? 0 : 12, n = A.length, done = new Set<number>();
  const Pg = (r: XY[]): Polygon => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])];
  const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1];
  const ix = (p: XY, d: XY, q: XY, e: XY): XY | null => { const den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-6) return null; const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den; return add(p, mul(d, t)); };
  const areaOf = (mp: [number, number][][][]) => mp.reduce((s, pg) => s + pg.reduce((t, r, k) => t + (k ? -1 : 1) * Math.abs(signedArea(r.slice(0, -1).map(q => [q[0], q[1]] as XY))), 0), 0);
  for (let v = 0; v < n; v++) {
    const pe = (v - 1 + n) % n, a0 = A[pe], c = A[v], b1 = A[(v + 1) % n], L1 = len(sub(c, a0)), L2 = len(sub(b1, c));
    if (L1 < 1 || L2 < 1) continue;
    const u1 = unit(sub(c, a0)), u2 = unit(sub(b1, c)); if (cross(u1, u2) < 0.15) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, -dot(u1, u2)))) * 180 / Math.PI; if (ang < 50 || ang > 150 || Math.abs(ang - 90) <= 15) continue;
    const r1 = runs.filter(r => r.edge === pe).sort((x, y) => y.t1 - x.t1)[0], r2 = runs.filter(r => r.edge === v).sort((x, y) => x.t0 - y.t0)[0];
    if (!r1 || !r2 || L1 - r1.t1 > 45 || r2.t0 > 45) continue;
    const N1: XY = [-u1[1], u1[0]], N2: XY = [-u2[1], u2[0]];
    const Co = ix(add(a0, mul(N1, r1.off)), u1, add(c, mul(N2, r2.off)), u2), Ci = ix(add(a0, mul(N1, r1.off + D)), u1, add(c, mul(N2, r2.off + D)), u2);
    if (!Co || !Ci) continue;
    const tt = (p: XY) => dot(sub(p, a0), u1), ss = (p: XY) => dot(sub(p, c), u2);
    let T = Math.min(tt(Co), tt(Ci)) - proj, Sx = Math.max(ss(Co), ss(Ci)) + proj;
    // tasmadagi seksiyalar: yuz normali shu qirraniki, markazi tasma oʻrtasida
    const onStrip = (o: XY, N: XY, off: number) => S.map((x, k) => ({ x, k })).filter(({ x }) => x.kind === 'oddiy' && x.ring.length === 4 && !!x.face && dot(x.face.n, N) > 0.99 && Math.abs(dot(sub(mul(x.ring.reduce((a, p) => add(a, p), [0, 0] as XY), 1 / x.ring.length), o), N) - (off + D / 2)) < 1);
    const S1 = onStrip(a0, N1, r1.off), S2 = onStrip(c, N2, r2.off);
    const rng = (r: XY[], f: (p: XY) => number) => { const ts = r.map(f); return [Math.min(...ts), Math.max(...ts)] as [number, number]; };
    // qanot chegarasini aniqlash (qisqa qoldiq — qanotga)
    for (const { x } of [...S1].sort((p, q) => rng(q.x.ring, tt)[1] - rng(p.x.ring, tt)[1])) { const [ta, tb] = rng(x.ring, tt); if (tb > T + 0.05 && T - ta < minSec) T = Math.min(T, ta); }
    for (const { x } of [...S2].sort((p, q) => rng(p.x.ring, ss)[0] - rng(q.x.ring, ss)[0])) { const [sa, sb] = rng(x.ring, ss); if (sa < Sx - 0.05 && sb - Sx < minSec) Sx = Math.max(Sx, sb); }
    const end1 = Math.max(...S1.map(({ x }) => rng(x.ring, tt)[1]).filter(t => t <= T + 0.05), -Infinity), beg2 = Math.min(...S2.map(({ x }) => rng(x.ring, ss)[0]).filter(t => t >= Sx - 0.05), Infinity);
    if (Number.isFinite(end1) && T - end1 > 0.05 && T - end1 <= minSec) T = end1;
    if (Number.isFinite(beg2) && beg2 - Sx > 0.05 && beg2 - Sx <= minSec) Sx = beg2;
    const P1o = add(add(a0, mul(u1, T)), mul(N1, r1.off)), P1i = add(P1o, mul(N1, D)), P2o = add(add(c, mul(u2, Sx)), mul(N2, r2.off)), P2i = add(P2o, mul(N2, D));
    const ring0: XY[] = [P1o, Co, P2o, P2i, Ci, P1i];
    if (!isSimple(ring0) || signedArea(ring0) <= 0) continue;
    // yangi seksiyalar roʻyxati: qanot oʻrnidagilar qisqartiriladi / olinadi
    const cut = (x: GenSection, f: (p: XY) => number, u: XY, lo: number, hi: number): GenSection => ({ ...x, ring: x.ring.map(p => { const t = f(p); return t < lo ? add(p, mul(u, lo - t)) : t > hi ? add(p, mul(u, hi - t)) : p; }), blind: undefined });
    const S2n = S.slice(), drop = new Set<number>(); let fl = 0;
    for (const { x, k } of S1) { const [ta, tb] = rng(x.ring, tt); if (tb <= T + 0.05) continue; fl = Math.max(fl, x.floors); if (ta >= T - 6) drop.add(k); else S2n[k] = cut(x, tt, u1, -Infinity, T); }
    for (const { x, k } of S2) { const [sa, sb] = rng(x.ring, ss); if (sa >= Sx - 0.05) continue; fl = Math.max(fl, x.floors); if (sb <= Sx + 6) drop.add(k); else S2n[k] = cut(x, ss, u2, Sx, Infinity); }
    const rest = S2n.filter((_, k) => !drop.has(k));
    let piece: [number, number][][][] = [];
    try { piece = polygonClipping.intersection(Pg(ring0), Pg(A)); if (piece.length && rest.length) piece = polygonClipping.difference(piece, ...rest.map(x => Pg(x.ring))); } catch { continue; }
    if (piece.length !== 1 || piece[0].length !== 1 || areaOf(piece) < 0.9 * Math.abs(signedArea(ring0))) continue;
    let ring = clean(piece[0][0].slice(0, -1).map(q => [q[0], q[1]] as XY), 0.8); if (signedArea(ring) < 0) ring = ring.reverse();
    if (!isSimple(ring) || (maxProj != null && Math.max(0, ...blockShape(ring).proj) > maxProj + 0.3)) continue;
    // tasma qanotdan oldin tugasa (oraliq > minSec) — alohida seksiya
    const fill: GenSection[] = [];
    const rect = (o: XY, u: XY, N: XY, off: number, t0: number, t1: number): XY[] => { const b = add(o, mul(N, off)); return [add(b, mul(u, t0)), add(b, mul(u, t1)), add(add(b, mul(u, t1)), mul(N, D)), add(add(b, mul(u, t0)), mul(N, D))]; };
    if (Number.isFinite(end1) && T - end1 > minSec) fill.push({ ring: rect(a0, u1, N1, r1.off, end1, T), floors: S[S1[0]?.k ?? 0].floors, kind: 'oddiy', nonRes, face: { p: add(add(a0, mul(u1, (end1 + T) / 2)), mul(N1, r1.off + D)), n: N1 } });
    if (Number.isFinite(beg2) && beg2 - Sx > minSec) fill.push({ ring: rect(c, u2, N2, r2.off, Sx, beg2), floors: S[S2[0]?.k ?? 0].floors, kind: 'oddiy', nonRes, face: { p: add(add(c, mul(u2, (Sx + beg2) / 2)), mul(N2, r2.off + D)), n: N2 } });
    const nb = rest.filter(x => sharedWall(x.ring, ring) > 3);
    S.length = 0; S.push(...rest, ...fill, { ring, floors: Math.max(fl, ...nb.map(x => x.floors), 1), kind: 'burchak', nonRes });
    done.add(v);
  }
  return done;
}

/**
 * 10.12: burchak seksiyasi. Har qavariq uchda (ichki burchak 50…150°) ikki qoʻshni qirrada tasma boʻlsa va ular uchdan ≤ 45 m da
 * tugasa — ikki tasmaning uchgacha davomi (kvartal ichida) birlashtiriladi, mavjud seksiyalar ayirib tashlanadi; natija bitta
 * oddiy koʻpburchak, ≥ 120 m² va ikkala qoʻshni seksiyaga umumiy devor bilan tutashsa — «burchak» seksiya (qavati qoʻshnilarning kattasi)
 */
function cornerFill(A: XY[], D: number, runs: { edge: number; t0: number; t1: number; off: number }[], S: GenSection[], skip: Set<number> = new Set()): number {
  const n = A.length; let cnt = 0;
  const Pg = (r: XY[]): Polygon => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])];
  for (let v = 0; v < n; v++) {
    if (skip.has(v)) continue;
    const pe = (v - 1 + n) % n, a0 = A[pe], c = A[v], b1 = A[(v + 1) % n], L1 = len(sub(c, a0)), L2 = len(sub(b1, c));
    if (L1 < 1 || L2 < 1) continue;
    const u1 = unit(sub(c, a0)), u2 = unit(sub(b1, c)); if (cross(u1, u2) < 0.15) continue;   // botiq yoki deyarli toʻgʻri davom
    const ang = Math.acos(Math.max(-1, Math.min(1, -(u1[0] * u2[0] + u1[1] * u2[1])))) * 180 / Math.PI; if (ang < 50 || ang > 150) continue;
    const r1 = runs.filter(r => r.edge === pe).sort((x, y) => y.t1 - x.t1)[0], r2 = runs.filter(r => r.edge === v).sort((x, y) => x.t0 - y.t0)[0];
    if (!r1 || !r2 || L1 - r1.t1 > 45 || r2.t0 > 45 || (L1 - r1.t1 < 0.5 && r2.t0 < 0.5)) continue;
    const N1: XY = [-u1[1], u1[0]], N2: XY = [-u2[1], u2[0]];
    const strip = (a: XY, u: XY, N: XY, off: number, t0: number, t1: number): XY[] => { const b = add(a, mul(N, off)); return [add(b, mul(u, t0)), add(b, mul(u, t1)), add(add(b, mul(u, t1)), mul(N, D)), add(add(b, mul(u, t0)), mul(N, D))]; };
    let piece: [number, number][][][] = [];
    try {
      const s1 = strip(a0, u1, N1, r1.off, r1.t1, L1 + D), s2 = strip(c, u2, N2, r2.off, -D, r2.t0);
      piece = polygonClipping.intersection(polygonClipping.union(Pg(s1), Pg(s2)), Pg(A));
      if (piece.length && S.length) piece = polygonClipping.difference(piece, ...S.map(x => Pg(x.ring)));
    } catch { continue; }
    let best: XY[] | null = null, ba = 0;
    for (const pg of piece) { if (pg.length !== 1) continue; const q = pg[0].slice(0, -1).map(p => [p[0], p[1]] as XY), a = Math.abs(signedArea(q)); if (a > ba) { ba = a; best = q; } }
    if (!best || ba < 120) continue;
    const ring = clean(signedArea(best) < 0 ? best.reverse() : best, 0.8); if (!isSimple(ring)) continue;
    const nb = S.filter(x => sharedWall(x.ring, ring) > 3); if (nb.length < 2) continue;
    S.push({ ring, floors: Math.max(...nb.map(x => x.floors)), kind: 'burchak', nonRes: nb[0].nonRes }); cnt++;
  }
  return cnt;
}

/**
 * Qiya kvartal (egasi, 31.10 → 22:49 «ok»): toʻgʻri toʻrtburchak seksiya uchi bilan qiya chegara orasida qolgan uchburchak —
 * seksiyaga qoʻshiladi (ponasimon kvartira). Shart: uch tasmasi (≤ 12 m) kvartal ichidagi qismi haqiqatan uchburchak/trapetsiya
 * (< 85 % toʻrtburchak), ≥ 25 m², boshqa seksiyalardan ≥ gap uzoqda, seysmik boʻlma uzunligi (maxLen) oshmaydi.
 */
function endWedges(A: XY[], S: GenSection[], D: number, gap: number, maxLen?: number): number {
  const E = 12, Apoly: Polygon = [[...A, A[0]].map(p => [p[0], p[1]] as [number, number])];
  const segD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], ab = sub(b, a), L2 = ab[0] * ab[0] + ab[1] * ab[1], t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L2)) : 0; d = Math.min(d, len(sub(p, add(a, mul(ab, t))))); } return d; };
  let n = 0;
  for (const s of S) {
    if (s.kind !== 'oddiy' || s.ring.length !== 4 || !s.face) continue;
    const N = s.face.n, u: XY = [-N[1], N[0]], du = (p: XY) => p[0] * u[0] + p[1] * u[1], dn = (p: XY) => p[0] * N[0] + p[1] * N[1];
    const tu = s.ring.map(du), tn = s.ring.map(dn), u0 = Math.min(...tu), u1 = Math.max(...tu), n0 = Math.min(...tn), n1 = Math.max(...tn);
    if (n1 - n0 > D + 0.5) continue;
    const P = (a: number, b: number): XY => [u[0] * a + N[0] * b, u[1] * a + N[1] * b];
    let ring = s.ring, cur0 = u0, cur1 = u1;
    for (const side of [-1, 1] as const) {
      const a = side < 0 ? u0 - E : u1, b = side < 0 ? u0 : u1 + E;
      const strip: Polygon = [[P(a, n0), P(b, n0), P(b, n1), P(a, n1), P(a, n0)].map(p => [p[0], p[1]] as [number, number])];
      let w: XY[] | null = null;
      try {
        const x = polygonClipping.intersection(Apoly, strip);
        // seksiya uchiga tegib turgan boʻlak
        for (const poly of x) { const r = poly[0].slice(0, -1).map(q => [q[0], q[1]] as XY); if (r.some(q => Math.abs(du(q) - (side < 0 ? u0 : u1)) < 0.05)) { w = r; break; } }
      } catch { w = null; }
      if (!w || w.length < 3) continue;
      const wa = Math.abs(signedArea(w)); if (wa < 25 || wa > 0.85 * E * (n1 - n0)) continue;
      const ext = Math.max(...w.map(q => Math.abs(du(q) - (side < 0 ? u0 : u1))));
      if (maxLen != null && (cur1 - cur0) + ext > maxLen + 0.05) continue;
      // boshqa seksiyalar: ustma-ust emas va gap dan uzoq
      if (S.some(o => o !== s && (w!.some(q => inside(q, o.ring)) || w!.some(q => segD(q, o.ring) < gap) || o.ring.some(q => inside(q, w!))))) continue;
      try {
        const U = polygonClipping.union([[...ring, ring[0]].map(p => [p[0], p[1]] as [number, number])], [[...w, w[0]].map(p => [p[0], p[1]] as [number, number])]);
        if (U.length !== 1 || U[0].length !== 1) continue;
        let r = U[0][0].slice(0, -1).map(q => [q[0], q[1]] as XY);
        // bir chiziqda yotgan uchlar
        r = r.filter((q, i) => { const pa = r[(i + r.length - 1) % r.length], pb = r[(i + 1) % r.length]; return Math.abs((q[0] - pa[0]) * (pb[1] - pa[1]) - (q[1] - pa[1]) * (pb[0] - pa[0])) > 0.05; });
        if ((signedArea(r) > 0) !== (signedArea(s.ring) > 0)) r.reverse();
        ring = r; if (side < 0) cur0 -= ext; else cur1 += ext;
      } catch { continue; }
    }
    if (ring !== s.ring) { s.ring = ring; s.blind = undefined; n++; }
  }
  return n;
}

/** Tik tutashgan ikki toʻrtburchak seksiya (umumiy devor ≥ 3 m, oʻqlari tik) — bitta L-shakl burchak binosi */
/**
 * L-burchak qoʻli juda uzun boʻlmasin (oddiy burchak seksiyasi): seksiyaning ikkinchi seksiyaga tegadigan uchidan keep m qoladi,
 * qolgani — qoʻshni seksiyaga qoʻshiladi yoki alohida seksiya (mergeTouching hal qiladi). Faqat toʻgʻri toʻrtburchak seksiya kesiladi. [qoʻl, qoldiq] yoki null.
 */
function trimArm(s: GenSection, o: GenSection, keep: number, D: number): [GenSection, GenSection] | null {
  if (s.ring.length !== 4 || !s.face) return null;
  const n = s.face.n, u: XY = [-n[1], n[0]], du = (p: XY) => p[0] * u[0] + p[1] * u[1], dn = (p: XY) => p[0] * n[0] + p[1] * n[1];
  const tu = s.ring.map(du), tn = s.ring.map(dn), u0 = Math.min(...tu), u1 = Math.max(...tu), n0 = Math.min(...tn), n1 = Math.max(...tn);
  if (s.ring.some(p => Math.min(Math.abs(du(p) - u0), Math.abs(du(p) - u1)) > 1.2 || Math.min(Math.abs(dn(p) - n0), Math.abs(dn(p) - n1)) > 1.2)) return null;
  const ou = o.ring.map(du), om = (Math.min(...ou) + Math.max(...ou)) / 2, nearLo = Math.abs(om - u0) < Math.abs(om - u1);
  // ikkinchi seksiya shu seksiyaning yon tomoniga tegsa — burchak kvadrati shu seksiyada (D + qoʻl), aks holda faqat qoʻl qoladi
  const k = om > u0 + 1 && om < u1 - 1 ? keep + D : keep;
  if (u1 - u0 < k + 6) return null;
  const ccw = signedArea(s.ring) > 0, P = (a: number, b: number): XY => [u[0] * a + n[0] * b, u[1] * a + n[1] * b];
  const R = (a: number, b: number): XY[] => { const r = [P(a, n0), P(b, n0), P(b, n1), P(a, n1)]; return (signedArea(r) > 0) === ccw ? r : r.reverse(); };
  const cut = nearLo ? u0 + k : u1 - k;
  const arm = nearLo ? R(u0, cut) : R(cut, u1), rest = nearLo ? R(cut, u1) : R(u0, cut);
  return [{ ...s, ring: arm, blind: undefined }, { ...s, ring: rest, blind: undefined }];
}

/** 14.12: toʻgʻri toʻrtburchak seksiyaning o ga qaragan uchi (o uning yon tomonida emas) d m uzaytiriladi; aks holda null */
function reachInto(s: GenSection, o: GenSection, d = 0.6): GenSection | null {
  if (s.ring.length !== 4 || !s.face) return null;
  const n = s.face.n, u: XY = [-n[1], n[0]], du = (p: XY) => p[0] * u[0] + p[1] * u[1];
  const tu = s.ring.map(du), u0 = Math.min(...tu), u1 = Math.max(...tu), ou = o.ring.map(du), om = (Math.min(...ou) + Math.max(...ou)) / 2;
  if (om > u0 + 1 && om < u1 - 1) return null;
  const lo = Math.abs(om - u0) < Math.abs(om - u1);
  return { ...s, ring: s.ring.map(p => (Math.abs(du(p) - (lo ? u0 : u1)) < 0.3 ? add(p, mul(u, lo ? -d : d)) : p)) };
}

function mergeTouching(S: GenSection[], D = 15, secLen = 30, maxLen?: number, maxProj?: number): number {
  const ext0 = Math.min(1.7 * secLen, maxLen ?? Infinity);   // seysmik boʻlma chegarasi (QMQ 2.01.03-19, 3.1-jadval) — birlashganda ham oshmasin
  const keep = Math.min(Math.max(10, 0.4 * secLen), maxProj ?? Infinity);   // L qoʻli (chiqib turgan qism) — seysmik rejimda 3.1.1 chegarasi
  let cnt = 0;
  for (let guard = 0; guard < 50; guard++) {
    let done = false;
    for (let i = 0; i < S.length && !done; i++) for (let j = i + 1; j < S.length && !done; j++) {
      const a = S[i], b = S[j]; if (a.kind !== 'oddiy' || b.kind !== 'oddiy' || !a.face || !b.face) continue;
      if (Math.abs(a.face.n[0] * b.face.n[0] + a.face.n[1] * b.face.n[1]) > 0.35) continue;
      if (!touching(a.ring, b.ring) || sharedWall(a.ring, b.ring) < 3) continue;
      // uzun qoʻllar — burchakka D + qisqa qoʻl qoladi, qolgani alohida seksiya
      // qoldiq: shu tasmadagi qoʻshni seksiyaga qoʻshiladi (≤ 1,7·secLen) yoki ≥ 18 m boʻlsa alohida; aks holda qoʻl kesilmaydi
      const place = (t: [GenSection, GenSection] | null, self: GenSection, other: GenSection): { nb: number; ring: XY[] } | 'own' | null => {
        if (!t) return null; const rest = t[1], n0 = self.face!.n;
        for (let q = 0; q < S.length; q++) { const x = S[q]; if (x === self || x === other || x.kind !== 'oddiy' || !x.face || x.face.n[0] * n0[0] + x.face.n[1] * n0[1] < 0.99 || !touching(x.ring, rest.ring) || sharedWall(x.ring, rest.ring) < 0.8 * D) continue;
          let uu: [number, number][][][] = []; try { uu = polygonClipping.union([[...x.ring, x.ring[0]].map(p => [p[0], p[1]] as [number, number])], [[...rest.ring, rest.ring[0]].map(p => [p[0], p[1]] as [number, number])]); } catch { continue; }
          if (uu.length !== 1 || uu[0].length !== 1) continue;
          let r2 = clean(uu[0][0].slice(0, -1).map(z => [z[0], z[1]] as XY), 0.8); if (signedArea(r2) < 0) r2 = r2.reverse();
          const ext = Math.max(...r2.map(p => Math.max(...r2.map(z => Math.hypot(p[0] - z[0], p[1] - z[1])))));
          if (r2.length === 4 && isSimple(r2) && ext <= Math.hypot(ext0, D) + 0.5) return { nb: q, ring: r2 };
        }
        const t2 = rest.ring, L = Math.max(...t2.map(p => Math.max(...t2.map(z => Math.hypot(p[0] - z[0], p[1] - z[1])))));
        return L >= Math.hypot(18, D) ? 'own' : null;
      };
      let ta = trimArm(a, b, keep, D), tb = trimArm(b, a, keep, D);
      const pa = place(ta, a, b), pb = place(tb, b, a); if (!pa) ta = null; if (!pb) tb = null;
      const A2 = ta ? ta[0] : a, B2 = tb ? tb[0] : b;
      const uni = (x: GenSection, y: GenSection): [number, number][][][] => { try { return polygonClipping.union([[...x.ring, x.ring[0]].map(p => [p[0], p[1]] as [number, number])], [[...y.ring, y.ring[0]].map(p => [p[0], p[1]] as [number, number])]); } catch { return []; } };
      let u = uni(A2, B2);
      // 14.12 (egasi: «burchakda ikki seksiya kelsa ulaymiz deb kelishgandik»): qirralar 1° gacha farq qilsa, ikki tasma orasida ≤ 0,5 m
      // tirqish qoladi — birlashma ikki boʻlak chiqib, L tuzilmasdi. Uchi qoʻshni seksiya tomon 0,6 m uzaytiriladi (qoʻshni ichiga singadi)
      if (u.length !== 1 || u[0].length !== 1) { const ra = reachInto(B2, A2), rb = reachInto(A2, B2); const x = ra ? uni(A2, ra) : rb ? uni(rb, B2) : []; if (x.length === 1 && x[0].length === 1) u = x; }
      if (u.length !== 1 || u[0].length !== 1) continue;
      let ring = clean(u[0][0].slice(0, -1).map(q => [q[0], q[1]] as XY), 0.8); if (signedArea(ring) < 0) ring = ring.reverse();
      if (!isSimple(ring)) continue;
      // seysmik: qoʻl kesilmagan boʻlsa ham chiqiq 3.1.1 chegarasidan oshmasin (oshsa — alohida boʻlma, chok bilan)
      if (maxProj != null && Math.max(0, ...blockShape(ring).proj) > maxProj + 0.3) continue;
      const ra = ta ? ta[1] : null, rb = tb ? tb[1] : null;
      if (pa && pa !== 'own') S[pa.nb] = { ...S[pa.nb], ring: pa.ring, blind: undefined };
      if (pb && pb !== 'own' && !(pa && pa !== 'own' && pa.nb === pb.nb)) S[pb.nb] = { ...S[pb.nb], ring: pb.ring, blind: undefined };
      S[i] = { ...A2, ring, floors: Math.max(a.floors, b.floors), kind: 'burchak' }; S.splice(j, 1, ...(pb === 'own' && rb ? [rb] : [])); if (pa === 'own' && ra) S.push(ra); cnt++; done = true;
    }
    if (!done) break;
  }
  return cnt;
}

/**
 * Yakka «uzilib qolgan» boʻlak: hech bir seksiyaga tegmaydi, lekin boshqasiga meʼyordan yaqin (uzun tomon ↔ torets 2·Hmax·0,3, ≥ 6 m) —
 * odatda qarshi qator olib tashlangach oʻtkir uchda qoladi; olib tashlanadi (yolgʻiz seksiyali kvartal tegilmaydi).
 */
function dropStrays(S: GenSection[], gap: number, notes: string[]): void {
  if (S.length < 2) return;
  const segD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], ab = sub(b, a), L2 = ab[0] * ab[0] + ab[1] * ab[1], t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L2)) : 0; d = Math.min(d, len(sub(p, add(a, mul(ab, t))))); } return d; };
  const dist = (a: XY[], b: XY[]) => Math.min(...a.map(p => segD(p, b)), ...b.map(p => segD(p, a)));
  let n = 0;
  for (let i = S.length - 1; i >= 0; i--) {
    const s = S[i]; if (s.kind === 'stilobat' || s.kind === 'villa' || s.kind === 'uy' || s.kind === 'minora') continue;
    const others = S.filter(o => o !== s && o.kind !== 'stilobat');
    if (others.some(o => touching(s.ring, o.ring) && sharedWall(s.ring, o.ring) >= 3)) continue;
    // 10.12: bir chiziqdagi qoʻshni (torets ↔ torets, aniq oʻlcham oraligʻi 3–9 m yoki oʻtish) — uzun fasad ↔ torets masofasi talab qilinmaydi;
    // avval bunday seksiya «yakka» deb olinib, katta kvartalda perimetr oʻrtasi boʻsh qolardi
    const inline = (o: GenSection): boolean => {
      // o ning s ga gap dan yaqin biror nuqtasi s ning uzun fasadi roʻparasida boʻlmasa (faqat torets oldida yoki diagonalda) va ≥ 2,9 m
      if (!s.face || dist(s.ring, o.ring) < 2.9) return false;
      const N = s.face.n, dn = (p: XY) => p[0] * N[0] + p[1] * N[1], du = (p: XY) => p[1] * N[0] - p[0] * N[1], tn = s.ring.map(dn), n0 = Math.min(...tn), n1 = Math.max(...tn), tu = s.ring.map(du), u0 = Math.min(...tu), u1 = Math.max(...tu);
      if (n1 - n0 > 30) return false;
      for (let k = 0; k < o.ring.length; k++) { const a = o.ring[k], b = o.ring[(k + 1) % o.ring.length], m = Math.max(1, Math.ceil(len(sub(b, a)))); for (let q = 0; q <= m; q++) { const p = add(a, mul(sub(b, a), q / m)); if (segD(p, s.ring) < gap - 0.5 && (dn(p) < n0 - 1 || dn(p) > n1 + 1) && du(p) > u0 + 0.5 && du(p) < u1 - 0.5) return false; } }
      return true;
    };
    if (others.some(o => dist(s.ring, o.ring) < gap - 0.5 && !inline(o)) && Math.abs(signedArea(s.ring)) < Math.max(...others.map(o => Math.abs(signedArea(o.ring))))) { S.splice(i, 1); n++; }
  }
  if (n) notes.push(`${n} ta yakka boʻlak olib tashlandi: qoʻshni binoga meʼyordan yaqin (≥ 2·Hmax·0,3, ≥ 6 m)`);
}

/** Arka ustidagi qavatlar: ikki yonidagi seksiyalardan pastrogʻi − ARCH_F; bir yoni qolmasa — oddiy seksiya, ikkalasi ham yoʻq — olinadi */
function archFloors(S: GenSection[]): void {
  for (let i = S.length - 1; i >= 0; i--) {
    const a = S[i]; if (a.kind !== 'arka') continue;
    const nb = S.filter(o => o !== a && o.kind !== 'arka' && sharedWall(a.ring, o.ring) >= 3);
    if (!nb.length) { S.splice(i, 1); continue; }
    if (nb.length < 2) {
      // narigi tomonda yaqin (≤ 10 m) seksiya bor — bu aniq oʻlcham qoldigʻi oraligʻi: arka olinadi (oddiy oʻtish);
      // yoʻq — tasma uchi: arka oddiy seksiyaga aylanadi (yakka boʻlak «uzilib» qolmasin)
      const o = nb[0], near = S.some(q => q !== a && q !== o && q.kind !== 'arka' && q.ring.some(p => a.ring.some(r => Math.hypot(p[0] - r[0], p[1] - r[1]) < 10)));
      if (near) { S.splice(i, 1); continue; }
      const c: GenSection = { ...a, kind: o.kind === 'burchak' ? 'oddiy' : o.kind, floors: o.floors, nonRes: o.nonRes, face: o.face }; delete c.z0; if (o.z0) c.z0 = o.z0; S[i] = c; continue;
    }
    a.floors = Math.max(1, Math.min(...nb.map(o => (o.z0 ?? 0) + o.floors)) - (a.z0 ?? ARCH_F));
  }
}

/** Koʻpburchakka nur boʻyicha kirish masofasi. par — faqat nurga deyarli tik (fasadga parallel, ≤ 30°) qirralar hisobga olinadi */
/** Nur bilan kesishgan qirra uzun tomonmi (torets emas): uzunligi halqaning eng uzun qirrasining ≥ 0,6 qismi va ≥ 1,2·chuqurlik */
function hitLong(p: XY, d: XY, r: XY[], depth: number): boolean {
  let best = Infinity, bi = -1;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[j], b = r[i], ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-12) continue;
    const el = Math.hypot(ex, ey) || 1; if (Math.abs((ex * d[0] + ey * d[1]) / el) > 0.5) continue;
    const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, s2 = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den;
    if (t > 0.5 && s2 >= 0 && s2 <= 1 && t < best) { best = t; bi = j; }
  }
  if (bi < 0) return true;
  const L = (k: number) => len(sub(r[(k + 1) % r.length], r[k])), e = L(bi), mx = Math.max(...r.map((_, k) => L(k)));
  return e >= 0.6 * mx && e >= 1.2 * depth;
}
/* Qarshidagi seksiyagacha talab: uzun tomon ↔ uzun tomon — 2·Hmax (8-izoh); uzun tomon ↔ torets — 2·Hmax·0,3 va ≥ 6 m (2-jadval).
   facingCap «samarali masofa» bilan ishlaydi: torets uchun t / 0,3 (2·H ≤ t/0,3 ⇔ 0,6·H ≤ t). */
function rayHit(p: XY, d: XY, r: XY[], par = false): number {
  let best = Infinity;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[j], b = r[i], ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-12) continue;
    if (par) { const el = Math.hypot(ex, ey) || 1; if (Math.abs((ex * d[0] + ey * d[1]) / el) > 0.5) continue; }
    const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, s = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den;
    if (t > 0.5 && s >= 0 && s <= 1 && t < best) best = t;
  }
  return best;
}
/** Umumiy devor uzunligi (parallel, ≤ 0,5 m oraliqdagi qirralar ustma-ust qismi), m */
function sharedWall(a: XY[], b: XY[]): number {
  let tot = 0;
  for (let i = 0; i < a.length; i++) {
    const p = a[i], q = a[(i + 1) % a.length], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); if (L < 0.1) continue;
    const ux = dx / L, uy = dy / L;
    for (let j = 0; j < b.length; j++) {
      const r = b[j], s = b[(j + 1) % b.length], ex = s[0] - r[0], ey = s[1] - r[1], M = Math.hypot(ex, ey); if (M < 0.1) continue;
      if (Math.abs(ux * ey / M - uy * ex / M) > 0.05) continue;                       // parallel emas
      if (Math.abs((r[0] - p[0]) * uy - (r[1] - p[1]) * ux) > 0.5) continue;          // bir chiziqda emas
      const t0 = (r[0] - p[0]) * ux + (r[1] - p[1]) * uy, t1 = (s[0] - p[0]) * ux + (s[1] - p[1]) * uy;
      tot += Math.max(0, Math.min(L, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)));
    }
  }
  return tot;
}
/** Ikki halqa tegib turadimi (umumiy devor yoki ≤ 0,5 m) — bitta bino majmuasi, «qarshidagi bino» emas */
function touching(a: XY[], b: XY[]): boolean {
  const sd = (p: XY, q: XY, r: XY) => { const dx = r[0] - q[0], dy = r[1] - q[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / L2)); return Math.hypot(q[0] + t * dx - p[0], q[1] + t * dy - p[1]); };
  for (const p of a) for (let i = 0; i < b.length; i++) if (sd(p, b[i], b[(i + 1) % b.length]) < 0.5) return true;
  for (const p of b) for (let i = 0; i < a.length; i++) if (sd(p, a[i], a[(i + 1) % a.length]) < 0.5) return true;
  return false;
}

/** Qavariq qobiq (monotone chain), CCW */
function convexHull(pts: XY[]): XY[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: XY[] = [], up: XY[] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
/**
 * Bitta bino majmuasi (umumiy devor ≥ 3 m) — «qarshidagi bino» emas. Faqat burchagi bilan tegib turgan seksiyalar
 * (oʻtkir burchakli kvartalda pastki qator gipotenuza qatoriga uchi bilan tegadi) — alohida binolar: ular orasidagi
 * masofa tekshiriladi (avval tegishi yetarli edi va 4–5 m masofadagi 5 va 12 qavatli seksiyalar qolib, oʻrtada boʻshliq chiqardi).
 */
const joined = (a: XY[], b: XY[]): boolean => touching(a, b) && sharedWall(a, b) >= 3;
/** qarama-qarshi fasadlar (U shaklining ikki qanoti): umumiy devorli boʻlsa ham tor hovli orqali bir-biriga qaraydi */
const opposed = (a: GenSection, b: GenSection): boolean => !!a.face && !!b.face && a.face.n[0] * b.face.n[0] + a.face.n[1] * b.face.n[1] < -0.5;

/**
 * Qarshidagi seksiyagacha masofa → qavat cheklovi: seysmik 8+ ballda parallel uzun tomonlar orasi ≥ 2·Hmax
 * (ShNQ 2.07.01-23, 79-band 2-jadval, izoh 8). Ikkala seksiya ham cheklanadi.
 */
/** 7-izoh (rekonstruksiya): talab koeffitsiyenti yarmiga — 2·H → H (TALQIN: 8-izoh ham jadval izohi) */
const insOn = (g: GenParams) => g.insol !== false && g.norms !== 'intl' && g.norms !== 'UA';
const rk = (g: GenParams) => (g.recon || insOn(g) ? 0.5 : 1);
/** uzun fasadlar orasi koeffitsiyenti: UZ — 2·H (7-izoh bilan H); UA — quyosh koeffitsiyenti (eng kichik masofa — dbnSep) */
const kH = (g: GenParams) => g.norms === 'UA' ? g.sunK ?? 0 : 2 * rk(g);
/** uzun fasadlar orasi, m (H — balandrogʻi) */
const sepH = (g: GenParams, H: number) => g.norms === 'UA' ? Math.max(dbnSep(H), kH(g) * H) : kH(g) * H;
function facingCap(r: GenResult, g: GenParams, floorH: number): void {
  const k2 = kH(g);
  // 1) qarshidagi qator meʼyoriy minimal qavatga ham sigʻmasa — keyin joylashganini (qisqaroq qirra) olib tashlaymiz:
  //    tor kvartalda bir tomonlama, lekin balandroq qurilish qavat soni 1–2 gacha tushirilgan ikki qatordan yaxshiroq
  let removed = 0; const gone: XY[] = [];
  for (let guard = 0; guard < 200; guard++) {
    let worst: [number, number] | null = null, wd = Infinity;
    r.sections.forEach((s, i) => {
      if (!s.face) return;
      r.sections.forEach((o, k) => { if (k === i || (joined(s.ring, o.ring) && !opposed(s, o))) return; const t = rayHit(s.face!.p, s.face!.n, o.ring, true); if (!Number.isFinite(t)) return; const hm = facingMaxH(g.norms, t, hitLong(s.face!.p, s.face!.n, o.ring, g.depth), k2); if (hm < wd) { wd = hm; worst = [i, k]; } });
    });
    if (!worst || (wd - dgOf(g, floorH)) / floorH >= g.minF) break;
    const [i, k] = worst as [number, number], rm = r.sections.splice(Math.max(i, k), 1)[0]; if (rm.face) gone.push(rm.face.n); removed++;
  }
  // shu qirradan qolgan, hech biriga tegmaydigan yakka boʻlaklar — «uzilib» qolmasin, ular ham olinadi
  if (gone.length) for (let guard = 0; guard < 50; guard++) {
    const j = r.sections.findIndex((s, i) => s.face && gone.some(n => n[0] * s.face!.n[0] + n[1] * s.face!.n[1] > 0.999) && !r.sections.some((o, k) => k !== i && sharedWall(s.ring, o.ring) > 3));
    if (j < 0) break; r.sections.splice(j, 1); removed++;
  }
  // oʻtkir burchak uchida shu qirradan qolgan kichik boʻlak (qoʻshni qator bilan umumiy devorli) — qoʻshni binoga qoʻshiladi:
  // pastki qator oʻrtasi olib tashlangach uchida alohida «orolcha» qolmasin (bitta «flatiron» uchi)
  if (gone.length) for (let guard = 0; guard < 20; guard++) {
    let done = false;
    for (let i = 0; i < r.sections.length && !done; i++) {
      const s = r.sections[i]; if (!s.face || !gone.some(n => n[0] * s.face!.n[0] + n[1] * s.face!.n[1] > 0.999)) continue;
      if (Math.abs(signedArea(s.ring)) > 0.6 * g.depth * g.secLen) continue;
      if (r.sections.some((o, k) => k !== i && o.face && o.face.n[0] * s.face!.n[0] + o.face.n[1] * s.face!.n[1] > 0.999 && sharedWall(s.ring, o.ring) > 3)) continue;   // shu qatorda davomi bor
      for (let k = 0; k < r.sections.length && !done; k++) {
        const o = r.sections[k]; if (k === i || sharedWall(s.ring, o.ring) < 3) continue;
        let u: [number, number][][][] = [];
        // umumiy devor hisob xatosi bilan (≤ 0,5 m) — boʻlakni markazidan ~0,4 m kattalashtirib birlashtiramiz
        const cx = s.ring.reduce((a, p) => a + p[0], 0) / s.ring.length, cy = s.ring.reduce((a, p) => a + p[1], 0) / s.ring.length;
        const big = s.ring.map(p => { const dx = p[0] - cx, dy = p[1] - cy, L = Math.hypot(dx, dy) || 1, f = (L + 0.4) / L; return [cx + dx * f, cy + dy * f] as [number, number]; });
        const hull = convexHull([...o.ring, ...s.ring]);   // tashqariga 0,4 m chiqib ketmasin
        try { u = polygonClipping.union([[...o.ring, o.ring[0]].map(p => [p[0], p[1]] as [number, number])], polygonClipping.intersection([[...big, big[0]]], [[...hull, hull[0]].map(p => [p[0], p[1]] as [number, number])])); } catch { continue; }
        if (u.length !== 1 || u[0].length !== 1) continue;
        let ring = clean(u[0][0].slice(0, -1).map(q => [q[0], q[1]] as XY), 0.8); if (signedArea(ring) < 0) ring = ring.reverse();
        if (!isSimple(ring)) continue;
        o.ring = ring; r.sections.splice(i, 1); done = true;
      }
    }
    if (!done) break;
  }
  if (removed && g.norms === 'UA') r.notes.push(`${removed} ta seksiya olib tashlandi: qarshidagi binogacha masofa ${g.minF} qavatga ham yetmaydi (ДБН Б.2.2-12:2019, 6.1.18)`);
  else if (removed && g.norms === 'intl') r.notes.push(`${removed} ta seksiya olib tashlandi: qarshidagi binogacha masofa ${g.minF} qavatga ham yetmaydi (xalqaro andoza: ${ADG_SRC})`);
  else if (removed) r.notes.push(rk(g) < 1 ? `${removed} ta seksiya olib tashlandi: qarshidagi binogacha masofa ${g.minF} qavatga ham yetmaydi (7-izoh: ≥ H, 79-band 2-jadval)` : `${removed} ta seksiya olib tashlandi: qarshidagi binogacha masofa ${g.minF} qavatga ham yetmaydi (≥ 2·H, ShNQ 2.07.01-23, 79-band 2-jadval, izoh 8)`);
  // 2) qolganlarida — masofa boʻyicha qavat cheklovi
  let cut = 0;
  r.sections.forEach((s, i) => {
    if (!s.face) return;
    let d = Infinity, j = -1;
    r.sections.forEach((o, k) => { if (k === i || (joined(s.ring, o.ring) && !opposed(s, o))) return; const t = rayHit(s.face!.p, s.face!.n, o.ring, true); if (!Number.isFinite(t)) return; const hm = facingMaxH(g.norms, t, hitLong(s.face!.p, s.face!.n, o.ring, g.depth), k2); if (hm < d) { d = hm; j = k; } });
    // d — ruxsat etilgan balandlik, m (UZ: samarali masofa / k2 — avvalgi «eff > 200» sharti d·k2 > 200 ga teng)
    if (!Number.isFinite(d) || d * k2 > 200) return;
    const cap = Math.max(g.minF, Math.floor((d - dgOf(g, floorH)) / floorH));
    for (const x of [s, r.sections[j]]) if (x.floors > cap) { x.floors = cap; cut++; }
  });
  if (cut && g.norms === 'UA') r.notes.push(`${cut} ta seksiyaning qavati qarshidagi binogacha masofa boʻyicha kamaytirildi (ДБН Б.2.2-12:2019, 6.1.18)`);
  else if (cut && g.norms === 'intl') r.notes.push(`${cut} ta seksiyaning qavati qarshidagi binogacha masofa boʻyicha kamaytirildi (xalqaro andoza: ${ADG_SRC})`);
  else if (cut) r.notes.push(rk(g) < 1 ? `${cut} ta seksiyaning qavati qarshidagi binogacha masofa boʻyicha kamaytirildi (7-izoh: ≥ H)` : `${cut} ta seksiyaning qavati qarshidagi binogacha masofa boʻyicha kamaytirildi (≥ 2·H, izoh 8)`);
}

function perimeter(A: XY[], g: GenParams, floorH: number, notes: string[]): GenResult {
  const D = g.depth, n = A.length;
  // faqat miter: inner[i] A[i] ga mos boʻlishi shart (insetRobust uchlarni tashlab yuboradi — egri qirrali kvartalda «inner[i] undefined» qulashi, sayt 25.10)
  const inner = insetMiter(A, D);
  if (!inner || inner.length !== A.length) return { sections: [], capFloors: null, notes: ['Kvartal perimetr uchun juda kichik — «qatorlar» ni sinab koʻring'] };
  // hovli: yopiq perimetr — 2,3·Hmax (izoh 3), oʻtishlar bilan — 2·Hmax (izoh 8, seysmik 8+)
  const wc = minWidth(inner), k = (g.passages ? 2 : 2.3) * rk(g), intl = g.norms === 'intl', ua = g.norms === 'UA';
  // 11.11: xalqaro andoza — hovli eni ADG 3F-1 (yashash xonalari bir-biriga qaraydi) boʻyicha balandlik
  const cap = Math.max(1, Math.floor(((ua ? Math.min(1e4, dbnMaxH(wc, true, kH(g))) : intl ? adgMaxH(wc, true) : wc / k) - dgOf(g, floorH)) / floorH));
  if (cap < g.maxF && ua) notes.push(`Hovli eni ${Math.round(wc)} m → qavat ≤ ${cap} (ДБН Б.2.2-12:2019, 6.1.18 va insolyatsiya)`);
  else if (cap < g.maxF && intl) notes.push(`Hovli eni ${Math.round(wc)} m → qavat ≤ ${cap} (xalqaro andoza: ${ADG_SRC})`);
  else if (cap < g.maxF) notes.push(`Hovli eni ${Math.round(wc)} m → qavat ≤ ${cap} (ShNQ 2.07.01-23, 79-band 2-jadval, izoh ${g.passages ? 8 : 3}: ${k.toString().replace('.', ',')}·Hmax)`);
  const maxF = Math.min(g.maxF, cap), minF = Math.min(g.minF, maxF);
  const sections: GenSection[] = [];
  const P = (i: number) => A[(i + n) % n];
  const U = (i: number) => unit(sub(P(i + 1), P(i))), N = (i: number): XY => { const u = U(i); return [-u[1], u[0]]; };
  const L = (i: number) => len(sub(P(i + 1), P(i)));
  const convex = (i: number) => cross(U(i - 1), U(i)) > 0.2; // i-uch qavariq (yetarli burilish)
  // har qirra uchun burchak qoʻllari (uchlardan masofa)
  // 10.12 (egasi: «burchak seksiya bir tomondan 6 m dan uzun boʻlib ketmaydi»): chiqiq (QMQ 2.01.03-19, 3.1.1) qoʻshni qanotning
  // hovli fasadidan oʻlchanadi — qiya burchakda ichki uch (inner) qirra boʻylab D dan uzoqroq yoki yaqinroq tushadi; 90° da avvalgidek D + chiqiq
  // 22.12 (egasi, J5 / K4): toʻgʻri (90° ± 10°) burchakda qoʻl chokkacha 6 m (CORNER_ARM); qiya burchakda avvalgidek 8 m
  const projAt = (i: number) => Math.min(g.maxProj ?? (Math.abs(U(i - 1)[0] * U(i)[0] + U(i - 1)[1] * U(i)[1]) <= RIGHT_TOL ? CORNER_ARM : 8), g.secLen * 0.3);
  const tIn0 = (i: number) => Math.max(D * 0.5, (inner[(i + n) % n][0] - P(i)[0]) * U(i)[0] + (inner[(i + n) % n][1] - P(i)[1]) * U(i)[1]);   // i-qirra boshida
  const tIn1 = (i: number) => Math.max(D * 0.5, (P(i + 1)[0] - inner[(i + 1) % n][0]) * U(i)[0] + (P(i + 1)[1] - inner[(i + 1) % n][1]) * U(i)[1]);   // i-qirra oxirida
  const a0: number[] = [], a1: number[] = [];
  for (let i = 0; i < n; i++) {
    let s = convex(i) ? tIn0(i) + projAt(i) : D, e = convex(i + 1) ? tIn1(i) + projAt(i + 1) : D;
    if (s + e > L(i) - 4) { const k2 = (L(i) - 1) / (s + e); s *= k2; e *= k2; }
    a0.push(s); a1.push(e);
  }
  // qavat taqsimoti: burchaklar baland; janubga qaragan qirra (tashqi normal −y) past — hovliga quyosh tushsin
  const southward = (i: number) => -N(i)[1] < -0.55; // tashqi normal = −N
  const edgeMax = (i: number) => southward(i) ? Math.max(minF, Math.round((maxF + minF) / 2)) : maxF;
  // 19.12 (egasi: «ichidagi yongʻin proyezdlari koʻchaga bogʻlanmagan»): kichik kvartalda hamma qirra ≤ 70 m boʻlsa oʻtish umuman qoʻyilmas,
  // hovli toʻrt tomondan yopiq qolardi. Endi bunday halqada ikki qarama-qarshi qirraning oʻrtasida oʻtish bor (har yonida ≥ 9 m seksiya qoladi)
  const spanOf = (i: number) => L(i) - a1[i] - a0[i], must = new Set<number>();
  if (g.passages && !A.some((_, i) => spanOf(i) > 70)) {
    const ok = A.map((_, i) => i).filter(i => spanOf(i) >= 25.5).sort((x, y) => spanOf(y) - spanOf(x));   // 2 × 9 m + eng keng oʻtish (7,2 m)
    let best: [number, number] | null = null, bs = 0;
    for (const x of ok) for (const y of ok) { if (y <= x || N(x)[0] * N(y)[0] + N(x)[1] * N(y)[1] > -0.7) continue; const s = Math.min(spanOf(x), spanOf(y)); if (s > bs) { bs = s; best = [x, y]; } }
    for (const i of best ?? ok.slice(0, 1)) must.add(i);
  }
  for (let i = 0; i < n; i++) {
    // burchak seksiyasi (i-uchda): oldingi qirra oxiri + shu qirra boshi
    if (convex(i)) {
      const pi = i - 1, O1 = add(P(pi), mul(U(pi), L(pi) - a1[(pi + n) % n])), O2 = add(P(i), mul(U(i), a0[i]));
      const ring: XY[] = [O1, P(i), O2, add(O2, mul(N(i), D)), inner[i], add(O1, mul(N(pi), D))];
      if (isSimple(ring) && signedArea(ring) > 0) sections.push({ ring, floors: Math.max(edgeMax(i), edgeMax(pi)), kind: 'burchak', nonRes: g.nonRes });
    }
    // oraliq seksiyalar
    const t0 = a0[i], t1 = L(i) - a1[i], span = t1 - t0;
    if (span < 8) continue;
    const gaps: number[] = [];
    if (g.passages && span > 70) { const m = Math.max(1, Math.floor(span / 100)); for (let k = 1; k <= m; k++) gaps.push(t0 + span * k / (m + 1)); }
    else if (must.has(i)) gaps.push(t0 + span / 2);
    const cuts: number[][] = []; // [boshi, oxiri] boʻlaklar (oʻtishlar 6 m)
    // 04.11: arkasiz oʻtish — ikki bino orasi; yongʻin masofasi ShNQ 2.07.01-23, 56-jadval (I–III C0: 6 m), 9+ ballda Ф1 orasi +20 % (649-band) — 7,2 m
    const hg = !archF(g, floorH) && (g.seismic ?? 0) >= 9 ? 3.6 : 3;
    let s = t0; for (const gp of gaps) { cuts.push([s, gp - hg]); s = gp + hg; } cuts.push([s, t1]);
    // hovliga oʻtish — bo'shliq emas, ARKA: 6 m eni, 2 qavat balandlikda ochiq (ShNQ 2.01.02-04, 1-son oʻzgartirish, 3.12:
    // har 100 m da ≥ 3,5 m eni, ≥ 4,25 m balandlik); ustidagi qavatlar qoʻshni seksiyalar bilan bir xil (archFloors)
    if (archF(g, floorH)) for (const gp of gaps) { const oa = add(P(i), mul(U(i), gp - 3)), ob = add(P(i), mul(U(i), gp + 3)); sections.push({ ring: [oa, ob, add(ob, mul(N(i), D)), add(oa, mul(N(i), D))], floors: 1, kind: 'arka', nonRes: 0, z0: archF(g, floorH) }); }
    let idx = 0;
    for (const [c0, c1] of cuts) {
      const sp = spans(c0, c1, g.secLen, !!g.exact, g.maxLen);
      for (let k = 0; k < sp.length; k++, idx++) {
        const [ta, tb] = sp[k];
        const oa = add(P(i), mul(U(i), ta)), ob = add(P(i), mul(U(i), tb));
        const ring: XY[] = [oa, ob, add(ob, mul(N(i), D)), add(oa, mul(N(i), D))];
        // burchakdan uzoqlashgan sari pasayadi (zinapoya)
        const fromCorner = Math.min(ta - t0, t1 - tb) / Math.max(1, span / 2);
        const top = edgeMax(i), f = Math.round(top - (top - minF) * Math.min(1, fromCorner * 1.4));
        sections.push({ ring, floors: Math.max(minF, f), kind: 'oddiy', nonRes: g.nonRes, face: { p: add(mul(add(oa, ob), 0.5), mul(N(i), D)), n: N(i) } });
      }
    }
  }
  if (!sections.length) notes.push('Seksiya joylashmadi — parametrlarni kamaytiring');
  // 09.12 (variant, PV.eo): perimetrning bir tomoni ochiq (U-shakl) — janub (hovliga quyosh), sharq yoki gʻarb; burchak seksiyalari qoladi.
  // Faqat seksiya olib tashlanadi — oraliq va insolyatsiya buzilmaydi
  if (PV.eo) {
    const want = [null, (m: XY) => m[1] > 0.55, (m: XY) => m[0] < -0.55, (m: XY) => m[0] > 0.55][PV.eo]!;   // ichkari normal: janubiy qirrada shimolga
    const drop = new Set(sections.filter(x => x.kind === 'oddiy' && x.face && want(x.face.n))), live = sections.filter(x => x.kind !== 'arka').length;
    if (drop.size && live - drop.size >= 4) {
      const keep = sections.filter(x => !drop.has(x) && !(x.kind === 'arka' && [...drop].some(d => sharedWall(d.ring, x.ring) > 3)));
      sections.length = 0; sections.push(...keep);
      notes.push(`Variant: ${['', 'janubiy', 'sharqiy', 'gʻarbiy'][PV.eo]} tomoni ochiq (${drop.size} ta seksiya qoʻyilmadi) — hovli ochiladi`);
    }
  }
  return { sections, capFloors: cap, notes };
}

/**
 * Qirralar boʻylab joylangan seksiyalar burchakda (yoʻnalish ≥ 25° oʻzgarganda) bitta L-shakl binoga birlashtiriladi:
 * oldingi qirraning oxirgi seksiyasi + keyingi qirraning birinchi seksiyasi, umumiy devori boʻlsa. Qavati — kattasi.
 */
function mergeCorners(A: XY[], S: GenSection[], meta: { edge: number; first: boolean; last: boolean }[]): number {
  const n = A.length, gone = new Set<number>(); let cnt = 0;
  for (let v = 0; v < n; v++) {
    const pe = (v - 1 + n) % n, u1 = unit(sub(A[v], A[pe])), u2 = unit(sub(A[(v + 1) % n], A[v]));
    if (u1[0] * u2[0] + u1[1] * u2[1] > Math.cos(25 * Math.PI / 180)) continue;   // deyarli toʻgʻri davom — burchak emas
    const a = meta.findIndex((m, i) => m.edge === pe && m.last && !gone.has(i)), b = meta.findIndex((m, i) => m.edge === v && m.first && !gone.has(i));
    if (a < 0 || b < 0 || a === b) continue;
    let u: [number, number][][][] = [];
    try { u = polygonClipping.union([[...S[a].ring, S[a].ring[0]].map(p => [p[0], p[1]] as [number, number])], [[...S[b].ring, S[b].ring[0]].map(p => [p[0], p[1]] as [number, number])]); } catch { continue; }
    if (u.length !== 1 || u[0].length !== 1) continue;   // tegmaydi yoki teshikli
    const ring0 = u[0][0].slice(0, -1).map(q => [q[0], q[1]] as XY), ring = signedArea(ring0) < 0 ? ring0.reverse() : ring0;
    S[a] = { ...S[a], ring, floors: Math.max(S[a].floors, S[b].floors), kind: 'burchak' };
    gone.add(b); cnt++;
  }
  if (gone.size) { const keep = S.filter((_, i) => !gone.has(i)); S.length = 0; S.push(...keep); }
  return cnt;
}

/**
 * 09.12 (variant, PV.ra toq): qatorlar kvartal uzun qirrasi boʻylab (kvartal qiya boʻlsa). Ruxsat etilgan oraliq −15…+30°
 * (soat mili teskarisiga): janubiy fasad 150–195° (janubi-sharq … janub), shimoliy fasad 330–15° — SanQvaN 0102-25, 3-band
 * (janubiy, janubi-sharqiy, sharqiy yoʻnalish) va 15-band (xona derazalari 200–290° ga emas). Oraliqlar qatorlarga tik oʻlchanadi
 */
function rowsTurned(A: XY[], g: GenParams, floorH: number, notes: string[]): GenResult {
  const ax = ((longestAngle(A) * 180 / Math.PI) % 180 + 270) % 180 - 90;   // −90…90
  // toʻgʻri toʻrtburchak kvartalda burilgan qatorlar chegarada qiyshiq boʻlaklarga kesiladi (amalda qoʻllanmaydi) — faqat kvartal oʻzi qiya boʻlsa
  // kvartal oʻqi −15…+30° oraligʻida boʻlsagina (aks holda qatorlar diagonal kesilib, fasad gʻarbga buriladi)
  const deg = PV.ra % 2 && Math.abs(ax) >= 5 && ax >= -15 && ax <= 30 ? ax : 0;
  if (!deg) return rows(A, g, floorH, notes);
  const a = deg * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
  const to = (p: XY): XY => [p[0] * c + p[1] * sn, -p[0] * sn + p[1] * c], back = (p: XY): XY => [p[0] * c - p[1] * sn, p[0] * sn + p[1] * c];
  const r = rows(A.map(to), g, floorH, notes);
  r.sections = r.sections.map(x => ({ ...x, ring: x.ring.map(back), ...(x.face ? { face: { p: back(x.face.p), n: back(x.face.n) } } : {}) }));
  if (Math.round(deg)) r.notes.push(`Variant: qatorlar ${Math.round(deg) > 0 ? '+' : ''}${Math.round(deg)}° burilgan — janubiy fasad ${Math.round(180 - deg)}° (SanQvaN 0102-25, 3 va 15-bandlar: 200–290° emas)`);
  return r;
}
function rows(A: XY[], g: GenParams, floorH: number, notes: string[]): GenResult {
  // kenglik boʻylab qatorlar (uzun oʻqi sharq–gʻarb): SanQvaN 0102-25, 3-band — turar joy obyektlari janubiy, janubi-sharqiy, sharqiy, shimoli-sharqiy yoʻnalishda;
  // 15-band — xona derazalari gʻarbga (200–290°) yoʻnaltirilmaydi, bu joylashuvda fasadlar janub va shimolga qaraydi
  // izoh 8: seysmik 8+ ballda ≥ 2·Hmax; 04.11 (audit): 7 ballda — Hmax·kʏ (2-jadval, 2-ilova; qatorlar shimol–janub yoʻnalishida qaraydi)
  const s8 = (g.seismic ?? 8) >= 8, D = g.depth, H = g.maxF * floorH + dgOf(g, floorH), gk = (s8 ? 2 : kyOf(0)) * rk(g), intl = g.norms === 'intl', ua = g.norms === 'UA', gap = ua ? Math.max(g.gapMin ?? 0, sepH(g, H)) : intl ? (g.gapMin ?? intlRowGap(H)) : Math.max(gk * H, g.recon || insOn(g) ? 6 : 20, g.gapMin ?? 0);
  if (ua) notes.push(`Qatorlar sharq–gʻarb yoʻnalishida; orasi ${Math.round(gap)} m (ДБН Б.2.2-12:2019, 6.1.18: kamida ${dbnSep(H)} m, qolgani — quyosh uchun)`);
  else if (intl) notes.push(g.gapMin !== undefined ? `Qatorlar sharq–gʻarb yoʻnalishida; orasi ${Math.round(gap)} m (uchastka sharti)` : `Qatorlar sharq–gʻarb yoʻnalishida; orasi ${Math.round(gap)} m (xalqaro andoza: ${ADG_SRC})`);
  else if (g.recon) notes.push(`Qatorlar sharq–gʻarb yoʻnalishida (SanQvaN 0102-25, 3 va 15-bandlar); orasi ${Math.round(gap)} m — rekonstruksiya rejimi: jadval masofasining yarmi (ShNQ 2.07.01-23, 79-band 2-jadval, 7-izoh; 8-izohga ham qoʻllandi — TALQIN), insolyatsiya hisobi bilan asoslansin`);
  else notes.push(s8 ? `Qatorlar sharq–gʻarb yoʻnalishida (SanQvaN 0102-25, 3 va 15-bandlar); orasi ${Math.round(gap)} m = 2·Hmax (ShNQ 2.07.01-23, 79-band 2-jadval, izoh 8)`
    : `Qatorlar sharq–gʻarb yoʻnalishida (SanQvaN 0102-25, 3 va 15-bandlar); orasi ${Math.round(gap)} m = Hmax·kʏ (ShNQ 2.07.01-23, 79-band 2-jadval, 2-ilova; 7 ball)`);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of A) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const poly: Polygon = [[...A, A[0]].map(p => [p[0], p[1]] as [number, number])];
  const sections: GenSection[] = [];
  // 09.12 (variant, PV.oy): qatorlar guruhi markazda (asosiy), shimolga yoki janubga surilgan — boʻsh joy (hovli) bir tomonda
  const count = Math.max(1, Math.floor((y1 - y0 - D) / (D + gap)) + 1), used = (count - 1) * (D + gap) + D, ys = y0 + (y1 - y0 - used) * PV.oy;
  for (let k = 0; k < count; k++) {
    const by = ys + k * (D + gap);
    for (let x = x0; x < x1 - 6; x += g.secLen) {
      const rect: Polygon = [[[x, by], [Math.min(x1, x + g.secLen), by], [Math.min(x1, x + g.secLen), by + D], [x, by + D], [x, by]]];
      let parts: [number, number][][][] = [];
      try { parts = polygonClipping.intersection(rect, poly); } catch { continue; }
      for (const p of parts) {
        const ring = p[0].slice(0, -1).map(q => [q[0], q[1]] as XY);
        const ar = Math.abs(signedArea(ring)); if (ar < D * 10) continue;
        if (g.exact) { if (ar < D * g.secLen * 0.98) { if (ar < D * 9) continue; XS.short++; } else XS.full++; }
        sections.push({ ring: signedArea(ring) < 0 ? ring.reverse() : ring, floors: g.maxF, kind: 'qator', nonRes: 0 });
      }
    }
  }
  if (!sections.length) notes.push('Qator sigʻmadi — chuqurlik yoki qavatni kamaytiring');
  return { sections, capFloors: Math.floor((gap / gk - dgOf(g, floorH)) / floorH), notes };
}

/* ====================== tipologiyalar ====================== */

const aOf = (r: XY[]) => Math.abs(signedArea(r));
const inside = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const longestAngle = (r: XY[]) => { let best = 0, bl = -1; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = len(sub(b, a)); if (L > bl) { bl = L; best = Math.atan2(b[1] - a[1], b[0] - a[0]); } } return best; };

/** Toʻgʻri toʻrtburchak plitalar qatorlari (ofis): eng uzun qirra yoʻnalishida, har biri A ichiga toʻliq sigʻadi (qirqilmaydi) */
function slabRows(A: XY[], D: number, gap: number, maxLen: number, slabGap: number): XY[][] {
  const ang = longestAngle(A), c = Math.cos(ang), s = Math.sin(ang), rot = (p: XY): XY => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c], un = (p: XY): XY => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  const R = A.map(rot); let y0 = Infinity, y1 = -Infinity; for (const p of R) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  // gorizontal chiziqda koʻpburchak ichidagi oraliqlar
  const span = (y: number): [number, number][] => { const xs: number[] = []; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); } xs.sort((p, q) => p - q); const out: [number, number][] = []; for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]); return out; };
  const inter = (P: [number, number][], Q: [number, number][]) => P.flatMap(([a, b]) => Q.map(([c2, d]) => [Math.max(a, c2), Math.min(b, d)] as [number, number])).filter(([a, b]) => b - a > 1);
  const count = Math.max(1, Math.floor((y1 - y0 - D) / (D + gap)) + 1), used = (count - 1) * (D + gap) + D, ys = y0 + (y1 - y0 - used) / 2, out: XY[][] = [];
  for (let k = 0; k < count; k++) {
    const by = ys + k * (D + gap); if (by < y0 - 1e-6 || by + D > y1 + 1e-6) continue;
    let iv = span(by + 0.05); for (const y of [by + D / 2, by + D - 0.05]) iv = inter(iv, span(y));
    // qiya qirralar: oraliq qirrasining ikki uchi va oʻrtasi oʻrtasidagi qiymatlar ham — 9 ta chiziq
    for (let t = 1; t < 8; t++) iv = inter(iv, span(by + D * t / 8));
    for (const [xa, xb] of iv) {
      const L = xb - xa; if (L < 24) continue;
      const n = Math.max(1, Math.ceil((L + slabGap) / (maxLen + slabGap))), sl = (L - (n - 1) * slabGap) / n; if (sl < 24) continue;
      for (let i = 0; i < n; i++) { const x = xa + i * (sl + slabGap); out.push(([[x, by], [x + sl, by], [x + sl, by + D], [x, by + D]] as XY[]).map(un)); }
    }
  }
  return out;
}

/** Nuqtali binolar (villa, minora) toʻri: kvadrat dogʻ `size`, oraliq `gap`, A ichiga toʻliq sigʻadiganlari; avoid — band joylar */
function points(A: XY[], size: number, gap: number, avoid: XY[][] = []): XY[][] {
  const ang = longestAngle(A), c = Math.cos(ang), s = Math.sin(ang), rot = (p: XY): XY => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c], un = (p: XY): XY => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of A.map(rot)) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const step = size + gap, nx = Math.max(1, Math.floor((x1 - x0 + gap) / step)), ny = Math.max(1, Math.floor((y1 - y0 + gap) / step));
  const ox = x0 + (x1 - x0 - (nx * step - gap)) * PV.ox, oy = y0 + (y1 - y0 - (ny * step - gap)) * PV.oy, out: XY[][] = [];
  for (let i = 0; i < nx + (PV.stg ? 1 : 0); i++) for (let j = 0; j < ny; j++) {
    const sx = PV.stg && j % 2 ? -step / 2 : 0;   // shaxmat: toq qatorlar yarim qadam chapga (chetdan chiqqani olinmaydi — inside tekshiruvi)
    if (!PV.stg && i >= nx) continue;
    const q = ([[0, 0], [size, 0], [size, size], [0, size]] as XY[]).map(p => un([ox + i * step + sx + p[0], oy + j * step + p[1]]));
    if (q.every(p => inside(p, A)) && !avoid.some(av => q.some(p => inside(p, av)) || av.some(p => inside(p, q)))) out.push(q);
  }
  return out;
}

/** Halqani markaziga nisbatan k marta kichraytirish */
const shrink = (r: XY[], k: number): XY[] => { const c = r.reduce((a, p) => add(a, p), [0, 0] as XY); const m = mul(c, 1 / r.length); return r.map(p => add(m, mul(sub(p, m), k))); };

/** Chekinish ichida uzun tomonga parallel eng katta toʻrtburchak (≤ maxW × maxH): ring, eni, chuqurligi va oʻqlar */
interface PRect { ring: XY[]; w: number; h: number; o: XY; u: XY; v: XY }
function bestRect(A: XY[], maxW: number, maxH: number): PRect | null {
  const ang = longestAngle(A), c = Math.cos(ang), s = Math.sin(ang), rot = (p: XY): XY => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c], un = (p: XY): XY => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of A.map(rot)) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  let W = Math.min(maxW, (x1 - x0) * 0.85), H = Math.min(maxH, (y1 - y0) * 0.8), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const mk = () => ([[cx - W / 2, cy - H / 2], [cx + W / 2, cy - H / 2], [cx + W / 2, cy + H / 2], [cx - W / 2, cy + H / 2]] as XY[]).map(un);
  let ring = mk();
  for (let k = 0; k < 10 && !ring.every(p => inside(p, A)); k++) { W *= 0.9; H *= 0.9; ring = mk(); }
  if (!ring.every(p => inside(p, A))) {
    const fr = freeRect([A], [], 0); if (!fr || fr.w < 20 || fr.h < 16) return null;
    const w = Math.min(maxW, fr.w * 0.96), h = Math.min(maxH, fr.h * 0.96), u: XY = [Math.cos(fr.ang), Math.sin(fr.ang)], v: XY = [-u[1], u[0]];
    const o: XY = [fr.c[0] - u[0] * w / 2 - v[0] * h / 2, fr.c[1] - u[1] * w / 2 - v[1] * h / 2];
    return { ring: [o, add(o, mul(u, w)), add(add(o, mul(u, w)), mul(v, h)), add(o, mul(v, h))], w, h, o, u, v };
  }
  if (W < 20 || H < 16) return null;
  const u: XY = [c, s], v: XY = [-s, c];
  return { ring, w: W, h: H, o: ring[0], u, v };
}
/** PRect ichida (dx, dy) siljishdagi w × h toʻrtburchak (PRect oʻqlarida) */
const rectAt = (R: PRect, w: number, h: number, dx: number, dy: number): XY[] => { const o = add(R.o, add(mul(R.u, dx), mul(R.v, dy))); return [o, add(o, mul(R.u, w)), add(add(o, mul(R.u, w)), mul(R.v, h)), add(o, mul(R.v, h))]; };

function typoCore(block: XY[], t: Typology, g: GenParams, floorH: number): GenResult {
  XS = { full: 0, short: 0, gap: 0, stretch: 0 };
  const notes: string[] = [];
  const outer0 = (g.setbackRing ?? inset(clean(block), g.setback));
  if (!outer0) return { sections: [], capFloors: null, notes: ['Kvartal juda tor — chekinishdan keyin joy qolmadi'] };
  const A = clean(outer0, 6), tf = Math.max(g.towerF ?? 16, g.minF);
  switch (t) {
    case 'yakka': case 'taunhaus': case 'juft': case 'hovli': case 'klaster': {
      // 31.10: past qavatli uylar — alohida qoida (core/lowrise): kvartal cheti (qizil chiziq) boʻylab avval uchastka, keyin uy;
      // chekinish uchastka ichida (oldi 5 m), shuning uchun kvartalning oʻzi olinadi (setback emas)
      const { houses, notes: n2 } = lowriseBlock(clean(block, 4), t, g.maxF <= 3 ? g.maxF : undefined, g.lowFire);
      return { sections: houses.map(h => ({ ring: h.ring, floors: h.floors, kind: h.kind as SecKind, nonRes: 0, plot: h.plot, ...(h.joint ? { joint: true } : {}) })), capFloors: null, notes: [...notes, ...n2] };
    }
    case 'villa': {
      const H = g.maxF * floorH + dgOf(g, floorH), gap = Math.max(18, 0.6 * H);
      const sq = points(A, 20, gap);
      notes.push(`Villalar orasi ${Math.round(gap)} m — derazali toretslar orasi (H1+H2)·0,3 (79-band 2-jadval) va ≥ 18 m`);
      return { sections: sq.map(ring => ({ ring, floors: g.maxF, kind: 'villa' as SecKind, nonRes: 0 })), capFloors: null, notes };
    }
    case 'minora': {
      const H = tf * floorH + dgOf(g, floorH), gap = Math.max(25, 0.6 * H);
      const sq = points(A, 24, gap);
      notes.push(g.norms === 'UA' ? `Minoralar orasi ${Math.round(gap)} m (ANDOZA; ДБН Б.2.2-12:2019, 6.1.18 boʻyicha kamida 20 m)` : `Minoralar orasi ${Math.round(gap)} m — (H1+H2)·0,3 (79-band 2-jadval), ≥ 25 m`);
      return { sections: sq.map(ring => ({ ring, floors: tf, kind: 'minora' as SecKind, nonRes: g.nonRes })), capFloors: null, notes };
    }
    case 'pogona': {
      // 11.12 (egasi, jahon usullari prototipi): pogʻonali perimetr — perimetr, qavatlar janubdan shimolga 3 pogʻona (minF → oʻrta → maxF),
      // hovliga quyosh janubdan kiradi (terrasa uslubi)
      const r = generateBase(block, { ...g, typology: 'perimetr' }, floorH), live = r.sections.filter(x => x.kind !== 'arka' && x.kind !== 'stilobat');
      if (!live.length) return r;
      const cy = (x: GenSection) => x.ring.reduce((a, p) => a + p[1], 0) / x.ring.length, ys = live.map(cy), y0 = Math.min(...ys), y1 = Math.max(...ys), mid = Math.round((g.minF + g.maxF) / 2);
      for (const x of live) { const t2 = y1 - y0 > 1 ? (cy(x) - y0) / (y1 - y0) : 1; x.floors = Math.min(x.floors, t2 < 0.34 ? g.minF : t2 < 0.67 ? mid : g.maxF); }
      r.notes.push(`Pogʻonali perimetr: janubda ${g.minF}, oʻrtada ${mid}, shimolda ${g.maxF} qavat — hovliga quyosh janubdan`);
      return r;
    }
    case 'taroq': {
      const tq = taroqGen(A, g, floorH);
      if (!tq.length) return { sections: [], capFloors: null, notes: ['Taroq sigʻmadi — kvartal tor (umurtqa 15 m + qanot ≥ 20 m kerak)'] };
      notes.push(`Taroq: chet boʻylab umurtqa (${g.maxF} q.) va sharq–gʻarb qanotlari (${Math.max(g.minF, g.maxF - 2)} q.), qanotlar orasi ${Math.round(g.depth + sepH(g, Math.max(g.minF, g.maxF - 2) * floorH))} m`);
      return { sections: tq, capFloors: null, notes };
    }
    case 'ochiq': case 'uklaster': case 'siniq': {
      // 11.12 (egasi «ok»): jahon usullari — ochiq kvartal, «U» klaster (7-izoh bilan H), siniq lamel (doim 2·H)
      const o = { D: g.depth, minF: g.minF, maxF: g.maxF, floorH, k: g.norms === 'UA' ? kH(g) : t === 'siniq' ? 2 : 2 * rk(g), seed: g.variant ?? 0, sb: g.setback, ...(g.norms === 'UA' ? { ua: true } : {}) };
      const ss = (t === 'ochiq' ? ochiqGen : t === 'uklaster' ? klasterGen : siniqGen)(A, o);
      if (!ss.length) return { sections: [], capFloors: null, notes: [`${TYPO_NAME[t]} sigʻmadi — kvartal bu chuqurlik uchun tor`] };
      notes.push(t === 'ochiq' ? 'Ochiq kvartal: chet boʻylab alohida binolar, orasi toretslar masofasi, balandliklar har xil; boʻsh joylar seksiya bilan toʻldirildi'
        : t === 'uklaster' ? 'Klaster: shimoli yopiq «U» guruhlar, hovli janubga ochiq; boʻsh joylar seksiya bilan toʻldirildi'
        : g.norms === 'UA' ? `Siniq lamel: sharq–gʻarb zigzag qatorlari (±16°), orasi ${Math.round(sepH(g, g.maxF * floorH))} m (ДБН Б.2.2-12:2019, 6.1.18 va insolyatsiya)`
        : 'Siniq lamel: sharq–gʻarb zigzag qatorlari (±16°), orasi toʻliq 2·H (79-band 2-jadval) — yarim masofada qatorlar bir-birini soyalaydi');
      return { sections: ss.map(x => ({ ring: x.ring, floors: x.floors, kind: 'oddiy' as SecKind, nonRes: g.nonRes })), capFloors: null, notes };
    }
    case 'blok_minora': {
      const r = generateBase(block, { ...g, typology: 'perimetr' }, floorH);
      // shimoliy burchak(lar) — minora (janubiy hovliga soya tushmasin)
      const cn = r.sections.map((s, i) => ({ s, i, x: s.ring.reduce((a, p) => a + p[0], 0) / s.ring.length, y: s.ring.reduce((a, p) => a + p[1], 0) / s.ring.length })).filter(x => x.s.kind === 'burchak').sort((a, b) => b.y - a.y).slice(0, 2);
      // 18.11 (T0): variant — ikkala shimoliy burchak yoki bittasi (gʻarbiy / sharqiy); janubga minora qoʻyilmaydi (hovliga soya)
      const corners = PV.cs && cn.length === 2 ? [[...cn].sort((a, b) => a.x - b.x)[PV.cs === 1 ? 0 : 1]] : cn;
      corners.forEach(c => { c.s.floors = tf; c.s.kind = 'minora'; });
      if (corners.length) r.notes.push(`${corners.length} ta shimoliy burchak — ${tf} qavatli minora (hovliga soya tushirmasligi uchun shimolda)`);
      return r;
    }
    case 'ofis_plita': {
      // ofis plitalari (31.10, egasi: qiya parselda qirrani takrorlagan qiyshiq va bir-biriga kirgan boʻlaklar): endi faqat toʻgʻri toʻrtburchak plitalar —
      // eng uzun qirra yoʻnalishida qatorlar, har plita parsel chekinishi ichiga toʻliq sigʻadi; korpus 18 m, uzunligi ≤ 60 m, plitalar orasi ≥ 12 m (yongʻin uzilishi — andoza),
      // qatorlar orasi ≥ 0,8·H, kamida 15 m (yoritish — taxmin); barcha qavatlar noturar
      const H = g.maxF * floorH + dgOf(g, floorH), gap = Math.max(15, 0.8 * H);
      const sl = slabRows(A, 18, gap, Math.max(36, Math.min(60, g.secLen * 2)), 12);
      if (!sl.length) return { sections: [], capFloors: null, notes: ['Ofis plitasi sigʻmadi — chekinish yoki qavatni kamaytiring'] };
      notes.push(`Ofis plitalari: ${sl.length} ta, korpus 18 m, ${g.maxF} qavat, hammasi noturar; qatorlar orasi ${Math.round(gap)} m (≥ 0,8·H — taxmin), plitalar orasi ≥ 12 m`);
      return { sections: sl.map(ring => ({ ring, floors: g.maxF, kind: 'oddiy' as SecKind, nonRes: g.maxF, use: 'ofis' })), capFloors: null, notes };
    }
    case 'ofis_minora': {
      // stilobat (2 qavat, chekinish ichida) + minoralar toʻri; stilobat ustidagi ofis minoralari
      const H = tf * floorH + dgOf(g, floorH), gap = Math.max(30, 0.7 * H), sq = points(A, 28, gap);
      const sections: GenSection[] = [{ ring: A, floors: 2, kind: 'stilobat', nonRes: 2, use: 'savdo' }, ...sq.map(ring => ({ ring, floors: tf - 2, kind: 'minora' as SecKind, nonRes: tf - 2, z0: 2, use: 'ofis' }))];
      notes.push(`Ofis minoralari: 2 qavatli stilobat (savdo) + ${sq.length} minora × ${tf} qavat; minoralar orasi ${Math.round(gap)} m`);
      return { sections, capFloors: null, notes };
    }
    case 'savdo_blok': {
      // savdo markazi: bitta katta blok (≤ 120 × 80 m) uzun tomon boʻylab, 2 qavat; qolgan hovli — yer usti parkovka
      const ang = longestAngle(A), c = Math.cos(ang), s = Math.sin(ang), rot = (p: XY): XY => [p[0] * c + p[1] * s, -p[0] * s + p[1] * c], un = (p: XY): XY => [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of A.map(rot)) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      const W = Math.min(120, (x1 - x0) * 0.8), D = Math.min(80, (y1 - y0) * 0.75), cx = (x0 + x1) / 2, cy = y0 + (y1 - y0) * 0.62;   // orqasi parkovkaga, oldi koʻchaga
      let ring = ([[cx - W / 2, cy - D / 2], [cx + W / 2, cy - D / 2], [cx + W / 2, cy + D / 2], [cx - W / 2, cy + D / 2]] as XY[]).map(un);
      for (let k = 0; k < 6 && !ring.every(p => inside(p, A)); k++) ring = shrink(ring, 0.9);
      if (!ring.every(p => inside(p, A))) {   // uchburchak / botiq kvartal: chekinish ichidagi eng katta toʻrtburchak
        const fr = freeRect([A], [], 0);
        if (fr && fr.w >= 12 && fr.h >= 12) {
          const w = Math.min(120, fr.w * 0.96), h = Math.min(80, fr.h * 0.96), u: XY = [Math.cos(fr.ang), Math.sin(fr.ang)], v: XY = [-u[1], u[0]];
          ring = ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as XY[]).map(q => [fr.c[0] + u[0] * q[0] + v[0] * q[1], fr.c[1] + u[1] * q[0] + v[1] * q[1]] as XY);
        }
      }
      if (!ring.every(p => inside(p, A))) return { sections: [], capFloors: null, notes: ['Savdo bloki sigʻmadi — chekinishni kamaytiring'] };
      const sw = Math.hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]), sd = Math.hypot(ring[2][0] - ring[1][0], ring[2][1] - ring[1][1]);
      notes.push(`Savdo markazi ${Math.round(sw)} × ${Math.round(sd)} m, ${Math.min(3, Math.max(1, g.maxF))} qavat; hovli — yer usti parkovka (413-band, 25 m²/joy)`);
      return { sections: [{ ring, floors: Math.min(3, Math.max(1, g.maxF)), kind: 'savdo', nonRes: Math.min(3, Math.max(1, g.maxF)), use: 'savdo' }], capFloors: null, notes };
    }
    case 'ombor': {
      // 02.11: ishlab chiqarish zonalari (logistika, sanoat, kommunal, transport) — bir qavatli katta oraliqli bino (≤ 180 × 72 m),
      // uzun tomonga parallel; qolgan qism — yuk mashinalari hovlisi va manevr. Oʻlchamlar amaliyotdan — TAXMIN (7 tur boʻyicha andozalar keyin)
      const R = bestRect(A, 180, 72);
      if (!R) return { sections: [], capFloors: null, notes: ['Ombor binosi sigʻmadi — chekinishni kamaytiring'] };
      notes.push(`Ombor bloki ${Math.round(R.w)} × ${Math.round(R.h)} m, 1 qavat (katta oraliq); qolgan hovli — yuk mashinalari maydoni (TAXMIN)`);
      return { sections: [{ ring: R.ring, floors: 1, kind: 'savdo', nonRes: 1, hall: 9 }], capFloors: null, notes };   // zal 9 m — ANDOZA
    }
    case 'ofis_hovli': {
      // hovlili ofis bloki: perimetral, korpus 18 m (ikki tomonlama yoritish — andoza), 5–9 qavat, hammasi noturar; hovli — ichki skver
      const fl = Math.max(4, Math.min(9, g.maxF)), r = generateBase(block, { ...g, typology: 'perimetr', depth: 18, maxF: fl, minF: Math.min(g.minF, fl), passages: true }, floorH);
      r.sections = r.sections.map(x => ({ ...x, floors: Math.min(x.floors, fl), nonRes: Math.min(x.floors, fl), use: 'ofis' }));
      r.notes.push(`Hovlili ofis: korpus 18 m, ${fl} qavat (andoza: derazadan ish joyigacha ≤ 9 m), hovliga 6 m oʻtishlar`);
      return r;
    }
    case 'meh_plita': case 'meh_minora': case 'savdo_minora': {
      // stilobat (lobbi / savdo, 2–3 qavat) koʻcha tomonda + ustida korpus yoki minora
      const R = bestRect(A, t === 'savdo_minora' ? 100 : 70, t === 'savdo_minora' ? 60 : 40);
      if (!R) return { sections: [], capFloors: null, notes: ['Stilobat sigʻmadi — chekinishni kamaytiring'] };
      const pod = t === 'savdo_minora' ? Math.min(3, Math.max(1, g.maxF)) : 2;
      const podRing = R.ring, sections: GenSection[] = [{ ring: podRing, floors: pod, kind: 'stilobat', nonRes: pod, use: t === 'savdo_minora' ? 'savdo' : 'mehmonxona' }];
      if (t === 'meh_plita') {
        // mehmonxona korpusi: ikki tomonlama yoʻlak — 2 × 6 m xona + 2 m yoʻlak ≈ 14–16 m (andoza); stilobat uzun tomoni boʻylab
        const Lk = Math.min(R.w, 72), Dk = 15, fl = Math.max(4, Math.min(16, g.maxF));
        const ring = rectAt(R, Lk, Dk, 0, (R.h - Dk) / 2);
        sections.push({ ring, floors: fl - pod, kind: 'oddiy', nonRes: fl - pod, z0: pod, use: 'mehmonxona' });
        notes.push(`Mehmonxona: lobbi-stilobat ${Math.round(R.w)} × ${Math.round(R.h)} m (${pod} qavat) + korpus ${Math.round(Lk)} × ${Dk} m, jami ${fl} qavat (ikki tomonlama yoʻlak — andoza); ShNQ 2.08.02-23, 196–198-band: qavatda holl va yordamchi xonalar, restoran sigʻimi ≥ mehmonxona sigʻimi`);
      } else {
        const tw = Math.min(28, R.w * 0.6, R.h * 0.8), fl = Math.max(pod + 6, tf);
        const ring = rectAt(R, tw, tw, (R.w - tw) / 2 - 4, (R.h - tw) / 2);
        sections.push({ ring, floors: fl - pod, kind: 'minora', nonRes: fl - pod, z0: pod, use: t === 'meh_minora' ? 'mehmonxona' : 'ofis' });
        notes.push(t === 'meh_minora' ? `Mehmonxona minorasi ${Math.round(tw)} × ${Math.round(tw)} m, ${fl} qavat, stilobat ${pod} qavat (lobbi, restoran)` : `Savdo markazi ${Math.round(R.w)} × ${Math.round(R.h)} m (${pod} qavat) + ofis minorasi ${Math.round(tw)} × ${Math.round(tw)} m, ${fl} qavat`);
      }
      return { sections, capFloors: null, notes };
    }
    case 'savdo_qator': {
      // koʻcha boʻyi savdo qatori: chuqurlik 15 m, 1–2 qavat, har ~60 m da oʻtish (piyoda) — hovli: xizmat va parkovka
      const fl = Math.min(2, Math.max(1, g.maxF)), r = edgeFill(A, { ...g, depth: 15, secLen: 30, passages: true, maxF: fl }, notes);
      r.sections = r.sections.map(x => ({ ...x, floors: fl, nonRes: fl, use: 'savdo', kind: x.kind === 'arka' ? x.kind : 'savdo' as SecKind }));
      notes.push(`Savdo qatori: chuqurlik 15 m, ${fl} qavat, koʻcha boʻylab; ichkari — xizmat hovlisi va parkovka`);
      return r;
    }
    case 'blok_villa': {
      const r = generateBase(block, { ...g, typology: 'perimetr' }, floorH);
      const court = inset(A, g.depth + 20);
      if (court) {
        const v = points(court, 18, Math.max(18, 0.6 * 5 * floorH), r.sections.map(s => s.ring));
        r.sections.push(...v.map(ring => ({ ring, floors: Math.min(5, g.maxF), kind: 'villa' as SecKind, nonRes: 0 })));
        if (v.length) r.notes.push(`Hovli ichida ${v.length} ta villa (≤ 5 qavat)`);
      }
      return r;
    }
    default: {
      const r = generateBase(block, { ...g, typology: t === 'qatorlar' ? 'qatorlar' : 'perimetr' }, floorH);
      if (t === 'perimetr' && PV.fill) fillCourt(A, r, g, floorH);
      return r;
    }
  }
}

/**
 * 09.12 (egasi: «qavat past va masofa yetsa ham hovli boʻsh qoladi — joy boʻlsa maksimal joylash kerak»): perimetr hovlisiga ichki
 * qatorlar. Qatorlar sharq–gʻarb yoʻnalishida (yoki shu yoʻnalishga eng yaqin kvartal qirrasi boʻylab, ≤ 30°) — derazalar janub/shimolga
 * (SanQvaN 0102-25, 3 va 15-bandlar). Masofalar mavjud generator qoidasi bilan (norms/sets facingMaxH): uzun fasadlar orasi ≥ k2·H,
 * uzun fasad ↔ torets ≥ 0,3·k2·H va ≥ 6 m (ShNQ 2.07.01-23, 79-band 2-jadval, izoh 8), H — ikki binoning balandrogʻi. Perimetr
 * qavatlari oʻzgarmaydi; ichki qator qavati minF…maxF dan qoʻshimcha GFA eng koʻp boʻlgani. Qator janubdan shimolga (variantda — teskari)
 * zich joylanadi; qisqa (< 24 m) boʻlak qoʻyilmaydi
 */
/** 19.12 (egasi: «proyezdga joy yetmasa — seksiyani qisqartirib oraliqni ochish kerak»): ichki qatorning bir uchida yongʻin yoʻlagi oʻtadigan oraliq, m — 4,2 m yoʻlak + ikki yonida 2,4 m (667-band eni; yon boʻshliq — ANDOZA) */
const FIRE_SIDE = 9, FIRE_WALK = 10.2;   // FIRE_WALK — oraliq bir tomoni fasadga xizmat qilsa: 5 m (675-band) + 4,2 m + 1 m
function fillCourt(A: XY[], r: GenResult, g: GenParams, floorH: number): void {
  const D = g.depth, k2 = kH(g), live = r.sections.filter(x => x.kind !== 'arka' && x.kind !== 'stilobat');
  if (live.length < 3 || g.maxF < 2) return;
  // talab qilinadigan masofa (H boʻyicha, yaxlitlangan keshda): facingMaxH(d) ≥ H boʻladigan eng kichik d
  const memo = new Map<string, number>(), dReq = (H: number, long: boolean) => { const k = `${Math.round(H * 10)}${long ? 'L' : 'T'}`; let d = memo.get(k); if (d == null) { d = Infinity; for (let x = 6; x < 400; x += 0.5) if (facingMaxH(g.norms, x, long, k2) >= H) { d = x; break; } memo.set(k, d); } return d; };
  // qatorlar yoʻnalishi: sharq–gʻarbga ≤ 30° yaqin eng uzun qirra (boʻlmasa — aniq sharq–gʻarb)
  let th = 0, bl = 0;
  for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], L = len(sub(b, a)); let d = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; d = ((d % 180) + 270) % 180 - 90; if (Math.abs(d) <= 30 && L > bl) { bl = L; th = d; } }
  const ang = th * Math.PI / 180, c = Math.cos(ang), sn = Math.sin(ang);
  const to = (p: XY): XY => [p[0] * c + p[1] * sn, -p[0] * sn + p[1] * c], back = (p: XY): XY => [p[0] * c - p[1] * sn, p[0] * sn + p[1] * c];
  const AR = A.map(to); let y0 = Infinity, y1 = -Infinity;
  for (const p of AR) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const box = (ring: XY[]) => { const q = ring.map(to); return { x0: Math.min(...q.map(p => p[0])), x1: Math.max(...q.map(p => p[0])), y0: Math.min(...q.map(p => p[1])), y1: Math.max(...q.map(p => p[1])) }; };
  const obs0 = live.map(x => ({ ...box(x.ring), H: (x.floors + (x.z0 ?? 0)) * floorH }));
  type Iv = [number, number];
  /** gorizontal chiziq kvartal ichida qolgan oraliqlari */
  const scan = (y: number): Iv[] => { const xs: number[] = []; for (let i = 0; i < AR.length; i++) { const a = AR[i], b = AR[(i + 1) % AR.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); } xs.sort((p, q) => p - q); const o: Iv[] = []; for (let i = 0; i + 1 < xs.length; i += 2) o.push([xs[i], xs[i + 1]]); return o; };
  const meet = (A1: Iv[], B1: Iv[]): Iv[] => { const o: Iv[] = []; for (const a of A1) for (const b of B1) { const l = Math.max(a[0], b[0]), r = Math.min(a[1], b[1]); if (r > l) o.push([l, r]); } return o; };
  const cut = (A1: Iv[], f: Iv): Iv[] => A1.flatMap(([l, r]): Iv[] => f[1] <= l || f[0] >= r ? [[l, r]] : [...(f[0] > l ? [[l, f[0]] as Iv] : []), ...(f[1] < r ? [[f[1], r] as Iv] : [])]);
  const minRun = Math.max(24, 0.8 * g.secLen);
  const plan = (f: number) => {
    const Hr = f * floorH, obs = [...obs0], rowsOut: [number, number, number][] = [];
    const ys: number[] = []; for (let y = y0 + 0.01; y <= y1 - D - 0.01; y += 1) ys.push(y); if (PV.mir) ys.reverse();
    for (const y of ys) {
      let free = meet(meet(scan(y), scan(y + D)), scan(y + D / 2));
      for (const o of obs) {
        if (!free.length) break;
        const H = Math.max(o.H, Hr), gy = Math.max(o.y0 - (y + D), y - o.y1), dE = Math.max(6, dReq(H, false));
        if (gy < dReq(H, true)) free = cut(free, [o.x0 + 0.5, o.x1 - 0.5]);   // uzun fasadlar bir-biriga qaraydi — ustma-ust (x boʻyicha) boʻlmasin
        if (gy < dE) { const ex = Math.sqrt(dE * dE - Math.max(0, gy) ** 2); free = cut(free, [o.x0 - ex, o.x1 + ex]); }   // torets oraligʻi
        if (g.passages && gy < FIRE_WALK) free = cut(free, [o.x0 - FIRE_WALK, o.x1]);   // qatorning oʻng uchi — yongʻin yoʻlagi oʻtadigan yoʻlak
      }
      for (const [l, r] of free) if (r - l >= minRun) { rowsOut.push([l, r, y]); obs.push({ x0: l, x1: r, y0: y, y1: y + D, H: Hr }); }
    }
    return { rowsOut, gfa: rowsOut.reduce((a, q) => a + (q[1] - q[0]) * D * f, 0) };
  };
  let best: { f: number; rowsOut: [number, number, number][]; gfa: number } | null = null;
  for (let f = g.maxF; f >= Math.max(1, g.minF); f--) { const p = plan(f); if (p.gfa > (best?.gfa ?? 0) + 1) best = { f, ...p }; }
  if (!best) return;
  let n = 0;
  for (const [xa, xb, y] of best.rowsOut) for (const [ta, tb] of spans(xa, xb, g.secLen, !!g.exact, g.maxLen)) {
    if (tb - ta < 9) continue;
    const ring = ([[ta, y], [tb, y], [tb, y + D], [ta, y + D]] as XY[]).map(back);
    r.sections.push({ ring, floors: best.f, kind: 'oddiy', nonRes: 0 }); n++;
  }
  if (n && g.norms === 'UA') r.notes.push(`Hovli ichida ${best.rowsOut.length} ta qator (${n} seksiya, ${best.f} qavat): uzun fasadlar orasi kamida ${Math.round(sepH(g, best.f * floorH))} m (ДБН Б.2.2-12:2019, 6.1.18)`);
  else if (n) r.notes.push(`Hovli ichida ${best.rowsOut.length} ta qator (${n} seksiya, ${best.f} qavat): uzun fasadlar orasi ≥ ${String(k2).replace('.', ',')}·H, toretsgacha ≥ ${String(0.3 * k2).replace('.', ',')}·H (79-band 2-jadval)`);
}

/** UMN boʻyicha avtomatik tipologiya (Planimetric dagi kabi chegaralar: 0,6 / 1,3 / 3,5) */
export function autoTypology(far: number): Typology { return far < 0.6 ? 'yakka' : far < 1.3 ? 'villa' : far < 3.5 ? 'perimetr' : 'blok_minora'; }

const gfaOf = (r: GenResult) => r.sections.reduce((s, x) => s + aOf(x.ring) * x.floors, 0);

/** Toʻgʻri toʻrtburchak, tomonlari ≥ w — yupqa qism boʻlmaydi (ochish shart emas, tez yoʻl) */
function okRect(r: XY[], w: number): boolean {
  if (r.length !== 4) return false;
  for (let i = 0; i < 4; i++) { const a = r[i], b = r[(i + 1) % 4], c = r[(i + 2) % 4], u = sub(b, a), v = sub(c, b), lu = len(u), lv = len(v); if (lu < w || lv < w || Math.abs(u[0] * v[0] + u[1] * v[1]) > 0.035 * lu * lv) return false; }
  return true;
}
/** Asosiy kirish: tipologiya, maqsadli UMN, stilobat va parkovka */
/** 12.11: variant raqamidan takrorlanuvchi oʻzgarish — kvartal halqasi boshqa uchidan, seksiya uzunligi ±20 % (aniq oʻlcham rejimida — oʻzgarmaydi) */
export function varyGen(block: XY[], g: GenParams): { block: XY[]; g: GenParams } {
  const v = Math.max(0, Math.round(g.variant ?? 0)); if (!v || block.length < 3) return { block, g };
  let st = (v * 0x9e3779b9) >>> 0; const rnd = () => { st = (st + 0x6d2b79f5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = block.length, k = (Math.floor(rnd() * n) + v) % n;
  const rot = <T>(r: T[] | undefined, kk: number): T[] | undefined => r && r.length ? [...r.slice(kk % r.length), ...r.slice(0, kk % r.length)] : r;
  // 18.11 (T0): uzunlik koeffitsiyenti tasodifiy emas, aylanma roʻyxatdan — qoʻshni variantlar bir-biridan sezilarli farq qiladi;
  // seysmik chegara (maxLen) uzunlikni kesib qoʻysa, qisqa tomonga (×0,7…0,9) oʻtiladi
  const KL = [1.2, 0.8, 1.35, 0.7, 1.1, 0.9, 1.25, 0.75], lim = g.maxLen ?? Infinity, kl0 = KL[(v - 1) % KL.length];
  const kl = g.secLen * kl0 > lim && g.secLen >= lim * 0.95 ? [0.75, 0.85, 0.7, 0.9][(v - 1) % 4] : kl0;
  const sl0 = g.secLen * kl * (0.97 + 0.06 * rnd()), secLen = g.exact ? g.secLen : Math.max(18, Math.min(lim, Math.round(sl0 / 3.3) * 3.3));
  const m = g.setbackRing?.length ?? 0, u = g.ugRing?.length ?? 0;
  return { block: rot(block, k)!, g: { ...g, secLen, ...(m ? { setbackRing: rot(g.setbackRing, Math.round(k * m / n)) } : {}), ...(u ? { ugRing: rot(g.ugRing, Math.round(k * u / n)) } : {}) } };
}

/** 18.11 (T0): variant raqamidan joylashuv tutqichlari (PV); 0 — asosiy (markazda, shaxmatsiz, ikkala burchak) */
export function pvOf(v0: number): typeof PV {
  const v = Math.max(0, Math.round(v0)); if (!v) return PV0();
  const O = [0, 1, 0.5], k = v - 1;
  // 09.12: joylashuv (eo) har bosishda almashadi, balandlik sxemasi (sc, 5 xil) u bilan birga emas — siljigan sikl (4 × 5 = 20 ta juftlik),
  // har 4 tadan keyin qoldiq qirraning boshqa uchida (mir) — 40 ta turlicha birikma; qatorlar yoʻnalishi (ra) — 4 xil
  return { ox: O[v % 3], oy: O[Math.floor(v / 3) % 3], stg: Math.floor(v / 2) % 2 === 1, cs: v % 3, eo: k % 4, mir: Math.floor(k / 4) % 2 === 1, sc: (k * 3 + 1) % 5, ra: k % 4, fill: k % 3 !== 2 };
}

/**
 * 12.11 / 09.12: variant balandlik sxemasi (faqat qavatni pasaytiradi — oraliq va insolyatsiya cheklovlari buzilmaydi), PV.sc:
 * 1 — janubga pasayish (hovliga quyosh), 2 — dominanta bir uchida, qolgani pasayib boradi, 3 — ritm (har ikkinchi seksiya 3 qavat past),
 * 4 — markaz baland, chetlari past. 0 — generatorning oʻz taqsimoti. UMN maqsadi berilganda sxemadan keyingi natija tanlanadi. AMALIYOT
 */
function varyScheme(r: GenResult, g: GenParams, _t: Typology, far: number): void {
  const v = Math.max(0, Math.round(g.variant ?? 0)), sch = PV.sc; if (!v || !sch || far > 0) return;
  const live = r.sections.filter(s => ['oddiy', 'burchak', 'qator', 'minora'].includes(s.kind));
  if (live.length < 2) return;
  const cy = (s: GenSection) => s.ring.reduce((a, p) => a + p[1], 0) / s.ring.length, cx = (q: GenSection) => q.ring.reduce((a, p) => a + p[0], 0) / q.ring.length;
  const ys = live.map(cy), xs = live.map(cx), y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const lo = Math.max(1, g.minF), lower = (s: GenSection, k: number) => { s.floors = Math.max(lo, Math.min(s.floors, Math.round(lo + (s.floors - lo) * (0.45 + 0.55 * k)))); };
  if (sch === 1 && y1 - y0 > g.depth) { for (const s of live) lower(s, (cy(s) - y0) / (y1 - y0)); r.notes.push(`Variant ${v}: qavatlar janubga pasayadi`); return; }
  if (sch === 1 || sch === 2) {
    // dominanta uzun oʻqning bir uchida (qaysi uchi — variantga qarab), qolgani pasayib boradi
    const ns = y1 - y0 >= x1 - x0, flip = PV.mir !== (PV.eo % 2 === 1), pr = (q: GenSection) => (ns ? cy(q) : cx(q)) * (flip ? -1 : 1);
    const ps = live.map(pr), p0 = Math.min(...ps), p1 = Math.max(...ps);
    for (const s of live) lower(s, p1 - p0 > 1 ? (pr(s) - p0) / (p1 - p0) : 1);
    r.notes.push(`Variant ${v}: dominanta bir uchida, qavatlar pasayib boradi`); return;
  }
  if (sch === 3) { live.sort((a, b) => cy(a) - cy(b) || a.ring[0][0] - b.ring[0][0]).forEach((s, i) => { if (i % 2) s.floors = Math.max(lo, s.floors - 3); }); r.notes.push(`Variant ${v}: balandlik ritmi (har ikkinchi seksiya 3 qavat past)`); return; }
  // 4: markaz baland — kvartal markazidan uzoqlashgan sari pasayadi
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, R = Math.max(1, ...live.map(s => Math.hypot(cx(s) - mx, cy(s) - my)));
  for (const s of live) lower(s, 1 - Math.hypot(cx(s) - mx, cy(s) - my) / R);
  r.notes.push(`Variant ${v}: markaz baland, chetlari past`);
}

export function generate(block0: XY[], g0: GenParams, floorH = FLOOR_H, opts: GenOpts = {}): GenResult {
  if (g0.norms === 'UA') return withPN('UA', () => generateUA(block0, g0, floorH, opts));
  return generateOne(block0, g0, floorH, opts);
}
/** quyosh tekshiruvidan oʻtmagan seksiyalar (UA) — natijalarni solishtirish uchun, saqlanmaydi */
const UA_BAD = new WeakMap<GenResult, number>();
const UA_SUN = [0, 0.6, 0.9, 1.2] as const;
/**
 * 19.12.2026 (egasi: «binolar DBN boʻyicha joylashsin»): DBN 6.1.18 eng kichik masofa (15 / 20 m) bilan birga insolyatsiyani ham talab qiladi
 * (6.1.25, 14.9.2). Kyiv kengligida baland qatorlar 20 m da soyada qoladi — shuning uchun masofa bosqichma-bosqich kengaytiriladi (0 … 1,2·H) va
 * quyoshdan oʻtgan variantlardan qurilish maydoni eng kattasi olinadi; birortasi oʻtmasa — oʻtmagan seksiyasi eng kami.
 */
function generateUA(block: XY[], g: GenParams, floorH: number, opts: GenOpts): GenResult {
  const low = ['yakka', 'taunhaus', 'juft', 'hovli', 'klaster', 'ombor'].includes(g.typology), res = !opts.use || useDef(opts.use).res > 0;
  let best: GenResult | null = null, bb = Infinity, ba = -1;
  for (const k of g.sunK !== undefined ? [g.sunK] : low || !res || g.insol === false ? [0] : UA_SUN) {
    const r = generateOne(block, { ...g, sunK: k }, floorH, opts), bad = UA_BAD.get(r) ?? 0, a = gfaOf(r), empty = a <= 0 ? 1e6 : 0;
    if (bad + empty < bb || (bad + empty === bb && a > ba + 1)) { best = r; bb = bad + empty; ba = a; }
  }
  const r = best!, bad = UA_BAD.get(r) ?? 0;
  if (bad) r.notes.push(`${bad} ta seksiyada quyosh ${UA_INSOL_TXT} taʼminlanmadi — loyiha bosqichida insolyatsiya hisobi kerak (ДБН Б.2.2-12:2019, 14.9.2)`);
  r.notes = [...new Set(r.notes.map(uaNote).filter(Boolean))];
  return r;
}
/** UA loyihasida umumiy generator izohlaridagi Oʻzbekiston hujjatlariga havolalar koʻrsatilmaydi (geometriyasi andoza boʻlib qoladi) */
const uaNote = (n: string): string => { const UZD = /ShNQ|SanQvaN|QMQ|VMQ|79-band|-izoh/; if (!UZD.test(n)) return n; const q = n.replace(/\s*\([^()]*(?:ShNQ|SanQvaN|QMQ|VMQ|79-band|-izoh)[^()]*\)/g, ''); return UZD.test(q) ? q.split(/(?<=[.;]) /).filter(x => !UZD.test(x)).join(' ') : q; };
/** Insolyatsiya soati: ДСП 173-96 ning 13.01.2026 gacha boʻlgan tahriri — 2,5 soat; DBN 14.9.2 qiymatni shu hujjatga havola qiladi (amaldagi tahrirda raqam yoʻq — TEKSHIRILMAGAN) */
const UA_INSOL_H = 2.5, UA_INSOL_TXT = '2,5 soat (22 mart)';

function generateOne(block0: XY[], g0: GenParams, floorH: number, opts: GenOpts): GenResult {
  const { block, g } = varyGen(block0, g0);
  PV = pvOf(g0.variant ?? 0);
  farLo = Infinity; farHi = 0;
  XS = { full: 0, short: 0, gap: 0, stretch: 0 };
  const site = aOf(clean(block));
  const far = g.far ?? 0;
  const t: Typology = g.typology === 'avto' ? autoTypology(far || 2) : g.typology;
  let r: GenResult;
  if (far > 0 && !['yakka', 'taunhaus', 'juft', 'hovli', 'klaster'].includes(t)) {
    // maxF ni minF…maxF oraligʻida tanlash: UMN maqsadga eng yaqin (oshmasdan afzal)
    let best: GenResult | null = null, bd = Infinity, bx = { ...XS };
    farLo = Infinity; farHi = 0;
    for (let f = Math.max(1, g.minF); f <= Math.max(g.minF, g.maxF); f++) {
      // 18.11 (T0): variant sxemasi (qavat pasayishi, U-shakl, ritm) har qavat sinovida qoʻllanadi — UMN maqsadi sxemadan keyingi natija boʻyicha tanlanadi
      const gg = { ...g, maxF: f, towerF: Math.max(f, Math.min(g.towerF ?? 16, f + 6)) }, rr = typoCore(block, t, gg, floorH); varyScheme(rr, gg, t, 0); const v = gfaOf(rr) / site;
      farLo = Math.min(farLo, v); farHi = Math.max(farHi, v);   // 11.11 (L3): erishiladigan oraliq (qavat minF…maxF)
      const d = Math.abs(v - far) + (v > far ? 0.15 : 0);
      if (d < bd) { bd = d; best = rr; bx = { ...XS }; }
    }
    r = best ?? typoCore(block, t, g, floorH); if (best) XS = bx;
  } else if (t === 'ombor' && opts.use === 'logistika') {
    // 02.11: logistika — tur boʻyicha bino + apron + doklar + tirkamalar (+ temir yoʻl shoxobchasi); sigʻmasa — oddiy ombor bloki
    const o0 = g.setbackRing ?? inset(clean(block), g.setback), lo = o0 ? logiLayout(clean(o0, 6), opts.logi, opts.rails) : null;
    r = lo ? { sections: lo.sections.map(x => ({ ring: x.ring, floors: 1, kind: 'savdo' as SecKind, nonRes: 1, hall: lo.hall, ...(x.docks.length ? { docks: x.docks } : {}) })), capFloors: null, notes: lo.notes,
      parking: { kind: 'yer_usti', ring: clean(o0!, 6), levels: 1, spaces: lo.trailers.length, stalls: lo.trailers, aisles: lo.apron, truck: true, ...(lo.spur ? { spur: lo.spur } : {}) } } : typoCore(block, t, g, floorH);
  } else r = typoCore(block, t, g, floorH);
  r.typology = t;
  if (t === 'yakka' || t === 'taunhaus' || t === 'juft' || t === 'hovli' || t === 'klaster') {
    // past qavatli uylar: uchastkalar oʻz qoidasida (lowrise) — seksiya tuzatishlari (qirqish, tor boʻlak, avtoturargoh) qoʻllanmaydi;
    // mavjud binolar (toʻsiq) bilan kesishgan uchastkadagi uy olinmaydi
    const hit = (s: GenSection) => (opts.avoid ?? []).some(o => { try { return polygonClipping.intersection([[...(s.plot ?? s.ring), (s.plot ?? s.ring)[0]].map(p => [p[0], p[1]] as [number, number])], [[...o.ring, o.ring[0]].map(p => [p[0], p[1]] as [number, number])]).length > 0; } catch { return false; } });
    const n0 = r.sections.length; r.sections = r.sections.filter(s => !hit(s));
    if (r.sections.length < n0) r.notes.push(`${n0 - r.sections.length} ta uy mavjud bino bilan kesishgani uchun qoʻyilmadi`);
    r.far = gfaOf(r) / site;
    return r;
  }
  // notekis parsel: oʻtkir uchlar tik qirqiladi, tor boʻlaklar olinadi; mavjud binolar — toʻsiq (ustiga qurilmaydi, masofa saqlanadi)
  if (t !== 'siniq') r.sections = squareSections(r.sections, g.depth, r.notes);   // 11.12: siniq lamel boʻlaklari ataylab qiya (bissektrisa tutashuvi)
  const uaUp = g.norms === 'UA' && ['perimetr', 'qatorlar', 'minora', 'blok_minora'].includes(t) ? Math.max(0, Math.round(g.stylobate ?? 0)) : 0;   // stilobat ustidagi bino balandroq
  if (opts.avoid?.length) r.sections = avoidObstacles(r.sections, opts.avoid, g.minF, floorH, r.notes, 6, kH(g), g.norms, { up: uaUp, dg: Math.max(0, (g.groundH ?? floorH) - floorH) });
  // yupqa qismlar (31.10, egasi: «yupqa qatlam ajralib chiqyapti»): eni 6 m dan tor uch va oyoqlar olinadi (morfologik ochish)
  { let fixed = 0, gone = 0; r.sections = r.sections.flatMap(s => { if (s.kind === 'stilobat' || s.kind === 'arka' || s.kind === 'savdo' || okRect(s.ring, 6)) return [s]; const a0 = aOf(s.ring), o = openRing(s.ring, 6); if (!o) { const d = despike(s.ring); return [d.length !== s.ring.length ? (fixed++, { ...s, ring: d }) : s]; } /* hisob xatosi — tikansiz asl shakl */ if (aOf(o) < 90) { gone++; return []; } if (a0 - aOf(o) > 1) { fixed++; return [{ ...s, ring: o }]; } return [s]; });
    if (fixed) r.notes.push(`${fixed} ta seksiyada eni 6 m dan tor uch yoki boʻlak olib tashlandi`); if (gone) r.notes.push(`${gone} ta juda tor seksiya olib tashlandi (eni < 6 m)`); }
  if (g.exact && XS.full + XS.short > 0) {
    const n = (v: number) => String(v).replace('.', ',');
    const a = n(g.secLen), b = n(g.depth), parts = [`Aniq oʻlcham: ${XS.full} seksiya ${a} × ${b} m`];
    if (XS.short) parts.push(`${XS.short} ta qisqa (qoldiq ≥ 9 m)`);
    if (XS.gap) parts.push(`${XS.gap} ta oraliq (qoldiq 3–9 m)`);
    if (XS.stretch) parts.push(`${XS.stretch} tasi < 3 m uzunroq`);
    r.notes.push(parts.join(' · '));
  }
  if (g.typology === 'avto') r.notes.unshift(`Avto: UMN ${String(far || 2).replace('.', ',')} → «${TYPO_NAME[t]}»`);
  // stilobat: chekinish ichidagi butun maydon, seksiyalar uning ustida
  if (!(far > 0 && !['yakka', 'taunhaus', 'juft', 'hovli', 'klaster'].includes(t))) varyScheme(r, g, t, far);   // UMN shoxobchasida sxema allaqachon qoʻllangan
  // 11.12: 7-izoh doim — insolyatsiya oʻtmasa (toʻsuvchini pasaytirib ham) toʻliq jadval masofasi (2·H) bilan qayta generatsiya
  // 11.12 (egasi «ok»): minoralar — toʻr oʻzgarmaydi (0,6·H ≥ 25 m), lekin insolyatsiya tekshiriladi: oʻtmasa janubdagi minora pasaytiriladi, boʻlmasa olinadi
  if (g.norms === 'UA') r.sections = dbnPairs(r.sections, g.minF, floorH, r.notes, uaUp);
  if (g.norms === 'UA' && g.insol !== false && (!opts.use || useDef(opts.use).res > 0) && ['minora', 'perimetr', 'qatorlar', 'blok_minora', 'pogona', 'taroq', 'ochiq', 'uklaster', 'siniq'].includes(t)) UA_BAD.set(r, insolFix(r, g, floorH, opts, t === 'minora'));
  if (insOn(g) && t === 'minora') insolFix(r, g, floorH, opts, true);
  if (insOn(g) && !g.recon && ['perimetr', 'qatorlar', 'blok_minora', 'pogona', 'taroq', 'ochiq', 'uklaster'].includes(t) && insolFix(r, g, floorH, opts) > 0) {
    const full = generate(block0, { ...g0, insol: false }, floorH, opts);
    full.notes.unshift('Yarim masofada (7-izoh) insolyatsiya taʼminlanmadi — toʻliq jadval masofasi (2·H) bilan joylandi');
    return full;
  }
  // 22.12: hajm va quyosh tekshirilgandan keyin choklar qanotga qarab koʻchiriladi (bino izi oʻzgarmaydi): burilish joyi — burchak seksiyasi
  if (g.norms !== 'UA' && (t === 'uklaster' || t === 'taroq')) r.sections = wingCut(r.sections, { secLen: g.secLen, maxLen: g.maxLen, proj: Math.min(CORNER_ARM, g.maxProj ?? CORNER_ARM), floorH }).map(({ corner, ...x }) => corner ? { ...x, kind: 'burchak' } : x);
  const st = Math.max(0, Math.round(g.stylobate ?? 0)), outer = (g.setbackRing ?? inset(clean(block), g.setback));
  const podiumOk = st > 0 && outer && ['perimetr', 'qatorlar', 'minora', 'blok_minora', 'ofis_plita'].includes(t);
  if (podiumOk) {
    r.sections = r.sections.map(s => ({ ...s, z0: st, nonRes: 0 }));
    r.sections.unshift({ ring: clean(outer!, 6), floors: st, kind: 'stilobat', nonRes: st, use: g.parking === 'stilobat' ? 'avtoturargoh' : 'savdo' });
  }
  // 05.12 (egasi): turar joy seksiyalarining 1-qavati — koʻchaga qaragan seksiyada koʻcha tomoni savdo, hovli tomoni yordamchi xonalar;
  // hovliga (yoki qoʻshni dahaga) qaragan seksiyada — turar joy (hovliga chiqadigan terassali xonadonlar). Koʻcha maʼlum boʻlmasa — oʻzgarmaydi
  if ((g.ground ?? 'kocha') === 'kocha' && opts.onStreet && (opts.use ?? 'turar') === 'turar') {
    let nS = 0, nC = 0;
    const cand = r.sections.filter(s => (s.use ?? 'turar') === 'turar' && s.nonRes > 0 && !s.z0 && ['oddiy', 'burchak', 'minora'].includes(s.kind)), hit = cand.map(s => opts.onStreet!(s));
    // birorta ham seksiya koʻchaga qaramasa (loyiha koʻchasi yoʻq, yoʻl uzoqda) — aniqlab boʻlmaydi, 1-qavat oʻzgarmaydi
    if (hit.some(Boolean)) cand.forEach((s, i) => { if (hit[i]) { s.ground = 'yarim'; nS++; } else { s.nonRes = 0; nC++; } });
    if (nS || nC) r.notes.push(`1-qavat: koʻchaga qaragan ${nS} seksiyada koʻcha tomoni — savdo va xizmat, hovli tomoni — yordamchi xonalar (kladovka, kolyaska, kir yuvish, mehmon zali); hovliga qaragan ${nC} seksiyada — turar joy (TALQIN)`);
  }
  // avtoturargoh
  const pk = g.parking ?? 'yoq';
  // 05.11: yer osti — kvartal chegarasidan (koʻcha UG_STREET, qoʻshni UG_SIDE; ANDOZA), yer usti chekinishiga bogʻlanmaydi
  const ugA = pk === 'yer_osti' ? (g.ugRing ?? inset(clean(block), g.ugStreet ?? UG_STREET)) : null;
  if (pk !== 'yoq' && (outer || ugA) && !r.parking?.truck) {
    r.parking = placeParking(clean((ugA ?? outer)!, 6), r, g, t, opts) ?? undefined;
    if (r.parking && pk === 'yer_osti') r.notes.push(`Yer osti avtoturargoh chegarasi kvartal chegarasidan: koʻcha tomondan ${String(g.ugStreet ?? UG_STREET).replace('.', ',')} m, qoʻshni tomondan ${String(g.ugSide ?? UG_SIDE).replace('.', ',')} m (ANDOZA). ShNQ 2.07.01-23, 209-band 8-jadval: yer osti tarmoqlaridan poydevorgacha (matnda «энг узоқ» — TALQIN: eng kichik ruxsat etilgan masofa) suv quvuri 5, oʻzi oqar kanalizatsiya 3, gaz 2–10, issiqlik 2 (5), kabellar 0,6, kanal va tonnel 2 m; 203-band: qizil chiziqdan telefon kanalizatsiyasi va kabellar birinchi; choʻkuvchan II tur gruntda (10-izoh) 5–15 m — tarmoqlar sxemasi bilan aniqlansin`);
  }
  // dok darvozalar ring qirrasi raqami bilan — toʻsiq bilan qirqilib shakli oʻzgargan binoda olib tashlanadi
  for (const s of r.sections) if (s.docks && s.ring.length !== 4) delete s.docks;
  archFloors(r.sections);
  if (!['ochiq', 'uklaster', 'siniq'].includes(t)) dropStrays(r.sections, Math.max(6, 0.6 * g.maxF * floorH), r.notes);   // 11.12: bular oʻz meʼyor tuzatishi bilan (gentypo2.fix)
  assignEnds(r.sections, opts.avoid ?? [], g.depth, floorH, g.groundH);
  r.far = (gfaOf(r)) / site;
  if (far > 0 && r.far < far - 0.15) r.notes.push(`UMN maqsadi ${String(far).replace('.', ',')} ga yetmadi (${r.far.toFixed(2).replace('.', ',')}): meʼyoriy oraliqlar bilan shuncha sigʻdi (chekinish H × 0,25, oraliq 2·H — qavat oshsa ular ham oshadi); qisqaroq seksiya, boshqa tipologiya yoki kattaroq daha`);
  // 11.11 (L3, egasi: NYC da 1,0 / 1,5 / 1,9 → hammasida 1,67): pastga yetmasa ham xabar — eng kam qavat chegarasi
  if (far > 0 && r.far > far + 0.15) r.notes.push(`UMN maqsadi ${String(far).replace('.', ',')} dan oshdi (${r.far.toFixed(2).replace('.', ',')}): eng kam qavat ${g.minF} — «Qavat, eng kam» ni pasaytiring yoki seksiyalarni kamaytiring`);
  if (far > 0 && Number.isFinite(farLo) && farHi > 0 && (r.far < far - 0.15 || r.far > far + 0.15)) r.notes.push(`Shu daha uchun erishiladigan UMN (taxminan): ${farLo.toFixed(2).replace('.', ',')}–${farHi.toFixed(2).replace('.', ',')} (qavat ${g.minF}–${Math.max(g.minF, g.maxF)})`);
  return r;
}

/** 29-jadval talabi shu kvartal binolaridan (xonadonlar — turar GFA × netto ulushi ÷ oʻrtacha xonadon) */
export function blockParkingNeed(sections: GenSection[], opts: GenOpts = {}, norms?: NormSet): Record<string, number> {
  let res = 0, ofis = 0, hotel = 0, clinic = 0; const trades: number[] = [], builtIn: number[] = [];
  for (const s of sections) {
    if (s.kind === 'stilobat' && s.use === 'avtoturargoh') continue;
    const a = aOf(s.ring), u = s.use ?? opts.use ?? 'turar', nr = Math.min(s.floors, s.nonRes);
    if (u === 'ofis' || u === 'mamuriy') ofis += a * s.floors;
    else if (u === 'mehmonxona') hotel += a * s.floors;
    else if (u === 'poliklinika') clinic += a * s.floors;
    else if (u === 'savdo') trades.push(a * s.floors * 0.7);
    else if (u === 'turar') { res += a * (s.floors - nr); const t = a * nr * (1 - BUILTIN_CORE) * groundShare(s.ground); if (t > 0) builtIn.push(t); }   // derive bilan bir xil (04.12)
    else if (u === 'aralash') { res += a * (s.floors - nr); if (nr > 0) trades.push(a * nr * SALES_SHARE); }
  }
  return (norms === 'UA' ? parkingNeedUA : parkingNeed)({ apartments: res * (opts.netToGross ?? 0.75) / (opts.aptNet ?? 65), tashkent: opts.tashkent, ofisGfa: ofis, tradeAreas: trades, builtIn, hotelGfa: hotel, clinicGfa: clinic });
}

/**
 * 10.12: yer osti avtoturargoh izini talabga qadar qisqartirish — dahaning eng uzun qirrasi boʻylab bir uchidan kesiladi (ikki uchi sinanadi),
 * kesim eni ikkiga boʻlib qidiriladi: sathdagi joylar ≥ perNeed boʻladigan eng tor iz. Natija — iz va uning tipik sath rejasi.
 */
export function fitUg(A: XY[], perNeed: number, mod: ParkModule, lv: number, po: Parameters<typeof ugPlan>[3]): { ring: XY[]; P: NonNullable<ReturnType<typeof ugPlan>> } | null {
  let bi = 0, bl = 0; for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > bl) { bl = l; bi = i; } }
  const a = A[bi], b = A[(bi + 1) % A.length], u: XY = [(b[0] - a[0]) / bl, (b[1] - a[1]) / bl], v: XY = [-u[1], u[0]];
  const ts = A.map(p => p[0] * u[0] + p[1] * u[1]), ss = A.map(p => p[0] * v[0] + p[1] * v[1]);
  const t0 = Math.min(...ts), t1 = Math.max(...ts), s0 = Math.min(...ss) - 1, s1 = Math.max(...ss) + 1, L = t1 - t0;
  const P2 = (t: number, s: number): [number, number] => [u[0] * t + v[0] * s, u[1] * t + v[1] * s];
  const cut = (lo: number, hi: number): XY[] | null => {
    try {
      const r = polygonClipping.intersection([[...A, A[0]].map(p => [p[0], p[1]] as [number, number])] as Polygon, [[P2(lo, s0), P2(hi, s0), P2(hi, s1), P2(lo, s1), P2(lo, s0)]] as Polygon);
      const big = r.map(x => x[0]).sort((x, y) => Math.abs(signedArea(y as XY[])) - Math.abs(signedArea(x as XY[])))[0];
      return big ? (big.slice(0, -1) as XY[]) : null;
    } catch { return null; }
  };
  type Fit = { ring: XY[]; P: NonNullable<ReturnType<typeof ugPlan>> };
  let best: Fit | null = null as Fit | null;
  for (const side of [0, 1]) {
    const at = (w: number): Fit | null => { const R = side ? cut(t1 - w, t1 + 1) : cut(t0 - 1, t0 + w); const P = R ? ugPlan(R, mod, lv, po, inset) : null; return R && P && P.per > 0 ? { ring: R, P } : null; };
    let lo = Math.min(L, 24), hi = L, got: Fit | null = null as Fit | null;
    const f0 = at(lo); if (f0 && f0.P.per >= perNeed) got = f0;
    else for (let k = 0; k < 7 && hi - lo > 2; k++) { const m = (lo + hi) / 2, f = at(m); if (f && f.P.per >= perNeed) { got = f; hi = m; } else lo = m; }
    if (got && (!best || got.P.per < best.P.per || (got.P.per === best.P.per && Math.abs(signedArea(got.ring)) < Math.abs(signedArea(best.ring))))) best = got;
  }
  return best;
}

const NEED_NAME: Record<string, string> = { kvartiralar: 'xonadonlar', ofis: 'ofis', savdo: 'savdo', maktab: 'maktab', mtm: 'MTM', park: 'park' };
/** Avtoturargoh: joylar modul boʻyicha (dizayn-kod 6.3), soni — 29-jadval talabi boʻyicha (yoki sigʻimicha) */
function placeParking(A: XY[], r: GenResult, g: GenParams, t: Typology, opts: GenOpts): GenParking | null {
  const pk = g.parking ?? 'yoq'; if (pk === 'yoq') return null;
  // 11.11: xalqaro toʻplamda 29-jadval talabi yoʻq — joylar sigʻimicha (yer osti — paneldagi sathlar soni), talab foydalanuvchining uchastka shartlaridan (keyingi bosqich)
  const uaP = g.norms === 'UA', intlP = g.norms === 'intl', mod: ParkModule = g.parkModule ?? 'p90', M = PARK_MOD[mod], norm = (g.parkNorm ?? true) && !intlP;
  const parts = blockParkingNeed(r.sections, opts, g.norms), need = sumNeed(parts);
  const needTxt = Object.entries(parts).filter(([, v]) => v > 0).map(([k, v]) => `${NEED_NAME[k] ?? k} ${v}`).join(' · ');
  const modTxt = `${M.name}, ${String(M.W).replace('.', ',')} × ${String(M.L).replace('.', ',')} m, boʻlak ${String(M.A).replace('.', ',')} m`;
  let out: GenParking | null = null;
  if (pk === 'yer_osti' || pk === 'stilobat') {
    const st = Math.max(0, Math.round(g.stylobate ?? 0));
    if (pk === 'stilobat' && !r.sections.some(s => s.kind === 'stilobat')) { r.notes.push('Stilobat ichida parkovka uchun stilobat qavatini kiriting'); return null; }
    // 08.12 (egasi): tipik sath rejasi — joylar, boʻlaklar, rampa, zina-lift tugunlari va ustunlar chiziladi; sigʻim chizilgan joylardan
    // (avval: modul joylari × 0,8). Rampa tasmalari soni 37-band boʻyicha sathlar soniga bogʻliq — sathlar avval taxminiy reja bilan topiladi
    const upper = r.sections.filter(s => s.kind !== 'stilobat').map(s => s.ring), po = { blds: upper, seismic: g.seismic ?? 8 };
    const P0 = ugPlan(A, mod, 4, po, inset);
    if (!P0 || P0.per <= 0) { r.notes.push('Avtoturargoh uchun joy yetarli emas'); return null; }
    let lv = pk === 'stilobat' ? st : norm ? Math.max(1, Math.min(4, Math.ceil(need / P0.per))) : Math.max(1, Math.round(g.parkLevels ?? 1));
    let P = ugPlan(A, mod, lv, po, inset) ?? P0, ring = A;
    // 11.12: kamroq sathli reja (rampa, tugunlar boshqacha) sigʻimi taxminiy rejanikidan kam chiqsa — talab qoplanguncha sath qoʻshiladi (≤ 4)
    while (pk === 'yer_osti' && norm && lv < 4 && P.per * lv < need) { lv++; P = ugPlan(A, mod, lv, po, inset) ?? P0; }
    // 10.12 (egasi: «har kvartiraga 2 tadan oshiq joy chiqdi, iqtisodga qimmat tushdi»): sath dahaning butun maydonida emas — talabni
    // qoplaydigan qismida (sathlar soni talabdan, iz — qolgan talabgacha qisqaradi); qoʻlda sath tanlansa — toʻliq sath (avvalgidek)
    if (pk === 'yer_osti' && norm && need > 0 && P.per * lv > need) { const f = fitUg(A, Math.ceil(need / lv), mod, lv, po); if (f && f.P.per < P.per) { P = f.P; ring = f.ring; } }
    const per = P.per;
    out = { kind: pk, ring, levels: lv, spaces: per * lv, ...(intlP ? {} : { need }), module: mod, stalls: P.stalls, aisles: P.aisles, ramps: P.ramps, cores: P.cores, cols: P.cols };
    r.notes.push(`Avtoturargoh (${PARK_NAME[pk]}): ${out.spaces} joy — ${lv} sath × ${per} joy (${modTxt}; tipik sath: rampa ${P.nRamps}, zina-lift tuguni ${P.cores.length}, yongʻin boʻlmasi ${P.otsek} (≤ 3000 m²), eng uzoq joydan zinagacha ${String(P.evac).replace('.', ',')} m yoʻlak boʻylab (≤ 40 m, 1081-band))`, ...P.notes);
  } else {
    // yer usti: binolardan bufer (turar — 10 m, boshqa — 3 m); joylar va boʻlaklar hovlining koʻpi bilan 35 % ida, savdo markazida — butun hovli
    const ground = r.sections.filter(s => !s.z0 && !(s.kind === 'stilobat' && s.use === 'avtoturargoh'));
    // 06.11 (c55): bufer — ShNQ 2.07.01-23, 418-band, 30-jadval: sigʻim ustuni (≤ 10 / 11–50 / 51–100 / 101–300 / > 300) boʻyicha;
    // kichik ustundan boshlab: ustun toʻlsa — keyingisi (masofa oshadi, joy kamayadi), toʻlmasa — kattarogʻi foyda bermaydi
    const free = Math.max(0, aOf(A) - ground.reduce((s, x) => s + aOf(x.ring), 0));
    const cap = t === 'savdo_blok' ? Infinity : Math.floor(free * 0.35 / stallGross(mod));
    const want = Math.min(cap, norm ? Math.max(need, 0) : Infinity);
    const bufOf = (s: GenSection, c: number) => { if (intlP) return 3; const u = s.use ?? opts.use ?? 'turar', n = t30Need(u, u === 'turar' || u === 'aralash', c, uaP); return n == null ? 3 : n + 0.5; };   // intl: 30-jadval (B) oʻchiq — 3 m ANDOZA
    let L = layoutStalls(A, ground.map(s => ({ ring: s.ring, buf: bufOf(s, 0) })), mod), n = Math.min(L.n, want, COL_MAX[0]), col = 0;
    for (let c = 1; c < COL_MAX.length && n >= COL_MAX[c - 1] && want > COL_MAX[c - 1]; c++) {
      const Lc = layoutStalls(A, ground.map(s => ({ ring: s.ring, buf: bufOf(s, c) })), mod), nc = Math.min(Lc.n, want, COL_MAX[c]);
      if (nc > n) { L = Lc; n = nc; col = c; } else break;
    }
    const K = trimStalls(L, n, A);
    if (!intlP && K.n && want > K.n && n === COL_MAX[col]) r.notes.push(`30-jadval (418-band): ochiq avtoturargoh ${CAP_COL_NAME[col]} joy guruhi boʻyicha binolardan meʼyoriy masofada joylandi; kattaroq guruh uchun masofa oshadi va hovliga sigʻmaydi`);
    if (!K.n) { r.notes.push('Yer usti avtoturargoh uchun hovlida joy yoʻq — yer osti variantini tanlang'); return null; }
    // #25: boʻlaklar bir-biriga va koʻchaga (kvartal chegarasi) ulanadi
    const acc = parkAccess(K, A, ground.map(s => s.ring));
    out = { kind: pk, ring: A, levels: 1, spaces: K.n, ...(intlP ? {} : { need }), module: mod, stalls: K.stalls, aisles: K.aisles };
    r.notes.push(`Avtoturargoh (${PARK_NAME[pk]}): ${K.n} joy (${modTxt})`);
    const accLen = String(Math.round((acc?.len ?? 0) * 10) / 10).replace('.', ',');
    if (acc) r.notes.push(`Kirish yoʻli: ${accLen} m, eni 5,5 m (ShNQ 2.07.06-24, 106-band); chiqish kvartal burchagidan ≥ 20 m (ShNQ 2.07.01-23, 414-band)`);
    else r.notes.push('Avtoturargohni koʻchaga ulab boʻlmadi — binolar toʻsadi; kirish yoʻlini qoʻlda chizing');
  }
  if (need > 0 && !intlP) {
    r.notes.push(`Talab: ${need} joy (29-jadval: ${needTxt})`);
    if (out.spaces < need) {
      const per = Math.max(1, Math.floor(layoutStalls(A, [], mod).n * 0.8));
      r.notes.push(`Yetishmaydi: ${need - out.spaces} joy — yer osti avtoturargoh (≈ ${Math.ceil((need - out.spaces) / per)} sath) yoki «Avtoturargoh» yer uchastkasi kerak`);
    }
  }
  return out;
}

export const TYPO_NAME: Record<Typology, string> = { pogona: 'Pogʻonali perimetr', taroq: 'Taroq (umurtqa va qanotlar)', ochiq: 'Ochiq kvartal', uklaster: 'Klaster (U guruhlar)', siniq: 'Siniq lamel', avto: 'Avto (UMN boʻyicha)', yakka: 'Yakka uylar', taunhaus: 'Taunhauslar', juft: 'Juft uylar (ikki xonadonli)', hovli: 'Hovli uylar (oʻzbek tipi)', klaster: 'Klaster: berk koʻcha atrofida hovlilar', villa: 'Shahar villalari', perimetr: 'Perimetral blok', qatorlar: 'Kenglik qatorlari (sharq–gʻarb)', minora: 'Minoralar', blok_minora: 'Blok + burchak minorasi', blok_villa: 'Blok + villalar', ofis_plita: 'Ofis plitalari', ofis_minora: 'Ofis minoralari + stilobat', ofis_hovli: 'Hovlili ofis bloki', meh_plita: 'Mehmonxona korpusi + lobbi', meh_minora: 'Mehmonxona minorasi + stilobat', savdo_blok: 'Savdo markazi + parkovka', savdo_minora: 'Savdo markazi + minora', savdo_qator: 'Koʻcha boʻyi savdo qatori', ombor: 'Ombor bloki (1 qavat, katta oraliq)' };
/** Funksiya boʻyicha odatiy generator sozlamalari (turar joydan tashqari); null — foydalanuvchi sozlamalari */
/**
 * Parsel funksiyasiga mos tipologiyalar (egasi, 31.10): turar joy parseliga ofis / mehmonxona generatsiya qilinmaydi,
 * ofis yoki mehmonxona parseliga — turar joy. Aralash — ikkalasi ham.
 */
const T_LOW: Typology[] = ['yakka', 'taunhaus', 'juft', 'hovli', 'klaster', 'villa'];
const T_RES: Typology[] = [...T_LOW, 'perimetr', 'qatorlar', 'minora', 'blok_minora', 'blok_villa', 'pogona', 'taroq', 'ochiq', 'uklaster', 'siniq'];
const T_OFIS: Typology[] = ['ofis_plita', 'ofis_minora', 'ofis_hovli'], T_MEH: Typology[] = ['meh_plita', 'meh_minora'], T_SAVDO: Typology[] = ['savdo_blok', 'savdo_minora', 'savdo_qator'];
const T_COM: Typology[] = [...T_OFIS, ...T_MEH, ...T_SAVDO];
/** 02.11: ishlab chiqarish zonalari (ShNQ 2.07.01-23, 7-bob) */
export const PROD_USES = ['logistika', 'sanoat', 'kommunal', 'transport'];
export function typoAllowed(use: string): Typology[] {
  switch (use) {
    case 'yakka': return ['avto', ...T_LOW];
    case 'turar': return ['avto', ...T_RES];
    case 'aralash': return ['avto', ...T_RES, ...T_COM];
    case 'ofis': return T_OFIS;
    case 'mehmonxona': return [...T_MEH, 'ofis_minora'];
    case 'savdo': return T_SAVDO;
    case 'mamuriy': return T_OFIS;
    case 'logistika': case 'sanoat': case 'kommunal': case 'transport': return ['ombor'];
    default: return ['avto', ...T_RES, ...T_COM];
  }
}
/** Bino funksiyasi parsel funksiyasiga mosmi: turar joy parselida ofis / mehmonxona yoʻq, ofis / mehmonxona parselida turar joy yoʻq */
export function useCompatible(parcelUse: string, bldUse: string): boolean {
  const res = (u: string) => u === 'turar' || u === 'yakka' || u === 'aralash', com = (u: string) => u === 'ofis' || u === 'mehmonxona';
  if ((parcelUse === 'turar' || parcelUse === 'yakka') && com(bldUse)) return false;
  if (com(parcelUse) && res(bldUse)) return false;
  return true;
}
export function usePreset(use: string, g: GenParams): GenParams | null {
  switch (use) {
    case 'ofis': return { ...g, typology: T_OFIS.includes(g.typology) ? g.typology : 'ofis_plita', minF: 6, maxF: Math.max(6, Math.min(12, g.maxF)), towerF: Math.max(12, g.towerF ?? 16), nonRes: 0, far: 0, stylobate: 0, parking: g.parking === 'yoq' ? 'yer_osti' : g.parking };
    case 'mehmonxona': return { ...g, typology: [...T_MEH, 'ofis_minora'].includes(g.typology) ? g.typology : 'meh_plita', maxF: Math.max(4, Math.min(16, g.maxF)), towerF: Math.max(10, Math.min(25, g.towerF ?? 16)), nonRes: 0, far: 0, stylobate: 0 };
    case 'savdo': return { ...g, typology: T_SAVDO.includes(g.typology) ? g.typology : 'savdo_blok', maxF: Math.min(3, Math.max(1, g.maxF)), minF: 1, towerF: Math.max(9, g.towerF ?? 16), nonRes: 0, far: 0, stylobate: 0, parking: g.parking === 'yoq' ? 'yer_usti' : g.parking };
    case 'mamuriy': return { ...g, typology: T_OFIS.includes(g.typology) ? g.typology : 'ofis_plita', minF: 3, maxF: Math.max(3, Math.min(9, g.maxF)), nonRes: 0, far: 0, stylobate: 0 };
    case 'logistika': case 'sanoat': case 'kommunal': case 'transport': return { ...g, typology: 'ombor', minF: 1, maxF: 1, nonRes: 0, far: 0, stylobate: 0, parking: 'yer_usti' };
    default: return null;
  }
}
export const PARK_NAME: Record<ParkingKind, string> = { yoq: 'Yoʻq', yer_osti: 'Yer osti', stilobat: 'Stilobat ichida', yer_usti: 'Yer usti' };

/** 11.12: taroq — chet (gʻarb yoki sharq) boʻylab umurtqa (D × 30 m boʻlaklar), undan sharq–gʻarb qanotlar (derazalar janub/shimolga).
 *  Ramka: sharq–gʻarbga ≤ 30° yaqin eng uzun qirra. Qanotlar orasi D + 2·H (7-izoh bilan H) */
function taroqGen(A: XY[], g: GenParams, floorH: number): GenSection[] {
  let th = 0, bl = 0; for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; d = ((d % 180) + 270) % 180 - 90; if (Math.abs(d) <= 30 && L > bl) { bl = L; th = d; } }
  const a = th * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), to = (p: XY): XY => [p[0] * c + p[1] * sn, -p[0] * sn + p[1] * c], back = (p: XY): XY => [p[0] * c - p[1] * sn, p[0] * sn + p[1] * c];
  const AR = A.map(to), D = g.depth, TF = g.maxF, WF = Math.max(g.minF, g.maxF - 2), H = WF * floorH, step = D + sepH(g, H);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of AR) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const rr = (x: number, y: number, w: number, h: number): XY[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const fits = (q: XY[]) => { for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; for (let t = 0; t <= 1.0001; t += 0.25) if (!inside([p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t], AR)) return false; } return !AR.some(p => p[0] > Math.min(q[0][0], q[2][0]) + 0.1 && p[0] < Math.max(q[0][0], q[2][0]) - 0.1 && p[1] > Math.min(q[0][1], q[2][1]) + 0.1 && p[1] < Math.max(q[0][1], q[2][1]) - 0.1); };
  // 22.12 (egasi, L2.3 va L7.40 belgilari: E shaklning oʻrta qanoti chizib tashlangan, qolgani — U): faqat umurtqa uchidagi qanot unga taqaladi (burchak
  // seksiyasi), oʻrtadagisi torets oraligʻida alohida turadi — umurtqada derazasiz joy qolmaydi. ek — qanotlar teng taqsimlanadi, oxirgisi ham burchakda
  const midGap = Math.max(FIRE_SIDE, 0.3 * kH(g) * TF * floorH), corners = g.norms !== 'UA';
  const one = (west: boolean, gap: number, ek = false) => {
    const out: { ring: XY[]; floors: number; wing: boolean }[] = [], sp: XY[][] = [];
    // umurtqa: chet boʻylab D × secLen boʻlaklar (oxirgisi qisqaroq, ≥ 9 m)
    for (let y = y0; y + 9 <= y1;) {
      let put = false;
      for (let hh = Math.min(g.secLen, y1 - y); hh >= 9 && !put; hh -= 3) for (let t = 0; t <= 60; t += 2) { const x = west ? x0 + t : x1 - D - t, q = rr(x, y, D, hh); if (fits(q)) { out.push({ ring: q, floors: TF, wing: false }); sp.push(q); y += hh; put = true; break; } }
      if (!put) y += 3;
    }
    // umurtqa bitta toʻgʻri chiziqda (qiya chetda boʻlaklar har xil x da qolmasin — qanotlar tegib tursin): eng ichkari x ga tekislanadi
    if (sp.length > 1) { const xs = sp.map(q => q[0][0]), X = west ? Math.max(...xs) : Math.min(...xs);
      for (let i = sp.length - 1; i >= 0; i--) { const q = rr(X, sp[i][0][1], D, sp[i][2][1] - sp[i][0][1]); if (fits(q)) { sp[i] = q; out[i].ring = q; } else { sp.splice(i, 1); out.splice(i, 1); } } }
    // qanotlar: janubdan har step da, umurtqaning ichki yuzidan sharq–gʻarbga
    const sy0 = sp.length ? Math.min(...sp.map(q => q[0][1])) : y0, sy1 = sp.length ? Math.max(...sp.map(q => q[2][1])) : y0, wy0 = sy0 + (PV.eo ?? 0) % 2 * 6, nW = Math.floor((sy1 - D - wy0) / step + 1e-6);
    for (let wy = wy0, st = ek && nW > 0 ? (sy1 - D - wy0) / nW : step; wy + D <= y1 + 0.01; wy += st) {
      const at = (y: number) => sp.find(q => q[0][1] <= y + 0.01 && q[2][1] >= y - 0.01), s0 = at(wy), s1 = at(wy + D);
      if (!s0 || !s1 || Math.abs(s0[0][0] - s1[0][0]) > 0.5) continue;   // qanot umurtqaga toʻliq tegishi kerak
      const fx = west ? s0[1][0] : s0[0][0];
      let Lf = 0; for (let L = 18; L <= x1 - x0; L += 2) { if (fits(west ? rr(fx, wy, L, D) : rr(fx - L, wy, L, D))) Lf = L; else break; }
      // 19.12: umurtqa ≥ 28 m, qanot pastroq — burchakda yoʻlak 675-band masofalariga sigʻmaydi: birinchi qanot seksiyasi umurtqadan FIRE_SIDE ga suriladi
      const flush = !corners || wy < sy0 + 0.6 || wy + D > sy1 - 0.6;
      for (let t = Math.max(gap, g.passages && TF * floorH >= 28 && H < 28 ? FIRE_SIDE : 0, flush ? 0 : midGap); t + 18 <= Lf; t += g.secLen) { const w = Math.min(g.secLen, Lf - t); out.push({ ring: west ? rr(fx + t, wy, w, D) : rr(fx - t - w, wy, w, D), floors: WF, wing: true }); }
    }
    return out;
  };
  // umurtqa < 28 m, koʻcha tomoni qiya chetda uzoqlashgan boʻlsa — qanotlar suriladi, umurtqaning ichki fasadi yoʻlakka ochiladi
  const open = (west: boolean, ek: boolean) => { const o = one(west, 0, ek); if (!g.passages || TF * floorH >= 28) return o; const R = o.map(x => x.ring); return o.some(x => !x.wing && !fireOpen(x.ring, R, AR, g.setback)) ? one(west, FIRE_WALK, ek) : o; };
  // oxirgi qanoti ham burchakda turgan sxema (ek) — hajmi 3 % gacha kam boʻlsa ham afzal: qiya chetda sigʻmasa, qanotlar odatdagi qadamda
  const gfa = (xs: { ring: XY[]; floors: number }[]) => xs.reduce((s2, x) => s2 + aOf(x.ring) * x.floors, 0), V = (corners ? [true, false] : [false]).flatMap(ek => [true, false].map(west => { const S = open(west, ek); return { S, v: gfa(S) * (ek ? 1.03 : 1) }; }));
  const best = V.reduce((a, x) => x.v > a.v + 1e-6 ? x : a).S;
  return best.map(x => ({ ring: x.ring.map(back), floors: x.floors, kind: 'oddiy' as SecKind, nonRes: g.nonRes }));
}

/** 11.12 (egasi): insolyatsiya tekshiruvi — har seksiyaning eng quyoshli uzun (≥ 20 m) fasadida, 1-turar qavat derazasi (≈ +1 m), 22 mart,
 *  ≥ 2 soat uzluksiz (SanQvaN 0102-25) nuqtalarning ≥ 80 % i. Oʻtmasa — janub tomondagi eng «soya soluvchi» seksiya 1 qavat pasayadi,
 *  pasaytiradigani boʻlmasa — oʻtmagan seksiyalar soni qaytadi (generate toʻliq 2·H ga qaytadi). Burchak/qisqa seksiyalar (uzun fasadi yoʻq) — hisobga olinmaydi */
function insolFix(r: GenResult, g: GenParams, floorH: number, opts: GenOpts, tower = false): number {
  const ua = g.norms === 'UA', need = ua ? (g.recon ? UA_INSOL_H - 0.5 : UA_INSOL_H) : 2, lat = opts.lat ?? (ua ? 50.45 : 41.31), lng = opts.lng ?? (ua ? 30.52 : 69.28), steps = daySteps(2026, 3, 22, lat, lng, 15, 3);
  const live = () => r.sections.filter(x => x.kind !== 'arka' && x.kind !== 'stilobat' && (x.use ?? 'turar') === 'turar');
  const cw = (q: XY[]) => signedArea(q) < 0;
  const quality = (L: GenSection[]) => {
    const prisms: Prism[] = r.sections.filter(x => x.kind !== 'arka').map(x => ({ ring: x.ring, top: ((x.z0 ?? 0) + x.floors) * floorH }));
    const pts: XY[] = [], z: number[] = [], own: [number, number][] = [];
    L.forEach((x, si) => { const q = x.ring, n = q.length, sg = cw(q) ? -1 : 1;
      for (let k = 0; k < n; k++) { const a = q[k], b = q[(k + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 20) continue;
        const nx = sg * (b[1] - a[1]) / len, ny = -sg * (b[0] - a[0]) / len, m = Math.max(3, Math.round(len / 6));
        for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; pts.push([a[0] + (b[0] - a[0]) * t + nx * 0.3, a[1] + (b[1] - a[1]) * t + ny * 0.3]); z.push(((x.z0 ?? 0) + Math.min(x.floors - 1, x.nonRes)) * floorH + 1); own.push([si, k]); } } });
    const run = new Float32Array(pts.length); insolation(pts, z, prisms, steps, 300, run);
    const fac = new Map<string, [number, number]>(); own.forEach(([si, k], i) => { const key = `${si}:${k}`, f = fac.get(key) ?? [0, 0]; f[1]++; if (run[i] >= need - 1e-6) f[0]++; fac.set(key, f); });
    // minora (tower): kvartiralar toʻrt tomonda — kamida 2 fasadning ≥ 80 % i (TAXMIN: burchak kvartiralari); oddiy seksiya — eng quyoshli uzun fasad
    return L.map((_, si) => { const fs = [...fac].filter(([key]) => +key.split(':')[0] === si).map(([, f]) => f[0] / f[1]); if (!fs.length) return 1; if (tower) return fs.filter(v => v >= 0.8).length >= 2 ? 1 : 0; return Math.max(...fs); });
  };
  const cen = (x: GenSection): XY => [x.ring.reduce((a, p) => a + p[0], 0) / x.ring.length, x.ring.reduce((a, p) => a + p[1], 0) / x.ring.length];
  let low = 0, bad = 0, rem = 0;
  for (let it = 0; it < (tower ? 200 : 40); it++) {
    const L = live(), q = quality(L), i = q.findIndex(v => v < 0.8); bad = q.filter(v => v < 0.8).length; if (i < 0) break;
    const c = cen(L[i]); let bj: GenSection | null = null, bs = -Infinity;
    for (const x of L) { if (x === L[i] || x.floors <= g.minF) continue; const cj = cen(x), dy = cj[1] - c[1], d = Math.hypot(cj[0] - c[0], dy); if (dy > -5 || d > 2.3 * x.floors * floorH + 20) continue; const sc = x.floors / d; if (sc > bs) { bs = sc; bj = x; } }
    if (bj) { bj.floors--; low++; } else if (tower) { r.sections.splice(r.sections.indexOf(L[i]), 1); rem++; } else break;
  }
  if (ua) {
    if (!bad) r.notes.push(`Quyosh tekshirildi: 22 mart, uzluksiz ≥ ${String(need).replace('.', ',')} soat, har seksiyaning eng quyoshli fasadi (ДБН Б.2.2-12:2019, 14.9.2; soat — ДСП 173-96 oldingi tahriri, TEKSHIRILMAGAN)`);
    if (low || rem) r.notes.push(`Quyosh uchun ${low} qavat pasaytirildi, ${rem} ta minora olindi`);
    return bad;
  }
  if (tower) {
    r.notes.push(`Minoralar insolyatsiyasi tekshirildi: 22 mart, ≥ 2 soat uzluksiz, har minorada kamida 2 fasad (SanQvaN 0102-25; TAXMIN: burchak kvartiralari)` + (low || rem ? `; ${low ? `${low} qavat pasaytirildi` : ''}${low && rem ? ', ' : ''}${rem ? `${rem} ta minora olindi` : ''}` : ' — hammasi oʻtdi') + '. Kvartira bosqichida aniq hisob');
    return 0;
  }
  if (bad) return bad;
  r.notes.push(`Masofalar 7-izoh bilan yarmiga (2·H → H, ≥ 6 m) va insolyatsiya tekshirildi: 22 mart, ≥ 2 soat uzluksiz, har seksiyaning quyoshli uzun fasadi (SanQvaN 0102-25)` + (low ? `; insolyatsiya uchun ${low} qavat pasaytirildi` : ' — hammasi oʻtdi') + '. Kvartira bosqichida aniq hisob');
  return 0;
}
