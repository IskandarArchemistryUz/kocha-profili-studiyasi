/** Eskizlar (09.12.2026): bitta uchastkada bir nechta bosh reja varianti — core/eskiz.ts */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON, exportJSON } from '../../src/storage/db';
import { migrate } from '../../src/core/doc';
import { derive } from '../../src/core/derive';
import { addEskiz, switchEskiz, deleteEskiz, renameEskiz, setBaseEskiz, openBase, eskizRows, hasEskizlar, ESKIZ_MAX } from '../../src/core/eskiz';

const mu = () => importJSON(fs.readFileSync('tests/fixtures/etalon/etalon-mu.archemistry.json', 'utf8'), () => 'p_test');
const gfa = (d: ReturnType<typeof mu>) => derive(d).gfa;

describe('eskizlar', { timeout: 60000 }, () => {
  it('eskizsiz hujjat — bitta qator, oʻzgarishsiz', () => {
    const d = mu();
    expect(hasEskizlar(d)).toBe(false);
    const r = eskizRows(d);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ name: 'Eskiz A', active: true, base: true, buildings: d.buildings.length });
  });

  it('toza eskiz: uchastka qoladi, binolar yoʻq; qaytib oʻtganda A toʻliq tiklanadi', () => {
    const d = mu(), g0 = gfa(d);
    const b = addEskiz(d, 'toza', { gfa: g0 });
    expect(b.eskizlar).toHaveLength(2);
    expect(b.buildings).toHaveLength(0);
    expect(b.streets).toHaveLength(0);
    expect(b.site).toBe(d.site);
    expect(b.context).toBe(d.context);
    expect(eskizRows(b).map(r => [r.name, r.active, r.base])).toEqual([['Eskiz A', false, true], ['Eskiz B', true, false]]);
    expect(eskizRows(b)[0].kpi?.gfa).toBe(g0);
    const a = switchEskiz(b, b.eskizlar![0].id);
    expect(a.buildings.length).toBe(d.buildings.length);
    expect(a.streets.length).toBe(d.streets.length);
    expect(gfa(a)).toBeCloseTo(g0, 6);
    // faol eskizning data si saqlanmaydi (ikki nusxa boʻlmaydi), B niki — saqlanadi
    expect(a.eskizlar![0].data).toBeUndefined();
    expect(a.eskizlar![1].data).toBeDefined();
  });

  it('nusxa: bir xil hisob; nusxadagi oʻzgarish asl eskizga tegmaydi', () => {
    const d = mu(), g0 = gfa(d);
    const c = addEskiz(d, 'nusxa');
    expect(gfa(c)).toBeCloseTo(g0, 6);
    const c2 = { ...c, buildings: c.buildings.slice(1) };
    const back = switchEskiz(c2, c2.eskizlar![0].id);
    expect(gfa(back)).toBeCloseTo(g0, 6);
    const again = switchEskiz(back, back.eskizlar![1].id);
    expect(again.buildings.length).toBe(d.buildings.length - 1);
  });

  it('umumiy sozlamalar (seysmiklik, hudud) — faol eskizdan; eskizga xoslari — oʻziniki', () => {
    const d = mu();
    const b = addEskiz(d, 'nusxa');
    const b2 = { ...b, settings: { ...b.settings, seismic: 9, aptMix: [10, 20, 30, 40] as [number, number, number, number] } };
    const a = switchEskiz(b2, b2.eskizlar![0].id);
    expect(a.settings.seismic).toBe(9);
    expect(a.settings.aptMix).toEqual(d.settings.aptMix);
    const bb = switchEskiz(a, a.eskizlar![1].id);
    expect(bb.settings.aptMix).toEqual([10, 20, 30, 40]);
  });

  it('mavjud yoʻllar tahriri — eskizga xos', () => {
    const d = mu();
    const b = addEskiz(d, 'nusxa');
    const b2 = { ...b, removedRoads: [111, 222], roadEdits: [{ id: 333, parts: [[[69.2, 41.3], [69.21, 41.31]]] as [number, number][][] }] };
    const a = switchEskiz(b2, b2.eskizlar![0].id);
    expect(a.removedRoads ?? []).toEqual(d.removedRoads ?? []);
    expect(a.roadEdits ?? []).toEqual(d.roadEdits ?? []);
    const bb = switchEskiz(a, a.eskizlar![1].id);
    expect(bb.removedRoads).toEqual([111, 222]);
    expect(bb.roadEdits?.[0].id).toBe(333);
    // toza eskiz — mavjud yoʻllar asl holida
    const t = addEskiz(bb, 'toza');
    expect(t.removedRoads).toBeUndefined();
    expect(t.roadEdits).toBeUndefined();
  });

  it('maydonchalar (relyef tahriri) — eskizga xos, toposyomka — umumiy', () => {
    const d = mu();
    const b = addEskiz(d, 'nusxa');
    const pad = { id: 'pad_x1', ring: [[69.2, 41.3], [69.201, 41.3], [69.201, 41.301]] as [number, number][], z: 500, slope: 2 };
    const b2 = { ...b, pads: [pad] };
    const a = switchEskiz(b2, b2.eskizlar![0].id);
    expect(a.pads).toBeUndefined();
    const bb = switchEskiz(a, a.eskizlar![1].id);
    expect(bb.pads?.[0].id).toBe('pad_x1');
    expect(addEskiz(bb, 'toza').pads).toBeUndefined();
  });

  it('fayl va migrate orqali saqlanadi', () => {
    const d = addEskiz(addEskiz(mu(), 'nusxa'), 'toza');
    const back = migrate(JSON.parse(exportJSON(d)).project);
    expect(back.eskizlar?.map(e => e.name)).toEqual(d.eskizlar!.map(e => e.name));
    expect(back.eskizActive).toBe(d.eskizActive);
    expect(back.eskizBase).toBe(d.eskizBase);
    const a = switchEskiz(back, back.eskizlar![0].id);
    expect(a.buildings.length).toBe(mu().buildings.length);
    // buzuq roʻyxat — eskizlarsiz ochiladi
    const bad = migrate({ ...JSON.parse(exportJSON(d)).project, eskizActive: 'yoq' });
    expect(bad.eskizlar).toBeUndefined();
  });

  it('nom, asosiy, oʻchirish, ochilishda asosiy, chegara', () => {
    let d = addEskiz(mu(), 'toza');
    const [A, B] = d.eskizlar!;
    d = renameEskiz(d, B.id, '  Minoralar  ');
    expect(d.eskizlar![1].name).toBe('Minoralar');
    // nom roʻyxatdagi harf bilan bir xil: B qayta nomlangan boʻlsa ham uchinchisi — «Eskiz C» (C harfi ostida)
    expect(addEskiz(d, 'toza').eskizlar![2].name).toBe('Eskiz C');
    d = setBaseEskiz(d, B.id);
    expect(eskizRows(d)[1].base).toBe(true);
    const away = switchEskiz(d, A.id);
    expect(openBase(away).eskizActive).toBe(B.id);
    expect(deleteEskiz(d, B.id)).toBe(d);   // faol eskiz oʻchmaydi
    const one = deleteEskiz(away, B.id);
    expect(one.eskizlar).toBeUndefined();
    expect(one.buildings.length).toBe(mu().buildings.length);
    let m = mu();
    for (let i = 1; i < ESKIZ_MAX; i++) m = addEskiz(m, 'toza');
    expect(m.eskizlar).toHaveLength(ESKIZ_MAX);
    expect(() => addEskiz(m, 'toza')).toThrow();
  });
});
