/**
 * Yer osti / stilobat parkovka rejasi — aniqlik koʻrsatkichi (08.12.2026, egasi: «aniqlikni oshirish maqsadida prototipni ishlab
 * chiqishimiz kerak»). Usul — seksiya_aniqlik bilan bir xil: korpus → har reja uchun mustaqil tekshiruvlar → «toza» ulushi → toʻsiq.
 *
 * Korpus (deterministik): uchastka shakli (toʻgʻri, tor, L, trapetsiya, egri burchak) × binolar (yoʻq, perimetr bir yoʻnalishda,
 * perimetr burchak ostidagi qanot bilan, burilgan minora) × kirish (bor / yoʻq).
 *
 * Reja «toza» = quyidagilarning birortasi buzilmagan:
 *   ustma-ust  — joy boshqa joy, boʻlak, rampa, tugun yoki ustun bilan kesishmaydi;
 *   kontur     — joy, boʻlak, rampa garaj konturi ichida;
 *   kirish     — har joyning qisqa tomoni boʻlakka ochiladi (orqaga 0,5 m — boʻlak);
 *   ulanish    — barcha boʻlaklar bitta tarmoq va rampa unga tutash;
 *   ustun-oraliq — avtomobil kuzovidan (joy eni 2,5 − 1,7 m) ustungacha ≥ 0,5 m (SHNQ 2.05.07-24, 1-ilova 1-izoh);
 *   ustun-oʻq  — bino ostidagi ustunlar shu bino oʻqlarida: yoʻnalishi bino bilan bir, toretsdan karkas qadamiga karrali (ShNQ 2.01.06-25, 34-band — TALQIN);
 *   rampa      — kerakli soni (37-band) bor va kontur ichida (41-band);
 *   evak       — eng uzoq joydan zinagacha ≤ 40 m (1081-band);
 *   burilish   — boʻlakdan boʻlakka 90° burilishda 6,2 m radius sigʻadi (1-ilova);
 *   shaxta     — shaxta boʻlak, rampa yoki bino ostida emas;
 *   lift       — binolarning lift-zina tugunlari (seksiya rejasidan, rulePlan) garajgacha tushadi: joy, boʻlak, rampa, ustun bilan
 *                kesishmaydi va boʻlakka ≤ 3 m da chiqadi (09.12, egasi: «bu yerda liftlar kolonnalar boʻladi»);
 *   prolyot    — binolar konstruktiv toʻri (structGrid, egasi 09.12: «mavjud binolar kolonna prolyotlari») oʻqlari kesishmasidagi
 *                har ustun rejada bor va joy / boʻlak / rampa bilan kesishmaydi; tizim PARKOVKA_SYS (standart monolit), PARKOVKA_TRANSFER=1;
 *                PARKOVKA_AX=1 — rejaga bino toʻri beriladi (bldAxes; standartda — yoʻq, ilova hali bermaydi)
 *   samara     — ≥ 2500 m² sathda joyga ≤ 40 m² (real misollar 25–32 m², `knowledge/claude/parkovka-misollar-tahlil.md`).
 *
 * Toʻsiq: `fixtures/parkovka/aniqlik.expected.json`. Yiqiladi, agar umumiy aniqlik pasaysa yoki biror tekshiruv boʻyicha nuqsonli
 * rejalar soni oshsa. Yaxshilansa: `PARKOVKA_WRITE=1 npx vitest run tests/unit/parkovka_aniqlik`. Hisobot: `PARKOVKA_REPORT=1`.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { ugPlan, turnOk, liftCores, axisPosts, CAR_W, EVAC_MAX, type UgPlan, type BldAxes } from '../../src/core/parkplan';
import { structGrid } from '../../src/core/axes';
import type { ConstructSys } from '../../src/core/doc';
import { rulePlan } from '../../src/core/sectionplan';
import { rampNeed } from '../../src/core/mlpark';
import { inset } from '../../src/core/generator';
import type { XY } from '../../src/core/geo';

const ENV = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const EXP = new URL('../fixtures/parkovka/aniqlik.expected.json', import.meta.url);
const LEVELS = 2;

// ---------- geometriya ----------
const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inR = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const area = (r: XY[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
function segD(p: XY, a: XY, b: XY): number { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
const ringD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, segD(p, r[i], r[(i + 1) % r.length])); return d; };
/** qavariq koʻpburchaklar ichkarisi kesishadimi (SAT), tol — tegish ruxsati, m */
function hit(a: XY[], b: XY[], tol = 0.02): boolean {
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], l = dist(p, q) || 1, n: XY = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
    const A = a.map(x => x[0] * n[0] + x[1] * n[1]), B = b.map(x => x[0] * n[0] + x[1] * n[1]);
    if (Math.max(...A) <= Math.min(...B) + tol || Math.max(...B) <= Math.min(...A) + tol) return false;
  }
  return true;
}
/** qavariq koʻpburchaklar orasidagi masofa (kesishmasa) */
const box = (q: XY[]) => { const xs = q.map(p => p[0]), ys = q.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

// ---------- korpus ----------
const rect = (L: number, D: number, x0 = 0, y0 = 0): XY[] => [[x0, y0], [x0 + L, y0], [x0 + L, y0 + D], [x0, y0 + D]];
const rot = (r: XY[], deg: number, c: XY = cen(r)): XY[] => { const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); return r.map(p => [c[0] + (p[0] - c[0]) * cs - (p[1] - c[1]) * sn, c[1] + (p[0] - c[0]) * sn + (p[1] - c[1]) * cs] as XY); };
const ell = (a: number, b: number, w: number): XY[] => [[0, 0], [a, 0], [a, w], [w, w], [w, b], [0, b]];
const trap = (a: number, b: number, h: number): XY[] => [[0, 0], [a, 0], [(a + b) / 2, h], [(a - b) / 2, h]];
/** egri burchakli (namunadagi kabi): toʻgʻri toʻrtburchak, bir burchagi R radiusli yoy */
const rounded = (L: number, D: number, R: number): XY[] => { const out: XY[] = [[0, 0], [L - R, 0]]; for (let k = 1; k < 8; k++) { const t = -Math.PI / 2 + k * Math.PI / 16; out.push([L - R + R * Math.cos(t), R + R * Math.sin(t)]); } out.push([L, R], [L, D], [0, D]); return out; };

type Case = { id: string; A: XY[]; blds: XY[][]; entry?: { at: XY; dir: number }; shafts: XY[]; cores: XY[][]; axes: BldAxes[] };
const SYS = (ENV.PARKOVKA_SYS ?? 'monolit') as ConstructSys, TRANSFER = !!ENV.PARKOVKA_TRANSFER;
/** bino seksiyalari lift-zina tugunlari va konstruktiv toʻri (generator rejasi, miks 30/40/20/10; 9 qavat, 8 ball) — bir xil bino uchun bir marta */
const memo = new Map<string, { cores: XY[][]; axes: BldAxes[] }>();
function bOf(b: XY[]): { cores: XY[][]; axes: BldAxes[] } {
  const k = JSON.stringify(b.map(p => p.map(v => Math.round(v * 100))));
  let r = memo.get(k);
  if (!r) {
    try {
      const pl = rulePlan(b, [], [0.3, 0.4, 0.2, 0.1]), g = structGrid(b, pl, { sys: SYS, seismic: 8, H: 27, floors: 9 });
      r = { cores: liftCores(pl.sections.length ? pl.sections : [pl], b), axes: g.blocks.map(x => ({ ring: x.ring, U: x.U, xs: x.x.map(a => a.pos), ys: x.y.map(a => a.pos) })) };
    } catch { r = { cores: [], axes: [] }; }
    memo.set(k, r);
  }
  return r;
}
const coresOf = (blds: XY[][]) => blds.flatMap(b => bOf(b).cores), axesOf = (blds: XY[][]) => blds.flatMap(b => bOf(b).axes);
function bldsFor(kind: string, A: XY[]): XY[][] {
  const [x0, y0, x1, y1] = box(A), W = x1 - x0, H = y1 - y0, d = 15, s = 3;
  if (kind === 'yoq') return [];
  if (kind === 'perimetr') {   // ikki qarama-qarshi tomon boʻylab qanotlar (bir yoʻnalishda)
    const n = Math.max(1, Math.floor((W - 2 * s) / 60)), L = (W - 2 * s - (n - 1) * 12) / n, out: XY[][] = [];
    for (let i = 0; i < n; i++) { out.push(rect(L, d, x0 + s + i * (L + 12), y0 + s)); if (H > 50) out.push(rect(L, d, x0 + s + i * (L + 12), y1 - s - d)); }
    return out.filter(b => b.every(p => inR(p, A)));
  }
  if (kind === 'burchak') {   // perimetr + bitta qanot 25° ostida (namunadagi perimetral blok kabi)
    const base = bldsFor('perimetr', A), q = rot(rect(Math.min(45, W * 0.4), d, x0 + W * 0.35, y0 + H * 0.45), 25);
    return [...base, ...(q.every(p => inR(p, A)) ? [q] : [])];
  }
  if (kind === 'minora') return [rot(rect(24, 24, x0 + W / 2 - 12, y0 + H / 2 - 12), 15)];
  return [];
}
function corpus(): Case[] {
  const shapes: [string, XY[]][] = [
    ['r60x40', rect(60, 40)], ['r100x70', rect(100, 70)], ['r150x120', rect(150, 120)], ['r200x90', rect(200, 90)],
    ['tor120x18', rect(120, 18)], ['tor90x33', rect(90, 33)], ['L120x100', ell(120, 100, 40)],
    ['trap140', trap(140, 80, 80)], ['egri150x110', rounded(150, 110, 60)], ['qiya100x80', rot(rect(100, 80), 30, [50, 40])],
  ];
  const out: Case[] = [];
  // jonli namuna (Perimetral blok, yer osti) — haqiqiy generator chiqishi: garaj konturi, binolar, pandus kirishi va shaxtalar
  const nm = JSON.parse(fs.readFileSync(new URL('../fixtures/parkovka/namuna.json', import.meta.url), 'utf8')) as { A: XY[]; blds: XY[][]; entries: { kind: string; at: XY; dir?: number }[] };
  const ramp = nm.entries.find(e => e.kind === 'rampa'), nsh = nm.entries.filter(e => e.kind === 'shaxta').map(e => e.at);
  out.push({ id: 'namuna/perimetral', A: nm.A, blds: nm.blds, shafts: nsh, cores: coresOf(nm.blds), axes: axesOf(nm.blds) });
  if (ramp) out.push({ id: 'namuna/perimetral/kirish', A: nm.A, blds: nm.blds, shafts: nsh, cores: coresOf(nm.blds), axes: axesOf(nm.blds), entry: { at: ramp.at, dir: ramp.dir ?? 0 } });
  for (const [sid, A] of shapes) for (const bk of ['yoq', 'perimetr', 'burchak', 'minora']) {
    const blds = bldsFor(bk, A);
    if (bk !== 'yoq' && !blds.length) continue;
    // kirish: pastki tomon oʻrtasi, tashqariga; shaxtalar — kontur ichida ikki nuqta
    const [x0, y0, x1, y1] = box(A), e0 = A[0], e1 = A[1], m: XY = [(e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2], ang = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]) - Math.PI / 2;
    const sh = ([[x0 + (x1 - x0) * 0.3, y0 + (y1 - y0) * 0.5], [x0 + (x1 - x0) * 0.7, y0 + (y1 - y0) * 0.35]] as XY[]).filter(p => inR(p, A));
    const cores = coresOf(blds), axes = axesOf(blds);
    out.push({ id: `${sid}/${bk}`, A, blds, shafts: sh, cores, axes });
    out.push({ id: `${sid}/${bk}/kirish`, A, blds, shafts: sh, cores, axes, entry: { at: m, dir: ang } });
  }
  return out;
}

// ---------- tekshiruvlar ----------
const CHECKS = ['ustma-ust', 'kontur', 'kirish', 'ulanish', 'ustun-oraliq', 'ustun-oq', 'rampa', 'evak', 'burilish', 'shaxta', 'lift', 'prolyot', 'samara'] as const;
type Check = typeof CHECKS[number];
function check(c: Case, P: UgPlan, A: XY[]): Partial<Record<Check, string>> {
  const bad: Partial<Record<Check, string>> = {};
  const { stalls: S, aisles: Ai, ramps: R, cores: C, cols: K } = P;
  // ustma-ust
  let ov = 0; const ovk: Record<string, number> = {};
  const others = [...Ai.map(q => ['boʻlak', q] as const), ...R.map(q => ['rampa', q] as const), ...C.map(q => ['tugun', q] as const), ...K.map(q => ['ustun', q] as const)];
  for (let i = 0; i < S.length; i++) {
    const bi = box(S[i]);
    for (let j = i + 1; j < S.length; j++) { const bj = box(S[j]); if (bj[0] > bi[2] || bj[2] < bi[0] || bj[1] > bi[3] || bj[3] < bi[1]) continue; if (hit(S[i], S[j])) { ov++; ovk.joy = (ovk.joy ?? 0) + 1; } }
    for (const [nm, o] of others) { const bo = box(o); if (bo[0] > bi[2] || bo[2] < bi[0] || bo[1] > bi[3] || bo[3] < bi[1]) continue; if (hit(S[i], o)) { ov++; ovk[nm] = (ovk[nm] ?? 0) + 1; } }
  }
  if (ov) bad['ustma-ust'] = `${ov} ta kesishish (${Object.entries(ovk).map(([k2, v]) => `${k2} ${v}`).join(', ')})`;
  // kontur
  const outQ = [...S, ...Ai, ...R].filter(q => q.some(p => !inR(p, A) && ringD(p, A) > 0.05)).length;
  if (outQ) bad.kontur = `${outQ} ta element tashqarida`;
  // kirish: qisqa tomon oʻrtasidan 0,5 m tashqariga — boʻlak (yoki rampa yoʻlagi)
  let noAcc = 0;
  for (const q of S) {
    const c0 = cen(q); let ok = false;
    for (let i = 0; i < 4 && !ok; i++) {
      const a = q[i], b = q[(i + 1) % 4]; if (dist(a, b) > 3) continue;
      const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = dist(m, c0) || 1, p: XY = [m[0] + (m[0] - c0[0]) / l * 0.5, m[1] + (m[1] - c0[1]) / l * 0.5];
      ok = Ai.some(r => inR(p, r));
    }
    if (!ok) noAcc++;
  }
  if (noAcc) bad.kirish = `${noAcc} joy boʻlakka chiqmaydi`;
  // ulanish: boʻlaklar grafi (0,3 m gacha tegishi), rampa tutash
  if (Ai.length) {
    const near = (a: XY[], b: XY[]) => hit(a, b, -0.3);
    const seen = new Set([0]), st = [0];
    while (st.length) { const i = st.pop()!; for (let j = 0; j < Ai.length; j++) if (!seen.has(j) && near(Ai[i], Ai[j])) { seen.add(j); st.push(j); } }
    const parts = Ai.length - seen.size, rOk = !R.length || R.some(r => Ai.some(a => near(r, a)));
    if (parts || !rOk) bad.ulanish = `${parts} boʻlak tarmoqdan ajralgan${rOk ? '' : ', rampa tarmoqqa tutash emas'}`;
  }
  // ustun-oraliq: 1-ilova 1-izoh — avtomobil YON tomonidan ustungacha ≥ 0,5 m. Joy oʻqlarida: ustun joy uzunligi boʻylab yonida boʻlsa —
  // kuzov (eni CAR_W, joy oʻrtasida) chetidan ustungacha ≥ 0,5 m; joy orqasida / oldida — faqat kesishmasin
  const side = (2.5 - CAR_W) / 2; let cg = 0;
  for (const k of K) {
    const ck = cen(k);
    for (const q of S) {
      if (dist(cen(q), ck) > 5) continue;
      const e01 = dist(q[0], q[1]), e12 = dist(q[1], q[2]), [pa, pb] = e01 > e12 ? [q[0], q[1]] : [q[1], q[2]], Lx: XY = [(pb[0] - pa[0]) / Math.max(e01, e12), (pb[1] - pa[1]) / Math.max(e01, e12)], Wx: XY = [-Lx[1], Lx[0]];
      const pr = (R: XY[], ax: XY) => { const v = R.map(p => p[0] * ax[0] + p[1] * ax[1]); return [Math.min(...v), Math.max(...v)]; };
      const [ql0, ql1] = pr(q, Lx), [kl0, kl1] = pr(k, Lx), [qw0, qw1] = pr(q, Wx), [kw0, kw1] = pr(k, Wx);
      const lOv = Math.min(ql1, kl1) - Math.max(ql0, kl0), bw0 = qw0 + side, bw1 = qw1 - side, gapW = Math.max(kw0 - bw1, bw0 - kw1);
      if (lOv > 0.02 && gapW < 0.5 - 0.02) cg++;
    }
  }
  if (cg) bad['ustun-oraliq'] = `${cg} joyda kuzov yonidan ustungacha < 0,5 m`;
  // ustun-oʻq: bino ostidagi har ustun — bino toʻri oʻqlari kesishmasida (structGrid; ≤ 0,35 m)
  const posts = axisPosts(c.axes, TRANSFER).filter(q => inR(cen(q), A) && !c.cores.some(k => inR(cen(q), k))), pc = posts.map(cen);
  let ax = 0, under = 0;
  for (const k of K) { const ck = cen(k); if (!c.blds.some(b => inR(ck, b) && ringD(ck, b) > 0.6)) continue; under++; if (!pc.some(p => dist(p, ck) <= 0.35)) ax++; }
  if (ax) bad['ustun-oq'] = `${ax} / ${under} ustun bino oʻqlari kesishmasida emas`;
  // prolyot: bino toʻri ustunlari rejada bor va joy / boʻlak / rampa bilan kesishmaydi
  const pk: Record<string, number> = {}; let miss = 0;
  for (const q of posts) {
    if (!K.some(k => dist(cen(k), cen(q)) <= 0.35)) miss++;
    for (const [nm, L] of [['joy', S], ['boʻlak', Ai], ['rampa', R]] as const) if (L.some(o => hit(q, o))) pk[nm] = (pk[nm] ?? 0) + 1;
  }
  if (miss || Object.keys(pk).length) bad.prolyot = `${posts.length} ustundan: ${[...(miss ? [`rejada yoʻq ${miss}`] : []), ...Object.entries(pk).map(([k2, v]) => `${k2} ustida ${v}`)].join(', ')}`;
  // rampa
  const need = Math.max(1, rampNeed(P.per * LEVELS).two + (rampNeed(P.per * LEVELS).two ? 0 : 0));
  if (!P.rampFit || P.nRamps < need || !R.length) bad.rampa = `rampa ${P.nRamps}/${need}${P.rampFit ? '' : ', sigʻmadi'}`;
  // evak
  if (!(P.evac <= EVAC_MAX)) bad.evak = `${P.evac} m`;
  // burilish: boʻlak eni
  // boʻlak eni — toʻrtburchakning kichik tomoni; qisqa ulanish boʻlagi (uzunligi < eni) — katta tomoni eni hisoblanadi
  const aw = Ai.length ? Math.min(...Ai.map(q => { const a1 = dist(q[0], q[1]), a2 = dist(q[1], q[2]); return Math.min(a1, a2) >= 3.5 - 0.05 ? Math.min(a1, a2) : Math.max(a1, a2); })) : 6;
  // bir tasmali oʻtish (3,5 m) asosiy boʻlakka (≥ 6 m) burilsa — turnOk(3,5; 6); undan torroq boʻlak yoki rejadagi ogohlantirish — nuqson
  const wide = Ai.length ? Math.max(...Ai.map(q => Math.min(dist(q[0], q[1]), dist(q[1], q[2])))) : 6;
  if (aw < 3.5 - 0.05 || !turnOk(aw, wide) || P.notes.some(n => n.startsWith('Burilish'))) bad.burilish = `boʻlak ${aw.toFixed(1)} m`;
  // shaxta
  const sb = P.shafts.filter(p => Ai.some(q => inR(p, q)) || R.some(q => inR(p, q)) || c.blds.some(b => inR(p, b))).length;
  if (sb) bad.shaxta = `${sb} shaxta yoʻlak/rampa/bino ostida`;
  // lift: bino lift-zina tugunlari garajgacha tushadi — ustida joy / boʻlak / rampa / ustun yoʻq, boʻlakka ≤ 3 m da chiqadi
  const lk: Record<string, number> = {}; let lAcc = 0;
  const cIn = c.cores.filter(q => inR(cen(q), A));
  for (const q of cIn) {
    for (const [nm, L] of [['joy', S], ['boʻlak', Ai], ['rampa', R], ['ustun', K]] as const) if (L.some(o => hit(q, o))) lk[nm] = (lk[nm] ?? 0) + 1;
    if (!Ai.some(o => hit(q, o, -3)) && !(P.walks ?? []).some(w => hit(w, q, -0.4) && Ai.some(o => hit(w, o, -0.4)))) lAcc++;
  }
  if (Object.keys(lk).length || lAcc) bad.lift = `${cIn.length} tugundan: ${[...Object.entries(lk).map(([k2, v]) => `${k2} ustida ${v}`), ...(lAcc ? [`boʻlakka chiqmaydi ${lAcc}`] : [])].join(', ')}`;
  // samara
  const ar = area(A), m2 = P.per ? ar / P.per : Infinity;
  if (ar >= 2500 && m2 > 40) bad.samara = `${m2.toFixed(1)} m²/joy`;
  return bad;
}

/** koʻrish uchun: PARKOVKA_SVG=papka (PARKOVKA_ONLY=regex) — har reja SVG */
function svg(c: Case, P: UgPlan, bad: Partial<Record<Check, string>>): void {
  const xs = c.A.map(p => p[0]), ys = c.A.map(p => p[1]), x0 = Math.min(...xs) - 3, y0 = Math.min(...ys) - 3, W = Math.max(...xs) - x0 + 3, H = Math.max(...ys) - y0 + 3, k = Math.min(6, 1100 / W);
  const pg = (q: XY[], f: string, st = 'none', o = 1) => `<polygon points="${q.map(p => `${((p[0] - x0) * k).toFixed(1)},${((H - (p[1] - y0)) * k + 24).toFixed(1)}`).join(' ')}" fill="${f}" stroke="${st}" stroke-width="0.6" fill-opacity="${o}"/>`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${(W * k).toFixed(0)}" height="${(H * k + 30).toFixed(0)}"><rect width="100%" height="100%" fill="white"/>` + pg(c.A, '#f4f4f4', '#c00');
  for (const q of P.aisles) s += pg(q, '#dde6ef', '#9ab');
  for (const q of P.stalls) s += pg(q, '#fff', '#456');
  for (const q of P.ramps) s += pg(q, '#e8b84a', '#a70');
  for (const q of P.walks ?? []) s += pg(q, '#cfe8cf', '#6a6');
  for (const q of P.cores) s += pg(q, '#444');
  for (const q of P.cols) s += pg(q, '#000');
  for (const q of c.blds) s += pg(q, 'none', '#c0f');
  for (const q of c.cores) s += pg(q, '#d33', '#900', 0.85);
  for (const q of axisPosts(c.axes, TRANSFER)) s += pg(q, '#f0f', '#a0a');
  for (const p of P.shafts) s += pg([[p[0] - 1, p[1] - 1], [p[0] + 1, p[1] - 1], [p[0] + 1, p[1] + 1], [p[0] - 1, p[1] + 1]], '#2a8', '#063');
  s += `<text x="6" y="17" font-size="14" font-family="sans-serif">${c.id}: ${P.per} joy · evak ${P.evac} m · tugun ${P.cores.length} · ${Object.entries(bad).map(([k2, v]) => `${k2}: ${v}`).join(' · ') || 'toza'}</text></svg>`;
  fs.mkdirSync(ENV.PARKOVKA_SVG, { recursive: true }); fs.writeFileSync(`${ENV.PARKOVKA_SVG}/${c.id.replace(/\//g, '_')}.svg`, s);
}

type Row = { id: string; per: number; m2: number; bad: Partial<Record<Check, string>> };
function measure(): { rows: Row[]; clean: number; total: number; pct: number; by: Record<Check, number>; m2: number } {
  const rows: Row[] = [];
  for (const c of corpus()) {
    const A = inset(c.A, 0.3) ?? c.A;
    const P = ugPlan(c.A, 'p90', LEVELS, { blds: c.blds, avoid: c.blds, seismic: 8, shafts: c.shafts, ...(ENV.PARKOVKA_NOCORE ? {} : { bldCores: c.cores }), ...(ENV.PARKOVKA_AX ? { bldAxes: c.axes, transfer: TRANSFER } : {}), ...(c.entry ? { entry: c.entry } : {}) }, inset);
    if (!P) { rows.push({ id: c.id, per: 0, m2: 0, bad: { samara: 'reja yoʻq' } }); continue; }
    const bad = check(c, P, A);
    rows.push({ id: c.id, per: P.per, m2: Math.round(area(c.A) / Math.max(1, P.per) * 10) / 10, bad });
    if (ENV.PARKOVKA_SVG && (!ENV.PARKOVKA_ONLY || new RegExp(ENV.PARKOVKA_ONLY).test(c.id))) svg(c, P, bad);
  }
  const by = Object.fromEntries(CHECKS.map(k => [k, rows.filter(r => r.bad[k]).length])) as Record<Check, number>;
  const clean = rows.filter(r => !Object.keys(r.bad).length).length, big = rows.filter(r => r.per > 0);
  return { rows, clean, total: rows.length, pct: Math.round(clean / rows.length * 1000) / 10, by, m2: Math.round(big.reduce((s, r) => s + r.m2, 0) / big.length * 10) / 10 };
}

describe('parkovka aniqligi (08.12)', () => {
  it('toʻsiq: aniqlik pasaymaydi, hech bir tekshiruv yomonlashmaydi', () => {
    const M = measure();
    if (ENV.PARKOVKA_REPORT) {
      const L: string[] = []; for (const r of M.rows) L.push(`${r.id.padEnd(28)} ${String(r.per).padStart(4)} joy ${String(r.m2).padStart(5)} m²  ${Object.entries(r.bad).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'toza'}`);
      L.push(`aniqlik ${M.pct} % (${M.clean}/${M.total}), oʻrtacha ${M.m2} m²/joy`, JSON.stringify(M.by)); fs.writeFileSync(ENV.PARKOVKA_REPORT, L.join('\n') + '\n');
    }
    const cur = { pct: M.pct, clean: M.clean, total: M.total, by: M.by, m2: M.m2 };
    if (ENV.PARKOVKA_WRITE || !fs.existsSync(EXP)) { fs.mkdirSync(new URL('.', EXP), { recursive: true }); fs.writeFileSync(EXP, JSON.stringify(cur, null, 1) + '\n'); return; }
    const exp = JSON.parse(fs.readFileSync(EXP, 'utf8'));
    expect(M.total).toBe(exp.total);
    expect(M.pct).toBeGreaterThanOrEqual(exp.pct);
    for (const k of CHECKS) expect({ [k]: M.by[k] }).toEqual({ [k]: Math.min(M.by[k], exp.by[k] ?? 0) });
  }, 600000);
});
