import { describe, it, expect } from 'vitest';
import { catalogItems, docHas, fillPlan, needOf, offReason, presetSel, FILL_ROWS, HAS_ALL, type AlbumHas } from '../../src/core/albumpick';
import { blankProject, type SheetDoc } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { frame, type XY } from '../../src/core/geo';

/**
 * 11.12 (albom tekshiruvi 5, egasi «ok» maketga): maʼlumoti yoʻq varaqlar — xizmat radiusi (obyekt topilmadi), transport (bekat yoʻq),
 * ijtimoiy infratuzilma (ijtimoiy bino yoʻq), cheklovlar rejasi (cheklov yoʻq) ham «maʼlumot yoʻq»; «Yuklab toʻldirish» roʻyxati.
 */
let n = 0;
const sd = (o: Record<string, unknown>): SheetDoc => ({ id: `s${n++}`, opts: { mode: 'reja', scale: 0, title: '', stamp: {}, ...o } });
const reja = (kind: string, more: Record<string, unknown> = {}) => sd({ kind, ...more });
const sq = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

describe('albom — maʼlumoti yoʻq varaqlar (5-band)', () => {
  it('xizmat radiusi: obyekt topilmagan xizmat — «maʼlumot yoʻq»; maʼlumot boʻlmasa (svc yoʻq) — varaq bor deb hisoblanadi', () => {
    const has: AlbumHas = { ...HAS_ALL, svc: { mtm: false, maktab: true } };
    expect(offReason({ kind: 'xizmat', svc: 'mtm' }, has)).toMatch(/obyekt topilmadi/);
    expect(offReason({ kind: 'xizmat' }, has)).toMatch(/obyekt topilmadi/);   // sukut — MTM (core/sheet.ts bilan bir xil)
    expect(offReason({ kind: 'xizmat', svc: 'maktab' }, has)).toBeNull();
    expect(offReason({ kind: 'xizmat', svc: 'poliklinika' }, has)).toBeNull();   // tur hisoblanmagan — nomaʼlum
    expect(offReason({ kind: 'xizmat', svc: 'mtm' }, HAS_ALL)).toBeNull();
  });
  it('transport, ijtimoiy, cheklov — faqat aniq «yoʻq» boʻlsa', () => {
    expect(offReason({ kind: 'transport' }, { ...HAS_ALL, stops: false })).toMatch(/Bekatlar yoʻq/);
    expect(offReason({ kind: 'ijtimoiy' }, { ...HAS_ALL, social: false })).toMatch(/ijtimoiy bino yoʻq/);
    expect(offReason({ kind: 'cheklov' }, { ...HAS_ALL, limits: false })).toMatch(/Cheklov belgilanmagan/);
    for (const k of ['transport', 'ijtimoiy', 'cheklov']) expect(offReason({ kind: k }, HAS_ALL)).toBeNull();
  });
  it('tayyor toʻplamlar maʼlumoti yoʻq varaqni olmaydi', () => {
    const items = catalogItems([reja('bosh'), reja('transport'), reja('xizmat', { svc: 'mtm' }), reja('ijtimoiy')], { ...HAS_ALL, stops: false, svc: { mtm: false }, social: true });
    const s = presetSel('toliq', items);
    expect(s.has('reja|transport||')).toBe(false); expect(s.has('reja|xizmat||mtm')).toBe(false); expect(s.has('reja|ijtimoiy||')).toBe(true);
  });
});

describe('«Yuklab toʻldirish» roʻyxati', () => {
  it('varaq turi → nima toʻldiradi', () => {
    expect(['hand', 'twi', 'relyef', 'vertikal', 'kartogramma'].map(k => needOf({ kind: k }))).toEqual(Array(5).fill('ctx'));
    expect(needOf({ kind: 'xizmat', svc: 'maktab' })).toBe('poi'); expect(needOf({ kind: 'transport' })).toBe('poi');
    expect(needOf({ kind: 'shamol' })).toBe('wind'); expect(needOf({ kind: 'insol' })).toBe('insol'); expect(needOf({ kind: 'issiq' })).toBe('heat');
    expect(needOf({ kind: 'ijtimoiy' })).toBe('social'); expect(needOf({ kind: 'cheklov' })).toBe('limits'); expect(needOf({ kind: 'genplan' })).toBe('layers');
    expect(needOf({ kind: 'bosh' })).toBeNull(); expect(needOf({ mode: 'smeta' })).toBeNull();
  });
  it('faqat maʼlumoti yoʻq varaqlari bor qatorlar, FILL_ROWS tartibida; internet — avval, keyin hisob, oxirida qoʻlda', () => {
    const NONE: AlbumHas = { wind: false, heat: false, relief: false, insol: false, svc: { mtm: false, maktab: false }, stops: false, social: false, limits: true, genplan: true, kadastr: true };
    const items = catalogItems([reja('bosh'), reja('relyef'), reja('vertikal'), reja('insol'), reja('issiq'), reja('shamol'), reja('transport'),
      reja('xizmat', { svc: 'mtm' }), reja('xizmat', { svc: 'maktab' }), reja('ijtimoiy'), reja('cheklov')], NONE);
    const plan = fillPlan(items);
    expect(plan.map(r => r.k)).toEqual(['ctx', 'poi', 'wind', 'insol', 'heat', 'social']);
    expect(plan.map(r => r.how)).toEqual(['load', 'load', 'load', 'calc', 'calc', 'manual']);
    expect(plan.find(r => r.k === 'ctx')!.items.map(i => i.sig)).toEqual(['reja|relyef||', 'reja|vertikal||']);
    expect(plan.find(r => r.k === 'poi')!.items).toHaveLength(3);   // transport + 2 xizmat radiusi
    expect(fillPlan(catalogItems([reja('bosh'), reja('relyef')], HAS_ALL))).toEqual([]);
    expect(new Set(FILL_ROWS.map(r => r.k)).size).toBe(FILL_ROWS.length);
    // 11.12 (egasi «ok»): bosh reja va kadastr — internetdan, shamoldan keyin
    const L = fillPlan(catalogItems([reja('genplan'), reja('kadastr'), reja('shamol')], { ...HAS_ALL, wind: false, genplan: false, kadastr: false }));
    expect(L.map(r => [r.k, r.how, r.items.length])).toEqual([['wind', 'load', 1], ['layers', 'load', 2]]);
  });
});

describe('docHas — hujjatdan: ijtimoiy bino va cheklov', () => {
  it('boʻsh loyiha — yoʻq; maktab binosi — ijtimoiy bor; saqlanadigan cheklov — cheklov bor', () => {
    let d = blankProject('t') as any; const fr = frame(d.origin), G = (p: XY) => fr.toGeo(p);
    d.site = { rings: [sq(-150, -150, 150, 150).map(G)] };
    expect(docHas(d)).toEqual({ social: false, limits: false });
    d = apply(d, { type: 'addBuilding', footprint: sq(-10, -10, 10, 10).map(G), floors: 3, nonRes: 3, use: 'maktab' } as any);
    expect(docHas(d).social).toBe(true);
    d = apply(d, { type: 'addLimit', limit: { id: 'c1', kind: 'qabriston', status: 'saqlanadi', src: 'qolda', rings: [sq(-60, -60, -40, -40).map(G)], sub: { open: false } } } as any);
    expect(docHas(d).limits).toBe(true);
  });
});
