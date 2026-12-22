/** 19.12.2026 (egasi: «baʼzi havolalar qolishi kerak emas… tor kvartiralarni ham tekshirsin»): UA loyihasida Oʻzbekiston hujjati koʻrinmaydi, qiymatlar DBN / ДСП dan */
(globalThis as any).document = { documentElement: {}, title: '' }; (globalThis as any).localStorage = { getItem: () => null, setItem() {} };
import { describe, it, expect, vi, afterAll } from 'vitest';
import { UA_TEXT, hasUzCite, scrub } from '../../src/i18n/uacite';
import { tr, setLang, setCite, LANGS } from '../../src/i18n/index';
import data from '../../src/i18n/strings.json';
import { svcDef } from '../../src/core/services';
import { stopRadius } from '../../src/core/transit';
import { t30Need } from '../../src/core/mlpark';
import { uaSchoolPer } from '../../src/core/mtmrule';
import { withPN } from '../../src/core/plannorm';
import { layoutSection } from '../../src/core/apartments';
import { aptInterior, normViol } from '../../src/core/aptplan';

vi.setConfig({ testTimeout: 240000 });
const S = (data as any).strings as Record<string, string[]>;
const UZDOC = /(?<!\p{L})(?:ShNQ|SHNQ|QMQ|SanQvaN|VMQ|ШНК|ШНҚ|КМК|ҚМҚ|СанКваН|СанҚваН|ПКМ)(?!\p{L})/u;
afterAll(async () => { setCite('UZ'); await setLang('uz'); });

describe('UA: Oʻzbekiston hujjati havolalari', () => {
  it('10 tilda ham lugʻatdagi har havola almashadi yoki olib tashlanadi; UZ da joyida', async () => {
    const ks = Object.keys(S).filter(hasUzCite); expect(ks.length).toBeGreaterThan(300);
    for (const { id } of LANGS) {
      await setLang(id); setCite('UA');
      expect(ks.filter(k => UZDOC.test(tr(k))).map(k => `${id}: ${tr(k).slice(0, 120)}`)).toEqual([]);
      setCite('UZ'); expect(tr('QMQ 2.01.03-19')).not.toMatch(/ДБН/);
    }
  });
  it('UA matnlari: oʻzida Oʻzbekiston havolasi yoʻq, oʻrinbosarlar ${…} asl satrda bor', () => {
    for (const [k, v] of Object.entries(UA_TEXT)) {
      expect(v).not.toMatch(UZDOC);
      const ph = (s: string) => (s.match(/\$\{[^}]*\}/g) ?? []);
      for (const p of ph(v)) expect(ph(k), k).toContain(p);
    }
  });
  it('UA oʻrinbosarida oʻzbekcha soʻz boʻlsa, u lugʻatda bor — boshqa tilda oʻzbekcha qolib ketmaydi', () => {
    const soz = (v: string) => /[A-Za-zʻʼ]{3,}/.test(v.replace(/\$\{[^}]*\}/g, ''));   // havolaning oʻzi («ДБН …, табл. 6.4») tarjima qilinmaydi
    expect([...new Set(Object.values(UA_TEXT))].filter(v => soz(v) && !(v in S))).toEqual([]);
  });
  it('Master reja izohlari: quyosh, rekonstruksiya, shamol, koʻcha — DBN bandi bilan (10 tilda), UZ da asl matn', async () => {
    const K = (s: string) => Object.keys(UA_TEXT).find(k => k.startsWith(s))!;
    const want: [string, RegExp][] = [
      ['7-izoh: masofalar yarmiga', /п\. 6\.1\.26.*15 \/ 20.*2[.,]5.*ДСП 173-96, п\. 4\.6/s],
      ['Minoralar orasi oʻzgarmaydi', /25.*п\. 6\.1\.26.*20.*2[.,]5.*ДСП 173-96, п\. 4\.6/s],
      ['79-band, 2-jadval, 7-izoh: rekonstruksiya', /п\. 14\.9\.2.*0[.,]5/s],
      ['ShNQ 2.07.01-23, 49¹-band', /п\. 6\.1\.25/],
      ['Mavjud koʻchani tahrirlash: sahnada', /ДБН В\.2\.3-5:2018, табл\. 5\.1.*п\. 10\.7\.6/s],
      ['Daraja va konstruktiv yongʻin', /табл\. 15\.2/],
    ];
    const uz: Record<string, string> = {}; setCite('UZ'); await setLang('uz'); for (const [s] of want) uz[s] = tr(K(s));
    for (const { id } of LANGS) { await setLang(id); setCite('UA'); for (const [s, re] of want) expect(tr(K(s)), `${id}: ${s}`).toMatch(re); setCite('UZ'); }
    await setLang('uz'); for (const [s] of want) { expect(tr(K(s))).toBe(uz[s]); expect(uz[s]).not.toMatch(/ДБН/); }
  });
  it('seysmik havola — ДБН В.1.1-12:2025; nomaʼlum band — «andoza», DBN raqami toʻqib chiqarilmaydi', () => {
    expect(UA_TEXT['QMQ 2.01.03-19']).toBe('ДБН В.1.1-12:2025');
    expect(scrub('hedge · ShNQ table 35', 'provisional')).toBe('hedge · provisional');
    expect(scrub('Masofa 12 m (ShNQ 2.07.01-23, 146-band)', 'andoza')).toBe('Masofa 12 m (andoza)');
    expect(scrub('ДБН Б.2.2-12:2019, п. 6.1.17', 'andoza')).toBe('ДБН Б.2.2-12:2019, п. 6.1.17');
    expect(scrub('12 m (ДБН Б.2.2-12:2019, п. 6.1.17, 6.1.26; ShNQ 2.07.01-23, 146-band)', 'andoza')).toBe('12 m (ДБН Б.2.2-12:2019, п. 6.1.17, 6.1.26)');
  });
});

describe('UA: qiymatlar DBN dan, UZ oʻzgarmagan', () => {
  it('xizmat va bekat radiuslari', () => {
    expect((['mtm', 'maktab', 'dorixona', 'savdo', 'sport', 'bekat', 'metro'] as const).map(k => [svcDef(k, true).r, svcDef(k).r])).toEqual([[300, 300], [800, 300], [500, 500], [500, 500], [500, 500], [500, 400], [700, 800]]);
    expect([stopRadius('odatiy', 'yirik', false, 0, 'kop').r, stopRadius('odatiy', 'yirik', false, 0, 'past').r, stopRadius('odatiy', 'yirik', true, 0, 'kop').r]).toEqual([500, 600, 250]);
  });
  it('avtoturargoh masofasi 10.6-jadval; maktab uchastkasi Е.4', () => {
    expect([0, 1, 2, 3, 4].map(c => t30Need('turar', true, c, true))).toEqual([10, 15, 25, 35, 50]);
    expect([400, 500, 600, 900].map(uaSchoolPer)).toEqual([40, 35, 30, 24]);
  });
});

describe('UA: tor kvartiralar (ДБН В.2.2-15:2019, 5.19–5.22)', () => {
  type P = [number, number];
  const R = (w: number, d: number): P[] => [[0, 0], [w, 0], [w, d], [0, d]], L = (a: number, b: number, d: number): P[] => [[0, 0], [a, 0], [a, d], [d, d], [d, b], [0, b]];
  it.each([['30×15', R(30, 15)], ['48×14', R(48, 14)], ['72×17', R(72, 17)], ['L 45', L(45, 40, 16)], ['L 60', L(60, 36, 15)], ['minora', R(23, 23)]] as [string, P[]][])('%s: sanuzel, dahliz va yoʻlak DBN oʻlchamida', (_n, r) => {
    for (const fl of [5, 9, 16]) withPN('UA', () => {
      const l = layoutSection(r, () => false, [30, 35, 25, 10], undefined, 'M', null, [], { system: 'wall', seismic: 6 } as never, { mix: [30, 35, 25, 10], floors: fl, topZ: (fl - 1) * 3.3, floorH: 3.3, lifts: 'ikki' } as never);
      const bad: string[] = [];
      for (const a of l.plan!.apts) { const I = aptInterior(a, l.mods); if (!I) { bad.push('reja yoʻq'); continue; } bad.push(...normViol(I, a, l.mods).filter(([w, t]) => w > 0 && /5\.(19|2[0-2])/.test(t)).map(x => x[1])); }
      expect(bad).toEqual([]);
    });
  });
});
