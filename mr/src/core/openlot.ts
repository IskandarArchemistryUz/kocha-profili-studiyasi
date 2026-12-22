/**
 * Ochiq (yer usti) avtoturargoh — alohida uchastkada toʻliq reja (09.12.2026, egasi: «yer usti parkovkalarini yaxshilab tahlil qil …
 * real oʻlchamlar, burilish radiuslari toʻgʻri chiqsin, vizual parkingga oʻxshasin; gradusiga qarab, daraxtli interval bilan,
 * qoplamasi beton, gazonli — variantlar ber»).
 *
 * Eski yoʻl (parking.layoutStalls + parkAccess) xatolari, shu modul tuzatadi:
 *   1) 60° / 45° qatorlarda boʻlak bir tomonlama (joylar bir tomonga qiya), lekin faqat bir uchidan ulangan edi — kirish uchi berk;
 *      endi qiya modul faqat ikki uchi ulanganda (halqa yoʻl) quriladi, boʻlakda yoʻnalish strelkasi;
 *   2) 90° boʻlakning berk uchida aylanib olish joyi yoʻq edi (SHNQ 2.05.07-24, 2-ilova 2-rasm) — endi berk uchda «choʻntak»;
 *   3) joylar uchastka chizigʻiga tegib turardi — endi chetdan bordyur va old osilma uchun margin (1-ilova 1-izoh: avtomobil oldi va
 *      toʻsiq orasida ≥ 0,7 m; ANDOZA 1,0 m, daraxtli variantda 2,0 m — koʻkalamzor tasma);
 *   4) yigʻuvchi va kirish yoʻli 5,5 m edi — endi ikki tomonlama yoʻl 6,0 m (boʻlak bilan bir xil, burilish turnOk boʻyicha).
 *
 * Sxemalar (eng koʻp joy beradigani tanlanadi):
 *   halqa  — uchastka chetidan halqa yoʻl (6 m), tashqi tomonida 90° joylar qatori (ixtiyoriy), ichida modul boʻlaklari ikki uchidan
 *            halqaga ulanadi (qiya modul uchun shart);
 *   tupik  — faqat 90°: boʻlaklar bir uchidan yigʻuvchiga ulanadi, ikkinchi uchida aylanib olish choʻntagi.
 * Variantlar: modul (90° / 60° / 45°), daraxt orolchalari har N joydan keyin va qator uchlarida, qatorlar orasida yashil tasma,
 * qoplama (asfalt / beton plitka / gazon panjara — joylarda).
 */
import type { XY } from './geo';
import { lotM2, lotSrc } from './mlpark';
import { PARK_MOD, type ParkModule, type Obstacle } from './parking';
import { insetRobust } from './offset';
import { turnOk, TURN_R_OUT } from './parkplan';
import polygonClipping, { type Polygon } from 'polygon-clipping';

export type LotCover = 'asfalt' | 'beton' | 'gazon';
export interface LotOpts {
  mod: ParkModule;
  /** daraxt orolchasi har N joydan keyin (0 — orolchasiz); orolcha qator uchlarida ham */
  trees: number;
  /** orqama-orqa qatorlar orasida yashil tasma (2 m, daraxtlar har 7,5 m) */
  strip?: boolean;
  cover: LotCover;
  /** uchastka chetidan joygacha, m (yoʻq boʻlsa: daraxtli variantda 2,0, aks holda 1,0 — ANDOZA) */
  margin?: number;
  /** koʻchaga chiqish qirrasi (A indeks); yoʻq boʻlsa — eng uzun qirra */
  exitEdge?: number;
  /** 10.12: chiqish shu nuqtaga eng yaqin qirrada (koʻcha tomoni; exitEdge dan ustun — qirralar tartibi norm() da oʻzgarishi mumkin) */
  exitAt?: XY;
  obstacles?: Obstacle[];
  /** sxema: avto — eng koʻp joy beradigani; halqa / tupik — majburan */
  scheme?: 'avto' | 'halqa' | 'tupik' | 'ulangan';
}
export interface LotTree { p: XY; r: number }
export interface OpenLot {
  scheme: 'halqa' | 'tupik' | 'ulangan';
  mod: ParkModule; angle: number;
  stalls: XY[][];
  /** manevr boʻlaklari (joylar orasida) */
  aisles: XY[][];
  /** halqa / yigʻuvchi yoʻl boʻlaklari */
  drive: XY[][];
  /** kirish-chiqish yoʻli (koʻchadan) */
  entry: XY[];
  exit: XY;
  /** berk uchdagi aylanib olish choʻntaklari */
  turns: XY[][];
  islands: XY[][]; strips: XY[][]; trees: LotTree[];
  /** burilish burchaklari: ichki burchakda yoʻlga qoʻshiladigan qayrilma (bordyur radiusi), tashqi burchakda yoʻldan olinib koʻkalamzorga
   *  beriladigan boʻlak (tashqi radius — avtomobil izi R 6,2 m + 0,5 m) */
  fillets: XY[][]; corners: XY[][];
  /** koʻrsatish uchun: avtomobil tashqi izi yoylari (R 6,2 m) */
  sweeps: XY[][];
  /** strelkalar: [boshi, uchi] (ikki tomonlama boʻlakda — ikkita qarama-qarshi) */
  arrows: [XY, XY][];
  /** boʻlak bir tomonlamami (qiya modul) — aisles indeksi boʻyicha */
  oneWay: boolean[];
  n: number;
  /** nogironlar joylari (411-band, ≥ 5 %, ≥ 1) — kirishga eng yaqinlari, stalls indeksi */
  acc: number[];
  area: { site: number; paved: number; stalls: number; green: number; grid: number };
  m2PerStall: number;
  notes: string[];
}

// ---------- geometriya ----------
const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const sArea = (r: XY[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const aOf = (r: XY[]) => Math.abs(sArea(r));
const inside = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
function segD(p: XY, a: XY, b: XY): number { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
const ringD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, segD(p, r[i], r[(i + 1) % r.length])); return d; };
const cross = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const segX = (a: XY, b: XY, c: XY, d: XY) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
/** qavariq toʻrtburchak q butunlay r ichida (uchlari 2 sm markazga surilib), qirralari r ni kesmaydi */
const BB = new WeakMap<XY[], number[]>();
const bbOf = (r: XY[]) => { let b = BB.get(r); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of r) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } BB.set(r, b); } return b; };
function within(q: XY[], r: XY[]): boolean {
  const B = bbOf(r); if (q.some(p => p[0] < B[0] - 0.05 || p[0] > B[2] + 0.05 || p[1] < B[1] - 0.05 || p[1] > B[3] + 0.05)) return false;   // tez rad (uchlar 2 sm ichkariga suriladi — 5 sm zaxira)
  const c = cen(q);
  if (!q.every(p => { const l = dist(p, c) || 1; return inside([p[0] + (c[0] - p[0]) * 0.02 / l, p[1] + (c[1] - p[1]) * 0.02 / l], r); })) return false;
  const qs = q.map(p => { const l = dist(p, c) || 1; return [p[0] + (c[0] - p[0]) * 0.02 / l, p[1] + (c[1] - p[1]) * 0.02 / l] as XY; });
  for (let i = 0; i < qs.length; i++) for (let j = 0; j < r.length; j++) if (segX(qs[i], qs[(i + 1) % qs.length], r[j], r[(j + 1) % r.length])) return false;
  return true;
}
/** ikki qavariq koʻpburchak ichkarisi kesishadimi (SAT, 2 sm tolerantlik) */
export function convexHit(a: XY[], b: XY[], tol = 0.02): boolean {
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], l = dist(p, q) || 1, n: XY = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
    const A = a.map(x => x[0] * n[0] + x[1] * n[1]), B = b.map(x => x[0] * n[0] + x[1] * n[1]);
    if (Math.max(...A) <= Math.min(...B) + tol || Math.max(...B) <= Math.min(...A) + tol) return false;
  }
  return true;
}
const hitsObs = (q: XY[], obs: Obstacle[]) => obs.some(o => q.some(p => inside(p, o.ring) || (o.buf > 0 && ringD(p, o.ring) < o.buf)) || o.ring.some(p => inside(p, q)) || inside(cen(q), o.ring));
/** CCW halqa, juda qisqa qirralarsiz */
function norm(r: XY[]): XY[] {
  const o = sArea(r) < 0 ? r.slice().reverse() : r.slice(), out: XY[] = [];
  for (const p of o) if (!out.length || dist(out[out.length - 1], p) > 0.05) out.push(p);
  if (out.length > 2 && dist(out[0], out[out.length - 1]) < 0.05) out.pop();
  // bir chiziqdagi uchlar
  return out.filter((p, i) => { const a = out[(i - 1 + out.length) % out.length], b = out[(i + 1) % out.length]; return Math.abs(cross(a, p, b)) > 1e-3 * dist(a, b); });
}
/** miter ofset (ichkariga d): uchlar mosligi saqlanadi; qirra yoʻnalishi teskari boʻlsa yoki yoʻqolsa — null */
export function miter(r: XY[], d: number): XY[] | null {
  const n = r.length, out: XY[] = [];
  for (let i = 0; i < n; i++) {
    const a = r[(i - 1 + n) % n], b = r[i], c = r[(i + 1) % n];
    const e1: XY = [b[0] - a[0], b[1] - a[1]], e2: XY = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2);
    const n1: XY = [-e1[1] / l1, e1[0] / l1], n2: XY = [-e2[1] / l2, e2[0] / l2];
    const p1: XY = [a[0] + n1[0] * d, a[1] + n1[1] * d], p2: XY = [b[0] + n2[0] * d, b[1] + n2[1] * d];
    const den = e1[0] * e2[1] - e1[1] * e2[0];
    if (Math.abs(den) < 1e-9) { out.push([b[0] + n1[0] * d, b[1] + n1[1] * d]); continue; }
    const t = ((p2[0] - p1[0]) * e2[1] - (p2[1] - p1[1]) * e2[0]) / den;
    out.push([p1[0] + e1[0] * t, p1[1] + e1[1] * t]);
  }
  for (let i = 0; i < n; i++) {
    const a = r[i], b = r[(i + 1) % n], p = out[i], q = out[(i + 1) % n];
    if ((b[0] - a[0]) * (q[0] - p[0]) + (b[1] - a[1]) * (q[1] - p[1]) <= 0.25 * dist(a, b)) return null;
    if (dist(p, q) < 1) return null;
  }
  return sArea(out) > 1 ? out : null;
}

// ---------- modul ----------
export interface Mod { W: number; L: number; A: number; deg: number; d: number; p: number; mw: number; a: number; par: boolean }
export function modOf(mod: ParkModule): Mod {
  const M = PARK_MOD[mod], a = M.deg * Math.PI / 180, par = M.deg === 0;
  const d = par ? M.W : M.L * Math.sin(a) + M.W * Math.cos(a), p = par ? M.L : M.W / Math.sin(a);
  return { W: M.W, L: M.L, A: M.A, deg: M.deg, d, p, mw: 2 * d + M.A, a, par };
}
/** ikki tomonlama yoʻl (halqa, yigʻuvchi, kirish) eni — ANDOZA: 90° boʻlak bilan bir xil 6,0 m; burilish turnOk(6, boʻlak) bilan tekshiriladi */
export const DRIVE_W = 6.0;
/** orolcha (daraxt) — bitta joy oʻrni; yashil tasma eni; tasmada daraxt qadami; toj radiusi — ANDOZA */
export const STRIP_W = 2.0, STRIP_STEP = 7.5, CROWN_R = 2.6;
/** chiqish qirra burchagidan ≥ 20 m (ShNQ 2.07.01-23, 414-band: mahalliy koʻcha chorrahasidan 20 m; burchak — chorraha deb, TAXMIN) */
export const EXIT_GAP = 20;

interface Rows { stalls: XY[][]; islands: XY[][]; aisles: XY[][]; aisleEnds: { a: XY[]; lo: boolean; hi: boolean }[]; strips: XY[][]; trees: LotTree[] }

/** Frame: U — boʻlak boʻylab, V — unga tik */
function fr(ang: number) {
  const U: XY = [Math.cos(ang), Math.sin(ang)], V: XY = [-U[1], U[0]];
  return { U, V, loc: (p: XY): XY => [p[0] * U[0] + p[1] * U[1], p[0] * V[0] + p[1] * V[1]], glob: (u: number, v: number): XY => [u * U[0] + v * V[0], u * U[1] + v * V[1]] };
}

/** qatordagi joylar ketma-ketligi: orolcha — uchlarda va har N joydan keyin (N = 0 — orolchasiz) */
function islandMask(m: number, N: number): boolean[] {
  const out = new Array(m).fill(false); if (!N || m < 3) return out;
  out[0] = true; out[m - 1] = true;
  let run = 0; for (let t = 1; t < m - 1; t++) { if (run >= N) { out[t] = true; run = 0; } else run++; }
  // oxirgi uchidan oldin juda kalta qoldiq (1 joy) boʻlsa ham qoladi — real parkovkada ham shunday
  return out;
}

/**
 * Ichki modul boʻlaklari: R maydonda (lokal U, V), har modul — qator + boʻlak + qator; strip boʻlsa modullar orasida yashil tasma.
 * ext: boʻlak uchlarini R chegarasidan tashqariga (halqa yoʻlga) uzaytirish; deadLo/Hi: qaysi uchi ulanmaydi (tupik) — choʻntak.
 */
function rows(R: XY[], obs: Obstacle[], M: Mod, ang: number, off: number, o: LotOpts, connect: (u: number, vLo: number, vHi: number, dir: -1 | 1) => number | null, both = false): Rows {
  const F = fr(ang), L = R.map(F.loc);
  const u0 = Math.min(...L.map(p => p[0])), u1 = Math.max(...L.map(p => p[0])), v0 = Math.min(...L.map(p => p[1])), v1 = Math.max(...L.map(p => p[1]));
  const { d, p, A, a, par } = M, gap = o.strip ? STRIP_W : 0;
  const out: Rows = { stalls: [], islands: [], aisles: [], aisleEnds: [], strips: [], trees: [] };
  const stall = (us: number, ve: number, side: number): XY[] => {
    if (par || M.deg === 90) return [[us, ve], [us + p, ve], [us + p, ve + side * d], [us, ve + side * d]].map(q => F.glob(q[0], q[1]));
    const e: XY = [Math.cos(a), side * Math.sin(a)], f: XY = [Math.sin(a), -side * Math.cos(a)], s: XY = [us, ve];
    const c1: XY = [s[0] + f[0] * M.W, s[1] + f[1] * M.W];
    const pts: XY[] = [s, c1, [c1[0] + e[0] * M.L, c1[1] + e[1] * M.L], [s[0] + e[0] * M.L, s[1] + e[1] * M.L]];
    const dv = Math.min(...pts.map(q => side * (q[1] - ve)));
    return pts.map(q => F.glob(q[0], q[1] - side * dv));
  };
  const okQ = (q: XY[]) => within(q, R) && !hitsObs(q, obs);
  const nU = Math.floor((u1 - u0) / p + 1e-6);
  let prevTop: { lo: number; hi: number } | null = null;
  for (let vb = v0 + off; vb + d + A <= v1 + 1e-6; vb += M.mw + gap) {
    const aLo = vb + d, aHi = aLo + A;
    const cell = (i: number) => [[u0 + i * p, aLo], [u0 + (i + 1) * p, aLo], [u0 + (i + 1) * p, aHi], [u0 + i * p, aHi]].map(q => F.glob(q[0], q[1])) as XY[];
    const okA: boolean[] = []; for (let i = 0; i < nU; i++) okA.push(okQ(cell(i)));
    let any = false;
    for (let i = 0; i < nU;) {
      if (!okA[i]) { i++; continue; }
      let j = i; while (j + 1 < nU && okA[j + 1]) j++;
      // boʻlak uchlari: ulanadimi
      const uA = u0 + i * p, uB = u0 + (j + 1) * p;
      const eLo = connect(uA, aLo, aHi, -1), eHi = connect(uB, aLo, aHi, 1);
      // qiya modul: bir tomonlama — ikki uchi ham ulangan boʻlishi shart; 90°: kamida bir uchi
      if ((M.deg !== 90 && !par) || both ? (eLo == null || eHi == null) : (eLo == null && eHi == null)) { i = j + 1; continue; }
      // berk uchda (90°) aylanib olish choʻntagi: oxirgi katakning bir tomonidagi joy olinmaydi (2-ilova 2-rasm)
      const sides: { side: number; ks: number[] }[] = [];
      for (const side of [-1, 1]) {
        const ks: number[] = [];
        for (let k = i; k <= j; k++) { const q = stall(u0 + k * p, side < 0 ? aLo : aHi, side); if (okQ(q)) ks.push(k); }
        sides.push({ side, ks });
      }
      const pocket = (k: number, side: number) => sides.find(s => s.side === side)!.ks.includes(k);
      const turnsHere: XY[][] = [];
      // berk uch: uchdagi joysiz kataklar boʻlakdan olib tashlanadi, birinchi joyli katakdagi joy — aylanib olish choʻntagi
      const has = (k: number) => pocket(k, 1) || pocket(k, -1);
      let ia = i, jb = j;
      if (eLo == null) { while (ia <= jb && !has(ia)) ia++; if (ia <= jb) { const sd = pocket(ia, 1) ? 1 : -1, t = sides.find(x => x.side === sd)!; t.ks.splice(t.ks.indexOf(ia), 1); turnsHere.push(stall(u0 + ia * p, sd > 0 ? aHi : aLo, sd)); } }
      if (eHi == null) { while (jb >= ia && !has(jb)) jb--; if (jb >= ia) { const sd = pocket(jb, 1) ? 1 : -1, t = sides.find(x => x.side === sd)!; t.ks.splice(t.ks.indexOf(jb), 1); turnsHere.push(stall(u0 + jb * p, sd > 0 ? aHi : aLo, sd)); } }
      let got = 0; const s0 = out.stalls.length, i0 = out.islands.length, t0 = out.trees.length;
      for (const { side, ks } of sides) {
        // ketma-ket segmentlar
        for (let s = 0; s < ks.length;) {
          let e = s; while (e + 1 < ks.length && ks[e + 1] === ks[e] + 1) e++;
          const seg = ks.slice(s, e + 1), mask = islandMask(seg.length, o.trees);
          seg.forEach((k, t) => {
            const q = stall(u0 + k * p, side < 0 ? aLo : aHi, side);
            if (mask[t]) { out.islands.push(q); out.trees.push({ p: cen(q), r: CROWN_R }); } else { out.stalls.push(q); got++; }
          });
          s = e + 1;
        }
      }
      if (got < 4) { out.stalls.length = s0; out.islands.length = i0; out.trees.length = t0; i = j + 1; continue; }   // 4 joydan kam — kalta tarmoq boʻlak qurilmaydi (real rejada ham)
      any = true;
      const uLo = eLo ?? u0 + ia * p, uHi = eHi ?? u0 + (jb + 1) * p;
      const aq = [[uLo, aLo], [uHi, aLo], [uHi, aHi], [uLo, aHi]].map(q => F.glob(q[0], q[1])) as XY[];
      out.aisles.push(aq); out.aisleEnds.push({ a: aq, lo: eLo != null, hi: eHi != null });
      (out as Rows & { turns?: XY[][] }).turns = [...((out as Rows & { turns?: XY[][] }).turns ?? []), ...turnsHere];
      i = j + 1;
    }
    // yashil tasma: oldingi modulning yuqori qatori va bu modulning pastki qatori orasida
    if (any && o.strip && prevTop) {
      const sLo = vb - gap, sHi = vb, cand: XY[][] = [];
      for (let i = 0; i < nU; i++) { const q = [[u0 + i * p, sLo], [u0 + (i + 1) * p, sLo], [u0 + (i + 1) * p, sHi], [u0 + i * p, sHi]].map(x => F.glob(x[0], x[1])) as XY[]; if (okQ(q)) cand.push(q); }
      // ketma-ket kataklarni birlashtirish
      if (cand.length) {
        const P = cand.map(q => F.loc(cen(q))[0]).sort((x, y) => x - y);
        for (let s = 0; s < P.length;) {
          let e = s; while (e + 1 < P.length && P[e + 1] - P[e] < p + 0.01) e++;
          const ua = P[s] - p / 2, ub = P[e] + p / 2;
          out.strips.push([[ua, sLo], [ub, sLo], [ub, sHi], [ua, sHi]].map(x => F.glob(x[0], x[1])) as XY[]);
          for (let u = ua + STRIP_STEP / 2; u < ub - 1; u += STRIP_STEP) out.trees.push({ p: F.glob(u, (sLo + sHi) / 2), r: CROWN_R });
          s = e + 1;
        }
      }
    }
    if (any) prevTop = { lo: aHi, hi: aHi + d };
  }
  return out;
}

/** perimetr qatori: S qirrasi boʻylab 90° joylar (S va S−d tasmasi ichida), har qirrada eng koʻp beradigan siljish */
function perimeterRow(S: XY[], O1: XY[], obs: Obstacle[], o: LotOpts, block: XY[][]): { stalls: XY[][]; islands: XY[][]; trees: LotTree[] } {
  const M = modOf('p90'), out = { stalls: [] as XY[][], islands: [] as XY[][], trees: [] as LotTree[] };
  for (let i = 0; i < S.length; i++) {
    const a = S[i], b = S[(i + 1) % S.length], L = dist(a, b); if (L < M.p) continue;
    const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: XY = [-u[1], u[0]], strip = [a, b, O1[(i + 1) % S.length], O1[i]];
    let best: XY[][] = [];
    for (let sh = 0; sh < M.p - 1e-6; sh += 0.5) {
      const qs: XY[][] = [];
      for (let t = sh; t + M.p <= L + 1e-6; t += M.p) {
        const P = (tt: number, w: number): XY => [a[0] + u[0] * tt + n[0] * w, a[1] + u[1] * tt + n[1] * w];
        const q = [P(t, 0), P(t + M.p, 0), P(t + M.p, M.d), P(t, M.d)];
        if (within(q, strip) && within(q, S) && !hitsObs(q, obs) && !block.some(k => convexHit(q, k))) qs.push(q);
      }
      if (qs.length > best.length) best = qs;
    }
    // ketma-ket segmentlar boʻyicha orolchalar
    for (let s = 0; s < best.length;) {
      let e = s; while (e + 1 < best.length && dist(best[e + 1][0], best[e][1]) < 0.05) e++;
      const seg = best.slice(s, e + 1), mask = islandMask(seg.length, o.trees);
      seg.forEach((q, t) => { if (mask[t]) { out.islands.push(q); out.trees.push({ p: cen(q), r: CROWN_R }); } else out.stalls.push(q); });
      s = e + 1;
    }
  }
  return out;
}

const segDist = (q: XY, a: XY, b: XY) => { const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / L2)) : 0; return dist(q, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); };
/** 10.12: q koʻcha tomonidagi qirrada (exitAt ga eng yaqin qirra) emasmi — exitAt boʻlmasa hamisha false */
function offExit(A: XY[], o: LotOpts, q: XY): boolean {
  if (!o.exitAt) return false;
  let bi = 0, bd = Infinity; A.forEach((a, i) => { const d = segDist(o.exitAt!, a, A[(i + 1) % A.length]); if (d < bd) { bd = d; bi = i; } });
  return segDist(q, A[bi], A[(bi + 1) % A.length]) > 0.5;
}
/** chiqish nuqtasi: A ning qirrasida, burchaklardan ≥ EXIT_GAP; eng uzun (yoki berilgan) qirradan boshlab */
function exitCands(A: XY[], o: LotOpts): { i: number; q: XY; n: XY }[] {
  const md = (i: number) => { const a = A[i], b = A[(i + 1) % A.length], L = dist(a, b), t = L ? Math.max(0, Math.min(1, ((o.exitAt![0] - a[0]) * (b[0] - a[0]) + (o.exitAt![1] - a[1]) * (b[1] - a[1])) / (L * L))) : 0; return dist(o.exitAt!, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); };
  const idx = A.map((_, i) => i).sort((x, y) => (o.exitAt ? md(x) - md(y) : 0) || (o.exitEdge === x ? -1 : o.exitEdge === y ? 1 : 0) || dist(A[(y + 1) % A.length], A[y]) - dist(A[(x + 1) % A.length], A[x]));
  const out: { i: number; q: XY; n: XY }[] = [];
  for (const i of idx) {
    const a = A[i], b = A[(i + 1) % A.length], L = dist(a, b); if (L < 2 * EXIT_GAP + DRIVE_W) continue;
    const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: XY = [-u[1], u[0]];
    for (const t of [0.5, 0.3, 0.7, 0.15, 0.85]) { const tt = Math.max(EXIT_GAP + DRIVE_W / 2, Math.min(L - EXIT_GAP - DRIVE_W / 2, t * L)); out.push({ i, q: [a[0] + u[0] * tt, a[1] + u[1] * tt], n }); }
  }
  return out;
}
const band = (p: XY, dir: XY, len: number, w: number): XY[] => { const n: XY = [-dir[1] * w / 2, dir[0] * w / 2]; return [[p[0] + n[0], p[1] + n[1]], [p[0] + dir[0] * len + n[0], p[1] + dir[1] * len + n[1]], [p[0] + dir[0] * len - n[0], p[1] + dir[1] * len - n[1]], [p[0] - n[0], p[1] - n[1]]]; };

const pip = (q: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > q[1]) !== (yj > q[1]) && q[0] < (xj - xi) * (q[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
function finish(A: XY[], lot0: Omit<OpenLot, 'acc' | 'area' | 'm2PerStall' | 'notes' | 'n' | 'fillets' | 'corners' | 'sweeps'>, o: LotOpts, round = false): OpenLot {
  // daraxtlar: bir-biriga 4 m dan yaqin boʻlsa — bittasi (orolcha daraxti ustun; tasmadagilar orolcha yonida tushiriladi)
  let lot = lot0; const tr: LotTree[] = [];
  // 10.12 (egasi: «sudraganda sahna qotmasin»): 4 m toʻr bilan — har nomzodda n² taqqoslash edi (katta daraxtli rejada ~0,3 s)
  { const G = new Map<string, LotTree[]>(), key = (i: number, j: number) => i + ',' + j;
    for (const t of lot.trees) { const i = Math.floor(t.p[0] / 4), j = Math.floor(t.p[1] / 4); let near = false;
      for (let di = -1; di <= 1 && !near; di++) for (let dj = -1; dj <= 1 && !near; dj++) near = (G.get(key(i + di, j + dj)) ?? []).some(x => dist(x.p, t.p) < 4);
      if (!near) { tr.push(t); const k = key(i, j); G.set(k, [...(G.get(k) ?? []), t]); } } }
  lot = { ...lot, trees: tr };
  // burilish burchaklari (faqat yakuniy rejada — tanlov paytida tezlik uchun hisoblanmaydi)
  const rc = round ? roundCorners(A, [...lot.drive, ...lot.aisles, lot.entry, ...lot.turns], lot.stalls, [...lot.islands, ...lot.strips], o.obstacles ?? []) : { fillets: [], corners: [], sweeps: [], cut: new Map<number, XY[]>() };
  if (rc.cut.size) { const soft = [...lot.islands, ...lot.strips].map((q, i) => rc.cut.get(i) ?? q); lot = { ...lot, islands: soft.slice(0, lot.islands.length), strips: soft.slice(lot.islands.length) }; }
  // 10.12 (egasi skrinshotda: «bu joylarga mashina kira olmaydi»): joy oldida yoʻlak boʻlishi shart — joyning biror qirrasi butun eni
  // boʻyicha yoʻlakka (boʻlak, halqa, kirish, qayrilma; burchakdagi koʻkalamzor boʻlagidan tashqari) ochilsin va oldida boʻlak
  // chuqurligining yarmicha yoʻl boʻlsin; aks holda joy olib tashlanadi (burchakdagi va qiya chetdagi berk joylar)
  // 10.12 (2-tur, egasi: «bu yashil joyda nega mashina joylanmagan, sigʻmaydimi?»): qatorlardan keyin boʻsh qolgan yerga — yoʻl chetidan
  // tik (90°) qoʻshimcha joylar: uchastka (chekinish ichida) ichida, yoʻl, joy, orolcha va burchak koʻkalamzoriga tegmasa;
  // 413-band chegarasidan (joy boshiga ≥ 25 / 35 m²) oshmaydi. Kirish tekshiruvi pastda ularga ham qoʻllanadi
  let added = 0;
  if (round && lot.mod === 'p90' && !o.trees && !o.strip) {   // daraxtli / tasmali variantda orolcha maromi buzilmasin
    const An = norm(A), mg = o.margin ?? (o.trees || o.strip ? 2.0 : 1.0), S = miter(An, mg) ?? insetRobust(An, mg);
    const cap = Math.floor((aOf(A) - (o.obstacles ?? []).reduce((t, b) => t + aOf(b.ring), 0)) / lotM2(!!(o.trees || o.strip)) + 1e-9);
    if (S && lot.stalls.length < cap) {
      const W = PARK_MOD.p90.W, Ls = PARK_MOD.p90.L, ways = [...lot.drive, ...lot.aisles];
      const occ: XY[][] = [...ways, lot.entry, ...lot.turns, ...rc.fillets, ...lot.stalls, ...lot.islands, ...lot.strips, ...rc.corners, ...(o.obstacles ?? []).map(b => b.ring)];
      const bb = (q: XY[]) => [Math.min(...q.map(p => p[0])), Math.min(...q.map(p => p[1])), Math.max(...q.map(p => p[0])), Math.max(...q.map(p => p[1]))];
      const boxes = occ.map(bb);
      const free = (R: XY[]) => { const c = cen(R), b = bb(R), smp = [...R.map(p => [p[0] + (c[0] - p[0]) * 0.04, p[1] + (c[1] - p[1]) * 0.04] as XY), ...R.map((p, i) => { const q = R[(i + 1) % 4]; return [(p[0] + q[0]) / 2 * 0.96 + c[0] * 0.04, (p[1] + q[1]) / 2 * 0.96 + c[1] * 0.04] as XY; }), c];
        if (!smp.every(q => pip(q, S))) return false;
        // 30-jadval: binodan bufer (toʻsiq buf)
        for (const ob of o.obstacles ?? []) if (ob.buf > 0 && R.some(q => ob.ring.some((x, j) => segD(q, x, ob.ring[(j + 1) % ob.ring.length]) < ob.buf) || pip(q, ob.ring))) return false;
        const Rs = R.map(p => [p[0] + (c[0] - p[0]) * 0.04, p[1] + (c[1] - p[1]) * 0.04] as XY);
        for (let k = 0; k < occ.length; k++) { const B = boxes[k]; if (B[0] > b[2] || B[2] < b[0] || B[1] > b[3] || B[3] < b[1]) continue;
          if (smp.some(q => pip(q, occ[k])) || occ[k].some(q => pip(q, Rs))) return false; }
        return true; };
      for (const w of ways) { const c = cen(w); for (let i = 0; i < w.length && lot.stalls.length + added < cap; i++) {
        const a = w[i], b = w[(i + 1) % w.length], L = dist(a, b); if (L < 2 * W) continue;
        // faqat reja toʻriga parallel / tik qirralar (qiya chetga qiyshiq joy qoʻyilmaydi)
        const dA = ((Math.atan2(b[1] - a[1], b[0] - a[0]) - lot.angle) % (Math.PI / 2) + Math.PI) % (Math.PI / 2); if (Math.min(dA, Math.PI / 2 - dA) > 0.03) continue;
        const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let nv: XY = [-u[1], u[0]];
        const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if ((m[0] - c[0]) * nv[0] + (m[1] - c[1]) * nv[1] < 0) nv = [-nv[0], -nv[1]];
        for (let t = 0; t + W <= L + 1e-6 && lot.stalls.length + added < cap; t += W) {
          const p: XY = [a[0] + u[0] * t + nv[0] * 0.02, a[1] + u[1] * t + nv[1] * 0.02];
          const R: XY[] = [p, [p[0] + u[0] * W, p[1] + u[1] * W], [p[0] + u[0] * W + nv[0] * Ls, p[1] + u[1] * W + nv[1] * Ls], [p[0] + nv[0] * Ls, p[1] + nv[1] * Ls]];
          if (free(R)) { occ.push(R); boxes.push(bb(R)); lot = { ...lot, stalls: [...lot.stalls, R] }; added++; }
        } } }
    }
  }
  let dead = 0;
  if (round && lot.stalls.length) {
    const road = [...lot.drive, ...lot.aisles, lot.entry, ...lot.turns, ...rc.fillets], soft = rc.corners, Ad = PARK_MOD[lot.mod].A, sq = PARK_MOD[lot.mod].deg === 90 || PARK_MOD[lot.mod].deg === 0, th = (90 - PARK_MOD[lot.mod].deg) * Math.PI / 180, d0 = sq ? 0.8 : 0.5 + PARK_MOD[lot.mod].W / 2 * Math.tan(th);
    const onRoad = (q: XY) => road.some(r => pip(q, r)) && !soft.some(r => pip(q, r));
    const ok = (S: XY[]) => { const c = cen(S); return S.some((a, i) => { const b = S[(i + 1) % S.length], L = dist(a, b); if (L < 2) return false;
      const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let nv: XY = [-u[1], u[0]];
      if ((m[0] - c[0]) * nv[0] + (m[1] - c[1]) * nv[1] < 0) nv = [-nv[0], -nv[1]];
      const at = (t: number, d: number): XY => [a[0] + u[0] * t + nv[0] * d, a[1] + u[1] * t + nv[1] * d];
      // 90° — joy eni boʻyicha toʻliq ochiq; qiya joy (aylantirilgan toʻrtburchak) uchlari va yoʻlak orasida uchburchak qoladi — oʻrtasi boʻyicha
      // 10.12 (2-tur, egasi: burchak yonidagi chetki joylar ham kirib boʻlmaydi): 90° / parallel — joy oldida butun eni × boʻlak chuqurligi
      // yoʻl boʻlsin; yon tomonlarda ham yoʻl toʻgʻri davom etsin (bir joy eni) — burchak yoyi boshlangan joyda mashina tik kira olmaydi
      if (sq) return [0.3, L / 2, L - 0.3].every(t => [0.8, Ad / 2, Ad - 0.6].every(d => onRoad(at(t, d)))) && onRoad(at(-L, 0.3)) && onRoad(at(2 * L, 0.3));
      return onRoad(at(L / 2, d0)) && onRoad(at(L / 2, d0 + Ad / 2)); }); };
    const keep = lot.stalls.filter(ok); dead = lot.stalls.length - keep.length; if (dead) lot = { ...lot, stalls: keep };
  }
  const n = lot.stalls.length, site = aOf(A);
  const paved = [...lot.aisles, ...lot.drive, lot.entry, ...lot.turns].reduce((t, q) => t + aOf(q), 0) + rc.fillets.reduce((t, q) => t + aOf(q), 0) - rc.corners.reduce((t, q) => t + aOf(q), 0);
  const st = lot.stalls.reduce((t, q) => t + aOf(q), 0);
  const grid = o.cover === 'gazon' ? st : 0, green = Math.max(0, site - paved - st);
  // 411-band: ≥ 5 %, ≥ 1 — kirishga eng yaqin joylar
  const k = n ? Math.max(1, Math.ceil(n * 0.05)) : 0;
  const acc = lot.stalls.map((q, i) => ({ i, d: dist(cen(q), lot.exit) })).sort((x, y) => x.d - y.d).slice(0, k).map(x => x.i);
  const m2 = n ? site / n : Infinity;
  const notes: string[] = [];
  const M = PARK_MOD[lot.mod];
  notes.push(`${M.name}: joy ${String(M.W).replace('.', ',')} × ${String(M.L).replace('.', ',')} m (SHNQ 2.05.07-24, 1-ilova 4-izoh), boʻlak ${String(M.A).replace('.', ',')} m${M.deg !== 90 && M.deg !== 0 ? ', bir tomonlama' : ', ikki tomonlama'}`);
  notes.push(lot.scheme === 'halqa' ? `Halqa yoʻl ${String(DRIVE_W).replace('.', ',')} m: har boʻlak ikki uchidan ulanadi` : lot.scheme === 'ulangan' ? `Yigʻuvchi yoʻllar ${String(DRIVE_W).replace('.', ',')} m: har boʻlak ikki uchidan ulanadi, berk uch yoʻq` : `Yigʻuvchi yoʻl ${String(DRIVE_W).replace('.', ',')} m; berk uchlarda aylanib olish joyi (2-ilova, 2-rasm)`);
  if (round) notes.push(`Burilish: tashqi burchaklar R ${String(TURN_R_OUT).replace('.', ',')} m (avtomobil izi 6,2 m + 0,5 m, 1-ilova), ichki burchaklarda bordyur R ${String(KERB_R).replace('.', ',')} m gacha (ANDOZA)`);
  notes.push(`Yer: ${m2.toFixed(1).replace('.', ',')} m²/joy (413-band: ochiq — ≥ 25, koʻkalamzor bilan — ≥ 35)`);
  if (lot.trees.length) notes.push(`Daraxtlar: ${lot.trees.length} ta${o.trees ? `, orolcha har ${o.trees} joydan keyin va qator uchlarida` : ''}${o.strip ? `, qatorlar orasida ${STRIP_W} m yashil tasma` : ''} (ANDOZA)`);
  notes.push(`Nogironlar uchun: ${k} joy kirish yonida (411-band, ≥ 5 %)`);
  if (added) notes.push(`${added} joy boʻsh qolgan yerga yoʻl chetidan qoʻshildi (90°)`);
    if (dead) notes.push(`${dead} joy olib tashlandi: oldida yoʻlak yoʻq (burchak koʻkalamzori yoki qiya chet) — mashina kira olmaydi`);
  return { ...lot, fillets: rc.fillets, corners: rc.corners, sweeps: rc.sweeps, n, acc, area: { site, paved, stalls: st, green, grid }, m2PerStall: m2, notes };
}

/** ichki burchak bordyur radiusi — ANDOZA (joy yoki toʻsiq xalal bersa 2 / 1 m ga kichrayadi; 1 m — joy burchagi ustidan ham) */
export const KERB_R = 4.0;
/**
 * Yoʻllar birlashmasining burchaklari: tashqi (qavariq) burchak — avtomobil tashqi izi R 6,2 m + 0,5 m bilan yumaloqlanadi (burchak
 * boʻlagi koʻkalamzorga), ichki (botiq) burchak — bordyur radiusi bilan yoʻlga qoʻshiladi; joyga tegsa kichrayadi yoki qoʻyilmaydi,
 * orolcha / tasmani esa kesadi (daraxt orolchasining yumaloq «burni»). Uchastka chegarasidagi uchlar (koʻchaga chiqish) — tegilmaydi.
 */
export function roundCorners(A: XY[], roads: XY[][], solid: XY[][], soft: XY[][], obs: Obstacle[]): { fillets: XY[][]; corners: XY[][]; sweeps: XY[][]; cut: Map<number, XY[]> } {
  const out = { fillets: [] as XY[][], corners: [] as XY[][], sweeps: [] as XY[][], cut: new Map<number, XY[]>() };
  let U: XY[][][];
  // polygon-clipping deyarli ustma-ust qirralarda yiqiladi — koordinatalar 1 mm (yiqilsa 1 sm) toʻrga tortiladi
  const uni = (g: number): XY[][][] | null => {
    const P = roads.filter(q => q.length >= 3 && aOf(q) > 0.01).map(q => [[...q, q[0]].map(p => [Math.round(p[0] / g) * g, Math.round(p[1] / g) * g] as [number, number])] as Polygon); if (!P.length) return null;
    try { return polygonClipping.union(P[0], ...P.slice(1)) as XY[][][]; } catch { return null; }
  };
  const U0 = uni(0.001) ?? uni(0.01) ?? uni(0.05); if (!U0) return out; U = U0;
  const inRoad = (p: XY) => U.some(pl => inside(p, pl[0]) && !pl.slice(1).some(h => inside(p, h)));
  const un = (a: XY, b: XY): XY => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (const pl of U) for (const r0 of pl) {
    const r = dist(r0[0], r0[r0.length - 1]) < 1e-6 ? r0.slice(0, -1) : r0.slice(), n = r.length;
    for (let i = 0; i < n; i++) {
      const v = r[i], a = r[(i - 1 + n) % n], b = r[(i + 1) % n];
      if (ringD(v, A) < 0.3) continue;
      const ea = un(v, a), eb = un(v, b), th = Math.acos(Math.max(-1, Math.min(1, ea[0] * eb[0] + ea[1] * eb[1])));
      if (th > 170 * Math.PI / 180 || th < 20 * Math.PI / 180) continue;
      const bl = Math.hypot(ea[0] + eb[0], ea[1] + eb[1]) || 1, bis: XY = [(ea[0] + eb[0]) / bl, (ea[1] + eb[1]) / bl];
      const convex = inRoad([v[0] + bis[0] * 0.05, v[1] + bis[1] * 0.05]);
      const lim = 0.49 * Math.min(dist(v, a), dist(v, b)), tg = Math.tan(th / 2);
      for (const R0 of convex ? [TURN_R_OUT] : [KERB_R, 2, 1]) {
        const R = Math.min(R0, lim * tg); if (R < (convex ? 1.5 : 0.8)) break;
        const t = R / tg, T1: XY = [v[0] + ea[0] * t, v[1] + ea[1] * t], T2: XY = [v[0] + eb[0] * t, v[1] + eb[1] * t];
        const cd = R / Math.sin(th / 2), c: XY = [v[0] + bis[0] * cd, v[1] + bis[1] * cd];
        const arc = (rr: number): XY[] => {
          const s0 = Math.atan2(T1[1] - c[1], T1[0] - c[0]); let s1 = Math.atan2(T2[1] - c[1], T2[0] - c[0]), d = s1 - s0;
          while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; s1 = s0 + d;
          const k = Math.max(4, Math.ceil(Math.abs(d) / (Math.PI / 16))), pts: XY[] = [];
          for (let j = 0; j <= k; j++) { const s = s0 + d * j / k; pts.push([c[0] + Math.cos(s) * rr, c[1] + Math.sin(s) * rr]); }
          return pts;
        };
        const patch = [v, ...arc(R)], tri: XY[] = [v, T1, T2];
        if (convex) { out.corners.push(patch); if (R > 0.6) out.sweeps.push(arc(R - 0.5)); break; }
        // R 1 m — joyning old burchagini ham kesadi (avtomobil burchagi joy chizigʻidan ~0,35 / 0,4 m ichkarida — sigʻadi)
        if (R0 > 1 && solid.some(q => convexHit(tri, q, 0.03))) continue;
        if (!tri.every(p => inside(p, A) || ringD(p, A) < 0.05) || hitsObs(tri, obs.map(x => ({ ...x, buf: 0 })))) continue;
        out.fillets.push(patch);
        soft.forEach((q, j) => {
          const cur = out.cut.get(j) ?? q; if (!convexHit(tri, q, 0.03)) return;
          try { const d = polygonClipping.difference([[...cur, cur[0]].map(p => [p[0], p[1]] as [number, number])] as Polygon, [[...patch, patch[0]].map(p => [p[0], p[1]] as [number, number])] as Polygon) as XY[][][];
            const big = d.map(x => x[0]).sort((x, y) => aOf(y) - aOf(x))[0]; if (big) out.cut.set(j, dist(big[0], big[big.length - 1]) < 1e-6 ? big.slice(0, -1) : big); } catch { /* kesilmaydi */ }
        });
        break;
      }
    }
  }
  return out;
}

/**
 * Ochiq avtoturargoh rejasi: A — uchastka (lokal m). Eng koʻp joy beradigan yoʻnalish, siljish va sxema tanlanadi.
 * Natija null — joy sigʻmadi.
 */
export function openLot(A0: XY[], o: LotOpts): OpenLot | null {
  // 413-band: uchastka joy boshiga ≥ 25 m² (ochiq), koʻkalamzor bilan ≥ 35 m² — koʻp chiqsa: daraxtli variantda orolcha zichlashadi, keyin
  // chiqishdan eng uzoq joylar maysaga aylanadi
  const green = !!(o.trees || o.strip), req = lotM2(green), site = aOf(A0) - (o.obstacles ?? []).reduce((t, b) => t + aOf(b.ring), 0), cap = Math.floor(site / req + 1e-9);
  let L = openLot0(A0, o);
  for (let N = o.trees - 1; L && L.n > cap && o.trees && N >= 2; N--) { const L2 = openLot0(A0, { ...o, trees: N }); if (L2) L = { ...L2, notes: [...L2.notes, `${lotSrc()}: daraxt orolchasi har ${N} joyda (≥ ${req} m²/joy)`] }; }
  if (L && L.n > cap) {
    const keep = L.stalls.map((q, i) => ({ i, d: dist(cen(q), L!.exit) })).sort((x, y) => x.d - y.d).slice(0, cap).map(x => x.i).sort((x, y) => x - y);
    const cut = L.n - cap, base = { ...L, stalls: keep.map(i => L!.stalls[i]) };
    L = finish(A0, base, o); L.notes.push(`${lotSrc()}: ${cut} joy maysaga aylantirildi (≥ ${req} m²/joy)`);
  }
  if (!L) return null;
  const extra = L.notes.filter(x => x.startsWith(`${lotSrc()}:`));
  const R = finish(A0, L, o, true); R.notes.push(...extra);
  return R;
}
function openLot0(A0: XY[], o: LotOpts): OpenLot | null {
  const A = norm(A0); if (A.length < 3) return null;
  const obs = o.obstacles ?? [], obs0 = obs.map(x => ({ ...x, buf: 0 })), margin = o.margin ?? (o.trees || o.strip ? 2.0 : 1.0);
  const S = miter(A, margin) ?? insetRobust(A, margin); if (!S) return null;
  const Mm = modOf(o.mod), P90 = modOf('p90'), angled = Mm.deg !== 90 && !Mm.par;
  // yoʻnalishlar: uchastka qirralari (≥ 8 m) va ularga tik
  const angs: number[] = [];
  for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length]; if (dist(a, b) < 8) continue; const t = ((Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI; for (const x of [t, (t + Math.PI / 2) % Math.PI]) if (!angs.some(y => Math.abs(y - x) < 0.03 || Math.abs(Math.abs(y - x) - Math.PI) < 0.03)) angs.push(x); }
  if (!angs.length) angs.push(0);
  // tezlik: qirralari eng uzun 3 yoʻnalish (qirra uzunliklari yigʻindisi boʻyicha, tik yoʻnalish ham hisobga)
  const wOf = (t: number) => A.reduce((s, a, i) => { const b = A[(i + 1) % A.length], e = ((Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI, d = Math.abs(Math.sin(e - t)); return s + (d < 0.03 || d > 0.9995 ? dist(a, b) : 0); }, 0);
  angs.sort((x, y) => wOf(y) - wOf(x)); angs.splice(3);
  // qiya modul joylari bir tomonga qiya — boʻlak harakati +U; teskari yoʻnalish ham sinanadi (ang + π)
  const angs2 = angled ? angs.flatMap(t => [t, t + Math.PI]) : angs;
  let best: OpenLot | null = null;
  const take = (L: OpenLot | null) => { if (L && L.n > 0 && (!best || L.n > best.n || (L.n === best.n && L.area.paved < best.area.paved))) best = L; };
  const exits = exitCands(A, o);

  // ---- halqa ----
  if (!o.scheme || o.scheme === 'avto' || o.scheme === 'halqa') for (const outer of [true, false]) {
    const dOut = outer ? P90.d : 0, O1 = dOut ? miter(S, dOut) : S, O2 = O1 ? miter(S, dOut + DRIVE_W) : null;
    if (!O1 || !O2) continue;
    const R = insetRobust(O2, 0.05) ?? O2;
    // halqa yoʻl boʻlaklari (qirra boʻyicha trapetsiyalar)
    const drive: XY[][] = O1.map((p, i) => [p, O1[(i + 1) % O1.length], O2[(i + 1) % O2.length], O2[i]]);
    if (drive.some(q => hitsObs(q, obs0))) continue;   // halqa bino orqali oʻtmaydi
    // burilish: halqa burchaklari (ikki tomoni 6 m) va boʻlakdan halqaga
    if (!turnOk(DRIVE_W, DRIVE_W) || !turnOk(Mm.A, DRIVE_W)) continue;
    for (const ex of exits.slice(0, 5)) {
      // kirish yoʻli: A qirrasidan ichkariga halqaga qadar (+0,5 m)
      const len = margin + dOut + 0.5, entry = band(ex.q, ex.n, len, DRIVE_W);
      if ((!within(entry, A) && !entry.every(p => inside(p, A) || ringD(p, A) < 0.05)) || hitsObs(entry, obs0)) continue;
      const per = outer ? perimeterRow(S, O1, obs, o, [entry]) : { stalls: [], islands: [], trees: [] };
      for (const ang of angs2) for (const f of [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6]) {
        const F = fr(ang);
        // boʻlak uchini R chegarasidan halqaga uzaytirish: chegaragacha masofa (ikki cheti boʻyicha), ≤ p + 3 m
        const connect = (u: number, vLo: number, vHi: number, dir: -1 | 1): number | null => {
          let ext = 0;
          for (const v of [vLo + 0.01, vHi - 0.01]) { let t = 0; while (t < Mm.p + 3 && inside(F.glob(u + dir * (t + 0.25), v), R)) t += 0.25; if (t >= Mm.p + 3) return null; ext = Math.max(ext, t); }
          const e = u + dir * (ext + 0.6);
          // uzaytma halqa yoʻlga tushishi kerak (O1 ichida)
          return inside(F.glob(e, (vLo + vHi) / 2), O1) ? e : null;
        };
        const rw = rows(R, obs, Mm, ang, f * Mm.mw, o, connect, true);   // 09.12: berk uchsiz
        const lot = finish(A, { scheme: 'halqa', mod: o.mod, angle: ang, stalls: [...per.stalls, ...rw.stalls], aisles: rw.aisles, drive, entry, exit: ex.q, turns: (rw as Rows & { turns?: XY[][] }).turns ?? [],
          islands: [...per.islands, ...rw.islands], strips: rw.strips, trees: [...per.trees, ...rw.trees], arrows: arrowsOf(rw.aisles, ang, angled), oneWay: rw.aisles.map(() => angled) }, o);
        take(lot);
      }
      break;   // birinchi yaroqli chiqish
    }
  }

  // ---- ulangan (faqat 90° / parallel): V boʻylab bir nechta yigʻuvchi — ikki chetda va oraliqda; har boʻlak ikki uchidan ulanadi,
  //      berk uch yoʻq (09.12, egasi: «qator uchlari qoʻshni boʻlakka ulansin») ----
  if (!angled && (!o.scheme || o.scheme === 'avto' || o.scheme === 'ulangan')) for (const ang of angs) {
    const F = fr(ang), L = S.map(F.loc), uMin = Math.min(...L.map(p => p[0])), uMax = Math.max(...L.map(p => p[0])), vMin = Math.min(...L.map(p => p[1])), vMax = Math.max(...L.map(p => p[1]));
    const span = (us: number): [number, number] | null => {
      const iv: number[] = []; for (let v = vMin; v < vMax; v += 0.5) iv.push(within([[us, v], [us + DRIVE_W, v], [us + DRIVE_W, v + 0.5], [us, v + 0.5]].map(q => F.glob(q[0], q[1])) as XY[], S) ? 1 : 0);
      let bs = -1, bl = 0; for (let k = 0; k < iv.length;) { if (!iv[k]) { k++; continue; } let e = k; while (e + 1 < iv.length && iv[e + 1]) e++; if (e - k + 1 > bl) { bl = e - k + 1; bs = k; } k = e + 1; }
      return bl * 0.5 < DRIVE_W * 2 ? null : [vMin + bs * 0.5, vMin + bs * 0.5 + bl * 0.5];
    };
    const run = (uss: number[]) => {
      const sp = uss.map(span); if (sp.some(x => !x)) return;
      const ivs = sp as [number, number][];
      // kirish: biror yigʻuvchi uchidan V boʻylab A chegarasiga, burchakdan ≥ EXIT_GAP (eng qisqasi)
      let ent: { i: number; vs: number; sg: number; t: number; q: XY } | null = null;
      uss.forEach((us, i) => { for (const [vs, sg] of [[ivs[i][0], -1], [ivs[i][1], 1]] as const) {
        const um = us + DRIVE_W / 2, t = rayHit(F.glob(um, vs), [F.V[0] * sg, F.V[1] * sg], A); if (t == null || t >= 40) continue;
        const q = F.glob(um, vs + sg * t); if (Math.min(...A.map(c => dist(c, q))) < EXIT_GAP + DRIVE_W / 2) continue;
        const tk = t + (offExit(A, o, q) ? 1000 : 0);   // 10.12: koʻcha tomonidagi qirra ustun
        if (!ent || tk < ent.t) ent = { i, vs, sg, t: tk, q };
      } });
      if (!ent) return; const E = ent as { i: number; vs: number; sg: number; t: number; q: XY };
      const entry = band(F.glob(uss[E.i] + DRIVE_W / 2, E.vs), [F.V[0] * E.sg, F.V[1] * E.sg], E.t % 1000, DRIVE_W); if (hitsObs(entry, obs0)) return;
      for (const f of [0, 1 / 3, 2 / 3]) {
        const parts: { rw: Rows; l: number; r: number }[] = [];
        for (let k = 0; k + 1 < uss.length; k++) {
          const a = uss[k] + DRIVE_W, b = uss[k + 1]; if (b - a < Mm.p * 2) continue;
          const reg = clipConvex(S, ([[a, vMin - 1], [b, vMin - 1], [b, vMax + 1], [a, vMax + 1]] as XY[]).map(q => F.glob(q[0], q[1]))); if (!reg) continue;
          const conn = (u: number, vLo: number, vHi: number, d2: -1 | 1): number | null => {
            const j = d2 < 0 ? k : k + 1, edge = d2 < 0 ? a : b;
            if (vLo < ivs[j][0] - 1e-6 || vHi > ivs[j][1] + 1e-6) return null;
            return Math.abs(edge - u) < Mm.p + 3 ? edge + d2 * 0.6 : null;
          };
          const rw = rows(reg, obs, Mm, ang, f * Mm.mw, o, conn, true);
          if (rw.aisles.length) parts.push({ rw, l: k, r: k + 1 });
        }
        if (!parts.length) continue;
        // yigʻuvchilar: faqat ulangan boʻlaklar oraligʻida (+ kirish tomoni) — ortiqcha «dum» qolmaydi
        // bogʻlanish: kirish yigʻuvchisidan boʻlaklar orqali har bir ishlatilgan yigʻuvchiga yetib borish kerak
        const reach = new Set([E.i]); for (let ch = true; ch;) { ch = false; for (const pp of parts) if (reach.has(pp.l) !== reach.has(pp.r)) { reach.add(pp.l); reach.add(pp.r); ch = true; } }
        const keep = parts.filter(pp => reach.has(pp.l)); if (!keep.length) continue; parts.length = 0; parts.push(...keep);
        const drive: XY[][] = []; let blocked = false;
        uss.forEach((us, j) => {
          let lo = Infinity, hi = -Infinity;
          for (const pp of parts) if (pp.l === j || pp.r === j) for (const q of pp.rw.aisles) for (const p of q) { const v = F.loc(p)[1]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
          if (j === E.i) { if (E.sg < 0) lo = Math.min(lo, E.vs); else hi = Math.max(hi, E.vs); }
          if (!(hi - lo > 1)) return;
          const q = [[us, lo], [us + DRIVE_W, lo], [us + DRIVE_W, hi], [us, hi]].map(x => F.glob(x[0], x[1])) as XY[];
          if (hitsObs(q, obs0)) blocked = true; else drive.push(q);
        });
        if (blocked) continue;
        const cat = <K extends keyof Rows>(kk: K) => parts.flatMap(x => x.rw[kk] as unknown as XY[][]);
        take(finish(A, { scheme: 'ulangan', mod: o.mod, angle: ang, stalls: cat('stalls'), aisles: cat('aisles'), drive, entry, exit: E.q, turns: [],
          islands: cat('islands'), strips: cat('strips'), trees: parts.flatMap(x => x.rw.trees), arrows: arrowsOf(cat('aisles'), ang, false), oneWay: cat('aisles').map(() => false) }, o));
      }
    };
    const W = uMax - DRIVE_W - uMin;
    for (let k = 1; k <= 4; k++) { if (W / k < 2 * Mm.p + DRIVE_W) break; run(Array.from({ length: k + 1 }, (_, j) => uMin + j * W / k)); }
  }

  // ---- tupik (faqat 90° / parallel): yigʻuvchi V boʻylab istalgan joyda, boʻlaklar ikki tomonidan unga ulanadi, uzoq uchlari berk —
  //      faqat majburan yoki boshqa sxema sigʻmasa ----
  if (!angled && (o.scheme === 'tupik' || ((!o.scheme || o.scheme === 'avto') && !best))) for (const ang of angs) {
    const F = fr(ang), L = S.map(F.loc), uMin = Math.min(...L.map(p => p[0])), uMax = Math.max(...L.map(p => p[0])), vMin = Math.min(...L.map(p => p[1])), vMax = Math.max(...L.map(p => p[1]));
    // yigʻuvchi oʻrni: avval 5 m qadam, keyin eng yaxshi ikkitasi atrofida 1 m qadam (tezlik)
    const at = (us: number): OpenLot | null => {
      let bestHere: OpenLot | null = null;
      const take = (L: OpenLot | null) => { if (L && L.n > 0 && (!bestHere || L.n > bestHere.n)) bestHere = L; };
      // yigʻuvchining S ichidagi qismi: V boʻylab eng uzun uzluksiz oraliq
      const iv: number[] = []; for (let v = vMin; v < vMax; v += 0.5) iv.push(within([[us, v], [us + DRIVE_W, v], [us + DRIVE_W, v + 0.5], [us, v + 0.5]].map(q => F.glob(q[0], q[1])) as XY[], S) ? 1 : 0);
      let bs = -1, bl = 0; for (let k = 0; k < iv.length;) { if (!iv[k]) { k++; continue; } let e = k; while (e + 1 < iv.length && iv[e + 1]) e++; if (e - k + 1 > bl) { bl = e - k + 1; bs = k; } k = e + 1; }
      if (bl * 0.5 < DRIVE_W * 2) return null;
      const sv0 = vMin + bs * 0.5, sv1 = sv0 + bl * 0.5;
      // chiqish: yigʻuvchi uchidan V boʻylab A chegarasiga; burchakdan ≥ EXIT_GAP
      let entry: XY[] | null = null, exit: XY | null = null, el = Infinity;
      for (const [vs, sg] of [[sv0, -1], [sv1, 1]] as const) {
        const um = us + DRIVE_W / 2, t = rayHit(F.glob(um, vs), [F.V[0] * sg, F.V[1] * sg], A);
        if (t == null || t >= 40) continue;
        const q = F.glob(um, vs + sg * t);
        if (Math.min(...A.map(c => dist(c, q))) < EXIT_GAP + DRIVE_W / 2) continue;
        if (t < el) { el = t; entry = band(F.glob(um, vs), [F.V[0] * sg, F.V[1] * sg], t, DRIVE_W); exit = q; }
      }
      if (!entry || !exit || hitsObs(entry, obs0)) return null;
      const spine = [[us, sv0], [us + DRIVE_W, sv0], [us + DRIVE_W, sv1], [us, sv1]].map(q => F.glob(q[0], q[1])) as XY[];
      if (hitsObs(spine, obs0)) return null;
      const halfL = clipConvex(S, ([[uMin - 1, vMin - 1], [us, vMin - 1], [us, vMax + 1], [uMin - 1, vMax + 1]] as XY[]).map(q => F.glob(q[0], q[1])));
      const halfR = clipConvex(S, ([[us + DRIVE_W, vMin - 1], [uMax + 1, vMin - 1], [uMax + 1, vMax + 1], [us + DRIVE_W, vMax + 1]] as XY[]).map(q => F.glob(q[0], q[1])));
      const conn = (dir: -1 | 1) => (u: number, vLo: number, vHi: number, d2: -1 | 1): number | null => {
        if (d2 !== dir || vLo < sv0 - 1e-6 || vHi > sv1 + 1e-6) return null;
        const edge = dir > 0 ? us : us + DRIVE_W; return Math.abs(edge - u) < Mm.p + 3 ? edge + dir * 0.6 : null;
      };
      for (const f of [0, 1 / 3, 2 / 3]) {
        const parts = [halfL ? rows(halfL, obs, Mm, ang, f * Mm.mw, o, conn(1)) : null, halfR ? rows(halfR, obs, Mm, ang, f * Mm.mw, o, conn(-1)) : null].filter((x): x is Rows => !!x && x.aisles.length > 0);
        if (!parts.length) continue;
        const cat = <K extends keyof Rows>(k: K) => parts.flatMap(x => x[k] as unknown as XY[][]);
        const lot = finish(A, { scheme: 'tupik', mod: o.mod, angle: ang, stalls: cat('stalls'), aisles: cat('aisles'), drive: [spine], entry, exit, turns: parts.flatMap(x => (x as Rows & { turns?: XY[][] }).turns ?? []),
          islands: cat('islands'), strips: cat('strips'), trees: parts.flatMap(x => x.trees), arrows: arrowsOf(cat('aisles'), ang, false), oneWay: cat('aisles').map(() => false) }, o);
        take(lot);
      }
      return bestHere;
    };
    const coarse: { us: number; L: OpenLot | null }[] = [];
    for (let us = uMin; us + DRIVE_W <= uMax + 1e-6; us += 7.5) coarse.push({ us, L: at(us) });
    if (uMax - DRIVE_W > uMin) coarse.push({ us: uMax - DRIVE_W, L: at(uMax - DRIVE_W) });
    coarse.sort((x, y) => (y.L?.n ?? 0) - (x.L?.n ?? 0));
    for (const c of coarse.slice(0, 2)) { take(c.L); for (const du of [-3.75, -2.5, -1.25, 1.25, 2.5, 3.75]) if ( c.us + du >= uMin && c.us + du + DRIVE_W <= uMax + 1e-6) take(at(c.us + du)); }
  }
  return best;
}

/** p dan dir yoʻnalishda A chegarasigacha eng yaqin masofa */
function rayHit(p: XY, dir: XY, A: XY[]): number | null {
  let best: number | null = null;
  for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length], ex = b[0] - a[0], ey = b[1] - a[1], den = dir[0] * ey - dir[1] * ex; if (Math.abs(den) < 1e-12) continue;
    const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, s = ((a[0] - p[0]) * dir[1] - (a[1] - p[1]) * dir[0]) / den;
    if (t > 1e-6 && s >= -1e-9 && s <= 1 + 1e-9 && (best == null || t < best)) best = t;
  }
  return best;
}
/** qavariq boʻlmagan S ni qavariq yarim tekislik toʻrtburchagi bilan kesish (Sutherland–Hodgman: kesuvchi qavariq) */
function clipConvex(S: XY[], C: XY[]): XY[] | null {
  let out = S.slice();
  const cc = sArea(C) < 0 ? C.slice().reverse() : C;
  for (let i = 0; i < cc.length && out.length; i++) {
    const a = cc[i], b = cc[(i + 1) % cc.length], inp = out; out = [];
    const f = (p: XY) => cross(a, b, p);
    for (let k = 0; k < inp.length; k++) { const p = inp[k], q = inp[(k + 1) % inp.length], fp = f(p), fq = f(q); if (fp >= 0) out.push(p); if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  }
  return out.length >= 3 && aOf(out) > 10 ? out : null;
}

function arrowsOf(aisles: XY[][], ang: number, oneWay: boolean): [XY, XY][] {
  const U: XY = [Math.cos(ang), Math.sin(ang)], V: XY = [-U[1], U[0]], out: [XY, XY][] = [];
  for (const q of aisles) {
    const c = cen(q), us = q.map(p => (p[0] - c[0]) * U[0] + (p[1] - c[1]) * U[1]), len = Math.max(...us) - Math.min(...us);
    const at = (t: number, s: number): XY => [c[0] + U[0] * t + V[0] * s, c[1] + U[1] * t + V[1] * s];
    if (oneWay) { for (let t = -len / 2 + 6; t < len / 2 - 4; t += 18) out.push([at(t, 0), at(t + 3, 0)]); }
    else if (len > 10) { out.push([at(-2.5, -1.4), at(0.5, -1.4)]); out.push([at(2.5, 1.4), at(-0.5, 1.4)]); }
  }
  return out;
}
