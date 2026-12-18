/**
 * Albom (TIA): «Joylashuv va kontekst» sahifasi (17.12, albom kanvasidagi 2-sahifa uslubida).
 * Oʻngda shahar ichidagi oʻrni: Toshkent shahri va Yangi Toshkent chegaralari (core), metro, temir yoʻl, daryo va kanallar, asosiy
 * yoʻllar, aeroport (public/chizmadon/toshkent-joy.json — scripts/joy-asos.mjs, OpenStreetMap) va uchastkadan shahar markazi, eng yaqin
 * metro bekati va aeroportgacha YOʻL BOʻYICHA eng qisqa yoʻl (egasi 17.12: «toʻgʻri chiziq emas, haqiqiy yoʻl»), har biri oʻz rangida,
 * umumiy qismda yonma-yon. Uchastka yonidagi birinchi boʻlak — Labning piyoda tarmogʻi (xizmat radiuslari, OSM), u yoʻq boʻlsa
 * eng yaqin asosiy yoʻlgacha toʻgʻri chiziq qoʻshiladi. Chapda xulosa, masofalar jadvali (toʻgʻri va yoʻlda), atrofdagi xizmatlar.
 * Bir tomonlama harakat hisobga olinmaydi (kanvasdagi kabi). Maʼlumot faqat Toshkent atrofi uchun — tashqarida sahifa yoʻq.
 */
import { tf, getLang } from '../../i18n';
import type { Project } from '../../core/doc';
import { frame } from '../../core/geo';
import { TS_RINGS, inToshkentShahar } from '../../core/toshkentshahar';
import { YT_RING, inYangiToshkent } from '../../core/yangitoshkent';
import { snap, distances, distAt, type Net } from '../../core/services';
import { pointIn } from '../../core/plan';
import type { SheetSvc } from '../../core/sheet';
import { INK, MUT, ACC, RULE, G3, G4, PW, PH, n2, num, tx, tw, para, fnotes, niceStep, hit, lineBoxes, type Box } from './uslub';

type XY = [number, number];
export interface JoyData {
  v: number; at: string; bb: number[]; o: [number, number]; q: number;
  n: number[]; e: number[][]; metro: number[][]; st: (string | number)[][]; rail: number[][]; water: number[][]; air: number[][];
  pts: { markaz: [number, number]; aeroport: [number, number] };
}
let J: JoyData | null = null, pJ: Promise<JoyData | null> | null = null, failed = false;
/** dangasa yuklash (uz-geo.json kabi); natija modulda saqlanadi */
export const joyLoad = (base = './chizmadon/'): Promise<JoyData | null> => pJ ??= fetch(base + 'toshkent-joy.json').then(r => (r.ok ? r.json() : null)).then((j: JoyData | null) => (J = j && j.v === 1 ? j : null)).catch(() => null).then(j => { failed = !j; return j; });
export const joyData = (): JoyData | null => J;
/** yuklash urinib koʻrildi, lekin maʼlumot olinmadi (tarmoq yoki fayl yoʻq) */
export const joyFailed = (): boolean => failed;
/** sinovlar uchun (Node da fetch yoʻq) */
export const joySet = (j: JoyData | null): void => { J = j; failed = false; pJ = Promise.resolve(j); };

/** asos xaritasi hali kelmagan (yoki kelmadi) — albom darajasi sahifani oʻchirib qoʻymasin, oʻrnida qisqa yozuv; maʼlumot kelgach sahifa qayta chiziladi */
export function joyWaitPage(tr: (s: string) => string, fail: boolean): string {
  const t = fail ? tr('Shahar xaritasi yuklanmadi. Internet aloqasini tekshirib, sahifani yangilang.') : tr('Shahar xaritasi yuklanmoqda…');
  return para(0, 28, 372, t, { fs: 15, lh: 21 }).svg + `<rect x="404" y="26" width="772" height="654" fill="${G4}" stroke="${RULE}" stroke-width=".6"/>`;
}
/** loyiha nuqtasi asos xaritasi hududidami (Toshkent atrofi) */
export const inJoy = (ll: [number, number], bb = [69.05, 41.10, 69.55, 41.45]): boolean => ll[0] > bb[0] + 0.02 && ll[0] < bb[2] - 0.02 && ll[1] > bb[1] + 0.02 && ll[1] < bb[3] - 0.02;

/* ---------- maʼlumotni ochish (mahalliy metr) ---------- */
interface Graph { xy: XY[]; adj: { to: number; e: number }[][]; E: { a: number; b: number; c: number; L: number; g: XY[]; k: number; bb: [number, number, number, number] }[]; main: number }
const geo = (d: JoyData, x: number, y: number): [number, number] => [d.o[0] + x / d.q, d.o[1] + y / d.q];
function line(d: JoyData, enc: number[], L: (p: [number, number]) => XY, from = 0): XY[] {
  const out: XY[] = []; let x = 0, y = 0;
  for (let i = from; i + 1 < enc.length; i += 2) { x += enc[i]; y += enc[i + 1]; out.push(L(geo(d, x, y))); }
  return out;
}
let GC: { d: JoyData; key: string; g: Graph } | null = null;
function graph(d: JoyData, L: (p: [number, number]) => XY, key: string): Graph {
  if (GC && GC.d === d && GC.key === key) return GC.g;
  const xy: XY[] = []; for (let i = 0; i < d.n.length; i += 2) xy.push(L(geo(d, d.n[i], d.n[i + 1])));
  const adj: Graph['adj'] = xy.map(() => []);
  const E = d.e.map((r, k) => {
    const [a, b, c, Lm] = r, g: XY[] = [xy[a]]; let x = d.n[a * 2], y = d.n[a * 2 + 1];
    for (let i = 4; i + 1 < r.length; i += 2) { x += r[i]; y += r[i + 1]; g.push(L(geo(d, x, y))); }
    g.push(xy[b]); adj[a].push({ to: b, e: k }); adj[b].push({ to: a, e: k });
    const bb: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of g) { bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); }
    return { a, b, c, L: Lm, g, k: 0, bb };
  });
  // bogʻlangan qismlar: eng kattasi (jami uzunlik boʻyicha) — snap faqat unga
  const comp = new Int32Array(xy.length).fill(-1); let nc = 0; const tot: number[] = [];
  for (let s = 0; s < xy.length; s++) {
    if (comp[s] >= 0 || !adj[s].length) continue;
    const st = [s]; comp[s] = nc; tot.push(0);
    while (st.length) { const u = st.pop()!; for (const { to, e } of adj[u]) { if (comp[to] < 0) { comp[to] = nc; st.push(to); } if (u < to) tot[nc] += E[e].L; } }
    nc++;
  }
  E.forEach(e => { e.k = comp[e.a]; });
  const main = tot.indexOf(Math.max(...tot));
  const G = { xy, adj, E, main };
  GC = { d, key, g: G };
  return G;
}
const plen = (a: XY[]) => { let s = 0; for (let i = 1; i < a.length; i++) s += Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]); return s; };
/** nuqtani eng yaqin asosiy yoʻlga (qirra ichiga) proyeksiyalash */
interface ESnap { e: number; i: number; q: XY; d: number; ta: number; tb: number }
function esnap(G: Graph, p: XY, cls = 9): ESnap | null {
  let best: ESnap | null = null;
  G.E.forEach((E, k) => {
    if (E.k !== G.main || E.c > cls) return;
    if (best && (p[0] < E.bb[0] - best.d || p[0] > E.bb[2] + best.d || p[1] < E.bb[1] - best.d || p[1] > E.bb[3] + best.d)) return;
    const g = E.g; let acc = 0; const gl = plen(g) || 1, sc = E.L / gl;
    for (let i = 1; i < g.length; i++) {
      const a = g[i - 1], b = g[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, sl = Math.sqrt(L2);
      const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0, q: XY = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (!best || d < best.d) best = { e: k, i, q, d, ta: (acc + sl * t) * sc, tb: E.L - (acc + sl * t) * sc };
      acc += sl;
    }
  });
  return best;
}
/** qirra boʻlagi: q nuqtadan a yoki b uchigacha */
const part = (E: Graph['E'][number], s: ESnap, to: 'a' | 'b'): XY[] => (to === 'a' ? [s.q, ...E.g.slice(0, s.i).reverse()] : [s.q, ...E.g.slice(s.i)]);

function dijkstra(G: Graph, seeds: { n: number; d: number; pre: XY[] }[]) {
  const D = new Float64Array(G.xy.length).fill(Infinity), P = new Int32Array(G.xy.length).fill(-1), PE = new Int32Array(G.xy.length).fill(-1), S0 = new Map<number, XY[]>();
  const h: [number, number][] = [];
  const push = (d: number, i: number) => { h.push([d, i]); let k = h.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (h[p][0] <= h[k][0]) break; [h[p], h[k]] = [h[k], h[p]]; k = p; } };
  const pop = (): [number, number] => { const t = h[0], l = h.pop()!; if (h.length) { h[0] = l; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < h.length && h[a][0] < h[m][0]) m = a; if (b < h.length && h[b][0] < h[m][0]) m = b; if (m === k) break; [h[m], h[k]] = [h[k], h[m]]; k = m; } } return t; };
  for (const s of seeds) if (s.d < D[s.n]) { D[s.n] = s.d; S0.set(s.n, s.pre); P[s.n] = -1; push(s.d, s.n); }
  while (h.length) {
    const [d, u] = pop(); if (d > D[u]) continue;
    for (const { to, e } of G.adj[u]) { const nd = d + G.E[e].L; if (nd < D[to]) { D[to] = nd; P[to] = u; PE[to] = e; S0.delete(to); push(nd, to); } }
  }
  /** tugungacha yoʻl (uchastkadan): boshlangʻich boʻlak + qirralar */
  const path = (n: number): XY[] => {
    const seq: XY[][] = []; let u = n;
    while (P[u] >= 0) { const E = G.E[PE[u]]; seq.push(E.a === u ? [...E.g].reverse() : E.g); u = P[u]; }
    const pre = S0.get(u) ?? [G.xy[u]], out: XY[] = [...pre];
    for (const s of seq.reverse()) out.push(...s.slice(1));
    return out;
  };
  return { D, path };
}
/** maqsadgacha: (masofa, yoʻl) — maqsad ham eng yaqin qirraga proyeksiya qilinadi */
function reach(G: Graph, R: ReturnType<typeof dijkstra>, p: XY): { d: number; path: XY[]; conn: number } | null {
  const s = esnap(G, p); if (!s) return null;
  const E = G.E[s.e], da = R.D[E.a] + s.ta, db = R.D[E.b] + s.tb;
  if (!Number.isFinite(Math.min(da, db))) return null;
  const viaA = da <= db, base = R.path(viaA ? E.a : E.b), tail = part(E, s, viaA ? 'a' : 'b').reverse();
  return { d: Math.min(da, db) + s.d, path: [...base, ...tail.slice(1), p], conn: s.d };
}
/** piyoda tarmogʻida masofa maydonidan yoʻlni tiklash (qoʻshni: D[j] + w = D[i]) */
function walkBack(net: Net, D: Float64Array, from: number): XY[] {
  const out: XY[] = [net.xy[from]]; let u = from;
  for (let g = 0; g < 4000; g++) {
    let nx = -1;
    for (const e of net.adj[u]) if (Math.abs(D[e.to] + e.w - D[u]) < 1e-6 && D[e.to] < D[u]) { nx = e.to; break; }
    if (nx < 0) break; u = nx; out.push(net.xy[u]);
  }
  return out;
}

/* ---------- hisob ---------- */
export interface JoyTarget { id: 'markaz' | 'metro' | 'aeroport'; name: string; p: XY; straight: number; road: number | null; path: XY[] | null }
export interface JoyLocal { id: string; name: string; straight: number; road: number | null; limit: number | null }
export interface JoyCalc { c: XY; site: XY[][]; targets: JoyTarget[]; conn: number | null; walk: boolean; local: JoyLocal[]; place: 'yt' | 'ts' | 'tashqi' }
/** Lab piyoda tarmogʻidan uzoqroq boʻlsa — tarmoqqa chiqish chegarasi */
const WALK_SNAP = 1500, WALK_LIM = 12000;

/** ikki kesma orasidagi eng yaqin nuqtalar: s — birinchisida, t — ikkinchisida (0..1), d — masofa (kesishsa 0) */
function segClosest(p0: XY, p1: XY, q0: XY, q1: XY): { s: number; t: number; d: number } {
  const rx = p1[0] - p0[0], ry = p1[1] - p0[1], sx = q1[0] - q0[0], sy = q1[1] - q0[1], den = rx * sy - ry * sx;
  if (Math.abs(den) > 1e-9) {
    const wx = q0[0] - p0[0], wy = q0[1] - p0[1], s = (wx * sy - wy * sx) / den, t = (wx * ry - wy * rx) / den;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) return { s, t, d: 0 };
  }
  const proj = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; return { t, d: Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t) }; };
  const c1 = proj(p0, q0, q1), c2 = proj(p1, q0, q1), c3 = proj(q0, p0, p1), c4 = proj(q1, p0, p1);
  let r = { s: 0, t: c1.t, d: c1.d };
  if (c2.d < r.d) r = { s: 1, t: c2.t, d: c2.d };
  if (c3.d < r.d) r = { s: c3.t, t: 0, d: c3.d };
  if (c4.d < r.d) r = { s: c4.t, t: 1, d: c4.d };
  return r;
}

/** metro bekati nomi interfeys tilida: kirill tillarida OSM name:ru, lotin (oʻzbekchadan boshqa) tillarida name:en (boʻlmasa oʻzbekcha) */
function stName(s: JoyData['st'][number]): string {
  const l = getLang(), uz = String(s[0]), ru = String(s[3] ?? ''), en = String(s[4] ?? '');
  if (l === 'uz') return uz;
  if (l === 'ru' || l === 'uk' || l === 'kk') return ru || uz;
  return en || uz;
}

export function joyCalc(doc: Project, d: JoyData, svc: SheetSvc[] = [], net: Net | null = null, tr: (s: string) => string = s => s): JoyCalc | null {
  if (!doc.site || !inJoy(doc.origin, d.bb)) return null;
  const fr = frame(doc.origin), L = (p: [number, number]) => fr.toLocal(p) as XY;
  const site = doc.site.rings.map(r => r.map(L));
  let cx = 0, cy = 0; for (const p of site[0]) { cx += p[0]; cy += p[1]; } const c: XY = [cx / site[0].length, cy / site[0].length];
  const G = graph(d, L, doc.origin.join(','));
  // Lab piyoda tarmogʻi: uchastkadan tarmoqqa chiqib Dijkstra (asosiy yoʻl tugunlarini shu masofa bilan ekish)
  let Dw: Float64Array | null = null, ws: { q: XY; d: number } | null = null;
  if (net && net.xy.length) {
    const s = snap(net, c, WALK_SNAP);
    if (s) { ws = { q: s.q, d: s.d }; Dw = distances(net, [s.q], WALK_LIM); }
  }
  const seeds: { n: number; d: number; pre: XY[] }[] = [];
  if (Dw && ws && net) {
    // piyoda tarmogʻi asosiy yoʻlga tegadigan yoki uni kesib oʻtadigan joylar (≤ 25 m): har asosiy qirraning ikkala uchi uchun eng arzon kirish.
    // Tugunlardan emas, boʻlaklardan qidiriladi: soddalashtirilgan grafda tugunlar siyrak, piyoda yoʻli koʻchani tugunsiz kesib oʻtishi mumkin.
    const CELL = 100, NEAR = 25, cells = new Map<string, number[]>();
    let wx0 = Infinity, wy0 = Infinity, wx1 = -Infinity, wy1 = -Infinity;
    net.segs.forEach(([a, b], k) => {
      if (!Number.isFinite(Dw![a]) && !Number.isFinite(Dw![b])) return;
      const A = net.xy[a], B = net.xy[b];
      for (let ci = Math.floor(Math.min(A[0], B[0]) / CELL); ci <= Math.floor(Math.max(A[0], B[0]) / CELL); ci++)
        for (let cj = Math.floor(Math.min(A[1], B[1]) / CELL); cj <= Math.floor(Math.max(A[1], B[1]) / CELL); cj++) { const key = `${ci},${cj}`; (cells.get(key) ?? cells.set(key, []).get(key)!).push(k); }
      wx0 = Math.min(wx0, A[0], B[0]); wy0 = Math.min(wy0, A[1], B[1]); wx1 = Math.max(wx1, A[0], B[0]); wy1 = Math.max(wy1, A[1], B[1]);
    });
    type Hit = { v: number; n: number; pw: XY; s: ESnap };
    G.E.forEach(E => {
      if (E.k !== G.main || E.bb[0] > wx1 + NEAR || E.bb[2] < wx0 - NEAR || E.bb[1] > wy1 + NEAR || E.bb[3] < wy0 - NEAR) return;
      const g = E.g, sc = E.L / (plen(g) || 1);
      let bestA = null as Hit | null, bestB = null as Hit | null, acc = 0;
      for (let j = 1; j < g.length; j++) {
        const a = g[j - 1], b = g[j], sl = Math.hypot(b[0] - a[0], b[1] - a[1]), seen = new Set<number>();
        for (let ci = Math.floor((Math.min(a[0], b[0]) - NEAR) / CELL); ci <= Math.floor((Math.max(a[0], b[0]) + NEAR) / CELL); ci++)
          for (let cj = Math.floor((Math.min(a[1], b[1]) - NEAR) / CELL); cj <= Math.floor((Math.max(a[1], b[1]) + NEAR) / CELL); cj++)
            for (const k of cells.get(`${ci},${cj}`) ?? []) {
              if (seen.has(k)) continue; seen.add(k);
              const [u, v] = net.segs[k], U = net.xy[u], V = net.xy[v], m = segClosest(U, V, a, b);
              if (m.d > NEAR) continue;
              const pw: XY = [U[0] + (V[0] - U[0]) * m.s, U[1] + (V[1] - U[1]) * m.s], q: XY = [a[0] + (b[0] - a[0]) * m.t, a[1] + (b[1] - a[1]) * m.t];
              const du = Dw![u] + Math.hypot(pw[0] - U[0], pw[1] - U[1]), dv = Dw![v] + Math.hypot(pw[0] - V[0], pw[1] - V[1]), n = du <= dv ? u : v, w = Math.min(du, dv) + m.d;
              if (!Number.isFinite(w)) continue;
              const pos = (acc + sl * m.t) * sc, sn: ESnap = { e: 0, i: j, q, d: m.d, ta: pos, tb: E.L - pos };
              if (!bestA || w + sn.ta < bestA.v) bestA = { v: w + sn.ta, n, pw, s: sn };
              if (!bestB || w + sn.tb < bestB.v) bestB = { v: w + sn.tb, n, pw, s: sn };
            }
        acc += sl;
      }
      for (const [B, to] of [[bestA, 'a'], [bestB, 'b']] as const) {
        if (!B) continue;
        const back = walkBack(net!, Dw!, B.n).reverse();
        seeds.push({ n: to === 'a' ? E.a : E.b, d: ws!.d + B.v, pre: [c, ws!.q, ...back, B.pw, ...part(E, B.s, to)] });
      }
    });
  }
  const walkSeeds = seeds.length;
  // zaxira: eng yaqin asosiy yoʻlgacha toʻgʻri chiziq
  let conn: number | null = null;
  const s0 = esnap(G, c);
  if (s0) {
    const E = G.E[s0.e];
    if (!walkSeeds) conn = s0.d;
    const pen = walkSeeds ? 1.6 : 1;   // piyoda tarmogʻi boʻlsa, toʻgʻri chiziq faqat boshqa yoʻl yoʻq joyda
    seeds.push({ n: E.a, d: s0.d * pen + s0.ta, pre: [c, ...part(E, s0, 'a')] }, { n: E.b, d: s0.d * pen + s0.tb, pre: [c, ...part(E, s0, 'b')] });
  }
  const R = dijkstra(G, seeds);
  const dist = (p: XY) => Math.hypot(p[0] - c[0], p[1] - c[1]);
  const tg = (id: JoyTarget['id'], name: string, ll: [number, number]): JoyTarget => {
    const p = L(geo(d, ll[0], ll[1])), r = reach(G, R, p);
    return { id, name, p, straight: dist(p), road: r ? r.d : null, path: r ? r.path : null };
  };
  const targets: JoyTarget[] = [tg('markaz', tr('Shahar markazi, Amir Temur xiyoboni'), d.pts.markaz)];
  // eng yaqin metro bekati — yoʻl boʻyicha
  let mb: JoyTarget | null = null;
  for (const s of d.st) {
    const t = tg('metro', stName(s), [Number(s[1]), Number(s[2])]);
    if (t.straight > 30000) continue;
    if (!mb || (t.road ?? t.straight * 9) < (mb.road ?? mb.straight * 9)) mb = t;
  }
  if (mb) targets.push(mb);
  targets.push(tg('aeroport', tr('Aeroport, 2-terminal'), d.pts.aeroport));
  // atrofdagi xizmatlar: Lab piyoda tarmogʻi boʻyicha (manba nuqtalari — xizmat radiuslari hisobidan)
  const local: JoyLocal[] = [];
  for (const k of ['bekat', 'maktab', 'mtm', 'savdo', 'poliklinika']) {
    const S = svc.find(x => x.id === k); if (!S || !S.src.length) continue;
    let bs = Infinity, br = Infinity;
    // faqat atrofdagilar: loyihaning oʻz obyektlari (uchastka ichida) bu sahifada emas — ular «Ijtimoiy taʼminot» sahifasida
    const out = S.src.filter(p => !pointIn(p, site)); if (!out.length) continue;
    for (const p of out) {
      bs = Math.min(bs, dist(p));
      if (Dw && ws && net) { const x = distAt(net, Dw, p); if (Number.isFinite(x)) br = Math.min(br, ws.d + x); }
    }
    local.push({ id: k, name: S.name, straight: bs, road: Number.isFinite(br) ? br : null, limit: Dw ? WALK_LIM : null });
  }
  const g = doc.origin, place = inYangiToshkent(g[0], g[1]) ? 'yt' : inToshkentShahar(g[0], g[1]) ? 'ts' : 'tashqi';
  return { c, site, targets, conn, walk: !!Dw, local, place };
}

/* ---------- chizma ---------- */
/** yoʻllar ranglari (17.12, dataviz tekshiruvi — barcha juftlar PASS) */
export const ROUTE: Record<JoyTarget['id'], string> = { markaz: '#ec4647', metro: '#6a4ce2', aeroport: '#00916e' };
const WATER = '#8fb8d6', CITY = '#f0f0ec', YTF = '#e6e6e0';
const SCALES = [50000, 75000, 100000, 150000, 200000, 300000];
const km = (m: number, dd = 1) => num(m / 1000, dd);

/** chiziqni px fazosida yonga surish (yonma-yon yoʻllar) */
function offset(pts: XY[], o: number): XY[] {
  if (!o || pts.length < 2) return pts;
  const n = (a: XY, b: XY): XY => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  return pts.map((p, i) => {
    const n1 = i > 0 ? n(pts[i - 1], p) : n(p, pts[i + 1]), n2_ = i < pts.length - 1 ? n(p, pts[i + 1]) : n1;
    let mx = n1[0] + n2_[0], my = n1[1] + n2_[1]; const l = Math.hypot(mx, my) || 1; mx /= l; my /= l;
    const k = o / Math.max(0.5, mx * n1[0] + my * n1[1]);
    return [p[0] + mx * k, p[1] + my * k];
  });
}
/** px da soddalashtirish (juda yaqin nuqtalarni tashlash) */
function thin(pts: XY[], tol = 0.8): XY[] {
  const out: XY[] = [];
  for (const p of pts) if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) >= tol) out.push(p);
  if (pts.length && out[out.length - 1] !== pts[pts.length - 1]) out.push(pts[pts.length - 1]);
  return out;
}
const pathD = (pts: XY[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${n2(p[0])} ${n2(p[1])}`).join('');

export interface JoyIn { doc: Project; svc?: SheetSvc[]; net?: Net | null }

export function joyPage(H: JoyIn, d: JoyData, tr: (s: string) => string, uid = 'jy'): string | null {
  const K = joyCalc(H.doc, d, H.svc ?? [], H.net ?? null, tr); if (!K) return null;
  const fr = frame(H.doc.origin), Lc = (p: [number, number]) => fr.toLocal(p) as XY;
  const o: string[] = [];
  const X0 = 0, LW = 372, MX = 404, MY = 26, MW = PW - MX, MH = PH - MY;

  /* ---------- oʻng: shahar ichidagi oʻrni ---------- */
  // masshtab: uchastka, maqsadlar va yoʻllar sigʻsin
  const pts: XY[] = [K.c, ...K.targets.flatMap(t => [t.p, ...(t.path ?? [])])];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const pad = 1800; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  const N = SCALES.find(n => (x1 - x0) * 2800 / n <= MW - 30 && (y1 - y0) * 2800 / n <= MH - 30) ?? SCALES[SCALES.length - 1], S = 2800 / N;
  const vc: XY = [(x0 + x1) / 2, (y0 + y1) / 2];
  const P = (p: XY): XY => [MX + MW / 2 + (p[0] - vc[0]) * S, MY + MH / 2 - (p[1] - vc[1]) * S];
  const PL = (ll: [number, number]) => P(Lc(ll));
  const inWin = (q: XY, m = 0) => q[0] > MX + m && q[0] < MX + MW - m && q[1] > MY + m && q[1] < MY + MH - m;
  const clip = `${uid}-mc`;
  o.push(`<defs><clipPath id="${clip}"><rect x="${MX}" y="${MY}" width="${MW}" height="${MH}"/></clipPath>`
    + `<pattern id="${uid}-air" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${G3}" stroke-width=".6"/></pattern></defs>`);
  const m: string[] = [];
  m.push(`<rect x="${MX}" y="${MY}" width="${MW}" height="${MH}" fill="#fff"/>`);
  const ringD = (r: XY[]) => pathD(r.map(P)) + 'Z';
  m.push(`<path d="${TS_RINGS.map(r => ringD(r.map(Lc))).join('')}" fill="${CITY}" fill-rule="evenodd"/>`);
  m.push(`<path d="${ringD(YT_RING.map(Lc))}" fill="${YTF}"/>`);
  for (const a of d.air) m.push(`<path d="${pathD(line(d, a, Lc).map(P))}Z" fill="url(#${uid}-air)" stroke="${G3}" stroke-width=".6"/>`);
  for (const w of d.water) m.push(`<path d="${pathD(thin(line(d, w, Lc, 1).map(P)))}" fill="none" stroke="${WATER}" stroke-width="${w[0] === 0 ? 1.3 : 0.8}" stroke-linejoin="round"/>`);
  // yoʻllar: avval kichiklari
  const G = graph(d, Lc, H.doc.origin.join(','));
  for (const cl of [2, 1, 0]) {
    const dd = G.E.filter(e => e.c === cl).map(e => pathD(thin(e.g.map(P)))).join('');
    m.push(`<path d="${dd}" fill="none" stroke="${cl === 2 ? '#d6d6d0' : cl === 1 ? '#a3a39d' : '#7d7e77'}" stroke-width="${cl === 2 ? 0.6 : cl === 1 ? 0.9 : 1.3}" stroke-linejoin="round" stroke-linecap="round"/>`);
  }
  m.push(`<path d="${TS_RINGS.map(r => ringD(r.map(Lc))).join('')}" fill="none" stroke="${G4}" stroke-width=".8" stroke-dasharray="6 2 1.5 2"/>`);
  m.push(`<path d="${ringD(YT_RING.map(Lc))}" fill="none" stroke="${G4}" stroke-width=".8" stroke-dasharray="4 2.5"/>`);
  const railD = d.rail.map(r => pathD(thin(line(d, r, Lc).map(P)))).join('');
  m.push(`<path d="${railD}" fill="none" stroke="#5f605a" stroke-width=".7"/><path d="${railD}" fill="none" stroke="#5f605a" stroke-width="3.4" stroke-dasharray=".7 7"/>`);
  const metroL = d.metro.map(r => thin(line(d, r, Lc).map(P)));
  m.push(`<path d="${metroL.map(pathD).join('')}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`);
  for (const s of d.st) { const q = P(Lc(geo(d, Number(s[1]), Number(s[2])))); if (inWin(q, -5)) m.push(`<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="2.1" fill="#fff" stroke="${INK}" stroke-width=".9"/>`); }
  // toʻgʻri chiziqlar
  const C = P(K.c);
  for (const t of K.targets) { const q = P(t.p); m.push(`<line x1="${n2(C[0])}" y1="${n2(C[1])}" x2="${n2(q[0])}" y2="${n2(q[1])}" stroke="${G3}" stroke-width=".6" stroke-dasharray="3 2.5"/>`); }
  // eng qisqa yoʻllar: oq hoshiya, keyin rangli — yonma-yon (±2,6 px)
  const lanes = K.targets.map((t, i) => (t.path ? offset(thin(t.path.map(P), 1.2), (i - 1) * 2.6) : null));
  for (const ln of lanes) if (ln) m.push(`<path d="${pathD(ln)}" fill="none" stroke="#fff" stroke-width="4.6" stroke-linejoin="round" stroke-linecap="round"/>`);
  K.targets.forEach((t, i) => { const ln = lanes[i]; if (ln) m.push(`<path d="${pathD(ln)}" fill="none" stroke="${ROUTE[t.id]}" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/>`); });
  // shahar markazi belgisi va uchastka
  const mk = P(K.targets[0].p);
  m.push(`<circle cx="${n2(mk[0])}" cy="${n2(mk[1])}" r="4.2" fill="#fff" stroke="${INK}" stroke-width="1"/><circle cx="${n2(mk[0])}" cy="${n2(mk[1])}" r="1.5" fill="${INK}"/>`);
  const sp = K.site.map(r => r.map(P));
  let sx0 = Infinity, sx1 = -Infinity, sy0 = Infinity, sy1 = -Infinity; for (const p of sp[0]) { sx0 = Math.min(sx0, p[0]); sx1 = Math.max(sx1, p[0]); sy0 = Math.min(sy0, p[1]); sy1 = Math.max(sy1, p[1]); }
  if (Math.max(sx1 - sx0, sy1 - sy0) >= 7) m.push(`<path d="${sp.map(r => pathD(r) + 'Z').join('')}" fill="${ACC}" stroke="${INK}" stroke-width=".7" fill-rule="evenodd"/>`);
  else m.push(`<rect x="${n2(C[0] - 4)}" y="${n2(C[1] - 4)}" width="8" height="8" fill="${ACC}" stroke="${INK}" stroke-width=".7"/>`);
  // shahar nomlari
  const nm = (ll: [number, number], s: string) => { const q = PL(ll); if (inWin(q, 30)) m.push(tx(q[0], q[1], s, { fs: 12, c: MUT, a: 'middle', halo: true })); };
  nm([69.262, 41.336], tr('Toshkent'));
  nm([69.36, 41.205], tr('Yangi Toshkent'));
  o.push(`<g clip-path="url(#${clip})">${m.join('')}</g>`);
  o.push(`<rect x="${MX}" y="${MY}" width="${MW}" height="${MH}" fill="none" stroke="${G3}" stroke-width=".6"/>`);
  o.push(tx(MX, 12, tf(tr('Shahar ichidagi oʻrni, M 1:${n}'), { n: num(N) }), { fs: 11, w: 600 }));

  // shartli belgilar — boʻsh burchakda
  const LG: [string, string][] = [];
  const sw = (kind: string, a: string) => LG.push([kind, a]);
  sw('site', tr('Uchastka')); sw('centre', tr('Shahar markazi')); sw('yt', tr('Yangi Toshkent')); sw('ts', tr('Toshkent shahri'));
  sw('m0', tr('Magistral yoʻl')); sw('m2', tr('Asosiy koʻcha')); sw('rail', tr('Temir yoʻl')); sw('metro', tr('Metro va bekat')); sw('water', tr('Daryo va kanal'));
  for (const t of K.targets) if (t.path) sw('r:' + t.id, t.id === 'markaz' ? tr('Markazgacha eng qisqa yoʻl') : t.id === 'metro' ? tr('Metrogacha eng qisqa yoʻl') : tr('Aeroportgacha eng qisqa yoʻl'));
  sw('str', tr('Toʻgʻri chiziq')); if (d.air.length) sw('air', tr('Aeroport'));
  const lw = Math.max(...LG.map(([, s]) => tw(s, 9.5))) * 0.92 + 44, lh = LG.length * 15 + 14;
  const routeBoxes: Box[] = lanes.flatMap(ln => (ln ? lineBoxes(ln, 3) : []));
  const corners: [number, number][] = [[MX + MW - lw - 10, MY + 10], [MX + 10, MY + 10], [MX + MW - lw - 10, MY + MH - lh - 44], [MX + 10, MY + MH - lh - 44]];
  const lgBox = corners.map(([x, y]) => ({ x0: x, y0: y, x1: x + lw, y1: y + lh })).map(b => ({ b, n: routeBoxes.filter(r => hit(r, b)).length + (hit(b, { x0: C[0] - 8, y0: C[1] - 8, x1: C[0] + 8, y1: C[1] + 8 }) ? 50 : 0) })).sort((a, b) => a.n - b.n)[0].b;
  {
    let y = lgBox.y0 + 14; const x = lgBox.x0 + 10, g: string[] = [`<rect x="${n2(lgBox.x0)}" y="${n2(lgBox.y0)}" width="${n2(lw)}" height="${n2(lh)}" fill="#fff" fill-opacity=".94" stroke="${RULE}" stroke-width=".6"/>`];
    for (const [k, s] of LG) {
      const cy = y - 3.5;
      if (k === 'site') g.push(`<rect x="${x + 4}" y="${n2(cy - 4)}" width="9" height="8" fill="${ACC}" stroke="${INK}" stroke-width=".6"/>`);
      else if (k === 'centre') g.push(`<circle cx="${x + 8.5}" cy="${n2(cy)}" r="4" fill="#fff" stroke="${INK}" stroke-width=".9"/><circle cx="${x + 8.5}" cy="${n2(cy)}" r="1.4" fill="${INK}"/>`);
      else if (k === 'yt') g.push(`<rect x="${x + 2}" y="${n2(cy - 4)}" width="14" height="8" fill="${YTF}" stroke="${G4}" stroke-width=".7" stroke-dasharray="4 2.5"/>`);
      else if (k === 'ts') g.push(`<rect x="${x + 2}" y="${n2(cy - 4)}" width="14" height="8" fill="${CITY}" stroke="${G4}" stroke-width=".7" stroke-dasharray="6 2 1.5 2"/>`);
      else if (k === 'm0') g.push(`<line x1="${x}" y1="${n2(cy)}" x2="${x + 17}" y2="${n2(cy)}" stroke="#7d7e77" stroke-width="1.3"/>`);
      else if (k === 'm2') g.push(`<line x1="${x}" y1="${n2(cy)}" x2="${x + 17}" y2="${n2(cy)}" stroke="#bdbdb6" stroke-width=".8"/>`);
      else if (k === 'rail') g.push(`<line x1="${x}" y1="${n2(cy)}" x2="${x + 17}" y2="${n2(cy)}" stroke="#5f605a" stroke-width=".7"/><line x1="${x}" y1="${n2(cy)}" x2="${x + 17}" y2="${n2(cy)}" stroke="#5f605a" stroke-width="3.4" stroke-dasharray=".7 5"/>`);
      else if (k === 'metro') g.push(`<line x1="${x}" y1="${n2(cy)}" x2="${x + 17}" y2="${n2(cy)}" stroke="${INK}" stroke-width="1.8"/><circle cx="${x + 8.5}" cy="${n2(cy)}" r="2.1" fill="#fff" stroke="${INK}" stroke-width=".9"/>`);
      else if (k === 'water') g.push(`<line x1="${x}" y1="${n2(cy)}" x2="${x + 17}" y2="${n2(cy)}" stroke="${WATER}" stroke-width="1.2"/>`);
      else if (k.startsWith('r:')) g.push(`<line x1="${x}" y1="${n2(cy)}" x2="${x + 17}" y2="${n2(cy)}" stroke="#fff" stroke-width="4.4"/><line x1="${x}" y1="${n2(cy)}" x2="${x + 17}" y2="${n2(cy)}" stroke="${ROUTE[k.slice(2) as JoyTarget['id']]}" stroke-width="2.1"/>`);
      else if (k === 'str') g.push(`<line x1="${x}" y1="${n2(cy)}" x2="${x + 17}" y2="${n2(cy)}" stroke="${G3}" stroke-width=".7" stroke-dasharray="3 2.5"/>`);
      else if (k === 'air') g.push(`<rect x="${x + 2}" y="${n2(cy - 4)}" width="14" height="8" fill="url(#${uid}-air)" stroke="${G3}" stroke-width=".6"/>`);
      g.push(tx(x + 25, y, s, { fs: 9.5 })); y += 15;
    }
    o.push(g.join(''));
  }
  // masshtab chizgʻichi va shimol — pastda (shartli belgilar boʻlmagan tomonda)
  {
    const st = niceStep(MW * 0.22 / S / 1000, 2) * 1000, bw = st * S * 2, left = lgBox.x0 > MX + MW / 2 || lgBox.y0 < MY + MH / 2;
    const bx = left ? MX + 14 : MX + MW - bw - 50, by = MY + MH - 18;
    o.push(`<rect x="${n2(bx - 6)}" y="${n2(by - 16)}" width="${n2(bw + 54)}" height="26" fill="#fff" fill-opacity=".9"/>`,
      `<rect x="${n2(bx)}" y="${n2(by)}" width="${n2(bw / 2)}" height="3" fill="${INK}"/><rect x="${n2(bx + bw / 2)}" y="${n2(by)}" width="${n2(bw / 2)}" height="3" fill="#fff" stroke="${INK}" stroke-width=".6"/>`,
      tx(bx, by - 4, '0', { fs: 8.5, c: MUT }), tx(bx + bw / 2, by - 4, km(st, st % 1000 ? 1 : 0), { fs: 8.5, c: MUT, a: 'middle' }), tx(bx + bw, by - 4, tf(tr('${d} km'), { d: km(st * 2, (st * 2) % 1000 ? 1 : 0) }), { fs: 8.5, c: MUT, a: 'middle' }),
      `<path d="M${n2(bx + bw + 34)} ${n2(by + 3)}L${n2(bx + bw + 38)} ${n2(by - 11)}L${n2(bx + bw + 42)} ${n2(by + 3)}L${n2(bx + bw + 38)} ${n2(by)}Z" fill="${INK}"/>`,
      tx(bx + bw + 38, by - 13, tr('Sh'), { fs: 8, w: 600, a: 'middle' }));
  }
  // yorliqlar: maqsadlar va uchastka — yoʻllar, belgilar va bir-birining ustiga tushmasin
  {
    const busy: Box[] = [...routeBoxes, ...metroL.flatMap(l => lineBoxes(l, 2))];
    // legenda va masshtab ustiga yozuv tushmasin (oʻtkazib boʻlmaydigan toʻsiq)
    const placed: Box[] = [{ x0: lgBox.x0 - 8, y0: lgBox.y0 - 8, x1: lgBox.x1 + 8, y1: lgBox.y1 + 8 }, { x0: MX, y0: MY + MH - 40, x1: MX + MW, y1: MY + MH }];
    const put = (q: XY, l1: string, l2: string, col: string | null) => {
      const w = Math.max(tw(l1, 10, 500), (col ? 16 : 0) + tw(l2, 9)) + 4, h = l2 ? 26 : 13;
      let best: { b: Box; s: number; ax: XY } | null = null;
      for (const r of [14, 24, 38, 56, 80]) for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8, ux = Math.cos(a), uy = Math.sin(a);
        const bx = q[0] + ux * r - (ux < -0.3 ? w : ux > 0.3 ? 0 : w / 2), by = q[1] + uy * r - (uy < -0.3 ? h : uy > 0.3 ? 0 : h / 2);
        const b = { x0: bx, y0: by, x1: bx + w, y1: by + h };
        let s = r * 0.08 + (b.x0 < MX + 4 || b.x1 > MX + MW - 4 || b.y0 < MY + 4 || b.y1 > MY + MH - 4 ? 1000 : 0);
        for (const z of busy) if (hit(z, b)) s += 6;
        for (const z of placed) if (hit(z, b, 3)) s += 200;
        if (!best || s < best.s) best = { b, s, ax: [Math.max(b.x0, Math.min(q[0], b.x1)), Math.max(b.y0, Math.min(q[1], b.y1))] };
      }
      const b = best!.b; placed.push(b);
      const g: string[] = [];
      if (Math.hypot(best!.ax[0] - q[0], best!.ax[1] - q[1]) > 6) g.push(`<line x1="${n2(q[0])}" y1="${n2(q[1])}" x2="${n2(best!.ax[0])}" y2="${n2(best!.ax[1])}" stroke="${INK}" stroke-width=".5"/>`);
      g.push(tx(b.x0 + 2, b.y0 + 10, l1, { fs: 10, w: 500, halo: true }));
      if (l2) {
        if (col) g.push(`<line x1="${n2(b.x0 + 2)}" y1="${n2(b.y0 + 19.5)}" x2="${n2(b.x0 + 14)}" y2="${n2(b.y0 + 19.5)}" stroke="#fff" stroke-width="4.4"/><line x1="${n2(b.x0 + 2)}" y1="${n2(b.y0 + 19.5)}" x2="${n2(b.x0 + 14)}" y2="${n2(b.y0 + 19.5)}" stroke="${col}" stroke-width="2.1"/>`);
        g.push(tx(b.x0 + (col ? 18 : 2), b.y0 + 23, l2, { fs: 9, c: MUT, halo: true }));
      }
      o.push(g.join(''));
    };
    put(C, tr('Uchastka'), '', null);
    for (const t of K.targets) {
      const q = P(t.p); if (!inWin(q, 2)) continue;
      const l1 = t.id === 'metro' ? tf(tr('Metro «${s}»'), { s: t.name }) : t.id === 'markaz' ? tr('Amir Temur xiyoboni') : tr('Toshkent xalqaro aeroporti');
      put(q, l1, t.road != null ? tf(tr('yoʻlda ${a} km'), { a: km(t.road) }) : '', t.road != null ? ROUTE[t.id] : null);
    }
  }

  /* ---------- chap: xulosa, masofalar, izohlar ---------- */
  const T = (id: JoyTarget['id']) => K.targets.find(t => t.id === id);
  const lead: string[] = [K.place === 'yt' ? tr('Uchastka Yangi Toshkent hududida.') : K.place === 'ts' ? tr('Uchastka Toshkent shahri ichida.') : tr('Uchastka Toshkent shahri chegarasidan tashqarida.')];
  const tm = T('markaz'), tme = T('metro'), ta = T('aeroport');
  if (tm?.road != null) lead.push(tf(tr('Shahar markazigacha yoʻlda ${a} km, toʻgʻri chiziqda ${b} km.'), { a: km(tm.road), b: km(tm.straight) }));
  if (tme?.road != null) lead.push(tf(tr('Eng yaqin metro bekati «${s}» yoʻlda ${a} km.'), { s: tme.name, a: km(tme.road) }));
  if (ta?.road != null) lead.push(tf(tr('Aeroportgacha yoʻlda ${a} km.'), { a: km(ta.road) }));
  const bk = K.local.find(x => x.id === 'bekat');
  if (bk) lead.push(bk.road != null && bk.road > bk.straight * 2 ? tf(tr('Eng yaqin bekat ${a} km narida, lekin yoʻlda ${b} km.'), { a: km(bk.straight), b: km(bk.road) }) : tf(tr('Eng yaqin jamoat transporti bekati ${a} km narida.'), { a: km(bk.road ?? bk.straight) }));
  const LP = para(X0, 0, LW, lead.join(' '), { fs: 13, lh: 19 });
  o.push(LP.svg);
  let y = LP.h + 22;
  // masofalar jadvali (rang belgisi bilan)
  {
    const c1 = X0 + LW - 64, c2 = X0 + LW, fs = 10, rh = fs * 1.55 + 2;
    const g: string[] = [tx(X0, y + 11, tr('Masofa, km'), { fs: 11, w: 600 }),
      tx(c1 - 6, y + 11, tr('toʻgʻri'), { fs, c: MUT, a: 'end' }), `<text x="${n2(c1 - 5)}" y="${n2(y + 7)}" font-size="7" fill="${MUT}">1</text>`,
      tx(c2 - 6, y + 11, tr('yoʻlda'), { fs, c: MUT, a: 'end' }), `<text x="${n2(c2 - 5)}" y="${n2(y + 7)}" font-size="7" fill="${MUT}">2</text>`];
    let yy = y + 17;
    g.push(`<line x1="${X0}" y1="${n2(yy)}" x2="${X0 + LW}" y2="${n2(yy)}" stroke="${INK}" stroke-width=".8"/>`);
    const row = (name: string, a: string, b: string, col: string | null, sub = false) => {
      const base = yy + rh - 5.5;
      if (col) g.push(`<line x1="${X0}" y1="${n2(base - 3.5)}" x2="${X0 + 14}" y2="${n2(base - 3.5)}" stroke="${col}" stroke-width="2.4"/>`);
      g.push(tx(X0 + (col ? 20 : sub ? 0 : 0), base, name, { fs: sub ? 9 : fs, c: sub ? MUT : INK }));
      if (a) g.push(tx(c1 - 6, base, a, { fs, c: MUT, a: 'end' }));
      if (b) g.push(tx(c2 - 6, base, b, { fs, w: 600, a: 'end' }));
      yy += rh; g.push(`<line x1="${X0}" y1="${n2(yy)}" x2="${X0 + LW}" y2="${n2(yy)}" stroke="${RULE}" stroke-width=".7"/>`);
    };
    for (const t of K.targets) row(t.id === 'metro' ? tf(tr('Metro, «${s}» bekati'), { s: t.name }) : t.name, km(t.straight), t.road != null ? km(t.road) : '—', t.road != null ? ROUTE[t.id] : null);
    if (K.local.length) {
      row(K.walk ? tr('Atrofda, piyoda yoʻli boʻyicha³') : tr('Atrofda³'), '', '', null, true);
      for (const x of K.local) row(tr(x.name), km(x.straight), x.road != null ? km(x.road) : '—', null);
    }
    o.push(g.join(''));
    y = yy + 12;
  }
  const notes: [number, string][] = [[1, tr('Uchastka markazidan.')]];
  notes.push([2, (K.conn != null ? tf(tr('Eng qisqa yoʻl asosiy koʻchalar boʻyicha (magistral, asosiy va tuman koʻchalari); uchastkadan eng yaqin asosiy yoʻlgacha ${a} m toʻgʻri qoʻshilgan.'), { a: num(K.conn) })
    : tr('Eng qisqa yoʻl: uchastka yonida Lab piyoda tarmogʻi, keyin asosiy koʻchalar (magistral, asosiy va tuman koʻchalari).')) + ' ' + tr('Bir tomonlama harakat hisobga olinmagan.') + ' ' + tf(tr('OpenStreetMap, ${d}.'), { d: d.at.split('-').reverse().join('.') })]);
  if (K.local.length) notes.push([3, K.walk ? tr('Xizmat obyektlari va piyoda tarmogʻi — Labning xizmat radiuslari hisobidan (OpenStreetMap); eng yaqini yoʻl boʻyicha.') : tr('Xizmat obyektlari — Labning xizmat radiuslari hisobidan (OpenStreetMap); piyoda tarmogʻi yuklanmagan, faqat toʻgʻri masofa.')]);
  const FN = fnotes(X0, y, LW, notes);
  o.push(FN.svg);
  y += FN.h + 16;

  /* ---------- chap pastda: atrof (uchastka yaqinida) ---------- */
  const hL = PH - y - 40;
  if (hL >= 140) {
    const AN = [15000, 25000, 35000].find(n => Math.min(LW, hL) * n / 2800 >= 2200) ?? 35000, AS = 2800 / AN;
    const ay0 = y + 18, A = (p: XY): XY => [X0 + LW / 2 + (p[0] - K.c[0]) * AS, ay0 + hL / 2 - (p[1] - K.c[1]) * AS];
    const ac = `${uid}-ac`, g: string[] = [];
    o.push(tx(X0, y + 10, tf(tr('Atrof, M 1:${n}'), { n: num(AN) }), { fs: 11, w: 600 }));
    o.push(`<defs><clipPath id="${ac}"><rect x="${X0}" y="${n2(ay0)}" width="${LW}" height="${n2(hL)}"/></clipPath></defs>`);
    g.push(`<rect x="${X0}" y="${n2(ay0)}" width="${LW}" height="${n2(hL)}" fill="#fff"/>`);
    g.push(`<path d="${TS_RINGS.map(r => pathD(r.map(Lc).map(A)) + 'Z').join('')}" fill="${CITY}" fill-rule="evenodd"/><path d="${pathD(YT_RING.map(Lc).map(A))}Z" fill="${YTF}"/>`);
    for (const w of d.water) g.push(`<path d="${pathD(thin(line(d, w, Lc, 1).map(A)))}" fill="none" stroke="${WATER}" stroke-width="${w[0] === 0 ? 1.3 : 0.9}"/>`);
    // Lab piyoda tarmogʻi (boʻlsa) — mayda koʻchalar
    if (H.net) g.push(`<path d="${H.net.segs.map(([a, b]) => { const p = A(H.net!.xy[a]), q = A(H.net!.xy[b]); return `M${n2(p[0])} ${n2(p[1])}L${n2(q[0])} ${n2(q[1])}`; }).join('')}" fill="none" stroke="#d9d9d3" stroke-width=".5"/>`);
    for (const cl of [2, 1, 0]) g.push(`<path d="${G.E.filter(e => e.c === cl).map(e => pathD(thin(e.g.map(A)))).join('')}" fill="none" stroke="${cl === 2 ? '#b9b9b2' : cl === 1 ? '#8f8f89' : '#6f706a'}" stroke-width="${cl === 2 ? 0.8 : cl === 1 ? 1.2 : 1.7}" stroke-linejoin="round"/>`);
    g.push(`<path d="${d.rail.map(r => pathD(thin(line(d, r, Lc).map(A)))).join('')}" fill="none" stroke="#5f605a" stroke-width=".7"/>`);
    g.push(`<path d="${d.metro.map(r => pathD(thin(line(d, r, Lc).map(A)))).join('')}" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
    // 500 va 1000 m radiuslar
    for (const r of [500, 1000]) { const R = r * AS, cc = A(K.c); g.push(`<circle cx="${n2(cc[0])}" cy="${n2(cc[1])}" r="${n2(R)}" fill="none" stroke="${G3}" stroke-width=".6" stroke-dasharray="3 2.5"/>`, tx(cc[0] + R * 0.71 + 2, cc[1] - R * 0.71 - 2, tf(tr('${d} m'), { d: num(r) }), { fs: 8, c: MUT, halo: true })); }
    // yoʻllarning boshi
    K.targets.forEach((t, i) => { if (t.path) { const ln = offset(thin(t.path.map(A), 1), (i - 1) * 1.8); g.push(`<path d="${pathD(ln)}" fill="none" stroke="#fff" stroke-width="3.6"/><path d="${pathD(ln)}" fill="none" stroke="${ROUTE[t.id]}" stroke-width="1.6" stroke-linejoin="round"/>`); } });
    g.push(`<path d="${K.site.map(r => pathD(r.map(A)) + 'Z').join('')}" fill="${ACC}" stroke="${INK}" stroke-width=".7" fill-rule="evenodd"/>`);
    // xizmat obyektlari
    const SYM: Record<string, (q: XY) => string> = {
      maktab: q => `<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="3" fill="#fff" stroke="${INK}" stroke-width=".9"/>`,
      mtm: q => `<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="2.4" fill="${INK}"/>`,
      bekat: q => `<path d="M${n2(q[0])} ${n2(q[1] - 3.4)}L${n2(q[0] + 3)} ${n2(q[1] + 2.2)}L${n2(q[0] - 3)} ${n2(q[1] + 2.2)}Z" fill="${INK}"/>`,
      savdo: q => `<rect x="${n2(q[0] - 2.4)}" y="${n2(q[1] - 2.4)}" width="4.8" height="4.8" fill="${INK}"/>`,
      poliklinika: q => `<path d="M${n2(q[0] - 3.2)} ${n2(q[1])}H${n2(q[0] + 3.2)}M${n2(q[0])} ${n2(q[1] - 3.2)}V${n2(q[1] + 3.2)}" stroke="${INK}" stroke-width="1.6"/>`,
    };
    const shown = new Set<string>();
    for (const S of H.svc ?? []) { const f = SYM[S.id]; if (!f) continue; for (const p of S.src) { if (pointIn(p, K.site)) continue; const q = A(p); if (q[0] > X0 + 3 && q[0] < X0 + LW - 3 && q[1] > ay0 + 3 && q[1] < ay0 + hL - 3) { g.push(f(q)); shown.add(S.id); } } }
    o.push(`<g clip-path="url(#${ac})">${g.join('')}</g><rect x="${X0}" y="${n2(ay0)}" width="${LW}" height="${n2(hL)}" fill="none" stroke="${G3}" stroke-width=".6"/>`);
    // shartli belgilar qatori
    const items: [string, string][] = [];
    for (const [k, nm] of [['maktab', 'maktab'], ['mtm', 'bogʻcha'], ['bekat', 'bekat'], ['savdo', 'doʻkon'], ['poliklinika', 'poliklinika']] as const) if (shown.has(k)) items.push([k, tr(nm)]);
    let lx = X0; const ly = ay0 + hL + 14;
    for (const [k, nm] of items) { o.push(SYM[k]([lx + 4, ly - 3]), tx(lx + 11, ly, nm, { fs: 9, c: MUT })); lx += 18 + tw(nm, 9) * 0.92; }
    o.push(tx(lx + (items.length ? 6 : 0), ly, tr('rangli chiziq — yoʻlning boshi'), { fs: 9, c: MUT }));
  }
  return o.join('');
}
