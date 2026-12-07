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
import { aptInteriorK } from './aptplan';
import { snapMarks, stepSet, fillSpan, type StructGrid, type GridSystem } from './axes';
import { liftRule, liftDim, type LiftPref, type LiftRule } from './liftnorm';

export interface FacadeMod { a: XY; b: XY; az: number; blind: boolean; /** 05.11: modul konstruktiv oʻqlar oraligʻida (chegaralari oʻqda) */ grid?: true }
export interface RuleApt {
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
}
/** Kvartira ichki rejasi qoʻlda: flip — umumiy xona qarama-qarshi tomonda; dK — umumiy xona devori siljishi, m; master — master-blok majburan yoqilgan/oʻchirilgan; slide — hoʻl xonalar eshigi surma */
export interface InnerOv { /** 04.11 (egasi): 1 xonali — studiya formati (oshxona umumiy xonada) */ studio?: boolean; flip?: boolean; dK?: number; master?: boolean; slide?: boolean; /** 31.10: qoʻlda surilgan ichki devorlar — [oʻq (0: u, 1: v), asl koordinata, oraliq boshi, oxiri, siljish m] (mahalliy reja tizimida) */ mv?: [number, number, number, number, number][]; /** eshiklar: [devor, kesma, s (m, devor boshidan), tomon ±1, ilgak 0/1] */ dr?: [number, number, number, number, number][]; /** xona turlari: [xona tartibi, tur] */ rk?: [number, string][] }
/** Kvartira boʻlmagan xona: texnik / ombor, 1-qavatda — savdo, velo-kolyaska, zal, tozalash anjomlari ombori (ShNQ 2.08.01-19, 3.14) */
export type RoomKind = 'texnik' | 'ombor' | 'savdo' | 'velo' | 'zal' | 'tozalash';
export interface PlanRoom { ring: XY[]; kind: RoomKind; sec: number; door: XY }
export interface RuleSection { mop: XY[][]; stairs: XY[][]; lifts: XY[][]; apts: number[]; corridorLen: number; corner: boolean; /** 1-qavatda koʻcha tomondan kirish (skvoznoy kirish xolli) */ entry?: XY[][] }
export interface RulePlan {
  kind: 'ikki' | 'bir' | 'aralash';
  /** 08.11: fasadga chiqarilgan, lekin marsh uzunligi (≥ 5,7 m) sigʻmagan zina kataklari soni — «koʻrib chiqish» */
  shortStairs?: number;
  /** 12.11: miksdagi eng katta kvartira turi (< 3 boʻlsa) — torets kvartirasi xonalari shundan oshmaydi */
  kMax?: number;
  /** 06.12: liftlar qoidasi (ShNQ 2.08.01-24, 6-ilova / hisob) — har seksiya yadrosi uchun; liftShort — sigʻmagan liftlar soni (hammasi boʻyicha) */
  liftRule?: LiftRule; liftShort?: number;
  /** 06.12: bitta yadroli seksiyaning chegaraviy uzunligi, m (173–175-bandlar, secMaxLen) */
  secMax?: number;
  stairs: XY[][]; lifts: XY[][];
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
export interface SecOpts { floors?: number; topZ?: number; floorH?: number; popPerFloor?: number; lifts?: LiftPref }

export const CORR_W = 1.6;                 // TAXMIN: umumiy koridor 1,6 m (5.27 — ≥ 1,2 m; lift oldi 5.31 — ≥ 1,6 m)
const STAIR_D = 2.8, STAIR_W = 2.8, LIFT = 2.2;
/** zina katagi uzunligi, m: 3,3 m qavat — 22 × 150 mm, marshda 10 × 300 mm + ikki maydoncha 1,35 m (andoza; ShNQ 2.01.02-04, 5.30) */
export const STAIR_LEN = 5.7;   // TAXMIN: yadro 6 m; zina 2,8 m; lift 2,2 × 2,2 m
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
const MOD = 3.3, MAX_DEPTH = 10.5; // kvartira chuqurligi ≤ 10,5 m — TAXMIN
/**
 * 06.12 (egasi: 3- va 4-misolda 42 va 34,5 m li binoda ikki yadro chiqardi — «bitta seksiya = bitta yadro»): avvalgi SEC_MAX = 32 (Strelka
 * tavsiyasi 25–30 m, TAXMIN) oʻrniga bitta zina-lift yadroli seksiyaning chegaraviy uzunligi meʼyordan hisoblanadi — ShNQ 2.08.01-24:
 *  173 — derazasiz yoʻlakda eng olis kvartira eshigidan zinagacha ≤ 12 m; 174 — yoʻlakda deraza yoki tutun chiqarish klapani boʻlsa
 *  7-jadval «boshi berk yoʻlak» ustuni: I, II daraja, C0 — 25 m (egasi qarori 06.12: 12 m dan uzun yoʻlak uchiga deraza / klapan);
 *  175 — 28 m va undan baland binoda ≤ 12 m. Zina seksiya oʻrtasida: L₁ = zina eni + 2 × (masofa + 3 m — chetki kvartira eshigi
 *  yoʻlak uchidan 3 m ichkarida). Uzunroq boʻlma — n = ⌈L / L₁⌉ seksiya (REI 45 devor, 6-jadval), har birida oʻz yadrosi.
 *  Seysmik boʻlma (QMQ 3.1-jadval) choklari — layoutSection `walls` orqali, undan oldin.
 */
export function secMaxLen(o?: SecOpts): number { const dMax = (o?.topZ ?? 0) >= 28 - 1e-6 ? 12 : 25; return STAIR_W + 2 * (dMax + 3); }
/** kvartira yalpi maydoni (m²) — TAXMIN: S / M / L */
const AREA: Record<'S' | 'M' | 'L', number[]> = { S: [0, 36, 52, 70, 88], M: [0, 42, 60, 80, 100], L: [0, 50, 72, 95, 118] };
/** ShNQ 2.08.01-24, 34-band, 1-jadval: kvartiraning minimal normalanadigan maydoni (yashash + yordamchi xonalar), m², xonalar soni boʻyicha */
export const MIN_AREA = [0, 28, 48, 64, 80, 96, 114];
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
const diff = (a: XY[][], subs: XY[][], onErr: 'a' | 'none' = 'a'): XY[][] => { if (!a.length) return []; if (!subs.length) return a; try { return pieces(polygonClipping.difference(MP(a), ...subs.map(q => [close(q)] as Polygon))); } catch { return onErr === 'a' ? a : []; } };
const inter = (a: XY[][], b: XY[][]): XY[][] => { if (!a.length || !b.length) return []; try { return pieces(polygonClipping.intersection(MP(a), MP(b))); } catch { return []; } };
const union = (a: XY[][]): XY[][] => { if (a.length < 2) return a; try { return pieces(polygonClipping.union(MP(a))); } catch { return a; } };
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
const aptBad = (a: RuleApt, mods: FacadeMod[]): boolean => {
  const key = `${ringSig(a)}|${a.door?.map(v => v.toFixed(2)).join(',')}|${a.mods.map(i => { const m = mods[i]; return m ? `${m.a[0].toFixed(1)},${m.a[1].toFixed(1)},${m.b[0].toFixed(1)},${m.b[1].toFixed(1)}` : ''; }).join(';')}`;
  const hit = BAD_MEMO.get(key); if (hit !== undefined) return hit;
  const I = aptInteriorK(a, mods), bad = !I || !!I.simple || (I.kFit !== undefined && I.kFit < a.rooms);
  if (BAD_MEMO.size > 3000) BAD_MEMO.clear(); BAD_MEMO.set(key, bad); return bad;
};
/** torets kvartiralari yoki ularning qoʻshnilaridan birining ichki rejasi chiqmadi (ichki reja qimmat — faqat shu kvartiralar tekshiriladi) */
/** kengaytirilgan torets (ikki oraliqli yoki chuqur uch) qoʻyilgan seksiyalar — planCore toʻldiradi */
const EXT_SECS = new Set<number>();
/** shu seksiyalardagi kvartiralardan birining ichki rejasi chiqmadi (ichki reja qimmat — faqat shu seksiyalarda, avvalgi tartibdagi rejada aynan shunday boʻlmagan kvartiralar tekshiriladi) */
const torSick = (pl: RulePlan, mods: FacadeMod[], secs: Set<number>, base: RulePlan): boolean => { const same = new Set(base.apts.map(ringSig)); return pl.apts.some(a => a.mods.length && secs.has(a.sec) && !same.has(ringSig(a)) && aptBad(a, mods)); };
export function planVariants(ring0: XY[], mods: FacadeMod[], mix: number[], size: 'S' | 'M' | 'L' = 'M', court: XY | null = null, n = 3, walls: [XY, XY][] = [], gs?: GridSys, so?: SecOpts): PlanVariant[] {
  const r = signedArea(ring0) < 0 ? [...ring0].reverse() : ring0, want = normMix(mix);
  const ev = (pl: RulePlan): PlanVariant => { const real = planMix(pl), dev = mixDevOf(real, want), eff = pl.apts.reduce((t, a) => t + a.area, 0) / (area(r) || 1); return { plan: pl, score: planScore(pl, r, mods) - 0.3 * dev, eff, mix: real, mixDev: dev }; };
  const out: PlanVariant[] = [];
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

function planOnce(r: XY[], mods: FacadeMod[], mix: number[], size: 'S' | 'M' | 'L', court: XY | null, splitAbove?: number, walls: [XY, XY][] = [], gs?: GridSys, torExt = true, so?: SecOpts): RulePlan {
  // ozgina qiyshiq devorlar: reja ichki toʻgʻri burchakli shaklda quriladi, devor yonidagi ponasimon qoldiq — kvartiraga (lodjiya)
  const R = rectify(r), p0 = planCore(r, mods, mix, size, court, splitAbove, false, walls, gs, torExt, so);
  if (slimApts(p0, r, mods)) finishPlan(p0, mods, size);
  if (!R) return p0;
  const pl = planCore(R, facadeModsFor(R, mods), mix, size, court, splitAbove, false, walls, gs, torExt, so);
  // toʻgʻrilangan shakl asl konturdan chiqqan joylari kesiladi
  const clip = (qs: XY[][]) => qs.flatMap(q => inter([q], [r]));
  pl.apts = pl.apts.flatMap(a => { const ps = inter([a.ring], [r]).sort((x, y) => area(y) - area(x)); return ps[0] && area(ps[0]) > 2 ? [{ ...a, ring: ps[0] }] : []; });
  pl.mop = clip(pl.mop); pl.stairs = clip(pl.stairs); pl.lifts = clip(pl.lifts); pl.rest = clip(pl.rest); pl.fireWalls = clip(pl.fireWalls);
  pl.rooms = pl.rooms.flatMap(q => inter([q.ring], [r]).slice(0, 1).map(z => ({ ...q, ring: z })));
  pl.sections = pl.sections.map(sc => ({ ...sc, mop: clip(sc.mop), stairs: clip(sc.stairs), lifts: clip(sc.lifts), ...(sc.entry ? { entry: clip(sc.entry) } : {}) }));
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
    const f = winsIn(a.ring, mods).reduce((t, i) => t + Math.hypot(mods[i].b[0] - mods[i].a[0], mods[i].b[1] - mods[i].a[1]), 0);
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
function facadeModsFor(R: XY[], mods: FacadeMod[]): FacadeMod[] {
  const out: FacadeMod[] = [], mid = (m: FacadeMod): XY => [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2];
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
const ringOrtho = (q: XY[]) => q.every((p, i) => { const a = q[(i + q.length - 1) % q.length], c = q[(i + 1) % q.length], ux = p[0] - a[0], uy = p[1] - a[1], vx = c[0] - p[0], vy = c[1] - p[1], l = Math.hypot(ux, uy) * Math.hypot(vx, vy); return l < 1e-9 || Math.abs(ux * vx + uy * vy) / l < 0.035 || Math.abs(ux * vy - uy * vx) / l < 0.035; });
function planCore(r: XY[], mods: FacadeMod[], mix: number[], size: 'S' | 'M' | 'L' = 'M', court: XY | null = null, splitAbove?: number, strictT = false, walls: [XY, XY][] = [], gs?: GridSys, torExt = true, so?: SecOpts): RulePlan {
  const W = CORR_W, SEC_MAX = secMaxLen(so);
  // 06.12: liftlar soni va sigʻimi qavatdan (ShNQ 2.08.01-24, 222, 224, 228-bandlar, 6-ilova); koʻrsatkich berilmagan (eski sinovlar) —
  // sukut 2 ta 630 kg (egasi 06.12; avvalgi xulq: joy boʻlsa 2)
  const LR: LiftRule = so?.floors != null && so.topZ != null
    ? liftRule({ floors: so.floors, topZ: so.topZ, floorArea: area(r) * 0.85, pref: so.lifts, floorH: so.floorH, popPerFloor: so.popPerFloor })
    : { n: 2, kg: [630, 630], fire: false, min: 1, calc: false, areaCap: null, src: 'qavat soni berilmagan — sukut 2 lift (630 kg)' };
  const LW = Math.max(LIFT, ...LR.kg.map(k => liftDim(k).w)), LDs = LR.kg.map(k => liftDim(k).d);   // lift ustuni eni (fasad boʻylab) va har liftning chuqurligi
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
    const remA = J.endA === 0 ? wa.u1 - J.bu1 : J.bu0 - wa.u0, eA = remA < 21 ? remA : 9;
    claims.push(J.endA === 0 ? { w: J.A, a: wa.u0, b: Math.min(wa.u1, grid(wa, J.bu1 + eA)), sec } : { w: J.A, a: Math.max(wa.u0, grid(wa, J.bu0 - eA)), b: wa.u1, sec });
    const eB = wb.L < 21 ? wb.L : 9;
    claims.push(J.baseB === 0 ? { w: J.B, a: wb.u0, b: Math.min(wb.u1, grid(wb, wb.u0 + eB)), sec } : { w: J.B, a: Math.max(wb.u0, grid(wb, wb.u1 - eB)), b: wb.u1, sec });
  }
  const parts: Part[] = [];
  wings.forEach((w, wi) => {
    const cl = claims.filter(c => c.w === wi).sort((x, y) => x.a - y.a);
    for (let k = 0; k + 1 < cl.length; k++) if (cl[k + 1].a - cl[k].b < 12) { const m = grid(w, (cl[k].b + cl[k + 1].a) / 2); cl[k].b = m; cl[k + 1].a = m; }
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
      const cOk = (k: EndKind, e: 0 | 1) => (k === 'free' && capW(w) === 0 && !blindEnd(e)) || (k === 'wall' && dTor <= 8.5 && nb === 1 && !blindEnd(e));   // 07.11: 16–17 m qanotda seksiyalar orasidagi devor uchida — avvalgi tartib (u yerda P/C reja zaxiraga tushardi); 12.11: ikki oraliqli (sayoz qanot) torets — faqat ochiq uchda (devor uchida qoʻshni kvartiralar zaxira rejaga tushardi)
      // yadro + har tomonda kamida bitta oraliq qolsin (kalta seksiyada — faqat bitta uchida, avval ochiq uch)
      const need0 = LIFT + 2.4 + STAIR_W + 0.2 + 3 * w.mw;
      const try2 = (n0: boolean, n1: boolean) => { const t0c = n0 ? p.ua + nb * w.mw : p.t0, t1c = n1 ? p.ub - nb * w.mw : p.t1; if ((n0 || n1) && t1c - t0c >= need0) { p.t0 = t0c; p.t1 = t1c; p.c0 = n0; p.c1 = n1; return true; } return false; };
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
  const SECS: { corr: XY[][]; stairs: XY[][]; lifts: XY[][]; halls: XY[][]; rooms: XY[][]; /** 06.12: berk fasad qismidagi yashovchilar omborlari */ ombor: XY[][]; /** 07.12: berk qismning 15 m² dan ortgan qoldigʻi (texnik, nuqson) */ waste: XY[][]; corner: boolean; entry?: XY[][] }[] = [];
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
  const blindCore = (S: (typeof SECS)[number], p: Part, w: Wing, lo: number, hi: number): boolean => {
    if (w.S > 18 || w.L < 12) return false;   // faqat odatiy ikki tomonlama qanot (chuqurlik ≤ 18 m): kvadratga yaqin / notekis boʻlakda avvalgi tartib
    const ax = axisV(w), hw = Math.max(HALL_W, ...LR.kg.map(k => liftDim(k).d >= 2.6 ? 2.1 : HALL_W));
    for (const side of [w.court, -w.court] as (1 | -1)[]) {
      const runs = blindRuns(w, side, lo, hi); if (!runs.length) continue;
      const R = runs.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0];
      const vIn = ax + side * W / 2, vF = side > 0 ? w.v1 : w.v0, d = Math.abs(vF - vIn);
      const vInO = ax - side * W / 2, vFO = side > 0 ? w.v0 : w.v1, dO = Math.abs(vFO - vInO);
      if (d < Math.max(LIFT, LDs[0] ?? 0) + 0.3 || dO < STAIR_D + 0.3) continue;
      const mid = (p.ua + p.ub) / 2;
      // nomzodlar: lift ustuni berk qator chetida, xoll undan tashqarida (ochiq modul); zaxira — xoll berk qator ichida
      type C = { uL0: number; uH0: number; open: boolean; cost: number };
      const cands: C[] = [];
      if (R[0] - lo >= hw - 0.05) cands.push({ uL0: R[0], uH0: R[0] - hw, open: true, cost: Math.abs(R[0] - mid) });
      if (hi - R[1] >= hw - 0.05) cands.push({ uL0: R[1] - LW, uH0: R[1], open: true, cost: Math.abs(R[1] - mid) });
      if (R[1] - R[0] >= LW + hw) { cands.push({ uL0: R[0], uH0: R[0] + LW, open: false, cost: 50 + Math.abs(R[0] - mid) }); cands.push({ uL0: R[1] - LW, uH0: R[1] - LW - hw, open: false, cost: 50 + Math.abs(R[1] - mid) }); }
      for (const c of cands.sort((x, y) => x.cost - y.cost)) {
        const uL1 = c.uL0 + LW, uH1 = c.uH0 + hw, hallLeft = c.uH0 < c.uL0;
        // zina qarshi tomonda, liftlar va xoll roʻparasida — zinadan chiqqan odam koridor orqali toʻgʻri lift oldiga. U yer ochiq (berk emas) va koridor ichida boʻlsin
        const uS0 = Math.min(c.uL0, c.uH0), uS1 = Math.max(uL1, uH1);   // zina katagi eni = lift ustuni + xoll (≈ 3,8 m): yadro ikkala tomonda bir oraliq, chetlari oʻqda (T1)
        if (uS0 < lo - 0.05 || uS1 > hi + 0.05) continue;
        if (blindRuns(w, -side as 1 | -1, uS0, uS1).length) continue;
        const sl = dO > LIFT + 1.4 + STAIR_D + MOD ? LIFT + 1.4 + STAIR_D : dO, vSO = vInO - side * sl;
        const st = inter([box(w, uS0, uS1, vInO, vSO)], [r]); if (!st.length || area(st[0]) < (uS1 - uS0) * sl * 0.9) continue;
        // liftlar: koridordan fasadga ustma-ust; sigʻmasa — ikkinchi ustun berk qator ichida (xolldan nari), baribir sigʻmasa — liftShort
        const col = (u0: number, u1: number, kgs: number[]): number => {
          let v = vIn, n = 0, ldLast = 0;
          for (const kg of kgs) { const ld = liftDim(kg).d; if (Math.abs(v - vIn) + ld + (n ? 0.3 : 0) > d + 1e-6) break; S.lifts.push(box(w, u0, u1, v, v + side * ld)); v += side * ld; ldLast = ld; n++; }
          if (n) { const rem = Math.abs(vF - v); if (rem >= 1.2) S.ombor.push(box(w, u0, u1, v, vF)); else if (rem > 0.05) S.lifts[S.lifts.length - 1] = box(w, u0, u1, v - side * ldLast, vF); }
          return n;
        };
        let placed = LR.n ? col(c.uL0, uL1, LR.kg) : 0, uL0x = c.uL0, uL1x = uL1;
        if (placed < LR.n) { const u2 = hallLeft ? uL1 : c.uL0 - LW; if (u2 >= R[0] - 0.05 && u2 + LW <= R[1] + 0.05) { const n2 = col(u2, u2 + LW, LR.kg.slice(placed)); if (n2) { placed += n2; uL0x = Math.min(uL0x, u2); uL1x = Math.max(uL1x, u2 + LW); } } }
        liftShort += Math.max(0, LR.n - placed);
        S.stairs.push(st[0]); if (sl < STAIR_LEN - 0.3) shortN++;
        if (sl < dO - 1.2) S.rooms.push(box(w, uS0, uS1, vSO, vFO));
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
    const ps = secParts(s), S: (typeof SECS)[number] = { corr: ps.flatMap(corrOf), stairs: [], lifts: [], halls: [], rooms: [], ombor: [], waste: [], corner: false };
    SECS.push(S); if (!ps.length) continue;
    const J = corners[s];
    if (J && wings[J.A].double && wings[J.B].double) {
      // burchak seksiyasi: yadro ichki burchakda — ikki koridor orasidagi chorakda; zina B qanotning hovli fasadida (kirish hovlidan)
      const A = wings[J.A], uR = J.endA === 0 ? J.bu1 : J.bu0, vR = J.sB > 0 ? A.v1 : A.v0, dirU = Math.sign(uR - J.uX) || 1;
      const qu0 = J.uX + dirU * W / 2, qv0 = axisV(A) + J.sB * W / 2;
      // qisqa qoʻlli burchak (seysmik kichik L, qoʻl ≤ ~6 m): ichki burchak yadrosi oʻrniga qanot oxiridagi (chok devori boʻyidagi) oddiy yadro — xoll koʻcha va hovli fasadiga chiqadi (egasi, 30.10, 1b)
      if (Math.abs(uR - qu0) >= 6.4 && Math.abs(vR - qv0) >= 4.0) {
        // 06.12: liftlar soni qavatdan (LR), sigʻmasa — kamroq (liftShort); fasad boʻylab qatorda, chuqurligi eng kattasi (1000 kg — 3,0 m)
        const LDc = Math.max(LIFT, ...LDs), fitsC = Math.max(0, Math.floor((Math.abs(uR - qu0) - 1.2) / LW + 1e-6));
        const nL = Math.min(LR.n, Math.max(LR.n ? 1 : 0, fitsC)); liftShort += LR.n - nL;
        // zina — burchak chorakda hovli fasadida; yonida xoll tasmasi hovliga chiqadi (skvoznoy kirish: koʻcha ↔ hovli, 30.10)
        // hovli fasadidagi boʻlak (B qanot hovli fasadi) — xoll: liftlar oldi va hovliga chiqish (skvoznoy kirish: koʻcha ↔ hovli, 30.10);
        // zina — chorakda, liftlar orqasida (koridorga tegadi); avval bu yerda zina, xoll esa ichkarida edi — hovliga chiqish yoʻq edi
        S.halls.push(...inter([box(A, qu0 - dirU * 0.02, uR, vR - J.sB * 0.02, vR + J.sB * STAIR_D)], [r]));
        // 07.11 (egasi: burchak seksiyasida zina va koridorga tabiiy yorugʻlik tushmaydi; ShNQ 2.08.01-24, 325, 168-bandlar): chorak ichki
        // burchakda — fasadga faqat nuqtada tegadi; zina katagi chorakdan tashqariga, A qanotning hovli fasadiga (ichki burchakdan keyin, 6 m)
        // chiqariladi — derazali; chorak — liftlar (fasad tomonda, 230-band: zina, xoll, koridor bilan oʻralgan) va lift oldi xolli;
        // B qanotdagi xoll tasmasi hovliga chiqadi (kirish va yoʻlak derazasi)
        // 08.11 (egasi: «zina shaxtasini fasad boʻylab emas, fasadga perpendikulyar — kamroq joy egallaydi»): katak doim tor tomoni
        // (2,8 m) bilan fasadda, marshlar fasadga perpendikulyar; uzunligi 5,7 m — koridorgacha qolgan oraliq xoll; chuqurlik 5,7 m dan
        // kam boʻlsa — koridorgacha (qisqa katak, «koʻrib chiqish»)
        const dQ = Math.abs(vR - qv0), SLc = STAIR_W, Ls = Math.min(dQ, STAIR_LEN), vS = dQ - Ls < 0.6 ? qv0 - J.sB * 0.02 : vR - J.sB * Ls;
        const outAt = (minRest: number) => inter([box(A, uR - dirU * 0.02, uR + dirU * SLc, vR, vS)], [r]).filter(q => area(q) > 0.9 * SLc * Math.abs(vR - vS) && Math.abs((dirU > 0 ? A.u1 : A.u0) - uR) - SLc >= minRest && ringOrtho(r));   // qiyshiq (≠ 90°) burchakda — zina chorakda qoladi (ponasimon kvartira, hoʻl xona choʻziladi)   // qanot qoʻli zinadan keyin ≥ 2 modul — oxirgi kvartira zina atrofida «L» boʻlib qolmasin
        // 05.12 (sinov 28): qisqa qoʻlli L (ichki burchakdan keyin 8 m) — zina chorakda derazasiz qolardi (325-band). Qoʻlda ikki oraliq
        // qolmasa — bitta oraliq (3,3 m) qolishi bilan ham zina fasadga chiqadi: zina katagining yorugʻligi meʼyor, kvartira oraliqlari — qulaylik
        const stairOut = outAt(6.6).length ? outAt(6.6) : outAt(MOD);
        if (stairOut.length && Math.abs(vS - qv0) > 0.05 && dQ - Ls >= 0.6) S.halls.push(box(A, uR - dirU * 0.02, uR + dirU * SLc, vS, qv0 - J.sB * 0.02));
        if (stairOut.length && Math.abs(vR - vS) < STAIR_LEN - 0.3) shortN++;
        if (stairOut.length) {
          S.stairs.push(stairOut[0]);
          for (let k = 0; k < nL; k++) S.lifts.push(box(A, qu0 + dirU * k * LW, qu0 + dirU * (k + 1) * LW, vR - J.sB * LDc, vR));
          S.halls.push(box(A, qu0 + dirU * (nL * LW - 0.02), uR + dirU * 0.02, vR - J.sB * LDc, vR));
        } else {
          for (let k = 0; k < nL; k++) S.lifts.push(box(A, qu0 + dirU * k * LW, qu0 + dirU * (k + 1) * LW, vR - J.sB * LDc, vR));
          S.stairs.push(box(A, qu0, uR, vR - J.sB * LDc, vR - J.sB * (LDc + STAIR_W)));
          if (nL * LW < Math.abs(uR - qu0) - 0.3) S.halls.push(box(A, qu0 + dirU * (nL * LW - 0.02), uR, vR - J.sB * LDc, vR));
        }
        const vH = stairOut.length ? vR - J.sB * LDc : vR - J.sB * (LDc + STAIR_W);
        if (Math.abs(vH - qv0) >= 1.5) S.rooms.push(box(A, qu0, uR, qv0 - J.sB * 0.02, vH)); else S.halls.push(box(A, qu0 - dirU * 0.02, uR, qv0 - J.sB * 0.02, vH));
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
    // 06.12: lift ustuni eni LW (630 kg — 2,2; 1000 kg — 2,4 m), lift shart boʻlmasa (≤ 4 qavat, 222-band) — ustun yoʻq
    const cwL = LR.n ? LW : 0, cw = Math.min(hi - lo, cwL + 2.4 + STAIR_W);   // liftlar | lift oldi (≥ lift chuqurligi) | zina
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
    const minW1 = (so?.topZ ?? 0) >= 28 - 1e-6 ? 4.5 : Math.max(4.5, MIN_AREA[1] / NET_OF_GROSS / Math.max(3, (w.S - W) / 2));
    const gap = (g: number, k: EndKind) => g > 0.3 && g < minW1 - 0.05 ? (k === 'wall' ? 60 : 50) : 0, hallDepth = (u: number) => Math.abs(facadeAt(u + (cwL + cw - STAIR_W) / 2) - vIn), deadEnd = (u: number) => hallDepth(u) > LIFT + 1.4 + STAIR_D + MOD + 0.5 ? 200 : 0;   // lift oldi xolli fasadga yetmaydi (qarshisi boshqa qanot ichi) — kirish/yorugʻlik yoʻq (30.10)
    // 05.11: C torets uchiga yopishgan yadro torets kvartirasiga ikkinchi oraliqni bermaydi — kamida 1,5 oraliq nari
    // (yadro bilan C uchi orasidagi bitta oraliq — aynan torets kvartirasining ikkinchi oraligʻi, tor boʻlak emas)
    const gC = (g: number, k: EndKind, c?: boolean) => !c ? gap(g, k) : g < w.mw * 0.9 ? 45 : Math.abs(g - w.mw) < 0.6 ? 0 : gap(g - w.mw, k);
    // 06.12 (2-PR, evac): eng uzoq kvartira eshigidan (koridor uchi — lo / hi) zina eshigigacha ≤ 12 m (28 m va undan baland bino — 175-band)
    // yoki ≤ 25 m (174-band, 7-jadval); zina yadroning boshida (us0 = uc0) — oshgan har metr uchun 30 (deraza yoʻqotish 10 dan ustun)
    const hi28 = (so?.topZ ?? 0) >= 28 - 1e-6, farMax = hi28 ? 12 : 25, evacPen = (u: number) => { const uS = u + STAIR_W / 2; return Math.max(0, Math.max(uS - lo, hi - uS) - farMax) * (hi28 ? 100 : 30); };   // ≥ 28 m — 175-band qatʼiy (tor boʻlak jarimasi 60 dan ustun); < 28 m — 174-band TALQIN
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
    S.stairs.push(box(w, us0, us1, vIn, vOut));
    const column = (u0: number, u1: number, kgs: number[]): number => {
      let v = vIn, n = 0, ldLast = 0;
      for (const kg of kgs) { const ld = liftDim(kg).d; if (Math.abs(v - vIn) + ld + (n ? 0.3 : 0) > d + 1e-6) break; S.lifts.push(box(w, u0, u1, v, v + side * ld)); v += side * ld; ldLast = ld; n++; }
      // 07.12: liftlar orqasidagi qoldiq (≥ 1,2 m) — texnik emas, lift oldi xollining davomi (fasadgacha — deraza; q-texnik «musor» emas)
      if (n) { const rem = Math.abs(vOut - v); if (rem >= 1.2) S.halls.push(box(w, u0 - 0.02, u1 + 0.02, v - side * 0.02, vOut)); else if (rem > 0.05) S.lifts[S.lifts.length - 1] = box(w, u0, u1, v - side * ldLast, vOut); }
      return n;
    };
    let placed = LR.n ? column(ul0, ul1, LR.kg) : 0;
    if (placed < LR.n && hi - lo >= cw + LW + 0.01 && uc0 + cw + LW <= hi + 0.01) { const n2 = column(ul1, ul1 + LW, LR.kg.slice(placed)); if (n2) { ul1 += LW; placed += n2; } }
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
  const blockers = SECS.flatMap(S => [...S.corr, ...S.stairs, ...S.lifts, ...S.halls, ...S.rooms, ...S.ombor, ...S.waste]);
  const secMop = SECS.map(S => union([...S.corr, ...S.halls]));
  // yadro egallagan oraliqlar (qanot, tomon) — tasmani uzadi
  const ivOf = (w: Wing, side: number, qs: XY[][]): [number, number][] => qs.flatMap(q => inter([q], [w.ring])).filter(q => area(q) > 0.5 && (vOf(w, cen(q)) - axisV(w)) * side > 0).map(q => { const us = q.map(p => uOf(w, p)); return [Math.min(...us), Math.max(...us)] as [number, number]; });
  const coreIv = (w: Wing, side: number): [number, number][] => ivOf(w, side, SECS.flatMap(S => [...S.stairs, ...S.lifts, ...S.halls, ...S.rooms]));
  // 06.12: berk qismdagi omborlar — tasmadan ayiriladi, lekin yadro oraligʻi (oʻqsiz boʻlak) emas: ularning ichidan oʻqlar odatdagidek oʻtadi
  const omborIv = (w: Wing, side: number): [number, number][] => ivOf(w, side, SECS.flatMap(S => [...S.ombor, ...S.waste]));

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
    const hard: number[] = [w.u0, w.u1, ...ps.flatMap(p => [p.ua, p.ub]), ...cm.flatMap(c => c)].sort((x, y) => x - y).filter((u, i, a) => i === 0 || u - a[i - 1] > 0.3);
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
      const E = side === cSide ? cExt : side === oSide ? oExt : {};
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
  const winOf = (ring: XY[]) => mods.map((m, i) => ({ m, i })).filter(({ m }) => { if (m.blind) return false; const c: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy) || 1; return pointIn([c[0] - dy / l * 0.4, c[1] + dx / l * 0.4], ring); }).map(x => x.i);
  const front = (ring: XY[]) => winOf(ring).reduce((t, i) => t + Math.hypot(mods[i].b[0] - mods[i].a[0], mods[i].b[1] - mods[i].a[1]), 0);
  const door = (a: RuleApt) => sharedAny(a.ring, secMop[a.sec] ?? []).len >= 0.9;
  const lit = (ring: XY[]) => { const f = front(ring); return f > 0 && area(ring) / f <= MAX_DEPTH; };
  const ok = (a: RuleApt) => door(a) && lit(a.ring) && area(a.ring) >= (a.torets ? TOR_STUDIO : MIN_AREA[1] / NET_OF_GROSS);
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
        const u = union([apts[c.j].ring, a.ring]); if (u.length !== 1 || area(u[0]) > target(4) * 1.35 || !lit(u[0])) continue;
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
      const big = a.area > (splitAbove ?? target(4) * 1.15), ugly = !shapeOk(a.ring), mg = merged.has(a) && area(a.ring) / (obb2(a.ring).L * obb2(a.ring).S) < 0.9; if (!big && !ugly && !mg) continue;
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
  const rest: XY[][] = [];
  // yakuniy saralash: yorugʻlik chegarasi 10 % yumshoq (qiyshiq uchdagi kvartira 10,7 m chuqurlik uchun texnikka aylanmasin)
  const okFinal = (a: RuleApt) => { if (!SECS[a.sec]?.stairs.length) return ok(a); const f = front(a.ring); return door(a) && area(a.ring) >= (a.torets ? TOR_STUDIO : MIN_AREA[1] / NET_OF_GROSS) && f > 0 && area(a.ring) / f <= MAX_DEPTH * 1.1; };   // zinasiz (arka ustidagi) boʻlakda — avvalgi qatʼiy qoida
  for (let i = apts.length - 1; i >= 0; i--) if (!okFinal(apts[i])) { rest.push(apts[i].ring); apts.splice(i, 1); }
  // 5.13 (ShNQ 2.01.02-04): seksiya qavatida kvartiralar > 500 m² — ikkinchi evakuatsiya zinasi. Birinchi zinadan eng uzoq,
  // koridorga tegib turgan kvartiraning koridor tomonidan zina oʻrni olinadi (qolgani kvartira boʻlib qolsa — kvartira, aks holda qoldiq)
  SECS.forEach((S, si) => {
    const aA = apts.filter(a => a.sec === si).reduce((t, a) => t + area(a.ring), 0); if (aA <= 500 || S.stairs.length >= 2 || !S.stairs.length) return;
    const c0 = cen(S.stairs[0]), mop = secMop[si];
    const cand = apts.map((a, i) => ({ a, i, d: Math.hypot(cen(a.ring)[0] - c0[0], cen(a.ring)[1] - c0[1]) })).filter(x => x.a.sec === si && sharedAny(x.a.ring, mop).len >= STAIR_W).sort((x, y) => y.d - x.d);
    // 07.11 (ShNQ 2.08.01-24, 325, 168-bandlar): ikkinchi zina avval koridordan fasadgacha (derazali) — kvartira chuqurligi ≤ 7,5 m boʻlsa;
    // bunday joy topilmasa — avvalgidek koridor yonida STAIR_W × STAIR_D
    const openTouch = (q: XY[]) => mods.some(m => !m.blind && sharedAny([m.a, m.b, [(m.a[0] + m.b[0]) / 2 + (m.b[1] - m.a[1]) * 0.01, (m.a[1] + m.b[1]) / 2 - (m.b[0] - m.a[0]) * 0.01]], [q]).len >= 0.9);
    for (const full of [true, false]) { let done = false;
    for (const { a, i } of cand) {
      // koridor bilan umumiy eng uzun qirra: uning birinchi zinadan uzoq uchida STAIR_W × STAIR_D
      let best: { p: XY; q: XY; l: number } | null = null;
      for (let k = 0; k < a.ring.length; k++) { const p = a.ring[k], q = a.ring[(k + 1) % a.ring.length], l = sharedAny([p, q, p], mop).len; if (l >= STAIR_W && (!best || l > best.l)) best = { p, q, l }; }
      if (!best) continue;
      let { p, q } = best; if (Math.hypot(p[0] - c0[0], p[1] - c0[1]) > Math.hypot(q[0] - c0[0], q[1] - c0[1])) [p, q] = [q, p];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
      let nx = -uy, ny = ux; const mid: XY = [q[0] - ux * STAIR_W / 2 + nx * 0.5, q[1] - uy * STAIR_W / 2 + ny * 0.5]; if (!pointIn(mid, a.ring)) { nx = -nx; ny = -ny; }
      const dMax = Math.max(...a.ring.map(z => (z[0] - q[0]) * nx + (z[1] - q[1]) * ny)), SD = full ? dMax + 0.02 : STAIR_D;
      // 06.12: chuqurlik chegarasi 7,5 → 9 m (17–18 m qanot, 7,7–8,2 m tasma): katak uzunroq — maydoncha kengroq, zina fasadda derazali (168-band);
      // avval bunday tasmada zina koridor yonidagi 2,8 × 2,8 kemtik boʻlib, qoʻshni kvartira L shaklga tushardi (umumiy xona 34 m²)
      if (full && (dMax < STAIR_D || dMax > 9.0)) continue;
      // 06.12 (bitta seksiya 42 m — ikkinchi zina endi odatiy): kesim konstruktiv oʻqda (T1) — zina uchidan eng yaqin oʻqgacha
      // (≥ 2,8 m, ≤ 7,6 m); oʻq zinadan uzoqroq (karkas 5,65–7,4 m oraligʻi) boʻlsa — oraliqning qolgani texnik xona (zina yonida)
      const w2 = wings[a.wing], uq = w2 ? uOf(w2, q) : 0, sgn = w2 ? (Math.sign(uOf(w2, p) - uq) || 1) : 1;
      const axT = w2 && SS && wLines[a.wing]?.length ? wLines[a.wing].map(x => (x - uq) * sgn).filter(t => t >= STAIR_W - 0.05 && t <= 7.6).sort((x, y) => x - y)[0] : undefined;
      const cutW = axT ?? STAIR_W, techW = cutW - STAIR_W >= 1.2 ? cutW - STAIR_W : 0, stW = cutW - techW;
      const st: XY[] = [[q[0] - ux * stW, q[1] - uy * stW], q, [q[0] + nx * SD, q[1] + ny * SD], [q[0] - ux * stW + nx * SD, q[1] - uy * stW + ny * SD]];
      const stIn = inter([st], [a.ring]); if (!stIn.length || area(stIn[0]) < stW * Math.min(SD, dMax) * 0.9) continue;
      if (full && !openTouch(stIn[0])) continue;
      const tq: XY = [q[0] - ux * stW, q[1] - uy * stW], tech: XY[][] = techW ? inter([[[tq[0] - ux * techW, tq[1] - uy * techW], tq, [tq[0] + nx * SD, tq[1] + ny * SD], [tq[0] - ux * techW + nx * SD, tq[1] - uy * techW + ny * SD]]], [a.ring]).filter(z => area(z) > 1) : [];
      const restA = diff([a.ring], [stIn[0], ...tech], 'none').sort((x, y) => area(y) - area(x));
      const na: RuleApt = { ...a, ring: restA[0] ?? a.ring, area: restA[0] ? area(restA[0]) : 0, rooms: 0 };
      // 08.11: fasadgacha zina kvartirani yoʻqotmasin — qolgan qismi kvartira boʻlib qolmasa, keyingi nomzod
      if (full && !(restA[0] && ok(na) && na.area >= 36 && obb2(restA[0]).S >= 5.2)) continue;   // qolgan qismi toʻla kvartira (ichki reja sigʻsin)
      S.stairs.push(stIn[0]); S.rooms.push(...tech);
      if (restA[0] && ok(na)) apts[i] = na; else { apts.splice(i, 1); if (restA[0]) rest.push(restA[0]); }
      for (const z of restA.slice(1)) if (area(z) > 0.5) rest.push(z);
      done = true; break;
    }
    if (done) break; }
  });
  // yongʻin devorlari (seksiyalar orasida)
  const fireWalls: XY[][] = [];
  for (const p of parts) { const w = wings[p.wing]; if (p.k0 === 'wall') fireWalls.push(box(w, p.ua, p.ua + 0.1, w.v0, w.v1)); if (p.k1 === 'wall') fireWalls.push(box(w, p.ub - 0.1, p.ub, w.v0, w.v1)); }
  const sections: RuleSection[] = SECS.map((S, s) => ({ mop: secMop[s], stairs: S.stairs, lifts: S.lifts, apts: apts.map((a, i) => a.sec === s ? i : -1).filter(i => i >= 0), corridorLen: S.corr.reduce((t, q) => t + area(q), 0) / W, corner: S.corner, ...(S.entry?.length ? { entry: S.entry } : {}) }));
  const mop = secMop.flat(), stairs = SECS.flatMap(S => S.stairs), lifts = SECS.flatMap(S => S.lifts);
  const rooms: PlanRoom[] = SECS.flatMap((S, s) => [...S.rooms.map(q => ({ ring: q, kind: 'texnik' as RoomKind, sec: s, door: cen(q) })), ...S.ombor.map(q => ({ ring: q, kind: 'ombor' as RoomKind, sec: s, door: cen(q) })), ...S.waste.map(q => ({ ring: q, kind: 'texnik' as RoomKind, sec: s, door: cen(q) }))]);
  const plan: RulePlan = { kind: wings.every(w => w.double) ? 'ikki' : wings.every(w => !w.double) ? 'bir' : 'aralash', stairs, lifts, mop, apts, sections, fireWalls, rest, rooms, corridorLen: Math.max(0, ...sections.map(s => s.corridorLen)), corridorW: W };
  if (shortN) plan.shortStairs = shortN;
  plan.liftRule = LR; if (liftShort) plan.liftShort = liftShort; plan.secMax = SEC_MAX;
  // 12.11: torets kvartirasi xonalari soni miksdagi eng katta turdan oshmaydi (masalan, faqat 2 xonali miks — P/C ham 2 xonali)
  { const kM = mix.reduce((m, v, i) => (v > 0 ? i + 1 : m), 0); if (kM > 0 && kM < 3) plan.kMax = kM; }
  if (SS) { plan.axisLines = wings.flatMap((w, wi) => wLines[wi].map(u => [P(w, u, w.v0), P(w, u, w.v1)] as [XY, XY])); plan.axisCores = wings.flatMap((w, wi) => wCores[wi].map(([c0, c1]) => [[P(w, c0, w.v0), P(w, c0, w.v1)], [P(w, c1, w.v0), P(w, c1, w.v1)]] as [[XY, XY], [XY, XY]])); }
  plan.rest.push(...diff([r], [...mop, ...stairs, ...lifts, ...apts.map(a => a.ring), ...rest, ...fireWalls, ...rooms.map(q => q.ring)], 'none').filter(q => area(q) > 1.5));
  finishPlan(plan, mods, size);
  return plan;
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
    const front = (q: XY[]) => winsIn(q, mods).reduce((t, i) => t + Math.hypot(mods[i].b[0] - mods[i].a[0], mods[i].b[1] - mods[i].a[1]), 0);
    const bad = (q: XY[]) => area(q) < 28 || front(q) <= 0 || area(q) / front(q) > MAX_DEPTH;
    for (let g = 0; g < 4 && zs.length > 1; g++) {
      const i = zs.findIndex(z => bad(z.ring)); if (i < 0) break;
      const j = i === zs.length - 1 ? i - 1 : i === 0 ? 1 : (area(zs[i - 1].ring) <= area(zs[i + 1].ring) ? i - 1 : i + 1);
      const u = union([zs[i].ring, zs[j].ring]); if (u.length !== 1) break;
      zs[Math.min(i, j)] = { ring: u[0], k: Math.max(zs[i].k, zs[j].k) }; zs.splice(Math.max(i, j), 1);
    }
    for (const z of zs) { if (area(z.ring) >= 28) apts.push(mk(z.ring, z.k)); else rest.push(z.ring); }
  }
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

const winsIn = (ring: XY[], mods: FacadeMod[]) => mods.map((m, i) => ({ m, i })).filter(({ m }) => { if (m.blind) return false; const c: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy) || 1; return pointIn([c[0] - dy / l * 0.4, c[1] + dx / l * 0.4], ring); }).map(x => x.i);
const secOfRing = (pl: RulePlan, ring: XY[], fallback: number) => { let bs = fallback, bl = -1; pl.sections.forEach((s, k) => { const l = sharedAny(ring, s.mop).len; if (l > bl + 0.01) { bl = l; bs = k; } }); return bs; };
/**
 * Kvartiralarning hosila maydonlari: maydon, derazalar, xonalar soni (maydonga koʻra, derazalardan koʻp emas), eshik
 * (oʻz seksiyasi MOP i bilan eng uzun umumiy chegara), sanuzel, xona boʻlinmalari; seksiyalar roʻyxati. Tahrirdan keyin ham chaqiriladi.
 */
export function finishPlan(plan: RulePlan, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M', keepRooms = false): RulePlan {
  for (const a of plan.apts) { const q = despike(a.ring); if (q.length !== a.ring.length) { a.ring = q; a.area = area(q); } }
  const target = (k: number) => AREA[size][Math.max(1, Math.min(4, k))];
  for (const a of plan.apts) {
    a.sec = secOfRing(plan, a.ring, a.sec);
    a.area = area(a.ring); a.mods = winsIn(a.ring, mods);
    const byArea = a.area <= (target(1) + target(2)) / 2 ? 1 : a.area <= (target(2) + target(3)) / 2 ? 2 : a.area <= (target(3) + target(4)) / 2 ? 3 : 4;
    if (!a.rooms || (!keepRooms && Math.abs(target(a.rooms) - a.area) > 0.2 * target(a.rooms))) a.rooms = byArea;
    a.rooms = Math.max(1, Math.min(a.rooms, a.mods.length));   // har yashash xonasi derazali
    // 05.11: C/L torets kvartirasida bitta deraza oraligʻi dahliz (koridor qoldigʻi) yonida qoladi — xonalar derazadan bitta kam
    // 05.11 (egasi, 20:30): uch (P/C) kvartirasi — 2x/3x
    if (a.torets) a.rooms = Math.max(1, Math.min(a.rooms, a.mods.length - 1, plan.kMax ?? 3));
    // 06.12 (2-PR, q-xona): xonalar soni 1-jadvalga sigʻsin — «3 xonali 55,9 m²» boʻlmaydi (34-band)
    a.rooms = roomsFit(a.area, a.rooms);
    const sd = doorEdge(a.ring, plan.sections[a.sec]?.mop ?? plan.mop, a.mods.map(i => mods[i]).filter(Boolean), !!a.torets); a.door = sd.mid; a.doorLen = sd.best;
    a.wet = wetZone(a.ring, a.door);
    a.walls = roomWalls(a, mods);
  }
  for (const q of plan.rooms) { q.sec = secOfRing(plan, q.ring, q.sec); q.door = sharedAny(q.ring, plan.sections[q.sec]?.mop ?? plan.mop).mid; }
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
  const sections = pl.sections.map(s => ({ ...s, mop: s.entry?.length ? union([...s.mop, ...s.entry]) : s.mop }));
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
  for (const q of n.rooms) q.door = sharedAny(q.ring, n.sections[q.sec]?.mop ?? mop).mid;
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
  const n = clone(pl); n.apts[i].rooms = k; n.apts[i].walls = roomWalls(n.apts[i], mods); return { ok: true, plan: n };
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
export interface PlanEditLocal { apts: { ring: XY[]; rooms: number; inner?: InnerOv }[]; rooms: { ring: XY[]; kind: RoomKind }[] }
export function applyEdit(pl: RulePlan, e: PlanEditLocal, mods: FacadeMod[], size: 'S' | 'M' | 'L' = 'M'): RulePlan {
  const n: RulePlan = { ...pl, apts: e.apts.map(a => ({ rooms: a.rooms, ring: a.ring, area: area(a.ring), door: cen(a.ring), mods: [], wet: [], walls: [], wing: 0, sec: 0, ...(a.inner ? { inner: { ...a.inner } } : {}) })), rooms: e.rooms.map(q => ({ ring: q.ring, kind: q.kind, sec: 0, door: cen(q.ring) })), sections: pl.sections.map(s => ({ ...s })) };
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
export function planChecks(pl: RulePlan, h: number, mods: FacadeMod[] = []): PlanCheck[] {
  const secs = pl.sections.length ? pl.sections : [{ mop: pl.mop, stairs: pl.stairs, lifts: pl.lifts, apts: pl.apts.map((_, i) => i), corridorLen: pl.corridorLen, corner: false }];
  const secOf = (i: number) => secs.find(s => s.apts.includes(i));
  // kirish: seksiya MOP + 1-qavat xolli tashqi (berk boʻlmagan) fasad modullariga qayerda tegadi — ikki yoʻnalish (≥ 120° farq) kerak
  // burchak boʻlmasi: ikki qoʻshni tomoni berk (chok) — koʻcha va hovli fasadlari 120° dan kam farq qiladi; hovliga chiqish qoʻshni boʻlma xolli orqali (tekshiruv qoʻllanmaydi)
  const difAz = (a: number, b: number) => Math.abs(((a - b + 180) % 360 + 360) % 360 - 180);
  const openAz = mods.filter(m => !m.blind).map(m => m.az), twoSided = openAz.some(a => openAz.some(b => difAz(a, b) >= 60));
  const entryNa = !mods.length || !twoSided;
  const entryBad = entryNa ? [] : secs.filter(sc => {
    if (!sc.apts.length) return false;
    const rings = [...sc.mop, ...((sc as RuleSection).entry ?? [])], azs: number[] = [];
    for (const m of mods) { if (m.blind) continue; const seg: XY[] = [m.a, m.b, [(m.a[0] + m.b[0]) / 2 + (m.b[1] - m.a[1]) * 0.01, (m.a[1] + m.b[1]) / 2 - (m.b[0] - m.a[0]) * 0.01]]; if (sharedAny(seg, rings).len >= 0.9) azs.push(m.az); }
    const dif = (a: number, b: number) => Math.abs(((a - b + 180) % 360 + 360) % 360 - 180);   // 0..180
    return !azs.some(a => azs.some(b => dif(a, b) >= 60));   // burchak seksiyasida hovli fasadi koʻchaga perpendikulyar (90°) — ikki tomonlama sanaladi (30.10)
  });
  const noStair = secs.filter(s => s.apts.length && !s.stairs.length).length;   // kvartirali seksiyada zina yoʻq — mos emas (kichik boʻlaklar: 15 × 15 qanot)
  const noDoor = pl.apts.filter((a, i) => sharedAny(a.ring, secOf(i)?.mop ?? []).len < 0.9).length;
  const noWin = pl.apts.filter(a => !a.mods.length).length;
  const fr = (a: RuleApt) => a.mods.reduce((t, i) => t + (mods[i] ? Math.hypot(mods[i].b[0] - mods[i].a[0], mods[i].b[1] - mods[i].a[1]) : MOD), 0);
  const deep = pl.apts.map(a => a.area / Math.max(0.1, fr(a))), maxDeep = Math.max(0, ...deep), dark = deep.filter(d => d > MAX_DEPTH + 0.05).length;
  let overlap = 0; for (let i = 0; i < pl.apts.length; i++) for (let j = i + 1; j < pl.apts.length; j++) overlap += inter([pl.apts[i].ring], [pl.apts[j].ring]).reduce((s, q) => s + area(q), 0);
  const big = secs.map(s => totalArea(pl, s.apts)), over = big.filter((A, k) => A > 500 && secs[k].stairs.length < 2).length;
  const perSec = secs.map(s => s.apts.length), maxPer = Math.max(0, ...perSec);
  // 05.11: kvartira eshigi (koridor bilan umumiy qirra oʻrtasi) → zina katagi eshigi (koridor bilan umumiy qirra); yoʻlak boʻylab — Manhetten masofasi
  // 07.12: zina katagining MOP bilan umumiy qirralari bir nechta boʻlishi mumkin (koridor + liftlar orqasidagi xoll) — eshik sifatida
  // kvartira eshigiga eng yaqini olinadi (avval eng uzun umumiy qirra — xoll tomoni — olinib masofa 2–3 m ga oshib ketardi)
  const stairDoors = (q: XY[], mop: XY[][]): XY[] => {
    const out: XY[] = [];
    for (let k = 0; k < q.length; k++) {
      const p = q[k], n = q[(k + 1) % q.length], L = Math.hypot(n[0] - p[0], n[1] - p[1]); if (L < 1e-6) continue;
      const ux = (n[0] - p[0]) / L, uy = (n[1] - p[1]) / L;
      for (const b of mop) for (let j = 0; j < b.length; j++) {
        const r = b[j], t = b[(j + 1) % b.length];
        if (Math.abs((r[0] - p[0]) * uy - (r[1] - p[1]) * ux) > 0.12 || Math.abs((t[0] - p[0]) * uy - (t[1] - p[1]) * ux) > 0.12) continue;
        const t1 = (r[0] - p[0]) * ux + (r[1] - p[1]) * uy, t2 = (t[0] - p[0]) * ux + (t[1] - p[1]) * uy, lo = Math.max(0, Math.min(t1, t2)), hi = Math.min(L, Math.max(t1, t2)); if (hi - lo < 0.5) continue;
        const m = (lo + hi) / 2; out.push([p[0] + ux * m, p[1] + uy * m]);   // umumiy qism oʻrtasi (butun qirra oʻrtasi emas)
      }
    }
    return out.length ? out : [cen(q)];
  };
  // kvartira eshigi — finishPlan/doorEdge tanlagan oʻrin (koridor tomonidagi devor), MOP bilan eng uzun umumiy qirra emas (u xoll tomoniga tushib masofani oshirardi)
  const far = Math.max(0, ...pl.apts.map((a, i) => { const s = secOf(i), mop = s?.mop ?? pl.mop, d = a.door; const sc = (s?.stairs ?? pl.stairs).flatMap(q => stairDoors(q, mop)); return sc.length ? Math.min(...sc.map(c => Math.abs(d[0] - c[0]) + Math.abs(d[1] - c[1]))) : 0; }));
  // ShNQ 2.08.01-24: 173-band — derazasiz yoʻlakda eng uzoq kvartira eshigidan zinagacha ≤ 12 m; 174-band — yoʻlakda deraza yoki tutun chiqarish
  // klapani boʻlsa 7-jadvalning «boshi berk yoʻlak» ustuni (I, II olovbardoshlik, CO — 25 m; daraja sukuti TALQIN); 175-band — 28 m va undan baland binoda ≤ 12 m
  const evacOk = far <= 12.05 ? true : h < 28 && far <= 25.05 ? null : false;
  const rest = pl.rest.reduce((t, q) => t + area(q), 0);
  // 07.11 (egasi: «koridorga umuman insolyatsiya qilinmayapti — tabiiy yorugʻlik kerakmi?»): ShNQ 2.08.01-24, 325-band — zinapoya kataklari
  // (kvartira ichidagidan tashqari) tabiiy yoritiladi; 168-band — 28 m gacha uyda har qavatda tashqi devorda derazasi bor L1 zinapoya.
  // Fasad moduli (koʻr emas) zina katagi bilan ≥ 0,9 m umumiy boʻlsa — deraza bor deb olinadi
  const openSeg = (m: FacadeMod): XY[] => [m.a, m.b, [(m.a[0] + m.b[0]) / 2 + (m.b[1] - m.a[1]) * 0.01, (m.a[1] + m.b[1]) / 2 - (m.b[0] - m.a[0]) * 0.01]];
  const winLen = (rs: XY[][]) => mods.filter(m => !m.blind).reduce((t, m) => { const e = sharedAny(openSeg(m), rs); return t + (e.len >= 0.9 ? e.len : 0); }, 0);
  const stairsAll = secs.flatMap(sc => sc.apts.length ? sc.stairs : []);
  const darkStairs = mods.length ? stairsAll.filter(q => winLen([q]) < 0.9).length : 0;
  // 325, 328-bandlar — «yoʻlakli turdagi» binolarda umumiy yoʻlak tabiiy yoritiladi, deraza yuzasi ≥ pol yuzasining 1/16.
  // TALQIN: 173-band seksiyada derazasiz xollga ruxsat beradi (eng uzoq kvartira eshigidan zinagacha ≤ 12 m) — shunday seksiya
  // «seksiya turi»; masofa > 12 m boʻlsa — «yoʻlakli tur» (174-band ham yoʻlakda deraza talab qiladi). Deraza balandligi 1,5 m — ANDOZA
  const WIN_H = 1.5;
  const farOf = (sc: (typeof secs)[number]) => Math.max(0, ...sc.apts.map(i => { const a = pl.apts[i], d = a.door; const st = sc.stairs.flatMap(q => stairDoors(q, sc.mop)); return st.length ? Math.min(...st.map(c => Math.abs(d[0] - c[0]) + Math.abs(d[1] - c[1]))) : 0; }));
  const corrSecs = secs.filter(sc => sc.apts.length && farOf(sc) > 12.05);
  const corrBad = mods.length ? corrSecs.filter(sc => { const fl = sc.mop.reduce((t, q) => t + area(q), 0); return winLen(sc.mop) * WIN_H < fl / 16 - 1e-6; }) : [];
  const corrRatio = corrSecs.map(sc => { const fl = sc.mop.reduce((t, q) => t + area(q), 0); return fl > 0 ? winLen(sc.mop) * WIN_H / fl : 0; });
  const ratioTxt = corrRatio.map(x => x > 0 ? '1:' + Math.round(1 / x) : '0').join(' / '), nStairs = stairsAll.length;
  // 07.12 (egasi): berk tutashuv (qoʻshni seksiya devori fasad boʻylab) uzunligi — yadro (lift ustuni + xoll ≈ 3,8 m) va ≤ 15 m² ombor
  // (≈ 2,2 m) dan ortsa, qolgani «musor» — bu hajm bosqichi (5-qadam) masalasi: seksiya burchakli qilinadi (choʻzilmasdan), ortiqcha
  // qism qoʻshni seksiyaga beriladi (u choʻzilmasa) yoki ochiq qoladi; qoʻshni boʻlmasa va joy yetsa — alohida seksiya
  const blindLen = (() => { let best = 0, cur = 0, dir: XY | null = null; for (const m of mods) { const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy); if (l < 1.2) continue; const u: XY = [dx / l, dy / l], same = !!dir && Math.abs(dir[0] * u[0] + dir[1] * u[1]) > 0.98; if (m.blind) { cur = same ? cur + l : l; dir = u; best = Math.max(best, cur); } else { cur = 0; dir = null; } } return best; })();
  const BERK_MAX = 6.5;
  return [
    ...(mods.length ? [{ id: 'berk', title: 'Berk tutashuv (qoʻshni seksiya devori) uzunligi', ok: blindLen <= BERK_MAX ? true : null, value: blindLen ? `eng uzuni ≈ ${f1(blindLen)} m` : 'berk tutashuv yoʻq', norm: `≤ ${f1(BERK_MAX)} m (yadro + ≤ 15 m² ombor); uzunroq — seksiya burchakli, ortiqcha qism qoʻshni seksiyaga yoki ochiq qoladi (5-qadam)`, source: 'Rejalash qoidasi (egasi, 07.12); ShNQ 2.08.01-24, 334-band (berk devorda yashash xonasi yoʻq)' } as PlanCheck] : []),
    { id: 'mop', title: 'Har kvartiraga eshik oʻz seksiyasi koridoridan', ok: noDoor === 0 && overlap < 0.5, value: noDoor ? `${noDoor} ta kvartiraga MOP dan kirish yoʻq` : `${pl.apts.length} / ${pl.apts.length}, boshqa kvartira orqali kirish yoʻq`, norm: 'kirish → zina-lift → koridor → kvartira', source: 'Rejalash qoidasi (evakuatsiya yoʻli faqat umumiy joylar orqali)' },
    { id: 'win', title: 'Har kvartirada deraza', ok: noWin === 0, value: noWin ? `${noWin} ta derazasiz` : 'hammasida', norm: 'har yashash xonasi fasadda', source: 'Rejalash qoidasi; insolyatsiya — SanQvaN 0102-25, 94–95' },
    { id: 'light', title: 'Kvartira chuqurligi (maydon / deraza fasadi)', ok: dark === 0, value: dark ? `${dark} ta qorongʻi kvartira` : `eng chuquri ≈ ${f1(maxDeep)} m`, norm: `≤ ${f1(MAX_DEPTH)} m (TAXMIN)`, source: 'Rejalash qoidasi; xona chuqurligi ≤ 6 m — SanQvaN 0102-25, 97-band' },
    { id: 'sec', title: 'Seksiyalar va kvartiralar soni seksiyada', ok: maxPer <= 8 ? true : null, value: `${secs.length} seksiya; seksiyada ${perSec.join(' / ')} kvartira`, norm: `bitta zina-lift yadroli seksiya ≤ ${pl.secMax ? f1(pl.secMax) : '—'} m (eshikdan zinagacha ${h >= 28 ? '12' : '25'} m + chetki kvartira); ≤ 8 kvartira — tavsiya`, source: 'ShNQ 2.08.01-24, 173–175-bandlar, 7-jadval; Strelka katalogi (≤ 8 kvartira — tavsiya)' },
    // 06.12 (egasi, 4-talab): liftlar soni qavatdan — 222 (13 m), 224 + 6-ilova (jadval), 228 (> 28 m — yongʻin lifti), 3-izoh (hisob)
    { id: 'liftn', title: 'Liftlar soni va sigʻimi', ok: !pl.liftRule ? null : pl.liftShort ? null : pl.liftRule.calc ? null : true,
      value: !pl.liftRule ? `${pl.lifts.length} ta (minora rejasi — jadval bilan solishtirilmagan)` : `${pl.liftRule.n} ta${pl.liftRule.kg.length ? ` (${pl.liftRule.kg.join(' + ')} kg)` : ''}${pl.liftRule.fire ? ', bittasi yongʻin lifti' : ''}${pl.liftShort ? `; ${pl.liftShort} tasi yadroga sigʻmadi — koʻrib chiqish` : ''}${pl.liftRule.traffic ? `; hisob: aylanma ${pl.liftRule.traffic.rtt} s, interval ${pl.liftRule.traffic.interval} s, 5 daq. ${pl.liftRule.traffic.hc5pct} % (${pl.liftRule.traffic.pop} kishi)` : ''}`,
      norm: '≤ 9 qavat — 1; 10–16 — 2 (qavatda kvartiralar ≤ 600 / 500 m², aks holda hisob); yuqori qavat poli < 13 m — lift shart emas; > 28 m — bittasi yongʻin lifti', source: pl.liftRule?.src ?? 'ShNQ 2.08.01-24, 222, 224, 228-bandlar, 6-ilova' },
    { id: 'corr', title: 'Umumiy koridor eni', ok: pl.corridorW >= 1.2, value: `${f1(pl.corridorW)} m`, norm: '≥ 1,2 m', source: 'ShNQ 2.01.02-04, 5.27' },
    { id: 'lift', title: 'Lift oldi maydonchasi eni', ok: pl.corridorW >= 1.6, value: `${f1(pl.corridorW)} m`, norm: '≥ 1,6 m', source: 'ShNQ 2.01.02-04, 5.31' },
    { id: 'stairs', title: 'Evakuatsiya zinalari (seksiya boʻyicha)', ok: over === 0 && noStair === 0, value: `${noStair ? `${noStair} seksiyada zina yoʻq; ` : ''}seksiya qavatida kvartiralar ≈ ${big.map(A => Math.round(A)).join(' / ')} m²`, norm: '> 500 m² — kamida 2 ta zina; ≤ 500 m² — 1 ta (> 15 m da kvartirada avariya chiqishi, 5.20)', source: 'ShNQ 2.01.02-04, 5.13' },
    { id: 'len', title: 'Umumiy koridor uzunligi', ok: pl.corridorLen <= 60, value: `eng uzuni ≈ ${Math.round(pl.corridorLen)} m`, norm: '> 60 m — 2-tur yongʻinga qarshi toʻsiq bilan boʻlinadi', source: 'ShNQ 2.01.02-04, 5.25' },
    { id: 'h28', title: 'Tutunsiz zina', ok: h > 28 ? null : true, value: `yuqori qavat ≈ ${Math.round(h)} m`, norm: h > 28 ? '> 28 m — tutunsiz zina (Н1) kerak' : '≤ 28 m — oddiy zina', source: 'ShNQ 2.01.02-04, 5.40' },
    // kirish (egasi, 30.10): har seksiya xolli (1-qavatda skvoznoy kirish bilan) kamida ikki qarama-qarshi fasadga — koʻcha va hovli — chiqadi
    { id: 'kirish', title: 'Kirish: koʻcha va hovli tomondan', ok: entryBad.length ? false : entryNa ? null : true, value: entryBad.length ? `${entryBad.length} seksiya faqat bir tomonga chiqadi` : entryNa ? (mods.length ? 'burchak boʻlmasi — ochiq fasadlar bir tomonda; hovliga chiqish qoʻshni boʻlma orqali' : 'fasad modullari berilmagan') : `${secs.length} seksiya — ikki tomonlama`, norm: 'seksiya xolli (skvoznoy kirish) ikki qarama-qarshi fasadga chiqadi', source: 'Rejalash qoidasi (Strelka, «Kirish guruhi»)' },
    { id: 'evac', title: 'Eng uzoq kvartira eshigidan zinagacha (boshi berk yoʻlak)', ok: evacOk, value: `≈ ${f1(far)} m`, norm: h >= 28 ? '≤ 12 m (28 m va undan baland bino)' : evacOk === null ? '≤ 12 m derazasiz yoʻlakda; yoʻlakda deraza yoki tutun chiqarish klapani boʻlsa ≤ 25 m (I, II daraja, CO — TALQIN)' : '≤ 12 m derazasiz yoʻlakda (deraza yoki tutun chiqarish klapani bilan ≤ 25 m)', source: 'ShNQ 2.08.01-24, 172–175-bandlar, 7-jadval' },
    { id: 'stairlight', title: 'Zinapoya katagining tabiiy yoritilishi', ok: !mods.length || !stairsAll.length ? null : darkStairs ? false : pl.shortStairs ? null : true, value: !mods.length ? 'fasad modullari berilmagan' : !stairsAll.length ? 'zina yoʻq' : darkStairs ? 'zina katagi tashqi devorga chiqmaydi (derazasiz)' : pl.shortStairs ? 'zina katagi fasadda, lekin marsh uzunligi 5,7 m dan kam — koʻrib chiqish' : `zina katagi tashqi devorda derazali: ${nStairs} ta`, norm: h < 28 ? 'har qavatda tashqi devorda deraza (L1 zinapoya)' : 'tabiiy yoritilgan zinapoya katagi; > 28 m — tutunsiz zina turi ShNQ 2.01.02-04 boʻyicha (TALQIN)', source: h < 28 ? 'ShNQ 2.08.01-24, 325, 168-bandlar' : 'ShNQ 2.08.01-24, 325-band' },
    { id: 'corrlight', title: 'Umumiy yoʻlakning tabiiy yoritilishi', ok: !mods.length ? null : corrBad.length ? false : true, value: !mods.length ? 'fasad modullari berilmagan' : !corrSecs.length ? 'seksiya turi — derazasiz xoll (eshikdan zinagacha ≤ 12 m)' : corrBad.length ? 'yoʻlakli seksiyada yoʻlak derazasi pol yuzasining 1:16 dan kam' : `yoʻlakli seksiya: deraza / pol ${ratioTxt}`, norm: 'yoʻlakli turda deraza yuzasi ≥ pol yuzasining 1:16 (deraza balandligi 1,5 m — ANDOZA); seksiya turida (eshikdan zinagacha ≤ 12 m) derazasiz xollga ruxsat — TALQIN', source: 'ShNQ 2.08.01-24, 325, 328, 173, 174-bandlar' },
    ...(rest > 3 ? [{ id: 'rest', title: 'Kvartiraga aylanmagan maydon (texnik)', ok: rest < 15 ? true : null, value: `≈ ${Math.round(rest)} m²`, norm: 'kam boʻlsin', source: 'Rejalash qoidasi' } as PlanCheck] : []),
  ];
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
