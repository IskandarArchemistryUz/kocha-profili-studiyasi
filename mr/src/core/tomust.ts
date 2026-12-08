/**
 * Tomdagi ustqurmalar va tom balansi (07.12, egasi: «tomda lift va zina shaxtasi, texnik qavat chiqib turadi — u ham joy egallaydi»).
 * - zina katagidan tomga chiqish: ShNQ 2.08.01-24, 84-band — har seksiyadan tomga chiqish joyi; ShNQ 2.03.10-24 (2-bob): liftli binoda
 *   chordoq va tomga chiqish lift mashina xonasiga yondosh xonalardan. Balandlik — ANDOZA.
 * - lift mashina xonasi / shaxta boshi: ShNQ 2.08.01-24, 231-band — yashash xonalarining bevosita ustida va yonida emas.
 * Seksiya rejasi bor binolarda — rejadagi zina va lift koʻpburchaklari; boshqa tekis tomli 3+ qavatli binolarda — 6 × 6 m yadro
 * (har 1 500 m² tom uchun bittadan, TAXMIN).
 * Boʻsh qism = tom − ustqurmalar − chekka zona (ochiq chetlar boʻylab ROOF_EDGE) − boshqa texnik uskunalar (ROOF_OTHER ulushi).
 * SanQvaN 0102-25, 116-band: «tomlari boʻsh qismining kamida 50 foizida quyosh panellari hamda geleokollektorlar» — shu boʻsh qismdan.
 */
import { area, frame, obb2, type XY } from './geo';
import { shapeOf } from './roof';
import { bLevels } from './levels';
import type { Project } from './doc';
import type { SecPlan } from './apartments';

/** chekka zona eni, m — parapet boʻylab xizmat yoʻlagi va shamol yuklamasi zonasi (ANDOZA) */
export const ROOF_EDGE = 1;
/** ventilyatsiya shaxtalari, tutun chiqarish, konditsioner bloklari — tom maydonining ulushi (ANDOZA) */
export const ROOF_OTHER = 0.05;
/** ustqurmalar balandligi, m: zina chiqishi va lift mashina xonasi (ANDOZA) */
export const BOX_H = { zina: 2.7, lift: 2.8, yadro: 2.8 } as const;
export type BoxKind = keyof typeof BOX_H;
export interface RoofBox { bid: string; ring: XY[]; h: number; kind: BoxKind }
export interface RoofBal { bid: string; roof: number; boxes: number; edge: number; other: number; free: number }

const centroid = (r: XY[]): XY => { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1]; } return [x / r.length, y / r.length]; };
const segDist = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };

/** Tekis tomli, 3+ qavatli (yoki seksiya rejasi bor) binolar ustidagi qutilar */
export function roofBoxes(doc: Project, plans: SecPlan[]): RoofBox[] {
  const fr = frame(doc.origin), out: RoofBox[] = [], byId = new Map(plans.map(p => [p.bid, p]));
  for (const b of doc.buildings) {
    if (shapeOf(b.roof) !== 'tekis' || b.floors < 3 || (b.gen && (b.gen.kind === 'uy' || b.gen.kind === 'taunhaus' || b.gen.kind === 'stilobat'))) continue;
    const pl = byId.get(b.id)?.layout.plan;
    if (pl && (pl.stairs.length || pl.lifts.length)) {
      for (const r of pl.stairs) if (r.length >= 3) out.push({ bid: b.id, ring: r, h: BOX_H.zina, kind: 'zina' });
      for (const r of pl.lifts) if (r.length >= 3) out.push({ bid: b.id, ring: r, h: BOX_H.lift, kind: 'lift' });
      continue;
    }
    const r = b.footprint.map(fr.toLocal), A = area(r); if (A < 150) continue;
    const { U, L } = obb2(r), c = centroid(r), n = Math.max(1, Math.round(A / 1500)), V: XY = [-U[1], U[0]], s = 3;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : (i + 0.5) / n * L - L / 2, o: XY = [c[0] + U[0] * t, c[1] + U[1] * t];
      out.push({ bid: b.id, kind: 'yadro', h: BOX_H.yadro, ring: [[-s, -s], [s, -s], [s, s], [-s, s]].map(([u, v]) => [o[0] + U[0] * u + V[0] * v, o[1] + U[1] * u + V[1] * v] as XY) });
    }
  }
  return out;
}

/** Tom balansi: tom (bino izi), ustqurmalar, chekka zona (qoʻshni binoga tutash chetlar hisobga olinmaydi), boshqa texnik, boʻsh qism */
export function roofBalance(doc: Project, plans: SecPlan[], boxes = roofBoxes(doc, plans)): RoofBal[] {
  const fr = frame(doc.origin), rings = doc.buildings.map(b => b.footprint.map(fr.toLocal));
  return doc.buildings.map((b, i) => {
    const r = rings[i], roof = area(r);
    if (shapeOf(b.roof) !== 'tekis') return { bid: b.id, roof, boxes: 0, edge: 0, other: 0, free: roof };   // qiya tom — butun qiyalik (yoʻnalish — quyosh hisobida)
    const top = bLevels(doc.settings, b).top;
    let P = 0;
    for (let k = 0; k < r.length; k++) {
      const a = r[k], c = r[(k + 1) % r.length], m: XY = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const shared = doc.buildings.some((o, j) => j !== i && bLevels(doc.settings, o).top >= top - 0.5 && rings[j].some((q, kk) => segDist(m, q, rings[j][(kk + 1) % rings[j].length]) < 0.3));
      if (!shared) P += L;
    }
    const bx = boxes.filter(x => x.bid === b.id).reduce((t, x) => t + area(x.ring), 0);
    const edge = Math.min(roof * 0.5, P * ROOF_EDGE), other = roof * ROOF_OTHER, free = Math.max(0, roof - bx - edge - other);
    return { bid: b.id, roof, boxes: bx, edge, other, free };
  });
}
