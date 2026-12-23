/* Jihozlar guruhi: birga surish, oʻchirish, nusxa qoʻyish, xonani nusxalash; tom va zina uchun «yaqin joy» */
export default ({ J, j, ok, rad }) => {
j(`var S0 = BP.apply(BP.apply(BP.sample(), { a: 'fasad', id: 'relyef' }), { a: 'mebH' }); var M = (S, id) => S.meb.find(m => m.id === id), X = (S, l, n) => S.meb.filter(m => m.l === l && (JZ.xonasi(S, m) || {}).n === n);
var toza = (S, L) => L.every(m => { const r = JZ.xonasi(S, m); return !!r && JZ.sigadi(r, m) && !JZ.band(S, m).length; }); var joyi = m => [m.t, m.x, m.y, m.r].join(' ');`);
/* ---------- birga surish ---------- */
j(`var A = BP.apply(S0, { a: 'mebK', ids: ['m62', 'm65'], dx: 0, dy: 300 })`);
ok('ikki jihoz birga suriladi', j(`M(A,'m62').y === M(S0,'m62').y + 300 && M(A,'m65').y === M(S0,'m65').y + 300 && M(A,'m62').x === M(S0,'m62').x`), j(`joyi(M(A,'m62')) + ' / ' + joyi(M(A,'m65'))`));
ok('boshqalari joyida', j(`S0.meb.filter(m => !['m62','m65'].includes(m.id)).every(m => M(A, m.id) === m)`));
ok('biri ikkinchisining oʻrniga surilsa ham toʻsiq emas', j(`(() => { const T = BP.apply(S0, { a: 'mebK', ids: ['m72', 'm75'], dx: 0, dy: 300 }); return toza(T, [M(T,'m72'), M(T,'m75')]) && M(T,'m72').y === M(S0,'m72').y + 300; })()`));
rad('devorga kirmaydi', () => J(`BP.apply(S0, { a: 'mebK', ids: ['m62', 'm65'], dx: -3000, dy: 0 })`), /devor|joy|xona/i);
ok('yozuvi', j(`BP.soz(S0, { a: 'mebK', ids: ['m62', 'm65'], dx: 0, dy: 300 }, A)`) === '2 ta jihoz surildi', j(`BP.soz(S0, { a: 'mebK', ids: ['m62', 'm65'], dx: 0, dy: 300 }, A)`));
/* ---------- birga oʻchirish ---------- */
j(`var B = BP.apply(S0, { a: 'meb-', ids: ['m62', 'm65', 'm63'] })`);
ok('bir nechtasi birga oʻchadi', j(`B.meb.length === S0.meb.length - 3 && !M(B,'m62')`));
ok('oʻchirish yozuvi', j(`BP.soz(S0, { a: 'meb-', ids: ['m62', 'm65', 'm63'] }, B)`) === '3 ta jihoz olib tashlandi', j(`BP.soz(S0, { a: 'meb-', ids: ['m62', 'm65', 'm63'] }, B)`));
/* ---------- nusxa: bir yoki bir nechta jihoz ---------- */
j(`var n1 = JZ.nusxaOl(S0, ['m62']), n3 = JZ.nusxaOl(S0, ['m66','m67','m68','m69','m70','m71','m72'])`);
ok('bitta jihoz nusxasi', j(`n1.t === 'jihoz' && n1.J.length === 1 && n1.J[0].t === 'ish' && n1.nom === 'yozuv stoli'`), j(`JSON.stringify(n1)`));
ok('guruh nusxasi', j(`n3.J.length === 7 && n3.nom === '7 ta jihoz'`), j(`n3.nom`));
j(`var C = BP.apply(S0, { a: 'mebQ', l: 'L2', x: 3000, y: 8000, J: n1.J })`);
ok('bosilgan joyga qoʻyiladi', j(`C.meb.length === S0.meb.length + 1 && (JZ.xonasi(C, C.meb[C.meb.length - 1]) || {}).n === 12 && toza(C, [C.meb[C.meb.length - 1]])`), j(`joyi(C.meb[C.meb.length - 1])`));
ok('id takrorlanmaydi', j(`new Set(C.meb.map(m => m.id)).size === C.meb.length`));
j(`var D = BP.apply(BP.apply(S0, { a: 'meb-', l: 'L2', xona: 6 }), { a: 'mebQ', l: 'L2', x: 16900, y: 2300, J: n3.J })`);
ok('oshxona guruhi boshqa oshxonaga butunligicha tushadi', j(`X(D,'L2',6).length === 7 && toza(D, X(D,'L2',6))`), j(`X(D,'L2',6).map(joyi).join(' | ')`));
ok('guruh ichidagi oraliqlar saqlanadi', j(`(() => { const a = X(D,'L2',6), g = t => a.find(m => m.t === t), h = id => M(S0, id); return g('moyka').x - g('sovut').x === h('m67').x - h('m69').x && g('plita').y - g('moyka').y === h('m71').y - h('m67').y; })()`));
ok('devorga taqalgan jihozlar yana devorda', j(`X(D,'L2',6).filter(m => JZ.TUR[m.t].dv).every(m => JZ.devorda(D, m))`), j(`X(D,'L2',6).filter(m => !JZ.devorda(D, m)).map(joyi).join(' | ')`));
rad('joy boʻlmasa sababi aytiladi', () => J(`BP.apply(S0, { a: 'mebQ', l: 'L2', x: 7000, y: 2300, J: n3.J, bir: n3.bir })`), /Hammom: 7 ta jihoz uchun boʻsh joy yoʻq/);
ok('nusxa yozuvi', /oshxona/i.test(j(`BP.soz(BP.apply(S0, { a: 'meb-', l: 'L2', xona: 6 }), { a: 'mebQ', l: 'L2', x: 16900, y: 2300, J: n3.J }, D)`)) && /7 ta jihoz/.test(j(`BP.soz(S0, { a: 'mebQ', l: 'L2', x: 16900, y: 2300, J: n3.J }, D)`)), j(`BP.soz(S0, { a: 'mebQ', l: 'L2', x: 16900, y: 2300, J: n3.J }, D)`));
j(`var E = BP.apply(S0, { a: 'mebQ', l: 'L2', x: M(S0,'m62').x, y: M(S0,'m62').y, yon: 1, J: n1.J }), e1 = E.meb[E.meb.length - 1]`);
ok('yoniga takrorlash: yaqin boʻsh joyga', j(`toza(E, [e1]) && (JZ.xonasi(E, e1) || {}).n === 1 && Math.hypot(e1.x - M(S0,'m62').x, e1.y - M(S0,'m62').y) < 3000`), j(`joyi(e1)`));
/* ---------- xonani nusxalash ---------- */
j(`var x1 = JZ.xonaNusxa(S0, 'L2', 12), F = BP.apply(BP.apply(S0, { a: 'meb-', l: 'L2', xona: 9 }), { a: 'mebX', l: 'L2', xona: 9, x: x1 })`);
ok('xona nusxasi', j(`x1.t === 'xona' && x1.nom === 'Yotoqxona' && x1.J.length === X(S0,'L2',12).length && x1.W === 3340 && x1.D === 5500`), j(`JSON.stringify(x1).slice(0, 300)`));
ok('ikkinchi yotoqxona xuddi shunday jihozlanadi', j(`X(F,'L2',9).length === x1.J.length && toza(F, X(F,'L2',9))`), j(`X(F,'L2',9).length + ' / ' + x1.J.length`));
ok('eshik oldi toʻsilmaydi', j(`X(F,'L2',9).every(m => !JZ.eshikda(F, m))`));
j(`var G = BP.apply(S0, { a: 'mebX', l: 'L2', xona: 9, x: x1 })`);
ok('xonadagi eski jihoz oʻrniga qoʻyiladi', j(`X(G,'L2',9).length === x1.J.length && X(G,'L2',12).length === X(S0,'L2',12).length`));
j(`var x2 = JZ.xonaNusxa(S0, 'L2', 2), O = BP.apply(S0, { a: 'mebX', l: 'L2', xona: 6, x: x2 })`);
ok('oshxona nusxasi: aks yoki burilgan holda ham sigʻadi', j(`X(O,'L2',6).length >= x2.J.length - 1 && toza(O, X(O,'L2',6))`), j(`X(O,'L2',6).length + ' / ' + x2.J.length`));
rad('hammom jihozi yotoqxonaga qoʻyilmaydi', () => J(`BP.apply(S0, { a: 'mebX', l: 'L2', xona: 9, x: JZ.xonaNusxa(S0, 'L2', 3) })`), /hammom/i);
ok('xona nusxasi yozuvi', j(`BP.soz(S0, { a: 'mebX', l: 'L2', xona: 9, x: x1 }, G)`) === 'Yotoqxona: yotoqxona jihozlari nusxasi', j(`BP.soz(S0, { a: 'mebX', l: 'L2', xona: 9, x: x1 }, G)`));
ok('oʻzining ustiga qoʻyilsa oʻzgarmaydi', j(`BP.apply(S0, { a: 'mebX', l: 'L2', xona: 12, x: x1 }) === S0`));
ok('xotiradan oʻqilgani tekshiriladi', j(`JZ.nusxaTekshir({ t: 'jihoz', J: [{ t: 'ish', x: 0, y: 0, r: 0 }, { t: 'yoqnarsa', x: 0, y: 0 }], nom: '<b>x' }).J.length`) === 1 || j(`JZ.nusxaTekshir({ t: 'jihoz', J: [{ t: 'ish', x: 0, y: 0, r: 0 }, { t: 'yoqnarsa', x: 0, y: 0 }], nom: '<b>x' }).J.length === 1`) === true);
ok('yaroqsiz nusxa — null', j(`JZ.nusxaTekshir({ t: 'jihoz', J: [] }) === null && JZ.nusxaTekshir(null) === null && JZ.nusxaTekshir({ t: 'xona', J: 5 }) === null`));
/* ---------- tom va zina ---------- */
j(`var T0 = BP.apply(S0, { a: 'tomel+', t: 'gulzor' }), g = TM.el(T0)[0], T1 = BP.apply(T0, { a: 'tomel+', t: 'gulzor', x: g.x, y: g.y, r: g.r, yaqin: 1 }), g2 = TM.el(T1)[1]`);
ok('band joy koʻrsatilsa, eng yaqin boʻsh joyga tushadi', j(`!!g2 && !TM.sabab(T1, g2) && Math.hypot(g2.x - g.x, g2.y - g.y) < 4000 && Math.hypot(g2.x - g.x, g2.y - g.y) > 500`), j(`JSON.stringify([g, g2])`));
j(`var z1 = ZN.yad(S0)[0], Z = BP.apply(S0, { a: 'zina+', t: z1.t, x: 16000, y: 8000, yaqin: 1 })`);
ok('zina nusxasi eng yaqin mumkin joyga', j(`ZN.yad(Z).length === ZN.yad(S0).length + 1`), j(`JSON.stringify(ZN.yad(Z))`));
};
