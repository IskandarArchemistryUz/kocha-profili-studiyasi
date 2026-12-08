/**
 * 08.12.2026 (egasi, seksiya generatori 1-bosqich): evakuatsiya masofasi MOP ichidagi eng qisqa yoʻl boʻylab (`mopPaths`).
 * ShNQ 2.08.01-24, 173–175-bandlar: «eng uzoq kvartira eshigidan zinapoya katagigacha» — yoʻlak boʻylab masofa.
 * Avval global oʻqlarda Manxetten olinardi: burilgan binoda oshib ketardi, aylanib oʻtiladigan yoʻlakda kam chiqardi.
 */
import { describe, it, expect } from 'vitest';
import { mopPaths } from '../../src/core/sectionplan';
import type { XY } from '../../src/core/geo';

const rot = (p: XY, deg: number): XY => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

describe('evakuatsiya yoʻli — MOP ichida', () => {
  it('45° burilgan toʻgʻri yoʻlak: masofa yoʻlak uzunligi (Manxetten 1,41 marta katta edi)', () => {
    const r = box(0, -0.8, 20, 0.8).map(p => rot(p, 45)), door = rot([20, 0.8], 45), stair = rot([0, 0], 45);
    const d = mopPaths([r], [stair])(door)!;
    expect(d).toBeGreaterThan(19.9); expect(d).toBeLessThan(20.1);
    expect(Math.abs(door[0] - stair[0]) + Math.abs(door[1] - stair[1])).toBeGreaterThan(28);
  });

  it('L yoʻlak (90°): burchakdan aylanib oʻtadi — toʻgʻri chiziqdan uzun, oyoqlar yigʻindisidan uzun emas', () => {
    const A = box(0, -0.8, 20.8, 0.8), B = box(19.2, -0.8, 20.8, 15);
    const door: XY = [20.8, 14], stair: XY = [0, 0];
    const d = mopPaths([A, B], [stair])(door)!;
    expect(d).toBeGreaterThan(Math.hypot(20.8, 14) + 0.5);
    expect(d).toBeLessThan(20 + 14 + 1);
  });

  it('U yoʻlak: toʻgʻri chiziq hovli ustidan oʻtmaydi — yoʻl aylanadi (Manxetten kam koʻrsatardi)', () => {
    const A = box(0, -0.8, 16, 0.8), B = box(14.4, -0.8, 16, 12), C = box(0, 10.4, 16, 12);
    const door: XY = [0, 11.2], stair: XY = [0, 0];
    const d = mopPaths([A, B, C], [stair])(door)!;
    expect(d).toBeGreaterThan(11.2 + 10);         // Manxetten 11,2 m edi
    expect(d).toBeLessThan(16 + 11.2 + 16 + 1);
  });

  it('ulanmagan yoʻlak — yoʻl yoʻq (null)', () => {
    const A = box(0, -0.8, 10, 0.8), B = box(20, -0.8, 30, 0.8);
    expect(mopPaths([A, B], [[0, 0]])([30, 0])).toBeNull();
  });
});
