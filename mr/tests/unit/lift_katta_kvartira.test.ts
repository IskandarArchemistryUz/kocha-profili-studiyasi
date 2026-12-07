import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import type { XY } from '../../src/core/geo';
import type { RulePlan, RuleApt } from '../../src/core/sectionplan';
import { liftAdj, liftChecks, fixLiftAdj, INTERIOR_MAX_M2 } from '../../src/core/liftadj';
import { migrate } from '../../src/core/doc';
import { planApartments } from '../../src/core/apartments';
import { sectionChecksRaw } from '../../src/core/floorplan';

/** 07.12.2026 (S11; `claude/s11-lift-tekshiruv-xotira-07-12.md`): chuqur korpusda generator 384–1 754 m² li «kvartira» beradi —
 *  lift tekshiruvi ularning ichki rejasini chizib (`aptInterior`) 13–32 s va gigabaytlab xotira olardi (Excel eksportida «Page crashed»).
 *  Endi INTERIOR_MAX_M2 dan katta kvartiraning ichki rejasi chizilmaydi — tutashuv «nomaʼlum». */
const rect = (w: number, h: number, x = 0, y = 0): XY[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const apt = (ring: XY[]): RuleApt => ({ ring, mods: [0], rooms: 2 } as unknown as RuleApt);
// lift shaxtasi 2,5 × 2,5 m, kvartira undan oʻngda — umumiy devor 2,5 m
const plan = (w: number, h: number): RulePlan => ({ apts: [apt(rect(w, h, 2.5, 0))], lifts: [rect(2.5, 2.5)], stairs: [] } as unknown as RulePlan);

describe('lift tekshiruvi: juda katta kvartira (S11)', () => {
  it('chegara — 250 m²', () => { expect(INTERIOR_MAX_M2).toBe(250); });
  it('odatdagi kvartira (8 × 9 = 72 m²): ichki reja chiziladi', () => {
    let n = 0; liftAdj(plan(8, 9), [], () => { n++; return null; });
    expect(n).toBe(1);
  });
  it('katta kvartira (30 × 20 = 600 m²): ichki reja chizilmaydi, tutashuv «nomaʼlum», lift-230 — koʻrib chiqish', () => {
    let n = 0; const r = liftAdj(plan(30, 20), [], () => { n++; return null; });
    expect(n).toBe(0); expect(r).toEqual({ lift: [], stair: [], unknown: 1 });
    expect(liftChecks(plan(30, 20), []).find(c => c.id === 'lift-230')!.ok).toBeNull();
  });
  it('fixLiftAdj katta kvartiraga tegmaydi', () => {
    const P = plan(30, 20); expect(fixLiftAdj(P, [])).toBe(0); expect(P.apts[0].inner).toBeUndefined();
  });
  it('60 × 48 m, 9 qavatli uy (smeta_varaq sinovidagi): reja tekshiruvlari 5 s dan tez (oldin 13–32 s)', () => {
    const doc: any = migrate(JSON.parse(fs.readFileSync('tests/fixtures/etalon/etalon-yt.archemistry.json', 'utf8')).project);
    const r0 = doc.site.rings[0] as XY[], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
    const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
    doc.buildings = [{ ...doc.buildings[0], id: 'b1', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }];
    const t = performance.now(), plans = planApartments(doc), checks = plans.flatMap(p => sectionChecksRaw(p, 3)), ms = performance.now() - t;
    expect(plans.length).toBeGreaterThan(0);
    expect(checks.some(k => k.id === 'lift-230')).toBe(true);
    expect(ms).toBeLessThan(5000);
  }, 60_000);
});
