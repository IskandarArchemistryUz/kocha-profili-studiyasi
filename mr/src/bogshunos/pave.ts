/**
 * 16.12 (egasi: «nafis, bir-biriga toʻgʻri ulangan, toʻgʻri radiuslari bilan»): hovli qoplamasi bitta yaxlit shakl sifatida.
 * Har tutashmada (yoʻlak uchi yongʻin yoʻlagi, maydoncha yoki boshqa yoʻlak chetiga yetgan joy) yoʻlakning ikki yon chizigʻi bilan
 * mezbon chet orasiga r radiusli yoy (bordyur radiusi) qoʻyiladi — analitik: chetga urinma, yon chiziqqa urinma.
 * Yongʻin yoʻlagini kesib oʻtish plitasi ikki tomondagi yoʻlak «ogʻzi»ni (chetdagi kesim) toʻgʻridan-toʻgʻri tutashtiradi.
 * Natija — mezbon yuzalardan tashqaridagi qism (yoʻlaklar + yoylar) va oʻtish plitalari.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { MPoly, Variant, XY } from './types';

const q3 = (v: number) => Math.round(v * 1000) / 1000;
const close = (r: XY[]): [number, number][] => [...r, r[0]].map(p => [q3(p[0]), q3(p[1])]);
const circle = (c: XY, m: number, n = 16): XY[] => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n * Math.PI * 2; return [c[0] + Math.cos(t) * m, c[1] + Math.sin(t) * m] as XY; });
const quad = (a: XY, b: XY, m: number): Polygon | null => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 1e-6) return null; const nx = -dy / L * m, ny = dx / L * m; return [close([[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]])]; };
/** yoʻlak tasmasi (dumaloq uch va burilish) */
function band(pts: XY[], m: number): Polygon[] {
  const out: Polygon[] = [];
  for (let i = 1; i < pts.length; i++) { const q = quad(pts[i - 1], pts[i], m); if (q) out.push(q); }
  for (let i = 0; i < pts.length; i++) { const end = i === 0 || i === pts.length - 1;
    out.push([close(circle(pts[i], m, end ? 20 : 12))]); }   // har burilishda doira — aks holda tashqi tomonda ingichka tirqish (chiziqcha) qoladi
  return out;
}
const U = (ps: Polygon[]): MultiPolygon => ps.length ? polygonClipping.union(ps[0], ...ps.slice(1)) : [];
const area = (r: [number, number][]) => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(s / 2); };
const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]], add = (a: XY, b: XY, k = 1): XY => [a[0] + b[0] * k, a[1] + b[1] * k], dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1];
const unit = (a: XY): XY => { const L = Math.hypot(a[0], a[1]) || 1; return [a[0] / L, a[1] / L]; };
/** ikki chiziq kesishmasi (p + s·u, q + t·v) */
const xLines = (p: XY, u: XY, q: XY, v: XY): XY | null => { const den = u[0] * v[1] - u[1] * v[0]; if (Math.abs(den) < 1e-9) return null; const t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / den; return add(p, u, t); };

/** mezbon chegarasi: segmentlar roʻyxati (eng yaqin urinmani topish uchun) */
type Edge = { a: XY; b: XY };
const nearestEdge = (q: XY, E: Edge[]): { e: Edge; d: number; c: XY } | null => { let best: { e: Edge; d: number; c: XY } | null = null;
  for (const e of E) { const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], L2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((q[0] - e.a[0]) * dx + (q[1] - e.a[1]) * dy) / L2)), c: XY = [e.a[0] + t * dx, e.a[1] + t * dy], d = Math.hypot(c[0] - q[0], c[1] - q[1]); if (!best || d < best.d) best = { e, d, c }; }
  return best; };

/** bitta yon tomondagi yoy: C — yon chiziq va chet kesishmasi; s — yon chiziq boʻylab mezbondan uzoqlashuvchi; t — chet boʻylab yoʻlakdan uzoqlashuvchi */
function fillet(C: XY, s: XY, t: XY, r: number, chk?: (T2: XY) => boolean): Polygon | null {
  const cos = Math.max(-1, Math.min(1, dot(s, t))), th = Math.acos(cos);
  if (th > Math.PI * 0.94 || th < 0.5) return null;   // deyarli toʻgʻri chiziq — yoy kerak emas; juda oʻtkir — chetga choʻziladi, olinmaydi
  const d = Math.min(r / Math.tan(th / 2), 2.6), rr = d * Math.tan(th / 2);
  const T1 = add(C, s, d), T2 = add(C, t, d);
  if (chk && !chk(T2)) return r > 0.5 ? fillet(C, s, t, r * 0.6, chk) : null;   // chet egri (qavariq): urinma oyogʻi chetdan chiqib «shox» boʻlmasin — yoy kichraytiriladi
  const bis = unit(add(s, t)), O = add(C, bis, rr / Math.sin(th / 2));
  const a1 = Math.atan2(T1[1] - O[1], T1[0] - O[0]), a2 = Math.atan2(T2[1] - O[1], T2[0] - O[0]);
  let da = a2 - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const n = Math.max(4, Math.ceil(Math.abs(da) / 0.15)), arc: XY[] = [];
  for (let i = 0; i <= n; i++) { const a = a1 + da * i / n; arc.push([O[0] + Math.cos(a) * rr, O[1] + Math.sin(a) * rr]); }
  return [close([C, ...arc])];
}

/** mezbon yuzalar: yongʻin yoʻlagi va qattiq maydonchalar (yoʻlak ularga tutashadi) */
const HOSTS = ['yongin', 'gulzor', 'bolalar', 'sport_mavjud', 'sport_yangi', 'kattalar', 'xojalik', 'maydon', 'workout', 'skeyt', 'terrasa', 'amfiteatr', 'suv_oyin', 'avtoturargoh', 'xizmat'];

export function paveOf(paths: Variant['paths'], prog: Variant['prog'], r = 1.5): MPoly | undefined {
  try {
    const own = paths.filter(p => p.style !== 'kesishma' && p.g.length > 1), cross = paths.filter(p => p.style === 'kesishma' && p.g.length > 1);
    if (!own.length) return undefined;
    const hostP: Polygon[] = []; for (const k of HOSTS) for (const pg of prog[k] ?? []) if (pg[0]?.length > 2) hostP.push(pg.map(close));
    const host = U(hostP);
    const inHost = (q: XY) => host.some(pg => pip(q, pg[0]) && !pg.slice(1).some(h => pip(q, h)));
    const hostE: Edge[] = host.flatMap(pg => pg.flatMap(rg => rg.slice(1).map((b, i) => ({ a: [rg[i][0], rg[i][1]] as XY, b: [b[0], b[1]] as XY }))));
    const parts: Polygon[] = own.flatMap(p => band(p.g, p.w / 2));
    const mouths: { B: XY; m: [XY, XY] }[] = [];
    for (const p of own) for (const head of [true, false]) {
      const g = head ? p.g : [...p.g].reverse(), e = g[0], hw = p.w / 2;
      // chegara nuqtasi B va mezbon cheti: (a) uchi mezbon ichida — markaziy chiziq chetni kesgan joy; (b) boshqa yoʻlak yonida — uning yon cheti
      let B: XY | null = null, u: XY | null = null, tb: XY | null = null;
      if (inHost(e)) {
        let k = 1; while (k < g.length && inHost(g[k])) k++; if (k >= g.length) continue;
        const a = g[k - 1], b = g[k]; let lo = 0, hi = 1; for (let it = 0; it < 18; it++) { const m = (lo + hi) / 2; if (inHost(add(a, sub(b, a), m))) lo = m; else hi = m; }
        B = add(a, sub(b, a), (lo + hi) / 2); u = unit(sub(b, a)); const ne = nearestEdge(B, hostE); if (!ne) continue; tb = unit(sub(ne.e.b, ne.e.a));
      } else {
        let host2: { e: Edge; d: number; c: XY; w: number; endish: boolean } | null = null;
        for (const o of own) { if (o === p) continue; const E = o.g.slice(1).map((b, i) => ({ a: o.g[i], b })); const ne = nearestEdge(e, E); if (ne && ne.d <= o.w / 2 + 0.9 && (!host2 || ne.d < host2.d)) host2 = { ...ne, w: o.w, endish: Math.hypot(ne.c[0] - o.g[0][0], ne.c[1] - o.g[0][1]) < o.w || Math.hypot(ne.c[0] - o.g[o.g.length - 1][0], ne.c[1] - o.g[o.g.length - 1][1]) < o.w }; }
        // uchma-uch tutashma (ikkala yoʻlak bir tugunda tugaydi) — dumaloq uchlar birlashuvi yetarli, yon chiziq davomi «tikan» beradi
        if (host2?.endish) continue;
        if (!host2) continue;
        const ax = unit(sub(host2.e.b, host2.e.a)), nrm: XY = [-ax[1], ax[0]], side = dot(sub(g[Math.min(3, g.length - 1)], host2.c), nrm) >= 0 ? 1 : -1;
        const edgeP = add(host2.c, nrm, side * host2.w / 2); u = unit(sub(g[Math.min(2, g.length - 1)], e)); tb = ax;
        B = xLines(e, u, edgeP, ax); if (!B || Math.hypot(B[0] - e[0], B[1] - e[1]) > 3) continue;
      }
      if (!B || !u || !tb) continue;
      const n: XY = [-u[1], u[0]], mouth: XY[] = [];
      for (const sg of [1, -1]) { const P0 = add(B, n, sg * hw); let C = xLines(P0, u, B, tb), tC = tb;
        // mezbon cheti egri (yongʻin yoʻlagi burilishi) boʻlsa urinma chiziq chetdan chetlashadi — «quloq» chiqadi; yon chiziqning chetni haqiqiy kesgan nuqtasi va oʻsha joydagi urinma olinadi
        if (inHost(e)) { const S = (m: number) => add(P0, u, m); let lo = -6, hi = 6;
          if (inHost(S(lo)) && !inHost(S(hi))) { for (let it = 0; it < 20; it++) { const m = (lo + hi) / 2; if (inHost(S(m))) lo = m; else hi = m; }
            C = S((lo + hi) / 2); const ne = nearestEdge(C, hostE); if (ne) tC = unit(sub(ne.e.b, ne.e.a)); } }
        if (!C || Math.hypot(C[0] - P0[0], C[1] - P0[1]) > 4) continue; mouth.push(C);
        const t = dot(tC, n) * sg >= 0 ? tC : [-tC[0], -tC[1]] as XY; const f = fillet(C, u, t, r, inHost(e) ? (T2: XY) => (nearestEdge(T2, hostE)?.d ?? 9) <= 0.12 : undefined); if (f) parts.push(f); }
      if (mouth.length === 2) mouths.push({ B, m: [mouth[0], mouth[1]] });
    }
    // tugunlar (bir nechta yoʻlak uchi bir joyda): har qoʻshni ikki qoʻl orasida yoy — Y/X tutashmalar ham silliq
    const arms: { N: XY; a: XY; w: number }[] = [];
    for (const p of own) for (const head of [true, false]) { const g = head ? p.g : [...p.g].reverse(), N = g[0]; if (inHost(N)) continue;
      let k = 1, L = 0; while (k < g.length - 1 && L + Math.hypot(g[k][0] - g[k - 1][0], g[k][1] - g[k - 1][1]) < 2.5) { L += Math.hypot(g[k][0] - g[k - 1][0], g[k][1] - g[k - 1][1]); k++; }
      arms.push({ N, a: unit(sub(g[k], N)), w: p.w }); }
    const usedA = new Set<number>();
    for (let i = 0; i < arms.length; i++) { if (usedA.has(i)) continue; const grp = arms.map((_, j) => j).filter(j => !usedA.has(j) && Math.hypot(arms[j].N[0] - arms[i].N[0], arms[j].N[1] - arms[i].N[1]) < 1.2); grp.forEach(j => usedA.add(j));
      if (grp.length < 2) continue; const A = grp.map(j => arms[j]).sort((x, y) => Math.atan2(x.a[1], x.a[0]) - Math.atan2(y.a[1], y.a[0]));
      for (let q = 0; q < A.length; q++) { const a1 = A[q], a2 = A[(q + 1) % A.length]; if (A.length === 2 && q === 1) break;
        const cr = a1.a[0] * a2.a[1] - a1.a[1] * a2.a[0]; if (A.length > 2 && cr <= 0) continue;   // faqat qoʻshni (soat millariga qarshi) ikki qoʻl orasidagi < 180° burchak
        const n1: XY = dot([-a1.a[1], a1.a[0]], a2.a) >= 0 ? [-a1.a[1], a1.a[0]] : [a1.a[1], -a1.a[0]], n2: XY = dot([-a2.a[1], a2.a[0]], a1.a) >= 0 ? [-a2.a[1], a2.a[0]] : [a2.a[1], -a2.a[0]];
        const C = xLines(add(a1.N, n1, a1.w / 2), a1.a, add(a2.N, n2, a2.w / 2), a2.a); if (!C || Math.hypot(C[0] - a1.N[0], C[1] - a1.N[1]) > 4) continue;
        const f = fillet(C, a1.a, a2.a, r); if (f) parts.push(f); } }
    let pave = U(parts); if (host.length) pave = polygonClipping.difference(pave, host);
    // oʻtish plitasi: ikki tomondagi ogʻizlarni tutashtiruvchi toʻrtburchak (chetlari yongʻin yoʻlagi chetlariga mos); ogʻiz topilmasa — oddiy tasma
    const plates: Polygon[] = [];
    for (const c of cross) { const a = c.g[0], b = c.g[c.g.length - 1], ma = mouths.find(m => Math.hypot(m.B[0] - a[0], m.B[1] - a[1]) < 1.5), mb = mouths.find(m => Math.hypot(m.B[0] - b[0], m.B[1] - b[1]) < 1.5);
      if (ma && mb) { const [a1, a2] = ma.m, d1 = Math.hypot(a1[0] - mb.m[0][0], a1[1] - mb.m[0][1]) + Math.hypot(a2[0] - mb.m[1][0], a2[1] - mb.m[1][1]), d2 = Math.hypot(a1[0] - mb.m[1][0], a1[1] - mb.m[1][1]) + Math.hypot(a2[0] - mb.m[0][0], a2[1] - mb.m[0][1]);
        const [b1, b2] = d1 <= d2 ? mb.m : [mb.m[1], mb.m[0]]; plates.push([close([a1, b1, b2, a2])]); }
      else { const q = quad(a, b, c.w / 2); if (q) plates.push(q); } }
    if (plates.length) pave = polygonClipping.union(pave, ...plates.map(q => [q] as MultiPolygon));
    return pave.filter(pg => area(pg[0]) >= 0.8).map(pg => pg.filter((h, i) => i === 0 || area(h) >= 0.5).map(rg => rg.slice(0, -1).map(q => [q[0], q[1]] as XY)));
  } catch (e) { console.warn('paveOf', e); return undefined; }
}
const pip = (q: XY, r: [number, number][]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
