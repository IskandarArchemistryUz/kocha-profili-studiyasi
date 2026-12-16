import { describe, it, expect } from 'vitest';
import { zonesOf, zonesText, MAX_ZONES_TEXT } from '../../src/kochasoz/zonamap';

/** 16.12 prototip: Koʻchasoz zona pasporti — har zona oʻz ID si, tomoni, rangi; oʻtish joyi trotuardan trotuargacha */
const ELS: [string, number, Record<string, unknown>?][] = [['front', 2, {}], ['piy', 4, {}], ['velo', 1.8, {}], ['yash', 3, { daraxt: true }], ['mebel', 0.6, {}],
  ['qat', 3.25, { zebra: true }], ['qat', 3.25, {}], ['med', 3, {}], ['qat', 3.25, {}], ['qat', 3.25, { zebra: true }],
  ['mebel', 0.6, {}], ['yash', 3, {}], ['velo', 1.8, {}], ['piy', 4, {}], ['front', 2, {}]];

describe('zonamap', () => {
  it('ID lar turi va chapdan oʻngga tartibi bilan, tomonlar, ranglar takrorlanmaydi', () => {
    const z = zonesOf(ELS);
    expect(z.map(q => q.id)).toEqual(['F1', 'P1', 'V1', 'Y1', 'J1', 'Q1', 'Q2', 'A1', 'Q3', 'Q4', 'J2', 'Y2', 'V2', 'P2', 'F2']);
    expect(z.find(q => q.id === 'V1')!.side).toBe('chap');
    expect(z.find(q => q.id === 'V2')!.side).toBe('oʻng');
    expect(z.find(q => q.id === 'A1')!.side).toBe('oʻrta');
    expect(new Set(z.map(q => q.c)).size).toBe(z.length);
    z.forEach(q => { expect(q.c).toMatch(/^#[0-9a-f]{6}$/); expect(q.c).not.toBe('#ffffff'); expect(q.c).not.toBe('#000000'); });
  });
  it('oʻtish joyi: trotuarlar orasidagi hamma zona — yoʻl va velo yoʻlakda zebra, yashil/ajratuvchi/mebel tasmada plita', () => {
    const z = zonesOf(ELS), x = Object.fromEntries(z.map(q => [q.id, q.x ?? '']));
    expect([x.P1, x.F1, x.P2]).toEqual(['', '', '']);
    expect([x.V1, x.Q1, x.Q4, x.V2]).toEqual(['zebra', 'zebra', 'zebra', 'zebra']);
    expect([x.Y1, x.J1, x.A1, x.Y2]).toEqual(['plita', 'plita', 'plita', 'plita']);
    expect(zonesOf(ELS.map(e => [e[0], e[1], {}] as [string, number, Record<string, unknown>])).some(q => q.x)).toBe(false);   // zebra belgisi yoʻq — oʻtish joyi yoʻq
  });
  it('pasport matni 15 zonada ham toʻliq (kesilmaydi) va har ID ni oʻz ichiga oladi', () => {
    const t = zonesText(zonesOf(ELS));
    expect(t.length).toBeLessThan(MAX_ZONES_TEXT);
    expect(t).toMatch(/RULES: .*black = buildings/);
    for (const id of ['F1', 'V1', 'A1', 'V2', 'F2']) expect(t).toContain(id);
    expect(t).toContain('continuous from kerb to kerb across V1, Y1, J1, Q1, Q2, A1, Q3, Q4, J2, Y2, V2');
  });
});
