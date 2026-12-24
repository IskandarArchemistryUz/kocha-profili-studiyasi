/* Boʻsh loyiha (oqlar.js): yangi loyiha tayyor binosiz, oʻqlar toʻridan boshlanadi; devor va eshik rejada chiziladi */
export default ({ J, j, ok, rad }) => {
j(`var S0 = OQ.yasa(), Q = (S, ...L) => L.reduce((T, op) => BP.apply(T, op), S), ich = (S, l = 'L2') => S.M.el.filter(e => e.cat === 'wall' && e.level === l && !/^[TF]400$/.test(e.type)), esh = (S, l = 'L2') => S.M.el.filter(e => e.cat === 'door' && e.level === l && ich(S, l).some(w => w.id === e.host));
var oqN = (S, t) => S.oq[t].map((o, i) => OQ.nom(S, t, i)).join(' '), ora = (S, t) => { const X = OQ.joy(S, t); return X.slice(1).map((v, i) => v - X[i]).join(' '); }, bol = (S, id) => { const g = BP.pos(S.M, S.M.el.find(e => e.id === id)); return [g.a.x, g.a.y, g.b.x, g.b.y].map(Math.round); }, yuza = S => BP.xonalar(S.M, 'L2').map(r => r.net).sort((a, b) => a - b);`);

/* ---------- boshlanishi ---------- */
ok('oʻqlar 1–4 va harfli uchta, orasi 6 m', j(`oqN(S0, 'x') + ' | ' + ora(S0, 'x') + ' | ' + S0.oq.y.length + ' | ' + ora(S0, 'y')`) === '1 2 3 4 | 6000 6000 6000 | 3 | 6000 6000', j(`oqN(S0, 'x') + ' | ' + oqN(S0, 'y')`));
ok('harflar koʻchadan ichkariga oʻsadi: koʻcha tomondagi oʻq birinchi harf', j(`OQ.nom(S0, 'y', 2) === LETTERS[0] && OQ.nom(S0, 'y', 0) === LETTERS[2] && S0.oq.y[2][1] === BP.bino(S0).yh`));
ok('5 qavat, ichida devor ham, xona boʻlinishi ham yoʻq', j(`BP.nQ(S0)`) === 5 && j(`ich(S0).length + ich(S0, 'L1').length`) === 0 && j(`BP.xonalar(S0.M, 'L2').length`) === 1);
ok('tayyor binodan hech narsa oʻtmagan: jihoz, zina, tom shakli yoʻq', j(`!(S0.meb || []).length && !S0.yad.length && BP.tomi(S0).t === 'tekis' && !S0.uf`));
ok('koʻcha tomonda kirish eshigi bor', j(`BP.fasInfo(S0, 'K', 'L1').bays.some(b => BP.katakXom(BP.fasInfo(S0, 'K', 'L1'), 1, b).k === 'kirish')`));
ok('saqlanib qayta ochilganda buzilmaydi', j(`JSON.stringify(BL.sogmi(JSON.parse(JSON.stringify(S0)))) === JSON.stringify(S0)`));

/* ---------- oʻqlar ---------- */
ok('butun qator yozilsa, oʻqlar soni va bino uzunligi oʻzgaradi', j(`var A = Q(S0, { a: 'oq', t: 'x', L: [6000, 6000, 3000, 7200] }); ora(A, 'x') + ' | ' + oqN(A, 'x') + ' | ' + (BP.bino(A).xr - BP.bino(A).xl)`) === '6000 6000 3000 7200 | 1 2 3 4 5 | 22200', j(`ora(A, 'x')`));
ok('harfli qator koʻchadan yoziladi, koʻcha tomondagi devor joyida qoladi', j(`var A = Q(S0, { a: 'oq', t: 'y', L: [4800, 6000, 3000] }); ora(A, 'y') + ' | ' + (BP.bino(A).yh === BP.bino(S0).yh)`) === '3000 6000 4800 | true', j(`ora(A, 'y')`));
ok('bitta oraliq yozilsa, keyingi oʻqlar birga suriladi', j(`ora(Q(S0, { a: 'oq', t: 'x', i: 0, v: 7500 }), 'x')`) === '7500 6000 6000');
ok('oʻqning oʻzi surilsa, qoʻshnilari joyida turadi', j(`ora(Q(S0, { a: 'oq', t: 'x', i: 1, s: S0.oq.x[1][1] + 900 }), 'x')`) === '6900 5100 6000');
ok('oʻq qoʻshiladi va olinadi', j(`ora(Q(S0, { a: 'oq+', t: 'x', chet: 1 }), 'x')`) === '6000 6000 6000 6000' && j(`ora(Q(S0, { a: 'oq-', id: S0.oq.x[1][0] }), 'x')`) === '12000 6000' && j(`ora(Q(S0, { a: 'oq-', id: S0.oq.x[3][0] }), 'x')`) === '6000 6000');
ok('bino uzunligi yozilsa, chetki oʻq tashqi devorga ergashadi', j(`var A = Q(S0, { a: 'uzunlik', t: 'x', v: 21000 }), B = BP.bino(A); A.oq.x[0][1] === B.xl && A.oq.x[A.oq.x.length - 1][1] === B.xr && B.xr - B.xl === 21000`), j(`ora(A, 'x')`));
rad('0,9 m dan yaqin oʻq', `Q(S0, { a: 'oq', t: 'x', i: 1, s: S0.oq.x[0][1] + 400 })`, /kamida 0,9 m/);
rad('15 m dan uzoq oʻq', `Q(S0, { a: 'oq', t: 'x', L: [16000] })`, /koʻpi bilan 15 m/);
rad('son boʻlmagan yozuv', `Q(S0, { a: 'oq', t: 'x', L: [NaN] })`, /metrda, son bilan/);

/* ---------- devor va eshik ---------- */
j(`var x2 = S0.oq.x[1][1], x3 = S0.oq.x[2][1], yh = S0.oq.y[0][1], yo = S0.oq.y[1][1], yk = S0.oq.y[2][1], D = Q(S0, { a: 'devor+', l: 'L2', p: [x2 + 90, yk - 200], r: [x2 - 70, yh + 150] }), d1 = ich(D)[0].id;`);
ok('oʻqqa yaqin chizilgan devor aynan oʻqqa tushadi va tashqi devorlarga ulanadi', j(`var g = bol(D, d1); ich(D).length === 1 && g[0] === x2 && g[2] === x2 && Math.min(g[1], g[3]) === yh && Math.max(g[1], g[3]) === yk`), j(`JSON.stringify(bol(D, d1))`));
ok('oʻqdagi devor yuk koʻtaradi, oraliqdagisi yengil', j(`TYPES.wall[ich(D)[0].type].bearing`) === true && j(`TYPES.wall[ich(Q(S0, { a: 'devor+', l: 'L2', p: [x2 + 2500, yk], r: [x2 + 2500, yh] }))[0].type].bearing`) === false);
ok('devor qavatni ikki xonaga boʻladi, yuzalar yigʻindisi deyarli oʻzgarmaydi', j(`var Y = yuza(D), Y0 = yuza(S0)[0]; Y.length === 2 && Y0 - Y[0] - Y[1] > 0 && Y0 - Y[0] - Y[1] < 3`), j(`JSON.stringify([yuza(S0), yuza(D)])`));
ok('hamma qavat bitta reja: 1-qavatda ham oʻsha devor', j(`D.bir === 1 && ich(D, 'L1').length === 1 && ich(D, 'L1')[0].id === d1 + 'b'`));
ok('oʻq surilsa, devori birga yuradi', j(`var A = Q(D, { a: 'oq', t: 'x', i: 1, s: x2 + 1200 }); bol(A, d1)[0] === x2 + 1200 && A.oq.x[1][1] === x2 + 1200`), j(`JSON.stringify(bol(A, d1))`));
ok('oraliqdagi devor yaqin oʻqidan oʻz masofasini saqlaydi', j(`var A = Q(S0, { a: 'devor+', l: 'L2', p: [x2 + 1500, yk], r: [x2 + 1500, yh] }), i = ich(A)[0].id, B = Q(A, { a: 'oq', t: 'x', i: 1, s: x2 + 900 }); bol(B, i)[0] - B.oq.x[1][1]`) === 1500);
j(`var E = Q(D, { a: 'eshik+', id: d1, s: 3000, w: 900 }), e1 = (esh(E)[0] || {}).id;`);
ok('ichki devorga eshik ochiladi, ikkala qavatda ham', j(`esh(E).length + ' ' + esh(E, 'L1').length`) === '1 1' && j(`TYPES.door[esh(E)[0].type].w`) === 900);
ok('devor oʻchirilsa, eshigi ham ketadi', j(`var A = Q(E, { a: 'devor-', id: d1 }); ich(A).length + ' ' + esh(A).length`) === '0 0');
ok('oxirgi amal bekor qilinsa, avvalgi holat aynan qaytadi: manba oʻzgarmaydi', j(`JSON.stringify(OQ.yasa()) === JSON.stringify(S0)`));
rad('bir joyga ikkinchi devor', `Q(D, { a: 'devor+', l: 'L2', p: [x2, yk], r: [x2, yh] })`, /devor bor/);
rad('yonidagi devorga juda yaqin', `Q(D, { a: 'devor+', l: 'L2', aniq: 1, p: [x2 + 400, yk], r: [x2 + 400, yh] })`, /juda yaqin/);
rad('tashqi devorga oddiy eshik qoʻyilmaydi', `Q(S0, { a: 'eshik+', id: S0.M.el.find(e => e.cat === 'wall' && e.level === 'L2').id, s: 3000 })`, /Tashqi eshik/);
rad('eshik devorga sigʻmasa', `Q(D, { a: 'eshik+', id: d1, s: 100, w: 1600, x: 1 }, { a: 'eshik+', id: d1, s: 150, w: 1600 })`, /eshik sigʻmaydi/);

/* ---------- 1-qavatning oʻz rejasi ---------- */
ok('1-qavat ajratilsa, uning devori faqat oʻzida oʻzgaradi', j(`var A = Q(D, { a: 'bir', v: 0 }), B = Q(A, { a: 'devor+', l: 'L1', p: [x3, yk], r: [x3, yh] }); ich(B, 'L1').length + ' ' + ich(B, 'L2').length`) === '2 1', j(`ich(B, 'L1').length + ' ' + ich(B, 'L2').length`));
};
