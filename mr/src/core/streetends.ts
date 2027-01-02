/**
 * Berk koʻcha oxiri va chorraha aylanmalari (31.10).
 *  ShNQ 2.07.06-24, 57-band: berk koʻcha radiusi ≥ 15 m aylanish maydonchasi yoki 20 × 20 m maydoncha bilan tugaydi;
 *  ShNQ 2.07.06-24, 106-band: berk TOR koʻcha (piyoda yoʻlagi bilan birlashgan, eni ≥ 3,5 m) ≤ 150 m — 04.11 (audit): faqat tor koʻchaga;
 *  ShNQ 2.07.06-24, 27-band: kesishmalarda kichik aylanmalar (halqa) qilish mumkin.
 * Koʻcha uchidagi belgi — Street.ends (a — oʻqning boshi, b — oxiri); aylanma — Project.rounds (chorraha markazi).
 * Sahnada bitta tekis disk / halqa (yengil), kvartal chegarasidan (qizil chiziq) ayriladi.
 */
import { projNorm } from './projnorm';
import { UA_DEAD } from './uanum';
import type { Project, Round, Street, RoundKind, RoundTransit } from './doc';
import { frame, type XY } from './geo';
import { profileById, profileWidth } from './profiles';
import { buildNet } from '../scene/streets3d';

export type EndKind = 'aylana' | 'maydon' | 'T';
const UZ_TURN_R = 15, UZ_TURN_SQ = 20;
export const WALK = 2.5;
/** Aylanish maydonchasi: ShNQ — R 15 m yoki 20 × 20; Ukraina — ДБН Б.2.2-12, п. 15.3.6: oʻq boʻyicha R ≥ 10 m (tashqi chet: + yarim tasma 1,75) yoki 12 × 12 m */
export const turnSize = (doc: Project): { r: number; sq: number } => projNorm(doc) === 'UA' ? { r: UA_DEAD.axisR + 1.75, sq: UA_DEAD.sq } : { r: UZ_TURN_R, sq: UZ_TURN_SQ };
/** 22.12 (UA): T simon maydoncha — ДБН Б.2.2-12, п. 6.1.20: 12 × 4 m (koʻndalang boʻlak, qatnov qismi chetidan) */
export const TURN_T: readonly [number, number] = [12, 4];
export interface DeadEnd { sid: string; end: 'a' | 'b'; p: XY; dir: XY; len: number; has?: EndKind; /** 04.11: berk tor koʻcha — qatnov qismi ≤ 3,5 m (106-band: ≤ 150 m) */ narrow?: boolean }
/** Dasturdagi veloyoʻlakli variant uchun kesishuvni qatnov chetidan surish masofasi. */
export const CYCLE_GAP = 5;
export interface RoundNetwork { id: string; width: number; transit: RoundTransit; publicWay: boolean }
export interface EndShape { network?: RoundNetwork; kind: EndKind | 'halqa'; outer: XY[]; carriage: XY[]; island?: XY[]; at: XY; /** mini aylanmada orolcha — boʻyalgan, bosib oʻtiladigan */ paint?: boolean }
/** Aylanma turlari (Koʻchasoz C dagi kabi): tashqi radius, orolcha radiusi; mini — orolcha boʻyalgan (yuk mashinasi bosib oʻtadi) */
export const ROUND: Record<RoundKind, { r: number; island: number; paint?: boolean; name: string }> = {
  mini: { r: 8, island: 2.5, paint: true, name: 'Mini · R 8 m' },
  kichik: { r: 14, island: 7, name: 'Kichik · R 14 m' },
  katta: { r: 22, island: 14, name: 'Katta · R 22 m' },
};
export const roundKind = (r: { r: number; kind?: RoundKind }): RoundKind => r.kind ?? (r.r <= 9 ? 'mini' : r.r >= 20 ? 'katta' : 'kichik');

const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };
const circle = (c: XY, r: number, n = 28): XY[] => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos(2 * Math.PI * i / n), c[1] + r * Math.sin(2 * Math.PI * i / n)] as XY);
const pin = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1] || 1e-12) + r[i][0]) c = !c; return c; };

/** Sahnadagi kabi ulangan oʻqlar: yetmagan uch boshqa koʻchaga choʻzilgan (buildNet). Hujjat oʻzgarmaydi. */
let axMemo: { k: unknown[]; v: XY[][] } | null = null;
function connectedAxes(doc: Project): XY[][] {
  const k: unknown[] = [doc.origin, doc.profiles, ...doc.streets.flatMap(s => [s.axis, s.profile])];
  if (axMemo && axMemo.k.length === k.length && axMemo.k.every((x, i) => x === k[i])) return axMemo.v;
  const fr = frame(doc.origin), v = doc.streets.map(s => s.axis.map(fr.toLocal));
  if (v.length > 1) for (const s of buildNet(doc.streets.map((s, i) => ({ id: String(i), axis: v[i], parts: profileById(s.profile).parts })), []).streets) v[Number(s.id)] = s.axis;
  axMemo = { k, v }; return v;
}

/**
 * Berk uchlar: boshqa loyiha koʻchasiga (≤ 2 m) tegmaydigan va uchastka ichida (chegaradan ≥ 5 m) tugaydigan oʻq uchlari.
 * len — uchdan eng yaqin chorrahagacha (oʻq boʻylab), chorraha boʻlmasa — butun uzunlik.
 */
export function deadEnds(doc: Project): DeadEnd[] {
  const fr = frame(doc.origin), ax = connectedAxes(doc);
  const site = doc.site ? doc.site.rings[0].map(fr.toLocal) : null;
  const out: DeadEnd[] = [];
  doc.streets.forEach((s, i) => {
    const A = ax[i]; if (A.length < 2) return;
    const near = (p: XY) => ax.some((B, j) => j !== i && B.some((q, k) => k + 1 < B.length && segD(p, q, B[k + 1]) <= 2));
    // oʻqdagi chorrahalar (boshqa koʻcha shu oʻqqa tegadigan joylar): uzunlik boʻyicha parametr
    const cum = [0]; for (let k = 1; k < A.length; k++) cum.push(cum[k - 1] + Math.hypot(A[k][0] - A[k - 1][0], A[k][1] - A[k - 1][1]));
    const Ltot = cum[cum.length - 1];
    const tOf = (p: XY) => { let bt = 0, bd = Infinity; for (let k = 0; k + 1 < A.length; k++) { const a = A[k], b = A[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)), d = Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); if (d < bd) { bd = d; bt = cum[k] + t * Math.sqrt(L2); } } return { t: bt, d: bd }; };
    const js: number[] = [];
    ax.forEach((B, j) => { if (j === i) return; for (const q of B) { const r = tOf(q); if (r.d <= 2) js.push(r.t); } });
    for (const [end, p, q] of [['a', A[0], A[1]], ['b', A[A.length - 1], A[A.length - 2]]] as ['a' | 'b', XY, XY][]) {
      if (near(p)) continue;
      if (!site || !pin(p, site) || site.some((a, k) => segD(p, a, site[(k + 1) % site.length]) < 5)) continue;
      const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, t0 = end === 'a' ? 0 : Ltot;
      const ds = js.map(t => Math.abs(t - t0)), len = ds.length ? Math.min(...ds) : Ltot;
      const cw = profileById(s.profile).parts.filter(x => x.k === 'qatnov').reduce((t, x) => t + x.w, 0);
      out.push({ sid: s.id, end, p, dir: [(p[0] - q[0]) / l, (p[1] - q[1]) / l], len, has: s.ends?.[end], ...(cw > 0 && cw <= 3.5 + 1e-6 ? { narrow: true } : {}) });
    }
  });
  return out;
}

/** Koʻcha uchlari va aylanmalar geometriyasi (mahalliy metr): tashqi chegara (piyoda yoʻlagi bilan), qatnov qismi, orolcha */
export function endShapes(doc: Project): EndShape[] {
  const fr = frame(doc.origin), out: EndShape[] = [], { r: TURN_R, sq: TURN_SQ } = turnSize(doc);
  for (const s of doc.streets) {
    if (!s.ends) continue;
    const A = s.axis.map(fr.toLocal); if (A.length < 2) continue;
    for (const end of ['a', 'b'] as const) {
      const k = s.ends[end]; if (!k) continue;
      const p = end === 'a' ? A[0] : A[A.length - 1], q = end === 'a' ? A[1] : A[A.length - 2], l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, d: XY = [(p[0] - q[0]) / l, (p[1] - q[1]) / l], n: XY = [-d[1], d[0]];
      if (k === 'aylana') { /* markaz koʻcha uchidan 6 m ichkarida — aylana uchdan ~11 m chiqadi */ const c: XY = [p[0] - d[0] * 6, p[1] - d[1] * 6]; out.push({ kind: k, at: c, carriage: circle(c, TURN_R), outer: circle(c, TURN_R + WALK) }); }
      else if (k === 'T') {
        // koʻndalang boʻlak: uchda, oʻqqa tik 12 m, chuqurligi 4 m (uchdan ichkariga)
        const bar = (e: number): XY[] => { const L = TURN_T[0] / 2 + e, D = TURN_T[1] + e; return [[e, -L], [e, L], [-D, L], [-D, -L]].map(([x, y]) => [p[0] + d[0] * x + n[0] * y, p[1] + d[1] * x + n[1] * y] as XY); };
        out.push({ kind: k, at: p, carriage: bar(0), outer: bar(WALK) });
      }
      else {
        const sq = (h: number, f: number): XY[] => { const c: XY = [p[0] + d[0] * (TURN_SQ / 2 - 3), p[1] + d[1] * (TURN_SQ / 2 - 3)]; return [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) => [c[0] + d[0] * x * f + n[0] * y, c[1] + d[1] * x * f + n[1] * y] as XY); };
        out.push({ kind: k, at: p, carriage: sq(TURN_SQ / 2, 1), outer: sq(TURN_SQ / 2 + WALK, 1) });
      }
    }
  }
  const active = doc.rounds?.some(r => r.network === 1) ? doc.streets.map(s => ({
    axis: s.axis.map(fr.toLocal), parts: (doc.profiles?.find(p => p.id === s.profile) ?? profileById(s.profile)).parts,
  })) : [];
  for (const r of doc.rounds ?? []) {
    const c = fr.toLocal(r.at), R = r.r, K = ROUND[roundKind(r)], isl = Math.min(K.island, Math.max(2, R - 6));
    let network: RoundNetwork | undefined;
    if (r.network === 1) {
      const linked = active.filter(s => s.axis.some((p, i) => i && segD(c, s.axis[i-1], p) <= 3));
      const widths = linked.flatMap(s => s.parts.filter(p => p.k === 'velo').map(p => p.w));
      network = { id: r.id, width: Math.max(0, ...widths), transit: r.transit ?? 'auto',
        publicWay: linked.some(s => s.parts.some(p => p.k === 'avtobus' || p.k === 'tramvay')) };
    }
    const radius = R + WALK + (network?.width ? CYCLE_GAP + network.width : 0);
    out.push({ kind: 'halqa', at: c, carriage: circle(c, R, 40), island: circle(c, isl, 32),
      outer: circle(c, radius, network?.width ? 96 : 40), ...(network ? { network } : {}), ...(K.paint ? { paint: true } : {}) });
  }
  return out;
}

/** Chorrahalar: ≥ 2 loyiha koʻchasi oʻqlari uchrashadigan nuqtalar (aylanma qoʻyish uchun nomzodlar) */
export function junctions(doc: Project): XY[] {
  const ax = connectedAxes(doc), out: XY[] = [];
  const add = (p: XY) => { if (!out.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < 8)) out.push(p); };
  // oʻq nuqtasi (uchi yoki burilishi) boshqa oʻq ustida: kesmalar aynan nuqtada tegadi, pastdagi kesishuv hisobi buni koʻrmaydi
  ax.forEach((A, i) => A.forEach(p => { if (ax.some((B, j) => j !== i && B.some((q, k) => k + 1 < B.length && segD(p, q, B[k + 1]) <= 2))) add(p); }));
  // oʻqlar kesishuvi (X chorraha)
  for (let i = 0; i < ax.length; i++) for (let j = i + 1; j < ax.length; j++) for (let k = 0; k + 1 < ax[i].length; k++) for (let m = 0; m + 1 < ax[j].length; m++) {
    const a = ax[i][k], b = ax[i][k + 1], c = ax[j][m], d = ax[j][m + 1], den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(den) < 1e-9) continue;
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
    if (t > 0 && t < 1 && u > 0 && u < 1) add([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/**
 * Sahnada bosiladigan tugunlar (22.12): koʻcha uchlari va chorrahalar — burilish joyi va aylanma shu yerda tanlanadi (ui/kochatugun.ts).
 * Berk boʻlmay qolgan uchda belgi, chorrahasi yoʻqolgan joyda aylanma turgan boʻlsa — ular ham tugun, aks holda olib tashlab boʻlmaydi.
 * id: uch — koʻcha va uchi; chorraha — joyi (aylanma qoʻyilsa ham oʻzgarmaydi). half — koʻcha kengligining yarmi, m.
 */
export type StNode = { id: string; p: XY; half: number } & ({ t: 'end'; sid: string; end: 'a' | 'b'; len: number; dead: boolean; has?: EndKind; narrow?: boolean } | { t: 'jn'; sids: string[]; round?: Round });
export function streetNodes(doc: Project): StNode[] {
  const fr = frame(doc.origin), half = (s: Street): number => profileWidth(profileById(s.profile)) / 2, by = new Map(doc.streets.map(s => [s.id, s])), out: StNode[] = [];
  for (const e of deadEnds(doc)) out.push({ t: 'end', id: `u:${e.sid}:${e.end}`, sid: e.sid, end: e.end, p: e.p, half: half(by.get(e.sid)!), len: e.len, dead: true, has: e.has, narrow: e.narrow });
  for (const s of doc.streets) for (const end of ['a', 'b'] as const) {
    const id = `u:${s.id}:${end}`; if (!s.ends?.[end] || s.axis.length < 2 || out.some(n => n.id === id)) continue;
    out.push({ t: 'end', id, sid: s.id, end, p: fr.toLocal(end === 'a' ? s.axis[0] : s.axis[s.axis.length - 1]), half: half(s), len: 0, dead: false, has: s.ends[end] });
  }
  const rounds = (doc.rounds ?? []).map(r => ({ r, p: fr.toLocal(r.at) })), band = new Set<string>();
  const add = (p: XY, id: string, round?: Round): void => {
    const st = doc.streets.filter(s => { const a = s.axis.map(fr.toLocal); return a.some((q, k) => k + 1 < a.length && segD(p, q, a[k + 1]) <= 8); });
    out.push({ t: 'jn', id, p, sids: st.map(s => s.id), half: Math.max(6, ...st.map(half)), ...(round ? { round } : {}) });
  };
  for (const p of junctions(doc)) { const r = rounds.find(q => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < 8); if (r) band.add(r.r.id); add(p, `c:${Math.round(p[0])}:${Math.round(p[1])}`, r?.r); }
  for (const q of rounds) if (!band.has(q.r.id)) add(q.p, `r:${q.r.id}`, q.r);
  return out;
}
