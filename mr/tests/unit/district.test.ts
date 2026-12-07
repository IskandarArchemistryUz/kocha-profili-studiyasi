import { describe, it, expect, beforeAll } from 'vitest';
import GEOJ from '../../public/chizmadon/uz-geo.json';
import { setGeo, resolve } from '../../src/chizmadon/location';
import { matchDistrict, nameSkel, noAutoDistrict } from '../../src/core/district';

beforeAll(() => { setGeo(JSON.parse(JSON.stringify(GEOJ))); });

describe('joydan stat.uz tumani (04.12, sinov 34)', () => {
  it('yozuvi har xil nomlar', () => {
    expect(nameSkel('Yukarichirchik')).toBe(nameSkel('Yuqorichirchiq tumani'));
    expect(nameSkel('Khavas')).toBe(nameSkel('Xovos tumani'));
  });
  it('Toshkent viloyati, Yuqorichirchiq — 1727…, Toshkent shahri emas', () => {
    const c = matchDistrict('Tashkent Region', 'Yukarichirchik');
    expect(c).toMatch(/^1727\d+/);
    expect(matchDistrict('Tashkent Region', 'Nomaʼlum')).toBe('1727');
    expect(matchDistrict(null, 'x')).toBeNull();
  });
  // 07.12 (etalon-mu, T1): shahar tumanlari chegaralari qoʻpol — joydan aniqlansa boshqa tuman narxi va aholi tarkibi olinardi
  it('Toshkent shahri: tuman joydan aniqlanmaydi — shahar darajasi (1726)', () => {
    expect(matchDistrict('Tashkent', 'Yunusabad')).toBe('1726');
    expect(noAutoDistrict('Tashkent')).toBe(true); expect(noAutoDistrict('Tashkent Region')).toBe(false); expect(noAutoDistrict(null)).toBe(false);
    // haqiqiy joylar: avval Sergeli 8 → Yakkasaroy (1726287), Chorsu → Yunusobod (1726266), Doʻrmon yoʻli → «Kibray»
    for (const [lat, lon] of [[41.2290, 69.2190], [41.3263, 69.2347], [41.3400, 69.3350], [41.2730, 69.2040]]) {
      const R = resolve(lat, lon); expect(R.reg?.n).toBe('Tashkent');
      expect(matchDistrict(R.reg!.n, R.dis?.n)).toBe('1726');
    }
  });
});
