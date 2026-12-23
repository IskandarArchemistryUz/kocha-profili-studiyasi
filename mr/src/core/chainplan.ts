/**
 * Seksiya generatori — yangi usul (egasi 08.12, `claude/seksiya-mantiq-tahlil-08-12.md` 11–17-boʻlimlar; prototip `sxema7.py`).
 *
 * 1-qism: bino konturini **eni oʻzgarmaydigan toʻgʻri qanotlar zanjiri**ga ajratish (blok, L 90°, qiyshiq L, U, Z).
 * Har qanot: oʻq chizigʻi (boshi o, yoʻnalishi u, uzunligi L), eni D; qanotlar tugunda tutashadi — 90° (kvadrat) yoki qiya kesim (miter).
 * Zanjirga tushmaydigan shakl (egri, eni oʻzgaruvchan, minora, hovlili halqa) — null: hozircha eski generator.
 */
import { onPN, pnUA } from './plannorm';
import polygonClipping, { type Polygon } from 'polygon-clipping';
import { signedArea, type XY } from './geo';
import { faceLen } from './seysmik';
import { mopPaths, type RulePlan } from './sectionplan';

export interface ChainArm {
  /** oʻq chizigʻi boshi (tugunda — tugun nuqtasi) */ o: XY; /** birlik yoʻnalish */ u: XY; /** chap normal */ n: XY;
  /** oʻq chizigʻi uzunligi (tugundan tugungacha yoki uchgacha) */ L: number;
}
export interface ChainNode {
  /** qoʻllar indeksi: A = k, B = k + 1 */ k: number; /** burilish, gradus (+ chapga) */ turn: number;
  /** ichki burchak, gradus (180 − |turn|) */ th: number; /** 'sq' — 90°, 'mi' — qiyshiq */ kind: 'sq' | 'mi';
  /** oʻqlar kesishuvi */ X: XY; /** ichki burchak nuqtasi (fasadda) */ ic: XY; /** tashqi burchak nuqtasi */ O: XY;
  /** qiya kesim uzunligining yarmi oʻq boʻylab: H / tan(th/2) */ c: number;
}
export interface Chain { D: number; H: number; arms: ChainArm[]; nodes: ChainNode[] }

const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]];
const mul = (a: XY, k: number): XY => [a[0] * k, a[1] * k];
const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1];
const cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0];
const len = (a: XY) => Math.hypot(a[0], a[1]);
const unit = (a: XY): XY => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };

/** bir chiziqdagi va juda yaqin uchlarni olib tashlash */
function clean(r0: XY[]): XY[] {
  let r = r0.filter((p, i) => len(sub(p, r0[(i + 1) % r0.length])) > 0.05);
  for (let changed = true; changed && r.length > 3;) {
    changed = false;
    for (let i = 0; i < r.length; i++) {
      const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length];
      if (Math.abs(cross(unit(sub(b, a)), unit(sub(c, b)))) < 0.01 && dot(sub(b, a), sub(c, b)) > 0) { r = r.filter((_, j) => j !== i); changed = true; break; }
    }
  }
  return r;
}

/**
 * Qanotlar zanjiri. Usul: kontur qirralari juftlanadi — qarama-qarshi (antiparallel) va bir-birining proyeksiyasida yotgan qirralar
 * orasidagi masofa — qanot eni; eng koʻp uchraydigan en D. Har juftning oʻrta chizigʻi — qanot oʻqi; qoʻshni oʻqlar kesishuvi — tugun.
 * Tekshiruv: zanjirdan qayta qurilgan kontur asl kontur bilan mos (maydon farqi ≤ 2 %).
 */
export function wingChain(ring0: XY[], minOv = 2): Chain | null {
  let r = clean(ring0); if (r.length < 4) return null;
  if (signedArea(r) < 0) r = [...r].reverse();
  const n = r.length, E = r.map((p, i) => { const q = r[(i + 1) % n], d = sub(q, p); return { a: p, b: q, u: unit(d), L: len(d) }; });
  // qarama-qarshi qirralar juftlari: antiparallel, proyeksiyalari ≥ 2 m ustma-ust
  type Pair = { i: number; j: number; d: number; ov: number; mid: number };
  const pairs: Pair[] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const ei = E[i], ej = E[j]; if (dot(ei.u, ej.u) > -0.999) continue;
    const nrm: XY = [-ei.u[1], ei.u[0]], d = dot(sub(ej.a, ei.a), nrm); if (d <= 1) continue;   // ichki tomonda (CCW — chap)
    const t0 = dot(sub(ej.a, ei.a), ei.u), t1 = dot(sub(ej.b, ei.a), ei.u), lo = Math.max(0, Math.min(t0, t1)), hi = Math.min(ei.L, Math.max(t0, t1));
    if (hi - lo >= minOv) pairs.push({ i, j, d, ov: hi - lo, mid: (lo + hi) / 2 });
  }
  if (!pairs.length) return null;
  // eng koʻp uchraydigan en (0,1 m aniqlikda, ustma-ust uzunligi ogʻirligi bilan)
  // qisqa qanotli L da (27×27 q15) qanot boʻyi ham «en» boʻlib koʻrinadi — avval seksiya chuqurligiga mos (11,5–19 m) juftlar
  const plaus = pairs.filter(p => p.d >= 11.5 - 0.15 && p.d <= 19 + 0.15), src = plaus.length ? plaus : pairs;
  const hist = new Map<number, number>(); for (const p of src) { const k = Math.round(p.d * 10) / 10; hist.set(k, (hist.get(k) ?? 0) + p.ov); }
  // 22.12 (egasi, J5 / K4 varaqlari: burchakning kalta tomoni 6 m): 13 m li qanotda butun L ning boʻyi (13 + 6 = 19 m) ham 11,5–19 m oraligʻiga
  // tushib, «en» boʻlib tanlanardi — zanjir qurilmay, eski generatorga oʻtardi. Endi enlar navbat bilan sinaladi: maydoni mos kelgan birinchisi
  for (const D of [...hist.entries()].sort((a, b) => b[1] - a[1]).map(q => q[0])) { const c = chainOfWidth(r, E, pairs, D); if (c) return c; }
  return null;
}
type ChPair = { i: number; j: number; d: number; ov: number; mid: number };
/** bitta en (D) uchun zanjir; konturi asl bilan mos kelmasa — null */
function chainOfWidth(r: XY[], E: { a: XY; b: XY; u: XY; L: number }[], pairs: ChPair[], D: number): Chain | null {
  const n = r.length, H = D / 2;
  const good = pairs.filter(p => Math.abs(p.d - D) <= 0.15);
  // qanot oʻqlari: har juftning oʻrta chizigʻi (nuqta + yoʻnalish); bir chiziqdagilari birlashadi
  type Ax = { p: XY; u: XY; m?: XY };
  const axes: Ax[] = [];
  for (const p of good) {
    const ei = E[p.i], nrm: XY = [-ei.u[1], ei.u[0]], mp = add(ei.a, mul(nrm, H));
    if (!axes.some(a => Math.abs(cross(a.u, ei.u)) < 0.01 && Math.abs(cross(a.u, sub(mp, a.p))) < 0.1)) axes.push({ p: mp, u: ei.u, m: add(mp, mul(ei.u, p.mid)) });
  }
  if (axes.length > 4) return null;     // hozircha ≤ 4 qanot (blok, L, U, Z)
  // oʻqlar tartibi: konturning bir uchidan — har oʻq faqat bitta (uch) yoki ikkita (oʻrta) qoʻshniga ega
  const meet = (a: Ax, b: Ax): XY | null => { const den = cross(a.u, b.u); if (Math.abs(den) < 1e-6) return null; const t = cross(sub(b.p, a.p), b.u) / den; return add(a.p, mul(a.u, t)); };
  const inside = (q: XY) => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++) if ((r[i][1] > q[1]) !== (r[j][1] > q[1]) && q[0] < (r[j][0] - r[i][0]) * (q[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const adj = axes.map((a, i) => axes.map((b, j) => { if (i === j) return false; const X = meet(a, b); return !!X && inside(X); }));
  const deg = adj.map(row => row.filter(Boolean).length);
  let start = axes.length === 1 ? 0 : deg.findIndex(d => d === 1); if (start < 0) return null;
  const order = [start], used = new Set(order);
  while (order.length < axes.length) { const cur = order[order.length - 1], nx = adj[cur].findIndex((v, j) => v && !used.has(j)); if (nx < 0) return null; order.push(nx); used.add(nx); }
  // har oʻqning chegaralari: uchida — kontur qirrasigacha (oʻq chizigʻi kontur bilan kesishuvi), oʻrtada — tugunlar
  const hitEnd = (a: Ax, dir: 1 | -1, from: XY): XY | null => {
    let best: XY | null = null, bt = Infinity;
    for (const e of E) {
      const den = cross(mul(a.u, dir), sub(e.b, e.a)); if (Math.abs(den) < 1e-9) continue;
      const w = sub(e.a, from), t = cross(w, sub(e.b, e.a)) / den, s = cross(w, mul(a.u, dir)) / den;
      if (t > 0.05 && s >= -1e-6 && s <= 1 + 1e-6 && t < bt) { bt = t; best = add(from, mul(a.u, dir * t)); }
    }
    return best;
  };
  const ax = order.map(i => axes[i]);
  const Xs: XY[] = []; for (let k = 0; k + 1 < ax.length; k++) { const X = meet(ax[k], ax[k + 1]); if (!X) return null; Xs.push(X); }
  // uch qanot: tugundan oʻq boʻylab ikki tomonga — uzoqroq kesishuv qanot tomoni (qarama-qarshisi tugun kvadratidan chiqib ketadi).
  // 22.12: oʻtmas burchakda (130°) kalta qanot (6 m) qarama-qarshi tomondagi tashqi fasaddan yaqin — tomon qanotning juft qirralari oʻrtasidan olinadi
  const farEnd = (X: XY, a: Ax): XY | null => {
    const s = a.m ? dot(sub(a.m, X), a.u) : 0; if (Math.abs(s) > 0.5) return hitEnd({ p: X, u: a.u }, s > 0 ? 1 : -1, X);
    const c = [hitEnd({ p: X, u: a.u }, 1, X), hitEnd({ p: X, u: a.u }, -1, X)].filter((q): q is XY => !!q);
    return c.sort((x, y) => len(sub(y, X)) - len(sub(x, X)))[0] ?? null;
  };
  const arms: ChainArm[] = [], nodes: ChainNode[] = [];
  for (let k = 0; k < ax.length; k++) {
    let p0: XY, p1: XY;
    if (ax.length === 1) {
      // oʻq chizigʻidagi ichki nuqtadan (juftning oʻrtasi) ikki tomonga
      const m = ax[0].m ?? ax[0].p;
      const e0 = hitEnd(ax[0], -1, m), e1 = hitEnd(ax[0], 1, m); if (!e0 || !e1) return null; p0 = e0; p1 = e1;
    } else if (k === 0) { const e = farEnd(Xs[0], ax[0]); if (!e) return null; p0 = e; p1 = Xs[0]; }
    else if (k === ax.length - 1) { const e = farEnd(Xs[k - 1], ax[k]); if (!e) return null; p0 = Xs[k - 1]; p1 = e; }
    else { p0 = Xs[k - 1]; p1 = Xs[k]; }
    const u = unit(sub(p1, p0)); arms.push({ o: p0, u, n: [-u[1], u[0]], L: len(sub(p1, p0)) });
  }
  for (let k = 0; k + 1 < arms.length; k++) {
    const A = arms[k], B = arms[k + 1], turn = Math.atan2(cross(A.u, B.u), dot(A.u, B.u)) * 180 / Math.PI, th = 180 - Math.abs(turn);
    if (th < 45 || th > 176) return null;     // 23.12 (egasi, K7): 165° dan tekisroq egilish ham (172°) burchak seksiyasi bilan yechiladi, avval eski usulga oʻtardi
    const sg = turn > 0 ? 1 : -1, c = H / Math.tan((th / 2) * Math.PI / 180), X = B.o;
    const ic = add(add(X, mul(A.u, -c)), mul(A.n, sg * H)), O: XY = [2 * X[0] - ic[0], 2 * X[1] - ic[1]];
    nodes.push({ k, turn, th, kind: Math.abs(Math.abs(turn) - 90) < 1 ? 'sq' : 'mi', X, ic, O, c });
  }
  // 22.12: kvadratda (15 × 15 m) ikki juft qirra bor, lekin ikkinchi qanot yoʻq — tugun butun binoni egallab, uchlarda nol maydonli ikki «kvartira»
  // chiqardi. Burchak boʻlishi uchun erkin uchli qanot ichki burchakdan kamida 0,5 m chiqib tursin (chainPlan dagi eng qisqa qanot, minOv)
  if (nodes.length && (arms[0].L - nodes[0].c < 0.5 - 1e-6 || arms[arms.length - 1].L - nodes[nodes.length - 1].c < 0.5 - 1e-6)) return null;
  // tekshiruv: zanjir konturining maydoni asl bilan mos
  const rebuilt = chainOutline({ D, H, arms, nodes });
  const A0 = Math.abs(signedArea(r)), A1 = Math.abs(signedArea(rebuilt));
  if (Math.abs(A1 - A0) / A0 > 0.02) return null;
  return { D, H, arms, nodes };
}

/** Zanjir konturi (chap va oʻng fasadlar, tugunlarda ic / O) */
export function chainOutline(c: Chain): XY[] {
  const { arms, nodes, H } = c, A0 = arms[0], An = arms[arms.length - 1];
  const Lp: XY[] = [add(A0.o, mul(A0.n, H))], Rp: XY[] = [add(A0.o, mul(A0.n, -H))];
  for (const nd of nodes) { const left = nd.turn > 0; Lp.push(left ? nd.ic : nd.O); Rp.push(left ? nd.O : nd.ic); }
  const e = add(An.o, mul(An.u, An.L)); Lp.push(add(e, mul(An.n, H))); Rp.push(add(e, mul(An.n, -H)));
  return [...Lp, ...Rp.reverse()];
}

/* ================================================================================================================================
 * 2-qism: zanjir boʻyicha seksiyalar, yadrolar va kvartiralar — prototip `sxema7.py` (egasi 08.12) qoidalari, bir xil tartibda.
 * Oʻlchamlar metrda; qanot koordinatalari: s — oʻq boʻylab (qanot boshidan), v — chap normal boʻylab (oʻq chizigʻidan).
 * ================================================================================================================================ */

const STEP0 = 3.3, NET = 0.85, SECMIN = 275, SL = 5.7, GAP = 0.1, SBD = 5.1;
let CW = 1.6, CE = CW / 2, SW = 2.8;
const LDIM: Record<number, [number, number]> = { 630: [2.2, 2.2], 1000: [3.0, 2.4] };
const LOBW: Record<number, number> = { 630: 1.6, 1000: 2.1 };
const MINA: Record<string, number> = { S: 28, '1x': 28, '2x': 48, '3x': 64, '4x': 80 };   // ShNQ 2.08.01-24, 1-jadval (sof)
const PROJ = 6.0;   // QMQ 2.01.03-19, 3.1.1: monolit / karkas — chiqib turgan qism ≤ 6 m (UA: DBN da raqam yoʻq — AMALIYOT sifatida qoladi)
/** 22.12: oʻlchov yoʻli, m — kontur tashqi devor yuzidan oʻlchanadi, oʻqlar orasi undan qisqa; 6,06 m li tayyor burchak (qiyshiq uchastkada yaxlitlangan) butunlay rad etilib, eski generatorga oʻtardi */
const PROJ_T = 0.1;
// 19.12: ДБН В.2.2-15:2019 — 5.7 yoʻlak sof ≥ 1,8 m; 5.8 marsh ≥ 1,35 m; 1-jadval maydonlari (sectionplan.ts dagi bilan bir xil)
onPN(ua => { CW = ua ? 2.0 : 1.6; CE = CW / 2; SW = ua ? 3.0 : 2.8; Object.assign(MINA, ua ? { '2x': 44, '3x': 56, '4x': 70 } : { '2x': 48, '3x': 64, '4x': 80 }); });

type End = { kind: 'node'; cut: number; k: number } | { kind: 'free' } | { kind: 'wall' };
class Arm {
  n: XY; H: number; blind: [number, number, number][] = []; st = STEP0;
  constructor(public name: string, public o: XY, public u: XY, public L: number, public D: number, public e0: End, public e1: End, public off: number) { this.n = [-u[1], u[0]]; this.H = D / 2; }
  P(s: number, v: number): XY { return [this.o[0] + this.u[0] * s + this.n[0] * v, this.o[1] + this.u[1] * s + this.n[1] * v]; }
  box(a: number, b: number, v0: number, v1: number): XY[] { return [this.P(a, v0), this.P(b, v0), this.P(b, v1), this.P(a, v1)]; }
  p(s: number) { return this.off + s; }
  s_of(p: number) { return p - this.off; }
  sOfPt(p: XY) { return (p[0] - this.o[0]) * this.u[0] + (p[1] - this.o[1]) * this.u[1]; }
  get ra() { return this.e0.kind === 'node' ? this.e0.cut : 0; }
  get rb() { return this.L - (this.e1.kind === 'node' ? this.e1.cut : 0); }
  /** koʻndalang oʻqlar (modul chegaralari): qadam st, oxirgisi rb da */
  axes(): number[] { const n = Math.max(1, Math.round((this.rb - this.ra) / this.st)); const out: number[] = []; for (let k = 0; k < n; k++) out.push(this.ra + k * this.st); out.push(this.rb); return out; }
}
interface Nd { k: number; A: Arm; B: Arm; tsg: number; c: number; X: XY; ic: XY; O: XY; kind: 'sq' | 'mi'; pX: number; th: number }
interface Stub { sd: number; s0: number; s1: number; d: number; /** zina tomoni majburiy (s1 tomonda — true) */ mir?: boolean; /** chiqiq uchi — chok (tana davom etadi) */ endBlind?: boolean }
interface Bld { /** 23.12: yechim tez oʻtishda emas, toʻliq variantlar bilan topilgan — koʻzgu yechim ham toʻliq variantlardan qidiriladi */ slow?: boolean; /** 23.12 (tezlik): shu binoning hisoblangan seksiyalari (bestSection) — DP oʻtishlari va koʻzgu yechim qayta hisoblamaydi */ memo?: Map<string, Best>; /** 22.12: lift shaxtasi kvartira devoriga tegadigan reja olinmaydi (ChainResult.clear) */ clearLift?: boolean; /** 22.12 (tezlik): rad etilgan rejalar — bitta bino bir necha marta (tez, toʻla, chuqur kvartira bilan) hisoblanganda takror chizilmaydi */ rej?: Rejects; /** 22.12 (tezlik): faqat darkDeep sababli rad etilgan reja boʻlsa hit = true — boʻlmasa deepOk bilan qayta hisob aynan shu natijani beradi */ deepLog?: { hit: boolean }; /** 22.12 (tezlik): shundan koʻp uzunligi kesiladigan yechim kerak emas, m (chaqiruvchi baribir rad etadi) */ maxDrop?: number; /** 22.12: orqasi berk uzun binoda zina yonida yorugʻ choʻntakli yadro (coreFd pk) ham sinaladi */ pocket?: boolean; /** 23.12: seksiyalar soni shundan oshadigan yechim kerak emas */ maxSec?: number; /** 22.12: chok enining yarmi, m — chokka tutash seksiyadan olinadi */ jh?: number; /** 22.12: orqasi berk joydagi chuqur kvartira (darkDeep) rad etilmaydi — chaqiruvchi (chainOnce) uni ichki reja bilan tekshiradi */ deepOk?: boolean; /** 22.12 (egasi, L7): bino uchi rejasiz qolsa — qoʻshimcha imkoniyatlar bilan qayta hisob (1 — zina eshigi zina katagining istalgan joyida) */ loose?: number; /** 22.12: 28–50 m li bino — burchakda N2 zina mumkin (197-band) */ n2?: boolean; /** 22.12: burchak seksiyasi bahosi (cornerScore) oʻchiq — qorongʻi kvartira chiqqanda qayta sinash uchun */ cornerOff?: boolean; /** 13.12 (egasi, 30-rasm — kichik oʻtkir L): uzaytirilgan erkin uchda toʻla chuqurlikdagi kvartira (T3, yoʻlak oxirida) */ endT3?: [boolean, boolean]; /** 13.12: yadro faqat ichki burchakda (qanot yadrolari yoʻq) */ cornerOnly?: boolean; /** 12.12: kvartira oʻlchami sinfi koeffitsienti (SIZEK) */ szk?: number; /** 12.12 kech (tezlik): toʻgʻri bino — siljishga bogʻliq boʻlmagan seksiya xotirasi (bestSection) */ tmemo?: Map<string, Best>; /** 12.12 kech: shu bino uchun miks ogʻirligi (qorongʻi kvartira chiqsa — pasaytirilib qayta) */ mixW?: number; /** 12.12 17:38 (egasi): bino 9 qavatdan baland — qavatda ≥ 8 kvartirali seksiyada 4 lift (2 + 2) */ lifts4?: boolean; /** 12.12 kech (Olmaota etaloni): loyiha miksidan qator naqshi (modullarda) va maqsad ulushlari [1x+S, 2x, 3x+4x] */ pattern?: number[]; target?: [number, number, number]; /** 12.12 15:24 (egasi, T60 poyasi): yoʻlak butun uzunlik boʻylab — erkin uchda yoʻlak derazasi (W), chok tomonda qatorlar chokkacha (N) */ stemEnds?: boolean; stub?: Stub; arms: Arm[]; nodes: Nd[]; D: number; H: number; tall: boolean; kgs: number[]; p0: number; p1: number; amax: number; chok: boolean; maxLen: number | null; liftBuf: boolean; outline: XY[]; noDrop?: boolean; /** tezkor bosqich: kam variant (DP), keyin tanlangan seksiyalar toʻliq */ fast?: boolean; /** haqiqiy kontur (qiyshiq uchlar bilan) */ ring?: XY[]; /** 11.12: bino uchlari qiyshiqmi (haqiqiy konturda uch devori oʻqqa tik emas) */ skew?: [boolean, boolean]; /** 22.12: kesik burchaklar (faska) — [nuqta, ichkariga normal, kesilgan uchburchak maydoni] */ cham?: [XY, XY, number][]; dropped?: [number, number][]; built?: [number, number];
  /** 09.12 (egasi: «100 lab generatsiya»): variantlar sanogʻi — burchak kvartirasi boʻlinish chegarasi va har bir yaroqli seksiya rejasi */
  explore?: { tipOver: number; sink?: (pl: SecPl, desc: string, bad: string[]) => void } }
type Occ = [string, number, number, number];
interface Lift { q: XY[]; kg: number; door: [XY, XY] }
interface ZB { arm: string; s0: number; si: number; w: number; poly: XY[] }
interface Core {
  kind: 'F' | 'FB' | 'J'; arm: string; var?: string; node?: number; endnode?: number; stair: XY[] | null; tamb: XY[][]; lifts: Lift[]; lobby: XY[][];
  ombor: XY[][]; tex: XY[][]; give: XY[][]; glaze: [XY, XY][]; zB: ZB | null; occ: Occ[]; door: [string, number]; /** 22.12: zina eshigi yoʻlak boʻylab shu oraliqda istalgan joyda boʻlishi mumkin (door — oʻrtasi) */ doorR?: [number, number]; window: boolean; facade: number; pocket?: boolean;
  /** 1-qavatda ikkinchi fasadga chiqish (zina yonidan oʻtish) */ entry?: XY[];
  /** 11.12: lift xolli (lobby ning qismi) — 328-band «umumiy yoʻlaklar» poliga kirmaydi (TALQIN, egasi: «bitta koridor ochamiz») */ hall?: XY[][];
  /** 12.12: yadro bilan birga keladigan kvartiralar (T chiqigʻidagi kvartira) */ extra?: Flat[];
  /** 12.12: 1-qavatda ikkinchi chiqish (T chiqigʻida — zina tagidan yon fasadga) */ entry2?: XY[];
  /** 22.12: yadro chetidagi ortiqcha joy — [tomon, s0, s1, qator qaysi yonda (0 — chapda, 1 — oʻngda), butunlay beriladi (zina yonidagi modul ortigʻi)] */ slot?: [number, number, number, 0 | 1, boolean][];
}
interface Flat { poly: XY[]; door: [string, number]; end?: boolean; /** 12.12 (egasi, T sxemasi «3x 89 m²»): turi shu xonalardan oshmaydi (chiqiq uchi chok boʻlsa — 2: derazasi faqat ikki yon fasadda) */ capK?: number; /** K: burchakdan 6 m, toʻla chuqurlikdagi 3x — oʻzgarmaydi */ kflat?: boolean; area?: number; kind?: string; shaft?: boolean; /** T3 uch kvartirasi qoʻshni seksiya devorida — ikki qarama-qarshi fasadli */ through?: boolean; /** uch kvartirasi qoldiqni olib 4x boʻldi (egasi 11.12) */ grown?: boolean; /** eshik lift xolliga (egasi 11.12) */ hallDoor?: XY }
interface SecPl {
  /** 12.12 kech: kechiktirilgan MOP yoʻli hisobi (tryPlan arzon tekshiruvlardan keyin chaqiradi); all — hamma kvartira (aks holda chegaradan oshgan birinchisida toʻxtaydi) */ evacFn?: (all?: boolean) => number;
  P0: number; P1: number; flats: Flat[]; corr: XY[][]; core: Core; ends: [string, string]; wall: [boolean, boolean]; net: number; evac: number; lim: number;
  window: boolean; xlobby: XY[][]; glaze: [XY, XY][]; bad: number; waste: number; noacc: number; corrLen: number; /** 22.12: kvartira devori modul oʻqidan yadro chetiga surilgan (rescue) */ off?: boolean; /** 3 m dan tor tasmali kvartiralar */ tor?: number;
}

// ---------------------------------------------------------------- geometriya
const area2 = (P: XY[]) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const absA = (P: XY[]) => Math.abs(area2(P));
// 12.12 kech (tezlik): Math.hypot V8 da sqrt dan bir necha barobar sekin — eng koʻp chaqiriladigan yordamchi
const hyp = (a: XY, b: XY) => { const dx = a[0] - b[0], dy = a[1] - b[1]; return Math.sqrt(dx * dx + dy * dy); };
/** chegaraviy toʻrtburchaklar (m ga kengaytirilgan) kesishmasa — umumiy qirra ham, ustma-ustlik ham yoʻq */
function bbApart(P: XY[], Q: XY[], m: number): boolean {
  let px0 = Infinity, py0 = Infinity, px1 = -Infinity, py1 = -Infinity, qx0 = Infinity, qy0 = Infinity, qx1 = -Infinity, qy1 = -Infinity;
  for (const p of P) { if (p[0] < px0) px0 = p[0]; if (p[0] > px1) px1 = p[0]; if (p[1] < py0) py0 = p[1]; if (p[1] > py1) py1 = p[1]; }
  for (const q of Q) { if (q[0] < qx0) qx0 = q[0]; if (q[0] > qx1) qx1 = q[0]; if (q[1] < qy0) qy0 = q[1]; if (q[1] > qy1) qy1 = q[1]; }
  return px0 > qx1 + m || qx0 > px1 + m || py0 > qy1 + m || qy0 > py1 + m;
}
function clipHp(P: XY[], f: (p: XY) => number): XY[] {
  const out: XY[] = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], fp = f(p), fq = f(q);
    if (fp >= -1e-9) out.push(p);
    if ((fp >= -1e-9) !== (fq >= -1e-9)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  const ded: XY[] = [];
  for (const p of out) if (!ded.length || hyp(p, ded[ded.length - 1]) > 1e-7) ded.push(p);
  if (ded.length > 1 && hyp(ded[0], ded[ded.length - 1]) < 1e-7) ded.pop();
  return ded;
}
/** P va Q ning umumiy kesmalari (har biri > 0,05 m) */
function sharedSegs(P: XY[], Q: XY[], tol = 0.03): [XY, XY][] {
  const out: [XY, XY][] = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = hyp(a, b); if (l < 1e-6) continue;
    const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
    const off = (p: XY) => Math.abs((p[0] - a[0]) * uy - (p[1] - a[1]) * ux), t = (p: XY) => (p[0] - a[0]) * ux + (p[1] - a[1]) * uy;
    for (let j = 0; j < Q.length; j++) {
      const c = Q[j], d = Q[(j + 1) % Q.length]; if (off(c) > tol || off(d) > tol) continue;
      const lo = Math.max(0, Math.min(t(c), t(d))), hi = Math.min(l, Math.max(t(c), t(d))); if (hi - lo > 0.05) out.push([[a[0] + ux * lo, a[1] + uy * lo], [a[0] + ux * hi, a[1] + uy * hi]]);
    }
  }
  return out;
}
/** ikki koʻpburchakning umumiy chegara uzunligi (ustma-ust qirralar) */
function sharedLen(P: XY[], Q: XY[], tol = 0.03): number {
  if (bbApart(P, Q, tol + 1e-6)) return 0;
  let L = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ax = a[0], ay = a[1], l = hyp(a, b); if (l < 1e-6) continue;
    const ux = (b[0] - ax) / l, uy = (b[1] - ay) / l;
    for (let j = 0; j < Q.length; j++) {
      const c = Q[j], d = Q[(j + 1) % Q.length];
      if (Math.abs((c[0] - ax) * uy - (c[1] - ay) * ux) > tol || Math.abs((d[0] - ax) * uy - (d[1] - ay) * ux) > tol) continue;
      const tc = (c[0] - ax) * ux + (c[1] - ay) * uy, td = (d[0] - ax) * ux + (d[1] - ay) * uy;
      const lo = Math.max(0, Math.min(tc, td)), hi = Math.min(l, Math.max(tc, td)); if (hi - lo > 0.05) L += hi - lo;
    }
  }
  return L;
}
const ccw = (P: XY[]) => area2(P) > 0 ? P : [...P].reverse();
function insertPts(P: XY[], Q: XY[], tol = 1e-4): XY[] {
  const out: XY[] = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length]; out.push(a);
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; if (l2 < 1e-12) continue;
    const ins: [number, XY][] = [];
    for (const q of Q) { const t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2; if (t > 1e-6 && t < 1 - 1e-6 && Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / Math.sqrt(l2) < tol) ins.push([t, q]); }
    ins.sort((x, y) => x[0] - y[0]); for (const [, q] of ins) out.push(q);
  }
  return out;
}
function cleanR(R0: XY[], tol = 1e-4): XY[] {
  let R = R0;
  for (let changed = true; changed && R.length > 3;) {
    changed = false;
    for (let i = 0; i < R.length; i++) {
      const a = R[(i + R.length - 1) % R.length], b = R[i], c = R[(i + 1) % R.length];
      if (hyp(a, b) < tol) { R = R.filter((_, j) => j !== i); changed = true; break; }
      const u = sub(b, a), w = sub(c, b);
      if (Math.abs(cross(u, w)) < tol * Math.max(1e-9, len(u) + len(w))) { R = R.filter((_, j) => j !== i); changed = true; break; }
    }
  }
  return R;
}
/** umumiy qirra (yoki uning boʻlagi) boʻylab qoʻshni ikki koʻpburchakni birlashtirish; boʻlmasa null */
function union2(P: XY[], Q: XY[], tol = 1e-4): XY[] | null {
  const P2 = insertPts(ccw(P), Q), Q2 = insertPts(ccw(Q), P), eq = (a: XY, b: XY) => hyp(a, b) < tol;
  for (let i = 0; i < P2.length; i++) {
    const a = P2[i], b = P2[(i + 1) % P2.length];
    for (let j = 0; j < Q2.length; j++) {
      const c = Q2[j], d = Q2[(j + 1) % Q2.length];
      if (eq(a, d) && eq(b, c)) {
        const R = cleanR([...P2.slice(0, i + 1), ...Array.from({ length: Q2.length - 2 }, (_, k) => Q2[(j + 2 + k) % Q2.length]), ...P2.slice(i + 1)]);
        if (Math.abs(absA(R) - absA(P) - absA(Q)) < 0.05) return R;
      }
    }
  }
  return null;
}
const pin = (p: XY, R: XY[]) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > p[1]) !== (R[j][1] > p[1]) && p[0] < (R[j][0] - R[i][0]) * (p[1] - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };
/** qavariq P bilan Q kesishuvi maydon qoldirsa */
function polyOverlap(P: XY[], Q: XY[]): boolean {
  if (bbApart(P, Q, 0)) return false;
  let R = Q; const sg = area2(P) > 0 ? 1 : -1;
  for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; R = clipHp(R, p => sg * cross(sub(c, a), sub(p, a))); if (R.length < 3) return false; }
  return absA(R) > 0.5;
}

// ---------------------------------------------------------------- qiya kesim yarim tekisliklari
function miterKeep(nd: Nd, arm: Arm): (p: XY) => number {
  const ic = nd.ic, d = sub(nd.O, ic), ref = arm.P(arm.L / 2, 0), sg = cross(d, sub(ref, ic)) > 0 ? 1 : -1;
  return p => sg * cross(d, sub(p, ic));
}
function armClip(b: Bld, arm: Arm, P: XY[]): XY[] {
  for (const e of [arm.e0, arm.e1]) if (e.kind === 'node' && b.nodes[e.k].kind === 'mi') P = clipHp(P, miterKeep(b.nodes[e.k], arm));
  return P;
}
/** qator (side = ±1) yoki koridor (side = 0) uchun s oraligʻi, burchak qoʻshilishi bilan */
function bandRange(b: Bld, arm: Arm, side: number): [number, number] {
  let lo = 0, hi = arm.L;
  if (arm.e0.kind === 'node') { const nd = b.nodes[arm.e0.k]; if (nd.kind === 'sq') { const si = nd.tsg; lo = side === 0 ? -CE : side === -si ? CE : b.H; } else lo = -2 * nd.c - 1; }
  if (arm.e1.kind === 'node') { const nd = b.nodes[arm.e1.k]; if (nd.kind === 'sq') { const si = nd.tsg; hi = side === 0 ? arm.L + CE : side === -si ? arm.L + b.H : arm.L - b.H; } else hi = arm.L + 2 * nd.c + 1; }
  return [lo, hi];
}
const vband = (b: Bld, side: number): [number, number] => side > 0 ? [CE, b.H] : [-b.H, -CE];
const isBlind = (a: Arm, sd: number, s0: number, s1: number) => a.blind.some(([bs, b0, b1]) => bs === sd && Math.min(s1, b1) - Math.max(s0, b0) > 0.3);

// ---------------------------------------------------------------- yadrolar
/** 23.12: lift shaxtalari yoʻlakdan fasadgacha bitta ustunda turadi — bino chuqurligiga sigʻmagani olinmaydi (aks holda fasaddan chiqib ketadi) */
function fitKgs(kgs: number[], H: number): number[] {
  let v = CE; const out = kgs.filter(kg => { const v1 = v + (LDIM[kg] ?? LDIM[630])[0]; if (v1 > H + 0.05) return false; v = v1; return true; });
  return out.length ? out : kgs.slice(0, 1);
}
function liftStack(b: Bld, arm: Arm, s0: number, sdir: number, v0: number, vdir: number): [Lift[], number] {
  const out: Lift[] = []; let v = v0;
  for (const kg of b.kgs) {
    const [w, d] = LDIM[kg], q = arm.box(s0, s0 + sdir * d, v, v + vdir * w);
    out.push({ q, kg, door: [arm.P(s0, v), arm.P(s0, v + vdir * w)] }); v += vdir * w;
  }
  return [out, v];
}
/** Zina — standart oʻlcham SW × SL (ShNQ 2.08.01-24, 179, 8-jadval; 3,3 m qavat): chuqur qatorda tor tomoni fasadda, marshlar fasadga tik;
 *  sayoz qatorda (12,5 m) — buriladi. 11.12 21:52 (egasi: «zinalar hammasi har xil razmerda»): zina katagi doim SW × SL, modul ortigʻi —
 *  tamburga (MOP). Qaytaradi: zina, tambur boʻlaklari, egallagan uzunlik */
function stairBox(b: Bld, arm: Arm, k: number, sd: number, slotFirst = false): [XY[], XY[][], number, [number, number]] {
  const H = b.H, R = H - CE, S = arm.st, deep = R >= SL + 0.5, w = deep ? Math.max(S, SW) : Math.max(2 * S, SL), z = deep ? SW : SL, zv = deep ? H - SL : H - SW;
  // modul ortigʻi (tirqish) — slotFirst: k tomonida (zina keyingi boʻlakka — masalan liftlarga — taqaladi), aks holda k + w tomonida
  const z0 = slotFirst ? k + w - z : k, tb = [arm.box(k, k + w, sd * CE, sd * zv)];
  if (w - z > 0.05) tb.push(slotFirst ? arm.box(k, z0, sd * zv, sd * H) : arm.box(k + z, k + w, sd * zv, sd * H));
  return [arm.box(z0, z0 + z, sd * zv, sd * H), tb, w, [z0 + 0.45, z0 + z - 0.45]];   // eshik — zina devorining chetlaridan ≥ 0,45 m (yakuniy tekshiruvdagi stairDoors kabi)
}
/** 22.12: zina yonidagi modul ortigʻi (stairBox) — yonidagi qatorga berilishi mumkin boʻlgan joy */
function stairSlot(b: Bld, arm: Arm, k: number, sd: number, slotFirst: boolean): NonNullable<Core['slot']> {
  const [st, , w] = stairBox(b, arm, k, sd, slotFirst), ss = st.map(p => arm.sOfPt(p)), z0 = Math.min(...ss), z1 = Math.max(...ss);
  return slotFirst ? z0 - k > 0.05 ? [[sd, k, z0, 0, true]] : [] : k + w - z1 > 0.05 ? [[sd, z1, k + w, 1, true]] : [];
}
const BUF = 1.2;   // 230-band: lift orqasidagi ombor eni
function strip(b: Bld, arm: Arm, k: number, sd: number, noBuf = false, n4 = false) {
  const H = b.H, LC = Math.max(...b.kgs.map(kg => LDIM[kg][1])), hw = Math.max(...b.kgs.map(kg => LOBW[kg])), hs = arm.st / 2, bf = b.liftBuf && !noBuf ? BUF : 0;
  // 12.12 17:38 (egasi, T45 rasmi «4 lift»): n4 — xollning ikkinchi tomonida yana ikki lift (2 + 2, eshiklari bir-biriga qaragan)
  // n4: ikkinchi juft liftlar uzoq uchda — qoʻshni kvartiraga tegadi, 230-band rejimida ularning ortida ham ombor
  const bf2 = n4 && b.liftBuf ? BUF : 0;
  const w = Math.ceil((2 * GAP + bf + bf2 + (n4 ? 2 : 1) * LC + hw) / hs - 1e-6) * hs, e1 = n4 ? k + w - GAP - bf2 - LC : k + w - GAP;
  const [lifts, vend] = liftStack(b, arm, k + GAP + bf + LC, -1, sd * CE, sd);
  const hall = [arm.box(k + GAP + bf + LC, e1, sd * CE, sd * H)];
  const omb = Math.abs(sd * H - vend) >= 1.2 ? [arm.box(k + GAP + bf, k + GAP + bf + LC, vend, sd * H)] : [];
  if (!omb.length && Math.abs(sd * H - vend) > 0.05) hall.push(arm.box(k + GAP + bf, k + GAP + bf + LC, vend, sd * H));
  if (n4) {
    const [l2, v2] = liftStack(b, arm, e1, 1, sd * CE, sd); lifts.push(...l2);
    if (Math.abs(sd * H - v2) >= 1.2) omb.push(arm.box(e1, e1 + LC, v2, sd * H)); else if (Math.abs(sd * H - v2) > 0.05) hall.push(arm.box(e1, e1 + LC, v2, sd * H));
  }
  if (bf) omb.push(arm.box(k + GAP, k + GAP + bf, sd * CE, sd * H));
  if (bf2) omb.push(arm.box(k + w - GAP - bf2, k + w - GAP, sd * CE, sd * H));
  const glaze: [XY, XY][] = [[arm.P(k + GAP + bf + LC, sd * H), arm.P(e1, sd * H)]];
  const gaps = [arm.box(k, k + GAP, sd * CE, sd * H), arm.box(k + w - GAP, k + w, sd * CE, sd * H)];
  const sp = w - (2 * GAP + bf + bf2 + (n4 ? 2 : 1) * LC + hw);
  return { lifts, hall, omb, glaze, w, gaps, slot: !n4 && sp > 0.02 ? [[sd, k + w - GAP - sp, k + w, 1, false]] as NonNullable<Core['slot']> : [] };
}
function coreF(b: Bld, arm: Arm, k: number, sd: number, n4 = false): Core {
  const t = strip(b, arm, k, -sd, false, n4), [stair, tamb, zw, doorR] = stairBox(b, arm, k, sd);
  return { kind: 'F', ...(n4 ? { var: '4' } : {}), arm: arm.name, stair, tamb, lifts: t.lifts, lobby: t.hall, ombor: t.omb, tex: [], give: [], glaze: t.glaze, zB: null,
    occ: [[arm.name, sd, k, k + zw], [arm.name, -sd, k, k + t.w]], door: [arm.name, k + zw / 2], doorR, window: true, facade: zw + t.w,
    entry: arm.box(k + zw, k + zw + arm.st / 2, sd * CE, sd * b.H), slot: [...t.slot, ...stairSlot(b, arm, k, sd, false)] };
}
/** 09.12 (230-band): zina va liftlar bir tomonda yonma-yon (liftlar zina katagiga tutash — kvartiraga emas), xoll keyin, oynasi fasadda */
function coreF1(b: Bld, arm: Arm, k: number, sd: number, n4 = false): Core {
  const [stair, tamb, zw, doorR] = stairBox(b, arm, k, sd, true), t = strip(b, arm, k + zw, sd, true, n4);
  return { kind: 'F', var: n4 ? '14' : '1', arm: arm.name, stair, tamb, lifts: t.lifts, lobby: t.hall, ombor: t.omb, tex: [], give: [], glaze: t.glaze, zB: null,
    occ: [[arm.name, sd, k, k + zw + t.w]], door: [arm.name, k + zw / 2], doorR, window: true, facade: zw + t.w,
    entry: arm.box(k, k + arm.st / 2, -sd * b.H, -sd * CE), slot: [...t.slot, ...stairSlot(b, arm, k, sd, true)] };
}
/** 22.12 (egasi, L1.1–L1.3 va L7.4–9 varaqlari: «lift qorongʻi joyga, zina fasadga», «yoʻlak uzaysin»): qoʻshni bino taqalgan (berk) tomonda
 *  liftlar, xoll va ombor, zina roʻparada — ochiq fasadda. Xoll derazasiz, shuning uchun yoʻl ≤ 12 m (173-band). ks — zina boshi,
 *  e — berk tomonda qolgan joydagi ombor eni, at — ombor tasmaning boshida (0) yoki oxirida (1); pk — zina yonida yarim modulli yorugʻ
 *  choʻntak (+1 — zinadan keyin, −1 — oldin): yoʻlak derazali (325, 328-bandlar), yoʻl ≤ 25 m — uzun binoda ikkinchi yadro kerak boʻlmaydi */
function coreFd(b: Bld, arm: Arm, k: number, ks: number, sd: number, e: number, at: 0 | 1, hi: number, pk: 0 | 1 | -1 = 0): Core {
  const t = strip(b, arm, at ? k : k + e, -sd), [stair, tamb, zw, doorR] = stairBox(b, arm, ks, sd), k1 = k + t.w + e, slot = stairSlot(b, arm, ks, sd, false);
  const omb = e > 0.05 ? [arm.box(at ? k1 - e : k, at ? k1 : k + e, -sd * CE, -sd * b.H)] : [], hm = arm.st / 2, en = ks + zw + hm <= hi + 0.05 ? ks + zw : ks - hm;   // en — 1-qavat kirishi zina yonida, seksiya ichida
  const p0 = pk > 0 ? slot[0]?.[1] ?? ks + zw : ks - hm, p1 = pk > 0 ? ks + zw + hm : ks, light = pk ? arm.box(p0, p1, sd * CE, sd * b.H) : null;   // zina katagining ortigʻi ham choʻntakka
  return { kind: 'F', var: light ? 'dp' : 'd', arm: arm.name, stair, tamb, lifts: t.lifts, lobby: light ? [...t.hall, light] : t.hall, ...(light ? { hall: t.hall } : {}), ombor: [...t.omb, ...omb], tex: [], give: [],
    glaze: light ? [[arm.P(p0, sd * b.H), arm.P(p1, sd * b.H)]] : [], zB: null,
    occ: [[arm.name, sd, light ? Math.min(ks, p0) : ks, light ? Math.max(ks + zw, p1) : ks + zw], [arm.name, -sd, k, k1]], door: [arm.name, ks + zw / 2], doorR, window: !!light, facade: light ? zw + hm : zw,
    entry: light ?? arm.box(en, en + hm, sd * CE, sd * b.H), slot: pk > 0 ? [] : slot };
}
/** seksiya ichidagi berk oraliqlar (qoʻshni bino taqalgan fasad): [tomon, z0, z1, chapda, oʻngda] — chapda / oʻngda: 'free' — bino uchi (uch devorida deraza
 *  bor: oʻtma yoki burchak kvartira), 'open' — yonida ochiq fasadli qator (kvartira derazasiz joyga ≤ NBD m kiradi), 'wall' — chok */
type Zone = [number, number, number, 'free' | 'open' | 'wall', 'free' | 'open' | 'wall'];
const NBD = 5.5;
function darkZones(a: Arm, lo: number, hi: number): Zone[] {
  const out: Zone[] = [], f0 = Math.abs(lo) < 0.05 && a.e0.kind === 'free', f1 = Math.abs(hi - a.L) < 0.05 && a.e1.kind === 'free';
  for (const [bs, b0, b1] of a.blind) {
    const z0 = Math.max(b0, lo), z1 = Math.min(b1, hi); if (z1 - z0 < 0.6) continue;
    out.push([bs, z0, z1, z0 - lo > 3 ? 'open' : f0 ? 'free' : 'wall', hi - z1 > 3 ? 'open' : f1 ? 'free' : 'wall']);
  }
  return out;
}
/** kvartiralar olib ketolmaydigan berk qism, m — shuncha joyga lift, xoll va ombor kerak */
const darkNeed = (z: Zone, st: number) => z[2] - z[1] - [z[3], z[4]].reduce((t, k) => t + (k === 'free' ? 3 * st : k === 'open' ? NBD : 0), 0);
/** berk tomonli yadrolar (coreFd): tasma berk oraliqda, ikki yonida qolgan qorongʻi joy kvartiralarga yetarli; ombor ≤ 15 m² (egasi qoidasi) */
function darkCores(b: Bld, a: Arm, lo: number, hi: number): Core[] {
  const out: Core[] = [], ax = a.axes(), hs = a.st / 2, seen = new Set<string>(), ok = (d: number, k: Zone[3]) => k === 'free' ? [0, 2, 2.5, 3].some(n => Math.abs(d - n * a.st) < 0.06) : k === 'open' ? d <= NBD : d < 0.6;
  for (const [bs, z0, z1, k0, k1] of darkZones(a, lo, hi)) {
    const sd = -bs, w0 = strip(b, a, 0, bs).w;
    for (const x0 of ax) for (const h of [0, hs]) {
      const k = x0 + h; if (k < Math.max(lo, z0 - 0.6) - 0.05 || !ok(Math.max(0, k - (k0 === 'free' ? lo : z0)), k0)) continue;
      const es = [0, hs, a.st].filter(e => e * (b.H - CE) <= 15 && k + w0 + e <= Math.min(hi, z1 + 0.6) + 0.05 && ok(Math.max(0, (k1 === 'free' ? hi : z1) - k - w0 - e), k1));
      for (const e of b.fast ? es.slice(0, 1) : es) for (const at of e ? [0, 1] as const : [0] as const) for (const ks of ax) {
        if (ks < k - a.st - 0.05 || ks > k + w0 + e + 0.05 || ks < lo - 0.05 || ks + a.st > hi + 0.05 || isBlind(a, sd, ks, ks + a.st)) continue;
        const id = `${k.toFixed(2)}|${ks.toFixed(2)}|${sd}|${e}|${at}`; if (seen.has(id)) continue; seen.add(id);
        out.push(coreFd(b, a, k, ks, sd, e, at, hi));
        // yoʻl 12 m ga sigʻmaydigan uzunlikda — yoʻlak derazasi bilan (28 m dan baland binoda chegara baribir 12 m)
        const zc = ks + a.st / 2, far = Math.max(zc - lo, hi - zc) - 2 * a.st;
        if (b.pocket && !b.tall && far > 12) for (const pk of [1, -1] as const) { const q0 = pk > 0 ? ks + a.st : ks - hs, q1 = q0 + hs; if (q0 >= lo - 0.05 && q1 <= hi + 0.05 && !isBlind(a, sd, q0, q1)) out.push(coreFd(b, a, k, ks, sd, e, at, hi, pk)); }
      }
    }
  }
  return out;
}
/**
 * 12.12 (egasi, 12–13-rasmlar va 12:03 izohlari): T tutashuvidagi seksiya — qanotga tana tomondan ≤ 6 m chiqiq (QMQ 2.01.03-19, 3.1.1).
 * Chiqiq — bitta kvartira; u tana ostidagi derazasiz qatorga faqat 2 m kiradi (dahliz, sanuzel — «u yerda deraza yoʻq»). Derazasiz
 * qatorning ikki cheti (bir modul) — yondagi qator kvartiralariga (seksiya shu tomonda davom etsa), aks holda ombor; oʻrtasida lift xolli,
 * liftlar bir chetda, yonidan chiqiq kvartirasiga yoʻlak. Zina — qatorda oddiy katak (fasadda derazali), yonida yarim modul yorugʻ
 * choʻntak (yoʻlak derazasi, 325/328-band); joyi DP da tanlanadi (T 45 — oʻrtada, T 60 — chiqiq yonida).
 * k — zina katagi boshi, sd2 — zina tomoni, ps — choʻntak zinadan keyin (+1) yoki oldin (−1), lm — liftlar oʻrta zonaning boshida (0) / oxirida (1)
 */
function coreS(b: Bld, k: number, sd2: number, ps: number, lm: 0 | 1, eL: boolean, eR: boolean): Core | null {
  const st = b.stub; if (!st) return null;
  const a = b.arms[0], sd = st.sd, H = b.H, d = st.d, e = a.st, hm = a.st / 2;
  const LW = b.kgs.reduce((t, kg) => t + LDIM[kg][0], 0), LD = Math.max(...b.kgs.map(kg => LDIM[kg][1])), HW = Math.max(...b.kgs.map(kg => LOBW[kg]));
  const m0 = st.s0 + e, m1 = st.s1 - e, SD = 2.0;
  if (m1 - m0 < LW + 1.2 - 1e-6 || H - SD - LD - CE < HW - 1e-6) return null;
  const B = (s0: number, s1: number, v0: number, v1: number, side = sd) => a.box(Math.min(s0, s1), Math.max(s0, s1), side * v0, side * v1);
  // zina katagi va choʻntak (qatorda)
  const [stair, tamb, zw] = stairBox(b, a, k, sd2), p0 = ps > 0 ? k + zw : k - hm, p1 = p0 + hm, c0 = Math.min(k, p0), c1 = Math.max(k + zw, p1);
  if (sd2 === sd && Math.min(c1, st.s1) - Math.max(c0, st.s0) > 0.05) return null;          // chiqiq ostida deraza yoʻq
  const pocket = B(p0, p1, CE, H, sd2), glaze: [XY, XY][] = [[a.P(p0, sd2 * H), a.P(p1, sd2 * H)]];
  // lift xolli, liftlar, yoʻlak
  const vL0 = H - SD - LD, vL1 = H - SD, buf = (lm === 0 ? eL : eR) ? Math.min(1.2, Math.max(0, m1 - m0 - LW - 1.2)) : 0;
  const l0 = lm === 0 ? m0 + buf : m1 - buf - LW, lifts: Lift[] = []; let t = l0;
  for (const kg of b.kgs) { const [w] = LDIM[kg]; lifts.push({ q: B(t, t + w, vL0, vL1), kg, door: [a.P(t, sd * vL0), a.P(t + w, sd * vL0)] }); t += w; }
  const pass = lm === 0 ? B(l0 + LW, m1, vL0, vL1) : B(m0, l0, vL0, vL1), hall = [B(m0, m1, CE, vL0)];
  const ombor: XY[][] = [];
  if (buf > 0.05) ombor.push(lm === 0 ? B(m0, m0 + buf, vL0, vL1) : B(m1 - buf, m1, vL0, vL1));
  if (!eL) ombor.push(B(st.s0, m0, CE, H)); if (!eR) ombor.push(B(m1, st.s1, CE, H));
  // chiqiq kvartirasi: chiqiq + oʻrta zonada 2 m
  const P = (s_: number, v: number) => a.P(s_, sd * v);
  const fpoly = ccw([P(st.s0, H), P(m0, H), P(m0, vL1), P(m1, vL1), P(m1, H), P(st.s1, H), P(st.s1, H + d), P(st.s0, H + d)]);
  const pm = lm === 0 ? (l0 + LW + m1) / 2 : (m0 + l0) / 2;
  const occ: Occ[] = [[a.name, sd, eL ? m0 : st.s0, eR ? m1 : st.s1], [a.name, sd2, c0, c1]];
  const opp = Math.min(c1, st.s1) - Math.max(c0, st.s0) > 0.05 && -sd2 === sd ? null : B(k, k + hm, CE, H, -sd2);
  return { kind: 'F', var: `S${sd2 > 0 ? 'u' : 'd'}${ps > 0 ? '+' : '-'}${lm}${eL ? 'f' : 'o'}${eR ? 'f' : 'o'}`, arm: a.name, stair, tamb, lifts,
    lobby: [...hall, pass, pocket], hall, ombor, tex: [], give: [], glaze, zB: null, occ, door: [a.name, k + zw / 2], window: true, facade: zw + hm,
    extra: [{ poly: fpoly, door: [a.name, pm], capK: b.stub!.endBlind ? 2 : 3 }], entry: pocket, ...(opp ? { entry2: opp } : {}) };
}
/**
 * 13.12 (egasi, T 60 × 36 chizmasi 12.12 21:27, izohi 21:47 va 35 (2) rasmi 13.12 00:04): T tutashuvi — «ancha ekonom» sxema.
 * Chiqiq toʻliq bitta kvartira (kirish lift xollidan). Chiqiq ostidagi derazasiz qatorda lift xolli: liftlar xoll oʻrtasida — hech qaysi
 * kvartira devoriga tegmaydi (shovqin), orqasida 1,2 m texnik oraliq; bittasi zaxira (qavat qoʻshilsa). Zina chiqiq yonida, fasadda
 * (derazali); zina bilan chiqiq orasida yarim modul — xollning fasaddagi oynasi. Xoll oxirida ombor.
 * side — zina chiqiqning qaysi yonida (−1: s0 dan oldin, +1: s1 dan keyin); lo / hi — seksiya chegaralari (s)
 */
function coreT(b: Bld, side: -1 | 1, lo: number, hi: number): Core | null {
  const st = b.stub; if (!st) return null;
  const a = b.arms[0], sd = st.sd, H = b.H, d = st.d, e = a.st, hm = a.st / 2;
  const kgs = [...b.kgs, Math.min(...b.kgs)];
  const LW = kgs.reduce((t, kg) => t + LDIM[kg][0], 0), LD = Math.max(...kgs.map(kg => LDIM[kg][1])), HW = Math.max(...kgs.map(kg => LOBW[kg]));
  // 13.12 11:08 (egasi, 37-rasm): liftlar xollning oʻrtasida (chuqurlik boʻyicha ham) — atrofi xoll; old tomonida kutish joyi ≥ HW, orqasida ≥ 0,9 m oʻtish
  const vL0 = Math.max(CE + HW, (CE + H - LD) / 2), vL1 = vL0 + LD; if (H - vL1 < 0.9 - 1e-6) return null;
  const B = (s0: number, s1: number, v0: number, v1: number) => a.box(Math.min(s0, s1), Math.max(s0, s1), sd * v0, sd * v1);
  // zina va oyna (choʻntak) chiqiqdan tashqarida; xoll chiqiq ostida; ombor xollning narigi uchida (bir modul, sigʻmasa yarim)
  const zw = stairBox(b, a, 0, sd)[2];
  const k = side < 0 ? st.s0 - hm - zw : st.s1 + hm;
  if (k < lo - 0.05 || k + zw > hi + 0.05) return null;
  const [stair, tamb] = stairBox(b, a, k, sd);
  const g0 = side < 0 ? k + zw : st.s1, g1 = side < 0 ? st.s0 : st.s1 + hm;       // oyna (choʻntak)
  let ow = e, h0 = 0, h1 = 0, l0 = 0;
  // ombor qavatda ≤ 15 m² (egasi 07.12) — avval yarim modul, xoll sigʻmasa — bir modul emas, yadro yoʻq
  for (const w of [hm]) {
    ow = w; h0 = side < 0 ? g0 : st.s0 + w; h1 = side < 0 ? st.s1 - w : g1;           // xoll (s): [h0, h1]
    const u0 = side < 0 ? st.s0 : h0, u1 = side < 0 ? h1 : st.s1;                     // liftlar chiqiq ostidagi qismning oʻrtasida
    l0 = (Math.max(u0, h0) + Math.min(u1, h1) - LW) / 2;
    if (l0 - h0 >= 1.2 - 1e-6 && h1 - (l0 + LW) >= 1.2 - 1e-6) break;
    return null;
  }
  const lifts: Lift[] = []; let t = l0;
  for (const kg of kgs) { const [w] = LDIM[kg]; lifts.push({ q: B(t, t + w, vL0, vL1), kg, door: [a.P(t, sd * vL0), a.P(t + w, sd * vL0)] }); t += w; }
  const front = B(h0, h1, CE, vL0), back = B(h0, h1, vL1, H), left = B(h0, l0, vL0, vL1), right = B(l0 + LW, h1, vL0, vL1), pocket = B(Math.min(g0, g1), Math.max(g0, g1), CE, H);
  const hall = [front, back, left, right];   // lift xolli (328-band yoʻlak poliga kirmaydi — TALQIN, 11.12)
  // ombor — xoll oxirida, qator chuqurligi boʻyicha (13.12 12:46, egasi: pastki kvartiraning «appenditsiti» olib tashlansin — yoʻlak uchigacha)
  const ombor = [side < 0 ? B(h1, st.s1, CE, H) : B(st.s0, h0, CE, H)];
  // chiqiq kvartirasi — butun chiqiq; eshigi xolldan, liftlarning ombor tomonidagi oʻtishda
  const P = (s_: number, v: number) => a.P(s_, sd * v);
  const fpoly = ccw([P(st.s0, H), P(st.s1, H), P(st.s1, H + d), P(st.s0, H + d)]);
  const pd = side < 0 ? (l0 + LW + h1) / 2 : (h0 + l0) / 2;
  const c0 = Math.min(k, st.s0), c1 = Math.max(k + zw, st.s1);
  return { kind: 'F', var: `ST${side < 0 ? 'l' : 'r'}${ow === e ? '' : 'h'}`, arm: a.name, stair, tamb, lifts,
    lobby: [front, back, left, right, pocket], hall, ombor, tex: [], give: [],
    glaze: [[a.P(Math.min(g0, g1), sd * H), a.P(Math.max(g0, g1), sd * H)]], zB: null,
    occ: [[a.name, sd, c0, c1]], door: [a.name, k + zw / 2], window: true, facade: zw + hm,
    // 1-qavatda ikkinchi chiqish — zina ustunida qarama-qarshi fasadga (kirish ikki tomonga)
    extra: [{ poly: fpoly, door: [a.name, pd] }], entry: pocket, entry2: a.box(k, k + hm, -sd * CE, -sd * H) };
}
/** T chiqigʻi seksiyasi uchun yadro variantlari: zina — seksiya oʻrtasiga eng yaqin oʻqlarda, ikkala tomonda */
function stubCores(b: Bld, P0: number, P1: number): Core[] {
  const st = b.stub!, a = b.arms[0], lo = Math.max(a.ra, a.s_of(P0)), hi = Math.min(a.rb, a.s_of(P1)), e = a.st, out: Core[] = [];
  const eL = st.s0 - lo >= e - 0.05, eR = hi - st.s1 >= e - 0.05, mid = (lo + hi) / 2;
  const xs = a.axes().filter(x => x >= lo - 0.05 && x <= hi - e + 0.05).sort((p, q) => Math.abs(p + e / 2 - mid) - Math.abs(q + e / 2 - mid)).slice(0, b.fast ? 2 : 4);
  for (const k of xs) for (const sd2 of [1, -1]) for (const ps of [1, -1]) {
    const p0 = ps > 0 ? k + e : k - e / 2; if (p0 < lo - 0.05 || p0 + e / 2 > hi + 0.05 || k + e > hi + 0.05) continue;
    for (const lm of [0, 1] as const) { const c = coreS(b, k, sd2, ps, lm, eL, eR); if (c) out.push(c); }
  }
  // 13.12 (egasi): liftlar xoll oʻrtasida, chiqiq — bitta kvartira
  for (const side of [-1, 1] as const) { const c = coreT(b, side, lo, hi); if (c) out.push(c); }
  return out;
}
/** B zina bloki (3 marsh, 2 lift oʻrtada): s0 dan +s tomonga w (sukut 2 modul), fasaddan (si·H) 5,1 m */
const zblock = (b: Bld, arm: Arm, s0: number, si: number, w = 2 * arm.st): ZB => ({ arm: arm.name, s0, si, w, poly: arm.box(s0, s0 + w, si * (b.H - SBD), si * b.H) });
/** 22.12: toʻgʻri burchakdagi B zina eni. 3,0 m li modulda ikki lift (2 × 2,15) yonida 0,85 m li marsh qolardi — seksiyali uyda marsh
 *  ≥ 1,05 m (ShNQ 2.08.01-24, 8-jadval), shuning uchun blok qorongʻi burchak tomonga kengayadi (room — oʻsha yerdagi joy).
 *  Burchakda 0,9 m dan ensiz ombor qolmaydi — zinaga qoʻshiladi */
const zbW = (b: Bld, st: number, room: number) => {
  const w = Math.min(room, Math.max(2 * st, Math.max(1, Math.min(2, b.kgs.length)) * 2.15 + 2 * 1.05));
  return room - w < 0.9 ? room : w;
};
function coreJ(b: Bld, nd: Nd, vr: 'A' | 'B', pocket = false): Core {
  const H = b.H, si = nd.tsg, A = nd.A, B = nd.B, v = (x: number) => si * x;
  const lob: XY[][] = [], omb: XY[][] = [], glaze: [XY, XY][] = []; let occ: Occ[] = [], door: [string, number], arm: Arm, zb: ZB;
  if (nd.kind === 'sq') {
    if (vr === 'A') {
      arm = A; const hm = A.st / 2, r = A.L - H, s0 = r - hm, e = A.L - CE, SBW = zbW(b, A.st, e - s0); zb = zblock(b, arm, s0, si, SBW); glaze.push([arm.P(s0, v(H)), arm.P(r, v(H))]);
      lob.push(arm.box(s0, s0 + SBW, v(CE), v(H - SBD))); if (e - s0 - SBW > 0.05) omb.push(arm.box(s0 + SBW, e, v(CE), v(H)));
      occ = [[arm.name, si, s0, r]]; door = [arm.name, s0 + A.st];
      if (pocket) { const hb = B.st / 2; lob.push(B.box(H, H + hb, v(CE), v(H))); glaze.push([B.P(H, v(H)), B.P(H + hb, v(H))]); occ.push([B.name, si, H, H + hb]); }
    } else {
      arm = B; const hm = B.st / 2, r = H, s1 = r + hm, SBW = zbW(b, B.st, s1 - CE); zb = zblock(b, arm, s1 - SBW, si, SBW); glaze.push([arm.P(r, v(H)), arm.P(s1, v(H))]);
      lob.push(arm.box(s1 - SBW, s1, v(CE), v(H - SBD))); if (s1 - SBW - CE > 0.05) omb.push(arm.box(CE, s1 - SBW, v(CE), v(H)));
      occ = [[arm.name, si, r, s1]]; door = [arm.name, s1 - B.st];
      if (pocket) { const ha = A.st / 2, ra = A.L - H; lob.push(A.box(ra - ha, ra, v(CE), v(H))); glaze.push([A.P(ra - ha, v(H)), A.P(ra, v(H))]); occ.push([A.name, si, ra - ha, ra]); }
    }
    const hm = arm.st / 2;
    return { kind: 'J', node: nd.k, var: vr, arm: arm.name, stair: null, tamb: [], lifts: [], lobby: lob, ombor: omb, tex: [], give: [], glaze, zB: zb, occ, door, window: pocket, facade: hm * (pocket ? 2 : 1), pocket,
      entry: arm.box(door[1] - hm / 2, door[1] + hm / 2, -si * H, -si * CE) };
  }
  // qiyshiq tugun: blok ichki burchakka taqalgan; oʻtkir burchakda — qorongʻi ponaga kirib
  if (vr === 'A') {
    arm = A; const hm = A.st / 2, SBW = 2 * A.st, r = A.rb, s0 = nd.th >= 90 ? r - SBW : r - hm;
    zb = zblock(b, arm, s0, si); glaze.push([arm.P(s0, v(H)), arm.P(r, v(H))]);
    lob.push(arm.box(s0, Math.min(r, s0 + SBW), v(CE), v(H - SBD)));
    const q = armClip(b, A, A.box(r, A.L + 2 * nd.c + 1, v(CE), v(H))); if (q.length >= 3 && absA(q) > 0.05) lob.push(q);
    occ = [[arm.name, si, s0, A.L + 2 * nd.c + 1]]; door = [arm.name, s0 + SBW / 2];
    if (pocket) { const hb = B.st / 2, q2 = armClip(b, B, B.box(-2 * nd.c - 1, B.ra + hb, v(CE), v(H))); if (q2.length >= 3) lob.push(q2); glaze.push([B.P(B.ra, v(H)), B.P(B.ra + hb, v(H))]); occ.push([B.name, si, -2 * nd.c - 1, B.ra + hb]); }
  } else {
    arm = B; const hm = B.st / 2, SBW = 2 * B.st, r = B.ra, s1 = nd.th >= 90 ? r + SBW : r + hm;
    zb = zblock(b, arm, s1 - SBW, si); glaze.push([arm.P(r, v(H)), arm.P(s1, v(H))]);
    lob.push(arm.box(Math.max(r, s1 - SBW), s1, v(CE), v(H - SBD)));
    const q = armClip(b, B, B.box(-2 * nd.c - 1, r, v(CE), v(H))); if (q.length >= 3 && absA(q) > 0.05) lob.push(q);
    occ = [[arm.name, si, -2 * nd.c - 1, s1]]; door = [arm.name, r + SBW / 2];
    if (pocket) { const ha = A.st / 2, q2 = armClip(b, A, A.box(A.rb - ha, A.L + 2 * nd.c + 1, v(CE), v(H))); if (q2.length >= 3) lob.push(q2); glaze.push([A.P(A.rb - ha, v(H)), A.P(A.rb, v(H))]); occ.push([A.name, si, A.rb - ha, A.L + 2 * nd.c + 1]); }
  }
  return { kind: 'J', node: nd.k, var: vr, arm: arm.name, stair: null, tamb: [], lifts: [], lobby: lob, ombor: omb, tex: [], give: [], glaze, zB: zb, occ, door, window: pocket, facade: 2 * arm.st + (pocket ? arm.st / 2 : 0), pocket,
    entry: arm.box(door[1] - arm.st / 4, door[1] + arm.st / 4, -si * H, -si * CE) };
}
/** Yorugʻlik choʻntagi yadro bilan bir qanotda (blokdan burchakdan uzoq tomonda) — ikkinchi qanotda K kvartirasi boʻlganda yoʻlak yorugʻligi uchun */
function samePocket(b: Bld, nd: Nd, c: Core): Core {
  const arm = armOf(b, c.arm), si = nd.tsg, hm = arm.st / 2, zb = c.zB!, H = b.H;
  const [p0, p1] = c.var === 'A' ? [zb.s0 - hm, zb.s0] : [zb.s0 + zb.w, zb.s0 + zb.w + hm];
  return { ...c, var: `${c.var}s`, lobby: [...c.lobby, arm.box(p0, p1, si * CE, si * H)], glaze: [...c.glaze, [arm.P(p0, si * H), arm.P(p1, si * H)]], occ: [...c.occ, [arm.name, si, p0, p1]], window: true, facade: c.facade + hm };
}
/** Oʻtmas burchak (egasi 08.12, «burish»): zina fasadda alohida, liftlar qorongʻi ponada.
 *  mode 0 — 2 lift bissektrisaga tik, orqasidagi uchburchak qoʻshni kvartiraga (shovqin izolyatsiyasi); mode 1 — liftlar burchak modulida, eshiklari ponaga */
function coreR(b: Bld, nd: Nd, vr: 'A' | 'B', mode: 0 | 1, pocket = true): Core | null {
  if (nd.kind !== 'mi' || nd.th <= 90 + 1e-6) return null;
  const H = b.H, si = nd.tsg, c = nd.c, A = nd.A, B = nd.B, arm = vr === 'A' ? A : B, hm = arm.st / 2, S = (t: number) => vr === 'A' ? A.rb - t : B.ra + t;
  const box = (t0: number, t1: number, v0: number, v1: number) => arm.box(Math.min(S(t0), S(t1)), Math.max(S(t0), S(t1)), si * v0, si * v1);
  const ic = nd.ic, PA = A.P(A.rb, si * CE), PB = B.P(B.ra, si * CE), Mi = A.P(A.L - c * CE / H, si * CE), kite: XY[] = [ic, PA, Mi, PB];
  const occFor = (t1: number): Occ[] => vr === 'A' ? [[A.name, si, S(t1), A.L + 2 * c + 1], [B.name, si, -2 * c - 1, B.ra]] : [[B.name, si, -2 * c - 1, S(t1)], [A.name, si, A.rb, A.L + 2 * c + 1]];
  const [w, d] = LDIM[630], Wl = 2 * w, lob: XY[][] = [], tex: XY[][] = [], give: XY[][] = [], glaze: [XY, XY][] = [], lifts: Lift[] = [];
  let ts0: number, ts1: number;
  if (mode === 0) {
    const e = unit(sub(Mi, ic)), f: XY = [-e[1], e[0]], side = hyp(PA, ic), half = hyp(PA, PB) / 2;
    const dcross = Math.sqrt(Math.max(side * side - half * half, 0)), dmi = hyp(Mi, ic) - dcross, db = dcross * (1 - Wl / (2 * half));
    if (db < 0 || d - db > dmi * (1 - Wl / (2 * half)) + 1e-6) return null;
    const back = add(ic, mul(e, dcross - db));
    for (const k of [-1, 0]) { const p0 = add(back, mul(f, k * w)), p1 = add(back, mul(f, (k + 1) * w)), p2 = add(p1, mul(e, d)), p3 = add(p0, mul(e, d)); lifts.push({ q: [p0, p1, p2, p3], kg: 630, door: [p2, p3] }); }
    const g = clipHp(kite, p => -((p[0] - back[0]) * e[0] + (p[1] - back[1]) * e[1])); if (g.length >= 3) (b.liftBuf ? tex : give).push(g);
    lob.push(clipHp(kite, p => (p[0] - back[0]) * e[0] + (p[1] - back[1]) * e[1]));
    ts0 = 0; ts1 = arm.st;
  } else {
    if (CE + Wl > H - 1.2) return null;
    for (let k = 0; k < 2; k++) { const q = box(0, d, CE + k * w, CE + (k + 1) * w); lifts.push({ q, kg: 630, door: [arm.P(S(0), si * (CE + k * w)), arm.P(S(0), si * (CE + (k + 1) * w))] }); }
    lob.push(kite, box(0, d, CE + Wl, H)); glaze.push([arm.P(S(0), si * H), arm.P(S(d), si * H)]);
    tex.push(box(d, arm.st, CE, H));                        // lift orqasi — texnik shaxta (kommunikatsiya)
    ts0 = arm.st; ts1 = 2 * arm.st; pocket = false;
  }
  const stair = box(ts0, ts1, CE, H); glaze.push([arm.P(S(ts0), si * H), arm.P(S(ts1), si * H)]);
  let tEnd = ts1;
  if (pocket) { lob.push(box(ts1, ts1 + hm, CE, H)); glaze.push([arm.P(S(ts1), si * H), arm.P(S(ts1 + hm), si * H)]); tEnd = ts1 + hm; }
  return { kind: 'J', node: nd.k, var: `R${mode}${vr}`, arm: arm.name, stair, tamb: [], lifts, lobby: lob, ombor: [], tex, give, glaze, zB: null, occ: occFor(tEnd),
    door: [arm.name, S((ts0 + ts1) / 2)], window: pocket || mode === 1, facade: tEnd, pocket: false,
    entry: arm.box(S((ts0 + ts1) / 2) - hm / 2, S((ts0 + ts1) / 2) + hm / 2, -si * H, -si * CE) };
}

/** Oʻtkir burchak (egasi 09.12, chizmada belgilagan): bitta yadro ichki burchakda — zina ichki fasadda burchak zonasi yonida
 *  (bir modul, derazali), 2 lift shu tomondagi qorongʻi ponada (eshiklari yoʻlakka), ikkinchi pona — ombor.
 *  Chok — ikkinchi qanotda burchak zonasidan ≤ 6 m keyin (K); oʻtkir uch kvartiralari oʻq boʻyicha. */
function coreQ(b: Bld, nd: Nd, vr: 'A' | 'B', pocket: boolean | 'f' | 'F' | 'h' = false, giveOther = false, opp: 0 | 1 | 2 | 3 = 0, col = false): Core | null {
  // 11.12 (keng toʻplam: 12–16 qavatli L da yangi generator burchak yadrosini qurmasdi): 28 m dan baland binoda C zina (liftlar zina
  // hajmida) mumkin emas (185-band) — oʻtkir va toʻgʻri (90°) burchakda shu yadro: zina fasadda alohida, liftlar (1000 + 630 kg) ponada /
  // ichki burchak kvadratida (egasi 07.12: «zina burchakda, liftlar zina yonida markazroqda, oldida kutish joyi, keyin ombor orolchasi»).
  // 28 m gacha 90° burchakda — avvalgidek J (C zina)
  if (nd.th > 90 + 1e-6 || (nd.kind === 'sq' && !b.tall)) return null;
  const H = b.H, si = nd.tsg, c = nd.c, A = nd.A, B = nd.B, arm = vr === 'A' ? A : B, st = arm.st, hm = st / 2;
  const S = (t: number) => vr === 'A' ? A.rb - t : B.ra + t;
  const box = (t0: number, t1: number, v0: number, v1: number) => arm.box(Math.min(S(t0), S(t1)), Math.max(S(t0), S(t1)), si * v0, si * v1);
  // liftlar oʻz sigʻimi boʻyicha (1000 kg — 3,0 × 2,4, 630 kg — 2,2 × 2,2); eshik devorlari bitta tekislikda (egasi 07.12), sayozi orqasida boʻshliq
  const nL = Math.max(1, Math.min(2, b.kgs.length)), kgs = b.kgs.slice(0, nL), dims = kgs.map(kg => LDIM[kg] ?? LDIM[630]);
  const d = Math.max(...dims.map(x => x[1])), Wl = dims.reduce((t, x) => t + x[0], 0);
  const P = (t: number, v: number) => vr === 'A' ? A.P(A.rb + t, si * v) : B.P(B.ra - t, si * v);
  // 10.12 (egasi: «liftlar zina uzun tomoniga joylashadi, va ortada keng xoll paydo boʻladi, hozir diagonaliga boʻlish omborlarni xato»):
  // liftlar zinaning ponaga qaragan uzun tomoni boʻylab ketma-ket (yoʻlakdan boshlab), eshiklari ponaga; pona — keng lift xolli (MOP),
  // diagonal boʻyicha omborlarga boʻlinmaydi. Pona (ic, kesim, Mi): gipotenuza kesimdan t masofada v = H − t · H / c — liftlar sigʻishi kerak
  const lifts: Lift[] = [];
  // 11.12 21:52 (egasi, 1-rasm: ikkala lift bitta ustunda, yoʻlak yonida; kvartira bilan liftlar orasida xoll): col — liftlar t boʻylab
  // ketma-ket, eshiklari +v ga (lift oldi tasmasi qator fasadi tomonida, LOBW); shaxta kvartiraga tegmaydi (230-band)
  if (col) {
    const lw = Math.max(...kgs.map(kg => LOBW[kg] ?? 1.6)); if (CE + d + lw > H + 1e-6) return null;
    let t0 = 0; dims.forEach(([w, dd], k) => { const t1 = t0 + w, va = CE + d - dd, vb = CE + d; lifts.push({ q: [P(t0, va), P(t1, va), P(t1, vb), P(t0, vb)], kg: kgs[k], door: [P(t0, vb), P(t1, vb)] }); t0 = t1; });
  } else {
    let v0 = CE; dims.forEach(([w, dd], k) => { const v1 = v0 + w; lifts.push({ q: [P(d - dd, v0), P(d, v0), P(d, v1), P(d - dd, v1)], kg: kgs[k], door: [P(d, v0), P(d, v1)] }); v0 = v1; });
    if (CE + Wl > H - 0.05) return null;   // liftlar ponaga / kvadratga sigʻmaydi
  }
  const dB = col ? Wl : d;   // liftlar egallagan t chuqurligi
  const wA = armClip(b, A, A.box(A.rb, A.L + 2 * c + 1, si * CE, si * H)), wB = armClip(b, B, B.box(-2 * c - 1, B.ra, si * CE, si * H));
  const own = vr === 'A' ? wA : wB;
  const vOf = (a: Arm, p: XY) => si * ((p[0] - a.o[0]) * a.n[0] + (p[1] - a.o[1]) * a.n[1]);
  // butun pona bitta koʻpburchak (miter boʻyicha boʻlinmagan): A ichki qatori burchak tomonida, ikkala yoʻlakdan ichkarida, B ning ra chizigʻigacha
  const wedge = clipHp(clipHp(A.box(A.rb, A.L + 2 * c + 1, si * CE, si * (H + 4 * c)), p => vOf(B, p) - CE), p => B.ra - B.sOfPt(p));
  const sw = (p: XY) => vr === 'A' ? A.sOfPt(p) - A.rb : B.ra - B.sOfPt(p), vw = (p: XY) => vOf(vr === 'A' ? A : B, p);
  // 11.12 (egasi, 3 rasm: omborlar chizilgan, ko‘k chiziq — xoll): liftlar ortidagi butun pona — keng lift xolli, omborsiz;
  // liftlar ustidagi kichik qism (zina yonida, egasi «⊏» belgisi) — ombor
  const W = giveOther ? own : wedge;
  const lob: XY[][] = [], omb: XY[][] = [], hall: XY[][] = [], glaze: [XY, XY][] = [];
  const back = clipHp(W, p => sw(p) - dB), top = clipHp(clipHp(W, p => dB - sw(p)), p => vw(p) - (CE + (col ? d : Wl)));
  // 11.12 (egasi, 2-rasmlar: xoll oʻrtasida orolcha, atrofida koʻk halqa): pona xolli oʻrtasida omborlar orolchasi — xoll konturidan ichkariga
  // lift eshiklari tomonida HW (keng xoll), boshqa tomonlarda RING (aylanma yoʻl); orolcha 1–3 omborga zinaga parallel chiziqlar bilan
  // (3-PR qoidasi: «omborlar orolchada 2–3 ta»); halqa — bir nechta qavariq boʻlak (MOP)
  const HW = 2.5, RING = 1.6;
  if (back.length >= 3 && absA(back) > 0.3) {
    const sg = Math.sign(area2(back)) || 1;
    let isl = back;
    for (let i = 0; i < back.length; i++) { const a = back[i], q = back[(i + 1) % back.length], ex = q[0] - a[0], ey = q[1] - a[1], L = Math.hypot(ex, ey); if (L < 1e-6) continue;
      const nx = -ey / L * sg, ny = ex / L * sg, r = !col && Math.abs(sw(a) - d) < 0.05 && Math.abs(sw(q) - d) < 0.05 ? HW : RING;
      isl = clipHp(isl, p => (p[0] - a[0]) * nx + (p[1] - a[1]) * ny - r); }
    if (isl.length >= 3 && absA(isl) >= 4) {
      // halqa = back − orolcha: i-boʻlak — i-qirradan tashqarida, oldingi qirralardan ichkarida (qavariq boʻlaklar, ustma-ust emas)
      const ig = Math.sign(area2(isl)) || 1, inside = (i: number) => { const a = isl[i], q = isl[(i + 1) % isl.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1; const nx = -(q[1] - a[1]) / L * ig, ny = (q[0] - a[0]) / L * ig; return (p: XY) => (p[0] - a[0]) * nx + (p[1] - a[1]) * ny; };
      for (let i = 0; i < isl.length; i++) { let r = clipHp(back, p => -inside(i)(p)); for (let j = 0; j < i; j++) r = clipHp(r, inside(j)); if (r.length >= 3 && absA(r) > 0.05) { lob.push(r); hall.push(r); } }
      const t0 = Math.min(...isl.map(sw)), t1 = Math.max(...isl.map(sw)), n = Math.max(1, Math.min(3, Math.round(absA(isl) / 7)));
      for (let k = 0; k < n; k++) { const ta = t0 + (t1 - t0) * k / n, tb = t0 + (t1 - t0) * (k + 1) / n; const r = clipHp(clipHp(isl, p => sw(p) - ta), p => tb - sw(p)); if (r.length >= 3 && absA(r) > 0.3) omb.push(r); }
    } else if ((pocket === 'f' || pocket === 'h') && opp) {
      // 11.12 20:56 (egasi: «omborni lift toʻgʻrisiga oʻtkazsang boʻladi»): liftlar yonidan olingan ombor — lift eshiklari qarshisida, xollning
      // narigi devori boʻylab (lift oldida HW qoladi); 1 — butun devor, 2 / 3 — yarmi (yoʻlak / fasad tomoni). Evakuatsiya buzilsa — tryPlan rad etadi
      const near = clipHp(back, p => dB + HW - sw(p)), far = clipHp(back, p => sw(p) - dB - HW), dep = far.length >= 3 ? Math.max(...far.map(sw)) - dB - HW : 0;
      let q = far, rest: XY[][] = [];
      if (opp > 1 && far.length >= 3) { const vs = far.map(vw), m = (Math.min(...vs) + Math.max(...vs)) / 2, lo = clipHp(far, p => m - vw(p)), hi = clipHp(far, p => vw(p) - m); q = opp === 2 ? lo : hi; rest = [opp === 2 ? hi : lo]; }
      if (dep < 1.0 || q.length < 3 || absA(q) < 2) return null;
      for (const r of [near, ...rest]) if (r.length >= 3 && absA(r) > 0.05) { lob.push(r); hall.push(r); }
      const vs = q.map(vw), v0 = Math.min(...vs), v1 = Math.max(...vs), n = Math.max(1, Math.min(3, Math.round(absA(q) / 4)));
      for (let k = 0; k < n; k++) { const va = v0 + (v1 - v0) * k / n, vb = v0 + (v1 - v0) * (k + 1) / n, r = clipHp(clipHp(q, p => vw(p) - va), p => vb - vw(p)); if (r.length >= 3 && absA(r) > 0.3) omb.push(r); }
    } else { lob.push(back); hall.push(back); }
  } else if (opp) return null;
  if (opp && !omb.length) return null;
  // 11.12 20:40 (egasi, 2 rasm, koʻk halqa liftlar atrofida: «necha ora ochiq boʻlsa masofa qisqaradi»): zina liftlardan choʻntak bilan
  // ajralganda liftlar yonidagi qism ombor emas — oʻtish: lift xolli va choʻntak liftlar atrofida halqa boʻladi
  const ring = pocket === 'f' || pocket === 'h';
  if (top.length >= 3 && absA(top) > 0.3) { if (ring || col) { lob.push(top); hall.push(top); } else (absA(top) >= 1.5 ? omb : lob).push(top); }
  // choʻntak — yorugʻ xoll (fasadga chiqadi). 11.12 kunduzi (egasi, 4 rasm: qizil — zinaning yangi oʻrni, koʻk — xoll): choʻntak doim
  // liftlar bilan zina orasida, zina undan narida — 'h' yarim modul (33 m qanot), 'f' toʻla modul (45 m qanot); zina eshigi maydonchaning
  // lift tomonidagi chetida (eshik markazi zina devoridan DOORT). Zina ortidagi choʻntak (true — yarim, 'F' — toʻla) — eski joylashuv,
  // egasi chizib tashlagan: faqat boshqasi meʼyordan oʻtmasa (scoreSec da jarima)
  const DOORT = 0.75, pw = pocket === 'f' || pocket === 'F' ? st : hm;
  // 11.12 21:52 (egasi: «zinalar hammasi har xil razmerda — ilgari tuzatgandik»): zina — standart oʻlcham (stairBox kabi): qator chuqur
  // boʻlsa (R ≥ SL + 0,5) — bir modul × SL fasadda, yoʻlak bilan orasida tambur; sayoz qatorda (12,5 m) — ikki modul × SW
  // 22.12 (egasi, J5 / K6: 13 m li qanot, chokkacha 6 m): 90° burchakda zinaga choʻntakdan kiriladi — oldida tambur kerak emas, qator chuqurligi
  // zina uzunligiga teng boʻlsa ham (13 m: 5,7 = 5,7) u tik turadi; burilgan zina (5,7 m) 6 m li kalta tomonda havo zonasiga joy qoldirmasdi
  const R = H - CE, rot = R < (nd.kind === 'sq' && (pocket === 'f' || pocket === 'h' || (!pocket && b.n2 && CORNER_N2)) ? SL - 1e-6 : SL + 0.5), zl = rot ? SL : SW, zw = rot ? Math.max(2 * st, SL) : Math.max(st, SW), zv = rot ? H - SW : H - SL, tamb: XY[][] = [];
  const putStair = (t0: number) => { const q = box(t0, t0 + zl, zv, H); if (zv - CE > 0.05) tamb.push(box(t0, t0 + zw, CE, zv)); if (zw - zl > 0.05) tamb.push(box(t0 + zl, t0 + zw, zv, H)); glaze.push([arm.P(S(t0), si * H), arm.P(S(t0 + zw), si * H)]); return q; };
  let stair: XY[], tEnd = zw, tDoor = DOORT;   // eshik doim maydonchaning burchak (lift) tomonidagi chetida
  if (pocket === 'f' || pocket === 'h') {
    // 11.12 kech (egasi, 12 qavatli L: zina bir modul chetga, liftlar joyida, oraliq fasadgacha). 20:40: oraliq — yorugʻ xoll (havo zonasi
    // deb olinmaydi), masofa zinaning oʻzigacha; qisqartirish — liftlar atrofidagi halqa orqali (yuqorida, «ora ochiq»)
    lob.push(box(0, pw, CE, H)); glaze.push([arm.P(S(0), si * H), arm.P(S(pw), si * H)]);
    stair = putStair(pw); tEnd = pw + zw; tDoor = pw + DOORT;
  } else {
    stair = putStair(0);
    if (pocket) { lob.push(box(zw, zw + pw, CE, H)); glaze.push([arm.P(S(zw), si * H), arm.P(S(zw + pw), si * H)]); tEnd = zw + pw; }
  }
  const occ: Occ[] = vr === 'A' ? [[A.name, si, S(tEnd), A.L + 2 * c + 1], ...(giveOther ? [] : [[B.name, si, -2 * c - 1, B.ra] as Occ])] : [[B.name, si, -2 * c - 1, S(tEnd)], ...(giveOther ? [] : [[A.name, si, A.rb, A.L + 2 * c + 1] as Occ])];
  return { kind: 'J', node: nd.k, var: `Q${vr}${pocket === 'f' ? 'P' : pocket === 'h' ? 'h' : pocket === 'F' ? 'Pz' : pocket ? 'p' : ''}${giveOther ? 'g' : ''}${opp ? 'o' + opp : ''}${col ? 'c' : ''}`, arm: arm.name, stair, tamb, lifts, lobby: lob, hall, ombor: omb, tex: [], give: [], glaze, zB: null, occ,
    door: [arm.name, S(tDoor)], window: !!pocket, facade: tEnd, pocket: false,
    entry: arm.box(Math.min(S(tDoor - hm / 2), S(tDoor + hm / 2)), Math.max(S(tDoor - hm / 2), S(tDoor + hm / 2)), -si * H, -si * CE) };
}

// ---------------------------------------------------------------- kvartiralar
const PATTERN = [3, 2, 3, 4, 1.5, 3, 2, 4];          // modullarda: 2x, 1x, 2x, 3x, S, 2x, 1x, 3x
/** 12.12 kech (Olmaota etaloni: miks 45/35/15/5, zanjir 32/58/9 berib, qavatiga bitta kvartira kam chiqardi): loyiha miksidan
 *  qator naqshi. Har tur uchun maqsad maydoni (kindByArea oraliqlari oʻrtasi) qator chuqurligi va modulga boʻlinadi (0,5 modul
 *  aniqlikda, turi oʻzgarmasa), turlar 20 oʻrinli ketma-ketlikka ulushiga koʻra aralashtiriladi (eng katta qarz — keyingi) */
function mixPattern(mix: number[], dr: number, st: number): { pattern: number[]; target: [number, number, number] } | null {
  const w = [mix[0] ?? 0, mix[1] ?? 0, (mix[2] ?? 0) + (mix[3] ?? 0)], W = w[0] + w[1] + w[2];
  if (!(W > 0) || !(dr > 1) || !(st > 1)) return null;
  const want = ['1x', '2x', '3x'], mid = [46, 66, 88], mod: number[] = [];
  for (let k = 0; k < 3; k++) {
    let m = Math.max(1.5, Math.round(mid[k] / (dr * st) * 2) / 2);
    for (let g = 0; g < 4 && kindByArea(m * dr * st) !== want[k]; g++) m = Math.max(1.5, m + (kindByArea(m * dr * st) < want[k] ? 0.5 : -0.5));
    mod.push(m);
  }
  const cnt = [0, 0, 0], pattern: number[] = [];
  for (let i = 0; i < 20; i++) {
    let best = -1, bd = -Infinity;
    for (let k = 0; k < 3; k++) { if (!w[k]) continue; const d = w[k] / W * (i + 1) - cnt[k]; if (d > bd + 1e-9) { bd = d; best = k; } }
    cnt[best]++; pattern.push(mod[best]);
  }
  return { pattern, target: [w[0] / W, w[1] / W, w[2] / W] };
}
/** k — kvartira oʻlchami sinfi (S / M / L: sectionplan AREA nisbati 0,87 / 1 / 1,19) — L da bir xil maydon kichikroq turga oʻtadi, miks bilan kvartiralar kattalashadi */
const kindByArea = (a: number, k = 1) => a < 38 * k ? 'S' : a < 56.5 * k ? '1x' : a < 75.3 * k ? '2x' : a < 106 * k ? '3x' : '4x';
const SIZEK: Record<'S' | 'M' | 'L', number> = { S: 0.87, M: 1, L: 1.19 };
const feasible = (r: number) => Math.abs(r) < 1e-6 || Math.abs(r - 1.5) < 1e-6 || Math.abs(r - 2) < 1e-6 || r >= 3 - 1e-6;
/** noS — 1,5 modulli (S) boʻlak bu qatorda MINA.S dan kichik chiqadi: u qoʻshniga qoʻshilib 6 modulli kvartira boʻlardi
 *  (12.12 15:24, egasi T45 rasmida 102,5 m² li 4x ni 3x + 3x ga boʻldi) — S ishlatilmaydi */
function fill(n0: number, it: [number], noS = false, pat: number[] = PATTERN): number[] {
  const out: number[] = []; let n = n0;
  const ok = (r: number) => feasible(r) && !(noS && Math.abs(r - 1.5) < 1e-6);
  // 12.12: modul ~0 boʻlgan qanot (18 × 18 da 17,9999… chuqurlik — oraliq yoʻq) cheksiz takrorga olib kelardi
  if (!(n0 < 500)) throw new Error('fill: modul yoʻq');
  while (n > 1e-6) {
    let done = false;
    for (let q = 0; q < pat.length; q++) { const z = pat[it[0] % pat.length]; it[0]++; if (z <= n + 1e-6 && !(noS && z === 1.5) && ok(n - z)) { out.push(z); n -= z; done = true; break; } }
    if (!done) { out.push(n); n = 0; }
  }
  return out;
}
/** 12.12 15:24 (egasi, T45 rasmi). sSmall — bu qatorda 1,5 modulli boʻlak MINA.S dan kichik: u keyin qoʻshniga qoʻshiladi. Qoʻshilish 4 moduldan katta kvartira bersa
 *  (T45 da 1,5 + 3 + 1,5 → 6 modulli 102,5 m² li 4x), qator S siz qayta toʻldiriladi */
function fillRow(n: number, it: [number], sSmall: boolean, pat: number[] = PATTERN): number[] {
  const it2: [number] = [it[0]], s1 = fill(n, it2, false, pat);
  if (sSmall) {
    const arr = s1.slice();
    for (let i = arr.findIndex(z => Math.abs(z - 1.5) < 1e-6); i >= 0; i = arr.findIndex(z => Math.abs(z - 1.5) < 1e-6)) {
      const l = i > 0 ? arr[i - 1] : Infinity, r = i < arr.length - 1 ? arr[i + 1] : Infinity;
      if (l === Infinity && r === Infinity) { arr.splice(i, 1); continue; }
      if (l <= r) arr[i - 1] += arr[i]; else arr[i + 1] += arr[i]; arr.splice(i, 1);
    }
    if (arr.some(z => z > 4 + 1e-6)) return fill(n, it, true, pat);
  }
  it[0] = it2[0]; return s1;
}
function doorOf(nd: Nd, P: XY[], corr: XY[][]): [string, number] {
  let best: [number, [string, number]] | null = null;
  for (const a of [nd.A, nd.B]) for (const c of corr) {
    const L = sharedLen(P, c);
    if (L > 0.5) { const ss = P.map(p => a.sOfPt(p)), sm = (Math.min(...ss) + Math.max(...ss)) / 2; if (!best || L > best[0]) best = [L, [a.name, sm]]; }
  }
  return best ? best[1] : [nd.A.name, nd.A.rb];
}
/** qiya burchakdagi tashqi kvartira: > 106 m² boʻlsa — qoʻlga tik oʻq boʻylab ikkiga (ikkala qism koridorga tegsin) */
function splitCorner(nd: Nd, M: XY[], corr: XY[][], over = 106): XY[][] {
  if (absA(M) <= over) return [M];
  const A = nd.A, B = nd.B; let best: [number, XY[][]] | null = null;
  for (const [arm, sFrom, sgn] of [[A, A.rb, 1], [B, B.ra, -1]] as [Arm, number, number][]) for (let k = -6; k < 14; k++) {
    const sc = sFrom + sgn * k * arm.st / 2, f1 = (p: XY) => sc - arm.sOfPt(p);
    const p1 = clipHp(M, f1), p2 = clipHp(M, p => -f1(p)); if (p1.length < 3 || p2.length < 3) continue;
    const a1 = absA(p1), a2 = absA(p2); if (Math.min(a1, a2) < 33) continue;
    const acc = [p1, p2].map(q => Math.max(0, ...corr.map(c => sharedLen(q, c)))); if (Math.min(...acc) < 0.9) continue;
    // egasi: masalan 1x + 2x — kichigi ≈ 44, kattasi ≈ 66 m² (106 dan oshsa — 90 atrofida)
    const big = Math.max(a1, a2), sm = Math.min(a1, a2);
    const pen = Math.max(0, big - 106) * 2 + (k % 2 === 0 ? 0 : 1) + (over < 106 ? (Math.abs(sm - 44) + Math.abs(big - 66)) / 20 : Math.abs(big - 90) / 20);
    if (!best || pen < best[0]) best = [pen, [p1, p2]];
  }
  return best ? best[1] : [M];
}
const corePartsOf = (c: Core): XY[][] => [...c.lobby, ...c.ombor, ...c.tex, ...c.tamb].filter(q => q.length >= 3).concat(c.zB ? [c.zB.poly] : [], c.stair ? [c.stair] : [], c.lifts.map(l => l.q));

// ---------------------------------------------------------------- bitta seksiya
const ALT = 100;
/** 22.12: burchak seksiyasida zina katagining fasaddagi eng kam uzunligi, m (deraza ≥ 0,9 m + chetlari) */
const STAIR_FRONT = 1.2;
const armOf = (b: Bld, name: string) => b.arms.find(a => a.name === name)!;
/** 22.12: oʻtma kvartira — fasaddan fasadgacha, qanotning butun chuqurligidagi toʻgʻri toʻrtburchak (T3 / K uchi; `through` faqat bino ichidagi chokda qoʻyiladi) */
const spanFlat = (b: Bld, f: Flat) => { const a = armOf(b, f.door[0]), ext = (d: XY) => { const t = f.poly.map(p => dot(p, d)); return Math.max(...t) - Math.min(...t); }, w = ext(a.u), h = ext(a.n); return !!f.end && h > 2 * b.H - 0.3 && absA(f.poly) > 0.9 * w * h; };
function sectionPlan(b: Bld, P0: number, P1: number, core: Core, ends: [string, string], it0 = 0, trim: [boolean, boolean] = [false, false]): SecPl {
  // it0 ≥ ALT — burchak kvadratidagi devor yoʻlakning narigi chetida (22.12, pastda snap)
  const H = b.H, alt = it0 >= ALT, it: [number] = [it0 % ALT];
  const flats: Flat[] = [], corr: XY[][] = [], xl: XY[][] = [], glaze: [XY, XY][] = [...core.glaze], orphans: XY[][] = [];
  let waste = 0, off = false; const occ = [...core.occ]; let window = core.window;
  const arms = b.arms.filter(a => a.p(a.L) > P0 + 1e-6 && a.p(0) < P1 - 1e-6);
  const srange = (a: Arm, side: number): [number, number] => {
    const [lo, hi] = bandRange(b, a, side); let slo = a.s_of(P0), shi = a.s_of(P1);
    if (a.e0.kind === 'node' && b.nodes[a.e0.k].pX > P0 - 1e-6) slo = Math.min(slo, lo);
    if (a.e1.kind === 'node' && b.nodes[a.e1.k].pX < P1 + 1e-6) shi = Math.max(shi, hi);
    return [Math.max(lo, slo), Math.min(hi, shi)];
  };
  const poly = (a: Arm, s0: number, s1: number, v0: number, v1: number) => armClip(b, a, a.box(s0, s1, v0, v1));
  type EInfo = { arm: string; d: number; se: number; kind: string; cut: number; corrTo: number; lside?: number; lcut?: number };
  const endinfo: EInfo[] = [];
  ([[P0, ends[0]], [P1, ends[1]]] as [number, string][]).forEach(([Pe, et], j) => {
    const a = j === 0 ? arms[0] : arms[arms.length - 1], d = j === 0 ? 1 : -1, se = a.s_of(Pe);
    const atnode = (j === 0 && a.e0.kind === 'node' && Math.abs(b.nodes[a.e0.k].pX - Pe) < 1e-6) || (j === 1 && a.e1.kind === 'node' && Math.abs(b.nodes[a.e1.k].pX - Pe) < 1e-6);
    const info: EInfo = { arm: a.name, d, se, kind: et, cut: se, corrTo: se };
    if (atnode) {        // qiya kesimdagi chegara
      const nd = b.nodes[j === 0 ? (a.e0 as { k: number }).k : (a.e1 as { k: number }).k], edge = j === 0 ? a.ra : a.rb;
      const kk = et.startsWith('M') ? +et[1] : 0, sin = edge + d * kk * a.st, far = edge - d * (2 * nd.c + 1);
      const jend = core.kind === 'J' && core.arm === a.name && core.endnode === nd.k;
      if (jend) {
        const so = -nd.tsg, [v0, v1] = vband(b, so);
        flats.push({ poly: poly(a, Math.min(sin, far), Math.max(sin, far), v0, v1), door: [a.name, sin], end: true });
        xl.push(poly(a, Math.min(edge, far), Math.max(edge, far), -CE, CE));
        info.cut = sin; info.corrTo = edge;
      } else { flats.push({ poly: poly(a, Math.min(sin, far), Math.max(sin, far), -H, H), door: [a.name, sin], end: true }); info.cut = sin; info.corrTo = sin; }
      endinfo.push(info); return;
    }
    if (et === 'K') {      // burchakdan 6 m: toʻla chuqurlikdagi kvartira, yoʻlak qanotning toʻgʻri qismi boshida tugaydi
      const e = j === 1 ? a.ra : a.rb;
      flats.push({ poly: a.box(Math.min(se, e), Math.max(se, e), -H, H), door: [a.name, e], end: true, kflat: true, through: true }); info.cut = e; info.corrTo = e;
    }
    else if (et === 'W') { window = true; glaze.push([a.P(se, -CE), a.P(se, CE)]); }
    else if (et === 'T3' || et === 'T4') {       // T4 (22.12, faqat b.loose): 2,5 modulli oʻtma kvartira — yoʻlak chegaradan ozgina uzun boʻlib qolganda
      let s2 = se + d * (et === 'T4' ? 2.5 : 2) * a.st;
      // 13.12: kichik oʻtkir L — qisqa qanot uchidagi 3x butun toʻgʻri qism (burchakdan ≤ 6 m chiqiq, QMQ 2.01.03-19, 3.1.1)
      if (b.endT3?.[j]) { const lim = d > 0 ? a.rb : a.ra; if ((s2 - lim) * d > 0 && (lim - se) * d >= 5.5 - 1e-6) s2 = lim; }
      const wl = !(Math.abs(Pe - (j === 0 ? b.p0 : b.p1)) < 1e-6 || trim[j]);
      const bx = a.box(Math.min(se, s2), Math.max(se, s2), -H, H), sk0 = !wl && !trim[j] && b.skew?.[j] ? skewRegion(b, a, s2, d) : [];
      const sk = sk0.length && absA(sk0) > 0.5 * absA(bx) && absA(sk0) < 1.8 * absA(bx) ? sk0 : [];
      flats.push({ poly: sk.length ? sk : a.box(Math.min(se, s2), Math.max(se, s2), -H, H), door: [a.name, s2], end: true, ...(wl ? { through: true } : {}) }); info.cut = s2; info.corrTo = s2;
    }
    else if (et === 'N') { /* 11.12 kech (egasi, 18 m: «seksiya bunday holda torayadi», chok — toʻgʻri chiziq): qatorlar va yoʻlak chokkacha, toʻla chuqur kvartira yoʻq */ }
    else if (et !== 'C') {        // L2±
      const sd = et.endsWith('+') ? 1 : -1, s1 = se + d * a.st, s2 = se + d * 2 * a.st;
      const pts: [number, number][] = sd > 0 ? [[se, -H], [s1, -H], [s1, CE], [s2, CE], [s2, H], [se, H]] : [[se, H], [s1, H], [s1, -CE], [s2, -CE], [s2, -H], [se, -H]];
      flats.push({ poly: ccw(pts.map(([x, y]) => a.P(x, y))), door: [a.name, s1], end: true });
      info.cut = s1; info.corrTo = s1; info.lside = sd; info.lcut = s2;
    }
    endinfo.push(info);
  });
  const endCut = (a: Arm, side: number): [number, number] => {
    let [lo, hi] = srange(a, side);
    for (const info of endinfo) {
      if (info.arm !== a.name) continue;
      let c = info.cut; if (side !== 0 && info.lside === side) c = info.lcut!; if (side === 0) c = info.corrTo;
      if (info.d > 0) lo = Math.max(lo, c); else hi = Math.min(hi, c);
    }
    return [lo, hi];
  };
  // koridorlar
  const corrMeta: [string, number, number][] = [];
  for (const a of arms) { const [lo, hi] = endCut(a, 0); if (hi - lo > 0.05) { const q = poly(a, lo, hi, -CE, CE); if (q.length >= 3) { corr.push(q); corrMeta.push([a.name, lo, hi]); } } }
  // qatorlar
  type Row = { a: Arm; sd: number; u0: number; u1: number };
  const rows: Row[] = [];
  for (const a of arms) for (const sd of [1, -1]) {
    const [lo, hi] = endCut(a, sd); if (hi - lo < 0.05) continue;
    const oc = occ.filter(o => o[0] === a.name && o[1] === sd).map(o => [o[2], o[3]]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let x = lo;
    for (const [a_, b_] of oc) { if (a_ > x + 0.05) rows.push({ a, sd, u0: x, u1: Math.min(a_, hi) }); x = Math.max(x, b_); }
    if (hi > x + 0.05) rows.push({ a, sd, u0: x, u1: hi });
  }
  // qiyshiq tugun seksiya ichida: tashqi qatorlar uchlari — burchak kvartirasi
  const cornerPairs: [Row, Row, Nd][] = [];
  for (const nd of b.nodes.filter(nd => nd.kind === 'mi' && P0 + 1e-6 < nd.pX && nd.pX < P1 - 1e-6)) {
    const so = -nd.tsg, ra = rows.filter(r => r.a === nd.A && r.sd === so && r.u1 > nd.A.L - 1e-6), rb = rows.filter(r => r.a === nd.B && r.sd === so && r.u0 < 1e-6);
    if (ra.length && rb.length) cornerPairs.push([ra[0], rb[0], nd]);
  }
  type Made = { a: Arm | null; sd: number; u0: number; u1: number; small: boolean; poly?: XY[]; door?: [string, number]; /** 22.12: burchak dumi qoʻshilgan — repoly qilinmaydi */ keep?: boolean };
  let made: Made[] = [];
  const sameRow = (m: Made, f: Made) => m.a !== null && f.a === m.a && f.sd === m.sd;
  for (const { a, sd, u0, u1 } of rows) {
    const [v0, v1] = vband(b, sd), mid = (v0 + v1) / 2;
    const sAt = (sv: number, which: 'lo' | 'hi') => {
      if (which === 'hi' && a.e1.kind === 'node' && b.nodes[a.e1.k].kind === 'mi' && sv > a.rb) { const nd = b.nodes[a.e1.k]; return a.L - nd.c * (mid * nd.tsg) / b.H; }
      if (which === 'lo' && a.e0.kind === 'node' && b.nodes[a.e0.k].kind === 'mi' && sv < a.ra) { const nd = b.nodes[a.e0.k]; return nd.c * (mid * nd.tsg) / b.H; }
      return sv;
    };
    const e0 = sAt(u0, 'lo'), e1 = sAt(u1, 'hi'), n = Math.round((e1 - e0) / a.st * 2) / 2;
    if (n < 1.5 - 1e-6) { made.push({ a, sd, u0, u1, small: true }); continue; }
    // hozircha faqat T chiqigʻi seksiyasida (umumiy qoʻllanganda L90 60×60 da burchak yadrosi oʻzgarib, yakuniy evakuatsiya 14,4 m boʻldi)
    const sizes = fillRow(n, it, !!core.var?.startsWith('S') && 1.5 * a.st * Math.abs(v1 - v0) * NET < MINA.S - 1e-6, b.pattern), hs = a.st / 2;
    // egasi 08.12 (11): 90° burchak kvadratida devorlar ikkinchi qoʻlning boʻylama oʻqlarida, undan keyin — oraliq toʻri
    const sq1 = a.e1.kind === 'node' && b.nodes[a.e1.k].kind === 'sq' && sd === -b.nodes[a.e1.k].tsg;
    const sq0 = a.e0.kind === 'node' && b.nodes[a.e0.k].kind === 'sq' && sd === -b.nodes[a.e0.k].tsg;
    const mi0 = a.e0.kind === 'node' && b.nodes[a.e0.k].kind === 'mi', mi1 = a.e1.kind === 'node' && b.nodes[a.e1.k].kind === 'mi';
    const snap = (p: number) => {
      if (sq1 && p > a.rb + 0.05) {
        const q = [a.rb, a.L - CE, a.L + CE].reduce((x, y) => Math.abs(y - p) < Math.abs(x - p) ? y : x);
        // 22.12 (egasi, J5: burchakda 2x, yonida 1x): devor yoʻlakning ikki chetidan qaysi birida turgani maydonni 56 + 56 oʻrniga 66 + 45 m² qiladi
        return alt && q !== a.rb ? (q < a.L ? a.L + CE : a.L - CE) : q;
      }
      if (sq0) return p < a.ra + 0.05 ? a.ra : a.ra + Math.round((p - a.ra) / hs) * hs;
      if (mi0) return a.ra + Math.round((p - a.ra) / hs) * hs;
      if (mi1) return a.rb + Math.round((p - a.rb) / hs) * hs;
      return p;
    };
    let cur = u0, acc = e0;
    sizes.forEach((z, j) => {
      const nxt = acc + z * a.st, hi_ = j === sizes.length - 1 ? u1 : snap(nxt);
      if (hi_ <= cur + 0.05) { acc = nxt; return; }
      made.push({ a, sd, u0: cur, u1: hi_, small: false }); cur = hi_; acc = nxt;
    });
  }
  const repoly = (m: Made) => { const [v0, v1] = vband(b, m.sd); m.poly = poly(m.a!, m.u0, m.u1, v0, v1); };
  for (const m of made) { repoly(m); const [c0, c1] = srange(m.a!, 0); m.door = [m.a!.name, Math.min(Math.max((m.u0 + m.u1) / 2, c0), c1)]; }
  // mayda boʻlaklar qoʻshniga
  for (const m of made.filter(m => m.small)) {
    const nb = made.filter(f => !f.small && sameRow(m, f) && (Math.abs(f.u1 - m.u0) < 0.05 || Math.abs(f.u0 - m.u1) < 0.05));
    if (nb.length) { const f = nb[0]; f.u0 = Math.min(f.u0, m.u0); f.u1 = Math.max(f.u1, m.u1); repoly(f); } else m.small = false;
  }
  made = made.filter(m => !m.small);
  // 22.12 (egasi, J5 / K4: burchakda toʻrt-besh kvartira, har qanotda alohida): 13 m li qanotda burchak kvadratidagi boʻlak 5,7 × 5,7 = 32,5 m² —
  // eng kichik maydondan ozgina kam chiqib, qoʻshnisiga qoʻshilib ketardi (seksiyada uchta kvartira qolib, variant rad etilardi). Yoʻlak uchidagi
  // qism (dum, 1,6 × 5,7 m) oldin shu boʻlakka beriladi — burchakdagisiga yoki ikkinchi qanotdagi birinchisiga
  const stubUsed = new Set<number>();
  for (const nd of b.nodes) {
    if (nd.kind !== 'sq' || !(P0 + 1e-6 < nd.pX && nd.pX < P1 - 1e-6)) continue;
    const A = nd.A, so = -nd.tsg, q = A.box(A.L + CE, A.L + H, -CE, CE), cpt = A.P(A.L + H - 0.5, so * (H - 0.5));
    const need = (m: Made) => absA(m.poly!) * NET < MINA.S - 1e-6 && (absA(m.poly!) + absA(q)) * NET >= MINA.S - 1e-6;
    const mA = made.find(m => m.a === A && m.sd === so && pin(cpt, m.poly!)), mB = made.find(m => m.a === nd.B && m.sd === so && Math.abs(m.u0 - CE) < 0.05);
    for (const m of [mA, mB]) { if (!m || !need(m) || sharedLen(m.poly!, q) < 1.0) continue; const r = union2(m.poly!, q); if (r) { m.poly = r; m.keep = true; stubUsed.add(nd.k); break; } }
  }
  // 22.12 (L7): yadro yonida yakka qolgan 1,5 modulli boʻlak (28–33 m²) eng kichik 1 xonaliga ozgina yetmay, 30 m² li keraksiz xollga aylanardi —
  // zina yonidagi modul ortigʻi yoki lift xollining meʼyordan keng qismi shu boʻlakka beriladi
  const rescue = (m: Made): boolean => {
    const a = m.a; if (!a || a.name !== core.arm) return false;
    const [v0, v1] = vband(b, m.sd), need = MINA.S / NET / Math.abs(v1 - v0) - (m.u1 - m.u0);
    for (const [sd, s0, s1, at, full] of core.slot ?? []) {
      if (sd !== m.sd || Math.abs(at ? m.u0 - s1 : m.u1 - s0) > 0.05 || need > s1 - s0 + 1e-6) continue;
      const e = full ? s1 - s0 : Math.min(s1 - s0, Math.ceil(need * 20) / 20), x = at ? s1 - e : s0 + e, f = (p: XY) => at ? x - a.sOfPt(p) : a.sOfPt(p) - x;
      const mine = (q: XY[]) => dot(sub(q.reduce((t, p) => add(t, mul(p, 1 / q.length)), [0, 0] as XY), a.o), a.n) * sd > 0, cl = (Q: XY[][]) => Q.map(q => q.length >= 3 && mine(q) ? clipHp(q, f) : q).filter(q => q.length >= 3 && absA(q) > 0.02);
      const gz = (G: [XY, XY][]) => G.map(([p, q]) => !mine([p, q]) ? [p, q] as [XY, XY] : [f(p) < 0 ? add(p, mul(sub(q, p), f(p) / (f(p) - f(q)))) : p, f(q) < 0 ? add(q, mul(sub(p, q), f(q) / (f(q) - f(p)))) : q] as [XY, XY]);
      core = { ...core, tamb: cl(core.tamb), lobby: cl(core.lobby), glaze: gz(core.glaze), slot: undefined };
      glaze.splice(0, core.glaze.length, ...core.glaze);   // roʻyxat boshida — yadroniki, keyin uch derazasi (W)
      if (at) m.u0 = x; else m.u1 = x; repoly(m); m.door = [a.name, (m.u0 + m.u1) / 2]; off = true;
      return true;
    }
    return false;
  };
  for (const m of made.filter(m => absA(m.poly!) * NET < MINA.S - 1e-6).sort((x, y) => absA(x.poly!) - absA(y.poly!))) {
    // 12.12: oldingi qadamda qoʻshnisi qoʻshilib kattalashgan boʻlak endi mayda emas (T45: 3 + 1,5 + 1,5 → 3 + 3 oʻrniga 6 modul boʻlardi)
    if (!made.includes(m) || absA(m.poly!) * NET >= MINA.S - 1e-6) continue;
    const nb = made.filter(f => f !== m && !f.keep && sameRow(m, f) && (Math.abs(f.u1 - m.u0) < 0.05 || Math.abs(f.u0 - m.u1) < 0.05));
    if (nb.length) { const f = nb.reduce((x, y) => absA(y.poly!) < absA(x.poly!) ? y : x); f.u0 = Math.min(f.u0, m.u0); f.u1 = Math.max(f.u1, m.u1); repoly(f); made = made.filter(x => x !== m); }
    else if (!rescue(m)) { made = made.filter(x => x !== m); orphans.push(m.poly!); }
  }
  // burchak kvartirasi (qiyshiq tugun, tashqi tomon)
  for (const [ra, rb, nd] of cornerPairs) {
    const fa = made.filter(m => m.a === ra.a && m.sd === ra.sd && Math.abs(m.u1 - ra.u1) < 0.05), fb = made.filter(m => m.a === rb.a && m.sd === rb.sd && Math.abs(m.u0 - rb.u0) < 0.05);
    if (fa.length && fb.length) {
      const q = union2(fa[0].poly!, fb[0].poly!);
      if (q) { made = made.filter(m => m !== fa[0] && m !== fb[0]); for (const part of splitCorner(nd, q, corr)) made.push({ a: null, sd: 0, u0: 0, u1: 0, small: false, poly: part, door: doorOf(nd, part, corr) }); }
    }
  }
  for (const m of made) flats.push({ poly: m.poly!, door: m.door! });
  for (const nd of b.nodes) {
    if (nd.kind !== 'sq' || !(P0 + 1e-6 < nd.pX && nd.pX < P1 - 1e-6) || stubUsed.has(nd.k)) continue;
    const A = nd.A, stub = A.box(A.L + CE, A.L + H, -CE, CE), so = -nd.tsg, cpt = A.P(A.L + H - 0.5, so * (H - 0.5));
    const cand = [...flats].sort((x, y) => (pin(cpt, x.poly) ? 0 : 1) - (pin(cpt, y.poly) ? 0 : 1) || sharedLen(y.poly, stub) - sharedLen(x.poly, stub));
    let done = false;
    for (const f of cand) { if (sharedLen(f.poly, stub) < 1.0) break; const r = union2(f.poly, stub); if (r) { f.poly = r; done = true; break; } }
    if (!done) xl.push(stub);
  }
  // 11.12 kech (egasi, 12 qavatli L: zina bir modul chetga surilgach 1x dan qolgan boʻlak uch kvartirasiga — «4x»): uch kvartirasi
  // qoldiqni 4x gacha (≤ 125 m²) oladi — 28 m dan baland binoning ochiq uchida (seksiya devoridagi T3 emas); boshqalari — 3x gacha (106)
  // 22.12 (egasi, roʻyxatdagi chizmalari: 115–120 m² li kvartirani boʻlmagan, 139 m² ni boʻlgan): past binoning ochiq uchida kichik qoldiq (≤ 12 m²) — 120 m² gacha
  const capOf = (f: Flat, q: number) => f.end && !f.through ? (b.tall ? 125 : q <= 12 && !pnUA() ? 120 : 106) : 106;
  for (const q of orphans) {
    let best: [Flat, XY[]] | null = null;
    for (const f of flats) { if (f.kflat) continue; const r = union2(f.poly, q); if (r && absA(r) <= capOf(f, absA(q)) && (!best || absA(r) < absA(best[1]))) best = [f, r]; }
    if (best) { if (absA(best[1]) >= 106) best[0].grown = true; best[0].poly = best[1]; } else { xl.push(q); waste += absA(q); }
  }
  // egasi 08.12 tun: qiya burchakdagi tashqi kvartiralar qiya kesim (diagonal) boʻylab boʻlinmaydi — birlashtirilib, oʻq boʻylab boʻlinadi
  for (const nd of b.nodes.filter(n => n.kind === 'mi' && P0 + 1e-6 < n.pX && n.pX < P1 - 1e-6)) {
    const Mo = add(nd.ic, mul(sub(nd.O, nd.ic), (H + CE) / (2 * H))), seg: XY[] = [Mo, nd.O, Mo];
    const touch = flats.filter(f => !f.kflat && sharedLen(f.poly, seg, 0.05) > 0.5);
    if (!touch.length) continue;
    let U: XY[] | null = touch[0].poly;
    for (const f of touch.slice(1)) { U = U && union2(U, f.poly); }
    if (!U) continue;
    const parts = splitCorner(nd, U, corr, b.explore?.tipOver ?? 75);
    for (const f of touch) flats.splice(flats.indexOf(f), 1);
    for (const q of parts) flats.push({ poly: q, door: doorOf(nd, q, corr) });
  }
  for (const f of core.extra ?? []) flats.push({ ...f });
  // yadro bergan boʻlak (lift orqasidagi uchburchak) — eng uzun umumiy devorli kvartiraga (shovqin izolyatsiyasi bilan)
  for (const q of core.give) {
    let bg: [number, Flat, XY[]] | null = null;
    for (const f of flats) { const Lg = sharedLen(f.poly, q); if (Lg > 1.0) { const r = union2(f.poly, q); if (r && (!bg || Lg > bg[0])) bg = [Lg, f, r]; } }
    if (bg) { bg[1].poly = bg[2]; bg[1].shaft = true; } else { xl.push(q); waste += absA(q); }
  }
  // eshigi koridorga tegmaydigan kvartira boʻlmaydi — qoʻshni (kirishi bor) kvartiraga
  const circ = () => [...corr, ...[...core.lobby, ...core.tamb].filter(q => q.length >= 3), ...xl];
  let circA = circ(), accM = new Map<XY[], number>();   // 12.12 kech (tezlik): yoʻlaklar sikl ichida oʻzgarmaydi — natija kvartira shakli boʻyicha eslab qolinadi
  const acc = (f: Flat) => { let v = accM.get(f.poly); if (v === undefined) { v = 0; for (const c of circA) { const x = sharedLen(f.poly, c); if (x > v) v = x; } accM.set(f.poly, v); } return v; };
  for (let rep = 0; rep < 3; rep++) {
    const lone = flats.filter(f => acc(f) < 0.9); if (!lone.length) break;
    for (const f of lone) {
      let best: [Flat, XY[]] | null = null;
      for (const g of flats) { if (g === f || acc(g) < 0.9) continue; const r = union2(g.poly, f.poly); if (r && (!best || absA(r) < absA(best[1]))) best = [g, r]; }
      if (best) { best[0].poly = best[1]; flats.splice(flats.indexOf(f), 1); }
    }
  }
  // koridor dumi — uch kvartirasi yonida qolgan qismi kvartiraga
  for (const info of endinfo) {
    if (!['T3', 'T4', 'L2+', 'L2-'].includes(info.kind)) continue;
    const a = armOf(b, info.arm), fe = flats.find(f => f.end && f.door[0] === a.name && Math.abs(f.door[1] - info.corrTo) < 0.05), k = corrMeta.findIndex(c => c[0] === a.name);
    if (!fe || k < 0) continue;
    const [, loC, hiC] = corrMeta[k], proj = (P: XY[]) => P.map(p => a.sOfPt(p));
    const others = [...flats.filter(g => g !== fe && sharedLen(g.poly, corr[k]) >= 0.9).map(g => g.poly), ...corePartsOf(core).filter(q => sharedLen(q, corr[k]) >= 0.3 || polyOverlap(a.box(loC, hiC, -CE - 0.05, CE + 0.05), q))];
    if (!others.length) continue;
    if (info.d < 0) {
      let st = Math.max(...others.map(q => Math.max(...proj(q)))); st = Math.min(Math.max(st, loC), hiC);
      if (hiC - st > 0.3) { const r = union2(fe.poly, armClip(b, a, a.box(st, hiC, -CE, CE))); if (r) { fe.poly = r; corr[k] = armClip(b, a, a.box(loC, st, -CE, CE)); corrMeta[k] = [a.name, loC, st]; fe.door = [a.name, st]; } }
    } else {
      let st = Math.min(...others.map(q => Math.min(...proj(q)))); st = Math.max(Math.min(st, hiC), loC);
      if (st - loC > 0.3) { const r = union2(fe.poly, armClip(b, a, a.box(loC, st, -CE, CE))); if (r) { fe.poly = r; corr[k] = armClip(b, a, a.box(st, hiC, -CE, CE)); corrMeta[k] = [a.name, st, hiC]; fe.door = [a.name, st]; } }
    }
  }
  // 13.12 16:54 (egasi, 40-rasm ustida 4x qizil kontur): kichik oʻtkir L da uch kvartirasi bilan xoll orasidagi devor qiya emas —
  // zina turgan (uzaytirilgan) qanotga tik: kvartira shu chiziqqacha xoll va yoʻlakning qiya uchini oladi. Omborga tegsa yoki boshqa
  // kvartiraning kirishi yoʻqolsa — qilinmaydi
  if (b.cornerOnly && b.endT3) for (const nd of b.nodes.filter(n => n.kind === 'mi' && n.th < 90 && P0 + 1e-6 < n.pX && n.pX < P1 - 1e-6)) {
    const A = b.endT3[0] ? nd.A : nd.B, tf = b.endT3[0] ? -1 : 1, g = (p: XY) => tf * A.sOfPt(p);
    const pin = (P: XY[], q: XY) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > q[1]) !== (P[j][1] > q[1]) && q[0] < (P[j][0] - P[i][0]) * (q[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
    const tipPt = add(nd.O, mul(unit(sub(nd.ic, nd.O)), 1.0)), F = flats.find(f => pin(f.poly, tipPt)); if (!F) continue;
    const gs = Math.max(...F.poly.map(g));
    if ([...core.ombor, ...core.tex, ...(core.stair ? [core.stair] : []), ...core.lifts.map(l => l.q)].some(q => q.length >= 3 && Math.min(...q.map(g)) < gs - 0.05)) continue;
    const cut = (L: XY[][]) => L.map(q => { const take = q.length >= 3 && Math.min(...q.map(g)) < gs - 0.05 ? clipHp(q, p => gs - g(p)) : []; return { take: take.length >= 3 && absA(take) > 0.05 ? take : null, keep: take.length ? clipHp(q, p => g(p) - gs) : q }; });
    const cc = cut(corr), cl = cut(core.lobby), cx = cut(xl), takes = [...cc, ...cl, ...cx].map(x => x.take).filter((q): q is XY[] => !!q);
    if (!takes.length) continue;
    let U: XY[] | null = F.poly; for (const q of takes) { U = U && union2(U, q); }
    if (!U) continue;
    const nc = cc.map(x => x.keep), nl = cl.map(x => x.keep).filter(q => q.length >= 3 && absA(q) > 0.05), nx = cx.map(x => x.keep);
    const mop2 = [...nc, ...nl, ...core.tamb, ...nx].filter(q => q.length >= 3 && absA(q) > 0.05);
    if (flats.some(f => f !== F && Math.max(0, ...mop2.map(c => sharedLen(f.poly, c))) < 0.9)) continue;
    if (Math.max(0, ...mop2.map(c => sharedLen(U as XY[], c))) < 0.9) continue;
    F.poly = U; F.door = doorOf(nd, U, mop2);
    nc.forEach((q, i) => { corr[i] = q; }); nx.forEach((q, i) => { xl[i] = q; }); core = { ...core, lobby: nl };
  }
  let chamHit = 0;   // yadro yoki yoʻlak kesik burchakka tushsa — geometrik yaroqsiz
  if (chamfers(b).length) {
    if ([...corr, ...xl, ...corePartsOf(core)].some(q => q.length >= 3 && absA(q) - absA(cutCham(b, q)) > 0.2)) chamHit = 1;
    for (const f of flats) f.poly = cutCham(b, f.poly);
  }
  for (const f of flats) { f.area = absA(f.poly); f.kind = kindByArea(f.area, b.szk ?? 1); if (f.capK && f.kind !== 'S' && +f.kind[0] > f.capK) f.kind = `${f.capK}x`; }
  circA = circ(); accM = new Map();
  const noacc = flats.filter(f => acc(f) < 0.9).length + chamHit;
  // evakuatsiya: koridor boʻylab yadro eshigigacha
  const dn = core.door[0]; let ds = core.door[1];
  const dist = (door: [string, number]): number => {
    const an = door[0], a_ = armOf(b, an); let s_ = door[1];
    if (a_.e1.kind === 'node' && b.nodes[a_.e1.k].kind === 'mi') s_ = Math.min(s_, a_.L);
    if (a_.e0.kind === 'node' && b.nodes[a_.e0.k].kind === 'mi') s_ = Math.max(s_, 0);
    if (an === dn) return Math.abs(s_ - ds);
    for (const nd of b.nodes) {
      if (!((nd.A.name === an && nd.B.name === dn) || (nd.A.name === dn && nd.B.name === an))) continue;
      const A = nd.A, B = nd.B, si = nd.tsg;
      if (nd.kind === 'mi') s_ = an === A.name ? Math.min(s_, A.L) : Math.max(s_, 0);
      const p1 = armOf(b, an).P(s_, 0), p2 = armOf(b, dn).P(ds, 0);
      const viaX = Math.abs(s_ - (an === A.name ? A.L : 0)) + Math.abs(ds - (dn === A.name ? A.L : 0));
      if (nd.kind === 'mi' && core.kind === 'J' && core.pocket && core.node === nd.k) {
        let qa = A.P(A.rb, si * CE), qb = B.P(B.ra, si * CE); if (an !== A.name) [qa, qb] = [qb, qa];
        return Math.min(viaX, hyp(p1, qa) + hyp(qa, qb) + hyp(p2, qb));
      }
      const Mi = nd.kind === 'sq' ? A.P(A.L - CE, si * CE) : A.P(A.L - nd.c * CE / b.H, si * CE);
      return Math.min(viaX, hyp(p1, Mi) + hyp(p2, Mi));
    }
    return 99;
  };
  let evac = Math.max(0, ...flats.map(f => dist(f.door)));
  const lim0 = (b.tall && !pnUA()) || !window ? 12 : 25;
  // 22.12 (egasi, L7: «yoʻlak bino uchigacha uzaysin»): zina eshigi modul oʻrtasida emas, zina devorining eng uzoq kvartiralarga teng uzoqlikdagi
  // joyida — 34,5 m li seksiyada (12 qavat) yoʻl 12,1 m emas 11,5 m boʻladi va bino uchi kesilmaydi
  if (b.loose && core.doorR && evac > lim0 + 0.05) {
    const [r0, r1] = core.doorR, on = flats.filter(f => f.door[0] === dn).map(f => f.door[1]), mid = on.length ? (Math.min(...on) + Math.max(...on)) / 2 : ds, d0 = ds;
    let bd = d0; for (const x of [Math.min(r1, Math.max(r0, mid)), r0, r1]) { ds = x; const e = Math.max(0, ...flats.map(f => dist(f.door))); if (e < evac - 1e-6) { evac = e; bd = x; } }
    ds = bd; if (bd !== d0) core = { ...core, door: [dn, bd] };
  }
  // 11.12 (egasi, 4 rasm: zina liftlardan uzoqda, oraliq — xoll; koʻk — ombor orolchasi atrofidagi yoʻl): oʻtkir burchak yadrosida
  // (coreQ) yoʻl pona xolli orqali qisqaradi — yoʻlak oʻqi tugunidan aylanib emas. Yoʻlak boʻylab hisob chegaradan oshsa — MOP ichidagi
  // eng qisqa yoʻl (mopPaths, yakuniy tekshiruvdagi bilan bir xil; 08.12 1-bosqich qarori): yoʻlaklar + xoll halqasi + yorugʻ xoll
  // 11.12 20:40: burchak yadrosida (coreQ) masofa doim MOP ichidagi yoʻl boʻyicha va kvartira eshigi devorda (yakuniy tekshiruvdagi kabi) —
  // yoʻlak oʻqi boʻyicha hisob 0,8 m kam chiqib, yakuniy tekshiruvda 12 m dan oshardi (45 × 33 q15)
  // 12.12 kech (tezlik): MOP ichidagi yoʻl qimmat — arzon tekshiruvlardan (maydon, yorugʻlik) oʻtgan rejada hisoblanadi (tryPlan)
  let evacFn: ((all?: boolean) => number) | undefined;
  // 22.12: toʻgʻri burchakli seksiyada — har qanday yadroda (yakuniy tekshiruv bilan bir xil oʻlchov, pastda)
  const rcS = rightCorner(b, P0, P1);
  if (rcS || (core.kind === 'J' && core.var?.startsWith('Q')) || core.var?.startsWith('S')) evacFn = all => {   // 12.12: T chiqigʻi yadrosi — zina chiqiqda, yoʻl xoll orqali
    const walk = [...corr, ...core.lobby, ...core.tamb, ...xl].filter(q => q.length >= 3 && absA(q) > 0.05);
    // zina eshigi — zinaning MOP bilan istalgan umumiy devorida (yakuniy tekshiruvdagi kabi, chetlaridan 0,45 m)
    const src: XY[] = core.var?.startsWith('S') ? [] : [armOf(b, dn).P(ds, 0)], stP = core.stair ?? (rcS ? core.zB?.poly : undefined);
    if (stP) for (const q of walk) for (const [p1, p2] of sharedSegs(stP, q)) { const L = hyp(p1, p2); if (L < 0.9) continue; for (let m = 0.45; m <= L - 0.45 + 1e-6; m += 0.3) src.push([p1[0] + (p2[0] - p1[0]) * m / L, p1[1] + (p2[1] - p1[1]) * m / L]); }
    // 12.12 kech (tezlik): bir xil yadro va yoʻlaklar (faqat qator naqshi farq qiladi) — yoʻl grafi qayta qurilmaydi
    const gk = walk.map(q => q.map(p => `${Math.round(p[0] * 1e3)},${Math.round(p[1] * 1e3)}`).join(';')).join('|') + '#' + src.map(p => `${Math.round(p[0] * 1e3)},${Math.round(p[1] * 1e3)}`).join(';');
    let g = MOPG.get(gk); if (!g) { g = mopPaths(walk, src); if (MOPG.size > 1500) MOPG.clear(); MOPG.set(gk, g); }
    // 11.12 kech (egasi, 16,5 m qanot rasmi ustida «OK»): yoʻlak uchidagi eshik uzoq boʻlsa — kvartira eshigi lift xolliga (xoll bilan
    // umumiy devorda, eshik oʻrtasi chetlaridan ≥ 0,9 m); masofa — shu nuqtadan MOP ichidagi yoʻl
    const halls = core.lobby.filter(q => q.length >= 3 && absA(q) > 0.3);
    const way = (f: Flat): number => {
      const a_ = armOf(b, f.door[0]), cg = f.poly.reduce((t, p) => add(t, mul(p, 1 / f.poly.length)), [0, 0] as XY), vc = dot(sub(cg, a_.o), a_.n);
      const dw = Math.abs(vc) > 1 ? a_.P(f.door[1], Math.sign(vc) * CE) : a_.P(f.door[1], 0), v = g(dw); let best = v ?? dist(f.door);
      if (best > lim0 + 0.05) for (const q of halls) for (const [p1, p2] of sharedSegs(f.poly, q)) {
        const L = hyp(p1, p2); if (L < 0.9 + 0.9 - 1e-6) continue;
        for (let m = 0.9; m <= L - 0.9 + 1e-6; m += 0.3) { const pt: XY = [p1[0] + (p2[0] - p1[0]) * m / L, p1[1] + (p2[1] - p1[1]) * m / L], w = g(pt); if (w != null && w < best - 1e-6) { best = w; f.hallDoor = pt; } }
      }
      // 22.12 (burchak seksiyasi): yakuniy rejada eshik umumiy devorning oʻrtasida (sectionplan doorEdge) — keng burchak kvartirasida bu nuqta zinadan
      // 12 m dan uzoqqa tushardi. Masofa shu nuqtadan oʻlchanadi; uzoq boʻlsa eshik oʻsha devor boʻylab zinaga yaqinroq suriladi (hallDoor)
      if (rcS && !f.through && !f.end && !f.hallDoor) {
        const sg = walk.flatMap(q => sharedSegs(f.poly, q)).map(([p1, p2]) => ({ p1, p2, L: hyp(p1, p2) })).filter(x => x.L >= 1.0).sort((x, y) => y.L - x.L);
        const at = (x: { p1: XY; p2: XY; L: number }, m: number): XY => [x.p1[0] + (x.p2[0] - x.p1[0]) * m / x.L, x.p1[1] + (x.p2[1] - x.p1[1]) * m / x.L];
        const dirs: typeof sg = []; for (const x of sg) if (!dirs.some(y => Math.abs((x.p2[0] - x.p1[0]) * (y.p2[0] - y.p1[0]) + (x.p2[1] - x.p1[1]) * (y.p2[1] - y.p1[1])) > 0.9 * x.L * y.L)) dirs.push(x);
        const far = Math.max(0, ...dirs.map(x => g(at(x, x.L / 2)) ?? 0));
        if (far > 0 && far <= lim0 + 0.05) best = far;
        else if (far > 0) {
          let bp: XY | null = null, bd = Infinity, bw = 0;
          for (const x of sg) for (let m = Math.min(0.6, x.L / 2); m <= x.L - Math.min(0.6, x.L / 2) + 1e-6; m += 0.3) { const pt = at(x, m), w = g(pt); if (w != null && w <= lim0 && Math.abs(m - x.L / 2) < bd) { bd = Math.abs(m - x.L / 2); bp = pt; bw = w; } }
          if (bp) { f.hallDoor = bp; best = bw; } else best = Math.max(best, far);
        }
      }
      // 22.12: eshik oldida kamida 1,2 m boʻsh joy — zina katagi yonidagi ensiz tasmaga (modul 3,0 − zina 2,8 = 0,2 m) eshik tushmasin.
      // Sukut nuqtalaridan (umumiy devor boʻlaklari oʻrtasi) biri shunday joyda boʻlsa — eshik eng uzun ochiq boʻlakning oʻrtasiga
      if (rcS) {
        const sg = walk.flatMap(q => sharedSegs(f.poly, q).map(([p1, p2]) => { const L = hyp(p1, p2), u: XY = [(p2[0] - p1[0]) / L, (p2[1] - p1[1]) / L]; let n: XY = [-u[1], u[0]]; if (!pin(add(add(p1, mul(u, L / 2)), mul(n, 0.06)), q)) n = mul(n, -1); return { p1, u, n, L }; })).filter(x => x.L >= 1.0);
        const open = (pt: XY, n: XY) => [0.25, 0.55, 0.85, 1.15].every(d => { const t = add(pt, mul(n, d)); return walk.some(q => pin(t, q)); });
        // 22.12 (egasi, J5: oʻtma 3x ning eshigi uzun devorining oʻrtasida, dahliz shu yerda): oʻtma ichki reja eshikni ikkala fasaddan ≥ 4,8 m da kutadi —
        // xollning oʻrtasidagi eshik (15 m li qanotda 10,9 m) bilan 3x 90 rejasiz qolardi. Oʻrtaga eng yaqin ochiq nuqta olinadi
        if (spanFlat(b, f)) {
          let bp: XY | null = null, bd = Infinity, bw = 0;
          for (const x of sg) {
            const t = f.poly.map(p => dot(p, x.u)), lo = Math.min(...t), hi = Math.max(...t); if (hi - lo < 2 * H - 0.3) continue;
            for (let m = 0.6; m <= x.L - 0.6 + 1e-6; m += 0.1) { const pt = add(x.p1, mul(x.u, m)), d = Math.abs(dot(pt, x.u) - (lo + hi) / 2); if (d > bd - 0.05 || !open(pt, x.n)) continue; const w = g(pt); if (w != null && w <= lim0 + 0.05) { bd = d; bp = pt; bw = w; } }
          }
          if (bp) { f.hallDoor = bp; return bw; }
        }
        const hd = f.hallDoor, shut = hd ? !sg.some(x => { const w = sub(hd, x.p1); return Math.abs(dot(w, x.n)) < 0.05 && dot(w, x.u) > 0 && dot(w, x.u) < x.L && open(hd, x.n); }) : sg.some(x => x.L >= 1.2 && !open(add(x.p1, mul(x.u, x.L / 2)), x.n));
        if (shut) {
          let bp: XY | null = null, bl = 0, bw = 0;
          for (const x of sg) {
            let m0: number | null = null;
            const end = (m1: number) => { if (m0 === null) return; const l = m1 - m0, pt = add(x.p1, mul(x.u, (m0 + m1) / 2)), w = g(pt); if (w != null && w <= lim0 + 0.05 && l > bl + 1e-6) { bl = l; bp = pt; bw = w; } m0 = null; };
            for (let m = 0.5; m <= x.L - 0.5 + 1e-6; m += 0.1) { if (open(add(x.p1, mul(x.u, m)), x.n)) { m0 ??= m; if (m + 0.1 > x.L - 0.5 + 1e-6) end(m); } else end(m - 0.1); }
          }
          if (bp) { f.hallDoor = bp; best = bw; } else best = Math.max(best, lim0 + 1);
        }
      }
      return best;
    };
    // 22.12 (tezlik): bitta kvartira ham chegaradan oshsa reja rad etiladi — eng uzogʻidan boshlanadi va oʻsha yerda toʻxtaydi
    let far = 0;
    for (const [f] of flats.map(f => [f, dist(f.door)] as const).sort((x, y) => y[1] - x[1])) { far = Math.max(far, way(f)); if (far > lim0 + 0.05 && !all) break; }
    return far;
  };
  // 22.12 (egasi, L7): bino uchidagi keng qator kvartirasida (15 m) yoʻlak devorining oʻrtasi zinadan 12 m dan uzoq boʻlishi mumkin (42 × 12,5 m, 12 qavatda
  // 13,7 m), yakuniy eshik esa shu oʻrtaga qoʻyilardi — eshik oʻsha devorda, oʻrtaga eng yaqin, yoʻl chegarasiga sigʻadigan joyda (hallDoor)
  if (!evacFn && evac <= lim0 + 0.05) for (const f of flats) {
    if (f.end || f.through || f.hallDoor) continue;
    const a = armOf(b, f.door[0]), sg = Math.sign(dot(sub(f.poly.reduce((t, p) => add(t, mul(p, 1 / f.poly.length)), [0, 0] as XY), a.o), a.n)) || 1;
    let w: [number, number] | null = null;
    for (const c of corr) for (const [p1, p2] of sharedSegs(f.poly, c)) { const u = [a.sOfPt(p1), a.sOfPt(p2)], v = dot(sub(p1, a.o), a.n); if (Math.abs(v - sg * CE) < 0.05 && Math.abs(u[1] - u[0]) > (w ? w[1] - w[0] : 1)) w = [Math.min(...u), Math.max(...u)]; }
    const at = (x: number) => Math.hypot(dist([a.name, x]), CW); if (!w || at((w[0] + w[1]) / 2) <= lim0 + 0.05) continue;
    const m0 = (w[0] + w[1]) / 2; let bx: number | null = null;
    for (let x = w[0] + 0.6; x <= w[1] - 0.6 + 1e-6; x += 0.1) if (at(x) <= lim0 && (bx === null || Math.abs(x - m0) < Math.abs(bx - m0))) bx = x;
    if (bx !== null) f.hallDoor = a.P(bx, sg * CE);
  }
  const lim = lim0;
  // 22.12 (egasi, 30.10: «kirish koʻcha va hovli tomondan»): berk tomondagi yadroda 1-qavatning ikkinchi chiqishi — yoʻlakdan shu tomonning berk
  // oraliqdan keyingi birinchi ochiq joyiga
  if (core.kind === 'F' && core.var?.[0] === 'd') {
    const [, [, bs, k0, k1]] = core.occ, a = armOf(b, core.arm), hm = a.st / 2, cm = corrMeta.find(c => c[0] === a.name), xs: number[] = [];
    if (cm) for (let x = cm[1]; x <= cm[2] - hm + 1e-6; x += hm / 3) if ((x + hm <= k0 + 0.05 || x >= k1 - 0.05) && !a.blind.some(([s0, b0, b1]) => s0 === bs && Math.min(x + hm, b1) - Math.max(x, b0) > 0.05)) xs.push(x);
    if (xs.length) { const x = xs.reduce((p, q) => Math.abs(q + hm / 2 - (k0 + k1) / 2) < Math.abs(p + hm / 2 - (k0 + k1) / 2) ? q : p); core = { ...core, entry2: a.box(x, x + hm, bs * CE, bs * H) }; }
  }
  const net = flats.reduce((t, f) => t + f.area!, 0) * NET;
  const bad = flats.filter(f => f.area! * NET < MINA[f.kind!] - 1e-6).length;
  const wall: [boolean, boolean] = [P0, P1].map((P, j) => !(Math.abs(P - (j === 0 ? b.p0 : b.p1)) < 1e-6 || trim[j])) as [boolean, boolean];
  // yoʻlak uzunligi oʻq chizigʻi boʻyicha: qiya kesimda (mi) oʻq tugun nuqtasida tugaydi (oʻtkir burchakda kesim oraligʻi uzun — 09.12)
  const isMi = (e: End) => e.kind === 'node' && b.nodes[e.k].kind === 'mi';
  const corrLen = corrMeta.reduce((t, [an, lo, hi]) => { const a = armOf(b, an); return t + Math.max(0, (isMi(a.e1) ? Math.min(hi, a.L) : hi) - (isMi(a.e0) ? Math.max(lo, 0) : lo)); }, 0);
  return { P0, P1, flats, corr, core, ends, wall, net, evac, lim, window, xlobby: xl, glaze, bad, waste, noacc, corrLen, ...(off ? { off } : {}), ...(evacFn ? { evacFn } : {}) };
}

// ---------------------------------------------------------------- qidiruv
function boundaries(b: Bld): number[] {
  let out: number[] = [];
  for (const a of b.arms) for (const x of a.axes()) { const p = a.p(x); if (b.p0 + 1e-6 < p && p < b.p1 - 1e-6) out.push(Math.round(p * 1e4) / 1e4); }
  // kvadrat tugun ichida chegara yoʻq; qiya tugunda — faqat aniq kesim nuqtasida
  out = out.filter(p => !b.nodes.some(nd => nd.kind === 'sq' && nd.pX - b.H - 1e-6 < p && p < nd.pX + b.H + 1e-6));
  out = out.filter(p => !b.nodes.some(nd => nd.kind === 'mi' && nd.pX - nd.c - 1e-6 <= p && p <= nd.pX + nd.c + 1e-6));
  // egasi 08.12 tun: burchak seksiyasi ikkinchi qanotga 6 m oʻtadi — shu 6 m toʻla chuqurlikdagi bitta kvartira (K), keyin chok.
  // Burchakka 6 m dan yaqin boshqa chegara yoʻq (qisqa qanot faqat K)
  if (b.chok) out = out.filter(p => !b.nodes.some(nd => { const c = nd.kind === 'sq' ? b.H : nd.c; return (nd.pX + c - 1e-6 < p && p < nd.pX + c + KW - 1e-3) || (nd.pX - c - KW + 1e-3 < p && p < nd.pX - c + 1e-6); }));
  for (const p of kBounds(b)) if (b.p0 + 1e-6 < p.P && p.P < b.p1 - 1e-6) out.push(Math.round(p.P * 1e4) / 1e4);
  out.sort((x, y) => x - y); const ded: number[] = [];
  for (const p of out) if (!ded.length || p - ded[ded.length - 1] > 1e-3) ded.push(p);
  return ded;
}
const KW = 5.9;    // QMQ 2.01.03-19, 3.1.1: burchakdan chiqqan qism ≤ 6 m (monolit) — egasi: «6 m qoʻshiladi», toʻla 3x
/** K chegaralari: tugundan keyin (+1, B qanotda) va oldin (−1, A qanotda) 6 m; qanot toʻgʻri qismi 6 m dan uzun boʻlsa */
function kBounds(b: Bld): { P: number; nd: Nd; dir: 1 | -1 }[] {
  const out: { P: number; nd: Nd; dir: 1 | -1 }[] = [];
  for (const nd of b.nodes) {
    const c = nd.kind === 'sq' ? b.H : nd.c;
    if (nd.B.rb - nd.B.ra > KW + 0.5) out.push({ P: nd.pX + c + KW, nd, dir: 1 });
    if (nd.A.rb - nd.A.ra > KW + 0.5) out.push({ P: nd.pX - c - KW, nd, dir: -1 });
  }
  return out;
}
const kAt = (b: Bld, P: number) => kBounds(b).find(k => Math.abs(k.P - P) < 1e-3);
function endOpts(b: Bld, P: number, j: number, armsIn: Arm[], trim = false): string[] {
  const a = j === 0 ? armsIn[0] : armsIn[armsIn.length - 1];
  if (b.nodes.some(nd => nd.kind === 'mi' && Math.abs(nd.pX - P) < 1e-6)) return ['M0', 'M1'];
  // K chegarasi: tugun shu seksiyada boʻlsa — uchi faqat K (toʻla chuqurlikdagi 6 m kvartira)
  const k = kAt(b, P); if (k && ((j === 1 && k.dir === 1) || (j === 0 && k.dir === -1))) return ['K'];
  const isb = Math.abs(P - (j === 0 ? b.p0 : b.p1)) < 1e-6, ek = trim ? 'free' : isb ? (j === 0 ? a.e0 : a.e1).kind : 'wall';
  // 11.12 kech (egasi): qiyshiq bino uchida — butun uch bitta toʻla chuqurlikdagi kvartira (T3, haqiqiy kontur boʻyicha); yoʻlak undan oldin tugaydi
  if (isb && !trim && (b.skew?.[j] || b.endT3?.[j])) return ['T3'];
  if (isb && !trim && b.stemEnds) return ek === 'wall' ? ['N'] : ['W'];
  // 11.12 kech (egasi, 18 m chuqur bino, chok qizil toʻgʻri chiziq, qoʻshni seksiya — koʻzgu nusxa): chuqur binoda devor tomonidagi uchda
  // toʻla chuqurlikdagi kvartira (T3, L2±) boʻlmaydi — oʻrtasi ikkala fasaddan uzoq, qorongʻi; qatorlar chokkacha (N)
  if (b.D >= 17.5 && ek === 'wall') return ['N', 'C'];
  // 22.12 (L7, b.loose): uch kesilishining sababi — yoʻlak uzunligi yoki berk tomon; yoʻlakni bir modulga uzaytiradigan L2± sinalmaydi, kengroq oʻtma T4 bor
  const o = b.loose ? ['T3', 'T4', 'C'] : b.fast ? ['T3', 'L2+', 'C'] : ['T3', 'L2+', 'L2-', 'C']; if (ek === 'free') o.push('W');
  return o;
}
function coreOpts(b: Bld, P0: number, P1: number): Core[] {
  if (b.stub) { const a = b.arms[0], q0 = a.p(b.stub.s0), q1 = a.p(b.stub.s1); if (P1 > q0 + 1e-6 && P0 < q1 - 1e-6) return P0 <= q0 + 1e-6 && P1 >= q1 - 1e-6 ? stubCores(b, P0, P1) : []; }
  const nodesIn = b.nodes.filter(nd => P0 - 1e-6 < nd.pX && nd.pX < P1 + 1e-6);
  const inner = nodesIn.filter(nd => P0 + (nd.kind === 'sq' ? b.H : 0) - 1e-6 < nd.pX && nd.pX < P1 - (nd.kind === 'sq' ? b.H : 0) + 1e-6 && !(Math.abs(nd.pX - P0) < 1e-6 || Math.abs(nd.pX - P1) < 1e-6));
  const edge = nodesIn.filter(nd => nd.kind === 'mi' && (Math.abs(nd.pX - P0) < 1e-6 || Math.abs(nd.pX - P1) < 1e-6));
  const out: Core[] = [];
  if (inner.length > 1) return [];
  if (inner.length && !b.tall) {
    const nd = inner[0];
    // 13.12: kichik oʻtkir L — zina uzaytirilgan qanotning ichki fasadida (qisqa qanotda zina konturdan chiqib ketadi)
    const vrs = b.endT3 && !(b.endT3[0] && b.endT3[1]) ? (b.endT3[0] ? ['A'] as const : ['B'] as const) : ['A', 'B'] as const;
    for (const vr of vrs) {
      for (const pk of [false, true]) out.push(coreJ(b, nd, vr, pk));
      out.push(samePocket(b, nd, coreJ(b, nd, vr, false)));
      for (const mode of [0, 1] as const) for (const pk of mode === 0 ? [true, false] : [false]) { const r = coreR(b, nd, vr, mode, pk); if (r) out.push(r); }
      for (const pk of [false, 'h', 'f', true, 'F'] as const) for (const gv of b.explore ? [false, true] : [false]) for (const op of pk === 'h' || pk === 'f' ? [0, 1, 2, 3] as const : [0] as const) { const q = coreQ(b, nd, vr, pk, gv, op); if (q) out.push(q); } // 'h' / 'f' — yorugʻ xoll liftlar bilan zina orasida; true / 'F' — zina ortida (jarimali zaxira)
    }
    // 09.12 (variantlar sanogʻi): oʻtkir burchakda yadro burchakda emas — qanotdagi F yadro, ikkala qorongʻi pona ombor yoki qoʻshni kvartiraga
    if (b.explore && nd.kind === 'mi' && nd.th < 90 - 1e-6) for (const gv of [false, true]) for (const c of [...armCores(b, P0, P1), ...armZCores(b, P0, P1)]) out.push(withWedges(b, nd, c, gv));
    return out;
  }
  // 11.12: 28 m dan baland — burchak yadrosi faqat zina alohida (coreQ), 90° va oʻtkir burchakda; qanot yadrolari ham variant sifatida
  if (inner.length && b.tall) for (const vr of ['A', 'B'] as const) for (const pk of [false, 'h', 'f', true, 'F'] as const) for (const op of pk === 'h' || pk === 'f' ? [0, 1, 2, 3] as const : [0] as const) for (const cl of [false, true]) { const q = coreQ(b, inner[0], vr, pk, false, op, cl); if (q) out.push(q); }
  for (const nd of edge) {
    if (b.tall) continue;
    const vr = Math.abs(nd.pX - P1) < 1e-6 ? 'A' : 'B', c = coreJ(b, nd, vr, false); c.endnode = nd.k;
    // faqat oʻz qoʻli tomonidagi boʻlaklar (ikkinchi qoʻl dumi — qoʻshni seksiyaning uch kvartirasida)
    const own = vr === 'A' ? nd.A : nd.B, kf = miterKeep(nd, own), cen = (q: XY[]): XY => [q.reduce((t, p) => t + p[0], 0) / q.length, q.reduce((t, p) => t + p[1], 0) / q.length];
    c.lobby = c.lobby.filter(q => kf(cen(q)) > 0); c.occ = c.occ.filter(o => o[0] === own.name);
    out.push(c);
  }
  if (b.cornerOnly) return out;
  return [...out, ...armCores(b, P0, P1)];
}
/** 09.12 (egasi: «zinani C shaklli qilib, orasiga lift joylasak»): qanotda B zina bloki — 3 marshli (C) zina, lift(lar) uning orasida,
 *  zina fasadda (oyna, 168), blok bilan yoʻlak orasida lift oldi (1,6 m). Zina hajmida ≤ 2 lift — faqat ≤ 28 m (185). w — 2 modul (2 lift) / 1,5 (1 lift) */
function coreZ(b: Bld, arm: Arm, k: number, sd: number, w: number, pocket: boolean): Core | null {
  const H = b.H, hm = arm.st / 2; if (b.tall || H - SBD - CE < 1.6 - 1e-6) return null;
  const zB: ZB = { arm: arm.name, s0: k, si: sd, w, poly: arm.box(k, k + w, sd * (H - SBD), sd * H) };
  const lobby = [arm.box(k, k + w, sd * CE, sd * (H - SBD))], glaze: [XY, XY][] = [[arm.P(k, sd * H), arm.P(k + w, sd * H)]];
  let end = k + w;
  if (pocket) { lobby.push(arm.box(k + w, k + w + hm, sd * CE, sd * H)); glaze.push([arm.P(k + w, sd * H), arm.P(k + w + hm, sd * H)]); end += hm; }
  return { kind: 'J', var: `Z${w < 2 * arm.st - 1e-6 ? '1' : ''}${pocket ? 'p' : ''}`, arm: arm.name, stair: null, tamb: [], lifts: [], lobby, ombor: [], tex: [], give: [], glaze, zB,
    occ: [[arm.name, sd, k, end]], door: [arm.name, k + w / 2], window: pocket, facade: end - k, pocket,
    entry: arm.box(k + w / 2 - hm / 2, k + w / 2 + hm / 2, -sd * H, -sd * CE) };
}
/** qanotlardagi C zina yadrolari (variantlar sanogʻi) — barcha oʻqlarda, ikkala tomonda */
function armZCores(b: Bld, P0: number, P1: number): Core[] {
  const out: Core[] = [];
  for (const a of b.arms.filter(a => a.p(a.L) > P0 + 1e-6 && a.p(0) < P1 - 1e-6)) {
    const lo = Math.max(a.ra, a.s_of(P0)), hi = Math.min(a.rb, a.s_of(P1));
    for (const w of b.kgs.length === 1 ? [1.5 * a.st, 2 * a.st] : [2 * a.st]) for (const x of [...a.axes(), lo, hi - w].filter((x, i, arr) => arr.findIndex(y => Math.abs(y - x) < 0.05) === i))
      for (const sd of [1, -1]) for (const pk of [false, true]) {
        if (x < lo - 0.05 || x + w + (pk ? a.st / 2 : 0) > hi + 0.05 || isBlind(a, sd, x, x + w)) continue;
        const c = coreZ(b, a, x, sd, w, pk); if (c) out.push(c);
      }
  }
  return out;
}
/** F yadroli burchak seksiyasi (variantlar sanogʻi): oʻtkir burchakning ikkala ichki ponasi — ombor yoki qoʻshni kvartiraga */
function withWedges(b: Bld, nd: Nd, c: Core, give: boolean): Core {
  const si = nd.tsg, A = nd.A, B = nd.B, H = b.H, cc = nd.c;
  const wA = armClip(b, A, A.box(A.rb, A.L + 2 * cc + 1, si * CE, si * H)), wB = armClip(b, B, B.box(-2 * cc - 1, B.ra, si * CE, si * H));
  const ws = [wA, wB].filter(q => q.length >= 3 && absA(q) > 0.3);
  if (give) return { ...c, var: `${c.var ?? ''}wg` };     // ponalar band qilinmaydi — ichki qator kvartiralari ponagacha choʻziladi
  return { ...c, var: `${c.var ?? ''}wo`, ombor: [...c.ombor, ...ws], occ: [...c.occ, [A.name, si, A.rb, A.L + 2 * cc + 1], [B.name, si, -2 * cc - 1, B.ra]] };
}
/** qanotlardagi F / F1 yadrolari (oʻqlarda; seksiya boshida — C) */
function armCores(b: Bld, P0: number, P1: number): Core[] {
  const armsIn = b.arms.filter(a => a.p(a.L) > P0 + 1e-6 && a.p(0) < P1 - 1e-6), out: Core[] = [];
  for (const a of armsIn) {
    const lo = Math.max(a.ra, a.s_of(P0)), hi = Math.min(a.rb, a.s_of(P1));
    if (b.loose && a.blind.length) {
      const need = darkZones(a, lo, hi).filter(z => darkNeed(z, a.st) > 0.3).length; if (need > 1) return [];      // bitta yadro ikki berk joyni yopmaydi
      out.push(...darkCores(b, a, lo, hi)); if (need) continue;
    }
    // yadro oʻqlarda; seksiya boshi oʻq boʻlmasa (K chegarasi) — boshida ham (C: chokka taqaladi)
    let xs = a.axes().slice(0, -1); if (!xs.some(x => Math.abs(x - lo) < 0.05) && lo > a.ra - 0.05) xs.push(lo);
    // tezlik (09.12): oʻrtaga eng yaqin 3 ta oʻq + seksiya boshi (C) — chetdagi yadro evakuatsiya va baho boʻyicha baribir yutqazadi
    if (xs.length > 4) { const mid = (lo + hi) / 2 - a.st; xs = [...xs.filter(x => Math.abs(x - lo) < 0.05), ...xs.filter(x => Math.abs(x - lo) >= 0.05).sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid)).slice(0, b.fast ? 1 : 3)]; }
    for (const x of xs) for (const sd of [1, -1]) {
      if (!(x >= lo - 0.05 && x + 1.5 * a.st <= hi + 0.05)) continue;
      // berk fasad (qoʻshni bino): zina va lift xolli oynasi ochiq fasadda boʻlsin (zina L1 — derazali, 168-band)
      if (isBlind(a, sd, x, x + 2 * a.st) || isBlind(a, -sd, x, x + 1.5 * a.st)) continue;
      out.push(coreF(b, a, x, sd));
      // 230-band: liftlar zina yonida (kvartira devoriga tegmaydi)
      if (x + 2.5 * a.st <= hi + 0.05 && !isBlind(a, sd, x, x + 2.5 * a.st)) out.push(coreF1(b, a, x, sd));
      // 12.12 17:38 (egasi): > 9 qavat — 4 liftli (2 + 2) variantlar ham (koʻp kvartirali seksiyada bahoda afzal)
      if (b.lifts4) {
        const c4 = coreF(b, a, x, sd, true), w4 = c4.occ[1][3] - c4.occ[1][2];
        if (x + w4 <= hi + 0.05 && !isBlind(a, -sd, x, x + w4)) out.push(c4);
        const c41 = coreF1(b, a, x, sd, true), w41 = c41.occ[0][3] - c41.occ[0][2];
        if (x + w41 <= hi + 0.05 && !isBlind(a, sd, x, x + w41)) out.push(c41);
      }
    }
  }
  return out;
}
/** 12.12 kech: loyiha miksi berilganda undan chetlanish ogʻirligi (sukut 10 — doimiy TARGET bilan) */
let MIXW = 35;
export const setMixW = (w: number) => { MIXW = w; };
/** 22.12 (egasi, J5 / K4 varaqlari: 12 qavatli burchakda zina liftlar yonida, oraliqsiz). ShNQ 2.08.01-24, 197-band: balandligi 50 m gacha, qavatda kvartiralar
 *  500 m² gacha, liftlardan biri yongʻin lifti boʻlsa — N2 / N3 (bosimli) zina, chiqish lift xolidan. 198-band N1 ning ochiq oʻtish joyini ichki burchakda
 *  taqiqlaydi, burchak seksiyasida u aynan shu joyga tushadi. true — J5 sxemasi, false — 11.12 qoidasi (oraliqda toʻla modulli yorugʻ xoll). Egasi tanlaydi */
let CORNER_N2 = true;
export const setCornerN2 = (v: boolean) => { CORNER_N2 = v; };
export const cornerN2 = () => CORNER_N2;
const TARGET: Record<string, number> = { S: 0.10, '1x': 0.30, '2x': 0.35, '3x': 0.25 };
const OFFG = 4;
function scoreSec(b: Bld, pl: SecPl): number {
  const ks = pl.flats.map(f => f.kind!), n = Math.max(1, ks.length);
  let dev = 0;
  if (b.target) { const g = [ks.filter(x => x === 'S' || x === '1x').length, ks.filter(x => x === '2x').length, ks.filter(x => x === '3x' || x === '4x').length]; for (let k = 0; k < 3; k++) dev += Math.abs(g[k] / n - b.target[k]); }
  else for (const k in TARGET) dev += Math.abs(ks.filter(x => x === k || (k === '3x' && x === '4x')).length / n - TARGET[k]);
  const w = pl.ends.filter(e => e === 'W').length, n4 = pl.flats.filter(f => f.kind === '4x' && !f.grown).length;
  let small = Math.max(0, 0.55 * b.amax - pl.net) / 20;
  small += 2.5 * pl.ends.filter((e, j) => e.startsWith('L2') && pl.wall[j]).length;
  // egasi: burchakda bitta yadro — tugun yadrosi afzal
  if ((pl.core.kind === 'J' && pl.core.var === 'A') || (pl.core.kind === 'J' && pl.core.endnode === undefined)) small -= 6;
  // 230-band: F tasmasida lift shaxtasi qoʻshni kvartira devoriga tegadi — zina yonidagi liftlar (F1) afzal
  const l230 = pl.core.kind === 'F' && pl.core.var !== '1' && !b.liftBuf ? 3 : 0;
  // 11.12 (egasi chizib tashlagan): zina ortidagi choʻntak (QAp, QAPz) — faqat liftlar tomonidagisi meʼyordan oʻtmasa
  // 11.12 kech (egasi, 12 qavatli L burchagi ustida: zina bir modul chetga, liftlar joyida, oraliq — yorugʻ xoll): choʻntaksiz Q ham faqat zaxira
  // 22.12: burchakda N2 zina tanlansa — oraliqsiz sxema (J5) jarimasiz
  const n2 = b.n2 && CORNER_N2 && !b.cornerOff && rightCorner(b, pl.P0, pl.P1) && /^Q[AB]c?$/.test(pl.core.var ?? '');
  const farP = !n2 && pl.core.kind === 'J' && /^Q[AB](p|Pz|g|c$|$)/.test(pl.core.var ?? '') ? 40 : 0;
  // 11.12 kech (egasi): 28 m dan baland binoda zina va liftlar orasidagi havo zonasi — toʻla modul; yarim modul ('h') — zaxira
  const hP = b.tall && pl.core.kind === 'J' && /^Q[AB]h/.test(pl.core.var ?? '') ? 3 : 0;
  // 11.12 20:56 (egasi): choʻntakli yadroda ombor boʻlsin (lift qarshisida yoki orolcha) — omborsiz variant faqat evakuatsiya buzilsa
  const noOmb = pl.core.kind === 'J' && /^Q[AB][hP]/.test(pl.core.var ?? '') && !pl.core.ombor.length ? 1 : 0;
  // 11.12 21:52 (egasi, 1-rasm; 230-band): burchak yadrosida lift shaxtasi kvartira devoriga tegsa — jarima (ustun varianti afzal)
  const lfl = pl.core.kind === 'J' && pl.core.var?.startsWith('Q') && pl.core.lifts.some(l => pl.flats.some(f => sharedLen(f.poly, l.q, 0.3) > 0.3)) ? 3 : 0;
  // 12.12 17:38 (egasi): > 9 qavatli binoda qavatida ≥ 8 kvartirali seksiya — 4 lift; kichik seksiyada 4 lift — isrof
  const l4 = !b.lifts4 ? 0 : pl.flats.length >= 8 ? (pl.core.lifts.length < 4 ? 40 : 0) : (pl.core.lifts.length >= 4 ? 15 : 0);
  const tPref = pl.core.var?.startsWith('ST') ? -30 : 0;   // 13.12 (egasi): T tutashuvida liftlar xoll oʻrtasida — afzal sxema
  // 13.12 (egasi, T 60: «chekadagi esa 3x»): T tutashuvi seksiyasining bino uchida — bitta toʻla chuqurlikdagi kvartira (T3) afzal
  const tEnd = b.stub ? -12 * pl.ends.filter((e, j) => e === 'T3' && !pl.wall[j]).length : 0;
  const cr = b.cornerOff ? 0 : cornerScore(b, pl);
  const offg = pl.off ? OFFG : 0;   // 22.12: devori modul oʻqidan surilgan variant — faqat aniq foyda boʻlsa (30 × 14 m: 1,35 m li oraliq chiqardi)
  return cr + offg + tPref + tEnd + l4 + dev * (b.target ? (cr ? Math.min(CRMIX, b.mixW ?? MIXW) : b.mixW ?? MIXW) : 10) + small + n4 * 4 + w * 6 + pl.waste * (pnUA() ? 1 / 6 : 0.6) + pl.bad * 25 + pl.core.facade * 0.3 + (pl.evac / pl.lim) * 2 + l230 + farP + hP + noOmb + lfl;
}
/** seksiya ichidagi toʻgʻri (80–100°) burchak tuguni */
const rightCorner = (b: Bld, P0: number, P1: number) => b.nodes.some(nd => Math.abs(nd.th - 90) <= 10 && P0 + 1e-6 < nd.pX && nd.pX < P1 - 1e-6);
/** 22.12 (egasi, J5 / K4 / K6 varaqlari): burchak seksiyasining bahosi. Chok yoki qoʻshni bino tomonidagi uchda fasaddan fasadgacha oʻtma
 *  kvartira (T3 / K) afzal; bir xonalisi 50 m² dan, ikki xonalisi 75 m² dan (3x ning eng kichigi), boshqasi 105 m² dan oshsa — jarima; kvartiralar maydoni koʻp boʻlgani yaxshi. Qavatda 4–6 kvartira boʻlgani uchun
 *  miksga intilish kamroq (CRMIX): u butun kvartal boʻyicha tekislanadi */
const CRMIX = 15;
function cornerScore(b: Bld, pl: SecPl): number {
  if (!rightCorner(b, pl.P0, pl.P1)) return 0;
  const a0 = b.arms[0], an = b.arms[b.arms.length - 1];
  const seam = (j: number) => pl.wall[j] || (Math.abs((j ? pl.P1 - b.p1 : pl.P0 - b.p0)) < 1e-6 && (j ? an.e1 : a0.e0).kind === 'wall');
  const thr = pl.ends.filter((e, j) => (e === 'T3' || e === 'K') && seam(j)).length;
  const over = pl.flats.reduce((t, f) => t + (f.kind === '1x' || f.kind === 'S' ? Math.max(0, f.area! - 50) * 0.6 : f.kind === '2x' ? Math.max(0, f.area! - 75) * 0.6 : 0), 0);
  // egasi, K12 («3x 139 ikkiga boʻlinsin»): oʻtma kvartiradan boshqasi 105 m² dan katta boʻlsa — jarima
  const big = pl.flats.reduce((t, f) => t + (spanFlat(b, f) ? 0 : Math.max(0, f.area! - 105) * 0.3), 0);
  // egasining eski qoidasi — qoldiq yoʻq: hech bir kvartiraga qoʻshilmagan boʻlak (30 × 18 q12,5: 5,45 × 5,45 m) uchun jarima yirik kvartiranikidan katta
  return -5 * thr + over + big + pl.waste * 0.6 + (400 - pl.net) / 6;
}
/** 11.12 kech (egasi, qiyshiq uch 30° rasmi: butun uch — bitta, toʻla chuqurlikdagi «3x»): haqiqiy konturda bino uchi devori oʻqqa
 *  tik emasmi (> 5°). Zanjir uchni toʻgʻri burchakli deb oladi — tepada uchburchak konturdan tashqarida, pastda kvartira konturdan chiqardi */
function skewAt(b: Bld, j: 0 | 1): boolean {
  const a = j === 0 ? b.arms[0] : b.arms[b.arms.length - 1], R = b.ring;
  if (!R || (j === 0 ? a.e0 : a.e1).kind !== 'free') return false;
  const e = a.P(j === 0 ? 0 : a.L, 0);
  for (let i = 0; i < R.length; i++) {
    const p = R[i], q = R[(i + 1) % R.length], dq = sub(q, p), L = len(dq); if (L < 1e-6) continue;
    const t = Math.max(0, Math.min(L, dot(sub(e, p), dq) / L)); if (hyp(add(p, mul(dq, t / L)), e) > 0.1) continue;
    return Math.abs(dot(mul(dq, 1 / L), a.u)) > Math.sin(5 * Math.PI / 180);
  }
  return false;
}
/** 22.12 (Yangi Toshkent, b_5fa0: 42 × 15 m, burchagi 4 × 5 m kesik): zanjir konturi asl maydondan 2 % gacha farq qilishi mumkin, shuning uchun uch
 *  kvartirasi kesik burchakdan tashqariga chiqardi. Kesik qirra — ikki uchi ham oʻqning bir tomonida, oʻqqa na parallel, na tik */
function chamfers(b: Bld): [XY, XY, number][] {
  if (b.cham) return b.cham;
  const R = b.ring ?? [], out: [XY, XY, number][] = [];
  for (let i = 0; i < R.length; i++) {
    const p = R[i], q = R[(i + 1) % R.length], d = sub(q, p), L = len(d); if (L < 0.7) continue;
    const u = mul(d, 1 / L), m = mul(add(p, q), 0.5);
    if (b.arms.some(a => Math.abs(dot(u, a.u)) > 0.985 || Math.abs(dot(u, a.n)) > 0.985)) continue;
    const a = b.arms.find(a => { const s = a.sOfPt(m), v = (x: XY) => dot(sub(x, a.o), a.n); return s > (a.e0.kind === 'free' ? -0.3 : -a.H) && s < a.L + (a.e1.kind === 'free' ? 0.3 : a.H) && Math.abs(v(m)) < a.H && v(p) * v(q) > 0; });
    if (a) out.push([p, [-u[1], u[0]], Math.abs(dot(d, a.u) * dot(d, a.n)) / 2]);
  }
  return (b.cham = out);
}
/** kontur kesik burchakdan chiqqan qism kesiladi (faqat shu burchakdagi boʻlak: yoʻqotilgan maydon kesik uchburchakdan katta emas) */
function cutCham(b: Bld, P: XY[]): XY[] {
  for (const [p, n, T] of chamfers(b)) { if (P.length < 3) break; const c = clipHp(P, x => dot(sub(x, p), n)), l = absA(P) - (c.length >= 3 ? absA(c) : 0); if (l > 0.05 && l < T + 0.3) P = cleanR(c); }
  return P;
}
/** qiyshiq uchdagi kvartira: haqiqiy konturning s2 dan narigi qismi (qanot eni boʻyicha) */
function skewRegion(b: Bld, a: Arm, s2: number, d: number): XY[] {
  const v = (p: XY) => dot(sub(p, a.o), a.n);
  let R = clipHp(b.ring!, p => d * (s2 - a.sOfPt(p)));
  R = clipHp(R, p => b.H + 0.3 - v(p)); R = clipHp(R, p => v(p) + b.H + 0.3);
  return R.length >= 3 ? cleanR(R) : [];
}
/** kvartiraning ochiq (berk boʻlmagan) fasadi uzunligi */
function frontOf(b: Bld, q: XY[]): number {
  let f = Math.max(sharedLen(q, b.outline, 0.05), b.ring ? sharedLen(q, b.ring, 0.05) : 0);
  // 12.12: [p, r, p] — ikki qirra (p→r, r→p): umumiy uzunlik ikki marta sanalardi — yarmi
  for (const a of b.arms) for (const [sd, s0, s1] of a.blind) { const p = a.P(s0, sd * b.H), r = a.P(s1, sd * b.H); f -= sharedLen(q, [p, r, p], 0.05) / 2; }
  return f;
}
/** 22.12 (egasi: «derazasiz joy kvartira emas»): orqasi berk joyda faqat bir tomondan yoritilgan kvartiraning deraza fasadidan DARK_D dan uzoq qismi, m²
 *  (sectionplan darkInfo ning arzon bahosi; yonida ochiq derazasi boʻlsa, undan 6 m gacha yorugʻ) */
const DARK_D = 7.5, DARK_MIN = 10;
function darkDeep(b: Bld, q: XY[]): number {
  let t = 0;
  for (const a of b.arms) for (const [sd, s0, s1] of a.blind) {
    if (2 * a.H <= DARK_D) continue;
    const v = (p: XY) => sd * ((p[0] - a.o[0]) * a.n[0] + (p[1] - a.o[1]) * a.n[1]); if (b.stub && Math.max(...q.map(v)) > a.H + 0.3) continue;      // T chiqigʻidagi kvartira chiqiqdan yoritiladi
    const top = clipHp(q, p => v(p) - a.H + 1); if (top.length < 3 || absA(top) < 0.5) continue;
    const ss = top.map(p => a.sOfPt(p)), lo = Math.min(...ss) < s0 - 1.2 ? s0 + 6 : s0, hi = Math.max(...ss) > s1 + 1.2 ? s1 - 6 : s1; if (hi - lo < 0.5) continue;
    const d = clipHp(clipHp(clipHp(q, p => v(p) + a.H - DARK_D), p => a.sOfPt(p) - lo), p => hi - a.sOfPt(p)); if (d.length >= 3) t += absA(d);
  }
  return t;
}
function cornerParts(b: Bld, P0: number, P1: number, nd: Nd): [number, number] { const c = nd.kind === 'sq' ? b.H : nd.c; return [nd.pX - c - P0, P1 - (nd.pX + c)]; }
function overlapAny(b: Bld, pl: SecPl): boolean {
  for (const P of corePartsOf(pl.core)) for (const f of pl.flats) if (polyOverlap(P, f.poly)) return true;
  for (const f of pl.flats) {
    if (!f.end) continue;
    for (const [an, sd, a0, a1] of pl.core.occ) { const arm = armOf(b, an), [v0, v1] = vband(b, sd), q = armClip(b, arm, arm.box(a0 + 0.05, a1 - 0.05, v0, v1)); if (q.length >= 3 && polyOverlap(q, f.poly)) return true; }
  }
  return false;
}
/** 22.12 (tezlik, natija oʻzgarmaydi): yadro oʻrni uch kvartirasi ustiga tushadimi — overlapAny shuni reja qurilgandan keyin rad etardi (nomzodlarning
 *  yarmidan koʻpi). Faqat qanotning toʻgʻri qismida va qiyshiq boʻlmagan uchda; chegara — overlapAny dagi 0,5 m² (chuqurlik ≥ 4,9 m) */
function endHit(core: Core, a: Arm, se: number, d: number, et: string): boolean {
  const n = et === 'T3' ? 2 : et === 'T4' ? 2.5 : et === 'L2+' || et === 'L2-' ? 1 : 0; if (!n) return false;
  const hit = (s0: number, s1: number, side = 0) => { const lo = Math.max(a.ra, Math.min(s0, s1)), hi = Math.min(a.rb, Math.max(s0, s1)); return core.occ.some(o => o[0] === a.name && (!side || o[1] === side) && Math.min(o[3] - 0.05, hi) - Math.max(o[2] + 0.05, lo) > 0.12); };
  return hit(se, se + d * n * a.st) || (n === 1 && hit(se + d * a.st, se + d * 2 * a.st, et === 'L2+' ? 1 : -1));
}
type Best = [number, SecPl] | null;
/** 22.12 (tezlik): bitta shaklning rad etilgan seksiya rejalari. Kalit — seksiya oʻrni, yadro (aynan) va uchlar; qiymat: 1 — har doim rad, 2 — faqat chuqur
 *  kvartira (darkDeep) sababli, deepOk da qayta koʻriladi */
export interface Rejects { cores: Map<string, number>; m: Map<string, 1 | 2> }
export const newRejects = (): Rejects => ({ cores: new Map(), m: new Map() });
/** 12.12 kech (tezlik, 160 m binoda 6 s): toʻgʻri, erkin uchli binoda berk fasadga tegmagan seksiya rejasi uning joyiga bogʻliq emas — uzunligi,
 *  uchlari (bino uchi / chok), ichidagi modul oʻqlari bir xil boʻlsa, avval topilgani surib olinadi */
function transKey(b: Bld, P0: number, P1: number, t0: boolean, t1: boolean): string | null {
  if (b.arms.length !== 1 || b.nodes.length || b.stub || b.explore || b.skew?.some(Boolean) || chamfers(b).length) return null;
  const a = b.arms[0], s0 = a.s_of(P0), s1 = a.s_of(P1);
  if (a.blind.some(([, b0, b1]) => b0 < s1 + 0.05 && b1 > s0 - 0.05)) return null;   // 22.12: berk oraliq faqat ustidagi seksiyaga taʼsir qiladi, qolganlari suriladi
  const rel = a.axes().filter(x => x > s0 - 0.05 && x < s1 + 0.05).map(x => (x - s0).toFixed(3)).join(',');
  b.tmemo ??= new Map();
  return `${(P1 - P0).toFixed(4)}|${Math.abs(P0 - b.p0) < 1e-6 ? 1 : 0}${Math.abs(P1 - b.p1) < 1e-6 ? 1 : 0}|${t0 ? 1 : 0}${t1 ? 1 : 0}|${b.fast ? 1 : 0}|${rel}`;
}
function shiftSec(b: Bld, pl: SecPl, dP: number): SecPl {
  if (Math.abs(dP) < 1e-9) return pl;
  const a = b.arms[0], ds = a.s_of(pl.P0 + dP) - a.s_of(pl.P0), v = mul(a.u, ds);
  const T = (p: XY): XY => add(p, v), TP = (q: XY[]): XY[] => q.map(T), TS = (x: number) => x + ds;
  const c = pl.core;
  const core: Core = { ...c, stair: c.stair ? TP(c.stair) : null, tamb: c.tamb.map(TP), lifts: c.lifts.map(l => ({ ...l, q: TP(l.q), door: [T(l.door[0]), T(l.door[1])] as [XY, XY] })),
    lobby: c.lobby.map(TP), hall: c.hall?.map(TP), ombor: c.ombor.map(TP), tex: c.tex.map(TP), give: c.give.map(TP), glaze: c.glaze.map(([p, q]) => [T(p), T(q)] as [XY, XY]),
    zB: c.zB ? { ...c.zB, poly: TP(c.zB.poly), s0: TS(c.zB.s0) } : null, occ: c.occ.map(([n, sd, x0, x1]) => [n, sd, TS(x0), TS(x1)] as Occ),
    door: [c.door[0], TS(c.door[1])], ...(c.entry ? { entry: TP(c.entry) } : {}) };
  return { ...pl, P0: pl.P0 + dP, P1: pl.P1 + dP, flats: pl.flats.map(f => ({ ...f, poly: TP(f.poly), door: [f.door[0], TS(f.door[1])] as [string, number], ...(f.hallDoor ? { hallDoor: T(f.hallDoor) } : {}) })),
    corr: pl.corr.map(TP), core, xlobby: pl.xlobby.map(TP), glaze: pl.glaze.map(([p, q]) => [T(p), T(q)] as [XY, XY]) };
}
function bestSection(b: Bld, P0: number, P1: number, memo: Map<string, Best>, t0 = false, t1 = false): Best {
  const tk = transKey(b, P0, P1, t0, t1);
  if (tk) { const h = b.tmemo!.get(tk); if (h !== undefined) return h && [h[0], shiftSec(b, h[1], P0 - h[1].P0)]; }
  const r = bestSection0(b, P0, P1, memo, t0, t1);
  if (tk) b.tmemo!.set(tk, r);
  return r;
}
/** 22.12 (tezlik, 120 × 16 m, orqasi ikki chetda berk: 75 s): berk oraliqning yon kvartiralar ololmaydigan qismi (darkNeed) katta boʻlsa, unga lift va xoll
 *  kerak (coreFd) — bu faqat ikkinchi oʻtishda (b.loose) bor. Birinchi oʻtishda bunday seksiya sinalmaydi. Chegaralar oʻlchangan (120 bino, orqasi berk
 *  8–18 m): chok berk oraliqni kesmasa 0,3 m dan (3 100 seksiyaning birortasida reja chiqmagan), kessa 1,6 moduldan (4 900 seksiya) yuqorisi */
function needsDarkCore(b: Bld, P0: number, P1: number, armsIn: Arm[]): boolean {
  if (b.loose || pnUA() || b.explore || b.stub || armsIn.length !== 1 || !armsIn[0].blind.length || b.nodes.some(n => P0 + 1e-6 < n.pX && n.pX < P1 - 1e-6)) return false;
  const a = armsIn[0]; return darkZones(a, Math.max(a.ra, a.s_of(P0)), Math.min(a.rb, a.s_of(P1))).some(z => darkNeed(z, a.st) > (z[3] === 'wall' || z[4] === 'wall' ? 1.6 * a.st : 0.3));
}
/** Birinchi oʻtish binoni oxirigacha yopa oladimi: seksiya chegaralari boʻyicha faqat arzon belgilar (uzunlik, eng kichik maydon, berk oraliq) bilan */
function coverable(b: Bld): boolean {
  if (b.arms.length !== 1 || !b.arms[0].blind.length) return true;
  const bs = [b.p0, ...boundaries(b), b.p1], ok = bs.map((_, i) => i === 0), whole = bs.length - 1;
  for (let j = 1; j < bs.length; j++) for (let i = 0; i < j && !ok[j]; i++) {
    const L = bs[j] - bs[i]; if (!ok[i] || L < 3 * STEP0 - 1e-6 || (b.chok && b.maxLen && L > b.maxLen + 1e-6) || (!(i === 0 && j === whole) && L * b.D < SECMIN - 1e-6)) continue;
    if (!needsDarkCore(b, bs[i], bs[j], b.arms)) ok[j] = true;
  }
  return ok[whole];
}
/** Seksiya uzunligi boʻyicha arzon belgilar: kvartiralar maydoni, eng kichik qavat maydoni, seysmik boʻlma uzunligi */
function lenFits(b: Bld, P0: number, P1: number): boolean {
  const whole = Math.abs(P0 - b.p0) < 1e-6 && Math.abs(P1 - b.p1) < 1e-6, amax = b.tall ? (pnUA() ? 499.9 : 500) : b.amax;
  // tezlik: kvartiralar maydoni ≈ oʻq uzunligi × (en − yoʻlak) × 0,85; yadro ≈ 25–45 m²
  const netEst = (P1 - P0) * (b.D - CW) * NET;
  // egasi 09.12: eng kichik seksiya — seksiyaning qavat maydoni (yoʻlak, zina, lift bilan) ≥ 275 m²; zanjirda = oʻq uzunligi × en
  const gross = (P1 - P0) * b.D;
  // 11.12: oldindan baho — yadro va xoll ≈ 25 m² (18 m chuqur binoda haqiqiy MOP kattaroq: 45 × 18 da baho 585 > 550, haqiqiysi ≈ 540) — 40 m²
  // 11.12 kech (egasi, 8-rasm: 45 × 18 — bitta seksiya): 18 m chuqur binoda yadro + tambur + xoll ≈ 2 modul × qator chuqurligi — baho shunga
  const coreEst = b.D >= 17.5 ? Math.max(40, 2 * STEP0 * (b.D - CW)) : 40;
  if (netEst - coreEst * NET > amax + 1e-6 || (!whole && gross < SECMIN - 1e-6)) return false;
  // chokli rejimda seksiya = seysmik boʻlma: uzunligi 3.1-jadvaldan oshmaydi (oʻq chizigʻi boʻyicha — xavfsiz tomon)
  return !(b.chok && b.maxLen && P1 - P0 > b.maxLen + 1e-6);
}
function bestSection0(b: Bld, P0: number, P1: number, memo: Map<string, Best>, t0 = false, t1 = false): Best {
  const key = `${P0.toFixed(6)}|${P1.toFixed(6)}|${t0}|${t1}|${b.fast ? 1 : 0}`, hit = memo.get(key); if (hit !== undefined) return hit;
  if (b.chok) for (const nd of b.nodes) if (P0 + 1e-6 < nd.pX && nd.pX < P1 - 1e-6 && Math.min(...cornerParts(b, P0, P1, nd)) > PROJ + PROJ_T) { memo.set(key, null); return null; }
  const armsIn = b.arms.filter(a => a.p(a.L) > P0 + 1e-6 && a.p(0) < P1 - 1e-6);
  const whole = Math.abs(P0 - b.p0) < 1e-6 && Math.abs(P1 - b.p1) < 1e-6, amax = b.tall ? (pnUA() ? 499.9 : 500) : b.amax;
  if (!lenFits(b, P0, P1)) { memo.set(key, null); return null; }
  const gross = (P1 - P0) * b.D;
  // qiyshiq uchli qanot: boʻlma uzunligi — eng uzun fasad boʻyicha (oʻq chizigʻidan uzun boʻlishi mumkin) — bitta qanotli seksiyada aniq oʻlcham
  if (b.chok && b.maxLen && armsIn.length === 1 && P1 - P0 > b.maxLen - 8) {
    const a = armsIn[0], s0 = a.s_of(P0), s1 = a.s_of(P1);
    const R0 = b.ring ?? b.outline, R1 = P0 > b.p0 + 1e-6 ? clipHp(R0, p => a.sOfPt(p) - s0) : R0, q = P1 < b.p1 - 1e-6 ? clipHp(R1, p => s1 - a.sOfPt(p)) : R1;
    if (q.length >= 3 && faceLen(q) > b.maxLen + 1e-6) { memo.set(key, null); return null; }
  }
  if (needsDarkCore(b, P0, P1, armsIn)) { memo.set(key, null); return null; }
  const wwList: [Core, string, string][] = [];
  const rc = rightCorner(b, P0, P1), someBlind = b.arms.some(a => a.blind.length > 0);
  type Draft = { pl: SecPl; core: Core; bad: string[]; id: string };
  const rej = b.explore ? undefined : b.rej, at = rej && JSON.stringify([b.arms.map(a => [a.o, a.u, a.L, a.st, a.blind]), b.skew ?? 0, b.loose ?? 0, b.clearLift ? 1 : 0, P0, P1, t0, t1]);
  const secId = rej && (rej.cores.get(at!) ?? (rej.cores.set(at!, rej.cores.size), rej.cores.size - 1)), coreId = new Map<Core, number>();
  /** arzon tekshiruvlar: geometriya, kvartiralar soni, maydon, yorugʻlik (evakuatsiya yoʻli — finish da) */
  const draft = (core: Core, e0: string, e1: string, it0: number): Draft | null => {
    if (!rej) return draft0(core, e0, e1, it0) || null;
    let c = coreId.get(core); if (c === undefined) { const s = JSON.stringify(core); c = rej.cores.get(s) ?? rej.cores.size; rej.cores.set(s, c); coreId.set(core, c); }
    const k = `${secId}|${c}|${e0}|${e1}|${it0}`, was = rej.m.get(k); if (was === 1 || (was && !b.deepOk)) return null;
    const d = draft0(core, e0, e1, it0); if (!d) rej.m.set(k, d === 0 ? 2 : 1);
    return d || null;
  };
  /** 0 — faqat chuqur kvartira (darkDeep) sababli rad etilgan */
  const draft0 = (core: Core, e0: string, e1: string, it0: number): Draft | null | 0 => {
    let pl: SecPl; try { pl = sectionPlan(b, P0, P1, core, [e0, e1], it0, [t0, t1]); } catch { return null; }
    // qorongʻi kvartira yoʻq: maydon / fasad ≤ 10,5 m (sectionplan MAX_DEPTH). Rad etiladigan rejada (variantlar sanogʻidan tashqari) birinchi arzon sababda toʻxtaladi
    const sink = !!b.explore?.sink, few = pl.flats.length < 4, big = pl.net > amax + 1e-6; if (pl.noacc || (!sink && (few || big))) return null;
    const dim = pl.flats.some(f => f.area! / Math.max(0.1, frontOf(b, f.poly)) > 10.55); if (dim && !sink) return null;
    if (overlapAny(b, pl)) return null;          // geometrik yaroqsiz
    if (b.clearLift && (core.zB ? zbLifts(b, core.zB) : core.lifts).some(l => pl.flats.some(f => sharedLen(f.poly, l.q, 0.16) > 0.5))) return null;
    // 22.12: burchak seksiyasida hech bir qismga kirmagan joy (30 × 18 q12,5: ichki burchakdagi 5,45 × 5,45 m) — qoldiq kabi jarima; maydon = oʻq uzunligi × en
    if (rc && !b.stub && !b.skew?.some(Boolean)) { const gap = gross - [...pl.flats.map(f => f.poly), ...pl.corr, ...pl.xlobby, ...corePartsOf(core)].reduce((t, q) => t + (q.length >= 3 ? absA(q) : 0), 0); if (gap > 2) pl.waste += gap; }
    const bad: string[] = [];
    if (few) bad.push('kv<4');             // egasi: 4 tadan kam kvartirali seksiya qilinmaydi (maydon — yuqorida, qavat maydoni boʻyicha)
    // 10.12 (egasi: «agar haqiqatda 275 dan koʻp boʻlsa ok»): seksiya qavat maydoni haqiqiy konturlar boʻyicha (qiyshiq uch, burchak) — ≥ 275 m²
    if (!whole) {
      const parts = [...pl.flats.map(f => f.poly), ...pl.corr, ...pl.xlobby, ...corePartsOf(core)].filter(q => q.length >= 3); let g = parts.reduce((t, q) => t + absA(q), 0);
      // 22.12: chegara yaqinida boʻlaklar ustma-ust tushgan joy bir marta sanaladi (kvartiraga berilgan zina yonidagi xoll) va chok enining yarmi ayriladi —
      // 36 × 30 m burchakda 279 deb olingan seksiya aslida 273,7 m² chiqardi
      if (g < SECMIN + 12) g = Math.min(g, unionArea(parts)) - (b.jh ?? 0) * b.D * ((P0 > b.p0 + 1e-6 ? 1 : 0) + (P1 < b.p1 - 1e-6 ? 1 : 0)) + 0.5;
      if (g < SECMIN - 1e-6) bad.push('kv<275');
    }
    if (big) bad.push('amax');
    const deep = !dim && someBlind && !b.deepOk && pl.flats.some(f => darkDeep(b, f.poly) > DARK_MIN); if (dim || deep) bad.push('light');
    // 22.12: burchak seksiyasida zina katagi derazali (168, 325-bandlar): qiyaroq (84–96°) burchakda blokning fasadga tegishi 1 m gacha qisqarardi
    const stq = core.stair ?? core.zB?.poly; if (rc && stq && frontOf(b, stq) < STAIR_FRONT) bad.push('stairlight');
    if (deep && bad.length === 1) { if (b.deepLog) b.deepLog.hit = true; if (!sink) return 0; }
    return bad.length && !sink ? null : { pl, core, bad, id: `${core.kind}${core.var ?? ''}|${e0}|${e1}|${it0}` };
  };
  const finish = ({ pl, core, bad, id }: Draft): SecPl | null => {
    if (pl.evacFn) { pl.evac = pl.evacFn(!!b.explore?.sink); delete pl.evacFn; }
    if (pl.evac > pl.lim + 0.05) bad.push('evac');
    // yoʻlakli seksiya (eshikdan zinagacha > 12 m): yoʻlak oynasi ≥ pol / 16 (ShNQ 2.08.01-24, 325, 328; oyna 1,5 m, choʻntak 2,4 m)
    if (pl.evac > 12.05) {
      // 11.12: lift xolli (core.hall) 328-band «umumiy yoʻlaklar» poliga kirmaydi — TALQIN (egasi: «zinaga yorugʻlik uchun bitta koridor ochamiz»)
      const mop = [...pl.corr, ...core.lobby, ...core.tamb, ...pl.xlobby].filter(q => q.length >= 3), fl = mop.reduce((t, q) => t + absA(q), 0) - (core.hall ?? []).reduce((t, q) => t + absA(q), 0);
      const lob = [...core.lobby, ...core.tamb, ...pl.xlobby].filter(q => q.length >= 3), on = (qs: XY[][], p1: XY, p2: XY) => qs.some(q => sharedLen(q, [p1, p2, p1], 0.05) > 0.3);
      // koridor uchidagi deraza (W) — poldan shiftgacha vitraj (sec.glaze), 2,4 m
      const win = pl.glaze.reduce((t, [p1, p2]) => t + (on(lob, p1, p2) || on(pl.corr, p1, p2) ? hyp(p1, p2) * 2.4 : 0), 0);
      if (win < fl / 16 - 1e-6) bad.push('corrlight');
    }
    // 09.12: variantlar sanogʻi — meʼyordan oʻtmagani ham (sababi bilan) koʻrsatiladi
    if (b.explore?.sink) b.explore.sink(pl, id, bad);
    return bad.length ? null : pl;
  };
  const tryPlan = (core: Core, e0: string, e1: string, it0: number) => { const d = draft(core, e0, e1, it0); return d && finish(d); };
  // 22.12 (tezlik): evakuatsiya yoʻli — eng qimmat hisob va bahoni faqat oshiradi. Shuning uchun nomzodlar avval usiz baholanadi (quyi chegara — lo)
  // va shu tartibda tekshiriladi; chegarasi toʻrtinchi eng yaxshidan ham yomon nomzodning yoʻli hisoblanmaydi
  const lowSc = (pl: SecPl) => { if (!pl.evacFn) return scoreSec(b, pl); const ev = pl.evac; pl.evac = 0; const sc = scoreSec(b, pl); pl.evac = ev; return sc; };
  const cand: { lo: number; i: number; it0: number; d: Draft; core: Core; e0: string; e1: string }[] = [], shifts = rc && !b.fast ? [0, 1, 3] : [0];
  for (const core of coreOpts(b, P0, P1)) for (const e0 of endOpts(b, P0, 0, armsIn, t0)) for (const e1 of endOpts(b, P1, 1, armsIn, t1)) {
    let okC = e1 !== 'C' || !!core.var?.startsWith('S') || core.var?.[0] === 'd';      // yadro devorga faqat seksiya boshida (12.12: T chiqigʻi yadrosi, 22.12: berk tomondagi yadro — oxirida ham)
    // koridor uchidagi deraza — yadroda oyna boʻlmasa; oynali yadroda ham faqat yoʻlak yorugʻligi (1:16) yetmasa (jarima bilan, pastda)
    for (const [j, et] of [[0, e0], [1, e1]] as [number, string][]) {
      if (et !== 'C') continue;
      const a = j === 0 ? armsIn[0] : armsIn[armsIn.length - 1], se = a.s_of(j === 0 ? P0 : P1);
      if (!core.occ.some(o => o[0] === a.name && ((j === 0 && Math.abs(o[2] - se) < 0.05) || (j === 1 && Math.abs(o[3] - se) < 0.05)))) okC = false;
    }
    if (!okC || (!b.endT3 && ((!b.skew?.[0] && endHit(core, armsIn[0], armsIn[0].s_of(P0), 1, e0)) || (!b.skew?.[1] && endHit(core, armsIn[armsIn.length - 1], armsIn[armsIn.length - 1].s_of(P1), -1, e1))))) continue;
    const ww = (e0 === 'W' || e1 === 'W') && core.window;
    if (ww && !b.explore?.sink) { wwList.push([core, e0, e1]); continue; }
    if (b.explore?.sink) { for (let k = 0; k < PATTERN.length; k++) tryPlan(core, e0, e1, k); continue; }
    // 22.12: burchak seksiyasida naqsh boshi toʻrttadan kam kvartira bersa — keyingi siljishlar ham sinaladi
    for (const it0 of shifts) { const d = draft(core, e0, e1, it0); if (d) { cand.push({ lo: lowSc(d.pl), i: cand.length, it0, d, core, e0, e1 }); break; } }
  }
  type Top = { sc: number; i: number; pl: SecPl; core: Core; e0: string; e1: string };
  const top: Top[] = [], K = b.fast ? 1 : 4, put = (t: Top) => { top.push(t); top.sort((x, y) => x.sc - y.sc || x.i - y.i); };
  for (const { lo, i, it0, d, core, e0, e1 } of cand.sort((x, y) => x.lo - y.lo || x.i - y.i)) {
    if (top.length >= K && lo > top[K - 1].sc) break;
    let pl = finish(d); if (!pl) for (const k of shifts) if (k > it0 && (pl = tryPlan(core, e0, e1, k))) break;
    if (pl) put({ sc: scoreSec(b, pl), i, pl, core, e0, e1 });
  }
  if (!top.length) wwList.forEach(([core, e0, e1], i) => { const pl = tryPlan(core, e0, e1, 0); if (pl) put({ sc: scoreSec(b, pl) + 4, i, pl, core, e0, e1 }); });
  let best: Best = top.length ? [top[0].sc, top[0].pl] : null;
  // naqsh siljishi (it0 = 2, 4) — faqat eng yaxshi 4 ta yadro / uch juftligi uchun (tezlik)
  if (!b.fast) for (const { core, e0, e1 } of top.slice(0, 4)) for (const it0 of rc && !b.cornerOff ? [0, 1, 2, 3, 4, 5, 6, 7].flatMap(k => [k, k + ALT]) : [2, 4]) {
    const d = draft(core, e0, e1, it0); if (!d || lowSc(d.pl) >= best![0]) continue;
    const pl = finish(d), sc = pl && scoreSec(b, pl); if (pl && sc! < best![0]) best = [sc!, pl];
  }
  memo.set(key, best);
  return best;
}
/** Avval qisqartirmasdan; boʻlmasa bino uchidan qoldiq olib tashlanadi (kontur shu yerda tugaydi, uch — fasad) */
/** Ikki bosqich (09.12, tezlik): avval kam variant bilan seksiyalar chegarasi, keyin har seksiya toʻliq variantlar bilan; topilmasa — toʻliq DP */
/** 11.12 kech (egasi, 8–9-rasmlar: «doim bitta seksiyani toʻgʻrila, yonidan uning koʻzgu nusxasi yoki vaziyatga mos seksiya»):
 *  bitta toʻgʻri qanotli binoda (tugunsiz, qiyshiq va berk uchsiz) bosh seksiya bino boshida, koʻzgu nusxasi bino oxirida, oraligʻi
 *  (kerak boʻlsa) — bitta mos seksiya. Seksiyalar soni DP dan koʻp boʻlmasa — shu yechim */
function reflectSec(b: Bld, pl: SecPl): SecPl {
  const a = b.arms[0], Ssum = a.s_of(b.p0) + a.s_of(b.p1);
  const R = (p: XY): XY => add(p, mul(a.u, Ssum - 2 * a.sOfPt(p)));
  const RP = (q: XY[]): XY[] => ccw(q.map(R)), RS = (x: number) => Ssum - x, RPos = (P: number) => b.p0 + b.p1 - P;
  const c = pl.core;
  const core: Core = { ...c, stair: c.stair ? RP(c.stair) : null, tamb: c.tamb.map(RP), lifts: c.lifts.map(l => ({ ...l, q: RP(l.q), door: [R(l.door[1]), R(l.door[0])] as [XY, XY] })),
    lobby: c.lobby.map(RP), hall: c.hall?.map(RP), ombor: c.ombor.map(RP), tex: c.tex.map(RP), give: c.give.map(RP), glaze: c.glaze.map(([p, q]) => [R(q), R(p)] as [XY, XY]),
    zB: c.zB ? { ...c.zB, poly: RP(c.zB.poly), s0: RS(c.zB.s0 + c.zB.w) } : null, occ: c.occ.map(([n, sd, x0, x1]) => [n, sd, RS(x1), RS(x0)] as Occ),
    door: [c.door[0], RS(c.door[1])], ...(c.entry ? { entry: RP(c.entry) } : {}) };
  return { ...pl, P0: RPos(pl.P1), P1: RPos(pl.P0), flats: pl.flats.map(f => ({ ...f, poly: RP(f.poly), door: [f.door[0], RS(f.door[1])] as [string, number], ...(f.hallDoor ? { hallDoor: R(f.hallDoor) } : {}) })),
    corr: pl.corr.map(RP), core, ends: [pl.ends[1], pl.ends[0]], wall: [pl.wall[1], pl.wall[0]], xlobby: pl.xlobby.map(RP), glaze: pl.glaze.map(([p, q]) => [R(q), R(p)] as [XY, XY]) };
}
function mirrorTiling(b: Bld, dp: SecPl[]): SecPl[] | null {
  if (b.stub || b.arms.length !== 1 || b.nodes.length || dp.length < 2 || b.skew?.some(Boolean) || chamfers(b).length || b.arms[0].blind.length || b.dropped?.length) return null;
  const a = b.arms[0]; if (a.e0.kind !== a.e1.kind) return null;
  const memo = new Map<string, Best>(), T = b.p1 - b.p0, bs = boundaries(b);
  const score = (xs: SecPl[]) => xs.reduce((t, x) => t + scoreSec(b, x), 0);
  let best: [number, SecPl[]] | null = null;
  for (const Pu of bs) {
    const Lu = Pu - b.p0; if (Lu > T / 2 + 1e-6) continue;
    // tezlik (natija oʻzgarmaydi): uch boʻlakli tartib DP dan koʻp seksiya bersa yoki oʻrta chegara oʻqda boʻlmasa — birlik seksiya hisoblanmaydi
    const two = Math.abs(2 * Lu - T) < 1e-3;
    if (!two && (dp.length < 3 || !bs.some(x => Math.abs(x - (b.p1 - Lu)) < 1e-3))) continue;
    const u = bestSection(b, b.p0, Pu, memo); if (!u) continue;
    const unit = u[1], mir = reflectSec(b, unit);
    let out: SecPl[] | null = null;
    if (Math.abs(2 * Lu - T) < 1e-3) out = [unit, mir];
    else { const Pm = b.p1 - Lu; if (!bs.some(x => Math.abs(x - Pm) < 1e-3)) continue; const m = bestSection(b, Pu, Pm, memo); if (m) out = [unit, m[1], mir]; }
    if (!out || out.length > dp.length) continue;
    const sc = score(out) + out.length * 100;
    if (!best || sc < best[0]) best = [sc, out];
  }
  return best ? best[1] : null;
}
/** 23.12: bir necha qanotli bino oʻz oʻrtasiga nisbatan koʻzgu (U, E, teng qanotli L) yoki 180° burilgan (teng Z) boʻlsa — nuqtani juftiga
 *  koʻchiradigan akslantirish M; sg — qanotning ichki tomoni aksda oʻsha tomonda qoladi (1) yoki almashadi (−1) */
interface Sym { M: (p: XY) => XY; sg: 1 | -1 }
function symOf(b: Bld): Sym | null {
  const n = b.arms.length; if (n < 2 || b.stub || b.skew?.some(Boolean) || b.endT3?.some(Boolean) || chamfers(b).length) return null;
  const A = b.arms[0], Z = b.arms[n - 1], sg = b.nodes[0].tsg * b.nodes[n - 2].tsg > 0 ? 1 : -1, M = (p: XY): XY => Z.P(Z.L - A.sOfPt(p), sg * dot(sub(p, A.o), A.n));
  const teng = (x: number, y: number) => Math.abs(x - y) < 1e-3;
  for (let i = 0; i < n; i++) {
    const a = b.arms[i], z = b.arms[n - 1 - i];
    if (!teng(a.L, z.L) || !teng(a.ra, z.L - z.rb) || !teng(a.st, z.st) || a.e0.kind !== z.e1.kind || hyp(M(a.P(0, 0)), z.P(z.L, 0)) > 0.01 || hyp(M(a.P(a.L, 0)), z.P(0, 0)) > 0.01) return null;
    if (a.blind.length !== z.blind.length || !a.blind.every(([sd, s0, s1]) => z.blind.some(q => q[0] === sd * sg && Math.abs(q[1] - (z.L - s1)) < 0.3 && Math.abs(q[2] - (z.L - s0)) < 0.3))) return null;
  }
  return { M, sg };
}
/** seksiya rejasining binodagi juft joyga koʻchirilgan nusxasi */
function mirrorSec(b: Bld, pl: SecPl, { M, sg }: Sym): SecPl {
  const n = b.arms.length, nm = (x: string) => b.arms[n - 1 - b.arms.findIndex(a => a.name === x)].name, S = (x: string, s: number) => armOf(b, x).L - s;
  const R = (q: XY[]): XY[] => ccw(q.map(M)), RR = (qs: XY[][]) => qs.map(R), seg = ([p, q]: [XY, XY]): [XY, XY] => sg > 0 ? [M(q), M(p)] : [M(p), M(q)], nd = (k: number) => n - 2 - k;
  const F = (f: Flat): Flat => ({ ...f, poly: R(f.poly), door: [nm(f.door[0]), S(f.door[0], f.door[1])], ...(f.hallDoor ? { hallDoor: M(f.hallDoor) } : {}) }), c = pl.core;
  const core: Core = { ...c, arm: nm(c.arm), ...(c.node != null ? { node: nd(c.node) } : {}), ...(c.endnode != null ? { endnode: nd(c.endnode) } : {}), stair: c.stair && R(c.stair), tamb: RR(c.tamb), lifts: c.lifts.map(l => ({ ...l, q: R(l.q), door: seg(l.door) })),
    lobby: RR(c.lobby), ...(c.hall ? { hall: RR(c.hall) } : {}), ombor: RR(c.ombor), tex: RR(c.tex), give: RR(c.give), glaze: c.glaze.map(seg), zB: c.zB && { ...c.zB, arm: nm(c.zB.arm), si: c.zB.si * sg, s0: S(c.zB.arm, c.zB.s0 + c.zB.w), poly: R(c.zB.poly) },
    occ: c.occ.map(([x, sd, s0, s1]) => [nm(x), sd * sg, S(x, s1), S(x, s0)] as Occ), door: [nm(c.door[0]), S(c.door[0], c.door[1])], doorR: undefined, slot: undefined,
    ...(c.entry ? { entry: R(c.entry) } : {}), ...(c.entry2 ? { entry2: R(c.entry2) } : {}), ...(c.extra ? { extra: c.extra.map(F) } : {}) };
  return { ...pl, P0: b.p0 + b.p1 - pl.P1, P1: b.p0 + b.p1 - pl.P0, flats: pl.flats.map(F), corr: RR(pl.corr), core, ends: [pl.ends[1], pl.ends[0]], wall: [pl.wall[1], pl.wall[0]], xlobby: RR(pl.xlobby), glaze: pl.glaze.map(seg) };
}
/** 23.12 (egasi, L7.11: «yarmini yechib, koʻchir»; 11.12: «doim bitta seksiyani toʻgʻrila, yonidan uning koʻzgu nusxasi»): koʻzgu binoda yarmi yechiladi,
 *  ikkinchi yarmi — nusxasi; oʻrtada kerak boʻlsa bitta seksiya. Generator seksiyani boshidan oxiriga qarab tuzgani uchun teng qanotlar har xil chiqar edi:
 *  juftlikdan bahosi yaxshisi ikkala joyga olinadi. maxN — seksiyalar soni shundan oshmaydi */
function symTiling(b: Bld, sym: Sym, maxN: number): { n: number; sc: number; secs: () => SecPl[] } | null {
  const [B0, B1] = b.built ?? [b.p0, b.p1], T = b.p0 + b.p1; if (Math.abs(B0 + B1 - T) > 1e-3) return null;      // uchlari har xil kesilgan
  const cut = B0 > b.p0 + 1e-6, bs = [B0, ...boundaries(b).filter(x => x > B0 + 1e-3 && x < B1 - 1e-3)], memo = b.memo ??= new Map<string, Best>(), at = (P: number) => bs.find(x => Math.abs(x - P) < 1e-3) ?? (Math.abs(B1 - P) < 1e-3 ? B1 : null);
  const S: ({ n: number; sc: number; prev: number } | null)[] = bs.map((_, i) => i ? null : { n: 0, sc: 0, prev: -1 });
  /** [P0, P1] seksiyasi: oʻz joyida yoki juftida (koʻzgusi bilan) — bahosi yaxshisi */
  const one = (P0: number, P1: number): Best => {
    if (P1 - P0 < 3 * STEP0 - 1e-6) return null;
    const r1 = bestSection(b, P0, P1, memo, cut && P0 < B0 + 1e-6, false), Q0 = at(T - P1), Q1 = at(T - P0), r2 = Q0 == null || Q1 == null || Math.abs(Q0 - P0) < 1e-3 ? null : bestSection(b, Q0, Q1, memo, false, cut && Q1 > B1 - 1e-6);
    return r2 && (!r1 || r2[0] < r1[0] - 1e-6) ? [r2[0], mirrorSec(b, r2[1], sym)] : r1;
  };
  let best: { n: number; sc: number; i: number; mid: number | null } | null = null;
  b.fast = !b.slow;
  try {
    for (let i = 1; i < bs.length && bs[i] <= T / 2 + 1e-3; i++) {
      for (let k = 0; k < i; k++) { const s = S[k], r = s && 2 * (s.n + 1) <= maxN ? one(bs[k], bs[i]) : null; if (s && r) { const n = s.n + 1, sc = s.sc + r[0], c = S[i]; if (!c || n < c.n || (n === c.n && sc < c.sc)) S[i] = { n, sc, prev: k }; } }
      const s = S[i]; if (!s) continue;
      const even = Math.abs(2 * bs[i] - T) < 1e-3, m1 = even ? null : at(T - bs[i]), m = m1 == null || 2 * s.n + 1 > maxN ? null : one(bs[i], m1); if (!even && !m) continue;
      const n = 2 * s.n + (m ? 1 : 0), sc = 2 * s.sc + (m ? m[0] : 0); if (!best || n < best.n || (n === best.n && sc < best.sc)) best = { n, sc, i, mid: m ? m1 : null };
    }
  } finally { b.fast = false; }
  if (!best) return null;
  const { n, sc, i: i0, mid } = best;
  return { n, sc, secs: () => {
    const full = (P0: number, P1: number): SecPl => { let r = one(P0, P1); if (!r) { b.fast = true; try { r = one(P0, P1); } finally { b.fast = false; } } return r![1]; }, half: SecPl[] = [];
    for (let i = i0; i > 0; i = S[i]!.prev) half.unshift(full(bs[S[i]!.prev], bs[i]));
    return [...half, ...(mid != null ? [full(bs[i0], mid)] : []), ...half.map(s => mirrorSec(b, s, sym)).reverse()];
  } };
}
function solve(b: Bld, quick = false): SecPl[] | null {
  b.fast = true; let s1: SecPl[] | null = null; try { s1 = solve0(b); } finally { b.fast = false; }
  if (!s1) { b.slow = true; return quick ? null : solve0(b); }
  // 10.12: tez bosqich bino uchini olib tashlagan boʻlsa — toʻliq DP (L2− uchlari, naqsh siljishlari) toʻliq qoplashi mumkin
  const dl = (x?: [number, number][]) => (x ?? []).reduce((t, r) => t + r[1] - r[0], 0);
  if (dl(b.dropped) > 0.05 && !quick) { const d0 = b.dropped, b0 = b.built, s2 = solve0(b, dl(d0) - 0.05); if (s2 && dl(b.dropped) < dl(d0) - 0.05) { b.slow = true; return s2; } b.dropped = d0; b.built = b0; }
  return s1.map(s => { const tr = [0, 1].map(j => !s.wall[j] && Math.abs((j ? s.P1 : s.P0) - (j ? b.p1 : b.p0)) > 1e-6); const r = bestSection(b, s.P0, s.P1, b.memo!, tr[0], tr[1]); return r ? r[1] : s; });
}
/** 22.12 (tezlik, T 60 × 15 m: 12 → 1 s): narxda birinchi oʻrinda kesilgan uzunlik turadi — shuning uchun avval eng kam kesiladigan yechim, keyin kesish
 *  chegarasi ikki baravardan oshirilib qidiriladi. Birinchi topilgani — chegarasiz DP tanlaydigan yechimning oʻzi, uchi koʻp kesiladigan seksiyalar esa
 *  hisoblanmaydi. 23.12 (tezlik, 90 × 15 m, orqasining yarmi berk: 23 → 3 s): eng kam kesishning oʻzi avval alohida topiladi (least) */
function solve0(b: Bld, maxDrop = Infinity): SecPl[] | null {
  const bs = [b.p0, ...boundaries(b), b.p1], memo = b.memo ??= new Map<string, Best>(), N = bs.length;
  // 12.12 kech (tezlik): butun bino bitta seksiyaga sigʻsa — bu narx boʻyicha eng yaxshisi ([kesilgan 0, seksiyalar 1, …]); qolgan DP shart emas
  // tezlik: butun bino bitta seksiya boʻla olsagina (uzunligi ≤ 60 m va gabarit ≤ 820 m² — 550 m² kvartira + MOP) — 160 m binoda bekorga sinalmaydi
  if (b.p1 - b.p0 >= 3 * STEP0 - 1e-6 && b.p1 - b.p0 <= 60 && Math.abs(signedArea(b.outline)) <= 820) { const w = bestSection(b, b.p0, b.p1, memo, false, false); if (w) { b.dropped = []; b.built = [b.p0, b.p1]; return [w[1]]; } }
  const mm = (x: number) => Math.round(x * 1e3) / 1e3, top = Math.min(maxDrop, b.maxDrop ?? Infinity, b.p1 - b.p0);
  const canDrop = (i: number, atStart: boolean) => {
    const [lo, hi] = atStart ? [b.p0, bs[i]] : [bs[i], b.p1], end = atStart ? b.arms[0].e0.kind : b.arms[b.arms.length - 1].e1.kind;
    if (end === 'node' || b.noDrop) return false;
    return !b.nodes.some(nd => lo - 1e-6 < nd.pX && nd.pX < hi + 1e-6);
  };
  type Cost = [number, number, number]; const most = b.maxSec ?? Infinity;
  const lt = (x: Cost, y: Cost) => x[0] !== y[0] ? x[0] < y[0] : x[1] !== y[1] ? x[1] < y[1] : x[2] < y[2];
  const K = (i: number, first: boolean) => `${i}|${first ? 1 : 0}`;
  // 23.12: seksiya — ikki chegara orasidagi qirra. ds, de — shu chegarada boshlansa / tugasa kesiladigan uzunlik; no, ok — tekshirilgan qirralar (4 xil: chapi, oʻngi
  // kesilgan uchmi)
  const E = 0.002, ix = new Int32Array(N * N).fill(-1), fit: [number, number][] = [];
  for (let i = 0; i < N - 1; i++) for (let j = i + 1; j < N; j++) if (bs[j] - bs[i] >= 3 * STEP0 - 1e-6 && lenFits(b, bs[i], bs[j])) { ix[i * N + j] = fit.length; fit.push([i, j]); }
  const ds = bs.map((x, i) => i === 0 ? 0 : i < N - 1 && canDrop(i, true) ? x - b.p0 : Infinity), de = bs.map((x, j) => j === N - 1 ? 0 : j > 0 && canDrop(j, false) ? b.p1 - x : Infinity);
  const no = new Uint8Array(fit.length * 4), ok = new Uint8Array(fit.length * 4), berk = b.arms.flatMap(a => a.blind.map(([, s0, s1]) => [a.p(s0), a.p(s1)].sort((x, y) => x - y)));
  const dark = fit.map(([i, j]) => berk.reduce((t, [x, y]) => t + Math.max(0, Math.min(y, bs[j]) - Math.max(x, bs[i])), 0));
  const low = least(); if (low === Infinity) return null;
  for (let add = 0, r: SecPl[] | null = null; ; add = add ? 2 * add : STEP0 + 0.5) { const lim = Math.min(top, low + add + E); r = dp(lim); if (r || lim >= top || b.noDrop) return r; }
  /** Eng kam kesiladigan uzunlik. Hamma seksiya chiqadi deb eng yaxshi boʻlinish topiladi, faqat undagi seksiyalar hisoblanadi (avval berk joydagisi), chiqmagani
   *  oʻchirilib qaytariladi. Chiqmaydigan seksiya arzon, chiqadigani qimmat — ikkinchisi deyarli hisoblanmaydi */
  function least(): number {
    for (;;) {
      const fw = new Float64Array(N).fill(Infinity), via = new Int32Array(N).fill(-1); let low = Infinity, last = -1;      // via, last: qirra × 2 + (birinchi seksiyami)
      fit.forEach(([i, j], e) => {
        for (const [first, c] of [[1, ds[i]], [0, fw[i]]]) {
          if (c === Infinity) continue; const f = e * 4 + (first && i > 0 ? 2 : 0);
          if (j < N - 1 && c < fw[j] && !no[f]) { fw[j] = c; via[j] = e * 2 + first; }
          if (c + de[j] < low && !no[f + (j < N - 1 ? 1 : 0)]) { low = c + de[j]; last = e * 2 + first; }
        }
      });
      if (low > top + E) return Infinity;
      const way: [number, number][] = [];
      for (let x = last, end = 1; ; x = via[fit[x >> 1][0]], end = 0) { const e = x >> 1, [i, j] = fit[e]; way.push([e, e * 4 + (x & 1 && i > 0 ? 2 : 0) + (end && j < N - 1 ? 1 : 0)]); if (x & 1) break; }
      const bad = way.filter(([, f]) => !ok[f]).sort((x, y) => dark[y[0]] - dark[x[0]]).find(([e, f]) => { const r = bestSection(b, bs[fit[e][0]], bs[fit[e][1]], memo, (f & 2) > 0, (f & 1) > 0); (r ? ok : no)[f] = 1; return !r; });
      if (!bad) return low;
    }
  }
  /** kesilgan uzunlik jami ≤ lim boʻlgan eng yaxshi yechim */
  function dp(lim: number): SecPl[] | null {
    const S = new Map<string, { c: Cost; prev: string | null; pl: SecPl | null; i: number; first: boolean }>();
    for (let i = 0; i < N - 1; i++) if (i === 0 || (mm(bs[i] - b.p0) <= lim && ds[i] < Infinity)) S.set(K(i, true), { c: [mm(bs[i] - b.p0), 0, 0], prev: null, pl: null, i, first: true });
    // bw — shu chokdan keyin kamida qancha kesiladi
    const bw = new Float64Array(N).fill(Infinity);
    for (let e = fit.length - 1; e >= 0; e--) { const [i, j] = fit[e]; if (!no[e * 4 + (j < N - 1 ? 1 : 0)]) bw[i] = Math.min(bw[i], de[j]); if (j < N - 1 && !no[e * 4]) bw[i] = Math.min(bw[i], bw[j]); }
    for (let j = 1; j < N - 1; j++) {
      for (const [k, st] of [...S].filter(([, v]) => v.i < j)) {
        if (ix[st.i * N + j] < 0 || st.c[0] + bw[j] > lim + E || st.c[1] + 2 > most) continue;      // bundan keyin yana kamida bitta seksiya kerak
        const r = bestSection(b, bs[st.i], bs[j], memo, st.first && st.i > 0, false); if (!r) continue;
        const cand: Cost = [st.c[0], st.c[1] + 1, st.c[2] + r[0]], kk = K(j, false), cur = S.get(kk);
        if (!cur || lt(cand, cur.c)) S.set(kk, { c: cand, prev: k, pl: r[1], i: j, first: false });
      }
    }
    let best: { c: Cost; prev: string; pl: SecPl; j: number } | null = null;
    for (const [k, st] of [...S]) for (let j = st.i + 1; j < N; j++) {
      if (ix[st.i * N + j] < 0 || (j !== N - 1 && mm(st.c[0] + de[j]) > lim) || st.c[1] + 1 > most) continue;
      const r = bestSection(b, bs[st.i], bs[j], memo, st.first && st.i > 0, j !== N - 1); if (!r) continue;
      const tot: Cost = [mm(st.c[0] + b.p1 - bs[j]), st.c[1] + 1, st.c[2] + r[0]];
      if (!best || lt(tot, best.c)) best = { c: tot, prev: k, pl: r[1], j };
    }
    if (!best) return null;
    const secs = [best.pl]; let k = best.prev;
    while (S.get(k)!.prev !== null) { const st = S.get(k)!; secs.push(st.pl!); k = st.prev!; }
    secs.reverse();
    const i0 = S.get(k)!.i, jend = best.j;
    b.dropped = ([[b.p0, bs[i0]], [bs[jend], b.p1]] as [number, number][]).filter(r => r[1] - r[0] > 0.05);
    b.built = [bs[i0], bs[jend]];
    return secs;
  }
}

// ---------------------------------------------------------------- ilova rejasiga (RulePlan)
const MOPG = new Map<string, (p: XY) => number | null>();
/** boʻlaklar birlashmasining yuzasi, m² (ustma-ust joy bir marta) */
function unionArea(qs: XY[][]): number {
  const rq = (q: XY[]): Polygon => { const r = q.map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000] as [number, number]); return [[...r, r[0]]]; };
  try { return polygonClipping.union(rq(qs[0]), ...qs.slice(1).map(rq)).reduce((t, g) => t + g.reduce((u, h, k) => u + (k ? -1 : 1) * absA(h as XY[]), 0), 0); } catch { return Infinity; }
}
/** 12.12: tutash MOP boʻlaklarini bitta halqaga birlashtirish (teshiksiz boʻlsa); millimetrga yaxlitlab — umumiy qirralar aniq ustma-ust */
export function mopUnion(qs: XY[][]): XY[][] {
  if (qs.length < 2) return qs;
  const T = 2.5e-3, ids: XY[] = [];
  // 23.12: oʻqlarga parallel boʻlmagan binoda yaxlitlash qoʻshni boʻlaklarning umumiy chizigʻini 1 mm gacha surardi — birlashma chiqmay, yoʻlak 4–5 boʻlak
  // boʻlib qolardi. Yaqin uchlar bitta nuqtaga keltiriladi va qoʻshni qirraga ham qoʻyiladi — umumiy qirralar aynan bir xil
  const R = qs.map(q => q.map(p => { const c: XY = [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]; let id = ids.find(x => hyp(x, c) < T); if (!id) ids.push(id = c); return id; }).filter((x, i, a) => x !== a[(i + 1) % a.length]));
  const W = R.map((q, i) => R.reduce((t, o, j) => j === i ? t : insertPts(t, o.filter(x => !t.includes(x)), T), q)), rq = (q: XY[]): Polygon => [[...q, q[0]].map(p => [p[0], p[1]] as [number, number])];
  try {
    const u = polygonClipping.union(rq(W[0]), ...W.slice(1).map(rq));
    if (u.length !== 1) return qs;
    // 13.12: teshikli boʻlsa (xoll oʻrtasidagi liftlar atrofida) — eng yaqin nuqtalar orqali nol enli «koʻprik» bilan bitta halqa
    let ring = u[0][0].slice(0, -1).map(p => [p[0], p[1]] as XY);
    for (const hr of u[0].slice(1)) {
      const h = hr.slice(0, -1).map(p => [p[0], p[1]] as XY); let bi = 0, bj = 0, bd = Infinity;
      for (let i = 0; i < ring.length; i++) for (let j = 0; j < h.length; j++) { const dd = hyp(ring[i], h[j]); if (dd < bd) { bd = dd; bi = i; bj = j; } }
      ring = [...ring.slice(0, bi + 1), ...h.slice(bj), ...h.slice(0, bj + 1), ...ring.slice(bi)];
    }
    if (u[0].length === 1) ring = cleanR(ring, T);
    return ring.length >= 3 ? [ring] : qs;
  } catch { return qs; }
}
/** 22.12 (tezlik): toʻxtatilgan hisobning holati — davomi aynan shu joydan (natija oʻzgarmaydi) */
interface QuickSt { b: Bld; secs: SecPl[] | null; cut: number; dropped: Bld['dropped']; built: Bld['built'] }
export interface ChainOpts { /** 22.12 (tezlik): Bld.maxDrop — uchi shundan koʻp kesiladigan reja kerak emas (null qaytadi) */ maxDrop?: number; /** 23.12 (tezlik): bino uchi jami shuncha moduldan koʻp uzaytirilmaydi */ maxExt?: number; /** 22.12 (tezlik): Bld.rej */ rej?: Rejects; /** 22.12 (tezlik): Bld.deepLog */ deepLog?: { hit: boolean }; /** 22.12: Bld.pocket — faqat butun binoni kesmasdan yopadigan yechim; 23.12: seksiyalari shu sondan oshmaydigani */ pocket?: number; /** 22.12 (tezlik): uch baribir kesilsa, qimmat toʻliq hisob oʻtkazilmaydi va hit = true qoʻyiladi — chaqiruvchi avval boshqa yoʻlni sinaydi */ quick?: { hit: boolean; st?: QuickSt }; /** shu hisobni toʻxtagan joyidan davom ettirish (quick.st) */ resume?: QuickSt; /** 22.12: Bld.deepOk */ deepOk?: boolean; /** 22.12: Bld.n2 */ n2?: boolean; /** 22.12: Bld.cornerOff */ cornerOff?: boolean; /** 13.12 (ichki): kichik oʻtkir L — uzaytirilgan qanot uchlari (zanjir uchiga eng yaqin nuqtalar) */ acuteEnds?: XY[]; /** 12.12: kvartira oʻlchami sinfi (loyiha sozlamasi S / M / L) */ size?: 'S' | 'M' | 'L'; /** 12.12 kech: Bld.mixW */ mixW?: number; /** 12.12 17:38: Bld.lifts4 */ lifts4?: boolean; /** 12.12 15:24: Bld.stemEnds */ stemEnds?: boolean; /** 12.12 kech: loyiha kvartira miksi, % [1x, 2x, 3x, 4x] — qator naqshi va DP bahosi shundan */ mix?: number[]; /** 12.12: T tutashuvi — qanotga tana tomondan chiqiq (≤ 6 m): poly — chiqiq, ring — chiqiq bilan butun kontur */ stub?: { poly: XY[]; ring: XY[]; mir?: boolean; endBlind?: boolean }; /** ichki: toʻgʻri binoda modul soni siljishi (koʻzgu seksiyalarga teng boʻlinish uchun) */ dM?: number; /** ichki, 23.12: koʻzgu U va E da oʻrta qanotning modul soni siljishi (chok oʻrtaga tushsin) */ midM?: number; /** 11.12: antiseysmik chok eni, m (axes.jointWidthMm / 1000) — seksiyalar chok oʻqigacha (yarmi har tomonda) */ jointW?: number; /** 09.12: variantlar sanogʻi — burchak seksiyasining har bir yaroqli rejasi uchun butun bino rejasi */ explore?: { tipOvers?: number[]; onPlan: (r: ChainResult, desc: string, bad: string[]) => void }; /** qoldiq seksiyaga yetmasa — bino uchi uzaytiriladi (sukut true) */ extend?: boolean; /** 230-band: lift orqasida yashovchilar ombori (qoʻshni kvartira yashash xonasi lift shaxtasiga tegmasin) */ liftBuf?: boolean; tall?: boolean; kgs?: number[]; amax?: number; chok?: boolean; blindAt?: (p: XY) => boolean; /** seysmik boʻlma uzunligi chegarasi, m (QMQ 2.01.03-19, 3.1-jadval) — chokli rejimda seksiya shundan uzun boʻlmaydi */ maxLen?: number | null }
export interface ChainSec { P0: number; P1: number; core: string; net: number; evac: number; lim: number; ends: [string, string]; window: boolean; corner: number[] }
export interface ChainResult { /** 22.12: shu tartib raqamli seksiyalar oʻz joyida lifti hech bir kvartiraga tegmaydigan qilib qayta tuziladi (kerak boʻlsa lift orqasida ombor), qolgani oʻzgarmaydi */ clear?: (idx: number[]) => ChainResult | null; plan: RulePlan; secs: ChainSec[]; dropped: number; chain: Chain; /** egasi 08.12: qoldiq olib tashlanib, oʻrniga eng kichik seksiya sigʻadigan qilib bino uchi uzaytirildi */ ext?: { len: number; at: 'start' | 'end'; ring: XY[] } }

/** zanjirdan bino (prototip `chain()` bilan bir xil tuzilma); qanot qadami — oraliq / round(oraliq / 3,3) */
function buildOf(ch: Chain, o: ChainOpts): Bld {
  const names = 'ABCDEFGH', arms: Arm[] = []; let off = 0;
  const endKind = (P: XY, u: XY, n: XY): End => {
    if (!o.blindAt) return { kind: 'free' };
    let bl = 0, tot = 0; for (let t = -0.4; t <= 0.4 + 1e-9; t += 0.2) { tot++; if (o.blindAt(add(add(P, mul(n, t * ch.D)), mul(u, 0.05)))) bl++; }
    return bl / tot > 0.5 ? { kind: 'wall' } : { kind: 'free' };
  };
  ch.arms.forEach((a, k) => {
    const e0: End = k > 0 ? { kind: 'node', cut: ch.nodes[k - 1].c, k: k - 1 } : endKind(a.o, mul(a.u, -1), a.n);
    const e1: End = k < ch.arms.length - 1 ? { kind: 'node', cut: ch.nodes[k].c, k } : endKind(add(a.o, mul(a.u, a.L)), a.u, a.n);
    const A = new Arm(names[k], a.o, a.u, a.L, ch.D, e0, e1, off), span = A.rb - A.ra;
    // 11.12 21:52 (egasi, 11-rasm: «minimum 3 m»; ShNQ 2.08.01-24, 35-band — umumiy xona eni ≥ 3 m): modul 3 m dan tor boʻlmaydi —
    // 8,5 m qanot 3 × 2,83 emas, 2 × 4,25 (toʻla chuqurlikdagi uch kvartirasi 2,8 m tasma boʻlib qolardi)
    // 22.12: 6 m li kalta tomon oʻlchov yaxlitlanganda 5,9–5,99 m chiqadi — bitta 5,9 m li modul emas, 2 × 2,95
    let nM = Math.max(1, Math.round(span / STEP0)); while (nM > 1 && span / nM < (ch.arms.length > 1 && nM === 2 ? 2.95 : 3.0) - 1e-6) nM--;
    if (o.dM && ch.arms.length === 1) nM += o.dM;
    if (o.midM && ch.arms.length > 1 && k === (ch.arms.length - 1) / 2) nM += o.midM;
    // 12.12: T chiqigʻi chetlari modul oʻqlarida boʻlsin (3,0–3,75 m) — chiqiq yadrosi (coreS) qatordagi oʻqlarga taqaladi
    if (o.stub && ch.arms.length === 1) {
      const ss = o.stub.poly.map(p => A.sOfPt(p)), e0 = Math.min(...ss) - A.ra, e1 = Math.max(...ss) - A.ra;
      let bestM: [number, number] | null = null;
      for (let m = Math.ceil(span / 3.75 - 1e-6); m <= Math.floor(span / 3.0 + 1e-6); m++) {
        const st = span / m, er = [e0, e1].reduce((t, e) => t + Math.abs(e / st - Math.round(e / st)) * st, 0), sc = (er > 0.05 ? 100 + er : 0) + Math.abs(st - STEP0);
        if (!bestM || sc < bestM[0]) bestM = [sc, m];
      }
      if (bestM && bestM[0] < 100) nM = bestM[1];
    }
    A.st = span / nM;
    // qoʻshni bino tomoni (berk fasad) — F yadro soyada (FB)
    if (o.blindAt) for (const sd of [1, -1]) {
      let s0 = -1, best: [number, number] | null = null;
      for (let s = 0.25; s <= A.L; s += 0.5) {
        const bl = o.blindAt(A.P(s, sd * (A.H + 0.05)));
        if (bl && s0 < 0) s0 = s - 0.25;
        if ((!bl || s + 0.5 > A.L) && s0 >= 0) { const s1 = bl ? A.L : s - 0.25; best = [s0, s1]; if (best[1] - best[0] >= 0.5) A.blind.push([sd, best[0], best[1]]); best = null; s0 = -1; }
      }
    }
    arms.push(A); off += a.L;
  });
  const nodes: Nd[] = ch.nodes.map((nd, k) => ({ k, A: arms[k], B: arms[k + 1], tsg: nd.turn > 0 ? 1 : -1, c: nd.c, X: nd.X, ic: nd.ic, O: nd.O, kind: nd.kind, pX: arms[k].off + arms[k].L, th: nd.th }));
  const tall = !!o.tall;
  const mp = o.mix ? mixPattern(o.mix, ch.H - CE, arms[0]?.st ?? STEP0) : null;
  // 13.12: kichik oʻtkir L — uzaytirilgan uch zanjirning qaysi uchi (yaqinrogʻi); yadro faqat ichki burchakda
  let ae: { endT3: [boolean, boolean]; cornerOnly: boolean } | null = null;
  if (o.acuteEnds?.length && arms.length) { const a0 = arms[0], an = arms[arms.length - 1], e: [boolean, boolean] = [false, false]; for (const q of o.acuteEnds) { const d0 = len(sub(q, a0.P(0, 0))), d1 = len(sub(q, an.P(an.L, 0))); e[d0 <= d1 ? 0 : 1] = true; } ae = { endT3: e, cornerOnly: true }; }
  return { ...(ae ?? {}), ...(o.deepOk ? { deepOk: true } : {}), ...(o.deepLog ? { deepLog: o.deepLog } : {}), ...(o.rej ? { rej: o.rej } : {}), ...(o.maxDrop != null ? { maxDrop: o.maxDrop } : {}), ...(tall && o.n2 ? { n2: true } : {}), ...(o.cornerOff ? { cornerOff: true } : {}), ...(o.lifts4 ? { lifts4: true } : {}), ...(mp ? { target: mp.target } : {}), ...(o.mixW != null ? { mixW: o.mixW } : {}), ...(o.size && o.size !== 'M' ? { szk: SIZEK[o.size] } : {}), ...(o.stemEnds ? { stemEnds: true } : {}), arms, nodes, D: ch.D, H: ch.H, tall, kgs: fitKgs(o.kgs ?? (tall ? [1000, 630] : [630, 630]), ch.H), p0: 0, p1: off, amax: o.amax ?? (pnUA() ? 499.9 : 550), chok: o.chok ?? true, maxLen: o.chok === false ? null : o.maxLen ?? null, liftBuf: !!o.liftBuf, ...(o.chok !== false && o.jointW ? { jh: o.jointW / 2 } : {}), outline: ccw(chainOutline(ch)) };
}
const polyArea = (q: XY[]) => absA(q);
function toRing(q: XY[]): XY[] { return ccw(cleanR(q.map(p => [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4] as XY))); }
/** zB bloki ichidagi 2 lift (3 marshli zina oʻrtasida): eshiklari blok ichidagi xoll tomonida */
function zbLifts(b: Bld, zb: ZB): Lift[] {
  const n = Math.max(1, Math.min(2, b.kgs.length)), arm = armOf(b, zb.arm), P = (s: number, d: number) => arm.P(zb.s0 + s, zb.si * (b.H - SBD + d)), d1 = 0.1 + 1.6, lw = 2.15, l0 = (zb.w - n * lw) / 2;
  return Array.from({ length: n }, (_, k) => { const a = l0 + k * lw, c = a + lw; return { q: [P(a, d1), P(c, d1), P(c, d1 + 2.25), P(a, d1 + 2.25)], kg: 630, door: [P(a, d1), P(c, d1)] as [XY, XY] }; });
}

/**
 * Yangi generator (egasi 08.12): bino konturi qanotlar zanjiri boʻlsa — seksiyalar, yadrolar va kvartiralar prototip qoidalari bilan.
 * Zanjir emas yoki yechim topilmasa — null (eski generator ishlaydi). Natija — finishPlan dan oldingi xom reja.
 */
/** 13.12 (egasi, 30-rasm: kichik oʻtkir L 60° 27/27 — qanotlar ichki burchakdan ≈ 1 m chiqadi, zanjir qurilmaydi, eski generatorga
 *  tushardi): «3x ushbu seksiyaga qoʻshiladi va koridor bilan ulanadi, 3x kvartira koridor oxirida». Bitta ichki burchakli oʻtkir L
 *  konturida bir qanot erkin uchi qanot yoʻnalishida eng kam masofaga uzaytiriladi — yadro ichki burchakda (liftlar ponada, zina ichki
 *  fasadda), yoʻlak qanot boʻylab, uchida toʻla chuqurlikdagi kvartira (T3). Qisqa ikkinchi qanot (< 2 m) ham zanjirga olinadi. */
function acuteStubPlan(ring: XY[], o: ChainOpts): ChainResult | null {
  let r = clean(ring); if (r.length !== 6) return null;
  if (signedArea(r) < 0) r = [...r].reverse();
  const n = r.length, at = (i: number) => r[(i + n) % n];
  const refl = r.map((_, i) => cross(sub(at(i), at(i - 1)), sub(at(i + 1), at(i))) < 0 ? i : -1).filter(i => i >= 0);
  if (refl.length !== 1) return null;
  const i = refl[0], u1 = unit(sub(at(i - 1), at(i))), u2 = unit(sub(at(i + 1), at(i)));
  const th = Math.acos(Math.max(-1, Math.min(1, dot(u1, u2)))) * 180 / Math.PI, l1 = len(sub(at(i - 1), at(i))), l2 = len(sub(at(i + 1), at(i)));
  // faqat oʻtkir burchak va kamida bitta qisqa qanot (ichki qirra < 3 m)
  if (th > 90 - 1 || Math.min(l1, l2) >= 3 || Math.min(l1, l2) < 0.5) return null;
  // 13.12 16:54 (egasi, 40-rasm: yuqori qanot uchiga ham «3x» — 30-rasmdagi «zerkalno»): ichki qirrasi < 3 m boʻlgan har bir qanot
  // uzaytiriladi va uchida T3; qadam 1,1 m, avval jami eng kam, teng boʻlsa — ikkala qanotga bir xil (koʻzgu)
  const short: (1 | 2)[] = []; if (l1 < 3) short.push(1); if (l2 < 3) short.push(2);
  // qadam 1,1 m. Ikkala qanot qisqa boʻlsa (egasi, 41-rasm): bittasi chiqiq roppa-rosa 6 m gacha (KW: «6 m qoʻshiladi, toʻla 3x»; ikkala
  // qanot 6 m dan chiqsa chok kerak), ikkinchisi (zina shu qanotda) eng kam qadamda — avval uzunroq qanot zinali
  const steps = Array.from({ length: 11 }, (_, k) => (k + 1) * STEP0 / 3), cand: number[][] = [];
  if (short.length === 1) for (const d of steps) cand.push([d]);
  else {
    const k1 = KW - l1, k2 = KW - l2;
    for (const [first, kOther] of (l1 >= l2 ? [[0, k2], [1, k1]] : [[1, k1], [0, k2]]) as [number, number][]) if (kOther > 0.3) for (const d of steps) cand.push(first === 0 ? [d, kOther] : [kOther, d]);
  }
  for (const dd of cand) {
    const q = r.map(p => [p[0], p[1]] as XY), ends: XY[] = [];
    short.forEach((w, k) => {
      const u = w === 1 ? u1 : u2, ia = (w === 1 ? i - 1 : i + 1) + n, ib = (w === 1 ? i - 2 : i + 2) + n;
      const pa = add(at(ia), mul(u, dd[k])), pb = add(at(ib), mul(u, dd[k])); q[ia % n] = pa; q[ib % n] = pb; ends.push(mul(add(pa, pb), 0.5));
    });
    let res: ChainResult | null = null;
    try { res = chainPlan0(q, { ...o, acuteEnds: ends }); } catch { res = null; }
    if (!res || res.dropped > 0.05) continue;
    const ring2 = res.ext?.ring ?? ccw(q), d = dd.reduce((t, x) => t + x, 0);
    res.ext = { len: d + Math.max(0, res.ext?.len ?? 0), at: 'end', ring: ring2 };
    return res;
  }
  return null;
}

export function chainPlan(ring: XY[], o: ChainOpts = {}): ChainResult | null {
  const r0 = chainPlan0(ring, o);
  if (r0 || o.stub || o.explore || o.extend === false || o.acuteEnds) return r0;
  return acuteStubPlan(ring, o);
}

function chainPlan0(ring: XY[], o: ChainOpts = {}): ChainResult | null {
  const ch = wingChain(ring, o.acuteEnds ? 0.5 : 2); if (!ch || ch.D < 11.5 || ch.D > 19) return null;
  if (ch.arms.some(a => a.L < 3)) return null;
  let b = buildOf(ch, o), chain = ch, ext: ChainResult['ext']; b.ring = ccw(ring); b.skew = [skewAt(b, 0), skewAt(b, 1)];
  if (o.stub) {
    if (b.arms.length !== 1 || b.nodes.length) return null;
    const A = b.arms[0], ss = o.stub.poly.map(p => A.sOfPt(p)), vs = o.stub.poly.map(p => dot(sub(p, A.o), A.n)), vm = (Math.min(...vs) + Math.max(...vs)) / 2, sd = vm > 0 ? 1 : -1;
    const vin = sd > 0 ? Math.min(...vs) : -Math.max(...vs), vout = sd > 0 ? Math.max(...vs) : -Math.min(...vs);
    if (Math.abs(vin - b.H) > 0.3) return null;
    b.stub = { sd, s0: Math.min(...ss), s1: Math.max(...ss), d: vout - b.H, ...(o.stub.mir != null ? { mir: o.stub.mir } : {}), ...(o.stub.endBlind ? { endBlind: true } : {}) }; A.blind.push([sd, b.stub.s0, b.stub.s1]); b.ring = ccw(o.stub.ring);
  }
  let secs: SecPl[] | null;
  const retry = !b.stub && !o.explore && !o.acuteEnds && !o.pocket, hard = retry && !coverable(b);   // hard: birinchi oʻtishda uch baribir kesiladi — toʻliq DP faqat oxirida, kerak boʻlsa
  const rs = retry ? o.resume : undefined;
  if (o.pocket) {
    // 22.12: yorugʻ choʻntakli yadro bilan — bino kesilmasdan yopilsagina (toʻgʻri binoda modul soni ±1 bilan ham)
    // 23.12 (tezlik): yadrolar soni kamaymaydigan yechim qidirilmaydi. Chuqur kvartira bilan chegara yoʻq — uch seksiyali reja lift ombori bilan ikkitaga tushishi mumkin
    secs = null;
    for (const dM of ch.arms.length === 1 ? [0, 1, -1] : [0]) {
      const b1 = buildOf(ch, dM ? { ...o, dM } : o), st = b1.arms[0].st; if (dM && (st < 3.0 - 1e-6 || st > 3.75 + 1e-6)) continue;
      b1.ring = b.ring; b1.skew = [skewAt(b1, 0), skewAt(b1, 1)]; b1.pocket = true; if (!o.deepOk) b1.maxSec = o.pocket; b1.loose = 1; b1.noDrop = true;
      try { secs = solve(b1); } catch { secs = null; }
      if (secs) { b = b1; break; }
    }
  } else if (rs) { b = rs.b; b.dropped = rs.dropped; b.built = rs.built; secs = rs.secs; }
  else try { secs = solve(b, hard); } catch { return null; }
  // 22.12 (egasi, L7: «bino uchi rejasiz qolmasin»): uch kesilgan (yoki reja chiqmagan) boʻlsa — qoʻshimcha imkoniyatlar bilan qayta; kamroq kesilsa olinadi
  const cutOf = (x: Bld) => (x.dropped ?? []).reduce((t, r) => t + r[1] - r[0], 0);
  if (retry && (!secs || cutOf(b) > 0.5)) {
    let cut = rs ? rs.cut : secs ? cutOf(b) : (o.maxDrop ?? Infinity) + 0.3;
    // toʻgʻri binoda modul soni ±1 ham: 48 m da 15 modul teng ikkiga boʻlinmaydi, 16 tasi (3,0 m) — ikkita 24 m li seksiya
    for (const dM of rs ? [] : ch.arms.length === 1 ? [0, 1, -1] : [0]) {
      const b1 = buildOf(ch, dM ? { ...o, dM } : o), st = b1.arms[0].st; if (dM && (st < 3.0 - 1e-6 || st > 3.75 + 1e-6)) continue;
      b1.ring = b.ring; b1.skew = [skewAt(b1, 0), skewAt(b1, 1)]; b1.loose = 1; b1.maxDrop = cut - 0.3;
      let s1: SecPl[] | null = null; try { s1 = solve(b1); } catch { s1 = null; }
      if (s1 && cutOf(b1) < cut - 0.3) { b = b1; secs = s1; cut = cutOf(b1); }
      if (cut < 0.3) break;
    }
    if (hard && cut >= 0.3 && o.quick) { o.quick.hit = true; o.quick.st = { b, secs, cut, dropped: b.dropped, built: b.built }; }
    else if (hard && cut >= 0.3) {
      const b1 = buildOf(ch, o); b1.ring = b.ring; b1.skew = [skewAt(b1, 0), skewAt(b1, 1)]; b1.maxDrop = Math.min(cut + 0.3, o.maxDrop ?? Infinity);
      let s1: SecPl[] | null = null; try { s1 = solve(b1); } catch { s1 = null; }
      if (s1 && cutOf(b1) <= cut + 0.3) { b = b1; secs = s1; cut = cutOf(b1); }
    }
  }
  let mir = false;
  if (secs) { let m: SecPl[] | null = null; try { m = mirrorTiling(b, secs); } catch { m = null; } if (m) { secs = m; mir = true; } }
  // 11.12 kech (egasi, 9-rasm: 84 × 18 — bitta haqiqiy seksiya + koʻzgusi): modullar soni toq boʻlsa bino teng ikkiga boʻlinmaydi —
  // modul ±1 (3,0–3,6 m oraligʻida) bilan koʻzgu yechim kamroq seksiya bersa, shu olinadi
  if (secs && !o.dM && !b.stub && ch.arms.length === 1 && !ch.nodes.length && !b.arms[0].blind.length && secs.length >= 2 && !b.dropped?.length && (!mir || secs.length >= 3)) {
    const span0 = b.arms[0].rb - b.arms[0].ra, n0 = Math.round(span0 / b.arms[0].st);
    for (const dM of [1, -1]) {
      const st = span0 / (n0 + dM); if (st < 3.0 - 1e-6 || st > 3.6 + 1e-6) continue;
      const b2 = buildOf(ch, { ...o, dM }); b2.ring = b.ring; b2.skew = [skewAt(b2, 0), skewAt(b2, 1)];
      let s2: SecPl[] | null = null; try { s2 = solve(b2); } catch { s2 = null; } if (!s2 || b2.dropped?.length) continue;
      let m2: SecPl[] | null = null; try { m2 = mirrorTiling(b2, s2); } catch { m2 = null; }
      if (m2 && m2.length < secs.length) { b = b2; secs = m2; mir = true; }
    }
  }
  // egasi 08.12: chokdan keyingi qoldiq seksiyaga (≥ 275 m², ≥ 4 kvartira) yetmasa — olib tashlanadi, oʻrniga bino uchi uzaytirilib
  // eng kichik seksiya quriladi (bino massivi ham shunga uzaytiriladi — tekshiruvda yoziladi)
  // egasi 09.12: qoldiq seksiyaga yetmasa — kesiladi (kichik L: 27×27 da 6 m, 30×24 da 5,6 m); uzaytirish faqat u kesishdan qisqa boʻlsa
  // (bino massivi kamroq oʻzgaradi: oʻtkir burchakli uzun L da ikki uchdan 30 m kesish oʻrniga 3,3 m uzaytirish)
  // 12.12 kech (egasi, 31-rasm 45 × 18: «bitta zina yetadigan normagacha olib kelasan, bitta seksiya boʻladi, qoʻshimcha zina kerak boʻlmaydi»):
  // toʻgʻri binoda ikki seksiya chiqsa — erkin uchdan 1–2 modul kesib bitta seksiyaga sigʻadimi (190-band: bitta zina ≤ 550 m²); sigʻsa — kesiladi
  let ownerCut = false;
  // 28 m dan baland — boʻlinish seksiya uzunligi chegarasidan (175-band), zina maydonidan emas: kesilmaydi
  if (secs && secs.length === 2 && !b.tall && !b.stub && ch.arms.length === 1 && !ch.nodes.length && !b.dropped?.length && o.extend !== false && !o.explore) {
    const a = b.arms[0], st = a.st, free0 = a.e0.kind === 'free', free1 = a.e1.kind === 'free', memo = new Map<string, Best>();
    // faqat bitta modul (egasi 31-rasmi: 1 modul kesildi) — koʻproq kesish bino massivini sezilarli oʻzgartiradi (50 × 15 dan 6,7 m)
    for (const [k0, k1] of [[0, 1], [1, 0]] as [number, number][]) {
      if ((k0 && !free0) || (k1 && !free1)) continue;
      const P0 = b.p0 + k0 * st, P1 = b.p1 - k1 * st, r = bestSection(b, P0, P1, memo, k0 > 0, k1 > 0);
      if (r) { b.dropped = ([[b.p0, P0], [P1, b.p1]] as [number, number][]).filter(q => q[1] - q[0] > 0.05); b.built = [P0, P1]; secs = [r[1]]; mir = false; ownerCut = true; break; }
    }
  }
  const cutLen = (b.dropped ?? []).reduce((t, r) => t + r[1] - r[0], 0);
  const over = !secs && o.maxDrop != null;      // kesish chegaradan oshadi — uzaytirish shu chegaradan qisqa boʻlsagina
  if (o.extend !== false && (b.dropped?.length || over) && !ownerCut) {
    const lost = over ? [] : b.dropped!, dS = lost.filter(r => r[0] < 1e-6).reduce((t, r) => t + r[1] - r[0], 0), dE = lost.filter(r => r[0] >= 1e-6).reduce((t, r) => t + r[1] - r[0], 0);
    // nomzodlar: koʻp tashlangan uchdan, keyin ikkinchisidan, keyin ikkalasidan — eng qisqa uzaytirish
    const cand: [number, number][] = [];
    for (let k = 1; k <= 8; k++) { if (dE >= dS) cand.push([0, k]); else cand.push([k, 0]); }
    for (let k = 1; k <= 8; k++) { if (dE >= dS) cand.push([k, 0]); else cand.push([0, k]); }
    for (let k = 1; k <= 4; k++) cand.push([k, k]);
    cand.sort((x, y) => x[0] + x[1] - y[0] - y[1]);
    // berk uch (qoʻshni binoga taqalgan) uzaytirilmaydi
    const free0 = b.arms[0].e0.kind === 'free', free1 = b.arms[b.arms.length - 1].e1.kind === 'free';
    for (const [ks, ke] of cand.filter(([ks, ke]) => ks + ke <= (o.maxExt ?? Infinity) && (ks + ke) * STEP0 < (over ? o.maxDrop! : cutLen) - 1e-6 && (!ks || free0) && (!ke || free1))) {
      const arms = ch.arms.map(a => ({ ...a })), a0 = arms[0], a1 = arms[arms.length - 1], ds = ks * STEP0, de = ke * STEP0;
      if (ds) { a0.o = add(a0.o, mul(a0.u, -ds)); a0.L += ds; }
      if (de) a1.L += de;
      const c2: Chain = { ...ch, arms }, b2 = buildOf(c2, o); b2.noDrop = true;
      let s2: SecPl[] | null = null; try { s2 = solve(b2); } catch { s2 = null; }
      if (s2 && s2.length) { b = b2; secs = s2; chain = c2; ext = { len: ds + de, at: ds >= de ? 'start' : 'end', ring: ccw(chainOutline(c2)) }; break; }
    }
  }
  // 11.12 (egasi, 60°·33 rasmi — «rasmda chizib koʻrsatdim»): oʻtkir burchak yadrosi bino uchidagi qanotda boʻlsa va zina + yorugʻlik
  // koridoridan keyin bino uchigacha kvartiraga yetmaydigan qoldiq (< 1 modul) qolsa — uch bir modulgacha uzaytiriladi, uch kvartira
  // («kvartirani bittaga suramiz»); kvartiralar maydoni ≥ 10 m² ortsa qabul qilinadi (chainext — koʻrib chiqish)
  if (o.extend !== false && secs?.length && !ext && !o.explore) {
    const net = (ss: SecPl[]) => ss.reduce((t, x) => t + x.flats.reduce((u, f) => u + absA(f.poly), 0), 0);
    for (const sec of secs) {
      const core = sec.core; if (core.kind !== 'J' || !core.var?.startsWith('Q')) continue;
      const ai = b.arms.findIndex(a => a.name === core.arm), arm = b.arms[ai]; if (ai < 0) continue;
      const vrB = core.var[1] === 'B', last = ai === b.arms.length - 1, first = ai === 0;
      if ((vrB && !last) || (!vrB && !first)) continue;
      const nd = b.nodes.find(n => n.kind === 'mi' && (vrB ? n.B === arm : n.A === arm)); if (!nd) continue;
      // qoldiq zina + yarim modulli yorugʻlik koridoridan keyin (toʻla choʻntak tanlangan boʻlsa ham — uzaytirilganda DP qayta tanlaydi)
      const used = arm.st * 1.5, left = Math.max(0, vrB ? arm.L - (nd.B.ra + used) : nd.A.rb - used);
      if ((vrB ? arm.L - (nd.B.ra + used) : nd.A.rb - used) < -0.05 || left > arm.st - 0.1) continue;
      // chiqiq (QMQ 2.01.03-19, 3.1.1) — DP ning chok qoidasi va yakuniy ax-T4d tekshiruvida (60°·33: +1,75 m dan keyin ham ≤ 6 m)
      const e = arm.st - left, freeE = vrB ? arm.e1.kind === 'free' : arm.e0.kind === 'free';
      if (!freeE || e < 0.3) continue;
      const arms = chain.arms.map(x => ({ ...x })), ds = vrB ? 0 : e, de = vrB ? e : 0, a0 = arms[0], a1 = arms[arms.length - 1];
      if (ds) { a0.o = add(a0.o, mul(a0.u, -ds)); a0.L += ds; }
      if (de) a1.L += de;
      // boshqa uchdagi kesish (masalan 60°·33 da A uchi 1,1 m) saqlanadi — noDrop emas
      const c2: Chain = { ...chain, arms }, b2 = buildOf(c2, o);
      let s2: SecPl[] | null = null; try { s2 = solve(b2); } catch { s2 = null; }
      if (s2 && s2.length && net(s2) > net(secs) + 10) { b = b2; secs = s2; chain = c2; ext = { len: e, at: ds ? 'start' : 'end', ring: ccw(chainOutline(c2)) }; }
      break;
    }
  }
  if (!secs || !secs.length) return null;
  // 23.12: koʻzgu bino — yarmi yechilib koʻchiriladi. U va E ning oʻrta qanotida modullar soni toq boʻlsa chok oʻrtaga tushmaydi — ±1 modul (3,0–3,6 m) bilan
  // ham sinaladi. Kvartiralar maydoni 4 % dan koʻp kamaysa, avvalgi (har xil qanotli) yechim qoladi
  let sym = !o.explore && !o.midM && secs.length > 1 ? symOf(b) : null;
  if (sym) {
    type Got = { b: Bld; sym: Sym; t: NonNullable<ReturnType<typeof symTiling>> };
    let got: Got | null = null, m: SecPl[] | null = null; const a = b.arms[(b.arms.length - 1) / 2] as Arm | undefined, net = (ss: SecPl[]) => ss.reduce((t, x) => t + x.net, 0);
    try {
      for (const midM of a && Math.round((a.rb - a.ra) / a.st) % 2 ? [0, 1, -1] : [0]) {
        const b2 = midM ? Object.assign(buildOf(chain, { ...o, midM }), { ring: b.ring, skew: b.skew, loose: b.loose, pocket: b.pocket, dropped: b.dropped, built: b.built, slow: b.slow }) : b, st = midM ? b2.arms[b.arms.indexOf(a!)].st : 0;
        if (midM && (st < 3.0 - 1e-6 || st > 3.6 + 1e-6)) continue;
        const y = midM ? symOf(b2) : sym, t = y && symTiling(b2, y, secs.length);
        if (y && t && (!got || t.n < got.t.n || (t.n === got.t.n && t.sc < got.t.sc - 1e-6))) got = { b: b2, sym: y, t };
      }
      m = got && got.t.secs();
    } catch { m = null; }
    if (got && m && net(m) > 0.96 * net(secs)) { b = got.b; secs = m; sym = got.sym; } else sym = null;
  }
  const conv = (secs: SecPl[]): ChainResult => {
    let ext2 = ext;
    const plan: RulePlan = { kind: 'ikki', stairs: [], lifts: [], liftDoors: [], mop: [], apts: [], sections: [], fireWalls: [], rest: [], rooms: [], corridorLen: 0, corridorW: CW };
    const info: ChainSec[] = [], joints: [XY, XY][] = [];
    secs.forEach((s, si) => {
      const c = s.core, lifts = c.zB ? zbLifts(b, c.zB) : c.lifts;
      // 11.12 21:52 (egasi, 2-rasm: «ozgina siljit va oʻqiga toʻgʻrila»): chokda kvartira va MOP devori chok oʻqida — seksiya chegarasidan
      // chok enining yarmi ichkarida (axes: chok oʻqi u1 − jw / 2). Qiya kesimdagi chok (mi) — oʻzgarmaydi
      const jh = b.chok && (o.jointW ?? 0) > 0 ? (o.jointW as number) / 2 : 0;
      const jc: ((p: XY) => number)[] = [];
      for (const [P, j] of [[s.P0, 0], [s.P1, 1]] as [number, number][]) {
        // 22.12: choksiz hisobda ikki yadro devorning ikki yonida boʻlsa (T: berk joydagi ikki lift bloki) — yoʻlaklar orasida ham devor (0,15 m) turadi
        const nb = secs[si + (j ? 1 : -1)], jv = jh || (nb && s.ends[j] === 'C' && nb.ends[1 - j] === 'C' ? 0.075 : 0); if (!jv) continue;
        if (Math.abs(P - (j === 0 ? b.p0 : b.p1)) < 1e-6 || b.nodes.some(n => n.kind === 'mi' && Math.abs(n.pX - P) < 1e-6)) continue;
        const a = j === 0 ? b.arms.find(x => x.p(0) - 1e-6 <= P && P < x.p(x.L) - 1e-6) : b.arms.find(x => x.p(0) + 1e-6 < P && P <= x.p(x.L) + 1e-6); if (!a) continue;
        const x = a.s_of(P); jc.push(j === 0 ? (p: XY) => a.sOfPt(p) - (x + jv) : (p: XY) => (x - jv) - a.sOfPt(p));
      }
      const jcut = (q: XY[]): XY[] => { let r = q; for (const f of jc) if (r.some(p => f(p) < -1e-6)) r = clipHp(r, f); return r; };
      // 12.12: seksiya MOP i (yoʻlak, xoll, tambur) — bitta boʻlak (eski generator va tahrirlagich shunday kutadi); birlashmasa — boʻlaklar
      const mop = mopUnion([...s.corr, ...c.lobby, ...c.tamb, ...s.xlobby].map(jcut).filter(q => q.length >= 3 && polyArea(q) > 0.05).map(toRing));
      const stairs = [c.stair ?? c.zB?.poly].filter((q): q is XY[] => !!q).map(toRing);
      const glz = c.lobby.filter(q => q.length >= 3 && s.glaze.some(([p1, p2]) => sharedLen(q, [p1, p2, p1]) > 0.3)).map(toRing);
      s.ends.forEach((e, j) => { if (e !== 'W') return; const a = j === 0 ? b.arms.find(x => x.p(0) - 1e-6 <= s.P0 && s.P0 < x.p(x.L) - 1e-6)! : b.arms.find(x => x.p(0) + 1e-6 < s.P1 && s.P1 <= x.p(x.L) + 1e-6)!, se = a.s_of(j === 0 ? s.P0 : s.P1), d = j === 0 ? 0.6 : -0.6; glz.push(toRing(a.box(Math.min(se, se + d), Math.max(se, se + d), -CE, CE))); });
      const apts: number[] = [];
      for (const f of s.flats) {
        const k = f.kind === 'S' || f.kind === '1x' ? 1 : f.kind === '2x' ? 2 : f.kind === '3x' ? 3 : 4, ring = toRing(jcut(f.poly));
        const ar = polyArea(ring), dr = armOf(b, f.door[0]).P(f.door[1], 0);
        apts.push(plan.apts.length);
        plan.apts.push({ rooms: k, ring, area: ar, door: dr, mods: [], wet: [], walls: [], wing: b.arms.findIndex(a => a.name === f.door[0]), sec: si, kFix: true, k0: k, ...(f.kind === 'S' ? { inner: { studio: true } } : {}), ...(f.through ? { endArm: true } : f.end ? { torets: true } : {}), ...(f.grown ? { grown: true } : {}), ...(f.hallDoor ? { hallDoor: f.hallDoor } : {}) });
      }
      for (const q0 of c.ombor) { const q = jcut(q0); if (q.length >= 3 && polyArea(q) > 0.3) plan.rooms.push({ ring: toRing(q), kind: 'ombor', sec: si, door: q[0] }); }
      for (const q0 of c.tex) { const q = jcut(q0); if (q.length >= 3 && polyArea(q) > 0.3) plan.rooms.push({ ring: toRing(q), kind: 'texnik', sec: si, door: q[0] }); }
      const corner = b.nodes.filter(nd => s.P0 + 1e-6 < nd.pX && nd.pX < s.P1 - 1e-6).map(nd => nd.k);
      plan.sections.push({ mop, stairs, lifts: lifts.map(l => toRing(l.q)), apts, corridorLen: s.corrLen, corner: corner.length > 0 && c.node != null,   /* 12.12: burchak seksiyasi — yadro tugunda (eski maʼno) */ ...(c.hall?.length ? { hall: c.hall.filter(q => q.length >= 3).map(toRing) } : {}), ...(c.entry ? { entry: [toRing(c.entry), ...(c.entry2 ? [toRing(c.entry2)] : [])] } : {}), ...(c.tamb.length ? { tambur: c.tamb.map(toRing) } : {}), ...(glz.length ? { glaze: glz } : {}) });
      plan.mop.push(...mop); plan.stairs.push(...stairs); plan.lifts.push(...lifts.map(l => toRing(l.q))); plan.liftDoors!.push(...lifts.map(l => l.door));
      plan.corridorLen = Math.max(plan.corridorLen, s.corrLen);   // har seksiya yoʻlagi alohida (yongʻin devori)
      info.push({ P0: s.P0, P1: s.P1, core: c.kind + (c.var ?? ''), net: Math.round(s.net), evac: Math.round(s.evac * 10) / 10, lim: s.lim, ends: s.ends, window: s.window, corner });
      // seksiyalar orasidagi yongʻin devori (chok)
      if (si < secs!.length - 1) {
        const P = s.P1, nd = b.nodes.find(n => n.kind === 'mi' && Math.abs(n.pX - P) < 1e-6);
        if (nd) { const u = nd.A.u; plan.fireWalls.push(toRing([add(nd.ic, mul(u, -0.05)), add(nd.O, mul(u, -0.05)), add(nd.O, mul(u, 0.05)), add(nd.ic, mul(u, 0.05))])); if (b.chok) joints.push([nd.ic, nd.O]); }
        else { const a = b.arms.find(a => a.p(0) - 1e-6 <= P && P <= a.p(a.L) + 1e-6)!, x = a.s_of(P), jw2 = b.chok && (o.jointW ?? 0) > 0 ? (o.jointW as number) / 2 : 0.05; plan.fireWalls.push(toRing(a.box(x - jw2, x + jw2, -b.H, b.H))); if (b.chok) joints.push([a.P(x, -b.H), a.P(x, b.H)]); }
      }
    });
    if (b.chok) plan.joints = joints;
    plan.gridCuts = b.nodes.map(nd => nd.kind === 'mi' ? [nd.ic, nd.O] as [XY, XY] : [nd.B.P(nd.B.ra, -b.H), nd.B.P(nd.B.ra, b.H)] as [XY, XY]);
    // egasi 08.12: qurilmagan qoldiq olib tashlanadi — reja qisqartirilgan kontur boʻyicha (texnik xona emas)
    // 11.12: bir uch uzaytirilib, boshqasi kesilgan boʻlsa (60°·33) — kontur ikkalasini ham koʻrsatadi
    if (b.dropped?.length) {
      const arms = chain.arms.map(a => ({ ...a })), a0 = arms[0], a1 = arms[arms.length - 1];
      for (const [q0, q1] of b.dropped) { const d = q1 - q0; if (q0 < 1e-6) { a0.o = add(a0.o, mul(a0.u, d)); a0.L -= d; } else a1.L -= d; }
      const ring = ccw(chainOutline({ ...chain, arms }));
      ext2 = ext2 ? { ...ext2, ring } : { len: -(b.dropped.reduce((t, r) => t + r[1] - r[0], 0)), at: b.dropped[0][0] < 1e-6 ? 'start' : 'end', ring };
    }
    // modul oʻqlari — fasad derazalari har modulda bittadan (layoutSection: axisLines boʻyicha)
    plan.axisLines = [];
    const modLines: [XY, XY][] = [];
    for (const a of b.arms) for (const x of a.axes()) if (x > a.ra + 0.05 || a.e0.kind !== 'node') if (x < a.rb - 0.05 || a.e1.kind !== 'node') modLines.push([a.P(x, -b.H), a.P(x, b.H)]);
    // kvartiralararo koʻndalang devorlar (bir uchi fasadda, fasadga tik) — modul chizigʻida boʻlmasa ham (burchak, qiya kesim)
    const R = b.outline, segD = (p: XY, a: XY, c: XY) => { const d = sub(c, a), L2 = dot(d, d) || 1, t = Math.max(0, Math.min(1, dot(sub(p, a), d) / L2)); return hyp(add(a, mul(d, t)), p); };
    const onEdge = (p: XY) => R.findIndex((a, i) => segD(p, a, R[(i + 1) % R.length]) < 0.15);
    for (const ap of plan.apts) for (let k = 0; k < ap.ring.length; k++) {
      const p = ap.ring[k], q = ap.ring[(k + 1) % ap.ring.length]; if (hyp(p, q) < 1) continue;
      const ep = onEdge(p), eq = onEdge(q), dq = unit(sub(q, p));
      if (ep < 0 && eq < 0) { if (hyp(p, q) < 1.5 || !b.arms.some(a => Math.abs(dot(dq, a.u)) < 0.05)) continue; }   // ichki koʻndalang devor (burchak kvadrati)
      else { const e = ep >= 0 ? ep : eq, ed = unit(sub(R[(e + 1) % R.length], R[e])); if (Math.abs(dot(dq, ed)) > 0.1) continue; }   // fasaddan (toʻla chuqurlikdagi ham)
      // bir chiziqdagi boshqa kesma boshqa toʻr boʻlagida boʻlishi mumkin — faqat ustma-ust tushganini tashlaymiz
      const ov = (u: XY, v: XY) => { const d = unit(sub(v, u)); if (Math.abs(cross(d, sub(p, u))) > 0.05 || Math.abs(cross(d, sub(q, u))) > 0.05) return false; const t0 = dot(sub(p, u), d), t1 = dot(sub(q, u), d), L = hyp(u, v); return Math.min(Math.max(t0, t1), L) - Math.max(Math.min(t0, t1), 0) > 0.5 * hyp(p, q); };
      if (!plan.axisLines.some(([u, v]) => ov(u, v))) plan.axisLines.push([p, q]);
    }
    // modul chiziqlari — devor yaqinida (< 1,2 m) boʻlmaganlari: devorsiz modul chizigʻi devorni oʻqdan siqib chiqarmasin va fasadda
    // < 1,2 m boʻlak qolmasin (facadeMods uni berk sanaydi — kvartira derazasi yoʻqoladi, 09.12)
    for (const [p, q] of modLines) { const d = unit(sub(q, p)); if (!plan.axisLines.some(([u, v]) => Math.abs(cross(d, unit(sub(v, u)))) < 0.05 && Math.abs(cross(d, sub(u, p))) < 1.2)) plan.axisLines.push([p, q]); }
    const dropped = (b.dropped ?? []).reduce((t, r) => t + r[1] - r[0], 0);
    return { plan, secs: info, dropped, chain, ...(ext2 ? { ext: ext2 } : {}) };
  };
  // 09.12 (egasi: «100 lab generatsiya»): burchak seksiyasi uchun barcha yaroqli variantlar (yadro × uchlar × naqsh × burchak boʻlinishi)
  if (o.explore) {
    const k = secs.findIndex(s => b.nodes.some(nd => s.P0 + 1e-6 < nd.pX && nd.pX < s.P1 - 1e-6 && nd.kind === 'mi' && nd.th < 90 - 1e-6));
    const kk = k >= 0 ? k : secs.findIndex(s => b.nodes.some(nd => s.P0 + 1e-6 < nd.pX && nd.pX < s.P1 - 1e-6));
    if (kk >= 0) {
      const s0 = secs[kk], tr = [0, 1].map(j => !s0.wall[j] && Math.abs((j ? s0.P1 : s0.P0) - (j ? b.p1 : b.p0)) > 1e-6);
      for (const tipOver of o.explore.tipOvers ?? [75]) {
        const got: [SecPl, string, string[]][] = [];
        b.explore = { tipOver, sink: (pl, desc, bad) => got.push([pl, desc, bad]) };
        try { bestSection(b, s0.P0, s0.P1, new Map(), tr[0], tr[1]); } finally { b.explore = undefined; }
        for (const [pl, desc, bad] of got) { const ss = secs.slice(); ss[kk] = pl; try { o.explore.onPlan(conv(ss), `${desc}|t${tipOver}`, bad); } catch { /* yaroqsiz */ } }
      }
    }
  }
  const all = secs, res = conv(all);
  if (!b.liftBuf && !b.stub) res.clear = idx => {
    b.clearLift = true;
    try {
      const got = all.map((s, i): Best => {
        if (!idx.includes(i) && !(sym && idx.includes(all.length - 1 - i))) return null;
        const tr = [0, 1].map(j => !s.wall[j] && Math.abs((j ? s.P1 : s.P0) - (j ? b.p1 : b.p0)) > 1e-6); let r: Best = null;
        for (const buf of [false, true]) { b.liftBuf = buf; b.tmemo = undefined; const x = bestSection(b, s.P0, s.P1, new Map(), tr[0], tr[1]); if (x && (!r || x[0] < r[0])) r = x; }
        return r;
      });
      if (!got.some(Boolean)) return null;
      // koʻzgu binoda juftlikdan yaxshisi — ikkala joyga
      return conv(all.map((s, i) => { const x = got[i], y = sym ? got[all.length - 1 - i] : null; return y && (!x || y[0] < x[0] - 1e-6) ? mirrorSec(b, y[1], sym!) : x ? x[1] : s; }));
    } catch { return null; } finally { b.liftBuf = b.clearLift = false; b.tmemo = undefined; }
  };
  return res;
}
