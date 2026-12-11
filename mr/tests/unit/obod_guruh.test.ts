/**
 * 10.12 (egasi «ok», maket): 11-qadamda obodonlashtirish — 4 guruh (core/obod.ts). Guruhlar smeta bandlaridan yigʻiladi:
 * summasi «Obodonlashtirish» boʻlimiga teng, har band bitta guruhda, ulush — koʻchirishsiz boʻlimlar yigʻindisiga nisbat.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { migrate, type Project } from '../../src/core/doc';
import { derive } from '../../src/core/derive';
import { estimate, projectEstimate, type CostQty } from '../../src/core/cost';
import { obodSummary, obodAreas, OBOD_GROUPS, OBOD_SHORT, type ObodArea } from '../../src/core/obod';
import { landscape } from '../../src/core/landscape';

const mu = (): Project => importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');

describe('obodonlashtirish guruhlari', { timeout: 60_000 }, () => {
  it('etalon-mu: guruhlar boʻlim summasiga teng, tartib va ulush', () => {
    const doc = mu(), e = projectEstimate(doc, derive(doc)), o = obodSummary(e)!;
    const sec = e.secs.find(x => x.id === 'obod')!;
    expect(o.sum.mid).toBeCloseTo(sec.sum.mid, 0); expect(o.sum.lo).toBeCloseTo(sec.sum.lo, 0); expect(o.sum.hi).toBeCloseTo(sec.sum.hi, 0);
    expect(o.groups.map(g => g.id)).toEqual(['ug', 'pave', 'play', 'green']);
    expect(o.groups.reduce((t, g) => t + g.share, 0)).toBeCloseTo(1, 6);
    expect(o.groups.flatMap(g => g.lines.map(l => l.k)).sort()).toEqual(e.lines.filter(l => l.sec === 'obod').map(l => l.k).sort());
    const build = e.secs.filter(x => x.id !== 'kochirish').reduce((t, x) => t + x.sum.mid, 0);
    expect(o.share).toBeCloseTo(sec.sum.mid / build, 9);
    expect(o.share!).toBeGreaterThan(0.002); expect(o.share!).toBeLessThan(0.015);   // 10.12: ≈ 0,6 % — odatiydan past
    expect(o.perM2!.mid).toBeCloseTo(sec.sum.mid * e.perM2!.mid / e.total.mid, 3);
    expect(o.soil).toBeCloseTo(doc.settings.soil ?? 1, 2);
    for (const l of e.lines.filter(x => x.sec === 'obod')) expect(OBOD_SHORT[l.k], l.k).toBeTruthy();
  });
  it('nomaʼlum obod bandi — «Boshqa» guruhida; obod yoʻq — null', () => {
    const q: CostQty[] = [{ k: 'maysa', q: 1000 }, { k: 'bino_monolit', q: 5000 }];
    const e = estimate(q, {}, 5000), o = obodSummary(e)!;
    expect(o.groups.map(g => g.id)).toEqual(['green']);
    const e2 = { ...e, lines: [...e.lines, { ...e.lines.find(l => l.k === 'maysa')!, k: 'yangi_band' }] };
    expect(obodSummary(e2)!.groups.map(g => g.id)).toEqual(['green', 'boshqa']);
    expect(obodSummary(estimate([{ k: 'bino_monolit', q: 5000 }], {}, 5000))).toBeNull();
    expect(new Set(OBOD_GROUPS.flatMap(g => g.ks)).size).toBe(OBOD_GROUPS.flatMap(g => g.ks).length);
  });
  it('rejada boʻyaladigan joylar smeta hajmlari bilan bir xil (11.12)', () => {
    const sa = (r: [number, number][]) => { let t = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; t += a[0] * b[1] - b[0] * a[1]; } return Math.abs(t) / 2; };
    const m2 = (L: ObodArea[]) => L.reduce((t, a) => t + sa(a.rings[0]) - a.rings.slice(1).reduce((u, r) => u + sa(r), 0), 0);
    const doc = mu(), D = derive(doc), A = obodAreas(doc, landscape(doc));
    expect(m2(A.ug)).toBeCloseTo(D.greenUg + D.greenSt, -1); expect(A.ug.length).toBeGreaterThan(0);
    expect(m2(A.play)).toBeCloseTo(D.playGot, -1);
    // maysa: hovli + yashil kvartal + koʻcha tasmalari — smetadagi `maysa` hajmidan ±5 % (koʻcha tasmalari chorrahada birlashadi)
    const ms = projectEstimate(doc, D).lines.find(l => l.k === 'maysa')!.q; expect(Math.abs(m2(A.green) - ms) / ms).toBeLessThan(0.05);
    // qoplama, yoʻlak va yongʻin yoʻlagi rejada qisman ustma-ust — birlashmasi smeta yigʻindisidan ±5 %
    const pv = m2(A.pave), q = D.yardPave + D.yardFire; expect(Math.abs(pv - q) / q).toBeLessThan(0.05);
    expect(obodAreas(doc, landscape(doc))).toBe(A);   // eslab qolinadi
    // stilobat tomidagi maysa — tom sathida (z > 0), hajmi `greenSt` ga teng
    const st = migrate(JSON.parse(fs.readFileSync(new URL('../fixtures/hovli/stilobat-1q.json', import.meta.url), 'utf8'))), Ds = derive(st), As = obodAreas(st, landscape(st));
    expect(Ds.greenSt).toBeGreaterThan(0);
    expect(m2(As.ug.filter(a => a.z > 0))).toBeCloseTo(Ds.greenSt, -1);
    expect(m2(As.ug)).toBeCloseTo(Ds.greenUg + Ds.greenSt, -1);
  });
});
