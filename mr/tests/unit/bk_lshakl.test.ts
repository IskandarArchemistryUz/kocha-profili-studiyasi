/**
 * L shaklli bino Master rejadan Binokorga oʻtadi va oʻsha shaklda qaytadi (25.12.2026, egasi: «Qiyshiq, boshqa qiyin formalarda Binokorda ishlamaydimi?»).
 */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Building, Project } from '../../src/core/doc';
import { binoRejasi } from '../../src/core/apartments';
import { bkNatija, bkPaket, bkQabul, bkTosiq, type BkPaket } from '../../src/core/binokor';
import { bkL, bkRomi, bkShakl } from '../../src/core/bkshakl';
import { area, frame, type XY } from '../../src/core/geo';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const doc0: Project = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const J = yukla() as (s: string) => any, fr = frame(doc0.origin), mahalliy = (b: Building): XY[] => b.footprint.map(fr.toLocal);
const almash = (doc: Project, b: Building, tahrir: string) => {
  const p = bkPaket(doc, b, binoRejasi(doc, b.id)!, 'B', 1)!, X = JSON.parse(J(`(() => { const p = ${JSON.stringify(p as BkPaket)}; let S = MRU.yasa(p); const ox = Object.assign(MRU.chet(S), { r0: MRU.rejaIzi(S) }), Z = ZN.yad(S), lift = Z.filter(ZN.lift);
    const ustma = Z.some((a, i) => Z.slice(i + 1).some(c => ZN.ustma(ZN.quti(S, a), ZN.quti(S, c)))), yonma = lift.length < 2 ? 0 : Math.hypot(lift[0].x - lift[1].x, lift[0].y - lift[1].y); ${tahrir}; return JSON.stringify({ N: MRU.natija(S, p, ox, p.t + 1), ustma, yonma, lift: lift.length, zina: Z.length - lift.length }); })()`));
  const N = bkNatija(X.N)!, patch = bkQabul(doc, b, N)!, b2 = { ...b, ...patch } as Building, d2 = { ...doc, buildings: doc.buildings.map(x => (x.id === b.id ? b2 : x)) }; return { ...X, p, N, patch, b2, d2 };
};
const L = doc0.buildings.filter(b => bkL(mahalliy(b)) && !bkTosiq(mahalliy(b), b)), uzoq = (A: XY[], B: XY[]) => Math.max(...A.map(a => Math.min(...B.map(b => Math.hypot(a[0] - b[0], a[1] - b[1])))));

describe('L shaklli bino: Master reja ↔ Binokor', () => {
  it('namunadagi oʻnta L bino ochiladi; tegilmasa oyoq izi oʻzgarmaydi, zina va liftlar bir-biriga tushmaydi', () => {
    expect(L.length).toBe(10); const T = new Set<string>();
    for (const b of L) { const y = almash(doc0, b, ''); T.add(y.N.lsh!.t); expect(y.patch.footprint).toBeUndefined(); expect(y.b2.bk!.lsh).toEqual(y.p.lsh); expect(bkShakl(y.b2, mahalliy(y.b2))).toBeTruthy(); expect({ ustma: y.ustma, lift: y.lift, zina: y.zina }).toEqual({ ustma: false, lift: 2, zina: 1 }); expect(y.yonma).toBeLessThan(2400); }
    expect([...T].sort()).toEqual(['C', 'O']);
  }, 60000);
  it('konturi teskari aylangan boʻlsa ham bir xil ochiladi', () => {
    for (const b of L.slice(0, 4)) { const t = { ...b, footprint: [...b.footprint].reverse() }, d = { ...doc0, buildings: doc0.buildings.map(x => (x.id === b.id ? t : x)) }, y = almash(d, t, ''); expect(y.p.lsh).toEqual(bkRomi(mahalliy(b), undefined, null)!.lsh); expect(y.patch.footprint).toBeUndefined(); expect(bkShakl(y.b2, mahalliy(t))).toBeTruthy(); }
  }, 60000);
  it('hovli qanoti ensizlashsa, faqat ichki burchak suriladi va shakl oʻz oʻrnida qoladi', () => {
    for (const b of L) { const y = almash(doc0, b, `const k = LSH.kesik(S); S = Object.assign({}, S, { yad: [] }); S = BP.apply(S, { a: 'burchak', t: k.t, x: k.x + (k.t === 'O' ? -2000 : 2000), y: k.y })`), A = mahalliy(b), B = mahalliy(y.b2); expect(bkL(B)).toBeTruthy();
      expect(area(A) - area(B)).toBeGreaterThan(8); expect(uzoq(A, B)).toBeLessThan(2.1); expect(A.map(p => +uzoq([p], B).toFixed(2)).sort().slice(0, 4).at(-1)).toBeLessThan(0.2); expect(bkShakl(y.b2, B)).toBeTruthy(); const q = bkPaket(y.d2, y.b2, binoRejasi(y.d2, b.id), 'B', 3)!; expect(q.lsh).toEqual(y.N.lsh); }
  }, 60000);
  it('L toʻrtburchakka, toʻrtburchak L ga aylansa, Master rejada ham shunday boʻladi va yana ochiladi', () => {
    for (const b of [L[0], L[1]]) { const y = almash(doc0, b, `S = BP.apply(S, { a: 'burchak-' })`), B = mahalliy(y.b2); expect(y.N.lsh).toBeUndefined(); expect(B.length).toBe(4); expect(area(B)).toBeCloseTo(y.N.L * y.N.B / 1e6, 0); expect(bkShakl(y.b2, B)).toBeTruthy();
      const z = almash(y.d2, y.b2, `S = Object.assign({}, S, { yad: [] }); S = BP.apply(S, { a: 'burchak', t: 'C' })`), C = mahalliy(z.b2); expect(bkL(C)).toBeTruthy(); expect(z.N.lsh!.t).toBe('C'); expect(bkShakl(z.b2, C)).toBeTruthy(); expect(uzoq(C.filter(p => uzoq([p], B) < 0.1), B)).toBeLessThan(0.1); expect(C.filter(p => uzoq([p], B) < 0.1).length).toBe(3); }
  }, 60000);
  it('buzuq burchak yozuvi rad etiladi', () => { const y = almash(doc0, L[0], ''); for (const lsh of [{ t: 'X', x: 9000, y: 6000 }, { t: 'O', x: 1e9, y: 6000 }, { t: 'O', x: 9000 }, 5]) expect(bkNatija({ ...y.N, lsh })).toBeNull(); });
  it('Master rejada qanoti oʻzgarsa, Binokor loyihasi yangi shaklga moslanadi, fasadi qoladi', () => {
    const p = bkPaket(doc0, L[0], binoRejasi(doc0, L[0].id)!, 'B', 1)!, lsh = { ...p.lsh!, y: p.lsh!.y + 1500 };
    const y = JSON.parse(J(`(() => { const p = ${JSON.stringify(p)}; let S = MRU.yasa(p); S = BP.apply(S, { a: 'fasadT', r: { modul: { tur: 'qovurga', p: { qadam: 700 } } } }); const ox = Object.assign(MRU.chet(S), { n: p.n, h1: p.h1, h: p.h }), y = MRU.moslash(S, Object.assign({}, p, { lsh: ${JSON.stringify(lsh)} }), ox); return JSON.stringify({ lsh: MRU.chet(y.S).lsh, uf: y.S.uf, matn: y.matn }); })()`));
    expect(Math.abs(y.lsh.y - lsh.y)).toBeLessThan(25); expect(y.lsh.t).toBe(lsh.t); expect(y.uf?.modul.tur).toBe('qovurga');
  });
});
