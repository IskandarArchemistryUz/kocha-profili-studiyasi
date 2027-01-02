import { describe, expect, it } from 'vitest';
import type { Building } from '../../src/core/doc';
import { hintBilan, MAX_HINT, pasport } from '../../src/core/pasport';

const doc = (...parts: Partial<Building>[]) => ({
  streets: [], garages: [], limits: [],
  buildings: parts.map((b, i): Building => ({ id: String(i), footprint: [], floors: 5, nonRes: 0, use: 'turar', ...b })),
});
const loyiha = doc({ mat: 'gisht', bal: 'shisha', roof: 'ikki' }, { roofUse: { pv: 0.4, green: 0.6 } });

describe('pasport: faqat kadrda koʻringan fasad va tom tafsilotlari', () => {
  it('mavjud balkon va panel saqlanadi, qiya tomga tekis tom buyurilmaydi', () => {
    const t = pasport(loyiha, ['atrof']);
    expect(t).toContain('Keep facade materials and colours, balconies, pitched roofs, green roofs, solar panels exactly where shown.');
    expect(t).not.toMatch(/DO NOT ADD:[^.]*\b(balconies|solar panels)\b/);
    expect(t).not.toContain('flat roofs');
    expect(t).toContain('never blank volumes');
  });
  it('yoʻq yoki oʻchirilgan tafsilotlar qoʻshilmaydi', () => {
    const t = pasport(doc({ bal: 'yoq', roofUse: { pv: 0, green: 0 } }, { floors: 0, bal: 'ochiq', roof: 'quyosh' }), []);
    expect(t).toContain('extra trees, bridges, balconies, solar panels');
    expect(t).not.toMatch(/facade materials|green roofs|pitched roofs/);
  });
  it('eski tom qiymatlari va qiya tom cheklovi 3D sahnadagidek talqin qilinadi', () => {
    const t = pasport(doc({ roof: 'quyosh' }, { roof: 'yashil' }), []);
    expect(t).toContain('Keep green roofs, solar panels exactly where shown.');
    expect(t).toContain('extra trees, bridges, balconies, extra canopies');
    const qiya = pasport(doc({ roof: 'tort', roofUse: { green: 1 }, bal: 'ochiq' }), []);
    expect(qiya).toContain('Keep balconies, pitched roofs exactly where shown.');
    expect(qiya).toContain('extra trees, bridges, solar panels, extra canopies');
    expect(qiya).not.toContain('green roofs');
  });
  it('kirish kadridagi soyabon qoladi, faqat qoʻshimcha soyabon taqiqlanadi', () => {
    const h = 'A glazed entrance door with a slim canopy.';
    for (const d of [loyiha, doc({})]) {
      const t = hintBilan(h, d, []);
      expect(t.startsWith(h)).toBe(true);
      expect(t).toContain(', extra canopies,');
      expect(t).not.toContain(', canopies,');
    }
  });
  it('balkon va kesim kadrlarining uzun tavsiflari bilan ham muhim izohlar butun qoladi', () => {
    const bor = ['daraxt', 'qatnov', 'trotuar', 'yashil', 'yongin', 'bolalar', 'sport', 'dam', 'xojalik', 'tashqi'];
    for (const n of [863, 597]) {
      const h = 'x'.repeat(n - 1) + '.', t = hintBilan(h, loyiha, bor);
      expect(t.length).toBeLessThanOrEqual(MAX_HINT);
      expect(t.startsWith(h)).toBe(true);
      expect(t).toContain('NO PARKING');
      expect(t).toContain('solar panels exactly where shown.');
      expect(t).toContain('DO NOT ADD');
      expect(t).toContain('grow a real mature plane, elm or maple');
      if (n === 597) expect(t).toContain('Keep every border in place.');
    }
  });
});
