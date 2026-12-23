/**
 * SWOT: «Imkoniyatlar 0» va «Kuchli tomonlar 0» (22.12.2026, egasi: «boshla»). Sabab: imkoniyat faqat Toshkent shahri bozoridan (CMWP) olinardi —
 * viloyatdagi, bosh rejasi yuklangan katta loyihada ham ikki kvadrant boʻsh chiqardi. Endi Labda bor boshqa faktlar ham kiradi; har bandda raqam,
 * manba va pul oqibati bor, maʼlumot yoʻq boʻlsa band chiqmaydi. Boʻsh kvadrant albomda «0» bilan emas — joyi qoʻshnisiga beriladi.
 */
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import { albomSwot, swot, SWOT_Q, swotItems, type SwotFacts, type SwotItem } from '../../src/core/swot';
import { swotText } from '../../src/core/swotsheet';
import { bozorJoy, joyFakt, kochirishFakt, yashilFakt } from '../../src/core/swotfakt';
import { siteSig } from '../../src/core/gpsite';
import { blankProject, type LngLat, type Project } from '../../src/core/doc';
import { frame } from '../../src/core/geo';
import type { Limit } from '../../src/core/limits';
import { estimate } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { sensitivity } from '../../src/core/sensitivity';
import { sezPage, type SwotQ } from '../../src/chizmadon/albom/sezgir';
import { PH, PW, wrap } from '../../src/chizmadon/albom/uslub';
import { LANGS, setLang, tr } from '../../src/i18n';

const id = (s: string) => s;
const E = { mRev: 0.12, priceBreak: 15, costBreak: 15, peak: 5e11, peakEscrow: 5e11, escrowOn: false, T: 7e12, cls: 'Komfort', clsId: 'komfort' as const, complete: true };
const band = (F: SwotFacts, q: SwotItem['q'], k: string): SwotItem | undefined => swotItems(F).find(x => x.q === q && x.k === k);
/** har band — raqam yoki aniq fakt, manba va pul oqibati bilan */
const toliq = (x: SwotItem | undefined) => { expect(x).toBeTruthy(); expect(x!.src.length).toBeGreaterThan(3); expect(x!.money).toBeTruthy(); return swotText(x!, id); };

describe('SWOT imkoniyatlar: Toshkent shahridan tashqaridagi loyihada ham haqiqiy faktlardan', () => {
  it('viloyatda — Markaziy bankning narx tahlili (manba va davr bilan); shaharda CMWP qoladi, xorijda ikkalasi ham yoʻq', () => {
    const t = toliq(band({ siteHa: 9, econ: E, market: 'region', viloyat: true }, 'O', 'narxuz'));
    expect(t).toContain('6,2 %'); expect(t).toContain('2026-yil iyun');
    expect(band({ siteHa: 9, econ: E, market: 'region', viloyat: true }, 'O', 'narxuz')!.src).toContain('Markaziy bank');
    expect(band({ siteHa: 9, econ: E, market: 'city' }, 'O', 'narxuz')).toBeUndefined();
    expect(swotItems({ siteHa: 9, econ: E, market: 'other' }).filter(x => x.q === 'O')).toEqual([]);
  });
  it('viloyatdagi «bozor tekshirilmagan» tahdidi endi narx oʻsishi haqida emas (u maʼlum), faqat talab haqida', () => {
    const uz = band({ siteHa: 9, econ: E, market: 'region', viloyat: true }, 'T', 'market')!, xorij = band({ siteHa: 9, econ: E, market: 'other' }, 'T', 'market')!;
    expect(swotText(uz, id)).not.toContain('narx oʻsishi'); expect(swotText(uz, id)).toContain('Talab');
    expect(swotText(xorij, id)).toContain('narx oʻsishi');
  });
  it('bosh rejada uchastkaning yarmidan koʻpi yangilanadigan turar joy zonasida — imkoniyat; kam boʻlsa — yoʻq', () => {
    const F = (share: number): SwotFacts => ({ siteHa: 50, gpYangi: { share, zona: 'Aholi yashash joyi', strategiya: 'Renovatsiya' } });
    const t = toliq(band(F(0.62), 'O', 'gpyangi'));
    expect(t).toContain('62 %'); expect(t).toContain('Aholi yashash joyi'); expect(t).toContain('Renovatsiya');
    expect(band(F(0.4), 'O', 'gpyangi')).toBeUndefined();
  });
  it('bosh rejadagi maktab va bogʻcha zonasi — faqat loyihada shu oʻrin yetishmasa', () => {
    const kam = [{ name: 'Maktab', need: 1200, cap: 100 }, { name: 'MTM (bogʻcha)', need: 500, cap: 50 }], bor = [{ name: 'Maktab', need: 100, cap: 200 }, { name: 'MTM (bogʻcha)', need: 500, cap: 50 }];
    const t = toliq(band({ siteHa: 50, social: kam, gpIjt: { maktab: 1.53, mtm: 0.84 } }, 'O', 'gpijt'));
    expect(t).toContain('1,5 ga'); expect(t).toContain('0,8 ga');
    const bitta = toliq(band({ siteHa: 50, social: bor, gpIjt: { maktab: 1.53, mtm: 0.84 } }, 'O', 'gpijt'));
    expect(bitta).toContain('MTM (bogʻcha)'); expect(bitta).toContain('0,8 ga'); expect(bitta).not.toContain('1,5 ga');
    expect(band({ siteHa: 50, social: kam, gpIjt: { maktab: 0.1, mtm: 0 } }, 'O', 'gpijt')).toBeUndefined();
    expect(band({ siteHa: 50, social: [{ name: 'Maktab', need: 100, cap: 200 }], gpIjt: { maktab: 1.53, mtm: 0 } }, 'O', 'gpijt')).toBeUndefined();
  });
  it('bosh reja va ELU imkoniyatlari albom varagʻida bittadan qator — toʻrttala band ham koʻrinadi', () => {
    const F: SwotFacts = { siteHa: 50, gpYangi: { share: 0.62, zona: 'Aholi yashash joyi', strategiya: 'Renovatsiya' }, gpIjt: { maktab: 1.53, mtm: 0.84 }, eluKabelHa: 1.94, social: [{ name: 'Maktab', need: 1200, cap: 100 }, { name: 'MTM (bogʻcha)', need: 500, cap: 50 }] };
    for (const k of ['gpyangi', 'elukabel', 'gpijt']) expect(wrap(swotText(band(F, 'O', k)!, id), (PW - 228 - 28) / 2, 10), k).toHaveLength(1);
  });
  it('havo ELU kabelga oʻtkazilsa boʻshaydigan yer — uchastkaning ≥ 1 % i boʻlsa', () => {
    expect(toliq(band({ siteHa: 50, eluKabelHa: 1.94 }, 'O', 'elukabel'))).toContain('1,9 ga');
    expect(band({ siteHa: 50, eluKabelHa: 0.3 }, 'O', 'elukabel')).toBeUndefined();
  });
  it('uy-joy zichligi: chegaraga yaqin — kuchli, zaxirasi katta — imkoniyat, orada va chegaradan oshganda — yoʻq', () => {
    const F = (v: number): SwotFacts => ({ siteHa: 50, zichlik: { v, hi: 6000, ha: 48 } });
    expect(toliq(band(F(5600), 'S', 'zichlik'))).toContain('93 %'); expect(band(F(5600), 'O', 'zaxira')).toBeUndefined();
    const t = toliq(band(F(3000), 'O', 'zaxira')); expect(t).toContain('6000'); expect(t).toContain('144 ming m²'); expect(band(F(3000), 'S', 'zichlik')).toBeUndefined();
    for (const v of [5100, 6200]) expect(swotItems(F(v)).filter(x => x.k === 'zichlik' || x.k === 'zaxira')).toEqual([]);
  });
});

describe('SWOT kuchli tomonlar: hisobda bor, lekin yozilmagan faktlar', () => {
  it('navbatlab qurish — mablagʻ ehtiyoji tushumning ≤ 15 % i; bitta navbatda yoki katta ehtiyojda — yoʻq', () => {
    const F = (stages: number, peak: number): SwotFacts => ({ siteHa: 50, econ: { ...E, peak, stages } });
    const t = toliq(band(F(5, 500e9), 'S', 'navbat')); expect(t).toContain('500 mlrd soʻm'); expect(t).toContain('7 %');
    expect(band(F(1, 500e9), 'S', 'navbat')).toBeUndefined(); expect(band(F(5, 2e12), 'S', 'navbat')).toBeUndefined();
    expect(band({ siteHa: 50, econ: E }, 'S', 'navbat')).toBeUndefined();
  });
  it('Toshkent shahri chegarasi: tutash, ≤ 5 km — kuchli; uzoqda — yoʻq', () => {
    expect(toliq(band({ siteHa: 50, poytaxtKm: 0 }, 'S', 'poytaxt'))).toContain('tutash');
    expect(toliq(band({ siteHa: 50, poytaxtKm: 3.24 }, 'S', 'poytaxt'))).toContain('3,2 km');
    expect(band({ siteHa: 50, poytaxtKm: 40 }, 'S', 'poytaxt')).toBeUndefined();
  });
});

describe('SWOT faktlari hujjatdan oʻqiladi (tahlil va tarmoq kerak emas)', () => {
  const at = (origin: LngLat): Project => {
    const p = blankProject('swot'); p.origin = origin; const fr = frame(origin);
    p.site = { rings: [([[-500, -250], [500, -250], [500, 250], [-500, 250]] as [number, number][]).map(fr.toGeo)] } as Project['site'];
    return p;
  };
  const D = { siteHa: 50, housing82: null };
  const KELES: LngLat = [69.18, 41.44], TOSHKENT: LngLat = [69.28, 41.31], ANGREN: LngLat = [70.14, 41.02], OLMAOTA: LngLat = [76.95, 43.24];
  it('bosh reja: eng katta yangilanadigan turar joy zonasi va ijtimoiy zonalar; «Konservatsiya» va mos emas zona — yoʻq; uchastka oʻzgargan boʻlsa — hech biri', () => {
    const p = at(KELES), parts = [{ zona: 'Aholi yashash joyi', strategiya: 'Renovatsiya', ish: 'A', m2: 250_000 }, { zona: 'Aholi yashash joyi', strategiya: 'Renovatsiya', ish: 'B', m2: 50_000 }, { zona: 'Yashil hudud', strategiya: 'Renovatsiya', m2: 90_000 },
      { zona: 'Maktab hududi', strategiya: 'Renovatsiya', m2: 20_000 }, { zona: 'MTT hududi', strategiya: 'Renovatsiya', m2: 12_000 }, { zona: 'Aralash foydalanish', strategiya: 'Konservatsiya', m2: 78_000 }];
    p.gpSite = { layer: 'l', n: 6, site: siteSig(p.site), parts, at: '' };
    const F = joyFakt(p, D);
    expect(F.gpYangi).toEqual({ share: expect.closeTo(0.6, 5), zona: 'Aholi yashash joyi', strategiya: 'Renovatsiya' });
    expect(F.gpIjt).toEqual({ maktab: 2, mtm: 1.2 });
    p.gpSite = { ...p.gpSite, site: 'eski' }; const eski = joyFakt(p, D); expect(eski.gpYangi).toBeUndefined(); expect(eski.gpIjt).toBeUndefined();
  });
  it('havo ELU: boʻshaydigan maydon = hozirgi muhofaza zonasi − kabel zonasi (har tomonda 1 m), uchastka ichida; kabel va demontaj liniyada — yoʻq', () => {
    const p = at(KELES), fr = frame(p.origin), elu = (s: Limit['elu']): Limit[] => [{ id: 'e', kind: 'elu', kv: 35, status: 'saqlanadi', src: 'qolda', elu: s, axis: ([[-900, 0], [900, 0]] as [number, number][]).map(fr.toGeo) } as Limit];
    p.limits = elu('mavjud');   // 35 kV: 15 m + oʻqdan chetki simgacha 2 m = 17 m har tomonga → (34 − 2) m × 1 000 m
    expect(joyFakt(p, D).eluKabelHa).toBeCloseTo(3.2, 1);
    for (const s of ['kabel', 'demontaj'] as const) { p.limits = elu(s); expect(joyFakt(p, D).eluKabelHa ?? 0).toBe(0); }
  });
  it('joy: viloyatda — Toshkent chegarasigacha masofa; shaharda — masofa yoʻq; xorijda — ikkalasi ham yoʻq', () => {
    const k = joyFakt(at(KELES), D); expect(k.viloyat).toBe(true); expect(k.poytaxtKm).toBeGreaterThan(0.5); expect(k.poytaxtKm).toBeLessThan(10);
    expect(joyFakt(at(ANGREN), D).poytaxtKm).toBeGreaterThan(30);
    const t = joyFakt(at(TOSHKENT), D); expect(t.viloyat).toBeUndefined(); expect(t.poytaxtKm).toBeUndefined();
    const a = joyFakt(at(OLMAOTA), D); expect(a.viloyat).toBeUndefined(); expect(a.poytaxtKm).toBeUndefined();
  });
  it('uchastka chegaraga tegsa — 0 km', () => { expect(joyFakt(at([69.4245, 41.1597]), D).poytaxtKm).toBe(0); });
  it('bozor joyi: xorijda tuman kodi sukutda «1726» boʻlib qoladi — Toshkent bozori baribir berilmaydi', () => {
    expect(bozorJoy(at(TOSHKENT), '1726')).toBe('city'); expect(bozorJoy(at(KELES), '1727265')).toBe('region'); expect(bozorJoy(at([66.97, 39.65]), '1718401')).toBe('other');
    expect(bozorJoy(at(OLMAOTA), '1726')).toBe('other');
  });
  it('yashil hudud — faqat aniq natija: yer osti turargohi ustidagi maysa bilangina yetilgan («koʻrib chiqish») boʻlsa, kuchli tomon deyilmaydi', () => {
    const r = (status: string, value?: number) => [{ id: 'green-474', status: 'pass', value: 39 }, { id: 'green-86', status, ...(value != null ? { value } : {}) }];
    expect(yashilFakt(r('pass', 40.4))).toEqual({ share: expect.closeTo(0.404, 5), min: 0.3 }); expect(yashilFakt(r('fail', 18))).toEqual({ share: 0.18, min: 0.3 });
    expect(yashilFakt(r('review', 40.4))).toBeUndefined(); expect(yashilFakt(r('na'))).toBeUndefined(); expect(yashilFakt([])).toBeUndefined();
  });
  it('koʻchirish: atrofdagi binolar yuklanmagan boʻlsa — «koʻchiriladigan aholi yoʻq» deyilmaydi (maʼlumot yoʻq), yuklangan boʻlsa — hisob', () => {
    const R = { households: 40, missing: [], total: 2_500_000 };
    expect(kochirishFakt(false, null)).toBeUndefined(); expect(kochirishFakt(true, null)).toEqual({ households: 0, usd: 0 });
    expect(kochirishFakt(true, R)).toEqual({ households: 40, usd: 2_500_000 }); expect(kochirishFakt(true, { ...R, missing: ['hovli'] })).toEqual({ households: 40, usd: null });
  });
  it('koʻchirish: joyida tekshiriladigan binolar (qavati nomaʼlum yoki noturar yerda) boʻlsa — soni aytiladi, summa berilmaydi', () => {
    expect(kochirishFakt(true, { households: 40, missing: [], total: 2_500_000, unknown: 3 })).toEqual({ households: 40, usd: null, unknown: 3 });
    expect(kochirishFakt(true, { households: 40, missing: [], total: 2_500_000, unknown: 3, check: 4 })).toEqual({ households: 40, usd: null, unknown: 7 });
    const t = toliq(band({ siteHa: 9, demo: { households: 40, usd: null, unknown: 3 } }, 'W', 'demo'));
    expect(t).toContain('40'); expect(t).toContain('yana 3 ta bino joyida tekshiriladi'); expect(t).not.toContain('narxi kiritilmagan');
    expect(toliq(band({ siteHa: 9, demo: { households: 0, usd: null, unknown: 5 } }, 'W', 'demo'))).toContain('5 ta bino joyida tekshiriladi');
  });
  it('zichlik — 82-band hisobi; turar joy yoʻq boʻlsa — yoʻq', () => {
    expect(joyFakt(at(KELES), { siteHa: 50, housing82: { lo: 4500, hi: 6000, v: 5600, baseHa: 48, mix: [] } }).zichlik).toEqual({ v: 5600, hi: 6000, ha: 48 });
    expect(joyFakt(at(KELES), D).zichlik).toBeUndefined();
  });
  it('xalqaro andoza tanlangan loyihada — ShNQ va VMQ ga tayangan faktlar (zichlik, kabel) yoʻq, joy faktlari qoladi', () => {
    const p = at(KELES), fr = frame(p.origin); p.settings.normSet = 'intl';
    p.limits = [{ id: 'e', kind: 'elu', kv: 35, status: 'saqlanadi', src: 'qolda', elu: 'mavjud', axis: ([[-900, 0], [900, 0]] as [number, number][]).map(fr.toGeo) } as Limit];
    const F = joyFakt(p, { siteHa: 50, housing82: { lo: 4500, hi: 6000, v: 5600, baseHa: 48, mix: [] } });
    expect(F.zichlik).toBeUndefined(); expect(F.eluKabelHa).toBeUndefined(); expect(F.viloyat).toBe(true);
  });
});

describe('albom sahifasi: boʻsh kvadrant «0» bilan chiqmaydi', () => {
  const Q = [{ k: 'bino_monolit', q: 10_000 }, { k: 'bino_noturar', q: 500 }, { k: 'kocha_asfalt', q: 2_000 }], est = estimate(Q, {}, 14_000), f = feasibility(est, { res: 10_000, com: 500, park: 0 });
  const oltita = (p: string) => Array.from({ length: 6 }, (_, i) => `${p} band ${i + 1}: ${'uzun matn '.repeat(6)}`);   // bir qator toʻla
  const sahifa = (s: string[], w: string[], o: string[], t: string[]) => sezPage({ f, S: sensitivity(est, f, []), swot: [{ k: 'S', items: s }, { k: 'W', items: w }, { k: 'O', items: o }, { k: 'T', items: t }] as SwotQ[], missing: [], map: null }, id);
  /** matn boʻlagi → [x, y] */
  const joy = (svg: string, t: string) => [...svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*>([^<]*)</g)].filter(m => m[3].startsWith(t)).map(m => [+m[1], +m[2]]);
  it('toʻrttala kvadrant toʻla — hammasi sarlavhasi bilan, avvalgidek 2 × 2', () => {
    const svg = sahifa(['Kuch'], oltita('Zaif'), ['Imkon'], oltita('Tahdid'));
    for (const t of ['Kuchli tomonlar', 'Zaif tomonlar', 'Imkoniyatlar', 'Tahdidlar']) expect(joy(svg, t)).toHaveLength(1);
    expect(joy(svg, 'Kuchli tomonlar')[0][1]).toBe(joy(svg, 'Zaif tomonlar')[0][1]);
  });
  it('boʻsh kvadrant sarlavhasi ham, «0» ham, izohi ham yoʻq; qoʻshnisi butun kenglikda, bandlari ikki ustunda va hammasi sigʻadi', () => {
    const svg = sahifa([], oltita('Zaif'), [], oltita('Tahdid'));
    expect(svg).not.toContain('Kuchli tomonlar'); expect(svg).not.toContain('Imkoniyatlar'); expect(svg).not.toContain('Hisoblangan tahlillardan chiqmadi');
    const Y = joy(svg, 'Zaif tomonlar')[0][1]; expect(joy(svg, '0').filter(q => q[1] >= Y), '«0» faqat rang kalitida').toEqual([]);
    for (const p of ['Zaif', 'Tahdid']) {
      const J = Array.from({ length: 6 }, (_, i) => joy(svg, `${p} band ${i + 1}:`)[0]); expect(J.every(Boolean), `${p}: 6 ta band ham koʻrinadi`).toBe(true);
      expect(new Set(J.map(q => q[0])).size).toBe(2); expect(joy(svg, 'va yana')).toHaveLength(0);
    }
    expect(joy(svg, 'Zaif tomonlar')[0][0]).toBeLessThan(PW / 2);   // chap chetdan boshlanadi
    for (const m of svg.matchAll(/<text x="[\d.-]+" y="([\d.-]+)"/g)) expect(+m[1]).toBeLessThanOrEqual(PH + 8);
  });
  it('faqat bitta kvadrant boʻsh — ikkinchi qator oʻzgarmaydi', () => {
    const svg = sahifa(['Kuch'], oltita('Zaif'), [], oltita('Tahdid'));
    expect(joy(svg, 'Kuchli tomonlar')).toHaveLength(1); expect(svg).not.toContain('Imkoniyatlar');
    expect(joy(svg, 'Tahdidlar')[0][0]).toBe(joy(svg, 'Kuchli tomonlar')[0][0]);
  });
  it('joy yetmasa — band soni har qatorda alohida tanlanadi: eng koʻp band koʻrinadigan taqsimot (3, 5, 4 va 6 band)', () => {
    const bir = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p} band ${i + 1}: bir qatorga sigʻadigan qisqa matn`), ikki = (p: string, i: number) => `${p} band ${i}: ${'ikki qatorli matn '.repeat(7)}`;
    const svg = sahifa(bir('Kuch', 3), bir('Zaif', 5), [...bir('Imkon', 2), ikki('Imkon', 3), ikki('Imkon', 4)], [ikki('Tahdid', 1), ...bir('Tahdid', 6).slice(1)]);
    const soni = (p: string) => new Set([...svg.matchAll(new RegExp(`>(${p} band \\d)`, 'g'))].map(m => m[1])).size;
    expect({ S: soni('Kuch'), W: soni('Zaif'), O: soni('Imkon'), T: soni('Tahdid') }).toEqual({ S: 3, W: 3, O: 4, T: 4 });
    expect(joy(svg, 'va yana')).toHaveLength(2); for (const m of svg.matchAll(/<text x="[\d.-]+" y="([\d.-]+)"/g)) expect(+m[1]).toBeLessThanOrEqual(PH + 8);
  });
  it('uzun matn kesilmaydi: joy yetmasa avval band soni 2 tagacha kamayadi («va yana N ta»), «…» — faqat undan keyin', () => {
    const ikki = (p: string) => Array.from({ length: 4 }, (_, i) => `${p} band ${i + 1}: ${'ikki qatorli matn '.repeat(7)}`), svg = sahifa(ikki('Kuch'), ikki('Zaif'), ikki('Imkon'), ikki('Tahdid'));
    for (const t of ['Kuch', 'Zaif', 'Imkon', 'Tahdid']) { expect(joy(svg, `${t} band 2:`), t).toHaveLength(1); expect(joy(svg, `${t} band 3:`), t).toHaveLength(0); }
    expect([...svg.matchAll(/>([^<]*)…</g)].map(m => m[1])).toEqual([]); expect(joy(svg, 'va yana 2 ta')).toHaveLength(4);
    for (const m of svg.matchAll(/<text x="[\d.-]+" y="([\d.-]+)"/g)) expect(+m[1]).toBeLessThanOrEqual(PH + 8);
  });
  it('«Hisob toʻliq emas» — hisob holati, loyiha zaifligi emas: albomda yoʻq (11.12, egasi), panel va Excel da bor', () => {
    const S = swot({ siteHa: 9, econ: { ...E, mRev: 0.05, complete: false } }), A = albomSwot(S), k = (x: SwotItem[]) => x.map(i => i.k);
    expect(k(S.q.W)).toEqual(['margin', 'incomplete']); expect(k(A.q.W)).toEqual(['margin']); expect(k(A.issues)).not.toContain('incomplete'); expect(A.q.O).toEqual(S.q.O);
  });
  it('SWOT butunlay boʻsh — sahifa yiqilmaydi', () => { const svg = sahifa([], [], [], []); expect(svg).toContain('Iqtisodiy zaxira'); expect(svg).not.toMatch(/NaN|undefined/); });
});

describe('albom sahifasi: viloyatdagi katta loyiha bandlari 10 tilning hammasida toʻliq yoziladi', () => {
  const Q = [{ k: 'bino_monolit', q: 10_000 }, { k: 'bino_noturar', q: 500 }, { k: 'kocha_asfalt', q: 2_000 }], est = estimate(Q, {}, 14_000), f = feasibility(est, { res: 10_000, com: 500, park: 0 });
  const F: SwotFacts = { siteHa: 50, market: 'region', viloyat: true, poytaxtKm: 0, gpYangi: { share: 0.62, zona: 'Aholi yashash joyi', strategiya: 'Renovatsiya' }, gpIjt: { maktab: 1.53, mtm: 0.84 }, eluKabelHa: 1.94, zichlik: { v: 5600, hi: 6000, ha: 48 },
    social: [{ name: 'Maktab', need: 2100, cap: 70 }, { name: 'MTM (bogʻcha)', need: 900, cap: 50 }], norms: { fail: 12, review: 8, pass: 60 }, genplan: { badShare: 0.04, zona: 'Yashil hudud', strategiya: 'Konservatsiya' }, seismic: 8,
    econ: { ...E, mRev: 0.06, priceBreak: 8.5, costBreak: 7.4, peak: 5e11, peakEscrow: 7e11, stages: 5 } };
  beforeAll(() => { (globalThis as unknown as { document?: unknown }).document ??= { documentElement: {} }; });
  afterAll(() => setLang('en'));   // node da sukut til — qolgan sinovlar shunga tayanadi
  for (const { id: l } of LANGS) it(l, async () => {
    await setLang(l);
    const W = albomSwot(swot(F)), sw = SWOT_Q.map(k => ({ k, items: W.q[k].map(it => swotText(it, tr)) })), svg = sezPage({ f, S: sensitivity(est, f, []), swot: sw, missing: [], map: null }, tr);
    expect(W.q.S).toHaveLength(3); expect(W.q.O).toHaveLength(4);
    // «…» bilan tugagan yozuv SWOT bandining boshi boʻlmasin (chapdagi tor jadval nomlari bunga kirmaydi)
    const T = [...svg.matchAll(/<text x="([\d.-]+)" y="[\d.-]+"[^>]*>([^<]*…)</g)].map(m => m[2].slice(0, -1));
    expect(T.filter(t => sw.some(q => q.items.some(i => i.includes(t)))), 'kesilgan bandlar').toEqual([]);
    // kamida 3 ta imkoniyat koʻrinadi
    expect(sw.find(q => q.k === 'O')!.items.filter(i => svg.includes(`>${wrap(i, (PW - 228 - 28) / 2, 10)[0]}<`)).length, 'koʻrinadigan imkoniyatlar').toBeGreaterThanOrEqual(3);
  });
  for (const { id: l } of LANGS) it(`${l}: tekshiriladigan binolar bandi kesilmaydi`, async () => {
    await setLang(l);
    for (const households of [1200, 0]) {
      const W = albomSwot(swot({ siteHa: 50, econ: E, demo: { households, usd: null, unknown: 35 } })), sw = SWOT_Q.map(k => ({ k, items: W.q[k].map(it => swotText(it, tr)) }));
      const svg = sezPage({ f, S: sensitivity(est, f, []), swot: sw, missing: [], map: null }, tr), matn = swotText(W.q.W.find(i => i.k === 'demo')!, tr);
      expect(matn).toContain('35');
      const satr = wrap(matn, (PW - 228 - 28) / 2, 10);
      for (const q of satr) expect(svg, q).toContain(`>${q}<`);
    }
  });
});
