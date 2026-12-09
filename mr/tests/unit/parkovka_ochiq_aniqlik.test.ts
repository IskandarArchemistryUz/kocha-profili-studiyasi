/**
 * Yer usti (ochiq, hovlida) va koʻp qavatli avtoturargoh — aniqlik koʻrsatkichi (09.12.2026, egasi: «endi yer usti, yer yuzi, koʻp
 * qavatli parkinglarni ham qil»). Usul — parkovka_aniqlik (yer osti) bilan bir xil: korpus → mustaqil tekshiruvlar → «toza» ulushi → toʻsiq.
 *
 * Yer usti (generator.placeParking yer_usti tarmogʻi bilan bir xil oqim: 30-jadval buferi ustunlar boʻyicha, hovlining 35 % i, trimStalls,
 * parkAccess) — tekshiruvlar:
 *   ustma-ust — joy boshqa joy, boʻlak, kirish yoʻli yoki bino bilan kesishmaydi; kontur — hammasi kvartal ichida;
 *   kirish    — har joyning qisqa tomoni boʻlakka ochiladi; ulanish — har boʻlak kirish yoʻli orqali koʻchaga (kvartal chegarasi) chiqadi;
 *   bufer     — joydan turar binogacha ≥ 30-jadval masofasi (ShNQ 2.07.01-23, 418-band; sigʻim ustuni joylar sonidan);
 *   samara    — joyga ≤ 30 m² (modul brutto × 1,25: boʻlak uchlari, kirish yoʻli — ANDOZA).
 * Koʻp qavatli (mlpark.mlParking) — tekshiruvlar:
 *   ustma-ust, kontur (parsel ichida, chekinish ≥ 3 m), kirish;
 *   rampa     — ikki tasmali rampalar soni ≥ 37-band (rampNeed) va uzunligi ≥ rampLen (41-band: ≤ 18 %);
 *   evak      — har joydan eng yaqin zina-lift tugunigacha ≤ 40 m (1081-band; yoʻlak boʻylab — Manxetten masofasi, TAXMIN);
 *   lift      — liftlar ≥ liftNeed (34-band: 1-qavatdan yuqoridagi har 100 joyga lift; liftlar — MlPark.lifts, tugunda ML.liftsPerCore — ANDOZA);
 *   burilish  — boʻlakdan koʻndalang boʻlakka 6,2 m radius (1-ilova, turnOk);
 *   yer       — parselga joy boshiga ≥ 413-band meʼyori (ML_413).
 * Toʻsiq: `fixtures/parkovka/ochiq.expected.json`; yangilash `PARKOVKA_WRITE=1`, hisobot `PARKOVKA_REPORT=fayl`, rasm `PARKOVKA_SVG=papka`.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { layoutStalls, trimStalls, parkAccess, stallGross, type ParkModule } from '../../src/core/parking';
import { mlParking, rampNeed, rampLen, liftNeed, need413, t30Need, capCol, COL_MAX, ML, type MlPark } from '../../src/core/mlpark';
import { turnOk, EVAC_MAX } from '../../src/core/parkplan';
import type { XY } from '../../src/core/geo';

const ENV = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const EXP = new URL('../fixtures/parkovka/ochiq.expected.json', import.meta.url);

const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inR = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const area = (r: XY[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
function segD(p: XY, a: XY, b: XY): number { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
const ringD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, segD(p, r[i], r[(i + 1) % r.length])); return d; };
/** qavariq koʻpburchaklar ichkarisi kesishadimi (SAT); tol < 0 — |tol| masofagacha yaqin */
function hit(a: XY[], b: XY[], tol = 0.02): boolean {
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], l = dist(p, q) || 1, n: XY = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
    const A = a.map(x => x[0] * n[0] + x[1] * n[1]), B = b.map(x => x[0] * n[0] + x[1] * n[1]);
    if (Math.max(...A) <= Math.min(...B) + tol || Math.max(...B) <= Math.min(...A) + tol) return false;
  }
  return true;
}
/** qavariq boʻlmagan bino bilan: uchlar ichida yoki qirralar kesishadi */
const hitPoly = (q: XY[], r: XY[]) => q.some(p => inR(p, r) && ringD(p, r) > 0.05) || r.some(p => inR(p, q)) || inR(cen(q), r);
const minD = (a: XY[], b: XY[]) => Math.min(...a.map(p => ringD(p, b)), ...b.map(p => ringD(p, a)));
const box = (q: XY[]) => { const xs = q.map(p => p[0]), ys = q.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const near = (a: XY[], b: XY[], t: number) => { const x = box(a), y = box(b); return !(y[0] > x[2] + t || y[2] < x[0] - t || y[1] > x[3] + t || y[3] < x[1] - t); };
/** joy qisqa tomoni oʻrtasidan joy oʻqi boʻylab tashqariga 0,5–2,0 m da — boʻlak (yoki kirish yoʻli); burchakli joyda qator uchburchagi oʻtiladi */
function opens(q: XY[], ways: XY[][]): boolean {
  const c0 = cen(q);
  for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length]; if (dist(a, b) > 3) continue;
    const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = dist(m, c0) || 1;
    for (const t of [0.5, 1, 1.5, 2]) { const p: XY = [m[0] + (m[0] - c0[0]) / l * t, m[1] + (m[1] - c0[1]) / l * t]; if (ways.some(r => inR(p, r))) return true; }
  }
  return false;
}
/** koʻchaga chiqa olmaydigan boʻlaklar soni: tarmoq (0,3 m gacha tegish) kvartal chegarasiga (≤ 1 m) yetadigan qismlardan boshlab */
function connected(ws: XY[][], A: XY[]): number {
  if (!ws.length) return 0;
  const st = ws.map((w, i) => w.some(p => ringD(p, A) <= 1) ? i : -1).filter(i => i >= 0), seen = new Set(st);
  while (st.length) { const i = st.pop()!; for (let j = 0; j < ws.length; j++) if (!seen.has(j) && near(ws[i], ws[j], 0.4) && hit(ws[i], ws[j], -0.3)) { seen.add(j); st.push(j); } }
  return ws.length - seen.size;
}

// ---------- korpus ----------
const rect = (L: number, D: number, x0 = 0, y0 = 0): XY[] => [[x0, y0], [x0 + L, y0], [x0 + L, y0 + D], [x0, y0 + D]];
const rot = (r: XY[], deg: number, c: XY = cen(r)): XY[] => { const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); return r.map(p => [c[0] + (p[0] - c[0]) * cs - (p[1] - c[1]) * sn, c[1] + (p[0] - c[0]) * sn + (p[1] - c[1]) * cs] as XY); };
const ell = (a: number, b: number, w: number): XY[] => [[0, 0], [a, 0], [a, w], [w, w], [w, b], [0, b]];
const trap = (a: number, b: number, h: number): XY[] => [[0, 0], [a, 0], [(a + b) / 2, h], [(a - b) / 2, h]];
const rounded = (L: number, D: number, R: number): XY[] => { const out: XY[] = [[0, 0], [L - R, 0]]; for (let k = 1; k < 8; k++) { const t = -Math.PI / 2 + k * Math.PI / 16; out.push([L - R + R * Math.cos(t), R + R * Math.sin(t)]); } out.push([L, R], [L, D], [0, D]); return out; };
function bldsFor(kind: string, A: XY[]): XY[][] {
  const [x0, y0, x1, y1] = box(A), W = x1 - x0, H = y1 - y0, d = 15, s = 3;
  if (kind === 'yoq') return [];
  if (kind === 'perimetr') { const n = Math.max(1, Math.floor((W - 2 * s) / 60)), L = (W - 2 * s - (n - 1) * 12) / n, out: XY[][] = []; for (let i = 0; i < n; i++) { out.push(rect(L, d, x0 + s + i * (L + 12), y0 + s)); if (H > 50) out.push(rect(L, d, x0 + s + i * (L + 12), y1 - s - d)); } return out.filter(b => b.every(p => inR(p, A))); }
  if (kind === 'burchak') { const base = bldsFor('perimetr', A), q = rot(rect(Math.min(45, W * 0.4), d, x0 + W * 0.35, y0 + H * 0.45), 25); return [...base, ...(q.every(p => inR(p, A)) ? [q] : [])]; }
  if (kind === 'minora') return [rot(rect(24, 24, x0 + W / 2 - 12, y0 + H / 2 - 12), 15)];
  return [];
}
const SHAPES: [string, XY[]][] = [['r60x40', rect(60, 40)], ['r100x70', rect(100, 70)], ['r150x120', rect(150, 120)], ['tor120x18', rect(120, 18)], ['L120x100', ell(120, 100, 40)], ['trap140', trap(140, 80, 80)], ['egri150x110', rounded(150, 110, 60)], ['qiya100x80', rot(rect(100, 80), 30, [50, 40])]];

// ---------- yer usti ----------
type SRow = { id: string; n: number; m2: number; bad: Record<string, string> };
const S_CHECKS = ['ustma-ust', 'kontur', 'kirish', 'ulanish', 'bufer', 'samara'] as const;
function surface(A: XY[], blds: XY[][], mod: ParkModule) {
  // generator.placeParking (yer_usti) bilan bir xil: bufer — 30-jadval (turar, +0,5 m), sigʻim — hovlining 35 % i
  const free = Math.max(0, area(A) - blds.reduce((s, b) => s + area(b), 0)), want = Math.floor(free * 0.35 / stallGross(mod));
  const buf = (c: number) => (t30Need('turar', true, c) ?? 3) + 0.5;
  let L = layoutStalls(A, blds.map(b => ({ ring: b, buf: buf(0) })), mod), n = Math.min(L.n, want, COL_MAX[0]);
  for (let c = 1; c < COL_MAX.length && n >= COL_MAX[c - 1] && want > COL_MAX[c - 1]; c++) { const Lc = layoutStalls(A, blds.map(b => ({ ring: b, buf: buf(c) })), mod), nc = Math.min(Lc.n, want, COL_MAX[c]); if (nc > n) { L = Lc; n = nc; } else break; }
  const K = trimStalls(L, n, A), acc = parkAccess(K, A, blds);
  return { K, acc };
}
function sCheck(A: XY[], blds: XY[][], mod: ParkModule, K: ReturnType<typeof trimStalls>, acc: ReturnType<typeof parkAccess>): Record<string, string> {
  const bad: Record<string, string> = {}, S = K.stalls, Ai = K.aisles, lanes = acc?.lanes ?? [], ways = [...Ai, ...lanes];
  let ov = 0; const ok2: Record<string, number> = {};
  for (let i = 0; i < S.length; i++) {
    for (let j = i + 1; j < S.length; j++) if (near(S[i], S[j], 0) && hit(S[i], S[j])) { ov++; ok2.joy = (ok2.joy ?? 0) + 1; }
    for (const w of ways) if (near(S[i], w, 0) && hit(S[i], w)) { ov++; ok2['boʻlak'] = (ok2['boʻlak'] ?? 0) + 1; }
    for (const b of blds) if (hitPoly(S[i], b)) { ov++; ok2.bino = (ok2.bino ?? 0) + 1; }
  }
  for (const w of lanes) for (const b of blds) if (hitPoly(w, b)) { ov++; ok2['yoʻl-bino'] = (ok2['yoʻl-bino'] ?? 0) + 1; }
  if (ov) bad['ustma-ust'] = Object.entries(ok2).map(([k, v]) => `${k} ${v}`).join(', ');
  const out = [...S, ...Ai, ...lanes].filter(q => q.some(p => !inR(p, A) && ringD(p, A) > 0.05)).length;
  if (out) bad.kontur = `${out} ta tashqarida`;
  const na = S.filter(q => !opens(q, ways)).length; if (na) bad.kirish = `${na} joy boʻlakka chiqmaydi`;
  if (Ai.length) { const parts = connected(ways, A); if (parts || !acc) bad.ulanish = `${parts} boʻlak ajralgan${acc ? '' : ', koʻchaga chiqish yoʻq'}`; }
  const c = capCol(S.length), need = t30Need('turar', true, c) ?? 0; let nb = 0;
  for (const q of S) if (blds.some(b => minD(q, b) < need - 0.3)) nb++;
  if (nb) bad.bufer = `${nb} joy binoga < ${need} m (30-jadval, ${S.length} joy)`;
  const m2 = S.length ? (S.length * stallGross(mod) + Ai.reduce((t, q) => t + area(q), 0) * 0 + lanes.reduce((t, q) => t + area(q), 0)) / S.length : Infinity;
  if (m2 > stallGross(mod) * 1.25) bad.samara = `${m2.toFixed(1)} m²/joy`;
  return bad;
}
function measureS(): { rows: SRow[]; clean: number; total: number; pct: number; by: Record<string, number> } {
  const rows: SRow[] = [];
  for (const [sid, A] of SHAPES) for (const bk of ['yoq', 'perimetr', 'burchak', 'minora']) for (const mod of ['p90', 'p60'] as ParkModule[]) {
    const blds = bldsFor(bk, A); if (bk !== 'yoq' && !blds.length) continue;
    const id = `${sid}/${bk}/${mod}`, { K, acc } = surface(A, blds, mod);
    const bad = K.n ? sCheck(A, blds, mod, K, acc) : { samara: 'joy yoʻq' };
    rows.push({ id, n: K.n, m2: K.n ? Math.round((area(A) - blds.reduce((s, b) => s + area(b), 0)) / K.n * 10) / 10 : 0, bad });
    if (ENV.PARKOVKA_SVG && (!ENV.PARKOVKA_ONLY || new RegExp(ENV.PARKOVKA_ONLY).test(id))) svg(id, A, blds, { stalls: K.stalls, aisles: [...K.aisles, ...(acc?.lanes ?? [])], ramps: [], cores: [] }, bad);
  }
  const by = Object.fromEntries(S_CHECKS.map(k => [k, rows.filter(r => r.bad[k]).length]));
  const clean = rows.filter(r => !Object.keys(r.bad).length).length;
  return { rows, clean, total: rows.length, pct: Math.round(clean / rows.length * 1000) / 10, by };
}

// ---------- koʻp qavatli ----------
const M_CHECKS = ['ustma-ust', 'kontur', 'kirish', 'rampa', 'evak', 'lift', 'burilish', 'yer'] as const;
function mCheck(ring: XY[], m: MlPark): Record<string, string> {
  const bad: Record<string, string> = {}, { stalls: S, aisles: Ai, ramps: R, cores: C } = m;
  let ov = 0;
  for (let i = 0; i < S.length; i++) { for (let j = i + 1; j < S.length; j++) if (near(S[i], S[j], 0) && hit(S[i], S[j])) ov++; for (const o of [...Ai, ...R, ...C]) if (near(S[i], o, 0) && hit(S[i], o)) ov++; }
  if (ov) bad['ustma-ust'] = `${ov} ta kesishish`;
  const out = [...S, ...Ai, ...R, ...C].filter(q => q.some(p => !inR(p, ring) || ringD(p, ring) < ML.setback - 0.05)).length;
  if (out) bad.kontur = `${out} ta element parseldan / chekinishdan tashqarida`;
  const na = S.filter(q => !opens(q, [...Ai, ...R])).length; if (na) bad.kirish = `${na} joy boʻlakka chiqmaydi`;
  // rampa: ikki tasmali (ikki boʻlak toʻrtburchak = bitta rampa), uzunligi
  const nR = Math.round(R.length / 2), need = Math.max(1, rampNeed(m.spaces).two), rl = R.length ? Math.max(...R.map(q => Math.max(dist(q[0], q[1]), dist(q[1], q[2])))) : 0;
  if (nR < need || rl < rampLen() - 0.05) bad.rampa = `${nR}/${need} ikki tasmali rampa, uzunligi ${rl.toFixed(1)} / ${rampLen().toFixed(1)} m`;
  // evak: Manxetten (joy markazidan tugun markazigacha, binoning oʻz oʻqlarida)
  const a = Math.atan2(m.ring[1][1] - m.ring[0][1], m.ring[1][0] - m.ring[0][0]), U: XY = [Math.cos(a), Math.sin(a)], V: XY = [-U[1], U[0]];
  const man = (p: XY, q: XY) => Math.abs((p[0] - q[0]) * U[0] + (p[1] - q[1]) * U[1]) + Math.abs((p[0] - q[0]) * V[0] + (p[1] - q[1]) * V[1]);
  const ev = S.length && C.length ? Math.max(...S.map(q => Math.min(...C.map(k => man(cen(q), cen(k)))))) : 0;
  if (ev > EVAC_MAX) bad.evak = `${ev.toFixed(1)} m > 40 m`;
  const ln = liftNeed(m.spaces - (m.perFloor[0] ?? 0)), nl = m.lifts ?? C.length; if (nl < ln) bad.lift = `${nl} lift (${C.length} tugun) / ${ln} kerak`;
  const aw = Math.min(...Ai.map(q => Math.min(dist(q[0], q[1]), dist(q[1], q[2]))));
  if (!turnOk(aw, aw)) bad.burilish = `boʻlak ${aw.toFixed(1)} m`;
  const per = area(ring) / Math.max(1, m.spaces); if (per < need413(m.levels) - 1e-6) bad.yer = `${per.toFixed(1)} < ${need413(m.levels)} m²/joy (413-band)`;
  return bad;
}
const M_SHAPES: [string, XY[]][] = [['r40x60', rect(40, 60)], ['r50x80', rect(50, 80)], ['r60x100', rect(60, 100)], ['r35x120', rect(35, 120)], ['r80x80', rect(80, 80)], ['trap70', trap(90, 50, 60)], ['qiya50x90', rot(rect(50, 90), 30, [25, 45])], ['L80x70', ell(80, 70, 35)]];
type MRow = { id: string; n: number; bad: Record<string, string> };
function measureM(): { rows: MRow[]; clean: number; total: number; pct: number; by: Record<string, number> } {
  const rows: MRow[] = [];
  for (const [sid, ring] of M_SHAPES) for (const lv of [2, 3, 4, 5]) {
    const id = `${sid}/${lv}q`, m = mlParking(ring, lv);
    const bad = m ? mCheck(ring, m) : { kontur: 'sigʻmadi' };
    rows.push({ id, n: m?.spaces ?? 0, bad });
    if (m && ENV.PARKOVKA_SVG && (!ENV.PARKOVKA_ONLY || new RegExp(ENV.PARKOVKA_ONLY).test(id))) svg(id, ring, [], m, bad);
  }
  const by = Object.fromEntries(M_CHECKS.map(k => [k, rows.filter(r => r.bad[k]).length]));
  const clean = rows.filter(r => !Object.keys(r.bad).length).length;
  return { rows, clean, total: rows.length, pct: Math.round(clean / rows.length * 1000) / 10, by };
}

function svg(id: string, A: XY[], blds: XY[][], P: { stalls: XY[][]; aisles: XY[][]; ramps: XY[][]; cores: XY[][] }, bad: Record<string, string>): void {
  const xs = A.map(p => p[0]), ys = A.map(p => p[1]), x0 = Math.min(...xs) - 3, y0 = Math.min(...ys) - 3, W = Math.max(...xs) - x0 + 3, H = Math.max(...ys) - y0 + 3, k = Math.min(8, 1100 / W);
  const pg = (q: XY[], f: string, st = 'none') => `<polygon points="${q.map(p => `${((p[0] - x0) * k).toFixed(1)},${((H - (p[1] - y0)) * k + 24).toFixed(1)}`).join(' ')}" fill="${f}" stroke="${st}" stroke-width="0.6"/>`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${(W * k).toFixed(0)}" height="${(H * k + 30).toFixed(0)}"><rect width="100%" height="100%" fill="white"/>` + pg(A, '#f4f4f4', '#c00');
  for (const q of blds) s += pg(q, '#e8d8f0', '#c0f');
  for (const q of P.aisles) s += pg(q, '#dde6ef', '#9ab');
  for (const q of P.stalls) s += pg(q, '#fff', '#456');
  for (const q of P.ramps) s += pg(q, '#e8b84a', '#a70');
  for (const q of P.cores) s += pg(q, '#444');
  s += `<text x="6" y="17" font-size="14" font-family="sans-serif">${id}: ${P.stalls.length} joy · ${Object.entries(bad).map(([k2, v]) => `${k2}: ${v}`).join(' · ') || 'toza'}</text></svg>`;
  fs.mkdirSync(ENV.PARKOVKA_SVG, { recursive: true }); fs.writeFileSync(`${ENV.PARKOVKA_SVG}/${id.replace(/\//g, '_')}.svg`, s);
}

describe('yer usti va koʻp qavatli avtoturargoh aniqligi (09.12)', () => {
  it('toʻsiq: aniqlik pasaymaydi, hech bir tekshiruv yomonlashmaydi', () => {
    const s = measureS(), m = measureM();
    if (ENV.PARKOVKA_REPORT) {
      const L: string[] = ['# yer usti'];
      for (const r of s.rows) L.push(`${r.id.padEnd(28)} ${String(r.n).padStart(4)} joy ${String(r.m2).padStart(6)} m²  ${Object.entries(r.bad).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'toza'}`);
      L.push(`yer usti: ${s.pct} % (${s.clean}/${s.total}) ${JSON.stringify(s.by)}`, '# koʻp qavatli');
      for (const r of m.rows) L.push(`${r.id.padEnd(28)} ${String(r.n).padStart(4)} joy  ${Object.entries(r.bad).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'toza'}`);
      L.push(`koʻp qavatli: ${m.pct} % (${m.clean}/${m.total}) ${JSON.stringify(m.by)}`);
      fs.writeFileSync(ENV.PARKOVKA_REPORT, L.join('\n') + '\n');
    }
    const cur = { usti: { pct: s.pct, clean: s.clean, total: s.total, by: s.by }, kop: { pct: m.pct, clean: m.clean, total: m.total, by: m.by } };
    if (ENV.PARKOVKA_WRITE || !fs.existsSync(EXP)) { fs.writeFileSync(EXP, JSON.stringify(cur, null, 1) + '\n'); return; }
    const exp = JSON.parse(fs.readFileSync(EXP, 'utf8'));
    for (const [k, M] of [['usti', s], ['kop', m]] as const) {
      expect(M.total).toBe(exp[k].total); expect(M.pct).toBeGreaterThanOrEqual(exp[k].pct);
      for (const c of Object.keys(M.by)) expect({ [k + ':' + c]: M.by[c] }).toEqual({ [k + ':' + c]: Math.min(M.by[c], exp[k].by[c] ?? 0) });
    }
  }, 600000);
});
