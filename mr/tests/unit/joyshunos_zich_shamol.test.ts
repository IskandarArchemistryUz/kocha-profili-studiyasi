import { describe, it, expect } from 'vitest';
import { windVelocity, type XY } from '../../src/joyshunos/windflow';
import { velTexData, gpuCount, gpuSupport } from '../../src/joyshunos/windgpu';
import { dirMeans, annualGrid } from '../../src/joyshunos/windann';

/** 20×20 m kvadrat bino, markazi (cx, cy) */
const box = (cx: number, cy: number, a = 10): XY[] => [[cx - a, cy - a], [cx + a, cy - a], [cx + a, cy + a], [cx - a, cy + a]];
const spd = (w: XY | null) => (w ? Math.hypot(w[0], w[1]) : NaN);

describe('windflow — bino balandligi boʻyicha pana (16.12)', () => {
  const R = 400, B = [box(0, 0)];
  it('balandlik berilmasa — avvalgi natija (albom va jonli oqim oʻzgarmaydi)', () => {
    const a = windVelocity(B, 0, R), b = windVelocity(B, 0, R, undefined);
    for (const p of [[0, -70], [30, -15], [0, 60], [-120, 40], [5, -12]] as XY[]) expect(b(p[0], p[1])).toEqual(a(p[0], p[1]));
  });
  it('baland bino (40 m) orqasida 60 m narida shamol sekinroq', () => {
    // shimoldan esadi → janubga; bino orqasi — janub (y < 0)
    const base = spd(windVelocity(B, 0, R)(0, -70)), tall = spd(windVelocity(B, 0, R, [40])(0, -70));
    expect(tall).toBeLessThan(base * 0.8);
  });
  it('past bino (4 m) panasi qisqa — 60 m narida taʼsir yoʻq', () => {
    const base = spd(windVelocity(B, 0, R)(0, -70)), low = spd(windVelocity(B, 0, R, [4])(0, -70));
    expect(low).toBeCloseTo(base, 5);
  });
  it('shamol tomonida (bino oldida) pana yoʻq', () => {
    const base = spd(windVelocity(B, 0, R)(0, 70)), tall = spd(windVelocity(B, 0, R, [40])(0, 70));
    expect(tall).toBeCloseTo(base, 5);
  });
});

describe('windgpu — sof hisoblar', () => {
  it('tezlik teksturasi: bino ichida yaroqsiz, ochiq joyda shamol yoʻnalishida, yer balandligi toʻrtinchi kanalda', () => {
    const R = 200, n = 33, vel = windVelocity([box(0, 0, 30)], 0, R), d = velTexData(vel, R, n, () => 7);
    expect(d.length).toBe(n * n * 4);
    const at = (x: number, y: number) => { const i = Math.round((x + R) / (2 * R) * (n - 1)), j = Math.round((y + R) / (2 * R) * (n - 1)), q = (j * n + i) * 4; return [d[q], d[q + 1], d[q + 2], d[q + 3]]; };
    expect(at(0, 0)[2]).toBe(0);
    const far = at(-150, 150); expect(far[2]).toBe(1); expect(far[1]).toBeLessThan(0); expect(Math.abs(far[0])).toBeLessThan(Math.abs(far[1]) * 0.2); expect(far[3]).toBe(7);
  });
  it('har yoʻnalish oʻrtacha tezligi — gul qatoridagi bin oʻrtalari boʻyicha, boʻsh qatorda umumiy oʻrtacha', () => {
    const rose = Array.from({ length: 16 }, () => [0, 0, 0, 0, 0, 0]); rose[0] = [0, 1, 1, 0, 0, 0];
    const m = dirMeans({ petals: [], rose, bins: [0.5, 2, 4, 6, 8, 10], mean: 2.5 });
    expect(m).toHaveLength(16); expect(m[0]).toBeCloseTo((3 + 5) / 2, 6); expect(m[5]).toBe(2.5);
  });
  it('yillik maydon: binolardan uzoq ochiq joyda stansiya oʻrtachasi (Σ ulush × oʻrtacha tezlik, shtil — 0), bino ichida NaN', () => {
    const petals = Array(16).fill(0); petals[0] = 0.6; petals[8] = 0.2;   // qolgan 0,2 — shtil
    const rose = Array.from({ length: 16 }, () => [0, 0, 0, 0, 0, 0]); rose[0] = [0, 0, 1, 0, 0, 0]; rose[8] = [0, 0, 0, 0, 1, 0];
    const w = { petals, rose, bins: [0.5, 2, 4, 6, 8, 10], mean: 2 }, R = 300, n = 31, g = annualGrid([box(0, 0, 40)], w, R, n);
    expect(g[0 * n + 0]).toBeCloseTo(0.6 * 5 + 0.2 * 9, 3);
    expect(Number.isNaN(g[15 * n + 15])).toBe(true);
  });
  it('zarralar soni: maydonga mos, sensorli / zich ekranda kamroq, kuchsiz qurilmada 0', () => {
    expect(gpuCount(500, false, false)).toBe(40000);
    expect(gpuCount(1000, false, false)).toBe(160000);
    expect(gpuCount(500, true, false)).toBe(12000);
    expect(gpuCount(500, false, true)).toBe(0);
  });
  it('GPU imkoniyati: WebGL2 va suzuvchi render nishoni kerak', () => {
    const r = (gl2: boolean, ext: string[]) => ({ capabilities: { isWebGL2: gl2 }, extensions: { has: (e: string) => ext.includes(e) } });
    expect(gpuSupport(r(true, ['EXT_color_buffer_float']))).toBe('float');
    expect(gpuSupport(r(true, ['EXT_color_buffer_half_float']))).toBe('half');
    expect(gpuSupport(r(true, []))).toBe(null);
    expect(gpuSupport(r(false, ['EXT_color_buffer_float']))).toBe(null);
  });
});
