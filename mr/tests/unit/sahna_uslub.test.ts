import { describe, it, expect } from 'vitest';
import type { XY } from '../../src/core/geo';
import { FOG, fogAt, fogField, fogSample, insideRings, distToRings } from '../../src/scene/fog';
import { STYLES2, STYLE2, migrateStyle, luminance } from '../../src/scene/styles2';
import { STYLES } from '../../src/scene/styles';

/** 07.12 — sahna uslublari va niqobli tuman: asos (topshiriq claude/topshiriq-renderer-uslublar-07-12.md, R0) */

describe('niqobli tuman — fogAt', () => {
  it('egasi qoidasi: 40 m gacha 0, 400 m da 0,55, 800 m va undan uzoqda 0,96; ichkarida 0', () => {
    expect(fogAt(-5)).toBe(0);
    expect(fogAt(0)).toBe(0);
    expect(fogAt(FOG.clear)).toBe(0);
    expect(fogAt(400)).toBeCloseTo(0.55, 6);
    expect(fogAt(800)).toBeCloseTo(0.96, 6);
    expect(fogAt(2000)).toBeCloseTo(0.96, 6);
    expect(fogAt(NaN)).toBe(0);
  });
  it('monoton o‘sadi va uslub kuchiga ko‘paytiriladi (0…1)', () => {
    let prev = 0;
    for (let d = 0; d <= 1200; d += 10) { const f = fogAt(d); expect(f).toBeGreaterThanOrEqual(prev - 1e-12); prev = f; }
    expect(fogAt(800, 0.85)).toBeCloseTo(0.96 * 0.85, 6);
    expect(fogAt(800, 2)).toBe(1);
  });
});

describe('niqobli tuman — maydon', () => {
  // 200 × 120 m uchastka, ichida 40 × 40 m teshik (juft-toq qoida)
  const site: XY[][] = [[[0, 0], [200, 0], [200, 120], [0, 120]], [[80, 40], [120, 40], [120, 80], [80, 80]]];
  it('ichkarida 0, teshikda — tashqi (lekin chegaraga yaqin → 0)', () => {
    expect(insideRings([10, 10], site)).toBe(true);
    expect(insideRings([100, 60], site)).toBe(false);
    expect(distToRings([100, 60], site)).toBeCloseTo(20, 6);
    expect(distToRings([-400, 60], site)).toBeCloseTo(400, 6);
  });
  it('maydon: uchastka ichida 0, 400 m da ≈ 0,55, uzoqda ≈ 0,96', () => {
    const F = fogField(site, 256)!;
    expect(F.n).toBe(256);
    expect(fogSample(F, [50, 60])).toBe(0);
    expect(fogSample(F, [-400, 60])).toBeCloseTo(0.55, 1);
    expect(fogSample(F, [-780, 60])).toBeGreaterThan(0.9);
    expect(fogSample(F, [-5000, 60])).toBeCloseTo(FOG.farF, 6);
  });
  it('bo‘sh uchastka — maydon yo‘q', () => {
    expect(fogField(null)).toBeNull();
    expect(fogField([[[0, 0], [1, 1]]])).toBeNull();
  });
});

describe('yangi uslublar jadvali', () => {
  it('egasi qarori: 6 asosiy + Shtrix + Studiya, Sinka yo‘q', () => {
    expect(STYLES2.map(s => s.id)).toEqual(['yengil', 'zona', 'aksent', 'fasad', 'maket', 'karton', 'shtrix', 'studiya']);
    expect(STYLES2.some(s => /sinka/i.test(s.id + s.name))).toBe(false);
    expect(STYLE2.studiya.dark).toBe(true);
  });
  it('har rang — #rrggbb; tuman kuchi 0…1; silet: loyiha ≥ atrof', () => {
    const hex = /^#[0-9a-f]{6}$/;
    for (const s of STYLES2) {
      for (const c of [s.bg, s.tree, s.sel, ...Object.values(s.ctx), ...Object.values(s.proj)]) expect(c, `${s.id} ${c}`).toMatch(hex);
      expect(s.fog).toBeGreaterThan(0); expect(s.fog).toBeLessThanOrEqual(1);
      expect(s.silet.proj).toBeGreaterThanOrEqual(s.silet.ctx);
    }
  });
  it('loyiha doim atrofdan ajralib turadi: loyiha chizig‘i fondan atrof chizig‘idan ko‘ra uzoqroq (Shtrix va Maket ham)', () => {
    for (const s of STYLES2) {
      const bg = luminance(s.bg), dp = Math.abs(luminance(s.proj.line) - bg), dc = Math.abs(luminance(s.ctx.line) - bg);
      if (s.id === 'maket') continue;   // Maket — hammasi oq, ajralish soya va silet bilan (silet loyihada qalinroq)
      expect(dp, s.id).toBeGreaterThan(dc);
    }
    expect(STYLE2.maket.silet.proj).toBeGreaterThan(STYLE2.maket.silet.ctx);
  });
  it('Studiya: atrof fondan och, loyiha atrofdan och (to‘q fonda loyiha ochroq)', () => {
    const s = STYLE2.studiya;
    expect(luminance(s.ctx.top)).toBeGreaterThan(luminance(s.bg));
    expect(luminance(s.proj.top)).toBeGreaterThan(luminance(s.ctx.top));
  });
  it('Aksent: tanlov och ko‘k — to‘q indigo emas (egasi: «to‘qarib ketgan»)', () => {
    expect(luminance(STYLE2.aksent.accent!.top)).toBeGreaterThan(0.6);
  });
});

describe('ko‘chirish — eski sahna uslubi', () => {
  it('Qog‘oz va Chizma → Yengil, Gips → Maket, Funksional va Shahar ranglari → Zona, noma’lum → Yengil', () => {
    expect(migrateStyle('albom')).toBe('yengil');
    expect(migrateStyle('minimal')).toBe('yengil');
    expect(migrateStyle('arctic')).toBe('maket');
    expect(migrateStyle('funksiya')).toBe('zona');
    expect(migrateStyle('rangli')).toBe('zona');
    expect(migrateStyle('karton')).toBe('karton');
    expect(migrateStyle(null)).toBe('yengil');
    expect(migrateStyle('sinka')).toBe('yengil');
  });
  it('eski jadval o‘zgarmagan — varaq uslublari shunga tayanadi', () => {
    expect(STYLES.map(s => s.id)).toEqual(['albom', 'rangli', 'arctic', 'funksiya', 'minimal']);
  });
});
