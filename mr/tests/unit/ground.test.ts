import { describe, it, expect } from 'vitest';
import { generate, DEFAULT_GEN, blockParkingNeed } from '../../src/core/generator';
import { groundShare } from '../../src/core/parking';
import type { XY } from '../../src/core/geo';

/** 05.12 (egasi): 1-qavat savdosi faqat koʻchaga qaragan seksiyada; hovli tomoni — yordamchi, hovliga qaragan seksiya — turar joy */
const sq = (w: number, h: number): XY[] => [[0, 0], [w, 0], [w, h], [0, h]];
const cy = (r: XY[]) => r.reduce((t, p) => t + p[1], 0) / r.length;

describe('1-qavat: koʻcha tomoni savdo, hovli tomoni yordamchi', () => {
  it('ulush: butun qavat 1, yarim 0,5, yordamchi 0', () => {
    expect(groundShare()).toBe(1); expect(groundShare('yarim')).toBe(0.5); expect(groundShare('yordamchi')).toBe(0);
  });
  it('faqat janubdagi koʻchaga qaragan seksiyalar «yarim», qolganlari turar joy; turargoh talabi kamayadi', () => {
    const B = sq(120, 120), g = { ...DEFAULT_GEN, typology: 'perimetr' as const, nonRes: 1 };
    const all = generate(B, g, 3.3, { use: 'turar' });
    const kocha = generate(B, g, 3.3, { use: 'turar', onStreet: s => cy(s.ring) < 25 });
    const live = kocha.sections.filter(s => s.kind !== 'arka');
    expect(live.some(s => s.ground === 'yarim')).toBe(true);
    for (const s of live) if (s.ground === 'yarim') expect(cy(s.ring)).toBeLessThan(25); else if (['oddiy', 'burchak'].includes(s.kind)) expect(s.nonRes).toBe(0);
    expect(kocha.notes.some(n => n.startsWith('1-qavat: koʻchaga qaragan'))).toBe(true);
    const need = (r: ReturnType<typeof generate>) => Object.values(blockParkingNeed(r.sections, { use: 'turar' })).reduce((t, v) => t + v, 0);
    expect(need(kocha)).toBeLessThan(need(all));
  });
  it("«hammasi» yoki koʻcha nomaʼlum — 1-qavat oʻzgarmaydi", () => {
    const B = sq(120, 120), g = { ...DEFAULT_GEN, typology: 'perimetr' as const, nonRes: 1 };
    const a = generate(B, { ...g, ground: 'hammasi' }, 3.3, { use: 'turar', onStreet: () => false });
    expect(a.sections.filter(s => s.kind === 'oddiy').every(s => s.nonRes === 1 && !s.ground)).toBe(true);
    const b = generate(B, g, 3.3, { use: 'turar' });
    const c = generate(B, g, 3.3, { use: 'turar', onStreet: () => false });   // hech biri koʻchaga qaramaydi — aniqlab boʻlmaydi
    expect(c.sections.filter(s => s.kind === 'oddiy').every(s => s.nonRes === 1 && !s.ground)).toBe(true);
    expect(b.sections.filter(s => s.kind === 'oddiy').every(s => s.nonRes === 1 && !s.ground)).toBe(true);
  });
});
