/**
 * Binokorda tahrirlangan qavat rejasi Master reja rejasiga aylanadi (24.12.2026, egasi: «uni redaksiya qilib master rejaga qaytarish»).
 *
 * Binokor tipik qavatni kvartira, xizmat xonasi, yoʻlak, zina va lift konturlari bilan yuboradi (public/binokor/mrulash.js, reja). Bu yerda ular
 * generator bergan reja shakliga keltiriladi: yadro (zina, lift, yoʻlak, seksiyalar) va shu yadro ustidagi kvartiralar. Kvartiralarning derazasi,
 * xonalar soni chegarasi va tekshiruvlari qoʻlda tahrirlangan rejadagidek hisoblanadi (applyEdit → finishPlan).
 */
import type { XY } from './geo';
import { signedArea } from './geo';
import { bkDunyo, type BkReja, type BkRom } from './bkshakl';
import { liftRule } from './liftnorm';
import { diff, diffK, secMaxLen, sharedAny, unionOuter, type PlanEditLocal, type RoomKind, type RulePlan, type RuleSection, type SecOpts } from './sectionplan';

/** xizmat xonalari turi — mrulash.js dagi XIZMAT tartibida */
export const BK_XIZMAT: RoomKind[] = ['savdo', 'velo', 'zal', 'tozalash', 'ombor', 'texnik'];

/** r0 — binoning konturi (mahalliy metr), R — uning Binokor koordinatasidagi ramkasi (bkShakl). Kvartirasi yoki yoʻlagi boʻlmasa null */
export function bkRejasi(R: BkRom, r0: XY[], j: BkReja, so: SecOpts): { core: RulePlan; edit: PlanEditLocal } | null {
  const P = (x: number, y: number): XY => bkDunyo(R, x * 10, y * 10), halqa = (L: number[]): XY[] => { const r: XY[] = []; for (let i = 0; i < L.length; i += 2) r.push(P(L[i], L[i + 1])); return signedArea(r) < 0 ? r.reverse() : r; };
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
    mop: diffK(unionOuter(s.y), [...s.stairs, ...s.lifts, ...band]), stairs: s.stairs, lifts: s.lifts, apts: [], corridorLen: s.q[2] < s.q[0] ? 0 : Math.max(s.q[2] - s.q[0], s.q[3] - s.q[1]) / 100, corner: false }));
  // 1-qavatdagi kirish xolli: tipik qavat yoʻlagidan tashqaridagi qismi, unga tegib turgan seksiyaniki
  for (const g of j.e.flatMap(k => diff([halqa(k)], [...[...S.values()].flatMap(s => unionOuter(s.y)), ...sections.flatMap(s => [...s.stairs, ...s.lifts])], 'none'))) { const s = sections.map(q => ({ q, l: sharedAny(g, q.mop).len })).sort((a, b) => b.l - a.l)[0]; if (Math.abs(signedArea(g)) > 1 && s?.l > 0.6) (s.q.entry ??= []).push(g); }
  const mop = sections.flatMap(s => s.mop), stairs = sections.flatMap(s => s.stairs), lifts = sections.flatMap(s => s.lifts); if (!apts.length || !mop.length) return null;
  const x = (p: XY) => [0, 1].reduce((t, k) => t + (p[k] - R.O[k]) * R.u[k], 0), y = (p: XY) => [0, 1].reduce((t, k) => t + (p[k] - R.O[k]) * R.d[k], 0), Y = r0.map(y), oq = (v: number): [XY, XY] => [P(v, Math.min(...Y) * 100), P(v, Math.max(...Y) * 100)], X = r0.map(x);
  const orta = (Math.min(...Y) + Math.max(...Y)) / 2, tomoni = (r: XY[]) => { const Q = r.map(y); return (Math.min(...Q) < orta - 1 ? 1 : 0) + (Math.max(...Q) > orta + 1 ? 2 : 0); }, T = apts.reduce((t, a) => t | tomoni(a.ring), 0);
  const eni = Math.min(...[...S.values()].flatMap(s => s.eni)), qoida = so.floors != null && so.topZ != null ? liftRule({ floors: so.floors, topZ: so.topZ, floorArea: Math.abs(signedArea(r0)) * 0.85, pref: so.lifts, floorH: so.floorH, popPerFloor: so.popPerFloor }) : undefined;
  return {
    core: { kind: T === 3 ? 'ikki' : 'bir', stairs, lifts, ...(liftDoors.length ? { liftDoors } : {}), mop, apts: [], sections, fireWalls: [], rest: diff([r0], [...band, ...mop, ...stairs, ...lifts], 'none'), rooms: [],
      corridorLen: Math.max(0, ...sections.map(s => s.corridorLen)), corridorW: isFinite(eni) ? eni : 1.6, axisLines: j.x.filter(v => v / 100 > Math.min(...X) + 0.3 && v / 100 < Math.max(...X) - 0.3).map(oq), secMax: secMaxLen(so), ...(qoida ? { liftRule: qoida } : {}) },
    edit: { apts, rooms },
  };
}
