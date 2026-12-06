import { describe, it, expect } from 'vitest';
import { nextTier, schoolCapacity, mtmCapacity, builtInMtm } from '../../src/core/derive';

describe('41-jadval / 543-band pogʻonalari', () => {
  it('maktab: 9 900 m² dan kichik uchastka — 20 m² pogʻonasi', () => {
    expect(schoolCapacity(8857)).toBe(442);
    expect(nextTier('maktab', 8857)).toEqual({ area: 9900, cap: 990 });
    expect(schoolCapacity(9900)).toBe(990);
    expect(nextTier('maktab', 9900)).toBeNull();
    // 04.11 (audit): 9 899 m² da 989 emas — 494 (989 oʻquvchiga 15 m² × 989 = 14 835 m² kerak)
    expect(schoolCapacity(9899)).toBe(494); expect(schoolCapacity(13199)).toBe(1319);
  });
  it('MTM: 3 535 m² dan katta — 35 m²/oʻrin', () => {
    expect(mtmCapacity(3261)).toBe(81);
    expect(nextTier('mtm', 3261)).toEqual({ area: 3535, cap: 101 });
    expect(mtmCapacity(3535)).toBe(101); expect(mtmCapacity(3534)).toBe(88);
  });
  it('04.11 audit: 1-qavatdagi MTM — 33 m²/oʻrin (5-ilova)', () => {
    expect(builtInMtm(900)).toBe(27);
  });
});

import { checkBlock } from '../../src/core/seysmik';
describe('QMQ 2.01.03-19, 3.1.1 / 3.1.3: L uylar', () => {
  const hov: [number, number][] = [[0, 0], [15, 0], [15, 6.5], [6.5, 6.5], [6.5, 18], [0, 18]];
  const kl: [number, number][] = [[0, 0], [11, 0], [11, 5.5], [5.5, 5.5], [5.5, 11.5], [0, 11.5]];
  it('klaster uy: yon qanot 11,5 m — chiqib turgan qism 5,5 m (06.12: ichki burchakdagi ikki qirraning qisqasi; avval 6 — kesim tanloviga bogʻliq edi), monolitda oʻtadi', () => {
    expect(checkBlock(kl, 'monolit', 8).proj).toBeCloseTo(5.5, 1);
    expect(checkBlock(kl, 'monolit', 8).projOk).toBe(true);
  });
  it('hovli uy: chok boʻlmasa 11,5 m, chok bilan — ikki toʻgʻri toʻrtburchak', () => {
    expect(checkBlock(hov, 'gisht', 8).projOk).toBe(false);
    const c = checkBlock(hov, 'gisht', 8, true);
    expect(c.projOk).toBe(true); expect(c.lenOk).toBe(true);
  });
});

import { polyDist } from '../../src/core/derive';
describe('39-jadval: koridor teshigidagi bino (31.10)', () => {
  it('teshik ichidagi bino — 0 emas, chegaragacha masofa', () => {
    const poly: [number, number][][] = [[[0, 0], [200, 0], [200, 200], [0, 200]], [[20, 20], [180, 20], [180, 180], [20, 180]]];
    expect(polyDist([[60, 60], [80, 60], [80, 80], [60, 80]], poly)).toBeCloseTo(40, 3);
    expect(polyDist([[5, 5], [10, 5], [10, 10], [5, 10]], poly)).toBe(0);
  });
});
