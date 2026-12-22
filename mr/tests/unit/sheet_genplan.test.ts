import { describe, it, expect } from 'vitest';
import { sheetSvg, genplanRows, SHEET_DEFAULT, SHEET_KINDS, type SheetCtx, type SheetOpts } from '../../src/core/sheet';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';

/** 02.12: «Shahar bosh rejasi koʻchirmasi» varagʻi; qizil chiziqlar vaziyat sxemasi va cheklovlar varaqlarida */
const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function project(): Project {
  const p = blankProject('Sinov'); const fr = frame(p.origin);
  p.site = { rings: [rect(-100, -80, 100, 80).map(fr.toGeo)] };
  p.buildings = [
    { id: 'a', footprint: rect(-30, 20, 30, 34).map(fr.toGeo), floors: 12, nonRes: 1, use: 'turar' },
    { id: 'b', footprint: rect(-20, -78, 20, -60).map(fr.toGeo), floors: 5, nonRes: 1, use: 'turar' },   // pastki qismi koridorda
  ];
  return p;
}
const GP: NonNullable<SheetCtx['genplan']> = { src: 'dshk.shaffofqurilish.uz', date: '02.12.2026', zones: [
  { polys: [[rect(-200, -60, 200, 200)]], color: '#ffb190', cat: 'Aholi yashash joyi', street: false, p: { zona: 'Aholi yashash joyi', qavat: 9, zichlik_foiz: 30, far: 1.5 } },
  { polys: [[rect(-200, -200, 200, -70)]], color: '#e60000', cat: 'Qizil chiziq — koʻcha koridori', street: true, p: { zona: 'Qizil chiziq — koʻcha koridori' } },
] };
const ctx = (g: SheetCtx['genplan'] = GP): SheetCtx => ({ buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [], genplan: g });
const opts = (kind: SheetOpts['kind']): SheetOpts => ({ ...SHEET_DEFAULT, kind });

describe('Shahar bosh rejasi koʻchirmasi', () => {
  it('varaq turi roʻyxatda; zonalar, qizil chiziq, koridordagi bino, manba va izoh', () => {
    expect(SHEET_KINDS.some(k => k.id === 'genplan')).toBe(true);
    const r = sheetSvg(project(), ctx(), opts('genplan'));
    expect(r.svg).toContain('id="Bosh_reja_zonalari"'); expect(r.svg).toContain('id="Qizil_chiziqlar"');
    const L = r.legend.map(l => l.label);
    expect(L[0]).toBe('Qizil chiziq — koʻcha koridori'); expect(L).toContain('Aholi yashash joyi');
    expect(L).toContain('Qizil chiziq koridoriga tushgan binolar: 1');
    expect(L).toContain('Manba: dshk.shaffofqurilish.uz, 02.12.2026'); expect(L).toContain('Maʼlumot uchun: bu rasmiy koʻchirma emas.');
    expect(r.svg).toContain('Shahar bosh rejasi va loyiha');
  });
  it('qatlam yoʻq — varaqda yozuv; boshqa varaqlarda qizil chiziq faqat vaziyat sxemasi va cheklovlarda', () => {
    expect(sheetSvg(project(), ctx(null), opts('genplan')).legend.some(l => /yuklanmagan/.test(l.label))).toBe(true);
    for (const k of ['vaziyat', 'cheklov'] as const) expect(sheetSvg(project(), ctx(), opts(k)).svg).toContain('id="Qizil_chiziqlar"');
    for (const k of ['bosh', 'zona'] as const) expect(sheetSvg(project(), ctx(), opts(k)).svg).not.toContain('Qizil_chiziqlar');
    expect(sheetSvg(project(), ctx(), opts('cheklov')).svg).not.toContain('Bosh_reja_zonalari');
  });
  it('koʻchirma toʻrtburchak boʻyicha kesilgan: kesik cheti qizil chiziq boʻlib chizilmaydi (22.12)', () => {
    const qizil = (g: SheetCtx['genplan']) => [...(/id="Qizil_chiziqlar"[^>]*>(.*?)<\/g>/s.exec(sheetSvg(project(), ctx(g), opts('cheklov')).svg)![1]).matchAll(/<path d="([^"]+)"/g)].map(m => m[1]);
    // koridor maʼlumot chetigacha boradi: toʻrt tomonidan faqat yuqorisi (y = −70) — haqiqiy chegara
    expect(qizil(GP)).toHaveLength(1); expect(qizil(GP)[0]).toMatch(/^M[-\d.,]+L[-\d.,]+$/);
    // maʼlumot ichidagi yopiq shakl — toʻliq chiziladi
    const ichki = { ...GP.zones[1], polys: [[rect(-60, 90, 60, 110)]] };
    expect(qizil({ ...GP, zones: [...GP.zones, ichki] })[1]).toMatch(/^M[-\d.,]+(L[-\d.,]+){3}Z$/);
  });
  it('jadval: zona chegaralari ↔ loyiha, koridordagi binolar', () => {
    const p = project(), fr = frame(p.origin), site = p.site!.rings.map(r => r.map(fr.toLocal));
    const rows = genplanRows(p, GP.zones, site, 1);
    expect(rows[0]).toMatchObject({ t: 'Aholi yashash joyi', b: true });
    expect(rows.find(r => r.t === 'Eng koʻp qavat')).toMatchObject({ vt: '9', p: '12', ok: false });
    expect(rows.find(r => r.t === 'Qurilish zichligi, %')).toMatchObject({ vt: '30', ok: true });
    expect(rows.find(r => r.t === 'FAR')).toMatchObject({ vt: '1,5' });
    expect(rows.at(-1)).toMatchObject({ t: 'Qizil chiziq koridoriga tushgan binolar', p: '1', ok: false });
    expect(genplanRows(p, GP.zones, null, 0)).toEqual([]);
  });
});
