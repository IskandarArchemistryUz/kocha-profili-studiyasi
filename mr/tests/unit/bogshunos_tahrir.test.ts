import { describe, it, expect } from 'vitest';
import { applyEdits, applyTreeEdits, type Edit, type ZoneKind } from '../../src/bogshunos/edits';
import { plant } from '../../src/bogshunos/planting';
import { blockRing } from '../../src/bogshunos/dastur';
import { ZONE_HARD } from '../../src/bogshunos/catalog';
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

describe('mavjud daraxt qarori — Toshkent qonuni (15 sm va qimmatbaho turlar), 40 sm emas', () => {
  /** bogʻda yangi yoʻl ostiga toʻrt xil daraxt qoʻyiladi */
  const sinov = (ua = false) => {
    const B = BOG[0].yukla(), DO = B.DO.A, G = B.C.G, joy: XY[] = [];
    for (let k = 0; k < G.n && joy.length < 5; k++) if (DO.masks.hard[k] && !B.C.exPath[k] && B.C.site[k]) { const p: XY = [G.cx(k % G.nx), G.cy((k / G.nx) | 0)]; if (joy.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) > 20)) joy.push(p); }
    const tur: [string, number][] = [['Sharq chinori', 30], ['Grek yongʻogʻi', 12], ['Oq terak', 60], ['Noma\'lum tur', 60], ['Oq terak', 0]];
    const C = { ...B.C, ...(ua ? { ua: true } : {}), trees: tur.map(([sp, d], i) => ({ ...B.C.trees[0], sp, d, c: 4, h: 8, p: joy[i] })) } as typeof B.C;
    return { C, DO, B, P: plant(C, B.A, DO, B.cls) };
  };
  it('qimmatbaho 30 sm — saqlanadi, 12 sm — koʻchiriladi, kam qimmatli 60 sm — kesiladi, nomaʼlum — tekshirilguncha saqlanadi', () => {
    const { P } = sinov();
    expect(P.decisions).toEqual(['yol_suriladi', 'kochiriladi', 'kesiladi', 'yol_suriladi', 'yol_suriladi']);
    expect(P.lawBal).toMatchObject({ compSaplings: 10, review: 2 });
  }, 60_000);
  it('ziddiyat koʻrsatkichi kesish taqiqlangan daraxtlarni sanaydi', () => {
    const { C, DO } = sinov(); expect(applyEdits(C, DO, [{ t: 'tree', p: [0, 0] }]).V.m).toMatchObject({ conflict: 5, conflictBig: 1 });
  }, 60_000);
  it('Ukraina loyihasida Oʻzbekiston qonuni qoʻllanmaydi (avvalgi 40 sm qoidasi)', () => {
    const { P, C, DO } = sinov(true); expect(P.decisions).toEqual(['kochiriladi', 'kochiriladi', 'yol_suriladi', 'yol_suriladi', 'kochiriladi']); expect(P.lawBal).toBeNull();
    expect(applyEdits(C, DO, [{ t: 'tree', p: [0, 0] }]).V.m.conflictBig).toBe(2);
  }, 60_000);
  it('qoʻlda olib tashlangan qimmatbaho daraxt balansda taqiq bilan qoladi', () => {
    const { P, C, DO } = sinov(), Q = applyTreeEdits(C, P, [{ t: 'tree-del', p: C.trees[0].p }], DO);
    expect(Q.decisions[0]).toBe('kesiladi'); expect(Q.law[0]?.decision).toBe('loyiha_ozgaradi');
  }, 60_000);
});

describe('tahrir faqat yaqinidagi daraxtlarga taʼsir qiladi', () => {
  const kalit = (t: { p: XY; sp: { lat: string } }) => `${t.p[0].toFixed(2)},${t.p[1].toFixed(2)} ${t.sp.lat}`;
  const TIKONLI = ['Gleditsia triacanthos', 'Elaeagnus angustifolia', 'Berberis vulgaris', 'Hippophae rhamnoides', 'Rosa canina', 'Crataegus turkestanica', 'Crataegus pontica', 'Ziziphus jujuba', 'Prunus bucharica'];
  /** har maydoncha 5 m suriladi; 15 m dan uzoqda joyi oʻzgargan daraxtlar roʻyxati */
  function surish(nom: string, M: Maydon): { uzoq: string[]; xato: string[]; n: number } {
    const uzoq: string[] = [], xato: string[] = []; let n = 0;
    for (const k of ['A', 'B'] as const) { const DO = M.DO[k], P0 = plant(M.C, M.A, DO, M.cls), asl = new Set(P0.trees.map(kalit));
      for (const b of (DO.V.blocks ?? []).slice(0, 4)) { const e: Edit = { t: 'blk', id: b.id, p: [b.p[0] + 5, b.p[1]] }, R = applyEdits(M.C, DO, [e]), P = plant(M.C, M.A, R, M.cls), bor = new Set(P.trees.map(kalit)), h = [blockRing(b), blockRing({ ...b, p: e.p! })];
        for (const t of P0.trees) if (h.every(r => nuqtaHalqa(t.p, r) > 15)) { n++; if (!bor.has(kalit(t))) uzoq.push(`${nom} ${k} ${b.id}: ${kalit(t)}`); }
        for (const t of P.trees) { if (Object.entries(R.V.prog).some(([z, mp]) => !['otloq', 'tadbir'].includes(z) && mp.some(pg => nuqtaHalqa(t.p, pg[0]) < 0.7 && ZONE_HARD.includes(z as never)))) xato.push(`${nom} ${k} ${b.id}: maydoncha ichida`);
          if (!asl.has(kalit(t)) && TIKONLI.includes(t.sp.lat) && (R.V.prog.bolalar ?? []).some(pg => nuqtaHalqa(t.p, pg[0]) < 9)) xato.push(`${nom} ${k} ${b.id}: bolalar yoniga tikonli tur qoʻshildi`); }
        for (let i = 0; i < P.trees.length; i++) for (let j = 0; j < i; j++) { const a = P.trees[i], c = P.trees[j]; if (Math.hypot(a.p[0] - c.p[0], a.p[1] - c.p[1]) < (a.crown + c.crown) / 2 * 0.85 - 0.01) xato.push(`${nom} ${k}: tojlar ustma-ust`); }
        if (P.canopy1 < Math.min(P0.target, P0.canopy1) - 2) xato.push(`${nom} ${k} ${b.id}: toj ${P0.canopy1.toFixed(1)} → ${P.canopy1.toFixed(1)}`); } }
    return { uzoq, xato, n };
  }
  it('hovlida maydoncha 5 m surilsa, 15 m dan uzoqdagi daraxtlar joyida', async () => {
    for (const id of ['hovli:1', 'hovli:3']) { const r = surish(id, await hovli(yt, id)); expect(r.n).toBeGreaterThan(10); expect(r.uzoq).toEqual([]); expect(r.xato).toEqual([]); }
  }, 120_000);
  it('bogʻda maydoncha 5 m surilsa, 15 m dan uzoqdagi daraxtlar joyida', () => {
    for (const i of [0, 4]) { const r = surish(BOG[i].name, BOG[i].yukla()); expect(r.n).toBeGreaterThan(10); expect(r.uzoq).toEqual([]); expect(r.xato).toEqual([]); }
  }, 120_000);
  it('oʻrindiq va daraxt qoʻshish boshqa daraxtlarni siljitmaydi; bekor qilish aynan avvalgi ekishni qaytaradi', () => {
    const B = BOG[4].yukla(), DO = B.DO.A, e = (E: Edit[]) => { const R = applyEdits(B.C, DO, E); return applyTreeEdits(B.C, plant(B.C, B.A, R, B.cls), E, R); }, P0 = e([]), b = DO.V.blocks![0];
    expect(e([{ t: 'furn', id: 'skameyka', p: b.p, a: 0 }]).trees.map(kalit)).toEqual(P0.trees.map(kalit));
    const sur: Edit = { t: 'blk', id: b.id, p: [b.p[0] + 5, b.p[1]] }, bir = e([sur]); e([sur, { t: 'blk', id: b.id, p: [b.p[0] - 20, b.p[1]] }]);
    expect(e([sur])).toEqual(bir); expect(e([])).toEqual(P0); expect(P0.trees.map(kalit)).toEqual(plant(B.C, B.A, DO, B.cls).trees.map(kalit));
  }, 60_000);
});
