import { describe, it, expect } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
import { MATS, isMat, wallColor, keepCol } from '../../src/core/roof';
import { blankProject, migrate } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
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
  it('07.12 M2: rang — alohida parametr; boʻyaladigan — erkin, tabiiy — oʻz palitrasi', () => {
    for (const m of MATS) { if (m.paint === 'palitra') expect(m.pal.includes(m.color), m.id).toBe(true); expect(m.pal.length, m.id).toBeGreaterThanOrEqual(5); }
    expect(MATS.filter(m => m.paint === 'erkin').map(m => m.id)).toEqual(['suvoq', 'kompozit', 'fibrotsement', 'metall', 'koshin']);
    expect(wallColor({ mat: 'gisht' })).toBe(0xc07a5e);
    expect(wallColor({ mat: 'suvoq', col: '#3366AA' })).toBe(0x3366aa);
    expect(wallColor({})).toBe(MATS[0].color);
    expect(keepCol('#3366aa', 'kompozit')).toBe('#3366aa');       // boʻyaladigan — saqlanadi
    expect(keepCol('#3366aa', 'gisht')).toBeUndefined();           // gʻisht palitrasida yoʻq — material rangiga qaytadi
    expect(keepCol('#a85f45', 'gisht')).toBe('#a85f45');           // gʻisht palitrasidan
  });
  it('M2: buyruq va fayl — rang saqlanadi, notoʻgʻrisi tashlanadi', () => {
    const b0 = { id: 'b1', footprint: [[69.2, 41.3], [69.2001, 41.3], [69.2001, 41.3001]] as [number, number][], floors: 9, nonRes: 0, use: 'turar' as const };
    let d = { ...blankProject(), buildings: [b0] } as any;
    d = apply(d, { type: 'styleBuildings', ids: ['b1'], mat: 'suvoq' });
    d = apply(d, { type: 'styleBuildings', ids: ['b1'], col: '#D9B98F' });
    expect(d.buildings[0]).toMatchObject({ mat: 'suvoq', col: '#d9b98f' });
    d = apply(d, { type: 'styleBuildings', ids: ['b1'], mat: 'kompozit' });
    expect(d.buildings[0].col).toBe('#d9b98f');                    // boʻyaladigan materialga oʻtdi — rang qoldi
    d = apply(d, { type: 'styleBuildings', ids: ['b1'], mat: 'gisht' });
    expect(d.buildings[0].col).toBeUndefined();                    // tabiiy material — oʻz rangi
    d = apply(d, { type: 'styleBuildings', ids: ['b1'], col: '#a85f45' });
    d = apply(d, { type: 'styleBuildings', ids: ['b1'], col: null });
    expect(d.buildings[0].col).toBeUndefined();
    const m = migrate({ ...d, buildings: [{ ...b0, mat: 'suvoq', col: '#ABCDEF' }, { ...b0, id: 'b2', col: 'qizil' }] });
    expect(m.buildings[0].col).toBe('#abcdef');
    expect(m.buildings[1].col).toBeUndefined();
  });
});
