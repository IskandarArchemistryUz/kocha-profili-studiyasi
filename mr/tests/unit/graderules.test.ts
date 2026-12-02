import { describe, it, expect } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { gradeProject, type Terrain } from '../../src/core/gradeplan';
import { gradeRules, GRADE_RULE_IDS } from '../../src/core/graderules';
import { RULE_KIND } from '../../src/norms/sets';

/** Vertikal reja → meʼyoriy reyestr (02.12.2026) */
const plane = (sx: number, sy: number, n = 81, step = 10): Terrain => { const r = (n - 1) / 2 * step, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = 400 + sx * (-r + i * step) + sy * (-r + j * step); return { n, step, radius: r, c0: [0, 0], h }; };
const proj = (balance = true, street = true) => { let doc = blankProject('t'); const o = doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (x: number, y: number): [number, number] => [o[0] + x / mx, o[1] + y / 111132];
  doc = apply(doc, { type: 'setSite', rings: [[g(-100, -80), g(100, -80), g(100, 80), g(-100, 80)]] });
  if (street) doc = apply(doc, { type: 'addStreet', axis: [g(-100, 0), g(100, 0)], profile: 'mahalla-15' });
  if (!balance) doc = apply(doc, { type: 'setSettings', patch: { grade: { balance: false } } });
  return doc; };
const by = (rs: ReturnType<typeof gradeRules>) => Object.fromEntries(rs.map(r => [r.id, r]));

describe('graderules', () => {
  it('hisob yoʻq — uch qator «—», sababi bilan; manba bandlari', () => {
    const rs = gradeRules(null);
    expect(rs.map(r => r.id)).toEqual([...GRADE_RULE_IDS]); expect(rs.every(r => r.status === 'na')).toBe(true);
    expect(rs[0].note).toContain('10-qadam');
    expect(gradeRules(null, false, 'Relyef yuklanmagan')[1].note).toBe('Relyef yuklanmagan');
    const b = by(rs);
    expect(b['grade-601'].source).toMatchObject({ doc: 'ShNQ 2.07.01-23', clause: '601-band' });
    expect(b['grade-55'].source.clause).toBe('601-band, 55-jadval');
    expect(b['grade-street'].source.doc).toBe('ShNQ 2.07.06-24');
  });
  it('balans yoqiq: nolli balans mos (≤ 5 %), hajmlar izohda', () => {
    const b = by(gradeRules(gradeProject(proj(), plane(0.02, 0.005))));
    expect(b['grade-601'].status).toBe('pass'); expect(b['grade-601'].value!).toBeLessThanOrEqual(5);
    expect(b['grade-601'].note).toMatch(/^Qazish [\d ]+ m³, toʻkish [\d ]+ m³\. Nolli balans/);
  });
  it('balans oʻchiq va qiya yer: farq katta — «koʻrib chiqish» («mos emas» emas)', () => {
    const t = plane(0.03, 0), th = t.h as Float32Array; for (let j = 0; j < t.n; j++) for (let i = 0; i < t.n; i++) { const x = -t.radius + i * t.step; th[j * t.n + i] += 0.0004 * x * x; }   // botiq yer: toʻkish koʻp
    const r = gradeProject(proj(false), t)!, b = by(gradeRules(r));
    expect(b['grade-601'].value!).toBeGreaterThan(5); expect(b['grade-601'].status).toBe('review');
    expect(b['grade-601'].note).toContain('Balans 10-qadamda oʻchirilgan.');
  });
  it('tekis yer: koʻcha 4 ‰ dan kam — «koʻrib chiqish», sahnada nuqtalar', () => {
    const b = by(gradeRules(gradeProject(proj(), plane(0, 0))));
    expect(b['grade-street'].status).toBe('review'); expect(b['grade-street'].value!).toBeGreaterThan(0);
    expect(b['grade-street'].where?.pts?.length).toBe(b['grade-street'].value);
    expect(b['grade-street'].note).toContain('arrasimon');
  });
  it('qiya koʻcha: qiyalik yetarli — mos', () => {
    expect(by(gradeRules(gradeProject(proj(), plane(0.02, 0))))['grade-street'].status).toBe('pass');
  });
  it('sath nishabi: chegara 55-jadvaldan, birlik izohda; eskirgan natija «koʻrib chiqish»', () => {
    const r = gradeProject(proj(), plane(0.02, 0.005))!, b = by(gradeRules(r));
    expect(b['grade-55'].limit).toBe('5–10 ‰'); expect(b['grade-55'].note).toContain('promille');
    const s = by(gradeRules(r, true));
    expect(s['grade-601'].status).toBe('review'); expect(s['grade-601'].note!.startsWith('Loyiha hisobdan keyin oʻzgargan')).toBe(true);
  });
  it('RULES roʻyxatiga kirmaydi (tasnif — RULE_KIND da yoʻq, xorijda «koʻrib chiqish»)', () => {
    for (const id of GRADE_RULE_IDS) expect(RULE_KIND[id]).toBeUndefined();
  });
});
