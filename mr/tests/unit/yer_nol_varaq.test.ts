/** 11.12 (Rohat — Murad Buildings uchun TIK): yer toʻlovi 0 kiritilsa — «hisobga olinmagan»:
 *  sarlavha «Yersiz foyda», «−0,00» va «Foyda (yerdan keyin)» qatori yoʻq; yer toʻlovi kiritilsa — oldingidek. */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { projectEstimate, feasQuantities } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { tia } from '../../src/core/tia';
import { feasSheet, feasFall } from '../../src/core/feassheet';
import { tiaSheet } from '../../src/core/tiasheet';

const tr = (s: string) => s;
const run = (land: number) => {
  const doc = importJSON(fs.readFileSync('tests/fixtures/etalon/etalon-mu.archemistry.json', 'utf8'), () => 't');
  const D = derive(doc), set = doc.settings.cost ?? {}, e = projectEstimate(doc, D, set, {});
  const f = feasibility(e, feasQuantities(doc, D), { ...(set.feas ?? {}), land });
  return { f, t: tia(e, f) };
};

describe('yer toʻlovi 0 — yersiz foyda (TIK va moliya varaqlari)', () => {
  it('0 — sarlavha yersiz foyda, yerdan keyingi qator va «−0» yoʻq', () => {
    const { f, t } = run(0);
    expect(f.land).toBe(0); expect(f.F).not.toBeNull();
    const ts = tiaSheet({ t, f }, tr).body(0, 0, 380, 250);
    expect(ts).toContain('Yersiz foyda:'); expect(ts).not.toContain('Foyda (yerdan keyin)');
    expect(ts).not.toContain('−0'); expect(ts).toContain('hisobga olinmagan — natija yersiz foyda');
    const fs2 = feasSheet(f, tr).body(0, 0, 380, 250);
    expect(fs2).toContain('Yersiz foyda:'); expect(fs2).toContain('yer toʻlovi hisobga olinmagan');
    expect(feasFall(f).map(s => s.k)).not.toContain('land');
  }, 120_000);

  it('kiritilgan yer toʻlovi — yerdan keyingi foyda oldingidek', () => {
    const { f, t } = run(5e10);
    const ts = tiaSheet({ t, f }, tr).body(0, 0, 380, 250);
    expect(ts).toContain('Foyda (yerdan keyin):'); expect(ts).toContain('TIA_F"');
    expect(feasFall(f).map(s => s.k)).toEqual(expect.arrayContaining(['land', 'F']));
  }, 120_000);
});
