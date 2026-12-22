/**
 * Nuqtalar qamrovi sahna uchun: radiusi bir xil doiralar birlashmasi (pana, bekat, maktab — «qayerdan 500 m ichida»). Zich shaharda
 * alohida aylanalar bir-birini qoplab oʻqilmaydi, shuning uchun bitta maydon va uning tashqi konturi chiziladi.
 * Albomdagi vektor qamrov — qamrov.ts; bu yerda maydon relyefga yotishi kerak, shuning uchun u mayda uchburchaklardan iborat
 * (Kiyev markazi, 1 017 pana, 500 m: 0,2 s).
 * Usul: tugunlari 25 m toʻrda eng yaqin nuqtagacha masofa → kataklar uchburchaklarga boʻlinib, masofa = radius chizigʻi boʻylab
 * kesiladi. Kontur uchlari aynan radius masofada (doiralar bilan aniq kesishuv), uchlar orasidagi vatar 0,5 m gacha ichkarida.
 */
import type { XY } from './geo';

/** pts — uchlar; tri — uchlik indekslar (soatga teskari); edge — tashqi kontur kesmalari (ketma-ket juft uchlar) */
export interface Coverage { pts: XY[]; tri: number[]; edge: XY[] }

export function coverage(P: XY[], R: number, step = 25): Coverage {
  const out: Coverage = { pts: [], tri: [], edge: [] }; if (!P.length || !(R > 0)) return out;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of P) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 -= R + step; y0 -= R + step;
  const nx = Math.ceil((x1 + R + step - x0) / step) + 1, ny = Math.ceil((y1 + R + step - y0) / step) + 1, reach = R + 2 * step;
  // tugundagi qiymat: eng yaqin nuqtagacha masofa − R (manfiy — ichida); uzoq tugunlar — musbat cheksiz
  const f = new Float32Array(nx * ny).fill(Infinity);
  for (const [px, py] of P) {
    const i0 = Math.max(0, Math.ceil((px - reach - x0) / step)), i1 = Math.min(nx - 1, Math.floor((px + reach - x0) / step)), j0 = Math.max(0, Math.ceil((py - reach - y0) / step)), j1 = Math.min(ny - 1, Math.floor((py + reach - y0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = Math.hypot(x0 + i * step - px, y0 + j * step - py) - R, k = j * nx + i; if (v < f[k]) f[k] = v; }
  }
  const id = new Int32Array(nx * ny).fill(-1), at = (k: number): XY => [x0 + (k % nx) * step, y0 + Math.floor(k / nx) * step];
  const node = (k: number) => (id[k] >= 0 ? id[k] : (id[k] = out.pts.push(at(k)) - 1));
  const X = Float64Array.from(P, p => p[0]), Y = Float64Array.from(P, p => p[1]);
  // qirra ichkaridagi uchidan yurganda doiralardan chiqish joyi. Tugun qiymatlari orasida oʻrtachasini olib boʻlmaydi: doiralar kesishgan burchakda 10 m gacha adashadi
  const cut = (a: number, b: number) => {
    const [i, o] = f[a] < 0 ? [a, b] : [b, a], p = at(i), q = at(o), dx = q[0] - p[0], dy = q[1] - p[1], A = dx * dx + dy * dy, on: [number, number][] = [];
    for (let n = 0; n < X.length; n++) {
      const wx = p[0] - X[n], wy = p[1] - Y[n]; if (wx > reach || wx < -reach || wy > reach || wy < -reach) continue;
      const B = wx * dx + wy * dy, D = B * B - A * (wx * wx + wy * wy - R * R); if (D > 0) { const s = Math.sqrt(D); on.push([(-B - s) / A, (-B + s) / A]); }
    }
    let t = 0; for (const [t0, t1] of on.sort((u, v) => u[0] - v[0])) if (t0 <= t && t1 > t) t = Math.min(1, t1);   // tashqi uch hech bir doirada emas
    return out.pts.push([p[0] + dx * t, p[1] + dy * t]) - 1;
  };
  const tri = (a: number, b: number, c: number) => {
    const n = +(f[a] < 0) + +(f[b] < 0) + +(f[c] < 0); if (!n) return;
    if (n === 3) { out.tri.push(node(a), node(b), node(c)); return; }
    // a — yagona ichidagi (n = 1) yoki yagona tashqaridagi (n = 2) uch
    while ((f[a] < 0) !== (n === 1)) [a, b, c] = [b, c, a];
    const p = cut(a, b), q = cut(a, c);
    if (n === 1) out.tri.push(node(a), p, q); else { const B = node(b), C = node(c); out.tri.push(p, B, C, p, C, q); }
    out.edge.push(out.pts[p], out.pts[q]);
  };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; tri(k, k + 1, k + nx + 1); tri(k, k + nx + 1, k + nx); }
  return out;
}
