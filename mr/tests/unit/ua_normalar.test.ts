/**
 * 17.12.2026 — PROTOTIP: Ukraina meʼyorlar toʻplami (UA) Oʻzbekiston meʼyorlari bilan aralashmasligi.
 * Loyiha: sunʼiy namuna — 12 ta uch boʻlakli taunhaus (tests/fixtures/ua).
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — node tiplari mr/ da ulanmagan (etalon.test.ts bilan bir xil)
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { placeOf } from '../../src/core/place';
import { evaluateAll, abroadRules, type Result } from '../../src/norms/rules';
import { siteCondResults } from '../../src/norms/sitecond';
import { UA_FIRE_CLS, UA_RULES, uaResults, uaCoverMax, uaFacadeGap, uaLowFire } from '../../src/norms/ua';
import { levelOf, UA_LEVEL } from '../../src/norms/sets';
import { normLine, sheetSvg, SHEET_DEFAULT, SHEET_KINDS } from '../../src/core/sheet';
import { quickRules } from '../../src/core/eskizcmp';

const REGIONAL = /ШНК|ShNQ|SHNQ|QMQ|КМК|СанПиН|SanPiN|SanQvaN/i;
const load = () => importJSON(fs.readFileSync(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url), 'utf8'), () => 'p_ua_test');
const text = (r: Result) => [r.title, r.source.doc, r.source.clause, r.source.edition, r.note ?? '', r.limit ?? '', r.unit ?? ''].join(' | ');

describe('UA meʼyorlar toʻplami (prototip)', () => {
  it('joy boʻyicha: Ukraina — UA, Oʻzbekiston — UZ, boshqa — intl', () => {
    expect(placeOf(30.5234, 50.4501).norms).toBe('UA');
    expect(placeOf(69.2797, 41.3111).norms).toBe('UZ');
    expect(placeOf(2.35, 48.85).norms).toBe('intl');
  });
  it('har UA qoidasining darajasi bor (majburiy / tavsiya / tekshirilmagan) va manbasi DBN', () => {
    for (const r of UA_RULES) {
      expect(['majburiy', 'tavsiya', 'tekshirilmagan']).toContain(levelOf(r.id, 'UA'));
      expect(r.source.doc).toMatch(/^(ДБН |ДСП |Водний кодекс України)/);
      expect(r.source.clause).toMatch(/табл\.|п\.|ст\./);
    }
    expect(Object.keys(UA_LEVEL).sort()).toEqual([...UA_RULES.map(r => r.id), 'ua-radius', 'ua-shelter-138'].sort());
    // табл. 6.2 qiymatlari — soʻzma-soʻz
    expect([3, 5, 8, 10, 15, 16].map(uaCoverMax)).toEqual([50, 45, 40, 35, 30, 25]);
  });
  it('UA loyihasi natijalarida ШНК / ShNQ / QMQ / СанПиН / SanQvaN yoʻq', () => {
    const doc = { ...load(), settings: { ...load().settings, normSet: 'UA' as const } }, d = derive(doc);
    const rs = [...abroadRules(evaluateAll(d, doc), 'UA'), ...siteCondResults(d, doc), ...uaResults(d, doc)];
    const bad = rs.filter(r => REGIONAL.test(text(r)));
    expect(bad.map(r => `${r.id}: ${text(r)}`)).toEqual([]);
    expect(rs.filter(r => r.id.startsWith('ua-')).length).toBe(UA_RULES.length);
    // eskizlarni solishtirish (quickRules) ham xuddi shunday
    const q = quickRules(doc, d, evaluateAll(d, doc));
    expect(q.filter(r => REGIONAL.test(text(r))).map(r => r.id)).toEqual([]);
    expect(q.some(r => r.id === 'ua-cover-62')).toBe(true);
    // albom va hisobot muhri
    const nl = normLine(doc);
    expect(nl).toContain('ДБН Б.2.2-12:2019');
    expect(nl).not.toMatch(REGIONAL);
  });
  it('UA namuna: qurilish zichligi va koʻkalamzorlik DBN boʻyicha oʻtadi', () => {
    const doc = { ...load(), settings: { ...load().settings, normSet: 'UA' as const } }, d = derive(doc), u = uaResults(d, doc);
    const get = (id: string) => u.find(r => r.id === id)!;
    expect(get('ua-cover-62').status).toBe('pass');
    expect(get('ua-cover-62').limit).toBe('≤ 50');
    expect(get('ua-green-82').status).toBe('pass');
    expect(get('ua-density-66').status).toBe('review');
  });
  it('albom: UA loyihasining 27 varagʻida muhr «ДБН», mintaqaviy havola yoʻq (nazorat: UZ da bor)', () => {
    const base = load(), hits = (set: 'UA' | 'UZ') => { const doc = { ...base, settings: { ...base.settings, normSet: set } }; let n = 0, dbn = 0;
      for (const k of SHEET_KINDS) { const svg = sheetSvg(doc, null, { ...SHEET_DEFAULT, kind: k.id }, new Date('2026-12-17')).svg;
        for (const m of svg.matchAll(/>([^<>]*)</g)) { if (REGIONAL.test(m[1])) n++; if (m[1].includes('ДБН')) dbn++; } }
      return { n, dbn }; };
    const ua = hits('UA'), uz = hits('UZ');
    expect(ua.n).toBe(0); expect(ua.dbn).toBeGreaterThanOrEqual(SHEET_KINDS.length);
    expect(uz.n).toBeGreaterThan(0);
  }, 120000);
  it('UZ toʻplami oʻzgarmaydi: UA qoidalari aralashmaydi', () => {
    // uchastka shartlari (siteCond) olib tashlanadi — ularning manbasi foydalanuvchi yozgan matn (bu loyihada DBN bandlari)
    const doc = { ...load(), settings: { ...load().settings, normSet: 'UZ' as const, siteCond: undefined } }, d = derive(doc), rs = evaluateAll(d, doc);
    expect(abroadRules(rs, 'UZ')).toBe(rs);
    expect(rs.some(r => r.id.startsWith('ua-'))).toBe(false);
    expect(quickRules(doc, d, rs).some(r => r.id.startsWith('ua-'))).toBe(false);
    expect(normLine(doc)).not.toContain('ДБН');
  });
  it('DBN shartlari: 6.2 — oʻrtacha qavat, 6.1.26 — 4 qavatdan 20 m, 6.1.36 — chegirma faqat past uylarda, 15.2 — 6 / 8 / 15 m', () => {
    expect([2, 3, 4, 9].map(uaFacadeGap)).toEqual([15, 15, 20, 20]);
    expect([0, 1, 2, 3].map(c => uaLowFire({ settings: { fireLow: c } } as never))).toEqual([6, 8, 15, 15]);
    // tugma yozuvi va masofa bitta ustundan: III darajali uy «I, II» (6 m) ga tushib qolmasin
    expect(UA_FIRE_CLS.map((n, i) => [n, uaLowFire({ settings: { fireLow: i } } as never)])).toEqual([['I, II', 6], ['III', 8], ['IIIа–V', 15]]);
    const base = load(), d = derive(base), need = d.population * 0.9;
    const at = (doc: typeof base, playGot: number) => uaResults({ ...d, playGot, playSport: 0 }, doc).find(r => r.id === 'ua-play-64')!.status;
    const low = { ...base, buildings: base.buildings.filter(b => b.floors > 0).map(b => ({ ...b, floors: 2, use: 'yakka' as const })) }, high = { ...low, buildings: low.buildings.map(b => ({ ...b, floors: 9, use: 'turar' as const })) };
    expect(at(low, need * 0.8)).toBe('review'); expect(at(high, need * 0.8)).toBe('fail'); expect(at(low, need * 0.72)).toBe('fail');
    expect(uaResults({ ...d, avgFloors: 4.2 }, base).find(r => r.id === 'ua-cover-62')!.limit).toBe('≤ 45');
  });
});
