import { describe, it, expect } from 'vitest';
import { blankProject, type Building, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import { spacingIssues, staleGen } from '../../src/core/spacing';
import { RULES } from '../../src/norms/rules';

const O: [number, number] = [69.28, 41.31];
const fr = frame(O);
const rect = (x: number, y: number, w: number, h: number): XY[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const bld = (id: string, r: XY[], floors: number, grp?: string): Building => ({ id, footprint: r.map(fr.toGeo), floors, nonRes: 0, use: 'turar', ...(grp ? { gen: { grp, kind: 'oddiy' } } : {}) } as Building);
const doc = (bs: Building[]): Project => ({ ...blankProject('t'), origin: O, buildings: bs });

describe('binolar orasidagi masofa (79-band 2-jadval)', () => {
  it('ustma-ust tushgan binolar — buzilish', () => {
    const d = doc([bld('a', rect(0, 0, 60, 15), 12, 'g1'), bld('b', rect(20, 5, 60, 15), 12, 'g2')]);
    expect(spacingIssues(d).pairs.map(p => p.kind)).toEqual(['ustma-ust']);
    const r = RULES.find(x => x.id === 'spacing-79')!.evaluate({} as never, d);
    expect(r.status).toBe('fail');
  });
  it('parallel uzun tomonlar: 30 m < 2·H (12 qavat) — buzilish; 2·H dan ortiq — mos', () => {
    const H = 12 * blankProject('t').settings.floorHeight;
    expect(spacingIssues(doc([bld('a', rect(0, 0, 60, 15), 12), bld('b', rect(0, 45, 60, 15), 12)])).pairs[0]).toMatchObject({ kind: 'uzun', need: 2 * H });
    expect(spacingIssues(doc([bld('a', rect(0, 0, 60, 15), 12), bld('b', rect(0, 15 + 2 * H + 1, 60, 15), 12)])).pairs).toEqual([]);
  });
  it('umumiy devorli seksiyalar — bitta bino, tekshirilmaydi; generator oʻtishi (6 m) — koʻrib chiqish', () => {
    expect(spacingIssues(doc([bld('a', rect(0, 0, 30, 15), 12, 'g'), bld('b', rect(30, 0, 30, 15), 12, 'g')])).pairs).toEqual([]);
    const p = spacingIssues(doc([bld('a', rect(0, 0, 30, 15), 12, 'g'), bld('b', rect(36, 0, 30, 15), 12, 'g')])).pairs;
    expect(p.map(x => x.kind)).toEqual(['otish']);
  });
});

describe('qoʻllanish doirasi (79-band: 3+ qavatli koʻp kvartirali turar joy va yotoq oʻrinli binolar; 6, 8-izohlar) — 02.11', () => {
  const H = (f: number) => f * blankProject('t').settings.floorHeight;
  const mk = (b: Partial<Building>, r: XY[], id: string): Building => ({ ...bld(id, r, 12), ...b } as Building);
  it('noturar binolar oʻzaro va noturar ↔ turar joy — 2-jadval qoʻyilmaydi', () => {
    expect(spacingIssues(doc([mk({ use: 'ofis' }, rect(0, 0, 60, 15), 'a'), mk({ use: 'ofis' }, rect(0, 30, 60, 15), 'b')])).pairs).toEqual([]);
    expect(spacingIssues(doc([mk({ use: 'ofis' }, rect(0, 0, 60, 15), 'a'), bld('b', rect(0, 30, 60, 15), 12)])).pairs).toEqual([]);
  });
  it('mehmonxona (yotoq oʻrinli) ↔ turar joy — jadval bor, lekin 8-izoh (turar joy oʻzaro) emas: Hmax·kʏ', () => {
    const p = spacingIssues(doc([mk({ use: 'mehmonxona' }, rect(0, 0, 60, 15), 'a'), bld('b', rect(0, 30, 60, 15), 12)])).pairs[0];
    expect(p).toMatchObject({ kind: 'uzun' }); expect(p.need).toBeCloseTo(H(12) * p.ky!, 6); expect(p.need).toBeLessThan(2 * H(12) * 1.2);
  });
  it('uchastkali past uylar (taunhaus) oʻzaro — tekshirilmaydi; koʻp qavatli ↔ taunhaus — 6-izoh: ≥ H, oynasiz tomondan H/2', () => {
    const th = (id: string, r: XY[]) => ({ ...bld(id, r, 3), gen: { grp: id, kind: 'taunhaus', plot: r.map(fr.toGeo) } }) as Building;
    expect(spacingIssues(doc([th('a', rect(0, 0, 40, 10)), th('b', rect(0, 16, 40, 10))])).pairs).toEqual([]);
    const p = spacingIssues(doc([bld('m', rect(0, 0, 60, 15), 12), th('t', rect(0, 35, 40, 10))])).pairs;
    expect(p).toHaveLength(1); expect(p[0]).toMatchObject({ kind: 'yakka', need: H(12) });
    // oynasiz torets (gen.blind) — talab yarmi
    const m2 = { ...bld('m', rect(0, 0, 15, 30), 12, 'g'), gen: { grp: 'g', kind: 'oddiy', blind: [1] } } as Building;
    const q = spacingIssues(doc([m2, th('t', rect(28, 0, 10, 30))])).pairs[0];
    expect(q).toMatchObject({ kind: 'yakka', need: H(12) / 2 });
  });
});

describe('fasad roʻparasida (02.11): faqat burchaklar diagonal yaqin boʻlsa — talab yoʻq', () => {
  it('diagonal joylashgan binolar (burchakdan burchakka) — juftlik yoʻq', () => {
    expect(spacingIssues(doc([bld('a', rect(0, 0, 60, 15), 16), bld('b', rect(70, 25, 60, 15), 16)])).pairs).toEqual([]);
  });
  it('perpendikulyar, uchi qoʻshni fasaddan nariga chiqqan (L shaklida, ro‘para emas) — juftlik yoʻq', () => {
    expect(spacingIssues(doc([bld('a', rect(0, 0, 15, 60), 16), bld('b', rect(25, 65, 60, 15), 16)])).pairs).toEqual([]);
  });
  it('torets uzun fasad roʻparasida — 2·Hmax·0,3 talab qoladi', () => {
    const p = spacingIssues(doc([bld('a', rect(0, 0, 60, 15), 16), bld('b', rect(20, 30, 15, 60), 16)])).pairs;
    expect(p.map(x => x.kind)).toEqual(['uzun-torets']);
  });
});

describe('7-izoh — 10.12 dan doim (egasi), rekonstruksiya rejimidan qat\'i nazar', () => {
  const rec = (d: Project): Project => ({ ...d, settings: { ...d.settings, recon: true } });
  const ev = (d: Project) => RULES.find(x => x.id === 'spacing-79')!.evaluate({} as never, d);
  it('toretslar: jadvaldan kam, yarmidan koʻp — koʻrib chiqish; yarmidan kam — buzilish', () => {
    // 22.12: avto holatda yaqin toretslar oynasiz boʻladi (0,15) — bu yerda ikkalasi qoʻlda oynali (0,3)
    const mk = (gap: number) => doc([{ ...bld('a', rect(0, 0, 30, 15), 12, 'g1'), ends: { 1: 'oynali' } }, { ...bld('b', rect(30 + gap, 0, 30, 15), 12, 'g2'), ends: { 3: 'oynali' } }]);
    expect(ev(mk(15)).status).toBe('review');                       // 10.12: oddiy rejimda ham (H1+H2)·0,3 ≈ 24 m ning yarmi
    expect(spacingIssues(rec(mk(15))).pairs[0]).toMatchObject({ kind: 'torets', red: true });
    const r = ev(rec(mk(15))); expect(r.status).toBe('review'); expect(r.note).toContain('7-izoh');
    expect(ev(rec(mk(10))).status).toBe('fail');                    // 10 m < 24/2
  });
  it('05.11: uzun tomonlar 2·Hmax (8-izoh) ham yarmigacha qisqaradi — ≥ Hmax koʻrib chiqish (TALQIN), < Hmax buzilish', () => {
    const H = spacingIssues(doc([bld('a', rect(0, 0, 60, 15), 12), bld('b', rect(0, 45, 60, 15), 12)])).pairs[0].need / 2;
    const mk = (gap: number) => doc([bld('a', rect(0, 0, 60, 15), 12), bld('b', rect(0, 15 + gap, 60, 15), 12)]);
    expect(ev(mk(H + 2)).status).toBe('review');                     // 10.12: oddiy rejimda ham
    expect(spacingIssues(rec(mk(H + 2))).pairs[0]).toMatchObject({ kind: 'uzun', red: true, s8: true });
    const r = ev(rec(mk(H + 2))); expect(r.status).toBe('review'); expect(r.note).toContain('TALQIN');
    expect(ev(rec(mk(H - 3))).status).toBe('fail');
  });
});

describe('qayta generatsiya: eski avtomatik binolar almashtiriladi', () => {
  it('hududdagi boshqa guruh binosi va ustma-ust tushgani olinadi, qoʻlda chizilgan qoladi', () => {
    const d = doc([bld('old1', rect(10, 10, 20, 15), 9, 'blok'), bld('old2', rect(95, 10, 20, 15), 9, 'blok'), bld('far', rect(300, 300, 20, 15), 9, 'blok'), bld('hand', rect(40, 40, 10, 10), 3)]);
    const s = staleGen(d, 'parsel1', rect(0, 0, 100, 100), [rect(90, 12, 20, 10)]);
    expect(s.bids.sort()).toEqual(['old1', 'old2']);
  });
});

describe('04.11 audit: kʏ = 2,3 va stilobatdagi minoralar', () => {
  const rot = (r: XY[], a: number): XY[] => r.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
  it('45° yoʻnalishda 2·H dan uzoq, lekin H·kʏ dan yaqin — buzilish (avval qidiruv 2·H da toʻxtardi)', () => {
    const a = -Math.PI / 4, tmp = spacingIssues(doc([bld('a', rot(rect(0, 0, 60, 15), a), 12), bld('b', rot(rect(0, 30, 60, 15), a), 12)])).pairs[0];
    expect(tmp?.ky).toBeGreaterThan(2);                       // shu yoʻnalishda kʏ katta
    const H = tmp.need / tmp.ky!, gap = 2.15 * H;            // 2·H < gap < kʏ·H
    const p = spacingIssues(doc([bld('a', rot(rect(0, 0, 60, 15), a), 12), bld('b', rot(rect(0, 15 + gap, 60, 15), a), 12)])).pairs;
    expect(p.map(x => x.kind)).toEqual(['uzun']);
  });
  it('bitta stilobat ustidagi ikki minora oʻzaro tekshiriladi; stilobat ↔ minora — yoʻq', () => {
    const pod = { ...bld('p', rect(0, 0, 80, 60), 2, 'g'), gen: { grp: 'g', kind: 'stilobat' } } as Building;
    const t1 = { ...bld('t1', rect(0, 0, 60, 15), 16, 'g'), z0: 2 } as Building, t2 = { ...bld('t2', rect(0, 40, 60, 15), 16, 'g'), z0: 2 } as Building;
    const p = spacingIssues(doc([pod, t1, t2])).pairs;
    expect(p.map(x => [x.a, x.b, x.kind])).toEqual([['t1', 't2', 'uzun']]);
  });
});

describe('04.11 audit: QMQ 2.01.03-19, 3.1-jadval balandlik va 2-izoh', () => {
  it('monolit 8 ball: 16 qavat — mos, 17 — mos emas; maktab 4 qavat — mos emas, 3 — mos; >9 ballda MTM 3 qavat — mos emas', () => {
    const r = RULES.find(x => x.id === 'seismic-height')!;
    const d = (bs: Building[], ball = 8) => ({ ...doc(bs), settings: { ...doc(bs).settings, seismic: ball } });
    expect(r.evaluate({} as never, d([bld('a', rect(0, 0, 30, 15), 16)])).status).toBe('pass');
    // ShNQ 2.01.06-25: monolit, jadvaldan baland, lekin H ≤ 100 m — «koʻrib chiqish»; > 100 m — mos emas
    expect(r.evaluate({} as never, d([bld('a', rect(0, 0, 30, 15), 17)])).status).toBe('review');
    expect(r.evaluate({} as never, d([bld('a', rect(0, 0, 30, 15), 40)])).status).toBe('fail');
    const kk = (bs: Building[]) => { const x = d(bs); return { ...x, settings: { ...x.settings, construct: 'karkas' as never } }; };
    expect(r.evaluate({} as never, kk([bld('a', rect(0, 0, 30, 15), 30)])).status).toBe('fail');
    expect(r.evaluate({} as never, d([{ ...bld('m', rect(0, 0, 30, 15), 4), use: 'maktab' } as Building])).status).toBe('fail');
    expect(r.evaluate({} as never, d([{ ...bld('m', rect(0, 0, 30, 15), 3), use: 'maktab' } as Building])).status).toBe('pass');
    expect(r.evaluate({} as never, d([{ ...bld('k', rect(0, 0, 30, 15), 3), use: 'mtm' } as Building], 10)).status).toBe('fail');
  });
});

describe('10.12 (egasi): ichki burchak — chok bilan tutashgan qanotlar bitta bino', () => {
  // burchak seksiyasi c, pastki qanot a chapdan tutash, oʻng qanot b (qiya, oʻtkir burchak) c ustidan tutash va a fasadiga yaqin qaraydi
  const a = bld('a', rect(0, 0, 30, 15), 12, 'g'), c = bld('c', rect(30, 0, 15, 15), 12, 'g');
  const b = bld('b', [[33, 15], [45, 15], [38, 45], [26, 45]], 12, 'g');
  it('ikkalasi bitta burchak seksiyasiga tegsa — masofa talab qilinmaydi (qavatlar teng yoki har xil)', () => {
    expect(spacingIssues(doc([a, b, c])).pairs).toEqual([]);
    expect(spacingIssues(doc([a, { ...b, floors: 5 }, c])).pairs).toEqual([]);
  });
  it('burchak seksiyasi boʻlmasa — alohida binolar, oddiy talab', () => {
    expect(spacingIssues(doc([a, b])).pairs.length).toBeGreaterThan(0);
  });
  it('bitta bino ichida parallel qaragan qanotlar (П shakl) — 2·H talabi qoladi', () => {
    const u = [bld('l', rect(0, 0, 15, 60), 12, 'g'), bld('m', rect(15, 0, 30, 15), 12, 'g'), bld('r', rect(45, 0, 15, 60), 12, 'g')];
    expect(spacingIssues(doc(u)).pairs.map(p => p.kind)).toEqual(['uzun']);
  });
});
