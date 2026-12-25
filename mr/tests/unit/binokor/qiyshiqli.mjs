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
ok('L shakli qiya uchga, qiya uch L shakliga almashadi, ikkalasi birga qolmaydi', j(`var A = Q(S0, { a: 'burchak', t: 'O', x: 12000, y: 7000 }, { a: 'qiya', t: 'KC', x: 5000, y: 4000 }), B = Q(qPR, { a: 'burchak', t: 'O', x: 12000, y: 7000 }); [LSH.bor(A), QSH.bor(A), QB.fasadlar(A).join(''), LSH.bor(B), QSH.bor(B), BP.bino(B).xr - BP.bino(B).xl].join()`) === 'false,true,KOHCR,true,false,36000', j(`[QB.fasadlar(A), QB.fasadlar(B)].join('|')`));
rad('pogʻona hali ishlamaydi', `Q(qKO, { a: 'chekin', t: 'pogona' })`, /hali ishlamaydi/);
rad('karkas fasad hali ishlamaydi', `Q(qKO, { a: 'fasadT', r: { uslub: 'karkas', qism: [{ t: 'ramka' }] } })`, /hali ishlamaydi/);

/* ---------- qavatlar va hajm ---------- */
for (const n of ['KO', 'TR', 'PR']) {
  ok(`q${n}: qavat qoʻshiladi`, j(`var A = Q(q${n}, { a: 'qavat', n: 9 }); [BP.nQ(A), QB.fasadlar(A).join('') === QB.fasadlar(q${n}).join('')].join()`) === '9,true', j(`BP.nQ(A)`));
  ok(`q${n}: kamchiliklar roʻyxati xatosiz`, j(`(() => { const o = S => { const X = BP.expand(S); return BP.tekshir(S, X, analyze(X)).filter(k => k.st === 'FAIL').length; }; return o(q${n}) <= o(S0); })()`) === true, j(`(() => { const X = BP.expand(q${n}); return kor(BP.tekshir(q${n}, X, analyze(X))); })()`));
  ok(`q${n}: chizma, kesim va hisob xatosiz`, j(`(() => { QB.plitalar(q${n}); KN.sinch(q${n}); BP.hisob && BP.hisob(q${n}); return 1; })()`) === 1, j(`(() => { const X = []; for (const [k, f] of [['plita', () => QB.plitalar(q${n})], ['sinch', () => KN.sinch(q${n})]]) try { f(); } catch (e) { X.push(k + ' ' + e.message); } return X.join(); })()`)); }

/* ---------- tom: har turi qiya kontur ichida qoladi, uni toʻliq yopadi ---------- */
j(`var tomXato = (S, t) => { const A = BP.apply(S, { a: 'tom', t }), Q = TM.qur(A), X = [], e = Q.t.tekis ? Q.t.kar || 0 : Q.e, son = v => Math.round(v);
  Q.F.forEach(f => f.P.forEach(p => { if (!QSH.ichida(A, p[0], p[1], 200 + Q.e + 2)) X.push('qirra tashqarida ' + p.map(son)); }));
  const B = BP.bino(A); let teshik = 0; for (let x = B.xl + 37; x < B.xr; x += 611) for (let y = B.yl + 41; y < B.yh; y += 577) if (QSH.ichida(A, x, y, 150) && TM.zi(Q.F, x, y) == null) teshik++; if (teshik) X.push('teshik ' + teshik);
  const Y = TM.yuzalar(A).P; if (Y.some(f => f.P.some(p => !p.every(isFinite)))) X.push('NaN'); const uz = Y.flatMap(f => f.P).filter(p => !QSH.ichida(A, p[0], p[2], 200 + e + 200)); if (uz.length) X.push('yuza tashqarida ' + uz.length + ' ' + uz[0].map(son));
  if (!Q.t.tekis) QB.fasadlar(A).forEach(f => { const L = TM.tepasi(A, f), M = TM.tomoni(A, f); if (!L.length || Math.abs(L[0][0] - M.a) > 60 || Math.abs(L[L.length - 1][0] - M.b) > 60) X.push(f + ' devor tepasi ' + kor(L.map(p => p.map(son))) + ' ' + son(M.a) + '..' + son(M.b)); });
  return X.join('; '); };`);
for (const n of ['KO', 'HC', 'TR', 'PR']) for (const t of JSON.parse(j(`JSON.stringify(Object.keys(TM.TUR))`))) { const x = j(`(() => { try { return tomXato(q${n}, '${t}'); } catch (e) { return e.stack.split('\\n').slice(0, 3).join(' '); } })()`); ok(`q${n}: ${t} tomi`, x === '', x.slice(0, 300)); }

/* ---------- fasad konstruktori: har uslub va modul kontur boʻylab ketadi, devorni teshib kirmaydi, burchakda uzilmaydi ---------- */
j(`var fasadXato = (S, r) => { const A = BP.apply(S, { a: 'fasadT', r }), X = [], T = UF.tashqi(A), Z = QB.tepaZ(A) / 1000; let n = 0, uzoq = 0, ichkarida = 0; const F = {}, B = BP.bino(A); QB.fasadlar(A).forEach(f => { F[f] = 0; }); const L = QB.fasadlar(A).map(f => { const I = BP.fasInfo(A, f, 'L2'); return { f, a: I.a, b: I.b, l: Math.hypot(I.b.x - I.a.x, I.b.y - I.a.y) }; });
  T.forEach(g => { for (let i = 0; i < g.pos.length; i += 21) { const x = g.pos[i] * 1000, z = g.pos[i + 1], y = g.pos[i + 2] * 1000; if (![x, y, z].every(isFinite)) { X.push('NaN ' + g.rol); return; } n++; if (!QSH.ichida(A, x, y, 3200)) uzoq++; if (z > 1 && z < Z - 1 && QSH.ichida(A, x, y, -1500) && x > B.xl + 1500 && x < B.xr - 1500 && y > B.yl + 1500 && y < B.yh - 1500) ichkarida++;
    if (z > 5 && z < Z - 1) L.forEach(o => { const d = Math.abs((x - o.a.x) * (o.b.y - o.a.y) - (y - o.a.y) * (o.b.x - o.a.x)) / o.l, t = ((x - o.a.x) * (o.b.x - o.a.x) + (y - o.a.y) * (o.b.y - o.a.y)) / o.l; if (d > 205 && d < 2500 && !QSH.ichida(A, x, y, 100) === true && t > 500 && t < o.l - 500) F[o.f]++; }); } });
  if (!n) X.push('boʻsh'); if (uzoq) X.push('tashqarida ' + uzoq); if (ichkarida) X.push('ichkarida ' + ichkarida); Object.keys(F).filter(f => QSH.qiyami(f) && !F[f]).forEach(f => X.push(f + ' boʻsh')); return X.join('; '); };`);
for (const n of ['KO', 'TR', 'PR']) for (const r of [{ modul: { tur: 'qovurga', p: { qadam: 700 } } }, { modul: { tur: 'tokcha' }, forma: { tur: 'tolqin' } }, { uslub: 'klassitsizm' }, { uslub: 'temuriy' }]) { const x = j(`(() => { try { return fasadXato(q${n}, ${JSON.stringify(r)}); } catch (e) { return e.stack.split('\\n').slice(0, 3).join(' '); } })()`); ok(`q${n}: ${JSON.stringify(r)}`, x === '', x.slice(0, 300)); }

/* toʻlqin butun kontur boʻylab bitta: burchakning ikki tomonida modul bir xil masofaga chiqadi, tasma uzilib qolmaydi (yoy 320 mm li boʻlaklardan, shuning uchun 25 mm gacha farq joiz) */
j(`var uzilish = (S, r) => { const A = BP.apply(S, { a: 'fasadT', r }), Z = QSH.zonalar(A), G = UF.tashqi(A).filter(g => g.rol === 'tana'), X = [];
  for (const q of [3, 5]) { const h = QB.sath(A, q) / 1000 - .15, K = []; G.forEach(g => { const p = g.pos; for (let i = 0; i < p.length; i += 9) { const c = []; for (let k = 0; k < 3; k++) { const a = i + k * 3, b = i + (k + 1) % 3 * 3; if ((p[a + 1] - h) * (p[b + 1] - h) < 0) { const t = (h - p[a + 1]) / (p[b + 1] - p[a + 1]); c.push([p[a] + (p[b] - p[a]) * t, p[a + 2] + (p[b + 2] - p[a + 2]) * t]); } } if (c.length === 2) K.push(c); } });
    Z.forEach((z, i) => { const n = Z[(i + 1) % Z.length], cx = z.a.x / 1000, cy = z.a.y / 1000, bx = z.n.x + n.n.x, by = z.n.y + n.n.y, bl = Math.hypot(bx, by), m = [0, 0]; K.forEach(c => c.forEach((p, k) => { const x = p[0] - cx, y = p[1] - cy, d = (x * by - y * bx) / bl, u = (x * bx + y * by) / bl; if (Math.abs(d) > .004 || u < 0) return; const e = c[1 - k], de = ((e[0] - cx) * by - (e[1] - cy) * bx) / bl; if (Math.abs(de) < .004) return; const s = de > 0 ? 1 : 0; m[s] = Math.max(m[s], u); }));
      if (!(m[0] > .25) || Math.abs(m[0] - m[1]) > .025) X.push(z.f + n.f + q + ': ' + m.map(v => v.toFixed(3)).join('/')); }); } return X.join('; '); };`);
for (const n of ['KO', 'HC', 'TR', 'PR']) { const x = j(`(() => { try { return uzilish(q${n}, { modul: { tur: 'tokcha' }, forma: { tur: 'tolqin' } }); } catch (e) { return e.stack.split('\\n').slice(0, 3).join(' '); } })()`); ok(`q${n}: toʻlqinli tasma burchakda uzilmaydi`, x === '', x.slice(0, 300)); }

/* tasma oyna qiya devorda ham ketadi: konstruktor fasadida eshiklar oraligʻi haqidagi yolgʻon kamchilik chiqmaydi */
for (const n of ['KO', 'TR', 'PR']) { const x = j(`(() => { const A = BP.apply(q${n}, { a: 'fasadT', r: { modul: { tur: 'qovurga', p: { qadam: 700, kop: 1700 } } } }), E = BP.expand(A); return BP.tekshir(A, E, analyze(E)).map(o => JSON.stringify(o)).filter(t => t.includes('ikki eshik orasida')).join(' ').slice(0, 300); })()`); ok(`q${n}: qiya fasadda yolgʻon kamchilik yoʻq`, x === '', x); }

/* ---------- oʻlchov, kesim, yengil shakl ---------- */
for (const [n, k] of [['KO', 5], ['HC', 5], ['TR', 4], ['PR', 4]]) { ok(`q${n}: yengil shakli ${k} burchakli`, j(`BL.yengil(q${n}).k[0].length`) === 2 * k, j(`kor(BL.yengil(q${n}).k)`)); ok(`q${n}: zina va lift qiya devordan chiqmaydi`, j(`(() => { let S = q${n}; for (const t of ['lift', 'ikki']) { const r = BP.xonalar(S.M, 'L2')[0], y = ZN.bosh(S, { id: 'Z' + ((S.yad || []).length + 1), t, x: 0, y: 0, r: 0 }, [r], { x: 35000, y: 14000 }); if (!y) return 'joy yoʻq'; S = Object.assign({}, S, { yad: (S.yad || []).concat(y) }); const q = ZN.quti(S, y); if (![[q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]].every(p => QSH.ichida(S, p[0], p[1], 0))) return t + kor(q); } return 1; })()`) === 1, j(`1`)); }
};
