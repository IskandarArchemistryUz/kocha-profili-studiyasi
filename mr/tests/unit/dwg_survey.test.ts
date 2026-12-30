import { describe, expect, it } from 'vitest';
import { dwgMeters, dwgVersion, surveyFromDwg } from '../../src/core/dwg';
import { cityFitOf, cleanFit, cleanTopo, cornerScale, fitFromPairs, fitPoint, fitXyz, scaleAt, type TopoMeta } from '../../src/core/topo';
import { blankProject, type LngLat } from '../../src/core/doc';
import { exportJSON, importJSONWithLayers } from '../../src/storage/db';

const point = (x: number, y: number, z: number) => [0, 'POINT', 10, x, 20, y, 30, z];
const read = (...entities: (number | string)[][]) => surveyFromDwg([
  0,'SECTION',2,'HEADER',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES',
  ...entities.flat(),0,'ENDSEC',0,'EOF',
].join('\n'), 'AC1032');

describe('DWG topografiyasi', () => {
  it('nomiga emas, DWG sarlavhasiga qaraydi', () => {
    const header = (s: string) => dwgVersion(new TextEncoder().encode(s).buffer);
    expect(header('AC1032')).toBe('AC1032');
    expect(header('A')).toBeNull();
    expect(header('AC1016')).toBeNull();
    expect(() => surveyFromDwg('0\nSECTION\n2\nENTITIES\n','AC1032')).toThrow();
  });
  it('uchta nuqta yetadi, varaqdagi balandlik va raqamli matn oʻlchamga kirmaydi', () => {
    const drawing = read(point(0,0,10), point(100000,0,11), point(0,80000,12), [...point(1e6,1e6,900),67,1],
      [0,'TEXT',1,'50.00',10,10,20,10], [0,'LINE',10,0,20,0,11,100000,21,0]);
    expect(drawing).toMatchObject({ count: 3, units: 4, max: 12, min: 10, width: 100000, height: 80000, issue: null });
    const raw = dwgMeters(drawing,.001,1);
    expect(raw.pts).toEqual([0,0,10,100,0,11,0,80,12]);
    expect(raw.plan?.[0].v).toEqual([0,0,100,0]);
    expect(dwgMeters(drawing,.001,.01).pts[2]).toBeCloseTo(.1);
    expect(drawing.raw.pts[3]).toBe(100000);
    expect(() => dwgMeters(drawing,0,1)).toThrow();
  });
  it('balandligi nol boʻlgan nuqta va noldan oʻtuvchi chiziq yoʻqolmaydi', () => {
    const s = read(point(0,0,-1), point(10,0,0), point(0,10,1));
    expect(s.count).toBe(3);
    const l = read([0,'POLYLINE',70,8,0,'VERTEX',10,0,20,0,30,-2,0,'VERTEX',10,5,20,10,30,0,0,'VERTEX',10,10,20,0,30,1,0,'SEQEND']);
    expect(l.issue).toBeNull();
    expect(l.raw.lines[0]).toEqual([0,0,-2,5,10,0,10,0,1]);
  });
  it('tekis ramka, bitta chiziq va bir joyda ikki xil balandlikdan relyef yasamaydi', () => {
    expect(read(point(0,0,0),point(1,0,0),point(0,1,0)).issue).toBe('empty');
    expect(read(point(0,0,1),point(1,1,2),point(2,2,3)).issue).toBe('line');
    expect(read(point(0,0,1),point(1,0,1),point(0,1,1),point(0,1,3)).issue).toBe('duplicate');
  });
});

describe('Masshtab va tayanch', () => {
  const c: LngLat = [69,41], kx = 111320*Math.cos(c[1]*Math.PI/180);
  const p = (x: number, y: number): LngLat => [c[0]+x/kx,c[1]+y/111132];
  const bb: TopoMeta['bbox'] = [...p(-50,-50),...p(50,50)];
  const fit = { dx: 8, dy: -5, rot: 23, how: 'qol' as const };
  const f = (q: LngLat) => fitPoint(q,c,fit);
  for (const x of [-50,50]) for (const y of [-50,50]) it('burilganda qarshi burchak siljimaydi '+x+' '+y, () => {
    const a = p(x,y), b = p(-x,-y), target = f(p(x*.6,y*.6));
    const k = cornerScale(f(a),f(b),target,c[1],1);
    expect(k).toBeCloseTo(.8,7);
    const scaled = scaleAt(fit,c,b,k);
    const v = fitXyz([...a,411,...b,414],bb,scaled);
    expect(v[0]).toBeCloseTo(target[0],9);
    expect(v[1]).toBeCloseTo(target[1],9);
    expect(v[3]).toBeCloseTo(f(b)[0],9);
    expect(v[4]).toBeCloseTo(f(b)[1],9);
    expect([v[2],v[5]]).toEqual([411,414]);
  });
  it('faqat masshtab oʻzgarsa ham 3D nuqtalar va hujjat saqlanadi, shahar xotirasiga oʻtmaydi', () => {
    const xy = [...p(50,0),42], fit = { dx:0,dy:0,rot:0,scale:1.25,how:'qol' as const };
    expect(fitXyz(xy,bb,fit)[0]).toBeCloseTo(p(62.5,0)[0],9);
    expect(cleanFit({...fit,scale:NaN})).toBeNull();
    expect(cleanFit({...fit,scale:-1})).toBeNull();
    const t = cleanTopo({ name:'a.dwg',id:'topo_a',fit,loc:{e:1,n:1},crs:'mahalliy',nPts:4,nLines:0,zmin:1,zmax:3,bbox:bb,swapped:false,added:'' });
    expect(t?.fit).toEqual(fit);
    expect(cityFitOf(t!)).toBeNull();
    const r = fitFromPairs([p(0,0),p(20,10),p(5,5)].map(a=>[a,fitPoint(a,c,fit)]),bb,fit.scale);
    expect(r.scale).toBe(1.25); expect(r.err).toBeCloseTo(0,5);
  });
});

it('loyihani boshqa brauzerga oʻtkazganda toposyomka, reja va joyi birga qoladi', () => {
  const fit = { dx: 10, dy: -10, rot: 23, how: 'qol', scale: .8 };
  const topo = cleanTopo({ name: 'a.dwg', id: 'topo_a', fit, crs:'mahalliy', nPts: 3, nPlan: 1,
    zmin: 410, zmax: 414, bbox:[69,41,69.001,41.001] })!;
  const d = { ...blankProject(), topo };
  const rows = [{ xyz: [69,41,410, 69.001,41,412, 69,41.001,414], plan: [{ l:'A', v:[69,41,69.001,41] }] }];
  const run = (r: unknown[]) => importJSONWithLayers(exportJSON(d, { topo_a: r, topo_foreign: rows }), () => 'p_copy');
  const copy = run(rows);
  expect(copy.project.topo?.fit).toEqual(fit);
  expect(copy.layers).toEqual({ topo_a: rows });
  expect(run([{ xyz: [69,41,3], plan:[null] }]).layers).toEqual({});
  expect(run([{ xyz: [1,2] }]).layers).toEqual({});
});
