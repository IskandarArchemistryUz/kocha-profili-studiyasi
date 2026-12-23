/**
 * Uchastkadan tashqaridagi mavjud binolargacha masofa (23.12, egasi: «yonidagi qoʻshni obyektga ham yaqin qilib qurib qoʻyyapti,
 * fasadma-fasad tomonini»). Avval generator faqat uchastka chegarasidan chekinardi (koʻcha tomoni H × 0,25) va chegara ortidagi binoni
 * koʻrmasdi: qoʻshni uy chegaraga yaqin tursa, ikki uzun fasad orasida 15–20 m qolardi. Binolar — Project.nbrs (core/nbrs).
 *
 * ShNQ 2.07.01-23, 79-band, 2-jadval (loyiha binolari orasidagi bilan bir xil talab):
 *  — qoʻshni 3+ qavatli turar joy, uzun fasadi bizga qaragan: Hmax × kʏ, seysmik 8+ ballda ≥ 2·Hmax; insolyatsiya tekshiruvi yoqilganda
 *    7-izoh bilan yarmi (half) — generatorning oʻz qatorlari orasidagi kabi;
 *  — qoʻshnining uchi qaragan: 0,6·Hmax, ≥ 6 m;
 *  — past turar uy: ≥ oʻz binomiz balandligi (6-izoh);
 *  — noturar va vazifasi nomaʼlum past bino: 2-jadval yoʻq, ≥ 6 m.
 */
import polygonClipping, { type Polygon } from 'polygon-clipping';
import type { Project, Building } from './doc';
import type { Nbr } from './nbrs';
import { signedArea, type XY } from './geo';
import { azOf, kyOf } from './setback';
import { isLong } from './spacing';

export interface NbrLocal { ring: XY[]; h: number; t: Nbr['t'] }
/** 3 va undan yuqori qavatli turar joy (core/ends bilan bir xil chegara) */
const tall = (n: { h: number; t: Nbr['t'] }) => n.t === 'turar' && n.h >= 8.5;
const P = (r: XY[]): Polygon => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])];

/**
 * Daha qirralaridan qoʻshni binolar sababli kerak boʻlgan chekinish, m (0 — qoʻshni taʼsir qilmaydi). Faqat qirraning sezilarli qismi
 * roʻparasidagi bino butun qatorni suradi (≥ 30 m yoki qirraning choragi); kichigi oldidagi seksiyani generatsiyadan keyingi
 * meʼyorga moslash tuzatadi (core/normfix).
 */
export function nbrSetbacks(ring: XY[], nbrs: NbrLocal[], H: (k: number) => number, o: { half: boolean; seis8: boolean; /** nuqtali bino (minora) — uzun fasadi yoʻq, 0,6·Hmax yetarli */ nuqta?: boolean }): number[] {
  const sg = signedArea(ring) > 0 ? 1 : -1;
  return ring.map((a, k) => {
    const b = ring[(k + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) return 0;
    const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: XY = [u[1] * sg, -u[0] * sg], own = H(k); let need = 0;
    for (const x of nbrs) {
      const Hm = Math.max(own, x.h), R = 2.3 * Hm + 6;
      const strip: XY[] = [a, b, [b[0] + n[0] * R, b[1] + n[1] * R], [a[0] + n[0] * R, a[1] + n[1] * R]];
      let pts: [number, number][]; try { pts = polygonClipping.intersection(P(strip), P(x.ring)).flatMap(p => p[0]); } catch { continue; }
      if (!pts.length) continue;
      const s = pts.map(p => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]), gap = Math.max(0, Math.min(...pts.map(p => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1])));
      const ov = Math.max(...s) - Math.min(...s); if (ov < Math.min(30, L / 4)) continue;
      let d = 6;
      if (tall(x)) {
        const sx = signedArea(x.ring) > 0 ? 1 : -1;
        const facing = !o.nuqta && x.ring.some((c, i) => { const e = x.ring[(i + 1) % x.ring.length], l = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1; return ((e[1] - c[1]) * n[0] - (e[0] - c[0]) * n[1]) * sx / l < -0.966 && isLong(x.ring, c, e); });
        d = facing ? Math.max(Hm * kyOf(azOf(u)), o.seis8 ? 2 * Hm : 0) * (o.half ? 0.5 : 1) : 0.6 * Hm;
      } else if (x.t === 'turar') d = own;
      need = Math.max(need, Math.max(6, d) - gap);
    }
    return need > 0 ? Math.ceil(need * 10 - 1e-6) / 10 : 0;
  });
}

/** Meʼyor tekshiruvi (core/spacing) uchun: 2-jadval tegishli qoʻshnilar bino koʻrinishida, id si `osm:…`. Mavjud devor oynali deb olinadi */
export function nbrBuildings(doc: Pick<Project, 'nbrs'>): Building[] {
  return (doc.nbrs ?? []).filter(n => n.t === 'turar').map(n => ({ id: `osm:${n.id}`, footprint: n.ring, floors: Math.max(1, Math.round(n.h / 3)), nonRes: 0, use: tall(n) ? 'turar' : 'yakka', ends: Object.fromEntries(n.ring.map((_, i) => [i, 'oynali'])) } as Building));
}
