import { describe, it, expect } from 'vitest';
// @ts-ignore — node turlari
import { readFileSync, readdirSync } from 'node:fs';
import { kolbaIchi, qalinlik, sath } from '../../src/ui/kolba-shakl';
import { ulushi } from '../../src/render/kutish';
// @ts-ignore — skript
import { iz } from '../../scripts/kolba-yig.mjs';

/* 22.12.2026: yuklanish belgisi bitta — «Kolba» (egasi toʻrt yechimdan tanladi). Shakl, foiz hisobi va hamma joyda shu belgi turishi. */
describe('«Kolba» — yuklanish belgisi', () => {
  it('suyuqlik sathi ulushga mos koʻtariladi: 0 — yerda, 1 — boʻyin ostida', () => {
    expect(sath(0)).toBe(98.8); expect(sath(1)).toBe(51); expect(sath(-1)).toBe(98.8); expect(sath(2)).toBe(51);
    for (let p = 0, y = 99; p <= 1.001; p += .05) { const z = sath(p); expect(z).toBeLessThan(y); y = z; }
    // konusning tagi keng: yarim suyuqlik balandlikning yarmidan pastda turadi
    expect(98.8 - sath(.5)).toBeLessThan((98.8 - 51) / 2);
  });
  it('har oʻlchamda chiziq 1 px dan ingichka emas, sonlar toʻgʻri; kichik belgida mayda qismlar yoʻq', () => {
    for (const px of [16, 18, 20, 28, 44, 56, 78, 96]) {
      const g = qalinlik(px), k = px / 100; expect(g.s * k).toBeGreaterThan(.8); expect(g.i * k).toBeGreaterThan(1);
      const r = kolbaIchi(px, 't'); expect(r.ich + r.style).not.toMatch(/NaN|undefined|Infinity/); expect(r.mayda).toBe(px < 40);
      expect(r.ich.includes('kb-w2')).toBe(!r.mayda); for (const q of ['kb-u1', 'kb-u2', 'kb-lab', 'kb-l', 'kb-tom', 'kb-tag']) expect(r.ich).toContain(q);
    }
  });
  it('taxminiy foiz: odatdagi vaqtda 90 %, tugamaguncha 100 % demaydi, hech qachon orqaga qaytmaydi', () => {
    expect(ulushi(0, 40)).toBe(0); expect(ulushi(20_000, 40)).toBeCloseTo(.45); expect(ulushi(40_000, 40)).toBeCloseTo(.9);
    let v = -1; for (let t = 0; t < 400_000; t += 1000) { const p = ulushi(t, 40); expect(p).toBeGreaterThanOrEqual(v); expect(p).toBeLessThanOrEqual(.99); v = p; }
    // toʻplam: toʻrt rasmdan ikkitasi tayyor, uchinchisi yarmida
    expect(ulushi(20_000, 40, 4, 2)).toBeCloseTo((2 + .45) / 4); expect(ulushi(0, 40, 4, 3)).toBeGreaterThanOrEqual(ulushi(39_000, 40, 4, 2)); expect(ulushi(0, 40, 4, 4)).toBe(.99);
  });
  it('public/kolba.js shu manbadan yigʻilgan (node scripts/kolba-yig.mjs)', () => {
    expect(readFileSync('public/kolba.js', 'utf8')).toContain(iz());
  });
  it('boshqa aylanuvchi halqa yoʻq: hamma kutish belgisi — kolba', () => {
    const css: string[] = []; const yur = (d: string): void => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) yur(p); else if (/\.css$/.test(e.name)) css.push(p); } };
    yur('src'); expect(css.length).toBeGreaterThan(20);
    for (const f of css) expect(readFileSync(f, 'utf8'), f).not.toMatch(/border-(top|right)-color:[^;}]+;[^}]*animation:|animation:[^;}]*\bspin\b/);
  });
});
