import { describe, it, expect } from 'vitest';
import { pickBuilding, binoInfo } from '../../src/joyshunos/binoinfo';
import type { XY } from '../../src/joyshunos/windflow';

/** 17.12 (egasi: Gaaga 3D xaritasidagidek «binoni bossangiz — maʼlumot»): bosilgan nuqtadan bino va uning kartochkasi */
const sq = (cx: number, cy: number, a: number): XY[] => [[cx - a, cy - a], [cx + a, cy - a], [cx + a, cy + a], [cx - a, cy + a]];

describe('pickBuilding — bosilgan nuqtadagi bino', () => {
  const R = [sq(0, 0, 10), sq(40, 0, 10), sq(0, 40, 5)];
  it('tom yoki ichki nuqta — shu bino', () => { expect(pickBuilding(R, [2, 3])).toBe(0); expect(pickBuilding(R, [41, -2])).toBe(1); });
  it('devorga bosilsa (chegaradan 1,5 m ichida tashqarida) — eng yaqin bino', () => { expect(pickBuilding(R, [11.2, 0])).toBe(0); expect(pickBuilding(R, [0, 46])).toBe(2); });
  it('binolar orasida — hech biri (-1)', () => { expect(pickBuilding(R, [20, 0])).toBe(-1); expect(pickBuilding(R, [100, 100])).toBe(-1); });
});

describe('binoInfo — kartochka maʼlumoti', () => {
  it('qavatlar soni OSM dan: qavat soni va balandlik, manba', () => {
    const i = binoInfo({ h: 9 * 3.2, hSrc: 'levels', kind: 'apartments', num: '12A' });
    expect(i).toMatchObject({ kind: 'Koʻp kvartirali uy', num: '12A', floors: 9, approx: false, h: 29, src: 'OSM: qavatlar soni' });
  });
  it('balandlik OSM dan: qavat soni taxminiy', () => {
    expect(binoInfo({ h: 30, hSrc: 'height', kind: 'office' })).toMatchObject({ kind: 'Ofis', floors: 9, approx: true, h: 30, src: 'OSM: balandlik' });
  });
  it('tegsiz bino: «Bino», taxminiy balandlik, manba — taxmin', () => {
    expect(binoInfo({ h: 6, hSrc: 'taxmin', kind: 'yes' })).toMatchObject({ kind: 'Bino', floors: 2, approx: true, src: 'Taxmin (tur va maydon boʻyicha)' });
  });
  it('notanish tur — OSM qiymati oʻzi, kamida 1 qavat', () => {
    expect(binoInfo({ h: 2, hSrc: 'overture', kind: 'greenhouse' })).toMatchObject({ kind: 'greenhouse', floors: 1, src: 'Overture Maps' });
  });
});
