/**
 * 22.12.2026 (Ukraina loyihasi, albom): «Koʻrsatkichlar» jadvali va «Ijtimoiy taʼminot» sahifasi muharrir paneli bilan bir xil DBN sonini koʻrsatadi.
 * Manba: ДБН Б.2.2-12:2019, п. 6.1.5 — «Площу озеленених територій у мікрорайоні слід приймати не менше ніж 6 м2 на одну особу» (hovli maysasi ham kiradi);
 * табл. 6.4 — maydonchalar 0,7 + 0,2 + 2,0 m²/kishi; дод. Е.1 — maktab va bogʻchada 1000 kishiga son yoʻq.
 * Namuna: 36 ta taunxaus, 90 kishi; hovli maysasi 10 989 m², maydoncha 63 m² → (10 989 + 63) ÷ 90 = 122,8 m²/kishi.
 */
import { describe, it, expect, beforeAll } from 'vitest';
// @ts-ignore — node tiplari mr/ da ulanmagan (etalon.test.ts bilan bir xil)
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Project } from '../../src/core/doc';
import { derive } from '../../src/core/derive';
import { tepRows } from '../../src/core/tep';
import { uaResults } from '../../src/norms/ua';
import { withPN } from '../../src/core/plannorm';
import { ijtPage, type IjtIn } from '../../src/chizmadon/albom/ijtimoiy';
import { setLang } from '../../src/i18n/index';

beforeAll(() => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; void setLang('uz'); });   // son yozuvi (1 091,4) oʻzbekcha

const load = (set: 'UA' | 'UZ'): Project => { const p = importJSON(fs.readFileSync(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url), 'utf8'), () => 'p_ua_alb'); return { ...p, settings: { ...p.settings, normSet: set } }; };
const run = (set: 'UA' | 'UZ') => withPN(set, () => { const doc = load(set), d = derive(doc); return { doc, d, tep: tepRows(d, doc) }; });
/** SVG dagi yozuvlar, ketma-ket */
const texts = (svg: string) => [...svg.matchAll(/<text\b[^>]*>(.*?)<\/text>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/\u00a0/g, ' ').trim()).filter(Boolean);
const page = (I: Partial<IjtIn>) => texts(ijtPage({ tep: [], rules: [], axo: null, svc: null, seismic: 6, siteHa: 1.4, ...I }, s => s));
/** jadval qatori: nom, «kerak», «loyihada» */
const row = (t: string[], name: string) => { const i = t.indexOf(name); return i < 0 ? null : t.slice(i + 1, i + 3); };

describe('Koʻrsatkichlar: kishi boshiga koʻkalamzor (п. 6.1.5)', () => {
  const NAME = 'Yashil zona, kishi boshiga', val = (set: 'UA' | 'UZ') => run(set).tep.find(r => r.name === NAME)?.v as number;
  it('Ukraina: hovli maysasi ham kiradi — 122,8 m²/kishi, 0 emas', () => { expect(val('UA')).toBeCloseTo(122.8, 1); });
  it('Oʻzbekiston: avvalgidek faqat umumiy foydalanish yashil zonasi (36-jadval)', () => { expect(val('UZ')).toBe(0); });
});

describe('Ijtimoiy taʼminot sahifasi: «Talab va sigʻim» jadvali', () => {
  const ua = () => { const { d, doc, tep } = run('UA'); return page({ ua: true, tep, rules: uaResults(d, doc).map(r => ({ id: r.id, status: r.status, value: r.value, limit: r.limit, unit: r.unit, note: r.note, clause: r.source?.clause })) }); };
  it('Ukraina: maydonchalar 6.4-jadval boʻyicha — kerak 261, loyihada 63 m²', () => { expect(row(ua(), 'Hovli maydonchalari, m²')).toEqual(['261', '63']); });
  it('Ukraina: kishi boshiga koʻkalamzor — kerak 6, loyihada 122,8 m²', () => { expect(row(ua(), 'Koʻkalamzor, kishi boshiga, m²')).toEqual(['6', '122,8']); });
  it('Ukraina: maktab va bogʻcha soni uydirilmaydi — «—» va «DBN boʻyicha tekshirilmaydi»', () => {
    const t = ua(); expect(row(t, 'Maktab oʻrinlari')).toEqual(['—', '0']); expect(row(t, 'MTM (bogʻcha) oʻrinlari')).toEqual(['—', '0']);
    expect(t.join(' ')).toContain('DBN boʻyicha tekshirilmaydi'); expect(t.join(' ')).toContain('дод. Е.1');
  });
  it('Ukraina: ShNQ bandi va jadvali chiqmaydi', () => { expect(ua().join(' ')).not.toMatch(/ShNQ|\d-(band|jadval|ilova)/); });
  it('Oʻzbekiston: jadval qatorlari oʻzgarmaydi', () => {
    const t = page({ tep: [{ g: '', name: 'Aholi', unit: 'kishi', v: 1000 }], rules: [
      { id: 'school', status: 'fail', value: 100, limit: '≥ 165', clause: '548-band; 5-ilova' }, { id: 'mtm', status: 'fail', value: 50, limit: '≥ 70', clause: '542-band; 5-ilova' },
      { id: 'play-89', status: 'fail', value: 2000, limit: '3100 (3,1 m²/kishi)', clause: '89-band' }, { id: 'green-36', status: 'fail', value: 2, limit: '≥ 3', clause: '36-jadval' }] });
    expect(['Maktab oʻrinlari', 'MTM (bogʻcha) oʻrinlari', 'Hovli maydonchalari, m²', 'Umumiy bogʻ, m²'].map(n => row(t, n))).toEqual([['165', '100'], ['70', '50'], ['3 100', '2 000'], ['3 000', '2 000']]);
    expect(t.join(' ')).not.toContain('DBN');
  });
});
