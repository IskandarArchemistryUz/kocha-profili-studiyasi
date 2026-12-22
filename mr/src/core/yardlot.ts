/**
 * Hovlidagi ochiq (yer usti) avtoturargoh (22.12.2026, egasi: «Nimalarni tuzatish kerak parkovkada?»; 09.12: «qator uchlari berk boʻlmasin»).
 *
 * Eski yoʻl (layoutStalls + parkAccess) butun hovliga toʻr yoyib, binoga yaqin joylarni olib tashlardi: ilova qurgan 26 misol hovlining birortasida ham
 * yoʻl koʻchagacha yetmagan, 24 tasida yoʻlaklar uchi berk edi. Endi hovliga butun turargohlar qoʻyiladi:
 *  1) andoza: bir yoki bir nechta parallel yoʻlak, orasida qoʻsh qator, chetlarida (joy boʻlsa) yana qator; ikki uchini 6 m ulovchi bogʻlaydi —
 *     mashina aylanib chiqadi (halqa). Halqa sigʻmasa — bitta yoʻlak: ikki uchi ham yoʻlga ulanadi yoki oxirida aylanib olish joyi;
 *  2) joylar 30-jadval masofasidan yaqin emas: sigʻim ustuni (≤ 10 / 50 / 100 / 300 / >300) JAMI joylar boʻyicha, koʻproq joy bersagina kattasi;
 *  3) har turargoh koʻchaga haqiqiy yoʻl bilan ulanadi (yardroad), keyingisi oldingi yoʻldan ham ulana oladi;
 *  4) tanlov: avval joylar soni, keyin asfalt maydoni, yoʻl uzunligi va turargohlar soni.
 *
 * NORMA: 30-jadval (ShNQ 2.07.01-23, 418-band) — masofani chaqiruvchi beradi; boshi berk yoʻlak oxirida aylanib olish joyi (SHNQ 2.05.07-24,
 *  2-ilova, 2-rasm). ANDOZA: yoʻlak binodan ≥ 3 m, burilish tashqi radiusi 6,7 m (openlot.roundCorners), joy narxi 150 m² asfaltga teng.
 */
import type { XY } from './geo';
import type { ParkModule } from './parking';
import { COL_MAX } from './mlpark';
import { cen, dist, hitT, inRing, inside, ringD } from './parkgeo';
import { modOf, roundCorners, type Mod } from './openlot';
import { EXIT_MIN, ROAD_W, roadBand, YardRoads, type Field, type Side, type Src } from './yardroad';

export interface YardObs { ring: XY[]; /** joydan masofa, m: sigʻim ustuni boʻyicha */ buf: (col: number) => number; /** arka: ostidan yoʻl oʻtadi */ pass?: boolean }
export interface YardAsk { /** daha chegarasi — koʻcha shu yerda */ block: XY[]; /** joylar shu kontur ichida */ A: XY[]; obs: YardObs[]; mod: ParkModule; want: number; /** daha qirrasi koʻchaga qaraydimi (yoʻq — hammasi) */ street?: boolean[] }
export interface YardLot { n: number; /** 30-jadval ustuni */ col: number; stalls: XY[][]; /** yoʻlaklar, ulovchilar, kirish yoʻllari, qayrilmalar */ ways: XY[][]; /** ways dagi kirish yoʻllari (turargohdan tashqarida) */ drive: number[]; islands: XY[][]; trees: XY[]; /** aylanib olish joylari (ways ichida ham bor) */ turns: XY[][]; sweeps: XY[][]; /** koʻchaga chiqish nuqtalari */ exits: XY[]; /** kirish yoʻllari jami uzunligi, m */ len: number }

const RING = 6, WALL = 3, GAP = 2, STUB = 6, EPS = 1e-3;
/** tanlov narxi, m² asfaltda: joy, kirish yoʻli metri, boshi berk yoʻlakdagi joy, har turargoh, har yangi koʻcha chiqishi (m) */
const V_STALL = 150, V_ROAD = 8, V_DEAD = 20, V_LOT = 400, V_EXIT = 50;
const LOTS_MAX = 6, BEAM = 3, EXITS_MAX = 3, RUN_MIN = 3, /** yoʻlak davomidagi toʻgʻri yoʻl, koʻpi bilan, m */ RAY_MAX = 150;
type Iv = [number, number];

/** p–q qirradan r masofagacha boʻlgan soha [v1, v2] tasmada egallaydigan u oraligʻi */
function capU(p: XY, q: XY, r: number, v1: number, v2: number): Iv | null {
  if (Math.min(p[1], q[1]) - r >= v2 - EPS || Math.max(p[1], q[1]) + r <= v1 + EPS) return null;
  let a = Infinity, b = -Infinity; const add = (x: number) => { if (x < a) a = x; if (x > b) b = x; };
  if (r > 0) for (const c of [p, q]) { const dv = Math.max(0, v1 - c[1], c[1] - v2); if (dv < r) { const s = Math.sqrt(r * r - dv * dv); add(c[0] - s); add(c[0] + s); } }
  const l = dist(p, q) || 1, nx = -(q[1] - p[1]) / l * r, ny = (q[0] - p[0]) / l * r;
  for (const s of r > 0 ? [1, -1] : [1]) {
    const ax = p[0] + nx * s, ay = p[1] + ny * s, bx = q[0] + nx * s, dy = q[1] - p[1]; let t0 = 0, t1 = 1;
    if (Math.abs(dy) < 1e-9) { if (ay <= v1 || ay >= v2) continue; } else { const ta = (v1 - ay) / dy, tb = (v2 - ay) / dy; t0 = Math.max(0, Math.min(ta, tb)); t1 = Math.min(1, Math.max(ta, tb)); if (t0 >= t1) continue; }
    add(ax + (bx - ax) * t0); add(ax + (bx - ax) * t1);
  }
  return a < b ? [a, b] : null;
}
/** [lo, hi] dan band oraliqlar chiqarilgandagi boʻsh qismlar */
function gaps(lo: number, hi: number, bl: Iv[]): Iv[] {
  const out: Iv[] = []; let x = lo; for (const [a, b] of bl.sort((p, q) => p[0] - q[0])) { if (a > x + EPS) out.push([x, Math.min(a, hi)]); if (b > x) x = b; if (x >= hi) return out; }
  if (hi > x + EPS) out.push([x, hi]); return out;
}
const meet = (P: Iv[], Q: Iv[]): Iv[] => { const out: Iv[] = []; for (const [a, b] of P) for (const [c, d] of Q) { const x = Math.max(a, c), y = Math.min(b, d); if (y > x + EPS) out.push([x, y]); } return out; };
const holds = (P: Iv[], a: number, b: number) => P.some(x => x[0] <= a + EPS && x[1] >= b - EPS);

/** Andoza: m ta yoʻlak; qatorlar yoʻlakning ostida (−1) yoki ustida (+1) */
interface Tpl { m: number; h: number; aisles: number[]; rows: { v: number; aisle: number; side: 1 | -1; outer: boolean }[] }
function tpl(M: Mod, m: number, bot: boolean, top: boolean): Tpl {
  const aisles: number[] = [], rows: Tpl['rows'] = []; let v = 0;
  if (bot) { rows.push({ v, aisle: 0, side: -1, outer: true }); v += M.d; }
  for (let i = 0; i < m; i++) { aisles.push(v); v += M.A; if (i < m - 1) { rows.push({ v, aisle: i, side: 1, outer: false }, { v: v + M.d, aisle: i + 1, side: -1, outer: false }); v += 2 * M.d; } }
  if (top) { rows.push({ v, aisle: m - 1, side: 1, outer: true }); v += M.d; }
  return { m, h: v, aisles, rows };
}
/** Joy shakli lokal (u, v) da: us — katak boshi, ve — yoʻlak cheti, side — qaysi tomonda, s — harakat yoʻnalishi */
function stallAt(M: Mod, us: number, ve: number, side: number, s: number): XY[] {
  if (M.par || M.deg === 90) return [[us, ve], [us + M.p, ve], [us + M.p, ve + side * M.d], [us, ve + side * M.d]];
  const e: XY = [Math.cos(M.a), side * Math.sin(M.a)], f: XY = [Math.sin(M.a), -side * Math.cos(M.a)], c: XY = [f[0] * M.W, f[1] * M.W], P: XY[] = [[0, 0], c, [c[0] + e[0] * M.L, c[1] + e[1] * M.L], [e[0] * M.L, e[1] * M.L]];
  const dv = Math.min(...P.map(q => side * q[1])); return P.map(q => [s > 0 ? us + q[0] : us + M.p - q[0], ve + q[1] - side * dv]);
}

/** tasma kaliti (1 sm aniqlikda) */
const slot = (v: number, h: number, col: number): number => (Math.round(v * 100) + 1e6) * 1e6 + Math.round(h * 100) * 8 + col + 1;
interface Taken { rect: XY[]; r: number }
interface Lane { a: number; b: number; exA: boolean; exB: boolean }
/** Yoʻnalish: U — yoʻlak boʻylab, V — unga tik; boʻsh oraliqlar aniq geometriya bilan (toʻr emas) */
class Dir {
  U: XY; V: XY; A: XY[]; O: { ring: XY[]; buf: (c: number) => number }[]; lo: { v: number; o: number }[] = []; hi: { v: number; o: number }[] = []; v0: number; v1: number; private u0: number; private u1: number; private memo = new Map<number, Iv[]>(); private cut = new WeakMap<object, Map<number, Iv[]>>(); private lanes = new Map<number, Lane[]>(); private B: XY[]; private H: XY[][];
  constructor(ang: number, A: XY[], obs: YardObs[], block: XY[], private street: boolean[]) {
    this.U = [Math.cos(ang), Math.sin(ang)]; this.V = [-this.U[1], this.U[0]]; this.A = A.map(p => this.loc(p)); this.O = obs.map(o => ({ ring: o.ring.map(p => this.loc(p)), buf: o.buf })); this.B = block.map(p => this.loc(p)); this.H = obs.filter(o => !o.pass).map(o => o.ring.map(p => this.loc(p)));
    const us = this.A.map(p => p[0]), vs = this.A.map(p => p[1]); this.u0 = Math.min(...us); this.u1 = Math.max(...us); this.v0 = Math.min(...vs); this.v1 = Math.max(...vs);
    // qator tekkizib qoʻyiladigan chiziqlar: kontur va binolarning yoʻlakka parallel qirralari
    const flat = (r: XY[], o: number) => r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (Math.abs(p[1] - q[1]) > 0.35 || dist(p, q) < 6) return; this.lo.push({ v: Math.max(p[1], q[1]) + 2 * EPS, o }); this.hi.push({ v: Math.min(p[1], q[1]) - 2 * EPS, o }); });
    flat(this.A, -1); this.O.forEach((o, i) => flat(o.ring, i));
  }
  loc(p: XY): XY { return [p[0] * this.U[0] + p[1] * this.U[1], p[0] * this.V[0] + p[1] * this.V[1]]; }
  glob(u: number, v: number): XY { return [u * this.U[0] + v * this.V[0], u * this.U[1] + v * this.V[1]]; }
  box(u0: number, v0: number, u1: number, v1: number): XY[] { return [this.glob(u0, v0), this.glob(u1, v0), this.glob(u1, v1), this.glob(u0, v1)]; }
  /** [v, v + h] tasmaning kontur ichidagi, binolardan uzoq qismi: col ≥ 0 — joylar (30-jadval), −1 — yoʻlak */
  free(v: number, h: number, col: number): Iv[] {
    const key = slot(v, h, col), m = this.memo.get(key); if (m) return m;
    const v2 = v + h, bl: Iv[] = [], n = this.A.length; for (let i = 0; i < n; i++) { const c = capU(this.A[i], this.A[(i + 1) % n], 0, v, v2); if (c) bl.push(c); }
    for (const o of this.O) { const r = col < 0 ? WALL : o.buf(col); if (!isFinite(r)) { this.memo.set(key, []); return []; } for (let i = 0; i < o.ring.length; i++) { const c = capU(o.ring[i], o.ring[(i + 1) % o.ring.length], r, v, v2); if (c) bl.push(c); } }
    const out = gaps(this.u0, this.u1, bl).filter(([a, b]) => { const p: XY = [(a + b) / 2, v + h / 2]; return inside(p, this.A) && !this.O.some(o => inside(p, o.ring)); });
    this.memo.set(key, out); return out;
  }
  /** v chiziq boʻylab 5,7 m eni li toʻsiqsiz oraliqlar; exA / exB — uchi koʻchaga chiqadi (burchakdan ≥ 20 m, qirraga 60–90°) */
  private lane(v: number): Lane[] {
    const key = Math.round(v * 20), m = this.lanes.get(key); if (m) return m; const X: { u: number; ok: boolean }[] = [], n = this.B.length, w = ROAD_W / 2 + 0.1;
    for (let i = 0; i < n; i++) { const a = this.B[i], b = this.B[(i + 1) % n]; if ((a[1] > v) === (b[1] > v)) continue; const t = (v - a[1]) / (b[1] - a[1]), u = a[0] + (b[0] - a[0]) * t, l = dist(a, b); X.push({ u, ok: this.street[i] !== false && Math.abs(b[0] - a[0]) / l <= 0.5 && t * l >= EXIT_MIN + 0.1 && (1 - t) * l >= EXIT_MIN + 0.1 }); }
    X.sort((a, b) => a.u - b.u); const bl: Iv[] = []; for (const r of this.H) for (let i = 0; i < r.length; i++) { const c = capU(r[i], r[(i + 1) % r.length], 0, v - w, v + w); if (c) bl.push(c); }
    const out: Lane[] = []; for (let i = 0; i + 1 < X.length; i += 2) for (const [a, b] of gaps(X[i].u, X[i + 1].u, bl)) if (!this.H.some(r => inside([(a + b) / 2, v], r))) out.push({ a, b, exA: a === X[i].u && X[i].ok, exB: b === X[i + 1].u && X[i + 1].ok });
    this.lanes.set(key, out); return out;
  }
  /** (u, v) dan s tomonga toʻgʻri koʻchagacha masofa (yoʻl boʻlmasa — ∞) */
  street2(u: number, v: number, s: number, T: { ring: XY[] }[]): number {
    const L = this.lane(v).find(x => u >= x.a - EPS && u <= x.b + EPS); if (!L || !(s < 0 ? L.exA : L.exB)) return Infinity; const w = ROAD_W / 2 + 0.2;
    for (const t of T) for (let i = 0; i < t.ring.length; i++) { const c = capU(t.ring[i], t.ring[(i + 1) % t.ring.length], 0, v - w, v + w); if (c && (s < 0 ? c[0] < u && c[1] > L.a : c[1] > u && c[0] < L.b)) return Infinity; }
    return s < 0 ? u - L.a : L.b - u;
  }
  /** oldingi turargoh va yoʻllar band qilgan joylarsiz (bir xil T uchun natija eslab qolinadi: andozalar bir xil tasmalarni koʻp soʻraydi) */
  open(v: number, h: number, col: number, T: { ring: XY[]; r: number }[]): Iv[] {
    const f = this.free(v, h, col); if (!T.length || !f.length) return f; let M = this.cut.get(T); if (!M) this.cut.set(T, M = new Map()); const key = slot(v, h, col), m = M.get(key); if (m) return m; const bl: Iv[] = [];
    for (const t of T) for (let i = 0; i < t.ring.length; i++) { const c = capU(t.ring[i], t.ring[(i + 1) % t.ring.length], t.r, v, v + h); if (c) bl.push(c); }
    const out = bl.length ? f.flatMap(([a, b]) => gaps(a, b, bl.filter(x => x[1] > a && x[0] < b))).filter(([a, b]) => !T.some(t => inside([(a + b) / 2, v + h / 2], t.ring))) : f;
    M.set(key, out); return out;
  }
}

/** Nomzod: yoʻnalish, andoza, oʻrni va kataklar oraligʻi [i, j) */
interface Cand { d: Dir; T: Tpl; v0: number; g: number; i: number; j: number; on: Uint8Array[]; n: number; val: number }
interface Port { p: XY; /** p dan STUB m tashqarida */ q: XY; /** tashqariga */ u: XY; /** −1 / 1 — uchi, 0 — yonidan */ end: number }
interface Link { pts: XY[]; port: Port; cost: number; exit: boolean }
interface Lot { rect: XY[]; stalls: XY[][]; ways: XY[][]; islands: XY[][]; turns: XY[][]; /** boshqa yoʻl tutashishi mumkin boʻlgan chetlar */ sides: [XY, XY][]; dead: number; paved: number }

const mainDirs = (A: XY[], obs: YardObs[]): number[] => {
  const S: { a: number; w: number; l: number }[] = [];
  for (const r of [A, ...obs.map(o => o.ring)]) r.forEach((p, i) => {
    const q = r[(i + 1) % r.length], l = dist(p, q); if (l < 4) return; const a = ((Math.atan2(q[1] - p[1], q[0] - p[0]) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
    const s = S.find(x => { const d = Math.abs(x.a - a); return Math.min(d, Math.PI / 2 - d) < 0.03; }); if (s) { s.w += l; if (l > s.l) { s.l = l; s.a = a; } } else S.push({ a, w: l, l });
  });
  const W = S.reduce((t, x) => t + x.w, 0); return S.sort((x, y) => y.w - x.w).filter((x, i) => !i || x.w > 0.12 * W).slice(0, 3).flatMap(s => [s.a, s.a + Math.PI / 2]);
};

class Yard {
  private dirs: Dir[]; private tpls: Tpl[]; private roads: YardRoads; private M: Mod; private ext: number;
  constructor(private q: YardAsk) {
    this.M = modOf(q.mod); this.dirs = mainDirs(q.A, q.obs).map(a => new Dir(a, q.A, q.obs, q.block, q.street ?? [])); const M = this.M, two = M.deg === 90, B = [false, true];
    this.ext = two || M.par ? 0 : Math.max(0, M.W * Math.sin(M.a) + M.L * Math.cos(M.a) - M.p);
    this.tpls = [tpl(M, 1, true, true), tpl(M, 1, true, false), tpl(M, 1, false, true), ...[2, 3, 4].flatMap(m => B.flatMap(b => B.map(t => tpl(M, m, b, t))))];
    this.roads = roadsOf(q);
  }
  /** yoʻlakning joylardan tashqari uchi: halqada ulovchi, qiya modulda — kirish yoʻli kengroq boʻlgani uchun ozroq */
  private pad(T: Tpl): number { return T.m > 1 ? RING + this.ext : this.M.deg === 90 ? 0 : this.ext + 0.5; }
  /** yoʻl ulanadigan nuqtalar: p — yoʻlak cheti, q — undan STUB m tashqarida */
  private ports(c: Cand): Port[] {
    const { d, T, v0 } = c, p = this.M.p, e = this.pad(T), x0 = c.g + c.i * p - e, x1 = c.g + c.j * p + e, vb = v0 + T.aisles[0], vt = v0 + T.aisles[T.m - 1] + this.M.A, out: Port[] = [], add = (u: number, v: number, du: number, dv: number, end: number) => out.push({ p: d.glob(u, v), q: d.glob(u + du * STUB, v + dv * STUB), u: [du * d.U[0] + dv * d.V[0], du * d.U[1] + dv * d.V[1]], end });
    // tor oʻtish oʻqida ham — yoʻl toʻgʻri kelib tutashadi
    const ax = this.roads.gates.filter(g => g.tight).map(g => [d.loc(g.pre[0]), d.loc(g.pre[1])]), gu = ax.filter(([a, b]) => Math.abs(a[0] - b[0]) < 0.3 && a[0] > x0 + 3 && a[0] < x1 - 3).map(([a, b]) => (a[0] + b[0]) / 2), gv = T.m > 1 ? ax.filter(([a, b]) => Math.abs(a[1] - b[1]) < 0.3 && a[1] > vb + 3 && a[1] < vt - 3).map(([a, b]) => (a[1] + b[1]) / 2) : [];
    const vs = [...T.aisles.map(a => v0 + a + this.M.A / 2), ...gv]; if (T.m === 2) vs.push((vb + vt) / 2); for (const v of vs) { add(x0, v, -1, 0, -1); add(x1, v, 1, 0, 1); }
    const us = [...(T.m > 1 ? [x0 + RING / 2, (x0 + x1) / 2, x1 - RING / 2] : [(x0 + x1) / 2]), ...gu];
    if (!T.rows.some(r => r.outer && r.side < 0)) for (const u of us) add(u, vb, 0, -1, 0);
    if (!T.rows.some(r => r.outer && r.side > 0)) for (const u of us) add(u, vt, 0, 1, 0);
    return out;
  }
  /** ulanish narxi (taxminiy), m: toʻgʻri koʻchaga, mavjud yoʻlga yoki maydon boʻyicha */
  private toRoad(di: number, c: Cand, F: Field, q: Port, X: { ring: XY[] }[][], rects: XY[][], to: Side[], exits: number): number {
    let k = this.roads.cost(F, q.q) + STUB; const j = q.end ? di : di ^ 1, D = this.dirs[j], p = D.loc(q.p), s = q.u[0] * D.U[0] + q.u[1] * D.U[1]; void c;
    if (exits < EXITS_MAX) k = Math.min(k, D.street2(p[0], p[1], s, X[j]) + (exits ? V_EXIT : 0)); if (to.length && k > 8) k = Math.min(k, this.roads.ray(q.p, q.u, rects, to, Math.min(30, k), false)?.len ?? Infinity);
    return k;
  }
  /** eng yaxshi nomzodlar — har (yoʻnalish, andoza) dan bittadan, koʻpi bilan top ta */
  private cands(col: number, rem: number, F: Field, taken: Taken[], lots: Lot[], to: Side[], exits: number, top: number): Cand[] {
    const { M } = this, rects = lots.map(l => l.rect), X = this.dirs.map(d => taken.map(t => ({ ring: t.rect.map(z => d.loc(z)), r: t.r }))), low = lots.length ? 0 : -1e9; let out: Cand[] = [];
    for (const [di, d] of this.dirs.entries()) for (const T of this.tpls) {
      if (T.m > 2 && rem < (T.m - 1) * 20) continue;
      const first = T.rows[0], last = T.rows[T.rows.length - 1], vs = new Map<number, number>(), addV = (v: number) => { if (v >= d.v0 - EPS && v + T.h <= d.v1 + EPS) { const k = Math.round(v * 10); if (!vs.has(k)) vs.set(k, v); } };
      for (const e of d.lo) { const b = e.o < 0 ? 0 : d.O[e.o].buf(col); if (!isFinite(b)) continue; addV(e.v + b - first.v); if (e.o < 0) addV(e.v); }
      for (const e of d.hi) { const b = e.o < 0 ? 0 : d.O[e.o].buf(col); if (!isFinite(b)) continue; addV(e.v - b - last.v - M.d); if (e.o < 0) addV(e.v - T.h); }
      for (let v = d.v0 + 2 * EPS; v + T.h <= d.v1; v += 2) addV(v);
      let best: Cand | null = null, bar = out.length >= top ? out[top - 1].val : low;
      for (const v0 of vs.values()) { const c = this.fit(di, T, v0, col, rem, F, X, bar, rects, to, exits); if (c) { best = c; bar = c.val; } }
      if (best) out = [...out, best].sort((x, y) => y.val - x.val).slice(0, top);
    }
    return out;
  }
  private fit(di: number, T: Tpl, v0: number, col: number, rem: number, F: Field, Y: { ring: XY[]; r: number }[][], floor: number, rects: XY[][], to: Side[], exits: number): Cand | null {
    const { M, ext } = this, d = this.dirs[di], X = Y[di], p = M.p, oneWay = M.deg !== 90, loop = T.m > 1, e = this.pad(T); let I = d.open(v0 + T.aisles[0], M.A, -1, X); for (let i = 1; i < T.m && I.length; i++) I = meet(I, d.open(v0 + T.aisles[i], M.A, -1, X)); if (!I.length) return null;
    const R = T.rows.map(r => d.open(v0 + r.v, M.d, col, X)); if (!R.some(r => r.length)) return null;
    // yuqori chegara: hamma joy sigʻsa ham oldingisidan yaxshi emas
    const most = Math.min(rem, R.reduce((t, r) => t + r.reduce((u, x) => u + Math.floor((x[1] - x[0]) / p + 1e-6), 0), 0)); if (most < RUN_MIN || most * (V_STALL - M.d * p - M.A * p / 2) - V_LOT <= floor) return null;
    const vb = v0 + T.aisles[0], hb = T.aisles[T.m - 1] + M.A - T.aisles[0], band = loop ? d.open(vb, hb, -1, X) : I; let best: Cand | null = null, bv = floor;
    for (const [a, b] of I) {
      if (b - a < 2 * e + 2 * p) continue; let run: Iv | null = null; for (const r of R) for (const x of r) { const s = Math.max(x[0], a + e), t = Math.min(x[1], b - e); if (t - s >= p && (!run || t - s > run[1] - run[0])) run = [s, t]; } if (!run) continue;
      const i0 = -Math.floor((run[0] - a - e) / p + 1e-6), g = run[0], nc = Math.floor((b - e - g) / p + 1e-6) - i0; if (nc < 2) continue; const g0 = g + i0 * p;
      // joy bor kataklar: ichki va chetki qatorlar alohida (halqada chetki qatorning ikki uchi burilishga ketadi)
      const on = T.rows.map((_, k) => { const m = new Uint8Array(nc); for (const x of R[k]) for (let i = Math.max(0, Math.ceil((x[0] + ext - g0) / p - 1e-3)); i < nc && g0 + (i + 1) * p + ext <= x[1] + 0.005; i++) m[i] = 1; for (let i = 0; i < nc;) { let t = i; while (t < nc && m[t]) t++; if (t - i < RUN_MIN) m.fill(0, i, t); i = Math.max(t, i + 1); } return m; });
      const Ci = new Int32Array(nc + 1), Co = new Int32Array(nc + 1); for (let i = 0; i < nc; i++) { let ci = 0, co = 0; T.rows.forEach((r, k) => { if (on[k][i]) (loop && r.outer ? co++ : ci++); }); Ci[i + 1] = Ci[i] + ci; Co[i + 1] = Co[i] + co; }
      const N = (i: number, j: number) => Ci[j] - Ci[i] + (j - i > 2 ? Co[j - 1] - Co[i + 1] : 0), okL = (i: number) => !loop || holds(band, g0 + i * p - e, g0 + i * p), okR = (j: number) => !loop || holds(band, g0 + j * p, g0 + j * p + e), Lk = Array.from({ length: nc }, (_, i) => okL(i)), Rk = Array.from({ length: nc + 1 }, (_, j) => okR(j));
      let j = 1;
      for (let i = 0; i < nc; i++) {
        if (!Lk[i] || (!(Ci[i + 1] - Ci[i]) && !(Co[i + 1] - Co[i]))) continue; j = Math.max(j, i + 2); while (j < nc && (N(i, j) < rem || !Rk[j])) j++; if (j > nc) break; let t = j; while (t > i + 2 && (!Rk[t] || N(i, t - 1) === N(i, t))) t--; if (!Rk[t]) continue;
        const n0 = N(i, t), L = (t - i) * p, n = Math.min(n0, rem), road = loop ? T.m * M.A * (L + 2 * e) + 2 * RING * (hb - T.m * M.A) : M.A * L, val0 = V_STALL * n - road - n * M.d * p - V_LOT; if (n < RUN_MIN || val0 - V_ROAD * 2 <= bv) continue;
        const c: Cand = { d, T, v0, g: g0, i, j: t, on, n: n0, val: 0 }; const at = [Infinity, Infinity, Infinity]; for (const q of this.ports(c)) at[q.end + 1] = Math.min(at[q.end + 1], this.toRoad(di, c, F, q, Y, rects, to, exits));
        const cost = Math.min(at[0], at[1] + 5, at[2]); if (!isFinite(cost)) continue;
        // bitta yoʻlak: ikkinchi uchi ham ulansa — berk emas
        const far = cost === at[0] ? at[2] : at[0], both = !loop && (oneWay ? isFinite(far) : V_ROAD * (far + V_EXIT) < V_DEAD * n + V_STALL); if (oneWay && !loop && !both) continue;   // qiya modul bir tomonlama — ikki uchi ulanadi yoki halqa
        const val = val0 - V_ROAD * cost - (loop ? 0 : both ? V_ROAD * (far + V_EXIT) : V_DEAD * n + V_STALL); if (val > bv) { bv = val; best = { ...c, val }; }
      }
    }
    return best;
  }
  /** nomzoddan shakllar; ends — yoʻlga ulangan uchlar (bitta yoʻlakda), way — kirish yoʻli uzunligi */
  private build(c: Cand, rem: number, ends: Set<number>, X: Taken[], way = 0): Lot {
    const { M, ext } = this, { d, T, v0, g, i, j } = c, p = M.p, loop = T.m > 1, e = this.pad(T), x0 = g + i * p - e, x1 = g + j * p + e, vb = v0 + T.aisles[0], vt = v0 + T.aisles[T.m - 1] + M.A;
    const ways: XY[][] = [], turns: XY[][] = [], islands: XY[][] = [], cells: { k: number; t: number; q: XY[]; out: number }[] = [], skip = new Set<string>(); let dead = 0;
    for (const a of T.aisles) ways.push(d.box(x0, v0 + a, x1, v0 + a + M.A));
    if (loop) for (const u of [x0, x1 - RING]) ways.push(d.box(u, vb, u + RING, vt));
    // boshi berk uch: kirish yoʻli bilan birga 10 m dan uzun boʻlsa — aylanib olish joyi (joysiz tomonda, boʻlmasa oxirgi joy oʻrnida)
    if (!loop) for (const s of [-1, 1]) {
      if (ends.has(s)) continue; dead++; if (way + x1 - x0 <= 10) continue; const u = s < 0 ? x0 : x1 - 3, bare = T.rows.length < 2, vf = T.rows[0].side < 0 ? vt : vb - M.d;
      if (bare && holds(d.open(vf, M.d, -1, X.map(t => ({ ring: t.rect.map(z => d.loc(z)), r: t.r }))), u, u + 3)) { const q = d.box(u, vf, u + 3, vf + M.d); ways.push(q); turns.push(q); continue; }
      const t = s < 0 ? i : j - 1, k = T.rows.findIndex((_, r) => c.on[r][t]); if (k < 0) continue; const r = T.rows[k], q = d.box(g + t * p, v0 + r.v, g + (t + 1) * p, v0 + r.v + M.d); skip.add(`${k}|${t}`); ways.push(q); turns.push(q);
    }
    T.rows.forEach((r, k) => {
      const ve = v0 + T.aisles[r.aisle] + (r.side > 0 ? M.A : 0), dir = r.aisle % 2 ? -1 : 1; let empty = -1; const put = (s: number, t: number) => { if (ext) { for (let z = s; z < t; z++) { const q = stallAt(M, g + z * p, ve, r.side, dir).map(x => d.glob(x[0], x[1])); if (inRing(q, this.q.A) && !this.q.obs.some(o => hitT(q, o.ring, 0.02) && q.some(x => inside(x, o.ring)))) islands.push(q); } return; } const a = g + s * p, b = g + t * p, q = d.box(s === i && loop && r.outer ? x0 : a, v0 + r.v, t === j && loop && r.outer ? x1 : b, v0 + r.v + M.d); if (inRing(q, this.q.A) && !this.q.obs.some(o => hitT(q, o.ring, 0.02) && (inside(cen(q), o.ring) || q.some(z => inside(z, o.ring)) || o.ring.some(z => inside(z, q))))) islands.push(q); };
      // uzun boʻshliqda faqat joylarga tutash katak (qolgani — hovli maysasi); ichki qatorda — butun orolcha
      const flush = (t: number) => { if (empty >= 0) { if (!r.outer || t - empty <= 3) put(empty, t); else { if (empty > i) put(empty, empty + 1); if (t < j) put(t - 1, t); } } empty = -1; }; if (r.outer && !c.on[k].subarray(i, j).some(x => x)) return;
      for (let t = i; t < j; t++) { const has = c.on[k][t] && !(loop && r.outer && (t === i || t === j - 1)) && !skip.has(`${k}|${t}`); if (has) { flush(t); cells.push({ k, t, q: stallAt(M, g + t * p, ve, r.side, dir).map(z => d.glob(z[0], z[1])), out: Math.min(t - i, j - 1 - t) + (r.outer ? -0.5 : 0) }); } else if (!skip.has(`${k}|${t}`)) { if (empty < 0) empty = t; } else flush(t); }
      flush(j);
    });
    // ortiqcha joylar (juft qatorda yaxlitlash) — uchlardan koʻkalamzorga
    const cut = cells.length - rem; if (cut > 0) for (const x of [...cells].sort((a, b) => a.out - b.out).slice(0, cut)) { cells.splice(cells.indexOf(x), 1); islands.push(x.q); }
    const has = (s: number) => T.rows.some((r, k) => r.outer && r.side === s && c.on[k].subarray(i, j).some(x => x)), rb = has(-1) ? v0 : vb, rt = has(1) ? v0 + T.h : vt;
    const sides: [XY, XY][] = loop ? [[d.glob(x0, vb), d.glob(x0, vt)], [d.glob(x1, vb), d.glob(x1, vt)]] : []; if (rb === vb) sides.push([d.glob(x0, vb), d.glob(x1, vb)]); if (rt === vt) sides.push([d.glob(x0, vt), d.glob(x1, vt)]);
    return { rect: d.box(x0, rb, x1, rt), stalls: cells.map(x => x.q), ways, islands, turns, sides, dead: dead ? cells.length : 0, paved: T.m * M.A * (x1 - x0) + (loop ? 2 * RING * (vt - vb - T.m * M.A) : 0) };
  }
  /** Bitta ustun uchun reja: birinchi turargoh — bir necha nomzoddan, keyingilari navbat bilan */
  solve(col: number, want: number): (YardLot & { val: number }) | null {
    const F0 = this.roads.field(this.roads.gates, []); let best: (YardLot & { val: number }) | null = null;
    const C = this.cands(col, want, F0, [], [], [], 0, BEAM); if (C.length && (C[0].n < want || C[0].T.m === 1)) C.push(...this.cands(col, Math.ceil(want / 2), F0, [], [], [], 0, 2));
    for (const c0 of C) { const P = this.fill(col, want, c0); if (P && (!best || P.val > best.val)) best = P; }
    return best;
  }
  private fill(col: number, want: number, c0: Cand): (YardLot & { val: number }) | null {
    const R = this.roads, lots: Lot[] = [], bands: { pts: XY[]; q: XY[][] }[] = [], exits: XY[] = [], sides: Side[] = []; let src: Src[] = R.gates, taken: Taken[] = [], n = 0, val = 0, next: Cand[] = [c0], len = 0;
    /** yangi chiqish — faqat avvalgisidan 15 m naridan va EXITS_MAX gacha */
    const gates = (): Src[] => exits.length >= EXITS_MAX ? [] : R.gates.filter(g => exits.every(e => dist(e, g.pre[0]) >= 15)).map(g => ({ ...g, cost: g.cost + (exits.length ? V_EXIT : 0) }));
    const band = (h: Link) => roadBand(h.pts, h.exit ? R.edgeDir(h.pts[0]) : undefined), { block } = this.q;
    /** yoʻl burilishlarining tashqi uchi ham daha ichida */
    const fits = (h: Link) => band(h).every(q => q.every(p => inside(p, block) || ringD(p, block) < 0.05));
    /** eng arzon ulanish: toʻgʻri, bitta burilishli yoki maydon boʻyicha (burilishlari sigʻadigani) */
    const link = (F: Field, G: Src[], P: Port[], rects: XY[][]): Link | null => {
      const O: { k: number; get: () => Link | null }[] = [], past = rects.slice(0, -1);
      for (const q of P) {
        const w = q.end && this.M.A < ROAD_W ? 0.5 : 1, pin: XY = [q.p[0] - q.u[0] * w, q.p[1] - q.u[1] * w], side = q.end ? 0 : 5, k = R.cost(F, q.q) + STUB + side + 8, r = R.ray(q.p, q.u, past, sides, RAY_MAX, exits.length < EXITS_MAX && exits.every(e => dist(e, q.p) > 10));
        if (isFinite(k)) O.push({ k, get: () => { const h = R.path(F, q.q, pin, rects); return h && { pts: h.pts, port: q, cost: k, exit: !!h.src.exit }; } });
        if (r) { const c = r.len + r.hug + side + (exits.length && r.street ? V_EXIT : 0), e: XY = r.street ? r.e : [r.e[0] + q.u[0], r.e[1] + q.u[1]]; O.push({ k: c, get: () => ({ pts: [e, pin], port: q, cost: c, exit: r.street }) }); }
        for (const g of G) { const h = R.ell(g, q.p, q.u, past); if (h) { const c = h.len + g.cost - dist(g.pre[0], g.pre[1]) + side + 4; O.push({ k: c, get: () => ({ pts: [...h.pts.slice(0, 2), pin], port: q, cost: c, exit: true }) }); } }
      }
      for (const o of O.sort((x, y) => x.k - y.k)) { const h = o.get(); if (h && fits(h)) return h; } return null;
    };
    const lay = (h: Link) => {
      const q = band(h); bands.push({ pts: h.pts, q }); let s = 0; for (let i = 1; i < h.pts.length; i++) { const l = dist(h.pts[i - 1], h.pts[i]); if (s + l > 11) { const z = q[i - 1]; sides.push({ a: z[0], b: z[1], lot: -1 }, { a: z[3], b: z[2], lot: -1 }); } s += l; } len += s; if (h.exit) exits.push(h.pts[0]);
    };
    while (next.length && lots.length < LOTS_MAX) {
      let c: Cand | null = null, h: Link | null = null, L0: Lot | null = null, rects: XY[][] = [], ports: Port[] = [];
      for (const x of next) { L0 = this.build(x, want - n, new Set([-1, 1]), taken); if (L0.stalls.length < RUN_MIN) continue; rects = [...lots.map(l => l.rect), L0.rect]; ports = this.ports(x); h = link(R.field(src, rects), src.filter(g => g.exit), ports, rects); if (h) { c = x; break; } }
      if (!c || !h || !L0) break;
      const ends = new Set<number>(h.port.end ? [h.port.end] : []), was = taken, b0 = bands.length, s0 = sides.length, e0 = exits.length, l0 = len; lay(h); const way = len - l0; let cost = h.cost;
      // bitta yoʻlak: ikkinchi uchini ham yoʻlga ulash (berk qolmasin) — arzon boʻlsa
      if (c.T.m === 1) for (const s of [-1, 1]) {
        if (ends.has(s)) continue; const G = gates(), h2 = link(R.field([...G, ...src.filter(x => !x.exit), ...this.tees(bands)], rects), G, ports.filter(q => q.end === s), rects);
        if (h2 && (this.M.deg !== 90 || V_ROAD * h2.cost < V_DEAD * L0.stalls.length + V_STALL)) { lay(h2); ends.add(s); cost += h2.cost; }
      }
      if (c.T.m === 1 && this.M.deg !== 90 && ends.size < 2) { bands.length = b0; sides.length = s0; exits.length = e0; break; }
      const L = c.T.m === 1 ? this.build(c, want - n, ends, was, way) : L0, me = lots.length; lots.push(L); n += L.stalls.length; for (const [a, b] of L.sides) sides.push({ a, b, lot: me });
      val += V_STALL * L.stalls.length - V_LOT - V_ROAD * cost - V_DEAD * L.dead - L.paved - L.stalls.length * this.M.d * this.M.p;
      if (n >= want) break;
      taken = [...lots.flatMap(l => [{ rect: l.rect, r: GAP }, ...l.turns.map(q => ({ rect: q, r: 1 }))]), ...bands.flatMap(b => b.q.map(q => ({ rect: q, r: 1 })))];
      src = [...gates(), ...this.tees(bands), ...(c.T.m > 1 ? ports.map(x => ({ pre: [x.p, x.q], cost: STUB })) : [])];
      next = this.cands(col, want - n, R.field(src, lots.map(l => l.rect)), taken, lots, sides, exits.length, 2);
    }
    if (!lots.length) return null;
    return { ...this.finish(lots, bands.flatMap(b => b.q)), n, col, exits, len, val };
  }
  /** mavjud kirish yoʻlidan ulanish nuqtalari (koʻchadan 8 m ichkaridan boshlab) */
  private tees(bands: { pts: XY[] }[]): Src[] {
    const out: Src[] = []; for (const b of bands) { let s = 0; for (let i = 1; i < b.pts.length; i++) { const p = b.pts[i - 1], q = b.pts[i], l = dist(p, q); for (let t = Math.max(0, 8 - s); t <= l; t += 2) out.push({ pre: [[p[0] + (q[0] - p[0]) * t / l, p[1] + (q[1] - p[1]) * t / l]], cost: 0 }); s += l; } }
    return out;
  }
  private finish(lots: Lot[], road: XY[][]): Pick<YardLot, 'stalls' | 'ways' | 'drive' | 'islands' | 'trees' | 'turns' | 'sweeps'> {
    const stalls = lots.flatMap(l => l.stalls), ways = [...lots.flatMap(l => l.ways), ...road], islands = lots.flatMap(l => l.islands), turns = lots.flatMap(l => l.turns), { block, obs } = this.q;
    const R = roundCorners(block, ways, stalls, [], obs.filter(o => !o.pass).map(o => ({ ring: o.ring, buf: 0 }))), front = stalls.map(q => { const c = cen(q); let b = { d: Infinity, m: c, u: [0, 0] as XY }; for (let i = 0; i < q.length; i++) { const s = q[i], t = q[(i + 1) % q.length], m: XY = [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2], l = dist(c, m) || 1, u: XY = [(m[0] - c[0]) / l, (m[1] - c[1]) / l], o: XY = [m[0] + u[0] * 0.8, m[1] + u[1] * 0.8]; if (ways.some(w => inside(o, w)) && dist(s, t) < b.d) b = { d: dist(s, t), m, u }; } const w = this.M.W / 2, n: XY = [-b.u[1], b.u[0]]; return ([[0.1, -w], [3, -w], [3, w], [0.1, w]] as XY[]).map(z => [b.m[0] + b.u[0] * z[0] + n[0] * z[1], b.m[1] + b.u[1] * z[0] + n[1] * z[1]] as XY); });
    // tashqi burchak koʻkalamzori: joy oldini va aylanib olish joyini kesmasin
    const ok = R.corners.map(k => !front.some(f => hitT(k, f, 0.05)) && !turns.some(t => hitT(k, t, -0.5))), corners = R.corners.filter((_, i) => ok[i]);
    const trees = islands.filter(q => Math.min(dist(q[0], q[1]), dist(q[1], q[2])) >= 2.4).flatMap(q => { const l = dist(q[0], q[1]), k = Math.max(1, Math.floor(l / 7.5)); return Array.from({ length: k }, (_, i): XY => { const t = (i + 0.5) / k, a: XY = [q[0][0] + (q[1][0] - q[0][0]) * t, q[0][1] + (q[1][1] - q[0][1]) * t], b: XY = [q[3][0] + (q[2][0] - q[3][0]) * t, q[3][1] + (q[2][1] - q[3][1]) * t]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }); });
    const fil = R.fillets.filter(f => !stalls.some(q => hitT(f, q, 0.05))), own = lots.flatMap(l => l.ways), all = [...ways, ...fil];
    // kirish yoʻli va unga tegishli burilishlar: turargoh yoʻlaklariga tegmaydiganlari
    const drive = all.map((_, i) => i).filter(i => i >= own.length && (i < ways.length || !own.some(w => hitT(all[i], w, 0.02))));
    return { stalls, ways: all, drive, islands: [...islands, ...corners], trees, turns, sweeps: R.sweeps.filter((_, i) => ok[i]) };
  }
}

const roadsOf = (q: YardAsk) => new YardRoads(q.block, q.A, q.obs.filter(o => !o.pass).map(o => o.ring), q.street ?? []);
/** hovliga koʻchadan avtomobil kira oladimi (ochiq oʻtish yoki arka) */
export const hasGate = (q: YardAsk): boolean => roadsOf(q).gates.length > 0;

/** Hovlidagi ochiq joylar rejasi; null — joy sigʻmadi yoki koʻchaga yoʻl topilmadi */
export function yardLot(q: YardAsk): YardLot | null {
  if (q.want < 3) return null; const Y = new Yard(q); let best: YardLot | null = null;
  // 30-jadval: keyingi ustun (masofa kattaroq) — faqat oldingisi toʻlganda va koʻproq joy bersa
  for (let c = q.want > COL_MAX[0] ? 1 : 0; c < COL_MAX.length; c++) {
    const P = Y.solve(c, Math.min(q.want, COL_MAX[c])); if (P && (!best || P.n > best.n)) best = P; if (!P || P.n < COL_MAX[c] || q.want <= COL_MAX[c]) break;
  }
  if ((best?.n ?? 0) < COL_MAX[0] && q.want > COL_MAX[0]) { const P = Y.solve(0, COL_MAX[0]); if (P && P.n > (best?.n ?? 0)) best = P; }
  return best;
}

