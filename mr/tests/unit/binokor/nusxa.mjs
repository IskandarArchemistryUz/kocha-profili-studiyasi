/* Nusxa (nusxa.js): xotiraga olish, qoʻyish va yoniga takrorlash */
export default ({ J, j, ok, rad }) => {
j(`var S0 = BP.apply(BP.apply(BP.sample(), { a: 'fasad', id: 'relyef' }), { a: 'mebH' });
var tk = (S, f, q, o) => { const I = BP.fasInfo(S, f, BP.guruh(q)), b = I.bays[o - 1], k = BP.katak(S, I, q, b).k, d = BP.olchov(S, I, q, b); return [k, d && d.id, d && d.w, d && d.h].join(' '); };
var qoy = (S, x, J) => { const R = NX.qoy(S, x, J), T = R.L.reduce((a, op) => BP.apply(a, op), S); return { S: T, sel: R.sel(T), L: R.L }; }; var kat = (f, q, o, q1 = q, o1 = o) => ({ t: 'katak', f, q: [q, q1], o: [o, o1] });`);
/* fasad joylari */
ok('bitta joy olinadi', j(`(() => { const x = NX.ol(S0, kat('K', 3, 2)); return x.t === 'katak' && x.w === 1 && x.h === 1 && /balkon/i.test(x.nom); })()`), j(`JSON.stringify(NX.ol(S0, kat('K', 3, 2)))`));
ok('boshqa joyga qoʻyiladi va oʻsha joy tanlanadi', j(`(() => { const r = qoy(S0, NX.ol(S0, kat('K', 3, 2)), kat('K', 5, 4)); return tk(r.S, 'K', 5, 4) === tk(S0, 'K', 3, 2) && r.sel.t === 'katak' && r.sel.q === 5 && r.sel.o === 4 && r.sel.q1 === 5 && r.sel.o1 === 4; })()`), j(`JSON.stringify(qoy(S0, NX.ol(S0, kat('K', 3, 2)), kat('K', 5, 4)).sel)`));
ok('2 × 2 nusxa bitta joyga qoʻyilsa, 2 × 2 joy tanlanadi', j(`(() => { const s = qoy(S0, NX.ol(S0, kat('K', 3, 1, 4, 2)), kat('K', 5, 4)).sel; return [s.q, s.q1, s.o, s.o1].join() === '5,6,4,5'; })()`), j(`JSON.stringify(qoy(S0, NX.ol(S0, kat('K', 3, 1, 4, 2)), kat('K', 5, 4)).sel)`));
ok('chetdan oshgan qismi tanlovga kirmaydi', j(`(() => { const s = qoy(S0, NX.ol(S0, kat('K', 3, 1, 4, 2)), kat('K', 7, 6)).sel; return [s.q, s.q1, s.o, s.o1].join() === '7,7,6,6'; })()`), j(`JSON.stringify(qoy(S0, NX.ol(S0, kat('K', 3, 1, 4, 2)), kat('K', 7, 6)).sel)`));
ok('bir nechta joyga birdan', j(`(() => { const r = qoy(S0, NX.ol(S0, kat('K', 3, 2)), Object.assign(kat('K', 5, 4), { L: [{ f: 'O', q: [4, 4], o: [2, 2] }] })); return tk(r.S, 'K', 5, 4).startsWith('balkon') && tk(r.S, 'O', 4, 2).startsWith('balkon') && r.L.length === 1 && r.sel.L && r.sel.L.length === 1; })()`), j(`JSON.stringify(qoy(S0, NX.ol(S0, kat('K', 3, 2)), Object.assign(kat('K', 5, 4), { L: [{ f: 'O', q: [4, 4], o: [2, 2] }] })).sel)`));
ok('butun qavat', j(`(() => { const x = NX.ol(S0, { t: 'katak', f: 'K', q: [3, 3], o: null }), r = qoy(S0, x, kat('K', 6, 2)); return x.tola === 1 && r.sel.q === 6 && r.sel.o === 1 && r.sel.o1 === 6; })()`), j(`JSON.stringify(NX.ol(S0, { t: 'katak', f: 'K', q: [3, 3], o: null }).nom)`));
/* yoniga takrorlash */
j(`var yon = (S, M) => { const y = NX.yon(S, M); return qoy(S, y.x, y.J); };`);
ok('yoniga: oʻngdagi joyga', j(`(() => { const r = yon(S0, kat('K', 3, 2)); return tk(r.S, 'K', 3, 3) === tk(S0, 'K', 3, 2) && r.sel.o === 3; })()`), j(`JSON.stringify(yon(S0, kat('K', 3, 2)).sel)`));
ok('ketma-ket ikki marta', j(`(() => { const a = yon(S0, kat('K', 3, 2)), b = yon(a.S, kat('K', a.sel.q, a.sel.o)); return b.sel.o === 4 && tk(b.S, 'K', 3, 4).startsWith('balkon'); })()`));
rad('oxirgi oraliqda', `yon(S0, kat('K', 3, 6))`, /oʻngda|oʻng tomonda/i);
ok('butun qavat tepasiga', j(`(() => { const r = yon(BP.apply(S0, { a: 'katak', f: 'K', q: [3, 3], o: [1, 1], k: 'balkon' }), { t: 'katak', f: 'K', q: [3, 3], o: null }); return r.sel.q === 4 && r.sel.o1 === 6 && tk(r.S, 'K', 4, 1).startsWith('balkon'); })()`), j(`JSON.stringify(yon(S0, { t: 'katak', f: 'K', q: [3, 3], o: null }).sel)`));
rad('oxirgi qavatda', `yon(S0, { t: 'katak', f: 'K', q: [7, 7], o: null })`, /tepada/i);
/* oldinga chiqqan qism */
j(`var S1 = BP.apply(S0, { a: 'chiqiq', f: 'K', o: [1, 1], d: 3000, ust: 'terrassa' }); var ch = S => BP.chiqlar(S, 'K').map(c => c.o0 + '-' + c.o1 + ':' + c.d + ':' + c.ust).join(' ');`);
ok('chiqqan qism olinadi', j(`(() => { const x = NX.ol(S1, { t: 'chiq', f: 'K', o: 1 }); return x.t === 'chiq' && x.d === 3000 && x.ust === 'terrassa' && x.n === 1; })()`), j(`JSON.stringify(NX.ol(S1, { t: 'chiq', f: 'K', o: 1 }))`));
ok('1-qavatning boshqa joyiga qoʻyiladi', j(`(() => { const r = qoy(S1, NX.ol(S1, { t: 'chiq', f: 'K', o: 1 }), kat('K', 1, 5)); return ch(r.S) === '1-1:3000:terrassa 5-5:3000:terrassa' && r.sel.t === 'chiq' && r.sel.o === 5; })()`), j(`ch(qoy(S1, NX.ol(S1, { t: 'chiq', f: 'K', o: 1 }), kat('K', 1, 5)).S)`));
rad('2-qavatga qoʻyilmaydi', `qoy(S1, NX.ol(S1, { t: 'chiq', f: 'K', o: 1 }), kat('K', 3, 5))`, /1-qavat/);
ok('yoniga: qoʻshilib ketmasligi uchun bitta oraliq tashlab', j(`ch(yon(S1, { t: 'chiq', f: 'K', o: 1 }).S) === '1-1:3000:terrassa 3-3:3000:terrassa'`), j(`ch(yon(S1, { t: 'chiq', f: 'K', o: 1 }).S)`));
/* jihoz, xona */
ok('jihoz: qoʻyilgani tanlanadi', j(`(() => { const x = NX.ol(S0, { t: 'jihoz', ids: ['m62'] }), r = qoy(S0, x, { l: 'L2', x: 1600, y: 2400 }); return r.S.meb.length === S0.meb.length + 1 && r.sel.t === 'jihoz' && !S0.meb.some(m => m.id === r.sel.id) && !r.sel.ids; })()`), j(`JSON.stringify(qoy(S0, NX.ol(S0, { t: 'jihoz', ids: ['m62'] }), { l: 'L2', x: 1600, y: 2400 }).sel)`));
ok('jihoz: yoniga', j(`(() => { const r = yon(S0, { t: 'jihoz', ids: ['m62'] }), m = r.S.meb.find(m => m.id === r.sel.id), a = S0.meb.find(m => m.id === 'm62'); return m.t === a.t && Math.hypot(m.x - a.x, m.y - a.y) < 3200; })()`), j(`JSON.stringify(yon(S0, { t: 'jihoz', ids: ['m62'] }).sel)`));
ok('xona jihozi boshqa xonaga', j(`(() => { const S = BP.apply(S0, { a: 'meb-', l: 'L2', xona: 7 }), r = qoy(S, NX.ol(S, { t: 'xona', l: 'L2', n: 1 }), { l: 'L2', xona: 7 }); return r.S.meb.length > S.meb.length && r.sel === null; })()`), j(`JSON.stringify(NX.ol(S0, { t: 'xona', l: 'L2', n: 1 }).nom)`));
/* tom jihozi, zina */
j(`var S2 = BP.apply(S0, { a: 'tomel+', t: Object.keys(TM.EL)[0], x: 9000, y: 6000, yaqin: 1 }); var e2 = TM.el(S2)[TM.el(S2).length - 1];`);
ok('tom jihozi koʻrsatilgan joyga', j(`(() => { const r = qoy(S2, NX.ol(S2, { t: 'tomel', id: e2.id }), { x: 15000, y: 6000 }), e = TM.el(r.S).find(z => z.id === r.sel.id); return r.sel.t === 'tomel' && e.t === e2.t && e.r === e2.r && Math.hypot(e.x - 15000, e.y - 6000) < 3000; })()`), j(`JSON.stringify(qoy(S2, NX.ol(S2, { t: 'tomel', id: e2.id }), { x: 15000, y: 6000 }).sel)`));
ok('tom jihozi yoniga', j(`(() => { const r = yon(S2, { t: 'tomel', id: e2.id }), e = TM.el(r.S).find(z => z.id === r.sel.id); return e.id !== e2.id && Math.hypot(e.x - e2.x, e.y - e2.y) < 6000; })()`));
ok('zina: turi, eni bilan', j(`(() => { const S = BP.apply(S0, { a: 'zina', id: 'Z1', en: 1050 }), x = NX.ol(S, { t: 'zina', id: 'Z1' }); return x.t === 'zina' && x.e.t === ZN.yad(S)[0].t && x.e.en === 1050 && x.e.id === undefined && x.e.x === undefined; })()`), j(`JSON.stringify(NX.ol(S0, { t: 'zina', id: 'Z1' }))`));
/* eshik, devor: sozlamasi koʻchadi */
j(`var ES = S0.M.el.filter(e => e.cat === 'door' && e.level === 'L2' && BP.eshikJoy(S0, e.id)).map(e => e.id), S3 = BP.apply(S0, { a: 'eshik', id: ES[2], t: 'surma' });`);
ok('eshik turi va oʻlchami boshqa eshikka', j(`(() => { const x = NX.ol(S3, { t: 'eshik', id: ES[2] }), r = qoy(S3, x, { t: 'eshik', id: ES[3] }); return x.t === 'eshik' && KN.edTuri(r.S, ES[3]) === 'surma' && r.sel === undefined; })()`), j(`JSON.stringify(NX.ol(S3, { t: 'eshik', id: ES[2] }))`));
j(`var DV = S0.M.el.filter(e => e.cat === 'wall' && e.level === 'L2' && KN.idTuri(e.type)).map(e => e.id), S4 = BP.apply(S0, { a: 'devorT', id: DV[0], t: 'gisht' });`);
ok('devor turi boshqa devorga', j(`(() => { const x = NX.ol(S4, { t: 'devor', id: DV[0] }), r = qoy(S4, x, { t: 'devor', id: DV[1] }); return KN.idTuri(BP.devor(r.S, DV[1]).type) === KN.idTuri(BP.devor(S4, DV[0]).type); })()`), j(`JSON.stringify([DV, Object.keys(KN.ID), NX.ol(S4, { t: 'devor', id: DV[0] })])`));
rad('tashqi devordan nusxa olinmaydi', `NX.ol(S0, { t: 'devor', id: S0.M.el.find(e => e.cat === 'wall' && /^T/.test(e.type)).id })`, /devor/i);
/* xotira */
ok('hamma tur JSON orqali oʻtadi', j(`[NX.ol(S0, kat('K', 3, 2)), NX.ol(S1, { t: 'chiq', f: 'K', o: 1 }), NX.ol(S0, { t: 'jihoz', ids: ['m62', 'm63'] }), NX.ol(S0, { t: 'xona', l: 'L2', n: 1 }), NX.ol(S2, { t: 'tomel', id: e2.id }), NX.ol(S0, { t: 'zina', id: 'Z1' }), NX.ol(S0, { t: 'zina', id: 'Z2' }), NX.ol(S3, { t: 'eshik', id: ES[2] }), NX.ol(S4, { t: 'devor', id: DV[0] })].map(x => JSON.stringify(NX.tekshir(JSON.parse(JSON.stringify(x)))) === JSON.stringify(x)).join()`) === Array(9).fill('true').join(), j(`[NX.ol(S0, kat('K', 3, 2)), NX.ol(S1, { t: 'chiq', f: 'K', o: 1 }), NX.ol(S0, { t: 'jihoz', ids: ['m62', 'm63'] }), NX.ol(S0, { t: 'xona', l: 'L2', n: 1 }), NX.ol(S2, { t: 'tomel', id: e2.id }), NX.ol(S0, { t: 'zina', id: 'Z1' }), NX.ol(S0, { t: 'zina', id: 'Z2' }), NX.ol(S3, { t: 'eshik', id: ES[2] }), NX.ol(S4, { t: 'devor', id: DV[0] })].map(x => JSON.stringify(NX.tekshir(JSON.parse(JSON.stringify(x)))) === JSON.stringify(x)).join()`));
ok('buzuq yozuv tashlanadi', j(`[null, 5, {}, { t: 'chiq', d: 'x' }, { t: 'zina', e: { t: 'yoʻq' } }, { t: 'tomel', e: {} }, { t: 'eshik', w: -1 }, { t: 'devor', k: '<b>' }, { t: 'katak', C: [] }].every(x => NX.tekshir(x) === null)`));
/* mos kelmagan joy tushunarli aytiladi */
rad('derazani rejaga', `NX.qoy(S0, NX.ol(S0, kat('K', 3, 2)), { l: 'L2', x: 1000, y: 1000 })`, /fasad/i);
rad('jihozni fasadga', `NX.qoy(S0, NX.ol(S0, { t: 'jihoz', ids: ['m62'] }), kat('K', 3, 2))`, /reja/i);
ok('nomlar', j(`[NX.ol(S0, kat('K', 3, 2)).nom, NX.ol(S1, { t: 'chiq', f: 'K', o: 1 }).nom, NX.ol(S0, { t: 'jihoz', ids: ['m62'] }).nom, NX.ol(S0, { t: 'zina', id: 'Z2' }).nom, NX.ol(S3, { t: 'eshik', id: ES[2] }).nom].every(s => typeof s === 'string' && s.length > 3)`), j(`[NX.ol(S0, kat('K', 3, 2)).nom, NX.ol(S1, { t: 'chiq', f: 'K', o: 1 }).nom, NX.ol(S0, { t: 'jihoz', ids: ['m62'] }).nom, NX.ol(S0, { t: 'zina', id: 'Z2' }).nom, NX.ol(S3, { t: 'eshik', id: ES[2] }).nom].join(' | ')`));
/* butun bino: Master rejadagi seksiyaga yoki boshqa loyihaga qoʻyish uchun */
j(`var XB = null; try { XB = NX.ol(S0, { t: 'bino' }); } catch (e) { }`);
ok('butun binodan nusxa', j(`XB.t === 'bino' && XB.nom === 'Butun bino' && JSON.stringify(XB.S) === JSON.stringify(S0)`));
ok('qoʻshni belgisi nusxaga oʻtmaydi', j(`!('qosh' in NX.ol(Object.assign({}, S0, { qosh: ['O', 'C'] }), { t: 'bino' }).S)`));
ok('butun bino xotiradan oʻqiladi', j(`(() => { const y = NX.tekshir(JSON.parse(JSON.stringify(Object.assign({}, XB, { nom: 'B seksiya' })))); return y.t === 'bino' && y.nom === 'B seksiya' && JSON.stringify(y.S) === JSON.stringify(S0); })()`));
ok('buzuq bino tashlanadi', j(`[{ t: 'bino' }, { t: 'bino', S: {} }, { t: 'bino', S: { M: {}, fas: {} } }, { t: 'bino', S: 'x' }].every(x => NX.tekshir(x) === null)`));
rad('butun bino yoniga takrorlanmaydi', `NX.yon(S0, { t: 'bino' })`, /Master reja/);
};
