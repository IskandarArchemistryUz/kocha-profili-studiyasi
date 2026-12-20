/**
 * 19.12 (egasi: «proyezdga joy yetmasa — oraliqni ochish kerak»): yongʻin yoʻlagini hovlidagi chiziqdan koʻchagacha olib chiqish.
 * Toʻgʻri nur (core/firenet.ts) faqat roʻparadagi oʻtishni koʻradi; bu yerda yoʻl burchak aylanib (torets yonidagi yoʻlakdan) topiladi.
 *  1) exitLines — koʻchali chetdan binolar orasidagi oʻtish boʻylab ichkariga kiradigan oʻqlar (qiya oʻtishda — bino devoriga parallel);
 *  2) flood — oʻqlardan boshlab mashina yeta oladigan kataklar (1 m toʻr): chiziq tanlashda «yetib boʻladimi» tekshiruvi;
 *  3) route — chiziqdan eng yaqin oʻq yoki yoʻlakkacha toʻgʻri burchakli yoʻl (burilish va tor joy qimmatroq).
 * Yoʻlak cheti devordan kamida GAP m (derazasiz torets va oʻtish; 675-bandning 5–8 m i — kelish fasadida). ANDOZA eskiz.
 */
import type { XY } from './geo';
import { pointIn } from './plan';
import type { Seg } from './firenet';

/** yoʻlak chetidan devorgacha eng kichik boʻsh joy, m: oʻtishda (6 m oʻtish, 4,2 m yoʻlak) va hovli ichida */
const GAP_OUT = 0.7, GAP = 0.9;
const segD = (p: XY, a: XY, b: XY): number => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };

export interface FireSpace { exits: Seg[]; reach(p: XY): boolean; route(from: Seg[], to: Seg[], useExits: boolean): Seg[] | null }

export function fireSpace(bld: XY[][], outer: XY[], park: XY[][], w: number, edgeOk: (p: XY, n: XY) => boolean): FireSpace {
  const boxes = [...bld, ...park].map(r => ({ r, x0: Math.min(...r.map(p => p[0])), x1: Math.max(...r.map(p => p[0])), y0: Math.min(...r.map(p => p[1])), y1: Math.max(...r.map(p => p[1])) })), nB = bld.length;
  /** eng yaqin toʻsiqqacha masofa (≤ 8 m gacha aniq); avtoturargoh chetiga tegish mumkin */
  const clear = (q: XY): number => { let m = 8; for (let k = 0; k < boxes.length; k++) { const b = boxes[k], add = k < nB ? 0 : GAP; if (q[0] < b.x0 - 8 || q[0] > b.x1 + 8 || q[1] < b.y0 - 8 || q[1] > b.y1 + 8) continue; if (pointIn(q, [b.r])) return -1; for (let i = 0; i < b.r.length; i++) m = Math.min(m, segD(q, b.r[i], b.r[(i + 1) % b.r.length]) + add); } return m; };
  const edgeD = (q: XY) => { let m = Infinity; for (let i = 0; i < outer.length; i++) m = Math.min(m, segD(q, outer[i], outer[(i + 1) % outer.length])); return m; };
  // bino devorlari yoʻnalishlari (0–180°, 1° gacha)
  const dirs: number[] = []; for (const r of bld) r.forEach((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 6) return; const t = ((Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI; if (!dirs.some(x => { const d = Math.abs(x - t); return Math.min(d, Math.PI - d) < 0.012; })) dirs.push(t); });

  const exits: Seg[] = [];
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i], b = outer[(i + 1) % outer.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < w + 2) continue;
    const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n: XY = [-u[1], u[0]]; const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!pointIn([m[0] + n[0] * 0.5, m[1] + n[1] * 0.5], [outer])) n = [-n[0], -n[1]];
    const vs = dirs.map(t => { const v: XY = [Math.cos(t), Math.sin(t)], k = v[0] * n[0] + v[1] * n[1]; return Math.abs(k) < 0.94 ? null : (k < 0 ? [-v[0], -v[1]] : v) as XY; }).filter((v): v is XY => !!v); if (!vs.length) vs.push(n);
    const depth = (p: XY, v: XY) => { let d = 0; for (let t = 0.5; t <= 60; t += 1) { const q: XY = [p[0] + v[0] * t, p[1] + v[1] * t]; if (!pointIn(q, [outer]) || clear(q) < w / 2 + GAP_OUT) break; d = t; } return d; };
    for (const v of vs) {
      let run: { s: number; d: number }[] = [];
      const flush = () => { if (run.length) { const k = Math.max(1, Math.round((run[run.length - 1].s - run[0].s) / 15)); for (let j = 0; j < k; j++) { const x = run[Math.min(run.length - 1, Math.floor(run.length * (j + 0.5) / k))], p: XY = [a[0] + u[0] * x.s, a[1] + u[1] * x.s]; if (edgeOk(p, [-n[0], -n[1]])) exits.push([p, [p[0] + v[0] * x.d, p[1] + v[1] * x.d]]); } } run = []; };
      for (let s = w / 2 + 0.5; s <= L - w / 2 - 0.5; s += 0.2) { const d = depth([a[0] + u[0] * s, a[1] + u[1] * s], v); if (d >= 8) run.push({ s, d }); else flush(); }
      flush();
    }
  }

  // yetib boriladigan kataklar
  let seen: Set<string> | null = null; const key = (p: XY) => Math.round(p[0]) + ',' + Math.round(p[1]);
  const flood = () => { const S = new Set<string>(), Q: XY[] = []; for (const [p, q] of exits) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let t = 0; t <= L; t += 0.5) { const x: XY = [Math.round(p[0] + (q[0] - p[0]) * t / L), Math.round(p[1] + (q[1] - p[1]) * t / L)], k = key(x); if (!S.has(k)) { S.add(k); Q.push(x); } } }
    while (Q.length) { const p = Q.pop()!; for (const v of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q: XY = [p[0] + v[0], p[1] + v[1]], k = key(q); if (S.has(k) || !pointIn(q, [outer]) || edgeD(q) < w / 2 + 0.5 || clear(q) < w / 2 + GAP) continue; S.add(k); Q.push(q); } } return S; };
  const reach = (p: XY) => (seen ??= flood()).has(key(p));

  const route = (from: Seg[], to: Seg[], useExits: boolean): Seg[] | null => {
    const T = [...from].sort((x, y) => Math.hypot(y[1][0] - y[0][0], y[1][1] - y[0][1]) - Math.hypot(x[1][0] - x[0][0], x[1][1] - x[0][1]))[0]; if (!T) return null;
    const L = Math.hypot(T[1][0] - T[0][0], T[1][1] - T[0][1]) || 1, u: XY = [(T[1][0] - T[0][0]) / L, (T[1][1] - T[0][1]) / L], P = (i: number, j: number): XY => [T[0][0] + u[0] * i - u[1] * j, T[0][1] + u[1] * i + u[0] * j];
    const goals = [...to.map(s => ({ s, exit: false })), ...(useExits ? exits.map(s => ({ s, exit: true })) : [])]; if (!goals.length) return null;
    const D: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]], cost = new Map<string, number>(), prev = new Map<string, string>(), cell = new Map<string, number>();
    const pass = (i: number, j: number) => { const k = i + ',' + j; let c = cell.get(k); if (c == null) { const q = P(i, j); c = !pointIn(q, [outer]) || edgeD(q) < w / 2 + 0.5 ? -1 : clear(q); cell.set(k, c); } return c; };
    // oddiy chelakli navbat (qadam narxi ≥ 1)
    const B: string[][] = []; const push = (k: string, c: number, p?: string) => { if (c >= (cost.get(k) ?? Infinity) - 1e-9) return; cost.set(k, c); if (p) prev.set(k, p); else prev.delete(k); (B[Math.floor(c)] ??= []).push(k); };
    for (const s of from) { const l = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]); for (let t = 0; t <= l; t += 0.5) { const q: XY = [s[0][0] + (s[1][0] - s[0][0]) * t / l - T[0][0], s[0][1] + (s[1][1] - s[0][1]) * t / l - T[0][1]], i = Math.round(q[0] * u[0] + q[1] * u[1]), j = Math.round(-q[0] * u[1] + q[1] * u[0]); for (let d = 0; d < 4; d++) push(`${i},${j},${d}`, t < 1 || t > l - 1 ? 0 : 6); } }
    const hit = (q: XY) => { let b: { g: typeof goals[number]; d: number } | null = null; for (const g of goals) { const d = segD(q, g.s[0], g.s[1]); if (d < 0.75 && (!b || d < b.d)) b = { g, d }; } return b?.g ?? null; };
    for (let c = 0; c < Math.min(B.length, 400); c++) for (let x = 0; x < (B[c]?.length ?? 0); x++) {
      const k = B[c][x], [i, j, d] = k.split(',').map(Number), cc = cost.get(k)!; if (Math.floor(cc) !== c) continue;
      const g = hit(P(i, j));
      if (g) {
        const path: [number, number][] = [[i, j]]; for (let q = prev.get(k); q; q = prev.get(q)) { const [a, b] = q.split(',').map(Number); const l = path[path.length - 1]; if (l[0] !== a || l[1] !== b) path.push([a, b]); } path.reverse();
        const pts: XY[] = []; path.forEach((p, m) => { const a = path[m - 1], b = path[m + 1]; if (!a || !b || (b[0] - p[0]) * (p[1] - a[1]) !== (b[1] - p[1]) * (p[0] - a[0])) pts.push(P(p[0], p[1])); });
        // uchlar aniq oʻqlarga tushadi (toʻr qadami 1 m)
        const snap = (p: XY, o: XY | undefined, s: Seg): XY => { const v: XY = [s[1][0] - s[0][0], s[1][1] - s[0][1]], l2 = v[0] ** 2 + v[1] ** 2, e: XY = o ? [p[0] - o[0], p[1] - o[1]] : [-v[1], v[0]], den = e[0] * v[1] - e[1] * v[0];
          if (o && Math.abs(den) > 0.5 * Math.hypot(...e) * Math.sqrt(l2)) { const t = ((s[0][0] - o[0]) * v[1] - (s[0][1] - o[1]) * v[0]) / den; return [o[0] + e[0] * t, o[1] + e[1] * t]; }
          const t = Math.max(0, Math.min(1, ((p[0] - s[0][0]) * v[0] + (p[1] - s[0][1]) * v[1]) / l2)); return [s[0][0] + v[0] * t, s[0][1] + v[1] * t]; };
        const s0 = [...from].sort((a, b) => segD(pts[0], a[0], a[1]) - segD(pts[0], b[0], b[1]))[0];
        pts[0] = snap(pts[0], pts[1], s0); if (pts.length > 1) pts[pts.length - 1] = snap(pts[pts.length - 1], pts[pts.length - 2], g.s); else pts.push(snap(pts[0], undefined, g.s));
        const out: Seg[] = []; for (let m = 0; m + 1 < pts.length; m++) if (Math.hypot(pts[m + 1][0] - pts[m][0], pts[m + 1][1] - pts[m][1]) > 0.05) out.push([pts[m], pts[m + 1]]);
        if (g.exit) out.push([pts[pts.length - 1], g.s[0]]);
        return out;
      }
      D.forEach(([di, dj], e) => { if (e === (d + 2) % 4) return; const a = i + di, b = j + dj, cl = pass(a, b); if (cl < w / 2 + GAP) return; push(`${a},${b},${e}`, cc + 1 + (e === d ? 0 : 7) + 0.8 * Math.max(0, w / 2 + 3 - cl), k); });
    }
    return null;
  };
  return { exits, reach, route };
}
