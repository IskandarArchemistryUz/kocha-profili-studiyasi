/**
 * 08.12: TIA rejimi — batafsil hisob 6 satrga yigʻiladi, raqam oʻzgarmaydi (satrlar yigʻindisi = `Feas.X`); byudjet — alohida.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { projectEstimate, feasQuantities, tikPark } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { tia, tiaGroup, TIA_ORDER } from '../../src/core/tia';
import { blankProject, newMrProject, migrate } from '../../src/core/doc';

const chain = (name: string) => {
  const doc = importJSON(fs.readFileSync(new URL(`../fixtures/etalon/${name}.archemistry.json`, import.meta.url), 'utf8'), () => 't');
  const D = derive(doc), set = doc.settings.cost ?? {}, e = projectEstimate(doc, D, set, {}), f = feasibility(e, feasQuantities(doc, D), set.feas ?? {});
  return { e, f, t: tia(e, f) };
};

describe('TIA rejimi (yuqori daraja)', () => {
  it('yangi Master reja loyihasi sukutda TIA, eski (mode yoʻq) — batafsil; rejim saqlanadi', () => {
    expect(newMrProject('x').settings.cost?.mode).toBe('tia');
    expect(blankProject('x').settings.cost).toBeUndefined();   // sinovlar va boshqa xizmatlar uchun oʻzgarmagan
    expect(migrate(JSON.parse(JSON.stringify(newMrProject('x')))).settings.cost?.mode).toBe('tia');
  });
  it('bandlar guruhi: turargoh inshootlari — qurilishga, koʻcha qoplamasi — koʻchalarga, yer ishlari — obodonlashtirishga', () => {
    expect(tiaGroup({ k: 'turargoh_kop', sec: 'kocha' })).toBe('qurilish');
    expect(tiaGroup({ k: 'kocha_asfalt', sec: 'kocha' })).toBe('kocha');
    expect(tiaGroup({ k: 'yer_qazish', sec: 'yer' })).toBe('obod');
    expect(tiaGroup({ k: 'poydevor_svay', sec: 'yerosti' })).toBe('qurilish');
    expect(tiaGroup({ k: 'buzish', sec: 'kochirish' })).toBe('kochirish');
    expect(tiaGroup({ k: 'tarmoq', sec: 'tarmoq' })).toBe('tarmoq');
  });

  for (const name of ['etalon-mu', 'etalon-yt', 'sintetik-4bino']) {
    it(`${name}: satrlar, yigʻindi = xarajat (X), ulushlar = 1, byudjet — alohida, natija Feas bilan bir xil`, () => {
      const { e, f, t } = chain(name);
      expect(t.lines.map(l => l.k)).toEqual(TIA_ORDER.filter(k => t.lines.some(l => l.k === k)));   // 10.12: boʻsh koʻchirish/koʻcha satri chizilmaydi
      for (const k of ['tarmoq', 'obod', 'qurilish', 'yumshoq'] as const) expect(t.lines.map(l => l.k)).toContain(k);
      for (const k of ['lo', 'mid', 'hi'] as const) expect(Math.abs(t.X[k] - f.X[k])).toBeLessThan(1);
      expect(t.lines.reduce((s, l) => s + l.share, 0)).toBeCloseTo(1, 6);
      expect(Math.abs(t.budgetSum.mid - e.budget.mid)).toBeLessThan(1);
      expect(t.T).toEqual(f.T); expect(t.F0).toEqual(f.F0); expect(t.F).toEqual(f.F); expect(t.mCost).toBe(f.mCost); expect(t.mRev).toBe(f.mRev);
      // qurilish — eng katta satr
      expect(t.lines.find(l => l.k === 'qurilish')!.share).toBeGreaterThan(0.5);
    }, 120_000);
  }
});

/** 10.12 (egasi): TIK rejimi — НЦС 81-02-01 tuzilishi: koʻchirish va tutash koʻchalar kirmaydi, inshootdagi turargoh — 29-jadval talabi boʻyicha */
describe('TIK (mode = tia): koʻchirish va koʻchalarsiz, turargoh talab boʻyicha', () => {
  const load = (name: string) => importJSON(fs.readFileSync(new URL(`../fixtures/etalon/${name}.archemistry.json`, import.meta.url), 'utf8'), () => 't');
  it('etalon-mu: batafsil — oʻzgarmaydi; TIK — satrlar va turargoh', () => {
    const doc = load('etalon-mu'), D = derive(doc), set = doc.settings.cost ?? {};
    const eB = projectEstimate(doc, D, { ...set, mode: 'batafsil' }, {});
    const P = tikPark(doc, D);
    expect(P.drawn).toBeGreaterThan(0); expect(P.k).toBeGreaterThan(0); expect(P.k).toBeLessThanOrEqual(1);
    const tdoc = { ...doc, settings: { ...doc.settings, cost: { ...set, mode: 'tia' as const } } };
    const eT = projectEstimate(tdoc, D, tdoc.settings.cost, {});
    expect(eT.lines.some(l => l.sec === 'kochirish')).toBe(false);
    expect(eT.lines.filter(l => l.sec === 'kocha').every(l => l.k.startsWith('turargoh_'))).toBe(true);
    const ug = (e: typeof eT) => e.lines.find(l => l.k === 'yerosti_turargoh')?.q ?? 0;
    expect(ug(eT)).toBeCloseTo(ug(eB) * P.k, 3);
    const q = feasQuantities(tdoc, D); expect(q.park).toBe(Math.min(P.drawn, P.need));
    const f = feasibility(eT, q, set.feas ?? {}), t = tia(eT, f);
    expect(t.lines.map(l => l.k)).not.toContain('kochirish'); expect(t.lines.map(l => l.k)).not.toContain('kocha');
    for (const k of ['lo', 'mid', 'hi'] as const) expect(Math.abs(t.X[k] - f.X[k])).toBeLessThan(1);
    expect(t.X.mid).toBeLessThanOrEqual(feasibility(eB, feasQuantities(doc, D), set.feas ?? {}).X.mid + 1);
  }, 120_000);
});
