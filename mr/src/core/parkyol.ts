/**
 * Garaj sathida mashina yoʻli (22.12.2026, egasi: «Nimalarni tuzatish kerak parkovkada?»; 09.12: «qator uchlari berk boʻlmasin»).
 *
 * Joylashtirish (parking.layoutStalls) faqat qatorlar va ular orasidagi yoʻlaklarni beradi. Bu modul yoʻlni tuzadi:
 *  1) koʻcha rampasi (stilobatda — yer sathidagi darvoza): oyogʻidan yoʻlakkacha ochiq yoʻl bilan;
 *  2) ichki rampa: ikki va undan koʻp sathda har sathda bir joyda (ustma-ust), IKKALA uchi yoʻlakka ochiq — mashina yuqori rampadan tushib,
 *     sath boʻylab aylanib keyingisiga kiradi;
 *  3) rampa turgan joyda yoʻlak kesiladi — rampa ustidan yoʻlak chizilmaydi;
 *  4) ulovchi yoʻlaklar: ustunlar orasidan (ustun olib tashlanmaydi), eng kam joy hisobiga; ortiqchasi olib tashlanadi;
 *  5) boshi berk qism ulovchidan 10 m dan uzun boʻlsa — oxirida aylanib olish joyi (bitta joy oʻrnida).
 *
 * NORMA (SHNQ 2.05.07-24, 01/2-32 tahriri): 37-band — rampalar soni; 41-band — ≤ 18 %, tasma ≥ 3,5 m, egri qism R ≥ 7,4 m;
 *  2-ilova, 2-rasm — boshi berk yoʻlak oxirida aylanib olish joyi.
 * ANDOZA: ulovchi 6 m (bino ustunlari orasida ≥ 5,5 m); boshi berk qism ≤ 10 m (hisobda 9 m) — orqaga yurib chiqiladi; 25 m dan uzuni — ulovchi bilan.
 * TALQIN: rampa yon devorlari yukni oladi — rampa ichidagi ustunlar oʻrnini devor bosadi.
 */
import type { XY } from './geo';
import { COL_W } from './parking';
import { Bins, cen, dist, hitT, inRing, inside, mm, rampCurved, rampStraight, rampW, rectAlong, ringD, RAMP_LEN, type RampGeo } from './parkgeo';

export interface RampPlan {
  /** koʻchadan (yoki yer sathidan) yoki sathlar orasida */ kind: 'kocha' | 'ichki'; lanes: 1 | 2; quads: XY[][];
  /** yuqori va pastki uchi oʻrtasi */ head: XY; foot: XY; /** uchlardan tashqariga (yoʻlak tomon) yoʻnalish */ headDir: XY; footDir: XY;
}
export interface YolLayout { stalls: XY[][]; aisles: XY[][]; cols: XY[][] }
export interface Mouth { at: XY; /** tashqariga (koʻchaga) burchak */ dir: number }
export interface YolOpts {
  /** garaj konturi (devor ichki yuzasi) */ A: XY[];
  /** lift-zina tugunlari va bino ustunlari — ustidan oʻtib boʻlmaydi */ hard: XY[][];
  /** garaj ustidagi binolar — rampa ogʻzi ularning ostiga tushmagani afzal */ blds: XY[][];
  entry?: { at: XY; dir: number };
  /** yer sathidagi qavat (stilobat): koʻcha rampasi oʻrniga darvoza */ atGrade: boolean;
  /** ogʻizning meʼyoriy jarimasi, joy hisobida (0 — mos) */ mouthCost?: (p: XY) => number;
  up: { lanes: 1 | 2; n: number }; down: { lanes: 1 | 2; n: number };
}
export interface YolPlan {
  stalls: XY[][]; aisles: XY[][]; cols: XY[][]; turns: XY[][]; ramps: RampPlan[]; mouth: Mouth | null; rampFit: boolean;
  /** ichki rampa kerak edi, lekin sigʻmadi */ downFit: boolean;
  /** solishtirish uchun: joylar − jarimalar */ score: number;
}

export const LINK_W = 6, LINK_MIN = 5.5, TAIL_OK = 9, TAIL_MAX = 25;
const LINK_MAX = 40, LEAD_MAX = 25, SIDE_MAX = 20, EXT_MAX = 12, TOL = 0.02, COL_HALF = COL_W / 2, INNER_N = 80, CURVE_PEN = 4;

interface Seg { o: XY; u: XY; n: XY; hw: number; L: number; /** boʻsh joy hisobiga uzayishi mumkin boʻlgan chegaralar */ e0: number; e1: number; q: XY[]; /** joylar egallagan qism */ s0: number; s1: number }
/** ulovchi nomzodi: a va b boʻlaklar oʻqlaridagi tutashuv (t — oʻq boʻylab, w — yarim eni), egallaydigan joylar */
interface Link { a: number; ta: number; wa: number; b: number; tb: number; wb: number; q: XY[]; lost: number[] }
interface Join { seg: number; t: number; w: number }
interface Lead { rects: XY[][]; join: Join; lost: number[]; len: number }
interface Placed { ramp: RampPlan | null; mouth: Mouth | null; joins: Join[]; rects: XY[][]; lost: number[]; cost: number; root: boolean }
interface Piece { seg: number; t0: number; t1: number; st: number[] }

const unit = (a: XY, b: XY): XY => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1], crs = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0];
const uniq = (a: number[]) => [...new Set(a)];

/** [lo, hi] dan toʻsilgan oraliqlar chiqarilgandan keyingi boʻsh oraliqlar */
function gapsOf(lo: number, hi: number, bl: [number, number][]): [number, number][] {
  const out: [number, number][] = []; let x = lo;
  for (const [a, b] of bl.sort((p, q) => p[0] - q[0])) { if (a > x) out.push([x, Math.min(a, hi)]); x = Math.max(x, b); if (x >= hi) break; }
  if (x < hi) out.push([x, hi]); return out;
}
/** kontur boʻylab ogʻiz nuqtalari: devordan 0,1 m ichkarida, ichkariga normal bilan */
export function edgePts(A: XY[], step = 1): { p: XY; d: XY }[] {
  const out: { p: XY; d: XY }[] = [];
  for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length], L = dist(a, b); if (L < 4) continue;
    const u = unit(a, b), m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: XY = inside([m[0] - u[1] * 0.3, m[1] + u[0] * 0.3], A) ? [-u[1], u[0]] : [u[1], -u[0]], k = Math.max(1, Math.round(L / step));
    for (let s = 0; s <= k; s++) out.push({ p: [a[0] + (b[0] - a[0]) * s / k + d[0] * 0.1, a[1] + (b[1] - a[1]) * s / k + d[1] * 0.1], d });
  }
  return out;
}
/** koʻcha rampasi shakllari: berilgan kirishda (± 2 m) va kontur boʻylab — kontur ichida, tugunlarga tegmaydi. Joylashtirishga bogʻliq emas */
export interface StreetGeo { g: RampGeo; at: XY; d: XY; /** berilgan kirish joyida */ here: boolean; lanes: 1 | 2; /** ogʻiz jarimasi: masofa, meʼyor, bino osti */ pen: number }
export function streetGeos(o: Pick<YolOpts, 'A' | 'hard' | 'blds' | 'entry' | 'mouthCost'>, lanes: 1 | 2): StreetGeo[] {
  const { A, hard, entry } = o, rw = rampW(lanes), out: StreetGeo[] = [];
  const add = (p: XY, d: XY, here: boolean) => {
    const l: XY = [-d[1], d[0]], r: XY = [d[1], -d[0]]; let pen: number | null = null;
    for (const g of [rampStraight(p, d, rw), rampCurved(p, d, l, rw), rampCurved(p, d, r, rw)]) {
      if (!g.quads.every(q => inRing(q, A) && !hard.some(h => hitT(h, q, TOL)))) continue;
      if (pen == null) {
        // rampaning birinchi 15 m i yer sathiga yaqin: ustida bino boʻlsa birinchi qavat orqali oʻtadi
        const under = [0, 5, 10, 15].filter(s => { const q: XY = [p[0] + d[0] * s, p[1] + d[1] * s]; return o.blds.some(b => inside(q, b)); }).length;
        pen = (entry ? dist(p, entry.at) * 0.1 : 0) + (o.mouthCost?.(p) ?? 0) + under * 4;
      }
      out.push({ g, at: p, d, here, lanes, pen });
    }
  };
  if (entry) {
    const d0: XY = [-Math.cos(entry.dir), -Math.sin(entry.dir)], n0: XY = [-d0[1], d0[0]];
    // kirish nuqtasi garaj chetida (devordan tashqarida boʻlishi mumkin) — ichkariga devordan 0,1 m gacha suriladi
    let at: XY | null = null; for (let s = 0; s <= 6 && !at; s += 0.1) { const p: XY = [entry.at[0] + d0[0] * s, entry.at[1] + d0[1] * s]; if (inside(p, A) && ringD(p, A) >= 0.1) at = p; }
    if (at) for (const s of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) add([at[0] + n0[0] * s, at[1] + n0[1] * s], d0, true);
  }
  for (const e of edgePts(A)) add(e.p, e.d, !!entry && dist(e.p, entry.at) <= 2);
  return out;
}

/** Bitta joylashtirish uchun yoʻl. null — reja chiqmadi (yoʻlak yoʻq) */
export function yolPlan(lay: YolLayout, o: YolOpts, geos: StreetGeo[]): YolPlan | null {
  const { A } = o, stalls = lay.stalls, N = stalls.length; if (!N || !lay.aisles.length) return null;
  const SB = new Bins(stalls), CB = new Bins(lay.cols, 4), HB = new Bins(o.hard, 8);
  // ---------- yoʻlaklar va joylarning ularga bogʻlanishi ----------
  const loc = (s: Seg, p: XY): XY => { const x = p[0] - s.o[0], y = p[1] - s.o[1]; return [x * s.u[0] + y * s.u[1], x * s.n[0] + y * s.n[1]]; };
  const at = (s: Seg, t: number, v = 0): XY => [s.o[0] + s.u[0] * t + s.n[0] * v, s.o[1] + s.u[1] * t + s.n[1] * v];
  /** toʻrtburchak yoʻlakni qayerda kesadi (t oraligʻi) */
  const cutOf = (s: Seg, q: XY[]): [number, number] | null => {
    const P = q.map(p => loc(s, p)), h = s.hw - 0.05; let a = Infinity, b = -Infinity;
    if (P.every(p => p[1] >= h) || P.every(p => p[1] <= -h)) return null;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], r = P[(i + 1) % P.length]; if (Math.abs(p[1]) <= h) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
      for (const y of [-h, h]) if ((p[1] - y) * (r[1] - y) < 0) { const t = p[0] + (r[0] - p[0]) * (y - p[1]) / (r[1] - p[1]); a = Math.min(a, t); b = Math.max(b, t); }
    }
    return b > a ? [a, b] : null;
  };
  const segOf = (q: XY[]): Seg => { const L = dist(q[0], q[1]), u = unit(q[0], q[1]), W = dist(q[1], q[2]); return { o: [(q[0][0] + q[3][0]) / 2, (q[0][1] + q[3][1]) / 2], u, n: [-u[1], u[0]], hw: W / 2, L, e0: 0, e1: L, q, s0: Infinity, s1: -Infinity }; };
  // joylashtirishda yoʻlak joy yoʻq oraliqlardan ham uzluksiz oʻtkaziladi: u yerda tugun, ustun yoki kontur chekkasi boʻlsa — boʻlinadi
  const segs: Seg[] = lay.aisles.flatMap(q => {
    const s = segOf(q), bl: [number, number][] = [...HB.hits(q, TOL).map(k => o.hard[k]), ...CB.hits(q, TOL).map(k => lay.cols[k])].flatMap(z => { const c = cutOf(s, z); return c ? [c] : []; });
    if (!inRing(q, A)) for (let t = 0; t < s.L; t += 0.5) { const w = Math.min(0.5, s.L - t); if (!inRing(rectAlong(at(s, t), s.u, w, 2 * s.hw), A)) bl.push([t, t + w]); }
    return bl.length ? gapsOf(0, s.L, bl).filter(g => g[1] - g[0] > 0.5).map(g => segOf(rectAlong(at(s, g[0]), s.u, g[1] - g[0], 2 * s.hw).map((_, i, r) => r[[3, 2, 1, 0][i]]))) : [s];
  });
  // joy — burchagi yoʻlak chetiga tegib, old (qisqa) qirrasi unga qaragan yoʻlakka bogʻlanadi (qiya joyda qirra oʻrtasi chetdan ≤ 1 m); yoʻlaksiz joy olinadi
  const sSeg = new Int32Array(N).fill(-1), sT = new Float64Array(N), sH = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const q = stalls[k], c = cen(q), ln = q.map((p, i) => dist(p, q[(i + 1) % q.length])), short = Math.min(...ln) + 0.1; let bd = 1.05;
    segs.forEach((s, i) => {
      const [tc, vc] = loc(s, c); if (tc < -0.2 || tc > s.L + 0.2 || Math.abs(vc) > s.hw + 7 || Math.min(...q.map(p => Math.abs(loc(s, p)[1]))) > s.hw + 0.2) return;
      for (let e = 0; e < q.length; e++) { if (ln[e] > short) continue; const a = loc(s, q[e]), b = loc(s, q[(e + 1) % q.length]), d = Math.abs(a[1] + b[1]) / 2 - s.hw; if (d > -0.1 && d < bd && Math.abs(vc) > s.hw) { bd = d; sSeg[k] = i; sT[k] = (a[0] + b[0]) / 2; sH[k] = Math.abs(a[0] - b[0]) / 2; } }
    });
    if (sSeg[k] < 0) continue; const s = segs[sSeg[k]]; s.s0 = Math.min(s.s0, sT[k] - sH[k]); s.s1 = Math.max(s.s1, sT[k] + sH[k]);
  }
  /** i-yoʻlakning sd tomonidagi qator chuqurligi, m (qator yoʻq — 0) */
  const depth = (i: number, sd: number) => { let v = 0; for (let k = 0; k < N; k++) if (sSeg[k] === i && loc(segs[i], cen(stalls[k]))[1] * sd > 0) for (const p of stalls[k]) v = Math.max(v, Math.abs(loc(segs[i], p)[1]) - segs[i].hw); return v; };
  /** toʻrtburchak yoʻl uchun boʻshmi: kontur ichida, tugun va ustunga tegmaydi (joylar — alohida, narx sifatida) */
  const free = (q: XY[]) => inRing(q, A) && !HB.hits(q, TOL).length && !CB.hits(q, TOL).length;
  for (const s of segs) for (const dir of [-1, 1]) {
    let e = dir < 0 ? 0 : s.L;
    for (let k = 0; k < EXT_MAX * 2; k++) { const q = rectAlong(at(s, e), [s.u[0] * dir, s.u[1] * dir], 0.5, 2 * s.hw); if (!free(q) || SB.hits(q, TOL).length || segs.some(z => z !== s && hitT(z.q, q, TOL))) break; e += dir * 0.5; }
    if (dir < 0) s.e0 = e; else s.e1 = e;
  }
  // ---------- ulovchi nomzodlari ----------
  const links: Link[] = [];
  const other = (q: XY[], i: number, j: number) => segs.some((z, k) => k !== i && k !== j && hitT(z.q, q, TOL));
  /** oraliqdagi ulovchi oʻrinlari: [markaz, eni] */
  const places = (g: [number, number]): [number, number][] => { const G = g[1] - g[0]; if (G < LINK_MIN - 1e-3) return []; const w = Math.min(LINK_W, G - 1e-3), m = Math.ceil((G - w - 0.3) / 1.25); if (m <= 0) return [[(g[0] + g[1]) / 2, w]]; return Array.from({ length: m + 1 }, (_, k) => [g[0] + w / 2 + (G - w) * k / m, w] as [number, number]); };
  for (let i = 0; i < segs.length; i++) for (const sd of [1, -1]) for (let j = 0; j < segs.length; j++) {
    if (i === j) continue;
    const S = segs[i], B = segs[j], c = Math.abs(dot(S.u, B.u)), par = Math.abs(crs(S.u, B.u)) < 0.02; if (c < 0.35 || (par && j < i)) continue;
    let [t0, v0] = loc(S, at(B, B.e0)), [t1, v1] = loc(S, at(B, B.e1)); v0 *= sd; v1 *= sd; if (t0 > t1) [t0, v0, t1, v1] = [t1, v1, t0, v0];
    const vt = (t: number) => v0 + (v1 - v0) * (t - t0) / (t1 - t0), vmin = S.hw + B.hw / c - 0.05;
    let r0 = Math.max(S.e0, t0), r1 = Math.min(S.e1, t1); if (r1 - r0 < LINK_MIN) continue;
    // ikki yoʻlak orasida joy bor va masofa chegaradan oshmaydi
    const k = (v1 - v0) / (t1 - t0);
    if (Math.abs(k) < 1e-6) { if (v0 < vmin || v0 > LINK_MAX) continue; }
    else { const x0 = r0 + (vmin - vt(r0)) / k, x1 = r0 + (LINK_MAX - vt(r0)) / k; r0 = Math.max(r0, Math.min(x0, x1)); r1 = Math.min(r1, Math.max(x0, x1)); if (r1 - r0 < LINK_MIN) continue; }
    const reg: XY[] = [at(S, r0, sd * S.hw), at(S, r1, sd * S.hw), at(S, r1, sd * vt(r1)), at(S, r0, sd * vt(r0))], bl: [number, number][] = [];
    for (const q of [...CB.hits(reg, TOL).map(x => lay.cols[x]), ...HB.hits(reg, TOL).map(x => o.hard[x])]) { const ts = q.map(p => loc(S, p)[0]); bl.push([Math.min(...ts), Math.max(...ts)]); }
    for (const g of gapsOf(r0, r1, bl)) for (const [t, w] of places(g)) {
      const len = vt(t), e = at(S, t, sd * len), tb = loc(B, e)[0], wb = w / 2 / c; if (tb - wb < B.e0 - 0.05 || tb + wb > B.e1 + 0.05) continue;
      const q = rectAlong(at(S, t), [S.n[0] * sd, S.n[1] * sd], len, w); if (!inRing(q, A) || other(q, i, j) || !free(q)) continue;
      links.push({ a: i, ta: t, wa: w / 2, b: j, tb, wb, q, lost: SB.hits(q, TOL) });
    }
  }
  // yoʻlak uchining davomi: tik (yoki qiya) boshqa yoʻlakkacha
  for (let i = 0; i < segs.length; i++) for (const dir of [1, -1]) {
    const S = segs[i], tE = dir > 0 ? S.L : 0, P = at(S, tE), d: XY = [S.u[0] * dir, S.u[1] * dir], c0: Link[] = [];
    for (let j = 0; j < segs.length; j++) {
      const B = segs[j], sn = crs(d, B.u); if (i === j || Math.abs(sn) < 0.35) continue;
      const x = crs([B.o[0] - P[0], B.o[1] - P[1]], B.u) / sn; if (x < 0.5 || x - B.hw / Math.abs(sn) > LEAD_MAX) continue;
      const tb = loc(B, [P[0] + d[0] * x, P[1] + d[1] * x])[0];
      for (const w of [LINK_W, LINK_MIN]) {
        const wb = w / 2 / Math.abs(sn); if (tb - wb < B.e0 - 0.05 || tb + wb > B.e1 + 0.05) continue;
        const q = rectAlong(P, d, x, w); if (!free(q) || other(q, i, j)) continue;
        c0.push({ a: i, ta: tE, wa: 0, b: j, tb, wb, q, lost: SB.hits(q, TOL) }); break;
      }
    }
    links.push(...c0);
  }
  // uzilib qolgan guruhlar: eng qisqa qiya yoʻl (boshqa yoʻli boʻlmasa)
  {
    const par = segs.map((_, i) => i), find = (i: number): number => par[i] === i ? i : (par[i] = find(par[i])), size = (r: number) => { let n = 0; for (let k = 0; k < N; k++) if (sSeg[k] >= 0 && find(sSeg[k]) === r) n++; return n; };
    for (const l of links) par[find(l.a)] = find(l.b);
    for (let guard = 0; guard < 8; guard++) {
      const roots = uniq(segs.map((_, i) => find(i))).map(r => ({ r, n: size(r) })).sort((a, b) => b.n - a.n); if (roots.length < 2) break;
      const main = roots[0].r; let done = false;
      for (const { r, n } of roots.slice(1)) {
        if (n < 4) continue;
        const nodes = (f: (i: number) => boolean) => segs.flatMap((s, i) => f(i) ? Array.from({ length: Math.max(2, Math.ceil((s.e1 - s.e0) / 3)) }, (_, k, m = Math.max(2, Math.ceil((s.e1 - s.e0) / 3))) => ({ i, t: s.e0 + Math.min(3, (s.e1 - s.e0) / 2) + Math.max(0, s.e1 - s.e0 - 6) * k / (m - 1) })) : []);
        const X = nodes(i => find(i) === r), Y = nodes(i => find(i) === main), pr: { x: { i: number; t: number }; y: { i: number; t: number }; l: number }[] = [];
        for (const x of X) for (const y of Y) { const l = dist(at(segs[x.i], x.t), at(segs[y.i], y.t)); if (l > 1 && l < LINK_MAX) pr.push({ x, y, l }); }
        pr.sort((a, b) => mm(a.l) - mm(b.l));
        for (const p of pr.slice(0, 600)) {
          const a = at(segs[p.x.i], p.x.t), b = at(segs[p.y.i], p.y.t), q = rectAlong(a, unit(a, b), p.l, LINK_MIN); if (!free(q) || other(q, p.x.i, p.y.i)) continue;
          links.push({ a: p.x.i, ta: p.x.t, wa: 2.75, b: p.y.i, tb: p.y.t, wb: 2.75, q, lost: SB.hits(q, TOL) }); par[find(p.x.i)] = find(p.y.i); done = true; break;
        }
      }
      if (!done) break;
    }
  }
  // ---------- rampa uchidan yoʻlakkacha yoʻl ----------
  /**
   * E nuqtadan d yoʻnalishda eni w li yoʻl kiradigan eng yaqin yoʻlak: len — yoʻlak oʻqigacha (boʻylama kirishda — uchigacha). own — rampaning
   * oʻz shakllari: yoʻlakning ular kesgan joyiga kirib boʻlmaydi; rampa yoʻlak oʻqida tursa, yoʻlak uning oyogʻidan boshlanadi
   */
  const cast = (E: XY, d: XY, w: number, max: number, own: XY[][], land = false): { join: Join; len: number; near: number } | null => {
    let best: { join: Join; len: number; near: number } | null = null;
    segs.forEach((s, i) => {
      const [t0, v0] = loc(s, E), sn = dot(d, s.n), cs = dot(d, s.u); let r: { join: Join; len: number; near: number } | null = null;
      if (Math.abs(sn) > 0.3) {
        const len = -v0 / sn, near = len - s.hw / Math.abs(sn), t = t0 + len * cs, wj = w / 2 / Math.abs(sn);
        // maydonchaning oʻrtasi yoʻlak ustida boʻlishi mumkin (egri rampa yoʻlakka yonma-yon tushganda)
        if (len > 0 && near > (land ? -s.hw / Math.abs(sn) : -0.06) && t - wj > s.e0 - 0.05 && t + wj < s.e1 + 0.05) r = { join: { seg: i, t, w: wj }, len, near: Math.max(land ? 0 : -1, near) };
      } else if (Math.abs(v0) <= Math.max(0.3, s.hw - w / 2 + 0.3)) {
        const tE = cs > 0 ? s.e0 : s.e1, len = (tE - t0) / cs;
        if (len > -0.06) r = { join: { seg: i, t: tE, w: 0 }, len: Math.max(0, len) + 0.3, near: len };
        else if ((cs > 0 ? s.e1 - t0 : t0 - s.e0) >= LINK_W) r = { join: { seg: i, t: t0, w: 0 }, len: 0, near: 0 };
      }
      if (!r || r.near > max || (best && r.near >= best.near)) return;
      const j = r.join; if (own.some(q => { const c = cutOf(s, q); return !!c && c[0] < j.t + j.w - 0.06 && c[1] > j.t - j.w + 0.06; })) return;
      best = r;
    });
    return best;
  };
  const leadFrom = (E: XY, d: XY, lanes: 1 | 2, own: XY[][], width?: number): Lead | null => {
    const rw = width ?? rampW(lanes), n: XY = [-d[1], d[0]], opts: Lead[] = [], mine = new Set(own.flatMap(q => CB.hits(q, TOL)));
    const fr = (q: XY[]) => inRing(q, A) && !HB.hits(q, TOL).length && !CB.hits(q, TOL).some(k => !mine.has(k)) && !own.some(z => hitT(z, q, 0.05));
    const add = (rects: XY[][], join: Join, len: number) => opts.push({ rects, join, len, lost: uniq(rects.flatMap(q => SB.hits(q, TOL))) });
    const shifts = lanes === 2 && rw > 6.2 ? [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75] : [0], ws = lanes === 2 ? [LINK_W, LINK_MIN] : [rw];
    out: for (const w of ws) for (const s of shifts) {
      const P: XY = [E[0] + n[0] * s, E[1] + n[1] * s], h = cast(P, d, w, LEAD_MAX, own); if (!h) continue;
      if (h.near < 0.02 && h.join.w === 0) { add([], h.join, 0); break out; }
      const q = rectAlong(P, d, h.len, w); if (fr(q)) { add([q], h.join, h.near); break out; }
    }
    // maydoncha (6 m, ustunlar orasida ≥ 5,5 m) va yonga burilish
    for (const w of [LINK_W, LINK_MIN]) {
      const land = rectAlong(E, d, w, rw); if (!fr(land)) continue;
      for (const sd of [1, -1]) {
        const C: XY = [E[0] + d[0] * w / 2, E[1] + d[1] * w / 2], e: XY = [n[0] * sd, n[1] * sd], h = cast(C, e, w, SIDE_MAX + rw / 2, own, true); if (!h || h.join.w === 0) continue;
        const q = rectAlong(C, e, h.len, w); if (fr(q)) add([land, q], h.join, h.near + w);
      }
      break;
    }
    return opts.sort((a, b) => mm(a.lost.length + a.len * 0.1) - mm(b.lost.length + b.len * 0.1))[0] ?? null;
  };
  /** yoʻlak oʻrtasidan kesilsa — ikki yangi uch paydo boʻladi, ularni ulash kerak */
  const cutPen = (quads: XY[][]) => { let p = 0; for (const s of segs) { let a = Infinity, b = -Infinity; for (const q of quads) { const c = cutOf(s, q); if (c) { a = Math.min(a, c[0]); b = Math.max(b, c[1]); } } if (b > a && a - s.s0 > 2 && s.s1 - b > 2) p += 4; } return p; };
  // ---------- koʻcha rampasi yoki darvoza ----------
  const street: Placed[] = [];
  if (o.atGrade) {
    for (const e of [...(o.entry ? [{ p: o.entry.at, d: [-Math.cos(o.entry.dir), -Math.sin(o.entry.dir)] as XY }] : []), ...edgePts(A)]) {
      const l = leadFrom(e.p, e.d, 2, [], LINK_W); if (!l) continue;
      street.push({ ramp: null, mouth: { at: e.p, dir: Math.atan2(-e.d[1], -e.d[0]) }, joins: [l.join], rects: l.rects, lost: l.lost, root: true, cost: l.lost.length + l.len * 0.05 + (o.entry ? dist(e.p, o.entry.at) * 0.1 : 0) + (o.mouthCost?.(e.p) ?? 0) });
    }
  } else for (const G of geos) {
    if (G.lanes !== o.up.lanes) continue;
    const l = leadFrom(G.g.foot, G.g.head, G.lanes, G.g.quads); if (!l) continue;
    const lost = uniq([...G.g.quads.flatMap(q => SB.hits(q, TOL)), ...l.lost]);
    street.push({ ramp: { kind: 'kocha', lanes: G.lanes, quads: G.g.quads, head: G.at, foot: G.g.foot, headDir: [-G.d[0], -G.d[1]], footDir: G.g.head }, mouth: { at: G.at, dir: Math.atan2(-G.d[1], -G.d[0]) }, joins: [l.join], rects: l.rects, lost, root: true, cost: lost.length + l.len * 0.05 + cutPen(G.g.quads) + G.pen - (G.here ? 1000 - (o.entry ? 3 * dist(G.at, o.entry.at) : 0) : 0) + (G.g.quads.length > 1 ? CURVE_PEN : 0) });
  }
  street.sort((a, b) => mm(a.cost) - mm(b.cost));
  // ---------- ichki rampa ----------
  const inner: Placed[] = [];
  if (o.down.n > 0) {
    const rw = rampW(o.down.lanes);
    const at0 = (join: Join): Lead => ({ rects: [], join, lost: [], len: 0 });
    // avval faqat rampaning oʻz oʻrni baholanadi, uchlaridagi yoʻllar — arzonidan boshlab (yakuniy narx undan kam boʻlmaydi)
    const cand: { E1: XY; d: XY; q: XY[]; l1: () => Lead | null; l2: () => Lead | null; base: number; own: number[] }[] = [];
    const put = (E1: XY, d: XY, q: XY[], l1: () => Lead | null, l2: () => Lead | null) => { const own = SB.hits(q, TOL); cand.push({ E1, d, q, l1, l2, own, base: own.length + cutPen([q]) }); };
    const solve = () => {
      const best: number[] = [];
      for (const c of cand.sort((a, b) => mm(a.base) - mm(b.base))) {
        if (best.length >= INNER_N && c.base >= best[INNER_N - 1]) break;
        const l1 = c.l1(), l2 = l1 && c.l2(); if (!l1 || !l2) continue;
        const lost = uniq([...c.own, ...l1.lost, ...l2.lost]), cost = c.base - c.own.length + lost.length + (l1.len + l2.len) * 0.05, E2: XY = [c.E1[0] + c.d[0] * RAMP_LEN, c.E1[1] + c.d[1] * RAMP_LEN];
        inner.push({ ramp: { kind: 'ichki', lanes: o.down.lanes, quads: [c.q], head: c.E1, foot: E2, headDir: [-c.d[0], -c.d[1]], footDir: c.d }, mouth: null, joins: [l1.join, l2.join], rects: [...l1.rects, ...l2.rects], lost, root: false, cost });
        let k = best.length; while (k > 0 && best[k - 1] > cost) k--; best.splice(k, 0, cost);
      }
      cand.length = 0;
    };
    segs.forEach((s, i) => {
      const lo = s.e0 + rw / 2, hi = s.e1 - rw / 2, ts: number[] = []; for (let t = lo; t <= hi + 1e-6; t += 1) ts.push(t); if (hi > lo) ts.push(hi);
      for (const sd of [1, -1]) {
        const d: XY = [s.n[0] * sd, s.n[1] * sd], reg = [at(s, s.e0, sd * s.hw), at(s, s.e1, sd * s.hw), at(s, s.e1, sd * (s.hw + 6)), at(s, s.e0, sd * (s.hw + 6))], ln = uniq(CB.hits(reg, TOL).map(k => Math.round(loc(s, cen(lay.cols[k]))[0] * 100) / 100)).sort((a, b) => a - b);
        const mids = ln.slice(1).map((x, k) => (x + ln[k]) / 2).filter((x, k) => ln[k + 1] - ln[k] > 5 && x >= lo && x <= hi);
        // yoʻlakka tik: bir uchi shu yoʻlak chetida, ikkinchisi — narigi yoʻlakka ochiladi
        for (const t of [...ts, ...mids]) {
          const E1 = at(s, t, sd * s.hw), q = rectAlong(E1, d, RAMP_LEN, rw); if (!inRing(q, A) || HB.hits(q, TOL).length) continue;
          put(E1, d, q, () => at0({ seg: i, t, w: Math.min(3, rw / 2) }), () => leadFrom([E1[0] + d[0] * RAMP_LEN, E1[1] + d[1] * RAMP_LEN], d, o.down.lanes, [q]));
        }
        // yoʻlak yonida, qator oʻrnida: ikki uchidagi maydonchadan shu (yoki qoʻshni) yoʻlakka buriladi. Maydonchalar ustunlar orasiga tushsin
        const c = COL_HALF + 0.01, tp: number[] = []; for (let t = s.e0 + LINK_MIN; t + RAMP_LEN + LINK_MIN <= s.e1 + 1e-6; t += 1.25) tp.push(t);
        for (const x of ln) for (const w of [LINK_W, LINK_MIN]) tp.push(x + c + w, x - c - w - RAMP_LEN);
        // shu tomondagi qator ortida devorgacha boʻsh tasma qolsa — rampa oʻsha yerda: qatordan faqat ikki oʻtish joyi ketadi
        const back = depth(i, sd);
        for (const v of back > 0 ? [s.hw + rw / 2, s.hw + back + rw / 2 + TOL] : [s.hw + rw / 2]) for (const t of tp) {
          if (t < s.e0 || t + RAMP_LEN > s.e1) continue;
          const E1 = at(s, t, sd * v), q = rectAlong(E1, s.u, RAMP_LEN, rw); if (!inRing(q, A) || HB.hits(q, TOL).length || (v > s.hw + rw / 2 && SB.hits(q, TOL).length)) continue;
          put(E1, s.u, q, () => leadFrom(E1, [-s.u[0], -s.u[1]], o.down.lanes, [q]), () => leadFrom(at(s, t + RAMP_LEN, sd * v), s.u, o.down.lanes, [q]));
        }
      }
    });
    solve();
    // yoʻlak oʻqida: ikki uchi oʻsha yoʻlakning qolgan qismlariga ochiladi (tor garaj)
    if (!inner.some(x => x.cost <= 16)) segs.forEach((s, i) => { for (let t = s.e0 + 6; t + RAMP_LEN + 6 <= s.e1 + 1e-6; t += 2.5) { const E1 = at(s, t), q = rectAlong(E1, s.u, RAMP_LEN, rw); if (!inRing(q, A) || HB.hits(q, TOL).length) continue; put(E1, s.u, q, () => at0({ seg: i, t, w: 0 }), () => at0({ seg: i, t: t + RAMP_LEN, w: 0 })); } });
    solve(); inner.sort((a, b) => mm(a.cost) - mm(b.cost));
  }
  const clash = (a: Placed, b: Placed) => (a.ramp?.quads ?? []).some(q => (b.ramp?.quads ?? []).some(z => hitT(q, z, -0.2)) || b.rects.some(z => hitT(q, z, TOL))) || (b.ramp?.quads ?? []).some(q => a.rects.some(z => hitT(q, z, TOL)));
  /** eng arzon, bir-biridan ≥ gap uzoq nomzodlar */
  const pick = (L: Placed[], n: number, ok: (p: Placed) => boolean, gap = 5): Placed[] => { const out: Placed[] = []; for (const p of L) { if (out.length >= n) break; const c = p.ramp ? cen(p.ramp.quads.flat()) : p.mouth!.at; if (out.some(q => dist(q.ramp ? cen(q.ramp.quads.flat()) : q.mouth!.at, c) < gap) || !ok(p)) continue; out.push(p); } return out; };

  // ---------- berilgan rampalar bilan tarmoq ----------
  interface Net { score: number; pieces: Piece[]; on: Link[]; pa: Int32Array; pb: Int32Array; idx: number[]; joins: { p: number; t: number; w: number; root: boolean }[]; dead: Uint8Array; tails: { p: number; side: -1 | 1; x: number }[]; main: Uint8Array; pl: Placed[] }
  const network = (pl: Placed[]): Net | null => {
    const quads = pl.flatMap(p => p.ramp?.quads ?? []), dead = new Uint8Array(N), pieces: Piece[] = [], bySeg: number[][] = [];
    for (const p of pl) for (const k of p.lost) dead[k] = 1;
    segs.forEach((s, i) => {
      let iv: [number, number][] = [[s.e0, s.e1]];
      for (const q of quads) { const c = cutOf(s, q); if (c) iv = iv.flatMap(([a, b]): [number, number][] => c[1] <= a || c[0] >= b ? [[a, b]] : [...(c[0] - a > 0.5 ? [[a, c[0]] as [number, number]] : []), ...(b - c[1] > 0.5 ? [[c[1], b] as [number, number]] : [])]); }
      bySeg.push(iv.map(([t0, t1]) => pieces.push({ seg: i, t0, t1, st: [] }) - 1));
    });
    const pieceAt = (seg: number, t: number, w: number) => { for (const p of bySeg[seg]) if (t - w >= pieces[p].t0 - 0.06 && t + w <= pieces[p].t1 + 0.06) return p; return -1; };
    for (let k = 0; k < N; k++) { if (dead[k]) continue; const p = sSeg[k] < 0 ? -1 : pieceAt(sSeg[k], sT[k], sH[k]); if (p < 0) dead[k] = 1; else pieces[p].st.push(k); }
    for (const p of pieces) p.st.sort((a, b) => sT[a] - sT[b]);
    const joins: Net['joins'] = []; for (const x of pl) for (const j of x.joins) { const p = pieceAt(j.seg, j.t, j.w); if (p < 0) return null; joins.push({ p, t: j.t, w: j.w, root: x.root }); }
    // har juft boʻlakka: ikki chetdagi eng arzon ulovchilar (90 m dan uzunda — oraliqda ham)
    const grp = new Map<number, { l: Link; t: number; c: number; pa: number; pb: number }[]>();
    for (const l of links) {
      const pa = pieceAt(l.a, l.ta, l.wa), pb = pa < 0 ? -1 : pieceAt(l.b, l.tb, l.wb); if (pb < 0 || quads.some(q => hitT(q, l.q, 0.05))) continue;
      let c = 0; for (const k of l.lost) if (!dead[k]) c++;
      const lo = Math.min(pa, pb), key = lo * 65536 + Math.max(pa, pb), g = grp.get(key), e = { l, t: lo === pa ? l.ta : l.tb, c, pa, pb }; if (g) g.push(e); else grp.set(key, [e]);
    }
    const on: { l: Link; pa: number; pb: number; c: number; side: number }[] = [];
    for (const g of grp.values()) {
      const t0 = Math.min(...g.map(e => e.t)), t1 = Math.max(...g.map(e => e.t)), best = (f: (e: { t: number; c: number }) => number, side: number) => { let b = g[0], bv = Infinity; for (const e of g) { const v = f(e); if (v < bv) { bv = v; b = e; } } if (bv < Infinity && !on.some(x => x.l === b.l)) on.push({ l: b.l, pa: b.pa, pb: b.pb, c: b.c, side }); };
      if (t1 - t0 < 12) { best(e => e.c + 0.02 * Math.min(e.t - t0, t1 - e.t), 0); continue; }
      best(e => e.t > t0 + 8 ? Infinity : e.c + 0.02 * (e.t - t0), -1); best(e => e.t < t1 - 8 ? Infinity : e.c + 0.02 * (t1 - e.t), 1);
      const m = Math.ceil((t1 - t0) / 90); for (let k = 1; k < m; k++) { const tc = t0 + (t1 - t0) * k / m; best(e => Math.abs(e.t - tc) > 8 ? Infinity : e.c + 0.02 * Math.abs(e.t - tc), 2); }
    }
    // baho: yetib boriladigan joylar − ulovchi va boshi berk qismlar narxi
    const M = on.length, nN = 2 * M + joins.length, nP = new Int32Array(nN), nT = new Float64Array(nN), nW = new Float64Array(nN), nO = new Int32Array(nN).fill(-1), nR = new Uint8Array(nN), nL = new Float64Array(nN);
    on.forEach((x, i) => { const a = 2 * i, b = a + 1; nP[a] = x.pa; nT[a] = x.l.ta; nW[a] = x.l.wa; nO[a] = b; nP[b] = x.pb; nT[b] = x.l.tb; nW[b] = x.l.wb; nO[b] = a; nL[a] = nL[b] = dist(at(segs[x.l.a], x.l.ta), at(segs[x.l.b], x.l.tb)); });
    joins.forEach((j, i) => { const a = 2 * M + i; nP[a] = j.p; nT[a] = j.t; nW[a] = j.w; nR[a] = j.root ? 1 : 0; });
    const use = new Uint8Array(M).fill(1), byP: number[][] = pieces.map(() => []); for (let a = 0; a < nN; a++) byP[nP[a]].push(a); for (const l of byP) l.sort((a, b) => nT[a] - nT[b]);
    const par = new Int32Array(pieces.length), find = (i: number): number => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    const hits = new Uint8Array(N), prev = new Int32Array(nN), next = new Int32Array(nN), deg = new Int32Array(nN), dep = new Float64Array(nN), gone = new Uint8Array(nN), rootJ = joins.findIndex(j => j.root);
    const act = (a: number) => a >= 2 * M || use[a >> 1] === 1;
    const judge = (out?: Net['tails'], mainOut?: Uint8Array): number => {
      hits.fill(0); for (let i = 0; i < pieces.length; i++) par[i] = i;
      let J = 0; for (let i = 0; i < M; i++) if (use[i]) { par[find(on[i].pa)] = find(on[i].pb); J -= 0.25; for (const k of on[i].l.lost) hits[k] = 1; }
      let mr = rootJ >= 0 ? find(joins[rootJ].p) : -1;
      if (mr < 0) { const cnt = new Map<number, number>(); pieces.forEach((p, i) => { const r = find(i); cnt.set(r, (cnt.get(r) ?? 0) + p.st.length); }); mr = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0]; }
      for (const j of joins) if (find(j.p) !== mr) J -= 500;
      const st: number[] = [];
      for (let p = 0; p < pieces.length; p++) { let l = -1; for (const a of byP[p]) { if (!act(a)) continue; prev[a] = l; next[a] = -1; if (l >= 0) next[l] = a; l = a; } }
      for (let a = 0; a < nN; a++) { if (!act(a)) continue; gone[a] = 0; dep[a] = 0; deg[a] = (prev[a] >= 0 ? 1 : 0) + (next[a] >= 0 ? 1 : 0) + (nO[a] >= 0 ? 1 : 0) + (nR[a] ? 2 : 0); if (deg[a] <= 1) st.push(a); }
      const order: [number, number, number][] = [];
      while (st.length) { const a = st.pop()!; if (gone[a]) continue; gone[a] = 1; for (const [b, l] of [[prev[a], prev[a] >= 0 ? nT[a] - nT[prev[a]] : 0], [next[a], next[a] >= 0 ? nT[next[a]] - nT[a] : 0], [nO[a], nL[a]]]) { if (b < 0 || gone[b]) continue; order.push([a, b, l]); if (--deg[b] <= 1) st.push(b); } }
      for (let i = order.length - 1; i >= 0; i--) { const [a, b, l] = order[i]; dep[a] = dep[b] + l; }
      for (let p = 0; p < pieces.length; p++) {
        if (find(p) !== mr) continue; if (mainOut) mainOut[p] = 1;
        const P = pieces[p]; let n = 0, a0 = -1, a1 = -1; for (const k of P.st) if (!hits[k]) { n++; if (a0 < 0) a0 = k; a1 = k; } if (!n) continue; J += n;
        let f = -1, l = -1; for (const a of byP[p]) if (act(a)) { if (f < 0) f = a; l = a; } if (f < 0) continue;
        for (const [side, x] of [[-1, nT[f] - nW[f] - sT[a0] + dep[f]], [1, sT[a1] - nT[l] - nW[l] + dep[l]]] as [-1 | 1, number][]) { if (x <= TAIL_OK) continue; J -= x <= TAIL_MAX ? 3 : 7 + (x - TAIL_MAX) * 0.3; out?.push({ p, side, x }); }
      }
      return J;
    };
    // ortiqcha ulovchilarni olib tashlash: ikki tartibda (yigʻuvchi yoʻl bir chetda toʻgʻri chiqsin), yaxshisi qoladi
    let bestJ = -Infinity, bestU = use.slice();
    for (const s of [1, -1]) {
      use.fill(1); let J = judge();
      for (const i of on.map((_, k) => k).sort((a, b) => (on[a].side === 2 ? 0 : on[a].side === s ? 1 : 2) - (on[b].side === 2 ? 0 : on[b].side === s ? 1 : 2) || on[b].c - on[a].c || a - b)) { use[i] = 0; const J2 = judge(); if (J2 >= J - 1e-9) J = J2; else use[i] = 1; }
      if (J > bestJ) { bestJ = J; bestU = use.slice(); }
    }
    use.set(bestU); const tails: Net['tails'] = [], main = new Uint8Array(pieces.length); judge(tails, main);
    // rampaning bir uchi tarmoqdan ajralib qolgan — bunday reja yaramaydi
    if (joins.some(j => !main[j.p])) return null;
    for (let k = 0; k < N; k++) if (hits[k]) dead[k] = 1;
    const idx = on.map((_, i) => i).filter(i => use[i] && main[on[i].pa]);
    return { score: bestJ, pieces, on: idx.map(i => on[i].l), pa: Int32Array.from(idx, i => on[i].pa), pb: Int32Array.from(idx, i => on[i].pb), idx, joins, dead, tails, main, pl };
  };

  // ---------- rampalarni tanlash ----------
  let best: Net | null = null, bestV = -Infinity;
  const take = (pl: Placed[]): boolean => { const n = network(pl); if (!n) return false; const v = n.score - pl.reduce((t, p) => t + Math.max(0, p.cost + (p.cost < -500 ? 1000 : 0) - p.lost.length) * 0.5, 0); if (v > bestV) { bestV = v; best = n; } return true; };
  const isHere = (p: Placed) => p.cost < -500;
  const mid = (p: Placed) => cen(p.ramp!.quads.flat());
  const tryUp = (s: Placed | null) => {
    // ikki rampa kerak boʻlsa — ikkinchisining bir nechta oʻrni; hech biri ulanmasa, bittasi bilan
    const pairs = s && !o.atGrade && o.up.n > 1 ? pick(street, 3, p => dist(mid(s), mid(p)) >= 40 && !clash(p, s), 15).map(x => [s, x]) : [];
    for (const up of [...pairs, s ? [s] : []]) {
      if (o.down.n <= 0) { if (take(up)) return; continue; }
      let ok = 0;
      for (const x of pick(inner, 9, p => up.every(q => !clash(p, q)))) { const dn = [x]; for (let k = 1; k < o.down.n; k++) { const y = inner.find(p => [...up, ...dn].every(q => !clash(p, q)) && dist(mid(p), mid(x)) >= 30); if (y) dn.push(y); } if (take([...up, ...dn]) && ++ok >= 3) break; }
      if (ok) return;
    }
    take(s ? [s] : []);
  };
  // berilgan kirish joyi ustuvor; u garajni yarmidan kesib qoʻysa (joylarning beshdan biridan koʻpi yoʻqolsa) — boshqa joylar ham sinaladi
  const S1 = pick(street, 3, isHere, 1.4), S2 = pick(street, 3, p => !isHere(p), 4);
  for (const s of S1) tryUp(s);
  if (bestV < 0.8 * N - 15) { if (S1.length) bestV += 10 + 0.15 * N; for (const s of S2.length || S1.length ? S2 : [null]) tryUp(s); }
  if (!best) return null;
  const net = best as Net;

  // ---------- chizma ----------
  const turns: XY[][] = [], alive = new Uint8Array(N);
  net.pieces.forEach((p, i) => { if (net.main[i]) for (const k of p.st) if (!net.dead[k]) alive[k] = 1; });
  for (const t of net.tails) { const st = net.pieces[t.p].st.filter(k => alive[k]); const k = t.side < 0 ? st[0] : st[st.length - 1]; if (k == null) continue; alive[k] = 0; turns.push(stalls[k]); }
  const turnSet = new Set(turns), aisles: XY[][] = [];
  net.pieces.forEach((p, i) => {
    if (!net.main[i]) return; const s = segs[p.seg]; let a = Infinity, b = -Infinity, nj = 0;
    for (const k of p.st) if (alive[k] || turnSet.has(stalls[k])) { a = Math.min(a, sT[k] - sH[k]); b = Math.max(b, sT[k] + sH[k]); }
    const jn = (t: number, w: number) => { nj++; a = Math.min(a, t - w); b = Math.max(b, t + w); };
    net.on.forEach((l, k) => { if (net.pa[k] === i) jn(l.ta, l.wa); if (net.pb[k] === i) jn(l.tb, l.wb); }); for (const j of net.joins) if (j.p === i) jn(j.t, j.w);
    if (!nj) return; a = Math.max(a, p.t0); b = Math.min(b, p.t1); if (b - a < 0.3) return;
    aisles.push(rectAlong(at(s, a), s.u, b - a, 2 * s.hw));
  });
  aisles.push(...net.on.map(l => l.q), ...net.pl.flatMap(p => p.rects), ...turns);
  const ramps = net.pl.flatMap(p => p.ramp ? [p.ramp] : []), rq = ramps.flatMap(r => r.quads);
  return { stalls: stalls.filter((_, k) => alive[k]), aisles, cols: lay.cols.filter(c => !rq.some(q => hitT(c, q, TOL))), turns, ramps, mouth: net.pl.find(p => p.root)?.mouth ?? null, rampFit: !!(S1.length || S2.length), downFit: !o.down.n || ramps.some(r => r.kind === 'ichki'), score: bestV };
}
