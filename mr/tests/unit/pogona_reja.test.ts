/** 22.12 (egasi): «tepada terrasa yoki kaskad qilsam, planda oʻzgarmaydi» — har qavat rejasi oʻz konturiga moslanadi (core/stepplan.ts) */
import { describe, it, expect } from 'vitest';
import polygonClipping from 'polygon-clipping';
import { blankProject } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { tierParts, type Tier } from '../../src/core/tiers';
import { slantTiers } from '../../src/core/slant';
import { planApartments, planKey, fitVariants, aptSummary, floorParts, atFloor, typicalFloor, windowPoints, type SecPlan } from '../../src/core/apartments';
import { editMerge, planVariants } from '../../src/core/sectionplan';
import { editFits } from '../../src/core/stepplan';
import { sectionAxes } from '../../src/core/secaxes';
import { floorPlanSvg, floorGroups, sectionChecks } from '../../src/core/floorplan';
import { shxBuilding } from '../../src/core/shaxmatka';
import { blockAptSvg } from '../../src/core/blockapt';
import { derive } from '../../src/core/derive';
import { aptInterior, roomWidth, type AptInterior } from '../../src/core/aptplan';
import type { Project } from '../../src/core/doc';

const rect = (a: number, b: number): XY[] => [[0, 0], [a, 0], [a, b], [0, b]];
const mk = (r: XY[], floors: number, tiers?: Tier[], nonRes = 1): Project => { const d = { ...blankProject('t'), origin: [69.28, 41.31] } as Project, fr = frame(d.origin as never); return { ...d, buildings: [{ id: 'b', footprint: r.map(fr.toGeo), floors, nonRes, use: 'turar', ...(tiers ? { tiers } : {}) } as Project['buildings'][number]] }; };
const cl = (r: XY[]) => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])];
const inA = (a: XY[], b: XY[]) => polygonClipping.intersection(cl(a) as never, cl(b) as never).reduce((t, p) => t + area(p[0].slice(0, -1) as XY[]), 0);

/** Yurib borish tekshiruvi (stepplan dan mustaqil, 0,1 m toʻr): zinadan 0,9 m boʻsh yoʻl bilan har lift va har kvartira eshigiga borib boʻladimi, eshik ortida kvartiraning asosiy qismi bormi */
function yurish(P: { mop: XY[][]; stairs: XY[][]; lifts: XY[][]; liftDoors?: [XY, XY][]; apts: { ring: XY[]; door: XY }[] }): string[] {
  if (!P.apts.length) return [];
  const S = 0.1, all = [...P.mop, ...P.stairs, ...P.lifts, ...P.apts.map(a => a.ring)].flat(), x0 = Math.min(...all.map(p => p[0])) - 0.5, y0 = Math.min(...all.map(p => p[1])) - 0.5;
  const W = Math.ceil((Math.max(...all.map(p => p[0])) + 0.5 - x0) / S), H = Math.ceil((Math.max(...all.map(p => p[1])) + 0.5 - y0) / S);
  const pip = (x: number, y: number, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const paint = (rs: XY[][]) => { const m = new Uint8Array(W * H); for (const r of rs) { const a = Math.max(0, Math.floor((Math.min(...r.map(p => p[0])) - x0) / S) - 1), b = Math.min(W - 1, Math.ceil((Math.max(...r.map(p => p[0])) - x0) / S) + 1), c = Math.max(0, Math.floor((Math.min(...r.map(p => p[1])) - y0) / S) - 1), d = Math.min(H - 1, Math.ceil((Math.max(...r.map(p => p[1])) - y0) / S) + 1); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (pip(x0 + (i + 0.5) * S, y0 + (j + 0.5) * S, r)) m[j * W + i] = 1; } return m; };
  const R = 4, disk: [number, number][] = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R + 1) disk.push([i, j]);
  const erode = (m: Uint8Array) => { const o = new Uint8Array(W * H); for (let j = R; j < H - R; j++) for (let i = R; i < W - R; i++) if (m[j * W + i] && disk.every(([a, b]) => m[(j + b) * W + i + a])) o[j * W + i] = 1; return o; };
  const dist = (x: number, y: number, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
  const nearSeg = (m: Uint8Array, a: XY, b: XY, d = 0.62) => { const o: number[] = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (m[j * W + i] && dist(x0 + (i + 0.5) * S, y0 + (j + 0.5) * S, a, b) < d) o.push(j * W + i); return o; };
  const flood = (m: Uint8Array, st: number[]) => { const o = new Uint8Array(W * H), q = [...st]; st.forEach(k => { o[k] = 1; }); while (q.length) { const k = q.pop()!; for (const n of [k - 1, k + 1, k - W, k + W]) if (m[n] && !o[n]) { o[n] = 1; q.push(n); } } return o; };
  const M = erode(paint(P.mop)), out: string[] = [], comps: Uint8Array[] = [];
  P.stairs.forEach((s, i) => { let st: number[] = []; for (let e = 0; e < s.length; e++) st.push(...nearSeg(M, s[e], s[(e + 1) % s.length])); st = [...new Set(st)]; if (!st.length) { out.push(`zina ${i} oldida joy yoʻq`); return; } comps.push(flood(M, [st[0]])); });
  const ok = (a: XY, b: XY) => comps.some(c => nearSeg(c, a, b).length > 0);
  (P.liftDoors ?? []).forEach((d, i) => { if (!ok(d[0], d[1])) out.push(`lift ${i} zinaga ulanmagan`); });
  P.apts.forEach((a, i) => {
    if (!ok(a.door, a.door)) out.push(`kvartira ${i} eshigiga zinadan yoʻl yoʻq`);
    const A = erode(paint([a.ring])), n = A.reduce((t, v) => t + v, 0), st = nearSeg(A, a.door, a.door), got = st.length ? flood(A, [st[0]]).reduce((t, v) => t + v, 0) : 0;
    if (got < 0.85 * n) out.push(`kvartira ${i} eshigi asosiy qismga ochilmaydi (${Math.round(100 * got / n)} %)`);
  });
  return out;
}
/** Kvartira ichi (mustaqil, 0,1 m toʻr): kirish eshigidan har xonaga borib boʻladimi (0,5 m kenglik), eshik ortida 0,85 m kenglikda joy bormi, hojatxona yoki vannaxona 1,05 m dan tor emasmi */
function ichki(J: AptInterior, a: { ring: XY[]; door: XY }): string[] {
  const S = 0.1, r = a.ring, x0 = Math.min(...r.map(p => p[0])) - 0.5, y0 = Math.min(...r.map(p => p[1])) - 0.5, W = Math.ceil((Math.max(...r.map(p => p[0])) + 0.5 - x0) / S), H = Math.ceil((Math.max(...r.map(p => p[1])) + 0.5 - y0) / S);
  const pip = (x: number, y: number, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const ds = (x: number, y: number, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
  const E: [XY, XY][] = [...r.map((p, i) => [p, r[(i + 1) % r.length]] as [XY, XY]), ...J.walls];
  const D = new Float32Array(W * H).fill(-1); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + (i + .5) * S, y = y0 + (j + .5) * S; if (pip(x, y, r)) D[j * W + i] = Math.min(...E.map(([p, q]) => ds(x, y, p, q))); }
  const flood = (m: (k: number) => boolean, st: number[]) => { const o = new Uint8Array(W * H), q = st.filter(m); q.forEach(k => { o[k] = 1; }); while (q.length) { const k = q.pop()!; for (const n of [k - 1, k + 1, k - W, k + W]) if (m(n) && !o[n]) { o[n] = 1; q.push(n); } } return o; };
  const near = (p: XY, d: number) => { const o: number[] = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (Math.hypot(x0 + (i + .5) * S - p[0], y0 + (j + .5) * S - p[1]) < d) o.push(j * W + i); return o; };
  const out: string[] = [], e: XY = J.entry ?? a.door;
  const A = flood(k => D[k] > 0.24, near(e, 0.6)), wide = flood(k => D[k] > 0.42, near(e, 0.75)); const wa = wide.reduce((t, v) => t + v, 0) * S * S;
  if (wa < 0.4) out.push(`kirish tor (${wa.toFixed(1)} m²)`);
  if (!J.rooms.some(q => (q.kind === 'sanuzel' || q.kind === 'vanna') && roomWidth(q.ring) - 0.1 >= 1.05)) out.push('hojatxona yoki vannaxona yoʻq yoki juda tor');
  for (const q of J.rooms) { if (['garderob', 'kir', 'hx'].includes(q.kind)) continue; let n = 0, g = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (D[k] > 0.24 && pip(x0 + (i + .5) * S, y0 + (j + .5) * S, q.ring)) { n++; if (A[k]) g++; } } if (n > 10 && g < 0.5 * n) out.push(`${q.kind} ${q.area.toFixed(0)} m² ga yoʻl yoʻq`); }
  return out;
}

const T3: Tier[] = [{ from: 9, inset: 3 }];
const CASES: [string, XY[], number, Tier[]][] = [
  ['terrasa barcha tomondan', rect(30, 15), 12, T3],
  ['bitta tomondan (yadro tomoni)', rect(30, 15), 9, [{ from: 7, inset: 3, edge: 2 }]],
  ['kaskad', rect(30, 15), 9, slantTiers(rect(30, 15), 9, { lo: 5, edge: 0, mode: 'pogona' })],
  ['toretsdan', rect(45, 15), 9, [{ from: 6, inset: 6.6, edge: 1 }]],
  ['piramida', rect(30, 15), 12, [{ from: 7, inset: 2 }, { from: 9, inset: 2 }, { from: 11, inset: 2 }]],
  ['ikki seksiya, ikki terrasa', rect(45, 16), 12, [{ from: 8, inset: 2.5 }, { from: 11, inset: 2 }]],
  ['minora, kaskad', rect(24, 18), 12, slantTiers(rect(24, 18), 12, { lo: 8, edge: 0, mode: 'pogona' })],
];
describe('Pogʻonali bino: qavat rejasi konturga moslanadi', () => {
  for (const [name, r, F, t] of CASES) it(name, () => {
    const pl = planApartments(mk(r, F, t))[0], parts = tierParts(r, F, t), base = pl.layout.plan!;
    expect(pl.up!.length).toBe(parts.length - 1);
    for (const u of pl.up!) {
      const P = u.layout.plan!, R = parts.find(q => q.f0 === u.f0)!.ring;
      // yadro qavat konturidan tashqarida qolsa — kvartira ham, zina ham chizilmaydi, sababi yoziladi (panel ogohlantiradi)
      if (u.note.core) { expect(P.apts.length).toBe(0); continue; }
      // zinadan lift va har kvartira eshigigacha 0,9 m boʻsh yoʻl bor, eshik kvartiraning asosiy qismiga ochiladi
      expect(yurish(P)).toEqual([]);
      // kvartira ichida ham kirishdan har xonaga eshik orqali boriladi, sanitariya xonasi bor (xonalari chizilmagan kvartirada — faqat turi va maydoni)
      for (const a of P.apts) { const J = aptInterior(a, u.layout.mods); expect(J ? ichki(J, a) : []).toEqual([]); }
      // kvartiralar kontur ichida (0,5 m² gacha yaxlitlash)
      for (const a of P.apts) { expect(area(a.ring) - inA(a.ring, R)).toBeLessThan(0.5); expect(a.area).toBeGreaterThan(30); expect(a.mods.length).toBeGreaterThan(0); }
      // zina va lift hamma qavatda ustma-ust
      expect(P.stairs).toEqual(base.stairs); expect(P.lifts).toEqual(base.lifts);
      // qoplanish: kvartira + yoʻlak + yadro + xona + qoldiq = qavat maydoni
      const sum = [...P.apts.map(a => a.ring), ...P.mop, ...P.stairs, ...P.lifts, ...P.rooms.map(q => q.ring), ...P.rest].reduce((s, q) => s + area(q), 0);
      expect(Math.abs(sum - area(u.ring)) / area(u.ring)).toBeLessThan(0.03);
    }
  }, 20000);
  it('zina-liftga yetib boʻlmaydigan tor qavat kvartirasiz qoladi va sababi yoziladi', () => {
    const pl = planApartments(mk(rect(30, 15), 9, slantTiers(rect(30, 15), 9, { lo: 5, edge: 0, mode: 'pogona' })))[0], top = pl.up![pl.up!.length - 1];
    expect(top.f1).toBe(9); expect(top.layout.apts.length).toBe(0); expect(top.note.core).toBe(true);
  }, 20000);
  it('sanoq hamma joyda bir xil: miks, TEP, shaxmatka', () => {
    const d = mk(rect(30, 15), 12, T3), pl = planApartments(d), n = aptSummary(pl).total;
    expect(n).toBeLessThan(pl[0].layout.apts.length * 11);
    expect(derive(d).apartments).toBe(n);
    expect(shxBuilding(d, pl, 0).floors.reduce((s, f) => s + f.apts.length, 0)).toBe(n);
    expect(new Set(windowPoints(pl).map(q => q.f)).size).toBe(11);
    for (const q of windowPoints(pl)) expect(atFloor(pl[0], q.f + 1).layout.mods[q.m]).toBeTruthy();
  });
  it('qavat guruhlari va chizmada terrasa', () => {
    const pl = planApartments(mk(rect(30, 15), 12, T3))[0];
    expect(floorGroups(pl).map(g => [g.from, g.to])).toEqual([[1, 1], [2, 8], [9, 12]]);
    const at = (floor: number) => floorPlanSvg(pl, { scale: 200, dims: false, title: '', floor }).svg;
    expect(at(8)).not.toContain('data-terrasa'); expect(at(9)).toContain('data-terrasa'); expect(at(10)).not.toContain('data-terrasa');
  });
  // turar qavatlar oyoq izidan boshqa konturda: reja shu konturdan chiziladi, zina va lift 1-qavatgacha bir joyda tushadi
  for (const [name, r, F, t, nr, min] of [
    ['keng savdo qavati ustidagi minora', rect(60, 30), 12, [{ from: 3, inset: 8 }], 2, 80],
    ['savdo qavati ustida bir tomondan 14 m ichkariga', rect(40, 30), 12, [{ from: 3, inset: 14, edge: 0 }], 2, 80],
    ['1-qavat savdo, 2-qavatdan 3 m ichkariga', rect(45, 20), 9, [{ from: 2, inset: 3 }], 1, 64],
    ['2-qavatdan konsol', rect(30, 15), 9, [{ from: 2, inset: -1.2 }], 1, 48],
  ] as [string, XY[], number, Tier[], number, number][]) it(name, () => {
    const d = mk(r, F, t, nr), pl = planApartments(d)[0], P = pl.layout.plan!, parts = tierParts(r, F, t), low = pl.pod![0].layout.plan!;
    expect(aptSummary([pl]).total).toBeGreaterThanOrEqual(min); expect(derive(d).apartments).toBe(aptSummary([pl]).total);
    expect(Math.abs(area(pl.ring) - area(parts.find(q => q.f1 > nr)!.ring))).toBeLessThan(0.5);
    for (const a of P.apts) expect(area(a.ring) - inA(a.ring, pl.ring)).toBeLessThan(0.5);
    // 1-qavat: oʻz konturi (zina undan chiqib tursa — zina bilan), kvartirasiz, yadro ustma-ust
    expect(area(pl.pod![0].ring) - area(parts[0].ring)).toBeGreaterThan(-0.5); expect(area(pl.pod![0].ring) - area(parts[0].ring)).toBeLessThan(20);
    expect(atFloor(pl, 1).layout.apts.length).toBe(0); expect(low.stairs).toEqual(P.stairs); expect(low.lifts).toEqual(P.lifts);
    const sum = [...low.apts.map(a => a.ring), ...low.mop, ...low.stairs, ...low.lifts, ...low.rooms.map(q => q.ring), ...low.rest].reduce((s, q) => s + area(q), 0);
    expect(Math.abs(sum - area(pl.pod![0].ring)) / area(pl.pod![0].ring)).toBeLessThan(0.03);
    // qoida yozuvi 1-qavatda ham turar qavatniki bilan bir xil
    const chk = (f: number) => floorPlanSvg(pl, { scale: 200, dims: false, title: '', floor: f }).checks.filter(c => c.ok === false && !/lift/i.test(c.id)).map(c => c.id);
    expect(chk(1)).toEqual(chk(nr + 1));
  }, 20000);
  it('oʻrta qavatdan konsol: kvartiralar yangi fasadgacha uzayadi', () => {
    const pl = planApartments(mk(rect(30, 15), 9, [{ from: 5, inset: -1.5, edge: 0 }]))[0], u = pl.up![0], P = u.layout.plan!;
    expect(P.apts.length).toBe(pl.layout.apts.length); expect(yurish(P)).toEqual([]); expect(P.stairs).toEqual(pl.layout.plan!.stairs);
    for (const a of P.apts) { const J = aptInterior(a, u.layout.mods); expect(J ? ichki(J, a) : []).toEqual([]); }
    expect(P.apts.reduce((s, a) => s + a.area, 0)).toBeGreaterThan(pl.layout.plan!.apts.reduce((s, a) => s + a.area, 0) + 30);
  }, 20000);
  it('blok sxemasi tipik qavatning oʻz rejasini oladi', () => {
    const pl = planApartments(mk(rect(45, 20), 9, [{ from: 2, inset: 3 }], 0)), f = typicalFloor(pl[0]), n = atFloor(pl[0], f).layout.apts.length;
    expect(f).toBe(2); expect(n).not.toBe(pl[0].layout.apts.length);
    expect(Object.values(blockAptSvg(pl, null)!.counts).reduce((s, v) => s + v, 0)).toBe(n);
  }, 20000);
  // ——— kod tahlilida topilgan joylar (22.12) ———
  const LS: XY[] = [[0, 0], [45, 0], [45, 15], [15, 15], [15, 45], [0, 45]];
  const teng = (a: XY[], b: XY[]) => Math.abs(area(a) - area(b)) < 0.5 && Math.abs(inA(a, b) - area(a)) < 0.5;
  it('qoʻlda tahrir: yadrosi boshqa tomonga oʻtgan binoda saqlangan kvartira zina, lift va yoʻlak ustiga tushmaydi', () => {
    for (const t of [[{ from: 7, inset: 3, edge: 2 }], slantTiers(rect(30, 15), 9, { lo: 5, edge: 2, mode: 'pogona' })] as Tier[][]) {
      const d = mk(rect(30, 15), 9, t), p0 = planApartments(d)[0], P0 = p0.layout.plan!, b = d.buildings[0], fr = frame(d.origin as never);
      const pair = P0.apts.flatMap((_, i) => P0.apts.map((_, j) => [i, j])).filter(([i, j]) => i < j).map(([i, j]) => editMerge(P0, i, j, p0.layout.mods, 'M')).find(r => r.ok); if (!pair?.ok) throw new Error('birlashtirib boʻlmadi');
      const planEdit = { key: planKey(d, b), apts: pair.plan.apts.map(a => ({ ring: a.ring.map(fr.toGeo), rooms: a.rooms })), rooms: pair.plan.rooms.map(q => ({ ring: q.ring.map(fr.toGeo), kind: q.kind })) };
      const p1 = planApartments({ ...d, buildings: [{ ...b, planEdit }] } as Project)[0], P1 = p1.layout.plan!;
      expect(p1.edited).toBe('ok'); expect(P1.stairs).toEqual(P0.stairs); expect(P1.apts.length).toBe(P0.apts.length - 1);
      expect(P1.apts.reduce((s, a) => s + [...P1.stairs, ...P1.lifts, ...P1.mop].reduce((z, q) => z + inA(a.ring, q), 0), 0)).toBeLessThan(0.5);
      // yuqori qavatlar tahrirdan keyin ham kvartirasiz qolmaydi
      expect(p1.up!.map(u => u.layout.apts.length > 0)).toEqual(p0.up!.map(u => u.layout.apts.length > 0));
    }
  }, 30000);
  it('konturi oʻzgarmagan kvartira yuqori qavatda ham oʻsha: turi, eshigi, derazalari', () => {
    let n = 0;
    for (const [r, t] of [[rect(45, 15), [{ from: 6, inset: 6.6, edge: 1 }]], [rect(60, 15), [{ from: 6, inset: 18, edge: 1 }]], [LS, [{ from: 6, inset: 12, edge: 1 }]]] as [XY[], Tier[]][]) {
      const pl = planApartments(mk(r, 9, t))[0], P = pl.layout.plan!;
      for (const u of pl.up!) for (const a of u.layout.plan!.apts) {
        const b = P.apts.find(x => teng(x.ring, a.ring)); if (!b) continue; n++;
        expect(a.rooms).toBe(b.rooms); expect(a.mods.length).toBe(b.mods.length);
        // pastda eshigi yurib boʻlmaydigan tasmaga tushgan kvartiradan tashqari (u yuqorida yaqin yaroqli joyga suriladi)
        if (!yurish({ ...P, apts: [b] }).length) expect(Math.hypot(a.door[0] - b.door[0], a.door[1] - b.door[1])).toBeLessThan(0.15);
      }
    }
    expect(n).toBeGreaterThanOrEqual(12);
  }, 30000);
  it('konstruktiv oʻqlar hamma qavatda bitta toʻrdan: nomi ham, joyi ham oʻzgarmaydi, toʻr qoidasi xato bermaydi', () => {
    for (const [r, F, t] of [[rect(45, 15), 9, [{ from: 6, inset: 6.6, edge: 3 }]], [rect(45, 15), 9, [{ from: 6, inset: 3 }]], [LS, 9, [{ from: 6, inset: 3 }]], [rect(30, 15), 9, [{ from: 5, inset: -1.5, edge: 0 }]]] as [XY[], number, Tier[]][]) {
      const pl = planApartments(mk(r, F, t))[0], g = pl.grid!, names = (ring: XY[], base?: XY[]) => sectionAxes(g, ring, false, base);
      for (const u of pl.up!) {
        expect(u.grid).toBe(g);
        const low = names(pl.ring), up = names(u.ring, pl.ring); expect(up.length).toBeGreaterThan(2);
        for (const a of up) { const b = low.find(x => x.id === a.id && x.fam === a.fam && Math.abs((x.p[0] - a.p[0]) * a.d[1] - (x.p[1] - a.p[1]) * a.d[0]) < 0.15); expect(b, a.id).toBeTruthy(); }
        expect(new Set(up.map(a => a.id)).size).toBe(up.length);
        expect(sectionChecks(atFloor(pl, u.f0 + 1)).filter(c => c.id.startsWith('ax-') && c.ok === false).map(c => c.id)).toEqual([]);
        // oʻlcham zanjiri chiziladi
        expect(floorPlanSvg(pl, { scale: 200, dims: true, title: '', floor: u.f0 + 1 }).svg).toMatch(/font-weight="600"[^>]*>\d{4,5}</);
      }
    }
  }, 30000);
  it('bitta seksiya zina-lifti qavatga sigʻmasa — belgilanadi (panel ogohlantiradi), qolgan seksiya kvartiralari joyida', () => {
    const u = planApartments(mk(rect(60, 15), 9, [{ from: 6, inset: 18, edge: 1 }]))[0].up![0];
    expect(u.note.core).toBe(true); expect(u.layout.apts.length).toBeGreaterThan(3); expect(u.note.lost!).toBeGreaterThan(100);
  }, 20000);
  it('yaqindagi binoga konsol qoʻshilsa — qoʻshnining rejasi ham qayta hisoblanadi (berk devor)', () => {
    // uch qoʻlda «oynali» — aks holda 3,4 m dagi qoʻshni sababli core/ends.ts uni baribir oynasiz qiladi
    const d = mk(rect(30, 15), 9, [{ from: 6, inset: 3, edge: 3 }]), fr = frame(d.origin as never), nb = (tiers?: Tier[]) => ({ ...d, buildings: [{ ...d.buildings[0], ends: { 1: 'oynali' } }, { id: 'q', footprint: rect(30, 15).map(p => fr.toGeo([p[0] + 33.4, p[1]])), floors: 9, nonRes: 1, use: 'turar', ...(tiers ? { tiers } : {}) }] }) as Project;
    const blind = (x: Project) => planApartments(x)[0].up![0].layout.mods.filter(m => m.a[0] > 29.9 && m.b[0] > 29.9 && m.blind).length;
    expect(blind(nb())).toBe(0); expect(blind(nb([{ from: 3, inset: -3, edge: 3 }]))).toBeGreaterThan(0);
  }, 20000);
  it('oynasiz bino uchi (core/ends.ts) yuqori qavatlarda ham oynasiz: devor ichkariga chekinsa ham, halqa boshqa uchdan boshlansa ham', () => {
    for (const [r, t, x] of [[rect(45, 15), [{ from: 6, inset: 6.6, edge: 1 }], 38.4], [rect(45, 15), [{ from: 6, inset: 3 }], 42], [[...rect(45, 15)].reverse(), [{ from: 6, inset: 3 }], 42]] as [XY[], Tier[], number][]) {
      const d = mk(r, 9, t), k = r.findIndex((p, i) => p[0] === 45 && r[(i + 1) % r.length][0] === 45), win = (ends?: Record<number, 'oynali' | 'oynasiz'>) => planApartments({ ...d, buildings: [{ ...d.buildings[0], ends }] } as Project)[0];
      const p = win({ [k]: 'oynasiz' });
      for (const [y, X] of [...(r[0][1] ? [] : [[p, 45]]), [p.up![0], x]] as [{ layout: SecPlan['layout'] }, number][]) {
        const M = y.layout.mods, on = M.filter(m => Math.abs(m.a[0] - X) < 0.05 && Math.abs(m.b[0] - X) < 0.05); expect(on.length).toBeGreaterThan(0);
        expect(on.every(m => m.blind)).toBe(true); expect(M.filter(m => !on.includes(m) && m.blind).length).toBeLessThan(3);
        for (const a of y.layout.plan!.apts) expect(a.mods.some(i => !M[i].blind)).toBe(true);   // derazasiz kvartira yoʻq
      }
      expect(win({ [k]: 'oynali' }).up![0].layout.mods.filter(m => Math.abs(m.a[0] - x) < 0.05 && Math.abs(m.b[0] - x) < 0.05).every(m => !m.blind)).toBe(true);
    }
  }, 30000);
  it('reja variantlari: yadrosi koʻchirilgan binoda ham joriy zina-lift bilan; saqlangach hamma qavat butun', () => {
    for (const edge of [0, 2]) {
      const d = mk(rect(30, 15), 9, [{ from: 7, inset: 3, edge }]), pl = planApartments(d)[0], P = pl.layout.plan!, b = d.buildings[0], fr = frame(d.origin as never);
      const vs = fitVariants(pl, planVariants(pl.ring, pl.layout.mods, [20, 40, 30, 10], 'M', pl.court ?? null, 4, pl.grid!.joints, { system: pl.grid!.system, seismic: pl.grid!.seismic }), 'M');
      expect(vs.length).toBeGreaterThan(0);   // miks variantni joriy yadroga sigʻadigan qiladi: [10, 20, 50, 20] da 23.12 dan 4 xonali uch kvartira yadroni bir modul suradi
      for (const v of vs) {
        expect(editFits(P, v.plan.apts.map(a => a.ring))).toBe(true);
        // «Qoʻllash» → «Saqlash»: variant qoʻlda tahrir sifatida yoziladi
        const planEdit = { key: planKey(d, b), apts: v.plan.apts.map(a => ({ ring: a.ring.map(fr.toGeo), rooms: a.rooms })), rooms: v.plan.rooms.map(q => ({ ring: q.ring.map(fr.toGeo), kind: q.kind })) };
        const p1 = planApartments({ ...d, buildings: [{ ...b, planEdit }] } as Project)[0];
        expect(p1.edited).toBe('ok'); expect(p1.layout.plan!.apts.reduce((t, x) => t + [...P.stairs, ...P.lifts, ...P.mop].reduce((z, q) => z + inA(x.ring, q), 0), 0)).toBeLessThan(0.5);
        for (const u of p1.up!) { expect(u.layout.apts.length).toBeGreaterThan(2); expect(yurish(u.layout.plan!)).toEqual([]); }
      }
    }
  }, 20000);
  it('pogʻonasiz bino — avvalgidek bitta reja', () => { const pl = planApartments(mk(rect(30, 15), 9))[0]; expect(pl.up).toBeUndefined(); expect(floorParts(pl)).toEqual([pl]); });
});
