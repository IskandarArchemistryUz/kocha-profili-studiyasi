/** 19.12.2026 (egasi: «kvartira ichki rejasi va seysmik cheklovlar ham DBN boʻyicha»): ДБН В.1.1-12:2025, В.2.2-15:2019 — va UZ qiymatlari buzilmasligi */
import { describe, it, expect, vi } from 'vitest';
import { withPN, planNorm, isTall } from '../../src/core/plannorm';
import { heightLimit, lenLimit, projLimit, socialFloorLimit, SYS } from '../../src/core/seysmik';
import { gridChecks, jointWidthMm, structGrid } from '../../src/core/axes';
import { layoutSection, roomsNeeded, evaluateApts, UA_INSOL, type SecPlan } from '../../src/core/apartments';
import { aptInterior, normViol, pass40State, PASS_UA, PASS_UZ } from '../../src/core/aptplan';
import { planChecks, MIN_AREA } from '../../src/core/sectionplan';
import { liftChecks } from '../../src/core/liftadj';
import { liftRule } from '../../src/core/liftnorm';
import { avoidObstacles, dbnPairs } from '../../src/core/genfix';
import type { GenSection } from '../../src/core/generator';
import { floorInsol, insolH } from '../../src/core/insolplan';

vi.setConfig({ testTimeout: 60000 });
type P = [number, number];
const R = (w: number, d: number): P[] => [[0, 0], [w, 0], [w, d], [0, d]];
const L = (a: number, b: number, d: number): P[] => [[0, 0], [a, 0], [a, d], [d, d], [d, b], [0, b]];
const UZDOC = /ShNQ|QMQ|SanQvaN|SHNQ/;
const SYSS = Object.keys(SYS) as (keyof typeof SYS)[];
const plan = (r: P[], fl: number, seismic = 6) => layoutSection(r, () => false, [30, 35, 25, 10], undefined, 'M', null, [], { system: 'wall', seismic } as never, { mix: [30, 35, 25, 10], floors: fl, topZ: (fl - 1) * 3.3, floorH: 3.3, lifts: 'ikki' } as never);

describe('DBN seysmik (ДБН В.1.1-12:2025)', () => {
  it('boʻlma uzunligi: 6 ball — cheklov yoʻq, 7–8 — 80 m, 9 — 60 m', () => {
    for (const s of SYSS) expect([6, 7, 8, 9].map(b => lenLimit(s, b, 'UA'))).toEqual([null, 80, 80, 60]);
  });
  it('6 ballda qavat cheklanmaydi; maktab 3, bogʻcha 2 qavat; chiqiq chegarasi DBN da yoʻq', () => {
    for (const s of SYSS) { expect(heightLimit(s, 6, 'UA')?.f ?? null).toBe(s === 'gisht' ? 9 : null); expect(projLimit(s, 'UA')).toBeNull(); }   // Г.1-jadval: 6 ballda faqat gʻisht cheklangan
    expect([socialFloorLimit('maktab', 8, 'UA'), socialFloorLimit('mtm', 8, 'UA')]).toEqual([3, 2]);
  });
  it('chok eni: 5 m gacha 30 mm, keyin har 5 m ga +20 mm', () => { expect(withPN('UA', () => [5, 10, 30].map(jointWidthMm))).toEqual([30, 50, 130]); });
  it('UZ va intl qiymatlari UA hisobidan keyin ham oʻz joyida', () => {
    const q = () => SYSS.map(s => [6, 7, 8, 9].map(b => [lenLimit(s, b), heightLimit(s, b), projLimit(s)]));
    const a = JSON.stringify(q()), j = jointWidthMm(30); withPN('UA', () => { q(); plan(R(60, 16), 9, 8); });
    expect(JSON.stringify(q())).toBe(a); expect(jointWidthMm(30)).toBe(j); expect(JSON.stringify(withPN('intl', q))).toBe(a);
  });
  it('oʻqlar tekshiruvida Oʻzbekiston hujjati yoʻq', () => {
    for (const ball of [6, 8, 9]) for (const sys of ['monolit', 'karkas'] as const) withPN('UA', () => {
      const r = R(90, 16), l = plan(r, 9, ball), g = structGrid(r, l.plan!, { sys, seismic: ball, H: 30, floors: 9 });
      for (const c of gridChecks(g, l.plan!, l.mods, 9)) expect(`${c.norm} ${c.source} ${c.value}`).not.toMatch(UZDOC);
      expect(g.notes.join(' ')).not.toMatch(UZDOC);
    });
  });
});

describe('DBN: stilobat va baland 1-qavat', () => {
  const sec = (x: number): GenSection => ({ ring: [[x, 0], [x + 15, 0], [x + 15, 40], [x, 40]], floors: 3, kind: 'oddiy', nonRes: 1, face: { p: [x, 20], n: [-1, 0] } });
  it('3 qavat 15 m da turadi; 2 qavatli stilobat ustida — 20 m kerak', () => {
    expect(dbnPairs([sec(0), sec(30)], 2, 3.3, [])).toHaveLength(2); expect(dbnPairs([sec(0), sec(30)], 2, 3.3, [], 2)).toHaveLength(1);
  });
  it('hovli uyiga masofa — haqiqiy balandlik bilan: 15,5 m da 3 qavat, 1-qavat 6 m baland boʻlsa — 2 qavat', () => {
    const ob = [{ ring: [[-25.5, 10], [-15.5, 10], [-15.5, 30], [-25.5, 30]] as P[], h: 6 }];
    const f = (d: number, dg: number) => avoidObstacles([sec(d - 15.5)], ob as never, 2, 3.3, [], 6, 0, 'UA', { up: 0, dg })[0]?.floors;
    expect(f(15.5, 0)).toBe(3); expect(f(15.5, 6)).toBe(2);
  });
});

describe('DBN kvartira va seksiya (ДБН В.2.2-15:2019)', () => {
  it('lift: 7.4 va Б.1 jadval', () => withPN('UA', () => {
    const n = (floors: number, area = 350) => liftRule({ floors, topZ: (floors - 1) * 3, floorArea: area, pref: 'norma' } as never);
    expect(n(4).n).toBe(0); expect(n(9).n).toBe(1); expect(n(16).n).toBe(2); expect(n(22).n).toBe(3); expect(n(22, 440).n).toBe(4);
  }));
  it('baland bino chegarasi: UA > 26,5 m, boshqalarda ≥ 28 m; kontekst oʻzi qaytadi', () => {
    expect(withPN('UA', () => [isTall(26.5), isTall(26.6)])).toEqual([false, true]); expect([isTall(27.9), isTall(28)]).toEqual([false, true]);
    expect(() => withPN('UA', () => { throw new Error('x'); })).toThrow(); expect(planNorm()).toBe('UZ');
  });
  it('eng kichik maydonlar: 1-jadval; UZ qiymatlari tiklanadi', () => {
    const uz = [...MIN_AREA]; expect(withPN('UA', () => MIN_AREA.slice(1, 5))).toEqual([28, 44, 56, 70]); expect([...MIN_AREA]).toEqual(uz);
  });
  for (const [nm, r] of [['36×15', R(36, 15)], ['60×16', R(60, 16)], ['L', L(45, 40, 16)], ['minora', R(23, 23)]] as [string, P[]][]) for (const fl of [5, 9, 16]) it(`${nm}, ${fl} qavat: tekshiruvlar oʻtadi, manba faqat DBN yoki amaliyot`, () => {
    const l = withPN('UA', () => plan(r, fl)), pl = l.plan!;
    expect(pl.ns).toBe('UA');
    // kontekstsiz chaqirilganda ham (albom, shaxmatka) reja oʻz meʼyori bilan tekshiriladi
    const ch = [...planChecks(pl, (fl - 1) * 3.3, l.mods), ...liftChecks(pl, l.mods)];
    expect(ch.filter(c => c.ok === false).map(c => `${c.id}: ${c.value}`)).toEqual([]);
    for (const c of ch) expect(`${c.title} ${c.norm} ${c.source}`).not.toMatch(UZDOC);
    for (const a of pl.apts) { const I = aptInterior(a, l.mods); if (I) for (const [, t] of withPN('UA', () => normViol(I, a, l.mods))) expect(t).not.toMatch(UZDOC); }
    expect(planNorm()).toBe('UZ');
  });
  it('oʻtish joylari: DBN 5.22 va UZ 40-band alohida', () => { expect(pass40State('dahliz', 1.5, PASS_UA)).toBe('fail'); expect(pass40State('dahliz', 1.5, PASS_UZ)).not.toBe('fail'); expect(pass40State('dahliz', 1.5)).not.toBe('fail'); });
});

describe('DBN insolyatsiya (10.2)', () => {
  it('xonalar soni: 1–3 → 1, 4–5 → 2, 6+ → 3', () => { expect([1, 3, 4, 5, 6].map(k => roomsNeeded(k, true))).toEqual([1, 1, 2, 2, 3]); expect(roomsNeeded(6)).toBe(2); });
  it('2,2 soat UZ da yetadi, UA da yetmaydi; gʻarb va janub-sharq talabi UA da hisobga olinmaydi', () => {
    const run = (ns: 'UA' | 'UZ') => {
      const l = withPN(ns, () => plan(R(36, 15), 9)), FI = floorInsol(l.plan!, l.mods, () => 2.2);
      const pl = { bid: 'a', f0: 0, f1: 1, z0: 0, ring: R(36, 15), layout: l } as unknown as SecPlan, pts = l.mods.map((_, m) => ({ sec: 0, f: 0, m })), h = new Float32Array(pts.length).fill(ns === 'UA' ? 2.6 : 2.1);
      return { ok: FI.ok, n: FI.total, st: evaluateApts([pl], pts, h, h, ns === 'UA' ? { need: UA_INSOL, ua: true } : { need: 2 }) };
    };
    const a = run('UA'), z = run('UZ');
    expect(a.ok).toBe(0); expect(z.ok).toBe(z.n); expect(a.st.bothOk).toBe(a.st.apts); expect(a.st.westOk).toBe(a.st.apts); expect(z.st.bothOk).toBeLessThan(z.st.apts);
    expect([insolH(true), insolH(false)]).toEqual([{ need: 2.5, edge: 2 }, { need: 2, edge: 1.5 }]);
  });
});
