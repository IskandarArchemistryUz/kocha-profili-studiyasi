/**
 * Pogʻonali bino (terrasa, kaskad) — yuqori qavatlar rejasi (22.12, egasi: «tepaga qancha maydoni boʻlsa, oʻshanga moslashsin»).
 *
 * Yuqori qavat alohida generatsiya qilinmaydi: zina va lift hamma qavatda bitta joyda turishi shart. Shuning uchun asosiy (pastki) qavat
 * rejasi olinadi va qavatning oʻz konturiga moslanadi:
 *  1) yadro (zina, lift) joyida qoladi; kontur uni kessa — yadro terrasaga chiqib turgan minora boʻlib qoladi (terrasaga chiqish ham shu yerdan);
 *  2) kvartiralar kontur boʻyicha kesiladi; joyi yetganlari oʻz devorlarida qoladi (yuk koʻtaruvchi devorlar ustma-ust);
 *  3) yoʻlakning ikki tomonidagi tasma tor boʻlib qolsa — seksiya uchida fasaddan fasadgacha oʻtma kvartira quriladi, yoʻlak uning devorida tugaydi
 *     (egasi qoidasi 22.12, 4-band); kesim oʻrni mavjud devor chiziqlaridan yoki 0,6 m qadamdan tanlanadi;
 *  4) yaroqsiz qoldiq (kichik, tor, derazasiz, eshiksiz) qoʻshni kvartiraga qoʻshiladi, boʻlmasa — kvartira emas deb belgilanadi.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import { area, obb2, signedArea, type XY } from './geo';
import { cleanRing, insetRing, offsetEdges } from './tiers';
import { finishPlan, planChecks, sharedAny, sharedEdge, winCredit, MIN_AREA, NET_OF_GROSS, type FacadeMod, type RuleApt, type RulePlan, type RuleSection } from './sectionplan';
import { aptInterior, noFurniture, normScore, normViol, roomWidth, type AptInterior, type InKind } from './aptplan';

/** eng kichik kvartira (yalpi), m² va uning eng tor joyi, m */
const A_MIN = MIN_AREA[1] / NET_OF_GROSS, W_MIN = 3.0;
/** yoʻlak yonidagi tasma shundan sayoz boʻlsa — oʻtma kvartira izlanadi, m */
const STRIP_MIN = 5.2;
/** uchdagi kvartira yadro oldiga shuncha kirishi mumkin, m */
const HALL_IN = 3;
/** yadro va xollning konturdan chiqib turgan qismi qavat maydonining shu ulushidan oshmasin */
const TOWER_MAX = 0.4;
/** xoll bilan fasad orasida shundan tor joy — xona emas, xollning davomi, m */
const THIN = 2.4;

const q3 = (v: number) => Math.round(v * 1000) / 1000;
const P1 = (r: XY[]): Polygon => [[...r, r[0]].map(p => [q3(p[0]), q3(p[1])] as [number, number])];
const MPs = (a: XY[][]): MultiPolygon => a.map(P1);
const out = (mp: MultiPolygon, min = 0.3): XY[][] => mp.map(pp => pp[0].slice(0, -1).map(p => [p[0], p[1]] as XY)).filter(r => r.length >= 3 && area(r) > min).sort((x, y) => area(y) - area(x));
const inter = (a: XY[][], b: XY[][], min = 0.3): XY[][] => { if (!a.length || !b.length) return []; try { return out(polygonClipping.intersection(MPs(a), MPs(b)), min); } catch { return []; } };
/** geometriya kutubxonasi deyarli ustma-ust qirralarda xato tashlashi mumkin — bitta bino butun loyiha hisobini toʻxtatmasin */
const interMP = (a: MultiPolygon, b: MultiPolygon, min: number): XY[][] => { if (!a.length || !b.length) return []; try { return out(polygonClipping.intersection(a, b), min); } catch { return []; } };
const diff = (a: XY[][], b: XY[][], min = 0.3): XY[][] => { if (!a.length) return []; if (!b.length) return a; try { return out(polygonClipping.difference(MPs(a), MPs(b)), min); } catch { return a; } };
const union = (a: XY[][], min = 0.3): XY[][] => { if (a.length < 2) return a; try { return out(polygonClipping.union(MPs(a)), min); } catch { return a; } };
const sum = (a: XY[][]) => a.reduce((t, r) => t + area(r), 0);

/**
 * Bino oʻqlariga parallel koordinatalar. Koʻcha boʻylab burilgan binoda devorlar geometriya kutubxonasida 1–2 mm li tishlar beradi: hisob
 * sekinlashadi, tor joy va eshik tekshiruvi esa tasodifga bogʻliq boʻlib qoladi (bitta bino burilganda boshqa reja berardi). Shuning uchun pogʻona
 * rejasi bino oʻqlarida hisoblanadi: bir chiziqdagi devorlar bitta songa keltiriladi, natija (back) asl nuqtalariga qaytariladi.
 * Hisob boshi — binoning oʻz burchagi: kvartaldagi bir xil binolar bir marta hisoblanadi. deg — burilish, ° (azimut = kadrdagi azimut − deg).
 */
export interface PlanFrame { to: (p: XY) => XY; back: (p: XY) => XY; deg: number; /** konstruktiv oʻq: toʻr oʻqlarini 5 sm ga yaxlitlaydi (binoning joyiga bogʻliq) — hisobda oʻq 3 sm gacha yaqin devor chizigʻiga keltiriladi; d — haqiqiy joyigacha surilish */ axis: (l: [XY, XY]) => { l: [XY, XY]; d: XY } }
export function planFrame(main: XY[], rings: XY[][]): PlanFrame {
  let L = 0, a = 0; main.forEach((p, i) => { const q = main[(i + 1) % main.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L + 0.01) { L = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
  a -= Math.round(a / (Math.PI / 2)) * Math.PI / 2;
  const c = Math.cos(a), s = Math.sin(a), ox = Math.min(...main.map(p => p[0] * c + p[1] * s)), oy = Math.min(...main.map(p => p[1] * c - p[0] * s)), rot = (p: XY): XY => [p[0] * c + p[1] * s - ox, p[1] * c - p[0] * s - oy], E = 0.004, all = rings.map(r => r.map(rot)), src = new Map<string, XY>();
  const lines = [0, 1].map(k => {
    const v: number[] = [], o: number[] = []; for (const r of all) r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (Math.abs(p[k] - q[k]) < E && Math.abs(p[1 - k] - q[1 - k]) > 0.05) v.push(p[k], q[k]); });
    v.sort((x, y) => x - y); for (let i = 0, j = 0; i < v.length; i++) if (i === v.length - 1 || v[i + 1] - v[i] > E) { o.push(q3((v[j] + v[i]) / 2)); j = i + 1; }
    return o;
  });
  const snap = (x: number, o: number[], e = E): number => { let i = 0, j = o.length; while (i < j) { const m = (i + j) >> 1; if (o[m] < x) i = m + 1; else j = m; } const n = i && (i === o.length || x - o[i - 1] < o[i] - x) ? o[i - 1] : o[i]; return n != null && Math.abs(n - x) <= e ? n : q3(x); };
  return {
    axis: ([p, q]) => { const a = rot(p), b = rot(q), k = Math.abs(a[0] - b[0]) < E ? 0 : Math.abs(a[1] - b[1]) < E ? 1 : -1, at = (r: XY, e: number): XY => [snap(r[0], lines[0], k === 0 ? e : E), snap(r[1], lines[1], k === 1 ? e : E)], u = at(a, 0.03), w = at(a, 0); return { l: [u, at(b, 0.03)], d: k < 0 ? [0, 0] : k ? [0, w[1] - u[1]] : [w[0] - u[0], 0] }; },
    to: p => { const r = rot(p), q: XY = [snap(r[0], lines[0]), snap(r[1], lines[1])], k = q.join(); if (!src.has(k)) src.set(k, p); return q; },
    back: p => { const o = src.get(p.join()); if (o) return [o[0], o[1]]; const x = p[0] + ox, y = p[1] + oy; return [x * c - y * s, x * s + y * c]; },
    deg: a * 180 / Math.PI,
  };
}

/** 1 mm ga yaxlitlangan nusxa (qoʻlda ichki sozlamalar oʻzgarmaydi): bir xil binolarda hisob boshlangʻich sonlari ham aynan bir xil boʻladi */
export const round3 = <T>(o: T): T => (typeof o === 'number' ? q3(o) : Array.isArray(o) ? o.map(round3) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'inner' ? v : round3(v)])) : o) as T;

export interface StepNote { /** yadro konturdan tashqarida (qayta joylash kerak) */ core?: true; /** yadro terrasaga chiqib turadi, m² */ tower?: number; /** kvartiraga yaramagan maydon, m² */ lost?: number }
export interface StepPlan<M extends FacadeMod = FacadeMod> { plan: RulePlan; ring: XY[]; mods: M[]; note: StepNote }

/** yadroning kontur ichidagi ulushi (eng yomon seksiya) */
export function coreShare(pl: RulePlan, r: XY[]): number {
  const ss = pl.sections.length ? pl.sections : [{ stairs: pl.stairs, lifts: pl.lifts }];
  return Math.min(1, ...ss.map(s => { const c = [...s.stairs, ...s.lifts], A = sum(c); return A ? sum(inter(c, [r], 0.01)) / A : 1; }));
}

/** qoʻlda tahrir halqalari shu reja ustida chizilganmi: zina, lift va yoʻlak ustiga tushmaydi (yadrosi boshqa tomondagi variantda tushadi) */
export const editFits = (pl: RulePlan, rs: XY[][]): boolean => sum(inter(rs, [...pl.stairs, ...pl.lifts, ...pl.mop], 0.05)) < 1;
/** «hovli tomoni» belgisi (1-qavatda yashovchilar xonalari) — yadro tomoni boshqa nuqtadan tanlangan rejada haqiqiy hovli nuqtasiga qaytariladi */
export function faceCourt(pl: RulePlan, court: XY | null): void {
  if (!court) return; const mid = (as: RuleApt[]): XY => { const A = as.reduce((t, a) => t + area(a.ring), 0) || 1; return as.reduce((t, a) => { const c = a.ring.reduce((q, p) => [q[0] + p[0] / a.ring.length, q[1] + p[1] / a.ring.length] as XY, [0, 0] as XY), k = area(a.ring) / A; return [t[0] + c[0] * k, t[1] + c[1] * k] as XY; }, [0, 0] as XY); };
  for (let k = 0; k < Math.max(1, pl.sections.length); k++) {
    const as = pl.apts.filter(a => a.sec === k && !a.torets), H = as.filter(a => a.court), K = as.filter(a => !a.court); if (!H.length || !K.length) continue;
    const h = mid(H), q = mid(K); if ((h[0] - q[0]) * (court[0] - (h[0] + q[0]) / 2) + (h[1] - q[1]) * (court[1] - (h[1] + q[1]) / 2) < 0) for (const a of as) a.court = !a.court;
  }
}

/** Generator bino uchini uzaytirgan yoki qisqartirgan boʻlsa (sr ≠ r) — pogʻona konturi ham shunga moslanadi */
export function stepRing(t: XY[], r: XY[], sr: XY[]): XY[] {
  if (sr === r || Math.abs(area(sr) - area(r)) < 0.5 && sum(diff([sr], [r], 0.05)) < 0.5) return t;
  const wide = sum(diff([t], [r], 0.05)) > 0.5, k = wide ? overhang(t, r, sr) : null; if (k) return k;   // wide — kontur r dan tashqariga chiqadi (konsol, keng savdo qavati)
  const ext = diff([sr], [r], 0.3).filter(q => wide || sharedEdge(q, t).len > 2);
  const u = union([(wide ? diff([t], diff([r], [sr], 0.05)) : inter([t], [sr]))[0] ?? t, ...ext]);
  return cleanRing(u[0], 0.05);
}
/** Konsol (kontur r dan koʻpi bilan 3 m tashqarida, hech qayerda ichkarida emas): uzaygan yoki qisqargan sr ning har devori oʻziga mos devorcha chiqadi */
function overhang(t: XY[], r: XY[], sr: XY[]): XY[] | null {
  if (sum(diff([r], [t], 0.05)) > 0.5) return null;
  const E = (q: XY[]) => q.map((a, i) => { const b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { a, b, u, L }; }), S = ccwR(cleanRing(sr, 0.3)), T = E(ccwR(t)), R = E(ccwR(r));
  type Ed = typeof T[number];
  /** e ga parallel, bir tomonga qaragan devorlar: tashqariga masofasi va ustma-ust uzunligi */
  const par = (e: Ed, l: Ed[]) => l.map((f, i) => { const p = (v: XY) => (v[0] - e.a[0]) * e.u[0] + (v[1] - e.a[1]) * e.u[1]; return { i, dot: e.u[0] * f.u[0] + e.u[1] * f.u[1], g: (f.a[0] - e.a[0]) * e.u[1] - (f.a[1] - e.a[1]) * e.u[0], ov: Math.min(e.L, p(f.b)) - Math.max(0, p(f.a)) }; }).filter(x => x.dot > 0.999);
  const near = (e: Ed, l: Ed[]) => par(e, l).sort((x, y) => Number(y.ov > 0.2) - Number(x.ov > 0.2) || Math.abs(x.g) - Math.abs(y.g))[0];
  const d = R.map(e => par(e, T).filter(x => x.ov > 0.2 && x.g > -0.05).sort((x, y) => x.g - y.g)[0]?.g ?? NaN); if (d.some(v => !(v <= 3))) return null;
  return offsetEdges(S, E(S).map(e => -(d[near(e, R)?.i ?? -1] ?? 0)), true);
}

// ——— Kengroq kontur: konsol qavat, keng savdo qavati ———
const ccwR = (r: XY[]): XY[] => signedArea(r) < 0 ? [...r].reverse() : r;
/** xona halqasining r konturi (fasad) ustidagi kesmalari va tashqi normali */
function faces(q0: XY[], r: XY[]): { a: XY; b: XY; n: XY }[] {
  const q = ccwR(q0), o: { a: XY; b: XY; n: XY }[] = [];
  for (let i = 0; i < q.length; i++) {
    const p = q[i], s = q[(i + 1) % q.length], L = Math.hypot(s[0] - p[0], s[1] - p[1]); if (L < 0.2) continue;
    const u: XY = [(s[0] - p[0]) / L, (s[1] - p[1]) / L], at = (v: number): XY => [p[0] + u[0] * v, p[1] + u[1] * v];
    for (let j = 0; j < r.length; j++) {
      const c = r[j], d = r[(j + 1) % r.length], cx = c[0] - p[0], cy = c[1] - p[1], dx = d[0] - p[0], dy = d[1] - p[1];
      if (Math.abs(cx * u[1] - cy * u[0]) > 0.16 || Math.abs(dx * u[1] - dy * u[0]) > 0.16) continue;
      const t0 = Math.max(0, cx * u[0] + cy * u[1]), t1 = Math.min(L, dx * u[0] + dy * u[1]); if (t1 - t0 > 0.2) o.push({ a: at(t0), b: at(t1), n: [u[1], -u[0]] });
    }
  }
  return o;
}
/**
 * Rejani R konturigacha kengaytirish: fasaddagi har xona tashqariga, yangi fasadgacha uzayadi (devorlar oʻz chizigʻida davom etadi).
 * Zina va lift joyida qoladi, ular oldidagi joy — xollning davomi (front). R tashqariga chiqmasa — reja oʻzgarmaydi.
 */
export function widenPlan(base: RulePlan, r0: XY[], R: XY[]): { plan: RulePlan; ring: XY[]; front: XY[][] } {
  const r = ccwR(r0); if (sum(diff([R], [r], 0.05)) < 0.5 || inter([R], [r]).length !== 1) return { plan: base, ring: r0, front: [] };
  const W = ccwR(cleanRing(union([r, R])[0], 0.05)), core = [...base.stairs, ...base.lifts], front: XY[][] = [];
  const quad = (f: { a: XY; b: XY; n: XY }): XY[] => [off(f.a, f.n, -0.16), off(f.b, f.n, -0.16), off(f.b, f.n, 40), off(f.a, f.n, 40)];
  const apts = base.apts.map(a => ({ ...a })), rooms = base.rooms.map(q => ({ ...q })), rest = base.rest.map(ring => ({ ring }));
  const secs = base.sections.map(s => ({ s, mop: s.mop.map(ring => ({ ring })) })), mop = secs.length ? secs.flatMap(x => x.mop) : base.mop.map(ring => ({ ring }));
  const all: { ring: XY[] }[] = [...mop, ...apts, ...rooms, ...rest];
  for (const q of core) for (const f of faces(q, r)) for (const p of diff(inter([quad(f)], [W]), [...all.map(u => u.ring), ...core, ...front], 0.1)) if (union([q, p], 0.01).length === 1) front.push(p);
  const glue = (u: { ring: XY[] }, p: XY[]): boolean => { const j = union([u.ring, p], 0.01); if (j.length !== 1) return false; u.ring = cleanRing(j[0], 0.05); return true; };
  const rel = [...core, ...front];
  for (const u of all) for (const f of faces(u.ring, r)) for (const p of diff(inter([quad(f)], [W]), [...all.filter(x => x !== u).map(x => x.ring), ...rel], 0.05)) glue(u, p);
  // tashqi burchaklar va qolgan boʻlaklar — eng uzun qoʻshnisiga
  for (let g = 0; g < 3; g++) {
    const left = diff([W], [...all.map(u => u.ring), ...rel], 0.05).filter(p => sum(inter([p], [r], 0.01)) < 0.3 * area(p)); let any = false;
    for (const p of left) for (const { u } of [...apts, ...rooms, ...mop].map(u => ({ u, l: sharedEdge(p, u.ring).len })).filter(x => x.l > 0.2).sort((a, b) => b.l - a.l)) if (glue(u, p)) { any = true; break; }
    if (!any) break;
  }
  // kirish xolli ham yangi fasadgacha
  const entry = (e: XY[]): XY[] => { const o = { ring: e }; for (const f of faces(e, r)) for (const p of diff(inter([quad(f)], [W]), core, 0.05)) glue(o, p); return o.ring; };
  // konstruktiv oʻqlar fasadgacha davom etadi (derazalar oʻqlar orasida qoladi)
  const reach = (p: XY, d: XY): XY => { let t = Infinity; for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length], ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-9) continue; const s = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, k = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den; if (s > -0.05 && k > -1e-6 && k < 1 + 1e-6) t = Math.min(t, s); } return t > 0 && t < 40 ? off(p, d, t) : p; };
  const onR = (p: XY) => r.some((a, i) => { const b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) < 0.4; });
  const axisLines = base.axisLines?.map(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return [onR(a) ? reach(a, [-d[0], -d[1]]) : a, onR(b) ? reach(b, d) : b] as [XY, XY]; });
  const sections = secs.map(({ s, mop }) => ({ ...s, mop: mop.map(m => m.ring), ...(s.entry ? { entry: s.entry.map(entry) } : {}) }));
  return { plan: { ...base, apts: apts.map(a => ({ ...a, area: area(a.ring) })), rooms, rest: rest.map(q => q.ring), sections, mop: mop.map(m => m.ring), ...(axisLines ? { axisLines } : {}) }, ring: W, front };
}
/** Noturar qavat rejasi (keng savdo qavati, konsol ostidagi 1-qavat): asosiy reja shu konturgacha kengayadi yoki kesiladi; xonalar turini floorVariant beradi */
export function lowerPlan(base: RulePlan, r: XY[], R: XY[]): { plan: RulePlan; ring: XY[] } {
  const w = widenPlan(base, r, R), P = w.plan, ring = cleanRing(ccwR(union([R, ...inter([...base.stairs, ...base.lifts], [w.ring], 0.01)])[0]), 0.05), cl = (a: XY[][]) => inter(a, [ring], 0.1);
  const own = (k: number) => w.front.filter(q => { const l = (s: RuleSection) => sharedAny(q, [...s.stairs, ...s.lifts]).len; return P.sections.every((s, i) => i === k || l(s) < l(P.sections[k])); });
  const sections = P.sections.map((s, k) => ({ ...s, mop: [...cl(s.mop), ...cl(own(k))], ...(s.entry ? { entry: cl(s.entry) } : {}), apts: [] as number[] })), apts: RuleApt[] = [];
  P.apts.forEach(a => cl([a.ring]).forEach(q => { sections[a.sec]?.apts.push(apts.length); apts.push({ ...a, ring: q, area: area(q) }); }));
  const plan: RulePlan = { ...P, apts, sections, mop: sections.length ? sections.flatMap(s => s.mop) : [...cl(P.mop), ...cl(w.front)], rooms: P.rooms.flatMap(q => cl([q.ring]).slice(0, 1).map(g => ({ ...q, ring: g }))), rest: cl(P.rest) };
  delete plan.extRing; delete plan.unbuilt; return { plan, ring };
}

interface Unit { ring: XY[]; base?: RuleApt; /** oʻtma (seksiya uchi) */ thru?: boolean }

// ——— Yurish yoʻli: zina → lift → kvartira eshigi ———
// Umumiy devor uzunligi yetarli emas: xolldan 0,1–0,5 m tasma qolsa ham devor «umumiy» boʻladi, lekin undan oʻtib boʻlmaydi.
// Shuning uchun xoll 0,45 m ichkariga suriladi — qolgan joydan 0,9 m kenglikda yurish mumkin; zina, lift va eshiklar shu joyga ulanadi.
const CLR = 0.45, STEP = CLR + 0.02;
/** lift eshigi oldidagi xoll chuqurligi, m */
const LIFT_HALL = 1.5;
const strips = (mp: MultiPolygon, d: number): Polygon[] => mp.flatMap(pp => pp.flatMap(r => r.slice(0, -1).map((a, i) => { const b = r[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[0] - a[0]) / L * d, ey = (b[1] - a[1]) / L * d; return [[[a[0] - ex - ey, a[1] - ey + ex], [b[0] + ex - ey, b[1] + ey + ex], [b[0] + ex + ey, b[1] + ey - ex], [a[0] - ex + ey, a[1] - ey - ex], [a[0] - ex - ey, a[1] - ey + ex]]] as Polygon; })));
/** burilgan binoda deyarli ustma-ust chiziqlar 1–2 mm li «tishlar» va bir chiziqdagi ortiqcha uchlar qoldiradi: 12 uchli xoll 60 uchli boʻlib,
 *  keyingi amal bir necha baravar sekinlashadi — 3 mm aniqlikda tekislanadi */
const smooth = (mp: MultiPolygon, e = 0.003): MultiPolygon => mp.map(pp => pp.map(r0 => {
  let r = r0.slice(0, -1);
  for (let g = 0; g < 4; g++) {
    const n = r.length, o: typeof r = [];
    for (let i = 0; i < n; i++) { const a = o.length ? o[o.length - 1] : r[(i - 1 + n) % n], b = r[i], c = r[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < e || (L > e && Math.abs((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) < e * L)) continue; o.push(b); }
    if (o.length < 3) return r0; if (o.length === n) break; r = o;
  }
  return [...r, r[0]];
}));
/** oʻqlarga parallel shaklni d ga toraytirish (d > 0) yoki kengaytirish (d < 0): avval gorizontal, keyin vertikal — umumiy usuldan ~10 marta tez */
export function morph(mp: MultiPolygon, d: number): MultiPolygon {
  const r6 = (v: number) => Math.round(v * 1e6) / 1e6, uniq = (v: number[]) => [...new Set(v)].sort((a, b) => a - b), res: MultiPolygon = [];
  type Iv = [number, number][];
  const shift = (iv: Iv): Iv => { const o: Iv = []; for (const [a, b] of iv) { const p = r6(a + d), q = r6(b - d), l = o[o.length - 1]; if (q <= p) continue; if (l && p <= l[1]) l[1] = Math.max(l[1], q); else o.push([p, q]); } return o; };
  for (const part of d > 0 ? mp.map(pp => [pp]) : [mp]) {
    // 1) gorizontal: har y-tasmada shakl ichidagi oraliqlar
    const E = part.flatMap(pp => pp.flatMap(r => r.slice(0, -1).map((p, i) => [p, r[i + 1]] as const))).filter(([p, q]) => p[0] === q[0]), ys = uniq(part.flatMap(pp => pp.flatMap(r => r.map(p => p[1])))), rows: Iv[] = [];
    for (let j = 0; j + 1 < ys.length; j++) { const m = (ys[j] + ys[j + 1]) / 2, xs = E.filter(([p, q]) => (p[1] > m) !== (q[1] > m)).map(([p]) => p[0]).sort((a, b) => a - b), iv: Iv = []; for (let i = 0; i + 1 < xs.length; i += 2) iv.push([xs[i], xs[i + 1]]); rows.push(shift(iv)); }
    // 2) vertikal: har x-tasmada ketma-ket qatorlar
    const X = uniq(rows.flat(2)), cols: Iv[] = [];
    for (let i = 0; i + 1 < X.length; i++) { const m = (X[i] + X[i + 1]) / 2, iv: Iv = []; rows.forEach((row, j) => { if (!row.some(([a, b]) => a < m && m < b)) return; const l = iv[iv.length - 1]; if (l && l[1] === ys[j]) l[1] = ys[j + 1]; else iv.push([ys[j], ys[j + 1]]); }); cols.push(shift(iv)); }
    // 3) katakchalar chegarasi — halqalar (ichi chap tomonda); diagonal tutashgan burchakda chapga burilib, ikki boʻlak ajratiladi
    const Y = uniq(cols.flat(2)), nx = cols.length, ny = Y.length - 1, on = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < ny && cols[i].some(([a, b]) => a <= Y[j] && Y[j + 1] <= b), next = new Map<string, [number, number][]>();
    const edge = (a: number, b: number, c: number, e: number) => { const k = `${a},${b}`; next.set(k, [...(next.get(k) ?? []), [c, e]]); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (on(i, j)) { if (!on(i, j - 1)) edge(i, j, i + 1, j); if (!on(i + 1, j)) edge(i + 1, j, i + 1, j + 1); if (!on(i, j + 1)) edge(i + 1, j + 1, i, j + 1); if (!on(i - 1, j)) edge(i, j + 1, i, j); }
    const outer: Polygon = [], holes: Polygon = [];
    for (const [k0] of next) while (next.get(k0)?.length) {
      const s = k0.split(',').map(Number) as [number, number], ring: [number, number][] = []; let p = s, dir: [number, number] = [0, 0];
      do {
        const c = next.get(p.join())!, l = c.length > 1 && (dir[0] || dir[1]) ? c.findIndex(q => dir[0] * (q[1] - p[1]) - dir[1] * (q[0] - p[0]) > 0) : 0, q = c.splice(Math.max(0, l), 1)[0], n: [number, number] = [Math.sign(q[0] - p[0]), Math.sign(q[1] - p[1])];
        if (n[0] !== dir[0] || n[1] !== dir[1]) ring.push([X[p[0]], Y[p[1]]]); dir = n; p = q;
      } while (p[0] !== s[0] || p[1] !== s[1]);
      if (ring.length > 4 && (ring[0][0] === ring[1][0]) === (ring[0][0] === ring[ring.length - 1][0]) && (ring[0][1] === ring[1][1]) === (ring[0][1] === ring[ring.length - 1][1])) ring.shift();
      ring.push(ring[0]); (signedArea(ring as XY[]) > 0 ? outer : holes).push(ring);
    }
    const polys: Polygon[] = outer.map(r => [r]);
    for (const h of holes) (polys.find(pp => inRing([(h[0][0] + h[1][0]) / 2, (h[0][1] + h[1][1]) / 2], pp[0])) ?? polys[0]).push(h);
    res.push(...polys);
  }
  return res;
}
const straight = (mp: MultiPolygon): boolean => mp.every(pp => pp.every(r => r.every((p, i) => !i || p[0] === r[i - 1][0] || p[1] === r[i - 1][1])));
const erode = (mp: MultiPolygon, d: number): MultiPolygon => { if (!mp.length) return []; if (straight(mp)) return morph(mp, d); try { return smooth(polygonClipping.difference(mp, ...strips(mp, d))); } catch { return []; } };
const grow = (mp: MultiPolygon, d: number): MultiPolygon => { if (!mp.length) return []; if (straight(mp)) return morph(mp, -d); try { return polygonClipping.union(mp, ...strips(mp, d)); } catch { return mp; } };
const joinMP = (a: XY[][]): MultiPolygon => { if (!a.length) return []; try { return polygonClipping.union(MPs(a)); } catch { return MPs(a); } };
/** qoʻshni boʻlaklarni birlashtirish; teshikli shakl halqa bilan ifodalanmaydi — unda boʻlaklar oʻz holicha qoladi */
const join = (a: XY[][]): XY[][] => { const m = joinMP(a); return m.some(pp => pp.length > 1) ? a : out(m, 0.02); };
const inRing = (p: XY, r: number[][]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const inPoly = (p: XY, pp: Polygon): boolean => inRing(p, pp[0]) && !pp.slice(1).some(h => inRing(p, h));
/** halqa boʻylab nuqtalar (eshik oʻrni nomzodlari) va tashqi normal */
function* along(r: XY[], step = 0.15): Generator<{ c: XY; n: XY }> {
  const s = signedArea(r) < 0 ? -1 : 1;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 2 * CLR) continue; const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L, k = Math.max(1, Math.round((L - 2 * CLR) / step)); for (let j = 0; j <= k; j++) { const u = CLR + (L - 2 * CLR) * j / k; yield { c: [p[0] + ux * u, p[1] + uy * u], n: [uy * s, -ux * s] }; } }
}
const off = (c: XY, n: XY, d: number): XY => [c[0] + n[0] * d, c[1] + n[1] * d];
/** zina va liftga asosiy qavatda qayerdan kiriladi — yuqori qavatda ham shu joylar ochiq qolishi shart */
interface Serve { ok: boolean; stairs: XY[][]; lifts: XY[][]; /** lift eshigidan oqilona kesim joyi */ landing: XY[]; /** nomzodlarda xoll shakli koʻp takrorlanadi */ halls: Map<string, Hall> }
interface Hall { mop: XY[][]; C: Polygon | null; doors: Map<string, XY[]> }
function serveOf(s: { mop: XY[][]; stairs: XY[][]; lifts: XY[][] }, base: RulePlan): Serve {
  const E = erode(joinMP(s.mop), CLR), any = (p: XY) => E.some(pp => inPoly(p, pp)), landing: XY[] = [];
  const stairs = s.stairs.map(q => [...along(q)].map(x => off(x.c, x.n, STEP)).filter(any));
  const mid = (r: XY[]) => r.reduce((t, p) => [t[0] + p[0] / r.length, t[1] + p[1] / r.length] as XY, [0, 0] as XY);
  const lifts = s.lifts.map(l => {
    // seksiyadagi lift va reja roʻyxatidagi lift — bir joydagi ikki nusxa boʻlishi mumkin (havola emas, oʻrin boʻyicha topiladi)
    const m = mid(l), i = base.lifts.findIndex(q => { const o = mid(q); return Math.hypot(o[0] - m[0], o[1] - m[1]) < 0.3; }), d = base.liftDoors?.[i]; if (!d) return [];
    const c: XY = [(d[0][0] + d[1][0]) / 2, (d[0][1] + d[1][1]) / 2], L = Math.hypot(d[1][0] - d[0][0], d[1][1] - d[0][1]) || 1;
    let n: XY = [(d[1][1] - d[0][1]) / L, -(d[1][0] - d[0][0]) / L]; if ((c[0] - m[0]) * n[0] + (c[1] - m[1]) * n[1] < 0) n = [-n[0], -n[1]];
    const ps = [STEP, 0.7, 0.9, LIFT_HALL - CLR - 0.02].map(t => off(c, n, t)); landing.push(off(c, n, LIFT_HALL)); return ps.filter(any);
  });
  const v: Serve = { ok: true, stairs: stairs.filter(p => p.length), lifts: lifts.filter(p => p.length), landing, halls: new Map() };
  v.ok = v.stairs.length > 0 && E.some(pp => serves(pp, v)); return v;
}
const serves = (pp: Polygon, v: Serve): boolean => v.stairs.every(ps => ps.some(p => inPoly(p, pp))) && v.lifts.every(ps => ps.every(p => inPoly(p, pp)));
const rkey = (r: XY[]) => r.map(p => `${q3(p[0])},${q3(p[1])}`).join(' ');
const hallOf = (mop: XY[][], v: Serve): Hall => {
  const k = mop.map(rkey).join('|'); let h = v.halls.get(k);
  if (!h) v.halls.set(k, h = { mop, C: v.ok ? erode(joinMP(mop), CLR).find(pp => serves(pp, v)) ?? null : null, doors: new Map() });
  return h;
};
const CORE = new Map<string, Polygon | null>();
/** kvartiraning asosiy qismi (0,9 m dan tor joylarsiz) */
function bodyOf(r: XY[], k = rkey(r)): Polygon | null {
  let v = CORE.get(k);
  if (v === undefined) { const e = erode([P1(r)], CLR), ar = (pp: Polygon) => area(pp[0] as XY[]); v = e.length ? e.reduce((b, q) => ar(q) > ar(b) ? q : b) : null; if (CORE.size > 4000) CORE.clear(); CORE.set(k, v); }
  return v;
}
/** kvartira eshigi mumkin boʻlgan nuqtalar: tashqarisida — zina va liftga ulangan xoll, ichkarisida — kvartiraning asosiy qismi */
function doorsOf(r: XY[], H: Hall): XY[] {
  const k = rkey(r); let v = H.doors.get(k);
  if (!v) { v = []; if (H.C && sharedAny(r, H.mop).len >= 0.9) { const B = bodyOf(r, k); if (B) for (const { c, n } of along(r)) if (inPoly(off(c, n, STEP), H.C) && inPoly(off(c, n, -STEP), B)) v.push(c); } H.doors.set(k, v); }
  return v;
}
const access = (r: XY[], H: Hall): boolean => H.C ? doorsOf(r, H).length > 0 : sharedAny(r, H.mop).len >= 0.95;

/** kvartira boʻlishga yaroqlimi: maydon, deraza, eshik, eng tor joyi */
function bad(u: Unit, H: Hall, mods: FacadeMod[]): number {
  const A = area(u.ring); let b = 0;
  if (A < A_MIN - 0.3) b += 1 + (A_MIN - A) / A_MIN;
  if (winCredit(u.ring, mods) < 2.4) b += 1.5;
  if (!access(u.ring, H)) b += 2;
  return b + narrow(u.ring, A);
}
/** d ga toraytirilgan konturning eng katta boʻlagi, m² */
const shrunk = (r: XY[], d: number): number => { const mp = [P1(r)]; if (!straight(mp)) return area(insetRing(r, d, undefined, 0.2) ?? []); const b = morph(mp, d).map(pp => pp[0].slice(0, -1) as XY[]).sort((x, y) => area(y) - area(x))[0]; return b && area(b) > 0.2 ? area(cleanRing(b)) : 0; };
/** eng tor joyi 3 m dan kam: 1,2 — hamma joyi, 0,6 — deyarli hammasi. Nomzodlarda kontur takrorlanadi — natija eslab qolinadi */
const NARROW = new Map<string, number>();
function narrow(r: XY[], A: number): number {
  const k = r.map(p => `${q3(p[0])},${q3(p[1])}`).join(' '); let v = NARROW.get(k);
  if (v == null) {
    const o = obb2(r), c = Math.abs(o.L * o.S - A) < 0.01 * A ? Math.max(0, o.L - W_MIN) * Math.max(0, o.S - W_MIN) : shrunk(r, W_MIN / 2);
    v = c < 0.2 ? 1.2 : c < 0.12 * A ? 0.6 : 0;
    // ikki boʻlak tor boʻyin bilan ulangan (masalan yoʻlakning ikki tomoni) — bitta kvartira emas
    if (r.length > 4) { const P = r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0), e = A - 0.45 * P; if (e > 3 && shrunk(r, 0.45) < 0.8 * e) v += 3; }
    if (NARROW.size > 4000) NARROW.clear(); NARROW.set(k, v);
  }
  return v;
}
/** yaroqsiz birliklarni qoʻshnisiga qoʻshish; qolgani — kvartira emas */
function repair(us: Unit[], frags: XY[][], H: Hall, mods: FacadeMod[]): { units: Unit[]; lost: XY[][] } {
  let units = us.map(u => ({ ...u })); const lost: XY[][] = [];   // nusxa: nomzodlar bir-birining birligini oʻzgartirmasin
  const attach = (ring: XY[], pool: Unit[]): boolean => {
    const c = pool.map(u => ({ u, l: sharedEdge(ring, u.ring).len })).filter(x => x.l > 0.6).sort((x, y) => y.l - x.l);
    for (const { u } of c) { const r = union([ring, u.ring]); if (r.length === 1 && Math.abs(area(r[0]) - area(ring) - area(u.ring)) < 0.5) { u.ring = cleanRing(r[0], 0.05); return true; } }
    return false;
  };
  for (const f of frags) if (!attach(f, units)) lost.push(f);
  for (let g = 0; g < 12; g++) {
    const w = units.map((u, i) => ({ i, b: bad(u, H, mods) })).filter(x => x.b > 0.9).sort((x, y) => area(units[x.i].ring) - area(units[y.i].ring))[0];
    if (!w) break;
    const u = units[w.i], rest = units.filter((_, i) => i !== w.i).map(x => ({ ...x }));
    // avval oddiy qoʻshni; oʻtma kvartira faqat boshqa iloji boʻlmasa kattalashadi
    if (!attach(u.ring, rest.filter(x => !x.thru)) && !attach(u.ring, rest)) lost.push(u.ring);
    units = rest;
  }
  return { units, lost };
}
/** reja bahosi (kichik — yaxshi): yoʻqotilgan maydon, yaroqsizlik, oʻlchamning 45–100 m² dan chetlashishi, tor kvartiralar */
function cost(units: Unit[], lost: XY[][], H: Hall, mods: FacadeMod[]): number {
  let c = sum(lost) * 1.5 + sum(H.mop) * 0.8;
  for (const u of units) {
    const A = area(u.ring), o = obb2(u.ring), f = winCredit(u.ring, mods);
    c += bad(u, H, mods) * 60;
    if (A > 110) c += (A - 110) * 1.2; if (A > 140) c += (A - 140) * 2;
    if (A < 42) c += (42 - A) * 0.8;
    // tasma: chuqurligi 4,5 m dan kam — xonalar ketma-ket (anfilada)
    if (o.S < 4.5) c += (4.5 - o.S) * 14 + Math.max(0, o.L - 9) * 1.5;
    // toʻliq emas shakl (L, tish)
    c += (1 - A / (o.L * o.S || 1)) * 30;
    if (f < A / 14) c += (A / 14 - f) * 6;
  }
  return c;
}

/** ichki reja bahosi shundan yomon boʻlsa — xonalar chizilmaydi (kvartira turi va maydoni qoladi) */
const INNER_BAD = 26;
const LIVE: InKind[] = ['umumiy', 'xona', 'yotoq', 'master'];
interface Inner { door?: XY; rooms: number; flip?: true; s: number }
/** kichik — yaxshi: sigʻmagan xona, meʼyor kamchiligi, ortiqcha kiyimxona, juda katta xona (yotoqxona 22 m² dan), oshxona yotoqxona bilan bitta xonada, lift yonidagi yashash xonasi */
function innerScore(I: AptInterior | null, a: RuleApt, mods: FacadeMod[], lifts: XY[][]): number {
  if (!I || !I.rooms.length) return 99;
  const g = I.rooms.filter(q => q.kind === 'garderob'), ga = g.reduce((t, q) => t + q.area, 0), live = I.rooms.filter(q => LIVE.includes(q.kind));
  return (I.simple ? 8 : 0) + Math.max(0, a.rooms - (I.kFit ?? a.rooms)) * 40 + normScore(normViol(I, a, mods)) + Math.max(0, ga - 7) * 1.5 + Math.max(0, g.length - 1) * 5
    + live.reduce((t, q) => t + Math.max(0, q.area - (q.kind === 'yotoq' || q.kind === 'master' ? 22 : 36)) * 0.8, 0) + (a.rooms > 1 && live.some(q => q.kind === 'xona') ? 5 : 0) + (lifts.length && live.some(q => lifts.some(l => sharedEdge(q.ring, l, 0.3).len > 0.3)) ? 30 : 0);
}
/**
 * Kvartira ichida yurish (0,1 m toʻr): eshik ortida 0,85 m kenglikda joy bormi va kirishdan har xonaga eshik orqali borib boʻladimi.
 * Andozalar tor yoki L shakldagi kvartirada baʼzan eshiksiz xona, eshigi konturdan tashqarida qolgan xona yoki 0,4 m li hojatxona beradi —
 * bunday ichki reja jarima oladi (boshqa eshik joyi yoki xonalar soni tanlanadi, hech biri boʻlmasa xonalar chizilmaydi).
 */
function walkIn(I: AptInterior, r: XY[], d: XY): number {
  let w = 0; const T = 0.1, wet = I.rooms.filter(q => q.kind === 'sanuzel' || q.kind === 'vanna'), eni = new Map(I.rooms.map(q => [q, roomWidth(q.ring) - T]));
  if (!wet.some(q => eni.get(q)! >= 1.05)) w += 40;
  for (const q of I.rooms) { const e = eni.get(q)!; if ((q.kind === 'sanuzel' || q.kind === 'vanna') && e < 1.05 || q.kind === 'hx' && e < 0.75) w += 25; if (q.kind === 'hx') w += Math.max(0, q.area - 5) * 3; if (q.kind === 'prixojaya') w += Math.max(0, q.area - 14) * 1.5; }
  const G = 0.1, xs = r.map(p => p[0]), ys = r.map(p => p[1]), x0 = Math.min(...xs) - 0.3, y0 = Math.min(...ys) - 0.3, W = Math.ceil((Math.max(...xs) + 0.3 - x0) / G), H = Math.ceil((Math.max(...ys) + 0.3 - y0) / G);
  const segs: [XY, XY][] = [...r.map((p, i) => [p, r[(i + 1) % r.length]] as [XY, XY]), ...I.walls], D = new Float32Array(W * H).fill(81);   // eng yaqin devorgacha masofa kvadrati
  for (const [a, b] of segs) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, R = 0.5, c = (v: number, o: number, m: number) => Math.max(0, Math.min(m, Math.round((v - o) / G)));
    for (let j = c(Math.min(a[1], b[1]) - R, y0, H - 1); j <= c(Math.max(a[1], b[1]) + R, y0, H - 1); j++) for (let i = c(Math.min(a[0], b[0]) - R, x0, W - 1); i <= c(Math.max(a[0], b[0]) + R, x0, W - 1); i++) {
      const x = x0 + (i + 0.5) * G - a[0], y = y0 + (j + 0.5) * G - a[1], t = Math.max(0, Math.min(1, (x * dx + y * dy) / L2)), ex = x - t * dx, ey = y - t * dy, h = ex * ex + ey * ey, k = j * W + i; if (h < D[k]) D[k] = h;
    }
  }
  const flood = (c0: number, reach: number): Uint8Array => {
    const clear = c0 * c0, o = new Uint8Array(W * H), st: number[] = [], m = Math.ceil(reach / G), ci = Math.floor((d[0] - x0) / G), cj = Math.floor((d[1] - y0) / G);
    for (let j = Math.max(0, cj - m); j <= Math.min(H - 1, cj + m); j++) for (let i = Math.max(0, ci - m); i <= Math.min(W - 1, ci + m); i++) { const x = x0 + (i + 0.5) * G, y = y0 + (j + 0.5) * G, k = j * W + i; if (D[k] > clear && Math.hypot(x - d[0], y - d[1]) < reach && inRing([x, y], r)) { o[k] = 1; st.push(k); } }
    while (st.length) { const k = st.pop()!; for (const n of [k - 1, k + 1, k - W, k + W]) if (n >= 0 && n < W * H && !o[n] && D[n] > clear) { o[n] = 1; st.push(n); } }
    return o;
  };
  if (flood(CLR - 0.04, 0.75).reduce((t, v) => t + v, 0) * G * G < 0.4) w += 30;
  const got = flood(0.24, 0.6);
  for (const q of I.rooms) {
    let n = 0, g = 0; const px = q.ring.map(p => p[0]), py = q.ring.map(p => p[1]);
    for (let j = Math.max(0, Math.floor((Math.min(...py) - y0) / G)); j <= Math.min(H - 1, (Math.max(...py) - y0) / G); j++) for (let i = Math.max(0, Math.floor((Math.min(...px) - x0) / G)); i <= Math.min(W - 1, (Math.max(...px) - x0) / G); i++) { const k = j * W + i; if (D[k] > 0.24 * 0.24 && inRing([x0 + (i + 0.5) * G, y0 + (j + 0.5) * G], q.ring)) { n++; g += got[k]; } }
    if (n > 8 && g < 0.6 * n) w += LIVE.includes(q.kind) || q.kind === 'sanuzel' || q.kind === 'vanna' || q.kind === 'oshxona' ? 40 : 12;
  }
  return w;
}
/** Eshik joyi (yoʻlak yoki xoll bilan umumiy devor boʻylab), xonalar soni va koʻzgu — ichki reja eng yaxshi chiqadigani */
function bestInner(a: RuleApt, mods: FacadeMod[], doors: XY[], lifts: XY[][], /** sinaladigan eshik joylari soni */ nd: number, /** nomzodlarda bitta kvartira qayta uchraydi — ichki reja bahosi eslab qolinadi */ memo: Map<string, { I: AptInterior | null; s: number; w?: number }>): Inner {
  const near = lifts.filter(l => sharedEdge(a.ring, l, 0.3).len > 0.3), at = (d: XY) => doors.some(q => Math.hypot(q[0] - d[0], q[1] - d[1]) < 0.12), own = !doors.length || at(a.door);
  // sukutdagi eshik (umumiy devor oʻrtasi) yurib boʻlmaydigan tasmaga tushsa — borib boʻladigan nuqtalarning oʻrtadagisi
  let b: Inner = { rooms: a.rooms, s: Infinity, ...(own ? {} : { door: doors[doors.length >> 1] }) };
  const test = (door: XY | undefined, k: number, flip?: true) => {
    const x: RuleApt = { ...a, rooms: k, walls: [], ...(door ? { door } : {}), ...(flip ? { inner: { ...(a.inner ?? {}), flip } } : {}) };
    const key = `${k}${flip ? 'k' : ''}${near.length ? 'L' : ''}|${rkey([x.door])}|${rkey(a.ring)}`; let v = memo.get(key);
    if (!v) { let I: AptInterior | null = null; try { I = noFurniture(() => aptInterior(x, mods)); } catch { I = null; } memo.set(key, v = { I, s: innerScore(I, x, mods, near) }); }
    let s = v.s + (a.rooms - k) * 12 + (door ? 1 : 0) + (flip ? 1 : 0);
    if (v.I && s < b.s - 1e-6) s += v.w ??= walkIn(v.I, a.ring, v.I.entry ?? x.door);
    if (s < b.s - 1e-6) b = { ...(door ? { door } : {}), rooms: k, ...(flip ? { flip } : {}), s };
  };
  if (own) { test(undefined, a.rooms); if (b.s <= 8) return b; }
  const step = Math.max(1, Math.ceil(doors.length / nd));
  const lite = nd < 4, ks = a.rooms > 1 && !lite ? [a.rooms, a.rooms - 1] : [a.rooms];
  for (const d of [...(own ? [undefined] : []), ...doors.filter((_, i) => i % step === step >> 1)]) { for (const k of ks) { if (d || k !== a.rooms) test(d, k); if (near.length && !(lite && d)) test(d, k, true); } if (b.s <= 5) break; }
  return b;
}

/**
 * base — asosiy qavat rejasi (baseRing konturida), R — shu qavatlarning konturi, modsOf — kontur boʻyicha fasad modullari.
 */
export function stepPlan<M extends FacadeMod>(base: RulePlan, baseRing: XY[], R0: XY[], modsOf: (r: XY[]) => M[], size: 'S' | 'M' | 'L' = 'M', /** yuqori qavat polining sathi, m */ topZ = 30, /** konsol qavatda zina va lift oldidagi joy (widenPlan) — xollning davomi */ front: XY[][] = [], /** kengaytirilmagan asosiy reja kvartiralari (shu tartibda) */ low: RuleApt[] = base.apts): StepPlan<M> {
  const R = signedArea(R0) < 0 ? [...R0].reverse() : R0, note: StepNote = {};
  // asosiy rejada kvartira va yadro devori orasida 0,1 m tirqish qolishi mumkin (oʻqqa tekislash) — kvartira kattalashganda u xona ichida
  // «devor» boʻlib qoladi, shuning uchun tirqish yonidagi kvartiraga oldindan qoʻshiladi (yoʻlakning oʻz ichidagi tirqish — yoʻlakka)
  const bApt = base.apts.map(a => a.ring), gaps: XY[][] = [];
  for (const g of diff([baseRing], [...bApt, ...base.mop, ...base.stairs, ...base.lifts, ...base.rooms.map(q => q.ring), ...base.rest, ...base.fireWalls, ...front], 0.02)) {
    if (obb2(g).S > 0.35) continue;
    const j = bApt.map((r, i) => ({ i, l: sharedEdge(g, r).len })).filter(x => x.l > 0.3).sort((x, y) => y.l - x.l)[0]; if (!j) { gaps.push(g); continue; }
    const u = union([bApt[j.i], g]); if (u.length === 1) bApt[j.i] = cleanRing(u[0], 0.05);
  }
  const S = (base.sections.length ? base.sections : [{ mop: base.mop, stairs: base.stairs, lifts: base.lifts, apts: base.apts.map((_, i) => i), corridorLen: base.corridorLen, corner: false } as RuleSection]).map((s0, k) => {
    const s: RuleSection = gaps.length ? { ...s0, mop: s0.mop.map(m => { let r = m; for (const g of gaps) if (sharedEdge(g, r).len > 0.3) { const u = union([r, g]); if (u.length === 1) r = u[0]; } return r; }) } : s0;
    const own = s.apts.map(i => base.apts[i] ? { ...base.apts[i], ring: bApt[i] } : base.apts[i]).filter(Boolean), oRooms = base.rooms.filter(q => q.sec === k);
    return { s, own, oRooms, region: union([...own.map(a => a.ring), ...s.mop, ...s.stairs, ...s.lifts, ...oRooms.map(q => q.ring)]), v: serveOf(s, base), box: [] as XY[][], hx: [] as XY[][], dead: false };
  });
  // 1) yadro va uning oldidagi xoll: kontur kessa — birga terrasaga chiqib turgan minora boʻlib qoladi (terrasaga chiqish ham shu yerdan)
  for (const x of S) {
    const core = [...x.s.stairs, ...x.s.lifts]; if (!core.length) continue;
    const inA = sum(inter(core, [R], 0.01)), all = sum(core);
    if (inA / all < 0.3) { x.dead = true; note.core = true; continue; }
    const { U } = obb2(core.reduce((b, q) => area(q) > area(b) ? q : b)), V: XY = [-U[1], U[0]];
    type BB = [number, number, number, number];
    const bb = (rs: XY[][]): BB => { const p = rs.flat(), a = p.map(q => q[0] * U[0] + q[1] * U[1]), b = p.map(q => q[0] * V[0] + q[1] * V[1]); return [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)]; };
    const f = (u: number, w: number): XY => [U[0] * u + V[0] * w, U[1] * u + V[1] * w], rect = ([a, b, c, d]: BB): XY[] => [f(a, c), f(b, c), f(b, d), f(a, d)];
    const pts = all - inA < 0.4 ? [] : diff(core, [R], 0.05);
    if (pts.length) {
      // qutini ichkariga 0,3 m uzaytirib, kontur bilan ishonchli qoʻshamiz
      const [u0, u1, v0, v1] = bb(pts), c = core.flat().reduce((t, p) => [t[0] + p[0], t[1] + p[1]] as XY, [0, 0] as XY).map(q => q / core.flat().length) as XY, cu = c[0] * U[0] + c[1] * U[1], cv = c[0] * V[0] + c[1] * V[1], e = 0.3;
      const b = inter([rect([cu < u0 ? u0 - e : u0, cu > u1 ? u1 + e : u1, cv < v0 ? v0 - e : v0, cv > v1 ? v1 + e : v1])], [baseRing])[0]; if (b) x.box = [b];
    }
    if (!x.v.ok) continue;
    const inR = inter(x.s.mop, [R], 0.02);
    if (!hallOf(inR, x.v).C) {
      const [a, b, c, d] = bb(core), o = diff(x.s.mop, [R], 0.02);
      for (const e of [1.2, 1.7, 2.3, 3, 300]) { x.hx = inter(o, [rect([a - e, b + e, c - e, d + e])], 0.02); if (hallOf([...inR, ...x.hx], x.v).C) break; }
      const C = hallOf([...inR, ...x.hx], x.v).C;
      if (C && x.hx.length) {
        // faqat yurish mumkin boʻlgan qismi (zina yonidagi tor tasmasiz); botiq joylari toʻldiriladi — xoll toʻgʻri toʻrtburchak chiqadi
        const w = interMP(MPs(x.hx), grow([C], CLR), 0.1), fill = w.length ? diff(inter([rect(bb(w))], [baseRing], 0.02), [R, ...core, ...x.box, ...x.oRooms.map(q => q.ring), ...w], 0.1).filter(q => area(q) < 6 && obb2(q).S > 0.3) : [];
        if (hallOf([...inR, ...w, ...fill], x.v).C) x.hx = join([...w, ...fill]);
      }
    }
    let H = hallOf([...inR, ...x.hx], x.v); if (!H.C || !x.hx.length) continue;
    // zina ortida qolgan boʻlakka xolldan eshik yetmasa — xoll terrasa ustidan 1,2 m uzaytiriladi (qavat maydonidan joy olmaydi)
    const solid = [...core, ...x.oRooms.map(q => q.ring)];
    for (const Z of diff(inter(x.region, [R]), [...solid, ...H.mop])) {
      if (area(Z) < 0.9 * A_MIN || narrow(Z, area(Z)) > 0.9 || doorsOf(Z, H).length) continue;
      const [a, b, c, d] = bb(x.hx), e = 1.2;
      const t = ([[a - e, a, c, d], [b, b + e, c, d], [a, b, c - e, c], [a, b, d, d + e]] as BB[]).map(q => diff(inter([rect(q)], [baseRing], 0.02), [R, ...solid], 0.1)).filter(q => q.length).map(q => ({ q, H: hallOf([...H.mop, ...q], x.v) })).filter(q => q.H.C && doorsOf(Z, q.H).length).sort((p, q) => sum(p.q) - sum(q.q))[0];
      if (t) { x.hx = [...x.hx, ...t.q]; H = t.H; }
    }
  }
  // kvartira maydoniga nisbatan juda katta minora (yadro qavat konturidan uzoqda) — bu qavatga kvartira joylanmaydi
  for (const x of S) if (!x.dead && sum(diff(union([...x.box, ...x.hx]), [R])) > TOWER_MAX * sum(inter(x.region, [R]))) { x.dead = true; x.box = []; x.hx = []; note.core = true; }
  const outer = S.flatMap(x => [...x.box, ...x.hx]), ring = outer.length ? cleanRing(union([R, ...outer])[0], 0.05) : R, mods = modsOf(ring);
  { const t = outer.length ? sum(diff([ring], [R])) : 0; if (t > 0.5) note.tower = t; }

  const INNER = new Map<string, Inner>(), TESTS = new Map<string, { I: AptInterior | null; s: number; w?: number }>();
  const inner = (a: RuleApt, D: XY[], lifts: XY[][], nd = 7): Inner => { const k = `${nd}|${a.rooms}|${q3(a.door[0])},${q3(a.door[1])}|${D.length ? `${D.length} ${rkey([D[0], D[D.length - 1]])}` : ''}|${rkey(a.ring)}`; let v = INNER.get(k); if (!v) INNER.set(k, v = bestInner(a, mods, D, lifts, nd, TESTS)); return v; };
  const apts: RuleApt[] = [], sections: RuleSection[] = [], halls: Hall[] = [], rest: XY[][] = [], rooms: RulePlan['rooms'] = [];
  const mk = (u: Unit, k: number): RuleApt => ({ rooms: u.thru ? 0 : u.base && area(u.ring) > 0.8 * u.base.area && area(u.ring) < 1.2 * u.base.area ? u.base.rooms : 0, ring: u.ring, area: area(u.ring), door: u.ring[0], mods: [], wet: [], walls: [], wing: u.base?.wing ?? 0, sec: k, ...(u.base?.court ? { court: true } : {}), ...(u.base?.hallDoor ? { hallDoor: u.base.hallDoor } : {}) });
  S.forEach(({ s, own, oRooms, region, v, hx, dead }, k) => {
    const fr0 = inter(front.filter(q => sharedAny(q, [...s.stairs, ...s.lifts]).len > 0.2), [ring], 0.1);
    if (dead) { const q = [...inter(region, [ring]), ...fr0]; note.lost = (note.lost ?? 0) + sum(q); rest.push(...q); halls.push(hallOf([], v)); sections.push({ ...s, mop: [], stairs: [], lifts: [], apts: [], corridorLen: 0 }); return; }
    const reg = inter(region, [R]), mopR = inter(s.mop, [R], 0.02), rms = oRooms.map(q => ({ q, r: inter([q.ring], [ring])[0] })).filter(x => x.r && area(x.r) > 1.5);
    const fixed = [...s.stairs, ...s.lifts, ...rms.map(x => x.r)];
    // xoll bilan pogʻona cheti orasidagi ingichka tasma xona boʻlmaydi — xollga qoʻshiladi (xoll yoruq boʻladi, terrasaga chiqadi)
    let thin: XY[][] = [];
    if (mopR.length) { const F = MPs(diff(reg, [...mopR, ...hx, ...fixed], 0.05)), M0 = [...mopR, ...hx]; try { thin = out(polygonClipping.difference(F, grow(erode(F, THIN / 2), THIN / 2)), 0.3).filter(t => { const o = obb2(t); return o.S < THIN && sharedAny(t, M0).len >= 0.6 * o.L && sharedEdge(t, R).len >= 0.6 * o.L && sharedEdge(t, baseRing).len < 0.3 * o.L; }); } catch { thin = []; } }
    const mop0 = join([...mopR, ...thin]);
    const c0: { us: Unit[]; fr: XY[][] } = { us: [], fr: [] };
    for (const a of own) { let ps = inter([a.ring], [R]); if (thin.length) ps = ps.flatMap(p => diff([p], thin)); if (ps[0]) c0.us.push({ ring: cleanRing(ps[0], 0.05), base: a }); c0.fr.push(...ps.slice(1)); }
    type Cand = { units: Unit[]; lost: XY[][]; H: Hall; c: number };
    /** xollning yadroga tutash qismi, undan ajralgan boʻlaklar va yurib boʻlmaydigan tasmalari */
    const MAIN = new Map<string, { H: Hall; off: XY[][]; dead: XY[][] }>();
    const mainOf = (m0: XY[][]) => {
      const key = m0.map(rkey).join('|'); let v0 = MAIN.get(key); if (v0) return v0;
      const h = hallOf(m0, v), J = join(h.mop), C = h.C;
      const main = J.length < 2 ? J : C ? J.filter(m => inRing(C[0][0] as XY, m)) : J.filter(m => sharedAny(m, [...s.stairs, ...s.lifts]).len > 0.5 || area(m) > 6);
      let dead: XY[][] = []; if (C) try { dead = out(polygonClipping.difference(MPs(main), grow([C], CLR)), 0.5); } catch { /* oʻzgarishsiz */ }
      MAIN.set(key, v0 = { H: { mop: main, C, doors: new Map() }, off: J.filter(m => !main.includes(m)), dead }); return v0;
    };
    const cand = (us: Unit[], fr: XY[][], mop: XY[][], add = 0): Cand => {
      const M0 = mainOf([...mop, ...hx]), C = M0.H.C, main = M0.H.mop; let H = M0.H;
      const r = repair(us, [...fr, ...M0.off], H, mods);
      // xollning yurib boʻlmaydigan tasmasi (zina yoni) — kattalashgan qoʻshni kvartiraga
      if (C) {
        const gone: XY[][] = [];
        for (const q of M0.dead) {
          const u = r.units.filter(x => x.thru || !x.base || area(x.ring) > 1.15 * x.base.area).map(x => ({ x, l: sharedEdge(q, x.ring).len })).filter(x => x.l >= 1).sort((a, b) => b.l - a.l)[0]; if (!u) continue;
          const j = union([q, u.x.ring]); if (j.length === 1 && Math.abs(area(j[0]) - area(q) - area(u.x.ring)) < 0.5) { u.x.ring = cleanRing(j[0], 0.05); gone.push(q); }
        }
        if (gone.length) H = hallOf(diff(main, gone, 0.02), v);
        H = trim(r.units, H);
      }
      return { units: r.units, lost: r.lost, H, c: cost(r.units, r.lost, H, mods) + add + (v.ok && !H.C ? 1e4 : 0) };
    };
    // yoʻlak keragidan keng boʻlsa (tasma qoʻshilgan) — 1,6 m qoldirib, ortiqchasi yonidagi kvartiraga beriladi
    function trim(us: Unit[], H0: Hall): Hall {
      let H = H0;
      for (const u of us) for (let e = 0; e < u.ring.length; e++) {
        const r = signedArea(u.ring) < 0 ? [...u.ring].reverse() : u.ring, p = r[e], q = r[(e + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 2.5) continue;
        const n: XY = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L], strip = (a: number, b: number): XY[] => [off(p, n, a), off(q, n, a), off(q, n, b), off(p, n, b)];
        const mid = off([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], n, 0.95); if (!H.mop.some(m => inRing(mid, m))) continue;   // oʻrtasi xollda boʻlmasa — tasma ham xollda emas
        if (sum(inter([strip(0, 1.9)], H.mop, 0.01)) < 0.985 * L * 1.9) continue;
        let t = 0; for (const x of [0.3, 0.6, 0.9, 1.2, 1.5]) { if (sum(inter([strip(0, x + 1.6)], H.mop, 0.01)) < 0.985 * L * (x + 1.6)) break; t = x; }
        if (!t) continue;
        const add = strip(0, t), j = union([r, add]), G = hallOf(join(diff(H.mop, [add], 0.02)), v); if (j.length !== 1 || !G.C) continue;
        const ring = cleanRing(j[0], 0.05); if (!us.every(w => access(w === u ? ring : w.ring, G))) continue;
        u.ring = ring; H = G; break;
      }
      return H;
    }
    // 2) oddiy kesish
    let best = cand(c0.us, c0.fr, mop0);
    const tried: Cand[] = [best];
    // 3) uchlarda oʻtma kvartira — har yoʻlak uchi uchun (burchak seksiyada ikkala qanot)
    const M = s.mop.reduce((b, q) => area(q) > area(b) ? q : b, s.mop[0] ?? []);
    if (M.length && reg.length) {
      const cor = longest(M), RR = reg[0], ends: { U: XY; list: number[] }[] = [];
      const pV = (p: XY) => -p[0] * cor.U[1] + p[1] * cor.U[0], rv = RR.map(pV), shallow = Math.min(cor.v[0] - Math.min(...rv), Math.max(...rv) - cor.v[1]) < STRIP_MIN;
      if (s.corner || shallow || best.lost.length || best.units.some(u => bad(u, best.H, mods) > 0)) {
        const dirs: XY[] = [[-cor.U[0], -cor.U[1]], cor.U, ...(s.corner ? [[-cor.U[1], cor.U[0]], [cor.U[1], -cor.U[0]]] as XY[] : [])];
        const core = [...s.stairs, ...s.lifts].flat();
        for (const U of dirs) {
          const pu = (p: XY) => p[0] * U[0] + p[1] * U[1], hi = Math.max(...RR.map(pu)), lo = Math.max(...core.map(pu)), deep = Math.abs(Math.max(...RR.map(p => -p[0] * U[1] + p[1] * U[0])) - Math.min(...RR.map(p => -p[0] * U[1] + p[1] * U[0])));
          const w = Math.max(3.2, A_MIN / Math.max(3, s.corner ? 12 : deep)), in0 = s.corner ? 0 : HALL_IN; if (hi - w < lo - in0 - 0.01) continue;
          // yadrodan nari; joy yetmasa — zina yonigacha (HALL_IN): kvartira yadro oldidagi yoʻlakning bir qismini oladi, zina va liftga yoʻl ochiq qolsa
          const wl = own.flatMap(a => a.ring.map(p => Math.round(pu(p) * 20) / 20)), ld = v.landing.map(pu).filter(u => u > lo - in0), c: number[] = [];
          for (let u = lo - in0; u < lo - 0.01; u += 0.6) if (u <= hi - w) c.push(u);
          if (lo <= hi - w + 0.01) c.push(lo);
          for (let u = lo + 0.6; u <= hi - w; u += 0.6) c.push(u);
          const near = (u: number) => u !== lo && wl.some(x => Math.abs(x - u) > 0.03 && Math.abs(x - u) < 0.45);   // mavjud devor yonida ikkinchi devor boʻlmasin
          ends.push({ U, list: [...new Set([...c.filter(u => !near(u)), ...[...wl, ...ld].filter(u => u >= lo - in0 && u <= hi - w)].map(x => Math.round(x * 100) / 100))] });
        }
        const half = (U: XY, u: number): XY[] => { const V: XY = [-U[1], U[0]], o = RR[0], w = o[0] * V[0] + o[1] * V[1], f = (a: number, b: number): XY => [U[0] * a + V[0] * b, U[1] * a + V[1] * b]; return [f(u, w - 300), f(u + 300, w - 300), f(u + 300, w + 300), f(u, w + 300)]; };
        const onWall = (U: XY, u: number) => own.some(a => a.ring.some(p => Math.abs(p[0] * U[0] + p[1] * U[1] - u) < 0.03));
        const PART = new Map<string, XY[][]>(), part = (q: XY[]) => { const k = rkey(q); let v = PART.get(k); if (!v) PART.set(k, v = diff(inter(reg, [q]), fixed)); return v; };
        const build = (at: (number | null)[]): Cand => {
          const cuts = at.map((u, i) => u == null ? null : half(ends[i].U, u)).filter((q): q is XY[] => !!q), us: Unit[] = [], thru: Unit[] = [], fr: XY[][] = [];
          for (const q of cuts) { const ps = part(q); if (ps[0]) thru.push({ ring: cleanRing(ps[0], 0.05), thru: true }); fr.push(...ps.slice(1)); }
          // kesimdan qolgan ingichka tasma alohida birlik emas — eng uzun qoʻshnisiga qoʻshiladi
          for (const x of c0.us) { const ps = cuts.length ? diff([x.ring], cuts) : [x.ring], slim = !!ps[0] && cuts.length > 0 && obb2(ps[0]).S < 1.2; if (ps[0] && !slim) us.push({ ring: ps[0], base: x.base }); fr.push(...ps.slice(slim ? 0 : 1)); }
          for (const x of c0.fr) fr.push(...(cuts.length ? diff([x], cuts) : [x]));
          // mavjud devor ustidagi kesim — afzal
          return cand([...us, ...thru], fr, cuts.length ? diff(mop0, cuts, 0.05) : mop0, at.reduce((t: number, u, i) => t + (u == null || onWall(ends[i].U, u) ? 0 : 5), 0));
        };
        const cur: (number | null)[] = ends.map(() => null), seen = new Set<string>();
        const tryIt = (at: (number | null)[]) => { const key = at.join(); if (seen.has(key)) return; seen.add(key); const x = build(at); tried.push(x); if (x.c < best.c - 1e-6) { best = x; at.forEach((w, i) => { cur[i] = w; }); } };
        for (let it = 0; it < 2; it++) ends.forEach((e, i) => { for (const u of [null, ...e.list]) tryIt(cur.map((w, j) => j === i ? u : w)); });
        // ikki uchi birga (yoʻlak butunlay qisqaradi) — siyrak toʻr
        if (ends.length === 2) for (const a of ends[0].list.filter((_, i) => i % 3 === 0)) for (const b of ends[1].list.filter((_, i) => i % 3 === 0)) tryIt([a, b]);
      }
    }
    // 4) eng yaxshi nomzodlar ichki reja bilan taqqoslanadi: andoza xonalar sigʻadigani olinadi
    if (tried.length > 1) {
      // har kvartiralar soni boʻyicha eng yaxshi 3 tadan: aks holda roʻyxatni bitta yechimning 0,6 m li variantlari toʻldiradi
      const sig = new Set<string>(), per = new Map<number, number>(), sorted = [...tried].sort((x, y) => x.c - y.c).filter(x => { const q = x.units.map(u => Math.round(area(u.ring))).sort().join(), n = x.units.length, m = per.get(n) ?? 0; if (sig.has(q) || m >= 3) return false; sig.add(q); per.set(n, m + 1); return true; }); let bv = Infinity;
      for (const x of sorted) { if (x.c >= bv) break; const w = x.c + inside(x); if (w < bv) { bv = w; best = x; } }
    }
    function inside(x: Cand): number {
      const P: RulePlan = { ...base, mop: x.H.mop, apts: x.units.map(u => mk(u, 0)), sections: [{ ...s, mop: x.H.mop, apts: x.units.map((_, i) => i) }], rooms: [], rest: [] };
      noFurniture(() => finishPlan(P, mods, size)); let w = sum(P.rest) * 1.5;
      for (const a of P.apts) { const I = inner(a, doorsOf(a.ring, x.H), s.lifts, 3); w += (I.s > INNER_BAD ? 60 : I.s) + Math.max(0, a.area / I.rooms - 36) * 0.6; }
      // buzilgan qoida (yoʻlak yorugʻligi, evakuatsiya) — nomzod orqaga suriladi; «kirish» faqat 1-qavatga tegishli
      w += planChecks(P, topZ, mods).filter(c => c.ok === false && c.id !== 'kirish').length * 30;
      return w;
    }
    const n0 = apts.length, mop = [...best.H.mop, ...fr0]; best.units.forEach(u => apts.push(mk(u, k)));
    // qoldiq: yoʻlakka tegib tursa va ≤ 15 m² boʻlsa — omborxona (egasi qoidasi 6), aks holda — kvartira emas
    for (const q of best.lost) { if (area(q) >= 3 && area(q) <= 15 && sharedAny(q, mop).len >= 0.9) rooms.push({ ring: q, kind: 'ombor', sec: k, door: q[0] }); else { rest.push(q); note.lost = (note.lost ?? 0) + area(q); } }
    rms.forEach(x => rooms.push({ ...x.q, ring: x.r }));
    const clipL = (rs?: XY[][]) => rs ? { v: inter(rs, mop) } : undefined;
    halls.push(best.H);
    sections.push({ ...s, mop, apts: best.units.map((_, i) => n0 + i), corridorLen: longest(mop.reduce((b, q) => area(q) > area(b) ? q : b, mop[0] ?? [])).len, ...(s.tambur ? { tambur: clipL(s.tambur)!.v } : {}), ...(s.glaze ? { glaze: clipL(s.glaze)!.v } : {}), ...(s.hall ? { hall: clipL(s.hall)!.v } : {}) });
  });
  if (note.lost != null && note.lost < 1) delete note.lost;
  const live = (rs: XY[][]) => rs.filter(r => sum(inter([r], [ring], 0.01)) > 0.9 * area(r));
  const li = base.lifts.map((l, i) => ({ l, i })).filter(x => live([x.l]).length);
  const plan: RulePlan = { ...base, stairs: live(base.stairs), lifts: li.map(x => x.l), ...(base.liftDoors ? { liftDoors: li.map(x => base.liftDoors![x.i]).filter(Boolean) } : {}), mop: sections.flatMap(s => s.mop), apts, sections, rooms, rest,
    fireWalls: base.fireWalls.flatMap(w => inter([w], [ring], 0.05)), corridorLen: sections.reduce((t, s) => t + s.corridorLen, 0) };
  delete plan.extRing; delete plan.unbuilt;
  finishPlan(plan, mods, size);
  // eshik joyi va xonalar soni — ichki reja eng yaxshi chiqadigani; hech biri yaramasa — xonalar chizilmaydi (bare), turi maydondan
  const D = plan.apts.map(a => halls[a.sec] ? doorsOf(a.ring, halls[a.sec]) : []), at = (a: RuleApt, d: XY[]) => !d.length || d.some(q => Math.hypot(q[0] - a.door[0], q[1] - a.door[1]) < 0.12);
  // konturi oʻzgarmagan kvartira hamma qavatda bir xil: turi, eshigi va qoʻlda sozlangan ichki rejasi pastdagidan olinadi (eshigi oldida yurib
  // boʻlmaydigan joy qolsa — faqat eshigi suriladi)
  const own = S.flatMap(x => x.s.apts.filter(i => base.apts[i] && Math.abs(area(low[i].ring) - area(base.apts[i].ring)) < 0.3).map(i => ({ ...base.apts[i], ring: bApt[i] }))), same = plan.apts.map(a => own.find(b => Math.abs(area(b.ring) - a.area) < 0.5 && sum(diff([a.ring], [b.ring], 0.02)) < 0.3));
  const keep = same.map((b, i) => !!b && (!D[i].length || at(b, D[i])));
  const pick = plan.apts.map((a, i): Inner => { const b = same[i]; return !b ? inner(a, D[i], plan.lifts) : keep[i] ? { door: b.door, rooms: b.rooms, s: 0 } : inner({ ...a, rooms: b.rooms }, D[i], plan.lifts); });
  plan.apts.forEach((a, i) => { if (pick[i].door && (pick[i].s <= INNER_BAD || !at(a, D[i]))) a.hallDoor = pick[i].door; });
  if (pick.some(p => p.door)) finishPlan(plan, mods, size, true);
  plan.apts.forEach((a, i) => {
    const p = pick[i], b = same[i]; if (b) { a.rooms = b.rooms; if (b.net != null) a.net = b.net; else delete a.net; if (b.inner || p.flip) a.inner = { ...(b.inner ?? {}), ...(p.flip ? { flip: true } : {}) }; if (b.bare || !keep[i] && (p.rooms !== b.rooms || p.s > INNER_BAD)) a.bare = true; return; }
    if (p.s > INNER_BAD) { a.bare = true; return; }
    if (p.rooms !== a.rooms) { a.rooms = p.rooms; delete a.net; } if (p.flip) a.inner = { ...(a.inner ?? {}), flip: true };
  });
  return { plan, ring, mods, note };
}

/** yoʻlakning asosiy yoʻnalishi: eng uzun qirra; v — shu yoʻnalishdagi yoʻlak tasmasi (eni) */
function longest(r: XY[]): { U: XY; len: number; v: [number, number] } {
  let b = { U: [1, 0] as XY, len: 0, i: 0 };
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > b.len) b = { U: [(q[0] - p[0]) / l, (q[1] - p[1]) / l], len: l, i }; }
  if (!r.length) return { U: [1, 0], len: 0, v: [0, 0] };
  const V: XY = [-b.U[1], b.U[0]], at = (p: XY) => p[0] * V[0] + p[1] * V[1], v0 = at(r[b.i]);
  // parallel qarshi qirra — yoʻlak eni (1,2–2,6 m)
  let w = 1.6, s = 1; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1.5 || Math.abs((q[0] - p[0]) * V[0] + (q[1] - p[1]) * V[1]) > 0.05 * l) continue; const d = at(p) - v0; if (Math.abs(d) > 1.1 && Math.abs(d) < 2.7) { w = Math.abs(d); s = Math.sign(d); break; } }
  return { U: b.U, len: b.len, v: s > 0 ? [v0, v0 + w] : [v0 - w, v0] };
}
