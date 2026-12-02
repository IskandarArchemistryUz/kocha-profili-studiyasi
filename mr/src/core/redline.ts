/**
 * Shahar bosh rejasidagi qizil chiziq koridorlari va loyiha koʻchasi (02.12.2026; egasi: «yoʻllarni chizishda qizil chiziq inobatga olinsa»).
 * Koridor — bosh rejadagi koʻcha zonasi koʻpburchagi (context/genplan, `street`); qizil chiziq — uning chegarasi.
 * Hammasi mahalliy metrda (frame.toLocal). Sof funksiyalar — DOM ga bogʻliq emas.
 */
import type { XY } from './geo';

/** Koridor: koʻpburchaklar (har biri — tashqi halqa + teshiklar) */
export type Corridor = XY[][][];

const pip = (p: XY, r: XY[]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/** p koridor ichidami (teshiklar hisobga olinadi) */
export const inPoly = (p: XY, pl: XY[][]): boolean => !!pl[0] && pip(p, pl[0]) && !pl.slice(1).some(h => pip(p, h));
export const inCorridors = (p: XY, cs: Corridor[]): boolean => cs.some(c => c.some(pl => inPoly(p, pl)));

/** Eng yaqin chegara nuqtasi (barcha halqalar) */
function nearestEdge(p: XY, pl: XY[][]): { q: XY; d: number } {
  let q: XY = p, d = Infinity;
  for (const r of pl) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), c: XY = [a[0] + t * dx, a[1] + t * dy], e = Math.hypot(c[0] - p[0], c[1] - p[1]);
    if (e < d) { d = e; q = c; }
  }
  return { q, d };
}
/** p dan u yoʻnalishda chegaragacha birinchi kesishma (masofa) */
function rayHit(p: XY, u: XY, pl: XY[][]): number {
  let best = Infinity;
  for (const r of pl) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], ex = b[0] - a[0], ey = b[1] - a[1], den = u[0] * ey - u[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, s = ((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]) / den;
    if (t > 1e-6 && s >= 0 && s <= 1 && t < best) best = t;
  }
  return best;
}

/** Koridor kesimi p nuqtada: eng yaqin chegaraga perpendikulyar yoʻnalishda ikki qizil chiziq orasidagi oʻrta nuqta va kenglik.
 *  p koridor ichida boʻlmasa yoki kenglik maxW dan katta boʻlsa (chorraha maydoni, keng zona) — null */
export function corridorSection(p: XY, cs: Corridor[], maxW = 80): { mid: XY; w: number } | null {
  for (const c of cs) for (const pl of c) {
    if (!inPoly(p, pl)) continue;
    const { q, d } = nearestEdge(p, pl); if (d < 1e-6) return null;
    const u: XY = [(p[0] - q[0]) / d, (p[1] - q[1]) / d], far = rayHit(p, u, pl);
    if (!isFinite(far)) return null;
    const w = d + far; if (w > maxW) return null;
    const m = (far - d) / 2;   // oʻrta nuqta p dan u yoʻnalishda
    return { mid: [p[0] + u[0] * m, p[1] + u[1] * m], w };
  }
  return null;
}

/** Chizishda: nuqta koridor ichida boʻlsa — koridor oʻrtasiga (tol m dan uzoq boʻlmasa) */
export function snapToCorridor(p: XY, cs: Corridor[], tol = 12): { p: XY; w: number } | null {
  const s = corridorSection(p, cs); if (!s) return null;
  return Math.hypot(s.mid[0] - p[0], s.mid[1] - p[1]) <= tol ? { p: s.mid, w: s.w } : null;
}

export interface StreetFit {
  /** oʻq uzunligi, m */ len: number;
  /** oʻqning koridor ichidagi qismi, m */ inside: number;
  /** koʻcha cheti (profil kengligi) qizil chiziqdan chiqqan uzunlik — oʻq koridor ichida boʻlgan joylarda, m */ edgeOut: number;
  /** koridor kengligi (oʻq ichidagi nuqtalar boʻyicha, m): min va median */ wMin: number | null; wMed: number | null;
  /** chiqqan joylar (koʻrsatish uchun): oʻqdagi nuqtalar */ out: XY[];
}
/** Loyiha koʻchasi va koridor: oʻq boʻylab step m da namuna — oʻq ichidami, profil chetlari (±W/2) qizil chiziq ichidami */
export function streetFit(axis: XY[], W: number, cs: Corridor[], step = 2): StreetFit {
  let len = 0, inside = 0, edgeOut = 0; const ws: number[] = [], out: XY[] = [];
  for (let i = 1; i < axis.length; i++) {
    const a = axis[i - 1], b = axis[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: XY = [-u[1], u[0]], k = Math.max(1, Math.round(L / step)), ds = L / k;
    for (let j = 0; j < k; j++) {
      const t = (j + 0.5) * ds, p: XY = [a[0] + u[0] * t, a[1] + u[1] * t];
      if (!inCorridors(p, cs)) continue;
      inside += ds;
      const s = corridorSection(p, cs); if (s) ws.push(s.w);
      const l: XY = [p[0] + n[0] * W / 2, p[1] + n[1] * W / 2], r: XY = [p[0] - n[0] * W / 2, p[1] - n[1] * W / 2];
      if (!inCorridors(l, cs) || !inCorridors(r, cs)) { edgeOut += ds; out.push(p); }
    }
    len += L;
  }
  ws.sort((x, y) => x - y);
  return { len, inside, edgeOut, wMin: ws.length ? ws[0] : null, wMed: ws.length ? ws[Math.floor(ws.length / 2)] : null, out };
}
