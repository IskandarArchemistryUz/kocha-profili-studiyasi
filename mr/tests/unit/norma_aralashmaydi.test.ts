/**
 * 19.12.2026 (egasi: «ertaga generatsiya qilayotganimda seksiyalarni, sahnani buzib tashlamaydimi? ikkita norma aralashib»).
 * Qabul testi: Ukraina toʻplami qoʻshilgani Oʻzbekiston loyihasini oʻzgartirmaydi, toʻplamlar bir-biriga oʻtmaydi.
 */
import { describe, it, expect } from 'vitest';
import { generate, DEFAULT_GEN, type GenParams } from '../../src/core/generator';
import { abroadRules, type Result } from '../../src/norms/rules';
import { facingMaxH, geomSet, levelOf, type NormSet } from '../../src/norms/sets';
import { boundaryNeed } from '../../src/core/setback';
import { placeOf } from '../../src/core/place';
import type { XY } from '../../src/core/geo';

const SHAPES: XY[][] = [
  [[0, 0], [120, 0], [120, 90], [0, 90]],
  [[0, 0], [160, 0], [0, 112]],
  [[0, 0], [180, 0], [180, 60], [90, 60], [90, 140], [0, 140]],
];
const gen = (ring: XY[], norms?: NormSet) => JSON.stringify(generate(ring, { ...DEFAULT_GEN, ...(norms ? { norms } : {}) } as GenParams));

describe('normalar aralashmaydi', () => {
  it('Oʻzbekiston generatsiyasi: orada Ukraina loyihasi generatsiya qilinsa ham natija aynan oʻsha', () => {
    for (const s of SHAPES) {
      const before = gen(s, 'UZ');
      gen(s, geomSet('UA')); gen(s, 'UA');
      expect(gen(s, 'UZ')).toBe(before);
      expect(gen(s)).toBe(before);   // eski loyihalar: toʻplam yozilmagan — UZ
    }
  }, 120000);
  it('Ukraina toʻplami geometriyada ShNQ ga emas, xalqaro andozaga tayanadi', () => {
    for (const s of SHAPES) expect(gen(s, 'UA')).toBe(gen(s, 'intl'));
    for (const d of [12, 18, 24, 30]) expect(facingMaxH('UA', d, true, 2)).toBe(facingMaxH('intl', d, true, 2));
    expect(boundaryNeed('qoshni', 30, true, 0, 'UA')).toBe(boundaryNeed('qoshni', 30, true, 0, 'intl'));
  }, 120000);
  it('qoidalar: UZ roʻyxatida ua-* yoʻq, UA roʻyxatida Oʻzbekiston hujjati yoʻq', () => {
    const r = (id: string, doc: string) => ({ id, title: id, status: 'pass', source: { doc, clause: '1', edition: '', verified: true } }) as unknown as Result;
    const uz = [r('far', 'ShNQ 2.07.01-23'), r('insol', 'SanQvaN 0102-25')];
    expect(abroadRules(uz, 'UZ')).toBe(uz);
    expect(abroadRules([...uz, r('ua-green-82', 'ДБН Б.2.2-12:2019')], 'UA').map(x => x.id)).toEqual(['ua-green-82']);
    expect(levelOf('ua-green-82', 'UZ')).toBeNull();
  });
  it('joy: Toshkent — UZ, Kyiv — UA', () => {
    expect(placeOf(69.2797, 41.3111).norms).toBe('UZ');
    expect(placeOf(30.5234, 50.4501).norms).toBe('UA');
  });
});
