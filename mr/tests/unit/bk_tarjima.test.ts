/**
 * Master reja ↔ Binokor almashinuvining yozuvlari hamma tilda (24.12.2026). Lugʻatda yoʻq matn inglizcha sahifada yarmi tarjima boʻlib chiqardi («Building Designer ochish»),
 * shuning uchun kodda Binokor haqidagi har matn lugʻatdan izlanadi, qaytgandagi gap esa har tilda oʻqib koʻriladi.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';

const oqi = (f: string): string => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
const S = JSON.parse(oqi('i18n/strings.json')).strings as Record<string, [string, string, string]>;
/** Kodda tr('…'), tf('…') ichida yoki sabab boʻlib qaytadigan matnlar */
const matnlar = (f: string): string[] => [...oqi(f).matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map(m => m[1]).filter(s => /Binokor/.test(s) && / /.test(s) && !/[/<>]/.test(s));

describe('Binokor almashinuvi: yozuvlar lugʻatda bor', () => {
  for (const f of ['core/binokor.ts', 'ui/binokorga.ts', 'ui/editor.ts', 'ui/album.ts', 'agent/buyruq/quti.ts']) it(f, () => { expect(matnlar(f).filter(k => !S[k]?.[1] || !S[k]?.[2])).toEqual([]); });
  it('tekshiruv boʻsh roʻyxatni sinamayapti', () => { expect(matnlar('core/binokor.ts').length).toBeGreaterThan(4); expect(matnlar('ui/editor.ts').length).toBeGreaterThan(6); });
});

describe('Binokordan qaytgandagi gap', () => {
  let I: typeof import('../../src/i18n'), B: typeof import('../../src/ui/binokorga');
  beforeAll(async () => { (globalThis as any).document = { documentElement: {} }; I = await import('../../src/i18n'); B = await import('../../src/ui/binokorga'); });
  afterAll(async () => { await I.setLang('uz'); });
  const e = { L: 42700, B: 15000, n: 7, um: 4480, xon: 54, t: 1 }, bosh = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');
  const gaplar = () => [B.qaytdiMatni(e, { L: 42700, B: 15000, n: 9, um: 5760, xon: 72 }, false), B.qaytdiMatni(e, { L: 42700, B: 15000, n: 7, um: 4480, xon: 54 }, false), B.qaytdiMatni(e, { L: 48000, B: 15000, n: 7, um: 5036, xon: 60 }, true), B.qaytdiMatni(null, { L: 48000, B: 15000, n: 2, um: 1400, xon: 0 }, false)].map(bosh);
  it('oʻzbekcha', async () => { await I.setLang('uz'); expect(gaplar()).toEqual(['Qavat 7 → 9, maydon 4 480 → 5 760 m², xonadon 54 → 72.', 'Koʻrinishi yangilandi. Maydon 4 480 m², 54 xonadon, oʻzgarmadi.', 'Oʻlchami 42,7 × 15,0 → 48,0 × 15,0 m, maydon 4 480 → 5 036 m², xonadon 54 → 60, qavat rejasi yangilandi.', 'Koʻrinishi yangilandi. Maydon 1 400 m², oʻzgarmadi.']); });
  it('inglizcha', async () => { await I.setLang('en'); expect(gaplar()).toEqual(['Floors 7 → 9, area 4,480 → 5,760 m², apartments 54 → 72.', 'New look applied. Area 4,480 m² and 54 apartments, unchanged.', 'Size 42.7 × 15.0 → 48.0 × 15.0 m, area 4,480 → 5,036 m², apartments 54 → 60, floor plan updated.', 'New look applied. Area 1,400 m², unchanged.']); });
  it('ruscha: lotin harfli soʻz qolmaydi', async () => { await I.setLang('ru'); const G = gaplar(); for (const g of G) expect(g.match(/[A-Za-zʻʼ]{2,}/g) ?? [], g).toEqual([]); expect(G[0]).toBe('Этажей 7 → 9, площадь 4 480 → 5 760 м², квартир 54 → 72.'); });
  it('ekrandagi matn qayta tarjima qilinmaydi va oʻzbekcha asli topiladi', async () => { await I.setLang('en'); const g = B.qaytdiMatni(e, { L: 42700, B: 15000, n: 9, um: 5760, xon: 72 }, true); expect(I.tr(g)).toBe(g); expect(I.tr('Binokorda ochish')).toBe('Open in Building Designer'); });
  it('qolgan yetti tilda ham oʻzbekcha soʻz qolmaydi', async () => { for (const l of ['es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'] as const) { await I.setLang(l); for (const g of [...gaplar(), I.tr('Binokorda ochish'), I.tr('Binokordan qaytdi')]) expect(g, `${l}: ${g}`).not.toMatch(/Binokor|xonadon|maydon|qavat|yangiland|oʻz|ochish|qaytdi/i); } });
});
