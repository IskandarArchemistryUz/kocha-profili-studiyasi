/**
 * Tom zonalari va «byudjeti» (07.12, H2): tomning boʻsh qismi quyosh, yashil va terrasa ulushlariga boʻlinadi.
 * Zonalar — sahnada koʻrsatish uchun: tom chekka zonadan (ROOF_EDGE) ichkariga, uzun oʻq boʻylab ketma-ket tasmalar (terrasa · yashil · quyosh),
 * har tasma maydoni ulushga mutanosib (ikkiga boʻlib izlash). Hisob (maydon, kWp) — tomust.ts va quyosh.ts dan; bu yerda faqat geometriya.
 * Yashil tom yuki (toʻyingan holatda) — ANDOZA: ekstensiv ~150 kg/m² (substrat 80–100 mm), intensiv ~400 kg/m² (≥ 150 mm —
 * ShNQ 2.03.10-24, 282-band; ~200 mm); xalqaro oraliqlar: ekstensiv 49–171, intensiv 171–1 465 kg/m² (Minnesota Stormwater Manual).
 */
import polygonClipping, { type Polygon } from 'polygon-clipping';
import { area, obb2, type XY } from './geo';
import type { RoofUseN, GreenType } from './roof';
import { ROOF_EDGE } from './tomust';

export const GREEN_LOAD: Record<GreenType, number> = { ekstensiv: 150, intensiv: 400 };
export interface RoofZones { terr: XY[][]; green: XY[][]; pv: XY[][] }

const clip = (a: XY[], b: XY[]): XY[][] => {
  try { return (polygonClipping.intersection([a] as Polygon, [b] as Polygon) as XY[][][]).map(p => p[0].slice(0, -1) as XY[]); } catch { return []; }
};
const sumA = (rs: XY[][]) => rs.reduce((t, r) => t + area(r), 0);

const memo = new Map<string, RoofZones>();
export function roofZones(ring: XY[], u: RoofUseN, edge = ROOF_EDGE): RoofZones {
  const key = `${ring.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(';')}|${u.pv}|${u.green}|${u.terr}|${edge}`, hit = memo.get(key); if (hit) return hit;
  const res = zonesRaw(ring, u, edge); if (memo.size > 400) memo.clear(); memo.set(key, res); return res;
}
function zonesRaw(ring: XY[], u: RoofUseN, edge: number): RoofZones {
  const out: RoofZones = { terr: [], green: [], pv: [] };
  if (ring.length < 3 || u.pv + u.green + u.terr <= 0) return out;
  const { U, L, S } = obb2(ring), V: XY = [-U[1], U[0]];
  // OBB markazi va chegaralari (U, V oʻqlarida)
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const p of ring) { const x = p[0] * U[0] + p[1] * U[1], y = p[0] * V[0] + p[1] * V[1]; u0 = Math.min(u0, x); u1 = Math.max(u1, x); v0 = Math.min(v0, y); v1 = Math.max(v1, y); }
  const e = Math.min(edge, L / 4, S / 4), P = (x: number, y: number): XY => [U[0] * x + V[0] * y, U[1] * x + V[1] * y];
  const rect = (a: number, b: number) => [P(a, v0 + e), P(b, v0 + e), P(b, v1 - e), P(a, v1 - e)];
  const inner = clip(ring, rect(u0 + e, u1 - e)), A = sumA(inner); if (A <= 0) return out;
  // tasma chegarasi: [a, x] maydoni = maqsad
  const cut = (a: number, want: number) => { let lo = a, hi = u1 - e; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, s = inner.reduce((t, r) => t + sumA(clip(r, rect(a, m))), 0); if (s < want) lo = m; else hi = m; } return hi; };
  let x = u0 + e;
  for (const k of ['terr', 'green', 'pv'] as const) {
    if (u[k] <= 0) continue;
    const x2 = k === 'pv' && u.pv + u.green + u.terr >= 0.999 ? u1 - e : cut(x, A * u[k]);
    out[k] = inner.flatMap(r => clip(r, rect(x, x2))); x = x2;
  }
  return out;
}
export const greenLoadT = (m2: number, gt: GreenType): number => m2 * GREEN_LOAD[gt] / 1000;
