/**
 * Yoysimon bino va halqa Binokordan Master rejaga oʻsha shaklda qaytadi va yana ochiladi (25.12.2026, egasi: «Agar forma dumaloq, aylana sifat bo'lsa, bunaqa formalarda chiqara olmayapti»).
 */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Building, Project } from '../../src/core/doc';
import { binoRejasi } from '../../src/core/apartments';
import { bkNatija, bkPaket, bkQabul, bkTosiq, type BkPaket } from '../../src/core/binokor';
import { bkBuk, bkDunyo, bkEgriNuqta, bkHajmlar, bkMaydon, bkRomi, bkRuxsat, bkShakl, bkTort, bkTozala, bkXonadon, chokmi, type BkEgri } from '../../src/core/bkshakl';
import { area, frame, type XY } from '../../src/core/geo';
import { entriesOf } from '../../src/core/landscape';
import { roomsFit } from '../../src/core/sectionplan';
import { binoShakl, chizma } from '../../src/agent/buyruq/kontur';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const doc0: Project = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const J = yukla() as (s: string) => any, fr = frame(doc0.origin), mahalliy = (b: Building): XY[] => b.footprint.map(fr.toLocal);
/** 30° ga burilgan 48 × 14 m li bino, yakka turadi */
const a = Math.PI / 6, yasa = (dir: 1 | -1): { doc: Project; b: Building } => {
  const P: XY[] = dir === 1 ? [[0, 0], [48, 0], [48, 14], [0, 14]] : [[0, 0], [0, 14], [48, 14], [48, 0]], b = { ...doc0.buildings[31], id: 'egri', bk: undefined, planEdit: undefined, footprint: P.map(([x, y]) => fr.toGeo([x * Math.cos(a) + y * Math.sin(a), x * Math.sin(a) - y * Math.cos(a)])) } as Building; return { doc: { ...doc0, buildings: [b] }, b };
};
/** S0 — Binokorda oldin saqlangan loyiha; boʻlmasa paketdan yasaladi */
const almash = (doc: Project, b: Building, tahrir: string, S0?: string) => {
  const p = bkPaket(doc, b, binoRejasi(doc, b.id), 'B', 1)!, X = JSON.parse(J(`(() => { const p = ${JSON.stringify(p as BkPaket)}; EG.manba(Z => MRU.halqaga(Z, p)); let S = ${S0 ?? 'MRU.yasa(p)'}; const ox = Object.assign(MRU.chet(S), { r0: MRU.rejaIzi(S) }); ${tahrir}; return JSON.stringify({ N: MRU.natija(S, p, ox, p.t + 1), ox, S, xon: BL.yengil(S).s.xon }); })()`));
  const N = bkNatija(X.N)!, patch = bkQabul(doc, b, N)!, b2 = { ...b, ...patch } as Building, d2 = { ...doc, buildings: [b2] }; return { ...X, p, N, patch, b2, d2 };
};
const YOY = `S = BP.apply(S, { a: 'yoy', r: 30000 })`, BOTIQ = `S = BP.apply(S, { a: 'yoy', r: 40000, q: -1 })`, HALQA = `S = BP.apply(S, { a: 'yoy', t: 'halqa' })`;
const HAMMA: [string, string, BkEgri['t']][] = [['yoy', YOY, 'yoy'], ['botiq yoy', BOTIQ, 'yoy'], ['halqa', HALQA, 'halqa']];

describe('Yoysimon bino va halqa: Master reja ↔ Binokor', () => {
  it('oyoq izi va hajmi egilgan holida keladi, maydoni va xonadonlari saqlanadi', () => {
    for (const dir of [1, -1] as const) for (const [nom, amal, t] of HAMMA) {
      const { doc, b } = yasa(dir), y = almash(doc, b, amal), r = mahalliy(y.b2); expect(y.N?.egri?.t, nom).toBe(t); expect(r.length).toBeGreaterThan(12);
      const s = bkShakl(y.b2, r)!; expect(s, nom).toBeTruthy(); const toza = t === 'halqa' ? (y.N.L - 400) * y.N.B / 1e6 : y.N.L * y.N.B / 1e6; expect(Math.abs(area(r) / toza - 1), nom).toBeLessThan(0.01);
      expect(Math.abs(bkMaydon(y.b2, r)! / (toza * y.b2.floors) - 1), nom).toBeLessThan(0.02); expect(bkXonadon(y.b2, r)).toBe(y.xon);
      const H = bkHajmlar(y.b2, r)!; for (const q of H[H.length - 1].ring) expect(Math.min(...r.map((p, i) => { const e = r[(i + 1) % r.length], l2 = (e[0] - p[0]) ** 2 + (e[1] - p[1]) ** 2 || 1, k = Math.max(0, Math.min(1, ((q[0] - p[0]) * (e[0] - p[0]) + (q[1] - p[1]) * (e[1] - p[1])) / l2)); return Math.hypot(q[0] - p[0] - k * (e[0] - p[0]), q[1] - p[1] - k * (e[1] - p[1])); })), nom).toBeLessThan(0.25);
    }
  }, 60000);
  it('Binokordagi va Master rejadagi bukish bitta', () => {
    for (const [nom, amal] of HAMMA) { const { doc, b } = yasa(1), y = almash(doc, b, amal), E = bkBuk(y.N.L, y.N.B, y.N.egri!); for (const [x, z] of [[300, 0], [9000, 14000], [y.N.L / 2, 5000], [y.N.L - 300, 14000]]) { const p = JSON.parse(J(`(() => { const E = EG.ber(${JSON.stringify(y.S)}), q = E.buk(${x + y.N.x}, ${z + y.N.y0}); return JSON.stringify([q.x, q.y]); })()`)), q = E.buk(x, z); expect(Math.hypot(p[0] - y.N.x - q[0], p[1] - y.N.y0 - q[1]), nom).toBeLessThan(2); } }
  }, 60000);
  it('koʻcha fasadining oʻrtasi joyidan qoʻzgʻalmaydi, qavariq tomoni koʻchaga qaraydi', () => {
    const { doc, b } = yasa(1), y = almash(doc, b, YOY), r = mahalliy(y.b2), R = bkRomi(r, y.b2.bk, null)!, A = bkRomi(mahalliy(b), { i: y.p.i, dir: y.p.dir }, null)!, orta = bkDunyo(A, 24000, 14000);
    expect(Math.min(...r.map(p => Math.hypot(p[0] - orta[0], p[1] - orta[1])))).toBeLessThan(0.05); const chuq = (p: XY) => (p[0] - orta[0]) * R.d[0] + (p[1] - orta[1]) * R.d[1]; expect(Math.max(...r.map(chuq))).toBeLessThan(0.05);
  }, 60000);
  it('qaytgan bino yana ochiladi: loyihasi bor boʻlsa oʻzi, boʻlmasa shu shakldagi yangisi', () => {
    for (const [nom, amal] of HAMMA) { const { doc, b } = yasa(1), y = almash(doc, b, amal), r = mahalliy(y.b2); expect(bkTosiq(r, y.b2), nom).toBeNull(); expect(bkTozala(y.b2.bk, r.length)?.egri, nom).toEqual(y.N.egri);
      const z = almash(y.d2, y.b2, '', JSON.stringify(y.S)); expect(z.p.egri).toEqual(y.N.egri); expect(z.patch.footprint, nom).toBeUndefined(); expect(J(`MRU.moslash(${JSON.stringify(y.S)}, ${JSON.stringify(z.p)}, ${JSON.stringify({ ...y.N, y: 0, j: 0, n: y.b2.floors })})`), nom).toBeNull();
      const w = almash(y.d2, y.b2, ''); expect(w.N.egri, nom).toEqual(y.N.egri); expect(Math.abs(w.N.L - y.N.L)).toBeLessThan(21); expect(w.patch.footprint, nom).toBeUndefined(); }
  }, 60000);
  it('yana toʻgʻrilansa, Master rejada ham toʻrtburchak boʻladi', () => { const { doc, b } = yasa(1), y = almash(doc, b, YOY), z = almash(y.d2, y.b2, `S = BP.apply(S, { a: 'yoy-' })`, JSON.stringify(y.S)), r = mahalliy(z.b2); expect(z.N.egri).toBeUndefined(); expect(bkTort(r)).toBeTruthy(); expect(bkShakl(z.b2, r)).toBeTruthy(); expect(area(r)).toBeCloseTo(48 * 14, 0); const A = mahalliy(b); for (const p of r) expect(Math.min(...A.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])))).toBeLessThan(0.05); }, 60000);
  it('Master rejada egilish bekor qilinsa, Binokordagi loyiha ham toʻgʻrilanadi; qaytarilmagan tahrir esa saqlanadi', () => {
    const { doc, b } = yasa(1), y = almash(doc, b, YOY), p = JSON.stringify(y.p), S = JSON.stringify(y.S), tur = (old: string) => J(`(() => { const y = MRU.moslash(${S}, ${p}, Object.assign(MRU.chet(${S}), { n: ${y.p.n}, h1: ${y.p.h1}, h: ${y.p.h} }${old})); return y ? EG.bor(y.S) : null; })()`); expect(tur('')).toBe(false); expect(tur(', { egri: undefined }')).toBeNull();
  }, 60000);
  it('surilsa va burilsa shakl birga yuradi; choʻzilsa qulf qoʻymaydi', () => {
    for (const [nom, amal] of HAMMA) { const { doc, b } = yasa(1), y = almash(doc, b, amal), r = mahalliy(y.b2), k = 0.7, bur = r.map(([x, z]): XY => [x * Math.cos(k) - z * Math.sin(k) + 40, x * Math.sin(k) + z * Math.cos(k) - 15]); const c = { ...y.b2, footprint: bur.map(fr.toGeo) }; expect(bkShakl(c, mahalliy(c)), nom).toBeTruthy();
      const joy = (f: Building['footprint']) => f.map(fr.toLocal); expect(bkRuxsat(y.b2, { footprint: c.footprint }, joy).footprint).toBeTruthy(); expect(bkRuxsat(y.b2, { footprint: r.map(([x, z]) => fr.toGeo([x * 1.05, z])) }, joy).footprint, nom).toBeUndefined(); }
  }, 60000);
  it('qavat rejasi egilgan holida keladi: xonadonlar oyoq izini toʻldiradi', () => {
    for (const [nom, amal, t] of HAMMA) { const { doc, b } = yasa(1), y = almash(doc, b, amal), pl = binoRejasi(y.d2, 'egri'); expect(pl?.edited, nom).toBe('binokor'); const P = pl!.layout.plan!; expect(P.apts.length, nom).toBe(y.N.j!.a.length); const r = mahalliy(y.b2), jami = [...P.apts.map(q => q.ring), ...P.rooms.map(q => q.ring), ...P.mop, ...P.stairs, ...P.lifts].reduce((s, q) => s + area(q), 0); expect(Math.abs(jami / area(r) - 1), nom + t).toBeLessThan(0.02); }
  }, 60000);
  it('halqa choki sahnada koʻrinmaydi, podyezd belgisi devor oldida turadi', () => {
    for (const [nom, amal, t] of HAMMA) { const { doc, b } = yasa(1), y = almash(doc, b, amal), r = mahalliy(y.b2), k = y.N.y.k[0], Q = Array.from({ length: k.length / 2 }, (_, i): [number, number] => [k[2 * i] * 10, k[2 * i + 1] * 10]); expect(Q.filter((_, i) => chokmi(Q, i)).length, nom).toBe(t === 'halqa' ? 2 : 0);
      const E = entriesOf([[-200, -200], [200, -200], [200, 200], [-200, 200]], [{ b: y.b2, r }], []).filter(e => e.kind === 'podyezd'); expect(E.length, nom).toBe(1); const p = E[0].p, uz = Math.min(...r.map((c, i) => { const e = r[(i + 1) % r.length], l2 = (e[0] - c[0]) ** 2 + (e[1] - c[1]) ** 2 || 1, m = Math.max(0, Math.min(1, ((p[0] - c[0]) * (e[0] - c[0]) + (p[1] - c[1]) * (e[1] - c[1])) / l2)); return Math.hypot(p[0] - c[0] - m * (e[0] - c[0]), p[1] - c[1] - m * (e[1] - c[1])); }));
      expect(Math.abs(uz - 1.5), nom).toBeLessThan(0.1); const o = r.reduce((q, c) => [q[0] + c[0] / r.length, q[1] + c[1] / r.length], [0, 0]); if (t === 'halqa') expect(Math.hypot(p[0] - o[0], p[1] - o[1]), nom).toBeGreaterThan(y.N.B / 1000 / 2 + 5); else { const A = bkRomi(r, y.b2.bk, null)!; expect((p[0] - A.O[0]) * A.d[0] + (p[1] - A.O[1]) * A.d[1], nom).toBeLessThan(1); } }
  }, 60000);
  it('halqada xonadonlar choʻzilmaydi: reja shu uzunlikka qaytadan boʻlinadi, fasad va tom saqlanadi; qoʻlda oʻzgargan reja esa oʻzi qoladi', () => {
    const { doc, b } = yasa(1), y = almash(doc, b, `S = BP.apply(S, { a: 'tom', t: 'teras' }); S = BP.apply(S, { a: 'deraza', w: 1300, h: 1700, sill: 700 }); ` + HALQA), T = y.S;
    expect(y.p.halqa?.q).toBeTruthy(); const pl = binoRejasi(y.d2, 'egri')!.layout.plan!; expect(pl.stairs.length).toBeGreaterThan(1); expect(Math.max(...pl.apts.map(q => area(q.ring)))).toBeLessThan(130); expect(T.tom.t).toBe('teras'); expect(T.dz).toMatchObject({ w: 1300, h: 1700 });
    const z = almash(doc, b, `S = BP.apply(S, { a: 'oq+', t: 'x', chet: 1, d: 4000 }); ` + HALQA); expect(z.N.egri).toEqual({ t: 'halqa' }); expect(J(`MRU.halqaga(BP.apply(MRU.yasa(${JSON.stringify(z.p)}), { a: 'oq+', t: 'x', chet: 1, d: 4000 }), ${JSON.stringify(z.p)})`)).toBeNull();
  }, 60000);
  it('halqa rejasida katta kvartira «1 xonali» boʻlib qolmaydi, hovli qaysi tomonda boʻlsa ham', () => {
    for (const dir of [1, -1] as const) { const { doc, b } = yasa(dir), h = bkPaket(doc, b, binoRejasi(doc, b.id), 'B', 1)!.halqa!, kv = h.q!.L2.xona.filter(z => z.t === 'kv'); expect(Math.max(...kv.map(z => z.n!)), String(dir)).toBeGreaterThan(1); }
  }, 60000);
  it('qaytgan binoda xonalar soni Binokordagidek qoladi; faqat egilganda meʼyordan kichrayib qolgan kvartirada kamayadi', () => {
    for (const dir of [1, -1] as const) for (const [nom, amal] of HAMMA) { const { doc, b } = yasa(dir), y = almash(doc, b, amal), P = binoRejasi(y.d2, 'egri')!.layout.plan!, j = y.N.j!.a.map((q: number[]) => q[0]); expect(P.apts.map(q => q.rooms), `${nom} ${dir}`).toEqual(P.apts.map((q, i) => roomsFit(q.area, j[i]))); expect(P.apts.every(q => q.mods.length > 0), nom).toBe(true); }
  }, 60000);
  it('halqaning toʻliq koʻrinishida chok ustida tik varaq qolmaydi', () => {
    const n = J(`[78600, 84000, 81300].map(L => { let S = OQ.yasa({ x: Array(12).fill(6000).concat(L - 72000), y: [7000, 7600], qavat: 3, chet: 1 }); S = BP.apply(S, { a: 'yoy', t: 'halqa' }); const E = EG.ber(S); let n = 0; TLQ.guruhlar(S).forEach(g => { for (let i = 0; i < g.P.length; i += 9) if ([0, 3, 6].every(k => { const p = E.yoz(g.P[i + k] * 1000, g.P[i + k + 2] * 1000); return Math.min(Math.abs(p.x - E.hq[0]), Math.abs(p.x - E.hq[1])) < 5; })) n++; }); return n; }).join()`); expect(n).toBe('0,0,0');   // 78,6 m Float32 da 78,5999985 boʻladi
  }, 60000);
  it('ushlangan egri binoning konturi silliq: yoyda tik chiziqlar, halqada chok chizigʻi yoʻq', () => {
    const E = (P: [number, number, number][]) => P.map(([x, y, z]) => ({ x: 10 * (x + y * 0.5), y: -10 * (y * 0.5 + z) })), tik = (d: string) => (d.match(/M[^M]*/g) ?? []).reduce((s, m) => { const q = m.slice(1).split('L').map(v => v.split(' ').map(Number)); return s + q.slice(1).filter((v, i) => Math.abs(v[0] - q[i][0]) < 0.2 && Math.abs(v[1] - q[i][1]) > 100).length; }, 0);
    for (const [nom, amal, t] of HAMMA) { const { doc, b } = yasa(1), y = almash(doc, b, amal), C = chizma(binoShakl(y.d2, ['egri'], () => 0), E as never); expect(tik(C.nozik), nom).toBeLessThan(9); if (t === 'halqa') { const uz = (C.qalin.match(/M[^M]*/g) ?? []).map(m => { const q = m.slice(1).split('L').map(v => v.split(' ').map(Number)); return Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]); }); expect(Math.max(...uz)).toBeLessThan(40); } }
  }, 60000);
  it('buzuq yozuv rad etiladi', () => { const { doc, b } = yasa(1), y = almash(doc, b, YOY); for (const egri of [5, {}, { t: 'yoy' }, { t: 'yoy', r: 3000, q: 1 }, { t: 'yoy', r: 30000, q: 0 }, { t: 'halqa' }, { t: 'yoy', r: 1e9, q: 1 }]) expect(bkNatija({ ...y.N, egri }), JSON.stringify(egri)).toBeNull(); expect(bkNatija({ ...y.N, lsh: { t: 'O', x: 9000, y: 6000 } })).toBeNull(); expect(bkEgriNuqta(48000, 14000, { t: 'yoy', r: 30000, q: 1 }, 1)[0][1]).toBeLessThan(14000 - 9000); }, 60000);
});
