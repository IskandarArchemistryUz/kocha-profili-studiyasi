import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { tileGrid, realFactor, tilePrompt, cutTiles, stitch, featherAlpha, TILE_OVERLAP, TILE_MAX } from '../src/render/realizm.js';

describe('realizm — boʻlaklar toʻri', () => {
  it('rasmni toʻliq qoplaydi, qoʻshnilar ≥ 64 px ustma-ust, boʻlak ≈ 2048 / f', () => {
    for (const [W, H, f] of [[2048, 1152, 3], [2048, 1152, 4], [2688, 1520, 3], [1024, 1024, 2], [600, 400, 4]]) {
      const g = tileGrid(W, H, f);
      expect(g.tiles.length).toBe(g.cols * g.rows);
      expect(g.tiles.length).toBeLessThanOrEqual(TILE_MAX);
      const cover = new Uint8Array(W * H);
      for (const t of g.tiles) {
        expect(t.x).toBeGreaterThanOrEqual(0); expect(t.y).toBeGreaterThanOrEqual(0);
        expect(t.x + t.w).toBeLessThanOrEqual(W); expect(t.y + t.h).toBeLessThanOrEqual(H);
        expect(Math.max(t.w, t.h)).toBeLessThanOrEqual(Math.max(Math.round(2048 / f) + 2, 192));
        for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) cover[y * W + x] = 1;
      }
      expect(cover.every((v) => v === 1)).toBe(true);
      const row0 = g.tiles.filter((t) => t.j === 0);
      for (let i = 1; i < row0.length; i++) expect(row0[i - 1].x + row0[i - 1].w - row0[i].x).toBeGreaterThanOrEqual(TILE_OVERLAP);
    }
    expect(tileGrid(2048, 1152, 3)).toMatchObject({ cols: 4, rows: 2 });
    expect(tileGrid(2048, 1152, 4)).toMatchObject({ cols: 5, rows: 3 });
  });

  it('koeffitsiyent: natija ≤ 8192 px va ≤ 40 MP', () => {
    expect(realFactor(3, 2048, 1152)).toBe(3);
    expect(realFactor(4, 2048, 1152)).toBe(4);
    expect(realFactor(4, 2688, 1520)).toBeLessThanOrEqual(3.04);
    const f = realFactor(4, 2688, 1520);
    expect(2688 * 1520 * f * f).toBeLessThanOrEqual(40e6);
    expect(realFactor(3, 4096, 4096)).toBe(1.54);
  });

  it('prompt: chegara saqlanadi, odam/daraxt/obyekt; loyiha chizmasi bandi faqat guide bilan', () => {
    const p = tilePrompt();
    expect(p).toMatch(/stitched back seamlessly/);
    expect(p).toMatch(/PEOPLE/); expect(p).toMatch(/VEGETATION/); expect(p).toMatch(/Do not add or remove objects/);
    expect(p).not.toMatch(/IMAGE 2/);
    expect(tilePrompt({ guide: true })).toMatch(/IMAGE 2 is the design drawing[\s\S]*pedestrian crossings/);
  });

  it('yumshoq chet: chap/yuqori ichki chetda 0 → 255, qolgani toʻliq', () => {
    const a = featherAlpha(10, 4, { left: 4 });
    expect([...a.subarray(0, 10)]).toEqual([32, 96, 159, 223, 255, 255, 255, 255, 255, 255]);
    expect(featherAlpha(3, 3, {}).every((v) => v === 255)).toBe(true);
  });
});

describe('realizm — kesish va tikish (sharp)', () => {
  it('boʻlaklar AI siz qaytsa (faqat kattalashtirilgan, rangi siljigan) — tikilgan natija asliga mos, chok koʻrinmaydi', async () => {
    const W = 900, H = 520, f = 3;
    // gradient + chiziqlar: chok boʻlsa farq katta chiqadi
    const raw = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3; raw[o] = (x * 255) / W; raw[o + 1] = (y * 255) / H; raw[o + 2] = (x + y) % 40 < 20 ? 200 : 60;
    }
    const src = await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
    const g = tileGrid(W, H, f, { out: 900 });
    expect(g.tiles.length).toBeGreaterThan(2);
    const tiles = await cutTiles(sharp, src, g);
    // «NB3»: boʻlak 2048 ga yaqin kattalashtiriladi, rang 8 % yorqinroq (rang moslash buni qaytarishi kerak)
    const res = await Promise.all(tiles.map(async (b, k) => sharp(b).resize(g.tiles[k].w * f, g.tiles[k].h * f).linear(1.08, 0).png().toBuffer()));
    const { buf, w, h } = await stitch(sharp, src, g, res, f);
    expect([w, h]).toEqual([W * f, H * f]);
    const m = await sharp(buf).metadata();
    expect([m.width, m.height, m.format]).toEqual([W * f, H * f, 'jpeg']);
    const ref = await sharp(src).resize(W * f, H * f, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer();
    const got = await sharp(buf).removeAlpha().raw().toBuffer();
    let sum = 0; for (let i = 0; i < ref.length; i += 13) sum += Math.abs(ref[i] - got[i]);
    expect(sum / (ref.length / 13)).toBeLessThan(6);
  });

  it('loyiha chizmasi boshqa oʻlchamda — boʻlaklar nisbat bilan kesiladi', async () => {
    const big = await sharp({ create: { width: 1200, height: 600, channels: 3, background: '#336699' } }).png().toBuffer();
    const g = tileGrid(2400, 1200, 3);
    const t = await cutTiles(sharp, big, g, { scaleX: 0.5, scaleY: 0.5, W: 1200, H: 600 });
    expect(t.length).toBe(g.tiles.length);
    const m = await sharp(t.at(-1)).metadata();
    expect(m.width).toBe(Math.min(Math.round(g.tiles.at(-1).w * 0.5), 1200 - Math.round(g.tiles.at(-1).x * 0.5)));
  });
});
