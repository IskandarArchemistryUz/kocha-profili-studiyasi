import { describe, it, expect } from 'vitest';
import { sheetSvg, sheetChecks, SHEET_DEFAULT, type SheetCtx, type SheetOpts, type SheetResult } from '../../src/core/sheet';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { estimate } from '../../src/core/cost';
import { costSheet } from '../../src/core/costsheet';

/** 07.12.2026 (S6, jonli sinov `claude/sinov-toshkent-07-12.md`): varaqlar roʻyxatida 47 varaqning hammasida «!» turardi —
 *  sababi uchastka yozuvlari tekshiruvi: (1) yozuv chizilmaydigan varaqda ham (smeta, shaxmatka, qavat rejasi, figura-fon,
 *  vaziyat sxemasi) uchastkalar sanalardi («6 / 8», «0 / 8»); (2) «toʻliq» doim 3-sath edi — «Faqat kod» rejimida ham «!»;
 *  (3) qisqa yozuv (kod qoldi, toʻliq maʼlumot jadvalda) ogohlantirish hisoblanardi. Endi ogohlantirish — faqat yozuvsiz uchastka. */
const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function project(): Project {
  const p = blankProject('Sinov'); const fr = frame(p.origin);
  p.site = { rings: [rect(-100, -80, 100, 80).map(fr.toGeo)] };
  p.streets = [{ id: 's', axis: [[-100, 0], [100, 0]].map(q => fr.toGeo(q as XY)), profile: 'mahalla-15' }];
  p.zones = [{ id: 'z1', at: fr.toGeo([0, 40]), use: 'turar' }, { id: 'z2', at: fr.toGeo([0, -40]), use: 'yashil' }];
  p.buildings = [{ id: 'b', footprint: rect(-30, 20, 30, 34).map(fr.toGeo), floors: 9, nonRes: 1, use: 'turar' }];
  return p;
}
const ctx: SheetCtx = { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [] };
const opts = (o: Partial<SheetOpts> = {}): SheetOpts => ({ ...SHEET_DEFAULT, ...o, show: { ...SHEET_DEFAULT.show, ...(o.show ?? {}) } });
const ids = (r: SheetResult, o: SheetOpts) => sheetChecks(r, o).map(c => c.id);
const lab = (r: SheetResult, o: SheetOpts) => sheetChecks(r, o).find(c => c.id === 'labels');

describe('varaq tekshiruvi: uchastka yozuvlari (S6)', () => {
  it('zonalashtirish: yozuvlar sanaladi, yozuvsiz uchastka yoʻq — ✓', () => {
    const o = opts({ kind: 'zona' }), r = sheetSvg(project(), ctx, o);
    expect(r.labels.total).toBe(2); expect(r.labels.none).toBe(0); expect(r.labels.full + r.labels.short).toBe(2);
    expect(lab(r, o)!.ok).toBe(true); expect(lab(r, o)!.text).toContain('Uchastkalar belgilangan: 2 / 2');
  });
  it('«Faqat kod» rejimi: kod yozilgan — toʻliq hisoblanadi (avval 3-sath talab qilinib «!»)', () => {
    const o = opts({ kind: 'zona', labelMode: 'code' }), r = sheetSvg(project(), ctx, o);
    expect(r.labels.full).toBe(2); expect(r.labels.short).toBe(0); expect(lab(r, o)!.ok).toBe(true);
  });
  it('yozuvlar oʻchiq («Yoʻq» rejimi yoki koʻrsatish oʻchirilgan) — tekshiruv yoʻq', () => {
    for (const o of [opts({ kind: 'zona', labelMode: 'off' }), opts({ kind: 'zona', show: { ...SHEET_DEFAULT.show, labels: false } })]) {
      const r = sheetSvg(project(), ctx, o); expect(r.labels.total).toBe(0); expect(ids(r, o)).not.toContain('labels');
    }
  });
  it('vaziyat sxemasi va figura-fon — yozuv chizilmaydi, tekshiruv yoʻq (avval «0 / N»)', () => {
    for (const kind of ['vaziyat', 'figura'] as const) { const o = opts({ kind }), r = sheetSvg(project(), ctx, o); expect(r.labels.total).toBe(0); expect(ids(r, o)).not.toContain('labels'); }
  });
  it('ichki mazmunli varaq (smeta): yozuv, masshtab va hudud tekshiruvi yoʻq; matn va shtamp qoladi', () => {
    const o = opts({ kind: 'zona', mode: 'smeta' } as Partial<SheetOpts>);
    const r = sheetSvg(project(), ctx, o, new Date(), false, s => s, costSheet(estimate([{ k: 'bino_monolit', q: 10_000 }], {}, 12_000), s => s));
    expect(r.inner).toBe(true); expect(r.labels.total).toBe(0);
    expect(ids(r, o)).toEqual(['text', 'stamp']);
  });
  it('yozuvsiz uchastka bor — ogohlantirish, sababi matnda', () => {
    const r = { ...sheetSvg(project(), ctx, opts({ kind: 'zona' })), labels: { full: 5, short: 1, none: 2, total: 8 } };
    const c = lab(r, opts({ kind: 'zona' }))!; expect(c.ok).toBe(false); expect(c.text).toBe('Yozuvsiz uchastkalar: 2 / 8');
  });
  it('qisqa yozuv — ogohlantirish emas, soni koʻrsatiladi', () => {
    const r = { ...sheetSvg(project(), ctx, opts({ kind: 'zona' })), labels: { full: 6, short: 2, none: 0, total: 8 } };
    const c = lab(r, opts({ kind: 'zona' }))!; expect(c.ok).toBe(true); expect(c.text).toBe('Uchastkalar belgilangan: 8 / 8 · qisqa yozuv: 2');
  });
});
