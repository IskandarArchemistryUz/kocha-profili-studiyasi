import { apply as changeProject } from '../../src/core/commands';
/**
 * Ushlangan obyektga buyruq (agent/buyruq/obyekt.ts, yadro.ts): amal faqat ushlangan narsani oʻzgartiradi. Bu yerda natija hujjati asl hujjat bilan
 * oʻzimizcha solishtiriladi — yadroning ichki qoʻriqchisi (begona) bilan emas, u ham alohida sinaladi.
 */
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { setUserProfiles, profileById, profileWidth } from '../../src/core/profiles';
import { frame, type XY } from '../../src/core/geo';
import type { Building, Project } from '../../src/core/doc';
import { boshJurnal, hisob, holat, qotir, qur, tekshir, Xato, type Hisob } from '../../src/agent/buyruq/yadro';
import { begona, kichrayt } from '../../src/agent/buyruq/obyekt';
import { boshQulf } from '../../src/agent/buyruq/holat';
import { atrof } from '../../src/agent/buyruq/asos';
import { eskizgaQoy, ulash } from '../../src/agent/buyruq/qabul';
import { zanjir } from '../../src/agent/buyruq/zanjir';
import type { AmalX, Qulf } from '../../src/agent/buyruq/tur';

const och = (nom: string): Project => { const d = importJSON(fs.readFileSync(new URL(`../fixtures/etalon/${nom}.archemistry.json`, import.meta.url), 'utf8'), () => 'x'); setUserProfiles(d.profiles ?? []); qotir(d); return d; };
const J = (v: unknown): string => JSON.stringify(v), qulf = (x: Partial<Qulf>): Qulf => ({ ...boshQulf(), nuqta: [0, 0], ...x });
/** Ushlanmagan bino, koʻcha, daha belgisi va yer uchastkasi — hammasi aynan avvalgidek */
const tegilmadi = (a: Project, b: Project, q: Qulf): string[] => {
  const out: string[] = [], sol = (nom: string, p: { id: string }[] = [], r: { id: string }[] = [], ok: string[] = []) => { const m = new Map(r.map(x => [x.id, x])); for (const x of p) if (!ok.includes(x.id) && J(m.get(x.id)) !== J(x)) out.push(`${nom} ${x.id}`); };
  sol('bino', a.buildings, b.buildings, q.bino); sol('koʻcha', a.streets, b.streets, q.kocha); sol('belgi', a.zones, b.zones); sol('uchastka', a.parcels, b.parcels); if (J(a.site) !== J(b.site) || J(a.settings) !== J(b.settings)) out.push('chegara yoki sozlama'); return out;
};

describe('obyektga buyruq: MU etaloni', () => {
  it('yoʻl yoki parsel oʻzgarmasa, hisob belgisini alohida almashtirib boʻlmaydi', () => {
    const old = { ...doc, streetGeometry: undefined };
    expect(begona(old, { ...old, streetGeometry: 2 }, qulf({ kocha: [doc.streets[0].id] }), boshJurnal())).toContain('streetGeometry');
  });
  for (const streetGeometry of [undefined, 2] as const) it('tahrirda faqat aylanma hisob belgisi yangilanadi · ' + streetGeometry, () => {
    const old: Project = { ...doc, streetGeometry, rounds: [{ id: 'r', at: doc.origin, r: 14 }] };
    const id = old.streets[0].id, q = qulf({ kocha: [id] });
    const next = changeProject(old, { type: 'updateStreet', id, patch: { profile: old.streets[0].profile === 's-r2' ? 's-r4' : 's-r2' } });
    expect(next.rounds![0].network).toBe(1);
    expect(begona(old, next, q, boshJurnal())).toEqual([]);
    expect(begona(old, { ...old, rounds: next.rounds }, q, boshJurnal())).toContain('rounds');
    for (const patch of [{ r: 22 }, { transit: 'turn' as const }, { id: 'old' }]) {
      const changed = { ...next, rounds: [{ ...next.rounds![0], ...patch }] };
      expect(begona(old, changed, q, boshJurnal())).toContain('rounds');
    }
  });
  let doc: Project, asl: Hisob; beforeAll(() => { doc = och('etalon-mu'); asl = hisob(doc, true); }, 60_000);
  const bino = (i: number, amal: AmalX, q: Partial<Qulf> = {}) => { const Q = qulf({ bino: [doc.buildings[i].id], ...q }); return qur(asl, [amal], Q).then(r => ({ ...r, Q }), (e: Error) => ({ e, Q })); };
  const AMAL: [string, AmalX, Partial<Qulf>?][] = [
    ['qavat qoʻshish', { amal: 'qavat', tur: 'farq', n: 1 }], ['qavat kamaytirish', { amal: 'qavat', tur: 'farq', n: -1 }], ['surish', { amal: 'sur', yon: 'shimol', m: 2 }], ['uzaytirish', { amal: 'olcham', nima: 'uzunlik', tur: 'farq', m: -4 }],
    ['devor', { amal: 'devor', devor: 'shu', m: -1 }, { devor: 0 }], ['pogʻona', { amal: 'pogona', qavatdan: 4, m: 3 }], ['fasad', { amal: 'korinish', material: 'gisht' }], ['1-qavat savdo', { amal: 'birinchi_qavat', vazifa: 'savdo' }], ['navbat', { amal: 'navbat', n: 2 }], ['nusxa', { amal: 'nusxa', soni: 1 }], ['boʻlish', { amal: 'bol', soni: 2 }], ['olib tashlash', { amal: 'ochir' }],
  ];
  for (const [nom, a, q] of AMAL) it(`${nom}: faqat ushlangan bino oʻzgaradi`, async () => {
    let bajarildi = 0; for (const i of [0, 7, 19, 31]) {
      const r = await bino(i, a, q); if ('e' in r) { expect(r.e, r.e.stack).toBeInstanceOf(Xato); expect(r.e.message.length).toBeGreaterThan(12); expect(r.e.message).not.toMatch(/undefined|NaN|null/); continue; }
      bajarildi++; expect(tegilmadi(doc, r.doc, r.Q)).toEqual([]); expect(r.J.xulosa.join(' ')).not.toMatch(/undefined|NaN|null/); expect(r.J.xulosa.length).toBeGreaterThan(0);
      const y = r.doc.buildings.find(b => b.id === r.Q.bino[0]), o = doc.buildings[i]; if (a.amal === 'ochir') expect(y).toBeUndefined(); else if (a.amal === 'qavat') expect(y!.floors).toBe(o.floors + (a.n as number)); else if (a.amal !== 'nusxa') expect(J(y)).not.toBe(J(o)); else expect(r.doc.buildings.length).toBe(doc.buildings.length + 1);
    }
    expect(bajarildi).toBeGreaterThan(0);
  }, 60_000);
  it('burish: tutash seksiya yolgʻiz burilmaydi, butun bino taklif qilinadi; butuni burilganda qolgan binolar joyida', async () => {
    const r = await bino(7, { amal: 'bur', gradus: 5 }); expect('e' in r && r.e).toBeInstanceOf(Xato); if (!('e' in r)) return; expect((r.e as Xato).variant?.some(v => v.butun), r.e.message).toBe(true);
    const fr = frame(doc.origin), R = doc.buildings.map(b => ({ id: b.id, ring: b.footprint.map(fr.toLocal) as XY[] })); let n = 0;
    for (const i of [0, 7, 19, 31]) { const ids = zanjir(R, [doc.buildings[i].id]).map(b => b.id); expect(ids.length).toBeGreaterThan(1); for (const g of [5, -5, 2, 1]) { const Q = qulf({ bino: ids }), x = await qur(asl, [{ amal: 'bur', gradus: g }], Q).catch((e: Error) => e); if (x instanceof Error) { expect(x, x.stack).toBeInstanceOf(Xato); continue; } n++; expect(tegilmadi(doc, x.doc, Q)).toEqual([]); expect(x.doc.buildings.filter(b => ids.includes(b.id)).every(b => J(b.footprint) !== J(doc.buildings.find(o => o.id === b.id)!.footprint))).toBe(true); break; } }
    expect(n).toBeGreaterThan(0);
  }, 60_000);
  it('vazifa: daha qoidasiga toʻgʻri kelgani almashadi, kelmagani sababi bilan rad etiladi', async () => {
    const r = await bino(7, { amal: 'bino_funksiya', vazifa: 'ofis' }); expect('e' in r && r.e.message).toMatch(/dahasi: unda «Ofis» binosi mumkin emas/);
    let n = 0; for (const v of ['mtm', 'savdo', 'aralash', 'poliklinika']) { const x = await bino(7, { amal: 'bino_funksiya', vazifa: v }); if ('e' in x) { expect(x.e, x.e.stack).toBeInstanceOf(Xato); continue; } n++; expect(tegilmadi(doc, x.doc, x.Q)).toEqual([]); expect(x.doc.buildings.find(b => b.id === x.Q.bino[0])!.use).toBe(v); } expect(n).toBeGreaterThan(0);
  }, 60_000);
  it('boʻlish: 41 seksiyaning har biri yo boʻlinadi, yo sababi aytiladi', async () => {
    for (let i = 0; i < doc.buildings.length; i++) { const r = await bino(i, { amal: 'bol', soni: 2 }); if ('e' in r) { expect(r.e, r.e.stack).toBeInstanceOf(Xato); expect(r.e.message).toMatch(/kamida 9 m kerak/); } else { expect(tegilmadi(doc, r.doc, r.Q)).toEqual([]); expect(r.doc.buildings.length).toBe(doc.buildings.length + 1); } }
  }, 60_000);
  it('koʻcha kengligi: boshqa koʻchalar va binolar joyida', async () => {
    for (const s of doc.streets) { const Q = qulf({ kocha: [s.id] }), W = profileWidth(profileById(s.profile)), r = await qur(asl, [{ amal: 'kocha_en', tur: 'farq', m: -1 }], Q); expect(tegilmadi(doc, r.doc, Q)).toEqual([]); setUserProfiles(r.doc.profiles ?? []); expect(profileWidth(profileById(r.doc.streets.find(x => x.id === s.id)!.profile))).toBeCloseTo(W - 1, 5); setUserProfiles(doc.profiles ?? []); }
  }, 60_000);
  it('mavjud yoʻlga «20 m qil»: avval loyihaga olinadi, keyin kesimi oʻzgaradi', async () => {
    const fr = frame(doc.origin), eski = atrof.osm; atrof.osm = { buildings: [], roads: [{ id: 555, name: 'Sinov', cls: 'residential', w: 7, pts: [fr.toGeo([-300, 260]), fr.toGeo([300, 262])] }], rails: [], water: [], waterways: [], green: [], trees: [] } as never;
    try { const Q = qulf({ yol: [555] }), r = await qur(asl, [{ amal: 'atrof_yol', ish: 'loyihaga' }, { amal: 'kocha_en', tur: 'aniq', m: 20 }], Q); expect(tegilmadi(doc, r.doc, Q)).toEqual([]); const y = r.doc.streets.filter(s => !doc.streets.some(o => o.id === s.id)); expect(y.length).toBe(1); expect(y[0].osm).toBe(555); setUserProfiles(r.doc.profiles ?? []); expect(profileWidth(profileById(y[0].profile))).toBeCloseTo(20, 5); }
    finally { atrof.osm = eski; setUserProfiles(doc.profiles ?? []); }
  }, 60_000);
  it('butun loyihaga tegadigan amal bitta binoga berilmaydi, koʻcha amali binoga oʻtmaydi', () => {
    const H = holat(doc), Q = qulf({ bino: [doc.buildings[0].id] });
    for (const a of [{ amal: 'xonadon', olcham: 'S' }, { amal: 'meyor_tuzat', qoida: ['insol'] }, { amal: 'kocha_en', m: 20 }, { amal: 'yoʻq amal' }]) expect(() => tekshir(a, H, Q), a.amal).toThrow(Xato);
    // model boshqa binoni yozib yuborsa ham qamrov — ushlangani
    expect((tekshir({ amal: 'qavat', qamrov: { hammasi: true, bino: ['B-9'] }, tur: 'farq', n: 1 }, H, Q) as { qamrov: unknown }).qamrov).toEqual({ bino: ['B-1'] });
  });
  it('qoʻriqchi: ushlanmagan bino oʻzgarsa, nomi aytiladi', () => {
    const b = { ...doc, buildings: doc.buildings.map((x, i) => (i === 0 || i === 4 ? { ...x, floors: x.floors + 1 } : x)) }; expect(begona(doc, b, qulf({ bino: [doc.buildings[0].id] }), boshJurnal())).toEqual(['B-5']);
    expect(begona(doc, { ...b, buildings: doc.buildings.slice(1) }, qulf({ bino: [doc.buildings[4].id] }), boshJurnal())).toEqual(['B-1 (yoʻqoldi)']); expect(begona(doc, doc, qulf({ bino: [] }), boshJurnal())).toEqual([]);
  });
  it('ulash: oʻzgarmagan obyekt eskisining oʻzi boʻlib qoladi, sahna faqat oʻzgarganini quradi', () => {
    const n = structuredClone(doc); expect(ulash(doc, n).buildings).toBe(doc.buildings); n.buildings[3].floors += 1; const u = ulash(doc, n); expect(u.buildings.map((b, i) => b === doc.buildings[i]).filter(x => !x).length).toBe(1); expect(u.buildings[3].floors).toBe(doc.buildings[3].floors + 1); expect(u.streets).toBe(doc.streets); expect(J(u)).toBe(J(n));
  });
  it('qabul: taklif eskizga yoziladi, loyihaga umumiy sozlama joriy hujjatniki qoladi', () => {
    const t = structuredClone(doc); t.buildings[0].floors += 2; t.settings.seismic = 9; const r = eskizgaQoy(doc, t, false); expect(r.buildings[0].floors).toBe(doc.buildings[0].floors + 2); expect(r.settings.seismic).toBe(doc.settings.seismic); expect(r.id).toBe(doc.id);
  });
});

describe('obyektga buyruq: stilobat va tutash seksiyalar', () => {
  const D = och('sintetik-4bino'), fr = frame(D.origin), tort = (x: number, y: number, w: number, h: number) => ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as XY[]).map(p => fr.toGeo(p)), b = (id: string, r: Building['footprint'], x: Partial<Building> = {}): Building => ({ id, footprint: r, floors: 7, nonRes: 0, use: 'turar', ...x } as Building);
  const doc: Project = { ...D, buildings: [b('st', tort(-30, -20, 60, 40), { floors: 2, nonRes: 2, use: 'savdo', gen: { grp: 'g', kind: 'stilobat' } }), b('m1', tort(-28, -18, 20, 14), { z0: 2, gen: { grp: 'g', kind: 'minora' } }), b('m2', tort(6, -18, 20, 14), { z0: 2, gen: { grp: 'g', kind: 'minora' } }), b('chet', tort(80, 60, 30, 14))] };
  const xato = (a: AmalX, ids: string[]): Xato => { qotir(doc); try { tekshir(a, holat(doc), qulf({ bino: ids })); } catch (e) { return e as Xato; } throw new Error('xato kutilgan edi'); };
  it('ustida seksiya turgan stilobat yolgʻiz olib tashlanmaydi: ustidagilari bilan taklif qilinadi', () => { const e = xato({ amal: 'ochir' }, ['st']); expect(e).toBeInstanceOf(Xato); expect(e.message).toContain('B-2, B-3'); expect(e.variant).toEqual([{ nom: 'Ustidagi 2 seksiya bilan olib tashla', amallar: [{ amal: 'ochir' }], qosh: ['m1', 'm2'] }]); qotir(doc); expect(() => tekshir({ amal: 'ochir' }, holat(doc), qulf({ bino: ['st', 'm1', 'm2'] }))).not.toThrow(); });
  it('stilobatga qavat qoʻshilmaydi: buyruq ustidagi seksiyalarga oʻtkaziladi', () => { const a: AmalX = { amal: 'qavat', tur: 'farq', n: 1 }, e = xato(a, ['st']); expect(e.variant).toEqual([{ nom: 'Ustidagi 2 seksiyaga', amallar: [a], orniga: ['m1', 'm2'] }]); });
  it('oʻchirilgan obyektga buyruq: tushunarli xabar', () => { expect(xato({ amal: 'qavat', tur: 'farq', n: 1 }, ['yoq']).message).toMatch(/topilmadi/); });
  it('tutash seksiyalar zanjir boʻlib bitta bino sanaladi, 1 m oraliq — boshqa bino', () => {
    const r = (x: number, y: number, w: number, h: number): XY[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], B = [{ id: 'a', ring: r(0, 0, 30, 15) }, { id: 'b', ring: r(30, 0, 30, 15) }, { id: 'c', ring: r(60, 0, 15, 40) }, { id: 'd', ring: r(76, 0, 20, 15) }];
    expect(zanjir(B, ['a']).map(x => x.id)).toEqual(['a', 'b', 'c']); expect(zanjir(B, ['d']).map(x => x.id)).toEqual(['d']); expect(zanjir(B, []).length).toBe(0);
  });
  it('kichraytirish faqat oʻlchamli amallarda', () => { expect(kichrayt({ amal: 'sur', yon: 'shimol', m: 10 }, 0.5)).toEqual({ amal: 'sur', yon: 'shimol', m: 5 }); expect(kichrayt({ amal: 'sur', yon: 'shimol', m: 'max' }, 0.5)).toBe(null); expect(kichrayt({ amal: 'ochir' }, 0.5)).toBe(null); });
});
