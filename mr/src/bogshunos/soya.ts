/**
 * 16.12 (egasi: «Toshkent issigʻida yoʻlak soyasi mezoni daraxt joylashga yaxshi narsa» — GreenScapes, SIGGRAPH Asia 2026,
 * mezonlaridan biri): yoʻlaklarning qancha qismi eng issiq soatda (21-iyun, 15:00 quyosh vaqti) daraxt toji yoki bino soyasida.
 * Sof geometriya, mahalliy metr kadrida: daraxt toji — shar (markaz p, balandlik hc, radius r), bino — prizma (iz, balandlik h).
 * Quyosh: Toshkent kengligi 41,3°. Natija 0..1 — faqat koʻrsatkich va 3D quyosh yoʻnalishi; generatorga taʼsir qilmaydi.
 */
import type { XY } from './types';

export interface Sun { alt: number; az: number }
/** quyosh balandligi va azimuti (shimoldan soat yoʻnalishida), kenglik va kun (1..365), quyosh vaqti (soat) */
export function sunAt(latDeg: number, doy: number, hourSolar: number): Sun {
  const r = Math.PI / 180, lat = latDeg * r, dec = 23.44 * r * Math.sin(2 * Math.PI * (284 + doy) / 365), H = (hourSolar - 12) * 15 * r;
  const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) + Math.PI;   // janub = π
  return { alt, az: (az + 2 * Math.PI) % (2 * Math.PI) };
}
/** Toshkent, 21-iyun, 15:00 quyosh vaqti (eng issiq soat) */
export const SUN_YOZ: Sun = sunAt(41.3, 172, 15);

export interface ShadeIn { pts: XY[]; trees: { p: XY; r: number; hc: number }[]; blds: { ring: XY[]; h: number }[]; sun?: Sun }
/** yoʻlak nuqtalarining soyadagi ulushi (0..1) */
export function pathShade(o: ShadeIn): number {
  if (!o.pts.length) return 0;
  const sun = o.sun ?? SUN_YOZ, t = Math.tan(Math.max(0.05, sun.alt));
  const sx = Math.sin(sun.az), sy = Math.cos(sun.az);   // quyosh tomon (gorizontal birlik vektor): sharq, shimol
  // daraxt soyasi — yerga tushgan doira (markaz quyoshdan teskari tomonga hc/tanα siljiydi)
  const discs = o.trees.map(tr => ({ c: [tr.p[0] - sx * tr.hc / t, tr.p[1] - sy * tr.hc / t] as XY, r2: tr.r * tr.r }));
  let n = 0;
  for (const p of o.pts) {
    let sh = discs.some(d => (p[0] - d.c[0]) ** 2 + (p[1] - d.c[1]) ** 2 <= d.r2);
    if (!sh) for (const b of o.blds) {   // quyosh tomon nur: balandlik s·tanα bino balandligidan oshguncha, iz ichidami
      const smax = b.h / t; for (let s = 0.5; s <= smax && !sh; s += 1) sh = pointIn([p[0] + sx * s, p[1] + sy * s], b.ring);
    }
    if (sh) n++;
  }
  return n / o.pts.length;
}
/** poligon ichini 1,5 m toʻrda nuqtalarga ajratish (teshiklarsiz, halqalar alohida) */
export function samplePoly(rings: XY[][], step = 1.5): XY[] {
  const out: XY[] = [];
  for (const r of rings) {
    if (r.length < 3) continue;
    const xs = r.map(p => p[0]), ys = r.map(p => p[1]);
    for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let y = Math.min(...ys) + step / 2; y < Math.max(...ys); y += step) if (pointIn([x, y], r)) out.push([x, y]);
  }
  return out;
}
/** chiziq boʻylab har `step` m nuqta */
export function sampleLine(g: XY[], step = 1.5): XY[] {
  const out: XY[] = [];
  for (let i = 0; i + 1 < g.length; i++) { const a = g[i], b = g[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += step) out.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]); }
  return out;
}
function pointIn(p: XY, r: XY[]): boolean { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

/**
 * 16.12 (hovli albomi, «Quyosh va soya» varagʻi): har nuqtaning kun davomidagi quyoshli soatlari (quyosh vaqti 7..19, soatbay).
 * Bino soyasi — nur quyosh tomon 1,5 m qadam bilan yuriladi: izga tushgan joyda nur balandligi bino balandligidan past boʻlsa — soya.
 * Daraxt — toj doirasi (pathShade kabi). Natija: har nuqta uchun soat soni (0..13).
 */
export function sunHours(pts: XY[], blds: { ring: XY[]; h: number }[], trees: { p: XY; r: number; hc: number }[], doy: number, lat = 41.3): number[] {
  const B = blds.filter(b => b.ring.length > 2 && b.h > 0).map(b => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of b.ring) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } return { ...b, bb: [x0, y0, x1, y1] }; });
  const hMax = Math.max(0, ...B.map(b => b.h));
  const res = pts.map(() => 0);
  for (let hr = 7; hr <= 19; hr++) {
    const sun = sunAt(lat, doy, hr); if (sun.alt <= 0.02) continue;
    const t = Math.tan(sun.alt), sx = Math.sin(sun.az), sy = Math.cos(sun.az), reach = Math.min(160, hMax / t);
    const discs = trees.map(tr => ({ c: [tr.p[0] - sx * tr.hc / t, tr.p[1] - sy * tr.hc / t] as XY, r2: tr.r * tr.r }));
    pts.forEach((p, i) => {
      if (discs.some(d => (p[0] - d.c[0]) ** 2 + (p[1] - d.c[1]) ** 2 <= d.r2)) return;
      for (let d = 0.75; d <= reach; d += 1.5) {
        const x = p[0] + sx * d, y = p[1] + sy * d, z = d * t;
        for (const b of B) if (z < b.h && x >= b.bb[0] && x <= b.bb[2] && y >= b.bb[1] && y <= b.bb[3] && pip([x, y], b.ring)) return;
      }
      res[i]++;
    });
  }
  return res;
}
function pip(p: XY, r: XY[]): boolean { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
