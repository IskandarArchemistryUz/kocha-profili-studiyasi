/* L shaklli bino (burchak.js): bitta yaxlit kontur, olti fasad, ichki burchak */
export default ({ J, j, ok, rad }) => {
j(`var Q = (S, ...L) => L.reduce((T, op) => BP.apply(T, op), S), kor = o => JSON.stringify(o), yuza = P => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2e6, atrof = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + Math.hypot(p.x - q.x, p.y - q.y); }, 0) / 1000;
var S0 = OQ.yasa({ x: [6000, 6000, 6000, 6000, 6000, 6000], y: [6000, 6000, 6000, 6000, 6000], qavat: 7 }), L1 = Q(S0, { a: 'burchak', t: 'O', x: 12000, y: 18000 }), L2 = Q(S0, { a: 'burchak', t: 'C', x: 24000, y: 18000 });`);

/* ---------- shakl ---------- */
ok('oltita fasad', j(`Object.keys(L1.fas).sort().join('')`) === 'CHIJKO', j(`Object.keys(L1.fas).join('')`));
ok('fasadlar kontur boʻylab: oʻng tomoni kesilgan', j(`QB.fasadlar(L1).join('')`) === 'KOIJHC', j(`QB.fasadlar(L1).join('')`));
ok('fasadlar kontur boʻylab: chap tomoni kesilgan', j(`QB.fasadlar(L2).join('')`) === 'KOHJIC', j(`QB.fasadlar(L2).join('')`));
ok('toʻrtburchakda tartib oʻzgarmagan', j(`QB.fasadlar(S0).join('')`) === 'KOHC');
for (const L of ['L1', 'L2']) for (const q of [1, 2, 7]) {
  ok(`${L} ${q}-qavat: tashqi yuza 674,6 m²`, Math.abs(j(`yuza(QB.halqa(${L}, ${q}).P)`) - (36.4 * 12.4 + 12.4 * 18)) < .1, j(`yuza(QB.halqa(${L}, ${q}).P)`));
  ok(`${L} ${q}-qavat: atrofi oʻrab turgan toʻrtburchakniki bilan teng`, Math.abs(j(`atrof(QB.halqa(${L}, ${q}).P)`) - 133.6) < .01, j(`atrof(QB.halqa(${L}, ${q}).P)`)); }
ok('bitta xona, olti burchak', j(`BP.xonalar(L1.M, 'L2').map(r => r.poly.length).join()`) === '6');
ok('1-qavat ham shu shaklda', j(`BP.xonalar(L1.M, 'L1').map(r => r.poly.length).join()`) === '6');
ok('kesilgan joy konturdan tashqarida', j(`[LSH.ichida(L1, 30000, 6000), LSH.ichida(L1, 6000, 6000), LSH.ichida(L1, 30000, 24000), LSH.ichida(S0, 30000, 6000)].join()`) === 'false,true,true,true');
ok('ustunlar faqat bino ichida', j(`OQ.ustunJoy(L1).every(p => LSH.ichida(L1, p.x, p.y))`) && j(`OQ.ustunJoy(L1).length`) === 7 * 3 + 3 * 3, j(`OQ.ustunJoy(L1).length`));

/* ---------- burchakni oʻzgartirish ---------- */
ok('burchak qayta surilsa, fasadlar soni oʻsha', j(`var A = Q(L1, { a: 'burchak', t: 'O', x: 18000, y: 12000 }); [Object.keys(A.fas).length, Math.round(BP.xonalar(A.M, 'L2')[0].net)].join()`) === '6,' + Math.round(J(`BP.xonalar(Q(S0, { a: 'burchak', t: 'O', x: 18000, y: 12000 }).M, 'L2')[0].net`)));
ok('tomoni almashadi', j(`QB.fasadlar(Q(L1, { a: 'burchak', t: 'C', x: 24000, y: 18000 })).join('')`) === 'KOHJIC');
ok('yana toʻrtburchak boʻladi', j(`var A = Q(L1, { a: 'burchak-' }); [Object.keys(A.fas).join(''), BP.xonalar(A.M, 'L2')[0].poly.length, Math.round(BP.xonalar(A.M, 'L2')[0].net) === Math.round(BP.xonalar(S0.M, 'L2')[0].net)].join()`) === 'KHOC,4,true', j(`Object.keys(A.fas).join('')`));
ok('oʻqda boʻlmagan joyga kesilsa, oʻsha joyda yangi oʻq paydo boʻladi', j(`var A = Q(S0, { a: 'burchak', t: 'O', x: 14000, y: 16000 }); [OQ.joy(A, 'x').includes(14000), OQ.joy(A, 'y').includes(16000)].join()`) === 'true,true');
rad('qanot juda ensiz', `Q(S0, { a: 'burchak', t: 'O', x: 1000, y: 18000 })`, /kamida/);
rad('kesilgan boʻlagi juda kichik', `Q(S0, { a: 'burchak', t: 'O', x: 35500, y: 18000 })`, /kamida/);
ok('oʻq surilsa, ichki burchak ham suriladi', j(`var A = Q(L1, { a: 'oq', t: 'x', i: 0, v: 7000 }); QB.halqa(A, 2).P.some(p => Math.abs(p.x - 13200) < 1) && QB.fasadlar(A).length === 6`));
rad('oʻq burchakdan oʻtib ketmaydi', `Q(L1, { a: 'oq-', t: 'x', id: L1.oq.x[6][0] }, { a: 'oq-', t: 'x', id: L1.oq.x[5][0] }, { a: 'oq-', t: 'x', id: L1.oq.x[4][0] }, { a: 'oq-', t: 'x', id: L1.oq.x[3][0] })`, /./);

/* ---------- ichki devorlar ---------- */
j(`var W0 = Q(S0, { a: 'devor+', p: [18000, 0], r: [18000, 30000] }, { a: 'devor+', p: [0, 12000], r: [36000, 12000] }), W1 = Q(W0, { a: 'burchak', t: 'O', x: 12000, y: 18000 })`);
ok('devorning tashqarida qolgan boʻlagi kesiladi', j(`OQ.chiziqda(W1, 'L2').every(w => (w.tik ? [[w.c, w.a + 50], [w.c, w.b - 50]] : [[w.a + 50, w.c], [w.b - 50, w.c]]).every(([x, y]) => LSH.ichida(W1, x, y, 1)))`), j(`kor(OQ.chiziqda(W1, 'L2').map(w => [w.tik, w.c, w.a, w.b]))`));

/* ---------- tom ustidagi narsalar ---------- */
for (const L of ['L1', 'L2']) for (const op of [{ t: 'tekis', p: { yash: 'bor' } }, { t: 'tekis', p: { pan: 'bor' } }, { t: 'bog' }, { t: 'teras' }]) {
  const osma = j(`TM.yuzalar(BP.apply(${L}, ${JSON.stringify({ a: 'tom', ...op })})).P.flatMap(y => y.P).filter(p => !LSH.ichida(${L}, p[0], p[2], 1500)).length`);
  ok(`${L} ${JSON.stringify(op)}: hovli ustida hech narsa osilib turmaydi`, osma === 0, osma); }

/* ---------- konstruksiya: ustun va toʻsin ---------- */
for (const L of ['L1', 'L2']) { j(`var K1 = KN.sinch(BP.apply(${L}, { a: 'kon', tz: 'karkas' }))`);
  ok(`${L}: karkas ustunlari faqat bino ichida`, j(`K1.U.length`) === 7 * 3 + 3 * 3 && j(`K1.U.every(u => LSH.ichida(${L}, u.p.x, u.p.y))`), j(`kor([K1.U.length, K1.U.filter(u => !LSH.ichida(${L}, u.p.x, u.p.y)).length])`));
  ok(`${L}: toʻsinlar hovli ustidan oʻtmaydi`, j(`K1.B.length > 0 && K1.B.every(b => LSH.ichida(${L}, (b.a.x + b.b.x) / 2, (b.a.y + b.b.y) / 2))`)); }

/* ---------- fasad ---------- */
ok('hamma fasadda oyna bor', j(`QB.fasadlar(L1).every(f => QB.kataklar(L1, f, 3).length > 0)`), j(`kor(QB.fasadlar(L1).map(f => QB.kataklar(L1, f, 3).length))`));
ok('ichki burchak tomonga ham bezak tushadi', j(`Q(L1, { a: 'katak', f: 'I', q: [2, 3], o: 2, k: 'balkon' }).fas.I.q.length`) > j(`L1.fas.I.q.length`));
ok('uslub hamma tomonga qoʻllanadi', j(`var U = BP.apply(L1, { a: 'fasad', id: KTL.FASAD[1].id }); kor(['K', 'I', 'J'].map(f => U.fas[f].x.length > 0))`) === '[true,true,true]', j(`kor(['K','I','J'].map(f => U.fas[f].x.length))`));
ok('hajmi hisoblanadi', j(`BP.expand(L1, {}).el.length`) > 100);
ok('yengil shakli olti burchakli', j(`BL.yengil(L1).k[0].length`) === 12, j(`kor(BL.yengil(L1).k)`));
};
