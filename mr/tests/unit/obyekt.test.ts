import { describe, it, expect } from 'vitest';
import { obHash, zanjirYoz, zanjirList, zanjirOxirgi, zanjirXulosa, eskirgan, zanjirKey, ZANJIR_MAX, OB_TURLAR } from '../../src/core/obyekt';
import { seedSite } from '../../src/core/projctx';

const mem = () => { const m = new Map<string, string>(); return { m, st: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } } }; };

// «Zanjir» 1-bosqich (06.12): obyekt almashinuvi reyestri — ekranda yoʻq, faqat yozuv
describe('obyekt reyestri (zanjir)', () => {
  it('iz barqaror va maʼlumotga bogʻliq', () => {
    expect(obHash({ a: 1, b: [1, 2] })).toBe(obHash({ a: 1, b: [1, 2] }));
    expect(obHash({ a: 1 })).not.toBe(obHash({ a: 2 }));
    expect(obHash(undefined)).toBe(obHash(''));
    expect(obHash('matn')).toMatch(/^[0-9a-z]+$/);
  });
  it('kalit loyihaga ajratiladi; loyihasiz — umumiy', () => {
    expect(zanjirKey('p_1234')).toBe('zanjir@p_1234');
    expect(zanjirKey(null)).toBe('zanjir');
  });
  it('yozuv: sana, versiya; bir xil obyektning yangisi eskisini almashtiradi', () => {
    const { st } = mem(), t0 = new Date('2026-12-06T10:00:00Z');
    const a = zanjirYoz('p_1', { tur: 'kocha_profil', dan: 'mr', ga: 'ks', nom: 'Koʻcha 1', obj: 's1', payload: { w: 20 } }, st, t0)!;
    expect(a.sana).toBe('2026-12-06T10:00:00.000Z'); expect(a.versiya).toBe(obHash({ w: 20 }));
    zanjirYoz('p_1', { tur: 'kocha_profil', dan: 'mr', ga: 'ks', nom: 'Koʻcha 2', obj: 's2', payload: { w: 24 } }, st, t0);
    zanjirYoz('p_1', { tur: 'kocha_profil', dan: 'mr', ga: 'ks', nom: 'Koʻcha 1', obj: 's1', payload: { w: 22 } }, st, new Date('2026-12-06T11:00:00Z'));
    const L = zanjirList('p_1', st);
    expect(L).toHaveLength(2);
    expect(L[0].obj).toBe('s1'); expect(L[0].versiya).toBe(obHash({ w: 22 }));   // eng yangisi birinchi
    expect(zanjirList('p_2', st)).toEqual([]);   // boshqa loyihaga aralashmaydi
  });
  it('oxirgi yozuv va eskirganlik', () => {
    const { st } = mem();
    zanjirYoz('p_1', { tur: 'kadr', dan: 'mr', ga: 'ren', nom: 'Rakurs A', obj: 'v1', payload: { updated: '2026-12-06T10:00:00Z' } }, st);
    const y = zanjirOxirgi('p_1', { tur: 'kadr', dan: 'mr', ga: 'ren' }, st)!;
    expect(y.nom).toBe('Rakurs A');
    expect(eskirgan(y, { updated: '2026-12-06T10:00:00Z' })).toBe(false);
    expect(eskirgan(y, { updated: '2026-12-06T12:00:00Z' })).toBe(true);   // hujjat oʻzgardi — kadr eskirgan
    expect(zanjirOxirgi('p_1', { tur: 'kadr', dan: 'mr', ga: 'chz' }, st)).toBeNull();
  });
  it('xulosa: har (tur, dan, ga) uchun bitta oxirgi yozuv', () => {
    const { st } = mem();
    zanjirYoz('p_1', { tur: 'varaq', dan: 'mr', ga: 'chz', nom: 'Vaziyat', obj: 'a' }, st);
    zanjirYoz('p_1', { tur: 'varaq', dan: 'mr', ga: 'chz', nom: 'Cheklovlar', obj: 'b' }, st);
    zanjirYoz('p_1', { tur: 'uchastka', dan: 'mr', ga: 'joy', nom: 'Uchastka' }, st);
    const X = zanjirXulosa('p_1', st);
    expect(X).toHaveLength(2); expect(X.map(x => x.tur)).toEqual(['uchastka', 'varaq']); expect(X[1].nom).toBe('Cheklovlar');
  });
  it('chegara: eng koʻpi ZANJIR_MAX, eng yangilari qoladi', () => {
    const { st } = mem();
    for (let i = 0; i < ZANJIR_MAX + 20; i++) zanjirYoz('p_1', { tur: 'varaq', dan: 'mr', ga: 'chz', nom: `v${i}`, obj: `o${i}` }, st, new Date(1_700_000_000_000 + i * 1000));
    const L = zanjirList('p_1', st);
    expect(L).toHaveLength(ZANJIR_MAX); expect(L[0].obj).toBe(`o${ZANJIR_MAX + 19}`);
  });
  it('buzilgan yoki yopiq xotira — boʻsh, xatosiz', () => {
    const { m, st } = mem(); m.set('zanjir@p_1', '{oops');
    expect(zanjirList('p_1', st)).toEqual([]);
    expect(zanjirYoz('p_1', { tur: 'varaq', dan: 'mr', ga: 'chz', nom: 'x' }, null)).toBeNull();
    expect(zanjirYoz('p_1', { tur: 'varaq', dan: 'mr', ga: 'chz', nom: 'x' }, { getItem: () => null, setItem: () => { throw new Error('full'); } })).toBeNull();
  });
  it('turlar roʻyxati tahlil hujjatidagi 8 + model_3d', () => {
    expect(OB_TURLAR).toContain('uchastka'); expect(OB_TURLAR).toContain('render_natija'); expect(OB_TURLAR).toHaveLength(9);
  });
  it('Joyshunos uchastkasi (seedSite) reyestrga tushadi — faqat haqiqatan yozilganda', () => {
    const { st } = mem();
    const ring: [number, number][] = [[69.2, 41.3], [69.21, 41.3], [69.21, 41.31]];
    expect(seedSite('p_1234', ring, st)).toBe(true);
    const y = zanjirOxirgi('p_1234', { tur: 'uchastka', dan: 'mr', ga: 'joy' }, st)!;
    expect(y).not.toBeNull(); expect(eskirgan(y, ring)).toBe(false);
    expect(seedSite('p_1234', [[1, 1], [2, 2], [3, 3]], st)).toBe(false);   // ustiga yozilmadi — reyestr ham oʻzgarmaydi
    expect(zanjirList('p_1234', st)).toHaveLength(1);
  });
});
