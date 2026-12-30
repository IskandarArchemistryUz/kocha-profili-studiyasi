/* Oddiy buyruqlar: aytilgan yoki yozilgan qisqa gap shu zahoti tushuniladi.
   oqi(gap, { nQ — qavatlar soni }) → { id, v?, q?, f? } yoki null. Null boʻlsa, satr.js shu soʻzlarni katalogdan qidiradi.
     id: nusxa, qoy, yon, orqaga, oldinga2, ochir, belgila (v: bino | qavat | fasad | oxshash), tashla, mr (Master reja: ochish yoki qaytarish), shakl (v: yoy | halqa | togri), tab (v), koz (v: K | H | C | O | tepa), butun, qavat (v: nechta qavat qoʻshiladi yoki olinadi), qavatlar (v: jami nechta boʻladi), yoq (matn — nega mumkin emas).
   Faqat butun gap buyruqqa toʻgʻri kelganda ishlaydi: ortiqcha bitta soʻz boʻlsa ham bajarilmaydi, taxmin qilinmaydi.
   Oʻzbekcha lotin va kirill, ruscha va inglizcha gaplar bitta yozuvga keltirib solishtiriladi: nutq tanish dasturi qaysi yozuvda berishi oldindan nomaʼlum. */
'use strict';
const BYR = (() => {
  const KIR = { а: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q', л: 'l', м: 'm', н: 'n', о: 'o', ў: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ҳ: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya' };
  // sonlar: sanoq va tartib soʻzlari, ruschasi kelishiklari bilan
  const SON = {}; [['bir birinchi odin odna perviy pervogo one first', 1], ['ikki ikkinchi dva dve vtoroy vtorogo two second', 2], ['uch uchinchi tri tretiy tretego three third', 3], ['tort tortinchi chetire chetvertiy chetvyortiy chetvertogo chetvyortogo four fourth', 4], ['besh beshinchi pyat pyatiy pyatogo five fifth', 5], ['olti oltinchi shest shestoy shestogo six sixth', 6], ['yetti yettinchi etti ettinchi sem sedmoy sedmogo seven seventh', 7], ['sakkiz sakkizinchi vosem vosmoy vosmogo eight eighth', 8], ['toqqiz toqqizinchi devyat devyatiy devyatogo nine ninth', 9], ['oninchi desyat desyatiy desyatogo ten tenth', 10], ['odinnadtsat eleven eleventh', 11], ['dvenadtsat twelve twelfth', 12], ['trinadtsat thirteen', 13], ['chetirnadtsat fourteen', 14], ['pyatnadtsat fifteen', 15], ['shestnadtsat sixteen', 16]].forEach(([L, n]) => L.split(' ').forEach(s => { SON[s] = n; }));
  const ORTIQ = new Set('iltimos pojaluysta binokor endi hozir menga mana yana qani shuni buni uni shundan bundan davay eshyo please the a an it this me now to of'.split(' ')); // maʼnoga taʼsir qilmaydigan soʻzlar
  const son = s => SON[s] ? [SON[s]] : s === 'bitta' ? [1, 'ta'] : /ta$/.test(s) && (SON[s.slice(0, -2)] || s === 'onta') ? [SON[s.slice(0, -2)] || 10, 'ta'] : null; // «uchta» — «3 ta»: «3 ta qavat» va «3-qavat» farq qiladi
  function yum(t) { const L = String(t).toLowerCase().replace(/[а-яёўқғҳ]/g, h => KIR[h] === undefined ? h : KIR[h]).replace(/[ʻʼ‘’'`´ʹ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(s => s && !ORTIQ.has(s)), R = [];
    for (let i = 0; i < L.length; i++) { const k = L[i] === 'on' ? son(L[i + 1] || '') : null; if (k && k[0] < 10) { R.push(10 + k[0], ...k.slice(1)); i++; } else R.push(...(L[i] === 'on' ? [10] : son(L[i]) || [L[i]])); } return R.join(' '); }

  /* ---------- feʼllar ---------- */
  const NG = '(?:ng|ngiz|gin)?', ING = '(?:ing|ingiz|gin)?', BEL = `(?:belgila|tanla)${NG}`, OCH = `(?:och|korsat)${ING}`, OLT = `(?:ochir${ING}|(?:ochirib|olib) tashla${NG})`, QOY = `(?:qoy${ING}|joyla${NG})`, RB = '(?:videli|viberi)(?:te)?', RO = '(?:pokaji|otkroy)(?:te)?', Q = '(\\d+)(?: (?:chi|nchi|inchi|y|iy|oy))?', NUS = 'nus[xh]a';
  const TOMON = { kocha: 'K', hovli: 'H', chap: 'C', ong: 'O', tepa: 'tepa', yuqori: 'tepa', ulichniy: 'K', dvoroviy: 'H', leviy: 'C', praviy: 'O', ulitsi: 'K', dvora: 'H', sleva: 'C', sprava: 'O', sverxu: 'tepa', street: 'K', courtyard: 'H', yard: 'H', left: 'C', right: 'O', above: 'tepa', top: 'tepa' }, F = '(?:(kocha|hovli|chap|ong)(?: yon| tomon| taraf)? )?';
  const OS = '(?:open|show|view)', E = '(\\d+)(?:st|nd|rd|th)?', KOP = '(?:floors|levels|storeys|stories)', SON1 = (a, b) => +(a || b || 1); // inglizcha
  const SHK = '(?: (?:bino|shakl|forma)(?:ni|ga|si|ida|da)?)?', QIL = `(?: (?:qil${ING}|yasa${NG}|bolsin|keltir${ING}))?`, RSH = '(?:sdelay(?:te)? )?(?:(?:zdanie|dom) )?', RSO = '(?: (?:zdanie|dom))?', ENS = '(?:make (?:building )?)?', ENO = '(?: building)?'; // bino shakli: yoy, halqa, toʻgʻri
  const BUYRUQ = [
    [`(?:bino(?:ni)? )?(?:halqa|aylana)(?:simon)?${SHK}${QIL}|${RSH}(?:koltsom|kolco|koltso)${RSO}|${ENS}ring${ENO}`, () => ({ id: 'shakl', v: 'halqa' })], // oʻrtasi hovli
    [`(?:bino(?:ni)? )?(?:dumaloq|yumaloq|doira)(?:simon)?${SHK}${QIL}|${RSH}krugl(?:oe|im|iy)${RSO}|${ENS}(?:round|circular)${ENO}`, () => ({ id: 'shakl', v: 'doira' })],
    [`(?:bino(?:ni)? )?(?:yoy|yoysimon|egri|bukilgan)${SHK}${QIL}|${RSH}(?:dugoy|dugoobrazn(?:oe|im)|izognut(?:oe|im))${RSO}|${ENS}(?:curved|arc)${ENO}`, () => ({ id: 'shakl', v: 'yoy' })],
    [`bino(?:ni)? togri(?: burchakli)?${SHK}${QIL}|togri(?: burchakli)?(?: (?:bino|shakl|forma)(?:ni|ga|si|ida|da)?${QIL}| (?:qil${ING}|yasa${NG}|keltir${ING}))|(?:sdelay(?:te)? )?(?:(?:zdanie|dom) pryam(?:im|oe|oy)|pryam(?:im|oe|oy) (?:zdanie|dom))|sdelay(?:te)? pryamim|(?:make )?building straight|make straight|straight building`, () => ({ id: 'shakl', v: 'togri' })],
    [`${NUS}(?:ni|si|sini)? (?:ol|olish|kochir)${ING}|${NUS}la(?:sh|ng)?|s?kopiruy|s?kopirovat`, () => ({ id: 'nusxa' })],
    [`(?:(?:${NUS}(?:ni|si|sini)?|(?:shu|bu) (?:yerga|joyga)) )*${QOY}|vstav(?:it|te)?`, () => ({ id: 'qoy' })],
    [`(?:yoniga )?takrorla${NG}|yoniga ${QOY}|(?:pro)?dubliruy`, () => ({ id: 'yon' })],
    [`orqaga(?: qayt(?:ar)?${ING})?|bekor qil(?:ish|ing)?|otmenit?|otmena|nazad`, () => ({ id: 'orqaga' })],
    [`qaytar(?:ish|ing)?|qayta tikla${NG}|oldinga|verni|vpered|vperyod`, () => ({ id: 'oldinga2' })],
    [`(?:belgilash|tanlash|tanlov|belgi)(?:ni)? (?:bekor qil${ING}|${OLT})|(?:snyat|snimi) videlenie`, () => ({ id: 'tashla' })],
    [`(?:tanlangan(?:i|ini|ni)? )?${OLT}|udalit?|uberi|ubrat`, () => ({ id: 'ochir' })],
    [`(?:master ?(?:reja|plan)|blok|kvartal)(?:ga|ka|ni|siga|sini)?(?: (?:${OCH}|(?:qayt(?:ar)?|ot)${ING}|qaytarish))|master ?(?:reja|plan)|(?:${RO}|verni(?:s|te|tes)?|nazad)(?: v)? (?:master ?plan|blok|kvartal)`, () => ({ id: 'mr' })],
    [`(?:(?:butun )?bino(?:ni)?|hammasini|hamma joyni) ${BEL}|${RB} (?:vsyo zdanie|vse zdanie|zdanie|vsyo|vse)`, () => ({ id: 'belgila', v: 'bino' })],
    [`${Q} qavat(?:ni)? ${BEL}|${RB} ${Q} etaj`, (a, b) => ({ id: 'belgila', v: 'qavat', q: +(a || b) })], [`(?:shu )?qavatni ${BEL}|${RB} etaj`, () => ({ id: 'belgila', v: 'qavat' })],
    [`${F}(?:fasad|tomon|taraf)(?:i|ni|ini)? ${BEL}|${RB} (?:(ulichniy|dvoroviy|leviy|praviy) )?fasad`, (a, b) => ({ id: 'belgila', v: 'fasad', f: TOMON[a || b] })],
    [`(?:shunga )?oxsha[a-z]* ${BEL}|${RB} poxojie`, () => ({ id: 'belgila', v: 'oxshash' })],
    [`(?:${Q} qavat )?(?:reja|plan)(?:si|sini|ni|lar|larni)?(?: ${OCH})?|${RO} plan(?: ${Q} etaja)?`, (a, b) => ({ id: 'tab', v: 'reja', q: a || b ? +(a || b) : undefined })],
    [`(?:kesim|razrez)(?:ni|lar|larni)?(?: ${OCH})?|${RO} razrez`, () => ({ id: 'tab', v: 'kesim' })],
    [`(?:varaq|chizma)(?:ni|lar|larni)?(?: ${OCH})?|${RO} (?:listi|cherteji|chertyoji)`, () => ({ id: 'tab', v: 'varaq' })],
    [`(?:3 ?d|3 olchamli)(?: ni| korinish(?:ni)?)?(?: ${OCH})?|binoni ${OCH}`, () => ({ id: 'tab', v: '3d' })],
    [`fasad(?:ni| chizmasini| korinishini) ${OCH}|${RO} fasad`, () => ({ id: 'tab', v: 'fasad' })],
    [`(kocha|hovli|chap|ong|tepa|yuqori)(?: yon| tomon| taraf)?i?(?:dan|ni) ${OCH}|(?:vid|${RO}) (?:so? )?(dvora|ulitsi|sleva|sprava|sverxu)`, (a, b) => ({ id: 'koz', v: TOMON[a || b] })],
    [`(?:butun (?:binoni|rejani|chizmani)|hammasini) ${OCH}|${RO} (?:vsyo|vse)(?: zdanie)?`, () => ({ id: 'butun' })],
    [`(?:(\\d+) (?:ta )?)?qavat(?:ni)? qosh${ING}|dobav(?:te)? (?:(\\d+) )?etaj(?:a|ey)?`, (a, b) => ({ id: 'qavat', v: SON1(a, b) })],
    [`(?:(\\d+) ta qavat(?:ni)?|1 qavat|qavat(?:ni)?) (?:${OLT}|kamaytir${ING}|ol${ING})|(?:uberi|udali)(?:te)? (?:etaj|(\\d+) etaj(?:a|ey))`, (a, b) => ({ id: 'qavat', v: -SON1(a, b) })],
    [`(?:bino(?:ni)? )?(\\d+) (?:qavatli(?: bino)?|ta qavat)|(?:bino(?:ni)? )?(\\d+)(?: ta)? qavat(?:li)?(?: bino)? (?:qil${ING}|bolsin)|qavat(?:lar)?(?:ni|i)? soni(?:ni)? (\\d+)(?: ta)?(?: (?:qil${ING}|bolsin))?|(?:sdelay(?:te)? (?:zdanie |dom )?)?(\\d+) etaj(?:a|ey)`, (...L) => ({ id: 'qavatlar', v: +L.find(Boolean) })],
    // inglizcha
    ['copy', () => ({ id: 'nusxa' })], ['paste(?: here)?', () => ({ id: 'qoy' })], ['duplicate', () => ({ id: 'yon' })], ['undo|(?:go )?back', () => ({ id: 'orqaga' })], ['redo', () => ({ id: 'oldinga2' })], ['deselect|clear selection', () => ({ id: 'tashla' })], ['delete|remove', () => ({ id: 'ochir' })],
    ['(?:open|show|(?:go )?back|return) master ?plan', () => ({ id: 'mr' })], ['select (?:all|everything|(?:(?:whole|entire) )?building)', () => ({ id: 'belgila', v: 'bino' })], [`select (?:floor ${E}|${E} floor)`, (a, b) => ({ id: 'belgila', v: 'qavat', q: +(a || b) })], ['select floor', () => ({ id: 'belgila', v: 'qavat' })],
    ['select (?:(street|courtyard|yard|left|right)(?: side)? )?(?:facade|side)', a => ({ id: 'belgila', v: 'fasad', f: TOMON[a] })], ['select similar(?: ones)?', () => ({ id: 'belgila', v: 'oxshash' })],
    [`(?:${OS} )?(?:floor ${E} plan|${E} floor plan|plan floor ${E}|plan ${E} floor)`, (...L) => ({ id: 'tab', v: 'reja', q: +L.find(Boolean) })], [`(?:${OS} )?floor plans?|${OS} plans?`, () => ({ id: 'tab', v: 'reja' })], [`(?:${OS} )?(?:cross )?sections?`, () => ({ id: 'tab', v: 'kesim' })], [`(?:${OS} )?(?:sheets?|drawings?)`, () => ({ id: 'tab', v: 'varaq' })],
    [`${OS} (?:3 ?d|building)|3 ?d view`, () => ({ id: 'tab', v: '3d' })], [`${OS} (?:facade|elevation)s?`, () => ({ id: 'tab', v: 'fasad' })], ['(?:view|show|look) from (street|courtyard|yard|left|right|above|top)(?: side)?|(street|courtyard|yard|left|right|top) view', (a, b) => ({ id: 'koz', v: TOMON[a || b] })],
    [`${OS} (?:all|everything|(?:whole|entire) building)|fit|zoom out`, () => ({ id: 'butun' })], [`add (?:(\\d+) )?(?:more |another )?(?:floor|level|storey|${KOP})`, a => ({ id: 'qavat', v: SON1(a) })], [`(?:remove|delete) (?:floor|level|storey|(\\d+) ${KOP})`, a => ({ id: 'qavat', v: -SON1(a) })],
    [`(?:(?:make|set) (?:building )?)?(\\d+) ${KOP}`, a => ({ id: 'qavatlar', v: +a })]];
  const TAYYOR = BUYRUQ.map(([r, f]) => [new RegExp(`^(?:${r})$`), f]);

  function oqi(gap, z = {}) { const s = yum(gap); if (!s) return null; for (const [r, f] of TAYYOR) { const m = r.exec(s); if (!m) continue; const b = f(...m.slice(1)); if (b.q !== undefined && z.nQ && (b.q < 1 || b.q > z.nQ)) return { id: 'yoq', matn: `Bunday qavat yoʻq: bino ${z.nQ} qavatli` }; return JSON.parse(JSON.stringify(b)); } return null; }
  // gap oxirida «yubor» deyilsa, topshiriq tugma bosilmay joʻnatiladi: undan oldingi qismi qaytadi
  const YUBOR = /(?:^|[\s,.;:!?]+)(?:yubor(?:ing)?|jo[ʻʼ‘’'`´]?nat(?:ing)?|юбор(?:инг)?|жўнат(?:инг)?|отправь(?:те)?|отправляй|send)[\s,.;:!?]*$/i, yubor = gap => YUBOR.test(gap) ? String(gap).replace(YUBOR, '').trim() : null;
  const MISOL = ['3-qavatga balkon qoʻsh', 'Derazalarni kattalashtir', 'Tomni qiya qil', 'Binoni zamonaviy uslubda yasa', 'Bino balandligi qancha?']; // boʻsh qator bosilganda chiqadi; rejada va belgilangan narsa ustida — gap.js dagi MISOL
  return { oqi, yubor, yum, MISOL };
})();
