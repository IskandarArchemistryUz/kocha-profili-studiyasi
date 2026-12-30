import { describe, expect, it } from 'vitest';
import type { XY } from '../../src/core/geo';
import { profileById, type Part } from '../../src/core/profiles';
import { projectStreetsGeo, type ProjStreet } from '../../src/scene/streets3d';

const street = (id: string, axis: XY[], profile: string | Part[] = 'mahalla-15'): ProjStreet =>
  ({ id, axis, parts: typeof profile === 'string' ? profileById(profile).parts : profile });
const along = (length: number, width = 2.5): ProjStreet => street('a', [[0, 0], [length, 0]], [
  { k: 'trotuar', w: 2 }, { k: 'parkovka', w: width }, { k: 'qatnov', w: 7 }, { k: 'trotuar', w: 2 },
]);
const layers = (...streets: ProjStreet[]) => projectStreetsGeo(streets, () => 0, [], { curbR: 6 }).layers;
const side = (x: number) => street('side' + x, [[x, -90], [x, 90]]);

/** Tekislikdagi rangni uchburchaklar bilan solishtiramiz. */
function covers(buf: number[] = [], x: number, y: number) {
  const cross = (a: number, b: number) => (buf[b] - buf[a]) * (y + buf[a + 2]) + (buf[b + 2] - buf[a + 2]) * (x - buf[a]);
  for (let i = 0; i < buf.length; i += 9) {
    const a = cross(i, i + 3), b = cross(i + 3, i + 6), c = cross(i + 6, i);
    if (Math.abs(a + b + c) > 1e-8 && (Math.min(a, b, c) >= -1e-8 || Math.max(a, b, c) <= 1e-8)) return true;
  }
  return false;
}

describe('Yoylar orasidagi parkovka', () => {
  it('bir joy sigʻmasa qoʻshni yashil tasma yoki trotuar qoladi', () => {
    const green = layers(street('a', [[0, 0], [5.9, 0]], 'turar-20'));
    expect(green.parkovka).toHaveLength(0);
    expect(covers(green.yashil, 3, 5)).toBe(true);
    const walk = layers(along(5.9));
    expect(walk.parkovka).toHaveLength(0);
    expect(covers(walk.trotuar, 3, -3)).toBe(true);
    expect(layers(along(50, 1.5)).parkovka).toHaveLength(0);
    for (const width of [2, 2.3, 2.5]) expect(layers(along(6, width)).parkovka.length).toBeGreaterThan(0);
  });

  it('toʻgʻri qismlar qoʻshiladi, burilish ikki tomonida bitta joy chizilmaydi', () => {
    const run = (end: XY) => layers(street('a', [[0, 0], [4, 0], end], 'turar-20')).parkovka;
    expect(run([8, 0]).length).toBeGreaterThan(0);
    expect(run([4, 4])).toHaveLength(0);
  });

  it('koʻchaning toʻla uzunligi emas, ikki chorrahadan qolgan qism hisoblanadi', () => {
    const run = (l: number) => layers(street('a', [[0, 0], [l, 0]], 'turar-20'), side(0), side(l));
    expect(run(25).parkovka).toHaveLength(0);
    expect(covers(run(45).parkovka, 20, 5)).toBe(true);
  });
});

const transit = (id: string, axis: XY[], mode: 'avtobus' | 'tramvay' = 'avtobus') => street(id, axis, [
  { k: 'trotuar', w: 2 }, { k: 'qatnov', w: 6 }, { k: 'ajratuvchi', w: 2 }, { k: mode, w: 6 },
  { k: 'ajratuvchi', w: 2 }, { k: 'qatnov', w: 6 }, { k: 'trotuar', w: 2 },
]);
const left = transit('a', [[-100, 0], [0, 0]]);
describe('Tugundagi jamoat transporti va ajratuvchilar', () => {
  it('mos BRT tasmasi kesishmadan uzluksiz oʻtadi, teskari oʻq ham ishlaydi', () => {
    for (const road of [[transit('through', [[-90, 0], [90, 0]])], [left, transit('right', [[90, 0], [0, 0]])]]) {
      const a = layers(...road, side(0));
      for (let x = -20; x <= 20; x++) expect(covers(a.avtobus, x, 0.1)).toBe(true);
      expect(covers(a.avtobus, 0, 4)).toBe(false);
    }
  });
  it('ikki chetdagi avtobus yoʻlaklari oʻz tomonidan ulanadi, markazga sakramaydi', () => {
    const a = layers(street('a', [[-90, 0], [0, 0]], 's-r4bus'), street('b', [[90, 0], [0, 0]], 's-r4bus'), side(0));
    for (const sign of [-1, 1]) expect(covers(a.avtobus, 0.1, sign * 5)).toBe(true);
    expect(covers(a.avtobus, 0.1, 0.1)).toBe(false);
    const b = layers(left, street('b', [[90, 0], [0, 0]], 's-r4bus'), side(0));
    expect(covers(b.avtobus, 0.1, 0.1)).toBe(false);
    expect(covers(b.avtobus, 0.1, 5)).toBe(false);
  });
  it('yengil burilishda davom etadi, keskin burilishni toʻgʻri yoʻnalish deb olmaydi', () => {
    const angle = (y: number) => layers(left, transit('b', [[0, 0], [100, y]]), side(0));
    expect(covers(angle(20).avtobus, 0.1, 0.1)).toBe(true);
    expect(covers(angle(80).avtobus, 0.1, 0.1)).toBe(false);
  });
  it('T tugunda, mos boʻlmagan tramvayda va kesishuvchi yoʻnalishlarda asfalt ochiq', () => {
    for (const a of [
      layers(left, side(0)),
      layers(left, transit('b', [[0, 0], [100, 0]], 'tramvay'), side(0)),
      layers(transit('a', [[-100, 0], [100, 0]]), transit('b', [[0, -100], [0, 100]])),
    ]) {
      expect(covers(a.avtobus, 0.1, 0.1)).toBe(false);
      expect(covers(a.tramvay, 0.1, 0.1)).toBe(false);
      expect(covers(a.qatnov, 0.1, 0.1)).toBe(true);
      expect(covers(a.avtobus, -30, 0.1)).toBe(true);
    }
  });
  it('mavjud yoʻlga chiqishda BRT toʻxtaydi, yumaloq ajratuvchi yonida oq joy qolmaydi', () => {
    const a = projectStreetsGeo([left], () => 0, [{ pts: [[0, -100], [0, 100]], cls: 'residential', w: 7 }]).layers;
    expect(covers(a.avtobus, -3.9, 0.1)).toBe(false);
    expect(covers(a.avtobus, -20, 0.1)).toBe(true);
    for (const sign of [-1, 1]) for (let x = -8; x <= -3.6; x += 0.1) for (let y = 3.05; y < 5; y += 0.15) {
      expect(covers(a.qatnov, x, sign * y) || covers(a.yashil, x, sign * y)).toBe(true);
    }
  });
});
