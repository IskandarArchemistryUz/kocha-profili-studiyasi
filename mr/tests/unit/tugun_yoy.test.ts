import { describe, expect, it } from 'vitest';
import type { XY } from '../../src/core/geo';
import { profileById } from '../../src/core/profiles';
import { asTargets, buildNet, curbFillets, osmFillets, projectStreetsGeo, type StreetIn } from '../../src/scene/streets3d';

const road = (pts: XY[], cls = 'residential'): StreetIn => ({ pts, w: 7, cls });
const arm = (axis: XY[], id = 'a') => ({ axis, id, parts: profileById('mahalla-15').parts });
const H = () => 0;

describe('Mavjud koʻcha bir nechta boʻlakdan iborat boʻlsa', () => {
  it('2 m oraliqda nuqta qoʻshilganda va OSM yozuvi almashganda X ning toʻrtta yoyi saqlanadi', () => {
    const horizontal = Array.from({ length: 51 }, (_, i): XY => [i * 2 - 50, 0]);
    const arcs = osmFillets([
      road(horizontal, 'primary'), road([[0, -50], [0, 0], [0, 3]]), road([[0, 50], [0, 3]]),
    ]);
    expect(arcs).toHaveLength(4);
    for (const f of arcs) {
      expect(f.p).toEqual([0, 0]);
      expect(f.R).toBeCloseTo(6);
      expect(f.swA).toBe(Math.abs(f.arc[0][1]) < 4 ? 4 : 2.2);
      expect(f.swA + f.swB).toBeCloseTo(6.2);
    }
  });

  it('keyingi chorrahadan narigi masofa yaqin chorraha hisobiga kirmaydi', () => {
    const arcs = osmFillets([
      road([[-50, 0], [0, 0], [2, 0], [12, 0], [50, 0]]),
      road([[0, 0], [0, 50]]), road([[12, 0], [12, 50]]),
    ]);
    expect(arcs.map(f => f.R).sort((a, b) => a - b)).toEqual([expect.closeTo(2.5), expect.closeTo(2.5), 6, 6]);
  });

  it('loyiha T bilan ulanganda OSM ning 2 metrlik qismidan keyin ikkala tomonda ham yoy bor', () => {
    const roads = [road([[-60, 0], [0, 0], [2, 0]]), road([[60, 0], [2, 0]])];
    const streets = [arm([[0, -70], [0, 0]])];
    const net = buildNet(streets, asTargets(roads));
    expect(net.virt).toHaveLength(2);
    expect(net.virt.map(v => Math.abs(v.s.axis.at(-1)![0]))).toEqual([60, 60]);
    const g = projectStreetsGeo(streets, H, roads);
    const mid = (15 - 4.25) * (1 - Math.SQRT1_2);
    for (const sign of [-1, 1]) {
      expect(g.red.flat().some(([x, y]) => Math.hypot(sign * x - 7.5 - mid, y + 5.7 + mid) < 0.01)).toBe(true);
    }
  });

  it('oraliq yordamchi nuqta kiruvchi koʻchani chetga surmaydi', () => {
    const roads = [road([[-60, 0], [-1.5, 0], [0.1, 0], [60, 0]])];
    const net = buildNet([arm([[0, -70], [0, -2]])], asTargets(roads));
    expect(net.list[0].axis.at(-1)).toEqual([0, 0]);
    expect(net.virt).toHaveLength(2);
    expect(net.virt.every(v => Math.abs(v.s.axis[1][0]) >= 0.5)).toBe(true);
  });
});

describe('Yoyning chegarasi', () => {
  it.each([30, 45, 60, 80, 120, 135, 150])('%i° qiya T: yoʻlning narigi tomoniga uchburchak chiqmaydi', deg => {
    const rad = deg * Math.PI / 180;
    const axis: XY[] = [[100 * Math.cos(rad), -100 * Math.sin(rad)], [0, 0]];
    for (const path of [axis, [...axis].reverse()]) {
      const wide = { id: 'wide', axis: path, parts: profileById('tuman-40').parts };
      const g = projectStreetsGeo([wide], H, [road([[-90, 0], [90, 0]])]);
      expect(g.base).toHaveLength(1);
      expect(g.base.flat(2).every(([, y]) => y <= -5.699)).toBe(true);
      expect(g.layers.qatnov.every((z, i) => i % 3 !== 2 || z >= 3.199)).toBe(true);
      if (deg === 45 || deg === 135) {
        expect(g.red).toHaveLength(2);
        expect(g.red.every(edge => edge.length > 3)).toBe(true);
      }
    }
  });

  it('X bitta oʻqning oraliq nuqtasida boʻlsa ham toʻrtta yelka bor', () => {
    const net = buildNet([arm([[-60, 0], [0, 0], [60, 0]]), arm([[0, -60], [0, 60]], 'b')], []);
    expect(net.list).toHaveLength(4);
  });

  it('mavjud yoʻllar oraligʻida loyiha asfalti yoki uzilgan qizil burchak hosil boʻlmaydi', () => {
    const roads = [road([[-60, 0], [0, 0], [60, 0]]), road([[0, 0], [0, 60]])];
    const g = projectStreetsGeo([arm([[0, -70], [0, 0]])], H, roads);
    const y = g.layers.qatnov.filter((_, i) => i % 3 === 2).map(z => -z);
    expect(Math.max(...y)).toBeLessThan(0);
    expect(g.base).toHaveLength(1);
    expect(g.base.flat(2).every(p => p[1] < 0)).toBe(true);
  });

  it('qisqa boʻlakning ikki uchidagi yoy bir-biridan oʻtmaydi', () => {
    const g = projectStreetsGeo([
      arm([[-60, 0], [80, 0]]), arm([[0, 0], [0, 60]], 'b'), arm([[25, 0], [25, 60]], 'c'),
    ], H);
    // Faqat shimol tomonda ikkita T tutashadi. Har yoy markazgacha boʻlgan
    // masofadan foydalanadi, ikkala urinma orasida toʻgʻri qism qoladi.
    const red = g.red.flat().filter(([x]) => x > 7.5 && x < 17.5);
    expect(red.some(([x, y]) => Math.abs(x - 12.5) < 1 && Math.abs(y - 7.5) < 0.2)).toBe(true);
    expect(red.every(([x]) => Math.abs(x - 12.5) >= 0.24)).toBe(true);
  });

  it('qiya burchakda qisqartirilgan yoy nuqtalari bir doirada yotadi', () => {
    const arcs = curbFillets([0, 0], [85, 50], -3, 3, { pts: [[-160, 0], [160, 0]], w: 7, sw: 2.2 }, 15);
    expect(arcs).toHaveLength(2);
    for (const [, first, ...rest] of arcs) {
      // Bir xil burchak qadami boʻlgani uchun barcha vatarlar ham teng.
      let prev = first;
      const lengths = rest.map(p => { const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; return d; });
      expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(1e-7);
    }
  });
});
