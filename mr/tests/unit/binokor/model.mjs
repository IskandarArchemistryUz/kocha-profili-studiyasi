/* Model (model.js): bir nechta joyga birdan amal (op.L) va nusxa (op.a = 'nusxa') */
export default ({ J, j, ok, rad }) => {
j(`var S0 = BP.sample(), H = o => JSON.parse(JSON.stringify(o));
var kat = (S, f, q, o) => { const I = BP.fasInfo(S, f, BP.guruh(q)), b = I.bays[o - 1]; return BP.katakXom(I, q, b).k; };
var olc = (S, f, q, o) => { const I = BP.fasInfo(S, f, BP.guruh(q)), d = BP.olchov(S, I, q, I.bays[o - 1]); return d ? [d.w, d.h, d.sill, d.e == null ? null : d.e, d.x] : null; };
var elt = (S, f, q, o) => { const I = BP.fasInfo(S, f, BP.guruh(q)), e = BP.element(S, I, q, I.bays[o - 1]); return e ? [e.t, e.p, e.qiymat] : null; };
var qiy = (S, f, q, o) => { const I = BP.fasInfo(S, f, BP.guruh(q)); return BP.qiyofa(S, I, q, I.bays[o - 1]); };
var bir = (S, f, q, o) => JSON.stringify([kat(S, f, q, o), olc(S, f, q, o), elt(S, f, q, o), qiy(S, f, q, o)]);
var hamma = (S, tash = []) => { const R = {}; ['K','H','O','C'].forEach(f => { for (let q = 1; q <= S.M.levels.length; q++) BP.fasInfo(S, f, BP.guruh(q)).bays.forEach(b => { const k = f + q + '.' + b.o; if (!tash.includes(k)) R[k] = bir(S, f, q, b.o); }); }); return R; };
var farq = (A, B) => { const a = hamma(A), b = hamma(B); return Object.keys(b).filter(k => a[k] !== b[k]).join(' '); };
var yozuv = S => Object.values(S.fas).reduce((s, F) => s + F.q.length + (F.x || []).length + (F.o || []).length + (F.e || []).length, 0);`);

/* ---------- bir nechta joy ---------- */
j(`var A = BP.apply(S0, { a: 'katak', f: 'K', q: [3, 3], o: [1, 1], k: 'balkon', L: [{ f: 'K', q: [5, 5], o: [3, 3] }, { f: 'H', q: [2, 2], o: [1, 1] }] })`);
ok('uch joy birdan balkon boʻladi', j(`farq(S0, A)`) === 'K3.1 K5.3 H2.1' && j(`[kat(A,'K',3,1), kat(A,'K',5,3), kat(A,'H',2,1)].join()`) === 'balkon,balkon,balkon', j(`farq(S0, A)`));
ok('yozuvda nechta joyligi aytiladi', j(`BP.soz(S0, { a: 'katak', f: 'K', q: [3, 3], o: [1, 1], k: 'balkon', L: [{ f: 'K', q: [5, 5], o: [3, 3] }, { f: 'H', q: [2, 2], o: [1, 1] }] }, A)`) === '3-qavat, 1-oraliq: balkon, yana 2 joyda ham', j(`BP.soz(S0, { a: 'katak', f: 'K', q: [3, 3], o: [1, 1], k: 'balkon', L: [{ f: 'K', q: [5, 5], o: [3, 3] }, { f: 'H', q: [2, 2], o: [1, 1] }] }, A)`));
ok('toʻgʻri kelmagan joy tashlab ketiladi', j(`farq(S0, BP.apply(S0, { a: 'katak', f: 'K', q: [3, 3], o: [1, 1], k: 'balkon', L: [{ f: 'K', q: [1, 1], o: [1, 1] }] }))`) === 'K3.1');
ok('asosiysi toʻgʻri kelmasa ham qolganlari oʻzgaradi', j(`farq(S0, BP.apply(S0, { a: 'katak', f: 'K', q: [1, 1], o: [1, 1], k: 'balkon', L: [{ f: 'K', q: [4, 4], o: [1, 1] }] }))`) === 'K4.1');
rad('birortasi ham toʻgʻri kelmasa sababi aytiladi', () => J(`BP.apply(S0, { a: 'katak', f: 'K', q: [1, 1], o: [1, 1], k: 'balkon', L: [{ f: 'H', q: [1, 1], o: [1, 1] }] })`), /Balkon 2-qavatdan/);
ok('oʻlcham, qiyofa va element ham bir nechta joyga', j(`var B = BP.apply(BP.apply(BP.apply(S0, { a: 'olcham', f: 'K', q: [3,3], o: [1,1], w: 2400, L: [{f:'K',q:[4,4],o:[4,4]}] }), { a: 'xos', f: 'K', q: [3,3], o: [1,1], p: { rom: 'oq' }, L: [{f:'K',q:[4,4],o:[4,4]}] }), { a: 'element', f: 'K', q: [3,3], o: [1,1], t: 'panjara', L: [{f:'K',q:[4,4],o:[4,4]}] }); farq(S0, B)`) === 'K3.1 K4.4', j(`farq(S0, B)`));
ok('ikkala joy bir xil', j(`olc(B,'K',3,1)[0] === 2400 && olc(B,'K',4,4)[0] === 2400 && qiy(B,'K',4,4).rom === 'oq' && elt(B,'K',4,4)[0] === 'panjara'`));

/* ---------- bitta katak nusxasi ---------- */
j(`var M = S0; [{ a: 'olcham', f: 'K', q: [3,3], o: [2,2], w: 700, h: 2000, sill: 300 }, { a: 'xos', f: 'K', q: [3,3], o: [2,2], p: { bsh: 'yumaloq', bt: 'shisha', mat: 'metall', bd: 1500, be: 'tola' } }].forEach(o => { M = BP.apply(M, o); });
var x1 = BP.nusxaOl(M, { f: 'K', q: [3, 3], o: [2, 2] }), T1 = BP.apply(M, { a: 'nusxa', f: 'K', q: [5, 5], o: [4, 4], x: x1 });`);
ok('nusxa bitta katak', j(`x1.t === 'katak' && x1.w === 1 && x1.h === 1 && x1.C.length === 1 && x1.C[0][0].k === 'balkon'`), j(`JSON.stringify(x1)`));
ok('qoʻyilgan joy asl bilan bir xil', j(`bir(T1,'K',5,4) === bir(M,'K',3,2)`), j(`bir(T1,'K',5,4)`) + '\n' + j(`bir(M,'K',3,2)`));
ok('boshqa joylar oʻzgarmadi', j(`farq(M, T1)`) === 'K5.4', j(`farq(M, T1)`));
ok('nusxa kichik va JSON ga tushadi', j(`JSON.stringify(x1).length`) < 400 && j(`JSON.stringify(BP.apply(M, { a: 'nusxa', f: 'K', q: [5,5], o: [4,4], x: JSON.parse(JSON.stringify(x1)) })) === JSON.stringify(T1)`), j(`JSON.stringify(x1).length`));
ok('xuddi shu narsaning ustiga qoʻyilsa hech narsa oʻzgarmaydi', j(`BP.apply(M, { a: 'nusxa', f: 'K', q: [3,3], o: [2,2], x: x1 }) === M`));
ok('ikkinchi marta qoʻyish ham', j(`BP.apply(T1, { a: 'nusxa', f: 'K', q: [5,5], o: [4,4], x: x1 }) === T1`));
ok('element ham nusxalanadi', j(`var E = BP.apply(S0, { a: 'element', f: 'K', q: [4,4], o: [3,3], t: 'panjara' }), xe = BP.nusxaOl(E, { f: 'K', q: [4,4], o: [3,3] }), TE = BP.apply(E, { a: 'nusxa', f: 'H', q: [6,6], o: [2,2], x: xe }); elt(TE,'H',6,2)[0] === 'panjara' && farq(E, TE) === 'H6.2'`), j(`farq(E, TE)`));
ok('elementsiz nusxa eskisini olib tashlaydi', j(`var xs = BP.nusxaOl(E, { f: 'K', q: [5,5], o: [3,3] }), T0 = BP.apply(E, { a: 'nusxa', f: 'K', q: [4,4], o: [3,3], x: xs }); elt(T0,'K',4,3) === null && farq(E, T0) === 'K4.3'`));
ok('ichkariga kirgan joy nusxasi', j(`var VV = BP.apply(S0, { a: 'xos', f: 'K', q: [4,4], o: [1,1], p: { hj: -900 } }), TV = BP.apply(VV, { a: 'nusxa', f: 'K', q: [6,6], o: [1,1], x: BP.nusxaOl(VV, { f: 'K', q: [4,4], o: [1,1] }) }); BP.hajmlar(TV, BP.fasInfo(TV,'K','L2'), 6)[0].h === -900 && BP.hajmlar(TV, BP.fasInfo(TV,'K','L2'), 5)[0].h === 0`));
ok('1-qavatga oldinga chiqish koʻchmaydi, qolgani koʻchadi', j(`var W = BP.apply(BP.apply(S0, { a: 'xos', f: 'K', q: [4,4], o: [1,1], p: { hj: 600, rom: 'oq' } }), { a: 'nusxa', f: 'K', q: [1,1], o: [1,1], x: BP.nusxaOl(BP.apply(S0, { a: 'xos', f: 'K', q: [4,4], o: [1,1], p: { hj: 600, rom: 'oq' } }), { f: 'K', q: [4,4], o: [1,1] }) }); kat(W,'K',1,1) === 'deraza' && qiy(W,'K',1,1).rom === 'oq' && !(qiy(W,'K',1,1).hj > 0)`), j(`JSON.stringify(qiy(W,'K',1,1))`));

/* ---------- qavat, ustun, fasad ---------- */
j(`var Q = S0; [{ a: 'katak', f: 'K', q: [3,3], o: [1,1], k: 'balkon' }, { a: 'xos', f: 'K', q: [3,3], o: null, p: { mat: 'yogoch' } }, { a: 'olcham', f: 'K', q: [3,3], o: [3,4], w: 2400 }].forEach(o => { Q = BP.apply(Q, o); });
var xq = BP.nusxaOl(Q, { f: 'K', q: [3,3], o: null }), TQ = BP.apply(Q, { a: 'nusxa', f: 'K', q: [5,5], o: [4,4], x: xq });`);
ok('qavat nusxasi bitta joyga bosilsa ham butun qavatga tushadi', j(`[1,2,3,4,5,6].every(o => bir(TQ,'K',5,o) === bir(Q,'K',3,o))`) && j(`farq(Q, TQ)`).split(' ').every(k => /^K5\./.test(k)), j(`farq(Q, TQ)`));
ok('yozuvlar koʻpayib ketmaydi', j(`yozuv(TQ) - yozuv(Q)`) <= 5, j(`yozuv(TQ) - yozuv(Q)`));
ok('qavat nusxasi hamma yuqori qavatlarga', j(`var TA = BP.apply(Q, { a: 'nusxa', f: 'K', q: [2,null], o: null, x: xq }); [2,3,4,5,6,7].every(q => [1,2,3,4,5,6].every(o => bir(TA,'K',q,o) === bir(Q,'K',3,o)))`));
ok('keyin qoʻshilgan qavatda ham', j(`var TA9 = BP.apply(TA, { a: 'qavat', n: 9 }); [8,9].every(q => [1,2,3,4,5,6].every(o => bir(TA9,'K',q,o) === bir(Q,'K',3,o)))`));
ok('hammasiga tarqalganda yozuvlar kamayadi', j(`yozuv(TA)`) <= j(`yozuv(Q)`), j(`[yozuv(Q), yozuv(TA)].join()`));
j(`var U = S0; [{ a: 'katak', f: 'K', q: [2,null], o: [3,3], k: 'balkon' }, { a: 'xos', f: 'K', q: [2,null], o: [3,3], p: { mat: 'metall' } }, { a: 'katak', f: 'K', q: [6,6], o: [3,3], k: 'devor' }].forEach(o => { U = BP.apply(U, o); });
var xu = BP.nusxaOl(U, { f: 'K', q: [2,null], o: [3,3] }), TU = BP.apply(U, { a: 'nusxa', f: 'K', q: [4,4], o: [6,6], x: xu });`);
ok('ustun nusxasi qaysi qavatga bosilsa ham oʻz qavatlariga tushadi', j(`[2,3,4,5,6,7].every(q => bir(TU,'K',q,6) === bir(U,'K',q,3))`) && j(`farq(U, TU)`) === 'K2.6 K3.6 K4.6 K5.6 K6.6 K7.6', j(`farq(U, TU)`));
ok('ikki katakli nusxa butun qatorga takrorlanadi', j(`var xi = BP.nusxaOl(S0, { f: 'K', q: [3,3], o: [1,2] }), TI = BP.apply(S0, { a: 'nusxa', f: 'K', q: [5,5], o: null, x: xi }); [1,2,3,4,5,6].map(o => kat(TI,'K',5,o)).join()`) === 'deraza,balkon,deraza,balkon,deraza,balkon', j(`[1,2,3,4,5,6].map(o => kat(TI,'K',5,o)).join()`));
ok('bitta joydan boshlab sigʻgani qoʻyiladi', j(`var TS = BP.apply(S0, { a: 'nusxa', f: 'K', q: [7,7], o: [6,6], x: BP.nusxaOl(S0, { f: 'K', q: [2,3], o: [2,3] }) }); farq(S0, TS)`) === 'K7.6' && j(`kat(TS,'K',7,6)`) === 'balkon', j(`farq(S0, TS)`));
ok('koʻcha fasadi nusxasi hovliga: oʻzaro joyi saqlanadi', j(`var xf = BP.nusxaOl(U, { f: 'K', q: [1,null], o: null }), TF = BP.apply(U, { a: 'nusxa', f: 'H', q: [3,3], o: [1,1], x: xf }); [1,2,2,3,4,5,5,6].every((o, i) => kat(TF,'H',3,i+1) === kat(U,'K',3,o) || ZN.yopiq(TF, BP.fasInfo(TF,'H','L2')).has(i+1))`), j(`[1,2,3,4,5,6,7,8].map(o => kat(TF,'H',3,o)).join() + ' / ' + [1,2,3,4,5,6].map(o => kat(U,'K',3,o)).join()`));
ok('fasad nusxasida qoplama ham bor', j(`qiy(TF,'H',4,1).mat === qiy(U,'K',4,1).mat && kat(TF,'H',1,1) === 'vitrina' && ['K','O','C'].every(f => [1,2,5].every(q => bir(TF,f,q,1) === bir(U,f,q,1)))`));
ok('1-qavat (6 oraliq) dan 8 oraliqli qavatga', j(`var x6 = BP.nusxaOl(S0, { f: 'H', q: [1,1], o: null }), T6 = BP.apply(S0, { a: 'nusxa', f: 'H', q: [4,4], o: null, x: x6 }); kat(T6,'H',4,1) === 'deraza' && qiy(T6,'H',4,1).mat === 'tosh' && farq(S0, T6).split(' ').every(k => /^H4/.test(k))`), j(`farq(S0, T6)`));

/* ---------- toʻgʻri kelmaydigan joylar ---------- */
rad('kirish yuqori qavatga', () => J(`BP.apply(S0, { a: 'nusxa', f: 'K', q: [3,3], o: [1,1], x: BP.nusxaOl(S0, { f: 'K', q: [1,1], o: [3,3] }) })`), /[Kk]irish faqat 1-qavatda/);
rad('balkon 1-qavatga', () => J(`BP.apply(S0, { a: 'nusxa', f: 'K', q: [1,1], o: [1,1], x: BP.nusxaOl(S0, { f: 'K', q: [3,3], o: [2,2] }) })`), /[Bb]alkon 2-qavatdan/);
ok('butun 1-qavat nusxasida faqat kirish tashlab ketiladi', j(`var xb = BP.nusxaOl(S0, { f: 'K', q: [1,1], o: null }), OB = { a: 'nusxa', f: 'K', q: [3,3], o: null, x: xb }, TB = BP.apply(S0, OB); [1,2,3,4,5,6].map(o => kat(TB,'K',3,o)).join()`) === 'vitrina,vitrina,deraza,vitrina,vitrina,vitrina', j(`[1,2,3,4,5,6].map(o => kat(TB,'K',3,o)).join()`));
ok('yozuvda sababi bor', /1 ta joy oʻzgarmadi.*kirish faqat 1-qavatda/.test(j(`BP.soz(S0, OB, TB)`)), j(`BP.soz(S0, OB, TB)`));
ok('lift ortidagi devorga deraza qoʻyilmaydi', j(`(() => { const I = BP.fasInfo(S0,'H','L2'), y = [...ZN.yopiq(S0, I)][0]; try { BP.apply(S0, { a: 'nusxa', f: 'H', q: [3,3], o: [y,y], x: BP.nusxaOl(S0, { f: 'H', q: [3,3], o: [1,1] }) }); return 'qoʻyildi ' + y; } catch (e) { return e.message; } })()`).includes('lift'), j(`JSON.stringify([...ZN.yopiq(S0, BP.fasInfo(S0,'H','L2'))])`));

/* ---------- yozuvlar ---------- */
ok('yozuv: bitta katak', j(`BP.soz(M, { a: 'nusxa', f: 'K', q: [5,5], o: [4,4], x: x1 }, T1)`) === '5-qavat, 4-oraliq: balkon nusxasi', j(`BP.soz(M, { a: 'nusxa', f: 'K', q: [5,5], o: [4,4], x: x1 }, T1)`));
ok('yozuv: qavat', j(`BP.soz(Q, { a: 'nusxa', f: 'K', q: [5,5], o: [4,4], x: xq }, TQ)`) === '5-qavat: 3-qavat nusxasi', j(`BP.soz(Q, { a: 'nusxa', f: 'K', q: [5,5], o: [4,4], x: xq }, TQ)`));
ok('yozuv: boshqa fasad', /^Hovli fasadi, 1–7-qavat: koʻcha fasadi nusxasi/.test(j(`BP.soz(U, { a: 'nusxa', f: 'H', q: [3,3], o: [1,1], x: xf }, TF)`)), j(`BP.soz(U, { a: 'nusxa', f: 'H', q: [3,3], o: [1,1], x: xf }, TF)`));
ok('yozuv: ustun', j(`BP.soz(U, { a: 'nusxa', f: 'K', q: [4,4], o: [6,6], x: xu }, TU)`) === '2–7-qavat, 6-oraliq: 3-ustun nusxasi', j(`BP.soz(U, { a: 'nusxa', f: 'K', q: [4,4], o: [6,6], x: xu }, TU)`));

/* ---------- bir nechta joydan va bir nechta joyga ---------- */
ok('ayrim-ayrim belgilangan joylar nusxasi', j(`var xl = BP.nusxaOl(S0, { f: 'K', q: [3,3], o: [2,2], L: [{ f: 'K', q: [4,4], o: [3,3] }] }); [xl.w, xl.h, xl.C[0][0] && xl.C[0][0].k, xl.C[0][1], xl.C[1][0], xl.C[1][1] && xl.C[1][1].k].join('|')`) === '2|2|balkon|||deraza', j(`JSON.stringify(xl)`));
ok('boʻsh joylari qoʻyilganda oʻzgarmaydi', j(`var TL = BP.apply(S0, { a: 'nusxa', f: 'K', q: [5,5], o: [3,3], x: xl }); farq(S0, TL)`) === 'K5.3', j(`farq(S0, TL)`));
ok('bitta nusxa bir nechta joyga', j(`farq(M, BP.apply(M, { a: 'nusxa', f: 'K', q: [5,5], o: [4,4], x: x1, L: [{ f: 'K', q: [6,6], o: [1,1] }, { f: 'H', q: [7,7], o: [1,1] }] }))`) === 'K5.4 K6.1 H7.1');

/* ---------- begona yoki buzilgan nusxa ---------- */
ok('buzilgan nusxa rad etiladi', j(`[null, {}, { t: 'katak' }, { t: 'katak', w: 1, h: 1, C: [[{ k: 'minora' }]] }, { t: 'katak', w: 1, h: 1, C: 5 }].map(x => BP.nusxaTekshir(x)).every(x => x === null)`));
ok('begona sozlamalar tashlanadi', j(`var xt = BP.nusxaTekshir({ t: 'katak', w: 1, h: 1, C: [[{ k: 'deraza', p: { mat: 'gisht', yomon: 1, rom: 'yoʻq rang', ch: 99999 }, z: [1800, 'x', null, null, 0], e: { t: 'yoʻq', p: {} } }]] }); JSON.stringify(xt.C[0][0])`) === JSON.stringify({ k: 'deraza', z: [1800, null, null, null, 0], p: { mat: 'gisht' } }), j(`JSON.stringify(xt && xt.C[0][0])`));
ok('toʻgʻri nusxa oʻzgarmaydi', j(`[x1, xq, xu, xf, xl].every(x => JSON.stringify(BP.nusxaTekshir(x)) === JSON.stringify(x))`));

/* ---------- ikki uchi ham ichkariga olingan fasadga taqalgan devor ---------- */
j(`var YL0 = BP.apply(OQ.yasa({ x: [4500, 4500, 4500, 4500], y: [4000, 2000, 6000], qavat: 5 }), { a: 'devor+', p: [0, 5000], r: [18000, 5000], l: 'L2', tur: 'P120' }), YL = [['C', [2, 3]], ['O', [3, 4]]].reduce((S, [f, o]) => BP.apply(S, { a: 'xos', f, q: [2, 5], o, p: { hj: -1200 } }), YL0);
var yolak = (S, l) => { const w = BP.expand(S).el.find(e => e.cat === 'wall' && e.type === 'P120' && e.level === l); return [w.a.dx, w.b.dx]; };`);
ok('yoʻlak devori ikki uchida ham yangi yuzagacha qisqaradi', j(`['L2', 'L4'].map(l => yolak(YL, l).join()).join('|')`) === '1200,16800|1200,16800', j(`JSON.stringify(['L2', 'L4'].map(l => yolak(YL, l)))`));

/* ---------- qavatlar orasidagi plita faqat kontur chindan oʻzgargan joyda ---------- */
ok('bir xil toʻrtburchakda nuqtalari soni har xil boʻlsa ham plita chizilmaydi', j(`QB.halqa(S0, 1).P.length !== QB.halqa(S0, 2).P.length && QB.plitalar(S0).length`) === 0, j(`JSON.stringify(QB.plitalar(S0).map(p => [p.q, p.P.length]))`));
ok('ichkariga olingan joyda plita qoladi', j(`QB.plitalar(YL).map(p => p.q).join()`) === '1,2', j(`JSON.stringify(QB.plitalar(YL).map(p => [p.q, p.P.length]))`));

/* ---------- konstruktor fasadi, tezlik ---------- */
rad('konstruktor chizgan qavatga qoʻyilmaydi', () => J(`BP.apply(BP.apply(S0, { a: 'fasadT', r: FU.royxat.tayyor[3].r }), { a: 'nusxa', f: 'K', q: [3,3], o: [1,1], x: x1 })`), /fasadi chizadi|uslubi chizadi/);
};
