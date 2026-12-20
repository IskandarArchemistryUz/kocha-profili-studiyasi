import { describe, it, expect } from 'vitest';
import { newMrProject } from '../../src/core/doc';
import { projNorm } from '../../src/core/projnorm';
import { HUDUDLAR, hududOf } from '../../src/core/hudud';

describe('davlat tanlovi (20.12.2026)', () => {
  it('har davlat markazi oʻz davlatida va oʻz toʻplamida', () => {
    for (const x of HUDUDLAR) if (x.at) { expect(hududOf(x.at)).toBe(x.k); expect(projNorm({ ...newMrProject(), origin: x.at })).toBe(x.k); }
  });
  it('yangi loyiha — Oʻzbekiston; uchinchi davlat — «Boshqa», xalqaro andoza', () => {
    expect(hududOf(newMrProject().origin)).toBe('UZ');
    expect(hududOf([2.35, 48.85])).toBe('boshqa'); expect(projNorm({ ...newMrProject(), origin: [2.35, 48.85] })).toBe('intl');
  });
});
