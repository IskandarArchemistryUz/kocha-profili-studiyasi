/**
 * 10.12 (X7; egasi 10.12 11:48 «ha, mayli»): xorijiy loyihada ekonomika varaqlari va Excel — dollarda; Oʻzbekistonda oʻzgarmaydi.
 * Etalon `etalon-olmaota` (X6) va `etalon-mu` (Toshkent) bilan.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { projectEstimate, feasQuantities, stageGfa } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { cashflow } from '../../src/core/cashflow';
import { sensitivity } from '../../src/core/sensitivity';
import { tia } from '../../src/core/tia';
import { costSheet, costTable, costXlsxRows, curOf } from '../../src/core/costsheet';
import { feasSheet, feasXlsxRows } from '../../src/core/feassheet';
import { sensSheet, sensXlsxRows } from '../../src/core/senssheet';
import { tiaSheet, tiaXlsxRows } from '../../src/core/tiasheet';

const load = (n: string) => importJSON(fs.readFileSync(`tests/fixtures/etalon/${n}.archemistry.json`, 'utf8'), () => 't');
const chain = (n: string) => {
  const doc = load(n), D = derive(doc), set = doc.settings.cost ?? {}, e = projectEstimate(doc, D, set, {}), f = feasibility(e, feasQuantities(doc, D), set.feas ?? {});
  const st = stageGfa(doc), fl = cashflow(e, f, st, {}), S = sensitivity(e, f, st, {}), t = tia(e, f);
  return { e, f, fl, S, t };
};
const svg = (x: { body: (a: number, b: number, c: number, d: number) => string; side?: (a: number, b: number, c: number, d: number) => string }) => x.body(0, 0, 380, 250) + (x.side ? x.side(0, 0, 60, 250) : '');
const tr = (s: string) => s;

describe('xorijda ekonomika varaqlari dollarda (X7)', () => {
  it('Olmaota: smeta, moliya, sezgirlik, TIA varaqlarida summalar $ da; soʻm — faqat qoʻshimcha koʻrsatkich va kurs', () => {
    const { e, f, fl, S, t } = chain('etalon-olmaota'), c = curOf(e)!;
    expect(c).toBe(e.rate); expect(f.cur).toBe(e.rate); expect(S.cur).toBe(e.rate);
    const cs = svg(costSheet(e, tr));
    expect(cs).toContain('mln $'); expect(cs).toContain('Summa, mln $'); expect(cs).toContain('Birlik narxi, $'); expect(cs).toContain('Soʻmda');
    expect(cs).toContain(`${Math.round(e.perM2!.mid / c)} $/m²`.replace(/\B(?=(\d{3})+(?!\d))/g, ' '));
    expect(cs).not.toContain('Summa, mln soʻm'); expect(cs).not.toContain('Dollarda');
    const fs2 = svg(feasSheet({ ...f, flow: fl }, tr));
    expect(fs2).toContain('mln $'); expect(fs2).toContain('$/m²'); expect(fs2).not.toContain('mln soʻm');
    expect(svg(sensSheet(S, tr))).toContain('Foyda, mln $');
    const ts = tiaSheet({ t, f }, tr).body(0, 0, 380, 250);
    expect(ts).toContain('mln $'); expect(ts).not.toContain('mln soʻm');
    expect(costTable(e, tr)[0][3]).toContain('mln $');
    // Excel: asosiy ustunlar — $, oxirgisi — soʻm
    const cx = costXlsxRows(e, tr); expect(cx.rows[0][6]).toBe('Summa, $ · oʻrta'); expect(cx.rows[0][8]).toBe('Summa, soʻm · oʻrta');
    const fx = feasXlsxRows(Object.assign({ flow: fl }, f), e.rate, tr); expect(fx.rows[0][6]).toBe('Summa, $ · oʻrta');
    const T = fx.rows.find(r => r[0] === 'Tushum')!; expect(T[6]).toBeCloseTo(f.T.mid / c, 1); expect(T[8]).toBe(Math.round(f.T.mid));
    expect(tiaXlsxRows(t, f, e.rate, tr).rows[0][2]).toBe('$ · oʻrta');
    expect(sensXlsxRows(S, tr)[1][2]).toBe('Foyda, $');
  }, 120_000);
  it('Toshkent (etalon-mu): varaqlar soʻmda, oʻzgarishsiz', () => {
    const { e, f, fl, S, t } = chain('etalon-mu');
    expect(curOf(e)).toBeUndefined(); expect(f.cur).toBeUndefined(); expect(S.cur).toBeUndefined();
    const cs = svg(costSheet(e, tr)); expect(cs).toContain('Summa, mln soʻm'); expect(cs).toContain('Dollarda'); expect(cs).not.toContain('Soʻmda');
    expect(svg(feasSheet({ ...f, flow: fl }, tr))).toContain('mln soʻm');
    expect(tiaSheet({ t, f }, tr).body(0, 0, 380, 250)).toContain('mln soʻm');
    expect(costXlsxRows(e, tr).rows[0][8]).toBe('Summa, $ · oʻrta');
    expect(sensXlsxRows(S, tr)[1][2]).toBe('Foyda, soʻm');
  }, 120_000);
});
