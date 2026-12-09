/**
 * Alohida uchastkadagi ochiq (yer usti) avtoturargoh — aniqlik koʻrsatkichi (09.12.2026, egasi: «yer usti parkovkalarini yaxshilab tahlil
 * qil … real oʻlchamlar, burilish radiuslari toʻgʻri chiqsin; gradusiga qarab, daraxtli interval bilan, qoplamasi beton, gazonli»).
 *
 * Korpus: 8 shakl × 6 variant (90° / 60° / 45° asfalt, 90° daraxt har 6 joyda, 90° daraxt har 4 + yashil tasma + gazon, 60° beton + daraxt
 * har 8) × 2 (boʻsh uchastka / oʻrtada turar bino 30-jadval buferi bilan). Bir xil tekshiruvlar eski yoʻlga (parking.layoutStalls +
 * parkAccess, butun uchastka) va yangi core/openlot ga qoʻllanadi:
 *   ustma-ust — joy joy, yoʻl, orolcha yoki bino bilan kesishmaydi;   kontur — hammasi uchastka ichida;
 *   chekka    — joydan uchastka chegarasigacha ≥ 0,7 m (SHNQ 2.05.07-24, 1-ilova 1-izoh: avtomobil oldi va toʻsiq orasida 0,7 m);
 *   kirish    — har joyning qisqa tomoni yoʻlga ochiladi;   ulanish — har yoʻl boʻlagi koʻchaga (uchastka chegarasi) chiqadi;
 *   tupik     — 90° boʻlakning ulanmagan uchida aylanib olish joyi (2-ilova 2-rasm); qiya (bir tomonlama) boʻlak ikki uchidan ulanadi;
 *   berk      — 09.12 (egasi): har boʻlak ikki uchidan ulangan, berk uch (aylanib olish choʻntagi bilan ham) yoʻq;
 *   burilish  — boʻlakdan yigʻuvchi / halqa yoʻlga 6,2 m radius (1-ilova, turnOk), yoʻl eni ≥ 5,5 m (ShNQ 2.07.06-24, 106-band);
 *   chiqish   — koʻchaga chiqish uchastka burchagidan ≥ 20 m (ShNQ 2.07.01-23, 414-band; burchak — chorraha deb, TAXMIN);
 *   bufer     — joydan turar binogacha ≥ 30-jadval masofasi;   daraxt — variantda N berilsa, qatorda ketma-ket joylar ≤ N;
 *   yer       — uchastka / joylar ≥ 25 m² (413-band; daraxtli variantda ≥ 35 — «koʻkalamzorlarni hisobga olgan holda»).
 * Toʻsiq: fixtures/parkovka/ochiq_lot.expected.json (faqat yangi yoʻl); PARKOVKA_WRITE=1, PARKOVKA_REPORT=fayl, PARKOVKA_SVG=papka.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { openLot, type LotOpts, type OpenLot } from '../../src/core/openlot';
import { lotSvg } from '../../src/core/openlotsvg';
import { layoutStalls, parkAccess, PARK_MOD, type ParkModule } from '../../src/core/parking';
import { t30Need, capCol } from '../../src/core/mlpark';
import { turnOk } from '../../src/core/parkplan';
import type { XY } from '../../src/core/geo';

const ENV = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const EXP = new URL('../fixtures/parkovka/ochiq_lot.expected.json', import.meta.url);

const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inR = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const area = (r: XY[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
function segD(p: XY, a: XY, b: XY): number { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
const ringD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, segD(p, r[i], r[(i + 1) % r.length])); return d; };
function hit(a: XY[], b: XY[], tol = 0.02): boolean {
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], l = dist(p, q) || 1, n: XY = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
    const A = a.map(x => x[0] * n[0] + x[1] * n[1]), B = b.map(x => x[0] * n[0] + x[1] * n[1]);
    if (Math.max(...A) <= Math.min(...B) + tol || Math.max(...B) <= Math.min(...A) + tol) return false;
  }
  return true;
}
const hitPoly = (q: XY[], r: XY[]) => q.some(p => inR(p, r) && ringD(p, r) > 0.05) || r.some(p => inR(p, q)) || inR(cen(q), r);
const minD = (a: XY[], b: XY[]) => Math.min(...a.map(p => ringD(p, b)), ...b.map(p => ringD(p, a)));
const box = (q: XY[]) => { const xs = q.map(p => p[0]), ys = q.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const near = (a: XY[], b: XY[], t: number) => { const x = box(a), y = box(b); return !(y[0] > x[2] + t || y[2] < x[0] - t || y[1] > x[3] + t || y[3] < x[1] - t); };
function opens(q: XY[], ways: XY[][]): boolean {
  const c0 = cen(q);
  for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length]; if (dist(a, b) > 3) continue;
    const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = dist(m, c0) || 1;
    for (const t of [0.5, 1, 1.5, 2]) { const p: XY = [m[0] + (m[0] - c0[0]) / l * t, m[1] + (m[1] - c0[1]) / l * t]; if (ways.some(r => inR(p, r))) return true; }
  }
  return false;
}
function connected(ws: XY[][], A: XY[]): number {
  if (!ws.length) return 0;
  const st = ws.map((w, i) => w.some(p => ringD(p, A) <= 1) ? i : -1).filter(i => i >= 0), seen = new Set(st);
  while (st.length) { const i = st.pop()!; for (let j = 0; j < ws.length; j++) if (!seen.has(j) && near(ws[i], ws[j], 0.4) && hit(ws[i], ws[j], -0.3)) { seen.add(j); st.push(j); } }
  return ws.length - seen.size;
}
/** toʻrtburchakning uzun oʻqi uchlari, eni */
function axis(q: XY[]): { a: XY; b: XY; w: number; u: XY } {
  const e1 = dist(q[0], q[1]), e2 = dist(q[1], q[2]);
  const r = e1 >= e2 ? { a: [(q[0][0] + q[3][0]) / 2, (q[0][1] + q[3][1]) / 2] as XY, b: [(q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2] as XY, w: e2 } : { a: [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2] as XY, b: [(q[3][0] + q[2][0]) / 2, (q[3][1] + q[2][1]) / 2] as XY, w: e1 };
  const l = dist(r.a, r.b) || 1; return { ...r, u: [(r.b[0] - r.a[0]) / l, (r.b[1] - r.a[1]) / l] };
}
/** ketma-ket (uzun qirrasi bilan tegib turgan) joylar zanjirining eng uzuni */
function maxChain(S: XY[][]): number {
  const adj = S.map(() => [] as number[]);
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    if (!near(S[i], S[j], 0.1)) continue;
    // umumiy qirra: ikki uchi 5 sm ichida
    let sh = 0; for (const p of S[i]) if (S[j].some(q => dist(p, q) < 0.05)) sh++;
    if (sh >= 2) { const c = [cen(S[i]), cen(S[j])], d = dist(c[0], c[1]); if (d < 3.2) { adj[i].push(j); adj[j].push(i); } }
  }
  const seen = new Set<number>(); let best = 0;
  for (let i = 0; i < S.length; i++) { if (seen.has(i)) continue; let n = 0; const st = [i]; seen.add(i); while (st.length) { const k = st.pop()!; n++; for (const j of adj[k]) if (!seen.has(j)) { seen.add(j); st.push(j); } } best = Math.max(best, n); }
  return best;
}

// ---------- korpus ----------
const rect = (L: number, D: number, x0 = 0, y0 = 0): XY[] => [[x0, y0], [x0 + L, y0], [x0 + L, y0 + D], [x0, y0 + D]];
const rot = (r: XY[], deg: number, c: XY = cen(r)): XY[] => { const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); return r.map(p => [c[0] + (p[0] - c[0]) * cs - (p[1] - c[1]) * sn, c[1] + (p[0] - c[0]) * sn + (p[1] - c[1]) * cs] as XY); };
const ell = (a: number, b: number, w: number): XY[] => [[0, 0], [a, 0], [a, w], [w, w], [w, b], [0, b]];
const trap = (a: number, b: number, h: number): XY[] => [[0, 0], [a, 0], [(a + b) / 2, h], [(a - b) / 2, h]];
const rounded = (L: number, D: number, R: number): XY[] => { const out: XY[] = [[0, 0], [L - R, 0]]; for (let k = 1; k < 8; k++) { const t = -Math.PI / 2 + k * Math.PI / 16; out.push([L - R + R * Math.cos(t), R + R * Math.sin(t)]); } out.push([L, R], [L, D], [0, D]); return out; };
const SHAPES: [string, XY[]][] = [['r60x40', rect(60, 40)], ['r100x70', rect(100, 70)], ['r150x120', rect(150, 120)], ['tor120x22', rect(120, 22)], ['L120x100', ell(120, 100, 40)], ['trap140', trap(140, 80, 80)], ['egri150x110', rounded(150, 110, 60)], ['qiya100x80', rot(rect(100, 80), 30, [50, 40])]];
export const VARIANTS: [string, LotOpts][] = [
  ['90', { mod: 'p90', trees: 0, cover: 'asfalt' }],
  ['60', { mod: 'p60', trees: 0, cover: 'asfalt' }],
  ['45', { mod: 'p45', trees: 0, cover: 'asfalt' }],
  ['90-daraxt6', { mod: 'p90', trees: 6, cover: 'asfalt' }],
  ['90-tasma-gazon', { mod: 'p90', trees: 4, strip: true, cover: 'gazon' }],
  ['60-beton-daraxt8', { mod: 'p60', trees: 8, cover: 'beton' }],
];
const tower = (A: XY[]): XY[] => { const [x0, y0, x1, y1] = box(A); return rot(rect(18, 18, (x0 + x1) / 2 - 9, (y0 + y1) / 2 - 9), 15); };

type Plan = { stalls: XY[][]; aisles: XY[][]; ways: XY[][]; turns: XY[][]; green: XY[][]; exit: XY | null; oneWay: boolean[] };
const CHECKS = ['ustma-ust', 'kontur', 'chekka', 'kirish', 'ulanish', 'tupik', 'berk', 'burilish', 'chiqish', 'bufer', 'daraxt', 'yer'] as const;
function check(A: XY[], blds: XY[][], P: Plan, o: LotOpts): Record<string, string> {
  const bad: Record<string, string> = {}, S = P.stalls, ways = [...P.aisles, ...P.ways, ...P.turns];
  let ov = 0; const k2: Record<string, number> = {};
  const add = (k: string) => { ov++; k2[k] = (k2[k] ?? 0) + 1; };
  for (let i = 0; i < S.length; i++) {
    for (let j = i + 1; j < S.length; j++) if (near(S[i], S[j], 0) && hit(S[i], S[j])) add('joy');
    for (const w of ways) if (near(S[i], w, 0) && hit(S[i], w)) add('yoʻl');
    for (const g of P.green) if (near(S[i], g, 0) && hit(S[i], g)) add('orolcha');
    for (const b of blds) if (hitPoly(S[i], b)) add('bino');
  }
  for (const w of ways) for (const b of blds) if (hitPoly(w, b)) add('yoʻl-bino');
  if (ov) bad['ustma-ust'] = Object.entries(k2).map(([k, v]) => `${k} ${v}`).join(', ');
  const out = [...S, ...ways].filter(q => q.some(p => !inR(p, A) && ringD(p, A) > 0.05)).length;
  if (out) bad.kontur = `${out} ta tashqarida`;
  const edge = S.filter(q => Math.min(...q.map(p => ringD(p, A))) < 0.7 - 0.02).length;
  if (edge) bad.chekka = `${edge} joy chegaraga < 0,7 m`;
  const na = S.filter(q => !opens(q, ways)).length; if (na) bad.kirish = `${na} joy yoʻlga chiqmaydi`;
  if (P.aisles.length) { const parts = connected(ways, A); if (parts || !P.exit) bad.ulanish = `${parts} boʻlak ajralgan${P.exit ? '' : ', chiqish yoʻq'}`; }
  // tupik: boʻlak uchlari
  let dead = 0, ow = 0, tn = 0, ends = 0;
  P.aisles.forEach((q, i) => {
    const ax = axis(q), others = ways.filter(w => w !== q);
    const endOk = (p: XY, s: number) => { const t: XY = [p[0] + ax.u[0] * s * 0.8, p[1] + ax.u[1] * s * 0.8]; return others.some(w => inR(t, w)); };
    // choʻntak — boʻlak uchidagi katakka tegib turgan boʻsh joy (markazi uchdan ≤ joy chuqurligi/2 + boʻlak/2 + qadam)
    const pocket = (p: XY) => P.turns.some(t => dist(cen(t), p) < 7.5);
    const lo = endOk(ax.a, -1), hi = endOk(ax.b, 1);
    if (P.oneWay[i] && !(lo && hi)) ow++;
    for (const [okE, p] of [[lo, ax.a], [hi, ax.b]] as const) { if (!okE && !pocket(p) && ringD(p, A) > 1) dead++; if (!okE) ends++; }
    // burilish: boʻlak eni → ulanish yoʻli eni
    for (const [okE, p, s] of [[lo, ax.a, -1], [hi, ax.b, 1]] as const) if (okE) { const t: XY = [p[0] + ax.u[0] * s * 0.8, p[1] + ax.u[1] * s * 0.8], w = others.find(x => inR(t, x)); if (w && !turnOk(ax.w, axis(w).w)) tn++; }
  });
  if (dead || ow) bad.tupik = [dead ? `${dead} berk uch aylanib olish joyisiz` : '', ow ? `${ow} bir tomonlama boʻlak bir uchidan ulangan` : ''].filter(Boolean).join(', ');
  // berk: 09.12 (egasi) — qator uchlari qoʻshni boʻlakka ulansin, berk uch (choʻntakli boʻlsa ham) boʻlmasin
  if (ends) bad.berk = `${ends} berk uch`;
  // yoʻl eni: chegaraga tegib turgan boʻlakda — chegara boʻylab oʻlchami (kirish), aks holda qisqa tomoni
  const wOf = (w: XY[]) => { for (let i = 0; i < w.length; i++) { const a = w[i], b = w[(i + 1) % w.length]; if (ringD(a, A) < 0.1 && ringD(b, A) < 0.1 && dist(a, b) > 1) return dist(a, b); } return axis(w).w; };
  const narrow = P.ways.filter(w => wOf(w) < 5.5 - 0.05).length;
  if (tn || narrow) bad.burilish = [tn ? `${tn} burilish R 6,2 m sigʻmaydi` : '', narrow ? `${narrow} yoʻl < 5,5 m` : ''].filter(Boolean).join(', ');
  if (P.exit && Math.min(...A.map(c => dist(c, P.exit!))) < 20 - 0.05) bad.chiqish = `chiqish burchakdan ${Math.min(...A.map(c => dist(c, P.exit!))).toFixed(1)} m`;
  const need = t30Need('turar', true, capCol(S.length)) ?? 0; let nb = 0;
  for (const q of S) if (blds.some(b => minD(q, b) < need - 0.3)) nb++;
  if (nb) bad.bufer = `${nb} joy binoga < ${need} m`;
  if (o.trees) { const mc = maxChain(S); if (mc > o.trees) bad.daraxt = `${mc} joy ketma-ket (≤ ${o.trees})`; }
  const per = S.length ? (area(A) - blds.reduce((t, b) => t + area(b), 0)) / S.length : Infinity, req = o.trees || o.strip ? 35 : 25;
  if (S.length && per < req - 0.05) bad.yer = `${per.toFixed(1)} < ${req} m²/joy`;
  if (!S.length) bad.kirish = 'joy yoʻq';
  return bad;
}
/** bufer ustuni (30-jadval) — joylar soniga qarab: kichigidan boshlab, natija oʻsha ustunga tushguncha */
function withBuf(f: (buf: number) => { n: number } | null) {
  let r: ReturnType<typeof f> = null;
  for (let c = 0; c < 5; c++) { const b = (t30Need('turar', true, c) ?? 3) + 0.5; r = f(b); if (!r || capCol(r.n) <= c) return r; }
  return r;
}
type Row = { id: string; n: number; m2: number; bad: Record<string, string> };
function measure(which: 'eski' | 'yangi', only?: string[]): { rows: Row[]; clean: number; total: number; pct: number; by: Record<string, number>; n: number } {
  const rows: Row[] = [];
  for (const [sid, A] of SHAPES) for (const bk of ['yoq', 'minora']) for (const [vid, o] of VARIANTS) {
    if (only && !only.includes(vid)) continue;
    const blds = bk === 'minora' ? [tower(A)] : [], id = `${sid}/${bk}/${vid}`;
    let P: Plan | null = null, L: OpenLot | null = null;
    if (which === 'yangi') {
      L = withBuf(b => openLot(A, { ...o, obstacles: blds.map(r => ({ ring: r, buf: b })) })) as OpenLot | null;
      if (L) P = { stalls: L.stalls, aisles: L.aisles, ways: [...L.drive, L.entry], turns: L.turns, green: [...L.islands, ...L.strips], exit: L.exit, oneWay: L.oneWay };
    } else {
      const K = withBuf(b => layoutStalls(A, blds.map(r => ({ ring: r, buf: b })), o.mod as ParkModule)) as ReturnType<typeof layoutStalls> | null;
      if (K) { const ais = K.aisles.slice(), acc = parkAccess(K, A, blds); P = { stalls: K.stalls, aisles: ais, ways: acc?.lanes ?? [], turns: [], green: [], exit: acc?.exit ?? null, oneWay: ais.map(() => PARK_MOD[o.mod].deg !== 90 && PARK_MOD[o.mod].deg !== 0) }; }
    }
    const bad = P ? check(A, blds, P, which === 'eski' ? { ...o, trees: 0, strip: false } : o) : { kirish: 'joy yoʻq' };
    const n = P?.stalls.length ?? 0;
    rows.push({ id, n, m2: n ? Math.round(area(A) / n * 10) / 10 : 0, bad });
    if (ENV.PARKOVKA_SVG && L && (!ENV.PARKOVKA_ONLY || new RegExp(ENV.PARKOVKA_ONLY).test(id))) fs.writeFileSync(`${ENV.PARKOVKA_SVG}/${id.replace(/\//g, '_')}.svg`, lotSvg(A, L, { cover: o.cover, title: id, sub: Object.entries(bad).map(([k, v]) => `${k}: ${v}`).join(' · ') || `toza · ${L.n} joy · ${L.m2PerStall.toFixed(1)} m²/joy`, blds }));
  }
  const by = Object.fromEntries(CHECKS.map(k => [k, rows.filter(r => r.bad[k]).length]));
  const clean = rows.filter(r => !Object.keys(r.bad).length).length;
  return { rows, clean, total: rows.length, pct: Math.round(clean / rows.length * 1000) / 10, by, n: rows.reduce((t, r) => t + r.n, 0) };
}

describe('ochiq avtoturargoh (alohida uchastka) — aniqlik', () => {
  it('toʻsiq: aniqlik pasaymaydi, hech bir tekshiruv yomonlashmaydi', () => {
    const y = measure('yangi');
    if (ENV.PARKOVKA_REPORT) {
      const e = measure('eski', ['90', '60', '45']), y3 = { ...y, rows: y.rows.filter(r => /\/(90|60|45)$/.test(r.id)) };
      const L: string[] = ['# yangi (core/openlot)'];
      for (const r of y.rows) L.push(`${r.id.padEnd(34)} ${String(r.n).padStart(4)} joy ${String(r.m2).padStart(6)} m²  ${Object.entries(r.bad).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'toza'}`);
      L.push(`yangi: ${y.pct} % (${y.clean}/${y.total}), ${y.n} joy ${JSON.stringify(y.by)}`, '# eski (layoutStalls + parkAccess), faqat 90/60/45');
      for (const r of e.rows) L.push(`${r.id.padEnd(34)} ${String(r.n).padStart(4)} joy ${String(r.m2).padStart(6)} m²  ${Object.entries(r.bad).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'toza'}`);
      const c3 = y3.rows.filter(r => !Object.keys(r.bad).length).length;
      L.push(`eski: ${e.pct} % (${e.clean}/${e.total}), ${e.n} joy ${JSON.stringify(e.by)}`, `yangi (faqat 90/60/45): ${Math.round(c3 / y3.rows.length * 1000) / 10} % (${c3}/${y3.rows.length}), ${y3.rows.reduce((t, r) => t + r.n, 0)} joy`);
      fs.writeFileSync(ENV.PARKOVKA_REPORT, L.join('\n') + '\n');
    }
    const cur = { pct: y.pct, clean: y.clean, total: y.total, by: y.by };
    if (ENV.PARKOVKA_WRITE || !fs.existsSync(EXP)) { fs.writeFileSync(EXP, JSON.stringify(cur, null, 1) + '\n'); return; }
    const exp = JSON.parse(fs.readFileSync(EXP, 'utf8'));
    expect(y.total).toBe(exp.total); expect(y.pct).toBeGreaterThanOrEqual(exp.pct);
    for (const c of Object.keys(y.by)) expect({ [c]: y.by[c] }).toEqual({ [c]: Math.min(y.by[c], exp.by[c] ?? 0) });
  }, 600000);
});
