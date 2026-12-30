/**
 * Yon uchi qiya kesilgan bino Master rejadan Binokorga oʻtadi va oʻsha shaklda qaytadi (25.12.2026, egasi: «Qiyshiq, boshqa qiyin formalarda Binokorda ishlamaydimi?»).
 */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Building, Project } from '../../src/core/doc';
import { binoRejasi } from '../../src/core/apartments';
import { bkNatija, bkPaket, bkQabul, bkTosiq, type BkPaket } from '../../src/core/binokor';
import { bkQiyaNuqta, bkQiyaRomi, bkRom, bkRomi, bkShakl, bkTort, qiyaBir, type BkQiya } from '../../src/core/bkshakl';
import { area, frame, type XY } from '../../src/core/geo';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const doc0: Project = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const J = yukla() as (s: string) => any, fr = frame(doc0.origin), mahalliy = (b: Building): XY[] => b.footprint.map(fr.toLocal);
const almash = (doc: Project, b: Building, tahrir: string) => {
  const p = bkPaket(doc, b, binoRejasi(doc, b.id)!, 'B', 1)!, X = JSON.parse(J(`(() => { const p = ${JSON.stringify(p as BkPaket)}; let S = MRU.yasa(p); const ox = Object.assign(MRU.chet(S), { r0: MRU.rejaIzi(S) }), Z = ZN.yad(S), lift = Z.filter(ZN.lift), kv = MRU.guruhlar(S, 'L2').filter(g => g.t === 'kv').map(g => g.n);
    const ustma = Z.some((a, i) => Z.slice(i + 1).some(c => ZN.ustma(ZN.quti(S, a), ZN.quti(S, c)))); ${tahrir}; return JSON.stringify({ N: MRU.natija(S, p, ox, p.t + 1), ox, ustma, kv, j: MRU.reja(S), fas: Object.keys(S.fas), lift: lift.length, zina: Z.length - lift.length }); })()`));
  const N = bkNatija(X.N)!, patch = bkQabul(doc, b, N)!, b2 = { ...b, ...patch } as Building, d2 = { ...doc, buildings: doc.buildings.map(x => (x.id === b.id ? b2 : x)) }; return { ...X, p, N, patch, b2, d2 };
};
const uzoq = (A: XY[], B: XY[]) => Math.max(...A.map(a => Math.min(...B.map(b => Math.hypot(a[0] - b[0], a[1] - b[1])))));
const Q = [31, 38].map(i => doc0.buildings[i]);
const SHAKL: [string, BkQiya[]][] = [['trapetsiya', [{ t: 'KO', x: 7000, y: 15000 }]], ['teskari trapetsiya', [{ t: 'HC', x: 5000, y: 15000 }]], ['parallelogramm', [{ t: 'KO', x: 6000, y: 15000 }, { t: 'HC', x: 6000, y: 15000 }]], ['ikki uchi ham koʻchadan', [{ t: 'KO', x: 6000, y: 5000 }, { t: 'KC', x: 4000, y: 6000 }]], ['bir uchi toʻliq, bir uchi yarim', [{ t: 'HO', x: 6000, y: 15000 }, { t: 'KC', x: 4000, y: 6000 }]]];
/** 36 × 15 m li andozadan 30° ga burilgan bino */
const yasa = (qiya: BkQiya[], dir: 1 | -1, siljish = 0): { doc: Project; b: Building } => {
  const a = Math.PI / 6, P = bkQiyaNuqta(36000, 15000, qiya, dir).map(([x, y]): XY => [(x * Math.cos(a) + y * Math.sin(a)) / 1000, (x * Math.sin(a) - y * Math.cos(a)) / 1000]), r = P.map((_, i) => P[(i + siljish) % P.length]);
  const b = { ...doc0.buildings[31], id: 'qiya', bk: undefined, planEdit: undefined, footprint: r.map(fr.toGeo) } as Building; return { doc: { ...doc0, buildings: [b] }, b };
};

describe('Yon uchi qiya kesilgan bino: Master reja ↔ Binokor', () => {
  it('namunadagi ikkita bino ochiladi; tegilmasa oyoq izi va xonadonlari oʻzgarmaydi', () => {
    for (const b of Q) {
      expect(bkTosiq(mahalliy(b), b)).toBeNull(); const y = almash(doc0, b, ''), pl = binoRejasi(doc0, b.id)!; expect(y.p.qiya!.length).toBe(1); expect(qiyaBir(y.ox.qiya, y.p.qiya, 20)).toBe(true);
      expect([y.ox.L - y.p.L, y.ox.B - y.p.B].map(Math.abs).every(v => v <= 20)).toBe(true); expect(y.patch.footprint).toBeUndefined(); expect(bkShakl(y.b2, mahalliy(y.b2))).toBeTruthy(); expect({ ustma: y.ustma, lift: y.lift, zina: y.zina }).toEqual({ ustma: false, lift: 2, zina: 1 });
      expect([...y.kv].sort()).toEqual(pl.layout.plan!.apts.map(a => a.rooms).sort());
    }
  }, 60000);
  it('qaytgan rejadagi xonalar binoning qiya devorigacha boradi, undan chiqmaydi', () => {
    for (const b of Q) { const y = almash(doc0, b, ''), P = bkQiyaNuqta(y.N.L, y.N.B, y.N.qiya!, 1), yuza = (r: number[][]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
      const halqa = (L: number[]) => L.reduce((r: number[][], v, i) => (i % 2 ? r[r.length - 1].push(v / 100) : r.push([v / 100]), r), []), jami = [...y.j.a.map((a: number[]) => halqa(a.slice(4))), ...y.j.o.map((a: number[]) => halqa(a.slice(4))), ...y.j.y.map((a: number[]) => halqa(a.slice(1)))].reduce((s, r) => s + yuza(r), 0); expect(Math.abs(jami - yuza(P) / 1e6)).toBeLessThan(1.5); }
  }, 60000);
  it('trapetsiya, parallelogramm va ikki uchi kesilgan bino istalgan burchagidan va aylanishda taniladi', () => {
    for (const [nom, qiya] of SHAKL) for (const dir of [1, -1] as const) for (const s of [0, 2]) {
      const { b } = yasa(qiya, dir, s), r = mahalliy(b), R = bkQiyaRomi(r, null)!; expect(R, nom).toBeTruthy(); expect([R.L, R.B].map(v => +v.toFixed(2))).toEqual([36, 15]); const N = bkQiyaNuqta(R.L * 1000, R.B * 1000, R.qiya!, R.dir); expect(N.length).toBe(r.length);
      N.forEach((p, i) => { const q = r[R.c[i]], d = [R.O[0] + (R.u[0] * p[0] + R.d[0] * p[1]) / 1000, R.O[1] + (R.u[1] * p[0] + R.d[1] * p[1]) / 1000]; expect(Math.hypot(q[0] - d[0], q[1] - d[1]), nom).toBeLessThan(0.01); });
      const k = bkRomi(r, { i: R.c[0], dir: R.dir }, null)!; expect(k.c).toEqual(R.c); expect(k.qiya).toEqual(R.qiya);
    }
  });
  it('hamma shakl Binokorda aynan oʻsha oʻlchamda chiqadi va qaytadi', () => {
    for (const [nom, qiya] of SHAKL) { const { doc, b } = yasa(qiya, 1); expect(bkTosiq(mahalliy(b), b), nom).toBeNull(); const y = almash(doc, b, ''); expect(qiyaBir(y.ox.qiya, y.p.qiya, 20), nom + JSON.stringify([y.ox, y.p.qiya])).toBe(true); expect(y.patch.footprint, nom).toBeUndefined(); expect(bkShakl(y.b2, mahalliy(y.b2)), nom).toBeTruthy(); }
  }, 60000);
  it('Binokorda kesik oʻzgarsa yoki toʻgʻrilansa, Master rejada ham shunday boʻladi va yana ochiladi', () => {
    for (const b of Q) { const A = mahalliy(b), y = almash(doc0, b, `const k = Object.values(QSH.kesiklar(S))[0]; S = BP.apply(S, { a: 'qiya', t: k.t, x: k.x - 1000, y: k.y })`), B = mahalliy(y.b2); expect(y.N.qiya).toHaveLength(1); expect(area(B)).toBeGreaterThan(area(A) + 1); expect(uzoq(A, B)).toBeLessThan(1.1); expect(bkShakl(y.b2, B)).toBeTruthy(); expect(qiyaBir(bkPaket(y.d2, y.b2, binoRejasi(y.d2, b.id), 'B', 3)!.qiya, y.N.qiya, 5)).toBe(true);
      const z = almash(doc0, b, `S = BP.apply(S, { a: 'qiya-' })`), C = mahalliy(z.b2); expect(z.N.qiya).toBeUndefined(); expect(bkTort(C)).toBeTruthy(); expect(area(C)).toBeCloseTo(z.N.L * z.N.B / 1e6, 0); expect(bkShakl(z.b2, C)).toBeTruthy();
      const w = almash(z.d2, z.b2, `S = Object.assign({}, S, { yad: [] }); S = BP.apply(S, { a: 'qiya', t: 'HC', x: 4000 })`), D = mahalliy(w.b2); expect(D.length).toBe(4); expect(bkTort(D)).toBeNull(); expect(bkShakl(w.b2, D)).toBeTruthy(); }
  }, 60000);
  it('koʻcha fasadi hovli nuqtasidan uzoq tomonda', () => { const { b } = yasa(SHAKL[0][1], 1), r = mahalliy(b), R = bkQiyaRomi(r, null)!, m: XY = [R.O[0] + R.u[0] * 18 + R.d[0] * 7.5, R.O[1] + R.u[1] * 18 + R.d[1] * 7.5]; for (const s of [40, -40]) { const Z = bkRom(r, [m[0] + R.d[0] * s, m[1] + R.d[1] * s])!; expect(Z.d[0] * R.d[0] + Z.d[1] * R.d[1]).toBeCloseTo(-Math.sign(s), 3); } });
  it('buzuq yozuv rad etiladi, juda kichik kesik va koʻp ogʻgan L ochilmaydi', () => {
    const y = almash(doc0, Q[0], ''); for (const qiya of [[], 5, [{ t: 'XO', x: 4000, y: 4000 }], [{ t: 'KO', x: 1e9, y: 4000 }], [{ t: 'KO', x: 4000 }], [{ t: 'KO', x: 4000, y: 4000 }, { t: 'HO', x: 4000, y: 4000 }]]) expect(bkNatija({ ...y.N, qiya })).toBeNull(); expect(bkNatija({ ...y.N, lsh: { t: 'O', x: 9000, y: 6000 } })).toBeNull();
    expect(bkTosiq(mahalliy(yasa([{ t: 'KO', x: 700, y: 15000 }], 1).b), Q[0])).toMatch(/juda kichik/); expect(bkTosiq(mahalliy(doc0.buildings[30]), doc0.buildings[30])).toBeNull(); /* B-31: 21 m li cheti 0,5 m ogʻgan, endi moslanib ochiladi */ const q31 = mahalliy(doc0.buildings[30]).map((p, i): XY => i === 2 ? [p[0] + 3, p[1] + 3] : p); expect(bkTosiq(q31, doc0.buildings[30])).toMatch(/hali Binokorda ochilmaydi/);
  });
  it('yoʻlak ichida orol boʻlib turgan ombor chekinishga xalaqit bermaydi (B-14, B-31)', () => {
    for (const i of [13, 30]) { const b = doc0.buildings[i], p = bkPaket(doc0, b, binoRejasi(doc0, b.id)!, 'B', 1)!; for (const t of ['kocha', 'pogona', 'burchak']) expect(J(`(() => { try { const S = MRU.yasa(${JSON.stringify(p)}), T = BP.apply(S, { a: 'chekin', t: '${t}' }); return !!T.chek; } catch (e) { return e.message; } })()`), `${i} ${t}`).toBe(true); }
  }, 60000);
  it('Master rejada kesigi oʻzgarsa, loyiha yangi shaklga moslanadi, fasadi qoladi', () => {
    const p = bkPaket(doc0, Q[0], binoRejasi(doc0, Q[0].id)!, 'B', 1)!, qiya = [{ ...p.qiya![0], x: p.qiya![0].x + 1500 }];
    const y = JSON.parse(J(`(() => { const p = ${JSON.stringify(p)}; let S = MRU.yasa(p); S = BP.apply(S, { a: 'fasadT', r: { modul: { tur: 'qovurga', p: { qadam: 700 } } } }); const ox = Object.assign(MRU.chet(S), { n: p.n, h1: p.h1, h: p.h }), y = MRU.moslash(S, Object.assign({}, p, { qiya: ${JSON.stringify(qiya)} }), ox); return JSON.stringify({ qiya: MRU.chet(y.S).qiya, uf: y.S.uf }); })()`)); expect(qiyaBir(y.qiya, qiya, 25)).toBe(true); expect(y.uf?.modul.tur).toBe('qovurga');
  });
});
