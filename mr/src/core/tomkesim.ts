/**
 * Kvartira hajmlari qiya tom ostida (23.12, egasi: «tom formasi tepaga qarab torayib ketsa ham, kvartirografiyada hamma qavat bir xil
 * formada koʻrinyapti»). Tom ichidagi qavat hajmi tom yuzasi bilan kesiladi, tepadagi chordoq och rangda koʻrsatiladi — binoning
 * umumiy shakli «Fasad va tom» qadamidagi bilan bir xil chiqadi. Faqat chizma: kvartiralar soni va maydoni bu yerda oʻzgarmaydi.
 */
import type { Building, Project } from './doc';
import { frame, type XY } from './geo';
import { ShapeUtils, Vector2 } from 'three';
import { groupRoofs } from './tomguruh';
import { roofFloors, roofParts, roofRise, shapeOf, type RoofPart } from './roof';
import { isSlant, slantCenter, slantRidge, slantSharedOf } from './slant';
import { tierParts } from './tiers';

/** tris — tom yuzasi (x, y, z); from — shu sathdan pastda tom hech narsani kesmaydi */
export interface TomYuza { /** tom ostidagi kontur — chordoq shuning ichida */ ring: XY[]; tris: number[]; from: number; /** tizma va endova chiziqlari, (x, y, z) juftliklari */ qirra: number[] }
type P3 = [number, number, number];

/** Binoning qiya tom yuzasi; tekis tomda null. zAt(f) — f-qavat ustining sathi (sahnadagi bilan bir xil) */
export function tomYuza(doc: Project, b: Building, zAt: (f: number) => number, guruh: ReturnType<typeof groupRoofs>): TomYuza | null {
  if (b.gen && ['uy', 'taunhaus', 'stilobat'].includes(b.gen.kind)) return null;
  const toLocal = frame(doc.origin).toLocal, r = b.footprint.map(toLocal), sh = shapeOf(b.roof), T = tierParts(r, b.floors, b.tiers), tepa = T[T.length - 1]?.ring ?? r;   // tom eng yuqori pogʻona ustida
  const yig = (parts: Pick<RoofPart, 'tris'>[], z: number): TomYuza => { const tris: number[] = []; for (const p of parts) for (let i = 0; i < p.tris.length; i += 3) tris.push(p.tris[i], p.tris[i + 1], p.tris[i + 2] + z); return { ring: tepa, tris, from: z, qirra: qirralar(tris) }; };
  if (sh === 'tekis') {
    if (!isSlant(b.slant) || (b.slant.mode !== 'tizma' && b.slant.mode !== 'siniq')) return null;
    const g = slantRidge(r, b.floors, b.slant, zAt, slantCenter(doc.buildings, b, toLocal), 40, slantSharedOf(doc.buildings, b, toLocal));
    if (g) return { ring: r, tris: g.roof, from: g.z0, qirra: qirralar(g.roof) };
    const p = roofParts(tepa, 'ikki', 6); return p && yig(p, zAt(b.floors));   // burchak seksiyasi — toʻliq balandlik va ikki nishabli tom
  }
  const rf = roofFloors(b), zam = sh === 'mansard' && b.mStyle === 'zamonaviy', gr = rf || b.eave || zam ? undefined : guruh.get(b.id);
  const p = gr ? [gr] : roofParts(tepa, sh, rf ? roofRise(rf, doc.settings.floorHeight, sh) : undefined, zam);
  return p && yig(p, zAt(b.floors - rf));
}

/** Tekis boʻlmagan ikki uchburchak orasidagi qirralar */
function qirralar(t: number[]): number[] {
  const E = new Map<string, { a: P3; b: P3; n: P3 }>(), out: number[] = [], key = (p: P3) => p.map(v => Math.round(v * 50)).join(',');
  for (let i = 0; i < t.length; i += 9) {
    const v = [0, 3, 6].map(k => [t[i + k], t[i + k + 1], t[i + k + 2]] as P3), pl = tekislik(v); if (!pl) continue;
    const l = Math.hypot(pl[0], pl[1], 1), n: P3 = [-pl[0] / l, -pl[1] / l, 1 / l];
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3], id = [key(a), key(b)].sort().join('|'), o = E.get(id); if (!o) { E.set(id, { a, b, n }); continue; }
      if (o.n[0] * n[0] + o.n[1] * n[1] + o.n[2] * n[2] < 0.995) out.push(...a, ...b);
    }
  }
  return out;
}
/** z = A·x + B·y + C; tik uchburchakda null */
function tekislik(v: P3[]): P3 | null {
  const [a, b, c] = v, d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-6) return null;
  const A = ((b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1])) / d, B = ((c[2] - a[2]) * (b[0] - a[0]) - (b[2] - a[2]) * (c[0] - a[0])) / d;
  return [A, B, a[2] - A * a[0] - B * a[1]];
}
/** qavariq koʻpburchakni f ≥ 0 tomoniga kesish */
function kes(P: P3[], f: (p: P3) => number): P3[] {
  const o: P3[] = [];
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = f(p), w = f(q); if (u >= 0) o.push(p); if ((u >= 0) !== (w >= 0)) { const t = u / (u - w); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]); } }
  return o.length > 2 ? o : [];
}

/** ust, devor — uchburchaklar (x, y, z); chet — koʻrinadigan qirralar, juftliklar */
export interface Kesim { ust: number[]; devor: number[]; chet: number[] }
/** `ring` ustidagi [y0, y1] hajmning tom yuzasidan pastdagi qismi; tom y0 dan past joyda hajm yoʻq */
export function tomKesim(ring: XY[], y0: number, y1: number, tom: TomYuza): Kesim {
  const out: Kesim = { ust: [], devor: [], chet: [] }, T: { v: P3[]; pl: P3; s: number }[] = [];
  const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]), x0 = Math.min(...xs) - 0.2, x1 = Math.max(...xs) + 0.2, z0 = Math.min(...ys) - 0.2, z1 = Math.max(...ys) + 0.2;
  for (let i = 0; i < tom.tris.length; i += 9) {
    const v = [0, 3, 6].map(k => [tom.tris[i + k], tom.tris[i + k + 1], tom.tris[i + k + 2]] as P3);
    if (v.every(p => p[0] < x0) || v.every(p => p[0] > x1) || v.every(p => p[1] < z0) || v.every(p => p[1] > z1)) continue;   // hajmdan uzoq tom boʻlagi
    const pl = tekislik(v); if (!pl) continue;
    T.push({ v, pl, s: Math.sign((v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0])) });
  }
  /** nuqtadan uchburchakning k-qirrasigacha (ichkarida musbat), m */
  const yon = (t: typeof T[number], k: number, x: number, y: number) => { const a = t.v[k], b = t.v[(k + 1) % 3]; return ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) * t.s / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1); };
  let parts: number[][] = []; try { parts = ShapeUtils.triangulateShape(ring.map(p => new Vector2(p[0], p[1])), []); } catch { return out; }
  const yelpi = (P: P3[], z?: number) => { for (let i = 1; i + 1 < P.length; i++) for (const p of [P[0], P[i], P[i + 1]]) out.ust.push(p[0], p[1], z ?? p[2]); };
  for (const q of parts) for (const t of T) {
    let P: P3[] = q.map(i => [ring[i][0], ring[i][1], 0]); for (let k = 0; k < 3 && P.length; k++) P = kes(P, p => yon(t, k, p[0], p[1]));
    P = kes(P.map(p => [p[0], p[1], t.pl[0] * p[0] + t.pl[1] * p[1] + t.pl[2]]), p => p[2] - y0); if (!P.length) continue;
    yelpi(kes(P, p => y1 - p[2])); if (y1 < Infinity) yelpi(kes(P, p => p[2] - y1), y1);
  }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3) continue;
    const at = (s: number): XY => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], S = new Set([0, 1]);
    for (const t of T) for (let k = 0; k < 3; k++) { const u = yon(t, k, a[0], a[1]), w = yon(t, k, b[0], b[1]); if ((u > 0) !== (w > 0) && Math.abs(u - w) > 1e-9) S.add(u / (u - w)); }
    const s = [...S].sort((p, q) => p - q);
    for (let j = 0; j + 1 < s.length; j++) {
      if ((s[j + 1] - s[j]) * L < 0.01) continue; const m = at((s[j] + s[j + 1]) / 2);
      // devor aynan tom chetida turishi mumkin: eng ichkaridagi uchburchak, chetdan 0,1 m gacha tashqarida ham
      let t: typeof T[number] | null = null, e = -0.1; for (const x of T) { const d = Math.min(yon(x, 0, ...m), yon(x, 1, ...m), yon(x, 2, ...m)); if (d > e) { e = d; t = x; } }
      if (!t) continue; const z = (p: XY) => t!.pl[0] * p[0] + t!.pl[1] * p[1] + t!.pl[2];
      // balandlik y0 va y1 ni kesgan joylarda boʻlinadi
      const za = z(at(s[j])), zb = z(at(s[j + 1])), Q = [0, 1]; for (const h of [y0, y1]) if (h < Infinity && (za > h) !== (zb > h)) Q.push((h - za) / (zb - za)); Q.sort((p, q) => p - q);
      for (let n = 0; n + 1 < Q.length; n++) {
        const f = (u: number) => s[j] + (s[j + 1] - s[j]) * u, p = at(f(Q[n])), q = at(f(Q[n + 1])), hp = Math.min(y1, Math.max(y0, za + (zb - za) * Q[n])), hq = Math.min(y1, Math.max(y0, za + (zb - za) * Q[n + 1]));
        if (hp - y0 < 0.02 && hq - y0 < 0.02) continue;
        if (!j && !n && hp > y0) out.chet.push(p[0], p[1], y0, p[0], p[1], hp);   // tik burchak
        out.devor.push(p[0], p[1], y0, q[0], q[1], y0, q[0], q[1], hq, p[0], p[1], y0, q[0], q[1], hq, p[0], p[1], hp); out.chet.push(p[0], p[1], hp, q[0], q[1], hq);
      }
    }
  }
  return out;
}
