/**
 * Hovlidagi ochiq (yer usti) joylarni mustaqil tekshirish (hovli_joylari.test.ts): rejani tuzgan kodga tayanmaydi, chizilgan shakllarni toʻrga
 * tushirib, koʻchadan har joygacha yoʻlni, boshi berk yoʻlakni va meʼyoriy masofalarni oʻzi oʻlchaydi.
 */
import type { XY } from '../../src/core/geo';
import { capCol, RES30 } from '../../src/core/mlpark';
import { cen, deadEnds, dist, edt, Grid, hit, inR, N8, ringD } from './parkyol_check';

export interface YardIn { id: string; /** daha chegarasi (koʻcha shu yerda) */ block: XY[]; /** chekinish chizigʻi */ A: XY[]; blds: { ring: XY[]; /** arka: ostidan oʻtiladi */ pass?: boolean }[]; need: number }
export interface YardPlan { n: number; stalls: XY[][]; /** yoʻlaklar, halqa va kirish yoʻllari, qayrilmalar */ ways: XY[][]; islands: XY[][]; /** aylanib olish joylari */ turns: XY[][]; /** koʻchaga chiqish nuqtalari */ exits: XY[] }

const area = (r: XY[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
const box = (q: XY[]) => { const xs = q.map(p => p[0]), ys = q.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const near = (a: number[], b: number[], t: number) => !(b[0] > a[2] + t || b[2] < a[0] - t || b[1] > a[3] + t || b[3] < a[1] - t);
/** q binoga kiradimi: uchi yoki qirrasi 5 sm dan chuqur */
const inBld = (q: XY[], r: XY[]) => { const n = q.length; for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n], k = Math.max(1, Math.ceil(dist(a, b))); for (let j = 0; j < k; j++) { const p: XY = [a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]; if (inR(p, r) && ringD(p, r) > 0.05) return true; } } return r.some(p => inR(p, q) && ringD(p, q) > 0.05) || inR(cen(q), r); };
const minD = (a: XY[], b: XY[]) => Math.min(...a.map(p => ringD(p, b)), ...b.map(p => ringD(p, a)));
/** eng yaqin chegara qirrasi va undan tashqariga yoʻnalish */
function edgeOf(p: XY, B: XY[]): { i: number; d: number; out: XY; u: XY } {
  let b = { i: 0, d: Infinity }; B.forEach((a, i) => { const c = B[(i + 1) % B.length], l = dist(a, c) || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (c[0] - a[0]) + (p[1] - a[1]) * (c[1] - a[1])) / (l * l))), d = dist(p, [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]); if (d < b.d) b = { i, d }; });
  const a = B[b.i], c = B[(b.i + 1) % B.length], l = dist(a, c) || 1, u: XY = [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; let out: XY = [u[1], -u[0]];
  if (inR([p[0] + out[0] * 0.5, p[1] + out[1] * 0.5], B)) out = [-out[0], -out[1]];
  return { ...b, out, u };
}
/** joy oldi: yoʻlga qaragan qirra oʻrtasi, tashqariga yoʻnalish va yoʻlgacha masofa (qiya va parallel joylarda ham) */
function mouthOf(q: XY[], ways: XY[][]): { m: XY; n: XY; s: number } | null {
  const c = cen(q), E = q.map((a, i) => { const b = q[(i + 1) % q.length], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = dist(c, m) || 1; return { m, n: [(m[0] - c[0]) / l, (m[1] - c[1]) / l] as XY, l: dist(a, b) }; }).sort((a, b) => a.l - b.l);
  for (const s of [0.5, 1.1, 1.7]) for (const e of E) if (ways.some(w => inR([e.m[0] + e.n[0] * s, e.m[1] + e.n[1] * s], w))) return { m: e.m, n: e.n, s };
  return null;
}
/** koʻchadan W m eni li yoʻl bilan yetiladigan kataklar */
function flood(B: XY[], P: YardPlan, W: number): (p: XY, r: number) => boolean {
  const g = new Grid([...B.map(p => [p[0] - 6, p[1] - 6] as XY), ...B.map(p => [p[0] + 6, p[1] + 6] as XY)], 0.25), M = new Uint8Array(g.nx * g.ny).fill(1), st0: XY[] = [];
  for (const q of P.ways) g.fill(M, q, 0, 0.06);
  for (const e of P.exits) {
    const { out, u } = edgeOf(e, B), at = (s: number, t: number): XY => [e[0] + out[0] * s + u[0] * t, e[1] + out[1] * s + u[1] * t];
    g.fill(M, [at(-0.4, -3.5), at(5.5, -3.5), at(5.5, 3.5), at(-0.4, 3.5)], 0); st0.push(at(2.5, 0));
  }
  for (const q of [...P.stalls, ...P.islands]) g.fill(M, q, 1);   // koʻkalamzor burchaklar ham yoʻl emas
  const D = edt(M, g.nx, g.ny), need = (W / 2 - 0.13) / g.h, ok = (k: number) => k >= 0 && !M[k] && D[k] >= need, S = new Uint8Array(M.length), q: number[] = [], nb = N8(g.nx);
  for (const p of st0) { const k = g.at(p); if (ok(k) && !S[k]) { S[k] = 1; q.push(k); } }
  while (q.length) { const k = q.pop()!; for (const o of nb) { const j = k + o; if (!S[j] && ok(j)) { S[j] = 1; q.push(j); } } }
  return (p, r) => { const m = Math.ceil(r / g.h), k0 = g.at(p); if (k0 < 0) return false; for (let dj = -m; dj <= m; dj++) for (let di = -m; di <= m; di++) if (di * di + dj * dj <= m * m && S[k0 + dj * g.nx + di]) return true; return false; };
}
/** bir-biriga tutash yoʻllar guruhlari */
function groups(ways: XY[][]): number[] {
  const id = ways.map(() => -1), bx = ways.map(box); let n = 0;
  for (let i = 0; i < ways.length; i++) { if (id[i] >= 0) continue; const st = [i]; id[i] = n; while (st.length) { const k = st.pop()!; for (let j = 0; j < ways.length; j++) if (id[j] < 0 && near(bx[k], bx[j], 0.3) && (hit(ways[k], ways[j], -0.1) || ways[j].some(p => inR(p, ways[k])) || ways[k].some(p => inR(p, ways[j])))) { id[j] = n; st.push(j); } } n++; }
  return id;
}

/** mainW — yoʻlning tekshiriladigan eni (90° modulda 5,5 m; bir tomonlama qiya modulda boʻlak enidan kam) */
export function checkYard(y: YardIn, P: YardPlan, mainW = 5.4): Record<string, string> {
  const bad: Record<string, string> = {}, S = P.stalls, W = P.ways, bs = S.map(box), bw = W.map(box), hard = y.blds.filter(b => !b.pass).map(b => b.ring);
  if (!S.length) return { 'joy yoʻq': 'hovliga joy qoʻyilmadi' };
  const ov = new Map<string, number>(), add = (k: string) => ov.set(k, (ov.get(k) ?? 0) + 1);
  S.forEach((q, i) => {
    for (let j = i + 1; j < S.length; j++) if (near(bs[i], bs[j], 0) && hit(q, S[j])) add('joy ustida joy');
    if (W.some((w, k) => near(bs[i], bw[k], 0) && inBld(q, w) && inBld(w, q))) add('joy ustidan yoʻl');
    if (P.islands.some(w => hit(q, w))) add('joy ustida koʻkalamzor');
    if (y.blds.some(b => inBld(q, b.ring))) add('joy binoda');
  });
  for (const w of W) if (hard.some(b => inBld(w, b))) add('yoʻl bino ichidan');
  if (ov.size) bad['ustma-ust'] = [...ov].map(([k, v]) => `${k}: ${v}`).join(', ');
  const out = [...S.map(q => [q, y.A] as const), ...W.map(q => [q, y.block] as const)].filter(([q, r]) => q.some(p => !inR(p, r) && ringD(p, r) > 0.1)).length; if (out) bad.chegara = `${out} ta shakl tashqarida`;
  // yoʻl: har joy oldiga koʻchadan 3 m eni li yoʻl; kirish yoʻli va yoʻlaklar 5,5 m (ShNQ 2.07.06-24, 106-band)
  const f = S.map(q => mouthOf(q, W)), at = (k: number, s: number): XY => [f[k]!.m[0] + f[k]!.n[0] * (f[k]!.s - 0.5 + s), f[k]!.m[1] + f[k]!.n[1] * (f[k]!.s - 0.5 + s)], r3 = flood(y.block, P, 3), r5 = flood(y.block, P, mainW);
  const no3 = S.filter((_, k) => !f[k] || !r3(at(k, 1.8), 0.75)).length; if (no3) bad.yoʻl = `${no3} joyga koʻchadan yoʻl yoʻq`;
  const no5 = S.filter((_, k) => !f[k] || !r5(at(k, mainW / 2 + 0.2), 1.7)).length; if (no5 && !no3) bad['yoʻl eni'] = `${no5} joygacha yoʻl ${mainW + 0.1} m dan tor`;
  // chiqish: daha chegarasida, burchakdan ≥ 20 m (ShNQ 2.07.01-23, 414-band; burchak chorraha deb olinadi)
  if (!P.exits.length) bad.chiqish = 'koʻchaga chiqish yoʻq';
  else { const e = P.exits.map(p => ({ d: edgeOf(p, y.block).d, c: Math.min(...y.block.map(q => dist(p, q))) })), off = e.filter(x => x.d > 0.3).length, cl = e.filter(x => x.c < 19.9); if (off) bad.chiqish = 'yoʻl koʻchagacha yetmaydi'; else if (cl.length) bad.chiqish = `burchakdan ${Math.min(...cl.map(x => x.c)).toFixed(1)} m`; }
  // boshi berk yoʻlak: 10 m dan uzun boʻlsa, aylanib olish joyi kerak (SHNQ 2.05.07-24, 2-ilova, 2-rasm)
  const G = groups(W); let dead = 0;
  /** ikki chiqishli yoʻl koʻcha orqali halqa: daha atrofidagi koʻcha tasmasi */
  const n = y.block.length, street = y.block.map((a, i): XY[] => { const b = y.block[(i + 1) % n], { out: o, u } = edgeOf([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], y.block), P2 = (p: XY, s: number, t: number): XY => [p[0] + o[0] * s + u[0] * t, p[1] + o[1] * s + u[1] * t], [p, q] = dist(P2(a, 0, 1), b) < dist(a, b) ? [a, b] : [b, a]; return [P2(p, -0.3, -9), P2(q, -0.3, 9), P2(q, 6, 9), P2(p, 6, -9)]; });
  const c0 = cen(y.block), wide = y.block.map((p): XY => { const l = dist(p, c0); return [p[0] + (p[0] - c0[0]) * 20 / l, p[1] + (p[1] - c0[1]) * 20 / l]; });
  for (const g of new Set(G)) { const ws = W.filter((_, i) => G[i] === g), st = S.filter((_, k) => f[k] && ws.some(w => inR(at(k, 0.5), w))); if (!st.length) continue;
    const E = P.exits.filter(p => ws.some(w => ringD(p, w) < 0.6 || inR(p, w))), e = E[0] ?? P.exits[0]; if (!e) continue;
    dead += deadEnds(wide, { stalls: st, aisles: E.length > 1 ? [...ws, ...street] : ws, ramps: [], cores: [], cols: [], turns: P.turns, mouth: { at: e, dir: 0 } }, true).noTurn; }
  if (dead) bad.berk = `${dead} joy boshi berk yoʻlakda, aylanib olish joyi yoʻq`;
  // 30-jadval (418-band): joydan turar binogacha, sigʻim ustuni boʻyicha
  const need = RES30[capCol(P.n)], cl = S.filter(q => y.blds.some(b => minD(q, b.ring) < need - 0.3)).length; if (cl) bad.masofa = `${cl} joy binoga ${need} m dan yaqin`;
  if (P.n !== S.length || P.n > y.need) bad.soni = `aytilgan ${P.n}, chizilgan ${S.length}, talab ${y.need}`;
  const m2 = (area(y.block) - y.blds.reduce((t, b) => t + area(b.ring), 0)) / S.length; if (m2 < 25) bad.yer = `${m2.toFixed(1)} m²/joy`;
  return bad;
}

/** p dan n yoʻnalishda binogacha masofa (lim gacha) */
const toWall = (p: XY, n: XY, hard: XY[][], lim: number) => { let d = 0; while (d < lim && !hard.some(r => inR([p[0] + n[0] * d, p[1] + n[1] * d], r))) d += 0.05; return d; };
/**
 * Yoʻl chetining bino devoriga 1,4 m dan yaqin oʻtgan uzunligi, m — faqat joy yetarli boʻlganda (binolar orasi 8,5 m dan keng: 5,5 m yoʻl va ikki tomonda
 * 1,5 m yoʻlka sigʻadi). Tor oʻtish va uning ikki ogʻzidagi 4 m hisobga kirmaydi.
 */
export function hugs(y: YardIn, P: YardPlan): number {
  const hard = y.blds.filter(b => !b.pass).map(b => b.ring), tor: XY[] = [], bad: XY[] = [];
  P.ways.forEach((w, k) => w.forEach((a, i) => {
    const b = w[(i + 1) % w.length], l = dist(a, b); if (l < 0.5) return; const u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], c = cen(w), s = u[1] * (c[0] - a[0]) - u[0] * (c[1] - a[1]) > 0 ? -1 : 1, n: XY = [u[1] * s, -u[0] * s];
    for (let t = 0.25; t < l; t += 0.5) {
      const p: XY = [a[0] + u[0] * t, a[1] + u[1] * t], o: XY = [p[0] + n[0] * 0.1, p[1] + n[1] * 0.1]; if (!inR(p, y.block) || P.ways.some((q, j) => j !== k && inR(o, q))) continue;
      if (Math.min(...hard.map(r => ringD(p, r))) >= 1.4) continue; const wide = toWall(p, n, hard, 8) + toWall(p, [-n[0], -n[1]], hard, 12); (wide < 8.5 ? tor : bad).push(p);
    }
  }));
  return bad.filter(p => !tor.some(q => dist(p, q) < 4)).length / 2;
}
/** bir-biriga tutash ikki uzun (≥ 8 m) yoʻl orasidagi 0,5–8° li sinish — toʻgʻri yoʻl oʻrniga qiyshiq yoʻl */
export function kinks(P: YardPlan): number {
  const L = P.ways.filter(w => w.length === 4).map(w => { const a = dist(w[0], w[1]), b = dist(w[1], w[2]), [p, q] = a >= b ? [w[0], w[1]] : [w[1], w[2]]; return { w, l: Math.max(a, b), a: Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI }; }).filter(x => x.l >= 8); let n = 0;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const d = Math.abs(((L[i].a - L[j].a) % 180 + 270) % 180 - 90); if (d > 0.5 && d < 8 && minD(L[i].w, L[j].w) < 0.3) n++; }
  return n;
}
