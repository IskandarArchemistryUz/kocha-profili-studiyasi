/**
 * 07.12 (topshiriq `claude/topshiriq-renderer-uslublar-07-12.md`, 3-bo‘lim; egasi 06.12 — «Niqobli tuman» tanlandi):
 * uchastka poligoni ichida tuman 0 — uchastka doim 100 % tiniq; tashqarida chegaradan masofa bo‘yicha
 * 40 m gacha 0 → 400 m da 0,55 → 800 m da 1 (smoothstep bo‘laklari), tuman rangi — uslub foni.
 * 09.12 (egasi: «uzoqlashgan sari umuman oq bo‘lib ketaversin, xarita ham ko‘rinmasin»): uzoqda 0,96 emas — 1 (to‘liq fon).
 * Bu fayl — sof hisob (three.js siz): sahna shaderi uchun maydon (R2 da ulanadi), sinovlar shu yerda.
 */
import type { XY } from '../core/geo';

export const FOG = { clear: 40, mid: 150, far: 350, midF: 0.8, farF: 1 } as const;   // 09.12 (egasi): 150 m da 0,8, 350 m dan toʻliq fon («dogʻlar» asli — soya tutqichi, u ham tumanda)

const ss = (t: number): number => { const x = t < 0 ? 0 : t > 1 ? 1 : t; return x * x * (3 - 2 * x); };

/** Tuman ulushi 0…1: `d` — uchastka chegarasidan tashqariga masofa (m; ichkarida ≤ 0), `k` — uslub kuchi */
export function fogAt(d: number, k = 1): number {
  if (!(d > FOG.clear)) return 0;
  const f = d <= FOG.mid
    ? FOG.midF * ss((d - FOG.clear) / (FOG.mid - FOG.clear))
    : FOG.midF + (FOG.farF - FOG.midF) * ss((d - FOG.mid) / (FOG.far - FOG.mid));
  const v = f * k;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Nuqta halqalar ichidami (juft-toq qoida — teshiklar ham hisobga olinadi; `siteFade.ts` dagi shader bilan bir xil) */
export function insideRings(p: XY, rings: XY[][]): boolean {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Nuqtadan halqalar chegarasigacha eng qisqa masofa, m */
export function distToRings(p: XY, rings: XY[][]): number {
  let best = Infinity;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[j], b = r[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    let t = L > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1], d = x * x + y * y;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** Uchastka atrofidagi tuman maydoni: n × n katak (mahalliy metrlarda, sahna tizimi x, y), har katak — fogAt(d) × 255 */
export interface FogField { minX: number; minY: number; cell: number; n: number; data: Uint8Array }

/**
 * Maydon uchastka bbox + `pad` m (har tomon) ni qoplaydi; ichkarida 0. Katak markazi bo‘yicha hisoblanadi.
 * n = 256 da katak ≈ 8–10 m (Toshkent uchastkalari uchun) — tuman silliq, shaderda chiziqli interpolyatsiya.
 * Qirralar ko‘p bo‘lsa (> maxE) — har k-uchidan biri (shakl saqlanadi, aniqlik bir necha metr — `siteMask` dagidek).
 */
export function fogField(rings: XY[][] | null | undefined, n = 256, pad: number = FOG.far, maxE = 256): FogField | null {
  const rs0 = (rings ?? []).filter(r => r.length >= 3);
  if (!rs0.length) return null;
  const total = rs0.reduce((t, r) => t + r.length, 0), step = Math.max(1, Math.ceil(total / maxE));
  const rs = rs0.map(r => (step > 1 ? r.filter((_, i) => i % step === 0) : r)).filter(r => r.length >= 3);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rs0) for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  const size = Math.max(x1 - x0, y1 - y0) + 2 * pad, cell = size / n;
  const minX = (x0 + x1) / 2 - size / 2, minY = (y0 + y1) / 2 - size / 2;
  const data = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p: XY = [minX + (i + 0.5) * cell, minY + (j + 0.5) * cell];
    data[j * n + i] = insideRings(p, rs) ? 0 : Math.round(fogAt(distToRings(p, rs)) * 255);
  }
  return { minX, minY, cell, n, data };
}

/** Maydondan nuqtadagi tuman (0…1; maydondan tashqarida — eng uzoq qiymat), chiziqli interpolyatsiya — shader bilan bir xil */
export function fogSample(F: FogField, p: XY): number {
  const u = (p[0] - F.minX) / F.cell - 0.5, v = (p[1] - F.minY) / F.cell - 0.5;
  if (u < 0 || v < 0 || u > F.n - 1 || v > F.n - 1) return FOG.farF;
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, i1 = Math.min(i + 1, F.n - 1), j1 = Math.min(j + 1, F.n - 1);
  const g = (a: number, b: number) => F.data[b * F.n + a] / 255;
  return (g(i, j) * (1 - fu) + g(i1, j) * fu) * (1 - fv) + (g(i, j1) * (1 - fu) + g(i1, j1) * fu) * fv;
}
