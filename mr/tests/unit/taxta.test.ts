/**
 * Bosh reja taxtasi (prototip, render/taxta.ts): etalon loyihadan SVG chiqadi, binolar va raqamlar hujjatdan.
 * TAXTA_OUT=<papka> berilsa — SVG fayllar shu papkaga yoziladi (koʻrib chiqish uchun).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { taxtaSvg, uzNum } from '../../src/render/taxta';

const DIR = new URL('../fixtures/etalon/', import.meta.url);
const load = (n: string) => importJSON(fs.readFileSync(new URL(`${n}.archemistry.json`, DIR), 'utf8'), () => 'etalon');
const OUT = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env.TAXTA_OUT;

describe('bosh reja taxtasi (prototip)', () => {
  it('oʻzbekcha son', () => { expect(uzNum(118846)).toBe('118 846'); expect(uzNum(8, 2)).toBe('8,00'); expect(uzNum(6.39, 1)).toBe('6,4'); });
  for (const name of ['etalon-yt', 'etalon-mu', 'etalon-olmaota']) it(`${name}: taxta hujjatdan chiziladi`, () => {
    const doc = load(name), D = derive(doc), date = new Date('2026-12-11T00:00:00Z');
    const r = taxtaSvg(doc, null, { date, sub: `${uzNum(D.siteHa, 2)} ga · ${D.blocks} ta daha` });
    expect(r.svg.startsWith('<svg')).toBe(true);
    expect(r.svg).not.toMatch(/NaN|undefined/);
    // har bino: kontur (ink) bitta path; raqamlar derive bilan bir xil
    expect((r.svg.match(/stroke="#2e2924" stroke-width="\.8" stroke-linejoin/g) ?? []).length).toBe(doc.buildings.length);
    expect(r.rows.find(x => x[0] === 'Umumiy maydon')![1]).toBe(`${uzNum(D.gfa)} m²`);
    expect(r.rows.find(x => x[0] === 'Aholi')![1]).toBe(`${uzNum(D.population)} kishi`);
    expect(r.sun!.alt).toBeGreaterThan(20);
    const plan = taxtaSvg(doc, null, { date, layer: 'plan' }), text = taxtaSvg(doc, null, { date, layer: 'text' });
    expect(plan.svg).not.toMatch(/<text/);
    expect(taxtaSvg(doc, null, { date, full: true }).svg).not.toMatch(/<text/);
    expect(text.svg).toMatch(/<text/); expect(text.svg).not.toMatch(/txSite/);
    expect(text.legend).toEqual(r.legend);   // yozuv qatlami «hammasi» bilan bir xil shartli belgilarni beradi (AI rasm ustiga qaytariladi)
    if (OUT) {
      fs.writeFileSync(`${OUT}/${name}.svg`, r.svg); fs.writeFileSync(`${OUT}/${name}-plan.svg`, plan.svg); fs.writeFileSync(`${OUT}/${name}-text.svg`, text.svg);
      for (const p of ['qum', 'kulrang', 'albom'] as const) fs.writeFileSync(`${OUT}/${name}-${p}.svg`, taxtaSvg(doc, null, { date, palette: p }).svg);
      fs.writeFileSync(`${OUT}/${name}-badiiy.svg`, taxtaSvg(doc, null, { date, sun: 'badiiy' }).svg);
      fs.writeFileSync(`${OUT}/${name}-kech.svg`, taxtaSvg(doc, null, { date, sun: { month: 9, day: 22, hour: 17 } }).svg);
      fs.writeFileSync(`${OUT}/${name}-albom-raqam.svg`, taxtaSvg(doc, null, { date, marks: 'raqam', palette: 'albom' }).svg);
      fs.writeFileSync(`${OUT}/${name}-raqam.svg`, taxtaSvg(doc, null, { date, marks: 'raqam' }).svg);
      fs.writeFileSync(`${OUT}/${name}-full.svg`, taxtaSvg(doc, null, { date, full: true }).svg);
      fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ rows: r.rows, legend: r.legend, sun: r.sun, k: r.k }, null, 1));
    }
  }, 120_000);

  // 16.12: bino raqamlari va «Binolar roʻyxati» — har bino bitta raqam, roʻyxat maydoni yigʻindisi umumiy maydonga yaqin
  it('binolar roʻyxati (raqam rejimi)', () => {
    for (const name of ['etalon-yt', 'etalon-mu']) {
      const doc = load(name), r = taxtaSvg(doc, null, { marks: 'raqam' }), q = taxtaSvg(doc, null, {});
      expect(q.expl).toEqual([]);
      expect(r.expl.length).toBeGreaterThan(0); expect(r.expl.length).toBeLessThanOrEqual(Math.max(9, new Set(doc.buildings.map(b => b.use)).size));
      expect(r.svg).toContain('BINOLAR ROʻYXATI'); expect(r.svg).not.toMatch(/NaN|undefined/);
      const last = r.expl[r.expl.length - 1][0].split('–').pop();
      expect(Number(last)).toBe(doc.buildings.length);   // raqamlar 1 … N, uzilishsiz
      const sum = r.expl.reduce((t, e) => t + Number(e[2].replace(/[^0-9]/g, '')), 0), D = derive(doc);
      expect(Math.abs(sum - D.gfa) / D.gfa).toBeLessThan(0.05);   // antresol va yaxlitlash farqi
    }
  }, 120_000);

  // 11.12 (2-tur): cheklovlar va atrof. Yozuvsiz qatlam — ogʻir hisobsiz (derive chaqirilmaydi)
  it('etalon-yt: cheklovlar — shtrix, kanal, ELU oʻqi; oʻchirilsa — yoʻq', () => {
    const doc = load('etalon-yt'), a = taxtaSvg(doc, null, { layer: 'plan' }), b = taxtaSvg(doc, null, { layer: 'plan', limits: false });
    for (const l of ['Qurib boʻlmaydigan joy', 'Kanal, ariq', 'ELU oʻqi']) { expect(a.legend).toContain(l); expect(b.legend).not.toContain(l); }
    expect(a.svg).toMatch(/stroke-dasharray="11 4 2 4"/); expect(b.svg).not.toMatch(/stroke-dasharray="11 4 2 4"/);   // ELU oʻqi
    expect(a.svg.length).toBeGreaterThan(b.svg.length + 2000);   // shtrix chiziqlari
    expect(taxtaSvg(load('etalon-mu'), null, { layer: 'plan' }).legend).not.toContain('Qurib boʻlmaydigan joy');   // cheklovsiz loyiha
  });
  it('atrof: masshtab kichrayadi, qoʻshni bino chiziladi va shartli belgilarga kiradi, uchastka ichidagisi — yoʻq', () => {
    const doc = load('etalon-mu'), sq = (x: number, y: number, d = 10): [number, number][] => [[x, y], [x + d, y], [x + d, y + d], [x, y + d]];
    const ctx = { buildings: [{ id: 1, rings: [sq(260, 0)], h: 12 }, { id: 2, rings: [sq(0, 0)], h: 9 }], roads: [{ id: 3, pts: [[-400, 230], [400, 230]] as [number, number][], w: 12, cls: 'primary' }, { id: 4, pts: [[300, -300], [300, 300]] as [number, number][], w: 3, cls: 'footway' }],
      rails: [], water: [], waterways: [{ pts: [[-400, -260], [400, -250]] as [number, number][], w: 6 }], green: [{ rings: [sq(-330, 100, 60)], kind: 'park' }], trees: [[280, 40] as [number, number]], genplan: null, kadastr: null, terrain: null, stops: [] };
    const zich = taxtaSvg(doc, ctx, { layer: 'plan' }), keng = taxtaSvg(doc, ctx, { layer: 'plan', around: 200 }), CB = /fill="#[0-9a-f]{6}" stroke="#fbf8f1" stroke-opacity="\.75"/g;
    expect(keng.k).toBeLessThan(zich.k * 0.6);
    expect((keng.svg.match(CB) ?? []).length).toBe(1);   // faqat tashqaridagi bino; uchastka ichidagi (0, 0) — loyiha oʻrnini bosadi
    expect(keng.legend).toContain('Atrofdagi mavjud binolar');
    expect(zich.legend).not.toContain('Atrofdagi mavjud binolar');   // zich kadrda qoʻshni bino koʻrinmaydi — belgi ham yoʻq
    expect(keng.svg).not.toMatch(/NaN|undefined/);
    expect(taxtaSvg(doc, null, { layer: 'plan', around: 200 }).legend).not.toContain('Atrofdagi mavjud binolar');
  });
});
