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
/* konstruktor fasadi (qovurgʻa, toʻlqin …) faqat toʻrt tomonni biladi: u ham L konturi boʻylab ketishi kerak */
j(`var kon = (S, modul, forma) => BP.apply(S, { a: 'fasadT', r: { modul: { tur: modul }, forma: { tur: forma } } });
var devori = S => { const B = BP.bino(S), k = LSH.kesik(S), O = k.t === 'O', s = O ? 1 : -1, n = {}, Y = { K: [2, B.yh + 200], H: [2, B.yl - 200], I: [2, k.y - 200], O: [0, B.xr + 200], C: [0, B.xl - 200], J: [0, k.x + 200 * s] }; let ichida = 0;
  UF.tashqi(S).forEach(g => { for (let i = 0; i < g.pos.length; i += 9) { const m = [0, 1, 2].map(a => (g.pos[i + a] + g.pos[i + 3 + a] + g.pos[i + 6 + a]) / 3 * 1000); if (m[1] < 9000) continue; const [x, , y] = m; if ((x - k.x) * s > 1700 && y < k.y - 1700) ichida++;
    Object.keys(Y).forEach(f => { const [a, v] = Y[f], u = a ? x : y, [p, q] = f === 'I' ? [k.x, O ? B.xr : B.xl] : f === 'J' ? [B.yl, k.y] : f === 'H' ? [k.x, O ? B.xl : B.xr] : f === (O ? 'O' : 'C') ? [k.y, B.yh] : a ? [B.xl, B.xr] : [B.yl, B.yh], w = (u - p) / (q - p); if (Math.abs(m[a] - v) < 700 && w > 0 && w < 1) { const c = f + Math.floor(w * 4); n[c] = (n[c] || 0) + 1; } }); } });
  return { ichida, bosh: Object.keys(Y).flatMap(f => [0, 1, 2, 3].map(i => f + i)).filter(c => !n[c]) }; };`);
for (const L of ['L1', 'L2']) for (const [m, f] of [['qovurga', 'tolqin'], ['gisht', 'tekis'], ['ravoq', 'tekis']]) {
  ok(`${L}, ${m}: olti tomonning hammasida devor bor, kesilgan joy boʻsh`, j(`kor(devori(kon(${L}, '${m}', '${f}')))`) === '{"ichida":0,"bosh":[]}', j(`kor(devori(kon(${L}, '${m}', '${f}')))`));
  ok(`${L}, ${m}: har tomonda konstruktor oynasi oʻz oraligʻida`, j(`var U = kon(${L}, '${m}', '${f}'); kor(QB.fasadlar(U).filter(f => { const I = QB.info(U, f, 4); return !I.bays.some(b => { const w = UF.oynalar(U, I, 4, b)[0]; return w && w.t0 >= b.x0 - 1 && w.t1 <= b.x1 + 1; }); }))`) === '[]', j(`kor(QB.fasadlar(U).map(f => { const I = QB.info(U, f, 4); return f + I.bays.map(b => UF.oynalar(U, I, 4, b).length).join(''); }))`)); }
ok('hamma fasadda oyna bor', j(`QB.fasadlar(L1).every(f => QB.kataklar(L1, f, 3).length > 0)`), j(`kor(QB.fasadlar(L1).map(f => QB.kataklar(L1, f, 3).length))`));
ok('ichki burchak tomonga ham bezak tushadi', j(`Q(L1, { a: 'katak', f: 'I', q: [2, 3], o: 2, k: 'balkon' }).fas.I.q.length`) > j(`L1.fas.I.q.length`));
ok('uslub hamma tomonga qoʻllanadi', j(`var U = BP.apply(L1, { a: 'fasad', id: KTL.FASAD[1].id }); kor(['K', 'I', 'J'].map(f => U.fas[f].x.length > 0))`) === '[true,true,true]', j(`kor(['K','I','J'].map(f => U.fas[f].x.length))`));
ok('tomdagi gumbaz qirqilmaydi, ikki marta ham chiqmaydi', j(`var U = BP.apply(L1, { a: 'fasadT', r: { uslub: 'temuriy' } }), G = UF.tashqi(U).find(g => g.rol === 'zar'), X = []; for (let i = 0; i < G.pos.length; i += 3) if (G.pos[i + 1] > 22.5) X.push(G.pos[i]); [X.length / 3, X.every(x => x > 5 && x < 31)].join()`) === '160,true', j(`[X.length / 3, Math.min(...X), Math.max(...X)].join()`));
ok('hajmi hisoblanadi', j(`BP.expand(L1, {}).el.length`) > 100);
ok('yengil shakli olti burchakli', j(`BL.yengil(L1).k[0].length`) === 12, j(`kor(BL.yengil(L1).k)`));
};
