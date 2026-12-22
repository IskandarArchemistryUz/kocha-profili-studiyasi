import { describe, it, expect } from 'vitest';
import { sheetSvg, SHEET_DEFAULT, type SheetCtx, type SheetOpts } from '../../src/core/sheet';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { LEVELS } from '../../src/chizmadon/darajalar';
import { projectMaterials } from '../../src/chizmadon/materials';

/** 22.12 (albom tahlili, egasi «ok»): xizmat radiusi — bitta birlashgan chegara; obyekti yoʻq varaq belgilanadi; «Hudud va iqlim»da quyosh yoʻli */
const rect = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function project(): Project {
  const p = blankProject('Sinov'); const fr = frame(p.origin);
  p.site = { rings: [rect(-300, -300, 300, 300).map(fr.toGeo)] };
  p.buildings = [{ id: 'b1', footprint: rect(-90, 30, -30, 45).map(fr.toGeo), floors: 9, nonRes: 1, use: 'turar' }];
  return p;
}
// «kundalik savdo»: 30 ta obyekt bir-biriga yaqin — oldin 30 ta aylana chizilardi
const many = Array.from({ length: 30 }, (_, i) => [-200 + (i % 6) * 70, -150 + Math.floor(i / 6) * 70] as XY);
const svc = [{ id: 'savdo', name: 'Kundalik savdo', r: 500, rTxt: '500 m', share: 1, segs: [], src: many, dem: [] },
  { id: 'dorixona', name: 'Dorixona', r: 500, rTxt: '500 m', share: 0, segs: [], src: [] as XY[], dem: [] }];
const ctx: SheetCtx = { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [], svc };
const opts = (svcId: string): SheetOpts => ({ ...SHEET_DEFAULT, kind: 'xizmat', svc: svcId, show: { ...SHEET_DEFAULT.show } });
const group = (svg: string, id: string) => { const i = svg.indexOf(`id="${id}"`); return i < 0 ? '' : svg.slice(i, svg.indexOf('</g>', i)); };

describe('Albom tahlili 22.12', () => {
  it('xizmat radiusi: 30 obyekt — bitta birlashgan chegara, alohida radius aylanalari yoʻq', () => {
    const r = sheetSvg(project(), ctx, opts('savdo'));
    const rad = group(r.svg, 'Xizmat_radiusi');
    expect((rad.match(/<path /g) ?? []).length).toBe(1);
    expect(r.svg).not.toMatch(/<circle [^>]*stroke-dasharray/);
    expect((group(r.svg, 'Xizmat_obyektlari').match(/<circle /g) ?? []).length).toBe(30);   // obyekt nuqtalari qoladi
    expect(r.noSrc).toBe(false);
  });
  it('obyekti topilmagan xizmat — noSrc (Chizmadon albomi varaqni chiqarmaydi)', () => {
    expect(sheetSvg(project(), ctx, opts('dorixona')).noSrc).toBe(true);
    // shamol maʼlumoti yuklanmagan boʻlsa ham «Shamol» varagʻida bosh rejaning oʻzi qolardi
    const sh = { ...opts('mtm'), kind: 'shamol' as const }, wind = { station: 'Toshkent', src: 'NOAA', rose: Array.from({ length: 16 }, () => [0.02, 0.03, 0.01]), dir: 45, prevailing: 'ShShq', mean: 1.6, calm: 0.04 };
    expect(sheetSvg(project(), ctx, sh).noSrc).toBe(true); expect(sheetSvg(project(), { ...ctx, wind }, sh).noSrc).toBe(false);
  });
  it('obyektsiz radius xaritasi (empty): «Loyiha albomi»ga kirmaydi, eski maketda «obyekt topilmadi» belgilari bilan qoladi', () => {
    const vb = [0, 0, 100, 70] as [number, number, number, number], legend = [{ type: 'stop', fill: '#2a6fb0', label: 'Dorixona — obyekt topilmadi' }];
    const src = { plans: [
      { id: 'p:plan:svc:savdo', name: 'Savdo', on: true, get: () => ({ svg: '<g/>', vb, w: 100, h: 70, scale: 1000, legend }) },
      { id: 'p:plan:svc:dorixona', name: 'Dorixona', on: true, get: () => ({ svg: '<g/>', vb, w: 100, h: 70, scale: 1000, legend, empty: true }) },
    ] } as unknown as Parameters<typeof projectMaterials>[0];
    const seq = projectMaterials(src, {}, true), old = projectMaterials(src, {}, false);
    const S = (a: typeof seq, id: string) => a.find(m => m.id === id)!;
    expect(S(seq, 'p:plan:svc:dorixona').visible).toBe(false); expect(S(seq, 'p:plan:svc:dorixona').has!()).toBe(false);
    expect(S(seq, 'p:plan:svc:savdo').visible).toBe(true);
    const d = S(old, 'p:plan:svc:dorixona'); expect(d.visible).toBe(true);
    const svg = d.render!({ x: 0, y: 0, w: 200, h: 120 }, { u: 1, P: {} } as never, false);
    expect(svg).toMatch(/fill-opacity="?\.93/); expect(svg).toContain('obyekt topilmadi');
  });
  it('quyosh yoʻli har darajada (Hudud va iqlim legendasi uni koʻrsatadi)', () => {
    for (const l of LEVELS) expect(l.has('sun'), l.id).toBe(true);
  });
});
