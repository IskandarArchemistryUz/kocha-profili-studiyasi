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
      for (const p of ['qum', 'kulrang'] as const) fs.writeFileSync(`${OUT}/${name}-${p}.svg`, taxtaSvg(doc, null, { date, palette: p }).svg);
      fs.writeFileSync(`${OUT}/${name}-badiiy.svg`, taxtaSvg(doc, null, { date, sun: 'badiiy' }).svg);
      fs.writeFileSync(`${OUT}/${name}-kech.svg`, taxtaSvg(doc, null, { date, sun: { month: 9, day: 22, hour: 17 } }).svg);
      fs.writeFileSync(`${OUT}/${name}-full.svg`, taxtaSvg(doc, null, { date, full: true }).svg);
      fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ rows: r.rows, legend: r.legend, sun: r.sun, k: r.k }, null, 1));
    }
  }, 120_000);
});
