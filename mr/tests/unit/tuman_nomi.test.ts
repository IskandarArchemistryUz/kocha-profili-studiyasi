import { describe, it, expect } from 'vitest';
import { dName } from '../../src/chizmadon/location';

// 05.12 (sinov 2, 48): albom va loyiha nomida tuman oʻzbekcha (stat.uz nomlari)
describe('dName — tuman nomi oʻzbekcha', () => {
  it('Yukarichirchik → Yuqorichirchiq tumani', () => expect(dName('Yukarichirchik')).toBe('Yuqorichirchiq tumani'));
  it('shahar', () => expect(dName('Samarkand city')).toBe('Samarqand shahri'));
  it('Toshkent tumanlari', () => { expect(dName('Chilanzar')).toBe('Chilonzor tumani'); expect(dName('Sergeli')).toBe('Sirgʻali tumani'); });
  it('qoʻlda qoʻshilganlar', () => { expect(dName('Kokand city')).toBe('Qoʻqon shahri'); expect(dName('Kungrad')).toBe('Qoʻngʻirot tumani'); });
  it('nomaʼlum nom — avvalgi qoida', () => expect(dName('Nowhere')).toBe('Nowhere tumani'));
});
