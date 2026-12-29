/** ДБН Б.2.2-12:2019, Зміна № 1 — 6.1.16.2, 6.1.18 va 6.1.26.
 * 20 m — derazali fasadlar orasidagi oraliq, qirraning eng kichik uzunligi emas. */
import { describe, expect, it } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { DEFAULT_GEN, generate, type GenSection } from '../../src/core/generator';
import { dbnPairs } from '../../src/core/genfix';
import { withPN } from '../../src/core/plannorm';
import { endStates } from '../../src/core/ends';
import { UA_RULES } from '../../src/norms/ua';

const rect = (x: number, y: number, w = 30, h = 15): XY[] => [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const section = (ring: XY[], floors: number): GenSection => ({ ring, floors, nonRes: 0, kind: 'oddiy' });
function project(rings: XY[][], floors = 4) {
  const doc = blankProject();
  doc.origin = [30.52, 50.45];
  doc.settings.normSet = 'UA';
  const fr = frame(doc.origin);
  doc.buildings = rings.map((r, i) => ({ id: 'b' + i, footprint: r.map(fr.toGeo), floors, nonRes: 0, use: 'turar' }));
  return doc;
}
function result(doc: Project, id = 'ua-gap-6118') {
  const rule = UA_RULES.find(r => r.id === id)!;
  return rule.evaluate({} as never, doc);
}
function two(gap: number, floors: number) {
  const d = project([rect(0,0),rect(30+gap,0)], floors);
  d.buildings[0].ends = { 1: 'oynali' };
  d.buildings[1].ends = { 3: 'oynali' };
  return d;
}
describe('Ukraina — qarama-qarshi derazali fasadlar (DBN 6.1.26)', () => {
  it('manba qoidaga biriktirilgan', () => {
    const r = UA_RULES.find(x => x.id === 'ua-gap-6118')!;
    expect(r.source.doc).toContain('2.2-12:2019');
    expect(r.source.clause).toContain('6.1.26');
  });
  it.each([[2,15],[3,15],[4,20],[9,20]])('%i qavat uchun aniq chegara %i m', (n, gap) => {
    expect(result(two(gap,n)).status).toBe('pass');
    for (const delta of [0.1,0.01]) {
      const r = result(two(gap-delta,n));
      expect(r.status).toBe('fail');
      const [a,b] = r.where!.segs![0];
      expect(Math.hypot(a[0]-b[0],a[1]-b[1])).toBeCloseTo(gap-delta,5);
    }
  });
  it('mavjud 9 m oraliqda derazani yopib qoʻymaydi, yon panelda 20 m talabni koʻrsatadi', () => {
    const doc = project([rect(0,0),rect(39,-10,15,40)], 8);
    const e = withPN('UA', () => endStates(doc)).get('b0')!.find(e=>e.k===1)!;
    expect(e).toMatchObject({ win:true, d:9, need:20, kam:true });
    const r = result(doc);
    expect(r.status).toBe('review');
    expect(r.where?.bids).toEqual(['b0','b1']);
    expect(r.where?.need?.segs).toHaveLength(1);
    expect(withPN('UZ', () => endStates(doc)).get('b0')!.find(e=>e.k===1)?.need).not.toBe(20);
  });
  it('aniq 6 m da deraza yoʻqolmaydi, 14,9 va 19,99 m da kamligi koʻrinadi', () => {
    for (const [n,gap,need] of [[9,6,20],[2,14.9,15],[4,19.99,20]]) {
      const doc = project([rect(0,0),rect(30+gap,0)],n);
      const e = withPN('UA', () => endStates(doc)).get('b0')!.find(e=>e.k===1)!;
      expect(e).toMatchObject({ win:true, d:gap, need, kam:true });
      expect(result(doc).status).toBe('fail');
    }
  });
  it('oʻrtadagi ofis toʻsib turgan qismini hisobga olmaydi', () => {
    const doc = project([rect(0,0),rect(48,0),rect(36.5,0,5,15)],9);
    doc.buildings[2].use = 'ofis';
    expect(result(doc).value).toBe(0);
    doc.buildings[2].footprint = rect(36.5,0,5,10).map(frame(doc.origin).toGeo);
    expect(result(doc).value).toBe(1);
  });
  it('derazasiz devorda maishiy oraliqdan qatʼi nazar yongʻin tekshiruvi qoladi', () => {
    const d = two(5,9); d.buildings[1].ends = { 3:'oynasiz' };
    expect(result(d).status).toBe('pass');
    expect(result(d,'ua-fire-152').status).not.toBe('pass');
  });
  it('qisqa fasadda derazalar nomaʼlum boʻlsa, tekshiruvsiz oʻtkazmaydi', () => {
    const d = project([rect(0,0,18,9),rect(0,25,18,9)]);
    expect(result(d).status).toBe('review');
    d.buildings[0].use = 'ofis';
    expect(result(d).value).toBe(0);
  });
  it('qiya, teskari tartibli va qisman roʻpara qirralar ham tekshiriladi', () => {
    const d = project([rect(0,0),[[49,10],[52,25],[82,25],[79,10]]]);
    expect(result(d).value).toBe(1);
    expect(result(project([rect(0,0),rect(45,15)])).value).toBe(0);
  });
  it('tutash devorni hisoblamaydi, tutash binolarning qarama-qarshi qanotlarini tekshiradi', () => {
    const row = project([rect(0,0,12),rect(12,0,12),rect(24,0,12)]);
    expect(result(row).value).toBe(0);
    const wings = project([[[0,0],[19,0],[19,10],[10,10],[10,45],[0,45]],[[19,0],[38,0],[38,45],[28,45],[28,10],[19,10]]]);
    expect(result(wings).value).toBe(1);
  });
  it('balandroq tomon stilobat bilan hisoblanadi, metrga qarab qavat taxmin qilinmaydi', () => {
    const doc = two(17,3); doc.buildings[0].z0 = 1;
    expect(result(doc).status).toBe('fail');
    const pair = (floors: number, h: number, up = 0) => dbnPairs([section(rect(0,0),floors),section(rect(47,0),floors)], 2, h, [], up).map(s => s.floors);
    expect(pair(4,2.7)).toEqual([3,3]);
    expect(pair(3,4)).toEqual([3,3]);
    expect(pair(3,3,1)).toEqual([2,2]);
  });
  it('seysmik chok seksiyani olib tashlamaydi', () => {
    const s = [section(rect(0,0),8),section(rect(30.05,0),8)];
    expect(dbnPairs(s,3,3,[])).toHaveLength(2);
    expect(result(project(s.map(b=>b.ring),8)).status).toBe('pass');
  });
  it('mavjud baland uy oldida ochiq uchlar ham oraliq qoldiradi', () => {
    const outer = rect(176,0,15,176);
    const run = (h: number, residential?: boolean) => generate(rect(0,0,174,176),
      { ...DEFAULT_GEN, typology:'taroq', norms:'UA', minF:3, maxF:10, insol:false }, 3,
      { use:'turar', avoid:[{ring:outer,h,residential}] }).sections;
    const s = run(27);
    expect(s.length).toBeGreaterThan(5);
    expect(Math.max(...s.flatMap(s=>s.ring.map(p=>p[0])))).toBeLessThanOrEqual(156+1e-6);
    expect(run(0).length).toBeGreaterThan(s.length);
    expect(run(27,false).length).toBe(run(0).length);
  });
  it.each(['villa','qatorlar'] as const)('%s: 4 × 2,7 m ham toʻrt qavat', typology => {
    const { sections, notes } = generate(rect(0,0,174,176), { ...DEFAULT_GEN, typology, norms:'UA', minF:4, maxF:4, insol:false, nonRes:0 }, 2.7, {use:'turar'});
    expect(sections.length).toBeGreaterThan(4);
    expect(notes.join(' ')).not.toContain('qoʻshni binogacha masofa yetmaydi');
    expect(result(project(sections.map(s => s.ring),4)).value).toBe(0);
  });
  it.each([true,false])('174 × 176 m, taroq, insolyatsiya %s — qanot ham, qator ham ≥ 20 m', insol => {
    const { sections } = generate(rect(0,0,174,176), { ...DEFAULT_GEN, typology:'taroq', norms:'UA', minF:3, maxF:10, insol }, 3,
      { lat:50.45, lng:30.52, use:'turar' });
    const box = (s: GenSection) => { const x=s.ring.map(v=>v[0]), y=s.ring.map(v=>v[1]); return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]; };
    // Quyosh tekshiruvi qavatni pasaytirishi mumkin. Qanotni izining yoʻnalishi ajratadi.
    const isRow = (s: GenSection) => Math.abs(box(s)[3]-box(s)[1]-15)<1e-6 && box(s)[2]-box(s)[0]>15;
    const rows = sections.filter(isRow), spine = sections.filter(s=>!isRow(s));
    expect(rows.length).toBeGreaterThan(5); expect(spine.length).toBeGreaterThan(1);
    const y = [...new Set(rows.map(s => box(s)[1]))].sort((a,b) => a-b);
    expect(y.length).toBeGreaterThanOrEqual(4);
    for (let i=1;i<y.length;i++) expect(y[i]-y[i-1]-15).toBeGreaterThanOrEqual(20-1e-6);
    const [left,,right] = box(spine[0]);
    expect(Math.min(...rows.map(s=>Math.max(box(s)[0]-right,left-box(s)[2])))).toBeGreaterThanOrEqual(20-1e-6);
    const doc = project(sections.map(s=>s.ring));
    doc.buildings.forEach((b,i)=>{ b.floors = sections[i].floors; });
    const ends = withPN('UA',()=>endStates(doc));
    expect([...ends.values()].flat().some(e=>e.win && e.d !== undefined && e.d < 20)).toBe(false);
    expect(result(doc).status).toBe('pass');
  }, 30000);
});
