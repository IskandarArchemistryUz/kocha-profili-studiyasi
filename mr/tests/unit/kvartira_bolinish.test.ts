// 22.12.2026 (egasi): «Mebelirovkani master rejadan olib tashlaymiz, uni Binokorga qoldiramiz … faqat kvartiralarga boʻlsak yetadi»
import { beforeAll, describe, expect, it } from 'vitest';
import { layoutSection, planApartments, type SecPlan } from '../../src/core/apartments';
import { aptSheet } from '../../src/core/aptsheet';
import { shxSheet } from '../../src/core/shaxmatka';
import { allPlansSvg, buildingFloorsSvg, floorPlanSvg, type PlanOpts } from '../../src/core/floorplan';
import { IN_LABEL } from '../../src/core/aptplan';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';

const rect = (a: number, b: number): XY[] => [[0, 0], [a, 0], [a, b], [0, b]];
const burchak: XY[] = [[0, 0], [45, 0], [45, 15], [15, 15], [15, 45], [0, 45]];
const mk = (ring: XY[]): SecPlan => ({ bid: 'b1', ring, layout: layoutSection(ring, () => false, [20, 40, 30, 10]), f0: 0, f1: 9, z0: 0, halfDepth: 7.5 });
const loyiha = (): Project => { const p = blankProject('t'), fr = frame(p.origin); p.buildings = [{ id: 'a', footprint: rect(45, 15).map(fr.toGeo), floors: 9, nonRes: 1, use: 'turar' }] as Project['buildings']; return p; };
const t = (s: string) => s, son = (s: string, r: RegExp) => (s.match(r) ?? []).length;

/** chizmada kvartira ichiga tegishli hech narsa yoʻq: mebel, kafel, shkaf, meʼyor belgisi, sanuzel oʻrni, xona nomlari */
function toza(svg: string, joy: string): void {
  for (const b of ['data-furn', 'fill="url(#tile)"', 'data-shkaf', 'data-norm', '>S</text>']) expect(svg.includes(b), `${joy}: ${b}`).toBe(false);
  const yozuv = [...svg.matchAll(/<t(?:ext|span)[^>]*>([^<]+)</g)].map(m => m[1].trim());
  for (const nom of Object.values(IN_LABEL)) expect(yozuv.includes(nom), `${joy}: «${nom}»`).toBe(false);
}

describe('Master reja: qavat faqat kvartiralarga boʻlinadi', () => {
  for (const [nom, ring] of [['qator 45 × 15', rect(45, 15)], ['minora 24 × 24', rect(24, 24)], ['burchak', burchak]] as [string, XY[]][]) it(`${nom}: chegara, tur, maydon va eshik bor, ichi boʻsh`, () => {
    const pl = mk(ring), o: PlanOpts = { scale: 100, dims: false, title: '', floor: 3 }, r = floorPlanSvg(pl, o), n = r.plan.apts.length;
    expect(n).toBeGreaterThan(4); toza(r.svg, nom);
    expect(son(r.svg, /data-apt="/g)).toBe(n);
    expect(son(r.svg, />\dx<\/text>/g)).toBe(n);
    expect(son(r.svg, />[\d,]+ m²<\/text>/g)).toBeGreaterThanOrEqual(n);
    // har kvartiraga yoʻlakdan bitta kirish eshigi (0,9 m tabaqa yoyi)
    expect(son(r.svg, /A9\.00 9\.00 0 0 [01] /g)).toBeGreaterThanOrEqual(n);
    // ichi boʻsh kvartirada yozuv yirik: 1:100 da ≥ 4 mm, 1:200 da 2,6 mm
    expect(Number(r.svg.match(/font-size="([\d.]+)"[^>]*>\dx</)![1])).toBeGreaterThanOrEqual(4);
    expect(Number(floorPlanSvg(pl, { ...o, scale: 200 }).svg.match(/font-size="([\d.]+)"[^>]*>\dx</)![1])).toBe(2.6);
  }, 120_000);

  it('«mebel» yoki meʼyor belgisi soʻralsa ham ichki reja chiqmaydi', () => toza(floorPlanSvg(mk(rect(45, 15)), { scale: 100, dims: true, title: '', floor: 3, furn: true, normMarks: true }).svg, 'furn'), 60_000);

  it('hamma chizmada shunday: qavatlar, binolar, qavat varagʻi, shaxmatka', () => {
    const p = loyiha(), plans = planApartments(p);
    toza(buildingFloorsSvg(plans[0], 200, 'B'), 'qavatlar'); toza(allPlansSvg(plans, 3, 200, () => 'B'), 'binolar');
    const s = aptSheet(p, plans, 0, undefined, 'rang', t); toza(s.body(0, 0, 400, 280), 'qavat varagʻi'); toza(s.fit(240, 200).svg, 'Chizmadon katagi');
    toza(shxSheet(p, plans, { scope: 'bino', bi: 0, cell: 'toliq', insol: false }, t).body(0, 0, 300, 200), 'shaxmatka');
  }, 120_000);

  describe('Chizmadon «Kvartira tarkibi» sahifasi', () => {
    let kvPage: typeof import('../../src/chizmadon/albom/kvartira').kvPage;
    beforeAll(async () => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; ({ kvPage } = await import('../../src/chizmadon/albom/kvartira')); });
    it('rejada mebel va xona yoʻq, tur va maydon bor', () => {
      const p = loyiha(), svg = kvPage({ doc: p, plans: planApartments(p), mix: [20, 40, 30, 10], insol: null, axo: null }, t)!;
      expect(svg).toBeTruthy(); toza(svg, 'kvartira tarkibi'); expect(svg).toContain('data-apt="0"'); expect(svg).toMatch(/>\dx<\/text>/);
    }, 120_000);
  });

  it('tanlangan kvartira chegarasi qoʻshni kvartiralar devorining ustida chiziladi', () => {
    const s = floorPlanSvg(mk(rect(45, 15)), { scale: 100, dims: false, title: '', floor: 3, sel: [1] }).svg;
    expect(s.lastIndexOf('stroke="#0a84ff"')).toBeGreaterThan(s.lastIndexOf('data-apt="'));
  }, 60_000);

  it('terrasa ustidagi sayoz kvartiralarda ham yozuv eshik yoyiga tegmaydi', () => {
    const p = loyiha(); p.buildings[0] = { ...p.buildings[0], footprint: rect(48, 15).map(frame(p.origin).toGeo), tiers: [{ from: 6, inset: 3 }] };
    const s = floorPlanSvg(planApartments(p)[0], { scale: 100, lab: 0.85, dims: false, title: '', floor: 7 }).svg;
    const yoy = [...s.matchAll(/<path d="M([\d.]+) ([\d.]+)A9\.00 9\.00 0 0 [01] ([\d.]+) ([\d.]+)"/g)].map(m => m.slice(1, 5).map(Number));
    // kvartira yozuvi: tur va uning ostida maydon
    const yozuv = [...s.matchAll(/(<text [^>]*>\dx<\/text>)(<text [^>]*>[\d,]+ m²<\/text>)/g)].flatMap(m => [m[1], m[2]]).map(v => { const [, x, y, z, matn] = v.match(/x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)"[^>]*>([^<]+)</)!; return { x: +x, y: +y, z: +z, matn }; });
    expect(yoy.length).toBeGreaterThan(2); expect(yozuv.length).toBeGreaterThan(5);
    for (const { x, y, z, matn } of yozuv) { const w = 0.28 * z * matn.length; for (const [a, b, c, d] of yoy) expect(x + w < Math.min(a, c) || x - w > Math.max(a, c) || y < Math.min(b, d) || y - 0.72 * z > Math.max(b, d), `«${matn}» eshik ustida`).toBe(true); }
  }, 60_000);

  it('Binokor uchun yoʻl ochiq: `inner: true` bilan xonalar va mebel chiziladi', () => {
    const r = floorPlanSvg(mk(rect(45, 15)), { scale: 100, dims: false, title: '', floor: 3, inner: true, furn: true });
    expect(son(r.svg, /data-furn="/g)).toBeGreaterThan(10); expect(r.svg).toContain(IN_LABEL.prixojaya);
  }, 60_000);
});
