/**
 * Planda shamol oqimi (27.10): ustun yoʻnalish boʻyicha oqim chiziqlari, binolar atrofida aylanib oʻtadi.
 * Sxematik model (CFD emas): bino masofa maydoni gradiyenti boʻyicha ogʻish, bino orqasida «shamol soyasi» — sekinlashish,
 * ochiq joyda tezlashish. Chiqish — mahalliy metrdagi chiziqlar va nisbiy tezlik (0–1).
 */
export type XY = [number, number];
export interface FlowLine { pts: XY[]; v: number[] }

/** blds — mahalliy metrdagi bino konturlari; fromDeg — shamol qayerdan esadi (0 — shimol, soat yoʻnalishida); R — yarim kenglik */
/** Tezlik maydoni (13.11, kanvas 12b — «earth» uslubi): n×n toʻr (qator — janubdan shimolga, markaz 0,0), nisbiy tezlik 0–1, bino ichida NaN */
export function windSpeedGrid(blds: XY[][], fromDeg: number, R: number, n = 160): { n: number; step: number; v: Float32Array } {
  const f = windField(blds, fromDeg, R), step = 2 * R / (n - 1), v = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const w = f.vel(-R + i * step, -R + j * step); v[j * n + i] = w ? Math.min(1, Math.hypot(w[0], w[1]) / 0.69) : NaN; }
  return { n, step, v };
}
export function windFlow(blds: XY[][], fromDeg: number, R: number, density = 0.5): FlowLine[] {
  const { S, vel, tang, wx, wy, G } = windField(blds, fromDeg, R);
  const out: FlowLine[] = [], nx = -wy, ny = wx, sp = R / (8 + 22 * density), step = G;
  for (let s = -R * 1.45, k = 1; s < R * 1.45; s += sp * (0.7 + 0.6 * jit(k++))) {   // 13.11: oraliq tasodifiy — qatorlar «chiziqli daftar» boʻlib koʻrinmaydi
    let x = -wx * R * 1.45 + nx * s, y = -wy * R * 1.45 + ny * s, L: XY[] = [], V: number[] = [];
    for (let t = 0; t < 1200; t++) {
      if (Math.abs(x) > R || Math.abs(y) > R) { if (L.length > 6) out.push({ pts: L, v: V }); L = []; V = []; x += wx * step; y += wy * step; if (t > 50 && Math.abs(x) > R * 1.5) break; continue; }
      const v = vel(x, y);
      if (!v) { const gx = S(x + step, y) - S(x - step, y), gy = S(x, y + step) - S(x, y - step), m0 = Math.hypot(gx, gy) || 1, tg = tang(gx / m0, gy / m0); x += (gx / m0 * 0.8 + tg[0] * 0.8) * step; y += (gy / m0 * 0.8 + tg[1] * 0.8) * step; if (L.length > 6) { out.push({ pts: L, v: V }); } L = []; V = []; continue; }
      L.push([x, y]); V.push(Math.min(1, Math.hypot(v[0], v[1]) / 0.69));
      const m = Math.hypot(v[0], v[1]) || 1; x += v[0] / m * step; y += v[1] / m * step;
      if (L.length > 140) { out.push({ pts: L, v: V }); L = [L[L.length - 1]]; V = [V[V.length - 1]]; }
    }
    if (L.length > 6) out.push({ pts: L, v: V });
  }
  return out;
}
const jit = (k: number) => { const x = Math.sin(k * 12.9898) * 43758.5453; return x - Math.floor(x); };
function inPoly(x: number, y: number, P: XY[]): boolean { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [e, f] = P[j]; if ((b > y) !== (f > y) && x < (e - a) * (y - b) / (f - b) + a) c = !c; } return c; }

/** Siniq chiziqni doira (markaz 0,0, radius r) bilan kesish: faqat ichki boʻlaklar, chegarada aniq nuqta bilan (12.11 — doiradan hech narsa chiqmasin) */
export function clipLine(pts: XY[], r: number): XY[][] {
  const out: XY[][] = []; let cur: XY[] = [];
  const inside = (p: XY) => Math.hypot(p[0], p[1]) <= r;
  const cross = (a: XY, b: XY): XY => {   // a→b kesmasining doira bilan kesishishi (bitta nuqta ichkarida)
    const dx = b[0] - a[0], dy = b[1] - a[1], A = dx * dx + dy * dy, B = 2 * (a[0] * dx + a[1] * dy), C = a[0] * a[0] + a[1] * a[1] - r * r;
    const D = Math.sqrt(Math.max(0, B * B - 4 * A * C)), t1 = (-B - D) / (2 * A), t2 = (-B + D) / (2 * A), t = t1 >= 0 && t1 <= 1 ? t1 : t2;
    return [a[0] + dx * t, a[1] + dy * t];
  };
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], pin = inside(p);
    if (i > 0) {
      const q = pts[i - 1], qin = inside(q);
      if (pin !== qin) { const x = cross(q, p); if (qin) { cur.push(x); if (cur.length > 1) out.push(cur); cur = []; } else cur = [x]; }
      else if (!pin && !qin) {   // ikkala uchi tashqarida, lekin kesma doirani kesib oʻtishi mumkin
        const dx = p[0] - q[0], dy = p[1] - q[1], A = dx * dx + dy * dy, B = 2 * (q[0] * dx + q[1] * dy), C = q[0] * q[0] + q[1] * q[1] - r * r, Dd = B * B - 4 * A * C;
        if (A > 0 && Dd > 0) { const t1 = (-B - Math.sqrt(Dd)) / (2 * A), t2 = (-B + Math.sqrt(Dd)) / (2 * A); if (t1 > 0 && t2 < 1) out.push([[q[0] + dx * t1, q[1] + dy * t1], [q[0] + dx * t2, q[1] + dy * t2]]); }
      }
    }
    if (pin) cur.push(p);
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

/** Balandlik panasi (16.12, zich oqim): bino orqasidagi sekin zona uzunligi = WAKE_K × balandlik (eng koʻpi WAKE_MAX m) — taxminiy qoida, CFD emas */
export const WAKE_K = 2.5, WAKE_MAX = 180;
/** Bino masofa maydoni va tezlik funksiyasi (windFlow va windSpeedGrid uchun umumiy).
 *  hts — har bino balandligi (m, blds bilan bir tartibda); berilmasa avvalgi qoida: 30 m orqada bino boʻlsa 0,45 */
function windField(blds: XY[][], fromDeg: number, R: number, hts?: number[]) {
  const G = Math.max(6, R / 160), N = Math.ceil(2 * R / G) + 1, idx = (i: number, j: number) => j * N + i;
  const mask = new Uint8Array(N * N), hg = hts ? new Float32Array(N * N) : null;
  for (let b = 0; b < blds.length; b++) {
    const P = blds[b];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const i0 = Math.max(0, Math.floor((x0 + R) / G)), i1 = Math.min(N - 1, Math.ceil((x1 + R) / G)), j0 = Math.max(0, Math.floor((y0 + R) / G)), j1 = Math.min(N - 1, Math.ceil((y1 + R) / G));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inPoly(-R + i * G, -R + j * G, P)) { mask[idx(i, j)] = 1; if (hg) hg[idx(i, j)] = Math.max(hg[idx(i, j)], hts![b] > 0 ? hts![b] : 3); }
  }
  // masofa maydoni (2 oʻtishli chamfer)
  const D = new Float32Array(N * N).fill(1e6); for (let q = 0; q < N * N; q++) if (mask[q]) D[q] = 0;
  const d2 = G * Math.SQRT2;
  for (let j = 1; j < N; j++) for (let i = 1; i < N - 1; i++) { const q = idx(i, j); D[q] = Math.min(D[q], D[q - 1] + G, D[q - N] + G, D[q - N - 1] + d2, D[q - N + 1] + d2); }
  for (let j = N - 2; j >= 0; j--) for (let i = N - 2; i >= 1; i--) { const q = idx(i, j); D[q] = Math.min(D[q], D[q + 1] + G, D[q + N] + G, D[q + N + 1] + d2, D[q + N - 1] + d2); }
  for (let k = 0; k < N; k++) { D[idx(0, k)] = D[idx(1, k)]; D[idx(N - 1, k)] = D[idx(N - 2, k)]; D[idx(k, 0)] = D[idx(k, 1)]; D[idx(k, N - 1)] = D[idx(k, N - 2)]; }
  const S = (x: number, y: number) => { const fi = Math.min(N - 1.001, Math.max(0, (x + R) / G)), fj = Math.min(N - 1.001, Math.max(0, (y + R) / G)); const i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j; return (D[idx(i, j)] * (1 - a) + D[idx(i + 1, j)] * a) * (1 - b) + (D[idx(i, j + 1)] * (1 - a) + D[idx(i + 1, j + 1)] * a) * b; };
  const th = (fromDeg + 180) * Math.PI / 180, wx = Math.sin(th), wy = Math.cos(th);   // qayerga esadi
  // balandlik panasi: har katakdan shamolga qarshi WAKE_MAX gacha yurib, birinchi uchragan bino balandligi boʻyicha sekinlashish
  let wake: Float32Array | null = null;
  if (hg) {
    wake = new Float32Array(N * N).fill(1); const steps = Math.ceil(WAKE_MAX / G);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (mask[idx(i, j)]) continue;
      for (let k = 1; k <= steps; k++) {
        const ii = Math.round(i - wx * k), jj = Math.round(j - wy * k);
        if (ii < 0 || jj < 0 || ii >= N || jj >= N) break;
        const h = hg[idx(ii, jj)]; if (h > 0) { const L = Math.min(WAKE_MAX, WAKE_K * h), d = k * G; if (d < L) wake[idx(i, j)] = 0.35 + 0.65 * (d / L) ** 1.5; break; }
      }
    }
  }
  const W = (x: number, y: number) => wake![idx(Math.min(N - 1, Math.max(0, Math.round((x + R) / G))), Math.min(N - 1, Math.max(0, Math.round((y + R) / G))))];
  /** devorga urinma: shamol tomonga qaragan yoʻnalish */
  const tang = (gx: number, gy: number): XY => { const a: XY = [-gy, gx]; return a[0] * wx + a[1] * wy >= 0 ? a : [gy, -gx]; };
  const vel = (x: number, y: number): XY | null => {
    const d = S(x, y); if (!(d > 0)) return null;
    const e = G, gx = (S(x + e, y) - S(x - e, y)) / (2 * e), gy = (S(x, y + e) - S(x, y - e)) / (2 * e);
    if (Number.isNaN(gx) || Number.isNaN(gy)) return [wx * 0.6, wy * 0.6];
    const near = Math.exp(-d / 16); let vx = wx, vy = wy; const dot = vx * gx + vy * gy;
    if (dot < 0) { const tg = tang(gx, gy); vx -= dot * gx * near * 1.8; vy -= dot * gy * near * 1.8; vx += tg[0] * near * 0.7 * -dot; vy += tg[1] * near * 0.7 * -dot; }
    const shade = wake ? W(x, y) : S(x - wx * 30, y - wy * 30) < 4 ? 0.45 : 1, open = Math.max(0.35, Math.min(1.25, d / 40));
    const m = Math.hypot(vx, vy) || 1, v = 0.55 * open * shade; return [vx / m * v, vy / m * v];
  };
  return { S, vel, tang, wx, wy, G };
}

/** Jonli oqim zarralari uchun (03.12): tezlik maydoni funksiyasi — bino ichida null, aks holda [vx, vy] (nisbiy, ~0–0.69) */
export function windVelocity(blds: XY[][], fromDeg: number, R: number, hts?: number[]): (x: number, y: number) => XY | null { return windField(blds, fromDeg, R, hts).vel; }

/** Albom (16.11, egasi: «shamol siyrak, koʻp joy boʻsh»): butun doirani teng qoplaydigan qisqa oqim izlari.
 *  Urugʻlar — tebranuvchi toʻr (har sp m), har biridan maydon yoʻnalishida len m oldinga; bino ichida toʻxtaydi.
 *  Bir xil maydondan tezlik toʻri ham qaytariladi (qayta hisoblanmaydi). */
export function windStreaks(blds: XY[][], fromDeg: number, R: number, sp: number, len: number, n = 150): { lines: FlowLine[]; grid: { n: number; step: number; v: Float32Array } } {
  const f = windField(blds, fromDeg, R), lines: FlowLine[] = [], st = Math.max(2, sp / 6), k = Math.ceil(len / st);
  const spd = (w: XY) => Math.min(1, Math.hypot(w[0], w[1]) / 0.69);
  let q = 0;
  for (let y = -R; y <= R; y += sp) for (let x = -R; x <= R; x += sp) {
    q++; let px = x + (jit(q) - 0.5) * sp, py = y + (jit(q + 7919) - 0.5) * sp; if (px * px + py * py > R * R) continue;
    const L: XY[] = [], V: number[] = [];
    for (let s = 0; s < k; s++) {
      const w = f.vel(px, py); if (!w) break;
      L.push([px, py]); V.push(spd(w));
      const m = Math.hypot(w[0], w[1]) || 1; px += w[0] / m * st; py += w[1] / m * st;
    }
    if (L.length >= 3) lines.push({ pts: L, v: V });
  }
  const step = 2 * R / (n - 1), v = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const w = f.vel(-R + i * step, -R + j * step); v[j * n + i] = w ? spd(w) : NaN; }
  return { lines, grid: { n, step, v } };
}
