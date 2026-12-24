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
/* ---------- «Г» shaklidagi xona, umumiy yoʻlak, velosiped xonasi ---------- */
j(`var L0 = OQ.yasa({ x: [6000, 6000], y: [6000, 6000], qavat: 5, h1: 3000, h: 3000, bir: 1, W: [[6000, 0, 6000, 12000, 'M200'], [0, 6000, 12000, 6000, 'M200'], [3600, 3800, 6000, 3800, 'P120'], [3600, 3800, 3600, 6000, 'P120']], D: [[1800, 6000, 900], [6000, 4900, 700], [9000, 6000, 900], [6000, 9000, 900]], Z: [[1500, 2000, 'Mehmonxona'], [4800, 4900, 'Hammom'], [9000, 3000, 'Yotoqxona'], [3000, 9000, 'Yoʻlak'], [9000, 9000, 'Velosiped xonasi']] });
var XN = (S, nom) => JZ.xonalar(S, 'L2').find(r => r.name === nom), JH = (S, nom, v) => JL.jihozla(S, 'L2', XN(S, nom), v || 0).map(m => m.t);`);
ok('qoʻshni xonaning eshigi «Г» shaklidagi xonani boʻsh qoldirmaydi', j(`JH(L0, 'Mehmonxona').includes('divan') || JH(L0, 'Mehmonxona').includes('bdivan')`) === true, j(`JH(L0, 'Mehmonxona').join(' ')`));
ok('uning oʻz eshigi oldi boʻsh qoladi', j(`JZ.tekshir(BP.apply(L0, { a: 'mebH' })).map(t => t.matn).join(' | ')`) === '', j(`JZ.tekshir(BP.apply(L0, { a: 'mebH' })).map(t => t.matn).join(' | ')`));
ok('gilam ham eshik oldiga tushmaydi', j(`[0, 1, 2, 3].every(v => { const S = BP.apply(S0, { a: 'mebH', v }); return !JZ.tekshir(S).some(t => /gilam/.test(t.matn)); })`) === true, j(`[0, 1, 2, 3].map(v => JZ.tekshir(BP.apply(S0, { a: 'mebH', v })).map(t => t.matn).join(', ')).join(' | ')`));
ok('velosiped xonasiga tirgaklar qoʻyiladi', j(`JH(L0, 'Velosiped xonasi').filter(t => t === 'velot').length`) >= 3, j(`JH(L0, 'Velosiped xonasi').join(' ')`));
ok('hamma xona jihozlanganda umumiy yoʻlakka kiyim ilgich qoʻyilmaydi', j(`X(BP.apply(L0, { a: 'mebH' }), 'L2', XN(L0, 'Yoʻlak').n).length`) === 0, j(`X(BP.apply(L0, { a: 'mebH' }), 'L2', XN(L0, 'Yoʻlak').n).map(m => m.t).join(' ')`));
/* ---------- xona ichidagi ustun va lift oldi ---------- */
j(`var UJ = S => (KN.sinch(S) || { U: [] }).U.map(u => ({ x0: u.p.x - 200, x1: u.p.x + 200, y0: u.p.y - 200, y1: u.p.y + 200 })), TEG = (S, Z) => S.meb.filter(m => { const b = JZ.quti(m); return !JZ.TUR[m.t].yer && Z.some(u => Math.min(u.x1, b.x1) - Math.max(u.x0, b.x0) > 20 && Math.min(u.y1, b.y1) - Math.max(u.y0, b.y0) > 20); }).map(m => m.t);
var H0 = OQ.yasa({ x: [6000, 6000], y: [6000, 6000], qavat: 9, h1: 3000, h: 3000, bir: 1, tz: 'tosinsiz', Z: [[2000, 2000, 'Ofis']] }), H1 = BP.apply(H0, { a: 'mebH', l: 'L2' });`);
ok('zal oʻrtasidagi ustunga mebel kirmaydi', j(`UJ(H1).length === 9 && H1.meb.length > 4 && TEG(H1, UJ(H1).filter(u => u.x0 > 3000 && u.x1 < 9000 && u.y0 > 3000 && u.y1 < 9000)).length`) === 0, j(`UJ(H1).length + ' ustun, ' + H1.meb.length + ' jihoz: ' + TEG(H1, UJ(H1)).join(' ')`));
j(`var OS = [{ a: 'qism', q: [5] }, { a: 'chekin', q: 5, d: { K: -800, H: -800, O: -800, C: -800 } }].reduce((S, op) => BP.apply(S, op), OQ.yasa({ x: [6000, 6000], y: [6000, 6000], qavat: 9, h1: 3000, h: 3000, tz: 'tosinsiz', Z: [[2000, 2000, 'Oshxona']] })), O2 = BP.apply(OS, { a: 'mebH', l: 'L2', qism: 2 }), OM = QM.model(O2, 2);`);
ok('osilib chiqqan qavatda oshxona qatori ustundan qochadi', j(`OM.meb.filter(m => m.l === 'L2').length > 4 && TEG(OM, UJ(OM)).length`) === 0, j(`OM.meb.length + ' jihoz: ' + TEG(OM, UJ(OM)).join(' ')`));
j(`var LF = BP.apply(OQ.yasa({ x: [6000, 6000], y: [6000, 6000], qavat: 9, h1: 3000, h: 3000, bir: 1, W: [[0, 6000, 12000, 6000, 'M200']], D: [[1800, 6000, 900]], Z: [[3000, 3000, 'Kirish zali'], [3000, 9000, 'Ofis']] }), { a: 'zina+', t: 'lift', x: 1200, y: 1300, r: 0, yuk: 630 }), L1 = BP.apply(LF, { a: 'mebH', l: 'L2' });`);
ok('lift eshigi oldi boʻsh qoladi', j(`ZN.yad(L1).length === 1 && L1.meb.length > 6 && TEG(L1, ZN.yad(L1).map(y => ZN.oq(y, -550, 550, ZN.olch(L1, y).d / 2, ZN.olch(L1, y).d / 2 + 1500))).length`) === 0, j(`ZN.yad(L1).length + ' lift, ' + L1.meb.length + ' jihoz: ' + TEG(L1, ZN.yad(L1).map(y => ZN.oq(y, -550, 550, ZN.olch(L1, y).d / 2, ZN.olch(L1, y).d / 2 + 1500))).join(' ')`));
};
