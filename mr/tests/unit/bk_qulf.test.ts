/**
 * Qulf (24.12.2026, egasi: «binokordan qaytgandan keyin unga qulf qoʻyib qoʻyish kerak, oʻzgarib ketmasligi uchun»).
 * Binokordan qaytgan binoning oʻlchami, shakli va qavatlari qulf ochilmaguncha oʻzgarmaydi; surish va burish ochiq.
 */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Building, Project } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { bkQulf, bkShakl, bkTozala, type Bk } from '../../src/core/bkshakl';
import { bkPaket, bkNatija, bkQabul } from '../../src/core/binokor';
import { frame, type XY } from '../../src/core/geo';
import { Store } from '../../src/core/store';
import { hisob, qur } from '../../src/agent/buyruq/yadro';
import { boshQulf } from '../../src/agent/buyruq/holat';
import type { AmalX, Qulf } from '../../src/agent/buyruq/tur';

const etalon: Project = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const y = { v: 1, q: [[1, 400, 0, 0, 0, 0, 0], [6, 300, 0, 0, 0, 0, 4]], k: [[0, 0, 3000, 0, 3000, 1500]], t: [[]], b: [[]], p: [], c: ['#cccccc'], r: { p: 60, o: 2200, c: 0, e: [] }, s: { um: 3000, xon: 24, savdo: 0 } };
const b0 = etalon.buildings.find(b => bkPaket(etalon, b, null, 'B', 1))!, p = bkPaket(etalon, b0, null, 'B', 1)!;
const N = bkNatija({ v: 1, id: p.id, p: p.p, b: p.b, y, i: p.i, dir: p.dir, L: p.L, B: p.B, lsh: p.lsh, x: 0, y0: 0, dx: 0, dy: 0, h1: 4000, h: 3000, iz: 'abc.1', t: 2 })!;
const D = apply(etalon, { type: 'updateBuilding', id: b0.id, patch: bkQabul(etalon, b0, N)! });
const fr = frame(D.origin), ol = (d: Project): Building => d.buildings.find(b => b.id === b0.id)!, loc = (b: Building): XY[] => b.footprint.map(fr.toLocal), upd = (d: Project, patch: Partial<Building>) => apply(d, { type: 'updateBuilding', id: b0.id, patch });
const choz = (b: Building, k: number) => loc(b).map((q, _i, r): XY => [r[0][0] + (q[0] - r[0][0]) * k, r[0][1] + (q[1] - r[0][1]) * k]).map(fr.toGeo);
const korinadi = (b: Building) => !!bkShakl(b, loc(b));

describe('Binokordan qaytgan bino qulflangan', () => {
  it('qaytishi bilan qulflanadi, oddiy bino qulflanmaydi', () => { const b = ol(D); expect(korinadi(b)).toBe(true); expect(bkQulf(b, loc(b))).toBe(true); expect(bkQulf(b0, loc(b0))).toBe(false); });
  it('oʻlchami, qavati, terrasasi va qiya kesimi oʻzgarmaydi, qolgani oʻzgaradi', () => {
    const b = ol(D), t = ol(upd(D, { footprint: choz(b, 1.2), floors: b.floors + 3, nonRes: 0, gh: 6, tiers: [{ from: 3, inset: 2 }], mat: 'gisht' } as Partial<Building>));
    expect(t.footprint).toEqual(b.footprint); expect(t.floors).toBe(b.floors); expect(t.nonRes).toBe(b.nonRes); expect(t.gh).toBe(b.gh); expect(t.tiers).toBeUndefined(); expect(t.mat).toBe('gisht'); expect(korinadi(t)).toBe(true);
  });
  it('surish va burish ishlaydi', () => {
    const b = ol(D), r = loc(b), s = ol(upd(D, { footprint: r.map(q => fr.toGeo([q[0] + 12, q[1] - 7])) })), a = 0.4, bur = ol(upd(D, { footprint: r.map(q => fr.toGeo([q[0] * Math.cos(a) - q[1] * Math.sin(a), q[0] * Math.sin(a) + q[1] * Math.cos(a)])) }));
    expect(loc(s)[0][0] - r[0][0]).toBeCloseTo(12, 1); expect(bur.footprint).not.toEqual(b.footprint); for (const x of [s, bur]) { expect(korinadi(x)).toBe(true); expect(bkQulf(x, loc(x))).toBe(true); }
  });
  it('qulf ochilsa, oʻlcham oʻzgaradi; qayta qulflansa va Binokordan yana qaytsa, yopiladi', () => {
    const och = upd(D, { bk: { ...ol(D).bk!, och: 1 } }), b = ol(och); expect(bkQulf(b, loc(b))).toBe(false); expect(ol(upd(och, { floors: b.floors + 1 })).floors).toBe(b.floors + 1); expect(korinadi(ol(upd(och, { footprint: choz(b, 1.2) })))).toBe(false);
    const yana = bkQabul(och, b, { ...N, t: 3 })!; expect((yana.bk as Bk).och).toBeUndefined();
  });
  it('Binokordan yangi oʻlcham bilan qaytsa, qulf toʻsmaydi', () => { const q = bkQabul(D, ol(D), { ...N, L: N.L + 3000, t: 3 })!, t = ol(upd(D, q)); expect(t.bk!.L).toBe(N.L + 3000); expect(korinadi(t)).toBe(true); });
  it('qulfning ochiqligi loyihada saqlanadi', () => { const k = ol(D).bk!; expect(bkTozala({ ...k, och: 1 }, ol(D).footprint.length)!.och).toBe(1); expect('och' in bkTozala(k, ol(D).footprint.length)!).toBe(false); });
});

describe('Qulflangan bino: tarix va buyruq', () => {
  it('toʻsilgan oʻzgarish tarixga yozilmaydi va muharrirga aytiladi', () => {
    const s = new Store(D); let n = 0; s.tosildi = () => { n++; }; s.dispatch({ type: 'updateBuilding', id: b0.id, patch: { floors: 20 } }); expect(n).toBe(1); expect(s.canUndo).toBe(false); expect(s.doc).toBe(D);
    s.dispatch({ type: 'updateBuilding', id: b0.id, patch: { mat: 'gisht' } }); expect(n).toBe(1); expect(s.canUndo).toBe(true);
  });
  it('buyruq bilan ham oʻzgarmaydi, sababi aytiladi; surish ishlaydi', async () => {
    const asl = hisob(D, true), Q: Qulf = { ...boshQulf(), nuqta: [0, 0], bino: [b0.id] }, ber = (a: AmalX) => qur(asl, [a], Q).then(r => r.doc, (e: Error) => e.message);
    for (const a of [{ amal: 'qavat', tur: 'farq', n: 1 }, { amal: 'olcham', nima: 'uzunlik', tur: 'farq', m: -4 }, { amal: 'pogona', qavatdan: 4, m: 3 }, { amal: 'bol', soni: 2 }, { amal: 'birinchi_balandlik', m: 5 }] as AmalX[]) expect(await ber(a), a.amal).toMatch(/qulflangan: oʻlchami, shakli va qavatlari oʻzgarmaydi/);
    const r = await ber({ amal: 'korinish', material: 'gisht' }); expect(typeof r).toBe('object'); const x = await ber({ amal: 'sur', yon: 'shimol', m: 2 }); expect(typeof x === 'string' ? x : '').not.toMatch(/qulflangan/);
  }, 60_000);
});
