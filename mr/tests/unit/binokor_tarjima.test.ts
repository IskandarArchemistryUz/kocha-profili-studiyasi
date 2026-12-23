/**
 * Binokor inglizcha va ruscha sahifada ham xuddi oʻzbekchadagidek ishlashi: misol buyruqlar tushuniladi, katalog sahifa tilidagi nom bilan topiladi,
 * har sozlamaning nomi va qiymati tarjima qilingan. Sahifadagi har yozuvni brauzer sinovi (e2e/binokor.spec.ts) kezib tekshiradi.
 */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

type Hisob = (s: string) => any;
/** Katalogda chiqadigan nomlar: tayyor fasad, qoplama, deraza, eshik, balkon, hajm, element, tom, zina, jihoz */
const NOMLAR = `[...KTL.FASAD, ...FU.royxat.tayyor, ...Object.values(FU.royxat.uslub), ...Object.values(MT.M), ...['deraza', 'vitrina', 'eshik', 'balkon', 'hajm'].flatMap(g => KTL.TUR[g]),
  ...Object.values(MD.TUR), ...Object.values(TM.TUR), ...Object.values(TM.EL), ...Object.values(ZN.TUR), ...Object.values(CK.TAYYOR), ...Object.values(JZ.TUR), ...KTB.G.flatMap(g => g.M)].map(t => t.nom)`;

for (const til of ['en', 'ru']) describe(`Binokor tarjimada: ${til}`, () => {
  const J: Hisob = yukla(til);
  it('misol buyruqlar tarjimasi ham xuddi shu ishni qiladi', () => {
    const farq = J(`BYR.MISOL.map(m => { const t = TIL.t(m), o = { nQ: 9 }, a = BYR.oqi(m, o), b = BYR.oqi(t, o), y = r => r && [r.j ? r.j.b : r.b, r.nom].join('/');
      return a ? (JSON.stringify(a) === JSON.stringify(b) ? null : [t, a, b]) : (y(KTB.qidir(m, 1)[0]) === y(KTB.qidir(t, 1)[0]) && KTB.qidir(t, 1)[0] ? null : [t, y(KTB.qidir(m, 1)[0]), y(KTB.qidir(t, 1)[0])]); }).filter(Boolean)`);
    expect(farq).toEqual([]);
  });
  it('katalog qidiruvi sahifada koʻringan nomni topadi', () => {
    // bitta joyga olib boradigan ikki qatordan bittasi chiqadi, shuning uchun nomi yoki olib boradigan joyi bir xil boʻlsa yetadi
    const yoq = J(`(() => { const joy = r => { const j = r.j || r; return r.m && !r.j ? r.m : [j.tab || j.b, j.ich, j.t].join('|'); };
      return [...new Set(${NOMLAR})].filter(n => { const a = KTB.qidir(n, 400).find(r => r.nom === n); return a && !KTB.qidir(TIL.t(n), 400).some(r => r.nom === n || joy(r) === joy(a)); }).map(n => [n, TIL.t(n)]); })()`);
    expect(yoq).toEqual([]);
  });
  it('oʻzbekcha nom tarjima qilingan sahifada ham topiladi', () => { expect(J(`KTB.qidir('eshik', 1).length`)).toBe(1); });
  it('har sozlamaning nomi va qiymati tarjima qilingan', () => {
    const [soni, yoq] = J(`(() => { TIL.yoqlar.clear(); let n = 0; const past = s => String(s).toLowerCase(), t = s => { n++; TIL.t(s); };
      const bir = P => { for (const X of Object.values(P || {})) { if (!X || !X.nom) continue; const a = past(X.nom); [a, a + ' 1,2 m', a + ' 5 → 7 mm', a + ' asliga qaytdi'].forEach(t); for (const v of Object.values(X.tanlov || {})) if (v && v.nom) [a + ' ' + past(v.nom), past(v.nom)].forEach(t); } };
      bir(BP.XOS); Object.values(MD.TUR).forEach(m => bir(m.p)); Object.values(FU.royxat).forEach(R => Object.values(R).forEach(m => bir(m && m.p))); bir(TM.P); return [n, [...TIL.yoqlar]]; })()`);
    expect(soni).toBeGreaterThan(1000); expect(yoq).toEqual([]);
  });
});

describe('Binokor oʻzbekchada', () => {
  it('devor qatlamlari nomi sayt yozuvida: ʻ va ʼ', () => {
    const J: Hisob = yukla();
    expect(J(`(() => { const S = BP.sample(); return [...new Set(Object.keys(TYPES.wall).flatMap(t => KN.qatlam(S, t).map(l => l.m)))].filter(m => /[\\u2018\\u2019'\`]/.test(m)); })()`)).toEqual([]);
  });
});
