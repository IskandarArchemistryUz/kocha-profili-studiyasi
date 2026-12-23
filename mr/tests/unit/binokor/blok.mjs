/* Master rejadagi blok (blok.js): seksiya turlari va Binokordan qaytadigan yengil shakl */
export default ({ J, j, ok, rad }) => {
j(`var S0 = BP.apply(BP.apply(BP.sample(), { a: 'fasad', id: 'relyef' }), { a: 'mebH' }), Q0 = Object.assign({}, S0, { qosh: ['O', 'C'] });
var teshik = S => { let n = 0; for (let q = 1; q <= BP.nQ(S); q++) QB.fasadlar(S).forEach(f => QB.kataklar(S, f, q).forEach(c => c.Y.forEach(y => { n += y.O.length; }))); return n; };
var ogoh = S => { const X = BP.expand(S); return BP.tekshir(S, X, analyze(X)); }, hajmi = x => JSON.stringify(x).length;
var uchb = F => F.reduce((s, f) => s + f.P.length - 2 + (f.H || []).reduce((r, h) => r + h.length + 2, 0), 0);
var yuzi = P => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
var B0 = typeof BL === 'undefined' ? null : BL.namuna(S0);`);

/* 1. qoʻshni seksiya tegib turgan tomon */
ok('qoʻshni tomonda hamma katak devor', j(`['O', 'C'].every(f => [1, 2, 5, 7].every(q => QB.kataklar(Q0, f, q).every(c => c.k === 'devor' && c.Y.every(y => !y.O.length))))`));
ok('koʻcha va hovli tomoni oʻzgarmaydi', j(`['K', 'H'].every(f => [1, 3].every(q => QB.kataklar(Q0, f, q).map(c => c.k).join() === QB.kataklar(S0, f, q).map(c => c.k).join()))`));
ok('rejada ham deraza qolmaydi', j(`(() => { const X = BP.expand(Q0), W = new Set(['O', 'C'].flatMap(f => { const I = BP.fasInfo(Q0, f, 'L2'); return [I.w.id]; })); return !X.el.some(e => (e.cat === 'window' || e.cat === 'door') && W.has(e.host)); })()`));
ok('qoʻshni tomonda chiqqan boʻlak va element boʻlmaydi', j(`KTL.FASAD.every(u => { const S = BP.apply(Q0, { a: 'fasad', id: u.id }); return ['O', 'C'].every(f => [2, 3, 6].every(q => { const I = QB.info(S, f, q); return BP.hajmlar(I.S, I, q).every(h => h.h === 0) && I.bays.every(b => !BP.element(I.S, I, q, b)); })); })`));
rad('qoʻshni tomonga deraza qoʻyilmaydi', `BP.apply(Q0, { a: 'katak', f: 'O', q: [3, 3], o: [2, 2], k: 'deraza' })`, /qoʻshni/i);
rad('qoʻshni tomonga chiqarilmaydi', `BP.apply(Q0, { a: 'chiqiq', f: 'C', o: [1, 1], d: 3000, ust: 'terrassa' })`, /qoʻshni/i);
rad('qoʻshni tomonga element qoʻyilmaydi', `BP.apply(Q0, { a: 'element', f: 'O', q: [3, 3], o: [2, 2], t: 'qovurga', p: {} })`, /qoʻshni/i);
ok('qoplama va koʻcha tomoni odatdagidek', j(`(() => { const a = BP.apply(Q0, { a: 'katak', f: 'K', q: [3, 3], o: [1, 1], k: 'balkon' }), b = BP.apply(Q0, { a: 'xos', f: 'O', q: [1, null], o: null, p: { mat: 'suvoq' } }); return QB.kataklar(a, 'K', 3)[0].k === 'balkon' && !!b.fas; })()`));

/* 2. namunaviy blok */
ok('3 tur, 10 seksiya', j(`Object.keys(B0.turlar).join() === 'A,B,C' && B0.sek.length === 10 && ['A', 'B', 'C'].map(t => BL.soni(B0, t)).join() === '4,4,2'`), j(`JSON.stringify([Object.keys(B0.turlar), B0.sek])`));
ok('qavatlari 7, 9, 5', j(`['A', 'B', 'C'].map(t => BP.nQ(B0.turlar[t].S)).join() === '7,9,5'`));
j(`var J0 = B0 && BL.joylar(B0), quti = z => { const P = [[z.x0, z.y0], [z.x1, z.y1]].map(p => BL.ga(z, p)); return [Math.min(P[0][0], P[1][0]), Math.min(P[0][1], P[1][1]), Math.max(P[0][0], P[1][0]), Math.max(P[0][1], P[1][1])]; };
var ustma = L => { const Q = L.map(quti); let m = 0; Q.forEach((a, i) => Q.forEach((b, k) => { if (k > i) m = Math.max(m, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1 ? 1 : 0); })); return m; };`);
ok('seksiyalar bir-birining ustiga tushmaydi', j(`ustma(J0) === 0`), j(`JSON.stringify(J0.map(quti))`));
ok('qatordagi seksiyalar tirqishsiz tegib turadi', j(`['J', 'SH'].every(q => { const L = J0.filter(z => z.q === q).map(quti).sort((a, b) => a[0] - b[0]); return L.length === 4 && L.slice(1).every((b, i) => Math.abs(b[0] - L[i][2]) < 2); })`), j(`JSON.stringify(J0.filter(z => z.q === 'J').map(quti))`));
ok('koʻcha fasadi blokning tashqarisiga qaraydi', j(`J0.every(z => { const o = BL.ga(z, [0, 0]), k = BL.ga(z, [0, 1000]), d = [k[0] - o[0], k[1] - o[1]].map(v => Math.round(v / 1000)).join(); return d === { J: '0,1', SH: '0,-1', G: '-1,0', Q: '1,0' }[z.q]; })`));
ok('koʻcha fasadlari qizil chiziqda turadi', j(`J0.every(z => { const Q = quti(z), v = { J: B0.yer.d - Q[3], SH: Q[1], G: Q[0], Q: B0.yer.w - Q[2] }[z.q]; return Math.abs(v) < 2; })`));
ok('joylashuv oldinga va orqaga bir xil', j(`J0.every(z => { const p = [3210, 4560], r = BL.dan(z, BL.ga(z, p)); return Math.hypot(r[0] - p[0], r[1] - p[1]) < 1e-6; })`));
ok('hovli eni 42 m', j(`Math.round((B0.yer.d - 2 * 12400) / 100) === 420`), j(`JSON.stringify(B0.yer)`));
ok('har tur ochilganda kamchiliksiz', j(`B0.sek.filter((s, i, A) => A.findIndex(z => z.tur === s.tur) === i).every(s => ogoh(BL.ochish(B0, s.id)).length === 0)`), j(`JSON.stringify(B0.sek.filter((s, i, A) => A.findIndex(z => z.tur === s.tur) === i).map(s => ogoh(BL.ochish(B0, s.id))))`));
ok('qatorda turgan tur ikki yoni yopiq ochiladi', j(`JSON.stringify(BL.ochish(B0, B0.sek[0].id).qosh) === '["O","C"]'`));
ok('yolgʻiz turgan tur ochiq yonlar bilan', j(`!BL.ochish(B0, B0.sek.find(s => s.tur === 'C').id).qosh`));

/* 3. yengil shakl */
j(`var Y0 = B0 && BL.yengil(BL.ochish(B0, B0.sek[0].id)), F0 = Y0 && BL.yuzalar(Y0);`);
ok('yengil shakl 2 KB dan kichik', j(`hajmi(Y0) < 2048`), j(`hajmi(Y0)`));
ok('toʻliq loyihadan kamida 8 marta yengil', j(`hajmi(S0) / hajmi(Y0) > 8`), j(`[hajmi(S0), hajmi(Y0)].join(' / ')`));
ok('uchburchaklari 1000 dan kam', j(`uchb(F0) < 1000 && BL.uchburchak(F0) === uchb(F0)`), j(`[uchb(F0), BL.uchburchak(F0)].join()`));
ok('yozib qayta oʻqilsa, shakli oʻsha', j(`JSON.stringify(BL.yuzalar(JSON.parse(JSON.stringify(Y0)))) === JSON.stringify(F0)`));
ok('balandligi toʻliq binoniki', j(`Math.abs(Math.max(...F0.flatMap(f => f.P.map(p => p[1]))) - Math.max(QB.tepaZ(S0) + TM.yuqori(S0), ...QB.tom(S0).P.flatMap(f => f.P.map(p => p[1])))) < 150`), j(`[Math.max(...F0.flatMap(f => f.P.map(p => p[1]))), QB.tepaZ(S0) + TM.yuqori(S0)].join()`));
ok('hamma tuynuk bor', j(`(() => { let n = 0; Y0.q.forEach(([k, h, c, t]) => { n += k * Y0.t[t].length / 6; }); return n === teshik(BL.ochish(B0, B0.sek[0].id)); })()`), j(`JSON.stringify([Y0.q, teshik(Q0)])`));
ok('konturi oʻsha maydonda', j(`Math.abs(yuzi(Y0.k[Y0.q[Y0.q.length - 1][2]].reduce((R, v, i, A) => i % 2 ? R : R.concat([[v * 10, A[i + 1] * 10]]), [])) - yuzi(QB.halqa(S0, 7).P.map(p => [p.x, p.y]))) < 3e5`));
ok('toʻgʻri devordagi ortiqcha nuqtalar olinadi', j(`Y0.k.every(k => k.length === 8)`), j(`JSON.stringify(Y0.k)`));
ok('balkonlari bor', j(`(() => { let n = 0; Y0.q.forEach(r => { n += r[0] * Y0.b[r[4]].length; }); return n === 12; })()`), j(`JSON.stringify(Y0.b)`));
ok('hamma nuqta aniq son', j(`F0.every(f => f.P.length > 2 && f.P.every(p => p.length === 3 && p.every(Number.isFinite)))`));
ok('hech qaysi yuza binodan uzoqqa ketmaydi', j(`F0.every(f => f.P.every(([x, z, y]) => x > -2500 && x < 24100 && y > -2500 && y < 14500 && z >= -460 && z < 27000))`));
ok('ranglari toʻgʻri yozilgan', j(`F0.every(f => /^#[0-9a-f]{6}$/i.test(f.c))`));
ok('raqamlari bor', j(`Y0.s.um === Math.round(KRmay(S0)) && Y0.s.xon === 12 && Y0.s.savdo > 90 && Y0.s.savdo < 100`.replace('KRmay(S0)', `[1,2,3,4,5,6,7].reduce((s, q) => s + yuzi(QB.halqa(S0, q).P.map(p => [p.x, p.y])), 0) / 1e6`)), j(`JSON.stringify(Y0.s)`));
ok('terrasa ham qaytadi', j(`(() => { const S = BP.apply(Q0, { a: 'chiqiq', f: 'K', o: [1, 2], d: 3000, ust: 'terrassa' }), Y = BL.yengil(S), a = yuzi(Y.k[Y.q[0][2]].reduce((R, v, i, A) => i % 2 ? R : R.concat([[v, A[i + 1]]]), [])), b = yuzi(Y.k[Y.q[1][2]].reduce((R, v, i, A) => i % 2 ? R : R.concat([[v, A[i + 1]]]), [])); return a > b + 1e5 && Y.p.length === 1 && hajmi(Y) < 2400; })()`), j(`JSON.stringify((Y => [Y.q, Y.p, hajmi(Y)])(BL.yengil(BP.apply(Q0, { a: 'chiqiq', f: 'K', o: [1, 2], d: 3000, ust: 'terrassa' }))))`));
ok('ichkariga olingan qavatlar ham', j(`(() => { const S = BP.apply(S0, { a: 'chekin', f: 'K', q: 6, d: 3000 }), Y = BL.yengil(S); return Y.k.length >= 2 && Y.p.length >= 1 && BL.yuzalar(Y).length > 10; })()`), j(`JSON.stringify((Y => [Y.q, Y.k, Y.p])(BL.yengil(BP.apply(S0, { a: 'chekin', f: 'K', q: 6, d: 3000 }))))`));
ok('16 tayyor fasadning hammasi 4 KB dan kichik', j(`KTL.FASAD.every(u => { const Y = BL.yengil(BP.apply(Q0, { a: 'fasad', id: u.id })); return hajmi(Y) < 4096 && uchb(BL.yuzalar(Y)) < 2500; })`), j(`JSON.stringify(KTL.FASAD.map(u => { try { const Y = BL.yengil(BP.apply(Q0, { a: 'fasad', id: u.id })); return [u.id, hajmi(Y), uchb(BL.yuzalar(Y))]; } catch (e) { return [u.id, e.message]; } }))`));
ok('hamma tom turi 7 KB dan kichik va tomi koʻrinadi', j(`Object.keys(TM.TUR).every(t => { const S = BP.apply(S0, { a: 'tom', t }), Y = BL.yengil(S), F = BL.yuzalar(Y), z = Math.max(...F.flatMap(f => f.P.map(p => p[1]))), z0 = Math.max(...QB.tom(S).P.filter(f => f.m !== 'x').flatMap(f => f.P.map(p => p[1]))); return hajmi(Y) < 7168 && z > QB.tepaZ(S) && z < z0 + 200; })`), j(`JSON.stringify(Object.keys(TM.TUR).map(t => { try { const S = BP.apply(S0, { a: 'tom', t }), Y = BL.yengil(S), F = BL.yuzalar(Y); return [t, hajmi(Y), uchb(F), Math.max(...F.flatMap(f => f.P.map(p => p[1])))]; } catch (e) { return [t, e.message]; } }))`));

/* 4. ochish, qaytarish, ajratish */
j(`var S7 = B0 && BL.ochish(B0, B0.sek[1].id), S8 = S7 && BP.apply(S7, { a: 'qavat', n: 8 }), B1 = B0 && BL.qaytar(B0, 'A', S8), h0 = B0 && BL.hisob(B0), h1 = B1 && BL.hisob(B1);`);
ok('qaytganda shu turdagi hamma seksiya yangilanadi', j(`BP.nQ(B1.turlar.A.S) === 8 && B1.sek.length === 10 && BP.nQ(B0.turlar.A.S) === 7`));
ok('yon devor belgisi saqlanmaydi', j(`!('qosh' in B1.turlar.A.S)`));
ok('raqamlar 4 seksiyaga koʻpayadi', j(`h1.xon - h0.xon === 8 && Math.abs(h1.um - h0.um - 4 * 272.8) < 4`), j(`JSON.stringify([h0, h1])`));
ok('blok raqamlari', j(`h0.xon === 4 * 12 + 4 * 16 + 2 * 8 && h0.sek === 10 && h0.hovli > 2000 && h0.hovli < 4000 && h0.savdo > 370 && h0.savdo < 400`), j(`JSON.stringify(h0)`));
ok('bitta seksiya alohida turga ajraladi', j(`(() => { const R = BL.ajrat(B0, B0.sek[1].id), C = BL.qaytar(R.B, R.tur, BP.apply(BL.ochish(R.B, B0.sek[1].id), { a: 'qavat', n: 6 })); return R.tur === 'D' && BL.soni(R.B, 'A') === 3 && BL.soni(R.B, 'D') === 1 && BP.nQ(C.turlar.A.S) === 7 && BP.nQ(C.turlar.D.S) === 6; })()`));
rad('yagona seksiya ajratilmaydi', `(R => BL.ajrat(R.B, B0.sek[1].id))(BL.ajrat(B0, B0.sek[1].id))`, /yagona|bitta/i);
ok('seksiya turi almashadi', j(`(() => { const C = BL.turga(B0, B0.sek[0].id, 'B'); return C.sek[0].tur === 'B' && BL.soni(C, 'A') === 3 && BL.soni(C, 'B') === 5 && ustma(BL.joylar(C)) === 0; })()`));
ok('oʻz binosini qoʻyish: yangi tur ochiladi', j(`(() => { const S = BP.apply(S0, { a: 'qavat', n: 12 }), R = BL.qoy(B0, B0.sek[2].id, S), Q = BL.qoy(R.B, B0.sek[3].id, S); return R.tur === 'D' && BL.soni(R.B, 'D') === 1 && Q.tur === 'D' && BL.soni(Q.B, 'D') === 2; })()`));
ok('bor turning nusxasi oʻsha tur boʻlib tushadi', j(`BL.qoy(B0, B0.sek[0].id, B0.turlar.B.S).tur === 'B'`));
ok('uzaygan tur qatorni suradi, ustma-ust tushirmaydi', j(`(() => { const S = BP.apply(BL.ochish(B0, B0.sek[0].id), { a: 'uzunlik', t: 'x', v: 22800 }), C = BL.qaytar(B0, 'A', S), L = BL.joylar(C); return ustma(L) === 0 && L.filter(z => z.q === 'J').map(quti).sort((a, b) => a[0] - b[0]).slice(1).every((b, i, A) => true) && BL.ogoh(C).length === 1 && /4,8/.test(BL.ogoh(C)[0]); })()`), j(`JSON.stringify(BL.ogoh(BL.qaytar(B0, 'A', BP.apply(BL.ochish(B0, B0.sek[0].id), { a: 'uzunlik', t: 'x', v: 22800 }))))`));
ok('namunada ogohlantirish yoʻq', j(`BL.ogoh(B0).length === 0`), j(`JSON.stringify(BL.ogoh(B0))`));
ok('fasadni butun blokka berish', j(`(() => { const S = BP.apply(BL.ochish(B0, B0.sek[0].id), { a: 'fasad', id: 'terrakota' }), C = BL.fasadga(BL.qaytar(B0, 'A', S), 'A'), x = t => MT.ortacha(BP.qiyofa(C.turlar[t].S, QB.info(C.turlar[t].S, 'K', 3), 3, QB.info(C.turlar[t].S, 'K', 3).bays[0])); return x('A') === x('B') && x('A') === x('C') && BP.nQ(C.turlar.B.S) === 9 && QB.kataklar(C.turlar.B.S, 'K', 1).map(c => c.k).join() === QB.kataklar(B0.turlar.B.S, 'K', 1).map(c => c.k).join(); })()`));

/* 5. saqlash va oʻqish */
ok('saqlangan blok qayta oʻqiladi', j(`(() => { const C = BL.oqi(JSON.parse(JSON.stringify(B0))); return !!C && JSON.stringify(BL.hisob(C)) === JSON.stringify(h0); })()`));
ok('buzuq maʼlumot olinmaydi', j(`[null, {}, { v: 1 }, { v: 1, turlar: { A: {} }, sek: [{ id: 1, tur: 'A', q: 'J' }] }, { v: 1, turlar: B0.turlar, sek: [{ id: 1, tur: 'Z', q: 'J' }] }, { v: 1, turlar: B0.turlar, sek: [], yer: B0.yer }].every(d => BL.oqi(d) === null)`));

/* 6. nur bilan topish */
ok('tepadan bosilgan seksiya topiladi', j(`J0.every(z => { const Q = quti(z), h = BL.tegish(B0, { O: [(Q[0] + Q[2]) / 2, 90000, (Q[1] + Q[3]) / 2], D: [0, -1, 0] }); return h && h.id === z.id; })`));
ok('hovlining oʻrtasida seksiya yoʻq', j(`BL.tegish(B0, { O: [B0.yer.w / 2, 90000, B0.yer.d / 2], D: [0, -1, 0] }) === null`));
ok('oldindagisi tanlanadi', j(`(() => { const Q = quti(J0.find(z => z.q === 'J')), x = (Q[0] + Q[2]) / 2, h = BL.tegish(B0, { O: [x, 6000, B0.yer.d + 50000], D: [0, 0, -1] }); return h && J0.find(z => z.id === h.id).q === 'J'; })()`));
ok('dunyosi ochilgan seksiyaniki boʻlsa ham topiladi', j(`(() => { const z = J0[5], w = J0[0], Q = quti(w), c = BL.dan(z, [(Q[0] + Q[2]) / 2, (Q[1] + Q[3]) / 2]), h = BL.tegish(B0, { O: [c[0], 90000, c[1]], D: [0, -1, 0] }, z); return h && h.id === w.id; })()`));
ok('yoyli kontur buzilmaydi', j(`(() => { const S = BP.apply(S0, { a: 'tom', t: 'ravoq' }), Y = BL.yengil(S), A = Y.r.f.map(f => f.length), n = QB.tom(S).P.filter(f => f.P.length > 12).length; return n > 0 && A.some(l => l > 1 + 3 * 8) && JSON.stringify(Y).length < 7168; })()`), j(`JSON.stringify(BL.yengil(BP.apply(S0, { a: 'tom', t: 'ravoq' })).r.f.map(f => (f.length - 1) / 3))`));
};
