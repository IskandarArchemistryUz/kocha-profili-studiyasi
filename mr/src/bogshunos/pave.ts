/**
 * 16.12 (egasi: «nafis, bir-biriga toʻgʻri ulangan, toʻgʻri radiuslari bilan»): hovli qoplamasi bitta yaxlit shakl sifatida.
 * Har tutashmada (yoʻlak uchi yongʻin yoʻlagi, maydoncha yoki boshqa yoʻlak chetiga yetgan joy) yoʻlakning ikki yon chizigʻi bilan
 * mezbon chet orasiga r radiusli yoy (bordyur radiusi) qoʻyiladi — analitik: chetga urinma, yon chiziqqa urinma. 22.12: yoy markazi yoʻl oʻqi
 * boʻylab yurib topiladi, shuning uchun yoʻl tutashmaning oʻzidayoq burilsa yoki chet egri boʻlsa ham yoy chetidan uzilmaydi (avval «shox» chiqardi).
 * Yongʻin yoʻlagini kesib oʻtish plitasi ikki tomondagi yoʻlak «ogʻzi»ni (chetdagi kesim) toʻgʻridan-toʻgʻri tutashtiradi.
 * Natija — mezbon yuzalardan tashqaridagi qism (yoʻlaklar + yoylar) va oʻtish plitalari.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import type { MPoly, Variant, XY } from './types';
import { distLine } from './grid';
import { nearestOn } from './masofa';

let aniq = 1000;   // yaxlitlash: 1000 — 1 mm
const close = (r: XY[], scale = aniq): [number, number][] => [...r, r[0]].map(p => [Math.round(p[0] * scale) / scale, Math.round(p[1] * scale) / scale]);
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
/** mezbon chegarasi: segmentlar roʻyxati (eng yaqin urinmani topish uchun) */
type Edge = { a: XY; b: XY };
const nearestEdge = (q: XY, E: Edge[]): { e: Edge; d: number; c: XY } | null => { let best: { e: Edge; d: number; c: XY } | null = null;
  for (const e of E) { const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], L2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((q[0] - e.a[0]) * dx + (q[1] - e.a[1]) * dy) / L2)), c: XY = [e.a[0] + t * dx, e.a[1] + t * dy], d = Math.hypot(c[0] - q[0], c[1] - q[1]); if (!best || d < best.d) best = { e, d, c }; }
  return best; };

/** yoʻl oʻqi boʻylab namunalar (har 0,2 m): nuqta, chap normal va shu nuqtagacha oʻtilgan uchlar soni; burilishda normal asta buriladi */
type Nam = { p: XY; n: XY; i: number };
function namuna(g: XY[], max: number): Nam[] {
  const out: Nam[] = []; let L = 0;
  for (let i = 1; i < g.length && L < max; i++) {
    const d = sub(g[i], g[i - 1]), l = Math.hypot(d[0], d[1]); if (l < 1e-6) continue; const n: XY = [-d[1] / l, d[0] / l];
    if (out.length) { const o = out[out.length - 1].n, da = Math.atan2(o[0] * n[1] - o[1] * n[0], dot(o, n)), m = Math.ceil(Math.abs(da) / 0.15); for (let q = 1; q < m; q++) { const c = Math.cos(da * q / m), t = Math.sin(da * q / m); out.push({ p: g[i - 1], n: [o[0] * c - o[1] * t, o[0] * t + o[1] * c], i }); } }
    const m = Math.max(1, Math.ceil(l / 0.2)); for (let q = 0; q <= m; q++) out.push({ p: add(g[i - 1], d, q / m), n, i }); L += l;
  }
  return out;
}
/**
 * Yoʻlning bir yonidagi tutashma yoyi. g — tutashma ichidan tashqariga; D — mezbon chetigacha masofa (ichida ≤ 0); ildiz — markazdan mezbondagi urinish nuqtasi
 * va undan mezbon ichi boʻylab g[0] gacha yoʻl. Markaz yoʻl oʻqidan hw + r, mezbondan r uzoqlikda: aylana ikkala chetga urinma. Oyoqlari 2,6 m dan oshsa radius kichrayadi
 */
function yoy(g: XY[], sg: 1 | -1, hw: number, r0: number, D: (q: XY) => number, ildiz: (o: XY) => { T: XY; ich: XY[] }): Polygon | null {
  const W = namuna(g, 10), at = (w: Nam, m: number) => add(w.p, w.n, sg * m), dd = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const c0 = W.find(w => D(at(w, hw)) > 0); if (!c0) return null; const C = at(c0, hw);
  for (let r = r0; r > 0.2; r *= 0.75) {
    const m = hw + r, mos = (w: Nam) => D(at(w, m)) >= r && distLine(at(w, m), g) >= m - 0.02, k = W.findIndex(mos);
    if (k < 0) continue; if (k === 0) return null;
    let lo = W[k - 1], hi = W[k]; for (let it = 0; it < 12; it++) { const q: Nam = { p: add(lo.p, sub(hi.p, lo.p), 0.5), n: unit(add(lo.n, hi.n)), i: hi.i }; if (mos(q)) hi = q; else lo = q; }
    const o = at(hi, m), T1 = at(hi, hw), { T, ich } = ildiz(o), l1 = dd(T1, C); if ((l1 > 2.6 || dd(T, C) > 2.6) && r > 0.35) continue;
    if (l1 < 0.08) return null;   // deyarli toʻgʻri chiziq — yoy kerak emas
    const a1 = Math.atan2(T1[1] - o[1], T1[0] - o[0]); let da = Math.atan2(T[1] - o[1], T[0] - o[0]) - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const n = Math.max(3, Math.ceil(Math.abs(da) / 0.15)), arc: XY[] = Array.from({ length: n }, (_, i) => [o[0] + Math.cos(a1 + da * i / n) * r, o[1] + Math.sin(a1 + da * i / n) * r] as XY);
    return [close([...arc, T, ...ich, ...g.slice(0, hi.i), hi.p])];
  }
  return null;
}

/** mezbon yuzalar: yongʻin yoʻlagi va qattiq maydonchalar (yoʻlak ularga tutashadi) */
export const HOSTS = ['yongin', 'gulzor', 'bolalar', 'sport_mavjud', 'sport_yangi', 'kattalar', 'xojalik', 'maydon', 'workout', 'skeyt', 'terrasa', 'amfiteatr', 'suv_oyin', 'avtoturargoh', 'xizmat'];

/**
 * Koʻpburchaklar kutubxonasi deyarli ustma-ust chetlarda (1e-13 m farq) yiqiladi va hovlidagi hamma tutashma yoʻqolardi (22.12: 51 variantdan 7 tasi).
 * Bunday holda hisob biroz qoʻpolroq yaxlitlash bilan takrorlanadi: 1 mm → 5 mm → 1 sm → 2 sm — chizmada koʻrinmaydi
 */
export function paveOf(paths: Variant['paths'], prog: Variant['prog'], r = 1.5): MPoly | undefined {
  let xato: unknown;
  for (const a of [1000, 200, 100, 50]) { aniq = a; try { return paveAt(paths, prog, r); } catch (e) { xato = e; } finally { aniq = 1000; } }
  // Agar muammo mezbon poligonning oʻzida boʻlsa, eski zaxira usuli saqlanadi.
  for (const a of [200, 100, 50]) { aniq = a; try { return paveAt(paths, prog, r, true); } catch (e) { xato = e; } finally { aniq = 1000; } }
  console.warn('paveOf', xato); return undefined;
}
function paveAt(paths: Variant['paths'], prog: Variant['prog'], r: number, zaxira = false): MPoly | undefined {
  const own = paths.filter(p => p.style !== 'kesishma' && p.g.length > 1).map(p => ({ w: p.w, g: p.g })), cross = paths.filter(p => p.style === 'kesishma' && p.g.length > 1);
  if (!own.length) return undefined;
  const hostP: Polygon[] = []; for (const k of HOSTS) for (const pg of prog[k] ?? []) if (pg[0]?.length > 2) hostP.push(pg.map(ring => {
    // Yoylar uchun qoʻpolroq aniqlikka oʻtilsa ham MR maydonining cheti siljimasin.
    // Aks holda yoʻlakdan 1 sm gacha ochiq tasma qoladi.
    return close(ring, zaxira ? aniq : 1000);
  }));
  const host = U(hostP);
  const inHost = (q: XY) => host.some(pg => pip(q, pg[0]) && !pg.slice(1).some(h => pip(q, h)));
  const hostE: Edge[] = host.flatMap(pg => pg.flatMap(rg => rg.slice(1).map((b, i) => ({ a: [rg[i][0], rg[i][1]] as XY, b: [b[0], b[1]] as XY }))));
  // maydoncha chetida (≤ 0,35 m) tugagan uch uning ichiga davom ettiriladi: qoplama chet boʻylab toza kesiladi, dumaloq uch chiqib qolmaydi
  const tort = (g: XY[], hw: number): XY[] => { const e = g[0], ne = inHost(e) ? null : nearestEdge(e, hostE); if (!ne || ne.d > 0.35) return g; const q = add(ne.c, unit(sub(e, g[1])), hw + 0.4); return inHost(q) ? [q, ...g] : g; };
  for (const p of own) { p.g = tort(p.g, p.w / 2); p.g = tort([...p.g].reverse(), p.w / 2).reverse(); }
  // bir joyda (≤ 1,2 m) tugagan uchlar bitta nuqtaga — eng keng yoʻlning uchiga keltiriladi: aks holda dumaloq uchlar ustma-ust tushmay, chet boʻrtib yoki oʻyilib qoladi
  { const E = own.flatMap(p => [true, false].map(head => ({ p, head, q: head ? p.g[0] : p.g[p.g.length - 1] }))).filter(x => !inHost(x.q)), korildi = new Set<number>();
    E.forEach((x, i) => { if (korildi.has(i)) return; const T = E.map((_, j) => j).filter(j => !korildi.has(j) && Math.hypot(E[j].q[0] - x.q[0], E[j].q[1] - x.q[1]) < 1.2); T.forEach(j => korildi.add(j)); if (T.length < 2) return;
      const N = T.map(j => E[j]).sort((a, b) => b.p.w - a.p.w)[0].q;
      for (const { p, head } of T.map(j => E[j])) { const g = head ? [...p.g] : [...p.g].reverse(); g[0] = N; while (g.length > 2 && Math.hypot(g[1][0] - N[0], g[1][1] - N[1]) < 0.4) g.splice(1, 1); p.g = head ? g : g.reverse(); } }); }
  const parts: Polygon[] = [], mouths: { B: XY; m: [XY, XY] }[] = [];
  const qosh = (f: Polygon | null) => { if (f) parts.push(f); };
  for (const p of own) for (const head of [true, false]) {
    let g = head ? p.g : [...p.g].reverse(); const e = g[0], hw = p.w / 2;
    if (inHost(e)) {   // (a) uchi mezbon ichida: B — oʻq chetni kesgan joy; undan 3 m ichkaridan boshlab yuriladi
      let k = 1; while (k < g.length && inHost(g[k])) k++; if (k >= g.length) continue;
      const a = g[k - 1], ab = sub(g[k], a); let lo = 0, hi = 1; for (let it = 0; it < 18; it++) { const m = (lo + hi) / 2; if (inHost(add(a, ab, m))) lo = m; else hi = m; }
      const B = add(a, ab, (lo + hi) / 2), back: XY[] = [B]; let L = 3;
      for (let j = k - 1; j >= 0 && L > 0; j--) { const q = back[back.length - 1], d = Math.hypot(g[j][0] - q[0], g[j][1] - q[1]); back.push(d > L ? add(q, unit(sub(g[j], q)), L) : g[j]); L -= d; }
      g = [...back.reverse(), ...g.slice(k)];
      const E = hostE.filter(x => Math.min(x.a[0], x.b[0]) < B[0] + 14 && Math.max(x.a[0], x.b[0]) > B[0] - 14 && Math.min(x.a[1], x.b[1]) < B[1] + 14 && Math.max(x.a[1], x.b[1]) > B[1] - 14);
      const D = (q: XY) => (inHost(q) ? -1 : 1) * (nearestEdge(q, E)?.d ?? 99), ildiz = (o: XY) => { const T = nearestEdge(o, E)!.c; return { T, ich: [add(T, unit(sub(T, o)), 0.5)] }; };
      const W = cross.length ? namuna(g, 10) : [], og = ([1, -1] as const).map(sg => { qosh(yoy(g, sg, hw, r, D, ildiz)); const w = W.find(q => D(add(q.p, q.n, sg * hw)) > 0); return w && add(w.p, w.n, sg * hw); });
      if (og[0] && og[1]) mouths.push({ B, m: [og[0], og[1]] });
    } else {           // (b) boshqa yoʻlning yon chetiga borib taqalgan (T-tutashma): oʻsha yoʻl — mezbon
      let h: { o: typeof p; c: XY; d: number } | null = null;
      for (const o of own) { if (o === p) continue; const c = nearestOn(e, o.g), d = Math.hypot(c[0] - e[0], c[1] - e[1]); if (d <= o.w / 2 + 0.9 && (!h || d < h.d)) h = { o, c, d }; }
      // uchma-uch tutashma (ikkala yoʻl bir tugunda tugaydi) — pastda, tugunlar boʻyicha
      if (!h || [h.o.g[0], h.o.g[h.o.g.length - 1]].some(q => Math.hypot(h!.c[0] - q[0], h!.c[1] - q[1]) < h!.o.w)) continue;
      const { o, c, d } = h; if (d > 0.05) { g = [c, ...g]; p.g = head ? g : [...g].reverse(); }
      for (const sg of [1, -1] as const) qosh(yoy(g, sg, hw, r, q => distLine(q, o.g) - o.w / 2, q => { const F = nearestOn(q, o.g); return { T: add(F, unit(sub(q, F)), o.w / 2), ich: [F] }; }));
    }
  }
  // tugunlar (bir nechta yoʻlak uchi bir joyda): har qoʻshni ikki qoʻl orasida yoy — Y/X tutashmalar ham silliq
  const arms: { N: XY; a: XY; w: number; g: XY[] }[] = [];
  for (const p of own) for (const head of [true, false]) { const g = head ? p.g : [...p.g].reverse(), N = g[0]; if (inHost(N)) continue;
    let k = 1, L = 0; while (k < g.length - 1 && L + Math.hypot(g[k][0] - g[k - 1][0], g[k][1] - g[k - 1][1]) < 2.5) { L += Math.hypot(g[k][0] - g[k - 1][0], g[k][1] - g[k - 1][1]); k++; }
    arms.push({ N, a: unit(sub(g[k], N)), w: p.w, g }); }
  const usedA = new Set<number>();
  for (let i = 0; i < arms.length; i++) { if (usedA.has(i)) continue; const grp = arms.map((_, j) => j).filter(j => !usedA.has(j) && Math.hypot(arms[j].N[0] - arms[i].N[0], arms[j].N[1] - arms[i].N[1]) < 1.2); grp.forEach(j => usedA.add(j));
    if (grp.length < 2) continue; const A = grp.map(j => arms[j]).sort((x, y) => Math.atan2(x.a[1], x.a[0]) - Math.atan2(y.a[1], y.a[0]));
    for (let q = 0; q < A.length; q++) { const a1 = A[q], a2 = A[(q + 1) % A.length]; if (A.length === 2 && q === 1) break;
      const cr = a1.a[0] * a2.a[1] - a1.a[1] * a2.a[0]; if (A.length > 2 && cr <= 0) continue;   // faqat qoʻshni (soat millariga qarshi) ikki qoʻl orasidagi < 180° burchak
      qosh(yoy(a1.g, cr >= 0 ? 1 : -1, a1.w / 2, r, z => distLine(z, a2.g) - a2.w / 2, z => { const F = nearestOn(z, a2.g); let j = 1; while (j < a2.g.length - 1 && distLine(F, [a2.g[j - 1], a2.g[j]]) > 1e-6) j++; return { T: add(F, unit(sub(z, F)), a2.w / 2), ich: [F, ...a2.g.slice(0, j).reverse()] }; })); } }
  parts.push(...own.flatMap(p => band(p.g, p.w / 2)));
  let pave = U(parts); if (host.length) pave = polygonClipping.difference(pave, host);
  // oʻtish plitasi: ikki tomondagi ogʻizlarni tutashtiruvchi toʻrtburchak (chetlari yongʻin yoʻlagi chetlariga mos); ogʻiz topilmasa — oddiy tasma
  const plates: Polygon[] = [];
  for (const c of cross) { const a = c.g[0], b = c.g[c.g.length - 1], ma = mouths.find(m => Math.hypot(m.B[0] - a[0], m.B[1] - a[1]) < 1.5), mb = mouths.find(m => Math.hypot(m.B[0] - b[0], m.B[1] - b[1]) < 1.5);
    if (ma && mb) { const [a1, a2] = ma.m, d1 = Math.hypot(a1[0] - mb.m[0][0], a1[1] - mb.m[0][1]) + Math.hypot(a2[0] - mb.m[1][0], a2[1] - mb.m[1][1]), d2 = Math.hypot(a1[0] - mb.m[1][0], a1[1] - mb.m[1][1]) + Math.hypot(a2[0] - mb.m[0][0], a2[1] - mb.m[0][1]);
      const [b1, b2] = d1 <= d2 ? mb.m : [mb.m[1], mb.m[0]]; plates.push([close([a1, b1, b2, a2])]); }
    else { const q = quad(a, b, c.w / 2); if (q) plates.push(q); } }
  if (plates.length) pave = polygonClipping.union(pave, ...plates.map(q => [q] as MultiPolygon));
  return pave.filter(pg => area(pg[0]) >= 0.8).map(pg => pg.filter((h, i) => i === 0 || area(h) >= 0.5).map(rg => rg.slice(0, -1).map(q => [q[0], q[1]] as XY)));
}
const pip = (q: XY, r: [number, number][]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
