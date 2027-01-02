import { describe, it, expect } from 'vitest';
import { applyEdits, type Edit, type ZoneKind } from '../../src/bogshunos/edits';
import type { DesignOut } from '../../src/bogshunos/design';
import type { XY } from '../../src/bogshunos/types';
import { boglar, etalon, hovli, yuza, nuqtaHalqa, type Maydon } from './bog_lib';

/* 02.01.2027: qoʻlda tahrir faqat oʻzi tekkan joyni oʻzgartiradi — chizilgan maydon rejada chizilganidek koʻrinadi, koʻrsatkichlar sakramaydi */
const BOG = boglar(), yt = etalon('etalon-yt'), D2 = hovli(yt, 'hovli:1');
/** a × b m li boʻsh joy: hamma tomonidan `z` m ichida yoʻl, maydoncha, bino, suv va chegara yoʻq */
function boshJoy({ C }: Maydon, DO: DesignOut, a: number, b: number, z = 4): XY[] {
  const G = C.G, band = (p: XY) => { const k = G.idx(p[0], p[1]); return k < 0 || !C.site[k] || !!C.water[k] || !!C.bld[k] || Object.entries(DO.masks).some(([, m]) => m[k]); };
  for (let k = 0; k < G.n; k++) { const x = G.cx(k % G.nx), y = G.cy((k / G.nx) | 0); let ok = true;
    for (let i = -z; ok && i <= a + z; i++) for (let j = -z; ok && j <= b + z; j++) ok = !band([x + i, y + j]);
    if (ok) return [[x, y], [x + a, y], [x + a, y + b], [x, y + b]]; }
  throw new Error('boʻsh joy topilmadi');
}
const chiz = (kind: ZoneKind, ring: XY[]): Edit => ({ t: 'zone', kind, ring });
const uchlar = (DO: DesignOut, k: string) => (DO.V.prog[k] ?? []).flat(2);

describe('chizilgan zona rejada aynan chizilganidek turadi', () => {
  it('hovlida «Maydon» chizilsa rejada, balansda va qattiq yuzada koʻrinadi', async () => {
    const H = await D2, DO = H.DO.A, r = boshJoy(H, DO, 7, 5, 1), R = applyEdits(H.C, DO, [chiz('maydon', r)]);
    expect(yuza(R.V.prog.maydon ?? [])).toBeCloseTo(yuza(DO.V.prog.maydon ?? []) + 35, 1);
    expect(R.V.m.hard - DO.V.m.hard).toBeGreaterThanOrEqual(34); expect(R.V.m.hard - DO.V.m.hard).toBeLessThanOrEqual(36);
  }, 60_000);
  it('bogʻda «Maydon» rejada koʻrinadi, qiyshiq shakl toʻrga yaxlitlanmaydi', () => {
    const B = BOG[0].yukla(), DO = B.DO.A, [o] = boshJoy(B, DO, 14, 12), r: XY[] = [[o[0] + 1, o[1]], [o[0] + 13, o[1] + 2], [o[0] + 11, o[1] + 11], [o[0], o[1] + 9]];
    const R = applyEdits(B.C, DO, [chiz('maydon', r)]);
    for (const q of r) expect(Math.min(...uchlar(R, 'maydon').map(p => Math.hypot(p[0] - q[0], p[1] - q[1])))).toBeLessThan(0.01);
    expect(yuza(R.V.prog.maydon)).toBeCloseTo(yuza(DO.V.prog.maydon ?? []) + yuza([[r]]), 1);
  }, 60_000);
  it('zona ustidan chizilsa, ostidagi zona faqat shu joyda kesiladi', () => {
    const B = BOG[0].yukla(), DO = Object.values(B.DO).find(d => d.V.prog.otloq.length)!, pg = [...DO.V.prog.otloq].sort((a, b) => yuza([b]) - yuza([a]))[0][0];
    const c = pg.reduce((s, p) => [s[0] + p[0] / pg.length, s[1] + p[1] / pg.length] as XY, [0, 0] as XY), r: XY[] = [[c[0] - 5, c[1] - 5], [c[0] + 5, c[1] - 5], [c[0] + 5, c[1] + 5], [c[0] - 5, c[1] + 5]];
    const R = applyEdits(B.C, DO, [chiz('gulzor', r)]), U = uchlar(R, 'otloq');
    for (const p of uchlar(DO, 'otloq')) if (nuqtaHalqa(p, r) > 0.5) expect(U.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01)).toBe(true);
    expect(yuza(R.V.prog.otloq)).toBeLessThan(yuza(DO.V.prog.otloq) - 20);
  }, 60_000);
});

describe('koʻrsatkichlar tahrirdan keyin sakramaydi', () => {
  it('bitta daraxt qoʻshilsa qattiq yuza va koʻkalamzor ulushi oʻzgarmaydi', () => {
    const out: string[] = [];
    for (const b of BOG) { const B = b.yukla(); for (const k of ['A', 'B', 'C'] as const) { const V = B.DO[k].V, p = V.gates[0]?.p ?? [0, 0], R = applyEdits(B.C, B.DO[k], [{ t: 'tree', p }]).V;
      if (R.m.hard !== V.m.hard || R.m.greenPct !== V.m.greenPct) out.push(`${b.name} ${k}: ${V.m.hard} → ${R.m.hard}, ${V.m.greenPct} → ${R.m.greenPct}`); } }
    expect(out).toEqual([]);
  }, 180_000);
});
