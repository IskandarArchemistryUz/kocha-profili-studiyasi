/* «Uch qismli minora» namunasini yasaydi: public/binokor/minora.js shu yerdan chiqadi, qoʻlda oʻzgartirilmaydi.
   Bino foydalanuvchi sahifada qiladigan amallar bilan yigʻiladi (BP.apply), shuning uchun u Binokorda shunday binoni yasash mumkinligini ham koʻrsatadi.
   15 qavat, uch qism: 1–4 (chapga 11 m choʻzilgan podium), 5–9 (chapdan 11,3 m ichkarida), 10–15 (0,8 m osilib chiqadi). Toʻrt xil reja: 1-qavat, 2–4, 5–9, 10–15.
   Oʻqlar 34,1 × 14,6 m, tashqi yuzasi 34,5 × 15 m. Zina va liftlar oʻzagi hamma qavatda bir joyda.
   Ishlatish: node scripts/binokor-minora.mjs (mr/ ichida, 20 soniyacha), keyin node scripts/binokor-belgi.mjs. Natijani tests/unit/binokor/minora.mjs tekshiradi. */
import { writeFileSync } from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname); const { yukla } = await import('../tests/unit/binokor/yukla.mjs'), J = yukla();

/* ================= rejalar =================
   M — yuk koʻtaruvchi devorlar (M200), P — pardevorlar (P120): [x, y, x, y]; D — eshiklar: [x, y, eni]; N — xonalar: [nomi, x, y]. Hammasi mm, oʻqlar boʻyicha: x chapdan, y hovli tomondan */
const ozak = y => [[18050, y, 18050, 6300], [22700, y, 22700, 6300], [25400, y, 25400, 6300], [18050, 2700, 20550, 2700], [20550, 2700, 20550, 3450], [20550, 3450, 22700, 3450]]; // zinaxona va liftlar
const YOL = { D: [[24050, 6300, 1000]], N: [['Zina', 24050, 5600], ['Yoʻlak', 20300, 7150]] }, GARDEROB = [[17200, 2600, 17200, 6300], [17200, 2600, 18050, 2600]]; // lift yonidagi garderob: yotoqxonaga shovqin oʻtmaydi

const QAVAT1 = [{ M: [...ozak(0), [0, 6300, 18050, 6300], [22700, 6300, 34100, 6300], [18050, 6300, 18050, 14600], [25650, 8000, 25650, 14600], [25650, 8000, 34100, 8000], [30350, 6300, 30350, 8000], [11850, 6300, 11850, 14600], [5650, 0, 5650, 6300], [11300, 0, 11300, 6300], [27350, 0, 27350, 6300]],
  D: [[24050, 6300, 1000], [18050, 1500, 800], [32000, 8000, 800], [2800, 6300, 900], [26400, 6300, 1000], [29300, 6300, 1000]],
  N: [['Zina', 24050, 5600], ['Ombor', 20000, 1400], ['Kirish zali', 21000, 11000], ['Doʻkon', 6000, 10500], ['Doʻkon', 15000, 10500], ['Kafe', 29500, 11000], ['Ombor', 32000, 7150], ['Ombor', 2800, 3000], ['Ofis', 8500, 3000], ['Texnik xona', 14000, 3000], ['Yoʻlak', 26400, 3000], ['Velosiped xonasi', 31000, 3000]] }];

const HOVLI_ONG = { P: [[29100, 0, 29100, 4800], [25400, 4800, 31400, 4800], [31400, 0, 31400, 6300], [31900, 6300, 31900, 8000]], D: [[26900, 6300, 900], [27600, 4800, 800], [30000, 4800, 800], [31400, 5480, 800], [30100, 6300, 700], [32900, 6300, 700]],
  N: [['Mehmonxona', 27000, 2400], ['Oshxona', 30100, 2400], ['Yotoqxona', 32600, 3000], ['Dahliz', 28000, 5400], ['Hammom', 30200, 7150], ['Garderob', 33000, 7150]] };
const KOCHA_ORTA = { P: [[21500, 8000, 21500, 10700], [19750, 10700, 21500, 10700], [21500, 9700, 24250, 9700], [24250, 8000, 24250, 9700], [22700, 9700, 22700, 14600]], D: [[22900, 8000, 900], [21500, 8900, 700], [22170, 9700, 800], [23290, 9700, 800]], N: [['Hammom', 20700, 8900], ['Dahliz', 22700, 8900], ['Oshxona', 21200, 12000], ['Mehmonxona', 24150, 12000]] };
const KOCHA_ONG = { P: [[27650, 8000, 27650, 10360], [25650, 10360, 27650, 10360], [27650, 9700, 28600, 9700], [28600, 9700, 28600, 14600], [30350, 8000, 30350, 11150], [28600, 11150, 34100, 11150]], D: [[28300, 8000, 900], [27650, 8900, 700], [28600, 10400, 800], [29500, 11150, 800], [30350, 9600, 800]],
  N: [['Hammom', 26600, 8900], ['Dahliz', 28900, 8900], ['Oshxona', 27100, 12000], ['Yotoqxona', 32200, 9600], ['Mehmonxona', 31000, 12800]] };

// 2–4-qavat: 7 xonadon
const PAST = [{ M: [...ozak(0), [0, 6300, 18050, 6300], [22700, 6300, 34100, 6300], [3050, 8000, 34100, 8000], [5650, 6300, 5650, 8000], [29000, 6300, 29000, 8000], [11300, 0, 11300, 6300], [11300, 8000, 11300, 14600], [19750, 8000, 19750, 14600], [25650, 8000, 25650, 14600]], ...YOL },
  { P: [[3050, 6300, 3050, 9700], [0, 9700, 11300, 9700], [4150, 9700, 4150, 14600], [7200, 9700, 7200, 14600], [9050, 8000, 9050, 9700]], D: [[7500, 8000, 900], [3600, 9700, 800], [5600, 9700, 800], [8100, 9700, 800], [3050, 8870, 800], [4300, 8000, 700], [9050, 8870, 700]],
    N: [['Mehmonxona', 2000, 12000], ['Yotoqxona', 5700, 12000], ['Oshxona', 9200, 12000], ['Bolalar xonasi', 1500, 8000], ['Dahliz', 6500, 8870], ['Hojatxona', 4300, 7150], ['Hammom', 10200, 8870]] },
  { P: [[3000, 0, 3000, 6300], [3000, 4550, 11300, 4550], [6900, 0, 6900, 4550], [8600, 4550, 8600, 6300]], D: [[7300, 6300, 900], [3000, 5400, 800], [5000, 4550, 800], [7800, 4550, 800], [8600, 5400, 700]], N: [['Yotoqxona', 1500, 3000], ['Mehmonxona', 5000, 2300], ['Oshxona', 9000, 2300], ['Dahliz', 6000, 5400], ['Hammom', 10000, 5400]] },
  { P: [[13050, 8000, 13050, 10700], [11300, 10700, 13050, 10700], [13050, 9700, 17880, 9700], [14310, 9700, 14310, 14600], [17880, 8000, 17880, 14600]], D: [[15500, 8000, 900], [13050, 8870, 700], [13720, 9700, 800], [16000, 9700, 800], [17880, 8870, 800]], N: [['Hammom', 12300, 8870], ['Dahliz', 15500, 8870], ['Yotoqxona', 12800, 12000], ['Mehmonxona', 16000, 12000], ['Oshxona', 18800, 11000]] },
  { P: [...GARDEROB, [13050, 3550, 13050, 6300], [11300, 3550, 13050, 3550], [13050, 4550, 15800, 4550], [14300, 0, 14300, 4550], [15800, 4550, 15800, 6300]], D: [[15000, 6300, 900], [13050, 5400, 700], [13710, 4550, 800], [15050, 4550, 800], [18050, 1500, 800], [17200, 5450, 700]],
    N: [['Yotoqxona', 12800, 2300], ['Mehmonxona', 15500, 2000], ['Oshxona', 20000, 1400], ['Dahliz', 14500, 5400], ['Hammom', 12200, 5400], ['Garderob', 17600, 3600]] }, HOVLI_ONG, KOCHA_ORTA, KOCHA_ONG];

// 5–9-qavat: 5 xonadon
const ORTA = [{ M: [...ozak(0), [11300, 6300, 18050, 6300], [22700, 6300, 34100, 6300], [11300, 8000, 34100, 8000], [15600, 6300, 15600, 8000], [29000, 6300, 29000, 8000], [19750, 8000, 19750, 14600], [25650, 8000, 25650, 14600]], ...YOL },
  { P: [[13950, 0, 13950, 6300], ...GARDEROB, [13950, 4800, 17200, 4800], [12700, 6300, 12700, 8000]], D: [[16250, 6300, 900], [15800, 4800, 800], [13950, 5480, 800], [14850, 6300, 700], [12000, 6300, 700], [18050, 1500, 800], [17200, 5450, 700]],
    N: [['Yotoqxona', 12800, 3000], ['Mehmonxona', 15500, 2000], ['Oshxona', 20000, 1400], ['Dahliz', 16500, 5400], ['Hammom', 14500, 7150], ['Garderob', 12000, 7150], ['Garderob', 17600, 3600]] }, HOVLI_ONG,
  { P: [[15050, 8000, 15050, 11150], [11300, 11150, 16800, 11150], [16800, 8000, 16800, 14600], [16800, 9700, 19750, 9700]], D: [[16220, 8000, 900], [15050, 9600, 800], [15900, 11150, 800], [16800, 10450, 800], [16800, 8900, 700]], N: [['Yotoqxona', 13200, 9600], ['Dahliz', 15900, 9600], ['Mehmonxona', 14000, 12800], ['Oshxona', 18200, 12000], ['Hammom', 18200, 8900]] }, KOCHA_ORTA, KOCHA_ONG];

// 10–15-qavat: 4 xonadon, koʻcha tomondagi ikkitasi bir-birining aksi
const KATTA = { P: [[13850, 6300, 13850, 9700], [10500, 9700, 22700, 9700], [15050, 9700, 15050, 15400], [18900, 9700, 18900, 15400], [20450, 8000, 20450, 9700]], D: [[18000, 8000, 900], [14450, 9700, 800], [16800, 9700, 800], [19700, 9700, 800], [13850, 8870, 800], [14700, 8000, 700], [20450, 8870, 700]],
  N: [['Mehmonxona', 12800, 12500], ['Oshxona', 17000, 12500], ['Yotoqxona', 20800, 12500], ['Bolalar xonasi', 12200, 8000], ['Dahliz', 17000, 8870], ['Hojatxona', 14700, 7150], ['Hammom', 21500, 8870]] }, ak = x => 45400 - x, aksi = K => ({ P: K.P.map(([a, b, c, d]) => [ak(c), b, ak(a), d]), D: K.D.map(([x, y, w]) => [ak(x), y, w]), N: K.N.map(([n, x, y]) => [n, ak(x), y]) });
const TEPA = [{ M: [...ozak(-800), [10500, 6300, 18050, 6300], [22700, 6300, 34900, 6300], [13850, 8000, 31550, 8000], [15600, 6300, 15600, 8000], [29800, 6300, 29800, 8000], [22700, 8000, 22700, 15400]], ...YOL }, KATTA, aksi(KATTA),
  { P: [...GARDEROB, [13800, -800, 13800, 6300], [10500, 4550, 13800, 4550], [14950, 4550, 17200, 4550], [13800, 3250, 14950, 3250], [14950, 3250, 14950, 4550]], D: [[16250, 6300, 900], [16000, 4550, 800], [13800, 3880, 800], [13800, 5400, 700], [18050, 1200, 800], [17200, 5450, 700]],
    N: [['Yotoqxona', 12200, 1500], ['Mehmonxona', 16000, 1500], ['Oshxona', 20000, 1000], ['Dahliz', 16000, 5400], ['Hammom', 12200, 5400], ['Garderob', 17600, 3600]] },
  { P: [[29050, -800, 29050, 4550], [27450, 4550, 31600, 4550], [31600, -800, 31600, 6300], [27450, 4010, 27450, 6300], [25400, 4010, 27450, 4010], [33150, 4550, 33150, 6300], [33150, 4550, 34900, 4550]], D: [[29150, 6300, 900], [27450, 5400, 700], [28300, 4550, 800], [30300, 4550, 800], [31600, 5400, 800], [33150, 5400, 700]],
    N: [['Mehmonxona', 27200, 1500], ['Oshxona', 30300, 1500], ['Yotoqxona', 33100, 1500], ['Dahliz', 29500, 5400], ['Hammom', 26400, 5400], ['Garderob', 34000, 5400]] }];

/* ================= yigʻish ================= */
J(`var S = OQ.yasa({ x: [5650, 5650, 5700, 5700, 5700, 5700], y: [6300, 8300], qavat: 15, h1: 4200, h: 3150, tz: 'tosinsiz', bir: 0 }), amal = o => { try { S = BP.apply(S, o); } catch (e) { throw new Error(JSON.stringify(o) + ': ' + e.message); } };
  var joyi = j => j === 0 ? { l: 'L1' } : j === 1 ? { l: 'L2' } : { l: 'L2', qism: j }, rejasi = j => j > 1 ? QM.alohida(S, j) : S;
  var eshik = (j, x, y, w) => { const z = OQ.devorda(rejasi(j), j ? 'L2' : 'L1', x, y); if (!z) throw new Error('eshik ' + [j, x, y] + ': devor yoʻq'); amal(Object.assign({ a: 'eshik+', id: z.e.id, s: z.s, w }, j > 1 ? { qism: j } : {})); };
  var xona = (j, nom, x, y) => { const r = BP.xonalar(rejasi(j).M, j ? 'L2' : 'L1').find(r => inPoly({ x, y }, r.poly)); if (!r) throw new Error('xona ' + [j, nom, x, y] + ' topilmadi'); amal(Object.assign({ a: 'xonaNom', xona: r.n, nom }, joyi(j))); };`);
const amal = (...L) => L.forEach(o => J(`amal(${JSON.stringify(o)})`)), REJA = [QAVAT1, PAST, ORTA, TEPA], har = f => REJA.forEach((R, j) => R.forEach(K => f(K, j)));

amal({ a: 'balandlik', q: [2, 4], h: 3500 }, { a: 'balandlik', q: [10, 14], h: 3200 }, { a: 'balandlik', q: [15, 15], h: 4400 }); // oxirgi qavat baland
amal({ a: 'qism', q: [5, 10] }, { a: 'chekin', f: 'C', q: 5, d: 11300 }, { a: 'chekin', q: 10, d: { K: -800, H: -800, O: -800, C: 10500 } }, { a: 'qismR', j: 2, oz: 1 }); // uch qism, tepasi hamma tomonga 0,8 m osilib chiqadi (chapda 11,3 − 0,8), oʻrtasiga ham oʻz rejasi
har((K, j) => ['M', 'P'].forEach(t => (K[t] || []).forEach(([a, b, c, d]) => J(`amal(Object.assign({ a: 'devor+', p: [${a}, ${b}], r: [${c}, ${d}], tur: '${t === 'M' ? 'M200' : 'P120'}', aniq: 1 }, joyi(${j})))`))));
amal({ a: 'zina+', t: 'ikki', x: 24050, y: 2600, r: 0, him: 'bosim' }, { a: 'zina+', t: 'lift', x: 19300, y: 4250, r: 0, yuk: 1000 }, { a: 'zina+', t: 'lift', x: 21525, y: 4625, r: 0, yuk: 630 });
har((K, j) => K.D.forEach(([x, y, w]) => J(`eshik(${j}, ${x}, ${y}, ${w})`))); har((K, j) => K.N.forEach(([n, x, y]) => J(`xona(${j}, ${JSON.stringify(n)}, ${x}, ${y})`)));
amal(...[['K', 3], ['K', 6], ['K', 9], ['K', 11], ['H', 4], ['H', 9], ['H', 12]].map(([f, o]) => ({ a: 'katak', f, q: [1, 1], o, k: 'kirish' })), { a: 'tom', t: 'bog', p: { par: 1200 } }); // doʻkon, kafe va uy kirishlari, tomda bogʻ
amal({ a: 'mebH' }, { a: 'mebH', l: 'L2', qism: 2 }, { a: 'mebH', l: 'L2', qism: 3 }, { a: 'fasadT', r: { uslub: 'karkas', qism: [{ t: 'ramka' }, { t: 'katak' }, { t: 'bukla', chiq: 150 }] } });

const matn = J('JSON.stringify(S)');
writeFileSync('public/binokor/minora.js', `/* «Uch qismli minora» namunasi: 15 qavat, uch qism, toʻrt xil reja, mebeli bilan. Bu fayl scripts/binokor-minora.mjs dan chiqadi, qoʻlda oʻzgartirilmaydi. */\n'use strict';\nconst MINORA_M = ${matn};\n`);
console.log('minora.js:', matn.length, 'belgi');
