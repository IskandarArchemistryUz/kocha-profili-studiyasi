/**
 * Tashqi devori egilgan bino (doira, oval, bitta tomoni yoy) Binokordan Master rejaga oʻsha shaklda qaytadi va yana ochiladi
 * (30.12.2026, egasi: «Bino tashqi devorini ham shu shakllarda chizsa bo'ladimi»). Yozuvi — `bk.kont` (bkshakl.ts: BkKont).
 */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Building, Project } from '../../src/core/doc';
import { binoRejasi } from '../../src/core/apartments';
import { bkNatija, bkPaket, bkQabul, bkTosiq, type BkPaket } from '../../src/core/binokor';
import { bkDunyo, bkHajmlar, bkKontNuqta, bkMaydon, bkRomi, bkRuxsat, bkShakl, bkTort, bkTozala, bkXonadon } from '../../src/core/bkshakl';
import { area, centroid, frame, type XY } from '../../src/core/geo';
import { pointIn } from '../../src/core/plan';
import { entriesOf } from '../../src/core/landscape';
import { roomsFit } from '../../src/core/sectionplan';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const doc0: Project = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const J = yukla() as (s: string) => any, fr = frame(doc0.origin), mahalliy = (b: Building): XY[] => b.footprint.map(fr.toLocal), burchak = Math.PI / 6;
const joyi = (x: number, y: number) => fr.toGeo([x * Math.cos(burchak) + y * Math.sin(burchak), x * Math.sin(burchak) - y * Math.cos(burchak)]);
/** 30° ga burilgan L × B m li bino, yakka turadi */
const yasa = (L: number, B: number, dir: 1 | -1 = 1): { doc: Project; b: Building } => {
  const P: XY[] = dir === 1 ? [[0, 0], [L, 0], [L, B], [0, B]] : [[0, 0], [0, B], [L, B], [L, 0]], b = { ...doc0.buildings[31], id: 'kont', bk: undefined, planEdit: undefined, footprint: P.map(([x, y]) => joyi(x, y)) } as Building; return { doc: { ...doc0, buildings: [b] }, b };
};
/** S0 — Binokorda oldin saqlangan loyiha; boʻlmasa paketdan yasaladi */
const almash = (doc: Project, b: Building, tahrir: string, S0?: string) => {
  const p = bkPaket(doc, b, binoRejasi(doc, b.id), 'B', 1)!, X = JSON.parse(J(`(() => { const p = ${JSON.stringify(p as BkPaket)}; let S = ${S0 ?? 'MRU.yasa(p)'}; const ox = Object.assign(MRU.joyi(S, p), { r0: MRU.rejaIzi(S) }); ${tahrir}; const Y = BL.yengil(S); return JSON.stringify({ N: MRU.natija(S, p, ox, p.t + 1), ox, S, xon: Y.s.xon, um: Y.s.um }); })()`));
  const N = bkNatija(X.N)!, patch = bkQabul(doc, b, N)!, b2 = { ...b, ...patch } as Building, d2 = { ...doc, buildings: doc.buildings.map(x => x.id === b.id ? b2 : x) }; return { ...X, p, N, patch, b2, d2 };
};
const chetdan = (q: XY, r: XY[]) => Math.min(...r.map((p, i) => { const e = r[(i + 1) % r.length], l2 = (e[0] - p[0]) ** 2 + (e[1] - p[1]) ** 2 || 1, k = Math.max(0, Math.min(1, ((q[0] - p[0]) * (e[0] - p[0]) + (q[1] - p[1]) * (e[1] - p[1])) / l2)); return Math.hypot(q[0] - p[0] - k * (e[0] - p[0]), q[1] - p[1] - k * (e[1] - p[1])); }));
const HAMMA: [string, number, number, string][] = [
  ['doira', 20, 16, `S = BP.apply(S, { a: 'tashqi', t: 'doira' })`],
  ['oval', 48, 14, `S = BP.apply(S, { a: 'tashqi', t: 'oval' })`],
  ['qavariq tomon', 48, 14, `S = BP.apply(S, { a: 'tashqi', f: 'K', h: 3000 })`],
  ['botiq tomon', 48, 16, `S = BP.apply(S, { a: 'tashqi', f: 'H', h: -1500 })`],
  ['ikki tomon', 30, 15, `S = BP.apply(BP.apply(S, { a: 'tashqi', f: 'O', h: 2000 }), { a: 'tashqi', f: 'H', h: 1500 })`],
];

describe('Tashqi devori egilgan bino: Master reja ↔ Binokor', () => {
  it('oyoq izi, hajmi, maydoni va xonadonlari Binokordagidek keladi', () => {
    for (const dir of [1, -1] as const) for (const [nom, L, B, amal] of HAMMA) {
      const { doc, b } = yasa(L, B, dir), y = almash(doc, b, amal), r = mahalliy(y.b2); expect(y.N?.kont, nom).toBeTruthy(); expect(r.length, nom).toBeGreaterThan(8);
      expect(bkShakl(y.b2, r), nom).toBeTruthy(); expect(Math.abs(area(r) * y.b2.floors / y.um - 1), nom).toBeLessThan(0.005); expect(Math.abs(bkMaydon(y.b2, r)! / y.um - 1), nom).toBeLessThan(0.005); expect(bkXonadon(y.b2, r)).toBe(y.xon);
      for (const H of bkHajmlar(y.b2, r)!) for (const q of H.ring) expect(chetdan(q, r), nom).toBeLessThan(H.z0 ? 0.03 : 0.15);   // 1-qavatning oraliqlari boshqacha boʻlingan boʻlishi mumkin
    }
  }, 90000);
  it('bino joyida qoladi: egilmagan tomoni qoʻzgʻalmaydi, egilgani faqat tashqariga chiqadi', () => {
    const { doc, b } = yasa(48, 14), y = almash(doc, b, HAMMA[2][3]), r = mahalliy(y.b2), A = bkRomi(mahalliy(b), { i: y.p.i, dir: y.p.dir }, null)!, chuq = (p: XY) => (p[0] - A.O[0]) * A.d[0] + (p[1] - A.O[1]) * A.d[1], boyi = (p: XY) => (p[0] - A.O[0]) * A.u[0] + (p[1] - A.O[1]) * A.u[1];
    expect(Math.min(...r.map(chuq))).toBeCloseTo(0, 1); expect(Math.max(...r.map(chuq))).toBeGreaterThan(16.7); expect(Math.max(...r.map(chuq))).toBeLessThan(17.1); expect(Math.min(...r.map(boyi))).toBeCloseTo(0, 1); expect(Math.max(...r.map(boyi))).toBeCloseTo(48, 1);
    const D = yasa(20, 16), d = almash(D.doc, D.b, HAMMA[0][3]), q = mahalliy(d.b2), m = centroid(q), o = fr.toLocal(joyi(10, 8)); expect(Math.hypot(m[0] - o[0], m[1] - o[1])).toBeLessThan(0.4); for (const p of q) expect(Math.abs(Math.hypot(p[0] - o[0], p[1] - o[1]) - (Math.hypot(19.6, 15.6) / 2 + 0.2))).toBeLessThan(0.25);
  }, 60000);
  it('qaytgan bino yana ochiladi: loyihasi bor boʻlsa oʻzi, boʻlmasa shu shakldagi yangisi', () => {
    for (const [nom, L, B, amal] of HAMMA) { const { doc, b } = yasa(L, B), y = almash(doc, b, amal), r = mahalliy(y.b2); expect(bkTosiq(r, y.b2), nom).toBeNull(); expect(bkTozala(JSON.parse(JSON.stringify(y.b2.bk)), r.length)?.kont, nom).toEqual(y.N.kont);
      const z = almash(y.d2, y.b2, '', JSON.stringify(y.S)); expect(z.p.kont, nom).toEqual(y.N.kont); expect(z.patch.footprint, nom).toBeUndefined(); expect(J(`MRU.moslash(${JSON.stringify(y.S)}, ${JSON.stringify(z.p)}, ${JSON.stringify({ ...y.N, y: 0, j: 0, n: y.b2.floors })})`), nom).toBeNull();
      const w = almash(y.d2, y.b2, ''), q = mahalliy(w.b2); w.N.kont!.h.forEach((v: number, i: number) => expect(Math.abs(v - y.N.kont!.h[i]), nom).toBeLessThan(5)); [2, 3].forEach(i => expect(Math.abs(w.N.kont!.q[i] - y.N.kont!.q[i]), nom).toBeLessThan(5)); expect(Math.abs(area(q) / area(r) - 1), nom).toBeLessThan(0.02); for (const p of q) expect(chetdan(p, r), nom).toBeLessThan(0.35); }
  }, 90000);
  it('yana toʻgʻrilansa, Master rejada ham toʻrtburchak boʻladi va joyiga qaytadi', () => {
    const { doc, b } = yasa(48, 14), y = almash(doc, b, HAMMA[2][3]), z = almash(y.d2, y.b2, `S = BP.apply(S, { a: 'tashqi', t: 'togri' })`, JSON.stringify(y.S)), r = mahalliy(z.b2), A = mahalliy(b); expect(z.N.kont).toBeUndefined(); expect(bkTort(r)).toBeTruthy(); expect(bkShakl(z.b2, r)).toBeTruthy(); expect(area(r)).toBeCloseTo(48 * 14, 0); for (const p of r) expect(Math.min(...A.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])))).toBeLessThan(0.05);
  }, 60000);
  it('Master rejada egilish bekor qilinsa, Binokordagi loyiha ham toʻgʻrilanadi; qaytarilmagan tahrir esa saqlanadi', () => {
    for (const [nom, L, B, amal] of HAMMA) { const { doc, b } = yasa(L, B), y = almash(doc, b, amal), p = JSON.stringify(y.p), S = JSON.stringify(y.S), old = `Object.assign(MRU.chet(${S}), { n: ${y.p.n}, h1: ${y.p.h1}, h: ${y.p.h} })`, tur = J(`(() => { const y = MRU.moslash(${S}, ${p}, ${old}); return y ? JSON.stringify([TSD.bor(y.S), MRU.chet(y.S)]) : 'null'; })()`), [egri, c] = JSON.parse(tur); expect(egri, nom).toBe(false); expect(Math.abs(c.L - y.p.L), nom).toBeLessThan(21); expect(Math.abs(c.B - y.p.B), nom).toBeLessThan(21);
      expect(J(`String(MRU.moslash(${S}, ${p}, Object.assign({ L: ${y.p.L}, B: ${y.p.B} }, { n: ${y.p.n}, h1: ${y.p.h1}, h: ${y.p.h} })))`), nom).toBe('null'); }
  }, 60000);
  it('Master rejada eski egri holatiga qaytarilsa, Binokorda ham oʻsha egilish tiklanadi', () => {
    const { doc, b } = yasa(48, 14), y = almash(doc, b, HAMMA[2][3]), z = almash(y.d2, y.b2, `S = BP.apply(S, { a: 'tashqi', t: 'togri' })`, JSON.stringify(y.S)), [k, c] = JSON.parse(J(`(() => { const S = ${JSON.stringify(z.S)}, y = MRU.moslash(S, ${JSON.stringify(z.p)}, Object.assign(MRU.chet(S), { n: ${z.p.n}, h1: ${z.p.h1}, h: ${z.p.h} })); return JSON.stringify([TSD.shakl(y.S), MRU.chet(y.S)]); })()`)); expect(k.h.K).toBeCloseTo(3000, 0); expect(c.kont).toEqual(y.N.kont);
  }, 60000);
  it('surilsa va burilsa shakl birga yuradi; choʻzilsa qulf qoʻymaydi', () => {
    for (const [nom, L, B, amal] of HAMMA) { const { doc, b } = yasa(L, B), y = almash(doc, b, amal), r = mahalliy(y.b2), k = 0.7, c = { ...y.b2, footprint: r.map(([x, z]): XY => [x * Math.cos(k) - z * Math.sin(k) + 40, x * Math.sin(k) + z * Math.cos(k) - 15]).map(fr.toGeo) }; expect(bkShakl(c, mahalliy(c)), nom).toBeTruthy();
      const joy = (f: Building['footprint']) => f.map(fr.toLocal); expect(bkRuxsat(y.b2, { footprint: c.footprint }, joy).footprint, nom).toBeTruthy(); expect(bkRuxsat(y.b2, { footprint: r.map(([x, z]) => fr.toGeo([x * 1.05, z])) }, joy).footprint, nom).toBeUndefined(); }
  }, 60000);
  it('qavat rejasi oyoq izini toʻldiradi: xonadonlar tashqi devorgacha boradi, tashqariga chiqmaydi', () => {
    for (const [nom, L, B, amal] of HAMMA) { const { doc, b } = yasa(L, B), y = almash(doc, b, amal), pl = binoRejasi(y.d2, 'kont'); expect(pl?.edited, nom).toBe('binokor'); const P = pl!.layout.plan!; expect(P.apts.length, nom).toBe(y.N.j!.a.length); const r = mahalliy(y.b2), H = [...P.apts.map(q => q.ring), ...P.rooms.map(q => q.ring), ...P.mop, ...P.stairs, ...P.lifts], jami = H.reduce((s, q) => s + area(q), 0); expect(Math.abs(jami / area(r) - 1), nom).toBeLessThan(0.01); for (const q of P.apts) for (const p of q.ring) expect(pointIn(p, [r]) || chetdan(p, r) < 0.03, nom).toBe(true); }
  }, 60000);
  it('har xonadon derazali, xonalar soni Binokordagidek', () => {
    for (const dir of [1, -1] as const) for (const [nom, L, B, amal] of HAMMA) { const { doc, b } = yasa(L, B, dir), y = almash(doc, b, amal), P = binoRejasi(y.d2, 'kont')!.layout.plan!, j = y.N.j!.a.map((q: number[]) => q[0]); expect(P.apts.every(q => q.mods.length > 0), `${nom} ${dir}`).toBe(true); P.apts.forEach((q, i) => expect([roomsFit(q.area, j[i]), j[i]], `${nom} ${dir} ${i}`).toContain(q.rooms)); /* foydali maydoni yetsa, Binokordagi soni oʻzi qoladi (sectionplan: kWant) */ }
  }, 60000);
  it('podyezd belgisi hovli tomonda, devordan 1,5 m oldida turadi', () => {
    for (const [nom, L, B, amal] of HAMMA) { const { doc, b } = yasa(L, B), y = almash(doc, b, amal), r = mahalliy(y.b2), E = entriesOf([[-200, -200], [200, -200], [200, 200], [-200, 200]], [{ b: y.b2, r }], []).filter(e => e.kind === 'podyezd'); expect(E.length, nom).toBe(1); expect(Math.abs(chetdan(E[0].p, r) - 1.5), nom).toBeLessThan(0.1); const A = bkRomi(r, y.b2.bk, null)!, o = bkDunyo(A, A.L * 500, A.B * 500); expect((E[0].p[0] - o[0]) * A.d[0] + (E[0].p[1] - o[1]) * A.d[1], nom).toBeLessThan(0); expect(pointIn(E[0].p, [r]), nom).toBe(false); }
  }, 60000);
  it('qatordagi binoda qoʻshni tegib turgan tomon eslab qolinadi', () => {
    const { doc, b } = yasa(36, 14), qoshni = { ...b, id: 'yon', footprint: [[36, 0], [60, 0], [60, 14], [36, 14]].map(([x, y]) => joyi(x, y)) } as Building, d = { ...doc, buildings: [b, qoshni] }, y = almash(d, b, `S = BP.apply(S, { a: 'tashqi', f: 'K', h: 2500 })`), z = almash(y.d2, y.b2, ''); expect(y.p.tut.O || y.p.tut.C).toBe(1); expect(z.p.tut).toEqual(y.p.tut); expect(z.p.berk).toMatchObject(y.p.tut.O ? { O: 1 } : { C: 1 }); expect(z.S.qosh).toEqual(y.S.qosh);
  }, 60000);
  it('Binokor rejasida ham xonalar oʻzi: ichki devor egilgan fasadning tekis boʻlagigacha yetadi', () => {
    for (const [nom, L, B, amal] of HAMMA) { const { doc, b } = yasa(L, B), y = almash(doc, b, amal);
      for (const q of [1, 2]) { const [a, k] = JSON.parse(J(`(() => { const S = ${JSON.stringify(y.S)}, n = R => R.map(r => r.name).sort(); return JSON.stringify([n(analyze(BP.expand(S, { q: ${q} })).levels.L${q}.rooms), n(BP.xonalar(S.M, 'L${q}'))]); })()`)); expect(a, `${nom} ${q}-qavat`).toEqual(k); } }
  }, 90000);
  it('kichraytirilgan oval va doirada xonadonlar, eshiklar va xona nomlari saqlanadi', () => {
    const { doc, b } = yasa(42, 15), xona = (S: string) => JSON.parse(J(`(() => { const S = ${S}; return JSON.stringify([BP.xonalar(S.M, 'L2').map(r => r.name).sort(), S.M.el.filter(e => e.cat === 'door' && e.level === 'L2').length]); })()`)), y0 = almash(doc, b, ''), bor = xona(JSON.stringify(y0.S));
    for (const [w, h] of [[48, 20], [46, 20], [42, 20], [40, 20], [36, 20]]) { const y = almash(doc, b, `S = BP.apply(S, { a: 'tashqi', t: 'oval', eni: ${w * 1000}, boyi: ${h * 1000} })`); expect(xona(JSON.stringify(y.S)), `${w} × ${h}`).toEqual(bor); expect(y.xon, `${w} × ${h}`).toBe(y0.xon); }
  }, 90000);
  it('egilgan fasadda ichki devor uchi derazaga tushmaydi: oraliqlar xona chegarasida boʻlinadi', () => {
    const uchi = (S: string) => JSON.parse(J(`(() => { const S = ${S}, X = BP.expand(S); return JSON.stringify(BP.tekshir(S, X, analyze(X)).map(t => t.matn || t.gap || JSON.stringify(t)).filter(m => /devor uchi|devorga tushib/.test(m))); })()`));
    for (const [nom, L, B, amal] of HAMMA) { const { doc, b } = yasa(L, B), y = almash(doc, b, amal); expect(uchi(JSON.stringify(y.S)), nom).toEqual([]); }
    const { doc, b } = yasa(42, 15); for (const [w, h] of [[53, 22], [46, 20], [36, 20]]) expect(uchi(JSON.stringify(almash(doc, b, `S = BP.apply(S, { a: 'tashqi', t: 'oval', eni: ${w * 1000}, boyi: ${h * 1000} })`).S)), `${w} × ${h}`).toEqual([]);
  }, 90000);
  it('oval kichraytirilganda zina va lift devor ustiga chiqmaydi, yoʻlak toraymaydi', () => {
    const { doc, b } = yasa(42, 15); for (const [w, h] of [[53, 22], [46, 20], [40, 20], [36, 20], [36, 18]]) { const y = almash(doc, b, `S = BP.apply(S, { a: 'tashqi', t: 'oval', eni: ${w * 1000}, boyi: ${h * 1000} })`);
      const [ust, tor] = JSON.parse(J(`(() => { const S = ${JSON.stringify(y.S)}, out = [], Y = S.yad.map(z => [z.id, ZN.quti(S, z)]); const W = S.M.el.filter(e => e.cat === 'wall' && e.level === 'L2' && !e.arc).map(e => [e.id, BP.pos(S.M, e), BP.qalin(e.type) / 2]);
        Y.forEach(([id, q], i) => { W.forEach(([w, g, t]) => { const x0 = Math.min(g.a.x, g.b.x) - t, x1 = Math.max(g.a.x, g.b.x) + t, y0 = Math.min(g.a.y, g.b.y) - t, y1 = Math.max(g.a.y, g.b.y) + t; if (Math.min(x1, q.x1) - Math.max(x0, q.x0) > 60 && Math.min(y1, q.y1) - Math.max(y0, q.y0) > 60) out.push(id + ' × ' + w); }); Y.slice(i + 1).forEach(([k, p]) => { if (Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 5 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 5) out.push(id + ' × ' + k); }); });
        const V1 = OQ.joy(S, 'y'); return JSON.stringify([out, Math.min(...V1.slice(1).map((v, i) => v - V1[i]))]); })()`)); expect(ust, `${w} × ${h}`).toEqual([]); expect(tor, `${w} × ${h}`).toBeGreaterThanOrEqual(1590); }
  }, 90000);
  it('oval binoning oʻlchami yana oʻzgartirilsa ham xonalar, nomlar va eshiklar saqlanadi', () => {
    const { doc, b } = yasa(42, 15), y0 = almash(doc, b, `S = BP.apply(S, { a: 'tashqi', t: 'oval', eni: 38000, boyi: 20000 })`), hol = (amal: string) => JSON.parse(J(`(() => { let S = ${JSON.stringify(y0.S)}; ${amal}; const nom = R => R.map(r => r.name).sort(); return JSON.stringify([nom(BP.xonalar(S.M, 'L2')), nom(analyze(BP.expand(S, { q: 2 })).levels.L2.rooms), S.M.el.filter(e => e.cat === 'door' && e.level === 'L2').length]); })()`)), bor = hol('');
    expect(bor[0]).toEqual(bor[1]); for (const [w, h] of [[34, 19], [36, 20], [39, 20], [40, 21], [42, 20], [46, 22]]) expect(hol(`S = BP.apply(S, { a: 'tashqi', t: 'oval', eni: ${w * 1000}, boyi: ${h * 1000} })`), `${w} × ${h}`).toEqual(bor);
    for (const d of [-800, 900]) for (const t of ['x', 'y']) expect(hol(`const X = OQ.joy(S, '${t}'), n = X.length - 1; S = BP.apply(S, { a: 'oq', t: '${t}', i: n, s: X[n] + ${d} })`), `oʻq ${t} ${d}`).toEqual(bor);
  }, 90000);
  it('egilgan binoda ichki oʻq surilsa, devor uchi yoydan uzilib qolmaydi', () => {
    const { doc, b } = yasa(42, 15), y0 = almash(doc, b, `S = BP.apply(S, { a: 'tashqi', t: 'oval', eni: 38000, boyi: 20000 })`), J1 = J(`(() => { const S0 = ${JSON.stringify(y0.S)}, X = OQ.joy(S0, 'x'), nom = S => BP.xonalar(S.M, 'L2').map(r => r.name).sort().join(), bor = nom(S0), xato = []; let soni = 0;
      const uchlar = S => S.M.el.filter(w => w.cat === 'wall' && w.level === 'L2' && !w.arc).flatMap(w => { const g = BP.pos(S.M, w), Y = ['H', 'O', 'K', 'C'].map(f => BP.devor(S, S.fas[f].walls.L2)); return ['a', 'b'].filter(k => Y.some(y => YOY.tegadi(S.M, y, g[k]))).map(k => w.id + k); }).join(), U = uchlar(S0);
      X.slice(1, -1).forEach((v, i) => [-300, 300].forEach(d => { let S; try { S = BP.apply(S0, { a: 'oq', t: 'x', i: i + 1, s: v + d }); } catch (e) { return; } soni++; if (nom(S) !== bor || uchlar(S) !== U) xato.push([i + 1, d, uchlar(S)]); })); return JSON.stringify({ soni, U: U.length, xato }); })()`), r = JSON.parse(J1);
    expect(r.soni).toBeGreaterThan(8); expect(r.U).toBeGreaterThan(20); expect(r.xato).toEqual([]);
  }, 90000);
  it('buzuq yozuv rad etiladi', () => {
    const { doc, b } = yasa(48, 14), y = almash(doc, b, HAMMA[2][3]), k = y.N.kont!; expect(bkNatija(y.N)).toBeTruthy(); expect(bkKontNuqta(k, 1)[0]).toEqual([k.p[0], k.p[1]]);
    for (const kont of [5, {}, { ...k, p: [] }, { ...k, p: k.p.slice(1) }, { ...k, p: k.p.map((v: number) => v * 2) }, { ...k, p: k.p.map((v: number, i: number) => (i === 4 ? NaN : v)) }, { ...k, h: [0, 0, 0] }, { ...k, h: [0, 0, 0, 0] }, { ...k, q: [0, 0, 100, 100] }, { ...k, p: [0, 0, y.N.L, y.N.B, y.N.L, 0, 0, y.N.B] }]) expect(bkNatija({ ...y.N, kont }), JSON.stringify(kont).slice(0, 60)).toBeNull(); expect(bkNatija({ ...y.N, egri: { t: 'yoy', r: 30000, q: 1 } })).toBeNull();
  }, 60000);
});
