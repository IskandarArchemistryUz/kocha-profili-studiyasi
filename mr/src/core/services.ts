/**
 * Xizmat koʻrsatish radiuslari — ShNQ 2.07.01-23, 539-band, 38-jadval (shahar aholi punktlari; asl matndan).
 * Masofa — piyoda yoʻllar tarmogʻi boʻylab (OSM koʻchalari va yoʻlkalari + loyiha koʻchalari), toʻgʻri chiziq emas.
 * Turar joy seksiyasidan eng yaqin tarmoq nuqtasigacha va obyekt uchastkasi chegarasidan tarmoqqacha boʻlgan
 * masofa toʻgʻri chiziq bilan qoʻshiladi (hovli ichidan chiqish).
 */
import type { LngLat, Project } from './doc';
import { frame, type XY } from './geo';

export type Svc = 'mtm' | 'maktab' | 'poliklinika' | 'dorixona' | 'savdo' | 'sport' | 'mahalla' | 'bekat' | 'metro';

export interface SvcDef { id: Svc; name: string; r: number; note: string }
/** 38-jadval, shahar aholi punktlari ustuni; bekatlar — 382–383-band */
export const SERVICES: SvcDef[] = [
  { id: 'mtm', name: 'MTM (bogʻcha)', r: 300, note: '300 m; past zichlikdagi (1–2 qavatli, tomorqali) hududda 500 m' },
  // 04.11 (audit): umumiy oʻrta maktab I–XI sinflarni oladi — eng qattiq (I bosqich, I–IV) radius olinadi
  { id: 'maktab', name: 'Maktab', r: 300, note: 'I bosqich (I–IV sinf) 300 m — umumiy maktab uchun hal qiluvchi; II bosqich 500 m, III bosqich 800 m' },
  { id: 'poliklinika', name: 'Poliklinika', r: 1500, note: '1500 m' },
  { id: 'dorixona', name: 'Dorixona', r: 500, note: '500 m; past zichlikda 800 m' },
  { id: 'savdo', name: 'Kundalik savdo', r: 500, note: 'mahalliy markazlar, kundalik qatnov 300–500 m (yuqori chegara olindi)' },
  { id: 'sport', name: 'Sport, sogʻlomlashtirish', r: 500, note: 'hordiq va jismoniy-sogʻlomlashtirish obyektlari 500 m' },
  { id: 'mahalla', name: 'Mahalla markazi', r: 500, note: 'jamoat idoralari 500 m' },
  { id: 'bekat', name: 'Jamoat transporti bekati', r: 400, note: '382-band: uy yoki ishxonadan bekatgacha ≤ 400 m; 383-band: umumshahar markazida ≤ 250 m, dam olish zonalarida ≤ 800 m. Avtobus, trolleybus, tramvay' },
  { id: 'metro', name: 'Metro bekati (kirish)', r: 800, note: 'ShNQ da metro uchun alohida radius berilmagan; 800 m (≈ 10 min piyoda) — taxmin, xalqaro amaliyot. Manba — metro kirishlari' },
];
export const svcDef = (k: Svc, ua = false) => (ua ? SERVICES_UA : SERVICES).find(s => s.id === k)!;
/**
 * 19.12.2026: Ukraina — ДБН Б.2.2-12:2019 (Зміна № 1), дод. Е.5 (majburiy); bekat — п. 10.4.9, metro — п. 10.4.6. Poliklinika va mahalla markazi uchun
 * ilovada radius yoʻq — ANDOZA (rule: false — natija «mos / mos emas» ga kirmaydi).
 */
const UA_SVC: Partial<Record<Svc, { r: number; note: string; rule?: false }>> = {
  mtm: { r: 300, note: 'ДБН Б.2.2-12:2019, дод. Е.5: 300 m; 1–2 qavatli uylar hududida 500 m' },
  maktab: { r: 800, note: 'ДБН Б.2.2-12:2019, дод. Е.5: boshlangʻich maktab 800 m gacha, gimnaziya 2000 m gacha (qattiqrogʻi olindi)' },
  poliklinika: { r: 1500, note: 'DBN da radius berilmagan; 1500 m — andoza', rule: false },
  dorixona: { r: 500, note: 'ДБН Б.2.2-12:2019, дод. Е.5: 500 m; 1–2 qavatli uylar hududida 800 m' },
  savdo: { r: 500, note: 'ДБН Б.2.2-12:2019, дод. Е.5: mahalliy savdo va xizmat — 500 m; 1–2 qavatli uylar hududida 800 m' },
  sport: { r: 500, note: 'ДБН Б.2.2-12:2019, дод. Е.5: jismoniy-sogʻlomlashtirish xonalari 500 m' },
  mahalla: { r: 500, note: 'DBN da radius berilmagan; 500 m — andoza', rule: false },
  bekat: { r: 500, note: 'ДБН Б.2.2-12:2019, п. 10.4.9: koʻp qavatli turar joyda ≤ 500 m, oʻrta va kam qavatlida 600 m; umumshahar markazida 250 m, dam olish zonasida 800 m' },
  metro: { r: 700, note: 'ДБН Б.2.2-12:2019, п. 10.4.6: shahar markazida ≤ 500 m, boshqa joyda ≤ 700 m. Manba — metro kirishlari' },
};
export const SERVICES_UA: SvcDef[] = SERVICES.map(s => ({ ...s, ...UA_SVC[s.id] }));
/** DBN da radiusi bor xizmatlar — tekshiruv natijasiga shular kiradi */
export const uaSvcRule = (k: Svc): boolean => UA_SVC[k]?.rule !== false;
/** 38-jadval: qurilish zichligi past (1–2 qavatli tomorqali uylar) hududida — MTM 500 m, dorixona 800 m */
export const LOW_DENSITY_R: Partial<Record<Svc, number>> = { mtm: 500, dorixona: 800 };
export const LOW_DENSITY_R_UA: Partial<Record<Svc, number>> = { mtm: 500, dorixona: 800, savdo: 800 };

/* ---------------- piyoda tarmogʻi ---------------- */
export interface Net { xy: XY[]; adj: { to: number; w: number }[][]; segs: [number, number][]; grid: Map<string, number[]>; C: number; /** 13.11: oʻchirilgan qirralar (qattiq piyoda tarmogʻi) */ off?: Uint8Array }

const key = (p: XY) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;

/**
 * Loyiha koʻchalari chorrahalari (02.11): koʻcha oʻqlari bir-birini (va mavjud yoʻllarni) uchida emas, oʻrtasida kesib oʻtadi —
 * kesishish nuqtasi ikkala chiziqqa tugun sifatida qoʻshiladi, aks holda tarmoq uzilib, masofa faqat bitta koʻcha boʻylab hisoblanardi.
 * Faqat loyiha koʻchasi qatnashgan juftliklar tekshiriladi (OSM tarmogʻi oʻzi tugunlangan).
 */
function cutCrossings(lines: XY[][], extra: XY[][]): { lines: XY[][]; extra: XY[][] } {
  if (!extra.length) return { lines, extra };
  type S = { l: number; i: number; a: XY; b: XY; cut: { t: number; p: XY }[] };
  const all = [...lines, ...extra], segs: S[] = [], nL = lines.length;
  all.forEach((l, li) => { for (let i = 1; i < l.length; i++) segs.push({ l: li, i, a: l[i - 1], b: l[i], cut: [] }); });
  const e0 = segs.findIndex(s => s.l >= nL), E = 1e-9;
  if (e0 < 0) return { lines, extra };
  for (let x = e0; x < segs.length; x++) for (let y = 0; y < segs.length; y++) {
    if (y >= e0 && y <= x) continue;   // extra × extra juftligi bir marta
    const p = segs[x], q = segs[y];
    const rx = p.b[0] - p.a[0], ry = p.b[1] - p.a[1], sx = q.b[0] - q.a[0], sy = q.b[1] - q.a[1], den = rx * sy - ry * sx;
    if (Math.abs(den) < E) continue;
    const qx = q.a[0] - p.a[0], qy = q.a[1] - p.a[1], t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
    if (t < -E || t > 1 + E || u < -E || u > 1 + E) continue;
    const P: XY = [p.a[0] + rx * t, p.a[1] + ry * t];
    if (t > 1e-6 && t < 1 - 1e-6) p.cut.push({ t, p: P });
    if (u > 1e-6 && u < 1 - 1e-6) q.cut.push({ t: u, p: P });
  }
  const out = all.map(l => [l[0]] as XY[]);
  for (const s of segs) { s.cut.sort((m, n) => m.t - n.t).forEach(c => out[s.l].push(c.p)); out[s.l].push(s.b); }
  return { lines: out.slice(0, nL), extra: out.slice(nL) };
}

/** Chiziqlar (siniq) → graf. join — loyiha koʻchalari uchlari eng yaqin tugunga ulanadigan masofa, m */
export function buildNet(lines: XY[][], extra: XY[][] = [], join = 25): Net {
  const xy: XY[] = [], ids = new Map<string, number>(), adj: Net['adj'] = [], segs: [number, number][] = [];
  const node = (p: XY) => { const k = key(p); let i = ids.get(k); if (i == null) { i = xy.length; ids.set(k, i); xy.push(p); adj.push([]); } return i; };
  const edge = (a: number, b: number) => { if (a === b) return; const w = Math.hypot(xy[a][0] - xy[b][0], xy[a][1] - xy[b][1]); adj[a].push({ to: b, w }); adj[b].push({ to: a, w }); segs.push([a, b]); };
  ({ lines, extra } = cutCrossings(lines, extra));
  for (const l of lines) for (let i = 1; i < l.length; i++) edge(node(l[i - 1]), node(l[i]));
  const base = xy.length;
  const ex: number[][] = extra.map(l => l.map(node));
  ex.forEach(n => { for (let i = 1; i < n.length; i++) edge(n[i - 1], n[i]); });
  // loyiha koʻchasining har tuguni eng yaqin mavjud tugunga (≤ join m) ulanadi
  for (const n of ex) for (const i of n) {
    let best = -1, bd = join;
    for (let j = 0; j < base; j++) { const d = Math.hypot(xy[i][0] - xy[j][0], xy[i][1] - xy[j][1]); if (d < bd) { bd = d; best = j; } }
    if (best >= 0) edge(i, best);
  }
  const C = 50, grid = new Map<string, number[]>();
  segs.forEach(([a, b], s) => {
    const x0 = Math.min(xy[a][0], xy[b][0]), x1 = Math.max(xy[a][0], xy[b][0]), y0 = Math.min(xy[a][1], xy[b][1]), y1 = Math.max(xy[a][1], xy[b][1]);
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(y0 / C); j <= Math.floor(y1 / C); j++) { const k = `${i},${j}`; (grid.get(k) || grid.set(k, []).get(k)!).push(s); }
  });
  return { xy, adj, segs, grid, C };
}

export interface Snap { seg: number; q: XY; d: number }
/** Nuqtani eng yaqin qirraga proyeksiyalash (maxD m gacha) */
export function snap(net: Net, p: XY, maxD = 300): Snap | null {
  let best = null as Snap | null;
  const r = Math.ceil(maxD / net.C), ci = Math.floor(p[0] / net.C), cj = Math.floor(p[1] / net.C), seen = new Set<number>();
  for (let ring = 0; ring <= r; ring++) {
    for (let i = ci - ring; i <= ci + ring; i++) for (let j = cj - ring; j <= cj + ring; j++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== ring) continue;
      for (const s of net.grid.get(`${i},${j}`) ?? []) {
        if (seen.has(s)) continue; seen.add(s);
        const a = net.xy[net.segs[s][0]], b = net.xy[net.segs[s][1]], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
        const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0, q: XY = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d <= maxD && (!best || d < best.d)) best = { seg: s, q, d };
      }
    }
    if (best && best.d < ring * net.C) break; // keyingi halqalar yaqinroq boʻlolmaydi
  }
  return best;
}

/** Koʻp manbali Dijkstra: manbalar (nuqtalar) → har tugungacha eng qisqa piyoda masofa */
export function distances(net: Net, sources: XY[], limit = 3000): Float64Array {
  const D = new Float64Array(net.xy.length).fill(Infinity);
  const heap: [number, number][] = [];
  const push = (d: number, i: number) => { heap.push([d, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = (): [number, number] => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  for (const p of sources) {
    const s = snap(net, p); if (!s) continue;
    for (const n of net.segs[s.seg]) { const d = s.d + Math.hypot(net.xy[n][0] - s.q[0], net.xy[n][1] - s.q[1]); if (d < D[n]) { D[n] = d; push(d, n); } }
  }
  while (heap.length) {
    const [d, i] = pop(); if (d > D[i] || d > limit) continue;
    for (const e of net.adj[i]) { const nd = d + e.w; if (nd < D[e.to]) { D[e.to] = nd; push(nd, e.to); } }
  }
  return D;
}

/** Nuqtadan (tarmoqqa chiqib) eng yaqin manbagacha masofa */
export function distAt(net: Net, D: Float64Array, p: XY, sources: XY[] = []): number {
  const s = snap(net, p); if (!s) return Infinity;
  const [a, b] = net.segs[s.seg];
  let d = s.d + Math.min(D[a] + Math.hypot(net.xy[a][0] - s.q[0], net.xy[a][1] - s.q[1]), D[b] + Math.hypot(net.xy[b][0] - s.q[0], net.xy[b][1] - s.q[1]));
  // manba shu kvartalning oʻzida boʻlsa (tarmoqqa chiqmasdan) — toʻgʻri masofa
  for (const q of sources) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1]) * 1.3);
  return d;
}

/** Halqa chegarasi boʻylab nuqtalar (uchastka chegarasidan manba) */
export function boundaryPts(r: XY[], step = 25): XY[] {
  const out: XY[] = [];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / step));
    for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}

/** Piyodalar yura oladigan OSM yoʻl turlari (avtomagistral va unga kirish yoʻllari bundan mustasno) */
export const WALKABLE = (cls: string) => !/^(motorway|motorway_link|trunk_link|construction|proposed|raceway|bus_guideway)$/.test(cls);

/** Piyoda tarmogʻi: OSM yoʻllari (loyihada olib tashlangan va koʻchaga aylantirilganlarsiz) va loyiha koʻchalari */
export function walkNet(doc: Pick<Project, 'origin' | 'streets' | 'removedRoads'>, roads: { cls: string; pts: LngLat[]; id?: number }[]): Net {
  // 14.11 (egasi xabari): loyihada olib tashlangan va koʻchaga aylantirilgan OSM yoʻllari piyoda tarmogʻiga kirmaydi —
  // aks holda uchastka ichida loyiha koʻchasi ostidan eski yoʻl izi ham chiziladi va masofani qisqartiradi
  const fr = frame(doc.origin), gone = new Set<number>([...(doc.removedRoads ?? []), ...doc.streets.flatMap(s => (s.osm != null ? [s.osm] : []))]);
  return buildNet(roads.filter(r => (r.id == null || !gone.has(r.id)) && WALKABLE(r.cls)).map(r => r.pts.map(fr.toLocal)), doc.streets.map(st => st.axis.map(fr.toLocal)));
}

/** Har nuqtadan (from) eng yaqin manbagacha (to) piyoda masofa; tarmoqqa ulana olmagan manbagacha — toʻgʻri masofa × 1,3 */
export function walkTo(net: Net, from: XY[], to: XY[], limit: number): { dist: number[]; D: Float64Array; far: number } {
  const on: XY[] = [], off: XY[] = []; for (const p of to) (snap(net, p) ? on : off).push(p);
  const D = distances(net, on, limit);
  const dist = from.map(p => {
    let x = distAt(net, D, p, to.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 60));
    for (const q of off) x = Math.min(x, Math.hypot(q[0] - p[0], q[1] - p[1]) * 1.3);
    return x;
  });
  return { dist, D, far: off.length };
}

/* ---------------- tahlil ---------------- */
/** r — shu seksiya uchun radiusni almashtirish (masalan bekat: hudud turi va relyef boʻyicha, core/transit.ts) */
export interface Demand { p: XY; w: number; bid: string; r?: Partial<Record<Svc, number>> }
/** r — asosiy (aholi vazni boʻyicha eng koʻp) radius; rd — har seksiya radiusi; rMin/rMax — oraligʻi */
export interface SvcResult { kind: Svc; r: number; rMin: number; rMax: number; rd: number[]; sources: number; share: number; dist: number[]; D: Float64Array; far: number }

/**
 * Har xizmat turi uchun: aholi (seksiyalar, vazni — turar joy GFA) ning radius ichidagi ulushi.
 * Tarmoqqa ulana olmagan manbalar (tarmoq chegarasidan tashqarida) — toʻgʻri masofa × 1,3.
 */
export function analyze(net: Net, demand: Demand[], sources: Record<Svc, { pts: XY[] }[]>, defs: SvcDef[] = SERVICES): SvcResult[] {
  return defs.map(def => {
    const objs = sources[def.id] ?? [];
    const rd = demand.map(d => d.r?.[def.id] ?? def.r), rMax = rd.length ? Math.max(...rd) : def.r, rMin = rd.length ? Math.min(...rd) : def.r;
    const { dist, D, far } = walkTo(net, demand.map(d => d.p), objs.flatMap(o => o.pts), rMax * 3);
    let cov = 0, tot = 0;
    const wByR = new Map<number, number>();
    demand.forEach((d, i) => { tot += d.w; if (dist[i] <= rd[i]) cov += d.w; wByR.set(rd[i], (wByR.get(rd[i]) ?? 0) + d.w); });
    const r = [...wByR].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? def.r;
    return { kind: def.id, r, rMin, rMax, rd, sources: objs.length, share: tot ? cov / tot : 0, dist, D, far };
  });
}
