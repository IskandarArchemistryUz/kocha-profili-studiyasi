import { describe, it, expect } from 'vitest';
import { newMrProject, DEFAULT_ORIGIN } from '../../src/core/doc';
import { projNorm, uaOffer } from '../../src/core/projnorm';
import { withHudud, isHudud } from '../../src/core/hudud';

describe('yangi loyiha hududi (20.12.2026)', () => {
  it('Oʻzbekiston — avvalgidek Toshkent, ShNQ', () => {
    const p = withHudud(newMrProject(), 'UZ');
    expect(p.origin).toEqual(DEFAULT_ORIGIN); expect(projNorm(p)).toBe('UZ');
  });
  it('Ukraina — Kiyev, DBN; toʻplam qotirilmaydi: joy oʻzgarsa meʼyor ergashadi', () => {
    const p = withHudud(newMrProject(), 'UA');
    expect(projNorm(p)).toBe('UA'); expect(uaOffer(p)).toBe(false); expect(p.settings.normSet).toBeUndefined();
    expect(projNorm({ ...p, origin: [2.35, 48.85] })).toBe('intl');
    expect(projNorm({ ...p, origin: [...DEFAULT_ORIGIN] })).toBe('UZ');
  });
  it('notoʻgʻri saqlangan qiymat qabul qilinmaydi', () => { expect(isHudud('XX')).toBe(false); expect(isHudud(null)).toBe(false); });
});
