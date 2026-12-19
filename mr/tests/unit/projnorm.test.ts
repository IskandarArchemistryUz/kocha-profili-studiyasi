/** 19.12.2026 (egasi): Ukrainadagi eski loyiha oʻzi DBN ga oʻtib ketmaydi; yangi loyiha — joy boʻyicha DBN */
import { describe, it, expect } from 'vitest';
import { blankProject, migrate, type Project } from '../../src/core/doc';
import { projNorm, uaOffer } from '../../src/core/projnorm';

const KYIV: [number, number] = [30.5234, 50.4501], TOSH: [number, number] = [69.2797, 41.3111], LISBOA: [number, number] = [-9.14, 38.72];
const at = (o: [number, number], s: Partial<Project['settings']> = {}): Project => { const d = blankProject(); return { ...d, origin: o, settings: { ...d.settings, ...s } }; };
/** saqlangan fayl: belgi yoʻq */
const old = (o: [number, number], s: Partial<Project['settings']> = {}): Project => { const d = at(o, s); delete d.settings.normV; return migrate(JSON.parse(JSON.stringify(d))); };

describe('loyiha toʻplami (projNorm)', () => {
  it('yangi loyiha: Ukrainada UA, Oʻzbekistonda UZ, boshqa joyda intl', () => {
    expect([KYIV, TOSH, LISBOA].map(o => projNorm(at(o)))).toEqual(['UA', 'UZ', 'intl']);
    expect(uaOffer(at(KYIV))).toBe(false);
  });
  it('eski Ukraina loyihasi ochilganda oʻzgarmaydi: intl + taklif', () => {
    const d = old(KYIV);
    expect(d.settings.normV).toBeUndefined();   // migrate belgini oʻzi qoʻymaydi
    expect(projNorm(d)).toBe('intl'); expect(uaOffer(d)).toBe(true);
  });
  it('eski loyihada taklif bosilsa yoki toʻplam tanlansa — tanlov hurmat qilinadi', () => {
    expect(projNorm({ ...old(KYIV), settings: { ...old(KYIV).settings, normV: 1 } })).toBe('UA');
    for (const s of ['UZ', 'intl', 'UA'] as const) { expect(projNorm(old(KYIV, { normSet: s }))).toBe(s); expect(uaOffer(old(KYIV, { normSet: s }))).toBe(false); }
  });
  it('eski Oʻzbekiston va boshqa xorij loyihalari — avvalgidek', () => {
    expect([TOSH, LISBOA].map(o => projNorm(old(o)))).toEqual(['UZ', 'intl']); expect(uaOffer(old(TOSH))).toBe(false);
  });
  it('yangi loyiha belgisi saqlash va ochishda yoʻqolmaydi', () => { expect(projNorm(migrate(JSON.parse(JSON.stringify(at(KYIV)))))).toBe('UA'); });
});
