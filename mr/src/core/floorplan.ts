/**
 * Seksiya qavat rejasi — SXEMA (Planimetric «Floor plan» darajasida). Geometriya — sectionplan.ts (qoidadan:
 * zina-lift yadrosi → koridor → har kvartira koridorga eshik va fasadga deraza bilan). Bu fayl — chizma:
 * tashqi devor, kvartiralar (xona boʻlinmalari, sanuzel, eshik), MOP, zina va liftlar, derazalar, oʻqlar va oʻlchamlar.
 * SVG — mm da, masshtab bilan (1:100 … 1:500).
 */
import { pnUA, withPN } from './plannorm';
import { area, obb2, type XY } from './geo';
import polygonClipping from 'polygon-clipping';
import { atFloor, type SecPlan } from './apartments';
import { rulePlan, planChecks, floorVariant, sharedEdge, facadeSegs, type RulePlan, type PlanCheck, type FloorType, type RoomKind } from './sectionplan';
import type { Bal } from './facade';
import { aptInterior, IN_LABEL, type AptInterior, type Furn } from './aptplan';
import { gridChecks, gridWindows, ptOf, type StructGrid } from './axes';
import { sectionAxes } from './secaxes';
import { liftChecks } from './liftadj';
import { FURN_BLOCKS } from './furnblocks';

export const APT_FILL: Record<number, string> = { 1: '#f6d58f', 2: '#f4b08a', 3: '#9bd3b8', 4: '#8fa5cc' };
/** Mebel belgisi (chizma birliklarida): orqa qirra ring[0]→ring[1] devorda, ring[3] — old tomon */
function furnSvg(f: Furn, X: (v: number) => string, Y: (v: number) => string): string {
  const r = f.ring, P = (p: XY) => `${X(p[0])} ${Y(p[1])}`, poly = (q: XY[], st = 'fill="#ffffff" fill-opacity="0.85"') => `<path d="M${q.map(P).join('L')}Z" ${st} stroke="#6b6965" stroke-width="0.15" pointer-events="none"/>`;
  const at = (a: number, b: number): XY => [r[0][0] + (r[1][0] - r[0][0]) * a + (r[3][0] - r[0][0]) * b, r[0][1] + (r[1][1] - r[0][1]) * a + (r[3][1] - r[0][1]) * b];
  const box = (a0: number, b0: number, a1: number, b1: number, st?: string) => poly([at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)], st);
  const L = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]), Dp = Math.hypot(r[3][0] - r[0][0], r[3][1] - r[0][1]);
  // 13.11 (egasi): CAD bloklar (furnblocks.ts) — a, b oraligʻida joylashtiriladi; ostida oq fon
  const box0 = () => [at(0, 0), at(1, 0), at(1, 1), at(0, 1), at(0, 0)].map((q, i) => (i ? 'L' : 'M') + P(q)).join('');
  const blk = (key: string, a0 = 0, b0 = 0, a1 = 1, b1 = 1) => (FURN_BLOCKS[key] ?? []).map(c => { let d = ''; for (let i = 0; i < c.length; i += 2) d += (i ? 'L' : 'M') + P(at(a0 + (a1 - a0) * c[i], b0 + (b1 - b0) * c[i + 1])); return d; }).join('');
  const lines = (d: string, w = 0.1) => d ? `<path d="${d}" fill="none" stroke="#6b6965" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>` : '';
  const bg = (a0 = 0, b0 = 0, a1 = 1, b1 = 1) => `<path d="M${[at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)].map(P).join('L')}Z" fill="#ffffff" fill-opacity="0.85" stroke="none" pointer-events="none"/>`;
  switch (f.k) {
    case 'bed': case 'bed1': case 'sofa': case 'tub': case 'shower': case 'wc': case 'sink': return bg() + lines(blk(f.k));
    case 'table': {
      // kvadrat halqa — dumaloq stol 4 stul bilan (#416, kichik kvartiralar; ≥ 1,5 m halqa — stullar ham ichida, devor yonida), aks holda — 6 oʻrinli toʻrtburchak (#422)
      const key = Math.abs(L - Dp) < 0.15 ? (L > 1.5 ? 'tableRf' : 'tableR') : 'table';
      return lines(blk(key));
    }
    case 'washer': {
      // #641 + «W» belgisi (blokdagi yozuv TEXT — chizilmaydi, shuning uchun chiziq bilan)
      const w = [[0.34, 0.36], [0.42, 0.66], [0.5, 0.44], [0.58, 0.66], [0.66, 0.36]].map(q => P(at(q[0], q[1]))).join('L');
      return bg() + lines(blk('washer')) + lines('M' + w, 0.12);
    }
    case 'wardrobe': {
      // #562 — har ~1,9 m ga bitta blok (ilgichlar choʻzilib ketmasin)
      const n = Math.max(1, Math.round(L / 1.9));
      return bg() + lines(box0()) + lines(Array.from({ length: n }, (_, i) => blk('wardrobe', i / n, 0, (i + 1) / n, 1)).join(''));
    }
    case 'shelf': return box(0, 0, 1, 1) + `<path d="M${P(at(0, 1))}L${P(at(1, 0))}" stroke="#6b6965" stroke-width="0.12" pointer-events="none"/>`;
    case 'counter': {
      // ish yuzasi + moyka #634 (0,9 m) + plita #476 (0,6 m); qisqa qatorda — faqat moyka
      let d = '';
      const sw = Math.min(0.9 / L, 0.6), hw = 0.6 / L, s0 = Math.min(0.12, 0.3 / L);
      if (L >= 0.95) d += blk('ksink', s0, 0, s0 + sw, 0.55 / 0.6);
      if (L > 1.6) { const h0 = Math.min(1 - hw - 0.02, s0 + sw + 0.3 / L); d += blk('hob', h0, 0, h0 + hw, 1); }
      return box(0, 0, 1, 1) + lines(d);
    }
  }
  return '';
}

export interface PlanOpts {
  /** 08.12: harfli oʻqlar kirillcha (rus interfeysi); sukut — lotincha */
  axCyr?: boolean;
  /** 07.12 (egasi: «yon seksiyalar bitta seksiya koʻrsatilganda koʻrsatilmaydi»): faqat shu seksiya rejasi; qolgan bino — juda och kontur, rejasiz, varaq oʻlchami seksiyadan */
  sec?: number;
  scale: number; /** oʻqlar va oʻlchamlar */ dims: boolean; title: string;
  /** bino qavati (1 dan) — 1-qavat va noturar qavatlar reja turi shundan */ floor: number;
  /** qavat balandligi, m (tekshiruv uchun) */ fh?: number;
  /** 1-qavat balandligi, m (core/levels; baland 1-qavat — zina 3 yoki 4 marshli) */ fh1?: number;
  /** antresol maydoni, m² (1-qavat rejasida yozuv; core/levels) */ ant?: number;
  /** tarjima (UI tr); yoʻq — oʻzbekcha */ tr?: (s: string) => string;
  /** balkon turi (turar qavatlarda, 2-qavatdan) */ bal?: Bal | null;
  /** tahrir oynasi: boshqa reja, tanlangan kvartiralar / xona */ plan?: RulePlan; sel?: number[]; selRoom?: number;
  /** 20-band: kvartira raqami (eksplikatsiya jadvali bilan bogʻlash uchun) */ num?: boolean;
  /** varaq ichida: shimol strelkasi va pastki izoh chizilmaydi (varaqning oʻzida) */ bare?: boolean;
  /** V5 insolyatsiya: kvartira rangi, chegarasi va ikkinchi qator (maydon oʻrniga) — kvartira indeksi boʻyicha */ tint?: { fill: string[]; stroke: string[]; sub: string[] };
  /** kvartira ichki rejasi (xonalar, devorlar, eshiklar). 22.12 (egasi): Master rejada qavat faqat kvartiralarga boʻlinadi — sukut: yoʻq; ichki reja va mebel Binokorga qoladi (true) */ inner?: boolean;
  /** mebel — faqat ichki reja bilan birga (`inner: true`) */ furn?: boolean;
  /** 22.12: ichi boʻsh kvartirada tur yozuvining balandligi, m (maydon — 0,8 ulushi). Sukut 0,5 (1:100 da 5 mm); ekranda koʻrsatiladigan chizmada 0,85. Kvartiraga sigʻmasa kichrayadi, 2,6 mm dan kichik boʻlmaydi */ lab?: number;
  /** uslub: oq-qora (rangsiz kvartiralar, kulrang hoʻl xonalar) */ mono?: boolean;
  /** 04.11 (egasi): umumiy seksiya rejasi — kvartiralarsiz (katta master reja uchun): turar qism bitta zona, yadro, koridor, zinalar */
  general?: boolean;
  /** 04.11: kvartira rejasi meʼyor buzilishi belgisi (aptplan normViol). 12.11 (egasi): sukut — yoʻq (faqat ichki tekshiruv rejimida) */
  normMarks?: boolean;
  /** 05.11: konstruktiv oʻqlar (SecPlan.grid) — sukut: ha (dims bilan) */
  axes?: boolean;
}
export const ROOM_LABEL: Record<RoomKind, string> = { texnik: 'texnik / ombor', ombor: 'yashovchilar omborlari', savdo: 'savdo / xizmat', velo: 'velo / kolyaska', zal: 'yashovchilar zali', tozalash: 'tozalash anjomlari ombori' };
export const ROOM_FILL: Record<RoomKind, string> = { texnik: '#e4e1da', ombor: '#e6dcc8', savdo: '#cfe0f3', velo: '#dfe9d2', zal: '#efd9e8', tozalash: '#e4e1da' };
/** Qavat turi: noturar qavatlar (f0) — 1-qavat savdo + yashovchilar xonalari, yuqorisi savdo / ofis; turar 1-qavat — kirish qavati */
export function floorTypeOf(pl: SecPlan, floor: number): FloorType { return floor <= pl.f0 ? (floor === 1 ? 'ground' : 'nonres') : floor === 1 ? 'first' : 'typical'; }
export const FLOOR_NAME: Record<FloorType, string> = { ground: 'savdo + yashovchilar xonalari', nonres: 'savdo / ofis', first: 'kirish qavati', typical: 'turar qavat' };
/** Balkon maydoni koeffitsiyenti — ShNQ 2.08.01-19, 2-ilova 3-band (2022-y. 22-son buyruq tahriri): balkon, terrasa — 0,3; oynalangan lodjiya — 1,0 */
export const BAL_K: Partial<Record<Bal, number>> = { ochiq: 0.3, shisha: 0.3, uzluksiz: 0.3, lodjiya: 1.0 };
export interface PlanResult { svg: string; widthMm: number; heightMm: number; apts: { rooms: number; area: number; ring: XY[] }[]; plan: RulePlan; checks: PlanCheck[]; type: FloorType;
  /** chizma ↔ reja koordinatalari (tahrir oynasi uchun) */ toSvg: (p: XY) => [number, number]; toPlan: (x: number, y: number) => XY }

const n1 = (v: number) => (Math.round(v * 100) / 100).toString().replace('.', ',');
const cen = (r: XY[]): XY => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const pin = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** 22.12: ichida lift(lar) turgan toʻrtburchak zina katagi — C zina: u — uch marsh konturi (towerplan tartibida: p0–p1 chap marsh old qirrasi, p4–p5 oʻng marsh),
 *  hall — lift oldi joyi. doors — lift eshiklari oʻrtasi (xoll qaysi tomonda ekani shundan). Lift ichida boʻlmasa — null */
export function cStair(st: XY[], lifts: XY[][], doors: XY[]): { u: XY[]; hall: XY[] } | null {
  const L = lifts.filter(l => pin(cen(l), st)), D = doors.filter(d => pin(d, st)); if (!L.length || !D.length) return null;
  const lc = cen(L.map(cen)), dc = cen(D), sc = cen(st); let k = -1, bd = 1e-6;
  const nOut = (i: number): XY => { const a = st[i], b = st[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n: XY = [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; return (a[0] - sc[0]) * n[0] + (a[1] - sc[1]) * n[1] >= 0 ? n : [-n[0], -n[1]]; };
  for (let i = 0; i < 4; i++) { const n = nOut(i), v = (dc[0] - lc[0]) * n[0] + (dc[1] - lc[1]) * n[1]; if (v > bd) { bd = v; k = i; } }
  if (k < 0) return null;
  const o = st[k], e = st[(k + 1) % 4], W = Math.hypot(e[0] - o[0], e[1] - o[1]), H = Math.hypot(st[(k + 2) % 4][0] - e[0], st[(k + 2) % 4][1] - e[1]), n = nOut(k), ux: XY = [(e[0] - o[0]) / W, (e[1] - o[1]) / W];
  const at = (a: number, b: number): XY => [o[0] + ux[0] * a - n[0] * b, o[1] + ux[1] * a - n[1] * b], P = L.flat().map(p => [(p[0] - o[0]) * ux[0] + (p[1] - o[1]) * ux[1], -(p[0] - o[0]) * n[0] - (p[1] - o[1]) * n[1]]);
  const a0 = Math.min(...P.map(p => p[0])), a1 = Math.max(...P.map(p => p[0])), b0 = Math.min(...P.map(p => p[1])), b1 = Math.max(...P.map(p => p[1]));
  if (a0 < 0.6 || W - a1 < 0.6 || H - b1 < 0.6) return null;
  return { u: [at(0, 0), at(a0, 0), at(a0, b1), at(a1, b1), at(a1, 0), at(W, 0), at(W, H), at(0, H)], hall: [at(a0, 0), at(a1, 0), at(a1, b0), at(a0, b0)] };
}
/** Yoysimon bino zinasi: katagi fasad bilan birga sinadi (5 va undan koʻp uchli yoki qiya) — marshlar ichiga sigʻgan toʻgʻri toʻrtburchakda chiziladi */
export function stairRect(st: XY[]): XY[] {
  let U: XY = [1, 0], L = 0; st.forEach((a, i) => { const b = st[(i + 1) % st.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > L) { L = l; U = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } });
  const u = st.map(p => p[0] * U[0] + p[1] * U[1]), v = st.map(p => p[1] * U[0] - p[0] * U[1]), b = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)], Q = (x: number, y: number): XY => [x * U[0] - y * U[1], x * U[1] + y * U[0]], c = cen(st);
  const ok = (p: XY) => pin([p[0] + (c[0] - p[0]) * 0.01, p[1] + (c[1] - p[1]) * 0.01], st) || edgeDist(p, st) < 0.02;
  for (let n = 0; n < 200; n++) {
    const bad = [[0, 2], [1, 2], [1, 3], [0, 3]].filter(([i, j]) => !ok(Q(b[i], b[j]))); if (!bad.length) break;
    // torroq tomonni ozgina qisadi: avval chuqurlik (fasad sinishi), ikki uchi ham chiqsa — eni
    for (const [i, j] of bad) { b[j] += j === 2 ? 0.02 : -0.02; b[i] += i === 0 ? 0.01 : -0.01; }
  }
  return [Q(b[0], b[2]), Q(b[1], b[2]), Q(b[1], b[3]), Q(b[0], b[3])];
}
/** nuqtadan koʻpburchak chegarasigacha eng qisqa masofa, m */
const edgeDist = (p: XY, r: XY[]) => Math.min(...r.map((a, i) => { const b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]); }));
/** yorliq nuqtasi: koʻpburchak ichida chegaradan eng uzoq nuqta (L shaklda markaz tashqarida qolmasin) */
function labelPt(r: XY[]): XY {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of r) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const inside = (p: XY) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const dist = (p: XY) => edgeDist(p, r);
  let best = cen(r), bd = inside(best) ? dist(best) : -1;
  for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) { const p: XY = [x0 + (x1 - x0) * i / 14, y0 + (y1 - y0) * j / 14]; if (!inside(p)) continue; const d = dist(p); if (d > bd + 0.3) { bd = d; best = p; } }
  return best;
}

/** Seksiya rejasi (saqlangan yoki qayta hisoblangan) */
export function sectionPlan(pl: SecPlan): RulePlan { if (pl.ns === 'UA' && !pnUA()) return withPN('UA', () => sectionPlan(pl)); return pl.layout.plan ?? rulePlan(pl.ring, pl.layout.mods, [20, 40, 30, 10]); }
/** Seksiya rejasi qoidalari tekshiruvi; fh — qavat balandligi */
/** 13.11: seksiya tekshiruvi ogʻir (50 binoda ~5 s) — natija seksiya mazmuni boʻyicha keshlanadi: bitta bino tahrir qilinsa,
 *  qolganlari qayta tekshirilmaydi. Kalit — reja, modullar, toʻr, qavatlar va qavat balandligi */
const checkMemo = new Map<string, PlanCheck[]>();
export function checkKey(pl: SecPlan, fh = 3): string {
  const s = JSON.stringify([fh, pl.z0, pl.f1, pl.ring, pl.layout.plan ?? null, pl.layout.mods, pl.grid ?? null]) + (pl.ns ?? '') + (pl.pog ? 'p' : '');
  let h1 = 5381, h2 = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = ((h1 << 5) + h1 + c) | 0; h2 = ((h2 << 5) + h2) ^ c; }
  return `${s.length}:${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}`;
}
/** keshda bormi (Web Worker oldindan hisoblaganda) */
export function hasChecks(k: string): boolean { return checkMemo.has(k); }
export function primeChecks(k: string, v: PlanCheck[]): void {
  checkMemo.set(k, v); if (checkMemo.size > 400) checkMemo.delete(checkMemo.keys().next().value as string);
}
export function sectionChecks(pl: SecPlan, fh = 3): PlanCheck[] {
  const k = checkKey(pl, fh), hit = checkMemo.get(k);
  if (hit) { checkMemo.delete(k); checkMemo.set(k, hit); return hit; }
  const v = sectionChecksRaw(pl, fh); primeChecks(k, v); return v;
}
export function sectionChecksRaw(pl: SecPlan, fh = 3): PlanCheck[] { if (pl.ns === 'UA' && !pnUA()) return withPN('UA', () => sectionChecksRaw(pl, fh)); const P = sectionPlan(pl); return [...planChecks(P, (pl.z0 + pl.f1 - 1) * fh, pl.layout.mods).filter(c => !pl.pog || c.id !== 'kirish'), ...liftChecks(P, pl.layout.mods), ...(pl.grid ? gridChecks(pl.grid, P, pl.layout.mods, pl.f1, pl.pog) : [])]; }

/** 07.12: rejadan bitta seksiya (kvartiralar, xonalar, MOP, zina, liftlar, qoldiqlar) */
function onlySection(P: RulePlan, sec?: number): RulePlan {
  if (sec == null || !P.sections[sec]) return P;
  const S = P.sections[sec], c = (q: XY[]) => { const n = q.length || 1; return [q.reduce((t, p) => t + p[0], 0) / n, q.reduce((t, p) => t + p[1], 0) / n] as XY; };
  const same = (a: XY[], b: XY[]) => { const x = c(a), y = c(b); return Math.hypot(x[0] - y[0], x[1] - y[1]) < 0.05; };
  const own = [...P.apts.filter(a => a.sec === sec).map(a => a.ring), ...S.mop, ...S.stairs, ...S.lifts, ...P.rooms.filter(q => q.sec === sec).map(q => q.ring)];
  const touch = (q: XY[]) => own.some(o => sharedEdge(q, o).len >= 0.5);
  const li = P.lifts.map((l, i) => ({ l, i })).filter(x => S.lifts.some(q => same(q, x.l)));
  return { ...P, apts: P.apts.filter(a => a.sec === sec), rooms: P.rooms.filter(q => q.sec === sec), mop: S.mop, stairs: P.stairs.filter(q => S.stairs.some(z => same(z, q))), lifts: li.map(x => x.l),
    ...(P.liftDoors ? { liftDoors: li.map(x => P.liftDoors![x.i]).filter(Boolean) } : {}), rest: P.rest.filter(touch), ...(P.balc ? { balc: P.balc.filter(touch) } : {}), fireWalls: P.fireWalls.filter(touch) };
}
/** seksiya tashqi konturi — elementlar birlashmasining eng katta boʻlagi */
function sectionRing(P: RulePlan): XY[] {
  const all = [...P.apts.map(a => a.ring), ...P.mop, ...P.stairs, ...P.lifts, ...P.rooms.map(q => q.ring), ...P.rest];
  try {
    const mp = all.map(q => [[...q, q[0]].map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000] as [number, number])]);
    const u = polygonClipping.union(mp as never, ...([] as never[]));
    const outs = u.map(pp => (pp[0] as [number, number][]).slice(0, -1) as XY[]).sort((x, y) => area(y) - area(x));
    if (outs[0]) return outs[0];
  } catch { /* boʻsh */ }
  return all.flat().length ? all.reduce((b, q) => (area(q) > area(b) ? q : b)) : [];
}

export function floorPlanSvg(plA: SecPlan, o: PlanOpts): PlanResult {
  const pl0 = atFloor(plA, o.floor);   // 22.12: pogʻonali binoda — shu qavatning oʻz rejasi
  if (pl0.ns === 'UA' && !pnUA()) return withPN('UA', () => floorPlanSvg(plA, o));
  const tr = o.tr ?? ((x: string) => x), tf = (k: string, v: Record<string, unknown>) => tr(k).replace(/\$\{(\w+)\}/g, (_m, e: string) => String(v[e]));
  // chizma OBB oʻqlariga buriladi: uzun tomon gorizontal (oʻlcham zanjirlari va oʻqlar toʻgʻri)
  const { U } = obb2(plA.ring), V: XY = [-U[1], U[0]], T = (p: XY): XY => [p[0] * U[0] + p[1] * U[1], p[0] * V[0] + p[1] * V[1]], TR = (r: XY[]) => r.map(T);
  const ft = floorTypeOf(pl0, o.floor), PT = (pl0 === plA ? o.plan : undefined) ?? sectionPlan(pl0), P0 = onlySection(floorVariant(PT, ft, pl0.layout.mods), o.sec), grid = o.axes === false ? undefined : pl0.grid;
  // konturi boshqa noturar qavatda ham qoida turar qavat rejasiniki — pogʻonasiz binodagi kabi
  const plC = pl0.pog ? pl0 : plA, PC = plC === pl0 ? PT : o.plan ?? sectionPlan(plA), checks = [...planChecks(PC, (plC.z0 + plC.f1 - 1) * (o.fh ?? 3), plC.layout.mods).filter(c => !plC.pog || c.id !== 'kirish'), ...(ft === 'typical' || ft === 'first' ? liftChecks(PC, plC.layout.mods) : []), ...(grid ? gridChecks(grid, PC, plC.layout.mods, plC.f1, plC.pog) : [])];
  const G: RulePlan = { ...P0, stairs: P0.stairs.map(TR), lifts: P0.lifts.map(TR), mop: P0.mop.map(TR), rest: P0.rest.map(TR), balc: (P0.balc ?? []).map(TR), fireWalls: P0.fireWalls.map(TR), rooms: P0.rooms.map(q => ({ ...q, ring: TR(q.ring), door: T(q.door) })), apts: P0.apts.map(a => ({ ...a, ring: TR(a.ring), door: T(a.door), wet: TR(a.wet), walls: a.walls.map(([p, q]) => [T(p), T(q)] as [XY, XY]) })) };
  const mods = pl0.layout.mods.map(m => ({ ...m, a: T(m.a), b: T(m.b) }));
  // kvartira ichki rejalari (31.10; 22.12 dan faqat soʻralganda): asl koordinatalarda hisoblanadi, chizma oʻqlariga buriladi
  const gen = o.general === true, ichki = o.inner === true && !gen;
  const inner: (AptInterior | null)[] = P0.apts.map(a => (ichki ? aptInterior(a, pl0.layout.mods) : null)).map(x => x && { ...x, rooms: x.rooms.map(q => ({ ...q, ring: TR(q.ring) })), walls: x.walls.map(([p, q]) => [T(p), T(q)] as [XY, XY]), doors: x.doors.map(d => ({ ...d, h: T(d.h), a: T(d.a), n: [d.n[0] * U[0] + d.n[1] * U[1], d.n[0] * V[0] + d.n[1] * V[1]] as XY })), entry: T(x.entry), kitchen: x.kitchen && [T(x.kitchen[0]), T(x.kitchen[1])] as [XY, XY], furn: x.furn?.map(f => ({ k: f.k, ring: TR(f.ring) })) });
  inner.forEach((x, i) => { if (x) G.apts[i].door = x.entry; });
  const outward = new Set(G.apts.filter((_, i) => inner[i]).map(a => a.ring));
  const northDeg = Math.atan2(U[0], U[1]) * 180 / Math.PI;   // shimol yoʻnalishi chizmada
  const secRing = o.sec != null ? sectionRing(P0) : null, rFull = TR(pl0.ring), r = secRing ? TR(secRing) : rFull, k = 1000 / o.scale;   // m → mm
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const terrR = pl0.terr && !secRing && (pl0.pog || o.floor === pl0.f0 + 1) ? TR(pl0.terr) : null;
  for (const p of [...r, ...(terrR ?? []), ...(G.balc ?? []).flat()]) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const pad = o.dims ? 34 : 8, fs = o.dims ? 1.9 : 1 /* oʻlchamlar rejimida shrift kattaroq (egasi 30.10) */, W = (x1 - x0) * k + 2 * pad + 10, H = (y1 - y0) * k + 2 * pad + 16 + (o.dims ? 14 : 0);
  const X = (x: number) => ((x - x0) * k + pad + 5).toFixed(2), Y = (y: number) => ((y1 - y) * k + pad + 12).toFixed(2);
  const path = (ring: XY[]) => ring.map((p, i) => `${i ? 'L' : 'M'}${X(p[0])} ${Y(p[1])}`).join('') + 'Z';
  const seg = (a: XY, b: XY, st: string) => `<path d="M${X(a[0])} ${Y(a[1])}L${X(b[0])} ${Y(b[1])}" ${st}/>`;
  const out: string[] = [];
  out.push(`<defs><pattern id="hatch" width="1.4" height="1.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V1.4" stroke="#b9b5ab" stroke-width="0.3"/></pattern><pattern id="tile" width="${(0.3 * k).toFixed(2)}" height="${(0.3 * k).toFixed(2)}" patternUnits="userSpaceOnUse"><path d="M0 0H${(0.3 * k).toFixed(2)}M0 0V${(0.3 * k).toFixed(2)}" stroke="#a9a59c" stroke-width="0.12"/></pattern></defs>`);
  out.push(`<rect x="0" y="0" width="${W.toFixed(1)}" height="${H.toFixed(1)}" fill="#fff"/>`);
  out.push(`<text x="${pad + 5}" y="9" font-size="4.2" font-weight="600" fill="#141414">${esc(o.title)}</text>`);
  if (o.floor === 1 && o.ant) out.push(`<text x="${pad + 5}" y="14" font-size="2.6" fill="#3a3936" data-antresol="1">${tf('antresol mumkin · ≈ ${a} m² (ijarachi uchun, foydali maydon)', { a: Math.round(o.ant) })}</text>`);
  // 22.12: pastki qavat tomi — terrasa (shu qavatdan chiqiladi)
  if (terrR) { try {
    const cl = (q: XY[]) => [[...q, q[0]].map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000] as [number, number])];
    const T0 = polygonClipping.difference(cl(terrR) as never, cl(rFull) as never).map(pp => pp.map(h => h.slice(0, -1) as XY[])).filter(pp => area(pp[0]) > 1);
    for (const pp of T0) { const A = area(pp[0]) - pp.slice(1).reduce((t, h) => t + area(h), 0);
      out.push(`<path ${pl0.terrPast ? 'data-past' : 'data-terrasa'}="1" d="${pp.map(path).join('')}" fill="${pl0.terrPast ? '#f0ede6' : '#e6efdc'}" fill-rule="evenodd" stroke="${pl0.terrPast ? '#8a8478' : '#6f8a57'}" stroke-width="0.25" stroke-dasharray="1.4 0.8"/>`);
      // yorliq — tasmaning yozuv toʻliq sigʻadigan eng keng joyida; tor tasmada tik, sigʻmasa yozilmaydi
      const lb = `${tr(pl0.terrPast ? 'past joy' : 'terrasa')} ${n1(Math.round(A))} m²`, hw = lb.length * 0.27 * 2.6 * fs / k;
      const h = pp.slice(1), ins = (p: XY) => pin(p, pp[0]) && !h.some(q => pin(p, q)); let bp: XY | null = null, bd = 0, tik = false; const xs = pp[0].map(p => p[0]), ys = pp[0].map(p => p[1]), X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
      const ed = pp.flatMap(q => q.map((p, i) => [p, q[(i + 1) % q.length]] as [XY, XY])), sd = (p: XY) => Math.min(...ed.map(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]); }));
      for (const v of [false, true]) for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) { const p: XY = [X0 + (X1 - X0) * i / 40, Y0 + (Y1 - Y0) * j / 40]; if (!ins(p)) continue;
        const q = [-1, -0.5, 0, 0.5, 1].map(t => (v ? [p[0], p[1] + t * hw] : [p[0] + t * hw, p[1]]) as XY); if (!q.every(ins)) continue;
        const d = Math.min(1.4, ...q.map(sd)) - Math.abs(i - 20) * 0.02 + (p[1] < (Y0 + Y1) / 2 ? 0.05 : 0) - (v ? 0.3 : 0); if (d > bd) { bd = d; bp = p; tik = v; } }
      if (bp) { const x = +X(bp[0]), y = +Y(bp[1]), z = (2.6 * fs).toFixed(1); out.push(`<text x="${(x + (tik ? 0.9 : 0)).toFixed(2)}" y="${(y + (tik ? 0 : 0.9)).toFixed(2)}" font-size="${z}" text-anchor="middle" fill="#4e6a38"${tik ? ` transform="rotate(-90 ${(x + 0.9).toFixed(2)} ${y.toFixed(2)})"` : ''}>${lb}</text>`); } }
  } catch { /* chizilmasa ham reja toʻliq */ } }
  // MOP (koridor, lift oldi)
  // 07.12: koʻprikli (teshikli) MOP — ichi toʻldiriladi, ikki marta oʻtadigan koʻprik qirrasi chizilmaydi
  for (const q of G.mop) {
    const key = (a: XY, b: XY) => `${a[0].toFixed(2)},${a[1].toFixed(2)}|${b[0].toFixed(2)},${b[1].toFixed(2)}`, es = q.map((p, i) => [p, q[(i + 1) % q.length]] as [XY, XY]), seen = new Set(es.map(([a, b]) => key(a, b)));
    const bridge = es.filter(([a, b]) => seen.has(key(b, a)));
    if (!bridge.length) { out.push(`<path d="${path(q)}" fill="#ece9e2" stroke="#141414" stroke-width="0.3"/>`); continue; }
    out.push(`<path d="${path(q)}" fill="#ece9e2" stroke="none"/>`);
    for (const [a, b] of es) if (!seen.has(key(b, a))) out.push(seg(a, b, 'stroke="#141414" stroke-width="0.3"'));
  }
  // balkonlar — rejadagi deraza modullari oʻrtasida (deraza bilan bir oʻqda): har 2-modulda, ≥ 6 m devorlarda; lodjiya 0,9 m, balkon 1,3 m, uzluksiz terrasa 1,5 m
  const bals: XY[][] = [], balLines: [XY, XY][] = [];
  if (o.bal && o.bal !== 'yoq' && ft === 'typical') {
    const inApt = (p: XY) => G.apts.some(a => pin(p, a.ring));
    let run = 0;
    mods.forEach((m, i) => {
      const prev = mods[i - 1], cont = !!prev && Math.hypot(prev.b[0] - m.a[0], prev.b[1] - m.a[1]) < 0.05 && Math.abs((prev.b[0] - prev.a[0]) * (m.b[1] - m.a[1]) - (prev.b[1] - prev.a[1]) * (m.b[0] - m.a[0])) < 0.05;
      run = cont ? run + 1 : 0;
      const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, ox = uy, oy = -ux;   // modullar CCW halqada — tashqi normal oʻngda
      const c: XY = [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], at = (t: number, d: number): XY => [c[0] + ux * t + ox * d, c[1] + uy * t + oy * d];
      if (m.blind || !inApt(at(0, -0.6))) return;
      // devor uzunligi (shu yoʻnalishdagi modullar qatori) ≥ 6 m
      let L = l; for (let j = i - 1; j >= 0 && Math.abs((mods[j].b[0] - mods[j].a[0]) * dy - (mods[j].b[1] - mods[j].a[1]) * dx) < 0.05 * l; j--) L += Math.hypot(mods[j].b[0] - mods[j].a[0], mods[j].b[1] - mods[j].a[1]);
      for (let j = i + 1; j < mods.length && Math.abs((mods[j].b[0] - mods[j].a[0]) * dy - (mods[j].b[1] - mods[j].a[1]) * dx) < 0.05 * l; j++) L += Math.hypot(mods[j].b[0] - mods[j].a[0], mods[j].b[1] - mods[j].a[1]);
      if (L < 6) return;
      if (o.bal === 'uzluksiz') { bals.push([at(-l / 2, 0), at(l / 2, 0), at(l / 2, 1.5), at(-l / 2, 1.5)]); return; }
      if (o.bal === 'fransuz') { balLines.push([at(-0.7, 0.12), at(0.7, 0.12)]); return; }
      if (run % 2) return;
      const w2 = Math.min(l - 0.2, 2.8) / 2, d = o.bal === 'lodjiya' ? 0.9 : 1.3;
      bals.push([at(-w2, 0), at(w2, 0), at(w2, d), at(-w2, d)]);
    });
  }
  const balOf = (ring: XY[]) => bals.filter(q => pin([(q[0][0] + q[1][0]) / 2 * 1 + ((q[0][0] + q[1][0]) / 2 - (q[2][0] + q[3][0]) / 2) * 0.5, (q[0][1] + q[1][1]) / 2 + ((q[0][1] + q[1][1]) / 2 - (q[2][1] + q[3][1]) / 2) * 0.5], ring)).reduce((t, q) => t + area(q), 0) * (BAL_K[o.bal ?? 'yoq'] ?? 0);
  for (const q of bals) out.push(`<path d="${path(q)}" fill="#fff" stroke="#141414" stroke-width="0.3"/>`);
  for (const [p, q] of balLines) out.push(seg(p, q, 'stroke="#141414" stroke-width="0.35"'));
  // palisadnik (1-qavat kvartiralari, hovli tomoni): 3,5 m, panjara 0,8 m — Strelka katalogi, «Первый этаж»: rekreatsiya uchun 3–4 m
  if (ft === 'first') for (const a of G.apts) { if (!a.court) continue;
    for (const [p, q] of facadeSegs(a.ring, r)) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 2.5) continue; const ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l, ox = uy, oy = -ux, D = 3.5;
      const blindHere = mods.some(m => m.blind && Math.hypot((m.a[0] + m.b[0]) / 2 - (p[0] + q[0]) / 2, (m.a[1] + m.b[1]) / 2 - (p[1] + q[1]) / 2) < l / 2); if (blindHere) continue;
      const g4: XY[] = [[p[0] + ux * 0.15, p[1] + uy * 0.15], [q[0] - ux * 0.15, q[1] - uy * 0.15], [q[0] - ux * 0.15 + ox * D, q[1] - uy * 0.15 + oy * D], [p[0] + ux * 0.15 + ox * D, p[1] + uy * 0.15 + oy * D]];
      out.push(`<path d="${path(g4)}" fill="#e3eed8" stroke="#6f8f55" stroke-width="0.3" stroke-dasharray="0.8 0.5"/>`);
      const c = cen(g4); out.push(`<text x="${X(c[0])}" y="${Y(c[1])}" font-size="1.6" text-anchor="middle" fill="#4d6b38">${tr('palisadnik')}</text>`); } }
  // kvartira boʻlmagan xonalar
  G.rooms.forEach((q, i) => {
    out.push(`<path d="${path(q.ring)}" fill="${ROOM_FILL[q.kind]}" stroke="${o.selRoom === i ? '#0a84ff' : '#141414'}" stroke-width="${o.selRoom === i ? 1.2 : 0.4}" data-room="${i}"/>`);
    const c = labelPt(q.ring), A = area(q.ring) * 0.85;
    // 07.12: tor texnik boʻshliq (lift shaxtasi orqasidagi kommunikatsiya uyasi, < 3 m² yoki eni < 1,2 m) — yozuvsiz
    // 07.12: yozuv xona eniga sigʻadigan kattalikda (orolchadagi 2–3 ta kichik ombor — yozuvlar bir-biriga minmasin)
    const lb = tr(ROOM_LABEL[q.kind]), wMM = obb2(q.ring).L * Math.abs(Number(X(1)) - Number(X(0))), fsL = Math.max(0.9, Math.min(1.9, (wMM * 0.9) / (0.55 * Math.max(1, lb.length))));
    if (A >= 3 && obb2(q.ring).S >= 1.2) out.push(`<text x="${X(c[0])}" y="${Y(c[1])}" font-size="${fsL.toFixed(2)}" text-anchor="middle" fill="#3a3936" pointer-events="none">${lb}</text><text x="${X(c[0])}" y="${(Number(Y(c[1])) + 2.6).toFixed(2)}" font-size="1.8" text-anchor="middle" fill="#6b6965" pointer-events="none">${n1(Math.round(A))} m²</text>`);
  });
  // 04.11: umumiy reja — kvartiralar bitta «turar joy» zonasi (ichki chegara va yozuvlarsiz), yorliq eng katta boʻlakda
  if (gen && G.apts.length) {
    const fillG = o.mono ? '#ffffff' : '#f1e6cf';
    for (const a of G.apts) out.push(`<path d="${path(a.ring)}" fill="${fillG}" stroke="${fillG}" stroke-width="0.6" stroke-linejoin="round" data-apt-gen="1"/>`);
    const tot = G.apts.reduce((t, a) => t + a.area * 0.85, 0), big = G.apts.reduce((m, a) => (area(a.ring) > area(m.ring) ? a : m)), c = labelPt(big.ring);
    out.push(`<text x="${X(c[0])}" y="${Y(c[1])}" font-size="2.6" font-weight="600" text-anchor="middle" fill="#141414" pointer-events="none">${tr('turar joy')}</text><text x="${X(c[0])}" y="${(Number(Y(c[1])) + 3.2).toFixed(2)}" font-size="2.1" text-anchor="middle" fill="#3a3936" pointer-events="none">${tf('${n} kv. · ${a} m²', { n: G.apts.length, a: n1(Math.round(tot)) })}</text>`);
  }
  // kvartiralar
  if (!gen) G.apts.forEach((a, ai) => {
    const sel = o.sel?.indexOf(ai) ?? -1;
    const tf = o.tint?.fill[ai], ts = o.tint?.stroke[ai];
    out.push(`<path d="${path(a.ring)}" fill="${tf ?? (o.mono ? '#ffffff' : APT_FILL[Math.min(4, a.rooms)])}" stroke="${sel >= 0 ? '#0a84ff' : ts ?? '#141414'}" stroke-width="${sel >= 0 ? 1.2 : ts ? 0.9 : ichki ? 0.5 : Math.max(0.5, 0.18 * k).toFixed(2)}" stroke-linejoin="${ichki ? 'round' : 'miter'}" data-apt="${ai}"/>`);
    const inn = inner[ai];
    if (inn) {
      // xonalar: quruq — kvartira rangi, hoʻl — oq + kafel; devorlar 0,1 m, eshik yoylari; nomlar va maydonlar
      const rf = Math.min(1.7, 0.17 * k);
      for (const q of inn.rooms) out.push(`<path d="${path(q.ring)}" fill="${q.wet ? '#ffffff' : tf ?? (o.mono ? '#ffffff' : APT_FILL[Math.min(4, a.rooms)])}" stroke="none" pointer-events="none"/>${q.wet ? `<path d="${path(q.ring)}" fill="url(#tile)" stroke="none" pointer-events="none"/>` : ''}`);
      if (inn.kitchen && (o.furn !== true || !inn.furn)) out.push(seg(inn.kitchen[0], inn.kitchen[1], 'stroke="#6b6965" stroke-width="0.18" stroke-dasharray="0.8 0.5"'));
      if (o.furn === true && inn.furn) for (const f of inn.furn) out.push(`<g data-furn="${f.k}">${furnSvg(f, X, Y)}</g>`);
      // 07.11 (egasi, 06.11 17:36 — «?» belgilari): umumiy xona orqasidagi sayoz (< 1,0 m) kiyimxona tasmasi — devor shkafi: old devori
      // yupqa chiziq, ichida shkaf belgisi (diagonal); avval qalin devor boʻlagi boʻlib, nimaligi tushunarsiz edi
      const shk = inn.rooms.filter(q => q.kind === 'garderob' && q.ring.length === 4 && Math.min(Math.hypot(q.ring[1][0] - q.ring[0][0], q.ring[1][1] - q.ring[0][1]), Math.hypot(q.ring[2][0] - q.ring[1][0], q.ring[2][1] - q.ring[1][1])) < 1.0);
      const inShk = (p: XY, r: { ring: XY[] }) => { const [o, a1, , b1] = r.ring, ux = a1[0] - o[0], uy = a1[1] - o[1], vx = b1[0] - o[0], vy = b1[1] - o[1], lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy), pu = ((p[0] - o[0]) * ux + (p[1] - o[1]) * uy) / lu, pv = ((p[0] - o[0]) * vx + (p[1] - o[1]) * vy) / lv; return pu > -0.06 && pu < lu + 0.06 && pv > -0.06 && pv < lv + 0.06; };
      const onShk = (p: XY, q: XY) => shk.some(r => inShk(p, r) && inShk(q, r));
      for (const [p, q] of inn.walls) out.push(seg(p, q, `stroke="#141414" stroke-width="${((onShk(p, q) ? 0.04 : 0.1) * k).toFixed(2)}" stroke-linecap="butt"`));
      for (const r of shk) out.push(`<path d="M${X(r.ring[0][0])} ${Y(r.ring[0][1])}L${X(r.ring[2][0])} ${Y(r.ring[2][1])}" stroke="#6b6965" stroke-width="${(0.015 * k).toFixed(2)}" pointer-events="none" data-shkaf=""/>`);
      for (const d of inn.doors) {
        const tip: XY = [d.h[0] + d.n[0] * d.w, d.h[1] + d.n[1] * d.w];
        if (d.kind === 'slide') { const ux = (d.a[0] - d.h[0]) / d.w, uy = (d.a[1] - d.h[1]) / d.w, o1: XY = [d.h[0] + d.n[0] * 0.09, d.h[1] + d.n[1] * 0.09], o2: XY = [d.a[0] + ux * 0.1 + d.n[0] * 0.09, d.a[1] + uy * 0.1 + d.n[1] * 0.09]; out.push(seg(o1, o2, `stroke="#141414" stroke-width="${((shk.some(r => inShk(d.h, r) && inShk(d.a, r)) ? 0.025 : 0.05) * k).toFixed(2)}"`)); continue; }
        // yoy: SVG da y teskari — aylanish yoʻnalishi chizma koordinatalarida
        const sx = (p: XY) => [Number(X(p[0])), Number(Y(p[1]))], [hx, hy] = sx(d.h), [tx, ty] = sx(tip), [ax, ay] = sx(d.a), cr = (tx - hx) * (ay - hy) - (ty - hy) * (ax - hx);
        out.push(seg(d.h, tip, `stroke="#141414" stroke-width="${(0.03 * k).toFixed(2)}"`), `<path d="M${tx.toFixed(2)} ${ty.toFixed(2)}A${(d.w * k).toFixed(2)} ${(d.w * k).toFixed(2)} 0 0 ${cr > 0 ? 1 : 0} ${ax.toFixed(2)} ${ay.toFixed(2)}" fill="none" stroke="#141414" stroke-width="${(0.015 * k).toFixed(2)}" stroke-dasharray="${(0.06 * k).toFixed(2)} ${(0.04 * k).toFixed(2)}"/>`);
      }
      const big = inn.rooms.reduce((m, q) => (!q.wet && q.area > m.area ? q : m), inn.rooms[0]);
      for (const q of inn.rooms) {
        if (q === big) continue;
        const c = labelPt(q.ring), w = Math.min(...[0, 1].map(j => Math.max(...q.ring.map(p => p[j])) - Math.min(...q.ring.map(p => p[j]))));
        if (w < 0.9 || shk.includes(q)) continue;
        const nm = IN_LABEL[q.kind], f2 = Math.max(rf * 0.55, Math.min(w < 1.5 ? rf * 0.8 : rf, (w - 0.2) * k / (nm.length * 0.55)));   // uzun nom tor xonaga sigʻsin
        out.push(`<text x="${X(c[0])}" y="${Y(c[1])}" font-size="${f2.toFixed(2)}" text-anchor="middle" fill="#3a3936" pointer-events="none">${nm}</text><text x="${X(c[0])}" y="${(Number(Y(c[1])) + f2 * 1.15).toFixed(2)}" font-size="${(f2 * 0.9).toFixed(2)}" text-anchor="middle" fill="#6b6965" pointer-events="none">${n1(Math.round(q.area * 10) / 10)}</text>`);
      }
      out.push(`<path d="${path(a.ring)}" fill="none" stroke="${sel >= 0 ? '#0a84ff' : ts ?? '#141414'}" stroke-width="${sel >= 0 ? 1.2 : ts ? 0.9 : (0.18 * k).toFixed(2)}" stroke-linejoin="miter" pointer-events="none"/>`);
      if (big) { const c = labelPt(big.ring); out.push(`<text x="${X(c[0])}" y="${(Number(Y(c[1])) + 6.4).toFixed(2)}" font-size="${rf.toFixed(2)}" text-anchor="middle" fill="#3a3936" pointer-events="none"><tspan>${IN_LABEL[big.kind]}</tspan><tspan> ${n1(Math.round(big.area * 10) / 10)}</tspan></text>`); }
    } else if (ichki) {   // ichki rejasi chiqmagan kvartira — sxema: punktir boʻlinmalar va sanuzel oʻrni
      for (const [p, q] of a.walls) out.push(seg(p, q, 'stroke="#141414" stroke-width="0.25" stroke-dasharray="0.8 0.6"'));
      if (a.wet.length) { const c = cen(a.wet); out.push(`<path d="${path(a.wet)}" fill="rgba(255,255,255,.6)" stroke="#141414" stroke-width="0.25" stroke-dasharray="0.6 0.5"/><text x="${X(c[0])}" y="${(Number(Y(c[1])) + 0.6).toFixed(2)}" font-size="1.6" text-anchor="middle" fill="#3a3936">S</text>`); }
    }
    const big0 = inn?.rooms.reduce((m, q) => (!q.wet && q.area > m.area ? q : m), inn.rooms[0]);
    const c = labelPt(big0 ? big0.ring : a.ring), bA = balOf(a.ring),
      // yozuv yiriklashishi: `lab` balandligicha, lekin raqam doirasi (7,3 mm) yoki maydon qatori (4,2 mm) chegaraga tegmasin
      lk = ichki ? 1 : Math.max(1, Math.min((o.lab ?? 0.5) * k / 2.6, edgeDist(c, a.ring) * k * 0.95 / (o.num ? 7.3 : 4.2))),
      // ikki qator birga nuqtaning oʻrtasida tursin: sayoz kvartirada maydon yozuvi eshik yoyiga tushmaydi (raqam doirasi bilan esa oʻrtasi shundoq ham pastda)
      ty = Number(Y(c[1])) - (ichki || o.num ? 0 : 0.66 * lk);
    // 04.11: meʼyor buzilishi (ShNQ 2.08.01-24, SanQvaN 0102-25 — aptplan normViol) — qizil «!» belgi, title — roʻyxat
    const nv = inner[ai]?.norm; if (nv?.length && o.normMarks === true && !o.tint) out.push(`<g data-norm="${ai}"><title>${nv.map(t => tr(t)).join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title><circle cx="${(Number(X(c[0])) + 7).toFixed(2)}" cy="${(Number(Y(c[1])) - 5.2).toFixed(2)}" r="1.9" fill="#d0342c"/><text x="${(Number(X(c[0])) + 7).toFixed(2)}" y="${(Number(Y(c[1])) - 4.4).toFixed(2)}" font-size="2.4" font-weight="700" text-anchor="middle" fill="#ffffff">!</text></g>`);
    if (o.num) out.push(`<circle cx="${X(c[0])}" cy="${(Number(Y(c[1])) - 5.2 * lk).toFixed(2)}" r="${+(2.1 * lk).toFixed(2)}" fill="#fff" stroke="#141414" stroke-width="0.35"/><text x="${X(c[0])}" y="${(Number(Y(c[1])) - 4.35 * lk).toFixed(2)}" font-size="${+(2.4 * lk).toFixed(2)}" font-weight="700" text-anchor="middle" fill="#141414" pointer-events="none">${ai + 1}</text>`);
    out.push(`<text x="${X(c[0])}" y="${ty.toFixed(2)}" font-size="${+(2.6 * lk).toFixed(2)}" font-weight="600" text-anchor="middle" fill="#141414" pointer-events="none">${sel >= 0 ? `${'AB'[sel] ?? ''} · ` : ''}${a.rooms}x${inner[ai]?.kFit ? ` → ${inner[ai]!.kFit}x` : ''}</text><text x="${X(c[0])}" y="${(ty + 3.2 * lk).toFixed(2)}" font-size="${+(2.1 * lk).toFixed(2)}" text-anchor="middle" fill="#3a3936" pointer-events="none">${o.tint?.sub[ai] ?? `${n1(Math.round(((a.net ?? a.area * 0.85) + bA) * 10) / 10)} m²`}</text>`);
  });
  // tanlangan kvartira chegarasi toʻliq koʻrinsin: qoʻshni kvartiralarning qalin devori ustidan chiziladi
  if (!gen && !ichki) for (const ai of o.sel ?? []) if (G.apts[ai]) out.push(`<path d="${path(G.apts[ai].ring)}" fill="none" stroke="#0a84ff" stroke-width="${Math.max(1.2, 0.18 * k).toFixed(2)}" stroke-linejoin="miter" pointer-events="none"/>`);
  // eshiklar — kvartira / xona bilan MOP chegarasida 0,9 m oʻtish (devor uziladi) va yoy
  for (const a of [...(gen ? [] : G.apts), ...G.rooms.filter(q => q.kind !== 'savdo')]) {
    let best = 0, ea: XY = a.door, eb: XY = a.door;
    for (let i = 0; i < a.ring.length; i++) { const p = a.ring[i], q = a.ring[(i + 1) % a.ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = ((a.door[0] - p[0]) * (q[0] - p[0]) + (a.door[1] - p[1]) * (q[1] - p[1])) / (l * l || 1), d = Math.hypot(p[0] + (q[0] - p[0]) * t - a.door[0], p[1] + (q[1] - p[1]) * t - a.door[1]); if (t >= 0 && t <= 1 && d < 0.05 && l > best) { best = l; ea = p; eb = q; } }
    if (!best) continue;   // 07.12: MOP ga tegmaydigan texnik uya (shaxta orqasi) — eshik yoʻq
    const l = Math.hypot(eb[0] - ea[0], eb[1] - ea[1]) || 1, ux = (eb[0] - ea[0]) / l, uy = (eb[1] - ea[1]) / l, d0: XY = [a.door[0] - ux * 0.45, a.door[1] - uy * 0.45], d1: XY = [a.door[0] + ux * 0.45, a.door[1] + uy * 0.45];
    let nx = -uy, ny = ux; const c = cen(a.ring); if ((c[0] - a.door[0]) * nx + (c[1] - a.door[1]) * ny < 0) { nx = -nx; ny = -ny; }
    // 07.11 (egasi, 06.11 17:36 — kirish eshiklari koridorga ochilib, qarama-qarshi eshiklar bilan toʻqnashardi): ichki rejali kvartirada
    // kirish eshigi dahliz ichiga ochiladi (TALQIN: ShNQ 2.08.01-24 64-band tashqariga ochilishni faqat yarim yertoʻla qavati uchun talab qiladi;
    // umumiy koridor eni eshik tabaqasi bilan qisqarmaydi). Tabaqa ichki devorga urilsa — ikkinchi ilgak, u ham boʻlmasa — avvalgidek tashqariga
    let h0 = d0, h1 = d1;
    if (outward.has(a.ring)) {
      const iw = inner[G.apts.indexOf(a as (typeof G.apts)[number])]?.walls ?? [];
      const dseg = (p: XY, s0: XY, s1: XY) => { const dx = s1[0] - s0[0], dy = s1[1] - s0[1], L2 = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - s0[0]) * dx + (p[1] - s0[1]) * dy) / L2)); return Math.hypot(p[0] - s0[0] - t * dx, p[1] - s0[1] - t * dy); };
      const free = (hg: XY, fr: XY) => { const ex = fr[0] - hg[0], ey = fr[1] - hg[1]; for (let i = 1; i <= 6; i++) for (let j = 0; j <= 6; j++) { const t = j / 6 * Math.PI / 2, r = 0.9 * i / 6, ca = Math.cos(t), sa = Math.sin(t); const pt: XY = [hg[0] + r * (ca * ex / 0.9 + sa * nx), hg[1] + r * (ca * ey / 0.9 + sa * ny)]; if (iw.some(([p, q]) => dseg(pt, p, q) < 0.07)) return false; } return true; };
      if (free(d0, d1)) { /* ilgak d0 */ } else if (free(d1, d0)) { h0 = d1; h1 = d0; } else { nx = -nx; ny = -ny; }
    }
    const tip: XY = [h0[0] + nx * 0.9, h0[1] + ny * 0.9], hx = (h1[0] - h0[0]) / 0.9, hy = (h1[1] - h0[1]) / 0.9;
    out.push(seg(d0, d1, `stroke="#fff" stroke-width="${(0.2 * k + 0.4).toFixed(2)}" stroke-linecap="butt"`), seg(h0, tip, 'stroke="#141414" stroke-width="0.25"'), `<path d="M${X(tip[0])} ${Y(tip[1])}A${(0.9 * k).toFixed(2)} ${(0.9 * k).toFixed(2)} 0 0 ${nx * hy - ny * hx > 0 ? 0 : 1} ${X(h1[0])} ${Y(h1[1])}" fill="none" stroke="#141414" stroke-width="0.18"/>`);
  }
  // 23.12 (egasi, «B»): oʻtkir uch — balkon: yupqa chiziq, isitilmaydi, kvartira maydoniga kirmaydi
  for (const q of G.balc ?? []) { const cc = cen(q); out.push(`<path data-balc d="${path(q)}" fill="#f6f5e6" stroke="#141414" stroke-width="0.3" stroke-linejoin="miter"/>`); if (area(q) > 6) out.push(`<text x="${X(cc[0])}" y="${Y(cc[1])}" font-size="1.8" text-anchor="middle" fill="#6b6965">${tr('balkon')}</text>`); }
  // qolgan — texnik / ombor (shtrix)
  for (const q of G.rest) { const cc = cen(q); out.push(`<path d="${path(q)}" fill="url(#hatch)" stroke="#141414" stroke-width="0.3"/>`); if (area(q) > 8) out.push(`<text x="${X(cc[0])}" y="${Y(cc[1])}" font-size="1.8" text-anchor="middle" fill="#6b6965">${tr('texnik')}</text>`); }
  // zinalar: ikki marsh (oraligʻida 0,1 m boʻshliq), ikki uchida maydoncha, pogʻonalar 0,3 m, yoʻnalish strelkasi
  const MOPS = G.mop;
  for (const st0 of G.stairs) {
    // 22.12: burchakdagi C zina (liftlar katak ichida) — uch marsh liftlarni oʻrab oladi, oldida lift xolli; ilgari ustidan oddiy ikki marsh chizilardi
    const cs = st0.length === 4 ? cStair(st0, G.lifts, (P0.liftDoors ?? []).map(([a, b]) => cen([T(a), T(b)]))) : null, st = cs?.u ?? st0;
    if (cs) out.push(`<path d="${path(cs.hall)}" fill="#ece9e2" stroke="none"/>`);
    out.push(`<path d="${path(st)}" fill="#f4f2ee" stroke="#141414" stroke-width="0.5"/>`);
    // 09.12 (egasi, minora): liftlarni oʻrab olgan 3 marshli zina (U: chap marsh, yuqori maydoncha/marsh, oʻng marsh) — towerplan
    if (st.length === 8) {
      const [p0, p1, p2, , p4, p5, , p7] = st, sub2 = (a: XY, b: XY): XY => [b[0] - a[0], b[1] - a[1]], nrm = (v: XY): XY => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
      const uA = nrm(sub2(p0, p1)), uB = nrm(sub2(p0, p7)), Hh = Math.hypot(...sub2(p0, p7)), wL = Math.hypot(...sub2(p0, p1)), wR = Math.hypot(...sub2(p4, p5)), dl = Math.hypot(...sub2(p1, p2));
      const at = (o: XY, a: number, b: number): XY => [o[0] + uA[0] * a + uB[0] * b, o[1] + uA[1] * a + uB[1] * b];
      for (let t = 0.6; t <= Math.min(dl + 0.6, Hh - 1.2) + 1e-6; t += 0.3) out.push(seg(at(p0, 0, t), at(p0, wL, t), 'stroke="#141414" stroke-width="0.15"'), seg(at(p4, 0, t), at(p4, wR, t), 'stroke="#141414" stroke-width="0.15"'));
      const a0 = at(p0, wL / 2, 0.8), a1 = at(p0, wL / 2, Hh - wL / 2), a2 = at(p4, wR / 2, Hh - wR / 2), a3 = at(p4, wR / 2, 1.4);
      out.push(`<path d="M${X(a0[0])} ${Y(a0[1])}L${X(a1[0])} ${Y(a1[1])}L${X(a2[0])} ${Y(a2[1])}L${X(a3[0])} ${Y(a3[1])}" fill="none" stroke="#141414" stroke-width="0.22"/>`);
      continue;
    }
    const q4 = st.length === 4 && !P0.radial ? st : stairRect(st), [a, b, , d] = q4, e1 = Math.hypot(b[0] - a[0], b[1] - a[1]), e2 = Math.hypot(d[0] - a[0], d[1] - a[1]);
    const [o0, L, W2, uL, uW] = e1 >= e2 ? [a, e1, e2, [(b[0] - a[0]) / e1, (b[1] - a[1]) / e1], [(d[0] - a[0]) / e2, (d[1] - a[1]) / e2]] as const : [a, e2, e1, [(d[0] - a[0]) / e2, (d[1] - a[1]) / e2], [(b[0] - a[0]) / e1, (b[1] - a[1]) / e1]] as const;
    // audit 31.10: pogʻonalar soni qavat balandligidan — koʻtarilish 150 mm, pogʻona 300 mm (andoza; ShNQ 2.01.02-04, 5.30: eni ≥ 25 sm, balandligi ≤ 22 sm);
    // qavat maydonchasi — MOP (koridor) tomonida, oraliq maydoncha — narigi uchida (chuqurligi ≥ marsh eni)
    const mopC = MOPS.length ? cen(MOPS.reduce((x, y) => area(y) > area(x) ? y : x)) : null;
    const nearEnd = mopC && Math.hypot(o0[0] + uL[0] * L + uW[0] * W2 / 2 - mopC[0], o0[1] + uL[1] * L + uW[1] * W2 / 2 - mopC[1]) < Math.hypot(o0[0] + uW[0] * W2 / 2 - mopC[0], o0[1] + uW[1] * W2 / 2 - mopC[1]);
    const P2 = (t0: number, w: number): XY => { const t = nearEnd ? L - t0 : t0, ww = nearEnd ? W2 - w : w; return [o0[0] + uL[0] * t + uW[0] * ww, o0[1] + uL[1] * t + uW[1] * ww]; };
    // 01.11 (egasi): baland 1-qavat (masalan 5,7 m) — ikki marsh katakka sigʻmaydi: 4 marshli (ikki marta burilish, oraliq qavat maydonchasi
    // yarim balandlikda); rejada pastki juftlik chiziladi, yozuv bilan. Katak oʻlchami oʻzgarmaydi (har juftlik ≤ oddiy qavat balandligi).
    const fhF = o.floor === 1 && o.fh1 ? o.fh1 : (o.fh ?? 3), riseAll = Math.max(2, Math.ceil(fhF / 0.15));
    const fits = (n: number) => (Math.ceil(riseAll / n) - 1) * 0.3 <= L - 2 * 1.2 + 0.01;   // maydonchalar ≥ 1,2 m (marsh eni)
    // 04.11 (egasi): baland 1-qavatda avval uch marshli zina (ikki burilish) sinab koʻriladi, sigʻmasa — toʻrt marshli
    const nF = fits(2) ? 2 : fits(3) ? 3 : 4, risers = Math.ceil(riseAll / (nF / 2)), treads = Math.ceil(risers / 2) - 1, FL = treads * 0.3, mid = W2 / 2;
    if (nF > 2) { const cc = cen(st); out.push(`<text x="${X(cc[0])}" y="${(Number(Y(cc[1])) + 0.7).toFixed(2)}" font-size="1.7" font-weight="600" text-anchor="middle" fill="#141414" stroke="#f4f2ee" stroke-width="0.6" paint-order="stroke" data-stair4="1" data-marsh="${nF}">${tf('${n} marsh · ${h} m', { n: nF, h: String(Math.round(fhF * 100) / 100).replace('.', ',') })}</text>`); }
    const midLand = Math.max(Math.min(mid - 0.05, L - FL - 1.2), 0.9), f1 = L - midLand, f0 = Math.max(0.6, f1 - FL);
    for (let t = f0; t <= f1 + 1e-6; t += (f1 - f0) / Math.max(1, treads)) out.push(seg(P2(t, 0), P2(t, mid - 0.05), 'stroke="#141414" stroke-width="0.15"'), seg(P2(t, mid + 0.05), P2(t, W2), 'stroke="#141414" stroke-width="0.15"'));
    out.push(`<path d="${path([P2(f0, mid - 0.05), P2(f1, mid - 0.05), P2(f1, mid + 0.05), P2(f0, mid + 0.05)])}" fill="#141414"/>`);
    // strelka: birinchi marsh boʻylab yuqoriga, ikkinchisida qaytish
    const s0 = P2(f0 + 0.2, mid / 2), s1 = P2(f1, mid / 2), s2 = P2(f1, mid + mid / 2), s3 = P2(f0 + 1.2, mid + mid / 2);
    out.push(`<path d="M${X(s0[0])} ${Y(s0[1])}L${X(s1[0])} ${Y(s1[1])}L${X(s2[0])} ${Y(s2[1])}L${X(s3[0])} ${Y(s3[1])}" fill="none" stroke="#141414" stroke-width="0.22"/>`);
    const ah = P2(f0 + 1.2 - 0.0, mid + mid / 2), ah1 = P2(f0 + 1.6, mid + mid / 2 - 0.25), ah2 = P2(f0 + 1.6, mid + mid / 2 + 0.25);
    out.push(`<path d="M${X(ah[0])} ${Y(ah[1])}L${X(ah1[0])} ${Y(ah1[1])}L${X(ah2[0])} ${Y(ah2[1])}Z" fill="#141414"/>`);
    out.push(`<circle cx="${X(s0[0])}" cy="${Y(s0[1])}" r="0.5" fill="#141414"/>`);
  }
  // liftlar: shaxta (qalin devor), kabina, eshik — lift oldi tomonida, qarshi yuk (orqada)
  const LDs = (P0.liftDoors ?? []).map(([a, b]) => { const p = T(a), q = T(b); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as XY; });   // 07.12: rejadagi eshik qirrasi
  for (const lf of G.lifts) {
    out.push(`<path d="${path(lf)}" fill="#fff" stroke="#141414" stroke-width="0.7"/>`);
    if (lf.length !== 4) continue;
    let fi = 0, fl = 0; for (let i = 0; i < 4; i++) { const sl = MOPS.reduce((t, mq) => t + sharedEdge([lf[i], lf[(i + 1) % 4]], mq).len, 0); if (sl > fl) { fl = sl; fi = i; } }
    { let bd = 0.6; for (let i = 0; i < 4; i++) { const a = lf[i], b = lf[(i + 1) % 4], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; for (const d of LDs) { const e = Math.hypot(d[0] - m[0], d[1] - m[1]); if (e < bd) { bd = e; fi = i; } } } }
    const A = lf[fi], B = lf[(fi + 1) % 4], C = lf[(fi + 2) % 4], wl = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, dl = Math.hypot(C[0] - B[0], C[1] - B[1]) || 1;
    const ex: XY = [(B[0] - A[0]) / wl, (B[1] - A[1]) / wl], ey: XY = [(C[0] - B[0]) / dl, (C[1] - B[1]) / dl], Q = (x: number, y: number): XY => [A[0] + ex[0] * x + ey[0] * y, A[1] + ex[1] * x + ey[1] * y];
    out.push(`<path d="${path([Q(0.25, 0.2), Q(wl - 0.25, 0.2), Q(wl - 0.25, dl - 0.45), Q(0.25, dl - 0.45)])}" fill="#e8e5df" stroke="#141414" stroke-width="0.25"/>`);
    out.push(seg(Q(0.25, 0.2), Q(wl - 0.25, dl - 0.45), 'stroke="#141414" stroke-width="0.15"'), seg(Q(wl - 0.25, 0.2), Q(0.25, dl - 0.45), 'stroke="#141414" stroke-width="0.15"'));
    out.push(`<path d="${path([Q(wl * 0.3, dl - 0.35), Q(wl * 0.7, dl - 0.35), Q(wl * 0.7, dl - 0.15), Q(wl * 0.3, dl - 0.15)])}" fill="#141414"/>`);
    out.push(seg(Q(wl / 2 - 0.45, 0), Q(wl / 2 + 0.45, 0), 'stroke="#fff" stroke-width="0.8"'), seg(Q(wl / 2 - 0.45, 0.06), Q(wl / 2 + 0.45, 0.06), 'stroke="#141414" stroke-width="0.25"'));
  }
  // seksiyalar orasidagi yongʻin devorlari
  for (const q of G.fireWalls) out.push(`<path d="${path(q)}" fill="#141414" stroke="#141414" stroke-width="0.3"/>`);
  // tashqi devor (bitta seksiya rejimida — binoning qolgani juda och kontur, rejasiz)
  if (secRing) out.push(`<path d="${path(rFull)}" fill="none" stroke="#141414" stroke-opacity="0.12" stroke-width="0.5" stroke-linejoin="miter"/>`);
  out.push(`<path d="${path(r)}" fill="none" stroke="#141414" stroke-width="1.1" stroke-linejoin="miter"/>`);
  // kirishlar (1-qavat): savdo — koʻchadan, yashovchilar — zina-lift holli orqali hovlidan
  if (ft === 'ground' || ft === 'first') {
    const arrow = (m: XY, inward: XY, col: string) => { const a: XY = [m[0] - inward[0] * 2.2, m[1] - inward[1] * 2.2], t: XY = [m[0] - inward[0] * 0.3, m[1] - inward[1] * 0.3], px = -inward[1], py = inward[0];
      out.push(seg(a, t, `stroke="${col}" stroke-width="0.45"`), `<path d="M${X(t[0])} ${Y(t[1])}L${X(t[0] - inward[0] * 0.8 + px * 0.5)} ${Y(t[1] - inward[1] * 0.8 + py * 0.5)}L${X(t[0] - inward[0] * 0.8 - px * 0.5)} ${Y(t[1] - inward[1] * 0.8 - py * 0.5)}Z" fill="${col}"/>`); };
    const inw = (ring: XY[], m: XY): XY => { const c = cen(ring), dx = c[0] - m[0], dy = c[1] - m[1]; let best: XY = [0, 0], bl = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = ((m[0] - a[0]) * (b[0] - a[0]) + (m[1] - a[1]) * (b[1] - a[1])) / (l * l || 1), d = Math.hypot(a[0] + (b[0] - a[0]) * t - m[0], a[1] + (b[1] - a[1]) * t - m[1]); if (t >= 0 && t <= 1 && d < 0.1 && l > bl) { bl = l; let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; if (nx * dx + ny * dy < 0) { nx = -nx; ny = -ny; } best = [nx, ny]; } } return best; };
    for (const q of G.rooms) if (q.kind === 'savdo') { const s2 = sharedEdge(q.ring, r); if (s2.len > 1.5) arrow(s2.mid, inw(q.ring, s2.mid), '#0a5bd8'); }
    for (const q of G.mop) for (const [p1, p2] of facadeSegs(q, r)) { const l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); if (l > 1 && l < 8) { const m: XY = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2]; arrow(m, inw(q, m), '#141414'); } }
  }
  // derazalar: kvartira modullari oʻrtasida 1,6 m
  const used = new Set(G.apts.flatMap(a => a.mods));
  // 05.11: toʻr bor — deraza oraliq ichida (oʻq deraza oʻrnidan oʻtmaydi, AMALIYOT 2.6)
  const gw = grid ? gridWindows(grid, pl0.layout.mods).map(w => T(w.c)) : null;
  mods.forEach((m, i) => { if (!used.has(i)) return; const dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], l = Math.hypot(dx, dy) || 1, w = Math.min(1.6, l * 0.5), c: XY = gw?.[i] ?? [(m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2], ux = dx / l * w / 2, uy = dy / l * w / 2;
    out.push(seg([c[0] - ux, c[1] - uy], [c[0] + ux, c[1] + uy], 'stroke="#fff" stroke-width="0.9"'), seg([c[0] - ux, c[1] - uy], [c[0] + ux, c[1] + uy], 'stroke="#141414" stroke-width="0.25"')); });
  // 07.12 (egasi: lift xolli oynasi): MOP ning poldan shiftgacha oynasi — fasad boʻylab butun uzunlikda, qoʻsh chiziq
  for (const q of (P0.sections ?? []).flatMap(s => s.glaze ?? []).map(TR)) for (const [p1, p2] of facadeSegs(q, r)) {
    if (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) < 0.5) continue;
    out.push(seg(p1, p2, 'stroke="#fff" stroke-width="0.9"'), seg(p1, p2, 'stroke="#141414" stroke-width="0.25"'));
  }
  // 05.11: konstruktiv oʻqlar — haqiqiy toʻrdan (seysmik boʻlmalar, yadro, kvartira devorlari); raqamli oʻqlar pastda, harfli chapda,
  // oʻlcham zanjiri haqiqiy qadamlardan, gabarit alohida qator; chok juft oʻqlari «3с | 1с»
  if (o.dims && grid) {
    // 08.12: har seksiya oʻz toʻri — seksiya varagʻida bittasi, qavat rejasida hammasi
    const ringsOf = (P: RulePlan) => o.sec != null ? [sectionRing(onlySection(P, o.sec))] : P.sections.length > 1 ? P.sections.map((_, i) => sectionRing(onlySection(P, i))) : [sectionRing(P)];
    const rings = o.sec != null ? [sectionRing(P0)] : ringsOf(P0), low = pl0 === plA ? null : ringsOf(o.plan ?? sectionPlan(plA));   // pogʻona qavati — oʻq nomlari asosiy qavatdagidek
    drawAxes(out, grid, T, X, Y, k, fs, W, H, tf, rings.map((ring, i) => ({ ring, base: low && low.length === rings.length && low[i].length >= 3 ? low[i] : undefined })).filter(q => q.ring.length >= 3), !!o.axCyr);
  }
  // oʻqlar va oʻlchamlar: pastda — modullar, chapda — chuqurlik
  if (o.dims && !grid) {
    const { L, S } = obb2(r);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of r) { u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]); }
    const yb = (H - 22).toFixed(1), xl = (pad - 16).toFixed(1);
    const long = mods.filter(m => Math.abs(m.b[0] - m.a[0]) > Math.abs(m.b[1] - m.a[1]));
    const us = [...new Set(long.flatMap(m => [m.a, m.b]).map(p => Math.round(p[0] * 100) / 100))].sort((a, b) => a - b);
    const xu = (u: number) => ((u - u0) * k + pad + 5).toFixed(2);
    out.push(`<path d="M${xu(u0)} ${yb}H${xu(u1)}" stroke="#141414" stroke-width="0.25"/>`);
    let prev = us[0] ?? u0;
    for (const u of us) { out.push(`<path d="M${xu(u)} ${(Number(yb) - 1.5).toFixed(1)}v3" stroke="#141414" stroke-width="0.25"/>`); if (u - prev > 0.5) out.push(`<text x="${((Number(xu(u)) + Number(xu(prev))) / 2).toFixed(2)}" y="${(Number(yb) - 1.2).toFixed(1)}" font-size="${(1.9 * fs).toFixed(2)}" text-anchor="middle" fill="#141414">${n1(u - prev)}</text>`); prev = u; }
    out.push(`<text x="${((Number(xu(u0)) + Number(xu(u1))) / 2).toFixed(2)}" y="${(Number(yb) + 4.6).toFixed(1)}" font-size="${(2.2 * fs).toFixed(2)}" font-weight="600" text-anchor="middle" fill="#141414">${n1(L)} m</text>`);
    us.filter((u, i, a) => i === 0 || u - a[i - 1] >= 1.2 || i === a.length - 1).forEach((u, i) => { out.push(`<circle cx="${xu(u)}" cy="${(Number(yb) + 11).toFixed(1)}" r="${(2 * fs).toFixed(1)}" fill="#fff" stroke="#141414" stroke-width="0.25"/><text x="${xu(u)}" y="${(Number(yb) + 11 + 0.7 * fs).toFixed(1)}" font-size="${(1.8 * fs).toFixed(2)}" text-anchor="middle" fill="#141414">${i + 1}</text>`); });
    const yv = (v: number) => ((v1 - v) * k + pad + 12).toFixed(2);
    out.push(`<path d="M${xl} ${yv(v1)}V${yv(v0)}" stroke="#141414" stroke-width="0.25"/><path d="M${(Number(xl) - 1.5).toFixed(1)} ${yv(v1)}h3 M${(Number(xl) - 1.5).toFixed(1)} ${yv(v0)}h3" stroke="#141414" stroke-width="0.25"/>`);
    out.push(`<text transform="translate(${(Number(xl) - 1.5).toFixed(1)} ${((Number(yv(v0)) + Number(yv(v1))) / 2).toFixed(1)}) rotate(-90)" font-size="${(2.2 * fs).toFixed(2)}" font-weight="600" text-anchor="middle" fill="#141414">${n1(S)} m</text>`);
    ['А', 'Б'].forEach((t, i) => { const y = i ? yv(v0) : yv(v1); out.push(`<circle cx="${(Number(xl) - 8).toFixed(1)}" cy="${y}" r="${(2 * fs).toFixed(1)}" fill="#fff" stroke="#141414" stroke-width="0.25"/><text x="${(Number(xl) - 8).toFixed(1)}" y="${(Number(y) + 0.7 * fs).toFixed(1)}" font-size="${(1.8 * fs).toFixed(2)}" text-anchor="middle" fill="#141414">${t}</text>`); });
  }
  if (!o.bare) out.push(`<g transform="translate(${(W - 9).toFixed(1)} 9) rotate(${(-northDeg).toFixed(1)})"><circle r="4.2" fill="#ffffff" stroke="#141414" stroke-width="0.25"/><path d="M0,-3.6L1.56,2.4L0,1.44Z" fill="#141414"/><path d="M0,-3.6L-1.56,2.4L0,1.44Z" fill="#ffffff" stroke="#141414" stroke-width="0.2"/><text y="-4.9" font-size="2.2" font-weight="700" text-anchor="middle" fill="#141414">N</text></g>`);
  const bad = checks.filter(c => c.ok === false).length;
  if (!o.bare) out.push(`<text x="${(W - 4).toFixed(1)}" y="${(H - 2).toFixed(1)}" font-size="${(2.2 * fs).toFixed(2)}" text-anchor="end" fill="#6b6965">M 1:${o.scale} · ${tf('${n}-qavat', { n: o.floor })} (${tr(FLOOR_NAME[ft])}) · ${bad ? tf('${n} ta qoida buzilgan', { n: bad }) : tr('qoidalar bajarilgan')}${bals.length ? ` · ${tr('balkon')} ×` + String(BAL_K[o.bal!] ?? 0).replace('.', ',') + ' (ShNQ 2.08.01-19, 2-ilova)' : ''} · ${tr('sxema')}</text>`);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(1)}mm" height="${H.toFixed(1)}mm" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" font-family="Archivo, system-ui, sans-serif">${out.join('')}</svg>`;
  return { svg, widthMm: W, heightMm: H, apts: P0.apts.map(a => ({ rooms: a.rooms, area: a.net ?? a.area * 0.85, ring: a.ring })), plan: P0, checks, type: ft,
    toSvg: (p: XY) => { const q = T(p); return [Number(X(q[0])), Number(Y(q[1]))]; },
    toPlan: (sx: number, sy: number) => { const u = (sx - pad - 5) / k + x0, v = y1 - (sy - pad - 12) / k; return [U[0] * u + V[0] * v, U[1] * u + V[1] * v]; } };
}

/**
 * Konstruktiv oʻqlar chizmasi (08.12, egasi — seksiya generatori 2-bosqich): har seksiyaning bitta toʻri (`sectionAxes`) — nomlar har
 * seksiyada 1 / A dan, oʻq seksiya konturi ichida uzluksiz (burchakdan oʻtib), harflar lotincha (rus interfeysida — kirillcha).
 * Yorliq (doira) — oʻqning boʻsh uchida (bino va boshqa seksiya ustiga tushmaydi): tik oʻq — pastda, yotiq — chapda.
 * Oʻlcham zanjiri — bir chiziqda turgan yorliqlar boʻyicha: raqamlilarda qadamlar va gabarit, harflilarda qadamlar.
 */
function drawAxes(out: string[], g: StructGrid, T: (p: XY) => XY, X: (x: number) => string, Y: (y: number) => string, k: number, fs: number, W: number, H: number, tf: (k: string, v: Record<string, unknown>) => string, secRings: { ring: XY[]; base?: XY[] }[], cyr: boolean): void {
  const pg = (p: XY): [number, number] => { const q = T(p); return [Number(X(q[0])), Number(Y(q[1]))]; };
  const f2 = (v: number) => v.toFixed(2), txt = (x: number, y: number, t: string, size: number, extra = '') => `<text x="${f2(x)}" y="${f2(y)}" font-size="${f2(size)}" text-anchor="middle" fill="#141414"${extra}>${esc(t)}</text>`;
  const circle = (x: number, y: number, t: string) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(2 * fs)}" fill="#fff" stroke="#141414" stroke-width="0.25"/>` + txt(x, y + 0.7 * fs, t, (t.length > 2 ? 1.4 : 1.7) * fs, ' font-weight="600"');
  const ext = 6 / fs;   // mm, oʻq chizigʻi konturdan tashqarida
  const dashes = 'stroke="#141414" stroke-width="0.18" stroke-dasharray="5 1.2 0.8 1.2"';
  const busy = (p: XY) => pin(p, g.ring) || secRings.some(r => pin(p, r.ring));
  type Lab = { q: [number, number]; base: [number, number]; od: [number, number]; id: string; num: boolean; pos: number; sec: number };
  const labs: Lab[] = [];
  let coreMark = false;
  // yadro oraliqlari (bino koordinatalarida) — «*» belgisi uchun
  const coreSegs: [XY, XY][] = g.blocks.flatMap(b => b.cores.map(c => [ptOf(b, c.from, (b.v0 + b.v1) / 2), ptOf(b, c.to, (b.v0 + b.v1) / 2)] as [XY, XY]));
  secRings.forEach(({ ring, base }, si) => {
    for (const a of sectionAxes(g, ring, cyr, base)) {
      const P = (t: number): XY => [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t], last = a.segs.length - 1, e = a.quiet ? 0 : ext / k, tA = (a.far?.[0] ?? a.segs[0][0]) - e, tB = (a.far?.[1] ?? a.segs[last][1]) + e;
      a.segs.forEach(([t0, t1], j) => { const e0 = pg(P(j === 0 ? tA : t0)), e1 = pg(P(j === last ? tB : t1)); out.push(`<path d="M${f2(e0[0])} ${f2(e0[1])}L${f2(e1[0])} ${f2(e1[1])}" ${a.joint ? 'stroke="#141414" stroke-width="0.35"' : dashes}/>`); });
      if (a.quiet) continue;
      const eA = pg(P(tA)), eB = pg(P(tB));
      const vert = Math.abs(eB[1] - eA[1]) >= Math.abs(eB[0] - eA[0]);
      // afzal uch: tik oʻq — pastki (sahifada y katta), yotiq — chap
      const prefA = vert ? eA[1] >= eB[1] : eA[0] <= eB[0];
      // pogʻona qavatida yorliqning oʻzi ham terrasaga chiqib turgan zina-lift ustiga tushmasin
      const free = (t: number, s: number) => !busy(P(t + s * 12 * fs / k)) && !(a.far && busy(P(t + s * 2.6 * fs / k))), freeA = free(tA, -1), freeB = free(tB, 1);
      const useA = a.side ? (eA[0] <= eB[0]) === (a.side === 'l') : prefA ? (freeA || !freeB) : !(freeB || !freeA);
      const p = useA ? eA : eB, o = useA ? eB : eA, dl = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1, od: [number, number] = [(p[0] - o[0]) / dl, (p[1] - o[1]) / dl];
      const q: [number, number] = [p[0] + od[0] * 2.6 * fs, p[1] + od[1] * 2.6 * fs];
      out.push(`<path d="M${f2(p[0])} ${f2(p[1])}L${f2(q[0])} ${f2(q[1])}" stroke="#141414" stroke-width="0.18"/>`);
      const al: [number, number] = [-od[1], od[0]];
      labs.push({ q: [q[0], q[1]], base: q, od, id: a.id, num: a.fam === 'num', pos: (q[0] * al[0] + q[1] * al[1]) / k, sec: si });
    }
  });
  // oʻlcham zanjirlari: bir seksiyada, bir tomonga qaragan va bir chiziqda turgan yorliqlar
  const chain = (ls: Lab[], od: [number, number], d: number, size: number, bold: boolean, whole: boolean, mark: (a: number, b: number) => boolean = () => false) => {
    if (ls.length < 2) return;
    const atp = (q: [number, number]): [number, number] => [q[0] + od[0] * d, q[1] + od[1] * d], al: [number, number] = [-od[1], od[0]];
    const c0 = atp(ls[0].base), c1 = atp(ls[ls.length - 1].base);
    out.push(`<path d="M${f2(c0[0])} ${f2(c0[1])}L${f2(c1[0])} ${f2(c1[1])}" stroke="#141414" stroke-width="0.25"/>`);
    const rot = (Math.atan2(al[1], al[0]) * 180 / Math.PI + 360) % 360, rr = rot > 90 && rot < 270 ? rot - 180 : rot;   // matn chapdan oʻngga / pastdan tepaga
    // 22.12: raqam chiziqning tepasida (matn yoʻnalishi boʻyicha) — oldin bino tomonga surilardi va chapdagi tik zanjirda chiziq raqamni kesib oʻtardi;
    // oraliq raqamdan tor boʻlsa, raqam chiziqning narigi tomonida — «1600» bilan «1000» ustma-ust tushmaydi
    const up: [number, number] = [Math.sin(rr * Math.PI / 180), -Math.cos(rr * Math.PI / 180)];
    const label = (m: [number, number], t: string, tor = false) => { const h = tor ? -(0.8 + 0.72 * size) : 0.8, tp: [number, number] = [m[0] + up[0] * h, m[1] + up[1] * h]; return `<text transform="translate(${f2(tp[0])} ${f2(tp[1])}) rotate(${f2(rr)})" font-size="${f2(size)}"${bold ? ' font-weight="600"' : ''} text-anchor="middle" fill="#141414">${t}</text>`; };
    const idx = whole ? [0, ls.length - 1] : ls.map((_, i) => i);
    for (const i of idx) { const q = atp(ls[i].base); out.push(`<path d="M${f2(q[0] - od[0] * 1.2)} ${f2(q[1] - od[1] * 1.2)}L${f2(q[0] + od[0] * 1.2)} ${f2(q[1] + od[1] * 1.2)}" stroke="#141414" stroke-width="0.25"/>`); }
    if (whole) out.push(label([(c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2], String(Math.round(Math.abs(ls[ls.length - 1].pos - ls[0].pos) * 1000))));
    else for (let i = 1, tor = false; i < ls.length; i++) {
      const a = atp(ls[i - 1].base), q = atp(ls[i].base), t = String(Math.round(Math.abs(ls[i].pos - ls[i - 1].pos) * 1000)) + (mark(ls[i - 1].pos, ls[i].pos) ? '*' : '');
      tor = !tor && t.length * 0.56 * size > Math.hypot(q[0] - a[0], q[1] - a[1]) * 0.96; out.push(label([(a[0] + q[0]) / 2, (a[1] + q[1]) / 2], t, tor));
    }
  };
  const groups: Lab[][] = [];
  for (const l of labs) {
    const gp = groups.find(G => G[0].sec === l.sec && G[0].num === l.num && G[0].od[0] * l.od[0] + G[0].od[1] * l.od[1] > Math.cos(3 * Math.PI / 180) && Math.abs((G[0].base[0] - l.base[0]) * l.od[0] + (G[0].base[1] - l.base[1]) * l.od[1]) < 0.8);
    if (gp) gp.push(l); else groups.push([l]);
  }
  // zanjir bino ustidan oʻtmasin: qoʻshni yorliqlar orasi bino ichida yoki > 18 m — alohida zanjir
  const ringS = g.ring.map(pg);
  const runs: Lab[][] = [];
  for (const G0 of groups) {
    G0.sort((x, y) => x.pos - y.pos);
    let cur: Lab[] = [G0[0]];
    for (let i = 1; i < G0.length; i++) { const a = G0[i - 1].base, b = G0[i].base, m: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (pin(m, ringS) || G0[i].pos - G0[i - 1].pos > 18) { runs.push(cur); cur = []; } cur.push(G0[i]); }
    runs.push(cur);
  }
  for (const G of runs) {
    const od = G[0].od, al: [number, number] = [-od[1], od[0]];
    // yadro oraligʻi qadami toʻplamdan tashqari boʻlishi mumkin — «*» bilan (izoh pastda)
    const cores = coreSegs.map(([c0, c1]) => { const a = pg(c0), b = pg(c1), ux = b[0] - a[0], uy = b[1] - a[1], ul = Math.hypot(ux, uy) || 1; return Math.abs((ux * al[0] + uy * al[1]) / ul) > 0.99 ? [Math.min(a[0] * al[0] + a[1] * al[1], b[0] * al[0] + b[1] * al[1]) / k, Math.max(a[0] * al[0] + a[1] * al[1], b[0] * al[0] + b[1] * al[1]) / k] : null; }).filter((x): x is number[] => !!x);
    const isCore = (a: number, c: number) => cores.some(([f, t]) => Math.min(a, c) >= f - 0.06 && Math.max(a, c) <= t + 0.06);
    if (G[0].num && G.some((l, i) => i && isCore(G[i - 1].pos, l.pos))) coreMark = true;
    if (G[0].num) { chain(G, od, 4.2 * fs, 1.6 * fs, false, false, isCore); chain(G, od, 7.4 * fs, 1.8 * fs, true, true); }
    else chain(G, od, 4.2 * fs, 1.6 * fs, false, false);
  }
  // doiralar bir-birining ustiga tushmasin (chok juft oʻqlari, qoʻshni seksiyalarning umumiy devori) — zanjir boʻylab suriladi
  for (let it = 0; it < 4; it++) for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) {
    const A = labs[i], B = labs[j], dx = B.q[0] - A.q[0], dy = B.q[1] - A.q[1], dd = Math.hypot(dx, dy), need = 4.2 * fs;
    if (dd >= need) continue;
    const al: [number, number] = [-A.od[1], A.od[0]], sg = dd > 1e-6 ? Math.sign(dx * al[0] + dy * al[1]) || 1 : (j % 2 ? 1 : -1), mv = (need - dd) / 2 + 0.05;
    A.q = [A.q[0] - al[0] * sg * mv, A.q[1] - al[1] * sg * mv]; B.q = [B.q[0] + al[0] * sg * mv, B.q[1] + al[1] * sg * mv];
  }
  for (const l of labs) {
    if (Math.hypot(l.q[0] - l.base[0], l.q[1] - l.base[1]) > 0.2) out.push(`<path d="M${f2(l.base[0])} ${f2(l.base[1])}L${f2(l.q[0])} ${f2(l.q[1])}" stroke="#141414" stroke-width="0.18"/>`);
    out.push(circle(l.q[0], l.q[1], l.id));
  }
  // chok chiziqlari (boʻlmalar orasida) — qalin
  for (const [c, d] of g.joints) { const a = pg(c), e = pg(d); out.push(`<path d="M${f2(a[0])} ${f2(a[1])}L${f2(e[0])} ${f2(e[1])}" stroke="#141414" stroke-width="0.5"/>`); }
  const nSeis = (g.seisBlocks ?? g.blocks).length;   // 06.12: seysmik boʻlmalar (3.1.1 boʻyicha choksiz L — bitta), toʻr boʻlaklari emas
  if (coreMark) out.push(`<text x="${f2(W / 2)}" y="${f2(H - (nSeis > 1 ? 10.5 : 6.5))}" font-size="${f2(1.8 * fs)}" text-anchor="middle" fill="#141414">${esc(tf('* — zina-lift yadrosi oraligʻi', {}))}</text>`);
  if (nSeis > 1) out.push(txt(W / 2, H - 6.5, tf(pnUA() ? '${n} seysmik boʻlma · antiseysmik chok ${w} mm (ДБН В.1.1-12:2025, Г.1.8)' : '${n} seysmik boʻlma · antiseysmik chok ${w} mm (QMQ 2.01.03-19, 3.1.4)', { n: nSeis, w: g.jointMm }), 2 * fs));
}

/** Rejalar toʻplami — bitta SVG varaq, toʻrga joylangan */
function sheet(items: PlanResult[], heading: string): string {
  if (!items.length) return '';
  const cols = Math.max(1, Math.round(Math.sqrt(items.length * 1.4))), gap = 12;
  const colW: number[] = [], rowH: number[] = [];
  items.forEach((it, i) => { const c = i % cols, rr = Math.floor(i / cols); colW[c] = Math.max(colW[c] ?? 0, it.widthMm); rowH[rr] = Math.max(rowH[rr] ?? 0, it.heightMm); });
  const W = colW.reduce((a, b) => a + b, 0) + gap * (cols + 1), H = rowH.reduce((a, b) => a + b, 0) + gap * (rowH.length + 1) + 10;
  const body = items.map((it, i) => { const c = i % cols, rr = Math.floor(i / cols); const x = gap + colW.slice(0, c).reduce((a, b) => a + b, 0) + gap * c, y = 10 + gap + rowH.slice(0, rr).reduce((a, b) => a + b, 0) + gap * rr; return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${it.svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}</g>`; }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(1)}mm" height="${H.toFixed(1)}mm" viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" font-family="Archivo, system-ui, sans-serif"><rect width="100%" height="100%" fill="#fff"/><text x="${gap}" y="8" font-size="4.5" font-weight="600">${esc(heading)}</text>${body}</svg>`;
}
/** Barcha binolarning shu qavat rejalari — bitta SVG */
export function allPlansSvg(plans: SecPlan[], floor: number, scale = 200, names: (pl: SecPlan, i: number) => string, opt: (pl: SecPlan) => Partial<PlanOpts> = () => ({})): string {
  return sheet(plans.map((pl, i) => ({ pl, i })).filter(({ pl }) => floor <= pl.f1).map(({ pl, i }) => floorPlanSvg(pl, { scale, dims: true, title: names(pl, i), floor, ...opt(pl) })), `Rejalar · ${floor}-qavat · M 1:${scale}`);
}
/** Qavatlar guruhlari: bir xil rejali ketma-ket qavatlar (1-qavat, noturar, turar 2…N) */
export function floorGroups(pl: SecPlan): { from: number; to: number; type: FloorType }[] {
  const out: { from: number; to: number; type: FloorType }[] = [];
  for (let f = 1; f <= pl.f1; f++) { const t = floorTypeOf(pl, f), last = out[out.length - 1], cutF = pl.up?.some(u => u.f0 === f - 1); if (last && !cutF && last.type === t && t !== 'ground' && t !== 'first') last.to = f; else out.push({ from: f, to: f, type: t }); }
  return out;
}
export const groupName = (g: { from: number; to: number }) => g.from === g.to ? `${g.from}-qavat` : `${g.from}–${g.to}-qavatlar`;
/** Bitta binoning barcha qavat rejalari (bir xillari bitta varaqda) — bitta SVG */
export function buildingFloorsSvg(pl: SecPlan, scale: number, title: string, opt: Partial<PlanOpts> = {}): string {
  return sheet(floorGroups(pl).map(g => floorPlanSvg(pl, { scale, dims: true, ...opt, title: `${title} · ${groupName(g)}`, floor: g.from })), `${title} · barcha qavatlar · M 1:${scale}`);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
