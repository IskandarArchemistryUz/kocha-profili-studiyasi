/* «Uch qismli minora» namunasi (public/binokor/minora.js, scripts/binokor-minora.mjs yasaydi): shakli referensdagidek, har qismning oʻz rejasi bor, ogohlantirishsiz va jihozlangan. */
import * as fs from 'node:fs';

export default ({ J, j, ok }) => {
  J(fs.readFileSync('public/binokor/minora.js', 'utf8')); J(`var nusxa0 = x => JSON.parse(JSON.stringify(x)), MNR = BP.turlar(BP.yangila(nusxa0(MINORA_M)));`); // sahifa saqlangan loyihani ham shunday ochadi
  const teng = (nom, ifoda, kutilgan) => { const v = j(ifoda); ok(nom, JSON.stringify(v) === JSON.stringify(kutilgan), v); };

  teng('uch qism: 1–4, 5–9, 10–15-qavat', 'BP.qismlar(MNR)', [[1, 4], [5, 9], [10, 15]]);
  teng('balandligi 50 m atrofida, 1-qavati va oxirgi qavati baland', `(() => { const h = MNR.M.levels.map(l => l.h); return [h.reduce((a, b) => a + b, 0), h[0], h[14]]; })()`, [50850, 4200, 4400]);
  teng('tashqi oʻlchami Master rejadagi 34,5 × 15 m li blokniki', '(({ L, B }) => [L, B])(MRU.chet(MNR))', [34500, 15000]);
  teng('oʻrta qism chapdan 11,3 m ichkarida, tepa qism uch tomonga 0,8 m osilib chiqadi', '[CK.chuq(MNR, 5), CK.chuq(MNR, 12)]', [{ K: 0, H: 0, O: 0, C: 11300 }, { K: -800, H: -800, O: -800, C: 10500 }]);
  teng('har qismning oʻz rejasi bor: 7, 5 va 4 xonadon, jami 70', `(() => { const n = S => MRU.guruhlar(S, 'L2').filter(g => g.t === 'kv').length, N = [n(MNR), n(QM.alohida(MNR, 2)), n(QM.alohida(MNR, 3))]; return N.concat(N[0] * 3 + N[1] * 5 + N[2] * 6); })()`, [7, 5, 4, 70]);
  teng('1-qavatda doʻkon, kafe, kirish zali va velosiped xonasi', `['Doʻkon', 'Kafe', 'Kirish zali', 'Velosiped xonasi', 'Texnik xona'].map(n => BP.xonalar(MNR.M, 'L1').filter(r => r.name === n).length)`, [2, 1, 1, 1, 1]);
  teng('nomsiz xona yoʻq', `[BP.xonalar(MNR.M, 'L1'), BP.xonalar(MNR.M, 'L2'), BP.xonalar(QM.alohida(MNR, 2).M, 'L2'), BP.xonalar(QM.alohida(MNR, 3).M, 'L2')].map(R => R.filter(r => !r.name).length)`, [0, 0, 0, 0]);
  teng('zina va liftlar hamma qismda bir joyda', `[1, 2, 3].map(j => ZN.yad(j > 1 ? QM.alohida(MNR, j) : MNR).map(y => [y.x, y.y].join()).join(' '))`, Array(3).fill('24050,2600 19300,4250 21525,4625'));
  teng('uch xil fasad: gʻisht ramka, chuqur katak, buklangan karkas', 'MNR.uf.qism.map(q => q.t)', ['ramka', 'katak', 'bukla']);
  teng('bino ogohlantirishsiz', `(() => { const X = BP.expand(MNR); return BP.tekshir(MNR, X, analyze(X)).map(t => t.matn); })()`, []);
  // ShNQ 2.08.01-24, 35-band: bir xonali kvartirada xona 14, oshxona 6 m²; koʻp xonalida umumiy xona 16, yotoqxona 8, oshxona 8 m²; hammom va hojatxona birga 4, dahliz 4 m²
  teng('kvartiralarning xonalari 35-banddan kichik emas', `[1, 2, 3].flatMap(j => { const Q = j > 1 ? QM.alohida(MNR, j) : MNR, X = new Map(BP.xonalar(Q.M, 'L2').map(r => [r.n, r])); return MRU.guruhlar(Q, 'L2').filter(g => g.t === 'kv').flatMap(g => { const R = g.R.map(r => X.get(r.n)), jami = re => R.filter(r => re.test(r.name)).reduce((s, r) => s + r.net, 0), kop = R.filter(r => /mehmon|yotoq|bolalar/i.test(r.name)).length > 1, joy = r => j + ': ' + r.name + ' ' + Math.round(r.cx) + ' ' + r.net.toFixed(2);
    return R.filter(r => r.net < (/mehmon/i.test(r.name) ? (kop ? 16 : 14) : /yotoq|bolalar/i.test(r.name) ? 8 : /oshxona/i.test(r.name) ? (kop ? 8 : 6) : 0)).map(joy).concat([/hammom|hojat/i, /dahliz/i].filter(re => jami(re) < 4).map(re => joy(R.find(r => re.test(r.name))))); }); })`, []);
  teng('zina, lift va jihozlar ham ogohlantirishsiz', `[MNR, QM.model(MNR, 2), QM.model(MNR, 3)].flatMap(S => ZN.tekshir(S).concat(JZ.tekshir(S)).map(t => t.matn))`, []);
  teng('hamma yashash xonasi, oshxona va hammom jihozlangan', `(() => { const R = /yotoq|mehmon|bolalar|oshxona|hammom|hojatxona|kafe|doʻkon|ofis/i; return [[MNR, 'L1'], [MNR, 'L2'], [QM.model(MNR, 2), 'L2'], [QM.model(MNR, 3), 'L2']].flatMap(([S, l]) => BP.xonalar(S.M, l).filter(r => R.test(r.name) && !(S.meb || []).some(m => m.l === l && inPoly(m, r.poly))).map(r => l + ' ' + r.name)); })()`, []);
  teng('saqlab qayta ochilganda oʻzgarmaydi', `JSON.stringify(BP.yangila(BL.sogmi(nusxa0(MNR)))) === JSON.stringify(MNR)`, true);
};
