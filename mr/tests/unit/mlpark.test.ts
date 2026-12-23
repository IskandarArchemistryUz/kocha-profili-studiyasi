import { describe, it, expect } from 'vitest';
import { mlParking, rampLen, need413, capCol, T30, pct5, ML } from '../../src/core/mlpark';
import { blankProject, type Building, type Garage, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { RULES } from '../../src/norms/rules';
import { derive } from '../../src/core/derive';
import { autoEntries } from '../../src/core/parkenv';
import { reach, hit, ringD, type PlanLike } from './parkyol_check';

const sq = (x: number, y: number, w: number, h: number): XY[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const O: [number, number] = [69.28, 41.31];
const fr = frame(O);

describe('koʻp qavatli avtoturargoh (05.11)', () => {
  it('pandus uzunligi: 3 m / 18 % + 3,6 m oʻtish ≈ 20,3 m (ANDOZA)', () => {
    expect(rampLen()).toBeCloseTo(20.3, 1);
    expect(rampLen(3, 0.13)).toBeCloseTo(26.7, 1);
  });
  it('413-band qiymatlari', () => {
    expect([2, 3, 4, 5].map(need413)).toEqual([20, 14, 12, 10]);
    expect(need413(1)).toBe(25);
    expect(need413(7)).toBe(10);   // 5 dan koʻp — matnda yoʻq, 5 qavat qiymati (TALQIN)
  });
  it('30-jadval sigʻim ustunlari va qiymatlari', () => {
    expect([10, 11, 50, 51, 100, 101, 300, 301].map(capCol)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
    expect(T30.front).toEqual([12, 15, 25, 35, 50]);
    expect(T30.blind).toEqual([12, 10, 15, 25, 35]);
    expect(T30.school[4]).toBeNull();
    expect([0, 1, 20, 21, 200].map(pct5)).toEqual([0, 1, 1, 2, 10]);
  });
  it('100 × 60 m parsel, 3 qavat: sigʻim har qavat yigʻindisi, 1-qavatda nazorat punkti', () => {
    const m = mlParking(sq(0, 0, 100, 60), 3)!;
    expect(m).not.toBeNull();
    expect(m.levels).toBe(3);
    expect(m.perFloor[0]).toBe(m.perFloor[1] - ML.gateStalls);
    expect(m.spaces).toBe(m.perFloor.reduce((a, b) => a + b, 0));
    expect(m.ramps).toHaveLength(2);
    // 09.12: tugunlar — kamida 2, evakuatsiya ≤ 40 m (1081-band) va liftlar (34-band) uchun qoʻshimchalari bilan
    expect(m.cores.length).toBeGreaterThanOrEqual(2); expect(m.lifts).toBe(m.cores.length * ML.liftsPerCore);
    // har joy 2,5 × 5,5 m (SHNQ 2.05.07-24, 1-ilova 4-izoh), bino ichida, bir-biriga tushmaydi
    const A = area(m.ring);
    expect(m.stalls.length * 2.5 * 5.5).toBeLessThan(A);
    expect(m.stalls.every(s => Math.abs(area(s) - 2.5 * 5.5) < 0.05)).toBe(true);
    // brutto ≈ 25–40 m² bir joyga (pandus, yoʻlak, tugunlar bilan)
    const gross = A / m.perFloor[1]; expect(gross).toBeGreaterThan(22); expect(gross).toBeLessThan(40);
    // chekinish 3 m — parsel ichida
    expect(m.ring.every(p => p[0] >= 2.9 && p[0] <= 97.1 && p[1] >= 2.9 && p[1] <= 57.1)).toBe(true);
  });
  // 22.12: rampa hamma qavatda bir joyda. Pastdan chiqqan mashina tepa uchidan yoʻlakka chiqib, keyingi qavat rampasining boshiga qaytadi
  for (const [w, h, lv] of [[100, 60, 3], [57, 26, 2], [130, 45, 5], [80, 120, 4]] as const) it(`${w} × ${h} m, ${lv} qavat: rampaning ikki uchi ham yoʻlakka ochiq, har joyga 3 m li yoʻl bor`, () => {
    const m = mlParking(sq(0, 0, w, h), lv)!, mid = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [A, B] = m.ramps;
    const foot = mid(A[0], B[3]), head = mid(A[1], B[2]), l = Math.hypot(head[0] - foot[0], head[1] - foot[1]), u: XY = [(head[0] - foot[0]) / l, (head[1] - foot[1]) / l];
    // darvoza — tashqi devorda, rampaning pastki uchi oldidagi koʻndalang yoʻlakda
    const gate: XY = [foot[0] - u[0] * ML.aisle, foot[1] - u[1] * ML.aisle]; expect(ringD(gate, m.ring)).toBeLessThan(0.1);
    const P: PlanLike = { stalls: m.stalls, aisles: m.aisles, ramps: m.ramps, cores: m.cores, cols: [], mouth: { at: gate, dir: Math.atan2(-u[1], -u[0]) }, rampList: [{ kind: 'ichki', lanes: 2, quads: m.ramps, head, foot, headDir: u, footDir: [-u[0], -u[1]] }] };
    const R = reach(m.ring, P, true);
    expect(R.ends).toEqual([{ ramp: 0, end: 'head', ok: true }, { ramp: 0, end: 'foot', ok: true }]);
    expect(R.stalls.filter(x => !x).length).toBe(0);
    for (const c of m.cores) for (const q of [...m.aisles, ...m.ramps]) expect(hit(c, q)).toBe(false);
  });
  it('kirish belgisi — tashqi devorda, rampaning pastki uchi tomonida', () => {
    const m = mlParking(sq(0, 0, 100, 60), 3)!, G = (qs: XY[][]) => qs.map(q => q.map(fr.toGeo)), d: Project = { ...blankProject('t'), origin: O, site: { rings: [sq(0, 0, 100, 60).map(fr.toGeo)] } as Project['site'], zones: [{ id: 'z1', at: fr.toGeo([50, 30]), use: 'avtoturargoh' }] };
    const [e] = autoEntries(d, { id: 'g', grp: 'z1', kind: 'kop_qavatli', ring: m.ring.map(fr.toGeo), levels: 3, spaces: m.spaces, stalls: G(m.stalls), aisles: G(m.aisles), ramps: G(m.ramps), cores: G(m.cores) }), foot: XY = [(m.ramps[0][0][0] + m.ramps[1][3][0]) / 2, (m.ramps[0][0][1] + m.ramps[1][3][1]) / 2];
    expect(ringD(e.at, m.ring)).toBeLessThan(0.1); expect(Math.hypot(e.at[0] - foot[0], e.at[1] - foot[1])).toBeCloseTo(ML.aisle, 1);
  });
  it('kichik parsel — sigʻmaydi', () => {
    expect(mlParking(sq(0, 0, 40, 30), 3)).toBeNull();
  });
  it('qoidalar: 413 (zich — mos emas), 30-jadval (turar joy yaqin), taʼminot ikki marta hisoblanmaydi', () => {
    const m = mlParking(sq(0, 0, 100, 60), 5)!;
    const g = (lv: number, sp: number): Garage => ({ id: 'g1', grp: 'p1', kind: 'kop_qavatli', ring: m.ring.map(fr.toGeo), levels: lv, spaces: sp, stalls: m.stalls.map(r => r.map(fr.toGeo)), perFloor: [sp] });
    const park: Building = { id: 'pk', footprint: m.ring.map(fr.toGeo), floors: 5, nonRes: 5, use: 'avtoturargoh', gen: { grp: 'p1', kind: 'parking' } } as Building;
    const house: Building = { id: 'h', footprint: sq(0, 70, 60, 15).map(fr.toGeo), floors: 9, nonRes: 0, use: 'turar' } as Building;
    const base = blankProject('t');
    const doc = (lv: number, sp: number, bs: Building[]): Project => ({ ...base, origin: O, buildings: bs, garages: [g(lv, sp)],
      zones: [{ id: 'z1', at: fr.toGeo([50, 30]), use: 'avtoturargoh' }], streets: [] });
    const ev = (id: string, d: Project) => RULES.find(r => r.id === id)!.evaluate(derive(d), d);
    // 6000 m² parsel (koʻchasiz — butun hudud) / 700 joy < 10 m² → mos emas; 300 joy → mos
    const site = (d: Project): Project => ({ ...d, site: { rings: [sq(0, 0, 100, 60).map(fr.toGeo)] } as Project['site'] });
    expect(ev('park-413', site(doc(5, 300, [park]))).status).toBe('pass');
    expect(ev('park-30', site(doc(5, 300, [park, house]))).status).toBe('fail');   // > 300 emas: 101–300 → old tomoni 35 m; uy ~13 m
    expect(ev('park-411', site(doc(5, 300, [park]))).value).toBe(15);
    expect(ev('park-414', site(doc(5, 300, [park]))).status).toBe('review');
    expect(ev('park-413', site({ ...doc(5, 300, [park]), garages: [] })).status).toBe('na');
    expect(ev('park-413', site(doc(5, 700, [park]))).status).toBe('fail');
    expect(derive(site(doc(5, 300, [park]))).parkingProv).toBe(300);
  });
});
