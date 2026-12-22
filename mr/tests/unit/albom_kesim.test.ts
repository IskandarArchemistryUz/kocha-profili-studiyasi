import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { blankProject, type Project } from '../../src/core/doc';
import { frame } from '../../src/core/geo';
import { importJSON } from '../../src/storage/db';
import type { SheetCtx } from '../../src/core/sheet';
import { kesimHisob, kesimPage, kesimPlan, qatorlar, type KesimHisob } from '../../src/chizmadon/albom/kesim';
import { PH, PW, pxmm } from '../../src/chizmadon/albom/uslub';
import { primeLandscape } from '../../src/core/landscape';
import { kattaDoc } from './kattadoc';

/**
 * 22.12 (egasi: «kichik masshtabda bu katta masshtabdagi obyektlarda deyarli bir nimani ilgʻash qiyin boʻlib qolyapti»). «Kesim va fasad»:
 * oldin 1,2 km chiziq bitta ingichka tasmada 1:4 000 da edi. Endi eng yirik standart masshtab, sigʻmasa 2–3 qator, oʻlchamlar zanjiri uzilmaydi.
 */
const tr = (s: string) => s, GOST = [100, 200, 400, 500, 800, 1000, 2000, 5000, 10000];
type Look = 1 | -1;
/** kichik: uchta bino va koʻcha, chiziq y = 0 dan 300 m */
function kichik(look: Look): Project {
  const d = blankProject(), fr = frame(d.origin), g = (x: number, y: number) => fr.toGeo([x, y]), box = (x0: number, y0: number, x1: number, y1: number) => [g(x0, y0), g(x1, y0), g(x1, y1), g(x0, y1)];
  return { ...d, site: { rings: [box(0, -50, 200, 100)] },
    buildings: [{ id: 'kes', footprint: box(20, -10, 60, 10), floors: 9, nonRes: 1, use: 'turar' }, { id: 'ort', footprint: box(120, 30, 160, 45), floors: 16, nonRes: 0, use: 'turar' }, { id: 'old', footprint: box(90, -40, 130, -20), floors: 5, nonRes: 0, use: 'turar' }] as Project['buildings'],
    streets: [{ id: 'k', axis: [g(80, -80), g(80, 120)], profile: 'turar-20' }] as Project['streets'],
    sections: [{ id: 's1', a: g(-50, 0), b: g(250, 0), label: '1', look, depth: 200 }] as Project['sections'] };
}
/** katta: ≈ 800 m li mavzeni butun eni boʻylab kesib oʻtadigan chiziq */
function katta(look: Look): Project {
  const d = kattaDoc(importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8'), () => 'e')), fr = frame(d.origin);
  const B = d.buildings.map(b => b.footprint.map(p => fr.toLocal(p))), S = d.site!.rings[0].map(p => fr.toLocal(p)), xs = S.map(p => p[0]), y = B[0].reduce((t, p) => t + p[1], 0) / B[0].length;
  const q = { ...d, sections: [{ id: 's1', a: fr.toGeo([Math.min(...xs) - 30, y]), b: fr.toGeo([Math.max(...xs) + 30, y]), label: '1', look, depth: 150 }] as Project['sections'] };
  primeLandscape(q, []);   // hovli daraxtlari hisobi 369 binoda bir daqiqadan koʻp — bu sinovga kerak emas
  return q;
}
const ctx: SheetCtx | null = null;
/** qator guruhi: oʻlchamlar chizigʻi (boshi, oxiri) va undagi sonlar */
const qator = (svg: string) => [...svg.matchAll(/<g data-sec-row="(\d)">([\s\S]*?)(?=<g data-sec-row=|$)/g)].map(([, , s]) => {
  const m = /<path d="M([\d.-]+) ([\d.]+)H([\d.]+)M[\d.-]+ [\d.]+v8/.exec(s)!, y = Number(m[2]);
  const son = [...s.matchAll(/<text font-family="[^"]*" x="([\d.-]+)" y="([\d.]+)" font-size="([\d.]+)"[^>]*>([^<]*)</g)].filter(t => Math.abs(Number(t[2]) - (y - 4)) < 0.2).map(t => ({ x: Number(t[1]), w: t[4].length * 5.4, v: t[4] }));
  return { x0: Number(m[1]), x1: Number(m[3]), son };
});

describe('Kesim va fasad sahifasi (22.12)', () => {
  for (const [nom, D] of [['kichik uchastka', kichik], ['katta mavze', katta]] as const) for (const look of [1, -1] as Look[]) {
    const doc = D(look), q = kesimHisob(doc, ctx, 's1')!, P = kesimPage(doc, ctx, 's1', tr)!;
    it(`${nom}, qarash ${look}: oʻlchamlar zanjiri uzilmaydi va kesim uzunligiga teng`, () => {
      expect(q.seg.length).toBeGreaterThan(2); expect(q.seg[0].a).toBeCloseTo(q.a, 6); expect(q.seg.at(-1)!.b).toBeCloseTo(q.b, 6);
      for (let i = 1; i < q.seg.length; i++) expect(q.seg[i].a, `${i}-boʻlak`).toBeCloseTo(q.seg[i - 1].b, 6);
      expect(q.seg.reduce((t, s) => t + s.b - s.a, 0)).toBeCloseTo(q.L, 6);
      expect(q.seg.some(s => s.tur === 'bino')).toBe(true);
    });
    it(`${nom}, qarash ${look}: standart masshtab, koʻpi bilan 3 qator, har qator eni masshtabga aynan mos`, () => {
      expect(P.svg).not.toMatch(/NaN|undefined|Infinity/); expect(GOST).toContain(P.N); expect(P.n).toBeLessThanOrEqual(3); expect(P.svg).toContain('data-sec-cut');
      const R = qator(P.svg), s = 1000 * pxmm() / P.N; expect(R.length).toBe(P.n);
      expect(R.reduce((t, r) => t + r.x1 - r.x0, 0) / s, 'qatorlar yigʻindisi, m').toBeCloseTo(q.L, 0);
      for (const r of R) {
        expect(r.x1, 'sahifadan chiqmaydi').toBeLessThanOrEqual(PW + 1);
        for (let i = 1; i < r.son.length; i++) expect(r.son[i].x - r.son[i].w / 2, `${r.son[i - 1].v} va ${r.son[i].v} ustma-ust emas`).toBeGreaterThan(r.son[i - 1].x + r.son[i - 1].w / 2 - 0.5);
      }
      const ys = [...P.svg.matchAll(/<text[^>]* y="([\d.-]+)"/g)].map(m => Number(m[1])); expect(Math.max(...ys)).toBeLessThanOrEqual(PH + 6);
    });
    it(`${nom}, qarash ${look}: qator binoning yoki koʻchaning oʻrtasida uzilmaydi`, () => {
      if (P.n < 2) { expect(nom).toBe('kichik uchastka'); return; }
      const s = 1000 * pxmm() / P.N, R = qator(P.svg); let x = q.a; const uz: number[] = []; for (const r of R.slice(0, -1)) { x += (r.x1 - r.x0) / s; uz.push(x); }
      for (const u of uz) expect(q.seg.filter(z => (z.tur === 'bino') && u > z.a + 0.6 && u < z.b - 0.6).map(z => `${z.tur} ${z.a.toFixed(1)}–${z.b.toFixed(1)}`), `uzilish ${u.toFixed(1)} m`).toEqual([]);
    });
  }
  it('katta mavze endi 1:2 000 yoki yirikroq, bir necha qatorda (oldin 1:4 000, bitta tasma)', () => {
    const P = kesimPage(katta(1), ctx, 's1', tr)!; expect(P.N).toBeLessThanOrEqual(2000); expect(P.n).toBeGreaterThan(1);
  });
  it('qarash tomoni teskari boʻlsa chizma ham teskari oʻqiladi (chapdagi oʻngga oʻtadi), yozuvlar koʻzgudagidek emas', () => {
    const o = (q: KesimHisob, id: string) => q.items.find(i => i.id === id)!, A = kesimHisob(kichik(1), ctx, 's1')!, B = kesimHisob(kichik(-1), ctx, 's1')!;
    expect(o(A, 'kes').s0).toBeCloseTo(70, 3); expect(o(B, 'kes').s1).toBeCloseTo(300 - 70, 3);
    // har qarashda faqat oldidagi binolar: shimolga — «ort», janubga — «old»
    expect([!!A.items.find(i => i.id === 'ort'), !!A.items.find(i => i.id === 'old')]).toEqual([true, false]);
    expect([!!B.items.find(i => i.id === 'ort'), !!B.items.find(i => i.id === 'old')]).toEqual([false, true]);
    expect(kesimPage(kichik(-1), ctx, 's1', tr)!.svg).not.toMatch(/scale\(-1/);
  });
  it('qatorlar(): uzilish boʻlaklar chegarasida, har qator belgilangan endan oshmaydi', () => {
    const seg = [{ a: 0, b: 90, tur: 'bino' }, { a: 90, b: 118, tur: 'hovli' }, { a: 118, b: 200, tur: 'bino' }];
    const Q = qatorlar(0, 200, 120, 2, seg); expect(Q).toEqual([[0, Q[0][1]], [Q[0][1], 200]]); expect([90, 118]).toContain(Q[0][1]);
  });
  it('kesim yoʻq — sahifa yoʻq; kichik katakda butunicha kichrayadi, masshtab yozuvi oʻsha katakka mos', () => {
    expect(kesimPage(kichik(1), ctx, 'yoq', tr)).toBeNull(); expect(kesimPlan(kichik(1), ctx, 'yoq', tr)).toBeNull();
    const m = kesimPlan(kichik(1), ctx, 's1', tr, { w: 180, h: 90 })!; expect(m.svg).toContain('data-sec-cut'); expect(m.svg).not.toMatch(/NaN|undefined/);
    const N = Number(/>1 : ([\d\s,]+)</.exec(m.svg)![1].replace(/\D/g, '')), r = qator(m.svg), q = kesimHisob(kichik(1), ctx, 's1')!, k = Math.min(180 / m.vb[2], 90 / m.vb[3]);   // varaqdagi mm / birlik
    expect(r.reduce((t, x) => t + x.x1 - x.x0, 0) * k / 1000 * N, 'chizgʻich bilan oʻlchangan uzunlik, m').toBeCloseTo(q.L, -1);
  });
});
