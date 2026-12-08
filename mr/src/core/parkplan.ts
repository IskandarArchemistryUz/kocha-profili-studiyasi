/**
 * Yer osti va stilobat avtoturargohining tipik sathi rejasi (08.12, egasi: «parkovkalarni boʻlinishi chiziqlar bilan koʻrsatish —
 * yer usti, yer osti, stilobat, koʻp qavatli»). Avval sigʻim taxminiy edi: kvartalga sigʻadigan joylar × 0,8 (rampa, tugunlar,
 * ustunlar uchun −20 %). Endi joylar, boʻlaklar, rampa, zina-lift tugunlari va ustunlar haqiqatan joylashtiriladi va sigʻim
 * chizilgan joylardan sanaladi.
 *
 * NORMA: joy 5,5 × 2,5 m (SHNQ 2.05.07-24, 1-ilova 4-izoh); rampalar soni — 37-band (mlpark.rampNeed); rampa yurish qismi ≥ 3,5 m,
 *  toʻgʻri rampa ≤ 18 % (41-band); nogironlar joylari ≥ 5 % (ShNQ 2.07.01-23, 411-band), yer ostida — yuqoridan 1-sathda,
 *  kirish yoki lift yonida (SHNQ 2.05.07-24, 255-band).
 * ANDOZA / TALQIN: ustun 0,5 × 0,5 m har 3 joydan keyin (qadam 3 × 2,5 + 0,5 = 8,0 m — misollar tahlili, 05.11);
 *  zina-lift tuguni — 3 joy oʻrnida (mlpark.ML.coreStalls), kamida 2 ta, har joydan eng yaqin tugungacha ≤ 40 m (TALQIN: evakuatsiya
 *  yoʻli uzunligi to'g'ri chiziqda); rampa — pandus kirishidan (bor boʻlsa) ichkariga, aks holda chegaraga eng yaqin boʻlak uchida;
 *  devor qalinligi 0,3 m (kontur ichkariga).
 */
import type { XY } from './geo';
import { layoutStalls, COL_W, type ParkModule } from './parking';
import { ML, rampLen, rampNeed, pct5 } from './mlpark';

export interface UgPlan { stalls: XY[][]; aisles: XY[][]; ramps: XY[][]; cores: XY[][]; cols: XY[][]; per: number; angle: number }
export const UG_WALL = 0.3, CORE_REACH = 40, CORE_MAX = 16;

const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
const inside = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
function segD(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const ringD = (p: XY, r: XY[]) => { let d = Infinity; for (let i = 0; i < r.length; i++) d = Math.min(d, segD(p, r[i], r[(i + 1) % r.length])); return d; };
/** qavariq toʻrtburchaklar kesishadimi (ajratuvchi oʻq) */
function hit(a: XY[], b: XY[]): boolean {
  for (const P of [a, b]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], n: XY = [q[1] - p[1], p[0] - q[0]], pr = (R: XY[]) => R.map(x => x[0] * n[0] + x[1] * n[1]), A = pr(a), B = pr(b);
    if (Math.max(...A) <= Math.min(...B) + 1e-6 || Math.max(...B) <= Math.min(...A) + 1e-6) return false;
  }
  return true;
}
/** o nuqtadan u yoʻnalishda len uzunlikdagi, eni w toʻrtburchak (oʻqi — u) */
function rectAlong(o: XY, u: XY, len: number, w: number): XY[] {
  const n: XY = [-u[1] * w / 2, u[0] * w / 2], e: XY = [o[0] + u[0] * len, o[1] + u[1] * len];
  return [[o[0] + n[0], o[1] + n[1]], [e[0] + n[0], e[1] + n[1]], [e[0] - n[0], e[1] - n[1]], [o[0] - n[0], o[1] - n[1]]];
}

function planOnce(A: XY[], mod: ParkModule, lanes: 1 | 2, entry?: { at: XY; dir: number }, nRamps = 1): UgPlan | null {
  const L = layoutStalls(A, [], mod, COL_W);
  if (!L.n) return null;
  const stalls = L.stalls.slice(), aisles = L.aisles.slice(), cols = (L.cols ?? []).slice();
  const rl = rampLen(), rw = lanes === 2 ? 2 * ML.lane + ML.sep : ML.lane;
  // rampa: pandus kirishidan ichkariga (−dir), yoki chegaraga eng yaqin boʻlak uchida boʻlak oʻqi boʻylab ichkariga
  // 37-band: 1000 dan ortiq joy — 2 ta ikki tasmali rampa; ikkinchisi birinchisidan ≥ 40 m uzoqda (TALQIN)
  const ramps: XY[][] = [];
  if (entry) { const u: XY = [-Math.cos(entry.dir), -Math.sin(entry.dir)]; ramps.push(rectAlong(entry.at, u, rl, rw)); }
  const cands: { o: XY; u: XY; d: number }[] = [];
  for (const a of aisles) {
    const m0: XY = [(a[0][0] + a[3][0]) / 2, (a[0][1] + a[3][1]) / 2], m1: XY = [(a[1][0] + a[2][0]) / 2, (a[1][1] + a[2][1]) / 2], len = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]);
    if (len < rl + 2 * ML.stallW) continue;
    for (const [o, e] of [[m0, m1], [m1, m0]] as const) cands.push({ o, u: [(e[0] - o[0]) / len, (e[1] - o[1]) / len], d: ringD(o, A) });
  }
  cands.sort((a, b) => a.d - b.d);
  for (const c of cands) {
    if (ramps.length >= nRamps) break;
    if (ramps.some(r => Math.hypot(cen(r)[0] - c.o[0], cen(r)[1] - c.o[1]) < 40)) continue;
    ramps.push(rectAlong(c.o, c.u, rl, rw));
  }
  const ramp = ramps[0] ?? null;
  const free = (q: XY[]) => !ramps.some(r => hit(q, r));
  let S = stalls.filter(free);
  // zina-lift tugunlari: rampadan eng uzoq joydan boshlab, har joy eng yaqin tugundan ≤ CORE_REACH boʻlguncha (kamida 2)
  const cores: XY[][] = [], ctr: XY[] = [], U: XY = [Math.cos(L.angle), Math.sin(L.angle)], V: XY = [-U[1], U[0]];
  const rc = ramp ? cen(ramp) : cen(A);
  const dist = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  for (let k = 0; k < CORE_MAX && S.length > 6; k++) {
    const cs = S.map(cen), far = cs.map(c => ctr.length ? Math.min(...ctr.map(t => dist(c, t))) : dist(c, rc));
    let i = 0; for (let j = 1; j < cs.length; j++) if (far[j] > far[i]) i = j;
    if (k >= 2 && far[i] <= CORE_REACH) break;
    // tugun — tanlangan joy va qatordagi ikki qoʻshnisi oʻrnida (3 joy): mahalliy u, v boʻyicha qamrov
    const q = S[i], lu = q.map(p => p[0] * U[0] + p[1] * U[1]), lv = q.map(p => p[0] * V[0] + p[1] * V[1]);
    const w = Math.max(...lu) - Math.min(...lu), uc = (Math.max(...lu) + Math.min(...lu)) / 2, v0 = Math.min(...lv), v1 = Math.max(...lv);
    const u0 = uc - 1.5 * w, u1 = uc + 1.5 * w, G = (a: number, b: number): XY => [U[0] * a + V[0] * b, U[1] * a + V[1] * b];
    const core = [G(u0, v0), G(u1, v0), G(u1, v1), G(u0, v1)];
    cores.push(core); ctr.push(cs[i]);
    S = S.filter(s => !inside(cen(s), core));
  }
  const keepCol = cols.filter(c => free(c) && !cores.some(k => inside(cen(c), k)));
  return { stalls: S, aisles, ramps, cores, cols: keepCol, per: S.length, angle: L.angle };
}

/**
 * Tipik sath rejasi. A — garaj konturi (mahalliy m), levels — sathlar soni (rampalar soni 37-band boʻyicha: yer ostida barcha sathlar
 * joylari). entry — pandus kirishi (parkentry), boʻlsa rampa undan ichkariga quriladi.
 */
export function ugPlan(A0: XY[], mod: ParkModule = 'p90', levels = 1, entry?: { at: XY; dir: number }, inset?: (r: XY[], d: number) => XY[] | null): UgPlan | null {
  const A = (inset ? inset(A0, UG_WALL) : null) ?? A0;
  let two = planOnce(A, mod, 2, entry);
  if (!two) return null;
  const nr = Math.max(1, rampNeed(two.per * Math.max(1, levels)).two);
  if (nr > 1) two = planOnce(A, mod, 2, entry, nr) ?? two;
  // 37-band: 100 gacha joy — bitta bir tasmali rampa yetadi
  if (rampNeed(two.per * Math.max(1, levels)).two === 0) { const one = planOnce(A, mod, 1, entry); if (one && one.per >= two.per) return one; }
  return two;
}

/**
 * Razmetka chiziqlari: har joyning boʻlakka qaragan tomoni ochiq (yopiq toʻrtburchak emas). Boʻlak tomoni — qirra oʻrtasi biror
 * boʻlakka eng yaqin qirra (≤ 0,6 m); boʻlak topilmasa — toʻrtala qirra. Takroriy (qoʻshni joylar umumiy) chiziqlar bir marta.
 */
export function markLines(stalls: XY[][], aisles: XY[][]): [XY, XY][] {
  const out: [XY, XY][] = [], seen = new Set<string>();
  const key = (a: XY, b: XY) => { const k1 = `${a[0].toFixed(1)},${a[1].toFixed(1)}`, k2 = `${b[0].toFixed(1)},${b[1].toFixed(1)}`; return k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1; };
  for (const q of stalls) {
    let open = -1, od = 0.6;
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length], m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      for (const r of aisles) { const d = inside(m, r) ? 0 : ringD(m, r); if (d < od) { od = d; open = i; } }
    }
    for (let i = 0; i < q.length; i++) { if (i === open) continue; const a = q[i], b = q[(i + 1) % q.length], k = key(a, b); if (seen.has(k)) continue; seen.add(k); out.push([a, b]); }
  }
  return out;
}

/** Nogironlar joylari (411-band, ≥ 5 %, kamida 1): maqsad nuqtalariga (tugun, kirish, bino) eng yaqin joylar indekslari */
export function accStalls(stalls: XY[][], targets: XY[], total = stalls.length): number[] {
  const n = Math.min(stalls.length, pct5(total)); if (!n || !targets.length) return [];
  const d = stalls.map((q, i) => { const c = cen(q); return { i, d: Math.min(...targets.map(t => Math.hypot(c[0] - t[0], c[1] - t[1]))) }; });
  return d.sort((a, b) => a.d - b.d).slice(0, n).map(x => x.i);
}

