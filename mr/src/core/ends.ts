/**
 * Toretslar jonli (22.12, egasi: «toretslar bir-biriga qaraganiga qarab oynali yoki oynasizligi fasadda ham ajralsin»).
 * Holat saqlanmaydi — har safar binolarning hozirgi joyidan hisoblanadi: seksiya uzaytirilsa, surilsa yoki qavati oʻzgarsa, ikkala
 * qoʻshnining toretsi ham oʻzi yangilanadi. Fasad (scene, facade3d), kvartira rejasi (apartments) va 79-band tekshiruvi (spacing) — shu bitta manbadan.
 * ShNQ 2.07.01-23, 79-band, 2-jadval (H1 + H2 — ikki bino balandligi, natija ≥ 6 m):
 *   ≥ 0,30 — ikkalasi oynali; 0,25–0,30 — bittasi oynali (quyoshi yaxshirogʻi); < 0,25 — ikkalasi oynasiz; < 0,15 — masofa yetmaydi (kam).
 *   Torets roʻparasida uzun fasad: 2·Hmax·0,3 — jadvalda oynasiz torets uchun ham shu masofa, shuning uchun masofa yetsa oyna qoladi,
 *   yetmasa oynasiz va «kam» (derazani olib tashlash masofani qutqarmaydi).
 * Minora (hamma tomoni bir xil) — torets emas, tegilmaydi. Atrofdagi mavjud binolar — Project.nbrs (core/nbrs.ts):
 * ularning devorini oʻzgartirib boʻlmaydi, shuning uchun roʻparadagi uch doim oynali deb olinadi: 0,25–0,30 da oʻzimizniki oynasiz, < 0,25 — «kam».
 * Mavjud past turar uy (6-izoh): oynali uch — ≥ H, oynasiz — ≥ H/2; vazifasi nomaʼlum past bino va noturar bino — faqat 6 m.
 */
import { frame, signedArea, type XY } from './geo';
import { bLevels } from './levels';
import { useDef } from './uses';
import { pnUA } from './plannorm';
import { dbnSep } from '../norms/sets';
import { GAP_EPS, uaFacadeGap } from './uafacade';
import type { Project } from './doc';
import type { Nbr } from './nbrs';

export type EndWhy = 'ochiq' | 'tutash' | 'yaqin' | 'navbat' | 'uzun' | 'qolda';
export interface EndState {
  /** footprint[k] → [k+1] */ k: number; win: boolean; why: EndWhy;
  /** roʻparadagi bino, masofa va shu juft uchun jadval talabi, m */ nb?: string; d?: number; need?: number; /** oynasiz holatda ham masofa yetmaydi */ kam?: boolean;
  /** roʻparada — uchastka atrofidagi mavjud bino; u — vazifasi nomaʼlum, g — balandligi taxminiy */ mavjud?: true; u?: true; g?: true;
}
type B = Pick<Project['buildings'][number], 'id' | 'footprint' | 'use' | 'floors' | 'nonRes' | 'z0'> & { gen?: { kind?: string; plot?: unknown }; ends?: Record<number, 'oynali' | 'oynasiz'>; hall?: number; gh?: number };
export type EndsDoc = { origin: Project['origin']; settings: Pick<Project['settings'], 'floorHeight' | 'groundH'>; buildings: B[]; nbrs?: Nbr[] };

const SKIP = new Set(['uy', 'taunhaus', 'villa', 'stilobat', 'parking', 'ijtimoiy']);
interface E { bi: number; k: number; a: XY; u: XY; n: XY; L: number; end: boolean; joined: string | null }
const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1];
/** qirraning s nuqtasidan (0–1) ichkariga qarshi devorgacha */
function depth(e: E, r: XY[], at = 0.5): { t: number; j: number } {
  const p: XY = [e.a[0] + e.u[0] * e.L * at, e.a[1] + e.u[1] * e.L * at], d: XY = [-e.n[0], -e.n[1]]; let t = Infinity, j = -1;
  for (let i = 0; i < r.length; i++) {
    if (i === e.k) continue; const c = r[i], q = r[(i + 1) % r.length], x = q[0] - c[0], y = q[1] - c[1], den = d[0] * y - d[1] * x; if (Math.abs(den) < 1e-9) continue;
    const s = ((c[0] - p[0]) * y - (c[1] - p[1]) * x) / den, w = ((c[0] - p[0]) * d[1] - (c[1] - p[1]) * d[0]) / den; if (s > 0.3 && w >= 0 && w <= 1 && s < t) { t = s; j = i; }
  }
  return { t, j };
}
/** quyosh boʻyicha yomonlik: gʻarb (200–290°, SanQvaN 15-band), keyin shimol — kichigi oynali qoladi (apartments.badness bilan bir xil) */
const bad = (n: XY) => { const az = (Math.atan2(n[0], n[1]) * 180 / Math.PI + 360) % 360; return (az >= 200 && az <= 290 ? 2 : 0) + Math.cos(az * Math.PI / 180); };

const memo = new WeakMap<object, { s: unknown; n: unknown; ua: boolean; v: Map<string, EndState[]> }>();
export function endStates(doc: EndsDoc): Map<string, EndState[]> {
  const hit = memo.get(doc.buildings), ua = pnUA(); if (hit && hit.s === doc.settings && hit.n === doc.nbrs && hit.ua === ua) return hit.v;
  const v = calc(doc, ua); memo.set(doc.buildings, { s: doc.settings, n: doc.nbrs, ua, v }); return v;
}
function calc(doc: EndsDoc, ua: boolean): Map<string, EndState[]> {
  const fr = frame(doc.origin);
  interface S { b: B; r: XY[]; z0: number; H: number; res: boolean; bb: number[]; /** mavjud bino */ ex?: Nbr }
  const bs: S[] = doc.buildings.map(b => {
    const r = b.footprint.map(fr.toLocal) as XY[], L = bLevels(doc.settings, b), xs = r.map(p => p[0]), ys = r.map(p => p[1]);
    return { b, r, z0: L.z0, H: L.top, res: useDef(b.use).res > 0 && b.floors >= (ua ? 2 : 3) && !SKIP.has(b.gen?.kind ?? ''), bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  });
  for (const n of doc.nbrs ?? []) {
    const r = n.ring.map(fr.toLocal) as XY[], xs = r.map(p => p[0]), ys = r.map(p => p[1]);
    bs.push({ b: { id: `osm:${n.id}`, footprint: n.ring, use: 'turar', floors: Math.max(1, Math.round(n.h / 3)), nonRes: 0 } as B, r, z0: 0, H: n.h, res: n.t === 'turar' && n.h >= 8.5, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], ex: n });
  }
  const es: E[][] = bs.map(({ r }, bi) => { const sg = signedArea(r) > 0 ? 1 : -1;
    return r.map((a, k) => { const q = r[(k + 1) % r.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1e-6, u: XY = [(q[0] - a[0]) / L, (q[1] - a[1]) / L]; return { bi, k, a, u, n: [u[1] * sg, -u[0] * sg] as XY, L, end: false, joined: null }; }); });
  const near = (i: number, j: number, m: number) => i !== j && bs[i].bb[0] - m < bs[j].bb[2] && bs[j].bb[0] - m < bs[i].bb[2] && bs[i].bb[1] - m < bs[j].bb[3] && bs[j].bb[1] - m < bs[i].bb[3];
  /** f qirrasi e ga qaraydimi: masofa (e normali boʻylab, eng yaqin) va e boʻylab ustma-ust uzunlik */
  const face = (e: E, f: E): { d: number; ov: number } | null => {
    if (dot(e.n, f.n) > -0.7) return null;
    const pt = (s: number): XY => [f.a[0] + f.u[0] * s - e.a[0], f.a[1] + f.u[1] * s - e.a[1]], p = pt(0), q = pt(f.L), sp = dot(p, e.u), sq = dot(q, e.u);
    const s0 = Math.max(0, Math.min(sp, sq)), s1 = Math.min(e.L, Math.max(sp, sq)); if (s1 - s0 < 1) return null;
    const at = (s: number) => { const t = (s - sp) / (sq - sp || 1e-9); return dot(p, e.n) + t * (dot(q, e.n) - dot(p, e.n)); };
    return { d: Math.min(at(s0), at(s1)), ov: s1 - s0 };
  };
  bs.forEach((x, i) => { if (!x.res || x.ex) return; for (const e of es[i]) bs.forEach((y, j) => { if (!near(i, j, 1) || y.b.gen?.kind === 'stilobat' || y.z0 >= x.H - 0.1 || y.H <= x.z0 + 0.1) return; for (const f of es[j]) { const g = face(e, f); if (g && Math.abs(g.d) < 0.5 && g.ov >= 0.6 * e.L) e.joined = y.b.id; } }); });
  bs.forEach((x, i) => { if (!x.res) return; for (const e of es[i]) {
    if (e.L < 5 || e.L > 24) continue;
    // 22.12: burchak seksiyasining uzun fasadlari torets emas — ichki burchakdagi 6 m li qirra (bir uchi botiq, yonidagi qanot ≥ 3 m) ham, tashqi 21–27 m li
    // fasad ham (binoning qalinligi butun qirra boʻylab emas, faqat bir qismida uzun). Avval qalinlik faqat qirra oʻrtasida oʻlchanardi va qoʻshnisi yaqin
    // burchakning butun fasadi derazasiz qolardi
    const n = es[i].length, prev = es[i][(e.k + n - 1) % n], next = es[i][(e.k + 1) % n], notch = (o: E, before: boolean) => (before ? dot(o.n, e.u) > 0.35 : dot(o.n, e.u) < -0.35) && o.L >= 3;
    if (notch(prev, true) || notch(next, false)) continue;
    const h = [0.1, 0.5, 0.9].map(at => depth(e, x.r, at)).reduce((q, z) => z.t < q.t ? z : q);
    e.end = h.t >= 1.2 * e.L || (h.j >= 0 && !!es[i][h.j].joined && h.t >= 0.8 * e.L);
  } });
  // har torets roʻparasidagi eng yaqin qirra
  interface T { e: E; f?: E; d: number; c: number; need: number; blind?: boolean; st: EndState }
  const ts: T[] = [];
  bs.forEach((x, i) => { if (!x.res || x.ex) return; for (const e of es[i]) {
    if (!e.end) continue;
    if (e.joined) { ts.push({ e, d: 0, c: 0, need: 0, blind: true, st: { k: e.k, win: false, why: 'tutash', nb: e.joined, d: 0, ...(e.joined.startsWith('osm:') ? { mavjud: true as const } : {}) } }); continue; }
    let f: E | undefined, d = Infinity;
    bs.forEach((y, j) => { if (!near(i, j, Math.max(ua ? 20 + GAP_EPS : 0, 1.2 * Math.max(x.H, y.H) + 6)) || y.H <= x.z0 + 0.1 || y.b.gen?.kind === 'stilobat') return; for (const g of es[j]) { const q = face(e, g); if (q && q.d > 0.1 && q.d < d) { d = q.d; f = g; } } });
    const t: T = { e, f, d, c: Infinity, need: 0, st: { k: e.k, win: true, why: 'ochiq' } }; ts.push(t);
    if (!f) continue;
    const y = bs[f.bi], S = x.H + y.H, r1 = (z: number) => Math.round(z * 10) / 10; t.st.nb = y.b.id; t.st.d = r1(d); if (y.ex) { t.st.mavjud = true; if (y.ex.u) t.st.u = true; if (y.ex.g) t.st.g = true; }
    if (ua) { t.need = dbnSep(x.H, false); t.c = d + GAP_EPS >= t.need ? 1 : 0; }
    else if (y.ex && y.ex.t === 'turar' && !y.res) { t.need = Math.max(6, x.H); t.c = d >= t.need - 0.5 ? 1 : 0; if (d < Math.max(6, x.H / 2) - 0.5) t.st.kam = true; }   // 6-izoh: mavjud past turar uy
    else if (!y.res) { t.need = 6; t.c = d >= 6 ? 1 : 0; }                                     // noturar qoʻshni: 2-jadval yoʻq, faqat 6 m
    else if (f.end && y.ex) { t.need = Math.max(6, S * 0.3); t.c = d >= t.need - 0.05 ? 1 : 0; if (d < Math.max(6, S * 0.25) - 0.05) t.st.kam = true; }   // roʻparadagi mavjud uch — oynali deb olinadi
    else if (f.end) { t.need = Math.max(6, S * 0.3); t.c = d >= t.need - 0.05 ? 1 : d >= Math.max(6, S * 0.25) - 0.05 ? 0.5 : 0; if (d < Math.max(6, S * 0.15) - 0.05) t.st.kam = true; }
    else { t.need = Math.max(6, 0.6 * Math.max(x.H, y.H)); t.c = d >= t.need - 0.05 ? 1 : 0; if (!t.c) { t.st.kam = true; t.st.why = 'uzun'; } }
    t.st.need = r1(t.need); if (t.c === 0) { t.blind = true; t.st.win = false; if (t.st.why !== 'uzun') t.st.why = 'yaqin'; }
  } });
  const manual = (t: T) => bs[t.e.bi].b.ends?.[t.e.k];
  for (const t of ts) { const m = manual(t); if (m && t.st.why !== 'tutash') { t.st.win = m === 'oynali'; t.st.why = 'qolda'; t.blind = !t.st.win; } }
  // 0,25–0,30: bittasi oynali — sherigi allaqachon oynasiz boʻlsa oʻzi oynali; aks holda quyoshi yaxshirogʻi
  for (const t of ts) {
    if (t.c !== 0.5 || t.st.why === 'qolda') continue;
    const o = ts.find(z => z.e === t.f), oBlind = !!o?.blind; if (oBlind) continue;
    const mine = bad(t.e.n), his = bad(t.f!.n), keep = o?.st.why !== 'qolda' && (Math.abs(mine - his) > 1e-6 ? mine < his : t.e.bi < t.f!.bi);
    if (!keep) { t.st.win = false; t.st.why = 'navbat'; t.blind = true; }
  }
  // DBN 6.1.26: oynani yashirib eski loyihadagi tor oraliqni berkitmaymiz.
  // Qoʻlda tanlangan holatni ham hisobga olib, asl talabni koʻrsatamiz.
  if (ua) {
    const byEdge = new Map(ts.map(t => [t.e, t.st]));
    for (const t of ts) {
      if (!t.f || !t.st.win || !bs[t.f.bi].res || byEdge.get(t.f)?.win === false) continue;
      const a = bs[t.e.bi].b, b = bs[t.f.bi].b;
      if (a.use === 'yakka' || b.use === 'yakka' || a.nonRes >= a.floors || b.nonRes >= b.floors || b.ends?.[t.f.k] === 'oynasiz') continue;
      t.st.need = uaFacadeGap(Math.max(a.floors + (a.z0 ?? 0), b.floors + (b.z0 ?? 0)));
      if (t.d + GAP_EPS < t.st.need) {
        t.st.kam = true;
        if (t.st.d === t.st.need) t.st.d = Math.floor((t.d + GAP_EPS) * 100) / 100;
      }
    }
  }
  const out = new Map<string, EndState[]>(); for (const t of ts) { const id = bs[t.e.bi].b.id; out.set(id, [...(out.get(id) ?? []), t.st]); } return out;
}
/** oynasiz torets qirralari raqamlari */
export const blankEnds = (doc: EndsDoc, id: string): number[] => (endStates(doc).get(id) ?? []).filter(e => !e.win).map(e => e.k);
/** oynasiz torets qirralari oldidagi nuqta (fasaddan 0,3–1,3 m tashqarida) — reja generatorining blindAt namunasi uchun */
export function blankAt(r: XY[], ks: number[]): (p: XY) => boolean {
  if (!ks.length) return () => false; const sg = signedArea(r) > 0 ? 1 : -1;
  const E = ks.map(k => { const a = r[k], q = r[(k + 1) % r.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1; return { a, L, ux: (q[0] - a[0]) / L, uy: (q[1] - a[1]) / L }; });
  return p => E.some(e => { const x = p[0] - e.a[0], y = p[1] - e.a[1], s = x * e.ux + y * e.uy, d = (x * e.uy - y * e.ux) * sg; return s > 0 && s < e.L && d > -0.1 && d < 1.3; });
}

/**
 * Pogʻona (terrasa, konsol) konturining qaysi qirralari oynasiz: bino izidagi oynasiz torets bilan bir tomonga qaragan va uning
 * oraligʻida turgan qirra (eng yaqini). Raqam boʻyicha emas, joylashuv boʻyicha — pogʻona halqasi boshqa uchdan boshlanishi va
 * teskari tartibda boʻlishi mumkin (core/tiers.ts insetRing). Torets holati butun balandlikka bitta: masofa bino izidan oʻlchanadi,
 * shuning uchun ichkariga chekingan yuqori devor ham pastdagisi bilan bir xil.
 */
export function blankOn(r: XY[], ks: Iterable<number>, ring: XY[]): (k: number) => boolean {
  const K = new Set(ks); if (!K.size) return () => false; if (ring === r) return k => K.has(k);
  const edges = (c: XY[]) => { const sg = signedArea(c) > 0 ? 1 : -1; return c.map((a, k) => { const q = c[(k + 1) % c.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1e-6, u: XY = [(q[0] - a[0]) / L, (q[1] - a[1]) / L]; return { a, u, n: [u[1] * sg, -u[0] * sg] as XY, L }; }); };
  const F = edges(r), on = edges(ring).map(e => {
    const m: XY = [e.a[0] + e.u[0] * e.L / 2, e.a[1] + e.u[1] * e.L / 2]; let best = -1, bd = Infinity;
    F.forEach((f, k) => { if (dot(e.n, f.n) < 0.985) return; const x = m[0] - f.a[0], y = m[1] - f.a[1], s = x * f.u[0] + y * f.u[1], d = Math.abs(x * f.n[0] + y * f.n[1]); if (s > -0.5 && s < f.L + 0.5 && d < bd) { bd = d; best = k; } });
    return best >= 0 && K.has(best);
  });
  return k => !!on[k];
}
