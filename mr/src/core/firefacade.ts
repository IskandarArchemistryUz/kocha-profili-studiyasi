/**
 * Yongʻin yoʻlagi qaysi fasadlar boʻylab kerak (19.12, egasi: «minoralar orasida ikkita emas, oʻrtadan bitta proyezd»).
 *  - bir-biriga tutashgan seksiyalar toʻgʻri toʻrtburchak boʻlsa — bitta bino (lamella): yoʻlak faqat uzun tomonlarida, toretsda emas (666-band);
 *  - alohida turgan kvadrat minora — ikki qarama-qarshi tomonda (666-band «ikkala uzun tomon»; kvadrat uchun talqin — egasi tasdiqlaydi),
 *    faqat ikkala tomonda ham yoʻlak sigʻsa; aks holda avvalgidek hamma tomonda.
 * Murakkab shaklli guruh (perimetr) oʻzgarishsiz: seksiyalar alohida, hamma fasadlar.
 */
import { area, obb2, type XY } from './geo';
import { pointIn } from './plan';

export type Outline = { ring: XY[]; /** i-qirra boʻylab yoʻlak kerak emas */ skip: boolean[]; kind: 'lamella' | 'minora' | 'boshqa' };

const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const ringD = (p: XY, r: XY[]) => { let m = Infinity; for (let i = 0; i < r.length; i++) m = Math.min(m, segD(p, r[i], r[(i + 1) % r.length])); return m; };
const touch = (a: XY[], b: XY[]) => a.some(p => ringD(p, b) < 0.3) || b.some(p => ringD(p, a) < 0.3);

/** axis — minoralar uchun yoʻlak yoʻnalishi: 0 yoki 1 (obb oʻqi yoki unga tik) */
export function fireOutlines(rings: XY[][], block: XY[], o: number, axis: 0 | 1 = 0): Outline[] {
  const g = rings.map((_, i) => i), root = (i: number): number => g[i] === i ? i : (g[i] = root(g[i]));
  for (let i = 0; i < rings.length; i++) for (let j = i + 1; j < rings.length; j++) if (touch(rings[i], rings[j])) g[root(j)] = root(i);
  const groups = new Map<number, XY[][]>(); rings.forEach((r, i) => { const k = root(i); groups.set(k, [...(groups.get(k) ?? []), r]); });
  const lone = [...groups.values()].map(rs => ({ rs, box: obb2(rs.flat()) }));
  const A0 = lone.reduce((u, x) => x.box.L > u.L ? x.box : u, { U: [1, 0] as XY, L: 0, S: 0 }).U, ax: XY = axis ? [-A0[1], A0[0]] : A0;
  return lone.flatMap(({ rs, box }): Outline[] => {
    const plain = () => rs.map(ring => ({ ring, skip: ring.map(() => false), kind: 'boshqa' as const }));
    const { U, L, S } = box; if (rs.reduce((t, r) => t + area(r), 0) < 0.97 * L * S) return plain();
    const V: XY = [-U[1], U[0]], P = rs.flat(), us = P.map(p => p[0] * U[0] + p[1] * U[1]), vs = P.map(p => p[0] * V[0] + p[1] * V[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), at = (u: number, v: number): XY => [U[0] * u + V[0] * v, U[1] * u + V[1] * v];
    const ring = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
    if (L / S >= 1.5) return [{ ring, skip: [false, true, false, true], kind: 'lamella' }];
    if (L / S > 1.25) return plain();
    const along = Math.abs(U[0] * ax[0] + U[1] * ax[1]) > 0.7, skip = along ? [false, true, false, true] : [true, false, true, false];
    const ok = ring.every((a, i) => { if (skip[i]) return true; const b = ring[(i + 1) % 4], c: XY = [(u0 + u1) / 2, (v0 + v1) / 2], C = at(c[0], c[1]), m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(m[0] - C[0], m[1] - C[1]);
      const q: XY = [m[0] + (m[0] - C[0]) / l * o, m[1] + (m[1] - C[1]) / l * o]; return pointIn(q, [block]) && rings.every(r => !pointIn(q, [r]) && ringD(q, r) >= o - 0.2); });
    return ok ? [{ ring, skip, kind: 'minora' }] : plain();
  });
}