/**
 * 9* ball (ZMEB zona) — qabul testi (24.12.2026, egasi tasdiqlagan): «Quvasoyda 3 qavatli monolit uy — mos emas; 2 qavatli (9 m gacha) —
 * mikrotumanlashtirish ogohlantirishi bilan koʻrib chiqish».
 * Asl matn — QMQ 2.01.03-19 (tools/normlib/src/QMQ-2.01.03-19.txt): 1.1, 1.6, 1.8-bandlar; 3.1-jadval, 9* ustuni; 2-izoh; 1-ilova.
 * Avval 9* oddiy 9 ball deb olinardi: shu 15 punktda 12 qavatli monolit uy va 3 qavatli maktab «mos» chiqardi.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { RULES } from '../../src/norms/rules';
import { blankProject, type ConstructSys, type Project } from '../../src/core/doc';
import { derive } from '../../src/core/derive';
import { frame, type XY } from '../../src/core/geo';
import { bLevels } from '../../src/core/levels';
import { SEIS_PLACES, heightLimit, lenLimit, seisKey, socialFloorLimit, tallMax } from '../../src/core/seysmik';
import { NOTE_9S, seisZone, syncZone } from '../../src/core/seiszona';
import { pnKey, setStar } from '../../src/core/plannorm';
import { schoolVolume } from '../../src/core/mtmrule';
import { repairGen } from '../../src/core/normfix';
import { apply } from '../../src/core/commands';
import { Store } from '../../src/core/store';
import { planApartments } from '../../src/core/apartments';
import { sectionChecksRaw } from '../../src/core/floorplan';
import { LANGS, setLang, tr } from '../../src/i18n/index';

(globalThis as any).document ??= { documentElement: {} };
type B = { floors: number; use?: string; w?: number };
/** punkt nomi (1-ilova) → loyiha; ball — punktniki (muharrirdagi kabi 9), oʻzgartirish mumkin */
function loyiha(punkt: string, blds: B[], o: { sys?: ConstructSys; ball?: number; set?: 'intl' } = {}): Project {
  const p = SEIS_PLACES.find(x => x.n === punkt)!, d = blankProject('t'), fr = frame(d.origin);
  const rect = (i: number, w: number): XY[] => [[i * 200, 0], [i * 200 + w, 0], [i * 200 + w, 15], [i * 200, 15]];
  return { ...d, settings: { ...d.settings, seisPlace: seisKey(p), seismic: o.ball ?? p.b, ...(o.sys ? { construct: o.sys } : {}), ...(o.set ? { normSet: o.set } : {}) },
    buildings: blds.map((b, i) => ({ id: `b${i}`, footprint: rect(i, b.w ?? 24).map(fr.toGeo), floors: b.floors, nonRes: 0, use: b.use ?? 'turar' })) as Project['buildings'] };
}
const qoida = (id: string, d: Project) => RULES.find(r => r.id === id)!.evaluate({} as never, d);
const holat = (id: string, d: Project) => qoida(id, d).status;
afterEach(() => setStar(false));

describe('1-ilova: 9* ball punktlari', () => {
  it('asl jadvalning 9* ustunida qiymati bor 15 punkt; birortasida SMT xaritasi belgisi yoʻq', () => {
    const z = SEIS_PLACES.filter(p => p.z);
    expect(z.map(p => p.n).sort()).toEqual(['Andijon prom', 'Dibodom', 'Luchchak', 'Oltinkoʻl', 'Oyim', 'Paxtaobod', 'Paytugʻ', 'Polvontosh', 'Qoʻrgʻontepa', 'Quva', 'Quvasoy', 'Shahrixon', 'Soʻfiqishloq', 'Tayloq', 'Xoʻjaobod'].sort());
    expect(z.every(p => p.b === 9 && !p.m)).toBe(true);
  });
  it('zona tanlangan punktdan, boʻlmasa — tumandan; 9 balli Samarqand va xalqaro toʻplam — zona emas', () => {
    expect(seisZone(loyiha('Quvasoy', [])).star).toBe(true);
    expect(seisZone(loyiha('Samarqand', [])).star).toBe(false);
    expect(seisZone(loyiha('Quvasoy', [], { set: 'intl' })).star).toBe(false);
    const d = blankProject('t'); expect(seisZone(d).star).toBe(false);   // Toshkent
    const tuman = (district: string) => seisZone({ ...d, settings: { ...d.settings, district } });
    for (const [kod, n] of [['1730408', 'Quvasoy'], ['1730218', 'Quva'], ['1718238', 'Tayloq'], ['1703230', 'Shahrixon']] as const) { const z = tuman(kod); expect(z.place!.n).toBe(n); expect(z.star).toBe(true); }   // stat.uz: «Shaxrixon tumani»
    expect(tuman('1703227').place!.n).toBe('Marhamat'); expect(tuman('1703227').star).toBe(false);
  });
});

describe('qabul testi: Quvasoy (9*)', () => {
  it('monolit uy: 3 qavat — mos emas, 2 qavat — koʻrib chiqish (1.6-band); oldin 12 qavat ham «mos» edi', () => {
    const d2 = loyiha('Quvasoy', [{ floors: 2 }]), d3 = loyiha('Quvasoy', [{ floors: 3 }]);
    expect(bLevels(d2.settings, d2.buildings[0]).top).toBeLessThanOrEqual(9);
    expect(holat('seismic-height', d3)).toBe('fail');
    const r = qoida('seismic-height', d2);
    expect(r.status).toBe('review'); expect(r.limit).toBe('≤ 9 m (2)'); expect(`${r.value} ${r.unit}`).toBe('1 / 1 bino');   // tadqiqot hamma binoga tegishli
    expect(r.note).toContain('9* ball'); expect(r.note).toContain('1.6-band'); expect(r.note).toContain('mikrotumanlashtirish');
    expect(r.note).toContain('qadam 3,6 m dan oshmasa — 12 m (3 qavat)');   // 3.1-jadval, 2 а: 9* da balandlik 12 (3), devorlar qadami 3,6
    expect(holat('seismic-height', loyiha('Quvasoy', [{ floors: 12 }]))).toBe('fail');
  });
  it('70 m dan past monolit bino ShNQ 2.01.06-25 ga oʻtkazib yuborilmaydi — «mos emas»', () => {
    for (const f of [5, 9, 18]) expect(holat('seismic-height', loyiha('Quvasoy', [{ floors: f }])), `${f} qavat`).toBe('fail');
  });
  it('karkas: 3 qavat (12 m) — koʻrib chiqish, 4 qavat — mos emas; toʻldiruvchili karkas va gʻisht — qoʻllanmaydi', () => {
    expect(holat('seismic-height', loyiha('Quva', [{ floors: 3 }], { sys: 'karkas' }))).toBe('review');
    expect(holat('seismic-height', loyiha('Quva', [{ floors: 4 }], { sys: 'karkas' }))).toBe('fail');
    for (const sys of ['toldirgich', 'gisht'] as const) { const r = qoida('seismic-height', loyiha('Quva', [{ floors: 1 }], { sys })); expect(r.status).toBe('fail'); expect(r.limit).toBe('qoʻllanmaydi'); }
  });
  it('maktab va bogʻcha: 1 qavat (2-izoh)', () => {
    for (const use of ['maktab', 'mtm']) {
      expect(holat('seismic-height', loyiha('Shahrixon', [{ floors: 1, use }])), use).toBe('review');
      expect(holat('seismic-height', loyiha('Shahrixon', [{ floors: 2, use }])), use).toBe('fail');
    }
    // uchastka qoidalari ham: 2 qavatli bino 9* da «mos emas», 9 ballda — chegara ichida
    const uch = (id: string, n: string) => { const p = { bld: true, built: 300, plot: 300, cap: 300, gfa: 7200, area: 10500, floors: 2 }, d = loyiha(n, []), r = RULES.find(x => x.id === id)!.evaluate({ schoolPlots: [p], mtmPlots: [p] } as never, d); return `${r.status} ${/3\.1-jadval 2-izoh: (≤ \d)/.exec(r.note!)?.[1]}`; };
    expect([uch('school-plot', 'Quva'), uch('school-plot', 'Samarqand')]).toEqual(['fail ≤ 1', 'pass ≤ 3']);
    expect([uch('mtm-plot', 'Quva'), uch('mtm-plot', 'Samarqand')]).toEqual(['fail ≤ 1', 'review ≤ 2']);
  });
  it('boʻlma uzunligi: 30 m gacha, 33 m — mos emas (9 ballda 36 m)', () => {
    expect(holat('seismic-blocks', loyiha('Quvasoy', [{ floors: 2, w: 30 }]))).toBe('pass');
    const r = qoida('seismic-blocks', loyiha('Quvasoy', [{ floors: 2, w: 33 }]));
    expect(r.status).toBe('fail'); expect(r.limit).toContain('≤ 30 m'); expect(r.note).toContain('9* ball');
    expect(holat('seismic-blocks', loyiha('Samarqand', [{ floors: 2, w: 33 }]))).toBe('pass');
    const g = qoida('seismic-blocks', loyiha('Quva', [{ floors: 1 }], { sys: 'gisht' })); expect(`${g.status} · ${g.limit} · ${g.value} ${g.unit}`).toBe('fail · qoʻllanmaydi · 1 / 1 bino');   // avval «≤ 0 m»
  });
  it('III toifa grunt («>9» tanlangan) — qurilish taqiqlangan, 1 qavat ham mos emas (1.8-band)', () => {
    const r = qoida('seismic-height', loyiha('Quvasoy', [{ floors: 1 }], { ball: 10 }));
    expect(r.status).toBe('fail'); expect(r.note).toContain('1.8-band'); expect(r.fix).toBeUndefined();
  });
  it('ball qoʻlda pasaytirilgan (8) — «mos» emas, asos soʻraladi (1.6-band)', () => {
    const r = qoida('seismic-height', loyiha('Quvasoy', [{ floors: 9 }], { ball: 8 }));
    expect(r.status).toBe('review'); expect(r.note).toContain('1.6-band');
    expect(holat('seismic-height', loyiha('Quvasoy', [{ floors: 40 }], { ball: 8 }))).toBe('fail');
  });
});

describe('9* boʻlmagan punktlar oʻzgarmadi', () => {
  it('Samarqand (9): 12 qavat — mos, 16 qavat — koʻrib chiqish; Toshkent (8): 16 qavat — mos; maktab 3 qavat — mos', () => {
    expect(holat('seismic-height', loyiha('Samarqand', [{ floors: 12 }]))).toBe('pass');
    expect(holat('seismic-height', loyiha('Samarqand', [{ floors: 16 }]))).toBe('review');
    expect(holat('seismic-height', loyiha('Toshkent', [{ floors: 16 }]))).toBe('pass');
    expect(holat('seismic-height', loyiha('Samarqand', [{ floors: 3, use: 'maktab' }]))).toBe('pass');
  });
  it('zona yoqilmagan hisobda chegaralar va kesh kaliti avvalgidek', () => {
    expect(heightLimit('monolit', 9)).toEqual({ h: 50, f: 12 }); expect(heightLimit('monolit', 10)).toEqual({ h: 12, f: 3 });
    expect(lenLimit('monolit', 9)).toBe(36); expect(lenLimit('gisht', 10)).toBe(0); expect(tallMax('monolit')).toBe(100);
    expect(socialFloorLimit('maktab', 9)).toBe(3); expect(schoolVolume(660, 9).floors).toBe(3); expect(pnKey()).toBe('');
  });
});

describe('muharrir, generator va reja ham shu chegaradan', () => {
  it('3.1-jadval, 9* ustuni — asl matndan', () => {
    setStar(true);
    expect([heightLimit('monolit', 9), heightLimit('karkas', 9), heightLimit('toldirgich', 9), heightLimit('gisht', 9)]).toEqual([{ h: 9, f: 2 }, { h: 12, f: 3 }, { h: null, f: null }, { h: null, f: null }]);
    expect([lenLimit('monolit', 9), lenLimit('karkas', 9), lenLimit('toldirgich', 9), lenLimit('gisht', 9)]).toEqual([30, 30, 18, 0]);
    expect(socialFloorLimit('maktab', 9)).toBe(1); expect(socialFloorLimit('mtm', 9)).toBe(1); expect(schoolVolume(660, 9).floors).toBe(1);
    expect(tallMax('monolit')).toBeNull(); expect(pnKey()).not.toBe('');
    expect(heightLimit('monolit', 8)).toEqual({ h: 65, f: 16 });   // tadqiqot bilan pasaytirilgan ball — oʻz ustuni
  });
  it('loyiha ochilishi va punkt almashishi bilan muharrirdagi chegara ham almashadi (Store)', () => {
    const s = new Store(loyiha('Quvasoy', [])); expect(lenLimit('monolit', s.doc.settings.seismic, 'UZ')).toBe(30);
    s.dispatch({ type: 'setSettings', patch: { seisPlace: seisKey(SEIS_PLACES.find(p => p.n === 'Samarqand')!), seismic: 9 } }); expect(lenLimit('monolit', 9, 'UZ')).toBe(36);
    s.undo(); expect(lenLimit('monolit', 9, 'UZ')).toBe(30);
    s.load(loyiha('Toshkent', [])); expect(lenLimit('monolit', 9, 'UZ')).toBe(36);
  });
  it('generatsiyadan keyin qavat 2 gacha tushiriladi, 33 m li bino chok bilan boʻlinadi — «mos emas» qolmaydi', () => {
    let d = loyiha('Quvasoy', []); const fr = frame(d.origin), rect: XY[] = [[0, 0], [33, 0], [33, 15], [0, 15]];
    d = apply(d, { type: 'replaceGroup', grp: 'g1', sections: [{ footprint: rect.map(fr.toGeo), floors: 9, nonRes: 0, use: 'turar', kind: 'oddiy' }] } as any);
    const r = repairGen(d); expect(r.doc.buildings[0].floors).toBe(2); expect(r.doc.buildings[0].joint).toBe(true);
    expect(holat('seismic-height', r.doc)).toBe('review'); expect(holat('seismic-blocks', r.doc)).toBe('pass');
  });
  it('albomdagi toʻr tekshiruvi (T4c, T7) ham 9* ustunidan; punkt 9 ballga almashsa — eski natija qaytmaydi', () => {
    const t = (n: string) => { const d = loyiha(n, [{ floors: 3, w: 24 }]); syncZone(d); const pl = planApartments(d)[0], c = sectionChecksRaw(pl, 3.3);   // syncZone — muharrirda Store qiladi, yordamchi oqimda pl.z9
      return { pl, T4c: c.find(x => x.id === 'ax-T4c')!, T7: c.find(x => x.id === 'ax-T7')! }; };
    const q = t('Quvasoy'); expect(q.T4c.norm).toBe('≤ 30 m'); expect(q.T7.value).toContain('≤ 9 m'); expect(q.T7.ok).toBe(false); expect(q.pl.z9).toBe(true);
    const s = t('Samarqand'); expect(s.T4c.norm).toBe('≤ 36 m'); expect(s.T7.value).toContain('≤ 50 m'); expect(s.pl.z9).toBeUndefined();
  });
  it('ikki loyiha bir-biriga taʼsir qilmaydi: qoida va reja hujjatning oʻz punktidan, faol loyiha chegarasi joyida qoladi', () => {
    new Store(loyiha('Quvasoy', [])); const s = loyiha('Samarqand', [{ floors: 12 }]), q = loyiha('Quvasoy', [{ floors: 3 }]);
    expect(RULES.find(r => r.id === 'seismic-height')!.evaluate(derive(s), s).status).toBe('pass');
    expect(planApartments(s)[0].z9).toBeUndefined(); expect(lenLimit('monolit', 9)).toBe(30);   // faol loyiha — Quvasoy
    new Store(loyiha('Samarqand', [])); expect(holat('seismic-height', q)).toBe('fail'); expect(planApartments(q)[0].z9).toBe(true);
    expect(repairGen(q).doc).toBeTruthy(); expect(lenLimit('monolit', 9)).toBe(36);
  });
});

describe('izohlar 10 tilda', () => {
  const UZ = /[ʻʼ]|\b(ball|balandlik|qavat|qavatlar|maktab|boʻlsa|boʻlma|uchun|xaritasi|punkt|zonada|qurishga|grunt|ruxsat|chegara|qadami?|bilan|emas)\b/i;
  it('9* izohlarida oʻzbekcha soʻz qolmaydi', async () => {
    const ds = [loyiha('Quvasoy', [{ floors: 2 }]), loyiha('Quvasoy', [{ floors: 3 }]), loyiha('Quvasoy', [{ floors: 1 }], { ball: 10 }), loyiha('Quvasoy', [{ floors: 3 }], { sys: 'karkas' }), loyiha('Quvasoy', [{ floors: 1 }], { sys: 'gisht' }),
      loyiha('Quvasoy', [{ floors: 9 }], { ball: 8 }), loyiha('Quvasoy', [{ floors: 20 }], { ball: 8 }), loyiha('Quvasoy', [{ floors: 5 }], { ball: 8, sys: 'karkas' })];
    const notes = [NOTE_9S, ...ds.flatMap(d => ['seismic-height', 'seismic-blocks'].flatMap(id => { const r = qoida(id, d); return [r.note!, r.limit!]; }))], bad: string[] = [];
    try { for (const l of LANGS) { if (l.id === 'uz') continue; await setLang(l.id); for (const n of new Set(notes)) { const o = tr(n); if (UZ.test(o)) bad.push(`${l.id}: ${o}`); } } } finally { await setLang('uz'); }
    expect(bad).toEqual([]);
  });
});
