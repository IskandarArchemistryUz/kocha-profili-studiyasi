/**
 * Yillik oʻrtacha shamol maydoni (16.12, zich oqim): 16 yoʻnalish × EPW ulushi × yoʻnalish oʻrtacha tezligi × mahalliy nisbat (windflow).
 * three siz — Web Worker da ham ishlaydi (windann.worker.ts).
 */
import { windVelocity, type XY } from './windflow';

/** windflow: v = 0,55 × ochiqlik (≤ 1,25) × pana — binolardan uzoq ochiq joyda shu nisbat stansiya tezligiga teng */
export const V_OPEN = 0.55 * 1.25;
export interface RoseIn { petals: number[]; rose: number[][]; bins: number[]; mean: number }
/** Har 16 yoʻnalishning oʻrtacha tezligi (m/s): gul qatoridagi bin oʻrtalari boʻyicha; qator boʻsh boʻlsa — umumiy oʻrtacha */
export function dirMeans(w: RoseIn): number[] {
  const mids = w.bins.map((b, i) => i < w.bins.length - 1 ? (b + w.bins[i + 1]) / 2 : b + 1);
  return Array.from({ length: 16 }, (_, i) => { const r = w.rose[i] ?? [], t = r.reduce((a, b) => a + b, 0); return t > 0 ? r.reduce((a, b, k) => a + b * (mids[k] ?? 0), 0) / t : w.mean; });
}
/** Yillik oʻrtacha maydonga bitta yoʻnalish hissasi (acc — m/s, bino ichida NaN) */
export function annualStep(acc: Float32Array, blds: XY[][], w: RoseIn, k: number, R: number, n: number, hts?: number[], means = dirMeans(w)): void {
  const sh = w.petals[k] ?? 0; if (!(sh > 0)) return;
  const fn = windVelocity(blds, k * 22.5, R, hts), st = 2 * R / (n - 1), wv = sh * means[k];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i, v = fn(-R + i * st, -R + j * st); acc[q] = v ? acc[q] + Math.hypot(v[0], v[1]) / V_OPEN * wv : NaN; }
}
/** Yillik oʻrtacha shamol tezligi, n×n toʻr (m/s): Σ ulush × yoʻnalish oʻrtachasi × mahalliy nisbat; shtil soatlari — 0 */
export function annualGrid(blds: XY[][], w: RoseIn, R: number, n: number, hts?: number[]): Float32Array {
  const acc = new Float32Array(n * n), m = dirMeans(w);
  for (let k = 0; k < 16; k++) annualStep(acc, blds, w, k, R, n, hts, m);
  return acc;
}
