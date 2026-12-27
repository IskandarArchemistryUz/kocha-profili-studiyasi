import { describe, expect, it } from 'vitest';
import { clipWarnings, inspectClip } from '../../src/render/sayr/quality';

const w = 192, h = 108;
const gray = (n: number) => new Uint8Array(w * h).fill(n);
const series = (f: (i: number) => Uint8Array) => Array.from({ length: 25 }, (_, i) => f(i));
const sweep = series(i => gray(30 + i * 6));
const check = (frames: Uint8Array[], kind: 'hold' | 'flight' = 'flight') =>
  clipWarnings(frames, frames[0], frames[24], kind);

describe('AI sayr · tasvir nazorati', () => {
  it('ravon parvozga va mayda harakatga ogohlantirish bermaydi', () => {
    expect(check(sweep)).toEqual([]);
    const quiet = series(i => {
      const frame = gray(80);
      for (let y = 72; y < 82; y++) frame.fill(172, y * w + i, y * w + i + 3);
      return frame;
    });
    expect(check(quiet, 'hold')).toEqual([]);
  });
  it('ikki tayanch tasvirni alohida tekshiradi', () => {
    expect(clipWarnings(sweep, gray(255), sweep[24], 'flight')).toEqual(['start']);
    expect(clipWarnings(sweep, sweep[0], gray(0), 'flight')).toEqual(['end']);
  });
  it('keskin almashuvni va qotib qolgan tasvirni farqlaydi', () => {
    expect(check(series(i => gray(i < 12 ? 35 : 225)))).toContain('cut');
    expect(check(series(() => gray(70)), 'hold')).toEqual(['freeze']);
    expect(check(series(i => sweep[Math.min(i, 14)]))).toContain('freeze');
  });
  it('parvoz o‘rtasida tik qirralar ko‘payib, birdan yo‘qolsa tekshiruv so‘raydi', () => {
    const grid = series(i => {
      const frame = gray(65);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const side = i >= 10 && i <= 12 && x > w / 2;
        frame[y * w + x] = 50 + ((x + i) % 9 < 3 ? 80 : 0) + (!side && y % 8 < 2 ? 80 : 0);
      }
      return frame;
    });
    expect(check(grid)).toContain('geometry');
  });
  it('kamera joyida bo‘lganda bir joydagi harakat ko‘lami keskin ortishini sezadi', () => {
    const frames = series(i => {
      const frame = gray(100);
      const height = i >= 10 && i <= 13 ? 34 : i && i < 24 ? 10 : 0;
      for (let y = 70 - height; y < 70; y++) frame.fill(180, y * w + 88, y * w + 88 + Math.floor(height / 3));
      return frame;
    });
    expect(check(frames, 'hold')).toContain('scale');
  });
  it('bo‘sh fayl tekshiruvdan o‘tmaydi', async () => {
    const empty = new Blob();
    await expect(inspectClip(empty, empty, empty, 'flight')).resolves.toEqual({ duration: 0, warnings: ['decode'], frames: [] });
  });
});
