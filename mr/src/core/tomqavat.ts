/**
 * Tom ichidagi qavatda yashab boʻladigan joy (23.12.2026, egasi: «tomni bunaqa burchakda hamma joyi ham foydali boʻlmaydi … eng burchagida odam
 * yasholmaydi, chunki boʻyi juda past … buni hisoblash kerak»).
 *
 * Tom ichidagi qavatning konturi shift yetarli baland joygacha qisqaradi va kvartiralar rejasi shu konturga moslanadi — pogʻonali binodagi kabi
 * (core/stepplan). Shuning uchun kvartiralar soni, maydoni, shaxmatka, insolyatsiya va avtoturargoh talabi bitta rejadan chiqadi.
 * Chegara balandlik — ShNQ 2.08.01-24, 1-ilova, 7-band: «Mansarda qavatidagi xona maydonini hisoblashda, qiya shiftli xonaning balandligi 1,6 m dan kam
 * boʻlmagan qismining maydoni hisobga olinishi kerak» (qiyalikka bogʻliq emas).
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { Building, Project } from './doc';
import { area, type XY } from './geo';
import { bLevels } from './levels';
import { cleanRing, type TierPart } from './tiers';
import { tomBalandJoy, tomYuza } from './tomkesim';

/** tomning qalinligi (stropil, issiqlik himoyasi, pardoz), tik oʻlchov, m (ANDOZA) */
export const TOM_QALIN = 0.3;
/** Maydon hisobga olinadigan eng kam balandlik, m (ShNQ 2.08.01-24, 1-ilova, 7-band) */
export const TOM_CHEGARA = 1.6;

/** Tom ichidagi qavat: ring — yashash konturi (null — yashab boʻladigan joy yoʻq), past — balandligi yetmaydigan qismlar, m2 — ularning maydoni */
export interface TomQavat { f0: number; ring: XY[] | null; past: XY[][]; m2: number; /** qavatning toʻliq konturi */ full: XY[] }

const P = (r: XY[]): Polygon => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])];
const mp = (m: MultiPolygon) => m.reduce((t, x) => t + x.reduce((s, r, i) => s + (i ? -1 : 1) * area(r.slice(0, -1) as XY[]), 0), 0);
/** Teshikli boʻlak (toʻrt nishabli tomda past joy — halqa) teshiksiz boʻlaklarga: teshik markazidan ikkiga kesiladi */
function teshiksiz(m: MultiPolygon, n = 0): XY[][] {
  return m.flatMap(x => {
    if (x.length === 1 || n > 6) return area(x[0].slice(0, -1) as XY[]) > 0.3 ? [x[0].slice(0, -1) as XY[]] : [];
    const xs = x[1].map(p => p[0]), c = (Math.min(...xs) + Math.max(...xs)) / 2, B = 1e5;
    return [[-B, c], [c, B]].flatMap(([a, b]) => teshiksiz(polygonClipping.intersection(x, [[[a, -B], [b, -B], [b, B], [a, B], [a, -B]]]), n + 1));
  });
}

/** Halqalarning r ichidagi qismi: kvartira rejasi bino uchigacha bormagan boʻlsa, past joy ham reja tugagan joyda tugaydi */
export function kesish(rs: XY[][], r: XY[]): XY[][] { try { return rs.flatMap(q => teshiksiz(polygonClipping.intersection(P(q), P(r)))); } catch { return rs; } }

type D = Pick<Project, 'origin' | 'settings' | 'buildings'>;
/** Shifti past joyi bor qavatlar; tekis tomda va tomi qavatlardan yuqorida boʻlsa — []. Eng pastki turar qavat hisobga olinmaydi: asosiy reja shuniki */
export function tomQavatlar(doc: D, b: Building, parts: TierPart[]): TomQavat[] {
  const L = bLevels(doc.settings, b), zAt = (f: number) => (f >= b.floors ? L.top : L.at(f)), tom = tomYuza(doc, b, zAt, new Map()), out: TomQavat[] = []; if (!tom) return out;
  for (let f = Math.max(1, b.nonRes + 1); f < b.floors; f++) {
    const y = zAt(f); if (tom.from - y > TOM_CHEGARA + TOM_QALIN) continue;   // devor tik joyida ham yetarli baland
    const ring = parts.find(p => f >= p.f0 && f < p.f1)?.ring; if (!ring) continue;
    try {
      const ok = tomBalandJoy(tom, y + TOM_QALIN + TOM_CHEGARA), U = ok.length ? polygonClipping.intersection(P(ring), polygonClipping.union(ok.map(P) as never) as MultiPolygon) : [];
      const m2 = area(ring) - mp(U); if (m2 < Math.max(1, 0.01 * area(ring))) continue;
      const big = U.map(x => x[0].slice(0, -1) as XY[]).sort((p, q) => area(q) - area(p))[0], R = big && area(big) > 1 ? cleanRing(big, 0.3) : null;
      const past = teshiksiz(R ? polygonClipping.difference(P(ring), P(R)) : [P(ring)]);
      out.push({ f0: f, ring: R, past, m2: area(ring) - (R ? area(R) : 0), full: ring });
    } catch { /* geometriya kutubxonasi xatosi: qavat toʻliq konturda qoladi */ }
  }
  return out;
}
/** Qavat oraliqlariga tom ichidagi konturlarni qoʻyadi: har bunday qavat — alohida oraliq. Yashab boʻlmaydigan qavat — markazda 1 m li belgi kontur (reja kvartirasiz qoladi) */
export function tomParts(parts: TierPart[], tq: TomQavat[]): TierPart[] {
  if (!tq.length) return parts; const by = new Map(tq.map(q => [q.f0, q]));
  return parts.flatMap(p => {
    const o: TierPart[] = []; let f = p.f0;
    for (let k = p.f0; k < p.f1; k++) {
      const q = by.get(k); if (!q) continue;
      if (k > f) o.push({ f0: f, f1: k, ring: p.ring });
      const c = p.ring.reduce((t, v) => [t[0] + v[0] / p.ring.length, t[1] + v[1] / p.ring.length] as XY, [0, 0] as XY);
      o.push({ f0: k, f1: k + 1, ring: q.ring ?? [[c[0] - 0.5, c[1] - 0.5], [c[0] + 0.5, c[1] - 0.5], [c[0] + 0.5, c[1] + 0.5], [c[0] - 0.5, c[1] + 0.5]] }); f = k + 1;
    }
    if (f < p.f1) o.push({ f0: f, f1: p.f1, ring: p.ring });
    return o;
  });
}
