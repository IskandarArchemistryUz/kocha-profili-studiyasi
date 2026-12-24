/* Xato eshitilgan gapni eng yaqin buyruqqa keltirish: nutq tanish dasturi gapni bir-ikki harfga adashtirib yozadi («uchunchi qavatni belgla»), buyruq.js esa faqat aniq gapni biladi.
   top(gap, { nQ — qavatlar soni }) → buyruq.js yoki uslubgap.js tushunadigan gap, boʻlmasa null. Ular gapni oʻzi tushunmaganda chaqiriladi.
   Har buyruqning aytilishi pastdagi roʻyxatda turadi. Gap ularning hammasi bilan tovushma-tovush solishtiriladi: oʻxshash tovushlar (q va k, b va p, i va e) almashgani kam, boshqasi koʻp ball oladi.
   Eng yaqini ham uzoq boʻlsa yoki gap ikki xil buyruqqa deyarli birday yaqin boʻlsa, null qaytadi: taxmin bilan ish qilinmaydi. */
'use strict';
const YQN = (() => {
  const UZOQ = .25, EHTIYOT = .2, QISQA = 5; // ball gapning uzunligiga boʻlinadi (kamida 5 tovushga): odatdagi buyruqning va binoni oʻzgartiradiganining chegarasi
  const CHET = .4, FARQ = .5; // gap chetidagi ortiqcha qisqa soʻz uchun ball; boshqa buyruq kamida yarim tovush uzoqroq boʻlishi shart; binoda yoʻq qavat ham shuncha uzoqroq hisoblanadi

  /* ---------- buyruqlarning aytilishi ---------- */
  const SANOQ = 'bir ikki uch toʻrt besh olti yetti sakkiz toʻqqiz oʻn'.split(' '), TARTIB = 'birinchi ikkinchi uchinchi toʻrtinchi beshinchi oltinchi yettinchi sakkizinchi toʻqqizinchi oʻninchi'.split(' ');
  const soz = (S, n) => n <= 10 ? S[n - 1] : n < 20 ? 'oʻn ' + S[n - 11] : String(n), son = n => soz(SANOQ, n), tartib = n => soz(TARTIB, n), sonlar = (a, b, f) => Array.from({ length: b - a + 1 }, (_, i) => f(a + i)).flat();
  const YENGIL = [...'nusxa ol|nusxasini ol|nusxasini koʻchir|nusxala|qoʻy|shu yerga qoʻy|joyla|takrorla|yoniga takrorla|yoniga qoʻy|orqaga|orqaga qaytar|bekor qil|oldinga|qaytar|belgilashni bekor qil|tanlovni bekor qil'.split('|'),
    ...'binoni belgila|butun binoni belgila|hammasini belgila|qavatni belgila|shu qavatni belgila|oʻxshashlarni belgila'.split('|'), ...['koʻcha', 'hovli', 'chap', 'oʻng'].flatMap(t => [`${t} fasadini belgila`, `${t} fasadni belgila`, `${t} tomonni belgila`]),
    ...'rejani koʻrsat|rejani och|kesimni koʻrsat|kesimni och|varaqni och|varaqlarni koʻrsat|chizmalarni koʻrsat|chizmani och|uch oʻlchamli koʻrinish|binoni koʻrsat|fasadni koʻrsat|butun binoni koʻrsat|hammasini koʻrsat|qavat qoʻsh|bitta qavat qoʻsh'.split('|'),
    ...'koʻcha tomondan|hovli tomondan|chapdan|oʻngdan|chap tomondan|oʻng tomondan|tepadan|yuqoridan'.split('|').map(t => t + ' koʻrsat'),
    ...sonlar(1, 16, n => [`${tartib(n)} qavatni belgila`, `${tartib(n)} qavatni tanla`, `${tartib(n)} qavat rejasi`, `${tartib(n)} qavat rejasini och`, `${tartib(n)} qavat rejasini koʻrsat`]), ...sonlar(2, 10, n => `${son(n)}ta qavat qoʻsh`)];
  const JIDDIY = [...'oʻchir|olib tashla|tanlanganini oʻchir|master rejaga qaytar|master rejani och|qavatni olib tashla|bitta qavatni olib tashla|qavatni kamaytir'.split('|'), ...sonlar(2, 10, n => `${son(n)}ta qavatni olib tashla`),
    ...sonlar(3, 16, n => [`${son(n)} qavatli qil`, `bino ${son(n)} qavatli boʻlsin`, `qavatlar soni ${son(n)}`, `${son(n)} qavat qil`, `${son(n)} qavatli bino qil`])]; // bino 3–16 qavatli boʻladi
  const BOSHQA = { 'uch de koʻrinish': '3d koʻrinish', 'uch di koʻrinish': '3d koʻrinish' }; // aytilishi buyruq.js kutgan yozuvdan farq qiladi

  /* ---------- tovushlar ---------- */
  const KIRILL = { а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'ğ', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', о: 'o', ў: 'ö', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ҳ: 'h', ц: 's', ч: 'ç', ш: 'ş', щ: 'ş', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya' };
  const ORTIQ = /(^| )(iltimos|binokor|endi|hozir|menga|mana|qani|yana|marhamat)(?= |$)/g; // buyruq maʼnosiga taʼsir qilmaydi
  const sonda = t => t.replace(/(\d+)\s*-?\s*(ta|qavatli|qavat)?/g, (_, n, k) => k === 'qavat' ? `${tartib(+n)} qavat` : k === 'ta' ? `${son(+n)}ta` : k ? `${son(+n)} ${k}` : `${son(+n)} `); // «3-qavat» → «uchinchi qavat», «3 qavatli» → «uch qavatli»
  /** Har tovush bitta belgi: oʻ, gʻ, sh va ch ikki harf hisoblanib, farq ikki karra oshib ketmasin */
  const tovush = t => sonda(String(t).toLowerCase().replace(/[а-яёўқғҳ]/g, h => KIRILL[h])).replace(/([og])[ʻʼ‘’'`´ʹ]/g, (_, h) => h === 'o' ? 'ö' : 'ğ').replace(/sh/g, 'ş').replace(/ch/g, 'ç').replace(/[ʻʼ‘’'`´ʹ]/g, '').replace(/[^a-zöğşç]+/g, ' ').replace(ORTIQ, ' ').replace(/ +/g, ' ').trim();
  const UNLI = 'aoöuie', NARX = {}; for (const [oila, narx] of [...['qkgğxh', 'bpmv', 'td', 'szş', 'çşjt', 'lrn', 'mn', UNLI].map(o => [o, .5]), ['oöu', .3]]) for (const a of oila) for (const b of oila) NARX[a + b] = narx;
  const almash = (a, b) => a === b ? 0 : NARX[a + b] || 1, tushib = c => c === ' ' ? .2 : UNLI.includes(c) ? .8 : 1; // soʻz oraligʻi va unlilar eng koʻp yanglishadi
  /** Bir gapni ikkinchisiga aylantirishning eng arzon narxi */
  function masofa(a, b) {
    let d = [0]; for (const y of b) d.push(d[d.length - 1] + tushib(y));
    for (const x of a) { const e = [d[0] + tushib(x)]; for (let j = 0; j < b.length; j++) e.push(Math.min(d[j] + almash(x, b[j]), d[j + 1] + tushib(x), e[j] + tushib(b[j]))); d = e; }
    return d[b.length];
  }

  /* ---------- tanlash ---------- */
  let L = null; // { ayt, buyruq, t — tovushlari, amal, q — nechanchi qavat, chegara }
  const iboralar = () => L || (L = [...YENGIL.map(ayt => [ayt, ayt, UZOQ]), ...Object.entries(BOSHQA).map(([ayt, b]) => [ayt, b, UZOQ]), ...[...JIDDIY, ...(typeof UG === 'undefined' ? [] : UG.iboralar())].map(ayt => [ayt, ayt, EHTIYOT])].map(([ayt, buyruq, chegara]) => { const b = BYR.oqi(buyruq) || typeof UG !== 'undefined' && UG.oqi(buyruq); return { ayt, buyruq, t: tovush(ayt), amal: JSON.stringify(b), q: b && b.q || 0, chegara }; }));
  /** Qisqa gapning boshi yoki oxiriga tanish dasturi bir-ikki harfli soʻz toʻqib qoʻshadi («va orqaga», «oldinga qa»): shunday soʻzsiz oʻqilishi ham, ozroq ball bilan, solishtiriladi. «Oʻn», «uch» va «och» maʼnoli, ular tashlanmaydi */
  const oqilishlar = g => [[g, 0], ...[/^(?!ön |uç )\S{1,2} (?=.)/, / (?!ön$|uç$|oç$)\S{1,2}$/].filter(r => r.test(g)).map(r => [g.replace(r, ''), CHET])];
  function top(gap, z = {}) {
    const g = tovush(gap); if (!g) return null; const G = oqilishlar(g);
    const T = iboralar().map(x => { const m = Math.min(...G.map(([t, n]) => masofa(t, x.t) + n)) + (z.nQ && x.q > z.nQ ? FARQ : 0); return { x, m, ball: m / Math.max(x.t.length, QISQA) }; }), eng = R => R.reduce((a, b) => b.ball < a.ball ? b : a);
    const bir = eng(T), ikki = eng(T.filter(y => y.x.amal !== bir.x.amal)); return !bir.m || bir.ball <= bir.x.chegara && ikki.m - bir.m >= FARQ ? bir.x.buyruq : null;
  }
  return { top, iboralar };
})();
