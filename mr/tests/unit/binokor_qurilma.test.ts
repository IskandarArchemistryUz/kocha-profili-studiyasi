/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Binokor telefon va planshetda. Qabul testi: raqamlar, meʼyorlar va buyruqlar Binokorning oʻz dvijogidan. */
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore
import { readFileSync } from 'node:fs';
// @ts-ignore
import vm from 'node:vm';

import { model, type Dv, type Model, type Ombor } from '../../src/binokor/qurilma/model';
import { FAYL, manzillar, NOM } from '../../src/binokor/qurilma/dvijok';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

let E: Dv; type D = Record<string, unknown>; const ombor = (d: D | null = null, nom = '') => { const o = { d, nom, chet: 0, och: () => ({ d: o.d, nom: o.nom }), chetga: () => { o.chet++; }, saqla: (x: D, n: string) => { o.d = JSON.parse(JSON.stringify(x)); o.nom = n; return true; } }; return o satisfies Ombor; };
const oqi = (f: string): string => readFileSync(new URL(`../../public/${f}`, import.meta.url), 'utf8');
beforeAll(() => { const g = globalThis as unknown as Record<string, unknown>; g.window = g; g.self = g; g.location = { search: '' }; vm.runInThisContext(`(() => { ${manzillar(oqi('binokor.html')).map(u => oqi(u.slice(2).split('?')[0])).join('\n;\n')}\n;window.BINOKOR = { ${NOM.join(', ')} }; })();`); E = g.BINOKOR as Dv; delete g.window; delete g.location; });
const yangi = (): Model => model(E, ombor(), () => undefined);

describe('Binokor telefon/planshet modeli', () => {
  it('bosh raqamlar: qavat, maydon, xonadon', () => { const s = yangi().sonlar(); expect(s.n).toBe(7); expect(s.b).toBeCloseTo(21.6, 1); expect(s.um).toBeGreaterThan(1500); expect(s.uy).toBe(s.xona.length * 6); expect(s.xona.length).toBeGreaterThan(1); expect(s.kirish).toBeCloseTo(4.63, 1); });
  it('qavat soni oʻzgaradi, tarixga bitta yozuv tushadi va qaytadi', () => { const m = yangi(); expect(m.amal([{ a: 'qavat', n: 9 }])).toBe(''); expect(m.sonlar().n).toBe(9); expect(m.qaytarsa()).toContain('9'); expect(m.qaytar()).toBeTruthy(); expect(m.sonlar().n).toBe(7); expect(m.qaytar()).toBe(''); });
  it('surish paytida har qadam boshlangʻich holatdan hisoblanadi, tarixda bitta yozuv', () => { const m = yangi(), j = m.jonli(v => ({ a: 'qavat', n: v })); for (const v of [8, 10, 12]) expect(j.qoy(v)).toBe(true); j.tugadi(); expect(m.sonlar().n).toBe(12); m.qaytar(); expect(m.sonlar().n).toBe(7); expect(m.qaytar()).toBe(''); });
  it('meʼyor roʻyxati: bandlari bilan, namunada buzilgani yoʻq', () => { const T = yangi().tekshiruv(); expect(T.filter(t => t.ok === false)).toEqual([]); expect(T.find(t => t.id === 'yorug')!.band).toBe('ShNQ 2.08.01-24, 326-band'); expect(T.find(t => t.id === 'zina')!.band).toBe('ShNQ 2.08.01-24, 339-band'); });
  it('deraza juda toraytirilsa yorugʻlik «mos emas», taklif qilingan eni meʼyorga yetkazadi', () => { const m = yangi(); const [f, , o] = m.tekshiruv().find(x => x.id === 'yorug')!.keys[0].split('.'); m.amal([{ a: 'olcham', f, q: [2, null], o: [+o, +o], w: 600 }]); const t = m.tekshiruv().find(x => x.id === 'yorug')!; expect(t.ok).toBe(false); expect(t.tuz).toBeTruthy(); m.amal([t.tuz!]); expect(m.tekshiruv().find(x => x.id === 'yorug')!.ok).toBe(true); });
  it('xonadon xonalari va orasidagi devor: biri kattalashsa, qoʻshnisi kichrayadi', () => { const m = yangi(), R = m.reja(2), y = R.xona.find(r => r.tur === 'yotoq' && m.devori(r.n))!, d = m.devori(y.n)!, z = m.boshqa(y.n, d)!, z0 = R.xona.find(r => r.n === z)!.net; expect(m.amal([{ a: 'xona', id: d, xona: y.n, m2: Math.round(y.net) + 2 }])).toBe(''); const R2 = m.reja(2); expect(R2.xona.find(r => r.n === y.n)!.net).toBeGreaterThan(y.net + 1); expect(R2.xona.find(r => r.n === z)!.net).toBeLessThan(z0 - 1); });
  it('matnli buyruq: besh tur tushuniladi, notanishi boʻsh', () => { const m = yangi(); expect(m.tushun('Binoni 9 qavat qil')!.S).toBeTruthy(); expect(m.tushun('Yotoqxona 14 m² boʻlsin')!.matn).toMatch(/14/); expect(m.tushun('1-qavatni 3 metr oldinga chiqar, ustida terrassa boʻlsin')!.farq.size).toBeGreaterThan(0); expect(m.tushun('Koʻchaga ikkinchi kirish och')!.farq.size).toBeGreaterThan(0); expect(m.tushun('Hamma yotoqxonaga balkon qoʻsh')!.farq.size).toBeGreaterThan(5); expect(m.tushun('ob-havo qanday')).toBeNull(); expect(m.sonlar().n).toBe(7); });
  it('kompyuterdagi Binokor bilan bitta saqlanadi: nomi roʻyxatdan, boshqa maydonlar buzilmaydi, buzuq yozuv chetga olinadi', () => {
    const o = ombor(null, 'Olmazor 12-uy'), m = model(E, o, () => undefined); expect(E.VR.loyihasi(m.S)).toBe('Olmazor 12-uy'); m.amal([{ a: 'qavat', n: 5 }]); expect(E.BP.nQ(o.d!.S as never)).toBe(5); expect(o.nom).toBe('Olmazor 12-uy');
    o.d!.f = 'H'; const m2 = model(E, o, () => undefined); expect(m2.sonlar().n).toBe(5); m2.amal([{ a: 'qavat', n: 6 }]); expect(o.d!.f).toBe('H');
    const b = ombor({ S: { buzuq: 1 } }); expect(model(E, b, () => undefined).sonlar().n).toBe(7); expect(b.chet).toBe(1);
  });
  it('kompyuterda oʻqlardan boshlangan boʻsh loyiha ham ochiladi, qavati oʻzgaradi va oʻqlari saqlanadi', () => {
    const S = JSON.parse(yukla()('JSON.stringify(OQ.yasa())')), o = ombor({ S, f: 'K', fasad: null }, 'Boʻsh uy'), m = model(E, o, () => undefined), s = m.sonlar();
    expect(o.chet).toBe(0); expect(s).toMatchObject({ n: 5, uy: 0 }); expect(s.w).toBeCloseTo(18, 1); expect(() => m.tekshiruv()).not.toThrow(); expect(m.reja(2).uy).toEqual([]);
    expect(m.amal([{ a: 'qavat', n: 7 }])).toBe(''); expect(m.sonlar().n).toBe(7); expect((o.d!.S as { oq: unknown }).oq).toEqual(S.oq);
  });
  it('qismli fasadli loyiha telefonda ham kompyuterdagidek: fasadi, rejasi va tekshiruvi oʻsha', () => {
    const J = yukla(), AMAL = [{ a: 'qavat', n: 15 }, { a: 'fasadT', r: { uslub: 'karkas', qism: [{ t: 'ramka' }, { t: 'katak' }, { t: 'bukla' }] }, qism: [5, 10] }];
    J(`var S = ${JSON.stringify(AMAL)}.reduce((A, o) => BP.apply(A, o), BP.sample());`);
    const S = JSON.parse(J('JSON.stringify(S)')), o = ombor({ S, f: 'K', fasad: null }, 'Minora'), m = model(E, o, () => undefined), V = { s: .04, ox: 400, oy: 400 }, CH = (E as unknown as { CH: { reja(S: unknown, q: number, v: unknown, x: unknown): { svg: string } } }).CH;
    expect(o.chet).toBe(0); expect(m.sonlar().n).toBe(15); expect(() => m.tekshiruv()).not.toThrow();
    const chiziq = (svg: string): string => svg.replace(/<text[\s\S]*?<\/text>/g, '');   // yozuvlari har tilda boshqacha
    for (const q of [3, 7, 12]) expect(chiziq(CH.reja(m.S, q, V, {}).svg)).toBe(chiziq(J(`CH.reja(S, ${q}, ${JSON.stringify(V)}, {}).svg`)));
  });
  it('xotira toʻlsa bir marta aytiladi, ish davom etadi', () => { let n = 0; const m = model(E, { ...ombor(), saqla: () => false }, () => undefined, () => { n++; }); m.amal([{ a: 'qavat', n: 5 }]); m.amal([{ a: 'qavat', n: 6 }]); expect(n).toBe(1); expect(m.sonlar().n).toBe(6); });
  it('dvijok fayllari sahifadagi tartibda va mazmun belgisi bilan olinadi', () => { const L = manzillar(oqi('binokor.html')); expect(L).toHaveLength(FAYL.length + 2); expect(L[0]).toMatch(/^\.\/binokor-yadro\.js\?v=/); expect(() => manzillar('<html></html>')).toThrow(); });
  it('nusxa olish, qoʻyish va yoniga takrorlash', () => { const m = yangi(); m.amal([{ a: 'katak', f: 'K', q: [3, 3], o: [2, 2], k: 'balkon' }]); const j = { f: 'K', q: 3, o: 2 }; expect(m.nusxa(j)).toBe(''); expect(m.nusxaBor()).toBeTruthy(); expect(m.qoyish({ f: 'K', q: 5, o: 2 })).toBe(''); expect(m.katak('K', 5, 2)!.k).toBe('balkon'); });
});
