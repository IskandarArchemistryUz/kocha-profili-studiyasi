/* Qiyshiq burchakli bino (qiyshiq.js): uchi qiya kesilgan bitta yaxlit kontur */
export default ({ J, j, ok, rad }) => {
j(`var Q = (S, ...L) => L.reduce((T, op) => BP.apply(T, op), S), kor = o => JSON.stringify(o), yuza = P => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2e6;
var S0 = OQ.yasa({ x: [6000, 6000, 6000, 6000, 6000, 6000], y: [5000, 5000, 5000], qavat: 7 }), qKO = Q(S0, { a: 'qiya', t: 'KO', x: 5000, y: 4000 }), qHO = Q(S0, { a: 'qiya', t: 'HO', x: 5000, y: 4000 }), qKC = Q(S0, { a: 'qiya', t: 'KC', x: 5000, y: 4000 }), qHC = Q(S0, { a: 'qiya', t: 'HC', x: 5000, y: 4000 });
var qTR = Q(S0, { a: 'qiya', t: 'KO', x: 6000 }), qPR = Q(qTR, { a: 'qiya', t: 'HC', x: 6000 });`);

/* ---------- shakl ---------- */
for (const [n, t] of [['KO', 'KQOHC'], ['HO', 'KOQHC'], ['KC', 'KOHCR'], ['HC', 'KOHRC'], ['TR', 'KQHC'], ['PR', 'KQHR']]) {
  ok(`q${n}: fasadlar kontur boʻylab`, j(`QB.fasadlar(q${n}).join('')`) === t, j(`QB.fasadlar(q${n}).join('')`));
  ok(`q${n}: qoʻshni fasadlar uchma-uch`, j(`(() => { const F = QB.fasadlar(q${n}).map(f => BP.fasInfo(q${n}, f, 'L2')); return F.every((I, i) => { const N = F[(i + 1) % F.length]; return [[I.a, N.b], [I.b, N.a]].some(([p, q]) => p && q && V.len(V.sub(p, q)) < 2); }); })()`) === true, j(`kor(QB.fasadlar(q${n}).map(f => { const I = BP.fasInfo(q${n}, f, 'L2'); return [f, I.a, I.b]; }))`));
  for (const q of [1, 3]) { const kesik = { TR: 45, PR: 90 }[n] ?? 10, net = 36 * 15 - kesik; ok(`q${n} ${q}-qavat: devor oʻqi ichidagi yuza ${net} m²`, Math.abs(j(`yuza(QB.halqa(q${n}, ${q}).R.map(g => g.V))`) - net) < .05, j(`yuza(QB.halqa(q${n}, ${q}).R.map(g => g.V))`)); }
  ok(`q${n}: bitta xona`, j(`BP.xonalar(q${n}.M, 'L2').length`) === 1 && j(`BP.xonalar(q${n}.M, 'L2')[0].poly.length`) === t.length, j(`kor(BP.xonalar(q${n}.M, 'L2').map(r => r.poly.length))`));
  ok(`q${n}: yana toʻgʻri burchak`, j(`var A = Q(q${n}, { a: 'qiya-' }); [QB.fasadlar(A).join(''), Math.round(BP.xonalar(A.M, 'L2')[0].net * 10) === Math.round(BP.xonalar(S0.M, 'L2')[0].net * 10)].join()`) === 'KOHC,true', j(`QB.fasadlar(A).join('')`)); }
ok('toʻrtburchak oʻzgarmagan', j(`QB.fasadlar(S0).join('')`) === 'KOHC');
ok('kesilgan joy tashqarida', j(`[QSH.ichida(qKO, 35000, 14000), QSH.ichida(qKO, 10000, 14000), QSH.ichida(qKO, 35000, 1000)].join()`) === 'false,true,true');
rad('kesik juda kichik', `Q(S0, { a: 'qiya', t: 'KO', x: 500, y: 4000 })`, /kamida/);
rad('fasad qolmaydi', `Q(S0, { a: 'qiya', t: 'KO', x: 33000, y: 4000 })`, /kamida/);
rad('L shakli bilan birga boʻlmaydi', `Q(S0, { a: 'burchak', t: 'O', x: 12000, y: 7000 }, { a: 'qiya', t: 'KC', x: 5000, y: 4000 })`, /L shakli/);

/* ---------- qavatlar va hajm ---------- */
for (const n of ['KO', 'TR', 'PR']) {
  ok(`q${n}: qavat qoʻshiladi`, j(`var A = Q(q${n}, { a: 'qavat', n: 9 }); [BP.nQ(A), QB.fasadlar(A).join('') === QB.fasadlar(q${n}).join('')].join()`) === '9,true', j(`BP.nQ(A)`));
  ok(`q${n}: kamchiliklar roʻyxati xatosiz`, j(`Array.isArray(BP.kamchilik ? BP.kamchilik(q${n}) : [])`));
  ok(`q${n}: chizma, kesim va hisob xatosiz`, j(`(() => { QB.plitalar(q${n}); KN.sinch(q${n}); BP.hisob && BP.hisob(q${n}); return 1; })()`) === 1, j(`(() => { const X = []; for (const [k, f] of [['plita', () => QB.plitalar(q${n})], ['sinch', () => KN.sinch(q${n})]]) try { f(); } catch (e) { X.push(k + ' ' + e.message); } return X.join(); })()`)); }

/* ---------- tom: har turi qiya kontur ichida qoladi, uni toʻliq yopadi ---------- */
j(`var tomXato = (S, t) => { const A = BP.apply(S, { a: 'tom', t }), Q = TM.qur(A), X = [], e = Q.t.tekis ? Q.t.kar || 0 : Q.e, son = v => Math.round(v);
  Q.F.forEach(f => f.P.forEach(p => { if (!QSH.ichida(A, p[0], p[1], 200 + Q.e + 2)) X.push('qirra tashqarida ' + p.map(son)); }));
  const B = BP.bino(A); let teshik = 0; for (let x = B.xl + 37; x < B.xr; x += 611) for (let y = B.yl + 41; y < B.yh; y += 577) if (QSH.ichida(A, x, y, 150) && TM.zi(Q.F, x, y) == null) teshik++; if (teshik) X.push('teshik ' + teshik);
  const Y = TM.yuzalar(A).P; if (Y.some(f => f.P.some(p => !p.every(isFinite)))) X.push('NaN'); const uz = Y.flatMap(f => f.P).filter(p => !QSH.ichida(A, p[0], p[2], 200 + e + 200)); if (uz.length) X.push('yuza tashqarida ' + uz.length + ' ' + uz[0].map(son));
  if (!Q.t.tekis) QB.fasadlar(A).forEach(f => { const L = TM.tepasi(A, f), M = TM.tomoni(A, f); if (!L.length || Math.abs(L[0][0] - M.a) > 60 || Math.abs(L[L.length - 1][0] - M.b) > 60) X.push(f + ' devor tepasi ' + kor(L.map(p => p.map(son))) + ' ' + son(M.a) + '..' + son(M.b)); });
  return X.join('; '); };`);
for (const n of ['KO', 'HC', 'TR', 'PR']) for (const t of JSON.parse(j(`JSON.stringify(Object.keys(TM.TUR))`))) { const x = j(`(() => { try { return tomXato(q${n}, '${t}'); } catch (e) { return e.stack.split('\\n').slice(0, 3).join(' '); } })()`); ok(`q${n}: ${t} tomi`, x === '', x.slice(0, 300)); }
};
