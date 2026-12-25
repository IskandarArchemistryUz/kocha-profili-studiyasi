/* Yoysimon bino va halqa (egri.js): model toʻgʻri qoladi, chizma va 3D yoy boʻylab bukiladi */
export default ({ J, j, ok, rad }) => {
j(`var Q = (S, ...L) => L.reduce((T, op) => BP.apply(T, op), S), kor = o => JSON.stringify(o);
var S0 = OQ.yasa({ x: [6000, 6000, 6000, 6000, 6000, 6000], y: [6000, 6000], qavat: 5 }), Y = Q(S0, { a: 'yoy', r: 30000 }), T = Q(S0, { a: 'yoy', r: 30000, q: -1 }), H = Q(S0, { a: 'yoy', t: 'halqa' });
var uz = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);`);

/* ---------- shakl ---------- */
ok('toʻgʻri binoda bukish yoʻq', j(`EG.bor(S0) === false && EG.ber(S0) === null`) === true);
ok('devorlar oʻzgarmaydi', j(`kor(Y.M) === kor(S0.M) && kor(Y.fas) === kor(S0.fas)`) === true);
ok('oʻrta oʻqda uzunlik saqlanadi', Math.abs(j(`(() => { const E = EG.ber(Y); let s = 0, p = E.buk(0, 6000); for (let x = 100; x <= 36000; x += 100) { const q = E.buk(x, 6000); s += uz(p, q); p = q; } return s; })()`) - 36000) < 2);
ok('koʻcha tomoni qavariq: markaz hovlida', j(`EG.ber(Y).buk(0, 12000).y < EG.ber(Y).buk(18000, 12000).y`) === true);
ok('botiq: markaz koʻchada', j(`EG.ber(T).buk(0, 12000).y > EG.ber(T).buk(18000, 12000).y`) === true);
for (const n of ['Y', 'T', 'H']) {
  ok(`${n}: orqaga qaytarish aniq`, j(`(() => { const E = EG.ber(${n}), B = BP.bino(${n}); let m = 0; for (let x = B.xl + 300; x <= B.xr; x += 1700) for (let y = B.yl; y <= B.yh; y += 1300) { const p = E.buk(x, y); m = Math.max(m, uz(E.yoz(p.x, p.y), { x, y })); } return m; })()`) < .01);
  ok(`${n}: yuza saqlanadi`, j(`(() => { const E = EG.ber(${n}), B = BP.bino(${n}), P = []; for (let x = B.xl; x <= B.xr; x += 50) P.push(E.buk(x, B.yh)); for (let x = B.xr; x >= B.xl; x -= 50) P.push(E.buk(x, B.yl)); const y = Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2; return Math.abs(y / ((B.xr - B.xl) * (B.yh - B.yl)) - 1); })()`) < .001); }
ok('halqa yopiladi: ikki uch devori bitta oʻqda', j(`(() => { const E = EG.ber(H), B = BP.bino(H), y = (B.yl + B.yh) / 2; return uz(E.buk(B.xl, y), E.buk(B.xr, y)); })()`) < 1);
ok('qisqa bino halqaga yetguncha uzayadi', j(`BP.bino(H).xr - BP.bino(H).xl`) >= 69000, j(`BP.bino(H).xr`));
ok('halqada tutashgan ikki uch toza devor, toʻgʻrilansa oynalari qaytadi', j(`(() => { const o = S => QB.kataklar(S, 'O', 2).filter(c => c.Y.some(y => y.O.length)).length, T = Q(H, { a: 'yoy-' }); return [H.qosh.join(''), o(H), !!T.qosh, o(T) === o(Y) && o(Y) > 0].join(); })()`) === 'OC,0,false,true');
ok('maydon koeffitsiyenti markazdan uzoqda katta', j(`EG.ber(Y).ulush(6000) === 1 && EG.ber(Y).ulush(9000) > 1.09 && EG.ber(T).ulush(9000) < .91`) === true);
ok('yana toʻgʻri', j(`kor(Q(Y, { a: 'yoy-' })) === kor(S0)`) === true);

/* ---------- chegaralar ---------- */
rad('Master rejada qoʻshni seksiyaga tegib turgan bino egilmaydi', `Q(Object.assign({}, S0, { qosh: ['O'], oq: Object.assign({}, S0.oq, { d: 1 }) }), { a: 'yoy', t: 'yoy' })`, /qoʻshni/);
rad('juda tor yoy', `Q(S0, { a: 'yoy', r: 7000 })`, /radiusi/i);
rad('son emas', `Q(S0, { a: 'yoy', r: 'abc' })`, /radiusi/i);
rad('eni kattalashib, ichki yoy yoʻqolsa', `Q(Q(S0, { a: 'yoy', r: 13000 }), { a: 'oq+', t: 'y', chet: 1, d: 9000 })`, /radiusi/i);
ok('qiya bino yoyga aylansa, uchi toʻgʻrilanadi', j(`(() => { const A = Q(S0, { a: 'qiya', t: 'KO', x: 5000, y: 4000 }, { a: 'yoy', r: 30000 }); return EG.bor(A) && !QSH.bor(A); })()`) === true);
ok('yoyda burchak kesilsa, bino toʻgʻrilanadi', j(`(() => { const A = Q(Y, { a: 'qiya', t: 'KO' }), L = Q(Y, { a: 'burchak', t: 'O' }); return [EG.bor(A), QSH.bor(A), EG.bor(L), LSH.bor(L)].join(); })()`) === 'false,true,false,true');
ok('halqada toʻrt nishabli tom boʻlmaydi', /halqa/i.test(j(`(() => { try { BP.apply(H, { a: 'tom', t: 'tort' }); return ''; } catch (e) { return e.message; } })()`)));
ok('halqaga aylanganda mos kelmagan tom tekis boʻladi', j(`BP.tomi(Q(S0, { a: 'tom', t: 'tort' }, { a: 'yoy', t: 'halqa' })).t`) === 'tekis');
ok('oʻq surilsa yoy qoladi', j(`(() => { const A = Q(Y, { a: 'oq+', t: 'x', chet: 1 }); return EG.bor(A) && A.egri.r; })()`) === 30000);

/* ---------- 3D: uchburchaklar yoy boʻylab boʻlinadi va bukiladi ---------- */
j(`var P3 = [0, 0, 12, 36, 0, 12, 36, 3, 12, 0, 0, 12, 36, 3, 12, 0, 3, 12], G3 = EG.uch(EG.ber(Y), { pos: P3, nor: P3.map((_, i) => i % 3 === 2 ? 1 : 0), uv: [0, 0, 36, 0, 36, 3, 0, 0, 36, 3, 0, 3] });`);
ok('3D: devor yoy ustida yotadi', j(`(() => { let m = 0; for (let i = 0; i < G3.pos.length; i += 3) m = Math.max(m, Math.abs(Math.hypot(G3.pos[i] - 18, G3.pos[i + 2] + 24) - 36)); return m; })()`) < 1e-3);
ok('3D: normal tashqariga qaraydi', j(`(() => { let m = 1; for (let i = 0; i < G3.pos.length; i += 3) m = Math.min(m, (G3.nor[i] * (G3.pos[i] - 18) + G3.nor[i + 2] * (G3.pos[i + 2] + 24)) / 36); return m; })()`) > .999);
ok('3D: yuza yoy uzunligiga mos', Math.abs(j(`(() => { let s = 0; const p = G3.pos; for (let i = 0; i < p.length; i += 9) { const a = [p[i+3]-p[i], p[i+4]-p[i+1], p[i+5]-p[i+2]], b = [p[i+6]-p[i], p[i+7]-p[i+1], p[i+8]-p[i+2]]; s += Math.hypot(a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]) / 2; } return s; })()`) - 36 * 3 * 1.2) < .1);
ok('3D: boʻylama kesim oldini olib tashlaydi', j(`(() => { const g = EG.uch(EG.ber(Y), { pos: [0, 0, 0, 0, 0, 12, 0, 3, 12], nor: [1,0,0,1,0,0,1,0,0] }, { v: 6000, q: 1 }); let m = 1e9; for (let i = 0; i < g.pos.length; i += 3) m = Math.min(m, EG.ber(Y).yoz(g.pos[i] * 1000, g.pos[i + 2] * 1000).y); return m; })()`) >= 5999.99);

/* ---------- nur: ekrandagi nuqtadan toʻgʻri modelga ---------- */
ok('nur fasadning oʻsha joyiga tushadi', j(`(() => { let m = 0; const E = EG.ber(Y); for (const x of [1000, 9000, 18000, 30000]) { const p = E.buk(x, 12200), th = (x - 18000) / 30000, O = [p.x + Math.sin(th + .5) * 60000, 25000, p.y + Math.cos(th + .5) * 60000], d = [p.x - O[0], 6000 - O[1], p.y - O[2]], l = Math.hypot(...d), N = E.nur({ O, D: d.map(v => v / l) }, 18000), t = (12200 - N.O[2]) / N.D[2]; m = Math.max(m, Math.abs(N.O[0] + N.D[0] * t - x), Math.abs(N.O[1] + N.D[1] * t - 6000)); } return m; })()`) < 30);

/* ---------- reja: SVG ---------- */
j(`var V1 = { s: .02, ox: 100, oy: 50 };`);
ok('SVG: chiziq yoyga aylanadi', j(`(() => { const h = EG.svg('<path class="a" d="M100 290L820 290" stroke="#000"/>', V1, EG.ber(Y)); return /class="a"/.test(h) && (h.match(/L/g) || []).length > 15; })()`) === true);
ok('SVG: tik chiziq boʻlinmaydi', j(`(EG.svg('<path d="M100 50V290"/>', V1, EG.ber(Y)).match(/L/g) || []).length`) === 1);
ok('SVG: yozuv oʻgirilmay suriladi', j(`(() => { const h = EG.svg('<text x="100" y="170">A</text>', V1, EG.ber(Y)), m = h.match(/matrix\\(([^)]*)\\)/)[1].split(' ').map(Number), p = EG.ber(Y).buk(0, 6000); return m[0] === 1 && m[1] === 0 && Math.abs(100 + m[4] - (100 + p.x * .02)) < .1 && Math.abs(170 + m[5] - (50 + p.y * .02)) < .1; })()`) === true);
ok('SVG: masshtabli guruhdagi oval ham bukiladi', j(`(() => { const E = EG.ber(Y), h = EG.svg('<g transform="translate(100 900) scale(.1)"><ellipse cx="0" cy="0" rx="200" ry="200"/></g>', { s: .1, ox: 0, oy: 0 }, E); return /<path[^>]* d="M/.test(h) && !/ellipse|NaN/.test(h); })()`) === true);
ok('SVG: naqsh taʼrifi oʻzgarmaydi', j(`EG.svg('<defs><pattern id="n" width="6" height="6"><path d="M0 0L6 6"/></pattern></defs>', V1, EG.ber(Y))`) === '<defs><pattern id="n" width="6" height="6"><path d="M0 0L6 6"/></pattern></defs>');
ok('SVG: rejaning hammasi bukiladi, son boʻlmagan qiymat yoʻq', j(`(() => { const R = CH.reja(Y, 2, V1, {}), h = EG.svg(R.svg, V1, EG.ber(Y)); return h.length > 500 && !/NaN|undefined|Infinity/.test(h); })()`) === true);

/* ---------- halqa choki (ulagich 17) ---------- */
j(`var CHOK = Q(OQ.yasa({ x: Array(12).fill(6000), y: [6000, 6000], qavat: 5 }), { a: 'yoy', t: 'halqa' });
/* chok yonida tomdan baland turgan uchburchaklar: halqada yon devor yoʻq, u yerda hech narsa turmasligi kerak */
var chokda = S => { const tz = QB.sath(S, 6) / 1000 + .3, B = BP.bino(S), a = B.xl / 1000, b = B.xr / 1000; let n = 0; UF.tashqi(S).forEach(g => { for (let i = 0; i < g.pos.length; i += 9) { const [x, z, y] = [0, 1, 2].map(k => (g.pos[i + k] + g.pos[i + 3 + k] + g.pos[i + 6 + k]) / 3); if (z > tz && y > 2.5 && y < 9.5 && x > a - .1 && x < b + .1 && (x < a + 1 || x > b - 1)) n++; } }); return n; };`);
for (const u of ['temuriy', 'klassitsizm']) ok(`halqa, ${u}: chokda tomni kesib oʻtgan devor yoʻq`, j(`chokda(Q(CHOK, { a: 'fasadT', r: { uslub: '${u}' } }))`) === 0);
};
