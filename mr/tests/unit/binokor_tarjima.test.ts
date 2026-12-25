/**
 * Binokor inglizcha va ruscha sahifada ham xuddi oʻzbekchadagidek ishlashi: misol buyruqlar tushuniladi, katalog sahifa tilidagi nom bilan topiladi,
 * har sozlamaning nomi va qiymati tarjima qilingan. Sahifadagi har yozuvni brauzer sinovi (e2e/lugat_binokor.spec.ts) kezib tekshiradi.
 */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';
// @ts-ignore
import { YADRO } from './binokor/ogoh.mjs';
// @ts-ignore
import { readFileSync } from 'node:fs';

type Hisob = (s: string) => any;
/** Katalogda chiqadigan nomlar: tayyor fasad, qoplama, deraza, eshik, balkon, hajm, element, tom, zina, jihoz */
const NOMLAR = `[...KTL.FASAD, ...FU.royxat.tayyor, ...Object.values(FU.royxat.uslub), { nom: KF.NOM }, ...Object.values(KF.TUR), ...Object.values(MT.M), ...['deraza', 'vitrina', 'eshik', 'balkon', 'hajm'].flatMap(g => KTL.TUR[g]),
  ...Object.values(MD.TUR), ...Object.values(TM.TUR), ...Object.values(TM.EL), ...Object.values(ZN.TUR), ...Object.values(CK.TAYYOR), ...Object.values(JZ.TUR), ...KTB.G.flatMap(g => g.M)].map(t => t.nom)`;

/** Ogohlantirish gaplari: sahifadagi oʻzbekchasi, inglizchasi, ruschasi. Qavatlari oldida, xonasi va oraligʻi gap ichida turadi (BP.yigma, model.js) */
const OGOH: [string, string, string][] = [
  ['10–12-qavat: ikki devor ustma-ust tushgan', 'Floors 10–12: two walls overlap', '10–12-й этажи: две стены накладываются друг на друга'],
  ['2, 5–9-qavat: ikki eshik orasida 0,3 m dan kam joy qolgan', 'Floors 2 and 5–9: less than 0.3 m is left between two doors', '2-й и 5–9-й этажи: между двумя дверями осталось меньше 0,3 м'],
  ['3, 4-qavat: 2- va 4-oraliqdagi derazalar orasida 0,3 m dan kam joy qolgan', 'Floors 3 and 4: less than 0.3 m is left between the windows in bays 2 and 4', '3-й и 4-й этажи: между окнами в пролётах 2 и 4 осталось меньше 0,3 м'],
  ['5-qavat: 1-oraliqdagi derazalar orasida 0,3 m dan kam joy qolgan', 'Floor 5: less than 0.3 m is left between the windows in bay 1', '5-й этаж: между окнами в пролёте 1 осталось меньше 0,3 м'],
  ['5-qavat: 1-oraliqdagi eshiklar orasida 0,3 m dan kam joy qolgan', 'Floor 5: less than 0.3 m is left between the doors in bay 1', '5-й этаж: между дверями в пролёте 1 осталось меньше 0,3 м'],
  ['1-qavat: 1- va 2-oraliqdagi deraza va eshik orasida 0,3 m dan kam joy qolgan', 'Ground floor: less than 0.3 m is left between the window and the door in bays 1 and 2', '1-й этаж: между окном и дверью в пролётах 1 и 2 осталось меньше 0,3 м'],
  ['2, 10-qavat: yuk koʻtaruvchi devor ostida tayanch yoʻq', 'Floors 2 and 10: the load-bearing wall has no support below', '2-й и 10-й этажи: под несущей стеной нет опоры'],
  ['3-qavat: yuk koʻtaruvchi devor pastdagi tayanchdan 1,2 m chetda turibdi, konsol hisobi kerak', 'Floor 3: the load-bearing wall is 1.2 m off the support below, the cantilever has to be calculated', '3-й этаж: несущая стена стоит в 1,2 м от нижней опоры, консоль нужно рассчитать'],
  ['2, 3-qavat: 2 ta devor uchi hech narsaga tutashmagan', 'Floors 2 and 3: 2 wall ends do not meet anything', '2-й и 3-й этажи: свободных концов стен: 2'],
  ['4-qavat: 1 ta devor uchi hech narsaga tutashmagan', 'Floor 4: 1 wall end does not meet anything', '4-й этаж: свободных концов стен: 1'],
  ['2, 3-qavat: xona juda kichik, 1,17 m²', 'Floors 2 and 3: the room is too small, 1.17 m²', '2-й и 3-й этажи: слишком маленькая комната, 1,17 м²'],
  ['1–5-qavat: bolalar xonasi juda kichik, 1,08 m²', 'Floors 1–5: the children\'s room is too small, 1.08 m²', '1–5-й этажи: слишком маленькое помещение «Детская», 1,08 м²'],
  ['2-qavat: ikki devor orasida xona uchun joy qolmagan', 'Floor 2: no space is left for a room between two walls', '2-й этаж: между двумя стенами не осталось места для комнаты'],
  ['2-qavat: devorlar tutashmagan, xonalar hosil boʻlmaydi', 'Floor 2: the walls do not meet, so no rooms are formed', '2-й этаж: стены не сходятся, комнаты не образуются'],
  ['3-qavat: eshikning devori yoʻq', 'Floor 3: the door has no wall', '3-й этаж: у двери нет стены'],
  ['3-qavat: 2-oraliqdagi derazaning devori yoʻq', 'Floor 3: the window in bay 2 has no wall', '3-й этаж: у окна в пролёте 2 нет стены'],
  ['3-qavat: eshik devor chetiga sigʻmay qolgan', 'Floor 3: the door does not fit at the end of the wall', '3-й этаж: дверь не помещается у края стены'],
  ['4-qavat: 2-oraliqdagi deraza devor chetiga sigʻmay qolgan', 'Floor 4: the window in bay 2 does not fit at the end of the wall', '4-й этаж: окно в пролёте 2 не помещается у края стены'],
  ['3-qavat: 2-oraliqdagi deraza oʻq ustiga tushgan', 'Floor 3: the window in bay 2 lands on a grid line', '3-й этаж: окно в пролёте 2 попадает на ось'],
  ['3-qavat: eshik oʻq ustiga tushgan', 'Floor 3: the door lands on a grid line', '3-й этаж: дверь попадает на ось'],
  ['Toʻsin uchida tayanch yoʻq: ostida devor ham, ustun ham yoʻq', 'The beam end has no support: there is neither a wall nor a column below', 'У конца балки нет опоры: под ним нет ни стены, ни колонны'],
  ['Plitadagi teshik uning chetidan chiqib ketgan', 'The opening in the slab goes past its edge', 'Проём в плите выходит за её край'],
  ['2-qavat: zina joyiga sigʻmaydi', 'Floor 2: the stair does not fit in its place', '2-й этаж: лестница не помещается на своё место'],
  ['3-qavat: 2-oraliqdagi balkonning devori yoʻq', 'Floor 3: the balcony in bay 2 has no wall', '3-й этаж: у балкона в пролёте 2 нет стены'],
  ['3, 4-qavat: balkonga chiqish eshigi yoʻq', 'Floors 3 and 4: there is no door to the balcony', '3-й и 4-й этажи: нет двери на балкон'],
  ['2-qavat: terrasaga chiqish eshigi yoʻq', 'Floor 2: there is no door to the terrace', '2-й этаж: нет двери на террасу'],
  ['3-qavat: oʻqi oʻchirilgan devor eski joyida qoldi', 'Floor 3: the wall stayed in place after its grid line was deleted', '3-й этаж: ось удалена, стена осталась на прежнем месте'],
  ['2–5-qavat: devor uchi eshikka tushib qolgan', 'Floors 2–5: a wall end lands on a door', '2–5-й этажи: конец стены попадает на дверь'],
  ['2–5-qavat: devor uchi 3-oraliqdagi derazaga tushib qolgan', 'Floors 2–5: a wall end lands on the window in bay 3', '2–5-й этажи: конец стены попадает на окно в пролёте 3'],
  ['2, 5–9-qavat: divan xonaga sigʻmay qoldi', 'Floors 2 and 5–9: sofa no longer fits in the room', '2-й и 5–9-й этажи: диван больше не помещается в комнату'],
  ['2, 5–9-qavat, yotoqxona: divan eshik oldini toʻsgan', 'Floors 2 and 5–9, bedroom: sofa blocks the door', '2-й и 5–9-й этажи, спальня: диван загораживает дверь'],
  ['10–15-qavat: lift oldida 0,9 m joy qolgan, kamida 2,1 m kerak', 'Floors 10–15: 0.9 m left in front of the lift, at least 2.1 m needed', '10–15-й этажи: перед объектом «Лифт» осталось 0,9 м, нужно минимум 2,1 м'],
  ['Lift oldida 0,9 m joy qolgan, kamida 2,1 m kerak', '0.9 m left in front of the lift, at least 2.1 m needed', 'Перед объектом «Лифт» осталось 0,9 м, нужно минимум 2,1 м'],
  ['5–9-qavat: lift devor ustiga tushgan', 'Floors 5–9: the lift lands on a wall', '5–9-й этажи: лифт попадает на стену'],
  ['1-qavat: ikki marshli zina eshikni toʻsib qoʻygan', 'Ground floor: the two-flight stair blocks a door', '1-й этаж: двухмаршевая лестница закрывает дверь'],
  ['10–15-qavat: lift shaxtasi yashash xonasiga (yotoqxona) yopishgan, bunga yoʻl qoʻyilmaydi', 'Floors 10–15: the lift shaft touches a living room (bedroom), which is not allowed', '10–15-й этажи: шахта лифта примыкает к жилой комнате (спальня), это не допускается'],
  ['1 ta kamchilik', '1 issue', '1 замечание'], ['3 ta kamchilik', '3 issues', 'Замечаний: 3'], ['1 ta ogohlantirish. Koʻrish', '1 warning. View', 'Предупреждений: 1. Показать'],
  ['5–15-qavat: chap yon tomoni 6 → 2,4 m ichkarida, ustida terrassa', 'Floors 5–15: left side: setback 6 → 2.4 m, terrace on top', '5–15-й этажи: левая сторона: отступ 6 → 2,4 м, сверху терраса'],
  ['Hojatxona', 'Toilet', 'Туалет'], ['Velosiped xonasi', 'Bicycle room', 'Велосипедная'], ['Oshxona plitasi', 'Cooker', 'Кухонная плита'],
];

for (const til of ['en', 'ru']) describe(`Binokor tarjimada: ${til}`, () => {
  const J: Hisob = yukla(til);
  it('misol buyruqlar tarjimasi ham xuddi shu ishni qiladi', () => {
    const farq = J(`BYR.MISOL.map(m => { const t = TIL.t(m), o = { nQ: 9 }, a = BYR.oqi(m, o) || UG.oqi(m), b = BYR.oqi(t, o) || UG.oqi(t), y = r => r && [r.j ? r.j.b : r.b, r.nom].join('/');
      return a ? (JSON.stringify(a) === JSON.stringify(b) ? null : [t, a, b]) : (y(KTB.qidir(m, 1)[0]) === y(KTB.qidir(t, 1)[0]) && KTB.qidir(t, 1)[0] ? null : [t, y(KTB.qidir(m, 1)[0]), y(KTB.qidir(t, 1)[0])]); }).filter(Boolean)`);
    expect(farq).toEqual([]);
  });
  it('uslub gapi: taklif qilingan gap tarjimasi ham xuddi shu uslubni qiladi, variantlar oynasi va xabarlari tarjima qilingan', () => {
    const [farq, soni, yoq] = J(`(() => { TIL.yoqlar.clear(); let n = 0; const t = s => { n++; return TIL.t(s); }, och = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), farq = [];
      const sahifa = h => h.replace(/<[^>]*>/g, '\\n').split('\\n').concat([...h.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map(m => m[1])).map(s => och(s).trim()).filter(s => /[a-z]/i.test(s)).forEach(t), S0 = OQ.yasa({ qavat: 5 }), S1 = OQ.yasa({ qavat: 13 });
      Object.keys(UG.USLUB).forEach(k => { const g = UG.gapi(k), x = UG.oqi(g), y = UG.oqi(t(g)); if (!x || !y || x.k !== k || y.k !== k || y.kor || y.fasad) farq.push([g, TIL.t(g), y]);
        [S0, S1].forEach(S => { const V = UG.variantlar(k, S), b = { k, nom: UG.USLUB[k].nom }; V.forEach((v, i) => { const T = UG.qur(S, v); t(UG.matn(b, v)); sahifa(PN.chiz({ S: T, uch: true, E: { bolim: 'fasad', ich: {}, tab: '3d', f: 'K', q: 2, sel: null, uslub: { b, V, i, S0: S, S: T } } })); }); sahifa(PN.chiz({ S, uch: true, E: { bolim: 'fasad', ich: {}, tab: '3d', f: 'K', q: 2, sel: null, uslub: { b, V, i: -1, S0: S, S } } })); }); });
      ['Gapning hammasini tushunmadim. Shuni qila olaman:', 'Bu uslub hozirgi binoga tushmaydi', 'Avval uslubini ayting, masalan: binoni zamonaviy uslubda yasa', 'Fasad: Shamol'].concat(Object.keys(BP.TOM).map(x => 'Tom: ' + BP.TOM[x].nom.toLowerCase())).forEach(t); return [farq, n, [...TIL.yoqlar]]; })()`);
    expect(farq).toEqual([]); expect(soni).toBeGreaterThan(300); expect(yoq).toEqual([]);
  }, 60_000);
  it('katalog qidiruvi sahifada koʻringan nomni topadi', () => {
    // bitta joyga olib boradigan ikki qatordan bittasi chiqadi, shuning uchun nomi yoki olib boradigan joyi bir xil boʻlsa yetadi
    const yoq = J(`(() => { const joy = r => { const j = r.j || r; return r.m && !r.j ? r.m : [j.tab || j.b, j.ich, j.t].join('|'); };
      return [...new Set(${NOMLAR})].filter(n => { const a = KTB.qidir(n, 400).find(r => r.nom === n); return a && !KTB.qidir(TIL.t(n), 400).some(r => r.nom === n || joy(r) === joy(a)); }).map(n => [n, TIL.t(n)]); })()`);
    expect(yoq).toEqual([]);
  });
  it('oshxona plitasi orayopma plitasi bilan adashmaydi, «plita» deb qidirilsa ham birinchi chiqadi', () => {
    expect(J(`TIL.t(JZ.TUR.plita.nom)`)).toBe(til === 'en' ? 'Cooker' : 'Кухонная плита'); expect(J(`['plita', ${til === 'en' ? "'cooker'" : "'кухонная плита'"}].map(s => (KTB.qidir(s, 1)[0] || {}).nom)`)).toEqual(['Oshxona plitasi', 'Oshxona plitasi']);
  });
  it('oʻzbekcha nom tarjima qilingan sahifada ham topiladi', () => { expect(J(`KTB.qidir('eshik', 1).length`)).toBe(1); });
  it('har sozlamaning nomi va qiymati tarjima qilingan', () => {
    const [soni, yoq] = J(`(() => { TIL.yoqlar.clear(); let n = 0; const past = s => String(s).toLowerCase(), t = s => { n++; TIL.t(s); };
      const bir = P => { for (const X of Object.values(P || {})) { if (!X || !X.nom) continue; const a = past(X.nom); [a, a + ' 1,2 m', a + ' 5 → 7 mm', a + ' asliga qaytdi'].forEach(t); for (const v of Object.values(X.tanlov || {})) if (v && v.nom) [a + ' ' + past(v.nom), past(v.nom)].forEach(t); } };
      bir(BP.XOS); Object.values(MD.TUR).forEach(m => bir(m.p)); Object.values(FU.royxat).forEach(R => Object.values(R).forEach(m => bir(m && m.p))); bir(TM.P); Object.values(KF.TUR).forEach(m => bir(m.p)); return [n, [...TIL.yoqlar]]; })()`);
    expect(soni).toBeGreaterThan(1000); expect(yoq).toEqual([]);
  });
  it('qismli fasad: panel yozuvlari, tarix soʻzlari va rad javoblari tarjima qilingan', () => {
    const [soni, yoq] = J(`(() => { TIL.yoqlar.clear(); let n = 0; const t = s => { n++; TIL.t(s); }, op = (S, ...L) => L.reduce((A, o) => BP.apply(A, o), S), FK = (L, q) => ({ a: 'fasadT', r: { uslub: 'karkas', qism: L.map(t => t && { t }) }, ...(q ? { qism: q } : {}) });
      const och = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), S0 = op(BP.sample(), { a: 'qavat', n: 15 }), S1 = op(S0, FK(['ramka', 'katak', null], [5, 10])), S2 = op(S0, FK(['bukla', null, 'bukla'], [5, 10]));
      const E = o => Object.assign({ bolim: 'fasad', ich: { fasad: 'uslub' }, tab: '3d', f: 'K', q: 3, sel: null }, o), joyda = (S, bolim, q) => { const J = BP.joy(S, 'K', q, 1), x = BP.qiyofa(J.S, J.I, q, J.b); return PN.chiz({ S, E: E({ bolim, ich: {}, sel: { t: 'katak', f: 'K', q, o: 1, q1: q, o1: 1 } }), N: { f: 'K', q: [q, q], o: [1, 1], qamrov: 'joy' }, x, d: null, bor: false, ogoh: [], chegara: [0, 0], hajm: 0 }); };
      const sahifa = h => h.replace(/<[^>]*>/g, '\\n').split('\\n').concat([...h.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map(m => m[1])).map(s => och(s).trim()).filter(s => /[a-z]/i.test(s)).forEach(t);
      sahifa(PN.chiz({ S: S0, E: E() })); for (const q of ['0', '1', '2']) [S1, S2].forEach(S => sahifa(PN.chiz({ S, E: E({ ich: { fasad: 'uslub', qism: q } }) }))); ['qoplama', 'deraza', 'balkon', 'element', 'hajm'].forEach(b => sahifa(joyda(S1, b, 6))); ['fasad', 'qoplama'].forEach(b => t(PN.qiymat(b, S1, { f: 'K', q: 3 })));
      const soz = (S, o) => { try { t(BP.soz(S, o, BP.apply(S, o))); } catch (e) { t(e.message); } }; soz(S0, FK(['ramka', 'katak', 'bukla'], [5, 10])); soz(S0, FK(['ramka'], [])); [[], [6], [6, 9], [4, 8, 12]].forEach(q => soz(S1, { a: 'qism', q })); soz(S1, { a: 'fasadT', r: null }); soz(S1, FK(['ramka', null, null]));
      Object.keys(KF.TUR).forEach(k => { const P = KF.TUR[k].p, S = op(S0, FK([k, null, null], [5, 10])); soz(S1, FK(['ramka', 'katak', k])); Object.keys(P).forEach(m => (P[m].tanlov ? Object.keys(P[m].tanlov) : [P[m].a, P[m].b]).forEach(v => { const r = { uslub: 'karkas', qism: [{ t: k, [m]: v }, null, null] }; soz(S, { a: 'fasadT', r }); if (m === 'rang') t(KF.qopi(BP.apply(S, { a: 'fasadT', r }), 2).nom); }));
        [{ a: 'chiqiq', f: 'K', o: [1, 1], d: 3000 }, { a: 'katak', f: 'K', q: [3, 3], o: [1, 1], k: 'balkon' }].forEach(o => soz(S, o)); soz(op(S0, FK([k], [])), { a: 'uslub', id: 'x' }); });
      soz(op(S0, { a: 'chiqiq', f: 'K', o: [1, 1], d: 3000 }), FK(['ramka'])); soz(op(S0, { a: 'chekin', t: 'burchak' }), FK(['ramka'])); return [n, [...TIL.yoqlar]]; })()`);
    expect(soni).toBeGreaterThan(300); expect(yoq).toEqual([]);
  });
  it('yoziladigan maydondagi oʻnli kasr sahifa tilida: inglizchada nuqta, ruschada vergul', () => {
    const L: string[] = J(`(() => { const S = OQ.yasa({ x: [5700, 6000, 6300], y: [6150, 6000], qavat: 5, h1: 3600, h: 3150 });
      const N = { f: 'K', q: [2, null], o: null, m: '', qamrov: 'fasad', kop: true }, chiz = o => PN.chiz({ S, E: Object.assign({ bolim: 'bino', ich: {}, tab: '3d', f: 'K', q: 3, sel: null }, o), N, c: null, x: BP.BOSH, chegara: [0, 0], hajm: 0, ogoh: [] });
      return [chiz(), chiz({ bolim: 'oqlar', tab: 'reja' })].flatMap(h => [...h.matchAll(/<input[^>]*? value="([^"]*)"/g)].map(m => m[1])).concat(OL.yoz({ bir: 'm', v: 3150 }), OL.yoz({ bir: 'm²', v: 14.25 }), PN.BIR.m(3150), PN.BIR['°'](7.5)).filter(v => /\\d[.,]\\d/.test(v)); })()`);
    expect(L.length).toBeGreaterThan(5); expect(L.filter(v => (til === 'en' ? /\d,\d/ : /\d\.\d/).test(v))).toEqual([]);
  });
  it('ogohlantirishlar: har sababi qavati, xonasi va oraligʻi bilan toʻgʻri gap boʻlib chiqadi', () => {
    const t = (s: string): string => J(`TIL.t(${JSON.stringify(s)})`), kut = til === 'en' ? 1 : 2;
    expect(OGOH.map(z => [z[0], t(z[0])]).filter((z, i) => z[1] !== OGOH[i][kut])).toEqual([]);
  });
  // tarjimasi yoʻq matn bir marta roʻyxatga tushadi, qayta kelsa jim oʻtadi: shuning uchun bu ikki sinov toza sahifada
  it('ogohlantirishlar: yadroning hamma xabari, har jihoz, zina va xona nomi bilan tarjima qilingan', () => {
    const [soni, yoq] = (yukla(til) as Hisob)(`(() => { TIL.yoqlar.clear(); let n = 0; const t = s => { n++; TIL.t(s); }, past = s => s.toLowerCase(); ${JSON.stringify(YADRO.flatMap((z: [string, string[], string[]]) => z[2]))}.forEach(t);
      const X = Object.keys(BP.VAZIFA).flatMap(k => [].concat(BP.VAZIFA[k])).map(v => typeof v === 'string' ? v : v && v.nom).filter(Boolean); X.forEach(x => t(\`2, 5–9-qavat: \${past(x)} juda kichik, 1,5 m²\`));
      Object.values(JZ.TUR).forEach((T, i) => { const j = past(T.nom), x = past(X[i % X.length]); t(\`2, 5–9-qavat: \${j} xonaga sigʻmay qoldi\`); t(\`10–15-qavat, \${x}: \${j} eshik oldini toʻsgan\`); });
      Object.values(ZN.TUR).forEach(T => { const z = past(T.nom); t(\`5–9-qavat: \${z} devor ustiga tushgan\`); t(\`2, 5–9-qavat: \${z} eshikni toʻsib qoʻygan\`); t(\`5–9-qavat: \${z} oldida 0,9 m joy qolgan, kamida 2,1 m kerak\`); });
      ['ikki', 'bir'].forEach(q => t(\`2, 5–9-qavat, oshxona: jihoz \${q} qator turganda eni kamida 2,2 m boʻladi, hozir 1,9 m (ShNQ 2.08.01-24, 39-band)\`)); return [n, [...TIL.yoqlar]]; })()`);
    expect(soni).toBeGreaterThan(200); expect(yoq).toEqual([]);
  });
  it('dastur oʻzi qoʻyadigan xona nomlari tarjima qilingan: namuna bino, uch qismli minora, Master rejadan kelgan seksiya', () => {
    const K: Hisob = yukla(til); K(readFileSync('public/binokor/minora.js', 'utf8'));
    const [soni, yoq] = K(`(() => { TIL.yoqlar.clear(); const N = new Set(['Zinaxona', 'Yoʻlak', 'Kirish zali', '2 xonali kvartira', 'Kvartira']); [BP.sample(), BP.turlar(BP.yangila(JSON.parse(JSON.stringify(MINORA_M))))].forEach(S => QM.rejalar(S).forEach(T => ['L1', 'L2'].forEach(l => BP.xonalar(T.M, l).forEach(r => r.name && N.add(r.name))))); N.forEach(n => TIL.t(n)); return [N.size, [...TIL.yoqlar]]; })()`);
    expect(soni).toBeGreaterThan(15); expect(yoq).toEqual([]);
  });
  it('bino qismlari: «Hajm» va «Reja» yozuvlari, tarix soʻzlari va rad javoblari tarjima qilingan', () => {
    const [soni, yoq] = J(`(() => { TIL.yoqlar.clear(); let n = 0; const t = s => { n++; TIL.t(s); }, op = (S, ...L) => L.reduce((A, o) => BP.apply(A, o), S), Q = (...q) => ({ a: 'qism', q }), hj = (f, q, d, z) => Object.assign({ a: 'chekin', f, q, d }, z);
      const och = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), sahifa = h => h.replace(/<[^>]*>/g, '\\n').split('\\n').concat([...h.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map(m => m[1])).map(s => och(s).trim()).filter(s => /[a-z]/i.test(s)).forEach(t);
      const V = qavat => OQ.yasa({ x: [6000, 6000, 6000], y: [6000, 6000], qavat, h1: 3600, h: 3150 }), S0 = V(15), S1 = op(S0, { a: 'chekin', t: 'uch' }), S2 = op(S1, { a: 'fasadT', r: { uslub: 'karkas', qism: [{ t: 'ramka' }, { t: 'katak' }, { t: 'bukla' }] } }), S3 = op(V(7), { a: 'chekin', t: 'uch' }), S4 = op(S1, hj('K', 13, 1600)), S5 = op(S1, Q(4, 7, 10, 13)), D = op(S0, { a: 'kon', tz: 'devor' });
      const E = o => Object.assign({ bolim: 'hajm', ich: {}, tab: '3d', f: 'K', q: 3, sel: null }, o), N = { f: 'K', q: [2, null], o: null, m: '', qamrov: 'fasad', kop: true }, chiz = (S, o, z) => sahifa(PN.chiz(Object.assign({ S, E: E(o), N, c: null, x: BP.BOSH, chegara: [0, 0], hajm: 0, ogoh: BP.ogohlar ? BP.ogohlar(S) : [] }, z)));
      for (const S of [S0, S1, S2, S3, S4, S5, D]) { [0, 1, 2, 3].forEach(i => chiz(S, { ich: { qism: i } })); t(PN.qiymat('hajm', S, {})); chiz(S, { bolim: 'oqlar', tab: 'reja' }); const sel = { t: 'katak', f: 'K', q: 14, o: 1, q1: 14, o1: 1 }; chiz(S, { sel, f: 'K', q: 14 }, { N: { f: 'K', q: [14, 14], o: [1, 1], m: '', qamrov: 'joy', kop: false } }); }
      const soz = (S, o) => { let T; try { T = BP.apply(S, o); t(BP.soz(S, o, T)); } catch (e) { t(e.message); } return T; };
      [[], [1], [6], [16], [3, 5, 7, 9, 11], [6, 11], [5]].forEach(q => { soz(S0, Q(...q)); soz(S1, Q(...q)); soz(S1, Object.assign(Q(...q), { tekis: 1 })); }); for (const S of [S0, S1, S3, S5, D, V(4)]) { ['uch', 'penthaus', 'pogona'].forEach(k => soz(S, { a: 'chekin', t: k })); soz(S, { a: 'chekin-' }); soz(S, { a: 'chekin-', f: 'K' }); }
      for (const S of [S1, S2, S5, D]) for (const f of ['K', 'H', 'O', 'C']) for (const q of [1, 5, 10, 12]) for (const d of [-900, -400, -1800, -2400, 0, 300, 1200, 2600, 9000]) soz(S, hj(f, q, d)); soz(S0, hj('K', 1, -1500)); soz(S0, hj('K', 5, -800)); ['terrassa', 'yashil', 'tom', 'x'].forEach(ust => soz(S1, { a: 'chekin', q: 5, d: { C: 2400 }, ust }));
      for (const S of [op(S0, Q(5, 10)), S1]) for (const j of [1, 2, 3, 4]) for (const oz of [1, 0]) soz(S, { a: 'qismR', j, oz }); const R = op(S0, Q(5, 10), { a: 'qismR', j: 2, oz: 1 }); [{ a: 'devor+', p: [6000, 0], r: [6000, 12000], l: 'L2', qism: 2 }, { a: 'zina+', t: 'lift', x: 3000, y: 3000, r: 0, qism: 2 }, { a: 'devor+', p: [6000, 0], r: [6000, 12000], l: 'L2', qism: 7 }].forEach(o => soz(R, o));
      for (const S of [S1, S2, S3]) [1, 2, 3].forEach(j => US.qismUsh(S, j).forEach(d => { t(d.yorliq || '0'); [-3000, -900, -300, 0, 300, 900, 3000, 40000].forEach(k => t(d.hisob(k, { px: 20 }).matn)); })); QM.tomonlar(S1, 3).concat(QM.tomonlar(S1, 2), QM.tomonlar(S1, 1)).forEach(z => t(z.R.n));
      return [n, [...TIL.yoqlar]]; })()`);
    expect(soni).toBeGreaterThan(600); expect(yoq).toEqual([]);
  });
  it('yon uchi qiya kesilgan bino: panel, tarix soʻzlari va rad javoblari tarjima qilingan', () => {
    const [soni, yoq] = J(`(() => { TIL.yoqlar.clear(); let n = 0; const t = s => { n++; TIL.t(s); }, V = () => OQ.yasa({ x: [6000, 6000, 6000, 6000, 6000], y: [6000, 6000], qavat: 5, h1: 3600, h: 3150 });
      const och = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), sahifa = h => h.replace(/<[^>]*>/g, '\\n').split('\\n').concat([...h.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map(m => m[1])).map(s => och(s).trim()).filter(s => /[a-z]/i.test(s)).forEach(t);
      const chiz = (S, o, z) => sahifa(PN.chiz(Object.assign({ S, E: Object.assign({ bolim: 'hajm', ich: {}, tab: '3d', f: 'K', q: 3, sel: null }, o), N: { f: 'K', q: [2, null], o: null, m: '', qamrov: 'fasad', kop: true }, c: null, x: BP.BOSH, chegara: [0, 0], hajm: 0, ogoh: (X => BP.tekshir(S, X, analyze(X)))(BP.expand(S)) }, z)));
      const S0 = V(), A = BP.apply(S0, { a: 'qiya', t: 'KO', x: 6000, y: 5000 }), B = BP.apply(BP.apply(S0, { a: 'qiya', t: 'KO', x: 6000 }), { a: 'qiya', t: 'HC', x: 5000 }), L = BP.apply(S0, { a: 'burchak', t: 'O' });
      for (const S of [A, B]) { chiz(S); chiz(S, { bolim: 'oqlar', tab: 'reja' }); t(PN.qiymat('hajm', S, {})); Object.values(S.fas).forEach(F => t(F.nom)); for (const f of QB.fasadlar(S)) chiz(S, { sel: { t: 'katak', f, q: 3, o: 1, q1: 3, o1: 1 }, f }, { N: { f, q: [3, 3], o: [1, 1], m: '', qamrov: 'joy', kop: false } }); }
      const soz = (S, o) => { let T; try { T = BP.apply(S, o); t(BP.soz(S, o, T)); } catch (e) { t(e.message); } }; for (const S of [S0, A, B, L, BP.apply(S0, { a: 'chekin', t: 'pogona' }), BP.sample()]) for (const k of ['KO', 'HO', 'KC', 'HC']) for (const [x, y] of [[4000, 4000], [500, 500], [1200, 1200], [29000, null], ['a', 1], [6000, null], [20000, 5000]]) soz(S, { a: 'qiya', t: k, x, ...(y ? { y } : {}) });
      soz(A, { a: 'qiya-' }); soz(A, { a: 'chekin', t: 'pogona' }); soz(A, { a: 'qism', q: [3] }); soz(A, { a: 'fasadT', r: { uslub: 'karkas', qism: [{ t: 'ramka' }] } }); return [n, [...TIL.yoqlar]]; })()`);
    expect(soni).toBeGreaterThan(300); expect(yoq).toEqual([]);
  });
});

describe('Binokor oʻzbekchada', () => {
  it('devor qatlamlari nomi sayt yozuvida: ʻ va ʼ', () => {
    const J: Hisob = yukla();
    expect(J(`(() => { const S = BP.sample(); return [...new Set(Object.keys(TYPES.wall).flatMap(t => KN.qatlam(S, t).map(l => l.m)))].filter(m => /[\\u2018\\u2019'\`]/.test(m)); })()`)).toEqual([]);
  });
});
