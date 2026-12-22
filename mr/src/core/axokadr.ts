/**
 * Albom aksonometriyasi kadri (22.12, egasi: «komponovkani olishda sal yirikroq qilish va koʻrinadigan qilish kerak; katta masshtabdagi
 * obyektlarda deyarli bir nimani ilgʻash qiyin»). Sof geometriya — sahnasiz sinaladi (tests/unit/axo_kadr.test.ts).
 *  · bestKadr — model varaqni toʻldiradigan kamera burchagi, markazi va kengligi (oldin doim 225° / 39° va model kadrning ~40 % i edi);
 *  · axoXY    — nuqtaning kadrdagi oʻrni (0..1): yozuv, chiqarma va shimol belgisi uchun;
 *  · bolakKadr — katta hududda «yirik koʻrinish» uchun eng mazmunli boʻlak.
 * Oʻqlar: x — sharq, y — shimol, z — balandlik (mahalliy metr). az — kamera nishonning qaysi tomonida (0 — shimol, 90 — sharq), tilt — ufqdan burchak.
 */
import type { XY } from './geo';

export type P3 = [number, number, number];
/** c — nishon (yer sathida), w × h — kadr oʻlchami ekran tekisligida, m */
export interface AxoKadr { az: number; tilt: number; c: P3; w: number; h: number }
/** hajm: asos halqasi, pastki va yuqori sathi (m, mutlaq — yer balandligi bilan) */
export interface AxoVol { r: XY[]; z0: number; z1: number }
export interface AxoModel { site: XY[][]; blds: AxoVol[]; /** uchastka chetidagi yer sathi (relyef boʻlsa) */ H?: (x: number, y: number) => number }

/** izometriya burchagi: arcsin(1/√3) */
export const ISO = 35.264;
const D = Math.PI / 180;

/** ekran oʻqlari: r — oʻngga, u — yuqoriga, d — kameraga */
export function axoBasis(az: number, tilt: number): { r: P3; u: P3; d: P3 } {
  const sa = Math.sin(az * D), ca = Math.cos(az * D), st = Math.sin(tilt * D), ct = Math.cos(tilt * D);
  return { r: [-ca, sa, 0], u: [-sa * st, -ca * st, ct], d: [sa * ct, ca * ct, st] };
}
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** nuqtaning kadrdagi oʻrni: 0..1, chap-yuqoridan */
export function axoXY(K: AxoKadr, p: P3): XY {
  const B = axoBasis(K.az, K.tilt), q: P3 = [p[0] - K.c[0], p[1] - K.c[1], p[2] - K.c[2]];
  return [0.5 + dot(q, B.r) / K.w, 0.5 - dot(q, B.u) / K.h];
}
/** kadrdagi oʻrin (0..1) → yer nuqtasi (z = K.c z) */
export function axoGround(K: AxoKadr, x: number, y: number): XY {
  const B = axoBasis(K.az, K.tilt), X = (x - 0.5) * K.w, Y = (0.5 - y) * K.h / Math.sin(K.tilt * D);   // yerda chuqurlik sin(tilt) marta siqiladi
  const f: XY = [-Math.sin(K.az * D), -Math.cos(K.az * D)];   // kadrda yuqoriga — kameradan uzoqqa
  return [K.c[0] + B.r[0] * X + f[0] * Y, K.c[1] + B.r[1] * X + f[1] * Y];
}

/** uchastka chetidagi daraxt uchi, m (sahnada eng balandi: tana 5,3 + toj 1,6 × 3,3) — kichik uchastkada yuqori chetdagi tojlar kesilib qolardi */
const TOJ = 10.5;
function points(M: AxoModel): P3[] {
  const H = M.H ?? (() => 0), P: P3[] = [];
  for (const r of M.site) for (const p of r) { const z = H(p[0], p[1]); P.push([p[0], p[1], z], [p[0], p[1], z + TOJ]); }
  for (const b of M.blds) for (const p of b.r) P.push([p[0], p[1], b.z0], [p[0], p[1], b.z1]);
  return P;
}
/** berilgan burchakda model toʻliq sigʻadigan eng kichik kadr; pad — har chetda qoladigan ulush */
export function fitKadr(P: P3[], az: number, tilt: number, ratio: number, pad = 0.02): AxoKadr {
  const B = axoBasis(az, tilt);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of P) { const x = dot(p, B.r), y = dot(p, B.u); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const k = 1 - 2 * pad, w = Math.max((x1 - x0) / k, (y1 - y0) / k * ratio, 10), h = w / ratio, X = (x0 + x1) / 2, Y = (y0 + y1) / 2;
  const z = P.reduce((t, p) => Math.min(t, p[2]), Infinity) || 0;
  let c: P3 = [B.r[0] * X + B.u[0] * Y, B.r[1] * X + B.u[1] * Y, B.r[2] * X + B.u[2] * Y];
  const s = (z - c[2]) / B.d[2]; c = [c[0] + B.d[0] * s, c[1] + B.d[1] * s, z];   // koʻrish chizigʻi boʻylab yergacha — kadr oʻzgarmaydi
  return { az, tilt, c, w, h };
}

/** devorlarning asosiy yoʻnalishi: burchak (0..90, x oʻqidan) va kuchi (0 — tartibsiz, 1 — hammasi bir toʻrda) */
export function wallAxis(blds: AxoVol[]): { a: number; k: number } {
  let c = 0, s = 0, L = 0;
  for (const b of blds) b.r.forEach((p, i) => { const q = b.r[(i + 1) % b.r.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), t = 4 * Math.atan2(dy, dx); c += l * Math.cos(t); s += l * Math.sin(t); L += l; });
  if (!(L > 0)) return { a: 0, k: 0 };
  return { a: ((Math.atan2(s, c) / 4 / D) % 90 + 90) % 90, k: Math.hypot(c, s) / L };
}

/**
 * Model kadrni eng yaxshi toʻldiradigan burchak. Azimut — quyosh tomondan (shimoliy yarimsharda janub ± 70°): kameraga qaragan fasadlar yorugʻ.
 * Binolar bitta toʻrda boʻlsa, devorga toʻgʻridan-toʻgʻri qaraydigan burchak yomonroq hisoblanadi (yon devor koʻrinmay, hajm yassi chiqadi).
 * Kadr eni bilan cheklangan boʻlsa, qiyalik oshiriladi (hovlilar koʻproq ochiladi) — model kichraymaydi.
 */
export function bestKadr(M: AxoModel, ratio: number, o: { south?: boolean; pad?: number; tilt?: [number, number] } = {}): AxoKadr {
  const P = points(M), pad = o.pad ?? 0.02, W = wallAxis(M.blds), [t0, t1] = o.tilt ?? [ISO, 48], mid = o.south ? 0 : 180;
  if (!P.length) return { az: 200, tilt: ISO, c: [0, 0, 0], w: 100, h: 100 / ratio };
  let best: { s: number; K: AxoKadr } | null = null;
  for (let q = -70; q <= 70; q += 10) {
    const az = (mid + q + 360) % 360, K = fitKadr(P, az, t0, ratio, pad);
    // ekranning gorizontal oʻqi (cos az ga teskari, sin az) va devor orasidagi burchak, 0..45
    const h = ((180 - az) % 90 + 90) % 90, d0 = Math.abs(h - W.a) % 90, d = Math.min(d0, 90 - d0);
    const s = K.w * (1 + 0.45 * W.k * Math.max(0, (22 - d) / 22));
    if (!best || s < best.s - 1e-6) best = { s, K };
  }
  let K = best!.K;
  for (let t = t0 + 1; t <= t1; t += 1) { const N = fitKadr(P, K.az, t, ratio, pad); if (N.w > best!.K.w * 1.004) break; K = N; }
  return K;
}

/**
 * Quyosh azimuti: kameraning yon tomonida (± 62°) — bir devor yorugʻ, qoʻshnisi soyada, hajm aniq oʻqiladi. Ikki tomondan koʻrinadigan
 * devorlarning koʻprogʻini yorituvchisi tanlanadi (aks holda uzun fasadlar soyada qolib, oq model kulrang chiqadi); farq kam boʻlsa — geografik
 * quyoshga (shimoliy yarimsharda janub) yaqinrogʻi.
 */
export function quyoshAz(K: Pick<AxoKadr, 'az'>, blds: AxoVol[], south = false, off = 62): number {
  const cam: XY = [Math.sin(K.az * D), Math.cos(K.az * D)], mid = south ? 0 : 180, far = (a: number) => Math.abs(((a - mid + 540) % 360) - 180);
  const c = [K.az - off, K.az + off].map(a => (a + 360) % 360), S = c.map(a => {
    const sd: XY = [Math.sin(a * D), Math.cos(a * D)]; let t = 0;
    for (const b of blds) {
      let A = 0; b.r.forEach((p, i) => { const q = b.r[(i + 1) % b.r.length]; A += p[0] * q[1] - q[0] * p[1]; });
      const s = A > 0 ? 1 : -1;
      b.r.forEach((p, i) => { const q = b.r[(i + 1) % b.r.length], dx = q[0] - p[0], dy = q[1] - p[1], nx = dy * s, ny = -dx * s, v = nx * cam[0] + ny * cam[1], l = nx * sd[0] + ny * sd[1], L = Math.hypot(dx, dy); if (v > 0 && l > 0 && L > 0) t += v * l / L * (b.z1 - b.z0); });
    }
    return t;
  });
  if (Math.abs(S[0] - S[1]) > 0.12 * Math.max(S[0], S[1])) return S[0] > S[1] ? c[0] : c[1];
  return far(c[0]) <= far(c[1]) ? c[0] : c[1];
}

/* ---------- yirik koʻrinish (katta hududlar) ---------- */
export const insideR = (p: XY, rs: XY[][]): boolean => {
  let c = false;
  for (const r of rs) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
};
export interface BolakVol extends AxoVol { use: string }
/**
 * Yirik koʻrinish kadri: eni w (m), burchagi umumiy koʻrinishnikidek. Eng mazmunli joy — kadr toʻliq uchastka ichida, binolar zich,
 * turli vazifali (turar joy, maktab, savdo…), boʻsh (binosiz) parsel kam. Uchastka kadrdan kichik boʻlsa — null.
 * not — boshqa sahifada koʻrsatilgan boʻlak: ikkinchisi u bilan deyarli ustma-ust tushmaydi.
 */
export function bolakKadr(K: AxoKadr, M: { site: XY[][]; blds: BolakVol[]; /** binosiz parsellar (qurilish hali chizilmagan) */ empty?: XY[][] }, w: number, ratio: number, not?: AxoKadr): AxoKadr | null {
  if (!M.site.length || w >= K.w * 0.8) return null;
  const S = M.site.flat(), x0 = Math.min(...S.map(p => p[0])), x1 = Math.max(...S.map(p => p[0])), y0 = Math.min(...S.map(p => p[1])), y1 = Math.max(...S.map(p => p[1]));
  const bb = M.blds.map(b => ({ b, x0: Math.min(...b.r.map(p => p[0])), x1: Math.max(...b.r.map(p => p[0])), y0: Math.min(...b.r.map(p => p[1])), y1: Math.max(...b.r.map(p => p[1])) }));
  const h = w / ratio, step = w / 7, NX = 14, NY = 9;
  let best: { s: number; K: AxoKadr } | null = null;
  for (let cx = x0; cx <= x1; cx += step) for (let cy = y0; cy <= y1; cy += step) {
    const N: AxoKadr = { ...K, c: [cx, cy, K.c[2]], w, h };
    if (not) { const a = axoXY(not, N.c), ox = Math.max(0, 1 - Math.abs(a[0] - 0.5)), oy = Math.max(0, 1 - Math.abs(a[1] - 0.5)); if (ox * oy > 0.15) continue; }
    let ins = 0, cov = 0, emp = 0; const uses = new Set<string>();
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
      const p = axoGround(N, (i + 0.5) / NX, (j + 0.5) / NY);
      if (!insideR(p, M.site)) continue; ins++;
      const q = bb.find(z => p[0] >= z.x0 && p[0] <= z.x1 && p[1] >= z.y0 && p[1] <= z.y1 && insideR(p, [z.b.r]));
      if (q) { cov++; uses.add(q.b.use); } else if (M.empty?.some(r => insideR(p, [r]))) emp++;
    }
    const n = NX * NY, fi = ins / n; if (fi < 0.55) continue;
    const s = fi * fi * (0.35 + 0.4 * Math.min(1, cov / n / 0.24) + 0.25 * Math.min(1, uses.size / 4)) - 0.6 * emp / n;
    if (!best || s > best.s) best = { s, K: N };
  }
  return best?.K ?? null;
}

/** kadr masshtabi: 1 : N (kadr eni varaqda mm millimetr) */
export const kadrScale = (K: AxoKadr, mm: number): number => K.w * 1000 / Math.max(1, mm);
