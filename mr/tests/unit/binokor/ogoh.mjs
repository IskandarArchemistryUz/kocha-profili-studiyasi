/* Ogohlantirishlar oddiy gapda: qavati oldida, bir xil sababi bitta qatorda, ichki belgisiz (W111, D200@L5).
   Yadro (binokor-yadro.js) har qavatga alohida xabar beradi va element raqamini yozadi, sahifada chiqadigan gapni BP.tekshir tuzadi */
import * as fs from 'node:fs';
/* yadroning hamma xabari: [tekshiruv, yadro yozgani, sahifada chiqadigani]. Tarjima sinovi ham shu roʻyxatdan oladi (binokor_tarjima.test.ts) */
export const YADRO = [
  ['W2', ['10-qavat: W111@L10 va W240@L10 devorlari ustma-ust tushgan', '11-qavat: W111@L11 va W240@L11 devorlari ustma-ust tushgan', '12-qavat: W112@L12 va W240@L12 devorlari ustma-ust tushgan'], ['10–12-qavat: ikki devor ustma-ust tushgan']],
  ['O3', ['D7@L3 va D8@L3 ustma-ust (oraliq < 0,3 m)', 'D7@L4 va D8@L4 ustma-ust (oraliq < 0,3 m)', 'D7 va D8 ustma-ust (oraliq < 0,3 m)'], ['2–4-qavat: ikki eshik orasida 0,3 m dan kam joy qolgan']],
  ['O3', ['K.3.2 va K.3.4 ustma-ust (oraliq < 0,3 m)', 'K.4.2 va K.4.4 ustma-ust (oraliq < 0,3 m)', 'H.5.1.1 va H.5.1.2 ustma-ust (oraliq < 0,3 m)'], ['3, 4-qavat: 2- va 4-oraliqdagi derazalar orasida 0,3 m dan kam joy qolgan', '5-qavat: 1-oraliqdagi derazalar orasida 0,3 m dan kam joy qolgan']],
  ['V1', ['2-qavat: 1 ta yuk ko‘taruvchi devor bo‘lagi ostida tayanch yo‘q', '10-qavat: 3 ta yuk ko‘taruvchi devor bo‘lagi ostida tayanch yo‘q'], ['2, 10-qavat: yuk koʻtaruvchi devor ostida tayanch yoʻq']],
  ['V3', ['3-qavat: 2 ta devor bo‘lagi konsolda (pastki tayanchdan 1.2 m gacha) — konsol plita yoki to‘sin hisobi kerak'], ['3-qavat: yuk koʻtaruvchi devor pastdagi tayanchdan 1,2 m chetda turibdi, konsol hisobi kerak']],
  ['G1', ['2-qavat: 2 ta devor uchi hech narsaga tutashmagan', '3-qavat: 2 ta devor uchi hech narsaga tutashmagan', '4-qavat: 1 ta devor uchi hech narsaga tutashmagan'], ['2, 3-qavat: 2 ta devor uchi hech narsaga tutashmagan', '4-qavat: 1 ta devor uchi hech narsaga tutashmagan']],
  ['R0', ['2-qavat, xona 1: 1.17 m² — juda kichik', '3-qavat, xona 1: 1.17 m² — juda kichik'], ['2, 3-qavat: xona juda kichik, 1,17 m²']],
  ['R1', ['2-qavat, xona 3: devorlar orasida bo‘sh joy qolmagan (juda tor yoki o‘tkir burchak)'], ['2-qavat: ikki devor orasida xona uchun joy qolmagan']],
  ['S1', ['2-qavat: devorlar yopiq kontur hosil qilmaydi — plita va xonalar chiqmaydi'], ['2-qavat: devorlar tutashmagan, xonalar hosil boʻlmaydi']],
  ['O0', ['D7@L3: xost devor yo‘q'], ['3-qavat: eshikning devori yoʻq']],
  ['O1', ['D7@L3 (D10) devor W12@L3 chetidan yoki burchakdagi qo‘shni devor ichiga kirib ketadi (bo‘sh joy: 640 mm)', 'K.4.2 (O15) devor W3@L4 chetidan yoki burchakdagi qo‘shni devor ichiga kirib ketadi (bo‘sh joy: 1200 mm)'], ['3-qavat: eshik devor chetiga sigʻmay qolgan', '4-qavat: 2-oraliqdagi deraza devor chetiga sigʻmay qolgan']],
  ['O2', ['K.3.2: B-o‘q teshik ichidan o‘tadi'], ['3-qavat: 2-oraliqdagi deraza oʻq ustiga tushgan']],
  ['BM1', ['chiq_t1: to‘sinning 2 ta uchi tayanchsiz (yuk ko‘taruvchi devor yoki ustunga tushmaydi)'], ['Toʻsin uchida tayanch yoʻq: ostida devor ham, ustun ham yoʻq']],
  ['S2', ['hole_3: teshik slab_2 plitasidan chiqib ketgan'], ['Plitadagi teshik uning chetidan chiqib ketgan']],
  ['ST1', ['2-qavat: zina (5.20×2.60 m) joyga sig‘maydi (4.80×2.60 m)'], ['2-qavat: zina joyiga sigʻmaydi']],
  ['BK0', ['K.3.2: balkon devori topilmadi (o‘chirilgan yoki egri)'], ['3-qavat: 2-oraliqdagi balkonning devori yoʻq']],
  ['BK1', ['3-qavat: K.3.2 balkonga chiqish eshigi yo‘q (devorda balkon eni oralig‘ida)', '4-qavat: K.4.2 balkonga chiqish eshigi yo‘q (devorda balkon eni oralig‘ida)', '2-qavat: K.t.2 balkonga chiqish eshigi yo‘q (devorda balkon eni oralig‘ida)'], ['3, 4-qavat: balkonga chiqish eshigi yoʻq', '2-qavat: terrasaga chiqish eshigi yoʻq']],
  ['B1', ['W5@L3: o‘qqa bog‘lanish uzildi (o‘q o‘chirilgan) — oxirgi joyida qoldi'], ['3-qavat: oʻqi oʻchirilgan devor eski joyida qoldi']],
];
export default ({ J, j, ok }) => {
const js = JSON.stringify, teng = (nom, s, kut) => { const v = j(s); ok(nom, js(v) === js(kut), v); };
J(`var Q = (S, ...L) => L.reduce((T, o) => BP.apply(T, o), S), ogoh = S => { const R = QM.tub(S), X = BP.expand(R); return BP.tekshir(R, X, analyze(X)); }, matn = (S, re) => ogoh(S).map(o => o.matn).filter(m => !re || re.test(m)),
  dv = (x0, y0, x1, y1, z) => Object.assign({ a: 'devor+', l: 'L2', p: [x0, y0], r: [x1, y1] }, z), meb = (S, t, x, y, l = 'L2') => Object.assign({}, S, { meb: [{ id: 'm1', t, l, x, y, r: 0 }] }), rejaMeb = (S, j, t, x, y) => Object.assign({}, S, { rej: S.rej.map((r, i) => i === j - 2 ? Object.assign({}, r, { meb: [{ id: 'm1', t, l: 'L2', x, y, r: 0 }] }) : r) }),
  A5 = OQ.yasa({ x: [6000, 6000, 6000], y: [6000, 6000], qavat: 5 }), A15 = OQ.yasa({ x: [6000, 6000, 6000], y: [6000, 6000], qavat: 15 }), A3 = Q(A15, { a: 'qism', q: [5, 10] }, { a: 'qismR', j: 3, oz: 1 });
  var yadroda = (S, L) => { const X = BP.expand(S), A = analyze(X); return BP.tekshir(S, X, Object.assign({}, A, { checks: L.map(([id, msg]) => ({ id, status: 'WARN', msg })) })).filter(o => o.tur === L[0][0]).map(o => o.matn); }`);

/* yadro xabarlari */
J(`var K15 = Q(A15, dv(1300, 0, 1300, 12000), dv(0, 1300, 1300, 1300), dv(6000, 0, 6000, 12000)), D7 = K15.M.el.filter(e => e.cat === 'wall' && e.level === 'L2').pop().id; K15 = Object.assign({}, K15, { M: Object.assign({}, K15.M, { el: K15.M.el.concat(['D7', 'D8'].map((id, i) => ({ cat: 'door', type: 'D10', host: D7, s: 3000 + i * 4000, level: 'L2', id }))) }) });`);
YADRO.forEach(([id, L, kut]) => teng(`${id}: ${kut[0]}`, `yadroda(K15, ${js(L.map(m => [id, m]))})`, kut));
{ const m = fs.readFileSync(new URL('../../../public/binokor-yadro.js', import.meta.url), 'utf8'), bor = new Set(YADRO.map(z => z[0])), yoq = [...new Set([...m.matchAll(/chk\((?:O\.arc \? 'O1' : )?'([A-Z0-9]+)', '(?:WARN|FAIL)'/g)].map(z => z[1]))].filter(i => !bor.has(i)); ok('yadroning har ogohlantirishiga oddiy gap yozilgan', !yoq.length, yoq); }

/* haqiqiy loyihada: 15 qavatda bir xil sabab — bitta qator */
teng('juda kichik xona hamma qavatda bitta qator', `matn(Q(A15, dv(1300, 0, 1300, 12000), dv(0, 1300, 1300, 1300)), /kichik/)`, ['1–15-qavat: xona juda kichik, 1,08 m²']);
teng('kichik xonaning nomi ham yoziladi', `(() => { let S = Q(A5, dv(1300, 0, 1300, 12000), dv(0, 1300, 1300, 1300)); const r = BP.xonalar(S.M, 'L2').find(r => r.net < 2); S = Q(S, { a: 'xonaNom', l: 'L2', xona: r.n, nom: 'Bolalar xonasi' }); return matn(S, /kichik/); })()`, ['1–5-qavat: bolalar xonasi juda kichik, 1,08 m²']);
teng('hojatxona, ombor va garderob kichik boʻla oladi', `['Hojatxona', 'Ombor', 'Garderob'].map(nom => { let S = Q(A5, dv(1300, 0, 1300, 12000), dv(0, 1300, 1300, 1300)); const r = BP.xonalar(S.M, 'L2').find(r => r.net < 2); S = Q(S, { a: 'xonaNom', l: 'L2', xona: r.n, nom }); return matn(S, /kichik/).length; })`, [0, 0, 0]);

teng('devor uchi eshikka tushsa, qavatlari bitta qatorda', `(() => { const S = Q(A5, dv(1300, 0, 1300, 12000), dv(0, 1300, 1300, 1300)), h = S.M.el.find(e => e.cat === 'wall' && e.level === 'L2' && BP.pos(S.M, e).a.x === 1300 && BP.pos(S.M, e).b.x === 1300).id; return matn(Object.assign({}, S, { M: Object.assign({}, S.M, { el: S.M.el.concat({ cat: 'door', type: 'D10', host: h, s: 1300, level: 'L2', id: 'D9' }) }) }), /tushib qolgan/); })()`, ['2–5-qavat: devor uchi eshikka tushib qolgan']);

/* jihoz va lift har rejada tekshiriladi, qavatlari haqiqiy raqamda */
teng('jihoz: bitta rejali binoda qavatlari yoziladi', `matn(meb(Q(A5, dv(6000, 0, 6000, 12000)), 'divan', 6000, 3000), /divan/)`, ['2–5-qavat: divan xonaga sigʻmay qoldi']);
teng('1-qavatdagi jihoz', `matn(meb(Q(A5, dv(6000, 0, 6000, 12000)), 'divan', 6000, 3000, 'L1'), /divan/)`, ['1-qavat: divan xonaga sigʻmay qoldi']);
teng('jihoz: faqat 3-qism rejasidagi divan', `matn(rejaMeb(Q(A3, dv(6000, 0, 6000, 12000, { qism: 3 })), 3, 'divan', 6000, 3000), /divan/)`, ['10–15-qavat: divan xonaga sigʻmay qoldi']);
teng('jihoz: umumiy reja faqat oʻz qavatlarida', `matn(meb(Q(A3, dv(6000, 0, 6000, 12000)), 'divan', 6000, 3000), /divan/)`, ['2–9-qavat: divan xonaga sigʻmay qoldi']);
teng('lift oldi: umumiy rejada', `(() => { const L = Q(A15, { a: 'zina+', t: 'lift', x: 9000, y: 3000, r: 0 }), b = ZN.quti(L, L.yad[0]); return matn(Q(L, dv(0, b.y1 + 1000, 18000, b.y1 + 1000)), /oldida/); })()`, ['Lift oldida 0,9 m joy qolgan, kamida 2,1 m kerak']);
teng('lift oldi: faqat 3-qism rejasida toʻsilgan', `(() => { const L = Q(A15, { a: 'zina+', t: 'lift', x: 9000, y: 3000, r: 0 }, { a: 'qism', q: [5, 10] }, { a: 'qismR', j: 3, oz: 1 }), b = ZN.quti(L, L.yad[0]); return matn(Q(L, dv(0, b.y1 + 1000, 18000, b.y1 + 1000, { qism: 3 })), /oldida/); })()`, ['10–15-qavat: lift oldida 0,9 m joy qolgan, kamida 2,1 m kerak']);
teng('butun binoga tegishli gap bir marta chiqadi', `matn(A3, /zina|lift/i)`, ['Binoda zina yoʻq: har qavatdan chiqish yoʻli kerak', 'Eng yuqori qavat 42 m balandda: 13 m dan boshlab lift kerak']);
teng('bir qavatli binoda yoʻq qavat haqida gapirilmaydi', `matn(meb(Q(OQ.yasa({ x: [6000, 6000], y: [6000, 6000], qavat: 1 }), dv(6000, 0, 6000, 12000)), 'divan', 6000, 3000), /divan/)`, []);

/* tasodifiy amallarda ham ichki belgi, tik qoʻshtirnoq va oʻnli nuqta chiqmaydi */
{ const v = j(`(() => { let u = 11; const R = () => (u = (u * 1103515245 + 12345) % 2147483648) / 2147483648, bir = L => L[Math.floor(R() * L.length)], g = (a, b) => Math.round((a + R() * (b - a)) / 100) * 100, yomon = new Set(); let soni = 0;
  for (let y = 0; y < 14; y++) { let S = y % 2 ? A5 : Q(A5, { a: 'qism', q: [3] }, { a: 'qismR', j: 2, oz: 1 }); for (let k = 0; k < 9; k++) { const z = S.rej && R() < .5 ? { qism: 2 } : {}, M = z.qism ? QM.model(S, 2) : S, ich = M.M.el.filter(e => e.cat === 'wall' && e.level === 'L2' && !/^[TF]400$/.test(e.type)), esh = M.M.el.filter(e => e.cat === 'door' && e.level === 'L2' && ich.some(w => w.id === e.host)), tik = R() < .5, c = g(300, tik ? 17700 : 11700), a = g(0, 6000), b = g(6500, 12000), op = bir([() => tik ? dv(c, a, c, b) : dv(a, c, b, c), () => ich.length && { a: 'devor', id: bir(ich).id, s: g(-2500, 2500) }, () => ich.length && { a: 'eshik+', id: bir(ich).id, s: g(300, 5000) }, () => esh.length && { a: 'eshik', id: bir(esh).id, s: g(300, 5000) }, () => ({ a: 'meb+', t: 'divan', l: 'L2', x: g(0, 18000), y: g(0, 12000), r: 90, erkin: 1 })])(); if (!op) continue;
    try { S = Q(S, Object.assign({}, op, z)); } catch (e) { continue; } soni++; matn(S).forEach(m => { if (/\\b[A-Z]{1,3}\\d|@L|_\\d|[\\u2018\\u2019'\`\\u2014]|\\d\\.\\d/.test(m)) yomon.add(m); }); } } return [soni, [...yomon]]; })()`);
  ok('tasodifiy amallar bajarildi', Array.isArray(v) && v[0] > 40, v); ok('hech bir gapda ichki belgi yoʻq', Array.isArray(v) && !v[1].length, v && v[1]); }
};
