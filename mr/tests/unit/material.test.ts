import { describe, it, expect } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
import { MATS, isMat } from '../../src/core/roof';
import { MAT_LOOK, shyWord } from '../../src/ui/facadeui';
import { PG } from '../../src/ui/pictos';

/** 07.12 (egasi): fasad materiallari roʻyxati — Toshkent amaliyoti, toʻgʻri nomlar (`claude/topshiriq-material-tom-07-12.md`, 2-boʻlim) */
describe('fasad materiallari', () => {
  it('roʻyxat va tartib: keng tarqalganidan; ganch yoʻq (ichki pardoz)', () => {
    expect(MATS.map(m => m.id)).toEqual(['suvoq', 'gisht', 'keramogranit', 'tosh', 'kompozit', 'fibrotsement', 'metall', 'shisha', 'beton', 'yogoch', 'terrakota', 'koshin']);
    expect(isMat('ganch')).toBe(false);
    expect(isMat('alyukobond')).toBe(false);
  });
  it('«alyukobond» — savdo belgisi: nom «Kompozit panel», izohda umumiy nomi', () => {
    const k = MATS.find(m => m.id === 'kompozit')!;
    expect(k.name).toBe('Kompozit panel');
    expect(k.hint).toContain('Alyuminiy kompozit panel');
  });
  it('har material: rang, namuna, piktogramma, izoh va 9 tilda tarjima', () => {
    const S = JSON.parse(readFileSync(new URL('../../src/i18n/strings.json', import.meta.url), 'utf8')).strings;
    const langs = ['es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'].map(l => JSON.parse(readFileSync(new URL(`../../src/i18n/lang/${l}.json`, import.meta.url), 'utf8')));
    for (const m of MATS) {
      expect(MAT_LOOK[m.id], m.id).toBeTruthy();
      expect(PG.mat[m.id], m.id).toBeTruthy();
      expect(m.hint.length, m.id).toBeGreaterThan(5);
      for (const t of [m.name, m.hint]) {
        expect(S[t]?.[1], `en: ${t}`).toBeTruthy();
        for (const L of langs) expect(L[t], t).toBeTruthy();
      }
    }
  });
  it('plitka yozuvi boʻgʻin chegarasida boʻlinadi', () => {
    expect(shyWord('Keramogranit')).toBe('Keramo\u00adgranit');
    expect(shyWord('Fibrotsement')).toBe('Fibro\u00adtsement');
    expect(shyWord('Kompozit panel')).toBe('Kompozit panel');
    expect(shyWord('Керамогранит')).toBe('Керамо\u00adгранит');
  });
});
