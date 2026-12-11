import { describe, it, expect } from 'vitest';
import { generate, DEFAULT_GEN, varyGen, type Typology } from '../../src/core/generator';
import type { XY } from '../../src/core/geo';

/** 12.11 (egasi): «Boshqa variant» — har raqam boshqa joylashuv, 0 — avvalgi natija (oʻzgarmaydi) */
describe('generatsiya variantlari', () => {
  const blk: XY[] = [[0, 0], [140, 0], [150, 95], [10, 110]];
  const sig = (r: ReturnType<typeof generate>) => r.sections.map(s => s.floors + ':' + s.ring.map(p => p.map(v => v.toFixed(1)).join(',')).join(';')).sort().join('|');
  it('variant 0 = variantsiz; 1…6 — kamida 4 xil joylashuv, hammasida seksiyalar bor', () => {
    for (const typology of ['perimetr', 'qatorlar'] as const) {
      const g = { ...DEFAULT_GEN, typology };
      expect(sig(generate(blk, { ...g, variant: 0 }))).toBe(sig(generate(blk, g)));
      const seen = new Set<string>();
      for (let v = 1; v <= 6; v++) { const r = generate(blk, { ...g, variant: v }); expect(r.sections.length).toBeGreaterThan(0); seen.add(sig(r)); }
      expect(seen.size).toBeGreaterThanOrEqual(4);
    }
  });
  it('aniq oʻlcham rejimida seksiya uzunligi oʻzgarmaydi; uzunlik seysmik chegaradan oshmaydi', () => {
    for (let v = 1; v < 20; v++) {
      expect(varyGen(blk, { ...DEFAULT_GEN, exact: true, variant: v }).g.secLen).toBe(DEFAULT_GEN.secLen);
      expect(varyGen(blk, { ...DEFAULT_GEN, maxLen: 30, variant: v }).g.secLen).toBeLessThanOrEqual(30);
    }
  });
});

/** 18.11 (T0, egasi: «qayta generatsiya yangi variant taklif qilmaydi»): 8 ta variantdan nechtasi farqli — UMN maqsadi bilan ham */
const rect = (w: number, h: number) => [[0, 0], [w, 0], [w, h], [0, h]] as XY[];
const L: XY[] = [[0, 0], [160, 0], [160, 60], [70, 60], [70, 140], [0, 140]];
const sig2 = (r: ReturnType<typeof generate>) => r.sections.map(s => s.kind[0] + s.floors + ':' + s.ring.map(p => p.map(x => Math.round(x)).join(',')).join(';')).sort().join('|');
const distinct = (blk: XY[], t: Typology, far: number) => {
  const seen = new Set<string>();
  for (let v = 0; v < 8; v++) seen.add(sig2(generate(blk, { ...DEFAULT_GEN, typology: t, far, variant: v, maxLen: 48 }, 3.3, {})));
  return seen.size;
};
describe('variantlar xilma-xilligi (18.11)', () => {
  const cases: [string, XY[]][] = [['120x90', rect(120, 90)], ['200x120', rect(200, 120)], ['L', L]];
  for (const [nm, blk] of cases) for (const t of ['perimetr', 'qatorlar', 'minora', 'blok_minora', 'avto'] as Typology[]) for (const far of [0, 2.5]) {
    it(`${nm} ${t} UMN ${far}: 8 tadan kamida 5 tasi farqli`, () => { expect(distinct(blk, t, far)).toBeGreaterThanOrEqual(5); });
  }
});

/** 09.12 (egasi: «generatsiya koʻp variant bera olmayapti» — D-11, perimetral blok, aniq oʻlcham): avval aniq oʻlcham rejimida 24 variantdan
 *  1–2 xil joylashuv chiqardi (notekis kvartalda qirralar navbati oʻzgarmasdi, seksiya uzunligi qatʼiy). Endi — qirralar navbati, ochiq tomon,
 *  qoldiq uchi; joylashuv (qavatlarsiz, 4 m aniqlikda) 12 tadan kamida 5 xil */
describe('variantlar: aniq oʻlcham rejimida ham joylashuv oʻzgaradi (09.12)', () => {
  const r12 = (r: XY[], deg: number): XY[] => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return r.map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c] as XY); };
  const lay = (r: ReturnType<typeof generate>) => r.sections.filter(s => s.kind !== 'arka').map(s => s.ring.map(p => p.map(x => Math.round(x / 4)).join(',')).join(';')).sort().join('|');
  const cases: [string, XY[]][] = [['D-11 kabi qiya', r12([[0, 0], [72, -6], [92, 178], [16, 168]], -12)], ['130x100', rect(130, 100)], ['L', L]];
  for (const [nm, blk] of cases) for (const far of [0, 2.3]) it(`${nm}, perimetr, UMN ${far}`, () => {
    const seen = new Set<string>();
    for (let v = 0; v < 12; v++) { const r = generate(blk, { ...DEFAULT_GEN, typology: 'perimetr', maxF: 14, minF: 5, far, exact: true, maxLen: 48, variant: v }, 3.3, {}); expect(r.sections.length).toBeGreaterThan(0); seen.add(lay(r)); }
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });
});

/** 09.12 (egasi: «joy boʻlsa maksimal joylash — hovli boʻsh qolmasin»): katta hovlida ichki qator; masofa ≥ 2·H (uzun fasadlar) */
describe('perimetr hovlisiga ichki qator (09.12)', () => {
  it('150×150, 6–9 qavat, UMN 2,3 — hovlida qator bor va janubiy/shimoliy qatorgacha ≥ 2·H', () => {
    const r = generate(rect(150, 150), { ...DEFAULT_GEN, insol: false, typology: 'perimetr', maxF: 9, minF: 6, far: 2.3, exact: true, maxLen: 48 }, 3.3, {});
    const inner = r.sections.filter(s => s.ring.every(p => p[0] > 30 && p[0] < 120 && p[1] > 30 && p[1] < 120));
    expect(inner.length).toBeGreaterThan(0);
    const ys = inner.flatMap(s => s.ring.map(p => p[1])), lo = Math.min(...ys), hi = Math.max(...ys);
    const H = Math.max(...r.sections.map(s => s.floors)) * 3.3;
    for (const s of r.sections) { if (inner.includes(s) || s.ring.some(p => p[0] < 25 || p[0] > 125)) continue; const sy = s.ring.map(p => p[1]); const gap = Math.max(Math.min(...sy) - hi, lo - Math.max(...sy)); expect(gap).toBeGreaterThanOrEqual(2 * H - 0.5); }
  });
});

// 10.12 (egasi: «90° va boshqa burchaklarda burchak seksiya qoʻyilmayapti»): qiya qavariq kvartalda har uchda burchak seksiyasi
describe('qiya kvartal burchaklari', () => {
  it('trapetsiya va notekis beshburchakda burchak seksiyalari bor, perimetr oʻrtasi boʻsh qolmaydi', () => {
    const cases: [XY[], number][] = [[[[0, 0], [180, 0], [150, 110], [-10, 130]], 4], [[[0, 0], [140, -20], [190, 70], [110, 150], [-10, 110]], 4]];
    for (const [b, nc] of cases) {
      const r = generate(b, { ...DEFAULT_GEN, typology: 'perimetr', maxF: 12, minF: 5, exact: true, maxLen: 48 }, 3.3, {});
      expect(r.sections.filter(s => s.kind === 'burchak').length).toBeGreaterThanOrEqual(nc);
      expect(r.notes.some(n => n.includes('yakka boʻlak'))).toBe(false);
    }
  });
});
