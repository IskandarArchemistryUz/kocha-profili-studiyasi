import { describe, expect, it } from 'vitest';
import { isNormSet, normMismatch, resolveNorm, suggestNorm, writeNorm } from '../../src/core/normctx';

class MemStore {
  readonly values = new Map<string, string>();
  writes = 0;
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.writes++; this.values.set(key, value); }
}

const project = 'p_1234';
const rec = (set: 'UZ' | 'intl' | 'UA', by: 'user' | 'auto' = 'user') => JSON.stringify({ v: 1, set, by, t: 123 });

describe('normctx', () => {
  it("to'plamni tekshiradi", () => {
    expect(isNormSet('UZ')).toBe(true); expect(isNormSet('intl')).toBe(true); expect(isNormSet('UA')).toBe(true);
    expect(isNormSet('INTL')).toBe(false); expect(isNormSet(null)).toBe(false);
  });

  it('loyiha yozuvi hamma keyingi manbalardan ustun', () => {
    const s = new MemStore(); s.values.set(`norm@${project}`, rec('UA')); s.values.set('kps_norm_pref', 'intl');
    expect(resolveNorm({ projectId: project, legacy: 'UZ', origin: [69.28, 41.31], store: s })).toEqual({ set: 'UA', source: 'project' });
  });

  it('eski hujjat bosh sahifa tanlovidan ustun', () => {
    const s = new MemStore(); s.values.set('kps_norm_pref', 'intl');
    expect(resolveNorm({ legacy: { settings: { normSet: 'UA' } }, origin: [69.28, 41.31], store: s })).toEqual({ set: 'UA', source: 'legacy' });
  });

  it('bosh sahifa tanlovi, joy va sukut navbat bilan olinadi', () => {
    const s = new MemStore(); s.values.set('kps_norm_pref', 'intl');
    expect(resolveNorm({ origin: [69.28, 41.31], store: s })).toEqual({ set: 'intl', source: 'pref' });
    expect(resolveNorm({ origin: [30.5234, 50.4501], store: new MemStore() })).toEqual({ set: 'UA', source: 'place' });
    expect(resolveNorm({ origin: undefined, store: new MemStore() })).toEqual({ set: 'UZ', source: 'default' });
  });

  it("buzilgan JSON e'tiborsiz, yalang'och satr esa eski loyiha tanlovi", () => {
    const s = new MemStore(); s.values.set(`norm@${project}`, '{x'); s.values.set('kps_norm_pref', 'UA');
    expect(resolveNorm({ projectId: project, store: s })).toEqual({ set: 'UA', source: 'pref' });
    s.values.set(`norm@${project}`, 'intl');
    expect(resolveNorm({ projectId: project, store: s })).toEqual({ set: 'intl', source: 'project' });
  });

  it("xotira do'koni xato bersa o'qish va yozish xavfsiz", () => {
    const bad = { getItem: () => { throw new Error('private'); }, setItem: () => { throw new Error('quota'); } };
    expect(resolveNorm({ projectId: project, origin: [69.28, 41.31], store: bad })).toEqual({ set: 'UZ', source: 'place' });
    expect(writeNorm(project, 'UA', 'user', bad)).toBe(false);
  });

  it("avtomatik yozuv foydalanuvchi tanlovini almashtirmaydi", () => {
    const s = new MemStore(); s.values.set(`norm@${project}`, rec('UA', 'user'));
    expect(writeNorm(project, 'UZ', 'auto', s, 999)).toBe(false);
    expect(s.getItem(`norm@${project}`)).toBe(rec('UA', 'user'));
  });

  it("noto'g'ri loyiha identifikatori yozilmaydi", () => {
    const s = new MemStore();
    expect(writeNorm('bad id', 'UZ', 'user', s)).toBe(false);
    expect(writeNorm('abc', 'UZ', 'user', s)).toBe(false);
    expect(writeNorm(project, 'boshqa' as never, 'user', s)).toBe(false);
    expect(s.writes).toBe(0);
  });

  it("joy tavsiyasi tartib va chegaralarni tekshiradi", () => {
    expect(suggestNorm([30.5234, 50.4501])).toBe('UA');
    expect(suggestNorm([69.28, 41.31])).toBe('UZ');
    expect(suggestNorm([2.35, 48.85])).toBe('intl');
    expect(suggestNorm(undefined)).toBeNull(); expect(suggestNorm([181, 0])).toBeNull(); expect(suggestNorm([0, Number.NaN])).toBeNull();
  });

  it("farq ogohlantirishi ikki yo'nalishda, mos joyda esa yo'q", () => {
    expect(normMismatch('UA', [69.28, 41.31])).toEqual({ suggested: 'UZ' });
    expect(normMismatch('UZ', [30.5234, 50.4501])).toEqual({ suggested: 'UA' });
    expect(normMismatch('intl', [2.35, 48.85])).toBeNull();
  });

  it("hal qilish hech qachon yozmaydi", () => {
    const s = new MemStore(); resolveNorm({ projectId: project, origin: [2.35, 48.85], store: s });
    expect(s.writes).toBe(0);
  });
});
