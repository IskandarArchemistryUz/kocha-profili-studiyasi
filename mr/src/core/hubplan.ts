/**
 * Uch va undan koʻp qanotli binoning markaz seksiyasi (23.12.2026, egasi «Qayerdan?» albomining qogʻoz nusxasida chizgan qoida: Y 21, 27 va 36 m).
 *
 * Avval bunday bino eski usulga tushardi: choklar markazni kesib oʻtar, 4–6 yadro va qorongʻi uchburchak qoldiqlar chiqardi. Egasining chizmasi:
 *  — yoʻlak hamma qanotning oʻqi boʻylab yurib, markazda uchrashadi;
 *  — bitta qanot (butun yoki bir qismi), markaz va qolgan qanotlarning ichki burchakdan 6 m li boʻlagi — bitta seksiya (QMQ 2.01.03-19, 3.1.1: chiqiq ≤ 6 m);
 *  — yadro ichki burchaklardan birida: liftlar qorongʻi «deltoid» da, zina shu burchak yonidagi fasadda, orasida oynali xoll;
 *  — qolgan ichki burchaklarda ikki kvartira bissektrisa boʻylab uchrashadi yoki bitta kvartira burchakni oʻrab oladi;
 *  — chokdan keyingi boʻlak oʻz seksiyasi.
 *
 * Bu modul faqat geometriya: markaz seksiyasining bitta variantini quradi. Variantlar, tekshirish va qolgan boʻlaklar — sectionplan.starIn da.
 */
import { area, signedArea, type XY } from './geo';
import { mopUnion } from './chainplan';
import { diffK, type RuleApt, type RulePlan, type RuleSection } from './sectionplan';
import { starRing, flatCost, lines, NET, STEP, type AxisOpts, type Star } from './axisplan';

const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]], sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]], mul = (a: XY, k: number): XY => [a[0] * k, a[1] * k];
const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1], cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0];
/** ikki toʻgʻri chiziq kesishuvi: p + u·t va q + w·s */
const meet = (p: XY, u: XY, q: XY, w: XY): XY => add(p, mul(u, cross(sub(q, p), w) / cross(u, w)));
const ccw = (r: XY[]): XY[] => signedArea(r) < 0 ? [...r].reverse() : r;

/**
 * Yadro: qaysi ichki burchakda (gaps raqami), zina qaysi tomonda (0 — shu qanotning chap fasadi, 1 — keyingi qanotning oʻng fasadi), burchakdan zinagacha oynali
 * xoll eni (m; 0 — zina burchakning oʻzida); back — liftlar orqasi zina devorida, aks holda qoʻshni kvartira devorida
 */
export interface HubCore { gap: number; side: 0 | 1; h: number; back?: boolean }
/** Ochiq uch: yoʻlak oʻqi boʻylab ikki kvartira; yoʻlak fasadgacha, uchida deraza; yoki fasaddan fasadgacha oʻtma kvartira (eni, m) */
export type HubEnd = 'ikki' | 'oyna' | number;
/**
 * Markaz seksiyasi varianti: har qanot oxiri (markazdan, m), chok bor-yoʻqligi va ochiq uchining turi; e — lift orqasidagi qorongʻi tasma qoʻshni kvartiraga
 * beriladi (lift yashash xonasiga tegmaydi: ShNQ 2.08.01-24, 230-band)
 */
export interface HubVar { S: number[]; joint: boolean[]; cores: HubCore[]; end: HubEnd[]; e: number }
export interface HubPlan { plan: RulePlan; ring: XY[]; v: HubVar; cuts: ([XY, XY] | null)[]; score: number }

/** Qator uchidagi kvartiraga qoʻshimcha yuza (m²) va fasad (m) */
export interface Extra { a: number; w: number }
export const NONE: Extra = { a: 0, w: 0 };
/** Qatorni modul chiziqlari boʻylab eng arzon kvartiralarga boʻlish: first — ichki burchakdagi, last — qanot uchidagi kvartiraning qoʻshimchasi; ok — i-chiziqdan j-chiziqqacha kvartira mumkinmi (yoʻl masofasi); boʻlinmasa — null */
export function row(xs: number[], depth: number, o: AxisOpts, first: Extra, last: Extra, ok?: (i: number, j: number) => boolean): { cuts: number[]; cost: number } | null {
  const n = xs.length - 1; if (n < 1) return first.a > 0.05 ? null : { cuts: xs.slice(0, 1), cost: 0 };
  const best = [0], from = [0];
  for (let j = 1; j <= n; j++) {
    best[j] = Infinity; from[j] = 0;
    for (let i = 0; i < j; i++) {
      if (ok && !ok(i, j)) continue;
      const w = xs[j] - xs[i], f = i ? NONE : first, l = j < n ? NONE : last, k = flatCost(w * depth + f.a + l.a, Math.min(w, 2.7 * Math.floor(w / STEP[0] + 0.01)) + f.w + l.w, o);   // xonalar soni fasadga sigʻadigan modullardan: 8,07 m — ikki modul (1 xona + oshxona)
      if (k != null && best[i] + k < best[j]) { best[j] = best[i] + k; from[j] = i; }
    }
  }
  if (!isFinite(best[n])) return null; const cuts = [xs[n]]; for (let j = n; j > 0; j = from[j]) cuts.unshift(xs[from[j]]);
  return { cuts, cost: best[n] };
}

/** Ichki burchakdagi deltoid kimga: diag — bissektrisa boʻylab ikkiga, a / b — butunlay bitta tomonga, wrap — bitta kvartira burchakni oʻrab oladi */
type Share = 'diag' | 'a' | 'b' | 'wrap';

export function hubNode(st: Star, v: HubVar, o: AxisOpts): HubPlan | null {
  const n = st.arms.length, id = (k: number) => (k % n + n) % n, arm = (k: number) => st.arms[id(k)], we = v.end.map((q, k) => !v.joint[k] && typeof q === 'number' ? q : 0);
  const P = (k: number, p: number, q: number): XY => { const a = arm(k); return add(st.O, add(mul(a.u, p), mul(a.n, q))); };
  // ---- yoʻlak chetlari (qanot oʻqidan): zina sigʻmasa, yoʻlak shu fasaddan nariga suriladi ----
  const qL = st.arms.map(a => (a.hl - a.hr + o.cw) / 2), qR = qL.map(q => q - o.cw);
  for (const c of v.cores) { const k = id(c.gap + c.side), lack = o.sl - (c.side ? arm(k).hr + qR[k] : arm(k).hl - qL[k]); if (lack > 1e-6) { const m = c.side ? lack : -lack; qL[k] += m; qR[k] += m; } }
  const foot = st.gaps.map((g, k) => [dot(sub(g.K, st.O), arm(k).u), dot(sub(g.K, st.O), arm(k + 1).u)]);
  /** g boʻshliqning s tomonidagi nuqta: ichki burchakdan qanot uchi tomonga x m, fasaddan ichkariga d m */
  const at = (g: number, s: number, x: number, d: number): XY => s ? P(g + 1, foot[g][1] + x, d - arm(g + 1).hr) : P(g, foot[g][0] + x, arm(g).hl - d);
  const depth = (g: number, s: number) => s ? arm(g + 1).hr + qR[id(g + 1)] : arm(g).hl - qL[g];
  const Q = st.gaps.map((_, g) => meet(at(g, 0, 0, depth(g, 0)), arm(g).u, at(g, 1, 0, depth(g, 1)), arm(g + 1).u));
  /** yoʻlaklar uchrashgan burchakning shu tomondagi oʻrni (manfiy: ichki burchakdan markaz tomonda) */
  const qx = (g: number, s: number) => dot(sub(Q[g], at(g, s, 0, 0)), arm(g + s).u);
  // ---- modul chiziqlari: har qanotda bitta toʻplam, ikki qatorga ham; yadro devorlari ham shularda ----
  const X: number[] = [], M: number[][] = [];
  for (let k = 0; k < n; k++) {
    const f = Math.max(foot[k][0], foot[id(k - 1)][1]), end = v.S[k] - we[k] - f; if (end < 1) return null;
    const pins = [0, ...v.cores.filter(c => id(c.gap + c.side) === k).flatMap(c => [c.h, c.h + o.sw]), end].sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > 0.05); if (pins[pins.length - 1] > end + 0.05) return null;
    const ls: number[] = [0]; for (let i = 1; i < pins.length; i++) { const w = pins[i] - pins[i - 1], seg = w < 2.75 ? [pins[i - 1], pins[i]] : lines(pins[i - 1], pins[i]); if (!seg) return null; ls.push(...seg.slice(1)); }
    X.push(end); M.push(ls);
  }
  // ---- yadro ----
  const lifts: XY[][] = [], liftDoors: [XY, XY][] = [], stairs: XY[][] = [], tambur: XY[][] = [], hall: XY[][] = [], glaze: XY[][] = [], entry: XY[][] = [], strips = new Map<number, XY[]>();
  const kite = (g: number): XY[] => [st.gaps[g].K, at(g, 0, 0, depth(g, 0)), Q[g], at(g, 1, 0, depth(g, 1))];
  for (const c of v.cores) {
    const { gap: g, side: s, h } = c, t = 1 - s, ds = depth(g, s), dt = depth(g, t), k = id(g + s), b = c.back ? s : t, db = depth(g, b), x1 = c.back ? h : -v.e; if (h > 0 && h < 1.2 || ds < o.sl - 1e-6) return null;
    const stair = [at(g, s, h, 0), at(g, s, h + o.sw, 0), at(g, s, h + o.sw, o.sl), at(g, s, h, o.sl)], own: XY[][] = [], win = h > 0 ? [at(g, s, 0, 0), at(g, s, h, 0), at(g, s, h, ds), at(g, s, 0, ds)] : null;
    let y = 0; for (const l of o.lifts) { if (y + l.w > db + 0.05) return null; own.push([at(g, b, x1 - l.d, db - y), at(g, b, x1, db - y), at(g, b, x1, db - y - l.w), at(g, b, x1 - l.d, db - y - l.w)]); liftDoors.push([at(g, b, x1 - l.d, db - y), at(g, b, x1 - l.d, db - y - l.w)]); y += l.w; }
    const room = [kite(g), ...(win ? [win] : [])]; if (diffK(own, room).reduce((a, q) => a + area(q), 0) > 0.1) return null;   // liftlar deltoid va oynali xolldan chiqmasin
    if (v.e > 0) { const x = -v.e, top = meet(at(g, t, x, 0), arm(g + t).n, st.gaps[g].K, arm(g + s).n); strips.set(g, [st.gaps[g].K, at(g, t, 0, dt), at(g, t, x, dt), top]); if (diffK(own, [strips.get(g)!]).reduce((a, q) => a + area(q), 0) < own.reduce((a, q) => a + area(q), 0) - 0.1) return null; }
    hall.push(...diffK(room, [...own, ...(strips.has(g) ? [strips.get(g)!] : [])])); if (win) glaze.push(win); lifts.push(...own); stairs.push(stair);
    if (ds - o.sl > 0.05) tambur.push([at(g, s, h, o.sl), at(g, s, h + o.sw, o.sl), at(g, s, h + o.sw, ds), at(g, s, h, ds)]);
    // 1-qavat: ikkinchi kirish shu qanotning narigi fasadidan
    const p = foot[g][s] + h, a = arm(k); entry.push(s ? [P(k, p, qL[k]), P(k, p + o.sw, qL[k]), P(k, p + o.sw, a.hl), P(k, p, a.hl)] : [P(k, p, qR[k]), P(k, p, -a.hr), P(k, p + o.sw, -a.hr), P(k, p + o.sw, qR[k])]);
  }
  // ---- qanot uchlari: yoʻlak oxirgi kvartiralar eshigigacha, undan keyin yarim eni har kvartiraga ----
  const coreAt = (g: number, s: number) => v.cores.find(c => c.gap === g && c.side === s), split = st.arms.map((_, k) => (v.joint[k] || v.end[k] === 'ikki') && !coreAt(k, 0) && !coreAt(id(k - 1), 1));
  const tail = M.map((m, k) => split[k] ? Math.max(0, m[m.length - 1] - m[Math.max(0, m.length - 3)] - 1.3) : 0), mid = (k: number) => (qL[k] + qR[k]) / 2;
  const last = (g: number, s: number): Extra => { const k = id(g + s), open = !v.joint[k] && !we[k]; return { a: tail[k] * o.cw / 2, w: open ? (split[k] ? (s ? arm(k).hr + mid(k) : arm(k).hl - mid(k)) : depth(g, s)) : 0 }; };
  // ---- kvartiralar: har ichki burchakda ikki qator ----
  type Flat = { g: number; s: number; x0: number; x1: number; share: Share | 'strip' | null; end: boolean; other?: number };
  const flats: Flat[] = []; let score = 0;
  for (let g = 0; g < n; g++) {
    const c = v.cores.find(q => q.gap === g), D = [depth(g, 0), depth(g, 1)], m = [M[id(g)], M[id(g + 1)]], e = [last(g, 0), last(g, 1)];
    const put = (s: number, cuts: number[], share: Flat['share']) => { for (let i = 1; i < cuts.length; i++) flats.push({ g, s, x0: cuts[i - 1], x1: cuts[i], share: i === 1 ? share : null, end: i === cuts.length - 1 }); };
    if (c) {
      const s = c.side, t = 1 - s, far = m[s].filter(x => x > c.h + o.sw - 0.05), a = row(far, D[s], o, NONE, e[s]), b = row(m[t], D[t], o, { a: strips.has(g) ? area(strips.get(g)!) : 0, w: 0 }, e[t]); if (!a || !b) return null;
      put(s, a.cuts, null); put(t, b.cuts, strips.has(g) ? 'strip' : null); score += a.cost + b.cost; continue;
    }
    const K = st.gaps[g].K, T = [area([K, at(g, 0, 0, D[0]), Q[g]]), area([K, at(g, 1, 0, D[1]), Q[g]])];
    let best: { cost: number; go: () => void } | null = null; const take = (cost: number, go: () => void) => { if (!best || cost < best.cost - 1e-9) best = { cost, go }; };
    for (const [share, k0, k1] of [['diag', T[0], T[1]], ['a', T[0] + T[1], 0], ['b', 0, T[0] + T[1]]] as const) {
      const a = row(m[0], D[0], o, { a: k0, w: 0 }, e[0]), b = row(m[1], D[1], o, { a: k1, w: 0 }, e[1]);
      if (a && b) take(a.cost + b.cost, () => { put(0, a.cuts, share === 'b' ? null : share); put(1, b.cuts, share === 'a' ? null : share); });
    }
    for (let i = 1; i < m[0].length; i++) for (let j = 1; j < m[1].length; j++) {
      const w0 = m[0][i], w1 = m[1][j], x = [i === m[0].length - 1 ? e[0] : NONE, j === m[1].length - 1 ? e[1] : NONE], q = flatCost(w0 * D[0] + w1 * D[1] + T[0] + T[1] + x[0].a + x[1].a, w0 + w1 + x[0].w + x[1].w, o); if (q == null) continue;
      const a = row(m[0].slice(i), D[0], o, NONE, e[0]), b = row(m[1].slice(j), D[1], o, NONE, e[1]);
      if (a && b) take(q + a.cost + b.cost, () => { flats.push({ g, s: 0, x0: 0, x1: w0, other: w1, share: 'wrap', end: i === m[0].length - 1 }); put(0, a.cuts, null); put(1, b.cuts, null); });
    }
    if (!best) return null; score += (best as { cost: number; go: () => void }).cost; (best as { cost: number; go: () => void }).go();
  }
  // ---- yoʻlak uchlari ----
  const EA = st.arms.map((_, k) => {
    const f = foot[k][0], L = v.S[k] - we[k]; if (!split[k]) return L;
    const near = flats.flatMap(q => q.share === 'wrap' ? [...(id(q.g) === k && q.end ? [q.x0] : []), ...(id(q.g + 1) === k && Math.abs(q.other! - X[k]) < 0.05 ? [0] : [])] : q.end && id(q.g + q.s) === k ? [q.x0] : []);
    const x = f + Math.max(0, ...near) + 1.3; return x > L - 1.2 ? L : x;
  });
  // ---- konturlar ----
  const half = (g: number, s: number) => { const k = id(g + s); return s ? arm(k).hr + mid(k) : arm(k).hl - mid(k); };
  /** qator uchi: yoʻlak tugagan boʻlsa, uning yarmi ham shu kvartiraniki */
  const tip = (g: number, s: number, x: number, end: boolean): XY[] => { const k = id(g + s), D = depth(g, s), z = EA[k] - foot[g][s]; return end && z < x - 0.05 ? [at(g, s, x, 0), at(g, s, x, half(g, s)), at(g, s, z, half(g, s)), at(g, s, z, D)] : [at(g, s, x, 0), at(g, s, x, D)]; };
  const roomsOf = (a: number) => { const x = a * NET; return x < 48 ? 1 : x < 64 ? 2 : x < 80 ? 3 : 4; };
  const apts: RuleApt[] = [], push = (r: XY[], wing: number, door: XY, through = false) => { const ring = ccw(r), a = area(ring), k = through ? Math.min(3, roomsOf(a)) : roomsOf(a); apts.push({ rooms: k, ring, area: a, door: [0, 0] as XY, mods: [], wet: [], walls: [], wing, sec: 0, kFix: true, k0: k, ...(through ? { endArm: true } : { hallDoor: door }) } as unknown as RuleApt); };
  for (const q of flats) {
    const { g, s, x0, x1 } = q, D = depth(g, s), K = st.gaps[g].K, o1 = 1 - s;
    if (q.share === 'wrap') { const j = q.other!; push([K, ...tip(g, 0, x1, q.end), Q[g], ...tip(g, 1, j, Math.abs(j - X[id(g + 1)]) < 0.05).reverse()], id(g), at(g, 0, qx(g, 0) + 0.7, D)); continue; }
    const inner: XY[] = q.share === 'diag' ? [Q[g], K] : q.share === 'a' || q.share === 'b' ? [Q[g], at(g, o1, 0, depth(g, o1)), K] : q.share === 'strip' ? [...strips.get(g)!.slice(2), K] : [at(g, s, x0, D), at(g, s, x0, 0)];
    const from = q.share === 'strip' ? -v.e : q.share ? qx(g, s) : x0; push([...inner, ...tip(g, s, x1, q.end)], id(g + s), at(g, s, from + 0.7, D));
  }
  for (let k = 0; k < n; k++) if (we[k]) push([P(k, v.S[k] - we[k], -arm(k).hr), P(k, v.S[k], -arm(k).hr), P(k, v.S[k], arm(k).hl), P(k, v.S[k] - we[k], arm(k).hl)], k, [0, 0], true);
  if (apts.reduce((t, a) => t + a.area, 0) * NET > (v.cores.length > 1 ? 2 : 1) * o.capNet) return null;
  // ---- umumiy joylar ----
  const corr: XY[][] = [Q, ...st.arms.map((_, k) => [Q[id(k - 1)], P(k, EA[k], qR[k]), P(k, EA[k], qL[k]), Q[k]])], mop = mopUnion([...corr, ...hall, ...tambur].filter(q => area(q) > 0.05).map(ccw));
  const corridorLen = EA.reduce((t, x, k) => t + Math.max(0, x - dot(sub(Q[k], st.O), arm(k).u)), 0);
  const sec: RuleSection = { mop, stairs, lifts, apts: apts.map((_, i) => i), corridorLen, corner: true, hall, entry, ...(tambur.length ? { tambur } : {}), ...(glaze.length ? { glaze } : {}) };
  const across = (k: number, p: number): [XY, XY] => [P(k, p, -arm(k).hr), P(k, p, arm(k).hl)], ax: [XY, XY][] = [];
  M.forEach((m, k) => { for (const x of m) if (foot[k][0] + x < v.S[k] - 0.3) ax.push(across(k, foot[k][0] + x)); });
  for (const q of strips.values()) ax.push([q[3], q[2]]);
  st.gaps.forEach((q, g) => ax.push([q.K, Q[g]]));   // ikki qanot toʻri orasidagi devor — bissektrisa boʻylab
  const cuts = st.arms.map((_, k) => v.joint[k] ? across(k, v.S[k] + o.jw / 2) : null);
  const plan: RulePlan = { kind: 'ikki', stairs: [...stairs], lifts: [...lifts], liftDoors, mop: [...mop], apts, sections: [sec], fireWalls: [], rest: [], rooms: [], corridorLen, corridorW: o.cw, gridCuts: st.gaps.flatMap((q, g): [XY, XY][] => [[q.K, Q[g]], [Q[g], st.O]]), armGrid: true, axisLines: ax, joints: [], ...(o.n2 ? { pressStairs: [...stairs] } : {}) };
  for (let k = 0; k < n; k++) if (we[k]) score += flatCost(we[k] * (arm(k).hl + arm(k).hr), 2 * we[k] + arm(k).hl + arm(k).hr, o) ?? 5;
  return { plan, ring: ccw(starRing(st, v.S)), v, cuts, score };
}

/**
 * Variantlar: bitta qanot butun yoki chokkacha (qoldigʻi ≥ 9 m), qolganlaridan 6 m li boʻlak; yadro shu qanotning ikki yonidagi ichki burchaklardan birida —
 * zina qanotning oʻz fasadida (burchakda yoki undan h m narida) yoki qoʻshni boʻlakda, chok yonida. fits — shu oʻlchamdagi seksiya bitta boʻlmaga sigʻadimi
 * (QMQ 2.01.03-19, 3.1-jadval); arms — uzun qoladigan qanotlar va yadro ikki yonda ham koʻriladimi (simmetrik shaklda bittasi yetadi). Natija har uzunlik uchun
 * alohida roʻyxat: arzoni oldinda, har yadro turidan koʻpi bilan ikkita
 */
export function hubVars(st: Star, o: AxisOpts, fits: (ring: XY[]) => boolean, arms: { k: number; both: boolean }[]): HubPlan[][] {
  const n = st.arms.length, id = (k: number) => (k % n + n) % n, on = (k: number, K: XY) => dot(sub(K, st.O), st.arms[k].u), foot = st.arms.map((_, k) => Math.max(on(k, st.gaps[k].K), on(k, st.gaps[id(k - 1)].K))), p6 = 6 - o.jw / 2, out: HubPlan[][] = [];
  const stub = st.arms.map((a, k): [number, boolean] => a.L - foot[k] > 6.5 ? [foot[k] + p6, true] : [a.L, false]);
  for (const { k: i, both } of arms) {
    const L = st.arms[i].L, lens: [number, boolean][] = [[L, false]]; if (stub[i][1]) for (let x = stub[i][0]; L - x - o.jw >= 9; x += STEP[1]) lens.push([x, true]);
    for (const [x, cut] of lens) {
      const S = stub.map((q, k) => k === i ? x : q[0]), joint = stub.map((q, k) => k === i ? cut : q[1]); if (!fits(starRing(st, S))) continue; const got: HubPlan[] = [];
      for (const [gap, own] of (both ? [[i, 0], [id(i - 1), 1]] : [[i, 0]]) as [number, 0 | 1][]) {
        const other = (1 - own) as 0 | 1, near = id(gap + other), hs = S[near] - foot[near] - o.sw;
        const cores: HubCore[] = [{ gap, side: own, h: 0, back: true }, ...[1.5, 2.4, 3.3].flatMap(h => [{ gap, side: own, h }, { gap, side: own, h, back: true }]), ...(hs >= 1.2 ? [{ gap, side: other, h: hs }, { gap, side: other, h: hs, back: true }] : [])];
        for (const c of cores) {
          const mine: HubPlan[] = [];
          for (const e of [0, 1.2, 2.0]) for (const w of (cut ? ['ikki'] : ['ikki', 'oyna', 5.4, 6.0, 6.6]) as HubEnd[]) { const p = hubNode(st, { S, joint, cores: [c], end: st.arms.map((_, k) => k === i ? w : 'ikki'), e }, o); if (p) mine.push(p); }
          got.push(...mine.sort((a, b) => a.score - b.score).slice(0, 2));
        }
      }
      if (got.length) out.push(got.sort((a, b) => a.score - b.score));
    }
  }
  return out;
}
