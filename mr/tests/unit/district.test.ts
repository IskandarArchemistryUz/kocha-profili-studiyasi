import { describe, it, expect } from 'vitest';
import { matchDistrict, nameSkel } from '../../src/core/district';

describe('joydan stat.uz tumani (04.12, sinov 34)', () => {
  it('yozuvi har xil nomlar', () => {
    expect(nameSkel('Yukarichirchik')).toBe(nameSkel('Yuqorichirchiq tumani'));
    expect(nameSkel('Khavas')).toBe(nameSkel('Xovos tumani'));
  });
  it('Toshkent viloyati, Yuqorichirchiq — 1727…, Toshkent shahri emas', () => {
    const c = matchDistrict('Tashkent Region', 'Yukarichirchik');
    expect(c).toMatch(/^1727\d+/);
    expect(matchDistrict('Tashkent', 'Yunusabad')).toMatch(/^1726\d+/);
    expect(matchDistrict('Tashkent Region', 'Nomaʼlum')).toBe('1727');
    expect(matchDistrict(null, 'x')).toBeNull();
  });
});
