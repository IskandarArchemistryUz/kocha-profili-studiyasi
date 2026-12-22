import { describe, it, expect } from 'vitest';
import { familyById, paginate, tryFill, type Material } from '../../src/chizmadon/autolayout';
import { STD_SCALES, snapK } from '../../src/chizmadon/model';
import { planWithLegend, fitMap, projectMaterials } from '../../src/chizmadon/materials';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { apply } from '../../src/core/commands';
import { cutSheet } from '../../src/core/streetcutsvg';
import { sheetSvg, SHEET_DEFAULT, type SheetCtx, type SheetOpts } from '../../src/core/sheet';

/**
 * 22.12 (albom tahlili, 3-qadam — yagona sahifa qolipi, prototip):
 *  · reja ramkaning ~35 % ini egallardi (1:10 000) — standart qatorga 1:7 500 qoʻshiladi, 69 ga hudud A3 da 1:7 500 da chiqadi;
 *  · keng katakda shartli belgilar chap ustunda, tepadan (oldin oʻng-pastki burchakda);
 *  · albomning oʻz sahifalari (Qisqa xulosa, Joylashuv, Koʻrsatkichlar…) boshqa varaqlar kabi sarlavha, raqam va pastki satr bilan;
 *    boshqa xizmatdan kelgan tayyor varaq (Joyshunos, Koʻchasoz) — oʻz ramkasi bilan, avvalgidek.
 */
const M = (o: Partial<Material> & Pick<Material, 'id' | 'role'>): Material => ({ name: o.id, title: o.id, visible: true, accent: null, scale: 1, render: () => '<g/>', ...o });

describe('Albom qolipi 22.12', () => {
  it('masshtab: 1:6 900 ga sigʻadigan reja 1:7 500 da chiqadi (oldin 1:10 000)', () => {
    expect(STD_SCALES).toContain(7500);
    const scale0 = 1000, k = scale0 / 6900;
    expect(Math.round(scale0 / snapK(scale0, k))).toBe(7500);
    expect(Math.round(scale0 / snapK(scale0, scale0 / 9000))).toBe(10000);   // 1:9 000 — keyingi standart 1:10 000, avvalgidek
  });
  it('keng katak: shartli belgilar chap ustunda, tepadan; reja oʻngda, katak oxirigacha', () => {
    const r = { x: 10, y: 20, w: 380, h: 220 };
    const L = planWithLegend([{ type: 'fill', fill: '#e0b080', label: '6–9 qavat' }, { type: 'line', stroke: '#c00', label: 'Qizil chiziqlar' }], r, 1);
    expect(L.legend).not.toBeNull();
    expect(L.legend!.x).toBe(r.x); expect(L.legend!.y).toBe(r.y);
    expect(L.plan.x).toBeGreaterThan(L.legend!.x + L.legend!.w);
    expect(L.plan.x + L.plan.w).toBeCloseTo(r.x + r.w, 6);
    expect(L.plan.h).toBe(r.h);
  });
  it('albomning oʻz sahifalari — umumiy sarlavha va raqam bilan («Albom sahifasi»), kelgan tayyor varaq — oʻz ramkasi bilan', () => {
    const fam = familyById('la');
    const PG = paginate(fam, [M({ id: 'p:page:a:xul', role: 'page' }), M({ id: 'p:page:a:pul', role: 'page' }), M({ id: 'i:r1', role: 'page' })]);
    const on = (id: string) => PG.pages.find(p => [...p.assign.values()].some(e => e.id === id))!.page;
    for (const id of ['p:page:a:xul', 'p:page:a:pul']) { expect(on(id).id, id).toBe('la-sahifa'); expect(on(id).chrome, id).not.toBe(false); }
    expect(on('i:r1').id).toBe('la-page'); expect(on('i:r1').chrome).toBe(false);
    // sahifa katagi — reja varagʻi katagi bilan bir xil (ramkalar bir chiziqda)
    const plan = fam.pages.find(p => p.id === 'la-plan')!.slots[0], sah = on('p:page:a:pul').slots[0];
    expect([sah.c, sah.r, sah.cs, sah.rs]).toEqual([plan.c, plan.r, plan.cs, plan.rs]);
  });
});

/**
 * 22.12 (egasi: «boshqa nuqsonlar yoʻqmi? tekshirdingmi?» — 70 varaq qayta tekshirildi):
 *  A. albomning oʻz sahifasida varaq sarlavhasi ostida ikkinchi ramka paydo boʻlardi;
 *  B. chap ustundagi belgilar mayda (1,9 mm);
 *  C/D. akso ramkasi belgili va belgisiz varaqda har xil, fon ramkani toʻldirmasdi;
 *  1. maktab kvartali chegarasidagi har nuqta alohida belgi (30 ta) boʻlib chiqardi;
 *  3. koʻcha profilida tor qismlar nomi qoʻshilib ketardi («yashilavtoturargoh»);
 *  4. «Hudud va iqlim»da tartib Davlat → Tuman → Viloyat edi.
 */
describe('Albom qayta tekshiruvi 22.12', () => {
  const r = { x: 10, y: 20, w: 380, h: 220 };
  const legend = [{ type: 'fill', fill: '#e0b080', label: '1–3 qavat' }, { type: 'fill', fill: '#c07040', label: '10–16 qavat' }];
  it('A. albom sahifasi katak ramkasisiz chiziladi, reja esa ramkali qoladi', () => {
    const src = { svg: '<g/>', vb: [0, 0, 100, 58] as [number, number, number, number], w: 100, h: 58, contain: true };
    expect(fitMap('a', src, r, 'Reja')).toContain('stroke="#141414"');
    expect(fitMap('b', { ...src, frame: false }, r, 'Sahifa')).not.toContain('stroke="#141414"');
  });
  it('B. chap ustundagi belgilar 1,3 marta yirikroq (pastga tushgan belgilar — avvalgi oʻlchamda)', () => {
    const L = planWithLegend(legend, r, 1);
    expect(L.legend!.x).toBe(r.x); expect(L.lay!.u).toBeCloseTo(1.3, 6);
    const tall = planWithLegend(legend, { x: 0, y: 0, w: 120, h: 260 }, 1);
    expect(tall.legend!.y).toBeGreaterThan(0); expect(tall.lay!.u).toBe(1);
  });
  it('C/D. aksonometriya katakni toʻliq toʻldiradi, belgilar rasm ustida chap-yuqorida — belgili va belgisiz akso ramkasi bir xil', () => {
    const vb = [0, 0, 320, 200] as [number, number, number, number], img = '<image href="x.png" width="320" height="200"/>';
    const src = { plans: [
      { id: 'p:axo:qavatlilik', name: 'Akso 1', on: true, role: 'axon', get: () => ({ svg: img, vb, w: 320, h: 200, contain: true, legend }) },
      { id: 'p:axo:oq', name: 'Akso 2', on: true, role: 'axon', get: () => ({ svg: img, vb, w: 320, h: 200, contain: true }) },
    ] } as unknown as Parameters<typeof projectMaterials>[0];
    const mats = projectMaterials(src, {}, true), draw = (id: string) => mats.find(m => m.id === id)!.render!(r, { u: 1, P: {} } as never, false);
    const box = (svg: string) => svg.match(/<svg x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/)!.slice(1).map(Number);
    const a = draw('p:axo:qavatlilik'), b = draw('p:axo:oq');
    expect(box(a)).toEqual([r.x, r.y, r.w, r.h]); expect(box(b)).toEqual(box(a));
    expect(a).toMatch(/preserveAspectRatio="xMidYMid slice"/);
    expect(a).toMatch(/<rect x="12" y="22" [^>]*fill-opacity="\.93"/);   // belgilar qutisi katak ichida, chetdan 2u
    expect(b).not.toMatch(/fill-opacity="\.93"/);
  });
  it('1. xizmat obyekti varaqda bitta belgi: chegaradagi 30 nuqta — radius uchun, belgi — markazda', () => {
    const p = blankProject('Sinov'), fr = frame(p.origin);
    p.site = { rings: [[[-300, -300], [300, -300], [300, 300], [-300, 300]].map(q => fr.toGeo(q as XY))] };
    const ring = Array.from({ length: 30 }, (_, i) => [Math.cos(i / 30 * Math.PI * 2) * 60, Math.sin(i / 30 * Math.PI * 2) * 60] as XY);
    const ctx: SheetCtx = { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [], svc: [{ id: 'maktab', name: 'Maktab', r: 500, rTxt: '500 m', share: 1, segs: [], src: ring, obj: [[0, 0]], dem: [] }] };
    const o: SheetOpts = { ...SHEET_DEFAULT, kind: 'xizmat', svc: 'maktab', show: { ...SHEET_DEFAULT.show } };
    const svg = sheetSvg(p, ctx, o).svg, i = svg.indexOf('id="Xizmat_obyektlari"'), g = svg.slice(i, svg.indexOf('</g>', i));
    expect((g.match(/<circle /g) ?? []).length).toBe(1);
  });
  it('3. koʻcha profili: tor qismlar nomlari ustma-ust tushmaydi (20 m: trotuar, yashil 1,5, avtoturargoh…)', () => {
    let d: Project = blankProject(); const fr = frame(d.origin), G = (x: number, y: number) => fr.toGeo([x, y]);
    d = { ...d, streets: [{ id: 's1', axis: [G(0, 0), G(200, 0)], profile: 'turar-20' }] };
    d = apply(d, { type: 'setCuts', cuts: [{ id: 'c1', street: 's1', t: 100, label: 'A' }] });
    const body = cutSheet(d, 'c1', s => s, 380, 250).body(0, 0, 380, 250);
    const names = [...body.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="2.5" text-anchor="middle" fill="#55524b">([^<]+)<\/text>/g)]
      .map(m => ({ x: +m[1], y: +m[2], hw: m[3].length * 2.5 * 0.26, t: m[3] }));
    expect(names.length).toBe(7);
    for (const a of names) for (const b of names) if (a !== b && a.y === b.y) expect(Math.abs(a.x - b.x), `${a.t} × ${b.t}`).toBeGreaterThan(a.hw + b.hw);
  });
  it('4. «Hudud va iqlim»: kichik joylashuv kataklari chapdan oʻngga — Viloyat, keyin Tuman', () => {
    const fam = familyById('la'), page = fam.pages.find(p => p.id === 'la-site')!;
    const f = tryFill(page, [M({ id: 'loc0', role: 'locator', level: 0 }), M({ id: 'loc1', role: 'locator', level: 1 }), M({ id: 'loc2', role: 'locator', level: 2 })], fam);
    const at = (c: number) => { const k = page.slots.findIndex(q => q.role !== 'title' && q.c === c && q.r === 0); return f.assign.get(k)?.id; };
    expect([at(0), at(6), at(9)]).toEqual(['loc0', 'loc1', 'loc2']);
  });
});
