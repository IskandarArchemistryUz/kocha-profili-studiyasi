/**
 * Hovlidagi yongʻin-qutqaruv yoʻlagi — oʻq chiziqlari tarmogʻi (17.12, egasi: «yoʻlaklar bir-biriga aniq bogʻlansin, koʻchaga
 * bogʻlansin, oʻrtada uzilib qolmasin, bogʻlanishlar chiroyli boʻlsin»).
 *
 * Avval yoʻlak binolar atrofidagi tasma (bufer d+w − bufer d) edi: tasma binolar orasida boʻlaklanib, ikki yoʻlak yonma-yon,
 * U shaklli boʻlaklar va boshi berk uchlar qolardi. Endi yoʻlak toʻgʻri oʻq chiziqlaridan yigʻiladi:
 *  1) baland binoning har fasadi (≥ 6 m) boʻylab, fasaddan o = d + w/2 masofada (675-band: yoʻlak cheti devordan d) chiziq,
 *     uchlari o ga uzaytiriladi — qoʻshni fasad chiziqlari burchakda aniq kesishadi;
 *  2) chiziq faqat ruxsat etilgan joyda qoladi: har qanday binodan ≥ o, kvartal ichida (chetdan ≥ w/2), avtoturargohdan tashqarida;
 *  3) deyarli ustma-ust parallel chiziqlar (≤ 2,5 m) bitta oʻrta chiziqqa birlashtiriladi; oraligʻi < w + 6 m boʻlgan ikki yoʻlak
 *     (meʼyor boʻyicha ikkalasi ham kerak) — har biri oʻz fasadiga 1 m yaqinlashadi (675-band: d 9 → 8 m), oradagi maysa kengayadi;
 *  4) har boʻsh uch oʻz yoʻnalishida ≤ 30 m davom ettiriladi — boshqa chiziqqa yoki kvartal chetiga (koʻchaga) yetsa ulanadi;
 *  5) kesishmadan keyin o + 1 m dan qisqa «dum» kesiladi (toza L/T tutashma).
 * Natija — kesmalar; koridor, burilish radiusi va koʻchaga ulanishni landscape.ts quradi. ANDOZA eskiz: aniq trassa — loyihachi.
 */
import { pnUA } from './plannorm';
import type { XY } from './geo';
import { pointIn } from './plan';
import type { FireSpace } from './fireroute';

export type Seg = [XY, XY];

const segD = (p: XY, a: XY, b: XY): number => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const ringD = (p: XY, r: XY[]) => { let m = Infinity; for (let i = 0; i < r.length; i++) m = Math.min(m, segD(p, r[i], r[(i + 1) % r.length])); return m; };
const BOX = new WeakMap<XY[], number[]>();
/** nuqta halqa ichida yoki chetiga x dan yaqin (pointIn || ringD < x); uzoq binolar chegara-quti bilan tashlab ketiladi — natija bir xil */
export function nearR(p: XY, r: XY[], x: number): boolean {
  let b = BOX.get(r); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (const q of r) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); } BOX.set(r, b); }
  const m = Math.max(0, x) + 1e-6; if (p[0] < b[0] - m || p[0] > b[2] + m || p[1] < b[1] - m || p[1] > b[3] + m) return false;
  return pointIn(p, [r]) || ringD(p, r) < x;
}
/**
 * 22.12 (tezlik, PR 1098 qoldigʻi): `rs.some(r => nearR(p, r, x))` bilan aynan bir xil, lekin faqat nuqta katagidagi halqalar tekshiriladi
 * (20 m katak, halqa qutisi GEXP ga kengaytirib joylanadi). x > GEXP yoki halqa kam boʻlsa — oddiy aylanish.
 */
const GEXP = 16, GC = 20, GRID = new WeakMap<XY[][], { n: number; m: Map<number, number[]> }>();
const gk = (X: number, Y: number) => X * 100003 + Y;
export function nearAny(p: XY, rs: XY[][], x: number): boolean {
  if (x > GEXP || rs.length < 8) return rs.some(r => nearR(p, r, x));
  let g = GRID.get(rs);
  if (!g || g.n !== rs.length) {
    g = { n: rs.length, m: new Map() };
    for (let i = 0; i < rs.length; i++) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const q of rs[i]) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); }
      for (let X = Math.floor((a - GEXP) / GC); X <= Math.floor((c + GEXP) / GC); X++) for (let Y = Math.floor((b - GEXP) / GC); Y <= Math.floor((d + GEXP) / GC); Y++) { const k = gk(X, Y), v = g.m.get(k); if (v) v.push(i); else g.m.set(k, [i]); }
    }
    GRID.set(rs, g);
  }
  const ids = g.m.get(gk(Math.floor(p[0] / GC), Math.floor(p[1] / GC))); if (!ids) return false;
  for (const i of ids) if (nearR(p, rs[i], x)) return true;
  return false;
}
const len = (s: Seg) => Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]);
const dirOf = (s: Seg): XY => { const l = len(s) || 1; return [(s[1][0] - s[0][0]) / l, (s[1][1] - s[0][1]) / l]; };

/** ikki kesma kesishmasi: s boʻyicha parametr (metr) yoki null */
function cross(s: Seg, q: Seg): number | null {
  const [p, r2] = s, [a, b] = q, r: XY = [r2[0] - p[0], r2[1] - p[1]], v: XY = [b[0] - a[0], b[1] - a[1]];
  const den = r[0] * v[1] - r[1] * v[0]; if (Math.abs(den) < 1e-9) return null;
  const w: XY = [a[0] - p[0], a[1] - p[1]], t = (w[0] * v[1] - w[1] * v[0]) / den, u = (w[0] * r[1] - w[1] * r[0]) / den;
  if (t < -1e-6 || t > 1 + 1e-6 || u < -0.02 || u > 1.02) return null;
  return t * len(s);
}

export function fireNet(bld: XY[][], tall: boolean[], outer: XY[], park: XY[][], w: number, d: number, skip?: boolean[][], base?: Seg[]): Seg[] {
  const o = d + w / 2;
  const okPt = (q: XY, soft = 0) => pointIn(q, [outer]) && ringD(q, outer) >= w / 2 - 0.05
    && !nearAny(q, bld, o - 0.2 - soft) && park.every(r => !nearR(q, r, w / 2));
  // 1–2) fasad chiziqlari, ruxsat etilgan qismlari
  // (base berilgan boʻlsa — chiziqlar tayyor: past binolar, lowSides)
  let segs: Seg[] = (base ?? []).map(s => { const u = dirOf(s), go = (p: XY, k: number): XY => { let q = p; for (let t = 0.5; t <= o; t += 0.5) { const x: XY = [p[0] + u[0] * t * k, p[1] + u[1] * t * k]; if (!okPt(x)) break; q = x; } return q; }; return [go(s[0], -1), go(s[1], 1)]; });
  if (!base) bld.forEach((r0, k) => {
    if (!tall[k]) return;
    const r = r0;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 6 || skip?.[k]?.[i]) continue;
      const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let n: XY = [u[1], -u[0]]; if (pointIn([m[0] + n[0] * 0.3, m[1] + n[1] * 0.3], [r])) n = [-n[0], -n[1]];   // tashqi normal
      const P: XY = [a[0] + n[0] * o - u[0] * o, a[1] + n[1] * o - u[1] * o], T = L + 2 * o;
      let s0 = -1;
      const ts: number[] = []; for (let t = 0; t < T; t += 0.5) ts.push(t); ts.push(T, T + 1);
      for (const t of ts) {
        const q: XY = [P[0] + u[0] * t, P[1] + u[1] * t], ok = t <= T && okPt(q);
        if (ok && s0 < 0) s0 = t;
        if (!ok && s0 >= 0) { const e = Math.min(t - 0.5, T); if (e - s0 >= 6) segs.push([[P[0] + u[0] * s0, P[1] + u[1] * s0], [P[0] + u[0] * e, P[1] + u[1] * e]]); s0 = -1; }
      }
    }
  });
  // 3) parallel yonma-yon / bir chiziqdagi kesmalar birlashadi
  for (let changed = !base, guard = 0; changed && guard < 200; guard++) {   // tayyor chiziqlar (base) surilmaydi — fasadgacha ≤ 8 m saqlansin
    changed = false;
    outer_: for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const A = segs[i], Bs = segs[j], u = dirOf(A), v = dirOf(Bs);
      if (Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.035) continue;
      const n: XY = [-u[1], u[0]], off = (p: XY) => (p[0] - A[0][0]) * n[0] + (p[1] - A[0][1]) * n[1], pr = (p: XY) => (p[0] - A[0][0]) * u[0] + (p[1] - A[0][1]) * u[1];
      const ob = (off(Bs[0]) + off(Bs[1])) / 2; if (Math.abs(ob) > 2.5) continue;   // 675-band: birlashgan yoʻlak cheti ikkala fasaddan ham ≤ 10 m
      const a0 = 0, a1 = len(A), b0 = Math.min(pr(Bs[0]), pr(Bs[1])), b1 = Math.max(pr(Bs[0]), pr(Bs[1]));
      const gap = Math.max(b0 - a1, a0 - b1); if (gap > (Math.abs(ob) < 1 ? 3 : -2)) continue;   // parallel — ustma-ust tushsin; bir chiziqda — ≤ 3 m uzilish
      const la = a1, lb = b1 - b0, m = Math.abs(ob) < 1 ? 0 : ob * lb / (la + lb);   // uzunroq chiziqqa yaqinroq
      const lo = Math.min(a0, b0), hi = Math.max(a1, b1), at = (t: number): XY => [A[0][0] + u[0] * t + n[0] * m, A[0][1] + u[1] * t + n[1] * m];
      // birlashgan chiziq ham ruxsat etilgan joyda boʻlsin (binolarga yaqinlashishga 2 m gacha yon berish)
      let bad = false; for (let t = lo; t <= hi; t += 1) if (!okPt(at(t), Math.abs(m) + 0.5)) { bad = true; break; }
      if (bad) continue;
      segs[i] = [at(lo), at(hi)]; segs.splice(j, 1); changed = true; break outer_;
    }
  }
  // 3a) uzunroq parallel yoʻlak yonidagi (< w + 3 m) qisqa yoʻlak — ortiqcha (ikki yoʻlak orasida tor maysa qolmasin)
  if (!base) segs = segs.filter((A, i) => !segs.some((Bs, j) => {
    if (j === i || len(Bs) <= len(A)) return false; const u = dirOf(Bs), v = dirOf(A); if (Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.035) return false;
    const n: XY = [-u[1], u[0]], off = (p: XY) => (p[0] - Bs[0][0]) * n[0] + (p[1] - Bs[0][1]) * n[1], pr = (p: XY) => (p[0] - Bs[0][0]) * u[0] + (p[1] - Bs[0][1]) * u[1];
    const ob = (off(A[0]) + off(A[1])) / 2, a0 = Math.min(pr(A[0]), pr(A[1])), a1 = Math.max(pr(A[0]), pr(A[1]));
    return Math.abs(ob) < w + 3 && a0 >= -1 && a1 <= len(Bs) + 1;
  }));
  // 3b) yaqin parallel ikki yoʻlak bir-biridan uzoqlashadi (har biri ≤ 1 m, devorgacha ≥ d − 1)
  if (!base) segs = segs.map((A, i) => {
    const u = dirOf(A), n: XY = [-u[1], u[0]]; let push = 0;
    for (let j = 0; j < segs.length; j++) { if (j === i) continue; const Bs = segs[j], v = dirOf(Bs); if (Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.035) continue;
      const off = (p: XY) => (p[0] - A[0][0]) * n[0] + (p[1] - A[0][1]) * n[1], pr = (p: XY) => (p[0] - A[0][0]) * u[0] + (p[1] - A[0][1]) * u[1];
      const ob = (off(Bs[0]) + off(Bs[1])) / 2, b0 = Math.min(pr(Bs[0]), pr(Bs[1])), b1 = Math.max(pr(Bs[0]), pr(Bs[1]));
      if (Math.abs(ob) < 2.5 || Math.abs(ob) > w + 6 || b1 < 0 || b0 > len(A)) continue;
      push = ob > 0 ? -1 : 1; break; }
    if (!push) return A;
    const mv = (p: XY): XY => [p[0] + n[0] * push, p[1] + n[1] * push], B2: Seg = [mv(A[0]), mv(A[1])];
    for (let t = 0; t <= len(B2); t += 1) { const q: XY = [B2[0][0] + u[0] * t, B2[0][1] + u[1] * t]; if (!okPt(q, 1.05)) return A; }
    return B2;
  });
  // 4) boʻsh uchlar davom ettiriladi: boshqa chiziqqa yoki kvartal chetiga
  const touches = (p: XY, k: number) => segs.some((s, j) => j !== k && segD(p, s[0], s[1]) < 0.6);
  for (let k = 0; k < segs.length; k++) for (const end of [0, 1] as const) {
    const s = segs[k], E = s[end]; if (touches(E, k)) continue;
    const u = dirOf(s), dv: XY = end ? u : [-u[0], -u[1]];
    for (let t = 0.5; t <= 30; t += 0.5) {
      const q: XY = [E[0] + dv[0] * t, E[1] + dv[1] * t];
      if (!pointIn(q, [outer]) || nearAny(q, bld, 1) || park.some(r => pointIn(q, [r]))) {
        if (!pointIn(q, [outer]) || ringD(q, outer) < 0.6) { const ns = [...s] as Seg; ns[end] = q; segs[k] = ns; }   // kvartal chetiga (koʻchaga) yetdi
        break;
      }
      if (ringD(q, outer) < 0.6) { const ns = [...s] as Seg; ns[end] = q; segs[k] = ns; break; }
      if (touches(q, k)) { const ns = [...s] as Seg; ns[end] = q; segs[k] = ns; break; }
    }
  }
  // 4b) kvartal chetiga chiqqan qoʻshni uchlar chet boʻylab yoʻlak bilan ulanadi (egasining 5-qoidasi: qatorlar yoʻllari boʻylama yoʻl bilan):
  // yoʻlak chetdan 1,6 m ichkarida, binolardan ≥ 2 m; ≤ 40 m oraliqdagi qoʻshni uchlar orasida — ortiqcha ogʻizlar keyin kesiladi, tarmoq uzilmaydi
  const S = w / 2 + 1.6, ends: { e: number; t: number }[] = [];
  for (const sg of segs) for (const E of sg) { let bi = -1, bd = 0.8; for (let i = 0; i < outer.length; i++) { const dd = segD(E, outer[i], outer[(i + 1) % outer.length]); if (dd < bd) { bd = dd; bi = i; } }
    if (bi < 0) continue; const a = outer[bi], b = outer[(bi + 1) % outer.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); ends.push({ e: bi, t: ((E[0] - a[0]) * (b[0] - a[0]) + (E[1] - a[1]) * (b[1] - a[1])) / L }); }
  const spineOk = (q: XY) => pointIn(q, [outer]) && !nearAny(q, bld, 2) && park.every(r => !pointIn(q, [r]));
  for (let ei = 0; ei < outer.length; ei++) {
    const ts = ends.filter(x => x.e === ei).map(x => x.t).sort((x, y) => x - y); if (ts.length < 2) continue;
    const a = outer[ei], b = outer[(ei + 1) % outer.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let n: XY = [-u[1], u[0]]; const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!pointIn([mid[0] + n[0] * 2, mid[1] + n[1] * 2], [outer])) n = [-n[0], -n[1]];
    const at = (t: number): XY => [a[0] + u[0] * t + n[0] * S, a[1] + u[1] * t + n[1] * S];
    for (let k = 0; k + 1 < ts.length; k++) {
      const t0 = ts[k], t1 = ts[k + 1]; if (t1 - t0 < w + 2 || t1 - t0 > (skip ? 50 : 40)) continue;
      let ok = true; for (let t = t0; t <= t1; t += 1) if (!spineOk(at(t))) { ok = false; break; }
      if (ok) segs.push([at(t0), at(t1)]);
    }
  }
  // 5) kesishmadan keyingi qisqa dumlar
  segs = segs.map((s, k) => {
    const L = len(s), ts = segs.flatMap((q, j) => { if (j === k) return []; const t = cross(s, q); return t == null ? [] : [t]; });
    if (!ts.length) return s;
    const u = dirOf(s), lo = Math.min(...ts), hi = Math.max(...ts);
    const edgeEnd = (p: XY) => ringD(p, outer) < 1;
    let a = 0, b = L;
    if (lo > 0.3 && lo < o + 1 && !edgeEnd(s[0])) a = lo;
    if (L - hi > 0.3 && L - hi < o + 1 && !edgeEnd(s[1])) b = hi;
    return [[s[0][0] + u[0] * a, s[0][1] + u[1] * a], [s[0][0] + u[0] * b, s[0][1] + u[1] * b]] as Seg;
  }).filter(s => len(s) >= 3);
  return segs;
}

/**
 * 19.12: bir-biridan uzoq binolarda oʻq chiziqlari alohida guruhlarga boʻlinib qoladi — graf tanlovi uzuq tarmoqni qabul qilmasdi va
 * boʻlaklar qiya bogʻlovchi bilan ulanardi. Guruhlar kesmaga tik (yoki uning davomi boʻyicha) eng qisqa toʻgʻri bilan ulanadi; ikki boʻsh
 * uchni tutashtiradigan bogʻlovchi afzal. Keyin ≤ LOOP_MAX oraliqdagi boʻsh uchlar juftlanib halqaga aylanadi (ikki 12 × 12 m aylanish
 * maydonchasidan kam qoplama). Tarmoq allaqachon yaxlit boʻlsa — oʻzgarishsiz.
 */
const LOOP_MAX = 45, JOIN_MAX = 80;
function netGroups(S: Seg[]): number[] { const id = S.map((_, i) => i), root = (i: number): number => (id[i] === i ? i : (id[i] = root(id[i])));
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++)
      if (cross(S[i], S[j]) != null || S[i].some(p => segD(p, S[j][0], S[j][1]) < 0.6) || S[j].some(p => segD(p, S[i][0], S[i][1]) < 0.6)) id[root(i)] = root(j);
    return S.map((_, i) => root(i));
}
/** tarmoq bir nechta alohida guruhdan iboratmi */
export const netSplit = (S: Seg[]): boolean => S.length > 1 && new Set(netGroups(S)).size > 1;
export function joinNet(segs: Seg[], bld: XY[][], outer: XY[], park: XY[][], w: number): Seg[] {
  if (segs.length < 2) return segs;
  const groups = netGroups;
  const S = segs.slice(), gapB = w / 2 + 5;   // bogʻlovchi cheti devordan ≥ 5 m
  const clear = (a: XY, b: XY) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= l + 0.5; t += 0.5) { const k = Math.min(1, t / (l || 1)), q: XY = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    if (!pointIn(q, [outer]) || ringD(q, outer) < w / 2 || nearAny(q, bld, gapB) || park.some(r => nearR(q, r, w / 2))) return false; } return true; };
  const free = (p: XY, k: number) => ringD(p, outer) > 1 && !S.some((s, j) => j !== k && segD(p, s[0], s[1]) < 0.6);
  for (let guard = 0; guard < 40; guard++) {
    const G = groups(S); if (new Set(G).size < 2) break;
    let best: { a: XY; b: XY; c: number; i: number } | null = null;
    for (let i = 0; i < S.length; i++) {
      const s = S[i], u = dirOf(s), L = len(s), pts: [XY, boolean][] = [[s[0], free(s[0], i)], [s[1], free(s[1], i)]];
      for (let t = 5; t < L - 4; t += 5) pts.push([[s[0][0] + u[0] * t, s[0][1] + u[1] * t], false]);
      for (const [p, f] of pts) for (const v of [[-u[1], u[0]], [u[1], -u[0]], u, [-u[0], -u[1]]] as XY[]) for (let j = 0; j < S.length; j++) {
        if (G[j] === G[i]) continue;
        const t = cross([p, [p[0] + v[0] * JOIN_MAX, p[1] + v[1] * JOIN_MAX]], S[j]); if (t == null || t < 0.3) continue;
        let q: XY = [p[0] + v[0] * t, p[1] + v[1] * t]; const e = S[j].find(x => Math.hypot(x[0] - q[0], x[1] - q[1]) < 1); if (e) q = e;
        const c = t - (f ? 12 : 0) - (e && free(e, j) ? 12 : 0);
        if ((!best || c < best.c - 1e-6) && clear(p, q)) best = { a: p, b: q, c, i };
      }
    }
    if (!best) break;
    // bogʻlovchi boshqa chiziqning uchidan ≤ 5 m narida tushsa — oʻz uchimiz shu tekislikka suriladi (mayda zinapoya qolmasin)
    const { a, b, i } = best, s = S[i], u = dirOf(s), k = s[0] === a ? 0 : s[1] === a ? 1 : -1;
    const G2 = k < 0 ? null : groups(S);   // 22.12 (tezlik): guruhlar bir marta — avval har j uchun ikki marta hisoblanardi (O(n³))
    const near = !G2 ? null : S.flatMap((x, j) => (G2[j] === G2[i] ? [] : x.map(e => ({ e, d: (e[0] - b[0]) * u[0] + (e[1] - b[1]) * u[1], h: Math.hypot(e[0] - b[0], e[1] - b[1]) })))).filter(x => x.h > 0.3 && x.h <= 5 && Math.abs(Math.abs(x.d) - x.h) < 0.3).sort((x, y) => x.h - y.h)[0];
    if (near) { const a2: XY = [a[0] + u[0] * near.d, a[1] + u[1] * near.d], ns: Seg = k === 0 ? [a2, s[1]] : [s[0], a2]; if (clear(a2, near.e) && clear(a, a2)) { S[i] = ns; S.push([a2, near.e]); continue; } }
    S.push([a, b]);
  }
  // boʻsh uchlar juftlanadi: eng yaqinidan boshlab
  for (let guard = 0; guard < 20; guard++) {
    const E = S.flatMap((s, i) => s.filter(p => free(p, i))); let best: { a: XY; b: XY; d: number } | null = null;
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const d = Math.hypot(E[i][0] - E[j][0], E[i][1] - E[j][1]); if (d > 3 && d <= LOOP_MAX && (!best || d < best.d) && !S.some(s => s.includes(E[i]) && s.includes(E[j])) && clear(E[i], E[j])) best = { a: E[i], b: E[j], d }; }
    if (!best) break; S.push([best.a, best.b]);
  }
  // yakka qolgan boʻsh uch — oʻz kesmasiga tik yoʻnalishda ≤ LOOP_MAX dagi yoʻlakka (halqa: aylanish maydonchasi kerak emas)
  for (let i = 0, n = S.length; i < n; i++) for (const p of S[i]) {
    if (!free(p, i)) continue;
    const u = dirOf(S[i]); let best: { q: XY; t: number } | null = null;
    for (const v of [[-u[1], u[0]], [u[1], -u[0]]] as XY[]) for (let j = 0; j < S.length; j++) {
      if (j === i) continue; const t = cross([p, [p[0] + v[0] * LOOP_MAX, p[1] + v[1] * LOOP_MAX]], S[j]); if (t == null || t < 3 || (best && t >= best.t)) continue;
      let q: XY = [p[0] + v[0] * t, p[1] + v[1] * t]; const e = S[j].find(x => Math.hypot(x[0] - q[0], x[1] - q[1]) < 1); if (e) q = e;
      if (clear(p, q)) best = { q, t };
    }
    if (best) S.push([p, best.q]);
  }
  return S;
}

/** hisobiy yongʻin avtomobili: eni va orqa oʻqdan old bampergacha, m — ANDOZA (umumiy uzunligi ≈ 11 m), meʼyor emas */
export const TRUCK_W = 2.5, TRUCK_F = 7.5;
/** tashqi radiusi Ro boʻlgan burilishda mashinaning ichki izi radiusi, m */
export const innerTrack = (Ro: number): number => Math.sqrt(Math.max(0, Ro * Ro - TRUCK_F * TRUCK_F)) - TRUCK_W;
/**
 * 19.12: 180° burilish (ketma-ket ikki burchak, oraligʻi ≤ 20 m) — mashina izi yoʻlakdan keng (5–6 m). Ichki tomon kengaytiriladi:
 * tashqi chet oʻzgarmaydi, ichki chet — mashina izi yoyi, toʻgʻri yoʻlakka 8 m da ravon qaytadi. Iz yoʻlakka sigʻsa — kerak emas.
 */
export function uBends(segs0: Seg[], w: number): XY[][] {
  // graf kesmalari mayda boʻlaklarga boʻlingan — tarmoqlanishsiz, bir chiziqdagi qoʻshnilar birlashtiriladi
  // (avval oʻq uchlari kesishmaga keltiriladi: chizishda burchak toʻlsin deb w/2 ga oshirilgan)
  const trim = (s: Seg, i: number): Seg => { const L = len(s), u = dirOf(s), ts = segs0.flatMap((q, j) => { const t = j === i ? null : cross(s, q); return t == null ? [] : [t]; }), lim = w / 2 + 0.5;
    const lo = Math.min(...ts.filter(t => t <= lim), Infinity), hi = Math.max(...ts.filter(t => L - t <= lim), -Infinity), P = (t: number): XY => [s[0][0] + u[0] * t, s[0][1] + u[1] * t];
    return [Number.isFinite(lo) ? P(lo) : s[0], Number.isFinite(hi) ? P(hi) : s[1]]; };
  const segs = segs0.map(trim).filter(s => len(s) > 0.05), same = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3;
  for (let ch = true; ch;) {
    ch = false;
    m: for (let i = 0; i < segs.length; i++) for (const k of [0, 1] as const) {
      const p = segs[i][k], N = segs.map((_, j) => j).filter(j => j !== i && segD(p, segs[j][0], segs[j][1]) < 0.3); if (N.length !== 1) continue;
      const j = N[0], x = segs[j], e = same(x[0], p) ? 1 : same(x[1], p) ? 0 : null; if (e == null) continue;
      const u = dirOf(segs[i]), v = dirOf(x); if (Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.02) continue;
      segs[i] = k === 0 ? [x[e], segs[i][1]] : [segs[i][0], x[e]]; segs.splice(j, 1); ch = true; break m;
    }
  }
  const out: XY[][] = [], at = (p: XY, s: Seg) => segs.filter(x => x !== s && segD(p, x[0], x[1]) < 0.3);
  for (const s of segs) {
    const L = len(s), Ro = L / 2 + w / 2; if (L < w + 4 || L > 20) continue;
    const A = at(s[0], s), Z = at(s[1], s); if (A.length !== 1 || Z.length !== 1) continue;
    const u = dirOf(s), away = (x: Seg, p: XY): { v: XY; l: number } | null => { const k = same(x[0], p) ? 1 : same(x[1], p) ? 0 : null; if (k == null) return null; const l = len(x) || 1; return { v: [(x[k][0] - p[0]) / l, (x[k][1] - p[1]) / l], l }; };
    const a = away(A[0], s[0]), z = away(Z[0], s[1]); if (!a || !z || a.v[0] * z.v[0] + a.v[1] * z.v[1] < 0.99 || Math.abs(a.v[0] * u[0] + a.v[1] * u[1]) > 0.1 || Math.min(a.l, z.l) < Ro + 8) continue;
    const Ri = innerTrack(Ro), hw = L / 2 - w / 2; if (Ri < 1 || Ri >= hw - 0.1) continue;
    const n = a.v, m: XY = [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2], c0 = Ro - w / 2, P = (x: number, y: number): XY => [m[0] + u[0] * x + n[0] * (c0 + y), m[1] + u[1] * x + n[1] * (c0 + y)];
    const r: XY[] = [], N = 16, q = hw + w / 2;   // tashqi yarim yoy yoʻlak oʻqigacha — faqat ichki qism qoʻshiladi
    r.push(P(q, 8)); for (let i = 0; i <= N; i++) { const t = Math.PI * i / N; r.push(P(Math.cos(t) * q, -Math.sin(t) * q)); } r.push(P(-q, 8), P(-hw, 8));
    for (let i = N; i >= 0; i--) { const t = Math.PI * i / N; r.push(P(Math.cos(t) * Ri, -Math.sin(t) * Ri)); } r.push(P(hw, 8));
    out.push(r);
  }
  return out;
}

/**
 * 19.12 (egasi): H < 28 m koʻp kvartirali bino — 666-band: kamida BITTA uzun tomondan, butun uzunligi boʻylab yetib kelish; 675-band:
 * yoʻlak chetidan devorgacha 5–8 m. Uzun tomoni koʻchaga qaragan (kvartal chetiga ≤ LOW_EDGE) yoki bor yoʻlakka yaqin binoga hech narsa
 * qoʻshilmaydi. Qolganiga bitta tomondan toʻgʻri yoʻlak: lowLanes — baland binolar tarmogʻi bor kvartalda, unga eng qisqa toʻgʻri bogʻlovchi bilan,
 * bir chiziqdagi qoʻshni past binolar bitta yoʻlakdan foydalanadi; lowSides — baland bino yoʻq kvartalda. edgeOk — chetning shu joyida koʻcha bormi.
 */
const lowD = (): number => (pnUA() ? 7 : 8), lowEdge = (): number => (pnUA() ? 7.5 : 8.5);   // Ukraina: ДБН Б.2.2-12, п. 15.3.1 — 5–7 m
type EdgeOk = (p: XY, n: XY) => boolean;
type Side = { a: XY; b: XY; n: XY; u: XY; l: number; i: number };
function lowTools(bld: XY[][], outer: XY[], w: number, edgeOk: EdgeOk) {
  const K = [0.05, 0.27, 0.5, 0.73, 0.95];
  const sidesOf = (r: XY[]): Side[] => { const L = r.map((p, i) => Math.hypot(r[(i + 1) % r.length][0] - p[0], r[(i + 1) % r.length][1] - p[1])), mx = Math.max(...L);
    return r.flatMap((a, i) => { if (L[i] < 0.6 * mx) return []; const b = r[(i + 1) % r.length], u: XY = [(b[0] - a[0]) / L[i], (b[1] - a[1]) / L[i]], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let n: XY = [u[1], -u[0]];
      if (pointIn([m[0] + n[0] * 0.3, m[1] + n[1] * 0.3], [r])) n = [-n[0], -n[1]]; return [{ a, b, n, u, l: L[i], i }]; }); };
  const pts = (s: Side) => K.map(k => [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k] as XY);
  const byLane = (s: Side, Q: Seg[]) => Q.length > 0 && pts(s).every(p => Math.min(...Q.map(q => segD([p[0] + s.n[0] * 0.1, p[1] + s.n[1] * 0.1], q[0], q[1]))) - w / 2 <= lowD() + 0.4);
  const byStreet = (s: Side) => pts(s).every(p => { for (let t = 0.5; t <= lowEdge(); t += 0.5) { const q: XY = [p[0] + s.n[0] * t, p[1] + s.n[1] * t]; if (!pointIn(q, [outer])) return edgeOk(q, s.n); if (bld.some(r => pointIn(q, [r]))) return false; } return false; });
  return { sidesOf, byLane, byStreet };
}
/**
 * Faqat past binolardan iborat kvartal: yoʻlak chiziqlari (lines) va ular xizmat qiladigan fasadlar (skip niqoblari); null — yoʻlak kerak emas.
 * Har qadamda eng koʻp binoga xizmat qiladigan chiziq (bir chiziqdagi qoʻshni fasadlar birga; ikki qator orasidagi chiziq ikkalasiga) olinadi.
 */
export function lowSides(low: XY[][], bld: XY[][], outer: XY[], w: number, ds: number[], edgeOk: EdgeOk, space: FireSpace): { skip: boolean[][]; lines: Seg[] } | null {
  const { sidesOf, byLane, byStreet } = lowTools(bld, outer, w, edgeOk);
  let rest = low.map((r, k) => ({ k: bld.indexOf(r) < 0 ? k : bld.indexOf(r), ss: sidesOf(r) })).filter(x => !x.ss.some(byStreet));
  if (!rest.length) return null;
  const skip = bld.map(r => r.map(() => true)), done: Seg[] = [];
  const okAt = (q: XY, o: number) => pointIn(q, [outer]) && ringD(q, outer) >= w / 2 + 0.5 && !nearAny(q, bld, o - 0.25);
  // mashina shu chiziqqa kira oladimi (core/fireroute.ts: koʻchadan oʻtish orqali, burchak aylanib ham)
  const reach = (T: Seg): boolean => { const L = len(T), u = dirOf(T); for (let t = 0; t <= L; t += 1) if (space.reach([T[0][0] + u[0] * t, T[0][1] + u[1] * t])) return true; return false; };
  for (let guard = 0; rest.length && guard < 80; guard++) {
    let best: { mark: [number, number][]; T: Seg; n: number; e: number; par: boolean } | null = null;
    for (const d of ds) for (const x of rest) for (const s of x.ss) for (const solo of [false, true]) {   // solo: umumiy chiziq toʻsilgan boʻlsa — faqat shu fasad
      const o = d + w / 2, P = (t: number): XY => [s.a[0] + s.u[0] * t + s.n[0] * o, s.a[1] + s.u[1] * t + s.n[1] * o], mark: [number, number][] = [[x.k, s.i]]; let lo = 0, hi = s.l;
      // bir chiziqdagi fasadlar (oraliq ≤ 40 m) zanjir boʻlib qoʻshiladi
      for (let ch = !solo; ch;) { ch = false; for (const y of rest) for (const z of y.ss) {
        if (z.n[0] * s.n[0] + z.n[1] * s.n[1] < 0.999 || Math.abs((z.a[0] - s.a[0]) * s.n[0] + (z.a[1] - s.a[1]) * s.n[1]) > 1.5 || mark.some(m => m[0] === y.k && m[1] === z.i)) continue;
        const g = [z.a, z.b].map(p => (p[0] - s.a[0]) * s.u[0] + (p[1] - s.a[1]) * s.u[1]), g0 = Math.min(...g), g1 = Math.max(...g); if (g0 > hi + 40 || g1 < lo - 40) continue;
        lo = Math.min(lo, g0); hi = Math.max(hi, g1); mark.push([y.k, z.i]); ch = true; } }
      // uchlari yon binoga yaqin boʻlsa ≤ 6 m qisqaradi (qoplam byLane da tekshiriladi)
      for (let k = 0; k < 6 && !okAt(P(lo), o); k++) lo++; for (let k = 0; k < 6 && !okAt(P(hi), o); k++) hi--;
      let ok = hi - lo >= 6; for (let t = lo; ok && t <= hi; t += 2) if (!okAt(P(t), o)) ok = false;
      if (!ok) continue;
      const T: Seg = [P(lo), P(hi)], n = rest.filter(y => y.ss.some(z => byLane(z, [T]))).length, e = -Math.min(...T.map(p => ringD(p, outer))), par = done.some(q => Math.abs(dirOf(q)[0] * s.u[1] - dirOf(q)[1] * s.u[0]) < 0.05);
      // teng boʻlsa: avvalgi chiziqlarga parallel, keyin hovli ichkarisidagisi
      if (n && (!best || n > best.n || (n === best.n && (par !== best.par ? par : e < best.e - 0.5))) && reach(T)) best = { mark, T, n, e, par };
    }
    if (!best) break;
    const T = best.T; done.push(T); for (const [k, i] of best.mark) skip[k][i] = false;
    rest = rest.filter(y => !y.ss.some(z => byLane(z, [T])));
  }
  return done.length ? { skip, lines: done } : null;
}
export function lowLanes(segs: Seg[], low: XY[][], bld: XY[][], outer: XY[], park: XY[][], w: number, edgeOk: EdgeOk, space: FireSpace): Seg[] {
  const { sidesOf, byLane, byStreet } = lowTools(bld, outer, w, edgeOk), S = segs.slice(); if (!S.length) return S;
  const room = (q: XY) => Math.min(...bld.map(r => (pointIn(q, [r]) ? -1 : ringD(q, r))), ...park.map(r => (pointIn(q, [r]) ? -1 : ringD(q, r) + 4)));
  /** kesmadagi eng kichik devorgacha masofa; kvartaldan chiqsa — −1 */
  const roomAlong = (a: XY, b: XY) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); let m = Infinity; for (let t = 0; t <= l + 0.5; t += 1) { const k = Math.min(1, t / (l || 1)), q: XY = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; if (!pointIn(q, [outer]) || ringD(q, outer) < w / 2 + 1.5) return -1; m = Math.min(m, room(q)); if (m < 0) return -1; } return m; };
  type Link = { a: XY; b: XY; c: number };
  const links = (T: Seg): Link[] => {
    const L = len(T), u = dirOf(T), out: Link[] = [], anchors: [XY, XY[], number][] = [[T[0], [[-u[0], -u[1]], [-u[1], u[0]], [u[1], -u[0]]], 0], [T[1], [u, [-u[1], u[0]], [u[1], -u[0]]], 0]];
    for (let t = 1; t < L; t += 4) anchors.push([[T[0][0] + u[0] * t, T[0][1] + u[1] * t], [[-u[1], u[0]], [u[1], -u[0]]], 12]);
    for (const [p, vs, pen] of anchors) for (const v of vs) {
      let t = Infinity; for (const s of S) { const x = cross([p, [p[0] + v[0] * JOIN_MAX, p[1] + v[1] * JOIN_MAX]], s); if (x != null && x < t) t = x; }
      if (!Number.isFinite(t)) continue; const q: XY = [p[0] + v[0] * t, p[1] + v[1] * t]; if (t > 0.3 && roomAlong(p, q) < w / 2 + 3) continue;
      out.push({ a: p, b: q, c: t + pen });
    }
    return out.sort((x, y) => x.c - y.c);
  };
  let rest = low.map(sidesOf).filter(ss => !ss.some(s => byStreet(s) || byLane(s, S)));
  for (let guard = 0; rest.length && guard < 60; guard++) {
    let best: { T: Seg; L: Link[]; c: number } | null = null, far0 = null as { T: Seg; n: number } | null;
    for (const ss of rest) for (const s of ss) for (const d of [6.5, 5.2, 7.8]) {
      const o = d + w / 2, at = (t: number): XY => [s.a[0] + s.u[0] * t + s.n[0] * o, s.a[1] + s.u[1] * t + s.n[1] * o];
      // shu chiziqdan foydalana oladigan qoʻshni past binolar
      const ext = rest.flatMap(x => (x === ss ? [] : x.filter(z => Math.abs(z.n[0] * s.u[0] + z.n[1] * s.u[1]) < 0.035).flatMap(z => { const f = (p: XY) => ((p[0] - at(0)[0]) * -s.n[0] + (p[1] - at(0)[1]) * -s.n[1]), e = f(z.a), g = (p: XY) => (p[0] - s.a[0]) * s.u[0] + (p[1] - s.a[1]) * s.u[1]; return Math.abs(Math.abs(e) - 6.5 - w / 2) <= 1.4 && z.n[0] * s.n[0] * Math.sign(e) + z.n[1] * s.n[1] * Math.sign(e) > 0.9 ? [[Math.min(g(z.a), g(z.b)), Math.max(g(z.a), g(z.b))]] : []; })));
      const spans: [number, number][] = [[0, s.l]]; let lo = 0, hi = s.l; for (const e of ext.sort((x, y) => Math.abs(x[0]) - Math.abs(y[0]))) { lo = Math.min(lo, e[0]); hi = Math.max(hi, e[1]); spans.push([lo, hi]); }
      for (const [x, y] of spans) {
        const T: Seg = [at(x), at(y)]; if (roomAlong(T[0], T[1]) < w / 2 + 4.9) continue;
        const n = rest.filter(q => q.some(z => byLane(z, [T]))).length; if (!n) continue;
        const A = links(T); if (!A.length) { if (!far0 || n > far0.n || (n === far0.n && len(T) < len(far0.T))) if (space.reach([(T[0][0] + T[1][0]) / 2, (T[0][1] + T[1][1]) / 2])) far0 = { T, n }; continue; }
        const L1 = A[0], far = A.find(l => Math.hypot(l.a[0] - L1.a[0], l.a[1] - L1.a[1]) >= len(T) / 2 && Math.hypot(l.b[0] - L1.b[0], l.b[1] - L1.b[1]) > w + 4 && l.c <= LOOP_MAX);
        const c = (len(T) + L1.c + (far ? far.c : 34)) / n;   // 34 m — aylanish maydonchasi (144 m²) oʻrnini bosadigan yoʻlak
        if (!best || c < best.c - 1e-6) best = { T, L: far ? [L1, far] : [L1], c };
      }
    }
    if (!best) { const R = far0 && space.route([far0.T], S, false); if (!far0 || !R) break; S.push(far0.T, ...R); rest = rest.filter(ss => !ss.some(s => byLane(s, S))); continue; }
    S.push(best.T); for (const l of best.L) { if (Math.hypot(l.a[0] - l.b[0], l.a[1] - l.b[1]) > 0.3) S.push([l.a, l.b]); }
    rest = rest.filter(ss => !ss.some(s => byLane(s, S)));
  }
  return S;
}
/**
 * Yakuniy tekshiruv (19.12): radius, alleya va ogʻiz tanlashdan keyin ham yoʻlak yetmay qolgan past binolarga — fasad boʻylab toʻgʻri yoʻlak
 * va uni tarmoqqa (boʻlmasa koʻchaga) olib chiqadigan yoʻl. served — yakuniy sirt boʻyicha oʻlchov (core/fireaccess.ts bilan bir xil 5 nuqta).
 */
export function lowRepair(low: XY[][], bld: XY[][], outer: XY[], park: XY[][], w: number, edgeOk: EdgeOk, space: FireSpace, net: Seg[], served: (pts: XY[], n: XY) => boolean): { T: Seg; R: Seg[]; own: XY[] }[] {
  const { sidesOf } = lowTools(bld, outer, w, edgeOk), out: { T: Seg; R: Seg[]; own: XY[] }[] = [];
  const PT = (s: Side) => [0.05, 0.27, 0.5, 0.73, 0.95].map(k => [s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k] as XY);
  for (const r of low) {
    const ss = sidesOf(r); if (ss.some(s => served(PT(s), s.n))) continue;
    let best: { T: Seg; R: Seg[]; own: XY[]; c: number } | null = null;
    for (const s of ss) for (const d of [5.5, 5.05, 6.5, 7.5]) {
      const o = d + w / 2, at = (t: number): XY => [s.a[0] + s.u[0] * t + s.n[0] * o, s.a[1] + s.u[1] * t + s.n[1] * o];
      let ok = true; for (let t = 0; ok && t <= s.l; t += 0.5) { const q = at(t); ok = pointIn(q, [outer]) && ringD(q, outer) >= w / 2 && !bld.some(b => nearR(q, b, w / 2 + (b === r ? 4.9 : 0.9))) && !park.some(b => nearR(q, b, w / 2)); }
      if (!ok) continue;
      const T: Seg = [at(0), at(s.l)], R = space.route([T], [...net, ...out.flatMap(x => [x.T, ...x.R])], false) ?? space.route([T], [], true); if (!R) continue;
      const c = R.reduce((q, x) => q + len(x), 0) + 12 * R.length; if (!best || c < best.c - 1e-6) best = { T, R, own: r, c };
      break;
    }
    if (best) out.push({ T: best.T, R: best.R, own: r });
  }
  return out;
}
/** koʻcha bitta uzun tomonidan ham yetmaydigan past binolar soni */
export function lowNeed(low: XY[][], bld: XY[][], outer: XY[], w: number, edgeOk: EdgeOk): number { const { sidesOf, byStreet } = lowTools(bld, outer, w, edgeOk); return low.filter(r => !sidesOf(r).some(byStreet)).length; }
/** alohida guruhlar va koʻchaga chiqmagan tarmoq — core/fireroute.ts yoʻli bilan ulanadi */
export function routeNet(segs: Seg[], outer: XY[], space: FireSpace): Seg[] {
  const S = segs.slice();
  for (let guard = 0; guard < 20; guard++) {
    const G = netGroups(S), ids = [...new Set(G)], of = (g: number) => S.filter((_, i) => G[i] === g), out = (A: Seg[]) => A.some(s => s.some(p => ringD(p, outer) < 1));
    let add: Seg[] | null = null;
    for (const g of ids) { const A = of(g); if (ids.length === 1 && out(A)) return S; add = space.route(A, S.filter((_, i) => G[i] !== g), !out(A)); if (add?.length) break; add = null; }
    if (!add) break; S.push(...add);
  }
  return S;
}
