import { describe, expect, it } from 'vitest';
import { blankProject, migrate, type Project } from '../../src/core/doc';
import { frame, polyArea, type XY } from '../../src/core/geo';
import { computePlan, computeWhole, drawingFaces, pointIn } from '../../src/core/plan';
import { profileById } from '../../src/core/profiles';
import { addEskiz, switchEskiz } from '../../src/core/eskiz';
import { Store } from '../../src/core/store';
import { projectStreetsGeo, streetsGeo, type StreetIn } from '../../src/scene/streets3d';

const street = (axis: XY[], id = 'a', profile = 'mahalla-15') => ({ axis, id, parts: profileById(profile).parts });
const osm: StreetIn[] = [{ pts: [[-150, 0], [150, 0]], cls: 'residential', w: 7 }];
function cross(deg: number) {
  const d = blankProject(), fr = frame(d.origin);
  const r = deg * Math.PI / 180, x = 240 * Math.cos(r), y = 240 * Math.sin(r);
  const geo = (p: XY[]) => p.map(fr.toGeo);
  d.site = { rings: [geo([[-100,-100], [100,-100], [100,100], [-100,100]])] };
  d.streets = [geo([[-150,0], [150,0]]), geo([[-x,-y], [x,y]])].map((axis, i) => ({ id: String(i), axis, profile: 'mahalla-15' }));
  return d;
}
const geometry = (d: Project, roads: StreetIn[] = []) => projectStreetsGeo(
  d.streets.map(s => street(s.axis.map(frame(d.origin).toLocal), s.id, s.profile)), () => 0, roads);

describe('Qizil chiziq yoyi va yer uchastkalari', () => {
  it.each([90, 86, 60, 45, 30])('%i° da toʻrtta daha ham qizil chiziq boʻylab kesiladi', deg => {
    const d = cross(deg), p = computePlan(d);
    expect(p.blocks).toHaveLength(4);
    const points = geometry(d).red.flat().filter(([x,y]) => Math.abs(x) < 98 && Math.abs(y) < 98);
    expect(points.length).toBeGreaterThan(24);
    const vertices = p.blocks.flatMap(b => b.rings.flat());
    for (const [x,y] of points) expect(vertices.some(([u,v]) => Math.hypot(x-u, y-v) < 0.001)).toBe(true);
    expect(p.blocks.reduce((sum,b) => sum + b.area, p.corridorArea)).toBeCloseTo(40000, 3);
  });

  it('qoʻlda chizilgan parsellar radiusdan ham, uchastkadan ham chiqmaydi', () => {
    const d = cross(90), fr = frame(d.origin);
    d.zones = [{ id: 'z', at: fr.toGeo([25,25]), use: 'turar' }];
    d.parcels = [[0,50],[50,120]].map(([a,b], i) => ({
      block: 'z', id: String(i), use: 'turar',
      rings: [([[a,0],[b,0],[b,120],[a,120]] as XY[]).map(fr.toGeo)],
    }));
    const p = computePlan(d), plots = p.blocks.filter(b => b.labelId === 'z');
    expect(plots).toHaveLength(2);
    expect(plots.some(b => pointIn([8,8], b.rings))).toBe(false);
    expect(plots.some(b => pointIn([11,11], b.rings))).toBe(true);
    expect(plots.every(b => b.rings.flat().every(([x,y]) => Math.max(x,y) <= 100.001))).toBe(true);
    expect(plots.reduce((sum,b) => sum + b.area, 0)).toBeCloseTo((40000 - p.corridorArea) / 4, 3);
    const rebuilt = computePlan({ ...d, settings: { ...d.settings, recon: true } });
    expect(rebuilt.corridorArea).toBeLessThan(p.corridorArea);
  });

  it.each([45, 46, 80, 85, 90])('eski %i° loyihada maydon saqlanadi, ko‘rinish va boʻlish chegarasi yoyga mos', deg => {
    const d = cross(deg), legacy = { ...d, streetGeometry: undefined };
    const old = computePlan(legacy), current = computePlan(d);
    const visualArea = drawingFaces(old, geometry(legacy).footprint).reduce((sum,b) => sum + polyArea(b.rings), 0);
    expect(visualArea).toBeCloseTo(current.blocks.reduce((sum,b) => sum + b.area, 0), 2);
    expect(visualArea).toBeLessThan(old.blocks.reduce((sum,b) => sum + b.area, 0));
    expect(computeWhole(legacy, 0)!.rings[0].length).toBeGreaterThan(4);
  });

  it('birinchi parsel tahriri faqat joriy eskiz hisobini yangilaydi', () => {
    const d = cross(90), fr = frame(d.origin);
    d.zones = [{ id: 'z', at: fr.toGeo([25,25]), use: 'turar' }];
    const s = new Store(addEskiz({ ...d, streetGeometry: undefined }, 'nusxa'));
    const axis: XY[] = [[0,0],[100,0],[100,100],[0,100]];
    s.dispatch({ type: 'setParcels', block: 'z', parcels: [{ id: 'a', use: 'turar', rings: [axis.map(fr.toGeo)] }] });
    expect(computePlan(s.doc).corridorArea).toBeGreaterThan(5875);
    const old = switchEskiz(s.doc, s.doc.eskizlar![0].id);
    expect(computePlan(old).corridorArea).toBeCloseTo(5775, 3);
    expect(switchEskiz(old, s.doc.eskizActive!).streetGeometry).toBe(2);
  });

  it('eski loyiha hisobi faqat yoʻl yoki parsel tahririda oʻzgaradi, bekor qilish va qayta ochish ishlaydi', () => {
    const d = cross(90);
    const store = new Store(migrate({ ...d, streetGeometry: undefined }));
    const before = computePlan(store.doc);
    expect(before.corridorArea).toBeCloseTo(5775, 3);
    store.dispatch({ type: 'rename', name: 'Reja' });
    store.dispatch({ type: 'setSettings', patch: { recon: true } });
    expect(store.doc.streetGeometry).toBeUndefined();
    store.dispatch({ type: 'setSettings', patch: { recon: false } });
    expect(computePlan(store.doc).corridorArea).toBe(before.corridorArea);
    store.dispatch({ type: 'updateStreet', id: '0', patch: { axis: d.streets[0].axis } });
    expect(computePlan(store.doc).corridorArea).toBeGreaterThan(5875);
    store.undo();
    expect(computePlan(store.doc).corridorArea).toBe(before.corridorArea);
    store.redo();
    expect(computePlan(migrate(JSON.parse(JSON.stringify(store.doc)))).corridorArea).toBeGreaterThan(5875);
  });
});

/** Sahna uchburchaklari (x, balandlik, −y). Faqat uchlarini tekshirsak, oʻrtadagi dogʻni oʻtkazib yuboramiz. */
function covered(mesh: number[], [x,y]: XY): boolean {
  const side = (a: number, b: number) => (mesh[a] - x) * (-mesh[b+2] - y) - (mesh[b] - x) * (-mesh[a+2] - y);
  for (let i = 0; i < mesh.length; i += 9) {
    const a = side(i, i+3), b = side(i+3, i+6), c = side(i+6, i);
    if (Math.abs(a+b+c) > 1e-8 && (Math.max(a,b,c) <= 1e-8 || Math.min(a,b,c) >= -1e-8)) return true;
  }
  return false;
}

describe('Mavjud yoʻlga ulanish', () => {
  const arm = (end: XY): StreetIn => ({ pts: [[0,0], end], cls: 'residential', w: 7 });
  it('ikkita OSM yoʻli uchiga uchinchi koʻcha ulanganda asfaltning yumaloq uchini trotuar yopmaydi', () => {
    const roads = [arm([100,0]), arm([0,100])], p: XY = [-1.2,-1.5];
    const g = projectStreetsGeo([street([[0,-100], [0,0]])], () => 0, roads);
    expect(covered(streetsGeo(roads, () => 0).asphalt, p)).toBe(true);
    expect(covered(g.layers.qatnov, p)).toBe(false);
    expect(covered(g.layers.trotuar, p)).toBe(false);
    expect(g.base.some(rings => pointIn(p, rings))).toBe(false);
    expect(covered(g.layers.trotuar, [-6,-30])).toBe(true);
  });

  it.each(['T', 'X'])('OSM %s chorrahasida asfalt uzilmaydi, yoʻl chiziqlari tugundan tashqarida qoladi', kind => {
    const roads = [arm([100,0]), arm([-100,0]), arm([0,100])];
    if (kind === 'X') roads.push(arm([0,-100]));
    const g = streetsGeo(roads, () => 0);
    for (const p of [[0,0], [-4.3,4.3], [4.3,4.3]] as XY[]) {
      expect(covered(g.asphalt, p)).toBe(true);
      expect(covered(g.marks, p)).toBe(false);
    }
    expect(covered(g.asphalt, [0,-10])).toBe(kind === 'X');
    expect(covered(g.marks, [25,0])).toBe(true);
  });

  it.each([
    ['T', 0, 0, 'mahalla-15'], ['X', 0, 80, 'mahalla-15'],
    ['qiya T', 80, 0, 'mahalla-15'], ['qiya magistral', 80, 0, 'tuman-40'],
  ] as const)('%s — trotuar mavjud asfaltga chiqmaydi', (_, x, end, profile) => {
    const g = projectStreetsGeo([street([[x,-80], [0,end]], 'a', profile)], () => 0, osm);
    expect(g.base.length).toBeGreaterThan(0);
    for (const p of g.base) expect(p.flat().every(([,y]) => Math.abs(y) >= 5.699)).toBe(true);
    const walk = g.layers.trotuar;
    expect(walk.length).toBeGreaterThan(0);
    for (let i = 2; i < walk.length; i += 9) {
      const yy = [walk[i], walk[i+3], walk[i+6]];
      expect(Math.max(...yy) <= -3.499 || Math.min(...yy) >= 3.499).toBe(true);
    }
  });
});
