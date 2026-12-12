/** 11.12 (albom tekshiruvi 1–4, 11): varaq ramkasi — pastki qator, uzun nom, tarjimadan himoya, legenda oʻrami. */
import { describe, it, expect } from 'vitest';
import { blankProject } from '../../src/core/doc';
import { apply } from '../../src/core/commands';
import { sheetSvg, SHEET_DEFAULT, fitLines } from '../../src/core/sheet';
import * as I from '../../src/i18n';

const proj = (name: string) => {
  let doc = blankProject(name); const o = doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (x: number, y: number): [number, number] => [o[0] + x / mx, o[1] + y / 111132];
  doc = apply(doc, { type: 'setSite', rings: [[g(-100, -80), g(100, -80), g(100, 80), g(-100, 80)]] });
  doc = apply(doc, { type: 'addBuilding', footprint: [g(0, 0), g(60, 0), g(60, 16), g(0, 16)], floors: 9 });
  return { doc, g };
};
const EMPTY = { buildings: [], roads: [], rails: [], water: [], waterways: [], green: [], trees: [] };

describe('albom ramkasi (11.12)', () => {
  it('fitLines: sigʻsa — bir qator; uzun — oʻraladi va kichrayadi; juda uzun — «…»', () => {
    expect(fitLines('Rohat', 60, 4.3, 3, 3.6).lines).toEqual(['Rohat']);
    const f = fitLines('Rohat — maks. UMN (260×180 toʻr, faqat hajm) va yana uzun nom', 60, 4.3, 3, 3.6, 0.6);
    expect(f.lines.length).toBeGreaterThan(1); expect(f.lines.length).toBeLessThanOrEqual(3);
    for (const l of f.lines) expect(l.length * f.fs * 0.6).toBeLessThanOrEqual(60 + 1e-6);
    const g = fitLines('a'.repeat(400), 20, 2.5, 2, 2);
    expect(g.lines.length).toBe(2); expect(g.lines[1].endsWith('…')).toBe(true);
  });

  it('pastki qator: manba, meʼyorlar va qavat balandligi yoʻq; atrof bor varaqda — «© OpenStreetMap»', () => {
    const { doc, g } = proj('Rohat');
    const no = sheetSvg(doc, null, { ...SHEET_DEFAULT, kind: 'bosh' }).svg;
    expect(no).toMatch(/id="Muallif"[^>]*>[^<]*<text[^>]*>Archemistry Lab<\/text>/);
    expect(no).not.toMatch(/Asos|ShNQ 2\.07\.01-23 ·|qavat \d/);
    const ctx = { ...EMPTY, roads: [{ pts: [g(-300, 0), g(300, 0)], cls: 'residential' }] } as never;
    expect(sheetSvg(doc, ctx, { ...SHEET_DEFAULT, kind: 'bosh' }).svg).toContain('>Archemistry Lab · © OpenStreetMap</text>');
  });

  it('uzun nom: sarlavha va shtampda bir necha qatorga oʻraladi, tarjimadan himoyalangan', () => {
    const { doc } = proj('Rohat — maks. UMN (260×180 toʻr, faqat hajm), 2-variant');
    const svg = sheetSvg(doc, null, { ...SHEET_DEFAULT, kind: 'bosh' }).svg;
    const title = svg.match(/<g id="Sarlavha"[\s\S]*?<\/g>/)![0];
    expect((title.match(/<tspan/g) ?? []).length).toBeGreaterThan(1); expect(title).toContain('data-notr="1"');
    const stamp = svg.match(/<g id="Shtamp"[\s\S]*?<\/g>/)![0];
    expect(stamp).toContain('data-notr="1"'); expect(stamp).toContain('UMN');
  });

  it('trSvg: data-notr ichidagi loyiha nomi tarjima qilinmaydi, boshqa yozuvlar — tarjima qilinadi', async () => {
    const d0 = (globalThis as any).document; (globalThis as any).document ??= { documentElement: {} };
    await I.setLang('ru');
    try {
      const out = I.trSvg('<g><text data-notr="1"><tspan data-notr="1">Rohat — maks. UMN (260×180)</tspan></text><text>Shartli belgilar</text></g>');
      expect(out).toContain('Rohat — maks. UMN (260×180)'); expect(out).not.toContain('КПЗ');
      expect(out).not.toContain('>Shartli belgilar<');
    } finally { await I.setLang('uz'); (globalThis as any).document = d0; }
  });

  it('uzun legenda yorligʻi — ikki qatorga, keyingi yorliq pastga suriladi', () => {
    const { doc } = proj('Rohat');
    const long = 'Jamoat transporti bekati — obyekt topilmadi: atrofni yuklang yoki qoʻlda belgilang';
    const inner = { body: () => '', label: 'M —', name: 'Sinov', legend: [{ type: 'fill', fill: '#fff', stroke: '#000', label: long }, { type: 'fill', fill: '#fff', stroke: '#000', label: 'Qisqa' }] } as never;
    const svg = sheetSvg(doc, null, { ...SHEET_DEFAULT, kind: 'bosh' }, new Date(), false, s => s, inner).svg;
    const lg = svg.match(/<g id="Shartli_belgilar"[\s\S]*?<\/g>/)![0];
    const t = [...lg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)"[^>]*>((?:<tspan[^>]*>[^<]*<\/tspan>)+)<\/text>/g)];
    expect(t.length).toBe(2);
    const lines = (t[0][4].match(/<tspan/g) ?? []).length; expect(lines).toBe(2);
    expect(+t[1][2] - +t[0][2]).toBeGreaterThan(4.6);   // ikkinchi yorliq birinchisining ikkinchi qatoridan pastda
  });
});
