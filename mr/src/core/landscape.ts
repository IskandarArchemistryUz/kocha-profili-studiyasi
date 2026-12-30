/**
 * Hovli obodonlashtirish — turar joy kvartali (parseli) ichida avtomatik:
 *  · binolar atrofida 3 m trotuar (otmostka va kirish yoʻllari);
 *  · ShNQ 2.07.01-23, 89-band 4-jadval maydonchalari: bolalar 0,7 m²/kishi (binodan ≥ 10 m), kattalar dam olishi 0,1 (≥ 6 m),
 *    sport 2,0 (≥ 10 m), xoʻjalik 0,3 (≥ 20 m); 91-band — birlashtirilsa ≥ 150 m²;
 *  · qolgan qismi — maysa va daraxtlar (binodan ≥ 5 m, 485-band 35-jadval; turar joydan ≥ 10 m — SanQvaN 0102-25, 103-band);
 *  · ichki yoʻlak — hovli boʻylab halqa (2 m).
 * Yashillik balansi: 86-band — koʻp kvartirali turar joy zonasi yashil hududi (maktab/MTM uchastkalarisiz) ≥ 30 % (01/2-15 tahriri, 06.04.2026; avval 25 %);
 * 87-band — maydonchalar va yoʻlaklar uchastkaning 30 % idan oshmasa yashil hududga qoʻshiladi.
 * Bu sxema — eskiz: aniq joylashtirish loyihachining qarori.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import { bLevels } from './levels';
import type { Building, Garage, LngLat, Project, Ring } from './doc';
import { bkBuk, bkDunyo, bkKontNuqta, bkShakl } from './bkshakl';
import { frame, area, signedArea, type XY } from './geo';
import { Bins, cen } from './parkgeo';
import { ringDist } from './mlpark';
import { computePlan, corridor, safeUnion, pointIn, offsetLine } from './plan';
import { profileById } from './profiles';
import { fireMouths, reachCarriage, crossing, carriageOf, FIRE_TURN, type FireMouth } from './firelink';
/** ogʻiz ichkarisidagi toʻgʻri davomi uzunligi uchun (yumaloqlash radiusi bilan bir xil) */
const FIRE_R_IN = 6;
import { limitZones } from './limits';
import { projNorm } from './projnorm';
import { pnUA, withPN } from './plannorm';
import { uaPeople, uaPlayCap, uaFireAllSides, UA_FIRE, UA_GAP, UA_TREE_WALL } from './uanum';
import { mtmCapacity } from './derive';
import { fireNet, joinNet, netSplit, uBends, lowLanes, lowNeed, lowRepair, lowSides, routeNet } from './firenet';
import { fireSpace, type FireSpace } from './fireroute';
import { fireOutlines, type Outline } from './firefacade';
import { buildPlanarGraph, extractFacadeDemands, selectFireSubgraph, measureFireGraphQuality, graphToSegments } from './firegraph';
import { useDef, resShare } from './uses';
import { inset, clean } from './generator';
import { sportPark, type SportItem } from './sportpark';
import { playKit, type KitPart } from './playkit';
import { MTM, mtmGroups, MTM_M2 } from './mtmrule';

/**
 * Ochiq joylar eskizi (generator): park — halqa va diagonal yoʻlaklar, markazda maydoncha, daraxtlar toʻri (9 m);
 * skver/maydon — markazda qoplama maydon (kvartalning ~45 %), chetlarida daraxt qatorlari, qolgani maysa; sport — maydonchalar.
 * 86-bandda yashil hudud balansiga kiradi (yashil kvartal butunlay). Eskiz — loyihachi aniqlashtiradi.
 */
function openSpace(blk: { rings: XY[][]; area: number; use: string; centroid: XY }, bi: number): Yard | null {
  const outer = clean(blk.rings[0], 4); if (outer.length < 3 || blk.area < 400) return null;
  const B: Polygon = [close(outer)], c = blk.centroid;
  let paving: MultiPolygon = [], paths: MultiPolygon = [];
  const play: Yard['play'] = [];
  if (blk.use === 'yashil') {
    const loop = inset(outer, Math.min(6, Math.sqrt(blk.area) * 0.08));
    if (loop) paths.push(...corridor([...loop, loop[0]], 1.25));
    // diagonallar: markazdan halqaning har 2-chi uchiga
    if (loop) loop.forEach((p, i) => { if (i % 2 === 0) paths.push(...corridor([c, p], 1)); });
    const R = Math.max(5, Math.min(14, Math.sqrt(blk.area) * 0.09)), circ: XY[] = []; for (let k = 0; k < 20; k++) circ.push([c[0] + Math.cos(k / 20 * Math.PI * 2) * R, c[1] + Math.sin(k / 20 * Math.PI * 2) * R]);
    paving = [[close(circ)]];
  } else if (blk.use === 'maydon') {
    const pl = inset(outer, Math.sqrt(blk.area) * 0.16); if (pl) paving = [[close(clean(pl, 3))]];
  }
  // sport (31.10): stadion / futbol, yopiq majmua, basseyn, kortlar va workout — standart oʻlchamlarda (core/sportpark); atrofida yoʻlak halqasi
  const sport: SportItem[] = blk.use === 'sport' ? sportPark(outer, blk.area) : [];
  if (sport.length) { const loop = inset(outer, 2.5); if (loop) paths.push(...corridor([...loop, loop[0]], 1.25)); }
  const taken: MultiPolygon = play.length || sport.length ? safeUnion([...play.map(p => [close(p.ring)] as Polygon), ...sport.map(q => [close(q.lines.length && (q.k === 'basseyn') ? q.lines[0].slice(0, -1) : q.ring)] as Polygon)]) : [];
  const clipB = (m: MultiPolygon) => m.length ? tryOp(() => polygonClipping.intersection(m, B), [] as MultiPolygon) : [];
  paving = clipB(paving); paths = clipB(paths.length ? safeUnion(paths) : []);
  const green = tryOp(() => polygonClipping.difference(B, ...[paving, paths, taken].filter(m => m.length)), [B]);
  const gR = toMP(green), pR = toMP(paving), trees: XY[] = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of outer) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const step = blk.use === 'yashil' ? 9 : blk.use === 'himoya' ? 6 : 7;   // himoya — zich daraxt-buta tasmasi (2.19)
  for (let x = x0 + 4; x < x1; x += step) for (let y = y0 + 4; y < y1; y += step) {
    const p: XY = [x + ((Math.round(y) * 7) % 3) - 1, y + ((Math.round(x) * 5) % 3) - 1];
    if (!gR.some(q => pointIn(p, q))) continue;
    if (blk.use === 'maydon' && !pR.some(q => ringD(p, q[0]) < 6)) continue;   // skver: daraxtlar maydon chetida qator
    if (ringD(p, outer) < 2.5) continue;
    if (sport.length && taken.some(poly => pointIn(p, [open(poly[0])]) || ringD(p, open(poly[0])) < 3)) continue;
    trees.push(p);
  }
  return { block: bi, paving: pR, green: gR, paths: toMP(paths), play, trees, ...(sport.length ? { sport } : {}), areas: { block: blk.area, paving: mpArea(paving), green: mpArea(green), play: play.reduce((t, q) => t + q.area, 0), paths: mpArea(paths) } };
}

export const PLAY_NORM = { bolalar: 0.7, kattalar: 0.1, sport: 2.0, xojalik: 0.3 };
/**
 * 21.12.2026 — Ukraina loyihasi: ДБН Б.2.2-12:2019 (Зміна № 1), табл. 6.4, m²/kishi, soʻzma-soʻz: «Для ігор дітей дошкільного і молодшого
 * шкільного віку — 0,7»; «Для відпочинку дорослого населення — 0,2»; «Для занять фізкультурою* — 2,0/0,2».
 * * «За наявності озелененої зони з майданчиками для занять фізкультурою їхню площу в межах прибудинкових територій слід передбачати за
 * нормою 0,2 м2 на одну особу у разі дотримання нормативу зелених насаджень обмеженого користування 6 м2 на одну особу».
 * sportMin — shu shartli qiymat. Xoʻjalik maydonchasi (примітка 2) — «можна облаштовувати», majburiy emas: avtomatik qoʻyilmaydi.
 */
export const UA_PLAY_NORM = { bolalar: 0.7, kattalar: 0.2, sport: 2.0, sportMin: 0.2 };
/** UA: maydonchadan uygacha, m. Sport — табл. 6.4, примітка 1 (10–40 m) quyi chegarasi; bolalar va kattalar — jadvalda masofa yoʻq, ANDOZA */
const UA_PLAY_D = UA_GAP.sport;
/** UA past uylar (≤ 3 qavat): maydonchalar umumiy hududda, butun loyiha aholisiga bitta — kvartallar boʻyicha navbat bilan (п. 6.1.36) */
interface PlayQuota { rest: number; sport: number; sportMin: number }
/** maydoncha turlari: 4-jadval + «tajriba» (maktabning oʻquv-tajriba uchastkasi, MTM bogʻi) */
export type PlayKind = keyof typeof PLAY_NORM | 'tajriba';
const RES_USES = new Set(['turar', 'aralash', 'yakka']);   // 02.11: «Yakka uylar» zonasida ham uchastka, bogʻ va panjara (egasi: «uchastkasi koʻrinmayapti»)
/**
 * Maktab va MTM uchastkasi zonalari (andoza, eskiz): maktab — sport zonasi (kortlar, yugurish), boshlangʻich sinflar oʻyin maydoni,
 * dam olish, oʻquv-tajriba bogʻi, xoʻjalik; MTM — guruh maydonchalari (qum, soyabon, jihoz), sport, bogʻ, xoʻjalik.
 * Ulushlar — erkin hududdan, binodan masofa (minD) — taxminiy; aniq tarkib — ShNQ 2.08 (taʼlim binolari) va topshiriq.
 * ShNQ 2.07.01-23, 4-jadval 1-izoh: mavzedagi katta yoshdagilar sport maydonchalari maktab sport maydonlari bilan birlashtiriladi.
 */
/** n — maydonchalar soni (har biri alohida), a — har birining aniq maydoni (m²); boʻlmasa — ulush va chegara */
type Zone = { kind: PlayKind; minD: number; share: number; cap: number; n?: number; a?: number };
const SOCIAL_ZONES: Record<'maktab' | 'mtm', Zone[]> = {
  maktab: [{ kind: 'sport', minD: 6, share: 0.3, cap: 4500 }, { kind: 'tajriba', minD: 6, share: 0.08, cap: 1200 }, { kind: 'bolalar', minD: 8, share: 0.08, cap: 900 }, { kind: 'kattalar', minD: 6, share: 0.05, cap: 400 }, { kind: 'xojalik', minD: 10, share: 0.03, cap: 300 }],
  mtm: [{ kind: 'bolalar', minD: 6, share: 0.4, cap: 4000 }, { kind: 'sport', minD: 8, share: 0.12, cap: 900 }, { kind: 'tajriba', minD: 6, share: 0.06, cap: 400 }, { kind: 'xojalik', minD: 10, share: 0.04, cap: 200 }],
};

/** 06.11 (c62): MTM uchastkasi zonalari — guruhlar soni bino maydonidan (5-ilova: 33 m²/oʻrin), maydonchalar — ANDOZA (social.ts, MTM) */
export function mtmZones(gfa: number, /** Ukraina: sigʻim uchastkadan (ДБН Б.2.2-12, дод. Е.4) */ uaCap?: number): Zone[] {
  const cap = uaCap ?? Math.floor(gfa / MTM_M2 + 1e-6), g = mtmGroups(Math.max(1, cap));
  return [{ kind: 'bolalar', minD: 4, share: 0, cap: MTM.play, n: g, a: MTM.play }, { kind: 'sport', minD: 6, share: 0, cap: MTM.sport, n: Math.max(1, Math.ceil(cap / 150)), a: MTM.sport },
    { kind: 'tajriba', minD: 6, share: 0.06, cap: 400 }, { kind: 'xojalik', minD: 10, share: 0, cap: MTM.xojalik, a: MTM.xojalik }];
}
/** soyabon: maydonchaning bir chetida (uzun tomoni boʻylab), andoza 6 × 4 m, maydonchadan 0,5 m ichkarida */
export function canopyOf(r: XY[]): XY[] {
  const xs = r.map(p => p[0]), ys = r.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0;
  const [cl, cs] = MTM.canopy, a = Math.min(cl, (W >= H ? W : H) - 1), b = Math.min(cs, (W >= H ? H : W) * 0.45);
  return W >= H ? [[x0 + W - 0.5 - a, y0 + H - 0.5 - b], [x0 + W - 0.5, y0 + H - 0.5 - b], [x0 + W - 0.5, y0 + H - 0.5], [x0 + W - 0.5 - a, y0 + H - 0.5]]
    : [[x0 + W - 0.5 - b, y0 + H - 0.5 - a], [x0 + W - 0.5, y0 + H - 0.5 - a], [x0 + W - 0.5, y0 + H - 0.5], [x0 + W - 0.5 - b, y0 + H - 0.5]];
}

export interface Entry { kind: 'arka' | 'oraliq' | 'podyezd'; p: XY; d: XY; w?: number }
export interface Yard {
  /** kvartal indeksi (computePlan blocks) */
  block: number;
  paving: XY[][][]; green: XY[][][]; paths: XY[][][];
  play: { kind: PlayKind; ring: XY[]; need: number; area: number; kit?: KitPart[]; /** 05.11: bolalar + kattalar birlashtirilgan (91-band: ≥ 150 m²) */ comb?: true; /** 06.11 (c62): MTM guruh maydonchasi soyaboni (ANDOZA) */ canopy?: XY[] }[];
  /** 31.10: maktab / MTM uchastkasi — turar joy hovlisi hisoblariga (86-band balansi, 4-jadval maydonchalari) kirmaydi */
  social?: 'maktab' | 'mtm';
  trees: XY[];
  /** 08.12 (H2): grunt yupqa — inshoot ustidan olingan daraxtlar soni (core/landscape.soilTrees) */
  treesOff?: number;
  /** hovliga kirishlar (genplanda): arka, binolar oraligʻi (torets orasidan), podyezd — p nuqta, d hovli tomon yoʻnalish (birlik) */
  entries?: Entry[];
  /** yongʻin-qutqaruv yoʻlagi hovlida (faqat kerak boʻlsa): lane — qoplama, w — eni, d — devorgacha (ichki chetidan), hmax — eng baland bino */
  fire?: { lane: XY[][][]; w: number; d: number; hmax: number; area: number; /** 18.12: graf tarmogʻida boshi berk uch yoʻq — aylanish maydonchasi kerak emas */ through?: boolean; /** 19.12: keng yashil alleya — butun eni yongʻin mashinasi uchun yuk koʻtaradi; axis boʻylab w — qattiq qoplama, qolgani mustahkamlangan maysa */ alley?: { band: XY[][][]; axis: [XY, XY] }[];
    /** 07.11 (c69): kvartal chetidagi ogʻizlar; cross — trotuar/yashil tasma orqali qatnov qismigacha oʻtish; curbs — pasaytirilgan bordyur;
     *  turns — boshi berk boʻlak uchida aylanish maydonchasi; unreached — loyiha koʻchasi tomonida qatnov qismiga yetmagan ogʻizlar soni */
    mouths?: FireMouth[]; cross?: XY[][][]; curbs?: [XY, XY][]; turns?: XY[][][]; unreached?: number; /** graf tarmogʻining yakka uchlari: u — tashqariga yoʻnalish, mouth — koʻchaga chiqish, aks holda boshi berk */ ends?: FireEnd[] };
  /** past qavatli uylar uchastkalari chegarasi (devor / panjara) — 31.10 */
  fences?: XY[][];
  /** uchastkalar ichidagi bezak (ekin pushtalari) — maydonchalardan tashqari */
  kit?: KitPart[];
  /** sport hududi inshootlari (31.10): stadion, maydonlar, basseyn, yopiq majmua */
  sport?: SportItem[];
  areas: { block: number; paving: number; green: number; play: number; paths: number };
  /** 31.10: stilobat tomi landshafti — tom sathi (yerdan, m) va stilobat binosi id */
  z?: number; roofOf?: string;
  /** yongʻin-qutqaruv texnikasi rampasi (yerdan stilobat tomiga): ring — rejadagi izi, lo — pastki (yer) uchi oʻrtasi, hi — yuqori uchi */
  ramp?: Ramp;
}
export interface Ramp { ring: XY[]; lo: XY; hi: XY; len: number; w: number; slope: number; h: number; /** stilobat ichiga qaragan normal */ n: XY; /** stilobat ichida (tashqarida sigʻmadi) */ inside: boolean }
/**
 * Rampa nishabi — ShNQ 2.07.01-23, 20-jadval (turar joy hududlaridagi mahalliy koʻchalar) va 22-jadval (oʻtish yoʻllari):
 * «uzunasiga eng katta qiyalik» — 80. Jadval sarlavhasida «фоиз» deb berilgan, lekin 80 % boʻlishi mumkin emas — manba
 * (SNiP 2.07.01-89*) da ‰, yaʼni 8 %. Birlik ShNQ 2.07.06-24, 13-ilova, 1-jadval bilan tasdiqlangan: «eng katta boʻylama
 * nishablik, ‰» — 50 km/soat 80 ‰, 40 km/soat 90 ‰, 30 km/soat 100 ‰. Qattiqrogʻi — 80 ‰ (0,08) qabul qilindi.
 */
export const RAMP_SLOPE = 0.08;

const close = (r: XY[]): [number, number][] => [...r, r[0]].map(p => [p[0], p[1]]);
const open = (r: [number, number][]): XY[] => r.slice(0, -1).map(p => [p[0], p[1]] as XY);
const mpArea = (mp: MultiPolygon) => mp.reduce((s, p) => s + p.reduce((t, r, k) => t + (k ? -1 : 1) * area(open(r)), 0), 0);
const toMP = (mp: MultiPolygon): XY[][][] => mp.map(p => p.map(open));
/** yongʻin yoʻlagi kesib oʻtadigan tor tirqishning eng katta eni, m — ANDOZA (bir qatorli mavjud yoʻlak) */
const SLIT_MAX = 6;
/** H < 28 m binoda yoʻlak chetidan devorgacha, m (675-band: 5–8 m) */
const LOW_OFF = [5.5, 5.05];
export interface FireEnd { p: XY; u: XY; mouth: boolean }
const SLIT = new WeakMap<XY[][], XY[][]>();
/**
 * 19.12: uchastka konturida mavjud tor yoʻlaklar (≤ 6 m) tirqish boʻlib kesilgan boʻlsa, yongʻin yoʻlagi har tirqishda uzilib, u yerda
 * soxta «koʻchaga chiqish» paydo boʻlardi. Yoʻlak hisobida bunday tirqish yopiladi (kontur kengaytirib-toraytiriladi): yoʻlak uni kesib
 * oʻtadi, ogʻiz faqat haqiqiy chetda. Tirqishsiz kvartalda — oʻsha halqalarning oʻzi.
 */
export function fillSlits(rings: XY[][]): XY[][] {
  const hit = SLIT.get(rings); if (hit) return hit;
  let out = rings; const R = rings[0], k = SLIT_MAX / 2 + 0.05;
  // tez tekshiruv: tirqish — bir-biriga yaqin, teskari yoʻnalgan ikki chet; kontur 8 uchdan kam boʻlsa yoʻq
  if (R.length >= 8) {
    const B = rings.map(close) as Polygon, mm = (m: MultiPolygon) => m.map(p => p.map(r => r.map(q => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000] as XY)) as Polygon);
    const wide = tryOp(() => mm(safeUnion([[close(R)] as Polygon, ...corridor([...R, R[0]], k)])), [] as MultiPolygon);
    if (wide.length) {
      const W = open(wide.reduce((a, b) => (area(open(a[0])) > area(open(b[0])) ? a : b))[0]);
      const back = tryOp(() => polygonClipping.difference([close(W)] as Polygon, corridor([...W, W[0]], k)), [] as MultiPolygon);
      const fill = (back.length ? tryOp(() => polygonClipping.difference(back, [close(R)] as Polygon), [] as MultiPolygon) : []).filter(p => area(open(p[0])) >= 20);
      if (fill.length) {
        const u = tryOp(() => safeUnion([B, ...mm(fill).flatMap(p => [p, ...corridor([...open(p[0]), open(p[0])[0]], 0.06)])]), [] as MultiPolygon);
        if (u.length) { const m = u.reduce((a, b) => (area(open(a[0])) > area(open(b[0])) ? a : b)).map(open); out = [m[0], ...m.slice(1).filter(h => area(h) >= 20)]; }
      }
    }
  }
  SLIT.set(rings, out); return out;
}
const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };
const ringD = (p: XY, r: XY[]) => { let m = Infinity; for (let i = 0; i < r.length; i++) m = Math.min(m, segD(p, r[i], r[(i + 1) % r.length])); return m; };
const tryOp = <T>(f: () => T, fb: T): T => { try { return f(); } catch { return fb; } };
/** Koordinatalarni 1 mm ga yaxlitlash — polygon-clipping «Unable to complete output ring» xatosidan keyin qayta urinish uchun */
const snapMP = (g: Polygon | MultiPolygon, q: number): MultiPolygon => {
  const mp = (typeof g[0][0][0] === 'number' ? [g as Polygon] : g as MultiPolygon);
  return mp.map(p => p.map(r => r.map(pt => [Math.round(pt[0] / q) * q, Math.round(pt[1] / q) * q] as [number, number])));
};
/**
 * 18.11 (egasi: «ikkinchi blok hovlisida yashil uchastkalar va yongʻin yoʻllari koʻrinmayapti»): katta kvartalda polygon-clipping
 * brauzer yigʻmasida «Unable to complete output ring» bilan yiqilardi → hovli boʻsh (free = []) → kvartal hovlisiz qolardi.
 * Endi: toʻgʻridan-toʻgʻri → 1 mm / 1 cm yaxlitlab → ketma-ket ayirish; hammasi yiqilsa — fb.
 */
function diffSafe(a: Polygon | MultiPolygon, rest: (Polygon | MultiPolygon)[], fb: MultiPolygon): MultiPolygon {
  try { return polygonClipping.difference(a, ...rest); } catch { /* qayta urinish */ }
  for (const q of [1e-3, 1e-2]) { try { return polygonClipping.difference(snapMP(a, q), ...rest.filter(x => x.length).map(x => snapMP(x, q))); } catch { /* */ } }
  try { let cur: MultiPolygon = snapMP(a, 1e-3); for (const x of rest) { if (!x.length) continue; try { cur = polygonClipping.difference(cur, snapMP(x, 1e-3)); } catch { /* bu qismsiz */ } } return cur; } catch { return fb; }
}

/** Toʻrtburchak maydoncha: markaz, oʻlcham (kvadratga yaqin, eni ≤ 40 m) */
const rectAt = (c: XY, a: number): XY[] => { const w = Math.min(40, Math.sqrt(a * 1.5)), h = a / w; return [[c[0] - w / 2, c[1] - h / 2], [c[0] + w / 2, c[1] - h / 2], [c[0] + w / 2, c[1] + h / 2], [c[0] - w / 2, c[1] + h / 2]]; };

let memo: { k: unknown[]; v: Yard[] } | null = null;
const landKey = (doc: Project): unknown[] => [doc.site, doc.buildings, doc.streets, doc.zones, doc.parcels, doc.garages, doc.origin, doc.settings.m2PerPerson, doc.settings.netToGross, doc.settings.aptNet, doc.keepRings, doc.limits, doc.settings.soil, doc.siteEdges, projNorm(doc)];
export function landscape(doc: Project): Yard[] {
  const k = landKey(doc);
  if (memo && memo.k.every((x, i) => x === k[i])) return memo.v;
  const v = withPN(projNorm(doc), () => landscapeRaw(doc)); memo = { k, v }; return v;
}
/** 18.11 (T2b): keshda boʻlsa — natija, boʻlmasa null (hisoblamaydi; sahna Web Worker natijasini kutadi) */
export function landscapeCached(doc: Project): Yard[] | null {
  if (!memo) return null; const k = landKey(doc); return memo.k.every((x, i) => x === k[i]) ? memo.v : null;
}
/** 18.11 (T2b): Web Worker da hisoblangan natijani shu hujjat uchun keshga qoʻyish — keyingi sinxron chaqiruvlar (meʼyorlar, varaqlar) qayta hisoblamaydi */
export function primeLandscape(doc: Project, v: Yard[]): void { memo = { k: landKey(doc), v }; }
/** Qavariq qobiq (avtoturargoh maydoni yaxlit — joylar orasidagi kichik boʻshliqlarga maydoncha tushmaydi) */
function hull(P: XY[]): XY[] {
  const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: XY[] = [], up: XY[] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
/**
 * 22.12: yer usti avtoturargoh hovlida — har yaxlit turargoh (joylar, yoʻlaklar, orolchalar) alohida qobiq: turargohlar orasi hovlida qoladi (avval bitta
 * qobiq butun hovlini yopardi). Kirish yoʻli (Garage.drive) — alohida: maydoncha va daraxt tushmaydi, lekin yongʻin yoʻlagi undan oʻta oladi.
 */
const PARK = new WeakMap<Garage, { at: string; lots: XY[][]; roads: XY[][] }>();
function parkShapes(g: Garage, origin: LngLat): { lots: XY[][]; roads: XY[][] } {
  const at = origin.join(), m = PARK.get(g); if (m?.at === at) return m;
  const fr = frame(origin), L = (qs: Ring[] = []) => qs.map(r => r.map(fr.toLocal)), W = L(g.aisles), dr = new Set(g.drive), A = W.filter((_, i) => !dr.has(i)), S = L(g.stalls), B = new Bins(A);
  const id = A.map((_, i) => i), root = (i: number): number => id[i] === i ? i : (id[i] = root(id[i])); A.forEach((a, i) => { for (const j of B.hits(a, -0.2)) id[root(j)] = root(i); });
  const P = new Map<number, XY[]>(), put = (k: number, q: XY[]) => { const x = P.get(k); if (x) x.push(...q); else P.set(k, [...q]); };
  A.forEach((a, i) => put(root(i), a));
  for (const q of S) { let k = B.hits(q, -0.2)[0] ?? -1, d = Infinity; if (k < 0) A.forEach((a, i) => { const v = ringDist(q, a); if (v < d) { d = v; k = i; } }); put(k < 0 ? -1 : root(k), q); }
  for (const q of L(g.islands)) { const k = B.hits(q, -0.2)[0]; if (k !== undefined) put(root(k), q); }
  const v = { at, lots: [...P.values()].map(hull), roads: W.filter((_, i) => dr.has(i)) }; PARK.set(g, v); return v;
}
function landscapeRaw(doc: Project): Yard[] {
  const fr = frame(doc.origin), plan = computePlan(doc), out: Yard[] = [];
  const bl = doc.buildings.map(b => ({ b, r: b.footprint.map(fr.toLocal) }));
  // saqlanadigan mavjud binolar — hovlida toʻsiq (trotuar, daraxt va maydonchalar ularga tushmaydi); aholi hisobiga kirmaydi
  for (const r of Object.values(doc.keepRings ?? {})) bl.push({ b: { id: '', footprint: r, floors: 0, nonRes: 0, use: 'texnik' } as unknown as Building, r: r.map(fr.toLocal) });
  const sig = (r: XY[]) => r.map(p => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`).join(';');
  // 12.12: yongʻin yoʻlagi ogʻizlari loyiha koʻchalariga va uchastka chegarasiga bogʻliq (pruneMouths) — hovli keshi ham
  const stSig = doc.streets.map(s => `${s.profile}:${sig(s.axis.map(fr.toLocal))}`).join('#') + '|' + (doc.site ? sig(doc.site.rings[0].map(fr.toLocal)) : '') + '|' + (doc.siteEdges ?? '');
  const eluSig = doc.limits?.length ? [...limitZones(doc).elu, ...limitZones(doc).yopiq].map(p => sig(p[0])).join('#') : '';
  // UA past uylar loyihasi: qolgan maydoncha talabi (oldingi kvartallarga joylangani ayiriladi)
  const uaP = projNorm(doc) === 'UA', resid = bl.filter(x => x.b.id && x.b.floors > 0 && resShare(x.b.use, x.b.nonRes) > 0), uaShared = uaP && resid.length > 0 && resid.every(x => x.b.floors <= 3);
  const popAll = uaShared ? peopleOf(doc, resid) : 0;
  const uaHomes = uaP ? doc.buildings.filter(b => b.floors > 0).map(b => sig(b.footprint.map(fr.toLocal))).join('#') : '';
  const quotaNow = (): PlayQuota | undefined => {
    if (!uaShared) return undefined;
    let r = 0, s = 0; for (const y of out) if (!y.social) for (const q of y.play) { if (q.kind === 'sport') s += q.area; else r += q.area; }
    return { rest: Math.max(0, popAll * (UA_PLAY_NORM.bolalar + UA_PLAY_NORM.kattalar) - r), sport: Math.max(0, popAll * UA_PLAY_NORM.sport - s), sportMin: Math.max(0, popAll * UA_PLAY_NORM.sportMin - s) };
  };
  const parkAll = doc.garages.filter(g => g.kind === 'yer_usti' && g.stalls?.length).map(g => parkShapes(g, doc.origin));
  plan.blocks.forEach((blk, bi) => {
    const quota = quotaNow(), bsig = `${uaP ? `UA${doc.settings.aptNet}/${uaHomes}${quota ? `${quota.rest.toFixed(1)},${quota.sport.toFixed(1)},${quota.sportMin.toFixed(1)}` : ''}|` : ''}${blk.use}|${blk.rings.map(sig).join('/')}|${eluSig}|${stSig}`;   // 04.11: ELU zonasi kvartalda qoladi — yard keshi unga bogʻliq
    if (blk.use === 'yashil' || blk.use === 'himoya' || blk.use === 'maydon' || blk.use === 'sport') { const y = cached(`o|${bsig}`, () => openSpace(blk, bi)); if (y) out.push({ ...y, block: bi }); return; }
    if (blk.use === 'maktab' || blk.use === 'mtm') {
      // 31.10 (egasi: «maktab va MTM hududlari landshafti»): uchastka zonalari — andoza (zonalar maydoni meʼyor matnidan emas)
      const ownS = bl.filter(x => !x.b.z0 && x.b.floors > 0 && pointIn(x.r.reduce((s2, p) => [s2[0] + p[0] / x.r.length, s2[1] + p[1] / x.r.length] as XY, [0, 0] as XY), blk.rings));
      const kind = blk.use as 'maktab' | 'mtm';
      // 06.11 (c62): MTM — har guruhga alohida oʻyin maydonchasi soyabon bilan (ANDOZA), guruhlar soni bino sigʻimidan (5-ilova, 33 m²/oʻrin);
      // bino yoʻq boʻlsa — uchastka zonalari chizilmaydi (boʻsh maydonda «bogʻcha» koʻrinishi chalgʻitadi)
      if (kind === 'mtm' && !ownS.length) return;
      const zones = kind === 'mtm' ? mtmZones(ownS.reduce((t, x) => t + area(x.r) * x.b.floors, 0), uaP ? mtmCapacity(blk.area, true) : undefined) : SOCIAL_ZONES[kind];
      const y = cached(`m|${bsig}|${ownS.map(x => sig(x.r) + ':' + x.b.floors).join('#')}`, () => { const z = yardOf(blk, bi, ownS.length ? ownS : [], [], doc, [], undefined, zones); if (!z) return null;
        if (kind === 'mtm') for (const q of z.play) if (q.kind === 'bolalar') q.canopy = canopyOf(q.ring);
        // daraxtlar: uchastka chegarasi boʻylab yashil tasma (chekdan ≤ 10 m) + ichkarida siyrak (har uchinchisi) — ochiq maydon koʻproq qoladi
        const trees = z.trees.filter((p, i) => ringD(p, blk.rings[0]) < 10 || i % 3 === 0);
        return { ...z, trees, social: kind }; });
      if (y) out.push({ ...y, block: bi });
      return;
    }
    if (!RES_USES.has(blk.use)) return;
    const inBlk = (x: Own) => pointIn(x.r.reduce((s, p) => [s[0] + p[0] / x.r.length, s[1] + p[1] / x.r.length] as XY, [0, 0] as XY), blk.rings);
    const own = bl.filter(x => inBlk(x) && !x.b.z0), arches = bl.filter(x => x.b.gen?.kind === 'arka' && inBlk(x));
    if (!own.length) return;
    // 31.10: past qavatli uylar (uchastkali) — oʻz hovlisi: bogʻ, kirish yoʻlagi, avtomobil joyi, panjara, daraxtlar
    if (own.every(x => x.b.gen?.plot)) { const y = cached(`l|${bsig}|${own.map(x => sig(x.r)).join('#')}|${doc.settings.m2PerPerson}`, () => lowYard(blk, bi, own, fr, undefined, doc)); if (y) out.push({ ...y, block: bi }); return; }
    // 31.10 (egasi: «taunhauslar oʻtmagan»): bloklangan uylar — har uyning orqa bogʻi (hovli tomonda, chuqurligi andoza 6 m) va panjara
    if (own.every(x => x.b.gen?.kind === 'taunhaus' || x.b.gen?.plot)) { const y = cached(`t|${bsig}|${own.map(x => sig(x.r)).join('#')}|${doc.settings.m2PerPerson}`, () => lowYard(blk, bi, own, fr, townPlots(blk.rings[0], own), doc)); if (y) out.push({ ...y, block: bi }); return; }
    // 27.10 yengillik: kvartal hovlisi faqat shu kvartal binolari, avtoturargohi yoki shakli oʻzgarsa qayta hisoblanadi
    const here = (r: XY[]) => r.length > 0 && pointIn(cen(r), blk.rings), poly = (r: XY[]) => [close(r)] as Polygon, parkIn = parkAll.flatMap(p => p.lots).filter(here), roadIn = parkAll.flatMap(p => p.roads).filter(here);
    // 02.11 (egasi: «yakka uylarning baʼzilari uchastkasi bilan, baʼzilari hech nimasiz chiqyapti»): aralash kvartal — uchastkali uylar
    // oʻz hovlisini oladi (uchastka, bogʻ, panjara), qolgan binolar umumiy hovlini uchastkalarni chetlab oladi
    const withPlot = own.filter(x => x.b.gen?.plot);
    if (withPlot.length) {
      const lp = cached(`lm|${bsig}|${withPlot.map(x => sig(x.r)).join('#')}|${doc.settings.m2PerPerson}`, () => lowYard(blk, bi, withPlot, fr, undefined, doc));
      if (lp) out.push({ ...lp, block: bi });
      const rest = own.filter(x => !x.b.gen?.plot), plotPolys = withPlot.map(x => [close(x.b.gen!.plot!.map(q => fr.toLocal(q)))] as Polygon);
      if (!rest.length) return;
      const yk = `rm|${bsig}|${rest.map(x => `${x.b.floors},${x.b.nonRes},${x.b.use},${sig(x.r)}`).join('#')}|${withPlot.map(x => sig(x.r)).join('#')}|${doc.settings.m2PerPerson}|${doc.settings.netToGross}|${[...parkIn, ...roadIn].map(sig).join('#')}`;   // 22.12: avtoturargoh oʻzgarsa ham qayta hisoblanadi
      const yr = cached(yk, () => { const y = yardOf(blk, bi, rest, [...parkIn.map(poly), ...plotPolys], doc, arches, undefined, undefined, quota, roadIn.map(poly)); if (y) y.entries = entriesOf(blk.rings[0], rest, arches); return y; });
      if (yr) out.push({ ...yr, block: bi });
      return;
    }
    // 31.10: stilobat tomi — landshaft, yongʻin yoʻlagi (666, 667, 675–677-bandlar) va yerdan rampa
    const roofs: Yard[] = [], ramps: Polygon[] = [];
    for (const pod of own.filter(x => x.b.gen?.kind === 'stilobat' && x.b.floors > 0)) {
      const tw = bl.filter(x => (x.b.z0 ?? 0) > 0 && x.b.floors > 0 && pointIn(x.r.reduce((a, q) => [a[0] + q[0] / x.r.length, a[1] + q[1] / x.r.length] as XY, [0, 0] as XY), [pod.r]));
      const z = bLevels(doc.settings, pod.b).top;
      const k = `s|${bsig}|${sig(pod.r)}|${z}|${doc.settings.m2PerPerson}|${doc.settings.netToGross}|${tw.map(x => `${x.b.floors},${x.b.z0},${x.b.use},${sig(x.r)}`).join('#')}|${own.filter(x => x !== pod).map(x => sig(x.r)).join('#')}`;
      const y = cached(k, () => podiumRoof(pod, tw, own.filter(x => x !== pod), blk, bi, z, doc));
      // 22.12: natija shakl boʻyicha xotirada — binolar qayta joylashtirilganda raqami yangi, shuning uchun roofOf har safar shu stilobatdan
      if (y) { roofs.push({ ...y, block: bi, roofOf: pod.b.id }); if (y.ramp && !y.ramp.inside) ramps.push([close(y.ramp.ring)]); }
    }
    const key = `r|${bsig}|${arches.map(x => sig(x.r)).join('#')}|${doc.settings.m2PerPerson}|${doc.settings.netToGross}|${own.map(x => `${x.b.floors},${x.b.nonRes},${x.b.use},${sig(x.r)}`).join('#')}|${parkIn.map(sig).join('#')}${roadIn.length ? `|${roadIn.map(sig).join('#')}` : ''}`;
    const y0 = cached(key + `|${ramps.map(r => sig(open(r[0]))).join('#')}`, () => { const y = yardOf(blk, bi, own, [...parkIn.map(poly), ...ramps], doc, arches, undefined, undefined, quota, roadIn.map(poly)); if (y) y.entries = entriesOf(blk.rings[0], own, arches); return y; });
    if (y0) out.push({ ...y0, block: bi });
    out.push(...roofs);
  });
  return soilTrees(doc, fireLinks(doc, plan, bl, out));
}
/** 08.12 (egasi, H2): inshoot ustidagi grunt — ShNQ 2.03.10-24, 7-ilova, 3-band: maysa 20–25 sm, butalar 30–40, daraxtlar 70–90 sm (yuqori chegaralar olinadi);
 *  287-band: nam substrat yuki 700 kg/m³. Sukut 1,0 m — ANDOZA (yer osti avtoturargohi ustidagi hovlilarda odatiy qalinlik; loyihachi aniqlaydi) */
export const SOIL_LAWN = 0.25, SOIL_SHRUB = 0.4, SOIL_TREE = 0.9, SOIL_DEF = 1.0, SOIL_RHO = 0.7;
export const soilOf = (doc: Project): number => doc.settings.soil ?? SOIL_DEF;
/**
 * 11.12 (egasi «ok»; `claude/inshoot-obod-narx-08-12.md` 5-boʻlim): hovlidagi qattiq qoplama — rejadagi maydon, har m² bir marta.
 * `areas.paving` = qoplama izi + yongʻin yoʻlagining dastlabki maydoni (`fire.area`); keyin yoʻlakka ogʻizdagi davomi qoʻshiladi (qoplama
 * ustiga tushadi) va boshi berk uchida aylanish maydonchasi (`fire.turns`) — avvalgi smeta formulasi (`paving − fire.area + paths`, `fire.area`)
 * davomini ikki marta sanardi, aylanish maydonchasini sanamas edi. fire — yongʻin yoʻlagi (davomi va aylanish maydonchasi bilan, birlashma);
 * pave — qoplama va yoʻlaklarning yongʻin yoʻlagidan tashqari qismi. 11.12 (kechqurun): yoʻlak qatlamlardan qirqilgani uchun ular endi ustma-ust
 * emas — birlashma xavfsizlik uchun qoldi.
 */
const HARD = new WeakMap<Yard, { pave: number; fire: number; alley: number }>();
/** 19.12: keng alleyaning yuk koʻtaradigan maysa qismi — yongʻin yoʻlagi ichida, qattiq qoplama va aylanish maydonchasidan tashqari */
export function alleyGrass(y: Yard): MultiPolygon {
  // halqa yopiq ham, yopilmagan ham kelishi mumkin; mm ga yaxlitlash — ustma-ust chetlarda polygon-clipping aniqligi
  const mm = (p: XY): XY => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000];
  const ring = (r0: XY[]) => { const r = r0.map(mm), z = r[r.length - 1]; return r.length > 1 && r[0][0] === z[0] && r[0][1] === z[1] ? r.map(p => [p[0], p[1]] as [number, number]) : close(r); };
  const cl = (x: XY[][][] | undefined) => (x ?? []).filter(p => p[0]?.length >= 3).map(p => p.map(ring)) as MultiPolygon;
  const band = (y.fire?.alley ?? []).flatMap(a => cl(a.band)), turns = cl(y.fire?.turns); if (!band.length) return [];
  const g = tryOp(() => polygonClipping.intersection(safeUnion(band), cl(y.fire!.lane)), [] as MultiPolygon);
  return g.length && turns.length ? tryOp(() => polygonClipping.difference(g, turns), g) : g;
}
/** pave — hovli qoplamasi va yoʻlaklar; fire — yongʻin yoʻlagi (butun eni); alley — shundan yuk koʻtaradigan maysa */
export function yardHard(y: Yard): { pave: number; fire: number; alley: number } {
  const hit = HARD.get(y); if (hit) return hit;
  const cl = (r: XY[]): [number, number][] => (r.length && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.map(p => [p[0], p[1]] as [number, number]) : close(r));
  const mp = (x: XY[][][] | undefined) => (x ?? []).filter(p => p[0]?.length >= 3).map(p => p.map(cl)) as MultiPolygon;
  const uni = (ms: MultiPolygon[]): MultiPolygon => { const m = ms.filter(x => x.length); return m.length ? tryOp(() => polygonClipping.union(m[0], ...m.slice(1)), m.flat()) : []; };
  const fire = uni([mp(y.fire?.lane), mp(y.fire?.turns)]), hard = uni([mp(y.paving), mp(y.paths)]);
  const pave = fire.length && hard.length ? tryOp(() => polygonClipping.difference(hard, fire), hard) : hard;
  const v = { pave: mpArea(pave), fire: mpArea(fire), alley: mpArea(alleyGrass(y)) }; HARD.set(y, v); return v;
}
/** Yer osti avtoturargohlari izi (mahalliy koordinatalarda, birlashtirilgan) */
export function ugUnion(doc: Project): MultiPolygon {
  const fr = frame(doc.origin), ugR = doc.garages.filter(g => g.kind === 'yer_osti' && g.ring.length >= 3).map(g => [g.ring.map(fr.toLocal)] as Polygon);
  return ugR.length ? tryOp(() => polygonClipping.union(ugR[0], ...ugR.slice(1)), ugR) : [];
}
/** Grunt daraxt uchun yupqa boʻlsa — stilobat tomidan va yer osti avtoturargohi ustidan daraxtlar olinadi (treesOff — nechtasi); keshdagi hovlilar oʻzgartirilmaydi */
function soilTrees(doc: Project, ys: Yard[]): Yard[] {
  if (projNorm(doc) === 'UA' || soilOf(doc) >= SOIL_TREE - 1e-9) return ys;   // DBN da inshoot ustidagi grunt qalinligi yoʻq — daraxt olinmaydi
  const ug = ugUnion(doc), inUg = (p: XY) => ug.some(poly => pointIn(p, poly as XY[][]));
  return ys.map(y => {
    const keep = y.z ? [] : ug.length ? y.trees.filter(p => !inUg(p)) : y.trees;
    return keep.length === y.trees.length ? y : { ...y, trees: keep, treesOff: y.trees.length - keep.length };
  });
}
/**
 * 07.11 (c69, egasi: «yongʻin yoʻllari koʻchalarga ulanmayapti»): hovlidagi yoʻlak kvartal chetida (qizil chiziqda) tugar edi —
 * trotuar va yashil tasma ustidan qatnov qismigacha oʻtish (pasaytirilgan bordyur, tutashish yoyi — core/firelink.ts).
 * Loyiha koʻchasi qatnov qismi shu yerda; uchastka chegarasidagi (mavjud OSM koʻchasi tomondagi) ogʻizlar — sahnada atrof yoʻllari bilan.
 * Boshi berk boʻlak (halqa emas) — uchida 12 × 12 m aylanish maydonchasi (335-band oʻxshatish, TALQIN).
 */
let carrMemo: { k: unknown[]; v: XY[][][] } | null = null;
/** Loyiha koʻchalarining qatnov qismi (mahalliy koordinatalarda, keshlangan) — 11.11 (L5): fire-666-low ham ishlatadi */
export function docCarriage(doc: Project): XY[][][] {
  const fr = frame(doc.origin), ck = [doc.streets, doc.origin];
  if (!carrMemo || !carrMemo.k.every((x, i) => x === ck[i])) carrMemo = { k: ck, v: carriageOf(doc.streets.map(s => ({ axis: s.axis.map(fr.toLocal), parts: profileById(s.profile).parts })), (a, h) => toMP(corridor(a, h)), offsetLine) };
  return carrMemo.v;
}
let driveMemo: { k: unknown[]; v: XY[][][] } | null = null;
/** 11.11 (L5): qatnov qismi + trotuar — 669-band (asosiy kirish bilan birlashgan piyoda yoʻlagi oʻtish yoʻli eniga qoʻshiladi; TALQIN) */
export function docDrive(doc: Project): XY[][][] {
  const fr = frame(doc.origin), ck = [doc.streets, doc.origin];
  if (!driveMemo || !driveMemo.k.every((x, i) => x === ck[i])) driveMemo = { k: ck, v: carriageOf(doc.streets.map(s => ({ axis: s.axis.map(fr.toLocal), parts: profileById(s.profile).parts })), (a, h) => toMP(corridor(a, h)), offsetLine, /^(qatnov|avtobus|tramvay|trotuar)$/) };
  return driveMemo.v;
}
/**
 * 666-band (19.12): nuqtaga koʻcha tomondan yetib boriladimi — 'loyiha': loyiha koʻchasi (qatnov qismi yoki trotuar) 8 m ichida (+0,5 aniqlik);
 * 'mavjud': uchastka chegarasi shu masofada va u yerda loyiha koʻchasi yoʻq, chetlar turi «qoʻshni hudud» emas — chegara ortida mavjud koʻcha deb olinadi
 */
export function fireStreetSide(doc: Project): (p: XY, n: XY) => 'loyiha' | 'mavjud' | null {
  const drive = docDrive(doc), site = doc.site && doc.siteEdges !== 'qoshni' ? doc.site.rings[0].map(frame(doc.origin).toLocal) : null;
  const far = projNorm(doc) === 'UA' ? 7.5 : 8.5;   // ДБН Б.2.2-12, п. 15.3.1: 5–7 m
  const dist = (p: XY) => { let m = Infinity; for (const g of drive) { if (g[0] && pointIn(p, [g[0]])) return 0; for (const r of g) m = Math.min(m, ringD(p, r)); } return m; };
  return (p, n) => {
    if (dist(p) <= far) return 'loyiha';
    if (site) for (let t = 0; t <= far; t += 0.5) { const q: XY = [p[0] + n[0] * t, p[1] + n[1] * t]; if (!pointIn(q, [site])) return dist(q) > 12 ? 'mavjud' : null; }
    return null;
  };
}
type LayerCut = Pick<Yard, 'green' | 'paving' | 'paths' | 'trees' | 'areas'>;
const LAYER_CUT = new WeakMap<Yard, { sig: string; v: LayerCut }>();
function fireLinks(doc: Project, plan: ReturnType<typeof computePlan>, bl: Own[], ys: Yard[]): Yard[] {
  if (!ys.some(y => y.fire && !y.z)) return ys;
  const fr = frame(doc.origin);
  const carr = docCarriage(doc), site = doc.site ? doc.site.rings[0].map(fr.toLocal) : null;
  return ys.map(y => {
    if (!y.fire || y.z || !y.fire.lane.length) return y;
    const blk = plan.blocks[y.block]; if (!blk) return y;
    const FB = fillSlits(blk.rings), mouths = fireMouths(y.fire.lane, FB[0], site);
    const cross: XY[][][] = [], curbs: [XY, XY][] = [], stubs: Polygon[] = [];
    const W = y.fire.w, B: Polygon = FB.map(close), fp = bl.filter(x => x.b.floors > 0).map(x => [close(x.r)] as Polygon);
    // ogʻiz ichkarisi: yoʻlakning yumaloqlangan uchi oʻrniga toʻgʻri davomi (eni — 667-band eni), binolar kesilgan
    // qiya chetda (yoʻlak chetga tik emas) davom yoʻlakning oʻz yoʻnalishida — chet normalida emas (ogʻizda siniq chiqmasin)
    const endAt = (m: FireMouth) => y.fire!.ends?.find(e => e.mouth && Math.hypot(e.p[0] - m.p[0], e.p[1] - m.p[1]) < W + 2 && Math.abs(e.u[0] * m.n[0] + e.u[1] * m.n[1]) < 0.995);
    const stub = (m: FireMouth) => { const sl = endAt(m); if (sl) { const k = FIRE_R_IN + W; stubs.push(...corridor([[sl.p[0] - sl.u[0] * k, sl.p[1] - sl.u[1] * k], [sl.p[0] + sl.u[0] * W, sl.p[1] + sl.u[1] * W]], W / 2)); return; } const c = crossing(m, 0.1, 0.1, { half: W / 2, inner: FIRE_R_IN + W }); stubs.push([close(c.poly)]); };
    for (const m of mouths) {
      // 12.12 (egasi, doska: «ogʻiz uchastka chegarasida tugaydi»): uchastka chegarasidagi ogʻiz ham avval loyiha koʻchasiga ulanadi;
      // loyiha koʻchasi yetmasa — mavjud koʻcha tomoni, tashqi qismi sahnada (OSM yoʻllari bilan)
      const t = reachCarriage(m, carr);
      if (t == null) { if (m.site) stub(m); continue; }
      m.t = t; stub(m);
      const c = crossing(m, t, undefined, { half: W / 2 });
      const outer = tryOp(() => polygonClipping.difference([close(c.poly)], B), [] as MultiPolygon);
      cross.push(...toMP(outer)); curbs.push(c.curb);
    }
    let lane = y.fire.lane;
    if (stubs.length) {
      const ins = tryOp(() => polygonClipping.difference(polygonClipping.intersection(safeUnion(stubs), B), ...fp), [] as MultiPolygon);
      // mm ga yaxlitlash — polygon-clipping aniqlik xatolari (yumaloqlangan halqa va toʻgʻri davom tutashuvi)
      const sn = (r: [number, number][]) => r.map(([x, q]) => [Math.round(x * 1000) / 1000, Math.round(q * 1000) / 1000] as [number, number]);
      if (ins.length) { const u = safeUnion([...lane.map(p => p.map(r => sn(close(r)))) as MultiPolygon, ...ins.map(p => p.map(sn))] as Polygon[]); if (u.length) lane = toMP(u); }
    }
    // boshi berk boʻlaklar (teshiksiz, ya'ni halqa emas): ogʻizdan eng uzoq nuqtada aylanish maydonchasi
    const turns: XY[][][] = [];
    const pad = (c: XY, a: XY) => { const e: XY = [-a[1], a[0]], h = FIRE_TURN / 2, q = (s: number, v: number): XY => [c[0] + a[0] * h * s + e[0] * h * v, c[1] + a[1] * h * s + e[1] * h * v];
      turns.push(...toMP(tryOp(() => polygonClipping.difference(polygonClipping.intersection([close([q(1, 1), q(-1, 1), q(-1, -1), q(1, -1)])], B), ...fp), [] as MultiPolygon))); };
    // graf tarmogʻida boshi berk uchlar aniq maʼlum: maydoncha oʻsha uchda, yoʻlak oʻqi boʻylab (uch kesilib ketgan boʻlsa — yoʻq)
    const dead = y.fire.ends?.filter(e => !e.mouth && !y.fire!.alley?.some(a => segD(e.p, a.axis[0], a.axis[1]) < 10) && y.fire!.lane.some(p => pointIn([e.p[0] - e.u[0] * W, e.p[1] - e.u[1] * W], p))
      // uchidan narida ham yoʻlak bor (kirish bogʻlovchisi) — yoʻl davom etadi, maydoncha kerak emas
      && ![0, 1.2, -1.2].some(v => y.fire!.lane.some(p => pointIn([e.p[0] + e.u[0] * (W + 2) - e.u[1] * v, e.p[1] + e.u[1] * (W + 2) + e.u[0] * v], p as XY[][]))));
    // maydoncha binoga 5 m dan yaqin tushsa — yoʻlakning bino yoʻq tomoniga suriladi (chetlari bir chiziqda qoladi)
    if (dead) for (const e of dead) {
      const h = FIRE_TURN / 2, c = (v: number): XY => [e.p[0] - e.u[0] * h - e.u[1] * v, e.p[1] - e.u[1] * h + e.u[0] * v], rs = bl.filter(x => x.b.floors > 0).map(x => x.r);
      const gap = (v: number) => { const m = c(v); let g = Infinity; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q: XY = [m[0] + e.u[0] * h * i / 2 - e.u[1] * h * j / 2, m[1] + e.u[1] * h * i / 2 + e.u[0] * h * j / 2]; for (const r of rs) g = Math.min(g, pointIn(q, [r]) ? 0 : ringD(q, r)); } return g; };
      const s = h - W / 2, v = gap(0) >= 4.9 ? 0 : [0, s, -s].reduce((x, y) => (gap(y) > gap(x) + 0.1 ? y : x));
      pad(c(v), e.u);
    }
    else for (const poly of y.fire.lane) {
      if (poly.length > 1 || !poly[0]) continue;
      const R = poly[0], ms = mouths.filter(m => R.some(q => Math.hypot(q[0] - m.p[0], q[1] - m.p[1]) < m.w));
      if (!ms.length || y.fire.through) continue;
      let far: XY = R[0], fd = -1; for (const q of R) { const d = Math.min(...ms.map(m => Math.hypot(q[0] - m.p[0], q[1] - m.p[1]))); if (d > fd) { fd = d; far = q; } }
      if (fd < 25) continue;
      const m0 = ms[0], u: XY = [far[0] - m0.p[0], far[1] - m0.p[1]], L = Math.hypot(u[0], u[1]) || 1, a: XY = [u[0] / L, u[1] / L], e: XY = [-a[1], a[0]], h = FIRE_TURN / 2;
      const c: XY = [far[0] - a[0] * h, far[1] - a[1] * h];
      const sq: XY[] = [[c[0] + a[0] * h + e[0] * h, c[1] + a[1] * h + e[1] * h], [c[0] - a[0] * h + e[0] * h, c[1] - a[1] * h + e[1] * h], [c[0] - a[0] * h - e[0] * h, c[1] - a[1] * h - e[1] * h], [c[0] + a[0] * h - e[0] * h, c[1] + a[1] * h - e[1] * h]];
      const fp = bl.filter(x => x.b.floors > 0).map(x => [close(x.r)] as Polygon);
      const cut = tryOp(() => polygonClipping.difference(polygonClipping.intersection([close(sq)], B), ...fp), [] as MultiPolygon);
      if (cut.length) turns.push(...toMP(cut));
    }
    const unreached = mouths.filter(m => !m.site && m.t == null).length;
    // 11.12 (egasi «tavsiya boʻyicha ketamiz»): yoʻlak davomi va aylanish maydonchasi maysa, qoplama va yoʻlaklar ustiga tushardi — endi ulardan
    // qirqiladi, ustidagi daraxtlar olinadi: bir joy bitta qatlamda (smeta, 86-band, reja, varaq va issiqlik xaritasi bir xil koʻradi)
    // natija hovli obyekti va yoʻlak shakli boʻyicha eslab qolinadi; ustma-ust tushmasa — asl massivlar (sahna keshi oʻsha obyektga tayanadi)
    const sig = JSON.stringify([lane, turns]), hit = LAYER_CUT.get(y);
    let v: LayerCut;
    if (hit && hit.sig === sig) v = hit.v;
    else {
      const cl = (x: XY[][][]) => x.filter(p => p[0]?.length >= 3).map(p => p.map(close)) as MultiPolygon;
      const fireAll = tryOp(() => safeUnion([...cl(lane), ...cl(turns)]), [] as MultiPolygon);
      const cut = (x: XY[][][]): XY[][][] => { if (!fireAll.length || !x.length) return x; const r = tryOp(() => polygonClipping.difference(cl(x), fireAll), null); return r && mpArea(cl(x)) - mpArea(r) > 0.01 ? toMP(r) : x; };
      const green = cut(y.green), paving = cut(y.paving), paths = cut(y.paths);
      const trees = fireAll.length ? y.trees.filter(p => !fireAll.some(poly => pointIn(p, poly as XY[][]))) : y.trees;
      const same = green === y.green && paving === y.paving && paths === y.paths && trees.length === y.trees.length;
      v = same ? { green, paving, paths, trees: y.trees, areas: y.areas }
        : { green, paving, paths, trees, areas: { ...y.areas, green: mpArea(cl(green)), paths: mpArea(cl(paths)), paving: mpArea(cl(paving)) + mpArea(fireAll) } };
      LAYER_CUT.set(y, { sig, v });
    }
    return { ...y, ...v, fire: { ...y.fire, lane, mouths, cross, curbs, ...(turns.length ? { turns } : {}), unreached } };
  });
}
/**
 * Past qavatli uylar hovlisi (31.10, «past-qavatli-uylar-qoidalari»): har uchastka — bogʻ (uy va oldi yoʻlagidan tashqari);
 * oldi: uydan qizil chiziqqacha kirish yoʻlagi 1,4 m va avtomobil joyi 3 × 5,5 m (misollar: avtomobil oldi hovlida);
 * orqa bogʻda 1–2 daraxt chegaradan ≥ 1,5 m (96-band: 1–3 m); uchastka chegarasi — panjara; uchastkalardan tashqari qism — umumiy yashil.
 */
/** Bloklangan uylar: har uyning hovli tomondagi uzun qirrasidan orqa bogʻ (andoza 6 m), kvartal chegarasi va boshqa uylar bilan kesilgan */
function townPlots(outer: XY[], own: Own[]): { x: Own; plot: XY[] }[] {
  const D = 6, out: { x: Own; plot: XY[] }[] = [];
  for (const x of own) {
    if (x.b.gen?.plot) continue;
    const r = signedArea(x.r) > 0 ? x.r : [...x.r].reverse();
    let best: { a: XY; b: XY; n: XY; s: number } | null = null;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3) continue;
      const n: XY = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], m: XY = [(a[0] + b[0]) / 2 + n[0] * 3, (a[1] + b[1]) / 2 + n[1] * 3];
      if (!pointIn(m, [outer])) continue;
      const sc = ringD(m, outer) + L * 0.01;   // kvartal chetidan eng uzoq — hovli tomoni
      if (!best || sc > best.s) best = { a, b, n, s: sc };
    }
    if (!best) continue;
    const { a, b, n } = best, P = (p: XY, k: number): [number, number] => [p[0] + n[0] * k, p[1] + n[1] * k];
    const back: Polygon = [[[a[0], a[1]], [b[0], b[1]], P(b, D), P(a, D), [a[0], a[1]]]];
    let mp = tryOp(() => polygonClipping.union(back, [close(x.r)]), [] as MultiPolygon);
    mp = tryOp(() => polygonClipping.intersection(mp, [close(outer)]), mp);
    const others = own.filter(o => o !== x).map(o => [close(o.r)] as Polygon); if (others.length) mp = tryOp(() => polygonClipping.difference(mp, ...others), mp);
    const big = mp.sort((p, q) => area(open(q[0])) - area(open(p[0])))[0];
    if (big) out.push({ x, plot: open(big[0]) });
  }
  return out;
}
function lowYard(blk: { rings: XY[][]; area: number }, bi: number, own: Own[], fr: { toLocal: (p: [number, number]) => XY }, plotsIn?: { x: Own; plot: XY[] }[], doc?: Project): Yard | null {
  const B: Polygon = blk.rings.map(close);
  const plots = plotsIn ?? own.map(x => ({ x, plot: x.b.gen!.plot!.map(p => fr.toLocal(p)) }));
  const pave: Polygon[] = [], trees: XY[] = [], fences: XY[][] = [];
  for (const { x, plot } of plots) {
    fences.push(plot);
    // oldi tomon: uchastkaning uy qirrasiga parallel va undan ~5 m (lowrise: oldi chekinish) dagi qirrasi
    const c = x.r.reduce((s, p) => [s[0] + p[0] / x.r.length, s[1] + p[1] / x.r.length] as XY, [0, 0] as XY);
    let ux = 0, uy = 0, bd = Infinity, half = 0;
    for (let i = 0; i < x.r.length; i++) {
      const a = x.r[i], b = x.r[(i + 1) % x.r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue;
      const ex = (b[0] - a[0]) / l, ey = (b[1] - a[1]) / l, nx0 = ey, ny0 = -ex;   // qirra normali (tashqariga yoki ichkariga)
      const out = ((a[0] + b[0]) / 2 - c[0]) * nx0 + ((a[1] + b[1]) / 2 - c[1]) * ny0 > 0 ? 1 : -1, nx = nx0 * out, ny = ny0 * out, hh = ((a[0] + b[0]) / 2 - c[0]) * nx + ((a[1] + b[1]) / 2 - c[1]) * ny;
      for (let j = 0; j < plot.length; j++) { const p = plot[j], q = plot[(j + 1) % plot.length], pl = Math.hypot(q[0] - p[0], q[1] - p[1]); if (pl < 1 || Math.abs(((q[0] - p[0]) * ex + (q[1] - p[1]) * ey) / pl) < 0.98) continue;
        const d = ((p[0] + q[0]) / 2 - (a[0] + b[0]) / 2) * nx + ((p[1] + q[1]) / 2 - (a[1] + b[1]) / 2) * ny; if (d > 4.4 && d < 5.6 && d < bd) { bd = d; ux = nx; uy = ny; half = hh; } }
    }
    const nx = -uy, ny = ux, len = Number.isFinite(bd) ? bd : 0;
    const f0: XY = [c[0] + ux * half, c[1] + uy * half];
    if (len > 0.5) {
      let wHalf = 0; for (const p of x.r) wHalf = Math.max(wHalf, Math.abs((p[0] - c[0]) * nx + (p[1] - c[1]) * ny));
      const off = Math.max(0, wHalf - 1.6), pc: XY = [f0[0] + nx * off, f0[1] + ny * off], rect = (o: XY, w: number, l: number): Polygon => [close([[o[0] - nx * w / 2, o[1] - ny * w / 2], [o[0] + nx * w / 2, o[1] + ny * w / 2], [o[0] + nx * w / 2 + ux * l, o[1] + ny * w / 2 + uy * l], [o[0] - nx * w / 2 + ux * l, o[1] - ny * w / 2 + uy * l]])];
      pave.push(rect(pc, wHalf > 4 ? 3 : 1.4, len));                                   // avtomobil / kirish yoʻlagi (tor uyda — faqat yoʻlak)
    }
    // orqa bogʻ: uydan chegaragacha orqa tomonda daraxt
    let back = 0; for (const p of plot) back = Math.max(back, (c[0] - p[0]) * ux + (c[1] - p[1]) * uy);
    if (back - half > 4) { const tb: XY = [c[0] - ux * (half + (back - half) * 0.6), c[1] - uy * (half + (back - half) * 0.6)]; if (pointIn(tb, [plot])) trees.push(tb); }
    else {
      // oldi topilmadi (hovli uy — uy chegarada): daraxt hovlida — uchastkaning uydan eng uzoq ichki nuqtasi
      let best: XY | null = null, bd2 = 2.5;
      const P0 = plot.reduce((m, p) => [Math.min(m[0], p[0]), Math.min(m[1], p[1]), Math.max(m[2], p[0]), Math.max(m[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
      for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) { const q: XY = [P0[0] + (P0[2] - P0[0]) * i / 8, P0[1] + (P0[3] - P0[1]) * j / 8]; if (!pointIn(q, [plot]) || pointIn(q, [x.r])) continue; const d = Math.min(ringD(q, x.r), ringD(q, plot) + 1.5); if (d > bd2) { bd2 = d; best = q; } }
      if (best) trees.push(best);
    }
  }
  // berk koʻcha (klaster, K-01): bir-biriga qaragan ikki uchastka qirrasi orasidagi 5,5–7 m oraliq — qoplama (piyoda va kirish yoʻli)
  if (plots.length >= 4) {
    const E = plots.map(p => p.plot.map((a, i) => { const b = p.plot[(i + 1) % p.plot.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { a, b, l, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as XY }; }).filter(e => e.l >= 5));
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) for (const e of E[i]) for (const f of E[j]) {
      if (e.u[0] * f.u[0] + e.u[1] * f.u[1] > -0.99) continue;
      const n: XY = [-e.u[1], e.u[0]], d = (f.a[0] - e.a[0]) * n[0] + (f.a[1] - e.a[1]) * n[1];
      if (Math.abs(d) < 5.5 || Math.abs(d) > 7) continue;
      const t = (p: XY) => (p[0] - e.a[0]) * e.u[0] + (p[1] - e.a[1]) * e.u[1], lo = Math.max(0, Math.min(t(f.a), t(f.b))), hi = Math.min(e.l, Math.max(t(f.a), t(f.b)));
      if (hi - lo < 5) continue;
      const P = (s2: number, k: number): [number, number] => [e.a[0] + e.u[0] * s2 + n[0] * d * k, e.a[1] + e.u[1] * s2 + n[1] * d * k];
      pave.push([[P(lo, 0), P(hi, 0), P(hi, 1), P(lo, 1), P(lo, 0)]]);
    }
  }
  // 31.10 (egasi: «yakka uylar, taunhauslar oʻtmagan»): uchastka ichida — uy orqasida supa/terrasa (3 m, andoza) va ekin pushtalari
  const kit: KitPart[] = [];
  for (const { x, plot } of plots) {
    const r = signedArea(x.r) > 0 ? x.r : [...x.r].reverse();
    let best: { a: XY; u: XY; n: XY; L: number; dep: number } | null = null;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3) continue;
      const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: XY = [u[1], -u[0]], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let dep = 0; for (let k = 1; k <= 25; k++) { const q: XY = [m[0] + n[0] * k, m[1] + n[1] * k]; if (!pointIn(q, [plot]) || own.some(o => o !== x && pointIn(q, [o.r]))) break; dep = k; }
      if (!best || dep > best.dep) best = { a, u, n, L, dep };
    }
    if (!best || best.dep < 4) continue;
    const { a, u, n, L, dep } = best, Q = (t: number, k: number): XY => [a[0] + u[0] * t + n[0] * k, a[1] + u[1] * t + n[1] * k];
    const tw = Math.max(3, L * 0.8), t0 = (L - tw) / 2;
    pave.push([close([Q(t0, 0), Q(t0 + tw, 0), Q(t0 + tw, 3), Q(t0, 3)])]);   // supa / terrasa
    if (dep >= 9) {   // ekin pushtalari: terrasadan 1,5 m nariroqda, 1 m eni, 0,5 m oraliq
      const k0 = 4.5, k1 = Math.min(dep - 1.5, k0 + 6), bw = Math.min(L * 0.6, 8), b0 = (L - bw) / 2;
      for (let k = k0; k + 1 <= k1; k += 1.5) kit.push({ c: 'ekin', f: [Q(b0, k), Q(b0 + bw, k), Q(b0 + bw, k + 1), Q(b0, k + 1)] });
    }
  }
  // umumiy hudud (uchastkalardan tashqari): bolalar va kattalar maydonchasi — aholi boʻyicha (4-jadval), joy boʻlsa
  const play: Yard['play'] = [];
  if (doc) {
    const pop = peopleOf(doc, own);
    const plotMP = tryOp(() => safeUnion(plots.map(p => [close(p.plot)] as Polygon)), [] as MultiPolygon);
    const common = tryOp(() => polygonClipping.difference(B, ...(plotMP.length ? [plotMP] : []), ...own.map(x => [close(x.r)] as Polygon)), [] as MultiPolygon);
    const cR = toMP(common).filter(p => area(p[0]) > 250);
    for (const kind of ['bolalar', 'kattalar'] as const) {
      const need = pop * (projNorm(doc) === 'UA' ? UA_PLAY_NORM : PLAY_NORM)[kind]; if (need < 30) continue;
      let done = false;
      for (const poly of cR) {
        if (done) break;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of poly[0]) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
        const cands: { p: XY; d: number }[] = [];
        for (let x = x0 + 2; x < x1; x += 3) for (let y = y0 + 2; y < y1; y += 3) { const q: XY = [x, y]; if (!pointIn(q, poly) || play.some(pl => pointIn(q, [pl.ring]))) continue; cands.push({ p: q, d: Math.min(...poly.map(rr => ringD(q, rr))) }); }
        cands.sort((p1, p2) => p2.d - p1.d);
        for (let a = need; a >= Math.min(need, 60) * 0.99 && !done; a *= 0.8) for (const c of cands.slice(0, 40)) {
          const rr = rectAt(c.p, a);
          if (!rr.every(q => pointIn(q, poly)) || play.some(pl => rr.some(q => pointIn(q, [pl.ring])) || pl.ring.some(q => pointIn(q, [rr])))) continue;
          play.push({ kind, ring: rr, need, area: a, kit: playKit(kind, rr) }); done = true; break;
        }
      }
    }
  }
  const houses = own.map(x => [close(x.r)] as Polygon);
  const pavMP = pave.length ? tryOp(() => polygonClipping.intersection(polygonClipping.union(pave[0], ...pave.slice(1)), B), [] as MultiPolygon) : [];
  const playMP: Polygon[] = play.map(q => [close(q.ring)]);
  const green = tryOp(() => polygonClipping.difference(B, ...houses, ...(pavMP.length ? [pavMP] : []), ...playMP), [] as MultiPolygon);
  const treesOk = trees.filter(t => !play.some(q => pointIn(t, [q.ring])));
  return { block: bi, paving: toMP(pavMP), green: toMP(green), paths: [], play, trees: treesOk, fences, entries: [], ...(kit.length ? { kit } : {}), areas: { block: blk.area, paving: mpArea(pavMP), green: mpArea(green), play: play.reduce((t, q) => t + q.area, 0), paths: 0 } };
}
/**
 * Stilobat tomi (31.10, egasi: «stilobat ustigayam oʻsha landshaftlarni qoʻshish va pojar rampasi va pojar proyezdini norma boʻyicha
 * … stilobat nech qavat boʻlsa shunga moslab»): tom — ustidagi binolar atrofida hovli (maysa, maydonchalar, yoʻlaklar, daraxtlar);
 * ustidagi binolar baland boʻlsa (666-band: F1.3 ≥ 28 m, jamoat ≥ 18 m) — tomda yongʻin yoʻlagi (667, 675, 676-bandlar),
 * 677-band: tom konstruksiyasi har oʻqdan ≥ 16 t yukka hisoblanadi; yerdan tomga rampa: uzunligi = stilobat balandligi / nishab
 * (nishab ≤ 10 % — andoza), eni = yoʻlak eni; stilobat devori boʻylab tashqarida (chekinish ichida), kvartal chegarasidan chiqmaydi.
 */
function podiumRoof(pod: Own, towers: Own[], ground: Own[], blk: { rings: XY[][] }, bi: number, z: number, doc: Project): Yard | null {
  const H = (x: Own) => bLevels(doc.settings, x.b).top;
  const ua = pnUA(), needFire = towers.some(x => ua ? uaFireAllSides(x.b) : useDef(x.b.use).res > 0 ? H(x) >= 28 : H(x) >= 18);
  const hmax = Math.max(0, ...towers.map(H)), w = ua ? UA_FIRE.w : hmax > 46 ? 6 : hmax > 13 ? 4.2 : 3.5;
  const ramp = needFire ? rampOf(pod.r, blk.rings[0], ground, z, w, towers) : null;
  const extra: MultiPolygon[] = [];
  if (ramp) {   // rampa yuqori uchidan tom ichiga 14 m ulanish (yoʻlak halqasiga)
    const k = ramp.inside ? 0 : w / 2 + 0.3, p0: XY = [ramp.hi[0] + ramp.n[0] * k, ramp.hi[1] + ramp.n[1] * k];
    extra.push(corridor([p0, [p0[0] + ramp.n[0] * 14, p0[1] + ramp.n[1] * 14]], w / 2)); }
  const y = yardOf({ rings: [pod.r], area: area(pod.r) }, bi, towers, ramp?.inside ? [[close(ramp.ring)]] : [], doc, [], { extra });
  if (!y) return ramp ? { block: bi, paving: [], green: [], paths: [], play: [], trees: [], areas: { block: area(pod.r), paving: 0, green: 0, play: 0, paths: 0 }, z, roofOf: pod.b.id, ramp } : null;
  return { ...y, z, roofOf: pod.b.id, ...(ramp ? { ramp } : {}) };
}
/** Rampa: stilobat devori boʻylab tashqarida, burchakdan boshlanadi (pastki uchi qoʻshni fasad tomonda); kvartal ichida, binolarga tegmaydi */
export function rampOf(pod: XY[], block: XY[], ground: Own[], h: number, w: number, towers: Own[] = []): Ramp | null {
  const len = Math.ceil(h / RAMP_SLOPE), r = signedArea(pod) > 0 ? pod : [...pod].reverse();
  let best: Ramp | null = null, bs = -Infinity;
  // 1) tashqarida (chekinish ichida); sigʻmasa 2) stilobat ichida (devor boʻylab, ustidagi binolar ostida emas)
  for (const inside of [false, true]) { if (best) break;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < w + 2) continue;
    const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], out: XY = [u[1], -u[0]];   // CCW: tashqi normal
    const blocked = (ring: XY[], probe: XY[]) => [...ground, ...(inside ? towers : [])].some(x => probe.some(q => pointIn(q, [x.r])) || x.r.some(q => pointIn(q, [ring])));
    if (inside) {
      // 2b) devorga perpendikulyar: pastki uchi fasadda (koʻchadan kirish), ichkariga koʻtariladi — ustidagi binolar orasidan
      for (let t = w / 2 + 1; t <= L - w / 2 - 1; t += 2) {
        const P = (tt: number, k: number): XY => [a[0] + u[0] * tt - out[0] * k, a[1] + u[1] * tt - out[1] * k];
        const ring = [P(t - w / 2, 0.01), P(t + w / 2, 0.01), P(t + w / 2, len), P(t - w / 2, len)];
        const probe = [...ring, P(t, len / 2), P(t, len / 4), P(t, len * 0.75), P(t, len + 8)];
        if (!probe.every(q => pointIn(q, [r]))) continue;
        // rampa stilobat hajmi ichida ustidagi binolar ostidan oʻtishi mumkin — faqat yuqori chiqishi (oxirgi w m va 8 m davomi) ochiq tomda
        const top = [P(t - w / 2, len - w), P(t + w / 2, len - w), P(t + w / 2, len + 8), P(t - w / 2, len + 8)];
        if (blocked(top, [...top, P(t, len), P(t, len + 4)])) continue;
        if (ground.some(x => probe.some(q => pointIn(q, [x.r])))) continue;
        const sc = -Math.abs(t - L / 2) - 1000;   // devor oʻrtasiga yaqin; parallel variantdan keyin
        if (sc > bs) { bs = sc; best = { ring, lo: P(t, 0.01), hi: P(t, len), len, w, slope: RAMP_SLOPE, h, n: [-out[0], -out[1]], inside }; }
      }
    }
    if (L < len + 2) continue;
    for (const [s0, dir] of [[a, u], [b, [-u[0], -u[1]] as XY]] as [XY, XY][]) {
      const g = 0.3, P = (t: number, k: number): XY => [s0[0] + dir[0] * t + out[0] * k, s0[1] + dir[1] * t + out[1] * k];
      const k0 = inside ? -(g + w) : g, k1 = inside ? -g : g + w, km = (k0 + k1) / 2;
      const ring = [P(0, k0), P(len, k0), P(len, k1), P(0, k1)];
      const probe = [...ring, P(len / 2, km), P(len / 4, km), P(len * 0.75, km)];
      if (!probe.every(q => pointIn(q, [block]))) continue;
      if (inside && !probe.every(q => pointIn(q, [r]))) continue;
      if (blocked(ring, probe)) continue;
      const sc = L - Math.hypot(s0[0] - a[0], s0[1] - a[1]) * 0.001;   // uzun devor afzal
      if (sc > bs) { bs = sc; best = { ring, lo: P(0, km), hi: P(len, km), len, w, slope: RAMP_SLOPE, h, n: [-out[0], -out[1]], inside }; }
    }
  } }
  return best;
}
const CACHE = new Map<string, Yard | null>();
function cached(k: string, f: () => Yard | null): Yard | null {
  if (CACHE.has(k)) { const v = CACHE.get(k)!; CACHE.delete(k); CACHE.set(k, v); return v; }
  const v = f(); CACHE.set(k, v); if (CACHE.size > 600) CACHE.delete(CACHE.keys().next().value!); return v;
}
type Own = { b: Building; r: XY[] };
/** Aholi: Oʻzbekiston — maydon ÷ m²/kishi; Ukraina — xonadonlar × 2,5 (ДБН Б.2.2-12, п. 6.1.5, 6.1.15) */
function peopleOf(doc: Project, own: Own[]): number {
  if (projNorm(doc) === 'UA') { const f = uaPeople(doc); return own.reduce((t, x) => t + (x.b.id ? f(x.b, x.r) : 0), 0); }
  return own.reduce((t, x) => t + area(x.r) * Math.max(0, x.b.floors - x.b.nonRes) * resShare(x.b.use, x.b.nonRes) * doc.settings.netToGross / doc.settings.m2PerPerson, 0);
}

/**
 * Hovlidagi yongʻin-qutqaruv yoʻlagi (ShNQ 2.07.01-23):
 *  666-band — F1.3 (koʻp kvartirali turar joy) H ≥ 28 m boʻlsa binoning ikkala uzun tomonidan yetib kelish (biri — koʻcha, ikkinchisi — hovli);
 *  667-band — eni: H ≤ 13 m — 3,5 m; 13–46 m — 4,2 m; > 46 m — 6,0 m;
 *  675-band — yoʻlakning ichki chetidan devorgacha: H < 28 m — 5–8 m; H > 28 m — 8–10 m (bu yerda 9 m);
 *  676-band — yoʻlak va bino orasida daraxt qatorlari, toʻsiqlar yoʻq.
 * H < 28 m binolar uchun bitta uzun tomon (koʻcha) yetarli deb olinadi — hovli yoʻlagi chizilmaydi. Eskiz: aniq trassa — loyihachi.
 */
/** 675-band: past bino uchun yoʻlak chetidan devorgacha koʻpi bilan 8 m (+0,4 — chizish aniqligi) */
const LOW_REACH = 8.4;
/** faqat «joy bormi» tekshiruvi uchun: har doim bitta qisqa yoʻl */
const NO_SPACE: FireSpace = { exits: [], reach: () => true, route: () => [] };
function fireLane(own: Own[], free: MultiPolygon, st: Project['settings'], arches: Own[] = [], B?: Polygon, roof?: { extra: MultiPolygon[] }, park: Polygon[] = [], street?: FireStreetCtx): { mp: MultiPolygon; w: number; d: number; hmax: number; tall: Own[]; through?: boolean; ends?: FireEnd[]; alley?: { band: MultiPolygon; axis: [XY, XY] }[] } | null {
  const H = (x: Own) => bLevels(st, x.b).top;
  const ua = pnUA();   // Ukraina: ДБН Б.2.2-12, п. 15.3.1 — 9 qavatdan (jamoat 5) hamma tomondan, pastroq uy bir tomondan; 5–7 / 9–11 m; eni 3,5 m
  // 666-band: F1.3 (turar joy) H ≥ 28 m; stilobat tomida jamoat binolari (F2, F3, F4.2–F4.4) H ≥ 18 m ham
  const tall = own.filter(x => x.b.floors > 0 && (ua ? uaFireAllSides(x.b) : useDef(x.b.use).res > 0 ? H(x) >= 28 : !!roof && H(x) >= 18));
  // 666-band, H < 28 m: bitta uzun tomon — koʻchadan yetib boʻlmasa hovlidan (core/firenet.ts lowLanes); saralash — core/fireaccess.ts bilan bir xil
  const kind = (x: Own) => x.b.gen?.kind, low = roof || !street || !B ? [] : own.filter(x => x.b.floors >= 3 && (ua ? !uaFireAllSides(x.b) : H(x) < 28) && useDef(x.b.use).res > 0 && !x.b.gen?.plot && x.b.use !== 'yakka' && kind(x) !== 'stilobat' && kind(x) !== 'uy' && kind(x) !== 'taunhaus' && kind(x) !== 'arka' && !((x.b.z0 ?? 0) > 0));
  if (!tall.length && !low.length) return null;
  const hmax = Math.max(...(tall.length ? tall : low).map(H)), w = ua ? UA_FIRE.w : hmax > 46 ? 6 : hmax > 13 ? 4.2 : 3.5; let d = ua ? (hmax > UA_FIRE.lim ? 10 : 6) : 9;
  const reachMax = ua ? 7.4 : LOW_REACH, al = !ua ? { d: ALLEY_D, lo: 7.5, hi: 10.05 } : hmax > UA_FIRE.lim ? { d: 10.9, lo: 9, hi: 11.05 } : { d: 6.9, lo: 5, hi: 7.05 };
  const buf = (rs: Own[], k: number) => safeUnion(rs.flatMap(x => [[close(x.r)] as Polygon, ...corridor([...x.r, x.r[0]], k)]));
  // yoʻlak uzluksiz halqa boʻlsin: past binolar atrofida ham (mashina aylanib chiqadi), arkalardan yoʻlakka ulanish
  const all = own.filter(x => x.b.floors > 0);
  let mp = !free.length ? [] as MultiPolygon : tryOp(() => polygonClipping.intersection(polygonClipping.difference(buf(all, d + w), buf(all, d)), free), [] as MultiPolygon);
  let graphed = false, gMouths: XY[] = [], through = false, ends: FireEnd[] = [], bends: XY[][] = [], lowMid: XY[] = [], repair: (() => void) | null = null; const alley: { band: MultiPolygon; axis: [XY, XY] }[] = [];   // 18.12: tarmoq firegraph orqali tanlandi — ogʻizlar grafda tanlangan, oraliq bogʻlovchilar qoʻshilmaydi
  // 17.12: tasma oʻrniga toʻgʻri oʻq chiziqlari tarmogʻi (core/firenet.ts); tarmoq chiqmasa — avvalgi tasma
  if (B && free.length && !roof) {
    // 19.12 (egasi): yoʻlak faqat kerakli fasadlar boʻylab — lamella uzun tomonlari, minoraning ikki qarama-qarshi tomoni (core/firefacade.ts)
    const ob = open(B[0]), parks = park.map(p => open(p[0])), len2 = (S: [XY, XY][]) => S.reduce((t, s) => t + Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]), 0);
    const edgeOk = (p: XY, n: XY) => !!street && (street.siteEdges !== 'qoshni' && !!street.site && ringD(p, street.site) < 2 || reachCarriage({ p, n, w }, street.carr) != null);
    // aralash kvartal: koʻcha yetmaydigan past bino ham shu yoʻlakdan foydalanadi — 675-band: baland 8–10 m, past 5–8 m, ikkalasiga 8 m
    if (!ua && tall.length && low.length && street && lowNeed(low.map(x => x.r), all.map(x => x.r), ob, w, edgeOk)) d = 8.1;
    let sp: FireSpace | null = null; const space = () => sp ??= fireSpace(all.map(x => x.r), ob, parks, w, edgeOk);
    const tryNet = (ol: Outline[] | null) => {
      let sg = ol ? fireNet(ol.map(x => x.ring), ol.map(() => true), ob, parks, w, d, ol.map(x => x.skip)) : fireNet(all.map(x => x.r), all.map(() => true), ob, parks, w, d), g2 = false, ms: XY[] = [];
      // uzoq binolarda tarmoq uzilgan boʻlsa — faqat H ≥ 28 m binolar chiziqlari (666-band) qayta olinadi va toʻgʻri burchakli ulanadi
      if (street && netSplit(sg)) {
        const R = ol ? ol.map(x => x.ring) : all.map(x => x.r), T = R.map(r => tall.some(x => pointIn(x.r.reduce((s, p) => [s[0] + p[0] / x.r.length, s[1] + p[1] / x.r.length] as XY, [0, 0] as XY), [r])));
        const hi = joinNet(fireNet(R, T, ob, parks, w, d, ol?.map(x => x.skip)), all.map(x => x.r), ob, parks, w);
        if (hi.length && !netSplit(hi)) sg = hi;
      }
      if (street && sg.length) { const g = fireGraphSegs(sg, ob, all, tall, H, w, street, ol ?? undefined); g2 = g.segs !== sg;
        sg = g.segs; ms = g.mouths; }
      return { sg, g2, ms };
    };
    const ols = [fireOutlines(all.map(x => x.r), ob, d + w / 2, 0), fireOutlines(all.map(x => x.r), ob, d + w / 2, 1)];
    // hamma bino murakkab guruhda boʻlsa tanlash yoʻq — bitta tarmoq; aks holda toʻliq tarmoq ham nomzod: u ≥ 5 % qisqa boʻlsa oʻsha olinadi
    // (19.12: qatorlarda torets olib tashlanganda yoʻl uzayib, devorga 3 m gacha yaqinlashgan edi)
    const cands = !tall.length || ua ? [] : (ols[0].some(x => x.kind === 'minora') ? ols : ols[0].some(x => x.kind === 'lamella') ? ols.slice(0, 1) : []).map(tryNet).filter(c => c.sg.length).sort((a, b) => +b.g2 - +a.g2 || len2(a.sg) - len2(b.sg));
    // faqat past binolar (H < 28 m): har biriga bitta uzun tomon, yoʻlak cheti devordan 5,5 m, tor oraliqda 5 m (675-band: 5–8 m)
    const lowNet = () => {
      const R = all.map(x => x.r), ls = street ? lowSides(low.map(x => x.r), R, ob, w, LOW_OFF, edgeOk, space()) : null; if (!ls) return null;
      const sk = ls.skip; let sg = fireNet(R, [], ob, parks, w, Math.min(...LOW_OFF), sk, ls.lines); if (netSplit(sg)) { const j = joinNet(sg, R, ob, parks, w); if (!netSplit(j)) sg = j; }
      sg = routeNet(sg, ob, space());
      const g = sg.length ? fireGraphSegs(sg, ob, all, low, H, w, street!, R.map((ring, i) => ({ ring, skip: sk[i], kind: 'lamella' }) as Outline), 0) : null;
      return sg.length ? { sg: g!.segs, g2: g!.segs !== sg, ms: g!.mouths } : null;
    };
    const ln = tall.length ? null : lowNet(); if (!tall.length && !ln) return null;
    const old = ln ?? tryNet(null), pick = ln ?? (cands[0] && (cands[0].g2 || !old.g2) && !(old.g2 && len2(old.sg) < 0.95 * len2(cands[0].sg)) ? cands[0] : old);
    if (ln) lowMid = ln.sg.map(([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as XY);
    let segs = pick.sg; graphed = pick.g2; gMouths = pick.ms;
    if (low.length && tall.length && street) segs = lowLanes(segs, low.map(x => x.r), all.map(x => x.r), ob, parks, w, edgeOk, space());
    // boshi berk uch: bitta kesmaga tegadigan, tanlangan ogʻiz boʻlmagan uch
    const kk = (p: XY) => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10), dg = new Map<string, number>(); for (const s of segs) for (const p of s) dg.set(kk(p), (dg.get(kk(p)) ?? 0) + 1);
    through = graphed && segs.every(s => s.every(p => dg.get(kk(p))! > 1 || gMouths.some(m => Math.hypot(m[0] - p[0], m[1] - p[1]) < 1)));
    // 19.12 (egasi: «ikkita proyezd oʻrniga bitta, sal kengroq — oddiy kunda yashil alleya»): qarama-qarshi ikki fasad orasidagi parallel
    // ikki yoʻlak bitta keng yoʻlakka aylanadi: cheti har ikki fasaddan ≤ 10 m (675-band), eni = oraliq − 20 m. Butun eni yongʻin mashinasi
    // yukini koʻtaradi: oʻrtasi w — qattiq qoplama, ikki yoni — mustahkamlangan maysa (daraxtsiz)
    if (graphed && street) straightExit(segs, gMouths, ob, all.map(x => x.r), w, street.carr);
    // tutashmadan ≤ 20 m dagi qisqa uch — mashina orqaga chiqadi, maydoncha kerak emas (ANDOZA)
    const nearJoin = (e: FireEnd) => { for (let t = 1; t <= 20; t++) { const q: XY = [e.p[0] - e.u[0] * t, e.p[1] - e.u[1] * t]; if (segs.filter(s => segD(q, s[0], s[1]) < 0.6).length > 1) return true; } return false; };
    if (graphed || ln) { const deg = (p: XY) => segs.filter(s => segD(p, s[0], s[1]) < 0.3).length;
      ends = segs.flatMap(s => ([[s[0], s[1]], [s[1], s[0]]] as [XY, XY][]).filter(([p]) => deg(p) === 1).map(([p, q]) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return { p, u: [(p[0] - q[0]) / l, (p[1] - q[1]) / l] as XY, mouth: graphed ? gMouths.some(m => Math.hypot(m[0] - p[0], m[1] - p[1]) < 1) : ringD(p, ob) < 1.5 }; }))
        // yonida (≤ w/2) boshqa yoʻlak oʻqi bor uch — yoʻl davom etadi, boshi berk emas
        .filter(e => e.mouth || !nearJoin(e) && !segs.some(s => { const k = segD(e.p, s[0], s[1]); return k >= 0.3 && k < w / 2; })); }
    const wall = (q: XY) => Math.min(...all.map(x => ringD(q, x.r))), AL: AlleyAxis[] = [];
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const A = segs[i], Bq = segs[j], la = Math.hypot(A[1][0] - A[0][0], A[1][1] - A[0][1]), lb = Math.hypot(Bq[1][0] - Bq[0][0], Bq[1][1] - Bq[0][1]); if (la < 1 || lb < 1) continue;
      const u: XY = [(A[1][0] - A[0][0]) / la, (A[1][1] - A[0][1]) / la], n: XY = [-u[1], u[0]];
      if (Math.abs(u[0] * (Bq[1][1] - Bq[0][1]) / lb - u[1] * (Bq[1][0] - Bq[0][0]) / lb) > 0.035) continue;
      const off = (p: XY) => (p[0] - A[0][0]) * n[0] + (p[1] - A[0][1]) * n[1], pr = (p: XY) => (p[0] - A[0][0]) * u[0] + (p[1] - A[0][1]) * u[1];
      const s = (off(Bq[0]) + off(Bq[1])) / 2, as = Math.abs(s), sg = Math.sign(s); if (as <= w * 0.5 || as > 15) continue;
      const lo = Math.max(0, Math.min(pr(Bq[0]), pr(Bq[1]))), hi = Math.min(la, Math.max(pr(Bq[0]), pr(Bq[1]))); if (hi - lo < 12) continue;
      const at = (q: number, v: number): XY => [A[0][0] + u[0] * q + n[0] * v, A[0][1] + u[1] * q + n[1] * v];
      const near = (v: number) => Math.min(...[0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9].map(k => wall(at(lo + (hi - lo) * k, v)))) - w / 2;   // oraliq roʻparasidagi bitta nuqta aldamasin
      const dA = near(0), dB = near(s), W = as + w - (al.d - dA) - (al.d - dB);
      if (dA > al.hi || dB > al.hi || dA < al.lo || dB < al.lo || W < w || W > ALLEY_MAX) continue;   // ikkala yoʻlak ham oʻz fasadiga xizmat qiladi
      const a0 = sg * (al.d - dA - w / 2), b0 = s - sg * (al.d - dB - w / 2);
      AL.push({ i, j, o: A[0], u, n, lo, hi, s, mid: (a0 + b0) / 2, half: Math.abs(b0 - a0) / 2 });
    }
    // bitta yoʻlak bir joyda faqat bitta alleyaga kiradi (yonma-yon uch yoʻlakda ikki tasma ustma-ust tushmasin) — uzunroq juft afzal
    for (const a of [...AL].sort((x, y) => (x.hi - x.lo) - (y.hi - y.lo))) {
      const clash = AL.some(b => {
        if (b === a || ![b.i, b.j].some(k => k === a.i || k === a.j)) return false;
        const q = [b.lo, b.hi].map(x => (b.o[0] + b.u[0] * x - a.o[0]) * a.u[0] + (b.o[1] + b.u[1] * x - a.o[1]) * a.u[1]);
        return Math.min(a.hi, Math.max(q[0], q[1])) - Math.max(a.lo, Math.min(q[0], q[1])) > 1;
      });
      if (clash) AL.splice(AL.indexOf(a), 1);
    }
    if (low.length && street) repair = () => {
      // yakuniy sirtda (radius, ogʻiz tanlash, alleyadan keyin) yetib borilmagan past bino qolsa — alohida yoʻlak qoʻshiladi
      let oK: MultiPolygon | null = null, oV: { g: XY[][]; b: number[] }[] = [];
      const opened = () => { if (oK !== mp) { oK = mp; oV = mp.map(p => { const g = p.map(open), xs = g[0].map(q => q[0]), ys = g[0].map(q => q[1]); return { g, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; }); } return oV; };
      const near = (pts: XY[], n: XY) => pts.every(p => !!street.side?.(p, n) || opened().some(({ g, b }) => p[0] >= b[0] - reachMax - 1e-6 && p[0] <= b[2] + reachMax + 1e-6 && p[1] >= b[1] - reachMax - 1e-6 && p[1] <= b[3] + reachMax + 1e-6 && (pointIn(p, g) || g.some(r => ringD(p, r) <= reachMax))));
      // tarmoq oʻqlarining yakuniy sirtda qolgan qismlari — yangi yoʻlak faqat shularga ulanadi
      const inMp = () => segs.flatMap(([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (t: number): XY => [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l], out: [XY, XY][] = []; let s = -1;
        for (let t = 0; t <= l + 1; t += 1) { const ok = t <= l && opened().some(({ g }) => pointIn(at(t), g)); if (ok && s < 0) s = t; if (!ok && s >= 0) { if (t - 1 - s >= 3) out.push([at(s), at(t - 1)]); s = -1; } } return out; });
      let chk: { pts: XY[]; n: XY }[][] | null = null;
      const bad = () => {
        chk ??= low.flatMap(x => { const s: { pts: XY[]; n: XY }[] = []; return lowRepair([x.r], all.map(y => y.r), ob, parks, w, edgeOk, NO_SPACE, [], (pts, n) => { s.push({ pts, n }); return false; }).length ? [s] : []; });
        return chk.filter(s => !s.some(q => near(q.pts, q.n))).length;
      };
      const add = lowRepair(low.map(x => x.r), all.map(x => x.r), ob, parks, w, edgeOk, space(), inMp(), near); if (!add.length) return;
      const lim = tryOp(() => polygonClipping.difference(B, ...all.map(x => [close(x.r)] as Polygon), ...park), [] as MultiPolygon);
      for (const a of add) {
        const was = mp, n0 = bad(), band = tryOp(() => polygonClipping.intersection(safeUnion([a.T, ...a.R].map(s => corridor(s, w / 2)).flat()), lim), [] as MultiPolygon); if (!band.length) continue;
        const u = tryOp(() => safeUnion([...mp, ...band]), mp), rd = tryOp(() => polygonClipping.intersection(safeUnion(u.map(p => p.map(r => close(roundRing(open(r), 0.5, FIRE_R))) as Polygon)), lim), u).filter(p => area(open(p[0])) >= w * 6);
        mp = rd.length ? rd : u; if (mp.length > Math.max(1, was.length) || bad() >= n0) { mp = was; continue; }
        if (lowMid.length) lowMid.push([(a.T[0][0] + a.T[1][0]) / 2, (a.T[0][1] + a.T[1][1]) / 2]);
        // boshi berk uch: tutashmadan 20 m dan uzoq — burilish maydonchasi (335-band)
        const j = a.R[0]?.[0] ?? a.T[0]; for (const [p, q] of [[a.T[0], a.T[1]], [a.T[1], a.T[0]]] as [XY, XY][]) { const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; if (Math.hypot(p[0] - j[0], p[1] - j[1]) > 20 && !segs.some(s => segD(p, s[0], s[1]) < w)) ends.push({ p, u: [(p[0] - q[0]) / l, (p[1] - q[1]) / l], mouth: false }); }
      }
    };
    let net: MultiPolygon = [];
    const isM = (p: XY) => graphed ? gMouths.some(m => Math.hypot(m[0] - p[0], m[1] - p[1]) < 1) : ringD(p, ob) < 1;
    if (AL.length) {
      const R = mergeAlleys(segs, AL, w, q => ringD(q, ob) < w / 2 + 2.5, gMouths);
      net = safeUnion([...cleanNodes(R.segs, w, isM).map(sg => corridor(sg, w / 2)), ...R.pads.map(p => [[close(p)]] as MultiPolygon)]);
      for (const b of R.bands) alley.push({ band: safeUnion(b.parts.map(p => [close(p)] as Polygon)), axis: b.axis });
    } else if (segs.length) { const cs = cleanNodes(segs, w, isM); net = safeUnion(cs.map(sg => corridor(sg, w / 2))); bends = uBends(cs, w); }
    const lim = tryOp(() => polygonClipping.difference(B, ...all.map(x => [close(x.r)] as Polygon), ...park), [] as MultiPolygon);
    const cut = net.length ? tryOp(() => polygonClipping.intersection(net, lim), [] as MultiPolygon) : [];
    if (cut.length) mp = cut;
  }
  if (mp.length && arches.length && B && !graphed) {
    const links: MultiPolygon[] = arches.map(a => { const r = a.r, c = r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length] as XY, [0, 0] as XY);
      let e: XY = [1, 0], L = 0; for (let i = 0; i < r.length; i++) { const v: XY = [r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]], l = Math.hypot(v[0], v[1]); if (l > L) { L = l; e = [v[0] / l, v[1] / l]; } }
      const k = L / 2 + d + w; return corridor([[c[0] - e[0] * k, c[1] - e[1] * k], [c[0] + e[0] * k, c[1] + e[1] * k]], w / 2); }).filter(m => m.length);
    if (links.length) mp = tryOp(() => polygonClipping.union(mp, ...links.map(l => tryOp(() => polygonClipping.intersection(l, B, ...[]) , [] as MultiPolygon)).filter(l => l.length)), mp);
    mp = tryOp(() => polygonClipping.difference(mp, ...all.map(x => [close(x.r)] as Polygon)), mp);
  }
  // 01.11 (egasi: «yongʻin yoʻllari doim koʻchaga ulansin, koʻcha tomondan»): binolar oraligʻidagi (eni ≥ w + 1 m) oʻtishlardan
  // kvartal chetigacha (koʻchaga) bogʻlovchi yoʻlak; oʻtish markazidan hovli tomon — yoʻlak oʻqigacha (d + w + 2 m)
  if (mp.length && B && !graphed) {
    const gaps = entriesOf(open(B[0]), all, arches).filter(e => e.kind === 'oraliq' && (e.w ?? 0) >= (!roof && AL_EXACT(all, e, w) ? w - 0.05 : w + 1));
    // 07.11 (c69): hovli tomonga — halqa yoʻlakka yetguncha (avval qat'iy d + w + 2 m: chuqur binolar oraligʻida halqaga yetmay qolardi)
    const ringMP = toMP(mp), inLane = (q: XY) => ringMP.some(poly => pointIn(q, poly));
    const into = (e: Entry): number => { for (let t = 0; t <= 80; t += 0.5) if (inLane([e.p[0] + e.d[0] * t, e.p[1] + e.d[1] * t])) return t + w / 2; return d + w + 2; };
    // 12.12 (egasi, prototipda qizil bilan belgilagan «quloqcha»lar): oraliq boʻylab yoʻlak binoga urilsa (oraliq seksiyalar tutashuvida,
    // bino orqasida) — u oʻtish emas: bino bilan kesilib, halqadan fasadgacha boshi berk boʻlak qolardi; bunday bogʻlovchi qoʻshilmaydi
    const fpU: MultiPolygon = safeUnion(all.map(x => [close(x.r)] as Polygon));
    const links = gaps.map(e => tryOp(() => polygonClipping.intersection(corridor([[e.p[0] - e.d[0] * 60, e.p[1] - e.d[1] * 60], [e.p[0] + e.d[0] * into(e), e.p[1] + e.d[1] * into(e)]], w / 2), B), [] as MultiPolygon))
      .filter(l => l.length && mpArea(tryOp(() => polygonClipping.intersection(l, fpU), [] as MultiPolygon)) < 0.5);
    const base = mp, join = (ls: MultiPolygon[]) => { const m = tryOp(() => polygonClipping.union(base, ...ls), base); return tryOp(() => polygonClipping.difference(m, ...all.map(x => [close(x.r)] as Polygon)), m); };
    if (links.length) {
      mp = join(links);
      if (street && links.length > 1) {
        const cutM = pruneMouths(mp, w, open(B[0]), street.carr, street.site, street.siteEdges), ob = open(B[0]);
        // saqlangan bogʻlovchi — kvartal chetidagi qismi kesilmagani
        const edge = (l: MultiPolygon) => tryOp(() => polygonClipping.intersection(l, corridor([...ob, ob[0]], 1)), [] as MultiPolygon);
        const kept = links.filter(l => { const e = edge(l), a = mpArea(e); return a > 0.1 && mpArea(tryOp(() => polygonClipping.intersection(e, cutM), [] as MultiPolygon)) > 0.5 * a; });
        if (kept.length) mp = join(kept);
      }
    }
  }
  // stilobat tomi: rampadan yoʻlakka ulanish
  if (roof?.extra.length && free.length) { const ex = roof.extra.map(e => tryOp(() => polygonClipping.intersection(e, free), [] as MultiPolygon)).filter(e => e.length); if (ex.length) mp = tryOp(() => polygonClipping.union(mp, ...ex), mp); }
  // burchaklar radiusli (andoza: ichki radius 6 m, tashqi 6 + w — oʻq boʻyicha ≈ 8 m): mashina burilishi uchun
  if (mp.length) { const rd = tryOp(() => safeUnion(mp.map(p => p.map(r => close(roundRing(street ? deJog(open(r)) : open(r), street ? FIRE_R : FIRE_R + w, FIRE_R))) as Polygon)), mp); if (rd.length) mp = B ? tryOp(() => polygonClipping.intersection(rd, B), rd) : rd; }
  mp = mp.filter(p => area(open(p[0])) >= w * 12);   // mayda boʻlaklar — yoʻlak emas
  // koʻchaga (kvartal chetiga) yetmagan boʻlaklar — mashina kira olmaydi: olib tashlanadi (hech biri yetmasa — oʻzgarishsiz, meʼyorlar roʻyxatida koʻrinadi)
  // 17.12 (egasi: «yongʻin yoʻlaklari bir-biriga aniq bogʻlansin, koʻchaga bogʻlansin, oʻrtada uzilib qolmasin, bogʻlanishlar chiroyli»):
  // boʻlaklar bitta tarmoqqa — har boʻlak tarmoqqa binoni kesmaydigan eng qisqa toʻgʻri (kvartal oʻqlari boʻylab afzal) yoʻl bilan ulanadi,
  // tutashmalar burilish radiusi bilan silliqlanadi; ulab boʻlmagan va koʻchaga yetmagan boʻlak — avvalgidek olib tashlanadi
  if (B && mp.length > 1) {
    const fpU: MultiPolygon = safeUnion(all.map(x => [close(x.r)] as Polygon));
    const net = connectPieces(mp, B, fpU, w);
    if (net !== mp) {
      const rd = tryOp(() => safeUnion(net.map(p => p.map(r => close(roundRing(open(r), street ? FIRE_R : FIRE_R + w, FIRE_R))) as Polygon)), net);
      mp = tryOp(() => polygonClipping.difference(polygonClipping.intersection(rd, B), ...all.map(x => [close(x.r)] as Polygon)), net).filter(p => area(open(p[0])) >= w * 12);
    }
  }
  // 18.12: graf tarmogʻi faqat tanlangan ogʻizlarda kvartal chetiga chiqadi — chetdan 2 m tasma (ogʻizlar atrofidan tashqari) olib tashlanadi
  if (graphed && B && mp.length && gMouths.length) {
    const ob = open(B[0]), keep = gMouths.map(p => [close([[p[0] - 12, p[1] - 12], [p[0] + 12, p[1] - 12], [p[0] + 12, p[1] + 12], [p[0] - 12, p[1] + 12]])] as Polygon);
    const strip = tryOp(() => polygonClipping.difference(corridor([...ob, ob[0]], 1.55), ...keep), [] as MultiPolygon);
    if (strip.length) mp = tryOp(() => polygonClipping.difference(mp, strip), mp).filter(p => area(open(p[0])) >= w * 12);
  }
  if (B && mp.length) { const ob = open(B[0]), reach = mp.filter(p => open(p[0]).some(q => ringD(q, ob) < 1.5)); if (reach.length) mp = reach; }
  // 180° burilishlarda ichki kengaytma (core/firenet.ts uBends) — radiuslar qoʻyilgandan keyin
  if (bends.length && mp.length && B) {
    const add = tryOp(() => polygonClipping.difference(polygonClipping.intersection(safeUnion(bends.map(r => [close(r)] as Polygon)), B), ...all.map(x => [close(x.r)] as Polygon), ...park), [] as MultiPolygon);
    const mm = (m: MultiPolygon) => m.map(p => p.map(r => r.map(q => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000] as XY)) as Polygon);
    if (add.length) { const u = tryOp(() => safeUnion([...mm(mp), ...mm(add)]), mp); if (u.length <= mp.length) mp = u; }
  }
  // tasma yakunda qoʻshiladi: qattiq tarmoq (radiuslari bilan) oʻzgarmaydi, alley.band — uning yonidagi mustahkamlangan maysa
  if (alley.length && mp.length && B) {
    const hard = mp, lim = tryOp(() => polygonClipping.difference(B, ...all.map(x => [close(x.r)] as Polygon), ...park), [] as MultiPolygon);
    for (const a of alley) a.band = tryOp(() => polygonClipping.difference(polygonClipping.intersection(a.band, lim), hard), [] as MultiPolygon).filter(p => area(open(p[0])) >= 4);
    const mm = (m: MultiPolygon) => m.map(p => p.map(r => r.map(q => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000] as XY)) as Polygon);
    for (const a of alley) a.band = mm(a.band);
    mp = tryOp(() => safeUnion([...mm(hard), ...alley.flatMap(a => a.band)]), hard);
  }
  for (let i = alley.length; i--;) if (!alley[i].band.length) alley.splice(i, 1);
  (repair as (() => void) | null)?.();
  // past binolar: tarmoqqa ulanmagan alohida kirish boʻlagi hech bir binoga xizmat qilmaydi — olinadi
  if (lowMid.length) mp = mp.filter(p => lowMid.some(m => pointIn(m, p.map(open))));
  return { mp, w, d, hmax, tall: all, ...(through ? { through } : {}), ...(graphed || !tall.length ? { ends } : {}), ...(alley.length ? { alley } : {}) };   // tall — daraxt cheklovi uchun: yoʻlak butun halqa boʻylab   // mp boʻsh — hovlida joy yetmadi (meʼyorlar roʻyxatida «mos emas»)
}

type BB = [number, number, number, number];
const bbOf = (r: XY[]): BB => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const q of r) { if (q[0] < a) a = q[0]; if (q[1] < b) b = q[1]; if (q[0] > c) c = q[0]; if (q[1] > d) d = q[1]; } return [a, b, c, d]; };
/**
 * 22.12 (tezlik): koʻpburchaklar (teshiklari bilan) va oʻqqa parallel toʻrtburchak kesishmasining maydoni — har halqa toʻrtburchak bilan
 * Sutherland–Hodgman usulida kesiladi (qavariq oyna: natija maydoni kesishma maydoniga teng), teshiklar ayiriladi. polygon-clipping bilan
 * bir xil natija (suzuvchi vergul aniqligida), lekin koʻp marta tez — maydonchalar joylashda har nomzod uchun chaqiriladi.
 */
function boxClipArea(mp: MultiPolygon, x0: number, y0: number, x1: number, y1: number): number {
  const cut = (pts: number[][], k: 0 | 1, v: number, ge: boolean): number[][] => {
    const out: number[][] = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const P = pts[i], Q = pts[(i + 1) % n], pin = ge ? P[k] >= v : P[k] <= v, qin = ge ? Q[k] >= v : Q[k] <= v;
      if (pin) out.push(P);
      if (pin !== qin) { const t = (v - P[k]) / (Q[k] - P[k]); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
    }
    return out;
  };
  let A = 0;
  for (const poly of mp) poly.forEach((r0, i) => {
    const z = r0[r0.length - 1]; let r: number[][] = r0.length > 1 && r0[0][0] === z[0] && r0[0][1] === z[1] ? r0.slice(0, -1) : r0;
    r = cut(cut(cut(cut(r, 0, x0, true), 0, x1, false), 1, y0, true), 1, y1, false); if (r.length < 3) return;
    let s = 0; for (let j = 0; j < r.length; j++) { const a = r[j], b = r[(j + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; }
    A += (i === 0 ? 1 : -1) * Math.abs(s) / 2;
  });
  return A;
}
/** 22.12 (tezlik): koʻpburchak halqalari qutilari bilan (bir marta hisoblanadi) */
function withBB(mp: MultiPolygon): { p: Polygon; bb: BB[] }[] { return mp.map(p => ({ p, bb: p.map(bbOf) })); }
/** qutiga (x0, y0, x1, y1) tegmaydigan boʻlaklar va teshiklar olib tashlangan nusxa — shu quti ichidagi shakl bilan kesishma natijasi oʻzgarmaydi */
function nearMP(m: { p: Polygon; bb: BB[] }[], b: BB): MultiPolygon {
  const hit = (q: BB) => q[0] <= b[2] && q[2] >= b[0] && q[1] <= b[3] && q[3] >= b[1];
  return m.filter(x => hit(x.bb[0])).map(x => x.p.filter((_, i) => i === 0 || hit(x.bb[i])));
}

/**
 * 17.12: yongʻin yoʻlagi boʻlaklarini bitta tarmoqqa ulash. Tarmoq — koʻchaga (kvartal chetiga) yetgan eng katta boʻlakdan boshlanadi.
 * Har ulanmagan boʻlak oʻq chizigʻidan (chetdan ≈ w/2) kvartal oʻqlari boʻylab 4 yoʻnalishda nur otiladi — tarmoq oʻqiga yetgan eng qisqa,
 * binoni kesmaydigan, kvartal ichidagi nur bogʻlovchi boʻladi (toʻgʻri burchakli tutashma). Topilmasa — eng yaqin chetlar orasidagi toʻgʻri
 * (istalgan yoʻnalish). Koʻchaga yetgan boʻlak faqat ≤ 40 m bogʻlovchi bilan, yetmagani ≤ 80 m (ANDOZA).
 */
export function connectPieces(mp: MultiPolygon, B: Polygon, fpU: MultiPolygon, w: number): MultiPolygon {
  const ob = open(B[0]);
  const reaches = (p: Polygon) => open(p[0]).some(q => ringD(q, ob) < 1.5);
  const pcs = mp.map(p => ({ p, r: p.map(open), reach: reaches(p), ar: area(open(p[0])) }));
  const start = pcs.filter(x => x.reach).sort((a, b) => b.ar - a.ar)[0];
  if (!start) return mp;
  // kvartal oʻqlari: eng uzun chet yoʻnalishi va unga tik
  let e: XY = [1, 0], L = 0; for (let i = 0; i < ob.length; i++) { const a = ob[i], b = ob[(i + 1) % ob.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > L) { L = l; e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } }
  const dirs: XY[] = [e, [-e[0], -e[1]], [-e[1], e[0]], [e[1], -e[0]]];
  const dB = (q: XY, x: { r: XY[][] }) => Math.min(...x.r.map(r => ringD(q, r)));
  const boxOf = (r: XY[]) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const q of r) { if (q[0] < a) a = q[0]; if (q[1] < b) b = q[1]; if (q[0] > c) c = q[0]; if (q[1] > d) d = q[1]; } return [a - 1e-6, b - 1e-6, c + 1e-6, d + 1e-6]; };
  const inBox = (q: XY, b: number[]) => q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3];
  const bx = new Map(pcs.map(x => [x.r, boxOf(x.r[0])]));
  const inP = (q: XY, x: { r: XY[][] }) => inBox(q, bx.get(x.r)!) && pointIn(q, x.r);
  // 19.12 (tezlik): aniq kesish (polygon-clipping) faqat shubhali holatda — natija oʻzgarmaydi.
  // bad: oʻqdagi 0,4 m radiusli doira (0,503 m² ≥ 0,5) toʻliq binoda yoki kvartaldan tashqarida — albatta yaramaydi;
  // clear: yoʻlak chegarasi bino va kvartal chegaralari bilan kesishmaydi va ichma-ich ham emas — albatta yaraydi
  const bR = B.map(open), fR = fpU.map(p => p.map(open)), fB = fR.map(f => boxOf(f[0])), inF = (q: XY) => fR.some((f, i) => inBox(q, fB[i]) && pointIn(q, f)), dR = (q: XY, rs: XY[][]) => Math.min(...rs.map(r => ringD(q, r)));
  const bad = (a: XY, b: XY) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) return false;
    for (let t = 0.45; t <= l - 0.45; t += 1) {
      const q: XY = [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l];
      if (!pointIn(q, bR) ? dR(q, bR) >= 0.41 : fR.some((f, i) => inBox(q, fB[i]) && pointIn(q, f) && dR(q, f) >= 0.41)) return true;
    }
    return false;
  };
  const hit = (a: XY, b: XY, c: XY, d: XY) => {
    const o = (p: XY, q: XY, r: XY) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) <= 0 && o(c, d, a) * o(c, d, b) <= 0;
  };
  const meet = (r: XY[], s: XY[]) => r.some((p, i) => s.some((q, j) => hit(p, r[(i + 1) % r.length], q, s[(j + 1) % s.length])));
  const clear = (l: MultiPolygon) => {
    if (l.length !== 1 || l[0].length !== 1) return false;
    const r = open(l[0][0]); if (!pointIn(r[0], bR) || bR.some((s, i) => meet(r, s) || (i > 0 && pointIn(s[0], [r])))) return false;
    return !fR.some(f => meet(r, f[0]) || pointIn(r[0], [f[0]]) || pointIn(f[0][0], [r]));
  };
  // 22.12 (tezlik): kesishma faqat bogʻlovchi qutisiga tegadigan binolar bilan — uzoq binolar maydonni oʻzgartirmaydi, natija bir xil
  const near = (l: MultiPolygon) => { const b = boxOf(l.flatMap(p => p[0])); return fpU.filter((_, i) => fB[i][0] <= b[2] && fB[i][2] >= b[0] && fB[i][1] <= b[3] && fB[i][3] >= b[1]); };
  const ok = (l: MultiPolygon) => l.length && (clear(l) || mpArea(tryOp(() => { const f = near(l); return f.length ? polygonClipping.intersection(l, f) : []; }, [] as MultiPolygon)) < 0.5
    && mpArea(tryOp(() => polygonClipping.difference(l, B), [] as MultiPolygon)) < 0.5);
  // boʻlak oʻq chizigʻi nuqtalari (chetdan ≈ w/2), 2 m qadam
  const axisPts = (x: typeof pcs[number]): XY[] => { const out: XY[] = []; const xs = x.r[0].map(q => q[0]), ys = x.r[0].map(q => q[1]);
    for (let X = Math.min(...xs); X <= Math.max(...xs); X += 1) for (let Y = Math.min(...ys); Y <= Math.max(...ys); Y += 1) { const q: XY = [X, Y]; if (inP(q, x) && Math.abs(dB(q, x) - w / 2) < 0.6) out.push(q); }
    const keep: XY[] = []; for (const q of out) if (!keep.some(k => Math.hypot(k[0] - q[0], k[1] - q[1]) < 2)) keep.push(q); return keep; };
  // nur: boʻlakdan chiqish (t0) va binoga tegish (end) oʻzgarmaydi; tarmoqqa tegish (hit) har yangi tarmoq boʻlagi bilan yangilanadi
  type Ray = { a: XY; dv: XY; t0: number; end: number; hit: number; l: MultiPolygon | null | undefined };
  const rayC = new Map<typeof pcs[number], { rs: Ray[]; seen: number }>();
  const raysOf = (x: typeof pcs[number], lim: number): Ray[] => {
    let c = rayC.get(x);
    if (!c) {
      c = { rs: [], seen: 0 };
      for (const a of axisPts(x)) for (const dv of dirs) {
        let t0 = -1, end = lim;
        for (let t = 0.5; t <= lim; t += 0.5) { const q: XY = [a[0] + dv[0] * t, a[1] + dv[1] * t]; if (t0 < 0 && !inP(q, x)) t0 = t; if (t0 >= 0 && inF(q)) { end = t; break; } }
        if (t0 >= 0) c.rs.push({ a, dv, t0, end, hit: Infinity, l: undefined });
      }
      rayC.set(x, c);
    }
    for (; c.seen < netw.length; c.seen++) { const n = netw[c.seen];
      for (const r of c.rs) for (let t = r.t0; t <= r.end && t < r.hit; t += 0.5) { const q: XY = [r.a[0] + r.dv[0] * t, r.a[1] + r.dv[1] * t]; if (inP(q, n) && dB(q, n) >= w / 2 - 0.3) { r.hit = t; r.l = undefined; } } }
    return c.rs;
  };
  const netw = [start]; let rest = pcs.filter(x => x !== start); const links: MultiPolygon[] = []; const dropped = new Set<typeof pcs[number]>(); const badPair = new Set<string>();
  for (let guard = 0; rest.length && guard < 40; guard++) {
    let best: { x: typeof pcs[number]; l: MultiPolygon; len: number } | null = null;
    // 22.12 (tezlik, PR 1098 qoldigʻi): nurlar uzunligi boʻyicha saralanib, birinchi yaroqlisi olinadi — avval har qisqaroq nur uchun
    // ok() (polygon-clipping) hisoblanardi. Natija oʻsha: eng qisqa yaroqli nur, teng uzunlikda — avvalgi aylanish tartibidagi birinchisi
    const cand: { x: typeof pcs[number]; r: Ray; len: number; i: number }[] = [];
    for (const x of rest) for (const r of raysOf(x, x.reach ? 40 : 80)) { const len = r.hit - r.t0; if (len !== Infinity && r.l !== null) cand.push({ x, r, len, i: cand.length }); }
    cand.sort((a, b) => a.len - b.len || a.i - b.i);
    for (const { x, r, len } of cand) {
      if (r.l === undefined) { const q: XY = [r.a[0] + r.dv[0] * r.hit, r.a[1] + r.dv[1] * r.hit]; r.l = null; if (!bad(r.a, q)) { const l = corridor([r.a, q], w / 2); if (ok(l)) r.l = l; } }
      if (r.l) { best = { x, l: r.l, len }; break; }
    }
    if (!best) {   // zaxira: eng yaqin chetlar orasidagi toʻgʻri
      // 22.12 (tezlik): juftlar uzunligi boʻyicha saralanadi, yaroqsizligi eslab qolinadi (u faqat a, b ga bogʻliq) — natija oʻsha
      const fc: { x: typeof pcs[number]; a: XY; b: XY; len: number; i: number }[] = [];
      for (const x of rest) { const lim = x.reach ? 40 : 80;
        for (const a of x.r[0]) for (const n of netw) for (const b of n.r[0]) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len <= lim && !badPair.has(`${a}|${b}`)) fc.push({ x, a, b, len, i: fc.length }); } }
      fc.sort((p, q) => p.len - q.len || p.i - q.i);
      for (const { x, a, b, len } of fc) {
        if (bad(a, b)) { badPair.add(`${a}|${b}`); continue; }
        const l = corridor([a, b], w / 2); if (ok(l)) { best = { x, l, len }; break; } badPair.add(`${a}|${b}`);
      }
    }
    if (!best) break;
    links.push(best.l); netw.push(best.x); rest = rest.filter(x => x !== best!.x);
  }
  for (const x of rest) if (!x.reach) dropped.add(x);
  if (!links.length && !dropped.size) return mp;
  const keep = pcs.filter(x => !dropped.has(x)).map(x => x.p);
  return tryOp(() => polygonClipping.union(keep, ...links), mp);
}

/**
 * 12.12 (egasi, doska «Hovli variantlari — tashqi koʻcha bilan», 27 variant ustidan chizgani; 1–3-qoidalar):
 *  2 — koʻchasiz (qoʻshni hudud) tomonda ogʻiz boʻlmaydi; 3 — ogʻiz kamroq: yoʻlakning har boʻlagida koʻchaga ulangan
 *  ogʻizlardan ikkitasi qoladi (iloji boricha qarama-qarshi, uzun tomonlarda), qolganlari olib tashlanadi.
 * Ogʻiz koʻchaga chiqadi: loyiha koʻchasi qatnov qismigacha `FIRE_LINK_MAX` ichida (core/firelink.ts) yoki uchastka chegarasida, chetlar
 * «mavjud koʻcha» boʻlsa (`siteEdges`, andoza — sahnada OSM yoʻliga ulanadi; loyiha koʻchasiga ulanganlar afzal). «Qoʻshni hudud» boʻlsa —
 * uchastka chegarasidagi loyiha koʻchasiz ogʻiz olib tashlanadi. Boʻlakda koʻchaga chiqadigan
 * ogʻiz boʻlmasa — uning ogʻizlari ham olib tashlanadi; hovlida birorta ham ogʻiz loyiha koʻchasiga yetmasa — oʻzgarishsiz
 * (mavjud OSM koʻchasi tomoni sahnada ulanadi; meʼyorlar roʻyxatida koʻrinadi).
 * Olib tashlash: ogʻizdan ichkariga halqa chetigacha (kesim eni ogʻiz + 2 burilish radiusidan oshgan joygacha) toʻgʻri toʻrtburchak bilan
 * kesiladi; halqaga yetmaydigan (boʻylama yoʻlak uchi) ogʻiz — 10 m ichkariga qisqartiriladi (ANDOZA).
 */
export function pruneMouths(mp: MultiPolygon, w: number, edge: XY[], carr: XY[][][], site: XY[] | null, siteEdges: 'kocha' | 'qoshni' = 'kocha'): MultiPolygon {
  if (!carr.length || !mp.length) return mp;
  const lane = toMP(mp), ms = fireMouths(lane, edge, site);
  if (ms.length < 2) return mp;
  for (const m of ms) m.t = reachCarriage(m, carr);
  // ogʻiz koʻchaga chiqadi: loyiha koʻchasigacha yetadi yoki uchastka chegarasida va chetlar «mavjud koʻcha» (siteEdges, 01.11) — u holda sahnada OSM yoʻliga ulanadi
  const osm = (m: FireMouth) => m.t == null && !!m.site && siteEdges !== 'qoshni', street = (m: FireMouth) => m.t != null || osm(m);
  const inLane = (q: XY) => lane.some(poly => pointIn(q, poly));
  const pieceOf = (m: FireMouth) => lane.findIndex(poly => !!poly[0] && poly[0].some(q => Math.hypot(q[0] - m.p[0], q[1] - m.p[1]) < m.w));
  const E = edge, edgeLen = (m: FireMouth) => { let b = 0, bd = Infinity; for (let i = 0; i < E.length; i++) { const a = E[i], c = E[(i + 1) % E.length], d = segD(m.p, a, c); if (d < bd) { bd = d; b = Math.hypot(c[0] - a[0], c[1] - a[1]); } } return b; };
  const pair = (L: FireMouth[]): FireMouth[] => {
    let best: FireMouth[] = L.slice(0, 2), bs = -Infinity;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], opp = a.n[0] * b.n[0] + a.n[1] * b.n[1] < -0.5;
      const sc = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) * (opp ? 1 : 0.5) + 0.25 * (edgeLen(a) + edgeLen(b)) - 0.5 * ((a.t ?? 0) + (b.t ?? 0)) - 40 * (+osm(a) + +osm(b));   // loyiha koʻchasi afzal
      if (sc > bs + 1e-6) { bs = sc; best = [a, b]; }
    }
    return best;
  };
  const groups = new Map<number, FireMouth[]>();
  for (const m of ms) { const k = pieceOf(m); groups.set(k, [...(groups.get(k) ?? []), m]); }
  const drop: FireMouth[] = [];
  const any = ms.some(street);
  for (const g of groups.values()) {
    const linked = g.filter(street);
    if (!linked.length) { if (any) drop.push(...g); continue; }   // boʻlak faqat koʻchasiz tomonga chiqadi — ogʻiz yoʻq (boʻlaklarni ulash — keyingi qadam, 5-qoida)
    const proj = linked.filter(m => m.t != null), cand = proj.length >= 2 ? proj : linked;   // loyiha koʻchasiga ulanganlar yetarli boʻlsa — faqat ular
    const keep = cand.length <= 2 ? cand : pair(cand);
    drop.push(...g.filter(m => !keep.includes(m)));
  }
  if (!drop.length) return mp;
  const cuts: Polygon[] = drop.map(m => {
    const n = m.n, e: XY = [-n[1], n[0]], wide = m.w + 2 * FIRE_R + 1;
    const span = (q: XY): number => { let a = 0, b = 0; while (a < 40 && inLane([q[0] + e[0] * (a + 0.25), q[1] + e[1] * (a + 0.25)])) a += 0.25; while (b < 40 && inLane([q[0] - e[0] * (b + 0.25), q[1] - e[1] * (b + 0.25)])) b += 0.25; return a + b; };
    let depth = 10, half = m.w / 2 + 0.6;
    for (let t = 0.5; t <= 60; t += 0.5) { const q: XY = [m.p[0] - n[0] * t, m.p[1] - n[1] * t]; if (!inLane(q)) continue; if (span(q) > wide) { depth = t - 0.1; half = m.w / 2 + FIRE_R + 1; break; } }
    const P = (s: number, u: number): XY => [m.p[0] + n[0] * s + e[0] * u, m.p[1] + n[1] * s + e[1] * u];
    return [close([P(2, -half), P(2, half), P(-depth, half), P(-depth, -half)])] as Polygon;
  });
  // 17.12: ogʻiz kesilganda tarmoq ikkiga boʻlinsa (ichki boʻlak faqat shu ogʻiz orqali koʻchaga chiqardi) — ogʻiz qoladi
  const big = (m: MultiPolygon) => m.filter(p => area(open(p[0])) >= w * 30).length;
  let out = mp;
  for (const c of cuts) { const nx = tryOp(() => polygonClipping.difference(out, c), out).filter(p => area(open(p[0])) >= w * 12); if (nx.length && big(nx) <= big(out)) out = nx; }
  // kesishdan qolgan, koʻchaga chiqmaydigan boʻlakchalar — olib tashlanadi
  const reach = out.filter(p => open(p[0]).some(q => ringD(q, edge) < 1.5));
  if (reach.length) out = reach;
  return out.length ? out : mp;
}

/** Yongʻin yoʻlagi ichki burilish radiusi (andoza, meʼyor emas) */
export const FIRE_R = 6;
/**
 * Halqa burchaklarini yoy bilan yumaloqlash: qavariq uch (ichki burchak < 180°) — rc, botiq — rr radius.
 * polygon-clipping chiqishida tashqi halqa CCW, teshik CW — ikkalasida ham ichki hudud chapda, shuning uchun chapga burilish = qavariq.
 * Yoy tutash nuqtalari qirraning 48 % idan oshmaydi (qisqa qirrada radius kichrayadi).
 */
export function roundRing(r: XY[], rc: number, rr: number): XY[] {
  const n = r.length; if (n < 3) return r;
  const out: XY[] = [];
  for (let i = 0; i < n; i++) {
    const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (l1 < 1e-6 || l2 < 1e-6) { out.push(b); continue; }
    const u1: XY = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], u2: XY = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2];
    const cr = u1[0] * u2[1] - u1[1] * u2[0], phi = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])));
    if (phi < 0.2 || phi > 2.8) { out.push(b); continue; }
    const R0 = cr > 0 ? rc : rr, tn = Math.tan(phi / 2), t = Math.min(R0 * tn, 0.48 * Math.min(l1, l2)), R = t / tn;
    if (R < 0.3) { out.push(b); continue; }
    const p1: XY = [b[0] - u1[0] * t, b[1] - u1[1] * t], sgn = cr > 0 ? 1 : -1;
    const o: XY = [p1[0] - u1[1] * R * sgn, p1[1] + u1[0] * R * sgn];   // markaz: p1 dan burilish tomoniga
    const a0 = Math.atan2(p1[1] - o[1], p1[0] - o[0]), k = Math.max(2, Math.ceil(phi / (Math.PI / 12)));
    for (let j = 0; j <= k; j++) { const th = a0 + sgn * phi * j / k; out.push([o[0] + Math.cos(th) * R, o[1] + Math.sin(th) * R]); }
  }
  return out;
}
/** Chaikin silliqlash (yopiq halqa) — egri yoʻlaklar uchun */
const chaikin = (r: XY[], it = 2): XY[] => { let q = r; for (let k = 0; k < it; k++) { const o: XY[] = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q = o; } return q; };

/** Binokordan qaytgan egri bino: hamma tomoni kalta boʻlaklardan iborat, uzun devori yoʻq. Yoysimon binoda podyezd hovli tomonning oʻrtasida, halqada tashqi aylanada */
function egriEshik(b: Building, r: XY[]): Entry | null {
  const t = b.bk?.kont && bkShakl(b, r);
  if (t) {   // tashqi devori egilgan bino: hovli tomonning oʻrtasi, devorning haqiqiy joyi oyoq izidan olinadi
    const k = b.bk!.kont!, N = bkKontNuqta(k, 1), X = k.q[0] + k.q[2] / 2, Y = Math.min(...N.flatMap((p, i) => { const q = N[(i + 1) % N.length], a = p[0] - X, c = q[0] - X; return a * c > 0 || a === c ? [] : [p[1] + (q[1] - p[1]) * a / (a - c)]; })); if (!isFinite(Y)) return null;
    return { kind: 'podyezd', p: bkDunyo(t.R, X + b.bk!.x, Y - 1500 + b.bk!.y0), d: [t.R.d[0], t.R.d[1]] };
  }
  const s = b.bk?.egri && bkShakl(b, r); if (!s) return null; const L = s.R.L * 1000, B = s.R.B * 1000, e = b.bk!.egri!, { buk } = bkBuk(L, B, e), tashqi = e.t === 'halqa', P = (d: number): XY => { const q = buk(L / 2, tashqi ? B + d : -d); return bkDunyo(s.R, q[0] + b.bk!.x, q[1] + b.bk!.y0); }, p = P(1500), i = P(0), l = Math.hypot(i[0] - p[0], i[1] - p[1]) || 1;
  return { kind: 'podyezd', p, d: [(i[0] - p[0]) / l, (i[1] - p[1]) / l] };
}
/**
 * Hovliga kirishlar (eskiz): 1) arka — oʻtish markazi, yoʻnalish oʻtish boʻylab; 2) binolar oraligʻi — kvartal chetiga yaqin,
 * eni ≥ 3,5 m (ShNQ 2.07.01-23, 667-band: yongʻin mashinasi yoʻlagi eni ≥ 3,5 m) boʻshliq; 3) podyezd — har turar joy seksiyasining
 * hovli tomonidagi uzun devori oʻrtasi. Hovli tomoni — kvartal chegarasidan uzoqroq tomon.
 */
export function entriesOf(outer: XY[], own: Own[], arches: Own[]): Entry[] {
  const out: Entry[] = [], cen = outer.reduce((s, p) => [s[0] + p[0] / outer.length, s[1] + p[1] / outer.length] as XY, [0, 0] as XY);
  const unit = (v: XY): XY => { const L = Math.hypot(v[0], v[1]) || 1; return [v[0] / L, v[1] / L]; };
  const inward = (p: XY, d: XY): XY => (ringD([p[0] + d[0] * 3, p[1] + d[1] * 3], outer) >= ringD([p[0] - d[0] * 3, p[1] - d[1] * 3], outer) ? d : [-d[0], -d[1]]);
  // 1) arkalar
  for (const a of arches) {
    const r = a.r, c = r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length] as XY, [0, 0] as XY);
    let best: XY = [1, 0], bl = 0; for (let i = 0; i < r.length; i++) { const e: XY = [r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]], L = Math.hypot(e[0], e[1]); if (L > bl) { bl = L; best = e; } }
    const d = inward(c, unit(best));   // belgi — arkaning hovli tomondagi ogʻzida (tom ostida koʻrinmaydi)
    out.push({ kind: 'arka', p: [c[0] + d[0] * (bl / 2 + 3), c[1] + d[1] * (bl / 2 + 3)], d });
  }
  // 2) binolar oraligʻi (chetga yaqin, ≥ 3,5 m)
  const res = own.filter(x => x.b.floors > 0);
  const near = (p: XY) => ringD(p, outer);
  for (let i = 0; i < res.length; i++) for (let j = i + 1; j < res.length; j++) {
    let bd = Infinity, pa: XY = [0, 0], pb: XY = [0, 0];
    for (const p of res[i].r) for (let k = 0; k < res[j].r.length; k++) { const a = res[j].r[k], b = res[j].r[(k + 1) % res[j].r.length], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0, q: XY = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; pa = p; pb = q; } }
    for (const p of res[j].r) for (let k = 0; k < res[i].r.length; k++) { const a = res[i].r[k], b = res[i].r[(k + 1) % res[i].r.length], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0, q: XY = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; pa = q; pb = p; } }
    if (bd < 3.5 || bd > 40) continue;
    const m: XY = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2]; if (near(m) > 30) continue;
    if (res.some((x, k) => k !== i && k !== j && pointIn(m, [x.r]))) continue;
    if (arches.some(x => pointIn(m, [x.r]) || ringD(m, x.r) < 1.5)) continue;   // arka ostidagi oʻtish — «arka» sifatida
    const g = unit([pb[0] - pa[0], pb[1] - pa[1]]), d = inward(m, [-g[1], g[0]]);
    // haqiqiy oʻtish: koʻcha tomon (−d) binoga urilmasdan kvartal chetiga yetadi (ichki burchak — oʻtish emas)
    let reach = false;
    for (let t = 1; t <= 60; t += 1) { const q: XY = [m[0] - d[0] * t, m[1] - d[1] * t]; if (res.some(x => pointIn(q, [x.r]))) break; if (near(q) < 2 || !pointIn(q, [outer])) { reach = true; break; } }
    if (!reach) continue;
    if (out.some(e => Math.hypot(e.p[0] - m[0], e.p[1] - m[1]) < 8)) continue;
    out.push({ kind: 'oraliq', p: m, d, w: Math.round(bd * 10) / 10 });
  }
  // 3) podyezdlar: turar joy seksiyasining hovli tomonidagi eng uzun devori oʻrtasi (1,5 m tashqarida)
  for (const x of res) {
    if (!useDef(x.b.use).res) continue;
    const r = x.r, egri = egriEshik(x.b, r); if (egri) { out.push(egri); continue; } let best: { m: XY; n: XY; L: number; s: number } | null = null;
    const ccw = signedArea(r) > 0;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 6) continue;
      const n: XY = ccw ? [(b[1] - a[1]) / L, -(b[0] - a[0]) / L] : [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], m: XY = [(a[0] + b[0]) / 2 + n[0] * 1.5, (a[1] + b[1]) / 2 + n[1] * 1.5];
      const sc = near(m) + L * 0.15 - Math.hypot(m[0] - cen[0], m[1] - cen[1]) * 0.05;
      if (!best || sc > best.s) best = { m, n, L, s: sc };
    }
    if (best) out.push({ kind: 'podyezd', p: best.m, d: [-best.n[0], -best.n[1]] });
  }
  return out;
}
function yardOf(blk: { rings: XY[][]; area: number }, bi: number, own: Own[], park: Polygon[], doc: Project, arches: Own[] = [], roof?: { extra: MultiPolygon[] }, zones?: Zone[], quota?: PlayQuota, /** avtoturargohga kirish yoʻli */ road: Polygon[] = []): Yard | null {
    const B: Polygon = blk.rings.map(close);
    const fp = safeUnion(own.map(x => [close(x.r)] as Polygon));
    // binolar atrofidagi 3 m trotuar
    const ring3 = safeUnion(own.flatMap(x => corridor([...x.r, x.r[0]], 3)));
    const paveAll = tryOp(() => polygonClipping.intersection(polygonClipping.difference(ring3, fp), B), [] as MultiPolygon);
    // yer usti avtoturargoh (joylar va boʻlaklar) — hovli maydonchalari uning ustiga tushmaydi
    let free = diffSafe(B, [fp, paveAll, ...park], []);
    // yongʻin-qutqaruv yoʻlagi: maydonchalar va maysa unga tushmaydi
    const FB = roof ? blk.rings : fillSlits(blk.rings);
    let fire = fireLane(own, free, doc.settings, arches, FB === blk.rings ? B : FB.map(close), roof, park, roof ? undefined : { side: fireStreetSide(doc), carr: docCarriage(doc), site: doc.site ? doc.site.rings[0].map(frame(doc.origin).toLocal) : null, siteEdges: doc.siteEdges });
    // 12.12 (egasi, doska «Hovli variantlari»: 1–3-qoidalar): ogʻiz faqat koʻcha tomonda, ortigʻi olib tashlanadi — boʻshagan joy hovliga qaytadi
    if (fire?.mp.length && !roof) { const fr = frame(doc.origin); fire = { ...fire, mp: pruneMouths(fire.mp, fire.w, FB[0], docCarriage(doc), doc.site ? doc.site.rings[0].map(fr.toLocal) : null, doc.siteEdges) }; }
    if (fire?.mp.length) free = diffSafe(free, [fire.mp], free);
    if (road.length) free = diffSafe(free, road, free);
    if (!free.length) return null;
    const pave = road.length ? diffSafe(paveAll, road, paveAll) : paveAll;   // arka yoki tor oʻtishdagi kirish yoʻli trotuar emas
    // aholi (shu kvartal binolari)
    const pop = peopleOf(doc, own);
    // nomzod nuqtalar: erkin hududda, binolardan uzoqligi bilan
    // 04.11 (egasi, VMQ 1050): ELU muhofaza zonasida maydonchalar (15 «г») va daraxtlar (17 «в» — egasining roziligisiz) yoʻq, maysa — mumkin
    const eluMP: MultiPolygon = doc.limits?.length ? [...limitZones(doc).elu, ...limitZones(doc).yopiq].map(p => p.map(close)) as MultiPolygon : [];   // 23.12: usti yopilgan suv ustida ham maydoncha va daraxt yoʻq, maysa mumkin
    const freePlay = eluMP.length ? tryOp(() => polygonClipping.difference(free, eluMP), free) : free;
    const freeR = toMP(freePlay), cand: { p: XY; d: number }[] = [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of blk.rings[0]) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const step = Math.max(3, Math.sqrt((x1 - x0) * (y1 - y0) / 2500));
    for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) {
      const p: XY = [x, y]; if (!freeR.some(q => pointIn(p, q))) continue;
      cand.push({ p, d: Math.min(...own.map(o => ringD(p, o.r)), ringD(p, blk.rings[0]) + 4) });
    }
    cand.sort((a, b) => b.d - a.d); cand.length = Math.min(cand.length, 400);
    const freePlayBB = withBB(freePlay);
    const play: Yard['play'] = []; let taken: MultiPolygon = []; const takenBB: [number, number, number, number][] = [];
    const place = (kind: PlayKind, minD: number, cap: number, need0?: number, minA = 0, comb = false): boolean => {
      const need = need0 ?? (kind === 'tajriba' ? 0 : pop * PLAY_NORM[kind]); if (need < 15) return false;
      for (let a = Math.min(need, cap); a >= Math.max(minA, Math.min(need, cap) * 0.4); a *= 0.8) {
        for (const c of cand) {
          if (c.d < minD) break;
          const r = rectAt(c.p, a), poly: Polygon = [close(r)];
          // tez tekshiruvlar: burchaklar erkin hududda, band qilinganlar bilan toʻqnashmaydi, binolardan uzoq
          if (!r.every(q => freeR.some(f => pointIn(q, f)))) continue;
          const bx: [number, number, number, number] = [Math.min(...r.map(q => q[0])), Math.min(...r.map(q => q[1])), Math.max(...r.map(q => q[0])), Math.max(...r.map(q => q[1]))];
          if (takenBB.some(t => bx[0] < t[2] && bx[2] > t[0] && bx[1] < t[3] && bx[3] > t[1])) continue;
          if (Math.min(...r.map(q => Math.min(...own.map(o => ringD(q, o.r))))) < minD - 1) continue;
          // 22.12 (tezlik): toʻrtburchak qutisiga tegmaydigan boʻlaklar va teshiklar (binolar) kesishmaga taʼsir qilmaydi — tashlab ketiladi
          const fpN = nearMP(freePlayBB, bx);
          const inside = fpN.length ? boxClipArea(fpN, bx[0], bx[1], bx[2], bx[3]) : 0;
          if (inside < a * 0.97) continue;
          play.push({ kind, ring: r, need, area: a, kit: playKit(kind, r), ...(comb ? { comb: true as const } : {}) }); taken = taken.length ? safeUnion([taken, poly]) : [poly]; takenBB.push([bx[0] - 2, bx[1] - 2, bx[2] + 2, bx[3] + 2]); return true;
        }
      }
      return false;
    };
    const freeA = mpArea(free);
    /** UA: hi dan lo gacha kichrayib, eng katta sigʻadigan maydoncha; 1,5 m qadam, 12 yoʻnalish — kichik joy ham topiladi */
    const frU = frame(doc.origin), homes = projNorm(doc) === 'UA' ? doc.buildings.filter(b => b.floors > 0).map(b => b.footprint.map(frU.toLocal)) : [];   // qoʻshni kvartal uylari ham
    const fit = (kind: PlayKind, hi: number, lo: number, comb = false): number => {
      if (hi < 5 || lo > hi + 1e-6) return 0;
      const st = Math.max(1.5, Math.sqrt((x1 - x0) * (y1 - y0) / 12000)), pts: { p: XY; d: number }[] = [];
      for (let x = x0 + st / 2; x < x1; x += st) for (let y = y0 + st / 2; y < y1; y += st) {
        const p: XY = [x, y]; if (!freeR.some(q => pointIn(p, q)) || play.some(t => pointIn(p, [t.ring]))) continue;
        const d = Math.min(...homes.map(o => ringD(p, o))); if (d > UA_PLAY_D) pts.push({ p, d });
      }
      pts.sort((a, b) => b.d - a.d);
      for (let a = hi; ; a = Math.max(lo, a * 0.98)) {
        const w = Math.min(40, Math.sqrt(a * 1.5)), h = a / w;
        for (const c of pts) {
          if (c.d < UA_PLAY_D + h / 2 - 0.01) break;
          for (let i = 0; i < 12; i++) {
            const t = i * Math.PI / 12, ux = Math.cos(t), uy = Math.sin(t), at = (k: number, m: number): XY => [c.p[0] + ux * k * w / 2 - uy * m * h / 2, c.p[1] + uy * k * w / 2 + ux * m * h / 2];
            const r = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], edge = [...r, at(0, -1), at(1, 0), at(0, 1), at(-1, 0)];
            if (!edge.every(q => freeR.some(f => pointIn(q, f)))) continue;
            if (homes.some(o => edge.some(q => ringD(q, o) < UA_PLAY_D) || o.some(q => ringD(q, r) < UA_PLAY_D))) continue;
            // boshqa maydonchadan kamida 2 m
            if (play.some(z => edge.some(q => ringD(q, z.ring) < 2) || z.ring.some(q => pointIn(q, [r]) || ringD(q, r) < 2))) continue;
            const poly: Polygon = [close(r)]; if (tryOp(() => mpArea(polygonClipping.intersection(poly, freePlay)), 0) < a * 0.99) continue;
            play.push({ kind, ring: r, need: hi, area: a, kit: playKit(kind, r), ...(comb ? { comb: true as const } : {}) }); taken = taken.length ? safeUnion([taken, poly]) : [poly]; return a;
          }
        }
        if (a <= lo + 1e-6) return 0;
      }
    };
    // 31.10: bolalar maydonchasi birinchi (aks holda katta sport maydoni joyni egallab, bolalar maydonchasi tushmay qolardi)
    if (zones) for (const z of zones) for (let k = 0; k < (z.n ?? 1); k++) place(z.kind, z.minD, z.a ?? Math.min(z.cap, freeA * z.share), z.a ?? Math.min(z.cap, freeA * z.share));   // maktab / MTM uchastkasi zonalari (andoza)
    // 04.11 (egasi: «katta hovlida maydonchalar 4–5 emas, ~2 ta»): bolalar va kattalar dam olish maydonchasi — bitta (bolalar oʻyin + oʻrindiqlar,
    // maydon 4-jadval yigʻindisi, masofa — qattiqrogʻi, 10 m), keyin sport; xoʻjalik maydonchasi — alohida (20 m, 4-jadval)
    // 05.11: ShNQ 2.07.01-23, 91-band — birlashtirilgan maydoncha «150 m² dan kam boʻlmasligi lozim»: sigʻmasa — bolalar va kattalar alohida
    else if (projNorm(doc) === 'UA') {
      // табл. 6.4: bolalar + kattalar (0,9) birga, sport 2,0 — sigʻmasa 0,2 gacha; ShNQ 91-band (≥ 150 m²) bu yerda ishlamaydi
      const q = quota ?? { rest: pop * (UA_PLAY_NORM.bolalar + UA_PLAY_NORM.kattalar), sport: pop * UA_PLAY_NORM.sport, sportMin: pop * UA_PLAY_NORM.sportMin };
      fit('bolalar', q.rest, Math.min(q.rest, quota ? 30 : q.rest * 0.4), true);   // sigʻmagan qismi — keyingi kvartalda
      const s = Math.min(q.sport, Math.max(q.sportMin, freeA * 0.3)); fit('sport', s, Math.min(s, q.sportMin > 0.5 ? q.sportMin : s * 0.4));
    }
    else {
      const nb = pop * (PLAY_NORM.bolalar + PLAY_NORM.kattalar);
      if (!(nb >= 15 && place('bolalar', 10, Math.max(freeA * 0.28, Math.min(150, freeA * 0.5)), Math.max(150, nb), 150, true))) { place('bolalar', 10, freeA * 0.245); place('kattalar', 6, freeA * 0.035); }
      place('sport', 12, freeA * 0.3); place('xojalik', 20, freeA * 0.08);
    }
    // ichki yoʻlak: erkin hudud chegarasidan 5 m ichkarida (taxminan) — halqa
    const paths: MultiPolygon = [];
    for (const poly of freeR) {
      const outer = poly[0]; if (area(outer) < 600) continue;
      const cx = outer.reduce((s, p) => s + p[0], 0) / outer.length, cy = outer.reduce((s, p) => s + p[1], 0) / outer.length;
      const loop = outer.map(p => { const dx = cx - p[0], dy = cy - p[1], L = Math.hypot(dx, dy) || 1, k = Math.min(5, L * 0.35); return [p[0] + dx / L * k, p[1] + dy / L * k] as XY; });
      const sm = chaikin(loop, 2);   // egri halqa (canvas namunasi: toʻgʻri oʻq + egri yoʻlaklar)
      const c = corridor([...sm, sm[0]], 1); if (c.length) paths.push(...c);
      // toʻgʻri oʻq: har maydoncha markazidan halqaning eng yaqin nuqtasigacha (maydonchaga yetib keladigan yoʻlak)
      for (const q of play) {
        const qc = q.ring.reduce((s2, p) => [s2[0] + p[0] / q.ring.length, s2[1] + p[1] / q.ring.length] as XY, [0, 0] as XY);
        if (!pointIn(qc, [outer])) continue;
        let bp: XY = sm[0], bd = Infinity; for (const p of sm) { const d = Math.hypot(p[0] - qc[0], p[1] - qc[1]); if (d < bd) { bd = d; bp = p; } }
        if (bd > 2 && bd < 60) { const s3 = corridor([qc, bp], 0.75); if (s3.length) paths.push(...s3); }
      }
    }
    let pathsIn: MultiPolygon = paths.length ? tryOp(() => polygonClipping.intersection(safeUnion(paths), free), [] as MultiPolygon) : [];
    if (pathsIn.length && taken.length) pathsIn = tryOp(() => polygonClipping.difference(pathsIn, taken), pathsIn);
    const green = tryOp(() => polygonClipping.difference(free, ...(taken.length ? [taken] : []), ...(pathsIn.length ? [pathsIn] : [])), free);
    // daraxtlar: maysada, 8 m qadam, maydonchalarda emas; binodan ≥ 5 m (ShNQ 2.07.01-23, 35-jadval), turar joy binosidan ≥ 10 m —
    // 04.11 (audit): SanQvaN 0102-25, 103-band: «baland shoxli daraxtlar binolardan 10 m dan kam boʻlmagan masofada»
    const trees: XY[] = [], gR = toMP(green), tk = toMP(taken);
    for (let x = x0 + 4; x < x1; x += 8) for (let y = y0 + 4; y < y1; y += 8) {
      const p: XY = [x + ((Math.round(y) * 7) % 3) - 1, y + ((Math.round(x) * 5) % 3) - 1];
      if (!gR.some(q => pointIn(p, q)) || tk.some(q => pointIn(p, q))) continue;
      if (eluMP.length && toMP(eluMP).some(q => pointIn(p, q))) continue;
      if (own.some(o => ringD(p, o.r) < (pnUA() ? UA_TREE_WALL : useDef(o.b.use).res > 0 ? 10 : 5))) continue;
      if (fire && Math.min(...fire.tall.map(o => ringD(p, o.r))) < fire.d + fire.w + 1) continue;   // 676-band: yoʻlak va bino orasida daraxt qatori yoʻq
      trees.push(p);
    }
    return {
      block: bi, paving: toMP(pave), green: gR, paths: toMP(pathsIn), play, trees,
      ...(fire ? { fire: { lane: toMP(fire.mp), w: fire.w, d: fire.d, hmax: fire.hmax, area: mpArea(fire.mp), ...(fire.through ? { through: true } : {}), ...(fire.ends ? { ends: fire.ends } : {}), ...(fire.alley ? { alley: fire.alley.map(a => ({ band: toMP(a.band), axis: a.axis })) } : {}) } } : {}),
      areas: { block: blk.area, paving: mpArea(pave) + (fire ? mpArea(fire.mp) : 0), green: mpArea(green), play: play.reduce((t, q) => t + q.area, 0), paths: mpArea(pathsIn) },
    };
}

/** 86-band (ShNQ 2.07.01-23, 01/2-15 tahriri, 06.04.2026): koʻp kvartirali turar joy zonasi koʻkalamzor hududi ≥ 30 % (avval 25 %) */
export const GREEN_86 = 30;
/** 474-band, 1-xatboshi: aholi punkti hududlari, shu jumladan mavzening umumiy koʻkalamzorlashtirilganlik darajasi ≥ 25 % */
export const GREEN_474 = 25;
/** Yashillik balansi: yashil kvartallar + hovli maysasi (+ 87-band: maydoncha va yoʻlaklar, agar ≤ 30 %).
 *  08.12 (egasi, 3-band «tavsiya boʻyicha»): hovli maysasi uch xil joyda — tabiiy gruntda; yer osti avtoturargohi ustida (ugGreen — hovli yer sathida,
 *  86-band hisobiga kiradi: ShNQ 2.07.01-23, 92-band); yer usti stilobat tomida (stGreen, stPlay — sukutda kirmaydi, `settings.stGreen` bilan — TALQIN).
 *  Lab stilobati yer sathida turadi (poli yerda) — yarim yer osti emas (ShNQ 2.08.01-24 atamasi: pol yerdan qavat balandligining yarmigacha past). */
export function greenBalance(doc: Project, yards: Yard[]): { blocksGreen: number; yardGreen: number; yardPlay: number; counted: number; base: number; share: number; trees: number;
  ugGreen: number; stGreen: number; stPlay: number; stIn: boolean; shareSt: number; shareNoUg: number } {
  const plan = computePlan(doc);
  const blocksGreen = plan.blocks.filter(b => b.use === 'yashil').reduce((t, b) => t + b.area, 0);
  // 86-band: maktab va MTM uchastkalarisiz
  const base = plan.blocks.filter(b => b.use !== 'maktab' && b.use !== 'mtm').reduce((t, b) => t + b.area, 0) + plan.corridorArea;
  let yardGreen = 0, yardPlay = 0, ugGreen = 0, stGreen = 0, stPlay = 0;
  const greenBlocks = new Set(plan.blocks.map((b, i) => b.use === 'yashil' ? i : -1).filter(i => i >= 0));
  const ug = ugUnion(doc);
  const uaB = projNorm(doc) === 'UA', capped = (y: Yard) => { const pp = y.areas.play + y.areas.paths; if (uaB) return uaPlayCap(y.areas.green, pp); return pp <= 0.3 * y.areas.block ? pp : 0.3 * y.areas.block; };
  // yashil kvartal butunlay hisoblangan — uning hovli eskizi (yoʻlaklar, maysa) ikkinchi marta qoʻshilmaydi
  for (const y of yards) {
    if (greenBlocks.has(y.block) || y.social) continue;
    if (y.z) { stGreen += y.areas.green; stPlay += capped(y); continue; }
    yardGreen += y.areas.green; yardPlay += capped(y);
    if (ug.length && y.green.length) ugGreen += mpArea(tryOp(() => polygonClipping.intersection(y.green as MultiPolygon, ug), [] as MultiPolygon));
  }
  const stIn = doc.settings.stGreen === true && stGreen + stPlay > 0;
  const c0 = blocksGreen + yardGreen + yardPlay, counted = c0 + (stIn ? stGreen + stPlay : 0), sh = (v: number) => base > 0 ? v / base : 0;
  return { blocksGreen, yardGreen, yardPlay, counted, base, share: sh(counted), trees: yards.reduce((t, y) => t + y.trees.length, 0),
    ugGreen, stGreen, stPlay, stIn, shareSt: sh(c0 + stGreen + stPlay), shareNoUg: sh(counted - ugGreen) };
}

/** fireLane uchun koʻcha konteksti: loyiha koʻchalari qatnov qismi, uchastka chegarasi va uning turi */
/** keng alleya cheti fasaddan (675-band: 8–10 m) va eng katta eni */
const ALLEY_D = 9.9, ALLEY_MAX = 16;
/**
 * 19.12 (egasi: tutashma va burchaklarda burilish radiusi): kesma uchi qoʻshni (parallel emas) kesma oʻqiga aniq keltiriladi va w/2 ga
 * uzaytiriladi — burchakda w/2 × w/2 kertik qolmaydi, roundRing toʻliq radius (6 / 6 + w) bilan yumaloqlaydi.
 */
function cleanNodes(segs: [XY, XY][], w: number, isMouth: (p: XY) => boolean): [XY, XY][] {
  return segs.map((s, k) => {
    const L = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]); if (L < 0.5) return s;
    const u: XY = [(s[1][0] - s[0][0]) / L, (s[1][1] - s[0][1]) / L];
    const fix = (p: XY, dir: number): XY => {
      let best: number | null = null;
      segs.forEach((q, j) => {
        if (j === k) return; const l = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]); if (l < 0.5) return;
        const v: XY = [(q[1][0] - q[0][0]) / l, (q[1][1] - q[0][1]) / l], den = u[0] * v[1] - u[1] * v[0]; if (Math.abs(den) < 0.3) return;
        const a: XY = [q[0][0] - p[0], q[0][1] - p[1]], d = (a[0] * v[1] - a[1] * v[0]) / den, r = (a[0] * u[1] - a[1] * u[0]) / den;
        // ichkariga ≤ w + 3 m — kesishmadan keyingi kalta dum, u ham kesiladi (koʻcha ogʻzidan tashqari)
        if (d * dir <= 0.8 && d * dir >= (isMouth(p) ? -0.8 : -w - 3) && r > -0.8 && r < l + 0.8 && (best === null || d * dir > best * dir)) best = d;
      });
      const e = best === null ? 0 : best + dir * w / 2; return [p[0] + u[0] * e, p[1] + u[1] * e];
    };
    return [fix(s[0], -1), fix(s[1], 1)];
  });
}
/** Yumaloqlashdan oldin: mayda (< 0,3 m) pogʻona va bir chiziqdagi ortiqcha uchlar olinadi — aks holda radius qisqa qirraga siqiladi */
function deJog(r0: XY[]): XY[] {
  const r = r0.slice();
  for (let ch = true; ch && r.length > 4;) {
    ch = false;
    for (let i = 0; i < r.length && r.length > 4; i++) {
      const n = r.length, a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4 && (segD(b, a, c) > 0.15 || Math.hypot(c[0] - a[0], c[1] - a[1]) < 1)) continue;
      r.splice(i, 1); ch = true; break;
    }
  }
  return r;
}
type AlleyAxis = { i: number; j: number; o: XY; u: XY; n: XY; lo: number; hi: number; s: number; mid: number; half: number };
/** 19.12 (A6): boshqa kengroq oʻtish yoʻq boʻlsa, eni yoʻlak eniga teng (w … w + 1 m) oʻtish ham koʻchaga chiqish boʻladi */
const AL_EXACT = (all: Own[], e: { p: XY; d: XY }, w: number): boolean => {
  const side = (k: number) => { for (let t = 0; t < w; t += 0.25) { const q: XY = [e.p[0] + e.d[0] * 3 - e.d[1] * t * k, e.p[1] + e.d[1] * 3 + e.d[0] * t * k]; if (all.some(x => pointIn(q, [x.r]))) return true; } return false; };
  return side(1) && side(-1);
};
/**
 * Kvartal burchagida koʻcha boʻylab yotgan oxirgi boʻlak (chetdan ≤ w/2 + 2,5 m) oʻrniga — unga kelgan yoʻlak toʻgʻri koʻchaga chiqadi
 * (19.12, egasi A3 da belgilagan buralgan chiqish). segs va mouths joyida oʻzgaradi.
 */
function straightExit(segs: [XY, XY][], mouths: XY[], ob: XY[], rs: XY[][], w: number, carr: XY[][][]): void {
  const D = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (let m = 0; m < mouths.length; m++) {
    const k = segs.findIndex(s => s.some(p => D(p, mouths[m]) < 1)); if (k < 0) continue;
    const s = segs[k], e0 = D(s[0], mouths[m]) < 1 ? 0 : 1, E = s[1 - e0], L = D(s[0], s[1]); if (L > 45 || L < 1) continue;
    const u: XY = [(E[0] - s[e0][0]) / L, (E[1] - s[e0][1]) / L];
    for (let i = 0; i < ob.length; i++) {
      const a = ob[i], b = ob[(i + 1) % ob.length], l = D(a, b); if (l < 1) continue;
      const v: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; if (Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.1 || segD(E, a, b) > w / 2 + 2.5) continue;
      const j = segs.findIndex((q, x) => x !== k && q.some(p => D(p, E) < 1) && Math.abs((q[1][0] - q[0][0]) * v[0] + (q[1][1] - q[0][1]) * v[1]) < 0.1 * D(q[0], q[1])); if (j < 0) continue;
      const near = Math.max(0, Math.min(l, (E[0] - a[0]) * v[0] + (E[1] - a[1]) * v[1])), P: XY = [a[0] + v[0] * near, a[1] + v[1] * near], d = D(P, E) || 1, out: XY = [(P[0] - E[0]) / d, (P[1] - E[1]) / d];
      let street = false; for (let t = 0.5; t <= 25 && !street; t += 0.5) { const q: XY = [P[0] + out[0] * t, P[1] + out[1] * t]; street = carr.some(p => pointIn(q, p)); }
      // butun yangi boʻlak (P → E) boʻylab, faqat uchida emas: ingichka bino chiqigʻi ham yoʻlakni uzmasin
      const free = (q: XY) => !rs.some(r => pointIn(q, [r]) || ringD(q, r) < w / 2); let clear = free(P); for (let t = 0.5; t < d && clear; t += 0.5) clear = free([E[0] + out[0] * t, E[1] + out[1] * t]);
      if (!street || !clear) continue;
      const q = segs[j]; segs[j] = D(q[0], E) < 1 ? [P, q[1]] : [q[0], P]; segs.splice(k, 1); mouths[m] = P; break;
    }
  }
}
/**
 * Juft yoʻlaklar oʻrta oʻqqa yigʻiladi: kesib oʻtgan yoʻlaklar uchi oʻrta oʻqqa koʻchadi (toza T/L tutashma — radius roundRing da),
 * oʻqdan tashqarida qolgan ≥ w + 2 m boʻlaklar saqlanadi, boshi berk uchda — 12 × 12 m aylanish joyi (335-band).
 */
function mergeAlleys(segs: [XY, XY][], AL: AlleyAxis[], w: number, atEdge: (q: XY) => boolean, mouths: XY[]): { segs: [XY, XY][]; pads: XY[][]; bands: { parts: XY[][]; axis: [XY, XY] }[] } {
  const at = (a: AlleyAxis, t: number, v: number): XY => [a.o[0] + a.u[0] * t + a.n[0] * v, a.o[1] + a.u[1] * t + a.n[1] * v];
  const tv = (a: AlleyAxis, p: XY): XY => [(p[0] - a.o[0]) * a.u[0] + (p[1] - a.o[1]) * a.u[1], (p[0] - a.o[0]) * a.n[0] + (p[1] - a.o[1]) * a.n[1]];
  const used = new Set(AL.flatMap(a => [a.i, a.j])), out: [XY, XY][] = [];
  const inBand = (a: AlleyAxis, p: XY) => { const [t, v] = tv(a, p), m = a.s / 2; return t > a.lo - w && t < a.hi + w && Math.abs(v - m) < Math.abs(a.s) / 2 + 0.8; };
  segs.forEach((s, k) => {
    if (used.has(k)) return;
    const e = s.map(p => AL.find(a => inBand(a, p))), q = s.map((p, i) => e[i] ? at(e[i]!, tv(e[i]!, p)[0], e[i]!.mid) : p) as [XY, XY];
    // bitta tasma ichidagi boʻlak — ortiqcha; koʻcha ogʻziga olib borsa, oʻrta oʻqda saqlanadi
    const m = mouths.findIndex(p => s.some(x => Math.hypot(x[0] - p[0], x[1] - p[1]) < 1));
    if (e[0] && e[0] === e[1]) { if (m < 0 || Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) < 1) return; mouths[m] = Math.hypot(s[0][0] - mouths[m][0], s[0][1] - mouths[m][1]) < 1 ? q[0] : q[1]; out.push(q); return; }
    if (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) < 1) return;
    out.push(q);
  });
  const cross = [...out], bands: { parts: XY[][]; axis: [XY, XY] }[] = [], pads: XY[][] = [];
  for (const a of AL) {
    // oʻq uchi — eng yaqin kesib oʻtgan yoʻlakka; topilmasa va chetda boʻlmasa — aylanish joyi
    const end = (t0: number, dir: number) => {
      const c = cross.flatMap(s => { const [p, q] = s.map(x => tv(a, x)); if (Math.abs(q[0] - p[0]) > 0.5 * Math.abs(q[1] - p[1])) return []; const v0 = Math.min(p[1], q[1]), v1 = Math.max(p[1], q[1]); return a.mid > v0 - 1 && a.mid < v1 + 1 ? [(p[0] + q[0]) / 2] : []; })
        .filter(t => Math.abs(t - t0) < 10).sort((x, y) => dir * (y - x))[0];
      return { t: c ?? t0, free: c === undefined && !atEdge(at(a, t0, a.mid)) };
    };
    const A = end(a.lo, -1), Z = end(a.hi, 1);
    for (let m = 0; m < mouths.length; m++) {
      if (![a.i, a.j].some(k => segs[k].some(p => Math.hypot(p[0] - mouths[m][0], p[1] - mouths[m][1]) < 1))) continue;
      const t = tv(a, mouths[m])[0], E = Math.abs(t - A.t) < Math.abs(t - Z.t) ? A : Z; if (E === A ? t > A.t : t < Z.t) continue;
      E.free = false; if (Math.abs(t - E.t) > 0.5) out.push([at(a, E.t, a.mid), at(a, t, a.mid)]); mouths[m] = at(a, t, a.mid);
    }
    const axis: [XY, XY] = [at(a, A.t, a.mid), at(a, Z.t, a.mid)];
    out.push(axis);
    for (const k of [a.i, a.j]) {
      const [p, q] = segs[k].map(x => tv(a, x)), v = (p[1] + q[1]) / 2, t0 = Math.min(p[0], q[0]), t1 = Math.max(p[0], q[0]);
      if (A.t - t0 >= w + 8) out.push([at(a, t0, v), at(a, A.t, v)], [at(a, A.t, v), at(a, A.t, a.mid)]);
      if (t1 - Z.t >= w + 8) out.push([at(a, Z.t, v), at(a, t1, v)], [at(a, Z.t, v), at(a, Z.t, a.mid)]);
    }
    const b0 = A.t - w / 2, b1 = Z.t + w / 2, rect = (x0: number, x1: number, h: number) => [at(a, x0, a.mid - h), at(a, x1, a.mid - h), at(a, x1, a.mid + h), at(a, x0, a.mid + h)], parts = [rect(b0, b1, a.half)], h = FIRE_TURN / 2;
    if (A.free) { const r = rect(b0, b0 + FIRE_TURN, h); pads.push(r); parts.push(r); }
    if (Z.free) { const r = rect(b1 - FIRE_TURN, b1, h); pads.push(r); parts.push(r); }
    bands.push({ parts, axis });
  }
  return { segs: out, pads, bands };
}
type FireStreetCtx = { side?: ReturnType<typeof fireStreetSide>; carr: XY[][][]; site: XY[] | null; siteEdges?: 'kocha' | 'qoshni' };

/**
 * 18.12: fireNet kesmalaridan yongʻin yoʻlagi grafi — buildPlanarGraph → extractFacadeDemands (666/675-band, faqat H ≥ 28 m) →
 * selectFireSubgraph (talab qirralari + ≤ 2 ogʻiz, Steiner taxminiy, leaf pruning). Tanlangan graf toʻliq grafdan koʻproq fasadni
 * qoplamasiz qoldirsa, uzilsa yoki ogʻizi boʻlmasa — fireNet kesmalari oʻzgarishsiz qaytadi (zaxira).
 */
function fireGraphSegs(segs: [XY, XY][], block: XY[], all: Own[], tall: Own[], H: (x: Own) => number, w: number, ctx: FireStreetCtx, ol?: Outline[], minHeight?: number): { segs: [XY, XY][]; mouths: XY[] } {
  const none = { segs, mouths: [] as XY[] };
  const obstacles = all.map(x => x.r), near = (p: XY, a: XY, b: XY) => segD(p, a, b) < 0.3;
  const skipFacade = ol ? (a: XY, b: XY) => ol.some(x => x.ring.some((p, i) => x.skip[i] && near(a, p, x.ring[(i + 1) % x.ring.length]) && near(b, p, x.ring[(i + 1) % x.ring.length]))) : undefined;
  const G = tryOp(() => buildPlanarGraph(segs, block, { carriage: ctx.carr, site: ctx.site, siteEdges: ctx.siteEdges ?? 'kocha', w, obstacles }), null);
  if (!G || !G.edges.length) return none;
  const dem = tryOp(() => extractFacadeDemands(tall.map((x, i) => ({ id: 'b' + i, ring: x.r, height: H(x), isRes: useDef(x.b.use).res > 0 })), block, { w, carriage: ctx.carr, allBuildings: obstacles, skipFacade, ...(minHeight != null ? { minHeight } : {}) }), []);
  const S = tryOp(() => selectFireSubgraph(G, dem, block, w, { obstacles }), null);
  if (!S || !S.edges.length) return none;
  const q0 = tryOp(() => measureFireGraphQuality(G, dem, w, { obstacles }), null);
  if (!q0) return none;
  // ogʻizlar — selectFireSubgraph tanlagan ikkitasi (koʻcha bor tomon, qarama-qarshi afzal)
  const keepP = S.nodes.filter(n => n.kind === 'mouth' && n.streetClass !== 'neighbor').map(n => n.p);
  const isKeep = (p: XY) => keepP.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1);
  // 18.12 (egasi: «boshi berk dumlar, ulanmagan uchlar boʻlmasin»): ikki nomzod — (a) tanlangan qism-graf, (b) toʻliq graf.
  // Ikkalasida ham tanlanmagan ogʻizga yoki kvartal chetiga olib boruvchi dumlar rekursiv kesiladi; meʼyor qoplami, bogʻliqlik
  // va ogʻiz saqlangan nomzodlardan boshi berk uchi eng kami (teng boʻlsa — qisqarogʻi) olinadi.
  const prune = (g: typeof G) => {
    let E = g.edges;
    const bad = new Set(g.nodes.filter(n => (n.kind === 'mouth' && !isKeep(n.p)) || (minHeight == null && n.kind !== 'mouth' && ringD(n.p, block) < w / 2 + 2.5)).map(n => n.id));
    for (let changed = true; changed;) {
      changed = false; const deg = new Map<number, number>(); for (const e of E) { deg.set(e.u, (deg.get(e.u) ?? 0) + 1); deg.set(e.v, (deg.get(e.v) ?? 0) + 1); }
      const nx = E.filter(e => !((bad.has(e.u) && deg.get(e.u) === 1) || (bad.has(e.v) && deg.get(e.v) === 1)));
      if (nx.length < E.length) { E = nx; changed = true; }
    }
    const F = { ...g, edges: E }, q = tryOp(() => measureFireGraphQuality(F, dem, w, { obstacles }), null);
    return q && q.mouthCount >= 1 && q.connectedComponents <= 1 && q.uncoveredFacades <= q0.uncoveredFacades ? { F, q } : null;
  };
  const cands = [prune(S), prune(G)].filter((c): c is NonNullable<typeof c> => !!c)
    .sort((a, b) => a.q.deadEndCount - b.q.deadEndCount || a.q.totalLength - b.q.totalLength);
  if (!cands.length) return none;
const { F } = cands[0], out: [XY, XY][] = graphToSegments(F), used = new Set(F.edges.flatMap(e => [e.u, e.v]));
  // 18.12 (egasi: «ulanishlarda xato — boshi berk dumlar»): bir-biriga yaqin ikki boshi berk uch (ogʻiz emas) toʻgʻri kesma bilan
  // ulanadi — dum halqaga aylanadi, aylanish maydonchasi kerak boʻlmaydi; kesma binoni kesib oʻtmasligi shart
  const key = (p: XY) => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10), dg = new Map<string, number>();
  for (const s of out) for (const p of s) dg.set(key(p), (dg.get(key(p)) ?? 0) + 1);
  const ends = out.flatMap(s => s).filter((p, i, a) => dg.get(key(p)) === 1 && !isKeep(p) && a.findIndex(q => key(q) === key(p)) === i);
  const cross = (a: XY, b: XY, c: XY, d: XY) => { const o = (p: XY, q: XY, r: XY) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  const blocked = (a: XY, b: XY) => obstacles.some(r => r.some((p, i) => cross(a, b, p, r[(i + 1) % r.length])) || pointIn([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [r]));
  const done = new Set<string>();
  for (const p of ends) {
    if (done.has(key(p))) continue;
    const q = ends.filter(q => q !== p && !done.has(key(q))).map(q => ({ q, d: Math.hypot(q[0] - p[0], q[1] - p[1]) })).filter(o => o.d <= 2 * w + 14 && !blocked(p, o.q)).sort((x, y) => x.d - y.d)[0];
    if (q) { out.push([p, q.q]); done.add(key(p)); done.add(key(q.q)); continue; }
    // juft topilmasa — eng yaqin boshqa yoʻlak kesmasiga (uchi emas, oʻrtasiga ham) ulanadi
    let best: { c: XY; d: number } | null = null;
    for (const s of out) {
      if (key(s[0]) === key(p) || key(s[1]) === key(p)) continue;
      const dx = s[1][0] - s[0][0], dy = s[1][1] - s[0][1], L2 = dx * dx + dy * dy; if (L2 < 1) continue;
      const k = Math.max(0, Math.min(1, ((p[0] - s[0][0]) * dx + (p[1] - s[0][1]) * dy) / L2)), c: XY = [s[0][0] + k * dx, s[0][1] + k * dy], d = Math.hypot(c[0] - p[0], c[1] - p[1]);
      if (d > 0.5 && d <= w + 10 && (!best || d < best.d) && !blocked(p, c)) best = { c, d };
    }
    if (best) { out.push([p, best.c]); done.add(key(p)); }
  }
  return out.length ? { segs: out, mouths: F.nodes.filter(n => n.kind === 'mouth' && isKeep(n.p) && used.has(n.id)).map(n => n.p) } : none;
}
