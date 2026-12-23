/** Qalam chizigʻini tanish (23.12.2026): yopiq halqa yoki koʻcha oʻqi. Faqat hisob — ekran va hujjatga tegmaydi. */
import type { XY } from '../../core/geo';

const uz = (a: XY, b: XY): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const uzunlik = (p: XY[]): number => p.reduce((s, q, i) => (i ? s + uz(p[i - 1], q) : 0), 0);

/** Duglas–Peyker: tol dan kichik ogʻishli nuqtalar olinadi (ochiq chiziq) */
export function sodda(p: XY[], tol: number): XY[] {
  if (p.length < 3) return p.slice();
  const a = p[0], b = p[p.length - 1], L = uz(a, b); let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = L < 1e-9 ? uz(p[i], a) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L; if (d > m) { m = d; k = i; } }
  return m <= tol ? [a, b] : [...sodda(p.slice(0, k + 1), tol).slice(0, -1), ...sodda(p.slice(k), tol)];
}
export type Siyoh = { tur: 'halqa'; r: XY[]; m: XY } | { tur: 'chiziq'; o: XY[] } | null;

/** p — yer nuqtalari, m. Uchlari yaqin boʻlsa — halqa, aks holda — chiziq; juda kalta boʻlsa — null */
export function tani(p: XY[]): Siyoh {
  const L = uzunlik(p); if (p.length < 4 || L < 14) return null;
  const och = uz(p[0], p[p.length - 1]);
  if (och < L * 0.2) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    // halqa ikki yarmidan soddalashadi: boshi va oxiri bitta nuqta, toʻgʻri kesma boʻlib qolmaydi
    const k = p.reduce((m, q, i) => (uz(q, p[0]) > uz(p[m], p[0]) ? i : m), 0), tol = Math.max(1, L * 0.012), r = [...sodda(p.slice(0, k + 1), tol).slice(0, -1), ...sodda([...p.slice(k), p[0]], tol).slice(0, -1)];
    return r.length >= 3 ? { tur: 'halqa', r, m: [(x0 + x1) / 2, (y0 + y1) / 2] } : null;
  }
  return och < 10 ? null : { tur: 'chiziq', o: sodda(p, Math.max(2, L * 0.03)) };
}
