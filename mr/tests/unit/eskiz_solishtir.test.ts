/** Eskizlarni solishtirish (10.12.2026, 2-bosqich) — core/eskizcmp.ts: har eskiz bir xil yoʻl bilan, jadval qatorlari */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { evaluateAll } from '../../src/norms/rules';
import { addEskiz, eskizDoc } from '../../src/core/eskiz';
import { cmpKpi, cmpRows, type CmpKpi } from '../../src/core/eskizcmp';
import type { Project } from '../../src/core/doc';

const mu = () => importJSON(fs.readFileSync('tests/fixtures/etalon/etalon-mu.archemistry.json', 'utf8'), () => 'p_test');
const kpi = (d: Project) => { const D = derive(d); return cmpKpi(d, D, evaluateAll(D, d)); };

describe('eskizlarni solishtirish', { timeout: 120000 }, () => {
  it('nusxa — bir xil raqamlar; qavat oshsa GFA, xonadon, UMN oshadi', () => {
    const a = mu();
    let d = addEskiz(a, 'nusxa');
    const A = d.eskizlar![0].id;
    d = { ...d, buildings: d.buildings.map(b => ({ ...b, floors: b.floors + 4 })) };
    const kA = kpi(eskizDoc(d, A)), kB = kpi(d), k0 = kpi(a);
    expect(kA.gfa).toBeCloseTo(k0.gfa, 0);      // faol boʻlmagan eskiz hujjati — asl bilan bir xil
    expect(kA.bld).toBe(a.buildings.length);
    expect(kB.gfa).toBeGreaterThan(kA.gfa * 1.3);
    expect(kB.apt).toBeGreaterThan(kA.apt);
    expect(kB.umn).toBeGreaterThan(kA.umn);
    expect(kB.maxFl).toBe(kA.maxFl + 4);
    expect(kA.cost).toBeGreaterThan(0);          // smeta hisoblanadi (mlrd soʻm)
    expect(kA.usd).toBe(false);
  });

  it('toza eskiz — boʻsh: 0 bino, smeta yoʻq', () => {
    const k = kpi(addEskiz(mu(), 'toza'));
    expect(k.bld).toBe(0); expect(k.gfa).toBe(0); expect(k.cost).toBeNull();
  });

  it('jadval: farq birinchi ustunga nisbatan, eng yaxshisi belgilanadi, «faqat farqlar»', () => {
    const base: CmpKpi = { gfa: 100000, umn: 2.5, pop: 2500, apt: 1000, bld: 40, maxFl: 12, green: 30, park: 80, fail: 8, cost: 500, usd: false, margin: 15 };
    const b: CmpKpi = { ...base, gfa: 150000, apt: 1400, fail: 3, margin: null };
    const rows = cmpRows([base, b]);
    const g = rows.find(r => r.def.key === 'gfa')!;
    expect(g.cells[0].d).toBeNull(); expect(g.cells[1].d).toBe(50);
    expect(g.cells[1].best).toBe(true); expect(g.cells[0].best).toBe(false);
    const f = rows.find(r => r.def.key === 'fail')!;
    expect(f.cells[1].best).toBe(true);           // kam — yaxshi
    const u = rows.find(r => r.def.key === 'umn')!;
    expect(u.cells.some(c => c.best)).toBe(false); // UMN baholanmaydi
    const m = rows.find(r => r.def.key === 'margin')!;
    expect(m.cells[1].v).toBeNull(); expect(m.cells[0].best).toBe(false);   // bitta qiymat — taqqoslanmaydi
    const only = cmpRows([base, b], true).map(r => r.def.key);
    expect(only).toContain('gfa'); expect(only).not.toContain('umn'); expect(only).not.toContain('bld');
  });
});
