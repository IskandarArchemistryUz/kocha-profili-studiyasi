import { describe, it, expect } from 'vitest';
import { SANOAT, sanoatType, sanoatLayout, sanoatJobs, inRing, HALL_GAP } from '../../src/core/sanoat';
import { prodSzz } from '../../src/core/logistics';
import { prodChecks } from '../../src/core/prodcheck';
import { szzVerdict } from '../../src/core/limitcheck';
import { generate, DEFAULT_GEN } from '../../src/core/generator';
import { derive } from '../../src/core/derive';
import { blankProject } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { frame, type XY } from '../../src/core/geo';
// @ts-expect-error — sinov Node da ishlaydi, loyiha tiplarida node yoʻq
import { readFileSync } from 'node:fs';

const sq = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const area = (r: XY[]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
/** Uch kvartal yonma-yon (200 × 200): a | b | c */
const uch = (subs: (string | undefined)[], uses = ['sanoat', 'sanoat', 'sanoat']) => {
  let d: any = blankProject('sanoat'); const fr = frame(d.origin), G = (p: XY) => fr.toGeo(p);
  d.site = { rings: [sq(-300, -100, 300, 100).map(G)] };
  const ax = (id: string, x: number) => ({ type: 'addStreet', id, axis: [G([x, -100]), G([x, 100])], profile: 'mahalla-15' });
  d = apply(d, ax('s1', -100) as any); d = apply(d, ax('s2', 100) as any);
  d = apply(d, { type: 'setZones', zones: [-200, 0, 200].map((x, i) => ({ id: `z${i}`, at: G([x, 0]), use: uses[i], ...(subs[i] ? { sub: subs[i] } : {}) })) } as any);
  return { d, G };
};

/** Qabul testi (CLAUDE.md, 8-band) — sinov sahifasida egasi tasdiqlagan xulq, 25.12.2026 */
describe('sanoat turi — katalog (SanQvaN 0103-25, 7-band, 1-ilova)', () => {
  it('har qatorning raqami, sinfi va matni norma asl matnida bor', () => {
    const L = (readFileSync(new URL('../../../tools/normlib/src/SanQvaN-0103-25.txt', import.meta.url), 'utf8') as string).split(/\r?\n/);
    for (const t of SANOAT) {
      const i = L.findIndex(l => l.startsWith(`${t.q}. |`)); expect(i, t.id).toBeGreaterThan(0);
      expect(L[i].replace(/^\d+\. \| /, '').replace(/\.$/, '').trim()).toBe(t.t);
      const cls = L.slice(0, i).reverse().find(l => /^[1-5]-sinf$/.test(l.trim()))!; expect(Number(cls[0]), t.id).toBe(t.cls);
    }
  });
  it('SMZ faoliyatga qarab: kabel 300, elektr 100, mebel 50 m; turi yoʻq — avvalgi 100 m andoza', () => {
    expect(prodSzz('sanoat', 'kabel')).toMatchObject({ szz: 300, flag: 'NORMA' });
    expect(prodSzz('sanoat', 'elektr')).toMatchObject({ szz: 100, flag: 'NORMA' });
    expect(prodSzz('sanoat', 'mebel')).toMatchObject({ szz: 50, flag: 'NORMA' });
    expect(prodSzz('sanoat', 'qadoq')).toMatchObject({ szz: 100, flag: 'TALQIN' });
    expect(prodSzz('sanoat')).toMatchObject({ szz: 100, flag: 'ANDOZA' });
    expect(prodSzz('sanoat', 'tarqatish')).toMatchObject({ szz: 100, flag: 'ANDOZA' });   // logistikadan qolgan tur
  });
  it('id lar hujjat formatiga mos (doc.ts: sub)', () => { for (const t of SANOAT) expect(t.id).toMatch(/^[a-z_]{1,20}$/); });
});

describe('sanoat turi — 12-band: oziq-ovqat korxonasi boshqa korxona SMZ ichida', () => {
  it('meva-sabzavot elektr yigʻish yonida — ushlanadi; ikkalasi ham oziq-ovqat emas — yoʻq', () => {
    const c = prodChecks(uch(['meva', 'elektr', 'mebel']).d);
    expect(c.zones).toHaveLength(3); expect(c.p12.length).toBeGreaterThan(0);
    const food = c.zones.find(z => z.sub === 'meva')!, el = c.zones.find(z => z.sub === 'elektr')!;
    expect(c.p12).toContainEqual(expect.objectContaining({ food: food.block, src: el.block, m: 100 }));
    expect(prodChecks(uch(['tikuv', 'elektr', 'mebel']).d).p12).toHaveLength(0);
  });
  it('oraliqdagi kvartal SMZ dan keng — uzoqdagi 50 m zona tegmaydi', () => {
    const c = prodChecks(uch(['meva', undefined, 'mebel'], ['sanoat', 'ofis', 'sanoat']).d);
    expect(c.zones).toHaveLength(2); expect(c.p12).toHaveLength(0);
  });
  it('cheklov obyekti SMZ ichida ham taqiq (szzVerdict)', () => {
    expect(szzVerdict('sanoat', 'meva')).toBe('deny'); expect(szzVerdict('sanoat', 'mebel')).toBe('allow'); expect(szzVerdict('sanoat')).toBe('allow');
  });
});

describe('sanoat turi — generator', () => {
  const T = (id: string) => sanoatType(id)!;
  it('BCR va FAR maqsadga teng, korpuslar kvartal ichida', () => {
    for (const A of [sq(0, 0, 130, 100), [[0, 0], [120, 10], [140, 90], [60, 130], [-10, 80]] as XY[]]) for (const id of ['tikuv', 'elektr', 'mebel', 'meva']) {
      const s = area(A), r = sanoatLayout(A, s, T(id))!;
      if (r.fit < 1) continue;
      expect(r.footprint / s).toBeCloseTo(T(id).bcr, 3); expect(r.gfa / s).toBeCloseTo(T(id).far, 3);
      for (const q of r.sections) for (const p of q.ring) { const c: XY = [q.ring.reduce((z, x) => z + x[0], 0) / 4, q.ring.reduce((z, x) => z + x[1], 0) / 4]; expect(inRing([p[0] + (c[0] - p[0]) * 1e-3, p[1] + (c[1] - p[1]) * 1e-3], A)).toBe(true); }
    }
    expect(sanoatLayout(sq(0, 0, 130, 100), 13000, T('tikuv'))!.fit).toBe(1);
  });
  it('sigʻmasa — izoh; juda kichik — null', () => {
    const r = sanoatLayout(sq(0, 0, 60, 40), 6000, T('tikuv'))!; expect(r.fit).toBeLessThan(0.97); expect(r.notes.join(' ')).toMatch(/sigʻdi/);
    expect(sanoatLayout(sq(0, 0, 15, 15), 225, T('tikuv'))).toBeNull();
    expect(HALL_GAP).toBe(18);
  });
  it('generate(): turi bilan BCR/FAR; turi yoʻq — avvalgi bitta blok', () => {
    const g = { ...DEFAULT_GEN, typology: 'ombor' as const, minF: 1, maxF: 1, nonRes: 0, setback: 6 }, B = sq(0, 0, 130, 100);
    const r = generate(B, g, 3, { use: 'sanoat', sanoat: 'tikuv' });
    expect(r.sections.reduce((s, q) => s + area(q.ring), 0) / 13000).toBeCloseTo(0.5, 2);
    expect(r.sections.reduce((s, q) => s + area(q.ring) * q.floors, 0) / 13000).toBeCloseTo(0.65, 2);
    const o = generate(B, g, 3, { use: 'sanoat' }); expect(o.sections).toHaveLength(1); expect(o.sections[0].floors).toBe(1);
  });
});

describe('sanoat turi — ish oʻrinlari', () => {
  it('Fayzobod konsepsiyasi: 5 faoliyat, jami 573', () => {
    const v: [string, number, number][] = [['tikuv', 7338, 249], ['elektr', 4639, 113], ['mebel', 3480, 59], ['qadoq', 3186, 42], ['meva', 5828, 110]];
    for (const [id, gfa, n] of v) expect(Math.round(sanoatJobs(sanoatType(id)!, gfa))).toBe(n);
  });
  it('derive(): bino zonasining turi boʻyicha; turi yoʻq — avvalgi 40 m²', () => {
    const run = (sub?: string) => { const { d, G } = uch([undefined, sub, undefined]); return derive(apply(d, { type: 'addBuilding', footprint: sq(-20, -20, 20, 20).map(G), floors: 1, nonRes: 1, use: 'sanoat' } as any)); };
    const a = run(), b = run('tikuv'), gfa = a.gfaByUse.sanoat;
    expect(gfa).toBeGreaterThan(1500); expect(a.jobs).toBeCloseTo(gfa / 40, 1); expect(b.jobs).toBeCloseTo(gfa * 0.85 / 25, 1);
  });
});
