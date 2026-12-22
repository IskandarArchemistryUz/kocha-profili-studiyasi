/** 22.12 qabul sinovi: bino uchi uchastka atrofidagi mavjud binolarga ham qaraydi */
import { describe, expect, it } from 'vitest';
import { blankProject, migrate, type Building, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { endStates } from '../../src/core/ends';
import { nbrsOf, NBR_R, type NbrSrc } from '../../src/core/nbrs';
import { bLevels } from '../../src/core/levels';
import { clearAptCaches, planApartments } from '../../src/core/apartments';
import { apply } from '../../src/core/commands';
import { Store } from '../../src/core/store';

const base = () => ({ ...blankProject('t'), origin: [69.28, 41.31] } as Project), fr = frame(base().origin);
const box = (x0: number, x1: number, y0 = 0, y1 = 15) => ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as XY[]).map(fr.toGeo);
const A = { id: 'a', footprint: box(0, 30), floors: 9, nonRes: 0, use: 'turar' } as Building, H = bLevels(base().settings, A).top;
const src = (id: number, ring: ReturnType<typeof box>, p: Partial<NbrSrc> = {}): NbrSrc => ({ id, rings: [[...ring, ring[0]]], h: H, hSrc: 'levels', kind: 'apartments', ...p });
const P = (list: NbrSrc[], p: Partial<Project> = {}): Project => { const d = { ...base(), site: { rings: [box(-5, 35, -5, 20)] }, buildings: [A], ...p } as Project; return { ...d, nbrs: nbrsOf(list, d) }; };
const st = (d: Project) => endStates(d).get('a')!.find(e => e.k === 1)!;
const S = 2 * H, at = (g: number, p: Partial<NbrSrc> = {}, q: Partial<Project> = {}) => st(P([src(7, box(30 + g, 60 + g), p)], q));

describe('bino uchi va atrofdagi mavjud binolar', () => {
  it('mavjud uch oynali deb olinadi: 0,30 dan yaqinda oʻzimizniki oynasiz, 0,25 dan yaqinda «kam»', () => {
    expect(at(S * 0.31)).toMatchObject({ win: true, mavjud: true }); expect(at(S * 0.27)).toMatchObject({ win: false, mavjud: true }); expect(at(S * 0.27).kam).toBeUndefined();
    expect(at(S * 0.2)).toMatchObject({ win: false, kam: true });
  });
  it('mavjud binoga tutash uch — oynasiz', () => expect(at(0)).toMatchObject({ win: false, why: 'tutash', mavjud: true }));
  it('noturar — 6 m; nomaʼlum baland — turar deb, belgi bilan; foydalanuvchi belgisi ustun', () => {
    expect(at(10, { kind: 'commercial' }).win).toBe(true); expect(at(5, { kind: 'commercial' }).win).toBe(false);
    expect(at(10, { kind: 'yes', hSrc: 'taxmin' })).toMatchObject({ win: false, u: true, g: true });
    expect(at(10, { kind: 'yes' }, { ctxUse: { 7: 'noturar' } }).win).toBe(true);
  });
  it('past turar uy: oynali ≥ H, oynasiz ≥ H/2; nomaʼlum past bino — 6 m', () => {
    const f = (g: number, kind = 'house') => at(g, { kind, h: 4 });
    expect(f(H + 1).win).toBe(true); expect(f(H * 0.8)).toMatchObject({ win: false }); expect(f(H * 0.8).kam).toBeUndefined(); expect(f(H * 0.4)).toMatchObject({ win: false, kam: true }); expect(f(10, 'yes').win).toBe(true);
  });
  it('roʻyxat: uzoqdagi, olib tashlangan va buziladigan binolar kirmaydi, saqlangani kiradi', () => {
    const far = src(1, box(35 + NBR_R + 5, 35 + NBR_R + 20)), ins = src(2, box(32, 34)), near = src(3, box(50, 70)), ids = (p: Partial<Project> = {}) => P([far, ins, near], p).nbrs!.map(n => n.id);
    expect(ids()).toEqual([3]); expect(ids({ keep: [2] })).toEqual([2, 3]); expect(ids({ removed: [3] })).toEqual([]);
  });
  it('kvartira rejasi: atrof oʻzgarsa kesh yangilanadi, bino obyekti oʻzgarmasa ham', () => {
    clearAptCaches(); const d = P([]), far = planApartments(d)[0].layout.mods.filter(m => Math.abs(m.az - 90) < 1), d2 = { ...P([src(7, box(40, 70))]), buildings: d.buildings, settings: d.settings, origin: d.origin }, near = planApartments(d2)[0].layout.mods.filter(m => Math.abs(m.az - 90) < 1);
    expect(far.some(m => !m.blind)).toBe(true); expect(near.length).toBeGreaterThan(0); expect(near.every(m => m.blind)).toBe(true);
  });
  it('saqlash va ochishda qoladi, tarixga yozilmaydi, loyiha koʻchsa tozalanadi', () => {
    const d = P([src(7, box(40, 70))]); expect(migrate(JSON.parse(JSON.stringify(d))).nbrs).toEqual(d.nbrs);
    const s = new Store({ ...d, nbrs: undefined }); s.amend({ type: 'setNbrs', nbrs: d.nbrs! }); expect(s.canUndo).toBe(false); expect(s.doc.nbrs).toEqual(d.nbrs);
    expect(apply(d, { type: 'moveProject', origin: [69.3, 41.3], carry: true }).nbrs).toBeUndefined();
  });
});
