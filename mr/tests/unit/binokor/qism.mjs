/* Binoni balandligi boʻyicha qismlarga boʻlish (qism.js): har qismning oʻz rejasi, oʻz konturi; tepa qism osilib chiqishi, pastkisi kengroq boʻlishi mumkin */
export default ({ J, j, ok, rad }) => {
j(`var Q = (S, ...L) => L.reduce((T, op) => BP.apply(T, op), S), kor = o => JSON.stringify(o), dev = (S, l = 'L2') => S.M.el.filter(e => e.cat === 'wall' && e.level === l && !/^[TF]400$/.test(e.type)).length;
var S0 = OQ.yasa({ x: [5700, 5700, 7600, 7600, 7600], y: [5700, 5700, 5700], qavat: 15, h1: 4500, h: 3150 }), U = Q(S0, { a: 'qism', q: [5, 10] });`);

/* ---------- chegaralar ---------- */
ok('boʻlinmagan bino bitta qism', j(`kor(BP.qismlar(S0))`) === '[[1,15]]', j(`kor(BP.qismlar(S0))`));
ok('5- va 10-qavatdan boʻlinsa, uch qism', j(`kor(BP.qismlar(U))`) === '[[1,4],[5,9],[10,15]]', j(`kor(BP.qismlar(U))`));
ok('tartibsiz va takror yozilgan chegara tartibga keladi', j(`kor(Q(S0, { a: 'qism', q: [10, 5, 5] }).qism)`) === '[5,10]');
ok('qavat kamaysa, ortiqcha chegara tushib qoladi', j(`var A = Q(U, { a: 'qavat', n: 8 }); kor([BP.qismlar(A), A.qism])`) === '[[[1,4],[5,8]],[5]]', j(`kor([BP.qismlar(A), A.qism])`));
ok('boʻsh roʻyxat qismlarni olib tashlaydi', j(`var A = Q(U, { a: 'qism', q: [] }); BP.qismlar(A).length === 1 && !('qism' in A)`));
rad('1-qavatdan boʻlinmaydi', `Q(S0, { a: 'qism', q: [1, 5] })`, /2-qavatdan/);
rad('bino balandligidan yuqori chegara', `Q(S0, { a: 'qism', q: [16] })`, /15 qavatli/);
rad('toʻrttadan ortiq qism', `Q(S0, { a: 'qism', q: [3, 5, 7, 9] })`, /4 ta qism/);

/* ---------- oʻz rejasi ---------- */
j(`var W = (S, ...L) => L.reduce((T, [x0, y0, x1, y1]) => BP.apply(T, { a: 'devor+', p: [x0, y0], r: [x1, y1] }), S), xon = (S, q) => BP.xonalar(BP.qS(S, q).M, 'L2').length, ayt = (S, q) => { const B = BP.bino(BP.qS(S, q)); return [B.xl, B.yl, B.xr, B.yh].map(Math.round).join(' '); }, ch = (S, q) => ['K', 'H', 'O', 'C'].map(f => CK.chuq(S, q)[f]).join(' ');
var A0 = W(U, [11400, 0, 11400, 17100]), R2 = Q(A0, { a: 'qismR', j: 2, oz: 1 });`);
ok('oʻz rejasi soʻralmaguncha hamma qism bitta rejada', j(`[2, 5, 10].map(q => BP.qS(A0, q) === A0).join()`) === 'true,true,true');
ok('oʻz rejasiga oʻtgan qism alohida model, pastdagisi asosiy modelda qoladi', j(`BP.qS(R2, 5) !== R2 && BP.qS(R2, 2) === R2 && BP.qS(R2, 9) === BP.qS(R2, 5)`));
ok('tepadagi qism oʻz rejasi boʻlmasa, pastdagi eng yaqin rejada', j(`BP.qS(R2, 15) === BP.qS(R2, 5)`));
ok('koʻchirilgan reja koʻringanining oʻzi: xonalari ham, konturi ham', j(`[xon(R2, 5), xon(R2, 2), ayt(R2, 5) === ayt(R2, 2), ch(R2, 5)].join()`) === '2,2,true,0 0 0 0', j(`[xon(R2, 5), xon(R2, 2), ayt(R2, 5), ch(R2, 5)].join()`));
ok('qism rejasidagi devor faqat shu qismda', j(`var A = Q(R2, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }); [2, 5, 9, 10].map(q => xon(A, q)).join()`) === '2,3,3,3', j(`[2, 5, 9, 10].map(q => xon(A, q)).join()`));
ok('uchinchi qism ham ajralsa, ikkinchisidagi yangi devor unga oʻtmaydi', j(`var A = Q(R2, { a: 'qismR', j: 3, oz: 1 }, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }); [2, 5, 10].map(q => xon(A, q)).join()`) === '2,3,2', j(`[2, 5, 10].map(q => xon(A, q)).join()`));
ok('umumiy rejadagi devor oʻz rejasi bor qismga oʻtmaydi', j(`var A = W(R2, [26600, 0, 26600, 17100]); [2, 5, 10].map(q => xon(A, q)).join()`) === '3,2,2', j(`[2, 5, 10].map(q => xon(A, q)).join()`));
ok('eshik va xona nomi ham faqat shu qismda', j(`var A = Q(R2, { a: 'eshik+', qism: 2, id: BP.qS(R2, 5).M.el.find(e => e.cat === 'wall' && e.level === 'L2' && e.type === 'M200').id, s: 8000 }), D = (S, q) => BP.qS(S, q).M.el.filter(e => e.cat === 'door' && e.level === 'L2').length; [D(A, 2), D(A, 5), D(A, 12)].join()`) === '0,1,1', j(`[D(A, 2), D(A, 5), D(A, 12)].join()`));
ok('umumiy rejaga qaytish', j(`var A = Q(R2, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }, { a: 'qismR', j: 2, oz: 0 }); [BP.qS(A, 5) === A, xon(A, 5), 'rej' in A].join()`) === 'true,2,false', j(`[BP.qS(A, 5) === A, xon(A, 5), 'rej' in A].join()`));
ok('oʻz rejasi yoʻq qismga yozilgan amal umumiy rejaga tushadi', j(`var A = Q(A0, { a: 'devor+', qism: 3, p: [19000, 0], r: [19000, 17100] }); [2, 5, 10].map(q => xon(A, q)).join()`) === '3,3,3', j(`[2, 5, 10].map(q => xon(A, q)).join()`));
ok('rejasi bir xil qavatlar qism chegarasida ajraladi', j(`kor([CK.guruhlar(R2), CK.guruhlar(A0)])`) === '[[[1,1],[2,4],[5,9],[10,15]],[[1,1],[2,4],[5,9],[10,15]]]', j(`kor([CK.guruhlar(R2), CK.guruhlar(A0)])`));
ok('id lar rejalar orasida takrorlanmaydi', j(`var A = W(Q(R2, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }), [26600, 0, 26600, 17100]), I = (S, q) => new Set(BP.qS(S, q).M.el.filter(e => e.level === 'L2').map(e => e.id)), a = I(A, 2), b = I(A, 5), o = I(R2, 2); [...a].filter(i => b.has(i) && !o.has(i)).length`) === 0);
ok('saqlanib qayta ochilganda qismlar joyida', j(`var A = Q(R2, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }), B = BL.sogmi(JSON.parse(JSON.stringify(A))); [!!B, B && xon(B, 5), B && xon(B, 2), JSON.stringify(B) === JSON.stringify(A)].join()`) === 'true,3,2,true', j(`[!!B, B && xon(B, 5), B && xon(B, 2)].join()`));
rad('birinchi qismning rejasi asosiy reja', `Q(A0, { a: 'qismR', j: 1, oz: 1 })`, /pastki qism/i);
rad('yoʻq qism', `Q(A0, { a: 'qismR', j: 4, oz: 1 })`, /Bunday qism yoʻq/);

/* ---------- chegara surilganda rejalar ---------- */
ok('chegara surilsa, reja qismi bilan birga suriladi', j(`var A = Q(R2, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }, { a: 'qism', q: [7, 10] }); [6, 7, 10].map(q => xon(A, q)).join()`) === '2,3,3', j(`[6, 7, 10].map(q => xon(A, q)).join()`));
ok('oradagi chegara olinsa, tepadagi qism oʻz koʻrinishida qoladi', j(`var A = Q(R2, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }, { a: 'qism', q: [10] }); [5, 9, 10].map(q => xon(A, q)).join()`) === '2,2,3', j(`[5, 9, 10].map(q => xon(A, q)).join()`));
ok('yangi chegara qoʻshilsa, boʻlingan qismning ikkala boʻlagi ham oʻsha rejada', j(`var A = Q(R2, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }, { a: 'qism', q: [5, 7, 10] }); [4, 5, 7, 10].map(q => xon(A, q)).join()`) === '2,3,3,3', j(`[4, 5, 7, 10].map(q => xon(A, q)).join()`));
ok('qismlar olib tashlansa, rejalar ham ketadi', j(`var A = Q(R2, { a: 'qism', q: [] }); ['rej' in A, 'qism' in A, BP.qS(A, 9) === A].join()`) === 'false,false,true');
/* ---------- oʻz konturi: qism pastdagisidan ichkarida yoki osilib chiqqan ---------- */
j(`var M0 = Q(U, { a: 'qismR', j: 2, oz: 1 }, { a: 'chekin', f: 'C', q: 5, d: 11400 }), M1 = Q(M0, { a: 'chekin', q: 10, d: { K: -800, H: -800, O: -800, C: 10600 } }), nuqtalar = (S, q) => { const X = BP.expand(S, { q }); return X.el.filter(e => e.cat === 'column').map(e => { const p = resolve(X, e.p); return [Math.round(p.x), Math.round(p.y)]; }); };`);
ok('minora podium ustida bir chetga suriladi, podium oʻzgarmaydi', j(`[ayt(M0, 2), ayt(M0, 5), ch(M0, 5)].join(' | ')`) === '0 0 34200 17100 | 11400 0 34200 17100 | 0 0 0 11400', j(`[ayt(M0, 2), ayt(M0, 5), ch(M0, 5)].join(' | ')`));
ok('oʻz rejasi yoʻq tepa qism pastdagisi bilan birga yuradi', j(`BP.qS(M0, 12) === BP.qS(M0, 5) && !M0.chek`));
ok('tepa qism uch tomonga 0,8 m osilib chiqadi va oʻz rejasini oladi', j(`[ayt(M1, 9), ayt(M1, 10), ch(M1, 10), M1.rej.map(r => +!!r).join('')].join(' | ')`) === '11400 0 34200 17100 | 10600 -800 35000 17900 | -800 -800 -800 10600 | 11', j(`[ayt(M1, 9), ayt(M1, 10), ch(M1, 10), M1.rej.map(r => +!!r).join('')].join(' | ')`));
ok('konturlar har modeldan oʻziga nisbatan oʻqiladi', j(`kor([CK.chuq(BP.qS(M1, 5), 10), CK.chuq(BP.qS(M1, 10), 2)])`) === '[{"K":-800,"H":-800,"O":-800,"C":-800},{"K":800,"H":800,"O":800,"C":-10600}]', j(`kor([CK.chuq(BP.qS(M1, 5), 10), CK.chuq(BP.qS(M1, 10), 2)])`));
ok('boʻlinmagan binoda ham osilib chiqarish: qism oʻzi ochiladi', j(`var A = Q(S0, { a: 'chekin', f: 'K', q: 8, d: -600 }); [kor(A.qism), ch(A, 7), ch(A, 8), ch(A, 15)].join(' | ')`) === '[8] | 0 0 0 0 | -600 0 0 0 | -600 0 0 0', j(`[kor(A.qism), ch(A, 7), ch(A, 8)].join(' | ')`));
ok('osilib chiqqan tomon joyiga qaytadi', j(`ch(Q(M1, { a: 'chekin', f: 'K', q: 10, d: 0 }), 10)`) === '0 -800 -800 10600', j(`ch(Q(M1, { a: 'chekin', f: 'K', q: 10, d: 0 }), 10)`));
rad('konsol 1,8 m dan oshmaydi', `Q(M0, { a: 'chekin', f: 'K', q: 10, d: -2500 })`, /1,8 m/);
rad('devorli binoda osilib chiqmaydi', `Q(Q(S0, { a: 'kon', tz: 'devor' }), { a: 'chekin', f: 'K', q: 8, d: -600 })`, /karkas/);
ok('qism ichida yana pogʻona: penthaus oʻz rejasida', j(`var A = Q(M1, { a: 'chekin', f: 'K', q: 15, d: 1700 }); [ch(A, 14), ch(A, 15), ayt(A, 15)].join(' | ')`) === '-800 -800 -800 10600 | 1700 -800 -800 10600 | 10600 -800 35000 15400', j(`[ch(A, 14), ch(A, 15), ayt(A, 15)].join(' | ')`));
ok('devor surilsa, taqalgan devorlar yangi konturgacha yetadi', j(`var A = Q(M0, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }, { a: 'chekin', f: 'K', q: 10, d: -800 }); [xon(A, 5), xon(A, 10), BP.xonalar(BP.qS(A, 10).M, 'L2').every(r => r.net > 90)].join()`) === '2,2,true', j(`[xon(A, 5), xon(A, 10)].join()`));

/* ---------- pastki qism kengayadi ---------- */
j(`var P0 = Q(OQ.yasa({ x: [7600, 7600, 7600], y: [5700, 5700, 5700], qavat: 15, h1: 4500, h: 3150 }), { a: 'qism', q: [5, 10] }), P1 = Q(P0, { a: 'chekin', f: 'C', q: 1, d: -11400 });`);
ok('podium chapga choʻziladi, minora joyida', j(`[ayt(P1, 2), ayt(P1, 5), ayt(P1, 12), ch(P1, 5)].join(' | ')`) === '-11400 0 22800 17100 | 0 0 22800 17100 | 0 0 22800 17100 | 0 0 0 11400', j(`[ayt(P1, 2), ayt(P1, 5), ayt(P1, 12), ch(P1, 5)].join(' | ')`));
ok('yangi oraliqlar oʻqqa boʻlinadi', j(`OQ.joy(P1, 'x').join(' ')`) === '-11400 -5700 0 7600 15200 22800', j(`OQ.joy(P1, 'x').join(' ')`));
rad('boʻlinmagan binoda pastki qavatlar alohida kengaymaydi', `Q(S0, { a: 'chekin', f: 'C', q: 1, d: -6000 })`, /qismlarga boʻling/);

/* ---------- oʻqlar hamma rejada birga suriladi ---------- */
ok('oʻq oraligʻi oʻzgarsa, hamma qism rejasi birga suriladi', j(`var A = Q(M1, { a: 'devor+', qism: 2, p: [19000, 0], r: [19000, 17100] }, { a: 'oq', t: 'x', i: 2, v: 7000 }), g = BP.pos(BP.qS(A, 5).M, BP.qS(A, 5).M.el.find(e => e.type === 'M200' && e.level === 'L2')); [ayt(A, 2), ayt(A, 5), ayt(A, 10), g.a.x].join(' | ')`) === '0 0 33600 17100 | 11400 0 33600 17100 | 10600 -800 34400 17900 | 18400', j(`[ayt(A, 2), ayt(A, 5), ayt(A, 10), g.a.x].join(' | ')`));
rad('pastki qism tepadagisining tagidan chiqib ketmaydi', `Q(M1, { a: 'oq-', id: M1.oq.x[5][0] })`, /osilib/);

/* ---------- terrasa, yuk va yoyilgan model ---------- */
ok('podium tomida terrasa ochiladi', j(`CK.terlar(M1, 'C').map(c => [c.q, c.d, c.ust].join()).join('|')`) === '5,11400,terrassa' && j(`['K', 'H', 'O'].every(f => !CK.terlar(M1, f).length)`), j(`CK.terlar(M1, 'C').map(c => [c.q, c.d, c.ust].join()).join('|')`));
ok('podium tomining turi yoziladi', j(`CK.terlar(Q(M1, { a: 'chekin', f: 'C', q: 5, ust: 'yashil' }), 'C')[0].ust`) === 'yashil');
ok('hamma qavat yoyiladi, tashqi devorlari oʻz konturida', j(`var X = BP.expand(M1), k = q => { const L = X.levels[q - 1].id, D = X.el.filter(e => e.cat === 'wall' && e.level === L && /400$/.test(e.type)).map(e => [resolve(X, e.a), resolve(X, e.b)]).flat(); return [Math.min(...D.map(p => p.x)), Math.min(...D.map(p => p.y)), Math.max(...D.map(p => p.x)), Math.max(...D.map(p => p.y))].join(' '); }; [k(1), k(4), k(5), k(9), k(10), k(15)].join(' | ')`) === '0 0 34200 17100 | 0 0 34200 17100 | 11400 0 34200 17100 | 11400 0 34200 17100 | 10600 -800 35000 17900 | 10600 -800 35000 17900', j(`[k(1), k(4), k(5), k(9), k(10), k(15)].join(' | ')`));
ok('ustunlar hamma qavatda ustma-ust: osilib chiqqan qism chetida ustun yoʻq', j(`var B = Array.from({ length: 15 }, (_, i) => nuqtalar(M1, i + 1)); B.slice(1).map((C, i) => C.filter(p => !B[i].some(r => Math.hypot(p[0] - r[0], p[1] - r[1]) < 420)).length).join('')`) === '0'.repeat(14), j(`B.slice(1).map((C, i) => C.filter(p => !B[i].some(r => Math.hypot(p[0] - r[0], p[1] - r[1]) < 420)).length).join('')`));
ok('ustunlar oʻqlar kesishgan joyda, ortiqchasi yoʻq', j(`[1, 5, 10].map(q => nuqtalar(M1, q).length).join()`) === '24,16,16', j(`[1, 5, 10].map(q => nuqtalar(M1, q).length).join()`));
ok('minora chetidagi oʻqda ortiqcha koʻtaruvchi toʻsin yoʻq', j(`CK.tayanch(M1).tosin.length + CK.tayanch(M1).ustun.length`) === 0, j(`kor(CK.tayanch(M1))`));
j(`var ogoh = S => { const X = BP.expand(S); return BP.tekshir(S, X, analyze(X)); }, faqat = L => L.filter(x => x.tur !== 'zina').map(x => x.matn).join(' / ');`);
ok('yangi ogohlantirish faqat terrasa ostidagi shift haqida, bir bosishda tuzaladi', j(`var OG = ogoh(M1).filter(x => x.tur !== 'zina'); OG.length === 1 && /4-qavat: terrasa ostida/.test(OG[0].matn) && faqat(ogoh(Q(M1, OG[0].tuzat.op))) === ''`), j(`faqat(ogoh(M1))`));
};
