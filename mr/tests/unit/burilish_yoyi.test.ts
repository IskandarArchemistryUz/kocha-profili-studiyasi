import { describe, expect, it } from 'vitest';
import { bendAxis } from '../../src/core/burilish';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { computePlan } from '../../src/core/plan';
import { profileById } from '../../src/core/profiles';
import { deadEnds, junctions, streetNodes } from '../../src/core/streetends';
import { projectStreetsGeo } from '../../src/scene/streets3d';

const parts = profileById('mahalla-15').parts;
function project(axes: XY[][], half = 85): Project {
  const d = blankProject(), g = (p: XY[]) => p.map(frame(d.origin).toGeo);
  d.site = { rings: [g([[-half, -half], [half, -half], [half, half], [-half, half]])] };
  d.streets = axes.map((a, i) => ({ id: String(i), axis: g(a), profile: 'mahalla-15' }));
  return d;
}
const scene = (d: Project) => projectStreetsGeo(d.streets.map(s => ({ id: s.id, axis: s.axis.map(frame(d.origin).toLocal), parts })), () => 0);
/** markaz atrofidagi eng katta sinish, ° */
function sharpest(line: XY[], closed: boolean, r = 60): number {
  let m = 0; const n = line.length;
  for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
    const a = line[(i + n - 1) % n], b = line[i], c = line[(i + 1) % n]; if (Math.hypot(...b) > r) continue;
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]]; if (Math.hypot(u[0], u[1]) < 0.02 || Math.hypot(v[0], v[1]) < 0.02) continue;
    m = Math.max(m, Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180 / Math.PI);
  }
  return m;
}
const turn = (deg: number, L: number): XY[] => [[-L, 0], [0, 0], [L * Math.cos(deg * Math.PI / 180), L * Math.sin(deg * Math.PI / 180)]];
function covered(mesh: number[], [x, y]: XY): boolean {
  const side = (a: number, b: number) => (mesh[a] - x) * (-mesh[b + 2] - y) - (mesh[b] - x) * (-mesh[a + 2] - y);
  for (let i = 0; i < mesh.length; i += 9) { const a = side(i, i + 3), b = side(i + 3, i + 6), c = side(i + 6, i); if (Math.abs(a + b + c) > 1e-8 && (Math.max(a, b, c) <= 1e-8 || Math.min(a, b, c) >= -1e-8)) return true; }
  return false;
}

describe('Bitta koʻcha oʻqidagi burilish', () => {
  it.each([90, -90, 60, 45, 30])('%i°: daha va qizil chiziq ikki tomonda ham silliq, bir-biriga mos', deg => {
    // 130 m — oʻq uchastkadan tashqariga chiqadi; 85 m — chegarada tugaydi (reachOut oʻqni uzaytiradi)
    for (const L of deg === -90 || deg === 90 ? [130, 85] : [130]) {
      const d = project([turn(deg, L)]), p = computePlan(d), red = scene(d).red;
      expect(p.blocks).toHaveLength(2);
      for (const b of p.blocks) expect(sharpest(b.rings[0], true)).toBeLessThan(11);
      for (const l of red) expect(sharpest(l, false)).toBeLessThan(11);
      const v = p.blocks.flatMap(b => b.rings.flat());
      for (const [x, y] of red.flat()) if (Math.max(Math.abs(x), Math.abs(y)) < 80) expect(v.some(([a, b]) => Math.hypot(a - x, b - y) < 0.001)).toBe(true);
      expect(p.blocks.reduce((t, b) => t + b.area, p.corridorArea)).toBeCloseTo(170 * 170, 2);
    }
  });
  it('ichki bordyur radiusi 15 m, yoyda asfalt uzluksiz', () => {
    const a = bendAxis(turn(90, 130), parts, 15, [false, false]);
    let o = -7.5, left = 0; for (const p of parts) { o += p.w; if (p.k === 'qatnov') left = o; }
    const R = 15 + left, C: XY = [-R, R];
    for (const p of a.slice(1, -1)) expect(Math.hypot(p[0] - C[0], p[1] - C[1])).toBeCloseTo(R, 6);
    const q = scene(project([turn(90, 130)])).layers.qatnov;
    for (let g = 1; g < 90; g += 1) for (const r of [15.1, R, R + left - 0.1]) expect(covered(q, [C[0] + r * Math.sin(g * Math.PI / 180), C[1] - r * Math.cos(g * Math.PI / 180)])).toBe(true);
  });
  it('chorrahaga yaqin burilishda ikkala yoyga ham joy qoladi', () => {
    const d = project([[[-130, 0], [130, 0]], [[0, 0], [0, 40], [60, 40]]]), g = scene(d);
    for (const l of g.red) expect(sharpest(l, false, 75)).toBeLessThan(31);
    expect(computePlan(d).blocks.length).toBeGreaterThanOrEqual(2);
  });
  it('yopiq halqaning toʻrtta burchagi ham silliq', () => {
    const d = project([[[-50, -50], [50, -50], [50, 50], [-50, 50], [-50, -50]]]), p = computePlan(d);
    expect(p.blocks).toHaveLength(2);
    expect(sharpest(p.blocks.find(b => b.rings.length === 1)!.rings[0], true, 200)).toBeLessThan(11);
  });
  it('mayin egri chiziq va toʻgʻri koʻcha oʻzgarmaydi; eski loyiha maydoni saqlanadi', () => {
    const egri: XY[] = Array.from({ length: 12 }, (_, i) => [60 * Math.sin(i * 0.15), 60 - 60 * Math.cos(i * 0.15)]);
    expect(bendAxis(egri, parts, 15, [false, false])).toBe(egri);
    const d = project([turn(90, 130)]), old = computePlan({ ...d, streetGeometry: undefined });
    expect(old.corridorArea).toBeCloseTo(15 * 170, 3);
  });
});

describe('Asosiy yoʻlga yetmagan uch', () => {
  const t = (gap: number) => project([[[-130, 0], [130, 0]], [[0, gap], [0, 60]]]);
  it.each([0, 2, 3, 4, 7, 10])('%i m yetmasa: sahna ulaydi, demak berk emas', gap => {
    const d = t(gap);
    expect(deadEnds(d).map(e => e.end)).toEqual(['b']);
    expect(junctions(d)).toHaveLength(1);
    expect(streetNodes(d).filter(n => n.t === 'jn')).toHaveLength(1);
  });
  it('12 m yetmasa: sahna ulamaydi, berk deb qoladi', () => expect(deadEnds(t(12)).map(e => e.end)).toEqual(['a', 'b']));
});
