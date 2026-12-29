import { describe, expect, it } from 'vitest';
import { blankProject, migrate, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { computePlan, pointIn } from '../../src/core/plan';
import { profileById } from '../../src/core/profiles';
import { Store } from '../../src/core/store';

function oldProject() {
  const doc = blankProject(), fr = frame(doc.origin);
  delete doc.streetGeometry;
  const geo = (r: XY[]) => r.map(fr.toGeo);
  doc.site = { rings: [geo([[-100, -100], [100, -100], [100, 100], [-100, 100]])] };
  doc.streets = [geo([[-150, 0], [150, 0]]), geo([[0, -150], [0, 150]])].map((axis, i) => ({
    id: String(i), axis, profile: 'mahalla-15',
  }));
  doc.zones = [{ id: 'z', at: fr.toGeo([8, 8]), use: 'turar' }];
  doc.parcels = [{ id: 'p', block: 'z', use: 'turar', rings: [geo([[0, 0], [100, 0], [100, 100], [0, 100]])] }];
  return doc;
}

describe('Eski loyihada qizil chiziq yoyiga oʻtish', () => {
  it('andozani saqlash maydonni oʻzgartirmaydi, koʻchaga qoʻllash hisobni yangilaydi', () => {
    const doc = oldProject(), s = new Store(doc);
    const area = computePlan(doc).corridorArea;
    const profile = { ...profileById('mahalla-15'), id: 'u_tpl' };
    s.dispatch({ type: 'applyProfile', profile, streets: [] });
    expect(s.doc.profiles).toContain(profile);
    expect(s.doc.streetGeometry).toBeUndefined();
    expect(computePlan(s.doc).corridorArea).toBe(area);
    s.dispatch({ type: 'applyProfile', profile, streets: ['0'] });
    expect(s.doc.streetGeometry).toBe(2);
    expect(computePlan(s.doc).corridorArea).toBeGreaterThan(area);
    s.undo();
    expect(s.doc.streetGeometry).toBeUndefined();
    expect(s.doc.profiles).toContain(profile);
    expect(computePlan(s.doc).corridorArea).toBe(area);
  });

  it('biriktirilgan profil tahririda koʻcha qayta tanlanmasa ham hisob yangilanadi', () => {
    const doc = oldProject(), id = 'u_active';
    doc.profiles = [{ ...profileById('mahalla-15'), id }];
    doc.streets[0].profile = id;
    const s = new Store(doc), area = computePlan(doc).corridorArea;
    s.dispatch({ type: 'applyProfile', profile: { ...profileById('tuman-40'), id }, streets: [] });
    expect(s.doc.streetGeometry).toBe(2);
    expect(computePlan(s.doc).corridorArea).toBeGreaterThan(area);
    s.undo();
    expect(computePlan(s.doc).corridorArea).toBe(area);
  });

  it('yoy kesgan belgiga tegishli parsel qayta ochilganda ham shu dahada qoladi', () => {
    const doc = oldProject(), s = new Store(doc);
    const original = JSON.stringify([doc.zones, doc.parcels[0].rings]);
    const check = (d: Project, rounded: boolean) => {
      const plan = computePlan(d);
      const plots = plan.blocks.filter(b => b.labelId === 'z');
      expect(plots).toHaveLength(1);
      expect(plots[0].parcelId).toBe('p');
      expect(plots[0].use).toBe(rounded ? 'savdo' : 'turar');
      expect(pointIn([8, 8], plots[0].rings)).toBe(!rounded);
      expect(pointIn([50, 50], plots[0].rings)).toBe(true);
      expect(JSON.stringify([d.zones, d.parcels[0].rings])).toBe(original);
    };
    check(s.doc, false);
    s.dispatch({ type: 'updateParcel', id: 'p', patch: { use: 'savdo' } });
    check(s.doc, true);
    s.undo();
    check(s.doc, false);
    s.redo();
    check(s.doc, true);
    check(migrate(JSON.parse(JSON.stringify(s.doc))), true);
  });

  it('qarama-qarshi burchakdagi belgilar almashmaydi, yoʻl oʻqidagi belgi koʻchirilmaydi', () => {
    const doc = oldProject(), fr = frame(doc.origin);
    doc.parcels = [];
    doc.zones.push({ id: 'b', at: fr.toGeo([-8, -8]), use: 'savdo' },
      { id: 'yoʻl', at: fr.toGeo([0, 0]), use: 'savdo' });
    const s = new Store(doc);
    s.dispatch({ type: 'updateStreet', id: '1', patch: { axis: doc.streets[1].axis } });
    const blocks = computePlan(s.doc).blocks;
    expect(blocks.find(b => pointIn([50, 50], b.rings))?.labelId).toBe('z');
    expect(blocks.find(b => pointIn([-50, -50], b.rings))).toMatchObject({ labelId: 'b', use: 'savdo' });
    expect(blocks.filter(b => b.labelId == null)).toHaveLength(2);
  });
});
