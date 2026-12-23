/** 23.12 qabul sinovi (egasi: «yonidagi qoʻshni obyektga ham yaqin qilib qurib qoʻyyapti, fasadma-fasad tomonini») — ShNQ 2.07.01-23, 79-band, 2-jadval */
import { describe, expect, it } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import type { Nbr } from '../../src/core/nbrs';
import { nbrSetbacks, type NbrLocal } from '../../src/core/nbrgap';
import { repairGen } from '../../src/core/normfix';
import { bLevels } from '../../src/core/levels';

const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const B = box(0, 0, 200, 120), o = { half: true, seis8: true }, uy = (r: XY[], p: Partial<NbrLocal> = {}): NbrLocal => ({ ring: r, h: 27, t: 'turar', ...p });
const sb = (n: NbrLocal[], h = 30, q = o) => nbrSetbacks(B, n, () => h, q);

describe('qoʻshni bino sababli chekinish (core/nbrgap)', () => {
  it('uzun fasad roʻparasida: Hmax (7-izoh bilan), toʻliq — 2·Hmax; boshqa qirralar oʻzgarmaydi', () => {
    const n = [uy(box(10, -20, 190, -8))];           // chegaradan 8 m
    expect(sb(n)).toEqual([22, 0, 0, 0]); expect(sb(n, 30, { ...o, half: false })[0]).toBe(52);
    expect(sb([uy(box(10, -20, 190, -8), { h: 40 })])[0]).toBe(32);   // balandrogʻi — qoʻshni
  });
  it('qirralar tartibi (soat yoʻnalishi) natijani oʻzgartirmaydi', () => expect(nbrSetbacks([...B].reverse(), [uy(box(10, -20, 190, -8))], () => 30, o)).toEqual([0, 0, 22, 0]));
  it('uzoqdagi qoʻshni — chekinish oshmaydi', () => expect(sb([uy(box(10, -60, 190, -45))])[0]).toBe(0));
  it('uchi bilan qaragan qoʻshni — 0,6·Hmax; past uy — oʻz balandligimiz; noturar — 6 m', () => {
    const uch = [20, 60, 100, 140].map(x => uy(box(x, -60, x + 14, -8)));
    expect(sb(uch)[0]).toBe(0);                                      // har biri 14 m: qirraning choragidan kam, qatorni surmaydi
    expect(nbrSetbacks(box(0, 0, 40, 120), [uy(box(10, -60, 24, -8))], () => 30, o)[0]).toBe(10);
    expect(sb([uy(box(10, -20, 190, -8), { h: 4 })])[0]).toBe(22);
    expect(sb([uy(box(10, -20, 190, -2), { t: 'noturar' })])[0]).toBe(4);
  });
});

describe('meʼyorga moslash qoʻshni binoni ham koʻradi (core/normfix)', () => {
  const doc = (gap: number, floors: number, n: Partial<Nbr> = {}, gen = true): Project => {
    const d = blankProject('t'), fr = frame(d.origin), g = (r: XY[]) => r.map(fr.toGeo);
    return { ...d, settings: { ...d.settings, seismic: 8 }, buildings: [{ id: 'a', footprint: g(box(0, 0, 60, 15)), floors, nonRes: 0, use: 'turar', ...(gen ? { gen: { grp: 'g', kind: 'oddiy' } } : {}) }], nbrs: [{ id: 7, ring: g(box(0, -gap - 12, 60, -gap)), h: 15, t: 'turar', ...n }] } as unknown as Project;
  };
  it('fasadma-fasad yaqin: qavat masofaga moslab tushiriladi', () => {
    const d = doc(20, 12), r = repairGen(d), b = r.doc.buildings.find(x => x.id === 'a')!;
    expect(r.lowered).toBeGreaterThan(0); expect(b.floors).toBeLessThan(12); expect(bLevels(d.settings, b).top).toBeLessThanOrEqual(20.6);
    expect(r.doc.buildings).toHaveLength(1);                          // qoʻshni loyihaga qoʻshilib qolmaydi
  });
  it('yetarli masofa, noturar qoʻshni va qoʻlda chizilgan bino — tegilmaydi', () => {
    for (const d of [doc(60, 9), doc(12, 9, { t: 'noturar' }), doc(12, 9, {}, false)]) { const r = repairGen(d); expect(r.lowered + r.removed).toBe(0); }
  });
});
