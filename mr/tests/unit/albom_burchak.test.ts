/** 22.12 (egasi: «komponovkani yirikroq qilish kerak … kichik masshtabda katta obyektlarda deyarli bir nimani ilgʻash qiyin»): albom rejalari varaq boʻylab buriladi */
import { describe, it, expect } from 'vitest';
import { rejaBurchagi, burilganOlcham } from '../../src/chizmadon/albom/burchak';
import { projectMaterials, planWithLegend, type PlanSrc } from '../../src/chizmadon/materials';
import { STD_SCALES } from '../../src/chizmadon/model';
import { LAYOUTS } from '../../src/chizmadon/layouts';
import { buildAlbum } from '../../src/chizmadon/album';
import { sheetSvg, SHEET_DEFAULT, type SheetOpts } from '../../src/core/sheet';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';

const quti = (w: number, h: number, deg = 0): XY[] => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as XY[]).map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]); };
/** reja ramkasi 327 × 225 mm da standart masshtab */
const masshtab = (r: XY[], deg: number) => { const [w, h] = burilganOlcham(r, deg), m = 0.08 * Math.max(w, h); return STD_SCALES.find(s => s >= 1000 * Math.max((w + m) / 327, (h + m) / 225))!; };
/** egasining 69 ga uchastkasiga oʻxshash: janubi-gʻarbdan shimoli-sharqqa choʻzilgan */
const QIYA = quti(1250, 700, 48);
const loyiha = (ring: XY[]): Project => {
  const p = blankProject('Burchak'), fr = frame(p.origin);
  p.site = { rings: [ring.map(fr.toGeo)] }; p.zones = [{ id: 'z', at: fr.toGeo([0, 0]), use: 'turar' }];
  p.buildings = [{ id: 'b', footprint: ([[-30, -7], [30, -7], [30, 7], [-30, 7]] as XY[]).map(fr.toGeo), floors: 9, nonRes: 0, use: 'turar' }];
  return p;
};
const opts = (o: Partial<SheetOpts>): SheetOpts => ({ ...SHEET_DEFAULT, ...o, show: { ...SHEET_DEFAULT.show, ...(o.show ?? {}) } });

describe('Albom rejasining burchagi', () => {
  it('qiya choʻzilgan katta uchastka varaq boʻylab buriladi va yirikroq standart masshtabga sigʻadi (1:7 500 → 1:5 000)', () => {
    const b = rejaBurchagi(QIYA);
    expect(b).not.toBe(0); expect(Math.abs(b)).toBeLessThanOrEqual(90);   // GOST 21.508: shimoldan ogʻish 90° gacha
    expect(masshtab(QIYA, 0)).toBe(7500); expect(masshtab(QIYA, b)).toBe(5000);
    const [w, h] = burilganOlcham(QIYA, b); expect(w).toBeGreaterThan(h);   // uzun tomoni varaqning uzun tomoni boʻylab
  });
  it('burish masshtabni yiriklashtirmasa — shimol tepada qoladi', () => {
    for (const r of [quti(300, 200), quti(200, 200), quti(900, 300), quti(900, 300, 45)]) expect(rejaBurchagi(r)).toBe(0);
    expect(rejaBurchagi(null)).toBe(0); expect(rejaBurchagi([])).toBe(0);
  });
  it('burilgan varaq: uchastka kadrni toʻldiradi (ortiqcha joysiz, markazda), shimol strelkasi haqiqiy shimolga qaraydi', () => {
    const p = loyiha(QIYA), rot = rejaBurchagi(QIYA), r = sheetSvg(p, null, opts({ rot, show: { ...SHEET_DEFAULT.show, grid: true } })), k = 1000 / r.scale;
    const [w, h] = burilganOlcham(QIYA, rot);
    expect(r.focus![2]).toBeCloseTo(w * k, 0); expect(r.focus![3]).toBeCloseTo(h * k, 0);
    const d = /id="Uchastka_chegarasi"[^>]*>\s*<path d="([^"]+)"/.exec(r.svg)![1], q = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
    expect(Math.min(...q.map(a => a[0]))).toBeCloseTo(r.focus![0], 0); expect(Math.min(...q.map(a => a[1]))).toBeCloseTo(r.focus![1], 0);
    // toʻrning tik chizigʻi janubdan shimolga boradi — strelka shu tomonga burilgan
    const g = /id="Koordinata_tori"[^>]*>\s*<path d="M(-?[\d.]+),(-?[\d.]+)L(-?[\d.]+),(-?[\d.]+)"/.exec(r.svg)!.slice(1).map(Number);
    const a = Number(/id="Shimol"[^>]*>\s*<g transform="rotate\((-?[\d.]+)/.exec(r.svg)![1]);
    expect(a).toBeCloseTo(Math.atan2(g[2] - g[0], g[1] - g[3]) * 180 / Math.PI, 0);
  });
  it('faqat «Loyiha albomi» burilgan reja soʻraydi; boshqa albomlarda shimol tepada qoladi', () => {
    const sorov: (boolean | undefined)[] = [], src = (burilur: boolean): PlanSrc => ({ id: 'p:plan:bosh', name: 'Bosh reja', on: true, burilur, get: f => { sorov.push(f?.bur); return { svg: '<g/>', vb: [0, 0, 100, 60], w: 100, h: 60, scale: 5000 }; } });
    const chiz = (b: boolean, seq: boolean) => { const m = projectMaterials({ plans: [src(b)] }, {}, seq).find(x => x.id === 'p:plan:bosh')!; m.render!({ x: 0, y: 0, w: 300, h: 200 }, { u: 1, P: {} } as never); return sorov.splice(0); };
    expect(chiz(true, true)).toEqual([true]); expect(chiz(false, true)).toEqual([undefined]); expect(chiz(true, false)).toEqual([undefined]);
  });
});

describe('«Reja va jadval» varagʻi: jadval chap ustunda, reja yirik', () => {
  const fam = LAYOUTS.families.find(f => f.id === 'la')!;
  const belgi = Array.from({ length: 10 }, (_, i) => ({ type: 'fill', fill: '#abc', label: `Shartli belgi yozuvi ${i + 1}` }));
  const jadval = [['Yashil balans', 'ga', '%'], ['Yashil dahalar', '2,47', '3,7'], ['— shundan yer osti avtoturargohi ustida (92-band)', '16,02', '24,0'], ['Hisob asosi (maktab va MTM uchastkalarisiz)', '66,68', '100,0']];
  const mats = projectMaterials({ plans: [{ id: 'p:plan:yashil', name: 'Yashil balans', on: true, get: () => ({ svg: '<g/>', vb: [0, 0, 250, 170], w: 250, h: 170, scale: 5000, contain: true, legend: belgi as never }), table: { id: 'p:yashilbal', name: 'Yashil balans jadvali', title: 'Yashil balans', rows: () => jadval, free: true } }] }, {}, true);
  it('reja ramkasi jadval va belgilardan keyin boshlanadi, varaq enining kamida yarmini egallaydi; uzun nom oʻraladi, hech narsa yoʻqolmaydi', () => {
    for (const fmt of fam.formats) {
      const A = buildAlbum({ fam, fmt, pal: 'arch', mats }), pg = A.pages.find(p => p.fill.page.id === 'la-plan-t')!; expect(pg, fmt).toBeTruthy();
      const J = pg.cells.find(c => c.el === 'p:yashilbal')!.r, R = pg.cells.find(c => c.el === 'p:plan:yashil')!.r;
      const L = planWithLegend(belgi as never, R, pg.fr.u, { w: J.w, h: J.y - R.y });
      expect(L.plan.x, fmt).toBeGreaterThanOrEqual(J.x + J.w); expect(L.plan.w / pg.fr.W, fmt).toBeGreaterThan(0.7);
      expect(L.legend!.y + L.legend!.h, fmt).toBeLessThanOrEqual(J.y);
      const matn = pg.svg.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
      for (const t of ['Yashil dahalar', '16,02', '100,0', '92-band)', 'uchastkalarisiz)']) expect(matn, `${fmt} ${t}`).toContain(t);
      expect(matn, fmt).not.toContain('… +'); expect(pg.svg, fmt).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});

describe('«Loyiha albomi»: hamma reja bir ramkada va bir masshtabda', () => {
  const fam = LAYOUTS.families.find(f => f.id === 'la')!;
  const reja = (id: string, legend?: { type: string; fill: string; label: string }[]): PlanSrc => ({ id, name: id, on: true, get: () => ({ svg: '<g/>', vb: [0, 0, 310, 200], w: 310, h: 200, scale: 5000, ...(legend ? { legend } : {}) }) });
  const qisqa = [{ type: 'fill', fill: '#abc', label: 'Suv' }], uzun = [{ type: 'fill', fill: '#abc', label: 'Qurib boʻlmaydigan joy (cheklov obyekti, elektr uzatish liniyasining muhofaza zonasi)' }];
  it('uzun yozuvli belgilar ramkani toraytirmaydi — yozuv oʻraladi, masshtab 1:5 000 da qoladi', () => {
    const mats = projectMaterials({ plans: [reja('p:plan:bosh', qisqa), reja('p:plan:cheklov', uzun)] }, {}, true);
    const A = buildAlbum({ fam, fmt: 'A3L', pal: 'arch', mats }), M = ['p:plan:bosh', 'p:plan:cheklov'].map(id => A.pages.find(p => p.cells.some(c => c.el === id))!);
    const rm = M.map(p => /M 1:[\d\s ]+\d/.exec(p.svg.replace(/<[^>]*>/g, ' '))![0].replace(/\s/g, ' '));
    expect(rm).toEqual(['M 1:5 000', 'M 1:5 000']);
    const ramka = M.map(p => /<svg (x="[^"]*" y="[^"]*" width="[^"]*" height="[^"]*") viewBox/.exec(p.svg)![1]); expect(ramka[0]).toBe(ramka[1]);
  });
  it('belgisi yoʻq reja butun katakni oladi', () => {
    const r = { x: 0, y: 0, w: 390, h: 225 }; expect(planWithLegend(undefined, r, 1, { w: 60, h: 225 }).plan).toEqual(r);
    expect(planWithLegend(undefined, r, 1, { w: 60, h: 90 }).plan.x).toBeGreaterThanOrEqual(60);   // pastida jadval bor
  });
});
