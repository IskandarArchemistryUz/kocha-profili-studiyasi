import { describe, it, expect, beforeEach } from 'vitest';
import { queueKs, pendingKs, takeKs } from '../../src/kochasoz/ksapply';

/** 05.12: Koʻchasoz → Master reja navbati (loyiha boʻyicha, profil boʻyicha bitta) */
describe('Koʻchasoz → Master reja: kesim navbati', () => {
  beforeEach(() => { const m = new Map<string, string>(); (globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; });
  it('navbatga qoʻyiladi, profil boʻyicha almashtiriladi, olinganda tozalanadi; boshqa loyihaga tegmaydi', () => {
    queueKs('p1', { base: 'mahalla-15', streets: ['s1', 's2'], els: [['piy', 2.25, {}], ['qat', 3.25, {}]] });
    queueKs('p1', { base: 'mahalla-15', streets: ['s1', 's2'], els: [['piy', 2.75, {}], ['qat', 3.25, {}]] });
    queueKs('p2', { base: 'x', streets: ['a'], els: [['piy', 3, {}]] });
    expect(Object.keys(pendingKs('p1'))).toEqual(['mahalla-15']);
    const t = takeKs('p1'); expect(t).toHaveLength(1); expect(t[0].els[0][1]).toBe(2.75);
    expect(takeKs('p1')).toHaveLength(0); expect(takeKs('p2')).toHaveLength(1);
  });
});
