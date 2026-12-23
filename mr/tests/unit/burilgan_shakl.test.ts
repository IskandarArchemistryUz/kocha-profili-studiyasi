// 23.12: koʻcha kamdan-kam shimolga qarab ketadi. T va E shakllar (tana yoki oʻrta qanot umurtqadan ajratiladi) burilgan binoda ham oʻsha rejani oladi:
// avval kesish chizigʻi qirralar davomiga 0,5 mm aniqlikda tushmay, 24 burchakdan 18 tasida tana topilmasdi (66 m li E: 22 oʻrniga 18 xonadon)
import { describe, it, expect } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { planApartments, clearAptCaches } from '../../src/core/apartments';
import { sectionChecks } from '../../src/core/floorplan';

const E = (L: number, H: number, D: number): XY[] => { const m = (L - D) / 2; return [[0, 0], [L, 0], [L, H], [L - D, H], [L - D, D], [m + D, D], [m + D, H], [m, H], [m, D], [D, D], [D, H], [0, H]]; };
const T = (L: number, S: number, D: number): XY[] => { const m = (L - D) / 2; return [[0, 0], [L, 0], [L, D], [m + D, D], [m + D, D + S], [m, D + S], [m, D], [0, D]]; };
function reja(r: XY[], floors: number, deg: number, at: XY = [0, 0]): { n: number; a: number; sek: number; xato: string[] } {
  const k = deg * Math.PI / 180, c = Math.cos(k), s = Math.sin(k), doc: Project = blankProject('b'); doc.origin = [69.44106, 41.291]; doc.settings.aptMix = [45, 35, 15, 5] as never; const fr = frame(doc.origin);
  doc.buildings = [{ id: 'B', footprint: r.map(([x, y]) => fr.toGeo([at[0] + x * c - y * s, at[1] + x * s + y * c] as never)), floors, nonRes: 1, use: 'turar' }] as never; clearAptCaches();
  const p = planApartments(doc)[0], pl = p.layout.plan!; return { n: p.layout.apts.length, a: pl.apts.reduce((t, x) => t + area(x.ring), 0), sek: pl.sections.length, xato: sectionChecks(p, 3).filter(q => q.ok === false).map(q => q.id) };
}
describe('burilgan T va E shakl: reja burchakka bogʻliq emas', () => {
  for (const [nm, r, f, xato] of [['E 66 × 39 m, 9 qavat', E(66, 39, 15), 9, true], ['T 60 m, tana 24 m, 12 qavat', T(60, 24, 15), 12, true],
    // bu shaklda bitta kvartiraning yorugʻligi chegarada (deraza ulushi 0,875 m, kerak 0,9 m; winCredit 0,25 m qadam bilan sanaydi) — faqat rejaning oʻzi solishtiriladi
    ['T 39 m, eni 13 m, tana 27 m, 12 qavat', T(39, 27, 13), 12, false]] as [string, XY[], number, boolean][]) it(nm, () => {
    const q0 = reja(r, f, 0); expect(q0.xato).toEqual([]);
    for (const g of [17, 33.3, 40, 73]) { const q = reja(r, f, g, [140, -90]); expect([q.n, q.sek], `${g}°`).toEqual([q0.n, q0.sek]); if (xato) expect(q.xato, `${g}°`).toEqual([]); expect(Math.abs(q.a - q0.a), `${g}°`).toBeLessThan(q0.a * 0.005); }
  }, 30000);
});
