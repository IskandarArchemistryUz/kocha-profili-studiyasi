/**
 * Yoʻlak bino oʻqi boʻylab yuradigan burchak seksiyasi (23.12.2026, egasi «Qayerdan?» albomining qogʻoz nusxasida chizgan qoida).
 *
 * Qanotlar zanjiri (chainplan) oʻtkir burchakda (65° dan kichik) yechim topmaydi va bino eski usulga oʻtardi: uchida ponasimon qoldiq, qorongʻi kvartira,
 * bir-ikki yadro yonma-yon. Egasining chizmasi:
 *  — yoʻlak ikki qanotning oʻqi boʻylab yuradi va burchakda uchrashadi;
 *  — burchakning tashqi tomonida bitta burchak kvartirasi, uning oʻtkir uchi balkon (har fasad boʻylab ≈ 9 m, balkon devori ≈ 7,5 m);
 *  — ichki burchakdagi qorongʻi «deltoid» — lift xolli: liftlar shu yerda, zina esa ikkinchi qanotning ichki fasadida, chok yonida;
 *  — ikkinchi qanot ichki burchakdan 6 m gacha (QMQ 2.01.03-19, 3.1.1), chokdan keyingi qism — oʻz seksiyasi;
 *  — kvartiralar fasadga perpendikulyar, ochiq uchda fasaddan fasadgacha oʻtma kvartira.
 *
 * Bu modul faqat geometriya: shaklni «yulduz» (markaz va undan chiqqan qanotlar) sifatida oʻqiydi va burchak seksiyasining variantlarini beradi. Tekshirish,
 * baholash va qolgan boʻlaklarni rejalash — sectionplan.starOnce da.
 */
import { signedArea, area, type XY } from './geo';
import { mopUnion } from './chainplan';
import { diffK, type RuleApt, type RulePlan, type RuleSection } from './sectionplan';

const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]], sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]], mul = (a: XY, k: number): XY => [a[0] * k, a[1] * k];
const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1], cross = (a: XY, b: XY) => a[0] * b[1] - a[1] * b[0], left = (u: XY): XY => [-u[1], u[0]];
const len = (a: XY) => Math.hypot(a[0], a[1]), unit = (a: XY): XY => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const DEG = 180 / Math.PI;
/** ikki toʻgʻri chiziq kesishuvi: p + u·t va q + w·s */
const meet = (p: XY, u: XY, q: XY, w: XY): XY | null => { const d = cross(u, w); return Math.abs(d) < 1e-9 ? null : add(p, mul(u, cross(sub(q, p), w) / d)); };

/** Qanot: markazdan yoʻnalish, oʻq boʻylab uzunligi, oʻqdan chap va oʻng fasadgacha masofa */
export interface StarArm { u: XY; n: XY; L: number; hl: number; hr: number }
/** Qanotlar orasidagi burchak: arms[k] ning chap fasadi va keyingi qanotning oʻng fasadi uchrashgan nuqta; al — burchak, ° (180 dan kichik — ichki) */
export interface StarGap { K: XY; al: number }
export interface Star { O: XY; arms: StarArm[]; gaps: StarGap[] }

/** Shakl bitta markazdan chiqqan bir xil enli qanotlardan iboratmi (V, Y, T, plyus). Toʻgʻri toʻrtburchak (burilishsiz) — emas */
export function starOf(r: XY[]): Star | null {
  const R = signedArea(r) > 0 ? r : [...r].reverse(), n = R.length; if (n < 6) return null;
  const P = (i: number) => R[(i % n + n) % n], ends: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = sub(P(i), P(i - 1)), e = sub(P(i + 1), P(i)), b = sub(P(i + 2), P(i + 1)), L = len(e);
    if (L < 9 || L > 20 || len(a) < 3 || len(b) < 3) continue;
    const ua = unit(a), ue = unit(e), ub = unit(b);
    if (dot(ua, ub) < -0.9994 && Math.abs(dot(ua, ue)) < 0.05 && cross(ua, ue) > 0 && cross(ue, ub) > 0) ends.push(i);
  }
  if (ends.length < 2) return null;
  const axis = ends.map(i => ({ m: mul(add(P(i), P(i + 1)), 0.5), u: unit(sub(unit(sub(P(i), P(i - 1))), unit(sub(P(i + 2), P(i + 1))))) }));
  let O: XY | null = null; for (let k = 1; k < axis.length && !O; k++) if (Math.abs(cross(axis[0].u, axis[k].u)) > 0.05) O = meet(axis[0].m, axis[0].u, axis[k].m, axis[k].u);
  if (!O) return null;
  const arms: StarArm[] = [], gaps: StarGap[] = [];
  for (let k = 0; k < ends.length; k++) {
    const i = ends[k], j = ends[(k + 1) % ends.length], { m, u } = axis[k], v = left(u), d = sub(m, O); if (Math.abs(cross(u, d)) > 0.3 || dot(d, u) < 3) return null;
    arms.push({ u, n: v, L: dot(d, u), hl: dot(sub(P(i + 1), O), v), hr: -dot(sub(P(i), O), v) });
    // qoʻshni qanotgacha: bitta uch (burchak) yoki uchsiz (bir chiziqdagi ikki qanot — T ning orqa fasadi)
    const nb = ((j - i - 1) % n + n) % n, al = ((Math.atan2(axis[(k + 1) % ends.length].u[1], axis[(k + 1) % ends.length].u[0]) - Math.atan2(u[1], u[0])) * DEG + 360) % 360;
    if (nb === 2) gaps.push({ K: P(i + 2), al }); else if (nb === 1 && Math.abs(al - 180) < 2) gaps.push({ K: add(O, mul(v, arms[k].hl)), al: 180 }); else return null;
  }
  const D = arms.map(a => a.hl + a.hr); return Math.max(...D) - Math.min(...D) < 0.3 ? { O, arms, gaps } : null;
}

/** Qanotlar uzunligi (markazdan, m) boʻyicha kontur; tips — uchi balkon boʻlgan burchaklarda fasaddagi kesish nuqtalari (gap raqami → [shu qanot, keyingi qanot]) */
export function starRing(st: Star, ends: number[], tips: Map<number, [XY, XY]> = new Map()): XY[] {
  return st.arms.flatMap((a, k) => { const e = add(st.O, mul(a.u, ends[k])), t = tips.get(k); return [add(e, mul(a.n, -a.hr)), add(e, mul(a.n, a.hl)), ...(t ?? (st.gaps[k].al === 180 ? [] : [st.gaps[k].K]))]; });
}

/** Seksiya oʻlchamlari: yoʻlak eni, zina, liftlar (eni × chuqurligi), lift oldi xolli, eng katta sof maydon, kvartira turlarining maydoni va ulushi */
export interface AxisOpts { cw: number; sw: number; sl: number; lifts: { kg: number; w: number; d: number }[]; lob: number; n2: boolean; capNet: number; areas: number[]; mix: number[]; jw: number }
/** Burchak seksiyasi varianti (V ning ikki qanoti): har qanot oxiri (markazdan, m) va turi; dO — tashqi qator chuqurligi; core — zina qayerda; end — ochiq uch: oʻtma kvartira (eni we) yoki yoʻlak oʻqi boʻylab ikki kvartira */
export interface NodeVar { S: [number, number]; joint: [boolean, boolean]; dO: number; core: 'fasad' | 'xoll'; end: 'otma' | 'ikki'; we: number; /** liftlar ichki burchak devorida, orqasida ombor: qoʻshni kvartiraning yashash xonasi liftga tegmaydi (ShNQ 2.08.01-24, 230-band) */ buf?: boolean }
export interface NodePlan { plan: RulePlan; /** isitiladigan devorlar konturi (balkonsiz) */ ring: XY[]; /** oʻtkir uchning kesish nuqtalari: [b qanot fasadida, a qanot fasadida] */ tip: [XY, XY] | null; v: NodeVar; /** qanotlardagi chok oʻqlari (chok boʻlsa) */ cuts: ([XY, XY] | null)[]; score: number }

/** lift orqasidagi ombor eni, m (chainplan dagi bilan bir xil) */
const BUF = 1.2;
export const NET = 0.85, STEP: [number, number, number] = [2.75, 3.3, 4.2];
/** oraliqni 3,3 m ga yaqin teng modullarga boʻlish (2,75–4,2 m); boʻlmasa — null */
export function lines(a: number, b: number): number[] | null {
  const L = b - a; if (L < 0.05) return [a]; let n = Math.max(1, Math.round(L / STEP[1])); if (L / n < STEP[0]) n = Math.max(1, Math.floor(L / STEP[0])); if (L / n > STEP[2] + 1e-6) n = Math.ceil(L / STEP[2]);
  return L / n < STEP[0] - 1e-6 ? null : Array.from({ length: n + 1 }, (_, k) => a + L * k / n);
}
/** Qator uchidagi qoʻshimcha: yuza (m²) va fasad (m) — masalan yoʻlak tugagan joydan keyingi yarim eni */
interface Extra { a: number; w: number }
/** Bitta kvartira narxi: maydoni oʻz turiga yaqin, fasadda har yorugʻ xonaga 2,7 m; meʼyordan kichik (sof 28 m²) — null */
export function flatCost(A: number, w: number, o: AxisOpts): number | null {
  if (A * NET < 28) return null; const T = o.areas, sm = o.mix.reduce((t, v) => t + v, 0) || 1, avg = T.reduce((t, a, k) => t + a * (o.mix[k] ?? 0) / sm, 0); let c = Infinity;
  T.forEach((t, k) => { if (w < 2.7 * (k + 2) - 0.05) return; const d = (A - t) / t; c = Math.min(c, Math.abs(d) * (d < 0 ? 2 : 1) + 0.15 * (1 - (o.mix[k] ?? 0) / sm)); });
  return (isFinite(c) ? c : 5) + 0.5 * Math.max(0, A / avg - 1);
}
/** Qatorni modul chiziqlari boʻylab kvartiralarga boʻlish (eng arzon boʻlinish); boʻlinmasa — null */
function fill(xs: number[], depth: number, o: AxisOpts, end: Extra = { a: 0, w: 0 }): { cuts: number[]; cost: number } | null {
  const n = xs.length - 1; if (n < 1) return { cuts: [xs[0]], cost: 0 };
  const best = [0], from = [0];
  for (let j = 1; j <= n; j++) { best[j] = Infinity; from[j] = 0; for (let i = 0; i < j; i++) { const w = xs[j] - xs[i], last = j === n ? end : { a: 0, w: 0 }, k = flatCost(w * depth + last.a, w + last.w, o); if (k != null && best[i] + k < best[j]) { best[j] = best[i] + k; from[j] = i; } } }
  if (!isFinite(best[n])) return null; const cuts = [xs[n]]; for (let j = n; j > 0; j = from[j]) cuts.unshift(xs[from[j]]);
  return { cuts, cost: best[n] };
}

/**
 * V shaklning burchak seksiyasi. arms[a] — uzun qoladigan qanot (uchi ochiq), arms[b] — yadro turgan qanot: hisobda b doim a dan soat miliga qarshi
 * (ichki burchak a → b); aksi koʻzguda (chaqiruvchi).
 */
export function veeNode(st: Star, v: NodeVar, o: AxisOpts): NodePlan | null {
  const gi = st.gaps.findIndex(g => g.al < 180); if (st.arms.length !== 2 || gi < 0) return null;
  const A = st.arms[gi], B = st.arms[1 - gi], KI = st.gaps[gi].K, KO = st.gaps[1 - gi].K, D = A.hl + A.hr, dO = v.dO, dI = D - o.cw - dO; if (dI < o.sl - 1e-6 || dO < 4.5) return null;
  const P = (a: StarArm, p: number, q: number): XY => add(st.O, add(mul(a.u, p), mul(a.n, q)));
  // ichki va tashqi burchak nuqtalarining qanot oʻqidagi izi (tashqisi manfiy — markazning narigi tomonida)
  const fA = dot(sub(KI, st.O), A.u), fB = dot(sub(KI, st.O), B.u), oA = dot(sub(KO, st.O), A.u), oB = dot(sub(KO, st.O), B.u), [SA, SB] = v.S, open = !v.joint[0], span = open && v.end === 'otma', two = open && v.end === 'ikki';
  if (SA < fA + 2.7 || SB < fB + 1 || span && SA - v.we < fA + 1.2) return null;
  // fasaddan ichkariga chuqurlikdagi nuqtalar: A ning ichki (chap) va tashqi (oʻng) fasadi, B niki — teskari
  const Ai = (p: number, d: number) => P(A, p, A.hl - d), Ao = (p: number, d: number) => P(A, p, d - A.hr), Bi = (p: number, d: number) => P(B, p, d - B.hr), Bo = (p: number, d: number) => P(B, p, B.hl - d);
  const QI = meet(Ai(0, dI), A.u, Bi(0, dI), B.u)!, QO = meet(Ao(0, dO), A.u, Bo(0, dO), B.u)!, qA = dot(sub(QO, st.O), A.u), qB = dot(sub(QO, st.O), B.u);
  // ---- yadro: liftlar ichki burchakdagi xollda; zina B ning ichki fasadida, chok yonida yoki (28 m dan baland, derazasiz N2) shu xolning oʻzida ----
  const lifts: XY[][] = [], liftDoors: [XY, XY][] = [], stairs: XY[][] = [], tambur: XY[][] = [], kite: XY[] = [QI, Ai(fA, dI), KI, Bi(fB, dI)]; let hall: XY[][], glaze: XY[] | null = null, ombor: XY[] | null = null, t = 0;
  /** liftlar qatori: x1 dan markaz tomonga, yoʻlak chetidan fasadga qarab; eshiklari side tomonda (+1 — x1 tomonda) */
  const bank = (x1: number, side: number) => { for (const l of o.lifts) { if (t + l.w > dI + 0.05) break; const x = side > 0 ? x1 : x1 - l.d; lifts.push([Ai(x1 - l.d, dI - t), Ai(x1, dI - t), Ai(x1, dI - t - l.w), Ai(x1 - l.d, dI - t - l.w)]); liftDoors.push([Ai(x, dI - t), Ai(x, dI - t - l.w)]); t += l.w; } };
  const x1 = fA - (v.buf ? BUF : 0), shed = () => { if (v.buf && t) ombor = [Ai(x1, dI), Ai(fA, dI), Ai(fA, dI - t), Ai(x1, dI - t)]; }, body = () => ombor ? [...lifts, ...stairs, ombor] : [...lifts, ...stairs];
  if (v.core === 'fasad') {
    const s0 = SB - o.sw; if (s0 < fB + 1.2) return null; bank(x1, -1); shed(); glaze = [KI, Bi(s0, 0), Bi(s0, dI), Bi(fB, dI)]; hall = [...diffK([kite], body()), glaze];
    stairs.push([Bi(s0, 0), Bi(SB, 0), Bi(SB, o.sl), Bi(s0, o.sl)]); if (dI - o.sl > 0.05) tambur.push([Bi(s0, o.sl), Bi(SB, o.sl), Bi(SB, dI), Bi(s0, dI)]);
  } else {
    // devorda zina, liftlar undan xoll orqali (lift shaxtasi yashash xonasiga tegmaydi, 230-band) yoki devorda ombor va liftlar, zina oʻrtada (uzoq eshikdan zinagacha ≤ 12 m, 175-band)
    const ld = Math.max(...o.lifts.map(l => l.d)), p1 = v.buf ? x1 - ld - o.lob : fA, p0 = p1 - o.sw; stairs.push([Ai(p0, dI), Ai(p1, dI), Ai(p1, dI - o.sl), Ai(p0, dI - o.sl)]);
    if (v.buf) bank(x1, -1); else bank(p0 - o.lob, 1); shed();
    if (lifts.length < o.lifts.length || [...lifts, ...stairs].some(l => l.some(q => cross(B.u, sub(q, Bi(0, dI))) > 0.05))) return null; hall = diffK([kite], body());      // yadro ikkinchi qanot yoʻlagini toʻsmasin
  }
  // ---- modul chiziqlari: ichki burchakdan qanot uchigacha; oʻtma kvartira boʻlsa — u boshlangan joygacha ----
  const mA = lines(fA, span ? SA - v.we : SA), mB = v.core === 'fasad' ? [fB, SB - o.sw, SB] : lines(fB, SB); if (!mA || !mB) return null;
  // ---- burchak kvartirasi: uchi balkon; bir tomonda yoʻlakka ≥ 1,2 m tegadi ----
  const th = st.gaps[gi].al / DEG, s = th < 70 / DEG ? 7.5 / (2 * Math.sin(th / 2)) : 0, core0 = (qA - oA) * dO - s * s * Math.sin(th) / 2, half = dO + o.cw / 2, tail = SA - mA[mA.length - 1 - (two ? Math.min(2, mA.length - 1) : 0)];
  // ikkiga boʻlingan uch: yoʻlak oxirgi kvartiralar eshigigacha, undan keyin yarim eni har kvartiraga
  const eo: Extra = two ? { a: Math.max(0, tail - 1.3) * o.cw / 2, w: half } : { a: 0, w: 0 }, ei: Extra = two ? { a: eo.a, w: D - half } : { a: 0, w: 0 };
  const ext = (q: number, f: number): number[] => { const out: number[] = [], L = f - q; for (let n = Math.floor(L / STEP[0]); n >= 1 && L - n * STEP[2] < 4.5; n--) for (const w of [3.0, 3.3, 3.6]) { const e = L - n * w; if (e > -1e-6 && e < 4.5) out.push(Math.round(e * 1000) / 1000); } return [...new Set(out)]; };
  let bestC: { ea: number; eb: number; ra: number[]; rb: number[]; cost: number } | null = null;
  for (const ea of ext(qA, fA)) for (const eb of ext(qB, fB)) {
    if (Math.max(ea, eb) < 1.2) continue; const area0 = core0 + (ea + eb) * dO, la = lines(qA + ea, fA), lb = lines(qB + eb, fB); if (!la || !lb) continue;
    const ra = fill([...la, ...mA.slice(1)], dO, o, eo), rb = fill([...lb, ...mB.slice(1)], dO, o); if (!ra || !rb) continue;
    const cost = ra.cost + rb.cost + (area0 < 78 ? (78 - area0) / 20 : area0 > 105 ? (area0 - 105) / 20 : 0); if (!bestC || cost < bestC.cost) bestC = { ea, eb, ra: ra.cuts, rb: rb.cuts, cost };
  }
  const ia = fill(mA, dI, o, ei), ib = v.core === 'fasad' ? { cuts: [] as number[], cost: 0 } : fill(mB, dI, o); if (!bestC || !ia || !ib) return null;
  const { ea, eb, ra, rb } = bestC, lastO = ra[ra.length - 2], lastI = ia.cuts[ia.cuts.length - 2] ?? fA, EA = span ? SA - v.we : two ? Math.max(lastO, lastI) + 1.3 : SA; if (two && EA > SA - 1.2) return null;
  // ---- kvartiralar ----
  const rows: { ring: XY[]; arm: number; end?: boolean }[] = [], tip: [XY, XY] | null = s ? [P(B, oB + s, B.hl), P(A, oA + s, -A.hr)] : null;
  rows.push({ arm: gi, ring: [Bo(qB + eb, 0), ...(tip ?? [KO]), Ao(qA + ea, 0), Ao(qA + ea, dO), QO, Bo(qB + eb, dO)] });
  for (let k = 1; k < ra.length; k++) { const p = ra[k - 1], q = ra[k]; rows.push({ arm: gi, ring: two && k === ra.length - 1 ? [Ao(p, 0), Ao(q, 0), Ao(q, half), Ao(EA, half), Ao(EA, dO), Ao(p, dO)] : [Ao(p, 0), Ao(q, 0), Ao(q, dO), Ao(p, dO)] }); }
  for (let k = 1; k < rb.length; k++) { const p = rb[k - 1], q = rb[k]; rows.push({ arm: 1 - gi, ring: [Bo(q, 0), Bo(p, 0), Bo(p, dO), Bo(q, dO)] }); }
  for (let k = 1; k < ia.cuts.length; k++) { const p = ia.cuts[k - 1], q = ia.cuts[k], h = D - half; rows.push({ arm: gi, ring: two && k === ia.cuts.length - 1 ? [Ai(q, 0), Ai(p, 0), Ai(p, dI), Ai(EA, dI), Ai(EA, h), Ai(q, h)] : [Ai(q, 0), Ai(p, 0), Ai(p, dI), Ai(q, dI)] }); }
  for (let k = 1; k < ib.cuts.length; k++) { const p = ib.cuts[k - 1], q = ib.cuts[k]; rows.push({ arm: 1 - gi, ring: [Bi(p, 0), Bi(q, 0), Bi(q, dI), Bi(p, dI)] }); }
  if (span) rows.push({ arm: gi, end: true, ring: [Ao(EA, 0), Ao(SA, 0), Ai(SA, 0), Ai(EA, 0)] });
  // ---- umumiy joylar ----
  const corr: XY[][] = [[QO, Ao(EA, dO), Ai(EA, dI), QI], [QI, Bi(SB, dI), Bo(SB, dO), QO]], mop = mopUnion([...corr, ...hall, ...tambur].filter(q => area(q) > 0.05));
  const roomsOf = (a: number) => { const x = a * NET; return x < 48 ? 1 : x < 64 ? 2 : x < 80 ? 3 : 4; };
  const apts = rows.map(q => { const a = area(q.ring), k = q.end ? Math.min(3, roomsOf(a)) : roomsOf(a); return { rooms: k, ring: q.ring, area: a, door: [0, 0] as XY, mods: [], wet: [], walls: [], wing: q.arm, sec: 0, kFix: true, k0: k, ...(q.end ? { endArm: true } : {}) } as unknown as RuleApt; });
  if (apts.reduce((x, a) => x + a.area, 0) * NET > o.capNet) return null;
  // 1-qavatdagi kirishlar: tashqi fasaddan (chok yonida) va, zina xolda boʻlsa, hovlidan ham — ikki tomonga chiqadi
  const entry: XY[][] = v.core === 'fasad' ? [[Bo(SB, 0), Bo(SB - o.sw, 0), Bo(SB - o.sw, dO), Bo(SB, dO)]] : [[Bo(fB + 2.8, 0), Bo(fB, 0), Bo(fB, dO), Bo(fB + 2.8, dO)], [Bi(fB, 0), Bi(fB + 2.8, 0), Bi(fB + 2.8, dI), Bi(fB, dI)]], corridorLen = Math.max(EA - qA, 0) + Math.max(SB - qB, 0);
  const sec: RuleSection = { mop, stairs, lifts, apts: apts.map((_, i) => i), corridorLen, corner: true, hall, entry, ...(tambur.length ? { tambur } : {}), ...(glaze ? { glaze: [glaze] } : {}) };
  const across = (a: StarArm, p: number): [XY, XY] => [P(a, p, -a.hr), P(a, p, a.hl)], ax: [XY, XY][] = [];
  for (const p of new Set([...ra, ...mA, ...lines(qA + ea, fA)!])) if (p < SA - 0.3) ax.push(p >= fA - 1e-6 ? across(A, p) : [Ao(p, 0), Ao(p, dO + o.cw)]);
  for (const p of new Set([...rb, ...mB, ...lines(qB + eb, fB)!])) if (p < SB - 0.3) ax.push(p >= fB - 1e-6 ? across(B, p) : [Bo(p, 0), Bo(p, dO + o.cw)]);
  const cuts = [v.joint[0] ? across(A, SA + o.jw / 2) : null, v.joint[1] ? across(B, SB + o.jw / 2) : null];
  const plan: RulePlan = { kind: 'ikki', stairs: [...stairs], lifts: [...lifts], liftDoors, mop: [...mop], apts, sections: [sec], fireWalls: [], rest: [], rooms: ombor ? [{ ring: ombor, kind: 'ombor', sec: 0, door: mul(add(ombor[2], ombor[3]), 0.5) }] : [], corridorLen, corridorW: o.cw, gridCuts: [[KI, KO]], axisLines: ax, joints: [], ...(v.core === 'xoll' ? { pressStairs: [...stairs] } : {}), ...(tip ? { balc: [[tip[0], KO, tip[1]]] } : {}) };
  const uch = span ? flatCost(v.we * D, 2 * v.we + D, o) ?? 5 : 0;
  return { plan, ring: [...(tip ?? [KO]), Ao(SA, 0), Ai(SA, 0), KI, Bi(SB, 0), Bo(SB, 0)], tip, v, cuts, score: bestC.cost + ia.cost + ib.cost + uch };
}
