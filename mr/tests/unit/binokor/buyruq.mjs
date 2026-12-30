/* Yozma va ogʻzaki buyruqlar (buyruq.js) */
export default ({ J, j, ok, rad }) => {
const js = JSON.stringify;
const oqi = (t, z) => J(`BYR.oqi(${js(t)}, ${js(Object.assign({ nQ: 7 }, z))})`), tek = (t, k, z) => { const r = oqi(t, z), y = r && typeof r === 'object' ? [r.id, r.v, r.q, r.f].filter(v => v !== undefined).join(' ') : r; ok(`${js(t)}${z ? ' ' + js(z) : ''} → ${k}`, y === k, y); };
/* nusxa */
['Nusxa ol', 'nusxa olish.', 'Nusxasini ol', 'нусха ол', 'Нусхасини олинг', 'nusha ol', 'nusxala', 'Shundan nusxa ol', 'Скопируй', 'скопировать', 'Копировать'].forEach(t => tek(t, 'nusxa'));
['Qoʻy', "qo'y", 'qo‘y', 'қўй', 'Qoʻying', 'shu yerga qoʻy', 'nusxani qoʻy', 'nusxasini shu yerga qoʻy', 'joyla', 'Вставь', 'вставить'].forEach(t => tek(t, 'qoy'));
['yoniga takrorla', 'takrorla', 'Yoniga qoʻy', 'Продублируй'].forEach(t => tek(t, 'yon'));
/* Master reja */
['Master rejani och', 'master reja', 'Master rejaga qaytar', 'Master rejaga qaytaring', 'Master rejaga qayt', 'master rejaga oʻt', 'blokni koʻrsat', 'Blokka qayt', 'Мастер режани оч', 'мастер режага қайтар', 'Открой мастер-план', 'покажи квартал', 'Верни в мастер-план', 'вернись в мастер план'].forEach(t => tek(t, 'mr')); ['Master rejada bitta seksiya qoʻsh', 'blokning fasadini oʻzgartir'].forEach(t => tek(t, null)); tek('rejani och', 'tab reja');
/* tarix */
['orqaga', 'Orqaga qaytar', 'orqaga qayt', 'bekor qil', 'Орқага', 'отмени', 'Назад'].forEach(t => tek(t, 'orqaga')); ['qaytar', 'qayta tikla', 'верни', 'Вперёд'].forEach(t => tek(t, 'oldinga2'));
/* oʻchirish */
['oʻchir', 'Oʻchirib tashla', 'olib tashla', 'shuni olib tashla', 'buni oʻchiring', 'ўчир', 'Удали', 'удалить', 'убери'].forEach(t => tek(t, 'ochir'));
/* belgilash */
['butun binoni belgila', 'Binoni belgila', 'hammasini belgilang', 'Выдели всё здание', 'выдели здание'].forEach(t => tek(t, 'belgila bino'));
['3-qavatni belgila', '3 qavatni belgila', 'uchinchi qavatni belgila', 'Учинчи қаватни белгила', '3-chi qavatni tanla', 'Выдели третий этаж', 'выдели 3 этаж', 'выдели 3-й этаж'].forEach(t => tek(t, 'belgila qavat 3')); tek('oʻn birinchi qavatni belgila', 'belgila qavat 11', { nQ: 12 }); tek('birinchi qavatni belgila', 'belgila qavat 1'); tek('Shu qavatni belgila', 'belgila qavat');
tek('fasadni belgila', 'belgila fasad'); tek('hovli fasadini belgila', 'belgila fasad H'); tek('koʻcha tomonini belgila', 'belgila fasad K'); tek('oʻng yon fasadni belgila', 'belgila fasad O'); tek('выдели дворовый фасад', 'belgila fasad H'); ['oʻxshashlarini belgila', 'shunga oʻxshaganlarini belgila', 'выдели похожие'].forEach(t => tek(t, 'belgila oxshash')); ['belgilashni bekor qil', 'tanlovni olib tashla', 'снять выделение', 'сними выделение'].forEach(t => tek(t, 'tashla'));
/* koʻrinish */
['Rejani och', 'rejani koʻrsat', 'reja', 'planni ochgin', 'режани оч', 'Покажи план', 'открой план'].forEach(t => tek(t, 'tab reja')); tek('5-qavat rejasini och', 'tab reja 5'); tek('beshinchi qavat rejasini koʻrsating', 'tab reja 5'); tek('покажи план пятого этажа', 'tab reja 5');
['kesimni och', 'kesim', 'razrezni koʻrsat', 'Покажи разрез'].forEach(t => tek(t, 'tab kesim')); ['varaqlarni och', 'varaqni koʻrsat', 'chizmalarni och', 'открой листы'].forEach(t => tek(t, 'tab varaq')); ['3D', 'uch oʻlchamli koʻrinish', '3D ni och', 'binoni koʻrsat'].forEach(t => tek(t, 'tab 3d')); ['fasadni koʻrsat', 'fasad chizmasini och', 'Покажи фасад'].forEach(t => tek(t, 'tab fasad'));
['hovli tomonidan koʻrsat', 'hovli tarafdan koʻrsat', 'hovlini koʻrsat', 'hovli tomondan koʻrsat', 'hovlidan koʻrsat', 'Hovli tomonini koʻrsat', 'вид со двора', 'покажи со двора'].forEach(t => tek(t, 'koz H')); tek('koʻcha tomonini koʻrsat', 'koz K'); tek('chapdan koʻrsat', 'koz C'); tek('tepadan koʻrsat', 'koz tepa'); tek('вид сверху', 'koz tepa'); ['butun binoni koʻrsat', 'hammasini koʻrsat', 'покажи всё здание'].forEach(t => tek(t, 'butun'));
/* bino shakli */
['Halqa qil', 'aylana shaklida yasa', 'halqa bino', 'сделай здание кольцом', 'ring building'].forEach(t => tek(t, 'shakl halqa')); ['binoni dumaloq qil', 'Dumaloq bino', 'binoni doira shaklida qil', 'сделай здание круглым', 'round building'].forEach(t => tek(t, 'shakl doira')); ['Yoysimon qil', 'binoni yoysimon qil', 'egri bino', 'ёйсимон бино', 'изогнутое здание', 'make the building curved'].forEach(t => tek(t, 'shakl yoy')); ['Toʻgʻri qil', 'binoni toʻgʻri qil', 'toʻgʻri burchakli qil', 'Toʻgʻri bino', 'тўғри қил', 'сделай здание прямым', 'прямое здание', 'make the building straight'].forEach(t => tek(t, 'shakl togri')); tek('toʻgʻri', null); tek('dumaloq deraza', null);
/* qavat */
['qavat qoʻsh', 'bitta qavat qoʻsh', 'yana bir qavat qoʻshing', '1 ta qavat qoʻsh', 'Добавь этаж', 'добавь ещё один этаж'].forEach(t => tek(t, 'qavat 1')); ['uchta qavat qoʻsh', '3 qavat qoʻsh', 'yana uch qavat qoʻshing', 'добавь три этажа'].forEach(t => tek(t, 'qavat 3')); ['ikkita qavatni olib tashla', '2 ta qavatni kamaytir', 'убери два этажа'].forEach(t => tek(t, 'qavat -2')); ['3-qavatni olib tashla', 'uchinchi qavatni oʻchir', 'убери третий этаж'].forEach(t => tek(t, null));
['9 qavat qil', '9 qavatli qil', 'Binoni toʻqqiz qavatli qil', 'bino 9 qavatli boʻlsin', 'qavatlar soni 9', 'Qavatlar sonini 9 ta qil', 'тўққиз қаватли қил', 'Сделай 9 этажей', 'сделай здание девять этажей', '9 этажей'].forEach(t => tek(t, 'qavatlar 9')); tek('oʻn ikki qavatli qil', 'qavatlar 12'); tek('сделай двенадцать этажей', 'qavatlar 12'); tek('9 этаж', null); tek('9-qavat', null); ['bitta qavat olib tashla', 'qavatni kamaytir', 'убери этаж'].forEach(t => tek(t, 'qavat -1'));
/* javob soʻzlari buyruq emas */
['ha', 'yoʻq', 'qoʻlla', 'mayli'].forEach(t => tek(t, null));
/* odob soʻzlari va murojaat */
tek('Iltimos, rejani och', 'tab reja'); tek('Binokor, uchinchi qavatni belgila iltimos', 'belgila qavat 3'); tek('endi nusxa ol', 'nusxa');
/* binoda yoʻq qavat */
{ const r = oqi('12-qavatni belgila'); ok('yoʻq qavat aytiladi', !!r && r.id === 'yoq' && /7 qavatli/.test(r.matn), r); }
/* tushunmaganini oʻzicha bajarmaydi */
['3-qavat derazalarini balkon qil', 'nusxa olib hovli tomonga qoʻy', 'derazani oʻchir', 'birinchi qavatni 3 metr oldinga chiqar', 'fasadni qizil gʻishtli qil', 'oshxonaga stol qoʻy', 'qavat balandligini 3,3 metr qil', 'hovli fasadini koʻcha fasadiga oʻxshat', 'balkonlarni olib tashla', 'сделай балконы на третьем этаже', 'reja boʻyicha oshxonani kattalashtir', '', '   ', 'rejani och va kesimni ham koʻrsat'].forEach(t => tek(t, null));
/* inglizcha */
for (const [k, L] of [['nusxa', ['Copy', 'Please copy this', 'copy it']], ['qoy', ['paste', 'Paste it here']], ['yon', ['duplicate', 'Duplicate this']], ['orqaga', ['undo', 'go back']], ['oldinga2', ['redo']], ['tashla', ['deselect', 'clear the selection']], ['ochir', ['delete', 'Remove this']],
  ['mr', ['open the master plan', 'master plan', 'Back to master plan']], ['belgila bino', ['Select the whole building', 'select all', 'select everything']], ['belgila qavat 3', ['select floor 3', 'Select the third floor', 'select the 3rd floor']], ['belgila qavat', ['select this floor']], ['belgila fasad', ['select the facade']], ['belgila fasad H', ['select the courtyard facade']], ['belgila fasad K', ['select the street facade']], ['belgila oxshash', ['select similar']],
  ['tab reja', ['open the plan', 'Show me the floor plan', 'plan']], ['tab reja 5', ['show the plan of floor 5', 'open the fifth floor plan', 'floor 5 plan']], ['tab kesim', ['open the section', 'show section']], ['tab varaq', ['open the sheets', 'show drawings']], ['tab 3d', ['3D view', 'show the building', 'show 3D']], ['tab fasad', ['show the facade', 'open elevation']],
  ['koz H', ['view from the courtyard', 'show it from the courtyard']], ['koz K', ['view from the street']], ['koz C', ['left view', 'view from the left']], ['koz tepa', ['top view', 'view from above']], ['butun', ['show everything', 'fit']],
  ['qavat 1', ['add a floor', 'add one more floor', 'add another floor']], ['qavat 2', ['add two floors']], ['qavat -1', ['remove a floor']], ['qavat -2', ['remove 2 floors']], ['qavatlar 9', ['make it 9 floors', 'Nine storeys', 'set 9 floors']]]) L.forEach(t => tek(t, k));
['remove the third floor', 'make the windows bigger', 'add balconies on floor 3', 'left', 'floor 5'].forEach(t => tek(t, null));
/* oxirida «yubor» deyilsa */
for (const [t, m] of [['Derazalarni balkon qil, yubor', 'Derazalarni balkon qil'], ['Derazalarni balkon qil. Yuboring.', 'Derazalarni balkon qil'], ['Сделай балконы, отправь', 'Сделай балконы'], ['Derazalarni balkon qil', null], ['yubor', ''], ['Add two floors, send', 'Add two floors']]) { const r = J(`BYR.yubor(${js(t)})`); ok(`yubor: ${js(t)}`, r === m, r); }
/* boʻsh qator bosilganda chiqadigan misollar: har biri yo buyruq, yo katalogdagi joy */
const M = J('BYR.MISOL'); ok('misollar bor', M && M.length >= 3, M); for (const t of M || []) { const r = J(`(() => { const b = GB.top(${js(t)}, { S: BP.sample(), f: 'K', q: 2 }), k = KTB.qidir(${js(t)}, 1)[0]; return b ? b.id : k && (k.b || k.j) ? 'katalog' : null; })()`); ok(`misol: ${t}`, r && r !== 'yoq' && r !== 'chala', r); }
};
