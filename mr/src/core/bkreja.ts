/**
 * Binokorda tahrirlangan qavat rejasi Master reja rejasiga aylanadi (24.12.2026, egasi: «uni redaksiya qilib master rejaga qaytarish»).
 *
 * Binokor tipik qavatni kvartira, xizmat xonasi, yoʻlak, zina va lift konturlari bilan yuboradi (public/binokor/mrulash.js, reja). Bu yerda ular
 * generator bergan reja shakliga keltiriladi: yadro (zina, lift, yoʻlak, seksiyalar) va shu yadro ustidagi kvartiralar. Kvartiralarning derazasi,
 * xonalar soni chegarasi va tekshiruvlari qoʻlda tahrirlangan rejadagidek hisoblanadi (applyEdit → finishPlan).
 */
import type { XY } from './geo';
import { signedArea } from './geo';
import { bkBuk, bkDunyo, bkKontNuqta, type BkReja, type P2, type BkRom } from './bkshakl';
import { MOD_W, type Module } from './facademods';
import { liftRule } from './liftnorm';
import { diff, diffK, secMaxLen, sharedAny, unionOuter, type PlanEditLocal, type RoomKind, type RulePlan, type RuleSection, type SecOpts } from './sectionplan';

/** xizmat xonalari turi — mrulash.js dagi XIZMAT tartibida */
export const BK_XIZMAT: RoomKind[] = ['savdo', 'velo', 'zal', 'tozalash', 'ombor', 'texnik'];

/** r0 — binoning konturi (mahalliy metr), R — uning Binokor koordinatasidagi ramkasi (bkShakl). Kvartirasi yoki yoʻlagi boʻlmasa null */
export function bkRejasi(R: BkRom, r0: XY[], j: BkReja, so: SecOpts, /** oyoq izining chap va hovli chetlari Binokor koordinatasida, mm (yoysimon bino uchun) */ chet?: [number, number]): { core: RulePlan; edit: PlanEditLocal } | null {
  // yoysimon binoda reja toʻgʻri holida keladi: nuqtalar yoy boʻylab bukiladi, uzun chiziqlar mayda boʻlaklarga boʻlinadi (boʻlinish joylari oyoq iziniki bilan bir xil, xona chetlari ustma-ust tushadi)
  const E = R.egri ? bkBuk(R.L * 1000, R.B * 1000, R.egri) : null, n = E ? Math.max(2, 2 * Math.ceil((E.x1 - E.x0) / E.R / 0.2)) : 0, [bx, by] = E && chet ? chet : [0, 0], ich = E ? Array.from({ length: n - 1 }, (_, i) => (E.x0 + (E.x1 - E.x0) * (i + 1) / n + bx) / 10) : [];
  const P = (x: number, y: number): XY => { if (!E) return bkDunyo(R, x * 10, y * 10); const [a, b] = E.buk(x * 10 - bx, y * 10 - by); return bkDunyo(R, a + bx, b + by); };
  const halqa = (L: number[]): XY[] => { const r: XY[] = []; for (let i = 0; i < L.length; i += 2) { const [x, y, x2, y2] = [L[i], L[i + 1], L[(i + 2) % L.length], L[(i + 3) % L.length]]; r.push(P(x, y)); if (E) { const Q = ich.filter(v => v > Math.min(x, x2) + 0.5 && v < Math.max(x, x2) - 0.5); (x2 < x ? Q.reverse() : Q).forEach(v => r.push(P(v, y + (y2 - y) * (v - x) / (x2 - x)))); } } return signedArea(r) < 0 ? r.reverse() : r; };
  const quti = ([x0, y0, x1, y1]: number[]) => halqa([x0, y0, x1, y0, x1, y1, x0, y1]);
  const apts = j.a.map(([n, e, x, y, ...k]) => ({ ring: halqa(k), rooms: n, ...(e ? { door: P(x, y) } : {}) })), rooms = j.o.map(([t, e, x, y, ...k]) => ({ ring: halqa(k), kind: BK_XIZMAT[t], ...(e ? { door: P(x, y) } : {}) }));
  const S = new Map<number, { y: XY[][]; stairs: XY[][]; lifts: XY[][]; eni: number[]; q: number[] }>(), sek = (k: number) => { let s = S.get(k); if (!s) S.set(k, s = { y: [], stairs: [], lifts: [], eni: [], q: [1e9, 1e9, -1e9, -1e9] }); return s; };
  for (const [k, ...L] of j.y) {
    const s = sek(k), X = L.filter((_, i) => i % 2 === 0), Y = L.filter((_, i) => i % 2 === 1), a = Math.max(...X) - Math.min(...X), b = Math.max(...Y) - Math.min(...Y), zina = j.z.some(z => z[0] === k && z[1] >= Math.min(...X) - 2 && z[3] <= Math.max(...X) + 2 && z[2] >= Math.min(...Y) - 2 && z[4] <= Math.max(...Y) + 2);
    s.y.push(halqa(L)); if (zina && j.y.length > j.z.length) continue; s.eni.push(Math.min(a, b) / 100); s.q = [Math.min(s.q[0], ...X), Math.min(s.q[1], ...Y), Math.max(s.q[2], ...X), Math.max(s.q[3], ...Y)];   // zinaxona yoʻlak uzunligiga kirmaydi
  }
  for (const [k, ...q] of j.z) sek(k).stairs.push(quti(q));
  const liftDoors: [XY, XY][] = []; for (const [k, x0, y0, x1, y1, t] of j.l) { sek(k).lifts.push(quti([x0, y0, x1, y1])); const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => P(x, y)); liftDoors.push([c[t], c[(t + 1) % 4]]); }
  const band = [...apts, ...rooms].map(a => a.ring), sections: RuleSection[] = [...S.entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => ({
    mop: diffK(unionOuter(s.y), [...s.stairs, ...s.lifts, ...band]), stairs: s.stairs, lifts: s.lifts, apts: [], corridorLen: s.q[2] < s.q[0] ? 0 : Math.max(s.q[2] - s.q[0], s.q[3] - s.q[1]) / 100, corner: !!R.lsh && S.size === 1 }));
  // 1-qavatdagi kirish xolli: tipik qavat yoʻlagidan tashqaridagi qismi, unga tegib turgan seksiyaniki
  for (const g of j.e.flatMap(k => diff([halqa(k)], [...[...S.values()].flatMap(s => unionOuter(s.y)), ...sections.flatMap(s => [...s.stairs, ...s.lifts])], 'none'))) { const s = sections.map(q => ({ q, l: sharedAny(g, q.mop).len })).sort((a, b) => b.l - a.l)[0]; if (Math.abs(signedArea(g)) > 1 && s?.l > 0.6) (s.q.entry ??= []).push(g); }
  const mop = sections.flatMap(s => s.mop), stairs = sections.flatMap(s => s.stairs), lifts = sections.flatMap(s => s.lifts); if (!apts.length || !mop.length) return null;
  const x = (p: XY) => [0, 1].reduce((t, k) => t + (p[k] - R.O[k]) * R.u[k], 0), y = (p: XY) => [0, 1].reduce((t, k) => t + (p[k] - R.O[k]) * R.d[k], 0), Y = r0.map(y), kesim = (v: number): [XY, XY] => { const K = r0.flatMap((p, i) => { const q = r0[(i + 1) % r0.length], a = x(p) - v / 100, b = x(q) - v / 100; return a * b > 0 || a === b ? [] : [y(p) + (y(q) - y(p)) * a / (a - b)]; }); return [P(v, (K.length ? Math.min(...K) : Math.min(...Y)) * 100), P(v, (K.length ? Math.max(...K) : Math.max(...Y)) * 100)]; },   // oʻq chizigʻi egilgan konturdan tashqariga chiqmaydi
    oq = (v: number): [XY, XY] => R.kont ? kesim(v) : E ? [P(v, by / 10), P(v, by / 10 + R.B * 100)] : [P(v, Math.min(...Y) * 100), P(v, Math.max(...Y) * 100)], X = E ? [bx / 1000, bx / 1000 + R.L] : r0.map(x);
  const orta = (Math.min(...Y) + Math.max(...Y)) / 2, tomoni = (r: XY[]) => { const Q = r.map(y); return (Math.min(...Q) < orta - 1 ? 1 : 0) + (Math.max(...Q) > orta + 1 ? 2 : 0); }, T = E ? j.a.reduce((t, [, , , , ...k]) => { const Q = k.filter((_, i) => i % 2).map(v => (v * 10 - by) / 1000 - R.B / 2); return t | (Math.min(...Q) < -1 ? 1 : 0) | (Math.max(...Q) > 1 ? 2 : 0); }, 0) : apts.reduce((t, a) => t | tomoni(a.ring), 0);
  const eni = Math.min(...[...S.values()].flatMap(s => s.eni)), qoida = so.floors != null && so.topZ != null ? liftRule({ floors: so.floors, topZ: so.topZ, floorArea: Math.abs(signedArea(r0)) * 0.85, pref: so.lifts, floorH: so.floorH, popPerFloor: so.popPerFloor }) : undefined;
  return {
    core: { kind: T === 3 ? 'ikki' : 'bir', stairs, lifts, ...(liftDoors.length ? { liftDoors } : {}), mop, apts: [], sections, fireWalls: [], rest: diff([r0], [...band, ...mop, ...stairs, ...lifts], 'none'), rooms: [],
      corridorLen: Math.max(0, ...sections.map(s => s.corridorLen)), corridorW: isFinite(eni) ? eni : 1.6, axisLines: j.x.filter(v => v / 100 > Math.min(...X) + 0.3 && v / 100 < Math.max(...X) - 0.3).map(oq), secMax: secMaxLen(so), ...(qoida ? { liftRule: qoida } : {}) },
    edit: { apts, rooms },
  };
}

/**
 * Egri bino devorining deraza modullari. Oyoq izidagi yoy kalta boʻlaklardan iborat, facadeMods esa har boʻlakni alohida devor deb oladi va tor
 * modulni berk sanaydi (xonadon derazasiz, «1 xonali» boʻlib qolardi). Shuning uchun modullar toʻgʻri holatda, oʻqlar orasida boʻlinib, keyin bukiladi.
 */
export function bkEgriModlar(R: BkRom, j: BkReja, [bx, by]: [number, number], blindAt: (p: XY) => boolean): Module[] {
  const L = R.L * 1000, B = R.B * 1000, E = bkBuk(L, B, R.egri!), P = (x: number, y: number): XY => { const [a, b] = E.buk(x, y); return bkDunyo(R, a + bx, b + by); };
  const bol = (T: number[]) => T.slice(1).flatMap((v, i) => { const a = T[i], n = v - a >= 4500 ? Math.max(1, Math.round((v - a) / 1000 / MOD_W)) : 1; return Array.from({ length: n }, (_, k): [number, number] => [a + (v - a) * k / n, a + (v - a) * (k + 1) / n]); });
  const mod = (p: XY, q: XY, ich: XY, tash: XY, w: number): Module => {
    const l = Math.hypot(tash[0] - ich[0], tash[1] - ich[1]) || 1, n: XY = [(tash[0] - ich[0]) / l, (tash[1] - ich[1]) / l], m: XY = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ong = (q[1] - p[1]) * n[0] - (q[0] - p[0]) * n[1] > 0, chet = (d: number): XY => [ich[0] + n[0] * d, ich[1] + n[1] * d];
    return { a: ong ? p : q, b: ong ? q : p, p: [m[0] + n[0] * 0.3, m[1] + n[1] * 0.3], az: (Math.atan2(n[0], n[1]) * 180 / Math.PI + 360) % 360, blind: w < 1200 || blindAt(chet(0.8)), grid: true };
  };
  const X = bol([0, ...j.x.map(v => v * 10 - bx).filter(v => v > 1000 && v < L - 1000), L]), yuz = (y: number, t: number) => X.map(([a, b]) => mod(P(a, y), P(b, y), P((a + b) / 2, y), P((a + b) / 2, y + t), b - a));
  const uch = R.egri!.t === 'halqa' ? [] : [0, L].flatMap(x => { const n = Math.max(1, Math.floor(B / 1000 / MOD_W + 0.2)); return Array.from({ length: n }, (_, k) => { const a = B * k / n, b = B * (k + 1) / n, c = P(x, (a + b) / 2), i = P(x ? x - 500 : 500, (a + b) / 2); return mod(P(x, a), P(x, b), c, [2 * c[0] - i[0], 2 * c[1] - i[1]], b - a); }); });
  return [...yuz(0, -1000), ...yuz(B, 1000), ...uch];
}

/**
 * Tashqi devori egilgan binoning deraza modullari (BkKont). Oyoq izining har qirrasi — fasadning bitta tekis oraligʻi, u bitta modul boʻladi.
 * Toʻgʻri qolgan tomon uzun: koʻcha va hovli devori raqamli oʻqlarda, qolgani teng boʻlinadi. (bx, by) — oyoq izining chap va hovli cheti, Binokor koordinatasida, mm
 */
export function bkKontModlar(R: BkRom, j: BkReja, [bx, by]: [number, number], blindAt: (p: XY) => boolean): Module[] {
  const N = bkKontNuqta(R.kont!, 1), T = (p: P2): XY => bkDunyo(R, p[0] + bx, p[1] + by);
  return N.flatMap((A, i) => {
    const D = N[(i + 1) % N.length], l = Math.hypot(D[0] - A[0], D[1] - A[1]), u: P2 = [(D[0] - A[0]) / l, (D[1] - A[1]) / l], n: P2 = [u[1], -u[0]]; if (l < 500) return [];   // n — tashqariga: kontur soat mili boʻyicha, y pastga
    const oq = Math.abs(u[1]) < 0.02 ? j.x.map(v => (v * 10 - bx - A[0]) * u[0]).filter(t => t > 1000 && t < l - 1000).sort((a, b) => a - b) : [], K = [0, ...oq, l], at = (t: number, v = 0): XY => T([A[0] + u[0] * t + n[0] * v, A[1] + u[1] * t + n[1] * v]), o = T([0, 0]), q = T(n), az = (Math.atan2(q[0] - o[0], q[1] - o[1]) * 180 / Math.PI + 360) % 360;
    return K.slice(1).flatMap((t1, k) => { const t0 = K[k], m = t1 - t0 >= 4500 ? Math.max(1, Math.round((t1 - t0) / 1000 / MOD_W)) : 1, w = (t1 - t0) / m; return Array.from({ length: m }, (_, i): Module => { const a = t0 + w * i, b = a + w, c = (a + b) / 2; return { a: at(b), b: at(a), p: at(c, 300), az, blind: w < 1200 || blindAt(at(c, 800)), grid: true }; }); });
  });
}
