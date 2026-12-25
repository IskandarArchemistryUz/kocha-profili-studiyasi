/**
 * Master reja ↔ Binokor (24.12.2026, egasi: «binokorni master rejadagi binoni ushlab binokorga oʻtish va uni redaksiya qilib master rejaga qaytarish»).
 * Toʻliq yoʻl brauzersiz: namuna loyihadagi bino paketga aylanadi, Binokorda tahrirlanadi va Master rejaga qaytadi.
 */
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Building, LngLat, Project } from '../../src/core/doc';
import { binoRejasi, type SecPlan } from '../../src/core/apartments';
import { bkNatija, bkPaket, bkQabul, type BkPaket } from '../../src/core/binokor';
import { bkShakl } from '../../src/core/bkshakl';
import { area, frame, type XY } from '../../src/core/geo';
import { floorVariant, planChecks } from '../../src/core/sectionplan';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const doc0: Project = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const J = yukla() as (s: string) => any;
/** Binokorda: S — paketdan ochilgan loyiha, tahrir — amallar (JS matni, S ni oʻzgartiradi). Qaytadi: Master rejaga ketadigan natija */
const binokorda = (p: BkPaket, tahrir: string): any => JSON.parse(J(`(() => { const p = ${JSON.stringify(p)}; let S = MRU.yasa(p); const ox = Object.assign(MRU.chet(S), { r0: p.rj ? '' : MRU.rejaIzi(S) }), kv = () => MRU.guruhlar(S, 'L2').filter(g => g.t === 'kv'); ${tahrir}; return JSON.stringify(MRU.natija(S, p, ox, p.t + 1)); })()`));
const almash = (doc: Project, i: number, tahrir: string) => {
  const b = doc.buildings[i], pl = binoRejasi(doc, b.id)!, p = bkPaket(doc, b, pl, `B-${i + 1}`, 1)!, N = bkNatija(binokorda(p, tahrir))!, patch = bkQabul(doc, b, N)!, b2 = { ...b, ...patch } as Building, d2 = { ...doc, buildings: doc.buildings.map(x => (x.id === b.id ? b2 : x)) };
  return { b, pl, p, N, patch, b2, d2, pl2: binoRejasi(d2, b.id)! };
};
const kv = (pl: SecPlan) => pl.layout.plan!.apts, jami = (pl: SecPlan) => { const P = pl.layout.plan!; return [...P.apts.map(a => a.ring), ...P.rooms.map(q => q.ring), ...P.mop, ...P.stairs, ...P.lifts, ...P.rest].reduce((s, r) => s + area(r), 0); };
const orta = (r: XY[]): XY => [(Math.min(...r.map(p => p[0])) + Math.max(...r.map(p => p[0]))) / 2, (Math.min(...r.map(p => p[1])) + Math.max(...r.map(p => p[1]))) / 2];

describe('Master reja ↔ Binokor: qavat rejasi', () => {
  // eng katta toʻrtburchak xonadon (yoʻlak boʻyida) oʻrtasidan koʻndalang devor va yangi qismga yoʻlakdan eshik: bitta xonadon ikkita boʻladi
  const BOL = `const g = kv().filter(q => q.R[0].poly.length === 4).sort((a, b) => b.R[0].net - a.R[0].net)[0], r = g.R[0], X = r.poly.map(q => q.x), Y = r.poly.map(q => q.y), x = Math.round((Math.min(...X) + Math.max(...X)) / 200) * 100 + 1500; // eshik oʻrtada: devor undan 1,5 m narida
    S = OQ.apply(S, { a: 'devor+', l: 'L2', p: [x, Math.min(...Y)], r: [x, Math.max(...Y)], aniq: 1 }); const yangi = BP.xonalar(S.M, 'L2').find(q => !q.name && q.net > 5), yol = MRU.guruhlar(S, 'L2').filter(q => q.t === 'y' || q.t === 'z').flatMap(q => q.R);
    const w = S.M.el.filter(e => e.cat === 'wall' && e.level === 'L2').map(e => ({ e, g: BP.pos(S.M, e) })).flatMap(({ e, g }) => { const L = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y), u = { x: (g.b.x - g.a.x) / L, y: (g.b.y - g.a.y) / L }, R = []; for (let s = 700; s < L - 700; s += 100) { const P = { x: g.a.x + u.x * s, y: g.a.y + u.y * s }, A = { x: P.x - u.y * 300, y: P.y + u.x * 300 }, B = { x: P.x + u.y * 300, y: P.y - u.x * 300 }; if (inPoly(A, yangi.poly) && yol.some(q => inPoly(B, q.poly)) || inPoly(B, yangi.poly) && yol.some(q => inPoly(A, q.poly))) R.push({ id: e.id, s }); } return R; });
    S = OQ.apply(S, { a: 'eshik+', id: w[Math.floor(w.length / 2)].id, s: w[Math.floor(w.length / 2)].s })`;
  let a0: ReturnType<typeof almash>, bol: ReturnType<typeof almash>;
  beforeAll(() => { a0 = almash(doc0, 1, ''); bol = almash(doc0, 1, BOL); }, 120000);

  it('reja oʻzgarmagan boʻlsa, qavat rejasi yuborilmaydi va Master rejadagisi qoladi', () => {
    expect(a0.N.j).toBeUndefined(); expect(a0.patch.footprint).toBeUndefined(); expect(a0.pl2.edited).toBeUndefined();
    expect(kv(a0.pl2).map(a => Math.round(a.area))).toEqual(kv(a0.pl).map(a => Math.round(a.area)));
  });
  it('xonadon ikkiga boʻlinsa, Master rejada ham ikkita: yoʻlakka eshigi, derazasi bor, yuzalar yigʻindisi qavatga teng', () => {
    expect(bol.pl2.edited).toBe('binokor'); expect(kv(bol.pl2).length).toBe(kv(bol.pl).length + 1); expect(bol.N.y.q.at(-1)![6]).toBe(kv(bol.pl).length + 1);
    expect(jami(bol.pl2)).toBeCloseTo(area(bol.pl2.ring), 0);
    for (const a of kv(bol.pl2)) { expect(a.mods.length).toBeGreaterThan(0); expect(a.rooms).toBeGreaterThan(0); expect(a.doorLen ?? 1).toBeGreaterThan(0.85); }
    const P = bol.pl2.layout.plan!; expect(P.stairs.length).toBe(1); expect(P.lifts.length).toBe(bol.pl.layout.plan!.lifts.length); expect(P.sections.length).toBe(1); expect(P.sections[0].apts.length).toBe(P.apts.length);
    const xato = (pl: SecPlan) => planChecks(pl.layout.plan!, 18, pl.layout.mods).filter(c => c.ok === false).map(c => c.id).sort(); expect(xato(bol.pl2)).toEqual(xato(bol.pl)); expect(floorVariant(P, 'first', bol.pl2.layout.mods).apts.length).toBeGreaterThan(0);
  });
  it('boʻlingan xonadonning ikki qismi ham maydoniga mos nom oladi, tegilmagani oʻz nomida qoladi', () => {
    const N = (tahrir: string): [string, number][] => JSON.parse(J(`(() => { const p = ${JSON.stringify(bol.p)}; let S = MRU.yasa(p); const kv = () => MRU.guruhlar(S, 'L2').filter(g => g.t === 'kv'); ${tahrir}; return JSON.stringify(kv().map(g => [g.R[0].name, Math.round(g.R.reduce((s, r) => s + r.net, 0))]).sort((a, b) => a[1] - b[1])); })()`)), A = N(''), B = N(BOL);
    const yangi = B.filter(b => !A.some(a => a[1] === b[1])); expect(yangi.length).toBe(2); expect(yangi.every(b => /^[1-4] xonali kvartira$/.test(b[0]))).toBe(true); expect(yangi.map(b => +b[0][0]).sort()).toEqual(kv(bol.pl2).filter(a => !kv(bol.pl).some(q => Math.abs(area(q.ring) - area(a.ring)) < 0.5)).map(a => a.rooms).sort()); // Master rejadagi son bilan bir xil
    expect(B.filter(b => !yangi.includes(b)).map(b => b[0])).toEqual(A.filter(a => B.some(b => b[1] === a[1])).map(a => a[0]));
  });
  it('bino surilsa va burilsa, reja u bilan birga yuradi', () => {
    const fr = frame(doc0.origin), bur = (q: LngLat): LngLat => { const [x, y] = fr.toLocal(q), c = Math.cos(0.5), s = Math.sin(0.5); return fr.toGeo([x * c - y * s + 400, x * s + y * c + 300]); };
    const b3 = { ...bol.b2, footprint: bol.b2.footprint.map(bur) }, d3 = { ...bol.d2, buildings: [...bol.d2.buildings.filter(x => x.id !== b3.id), b3] }, p3 = binoRejasi(d3, b3.id)!;
    expect(p3.edited).toBe('binokor'); expect(kv(p3).length).toBe(kv(bol.pl2).length);
    const A = kv(bol.pl2)[0].ring.map(p => fr.toLocal(bur(fr.toGeo(p)))), o = orta(A), y = kv(p3).map(a => orta(a.ring)).sort((p, q) => Math.hypot(p[0] - o[0], p[1] - o[1]) - Math.hypot(q[0] - o[0], q[1] - o[1]))[0]; expect(Math.hypot(y[0] - o[0], y[1] - o[1])).toBeLessThan(0.05);
  });
  it('qaytadan ochib, tegmasdan qaytarilsa ham reja yoʻqolmaydi; Master rejada oʻlchami oʻzgarsa, generator rejasi olinadi', () => {
    const p = bkPaket(bol.d2, bol.b2, bol.pl2, 'B-2', 5)!; expect(p.rj).toBe(1);
    const N = bkNatija(binokorda(p, ''))!; expect(N.j).toBeTruthy(); expect(N.j!.a.length).toBe(kv(bol.pl2).length);
    const fr = frame(doc0.origin), r = bol.b2.footprint.map(fr.toLocal), keng = { ...bol.b2, footprint: r.map((q): LngLat => fr.toGeo([q[0] * 1.2, q[1]])) }; expect(bkShakl(keng, keng.footprint.map(fr.toLocal))).toBeNull();
    expect(binoRejasi({ ...bol.d2, buildings: bol.d2.buildings.map(x => (x.id === keng.id ? keng : x)) }, keng.id)?.edited).toBeUndefined();
  });
  it('namuna loyihadagi hamma toʻgʻri burchakli va L shaklli binoda reja oʻzidek qaytadi: xonadonlar, yuzalar, zina va liftlar, tekshiruvlar', () => {
    const X: string[] = []; let soni = 0; const xato = (pl: SecPlan) => planChecks(pl.layout.plan!, 18, pl.layout.mods).filter(c => c.ok === false).map(c => c.id).sort().join(' ');
    doc0.buildings.forEach((b, i) => {
      const pl = binoRejasi(doc0, b.id), p = pl && bkPaket(doc0, b, pl, `B-${i + 1}`, 1); if (!pl || !p?.q) return; soni++;
      const N = bkNatija(binokorda({ ...p, rj: 1 }, ''))!, b2 = { ...b, ...bkQabul(doc0, b, N)! } as Building, P2 = binoRejasi({ ...doc0, buildings: doc0.buildings.map(x => (x.id === b.id ? b2 : x)) }, b.id)!, A = kv(pl), B = kv(P2), farq = (nom: string, a: unknown, z: unknown) => { if (String(a) !== String(z)) X.push(`B-${i + 1} ${nom}: ${a} → ${z}`); };
      farq('manba', 'binokor', P2.edited); farq('xonadon', A.length, B.length); farq('xonalar', A.map(a => a.rooms).sort(), B.map(a => a.rooms).sort()); farq('zina', pl.layout.plan!.stairs.length, P2.layout.plan!.stairs.length); farq('lift', pl.layout.plan!.lifts.length, P2.layout.plan!.lifts.length);
      farq('seksiya', pl.layout.plan!.sections.length, P2.layout.plan!.sections.length); farq('tekshiruv', xato(pl), xato(P2)); const S = p.lsh ? (p.L * p.B - (p.lsh.t === 'O' ? p.L - p.lsh.x : p.lsh.x) * p.lsh.y) / 1e6 : area(P2.ring); /* L shaklida Binokor oʻlchami: oyoq izi namunada bir necha sm qiyshiq */ if (Math.abs(jami(P2) - S) > 1) X.push(`B-${i + 1} yuza ${jami(P2).toFixed(1)} / ${S.toFixed(1)}`);
      const uz = A.map(a => Math.min(...B.map(q => Math.hypot(orta(q.ring)[0] - orta(a.ring)[0], orta(q.ring)[1] - orta(a.ring)[1]) + Math.abs(area(q.ring) - area(a.ring)) / 10))); if (Math.max(...uz) > 0.6) X.push(`B-${i + 1} xonadon joyi ${Math.max(...uz).toFixed(2)}`);
    });
    expect(X).toEqual([]); expect(soni).toBeGreaterThan(30);
  }, 60000);
  it('Master rejada oʻlchami koʻp oʻzgarsa, reja qaytadan olinadi, fasad, tom va qoplamasi esa saqlanadi', () => {
    const f = (dL: number) => JSON.parse(J(`(() => { const p = ${JSON.stringify(bol.p)}; let S = BP.apply(BP.apply(MRU.yasa(p), { a: 'deraza', w: 1200 }), { a: 'xos', f: 'K', q: [1, null], o: null, p: { mat: 'tosh' } }); S = BP.apply(S, { a: 'fasadT', r: { modul: { tur: 'qovurga', p: { qadam: 700 } }, forma: { tur: 'tolqin' }, rang: { tur: 'oq' } } }); S = BP.apply(S, { a: 'tom', t: 'tolqin' });
      const ox = Object.assign(MRU.chet(S), { n: p.n, h1: p.h1, h: p.h }), y = MRU.moslash(S, Object.assign({}, p, { L: p.L + ${dL} }), ox); return JSON.stringify({ yangi: y.yangi || 0, matn: y.matn, L: MRU.chet(y.S).L - ox.L, uf: y.S.uf, tom: y.S.tom.t, w: y.S.dz.w, x: (y.S.fas.K.x || []).some(r => r.p.mat === 'tosh'), devor: ['K', 'H', 'O', 'C'].every(f => ['L1', 'L2'].every(l => { const w = y.S.M.el.find(e => e.id === y.S.fas[f].walls[l]), Q = BP.bino(y.S), N = w ? [w.a, w.b].map(n => resolve(y.S.M, n)) : []; return N.length === 2 && w.level === l && N.every(n => Math.abs(f === 'K' ? n.y - Q.yh : f === 'H' ? n.y - Q.yl : f === 'O' ? n.x - Q.xr : n.x - Q.xl) < 5); })), farq: y.iz ? y.iz !== MRU.izi(y.S) : null, kv: MRU.guruhlar(y.S, 'L2').filter(g => g.t === 'kv').length }); })()`));
    const kop = f(-4000), oz = f(-1000); expect(kop.yangi).toBe(1); expect(oz.yangi).toBe(0);
    [kop, oz].forEach(y => { expect(y.uf?.modul).toEqual({ tur: 'qovurga', p: { qadam: 700 } }); expect(y.tom).toBe('tolqin'); expect(y.w).toBe(1200); expect(y.x).toBe(true); expect(y.devor).toBe(true); expect(y.kv).toBeGreaterThan(3); });
    expect(Math.abs(kop.L + 4000)).toBeLessThan(25); expect(Math.abs(oz.L + 1000)).toBeLessThan(25); expect(kop.matn).toMatch(/fasadi va tomi saqlandi$/); expect(kop.farq).toBe(true); // Master rejada bu koʻrinish hali yoʻq: qaytarish tugmasi yonadi
  });
  it('buzuq yozuv rad etiladi', () => {
    const N = JSON.parse(JSON.stringify(bol.N)); for (const buz of [(j: any) => { j.a[0][0] = 1.5; }, (j: any) => { j.a[0].push(3); }, (j: any) => { j.z[0][3] = j.z[0][1] - 5; }, (j: any) => { j.y = []; }, (j: any) => { j.o = 'x'; }]) { const M = JSON.parse(JSON.stringify(N)); buz(M.j); expect(bkNatija(M)!.j).toBeUndefined(); }
  });
});

describe('Master rejadagi seksiya Binokorda: zina va liftlar', () => {
  const fr = frame(doc0.origin), b37 = doc0.buildings.find(b => b.id === 'b_3f53a08d7e8e')!, r0 = b37.footprint.map(fr.toLocal);
  /** B-37 oʻrnida L × B metrli, n qavatli toʻrtburchak seksiya */
  const seksiya = (L: number, B: number, n: number): { doc: Project; b: Building } => {
    const u = (i: number): [number, number, number] => { const x = r0[i][0] - r0[0][0], y = r0[i][1] - r0[0][1], l = Math.hypot(x, y); return [x / l, y / l, l]; }, [ax, ay, al] = u(1), [bx, by, bl] = u(3), [p, q] = al >= bl ? [L, B] : [B, L];
    const b = { ...b37, floors: n, footprint: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]): LngLat => fr.toGeo([r0[0][0] + ax * p * i + bx * q * j, r0[0][1] + ay * p * i + by * q * j])) } as Building; return { doc: { ...doc0, buildings: doc0.buildings.map(x => (x.id === b.id ? b : x)) }, b };
  };
  const yadro = (L: number, B: number, n: number): { ustma: string[]; ogoh: string[]; soni: number; qoshni: number } => {
    const { doc, b } = seksiya(L, B, n), p = bkPaket(doc, b, binoRejasi(doc, b.id)!, 'B-37', 1)!;
    return JSON.parse(J(`(() => { const S = MRU.yasa(${JSON.stringify(p)}), Z = ZN.yad(S), lift = Z.filter(z => ZN.lift(z)), ustma = Z.flatMap((a, i) => Z.slice(i + 1).filter(c => ZN.ustma(ZN.quti(S, a), ZN.quti(S, c))).map(c => a.id + a.t + '×' + c.id + c.t)), X = BP.expand(S);
      return JSON.stringify({ ustma, soni: lift.length, qoshni: lift.length < 2 ? 0 : Math.hypot(lift[0].x - lift[1].x, lift[0].y - lift[1].y), ogoh: BP.tekshir(S, X, analyze(X)).map(z => z.m || z.matn || JSON.stringify(z)).filter(m => /lift/i.test(m)) }); })()`));
  };
  it('oddiy enli seksiyada (15 m) liftlar Master rejadagi oʻrnida turadi', () => { const y = yadro(34.5, 15, 7); expect(y).toMatchObject({ ustma: [], ogoh: [], soni: 2 }); expect(y.qoshni).toBeLessThan(2300); });
  it('ensiz seksiyada liftlar zina, devor va eshik ustiga tushmaydi: shu yoʻlakda yaqin boʻsh joyga qoʻyiladi', () => {
    for (const [L, B, n] of [[22, 12.4, 7], [22, 12.4, 15], [28, 13, 9]] as [number, number, number][]) { const y = yadro(L, B, n); expect({ L, B, n, ...y, qoshni: 0 }).toEqual({ L, B, n, ustma: [], ogoh: [], soni: 2, qoshni: 0 }); }
  }, 60_000);
});
