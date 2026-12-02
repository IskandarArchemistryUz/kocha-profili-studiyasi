import { describe, it, expect } from 'vitest';
import { corridorSection, snapToCorridor, streetFit, inCorridors, type Corridor } from '../../src/core/redline';
import type { XY } from '../../src/core/geo';

/** 02.12: shahar bosh rejasi qizil chiziq koridori va loyiha koʻchasi */
const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const C: Corridor[] = [[[rect(-200, -15, 200, 15)]]];   // 30 m kenglikdagi gorizontal koridor

describe('Qizil chiziq koridori', () => {
  it('kesim: oʻrta nuqta va kenglik; tashqarida yoki juda keng — null', () => {
    const s = corridorSection([10, 6], C)!;
    expect(s.w).toBeCloseTo(30, 6); expect(s.mid[1]).toBeCloseTo(0, 6); expect(s.mid[0]).toBeCloseTo(10, 6);
    expect(corridorSection([10, 20], C)).toBeNull();
    expect(corridorSection([0, 0], [[[rect(-200, -60, 200, 60)]]])).toBeNull();
    expect(inCorridors([0, 14], C)).toBe(true); expect(inCorridors([0, 16], C)).toBe(false);
  });
  it('chizishda oʻq koridor oʻrtasiga tortiladi (12 m gacha)', () => {
    expect(snapToCorridor([50, 9], C)).toMatchObject({ w: 30 }); expect(snapToCorridor([50, 9], C)!.p[1]).toBeCloseTo(0, 6);
    expect(snapToCorridor([50, 40], C)).toBeNull();
  });
  it('koʻcha: ichidagi uzunlik, koridor kengligi, profil chetlari chiqqan joy', () => {
    const ok = streetFit([[-100, 0], [100, 0]], 25, C);
    expect(ok.len).toBeCloseTo(200, 6); expect(ok.inside).toBeCloseTo(200, 6); expect(ok.edgeOut).toBe(0); expect(ok.wMed).toBeCloseTo(30, 6);
    const wide = streetFit([[-100, 0], [100, 0]], 40, C);
    expect(wide.edgeOut).toBeCloseTo(200, 6); expect(wide.out.length).toBeGreaterThan(10);
    const off = streetFit([[-100, 5], [100, 5]], 25, C);   // 5 m siljigan: bir cheti 17,5 m da
    expect(off.edgeOut).toBeCloseTo(200, 6);
    const cross = streetFit([[0, -100], [0, 100]], 20, C);   // koridorni kesib oʻtadi: ichida 30 m
    expect(cross.inside).toBeCloseTo(30, 0); expect(cross.len).toBeCloseTo(200, 6);
  });
});
