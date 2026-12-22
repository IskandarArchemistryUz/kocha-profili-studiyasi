/**
 * Qabul testlari (22.12.2026): joylar bitta manbadan sanaladi — izoh, chizma, talab va tushum bir xil songa tayanadi.
 * Sabab (22.12 tekshiruvi, 40 misol): izoh chizmaga 36 tasida mos emas; `garage.need` 1–2 tasida toʻgʻri; tushum hisobi 16 tasida chizmada
 * yoʻq 2 918 joyni qoʻshgan; 16 tasida joylar talabdan ≥ 1,3 barobar koʻp, ogohlantirish yoʻq.
 * Meʼyor: ShNQ 2.07.01-23, 407-band, 29-jadval (talab); SHNQ 2.05.07-24, 37-band (rampalar).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { fitGarage, garageNotes, type GarageAsk } from '../../src/core/garagefit';
import { inset, generate, DEFAULT_GEN } from '../../src/core/generator';
import { derive, groupParkingParts } from '../../src/core/derive';
import { sizeGarage } from '../../src/core/garagedoc';
import { feasQuantities, tikPark } from '../../src/core/cost';
import { blankProject, type Project } from '../../src/core/doc';
import { importJSON } from '../../src/storage/db';
import { apply } from '../../src/core/commands';
import { frame, type XY } from '../../src/core/geo';
import { sumNeed } from '../../src/core/parking';

const R = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const area = (r: XY[]) => Math.abs(r.reduce((t, p, i) => t + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0)) / 2;
const ask = (A: XY[], need: number, x: Partial<GarageAsk> = {}): GarageAsk => ({ kind: 'yer_osti', A, mod: 'p90', levels: 1, need, fit: true, opts: () => ({ entry: { at: [A[0][0] + 20, A[0][1] + 0.3], dir: -Math.PI / 2 } }), ...x });
/** hovlisi ochiq kvartal: ikki qator uy va lift-zina tugunlari */
const ROWS = [R(10, 10, 70, 25), R(90, 10, 150, 25), R(10, 75, 70, 90), R(90, 75, 150, 90)];
const CORES = ROWS.flatMap(b => [0.25, 0.75].map(k => { const x = b[0][0] + (b[1][0] - b[0][0]) * k, y = (b[0][1] + b[2][1]) / 2; return R(x - 3, y - 2.5, x + 3, y + 2.5); }));

describe('garaj hajmi: bitta hisob (fitGarage)', () => {
  for (const need of [120, 260, 400, 700]) it(`talab ${need}: qoplanadi, ortiqcha 20 % dan oshmaydi, izohdagi son chizmadagi bilan bir xil`, () => {
    const A = R(0, 0, 160, 100), f = fitGarage(ask(A, need, { opts: () => ({ entry: { at: [40, 0.3], dir: -Math.PI / 2 }, blds: ROWS, bldCores: CORES, seismic: 8 }) }), inset)!;
    expect(f.spaces).toBe(f.P.stalls.length * f.levels);
    expect(f.spaces).toBeGreaterThanOrEqual(need);
    expect(f.spaces / need).toBeLessThan(1.2);
    for (const p of f.ring) { expect(p[0]).toBeGreaterThan(-0.01); expect(p[0]).toBeLessThan(160.01); expect(p[1]).toBeGreaterThan(-0.01); expect(p[1]).toBeLessThan(100.01); }
    const n = garageNotes(f, { kvartiralar: need }).join('\n');
    expect(n).toContain(`: ${f.spaces} joy — ${f.levels} sath × ${f.P.stalls.length} joy`);
    expect(n).toContain(`Talab: ${need} joy (29-jadval: xonadonlar ${need})`);
    expect(n).not.toMatch(/Yetishmaydi|Ortiqcha/);
  }, 20_000);
  it('talab katta: toʻliq kontur, koʻpi bilan 4 sath, kamomad izohda aniq son bilan', () => {
    const A = R(0, 0, 70, 50), f = fitGarage(ask(A, 900), inset)!;
    expect(f.levels).toBeLessThanOrEqual(4); expect(area(f.ring)).toBeCloseTo(area(A), 0);
    expect(f.spaces).toBeLessThan(900);
    expect(garageNotes(f, { kvartiralar: 900 }).join('\n')).toContain(`Yetishmaydi: ${900 - f.spaces} joy`);
  }, 20_000);
  it('ichki rampa sigʻmasa: pastki sathga yoʻl yoʻq — garaj bitta sathli, izohda aytiladi', () => {
    const A = R(0, 0, 44, 17.6), f = fitGarage(ask(A, 60, { opts: () => ({ entry: { at: [2.5, 0.3], dir: -Math.PI / 2 } }) }), inset)!;
    expect(f.levels).toBe(1); expect(f.spaces).toBe(f.P.stalls.length);
    expect(garageNotes(f, { kvartiralar: 60 }).join('\n')).toMatch(/bitta sath/);
  }, 20_000);
  it('stilobat: kontur va qavatlar oʻzgarmaydi; talabdan ≥ 1,3 barobar koʻp boʻlsa ogohlantiradi', () => {
    const A = R(0, 0, 160, 100), f = fitGarage(ask(A, 150, { kind: 'stilobat', levels: 2, fit: false }), inset)!;
    expect(f.ring).toEqual(A); expect(f.levels).toBe(2); expect(f.spaces).toBeGreaterThan(1.3 * 150);
    expect(f.P.rampList.filter(r => r.kind === 'kocha')).toEqual([]);
    const n = garageNotes(f, { kvartiralar: 150 }).join('\n');
    expect(n).toContain(`Ortiqcha: talabdan ${f.spaces - 150} joy koʻp`);
  }, 20_000);
  it('generator ham shu hisobdan: joylar soni, sathlar va izoh bir xil', () => {
    const r = generate(R(0, 0, 160, 120), { ...DEFAULT_GEN, typology: 'qatorlar', parking: 'yer_osti', parkNorm: true }, 3, { aptNet: 65, netToGross: 0.75 }), p = r.parking!;
    expect(p.spaces).toBe(p.stalls!.length * p.levels);
    expect(p.spaces).toBeGreaterThanOrEqual(p.need!); expect(p.spaces / p.need!).toBeLessThan(1.3);
    expect(r.notes.join('\n')).toContain(`: ${p.spaces} joy — ${p.levels} sath × ${p.stalls!.length} joy`);
  }, 20_000);
});

describe('talab: panel va garaj bir xil sondan', () => {
  const mk = (two = true) => {
    let d = blankProject('t'); const fr = frame(d.origin), ring = (r: XY[]) => r.map(fr.toGeo);
    const row = (x: number, use: string, nonRes: number) => [0, 40].map(y => ({ footprint: ring(R(x, y, x + 30, y + 15)), floors: 9, nonRes, use, kind: 'oddiy' }));
    d = apply(d, { type: 'replaceGroup', grp: 'g1', sections: row(0, 'turar', 1), garage: null } as never);
    if (two) d = apply(d, { type: 'replaceGroup', grp: 'g2', sections: [...row(100, 'turar', 0), ...row(140, 'ofis', 0)], garage: null } as never);
    return d;
  };
  it('bitta dahali loyihada daha talabi = loyiha talabi (derive.parkingReq)', () => {
    const d = mk(false), T = derive(d); expect(T.parkingReq).toBeGreaterThan(50);
    expect(groupParkingParts(d, 'g1')).toEqual(T.parkingParts);
  }, 30_000);
  it('bir nechta dahada har biri oʻz binolaridan; yigʻindisi loyiha talabi (yaxlitlash farqi bilan)', () => {
    const d = mk(), a = groupParkingParts(d, 'g1'), b = groupParkingParts(d, 'g2'), T = derive(d);
    expect(a.ofis).toBe(0); expect(b.ofis).toBe(T.parkingParts.ofis);
    expect(sumNeed(a)).toBeGreaterThan(0); expect(sumNeed(a) + sumNeed(b)).toBeGreaterThanOrEqual(T.parkingReq); expect(sumNeed(a) + sumNeed(b)).toBeLessThanOrEqual(T.parkingReq + 4);
  }, 30_000);
  it('toʻrt dahali etalon loyihada ham (maktab, MTM va park talabisiz)', () => {
    const d = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8') as string, () => 'e'), T = derive(d), own = ['kvartiralar', 'ofis', 'savdo', 'xizmat', 'mehmonxona', 'poliklinika'].reduce((t, k) => t + (T.parkingParts[k] ?? 0), 0);
    const all = [...new Set(d.buildings.map(b => b.gen!.grp))].reduce((t, g) => t + sumNeed(groupParkingParts(d, g)), 0);
    expect(all).toBeGreaterThanOrEqual(own); expect(all).toBeLessThanOrEqual(own + 8);
  }, 30_000);
});

describe('tushum: chizmada yoʻq joy hisobga kirmaydi', () => {
  const doc = (stalls: number | null) => {
    let d = blankProject('t'); const fr = frame(d.origin), ring = (r: XY[]) => r.map(fr.toGeo);
    d = apply(d, { type: 'replaceGroup', grp: 'g1', sections: [0, 40, 80].flatMap(y => [0, 40, 80].map(x => ({ footprint: ring(R(x, y, x + 30, y + 15)), floors: 12, nonRes: 0, use: 'turar', kind: 'oddiy' }))),
      garage: { kind: 'yer_osti', ring: ring(R(-5, -5, 115, 100)), levels: 2, spaces: 2 * (stalls ?? 200), ...(stalls != null ? { stalls: Array.from({ length: stalls }, (_, i) => ring(R(i % 40 * 2.5, Math.floor(i / 40) * 12, i % 40 * 2.5 + 2.5, Math.floor(i / 40) * 12 + 5.5))) } : {}) } } as never);
    return d;
  };
  it('joylari chizilgan garaj: hisobdagi joylar = chizilgan joylar', () => {
    const d = doc(210), D = derive(d);
    expect(tikPark(d, D).drawn).toBe(420);
    for (const mode of [undefined, 'tia'] as const) { const x = { ...d, settings: { ...d.settings, cost: { ...(d.settings.cost ?? {}), ...(mode ? { mode } : { mode: undefined }) } } } as Project; expect(feasQuantities(x, D).park).toBeLessThanOrEqual(420); }
  }, 30_000);
  it('joylari chizilmagan (eski) loyihada — avvalgidek maydon ÷ 33 m²', () => {
    const d = doc(null), D = derive(d); expect(tikPark(d, D).drawn).toBe(Math.floor(120 * 105 * 2 / 33));
  }, 30_000);
});

describe('hujjatdagi garaj: yakuniy binolar, haqiqiy lift tugunlari va kirish bilan (sizeGarage)', () => {
  /** 160 × 110 m daha, janubda koʻcha, ikki qatorda toʻrt uy */
  const mk = (kind: 'yer_osti' | 'stilobat', floors = 9) => {
    let d = blankProject('t'); const fr = frame(d.origin), ring = (r: XY[]) => r.map(fr.toGeo), st = kind === 'stilobat';
    d = apply(d, { type: 'addStreet', axis: ring([[-60, -14], [220, -14]]), profile: 'otish-8' } as never);
    d = apply(d, { type: 'replaceGroup', grp: 'g1', sections: [...(st ? [{ footprint: ring(R(6, 6, 154, 104)), floors: 1, nonRes: 1, use: 'avtoturargoh', kind: 'stilobat' }] : []), ...[[10, 12], [90, 12], [10, 82], [90, 82]].map(([x, y]) => ({ footprint: ring(R(x, y, x + 60, y + 15)), floors, nonRes: 0, use: 'turar', kind: 'oddiy', ...(st ? { z0: 1 } : {}) }))],
      garage: { kind, ring: ring(R(3, 3, 157, 107)), levels: 1, spaces: 0, need: 999 } } as never);
    return { d, fr };
  };
  for (const [kind, floors] of [['yer_osti', 9], ['yer_osti', 16], ['stilobat', 9]] as const) it(`${kind}, ${floors} qavat: talab — panel bilan bir xil, joylar — chizmadan, kirish belgisi — rampa ogʻzida`, () => {
    const { d, fr } = mk(kind, floors), g = d.garages[0], S = sizeGarage(d, g, { A: g.ring.map(fr.toLocal), levels: 1, fit: kind === 'yer_osti' })!, D = derive(d), P = S.patch!;
    expect(P.need).toBe(D.parkingReq);
    expect(P.spaces).toBe(P.stalls!.length * P.levels!);
    expect(S.notes.join('\n')).toContain(`: ${P.spaces} joy — ${P.levels} sath × ${P.stalls!.length} joy`);
    if (kind === 'yer_osti') { expect(P.spaces!).toBeGreaterThanOrEqual(D.parkingReq); expect(P.spaces! / D.parkingReq).toBeLessThan(1.3); }
    const e = P.entries!.find(x => x.kind === 'rampa')!, at = fr.toLocal(e.at);
    // yer ostida — rampaning yuqori uchi; stilobatda — chetdagi darvoza
    const d0 = kind === 'yer_osti' ? Math.min(...P.ramps!.flatMap(q => { const L = q.map(fr.toLocal); return L.map((p, i) => { const n = L[(i + 1) % L.length]; return Math.hypot((p[0] + n[0]) / 2 - at[0], (p[1] + n[1]) / 2 - at[1]); }); })) : Math.min(...[at[0] - 3, 157 - at[0], at[1] - 3, 107 - at[1]].map(Math.abs));
    expect(d0).toBeLessThan(2);
    // hujjatga yozilgach — panel, chizma va talab bir xil
    const e2 = apply(d, { type: 'updateGarage', id: g.id, patch: P }), D2 = derive(e2);
    expect(e2.garages[0].need).toBe(D2.parkingReq); expect(D2.parkingProv).toBe(P.spaces);
  }, 60_000);
});

describe('hujjat: hisobdan keyin garaj izi va talabi yangilanadi', () => {
  it('removeGarage — reja chiqmagan garaj olinadi, binolar qoladi', () => {
    let d = blankProject('t'); const fr = frame(d.origin), ring = (r: XY[]) => r.map(fr.toGeo);
    d = apply(d, { type: 'replaceGroup', grp: 'g1', sections: [{ footprint: ring(R(0, 0, 30, 15)), floors: 9, nonRes: 0, use: 'turar', kind: 'oddiy' }], garage: { kind: 'yer_osti', ring: ring(R(-3, -3, 33, 12)), levels: 1, spaces: 0 } } as never);
    const e = apply(d, { type: 'removeGarage', id: d.garages[0].id } as never); expect(e.garages).toEqual([]); expect(e.buildings.length).toBe(1);
  });
  it('updateGarage — yer usti yer ostiga oʻtsa: eski reja olinadi, yangisi saqlanadi (92-band)', () => {
    let d = blankProject('t'); const fr = frame(d.origin), ring = (r: XY[]) => r.map(fr.toGeo), q = (x: number) => [ring(R(x, 0, x + 2.5, 5.5))];
    d = apply(d, { type: 'replaceGroup', grp: 'g1', sections: [{ footprint: ring(R(0, 0, 30, 15)), floors: 9, nonRes: 0, use: 'turar', kind: 'oddiy' }], garage: { kind: 'yer_usti', ring: ring(R(-10, -10, 90, 60)), levels: 1, spaces: 1, stalls: q(0), aisles: q(10), islands: q(20), trees: [fr.toGeo([21, 1])] } } as never);
    const e = apply(d, { type: 'updateGarage', id: d.garages[0].id, patch: { kind: 'yer_osti', stalls: q(40), ramps: q(50), spaces: 1 } } as never).garages[0];
    expect(e.kind).toBe('yer_osti'); expect(e.stalls).toEqual(q(40)); expect(e.ramps).toEqual(q(50)); for (const k of ['aisles', 'islands', 'trees'] as const) expect(e[k], k).toBeUndefined();
  });
  it('updateGarage — ring va need', () => {
    let d = blankProject('t'); const fr = frame(d.origin), ring = (r: XY[]) => r.map(fr.toGeo);
    d = apply(d, { type: 'replaceGroup', grp: 'g1', sections: [{ footprint: ring(R(0, 0, 30, 15)), floors: 9, nonRes: 0, use: 'turar', kind: 'oddiy' }], garage: { kind: 'yer_osti', ring: ring(R(-10, -10, 90, 60)), levels: 1, spaces: 0, need: 300 } } as never);
    const r2 = ring(R(-10, -10, 60, 60)), e = apply(d, { type: 'updateGarage', id: d.garages[0].id, patch: { ring: r2, need: 143 } });
    expect(e.garages[0].ring).toEqual(r2); expect(e.garages[0].need).toBe(143); expect(d.garages[0].need).toBe(300);
  });
});
