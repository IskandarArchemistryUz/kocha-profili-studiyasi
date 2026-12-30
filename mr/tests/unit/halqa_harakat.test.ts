import { describe, it, expect } from 'vitest';
import { blankProject, migrate, type Project, type RoundTransit } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { computePlan, computeWhole, pointIn } from '../../src/core/plan';
import { profileById } from '../../src/core/profiles';
import { Store } from '../../src/core/store';
import { endShapes } from '../../src/core/streetends';
import { projectStreetsGeo } from '../../src/scene/streets3d';

function fixture() {
  const doc = blankProject(), { toGeo } = frame(doc.origin);
  const ring = (ps: XY[]) => ps.map(toGeo);
  doc.site = { rings: [ring([[-100,-100],[100,-100],[100,100],[-100,100]])] };
  doc.streets = [
    { id: 'a', profile: 's-tramm', axis: ring([[-110,0],[110,0]]) },
    { id: 'b', profile: 's-r2b', axis: ring([[0,-110],[0,110]]) },
  ];
  doc.rounds = [{ id: 'r', at: doc.origin, r: 22, kind: 'katta' }];
  doc.zones = [{ id: 'z', at: toGeo([19,19]), use: 'turar' }];
  doc.parcels = [{ id: 'p', block: 'z', use: 'turar', rings: [ring([[0,0],[100,0],[100,100],[0,100]])] }];
  return doc;
}

const reload = (d: Project) => migrate(JSON.parse(JSON.stringify(d)));
const size = (d: Project) => Math.hypot(...endShapes(d)[0].outer[0]);

describe('Velohalqa, qizil chiziq va parsel', () => {
  for (const edit of ['parcel','street']) it('eski maydonni saqlaydi va qaytaradi — ' + edit, () => {
    const doc = fixture(), store = new Store(reload(doc));
    const area = computePlan(doc).corridorArea;
    store.dispatch({ type: 'rename', name: 'A' });
    expect(size(store.doc)).toBeCloseTo(24.5);
    expect(computePlan(store.doc).corridorArea).toBeCloseTo(area);
    const old = computePlan(doc).blocks.find(p => p.parcelId === 'p')!;
    expect(pointIn([19,19], old.rings)).toBe(true);
    expect(pointIn([19,19], computeWhole(doc, old.blockKey)!.rings)).toBe(false);
    expect(computePlan(doc).corridorArea).toBeCloseTo(area);
    if (edit === 'parcel') store.dispatch({ type: 'updateParcel', id: 'p', patch: { use: 'turar' } });
    else store.dispatch({ type: 'updateStreet', id: 'b', patch: { axis: doc.streets[1].axis.slice().reverse() } });
    const next = reload(store.doc);
    const w = profileById('s-r2b').parts.find(p => p.k === 'velo')!.w;
    expect(size(next)).toBeCloseTo(22 + 5 + w + 2.5);
    const plan = computePlan(next), block = plan.blocks.find(p => p.parcelId === 'p');
    expect(plan.corridorArea).toBeGreaterThan(area);
    expect(block?.labelId).toBe('z');
    expect(pointIn([19,19], block!.rings)).toBe(false);
    expect(pointIn([24,24], block!.rings)).toBe(true);
    expect(plan.blocks.reduce((a, b) => a+b.area, plan.corridorArea)).toBeCloseTo(40000, 1);
    store.undo();
    expect(computePlan(store.doc).corridorArea).toBeCloseTo(area);
    expect(store.doc.rounds![0].network).toBeUndefined();
  });
  it('rejim saqlanadi, tutashmagan veloyoʻlak maydonni kattalashtirmaydi', () => {
    const doc = fixture(), g = frame(doc.origin);
    doc.streets[1].axis = [g.toGeo([60,-90]),g.toGeo([60,90])];
    const s = new Store(doc);
    s.dispatch({ type: 'setRounds', rounds: [{...doc.rounds![0], transit:'turn'}] });
    expect(reload(s.doc).rounds![0]).toMatchObject({ network: 1, transit: 'turn' });
    expect(size(s.doc)).toBeCloseTo(24.5);
  });
});

const roads = (profile: string, mode: RoundTransit, r = 22, site?: XY[][], bent = false) => {
  const d = fixture();
  d.rounds = [{ id:'r', at:d.origin, r, network:1, transit:mode }];
  d.streets[0].profile = profile;
  const a = profileById(profile).parts, b = profileById('s-r2b').parts;
  return projectStreetsGeo([
    { id:'w', axis:[[-95,0],[0,0]], parts:a },
    { id:'e', axis:bent ? [[0,0],[10,16],[90,0]] : [[0,0],[95,0]], parts:a },
    { id:'n', axis:[[0,-95],[0,95]], parts:b },
  ], () => 0, [], { rounds:endShapes(d), site });
};

describe('Aylanma transporti va ogohlantirishlar', () => {
  it('ikkala kesishuvda ham ustuvorlik nuqtalari bor', () => {
    const sg = roads('s-tramm','auto');
    expect(sg.roundIssues ?? []).toEqual([]);
    const flows = sg.roundSignals!.map(a => a.flow);
    for (const k of ['ring','entry','transit','velo']) expect(flows.filter(f => f === k)).toHaveLength(2);
    expect(flows.filter(f => f === 'walk')).toHaveLength(4);
  });
  it('markaz yopilganda tramvay uzilishini va kichik halqada avtobusni bildiradi', () => {
    expect(roads('s-tramm','around').roundIssues).toContainEqual({id:'r',reason:'pair'});
    expect(roads('s-r4brt','around',8).roundIssues).toContainEqual({id:'r',reason:'sweep'});
    expect(roads('s-r4brt','around',8).roundSignals).toBeUndefined();
  });
  it('oʻq halqa ichida bukilsa, uzilgan markaziy yoʻlakni ulamaydi', () => {
    const sg = roads('s-r4brt','auto',22,undefined,true);
    expect(sg.roundIssues).toContainEqual({id:'r',reason:'space'});
    expect(sg.roundSignals).toBeUndefined();
  });
  it('hudud chegarasi yoki ichki teshikka tushganda ogohlantiradi', () => {
    const whole: XY[] = [[-90,-90],[90,-90],[90,90],[-90,90]];
    const hole: XY[] = [[12,10],[12,12],[15,12],[15,10]];
    expect(roads('s-r4brt','auto',22,[whole,hole]).roundIssues).toContainEqual({id:'r',reason:'space'});
    expect(roads('s-r4brt','auto',22,[hole]).roundIssues).toContainEqual({id:'r',reason:'space'});
  });
});
