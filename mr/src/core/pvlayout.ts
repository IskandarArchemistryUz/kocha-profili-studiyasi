/**
 * Quyosh panellarining tomdagi joylashuvi (22.12, egasi: «rasm emas, burchak ostidagi paneldek koʻrinsin») — faqat koʻrsatish uchun geometriya.
 * Hisob (kWp, MWh) — quyosh.ts; bu yerda oʻsha hisobning farazlari chiziladi:
 *  - tekis tom: qatorlar janubga qaragan, qiyaligi PV2.tilt, qatorlar oraligʻi — modul uzunligi / gcr (22-dekabr tushda soya tushmaydi);
 *  - qiya tom: janubga qaragan qiyaliklarda (ogʻish ≤ 90°) qiyalikka parallel, maydoni — qiyalik × ulush × PV2.fill dan oshmaydi.
 * Modul tomga toʻliq sigʻsa qoʻyiladi: chekka zona, ustqurmalar va tom derazalari chetlab oʻtiladi.
 * Koordinata: mahalliy, metr, x — sharq, y — shimol, z — yuqori.
 */
import { type XY } from './geo';
import { pip } from './firelink';
import { gcr, PV2 } from './quyosh';

export type V3 = [number, number, number];
/** Yonma-yon n ta modul: o — pastki chap burchak, e — qator boʻylab, s — qiyalik boʻylab yuqoriga, nrm — normal (birlik vektorlar) */
export interface PvRun { o: V3; e: V3; s: V3; nrm: V3; n: number }
/** modul oʻlchami, m (eni × qiyalik boʻylab uzunligi) — ANDOZA, 2026 yil 120–144 yacheykali modullar */
export const MOD = { w: 1.13, l: 2.28 } as const;
/** ustqurmadan masofa; tekis tomda panel pastki qirrasining balandligi; qiya tomda tomdan koʻtarilishi, m — ANDOZA */
export const PV_GAP = 0.6, PV_LIFT = 0.25, PV_SLOPE_LIFT = 0.12;
export const pvArea = (runs: PvRun[]): number => runs.reduce((t, r) => t + r.n, 0) * MOD.w * MOD.l;

const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / q)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const ringD = (p: XY, r: XY[]) => r.reduce((m, a, i) => Math.min(m, segD(p, a, r[(i + 1) % r.length])), Infinity);
/** toʻrtburchak chetidagi 8 nuqta */
const rim = (x: number, y: number, w: number, d: number): XY[] => [[x, y], [x + w / 2, y], [x + w, y], [x + w, y + d / 2], [x + w, y + d], [x + w / 2, y + d], [x, y + d], [x, y + d / 2]];

/** Bitta qatorni toʻldirish: x0…x1 oraligʻida sigʻgan modullar → ketma-ket guruhlar */
function fillRow(x0: number, x1: number, ok: (x: number) => boolean): { x: number; n: number }[] {
  const out: { x: number; n: number }[] = []; let cur: { x: number; n: number } | null = null;
  for (let x = x0; x + MOD.w <= x1 + 1e-6;) {
    if (ok(x)) { if (cur) cur.n++; else out.push(cur = { x, n: 1 }); x += MOD.w; } else { cur = null; x += 0.25; }
  }
  return out;
}

/** Tekis tom: zone — quyosh tasmasi (roofZones.pv), ring — tom konturi, boxes — ustqurmalar, edge — chekka zona */
export function pvFlat(zone: XY[][], ring: XY[], boxes: XY[][], edge: number, tilt: number = PV2.tilt): PvRun[] {
  const sig = (rs: XY[][]) => rs.map(r => r.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(';')).join('/'), key = `${sig(zone)}|${sig([ring])}|${sig(boxes)}|${edge}|${tilt}`, hit = memo.get(key); if (hit) return hit;
  const res = flatRaw(zone, ring, boxes, edge, tilt); if (memo.size > 400) memo.clear(); memo.set(key, res); return res;
}
const memo = new Map<string, PvRun[]>();   // har binoga ~3 ms — uslub almashganda qayta hisoblanmasin
function flatRaw(zone: XY[][], ring: XY[], boxes: XY[][], edge: number, tilt: number): PvRun[] {
  const b = tilt * Math.PI / 180, cb = Math.cos(b), sb = Math.sin(b), d = MOD.l * cb, pitch = MOD.l / gcr(tilt), out: PvRun[] = [];
  const m = Math.max(0, edge - 0.05);
  for (const z of zone) {
    if (z.length < 3) continue;
    const xs = z.map(p => p[0]), ys = z.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const ok = (x: number, y: number) => {
      const R = rim(x, y, MOD.w, d); if (!R.every(p => pip(p, z) || ringD(p, z) < 1e-3)) return false;
      if (R.some(p => ringD(p, ring) < m)) return false;
      return !boxes.some(q => R.some(p => pip(p, q) || ringD(p, q) < PV_GAP) || q.some(p => p[0] > x - PV_GAP && p[0] < x + MOD.w + PV_GAP && p[1] > y - PV_GAP && p[1] < y + d + PV_GAP));
    };
    // qatorlar boshlanishi: eng koʻp modul sigʻadigan siljish; yolgʻiz modul qoʻyilmaydi
    let best: PvRun[] = [], bn = 0;
    for (let k = 0; k < 6; k++) {
      const rs: PvRun[] = [];
      for (let y = y0 + pitch * k / 6; y + d <= y1 + 1e-6; y += pitch) for (const r of fillRow(x0, x1, x => ok(x, y))) if (r.n > 1) rs.push({ o: [r.x, y, PV_LIFT], e: [1, 0, 0], s: [0, cb, sb], nrm: [0, -sb, cb], n: r.n });
      const n = rs.reduce((t, r) => t + r.n, 0); if (n > bn) { bn = n; best = rs; }
    }
    out.push(...best);
  }
  return out;
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Qiya tom: tris — tom uchburchaklari (9 tadan son), obst — tom derazalari/dormer uchburchaklari, share — quyosh ulushi */
export function pvSlope(tris: number[], obst: number[], share: number): PvRun[] {
  const G: { n: V3; c: number; t: V3[][]; a: number }[] = [], out: PvRun[] = [];
  for (let i = 0; i + 8 < tris.length; i += 9) {
    const T = [0, 3, 6].map(k => [tris[i + k], tris[i + k + 1], tris[i + k + 2]] as V3), sub = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    let n = cross(sub(T[1], T[0]), sub(T[2], T[0])); const L = Math.hypot(...n); if (L < 1e-6) continue; n = n.map(x => x / L * (n[2] < 0 ? -1 : 1)) as V3;
    if (n[2] > Math.cos(Math.PI / 180) || n[2] < 0.3) continue;                     // tekis yoki deyarli tik — emas
    if (n[1] / Math.hypot(n[0], n[1]) > 0.01) continue;                               // shimolga qaragan (pvCalc: ogʻish ≤ 90°)
    const c = dot(n, T[0]), g = G.find(q => dot(q.n, n) > 0.9995 && Math.abs(q.c - c) < 0.08);
    if (g) { g.t.push(T); g.a += L / 2; } else G.push({ n, c, t: [T], a: L / 2 });
  }
  for (const g of G) {
    const h = Math.hypot(g.n[0], g.n[1]), e: V3 = [-g.n[1] / h, g.n[0] / h, 0], s = cross(g.n, e);   // e — gorizontal, s — qiyalik boʻylab yuqoriga
    const P = (p: V3): XY => [dot(p, e), dot(p, s)], F = g.t.map(t => t.map(P)), all = F.flat();
    const ob: [number, number, number, number][] = [];
    for (let i = 0; i + 8 < obst.length; i += 9) {
      const q = [0, 3, 6].map(k => [obst[i + k], obst[i + k + 1], obst[i + k + 2]] as V3); if (q.every(p => Math.abs(dot(p, g.n) - g.c) > 3)) continue;
      const u = q.map(P), a = u.map(p => p[0]), b = u.map(p => p[1]); ob.push([Math.min(...a) - 0.2, Math.max(...a) + 0.2, Math.min(...b) - 0.2, Math.max(...b) + 0.2]);
    }
    const M = 0.3, x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]));
    const inside = (p: XY) => F.some(t => pip(p, t) || ringD(p, t) < 1e-3);
    const ok = (x: number, y: number) => !ob.some(o => o[0] < x + MOD.w && o[1] > x && o[2] < y + MOD.l && o[3] > y) && rim(x - M, y - M, MOD.w + 2 * M, MOD.l + 2 * M).every(inside);
    // tizmadan pastga: ulush × toʻldirish maydoniga yetguncha
    let left = Math.round(g.a * share * PV2.fill / (MOD.w * MOD.l));
    const rows: { y: number; r: { x: number; n: number }[]; n: number }[] = [];
    for (let k = 0; k < 4; k++) { let t = 0; const rs: typeof rows = []; for (let y = y1 - M - MOD.l - k * 0.5; y >= y0; y -= MOD.l + 0.02) { const r = fillRow(x0 + M, x1 - M, x => ok(x, y)), n = r.reduce((q, z) => q + z.n, 0); t += n; rs.push({ y, r, n }); } if (t > rows.reduce((q, z) => q + z.n, 0)) { rows.length = 0; rows.push(...rs); } }
    for (const { y, r } of rows) for (const q of r) {
      const n = Math.min(q.n, left); if (n <= 0) break; left -= n;
      const k = g.c + PV_SLOPE_LIFT; out.push({ o: [0, 1, 2].map(i => e[i] * q.x + s[i] * y + g.n[i] * k) as V3, e, s, nrm: g.n, n });
    }
  }
  return out;
}
