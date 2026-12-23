/* Archemistry Lab — qisqa interfeys (22.12.2026). Tushuntirish matnlari yashirin, qiymat va ogohlantirishlar joyida.
   Matn oʻchirilmaydi: yuqori paneldagi «Izohlar» tugmasi hammasini qaytaradi, bitta qatornikini esa shu qator ustida
   sichqonchani ushlab turish koʻrsatadi. Tanlov brauzerda eslab qolinadi. */
(function () {
  'use strict';
  if (window.SODDA) return;
  var D = document, R = D.documentElement, KEY = 'lab-izoh';
  function til() { return R.lang || 'uz'; }   /* har sahifaning tarjima qatlami shu atributni yozadi */

  /* Qoidalar oʻzbekcha matnga yozilgan. Boshqa tilda ekrandagi yozuv avval oʻzbekcha asliga qaytariladi, shunda izoh, holat va
     qiymat hamma tilda bir xil ajraladi. Manba: window.LAB_ASL (mr/src/i18n/index.ts, js/i18n.js); Binokor va Yershunos — lugʻatining oʻzi. */
  var SON = /\d+(?:[.,]\d+)?/g, TES = null;
  function lugat() { return window.BINOKOR_I18N || window.YERSHUNOS_I18N; }
  function teskari() { if (TES) return TES; var d = lugat() || {}; TES = {}; Object.keys(d).forEach(function (k) { d[k].forEach(function (v) { TES[v.replace(SON, '#')] = k; }); }); return TES; }
  function bitta(s) {
    var v = window.LAB_ASL && window.LAB_ASL(s); if (v != null) return v; v = teskari()[s.replace(SON, '#')]; if (!v) return null;
    var n = s.match(SON) || [], i = 0; return v.replace(/#/g, function () { return n[i++] || ''; });
  }
  function asl(s) { var k = s.replace(/\s+/g, ' ').trim(); return !k || til() === 'uz' ? k : qidir(k); }
  function qidir(b) {   /* avval butun yozuv, topilmasa — tobora mayda boʻlaklari */
    var v = b && bolakAsl(b), i, a; if (!b || v !== b) return v ? juft(b, v) : b;
    for (i = 0; i < AJRAT.length; i++) { a = b.split(AJRAT[i]); if (a.length > 1) return a.map(function (x, n) { return n % 2 ? x : qidir(x); }).join(''); }
    return b;
  }
  /* butun yozuv topilsa ham ichida avvalroq tarjima qilingan boʻlak qolgan boʻlishi mumkin: ikkalasida bir xil qolgani alohida qidiriladi */
  function juft(b, v) {
    var i, x, y; if (b === v) return qidir(b);
    for (i = 0; i < AJRAT.length; i++) { x = b.split(AJRAT[i]); y = v.split(AJRAT[i]); if (x.length > 1 && x.length === y.length) return x.map(function (p, n) { return n % 2 ? p : juft(p, y[n]); }).join(''); }
    return v;
  }
  var AJRAT = [/( · )/, /([.!?] )(?=\S)/, /(; )/, /( — )/, /(: )/, /(, )/, /( \()/];
  function bolakAsl(b) { var v = b && bitta(b), m; if (!b || v != null) return v || b; m = /^(\P{L}*\d\P{L}*)(\p{L}.*)$/u.exec(b); v = m && bitta(m[2]); return v == null ? b : m[1] + v; }   /* «≥ 112 places» → «≥ 112 oʻrin» */

  /* doim tushuntirish boʻlgan joylar */
  var DOIM = '.ks-dd-wrap+.t-foot,.sp-lead,.how,.pw-in>.lead,.pw-in>.note,.home>.t-small,.joy-fhint,.dkw-lead,.bkp-lead,.chk .src,.t-small.clamp,#info>label,[data-sd=dk] #card>.lead[style*="13px"],[data-sd=ys] #sub,.joy-place,.ch-lv>span,.ch-lvn,.menu-col .mi>span,.um-col .mi>span,.ap-sub,.kd-lead,.set-lead,.set-k>span,.esk-cap>span,.esk-note,.note.warn>b+div,#regLegend,.dkj .ah>p,.bg-3d-facts>em';
  /* tekshirib olinadigan joylar: gap boʻlsa — izoh, qiymat yoki holat boʻlsa — qoladi */
  var BALKI = '.t-small,.t-foot,.sub,.note,.bg-note,.kt-note,.norm,.opts,.src,.glabel>span,.gl-note,.mut,.mute,.hintbar,.hint,.sp-body>p,.body>p,[data-sd=ys] .k,.rs-card .tx>span';
  var QOLSIN = '.warn,.bad,.err,.chip,.empty,.toast,.ctxbadge,[role=alert],[role=status],.num,.v,.price,.grow,.row,[data-izohsiz],[style*=danger],[style*="--warn"]';
  var NORMA = /(ShNQ|QMQ|SanQvaN|SanPiN|KMK|Dizayn-kod|DK|GOST|ISO|EN) ?[\d(]|\d+[¹²³]?[-–]?(band|jadval|ilova)/i;
  var QIYMAT = /^[≥≤≈~+−–-]?\s?\d[\d\s  .,/–-]*\s?(%|m|m²|m³|ga|ta|km|soʻm|mln|mlrd|kishi|dona|tup|soat|yil)?(\s·.*)?$/;
  var BIRLIK = /\d\s?(%|m²|m³|m|ga|ta|km|soʻm|ming|mln|mlrd|kishi|dona|tup|soat|yil|oʻrin|seksiya|qavat|ball|joy)(?![a-zʻʼ‘’])/i;
  /* holat, yetishmovchilik va «avval shuni qiling» degan yozuvlar hech qachon yashirinmaydi */
  var HOLAT = /(yuklanma|topilmadi|topilmagan|tanlanmagan|chizilmagan|hisoblanmagan|hisoblab boʻlmadi|toʻliq emas|yetmaydi|yetishmaydi|qolmaydi|tushmadi|moslanmagan|maʼlumoti? yoʻq(?! omil)|xato|serverlari band|qayta urin|shu yerda (chiqadi|koʻrinadi|ochiladi)|…$)|^(avval|hali) /i;
  /* natija, holat va huquqiy ogohlantirish — ichida meʼyor raqami boʻlsa ham yashirilmaydi: «Loyiha oʻzgardi — natija eskirgan.», «Koʻchalar yoʻq. …», «Jami: qazish … m³», «… rasmiy koʻchirma emas» */
  var NATIJA = new RegExp([
    'eskirgan|olinmadi|hali (hisoblan|ulan)magan|ajratilmagan|qoʻyilmagan|tasi belgilanmagan|joysiz|(yuklan|hisoblan|tayyorlan)moqda|loyiha oʻzgar(di|gan) —|Koʻp qatlam yoqilgan|shu oʻlchamdan kichik',
    '(tashqarida|eng maqbul burchak|talabga mos\\.?|:)$', '^(?=.{0,110}$)(?!.* talab yoʻq)[^.:;—]{0,60} yoʻq(\\.|:| —|$)', 'rasmiy koʻchirma emas|baholovchi xulosasi emas|ODbL', '\\+\\d+ tanga', '^(?=.{0,90}$).*≈ ?[≤>]? ?\\d',
    '^(Jami: |Relyef s.yomkadan: |Shundan .*\\d|Tomda \\d|Nusxa: |Namuna binoni bosing|Bulutda: \\d|Uchastka: \\d|A dan B gacha|Grunt yupqa|Gʻarbga \\(|Koʻcha(ning \\d| otmetkasi| chetida )|Sirt nishabi ayrim|Bu loyiha DBN|\\+\\d+ qoʻshiladi|\\d+ ta boʻsh loyiha|\\d+ material →|\\d[\\d\\s]* kishi \\()'
  ].join('|'), 'i');
  /* qisqa, lekin faqat tushuntirish */
  var SHOVQIN = { 'vertikallar tik': 1, 'oq relyef, OSM qatlamlari': 1, 'butun xarita': 1 };
  function matn(e, b) { var t = e.textContent || ''; if (b) [].forEach.call(e.querySelectorAll('.sd-b'), function (x) { t = t.replace(x.textContent, ' '); }); return t.replace(/\s+/g, ' ').trim(); }
  function oz(e) {   /* qoida tekshiradigan matn: ajratib yashirilgan boʻlaksiz, oʻzbekcha */
    if (til() === 'uz') return matn(e, true); if (e.sdOz && e.childNodes.length === 2 && e.querySelector('.sd-b')) return e.sdOz;
    var w = D.createTreeWalker(e, 4), n, t = []; while ((n = w.nextNode())) if (n.nodeValue.trim() && !(n.parentElement.closest('.sd-b') && n.parentElement !== e)) t.push((/^\s/.test(n.nodeValue) ? ' ' : '') + asl(n.nodeValue) + (/\s$/.test(n.nodeValue) ? ' ' : ''));
    return t.join('').replace(/\s+/g, ' ').trim();
  }
  /* desktop boshlash ekrani — egasi tanlagan alohida maket (mr/src/ui/launcher.ts): yozuvlari qisqarmaydi va yashirilmaydi */
  var MAKET = '#launcher';
  /* Yershunos panellarida .k — ostidagi son, roʻyxat yoki rang shkalasining nomi: u yashirilsa, «1 088 km²» nimaligi bilinmaydi. Nuqta bilan tugagan gap — izoh */
  function sonNomi(e, t) { var n = e.matches('[data-sd=ys] .k') && !/\.$/.test(t) && e.nextElementSibling; return !!n && !n.matches('.k,.lbl-r,.row,.seg,button,form,input,select'); }
  /* boshqaruvning nomi: yonida tugmacha (switch), tanlov yoki maydon turadi — uzun boʻlsa ham izoh emas. «… — …» va nuqta bilan tugagan gap — izoh */
  function yorliqmi(e, t) {
    var n = e.nextElementSibling; if (!n) return false; if (n.matches('[role=switch],.switch') || e.matches('label.field>:first-child')) return true;
    return n.matches('.seg,.unit,input,select') && !/\.$| — /.test(t);
  }
  function izohmi(e) {
    if (e.closest(MAKET)) return false;
    if (e.querySelector('button,input,select,textarea')) return false;   /* ichida boshqaruv bor — funksiya yashirilmaydi */
    if (e.matches(DOIM)) return !e.matches('.warn,.bad,.err') && !(e.matches('.esk-note') && /^Eskizlar \d/.test(oz(e)));   /* eskiz soni toʻlganda sababi koʻrinadi */
    if (e.matches(QOLSIN) || e.closest('.toast,.empty,.rnote,[role=alert],table,.kpi,.kpibar,.sheet,.tip-card,.menu,.legend,.glegend')) return false;
    if (e.querySelector('a[href],canvas,img,.chip,svg:not(.ic)')) return false;
    if ([].some.call(e.querySelectorAll('b,strong,.num'), function (b) { return /\d/.test(b.textContent); })) return false; /* ajratilgan son — qiymat */
    var t = oz(e), n = t ? t.split(' ').length : 0; if (e.id === 'hint') return /^Element yoki/.test(t);
    if (sonNomi(e, t) || yorliqmi(e, t) || NATIJA.test(t)) return false;
    if (/^Hech narsa tanlanmagan — butun/.test(t)) return true;
    if (HOLAT.test(t) && !NORMA.test(t)) return false;
    if (/^\d+[–-]\d+$/.test(t) && e.matches('.k .sub')) return true;   /* son oraligʻi: tugmaning oʻzi chegaralaydi */
    if (SHOVQIN[t]) return true;
    if (n < 4) return n > 1 && NORMA.test(t);
    if (NORMA.test(t)) return !e.matches('.glabel>span:first-child');
    if (QIYMAT.test(t) || e.matches('.glabel>span')) return false;
    if (BIRLIK.test(t) && (n < 7 || (n < 11 && /^\d/.test(t)))) return false;   /* qisqa natija: «Barcha 12 seksiya radius ichida» */
    return n > 4 || t.length > 34;
  }

  /* uzun yorliqlarning qisqasi: kalit — oʻzbekcha toʻliq nomi, qiymat — [uz, en, ru, es, pt, fr, az, uk, tr, kk]; ikki yoki uch tillilari — Binokor (qolgan tillarda u inglizcha).
     0 — shu tilda toʻliq nomning oʻzi qisqa. Toʻliq nomi tugma ustida chiqadi. */
  var TILLAR = ['uz', 'en', 'ru', 'es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'];
  function T(q) { var i = TILLAR.indexOf(til()); return q[i] != null && !(i > 2 && lugat()) ? q[i] : q[1]; }
  var CHIZISH = ['Qoʻlda chizish', 'Draw manually', 'Нарисовать', 'Dibujar a mano', 'Desenhar à mão', 'Dessiner à la main', 'Əl ilə çək', 'Намалювати', 'Elle çiz', 'Қолмен сызу'], REJA = ['Reja rasmi', 'Plan image', 'Рисунок плана'];
  var QISQA = {
    'Namuna loyihani ochish': ['Namuna', 'Sample', 'Пример', 'Muestra', 'Exemplo', 'Exemple', 'Nümunə', 'Зразок', 'Örnek', 'Үлгі'],
    'Fayldan ochish': ['Fayl', 'File', 'Файл', 'Archivo', 'Arquivo', 'Fichier', 'Fayl', 'Файл', 'Dosya', 'Файл'],
    'Kesim chizigʻini qoʻyish': ['Kesim qoʻyish', 'Place section', 'Поставить разрез', 'Colocar sección', 'Colocar corte', 'Placer une coupe', 'Kəsik qoy', 'Поставити розріз', 'Kesit koy', 'Қима қою'],
    'Aylanma qoʻyish (sahnada bosing)': ['Aylanma', 'Roundabout', 'Кольцо', 'Glorieta', 'Rotatória', 'Giratoire', 'Dairəvi', 'Кільце', 'Göbek', 'Айналма'],
    'Shamol oqimi (piyoda sathi)': ['Aniq hisob', 'Precise calculation', 'Точный расчёт', 'Cálculo preciso', 'Cálculo preciso', 'Calcul précis', 'Dəqiq hesablama', 'Точний розрахунок', 'Kesin hesap', 'Дәл есеп'],
    'Insolyatsiya xaritasi (uchastka)': ['Insolyatsiya', 'Insolation', 'Инсоляция', 'Asoleamiento', 'Insolação', 'Ensoleillement', 'İnsolyasiya', 'Інсоляція', 'Güneşlenme', 'Инсоляция'],
    'Uchlarini yoʻllarga ulash': ['Uchlarni ulash', 'Connect ends', 'Соединить концы', 'Conectar extremos', 'Conectar pontas', 'Raccorder les bouts', 'Ucları birləşdir', 'Зʼєднати кінці', 'Uçları bağla', 'Ұштарды қосу'],
    'Daraxtlar reyestridan yuklash': ['Yuklash', 'Load', 'Загрузить', 'Cargar', 'Carregar', 'Charger', 'Yüklə', 'Завантажити', 'Yükle', 'Жүктеу'],
    'Daraxtlar reyestrini yangilash': ['Yangilash', 'Refresh', 'Обновить', 'Actualizar', 'Atualizar', 'Actualiser', 'Yenilə', 'Оновити', 'Yenile', 'Жаңарту'],
    'Toifani qoʻlda oʻzgartirish': ['Qoʻlda tanlash', 'Set manually', 'Выбрать вручную', 'Elegir a mano', 'Escolher à mão', 'Choisir à la main', 'Əl ilə seç', 'Вибрати вручну', 'Elle seç', 'Қолмен таңдау'],
    'OSM dan yangilash': ['Yangilash', 'Refresh', 'Обновить', 'Actualizar', 'Atualizar', 'Actualiser', 'Yenilə', 'Оновити', 'Yenile', 'Жаңарту'],
    'OSM dan aniqlanmoqda…': ['Aniqlanmoqda…', 'Detecting…', 'Определение…', 'Detectando…', 'Detectando…', 'Détection…', 'Müəyyən edilir…', 'Визначення…', 'Algılanıyor…', 'Анықталуда…'],
    'Kompaniya sozlamasi sifatida saqlash': ['Andozaga saqlash', 'Save as template', 'Сохранить шаблон', 'Guardar plantilla', 'Salvar modelo', 'Enregistrer le modèle', 'Şablona saxla', 'Зберегти шаблон', 'Şablona kaydet', 'Үлгіге сақтау'],
    'Qavat rejalarida ochish': ['Qavat rejasi', 'Floor plan', 'План этажа', 'Planta', 'Planta', 'Plan d’étage', 'Mərtəbə planı', 'План поверху', 'Kat planı', 'Қабат жоспары'],
    'Batafsil: kishi boshiga, maydonchalar, daraxtlar': ['Batafsil', 'More', 'Подробнее', 'Más', 'Mais', 'Plus', 'Ətraflı', 'Докладніше', 'Ayrıntılar', 'Толығырақ'],
    'Toifa va radius jadvallari': ['Radiuslar', 'Radii', 'Радиусы', 'Radios', 'Raios', 'Rayons', 'Radiuslar', 'Радіуси', 'Yarıçaplar', 'Радиустар'],
    'Narx, yer toʻlovi va foizlar': ['Narx va foizlar', 'Prices and rates', 'Цены и ставки', 'Precios y tasas', 'Preços e taxas', 'Prix et taux', 'Qiymət və faizlər', 'Ціни та ставки', 'Fiyat ve oranlar', 'Баға мен пайыздар'],
    'Muddatlar va moliyalash': ['Muddat va qarz', 'Timing and loan', 'Сроки и кредит', 'Plazos y crédito', 'Prazos e crédito', 'Délais et crédit', 'Müddət və kredit', 'Строки й кредит', 'Süre ve kredi', 'Мерзім мен несие'],
    'Bandlar: yashirish va qoʻshish': ['Bandlar', 'Items', 'Пункты', 'Elementos', 'Itens', 'Éléments', 'Bəndlər', 'Пункти', 'Maddeler', 'Тармақтар'],
    'Atrof sozlamalari: markaz, radius, qatlamlar': ['Atrof sozlamalari', 'Surroundings settings', 'Настройки окружения', 'Ajustes del entorno', 'Ajustes do entorno', 'Réglages des environs', 'Ətraf mühit ayarları', 'Налаштування оточення', 'Çevre ayarları', 'Айнала параметрлері'],
    'Boshqa usullar: fayldan yuklash, tahrirlash': ['Boshqa usullar', 'Other methods', 'Другие способы', 'Otros métodos', 'Outros métodos', 'Autres méthodes', 'Digər üsullar', 'Інші способи', 'Diğer yöntemler', 'Басқа тәсілдер'],
    'Koʻchirish xarajati (dastlabki baho)': ['Koʻchirish xarajati', 'Resettlement cost', 'Затраты на переселение', 'Coste de reasentamiento', 'Custo de reassentamento', 'Coût du relogement', 'Köçürmə xərci', 'Витрати на переселення', 'Yeniden yerleşim maliyeti', 'Көшіру шығыны'],
    'Kiosk joylarini taklif qilish': ['Kiosk joyi', 'Kiosk spots', 'Места для киосков', 'Quioscos', 'Quiosques', 'Kiosques', 'Kiosk yerləri', 'Місця для кіосків', 'Büfe yerleri', 'Дүңгіршек орны'],
    'Muhit': [0, 0, 0, 0, 0, 'Milieu', 0, 'Довкілля', 0, 0],
    'Topo chiziqlar': ['Topo', 'Contours', 0, 0, 0, 0, 0, 0, 0, 0],
    'Chegarani qoʻlda chizish': CHIZISH, 'Qoʻlda bino chizish': CHIZISH,
    'Navigator (loyiha xaritasi)': ['Loyiha xaritasi', 'Project map', 'Карта проекта'], 'Tayanch chizma (reja rasmi)': REJA, 'Podloshka (reja rasmi)': REJA,
    'Joriy qavatni hammasiga nusxalash': ['Hammasiga nusxalash', 'Copy to all', 'На все этажи'], 'Tanlanganlarni faol qatlamga oʻtkazish': ['Faol qatlamga oʻtkazish', 'To active layer', 'На активный слой'],
    'Namuna: seksiya': ['Seksiya', 'Section', 'Секция'], 'Namuna: ikki minora': ['Ikki minora', 'Two towers', 'Две башни'], 'Namuna: qobiq': ['Qobiq', 'Shell', 'Оболочка'], 'Namuna: uy': ['Uy', 'Housing block', 'Жилой блок'], 'Namuna: stadion': ['Stadion', 'Stadium', 'Стадион'],
    'Namuna: oval zal': ['Oval zal', 'Oval hall', 'Овальный зал'], 'Namuna: koʻrgazma': ['Koʻrgazma', 'Exhibition', 'Выставка'], 'Namuna: pogʻonali uy': ['Pogʻonali uy', 'Stepped block', 'Ступенчатый дом'], 'Namuna: seksiya (kv.)': ['Seksiya, kvartira', 'Section, apartments', 'Секция, квартиры']
  };
  function qisqa(t) { return t && QISQA[(til() === 'uz' ? t : bitta(t) || t).replace(/([oOgG])[‘']/g, '$1ʻ')]; }
  /* «Izohlar» yoqilganda yorliqlar ham toʻliq nomi bilan koʻrinadi */
  var YORLIQ = [];
  function yorliq(e) {
    if (R.classList.contains('izohli')) return; if (YORLIQ.length > 500) YORLIQ = YORLIQ.filter(function (y) { return y[0].isConnected; });
    var w = D.createTreeWalker(e, 4), n; while ((n = w.nextNode())) { var t = n.nodeValue.trim(), q = qisqa(t), b; if (!q || !(q = T(q)) || q === t) continue; b = n.parentElement.closest('button,summary,a'); if (!b || b.closest(MAKET)) continue; if (!b.title && !b.hasAttribute('data-tip-t')) b.title = t; n.nodeValue = n.nodeValue.replace(t, q); YORLIQ.push([n, t, q, b]); }
  }
  function nomlar(toliq) {
    if (!toliq) { yorliq(D.body); return; }
    YORLIQ.splice(0).forEach(function (y) { if (!y[0].isConnected) return; y[0].nodeValue = y[0].nodeValue.replace(y[2], y[1]); if (y[3].title === y[1]) y[3].removeAttribute('title'); });
  }

  /* bitta qatorda izoh va qiymat aralash boʻlsa, faqat izoh boʻlagi yashirinadi */
  var BOLAK = [['.rs-card .tx>span', /^(.*· )(\d[^·]*|bepul|free|бесплатно|gratis|grátis|gratuit|pulsuz|безкоштовно|ücretsiz|тегін)$/, 1], ['#ks aside:last-of-type>div:first-child>.lbl:first-child', /^(.+?)( · .+)$/, 2], ['#ks .lbl', /^(.+?)( · [\d.][\d.–-]*)$/, 2], ['#ks .lim>span', /^(.+?)( \([\d.]+\))$/, 2], ['#hint', /^([^.·]{8,})([.·] .*)$/, 2], ['.bg-note', /^([^—]+?)( — .*)$/, 2, /^Xaritada /], ['[data-sd=dk] #card>.lead', /^([^.]{12,}\.)( .+)$/, 2], ['.kt-hint', /^(\s*[^.]+\.)( .+)$/, 2], ['.pw-card .meta,.bkp-t,.dkw-t,.home .card>.t-small', /^([^\d·]+: )(\d.*)$/, 1]];
  function bolak(e, re, k, uz) {
    if (e.querySelector('.sd-b') || e.closest(MAKET) || (uz && !uz.test(asl(e.textContent)))) return; var n = [].filter.call(e.childNodes, function (c) { return c.nodeType === 3 && c.nodeValue.trim(); })[0], m = n && n.nodeValue.replace(/\s+/g, ' ').match(re), u; if (!m) return;
    u = til() !== 'uz' && asl(n.nodeValue).match(re); e.sdOz = u ? u[3 - k].trim() : '';   /* ochiq qolgan boʻlakning oʻzbekchasi */
    var s = D.createElement('span'); s.className = 'sd-iz sd-b'; s.textContent = m[k]; n.nodeValue = m[3 - k]; e.insertBefore(s, k === 1 ? n : n.nextSibling);
  }
  function bolakla(r) { BOLAK.forEach(function (b) { if (r.matches(b[0])) bolak(r, b[1], b[2], b[3]); [].forEach.call(r.querySelectorAll(b[0]), function (e) { bolak(e, b[1], b[2], b[3]); }); }); }

  /* yangi chizilgan boʻlaklarni belgilash; Koʻchasoz DOM ni joyida yangilab klassni qaytaradi, shuning uchun klass ham kuzatiladi */
  function belgila(e) { if (!e.classList) return; var v = izohmi(e); if (v === e.classList.contains('sd-iz') || (!v && QUTI.has(e) && faqatIzoh(e))) return; e.classList.toggle('sd-iz', v); if (v) quti(e.parentElement); else ochil(e.parentElement); }
  /* ichida faqat izoh qolgan quti ham yashirinadi; ichi yangilanib, izohdan boshqa narsa kelsa, quti yana ochiladi (Yershunosda tuman kartasi) */
  var QUTI = new WeakSet();
  function faqatIzoh(p) { return [].every.call(p.childNodes, function (c) { return c.nodeType === 8 || (c.nodeType === 3 && !c.nodeValue.trim()) || (c.classList && c.classList.contains('sd-iz')); }); }
  function quti(p) { for (var i = 0; i < 3 && p && /^(DIV|SECTION|P|SPAN)$/.test(p.tagName) && !p.matches('.body,.sp-body,.panel,header,footer,.k'); i++, p = p.parentElement) { var q = faqatIzoh(p); if (p.matches('.acc-b')) { p.classList.toggle('sd-bor', q); return; } if (!q) return; if (!p.classList.contains('sd-iz')) { p.classList.add('sd-iz'); QUTI.add(p); } } }   /* ochiladigan boʻlim boʻsh qolmaydi: ichida faqat izoh boʻlsa, izoh koʻrinadi */
  function ochil(p) { for (var i = 0; i < 4 && p; i++, p = p.parentElement) if (QUTI.has(p) && !faqatIzoh(p)) { QUTI.delete(p); p.classList.remove('sd-iz'); } }
  var HAM = DOIM + ',' + BALKI;
  function boqish(r) { if (r.nodeType !== 1 || r.ownerSVGElement || /^(SVG|CANVAS|SCRIPT|STYLE)$/i.test(r.tagName)) return; if (r.matches(HAM)) belgila(r); bolakla(r); [].forEach.call(r.querySelectorAll(HAM), belgila); yorliq(r); }

  /* faqat matni almashgan element */
  function yozuv(n) { var e = n.parentElement; if (!e || e.ownerSVGElement || !n.nodeValue.trim()) return; if (qisqa(n.nodeValue.trim())) yorliq(e); BOLAK.forEach(function (b) { if (e.matches(b[0])) bolak(e, b[1], b[2], b[3]); }); e = e.closest(HAM); if (e) belgila(e); }

  /* «Izohlar» tugmasi: har xizmatda bir joyda — sozlamalar yonida */
  var BELGI = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14"/><path d="M5 12h14"/><path d="M5 17h8"/></svg>';
  var NOM = ['Izohlar', 'Notes', 'Пояснения', 'Notas', 'Notas', 'Notes', 'Qeydlər', 'Пояснення', 'Notlar', 'Түсініктер'];
  function qoy(q) {
    var b = D.createElement('button'), t = T(NOM); b.type = 'button'; b.className = 'sd-q'; b.innerHTML = BELGI; b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', String(R.classList.contains('izohli')));
    b.onclick = function () { ochiq(!R.classList.contains('izohli')); }; q.parentElement.insertBefore(b, q);
  }
  function tugma() {
    [].forEach.call(D.querySelectorAll('.gx .sh-top .spacer+*,.bg-akso .bg-sh-top .sp+.btn'), function (q) { if (!q.parentElement.querySelector('.sd-q')) qoy(q); });   /* toʻliq oynalar: Chizmadon, varaqlar, Bogʻshunosning kesim va 3D oynasi */
    if (D.querySelector('.sd-q:not(:is(.gx,.bg-akso) .sd-q)')) return; var q = D.querySelector('#prefPop,.um-btn,#ystil,#kpsLang,.lab-lang,.kt-acts [data-a=lang]'); if (!q || q.closest(MAKET)) return; if (q.classList.contains('um-btn') && q.parentElement.children.length === 1) q = q.parentElement;
    qoy(q);
  }
  function ochiq(v) { R.classList.toggle('izohli', v); try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* xotira yopiq */ } [].forEach.call(D.querySelectorAll('.sd-q'), function (b) { b.setAttribute('aria-pressed', String(v)); }); nomlar(v); yop(); }

  /* xizmatning ochilish sahifasi: bosh sahifadagi kartaning jonli chizmasi shu yerda davom etadi (js/xizmat.js) */
  var ASOS = ((D.currentScript || {}).src || '').replace(/[^/]*$/, ''), JONLI = { joy: ['joy', '#c0643a'], bg: ['bog', '#4f8a3a'], ren: ['ren', '#c08a1e'], ks: ['ks', '#4c5bd4'], bin: ['bin', '#c2416b'], dk: ['dk', '#0f8a7e'], mr: ['chz', '#8b4a9c'] };
  function eshik() {
    var w = D.querySelector('.pw,.bkp,#dkWin,.home.home2'), m = w && w.matches('.home.home2') ? ['mr', 'var(--ink)'] : JONLI[R.getAttribute('data-sd')]; if (!w || !m || !ASOS || w.querySelector('.sd-jonli')) return;
    var j = D.createElement('div'), s; j.className = 'sd-jonli st'; j.setAttribute('aria-hidden', 'true'); j.innerHTML = '<div class="xk" data-tinch data-m="' + m[0] + '" style="--c:' + m[1] + '"><span class="xf"><canvas></canvas></span></div>'; w.insertBefore(j, w.firstChild);
    if (window.XIZMAT) window.XIZMAT(j.firstChild); else if (!D.getElementById('sdXizmat')) { s = D.createElement('script'); s.id = 'sdXizmat'; s.src = ASOS + '../js/xizmat.js?v=3'; D.head.appendChild(s); }
  }

  /* bitta qatorning izohi: sichqoncha 0,55 s tursa */
  var pf = null, kt = 0, kim = null;
  function yop() { clearTimeout(kt); kim = null; if (pf) { pf.remove(); pf = null; } }
  function izohi(t) {
    var oz = t.closest('button[title],a[title]'); if (oz && !oz.querySelector('.sd-iz')) return null;   /* oʻz nomi bor belgi — qator izohi uni toʻsmaydi */
    var q = t.closest('.li,.row,.field,.chk,.tile,label,button,summary,.glabel,.group,.col'); while (q) { var i = q.matches('.group,.col') ? [].filter.call(q.children, function (e) { return e.classList.contains('sd-iz'); }) : [].slice.call(q.querySelectorAll('.sd-iz')); if (!i.length && q.nextElementSibling && q.nextElementSibling.classList.contains('sd-iz')) i = [q.nextElementSibling]; if (i.length) return { q: q, t: i.map(matn).filter(function (v, k, a) { return v && a.indexOf(v) === k; }).join('\n') }; q = q.matches('.group,.col') ? null : q.parentElement && q.parentElement.closest('.li,.row,.field,.group'); }
    return null;
  }
  D.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch' || R.classList.contains('izohli') || !e.target.closest) return; var x = izohi(e.target); if (!x) { yop(); return; } if (kim === x.q) return; yop(); kim = x.q;
    kt = setTimeout(function () {
      if (!x.q.isConnected || D.querySelector('.tip-card')) return; var b = (x.q.closest('.li') || x.q).getBoundingClientRect(); pf = D.createElement('div'); pf.className = 'sd-pf'; pf.setAttribute('role', 'tooltip'); pf.textContent = x.t.length > 320 ? x.t.slice(0, 318) + '…' : x.t; D.body.appendChild(pf);
      var o = pf.offsetHeight, w = pf.offsetWidth, r = b.right + 12 + w < innerWidth ? b.right + 12 : Math.max(8, b.left - w - 12), y = Math.min(innerHeight - o - 8, Math.max(8, b.top + b.height / 2 - o / 2)); pf.style.left = r + 'px'; pf.style.top = y + 'px';
    }, 550);
  }, { passive: true });
  D.addEventListener('pointerdown', yop, { passive: true, capture: true }); addEventListener('scroll', yop, { passive: true, capture: true }); R.addEventListener('pointerleave', yop);

  try { if (localStorage.getItem(KEY) === '1') R.classList.add('izohli'); } catch (e) { /* xotira yopiq */ }
  R.classList.add('sodda');
  D.addEventListener('keydown', function (e) { if (e.key === 'Tab') R.classList.add('sd-kb'); }, true);
  /* uzun qadamlar (Iqtisodiyot, Meʼyoriy tekshiruv): har boʻlimdan sarlavha va bitta asosiy raqam koʻrinadi, qolgani bosilganda ochiladi.
     Hech narsa olib tashlanmaydi; ochilgani shu brauzerda eslab qolinadi. */
  var YIGMA = { costRes: '#costMid .num,#tiaX .num', feasRes: '#feasM .num', flowRes: '#flowPeak .num', sensRes: '', swotRes: '' }, YK = 'lab-yigma', och = {};
  try { och = JSON.parse(localStorage.getItem(YK) || '{}') || {}; } catch (e) { och = {}; }
  var SOZ = ['Hisob sozlamalari', 'Calculation settings', 'Настройки расчёта', 'Ajustes del cálculo', 'Ajustes do cálculo', 'Réglages du calcul', 'Hesablama ayarları', 'Налаштування розрахунку', 'Hesap ayarları', 'Есептеу параметрлері'];
  function yb(id, nom, qiymat, ogoh) {
    var b = D.createElement('button'), v = !!och[id]; b.type = 'button'; b.className = 'sd-yb'; b.setAttribute('aria-expanded', String(v));
    var n = D.createElement('b'); n.textContent = nom; b.appendChild(n); if (ogoh) { var o = D.createElement('i'); o.title = ogoh; b.appendChild(o); }
    var q = D.createElement('span'); q.textContent = qiymat || ''; b.appendChild(q); b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>');
    b.onclick = function () { var y = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(y)); if (y) och[id] = 1; else delete och[id]; try { localStorage.setItem(YK, JSON.stringify(och)); } catch (e) { /* xotira yopiq */ } };
    return b;
  }
  /* kichik ekranda Bogʻshunos belgilari bitta qatorga yigʻiladi (sodda.css): barmoq va klaviatura bilan ham ochilsin */
  function belgi() { var e = D.getElementById('bgLegend'); if (e && !e.hasAttribute('tabindex')) { e.tabIndex = 0; e.setAttribute('aria-label', T(['Belgilar', 'Legend', 'Обозначения', 'Leyenda', 'Legenda', 'Légende', 'Şərti işarələr', 'Умовні позначення', 'Lejant', 'Шартты белгілер'])); } }
  function yigma() {
    if (R.getAttribute('data-sd') !== 'mr') return;
    Object.keys(YIGMA).forEach(function (id) {
      var e = D.getElementById(id), h = e && e.firstElementChild; if (!h || h.classList.contains('sd-yb')) return;
      var n = h.tagName === 'B' ? h : h.querySelector('b'), q = YIGMA[id] && e.querySelector(YIGMA[id]); if (!n) return; if (h === n) h.classList.add('sd-yn');
      e.insertBefore(yb(id, n.textContent, q && q.textContent.split(' · ')[0], [].map.call(h.querySelectorAll('.chip.warn'), matn).join(' · ')), h);
    });
    var c = D.getElementById('costCls'); if (c && !(c.previousElementSibling && c.previousElementSibling.classList.contains('sd-yb'))) { var s = yb('costSet', T(SOZ)); s.classList.add('sd-ys'); c.parentElement.insertBefore(s, c); }
    [].forEach.call(D.querySelectorAll('.group.reg'), function (r) {   /* mos va baholanmagan qatorlar bittadan sarlavha ostida; holat nomi qatorning oʻzidan (tilga bogʻliq emas) */
      if (r.querySelector('.sd-yb')) return; var hammasi = r.querySelectorAll('.rrow');
      [['pass', 'sd-mos'], ['na', 'sd-na']].forEach(function (g) {
        var m = [].filter.call(hammasi, function (x) { return x.querySelector('.rval .chip[data-s=' + g[0] + ']'); }); if (m.length < 4 || m.length === hammasi.length) return;
        var t = m[0].querySelector('.rval .chip').title || '', b = yb('reg-' + g[0], t.charAt(0).toUpperCase() + t.slice(1), String(m.length)); b.classList.add('h-' + g[1]);
        if (m.some(function (x) { return x.querySelector('[aria-expanded=true]'); })) b.setAttribute('aria-expanded', 'true');
        m.forEach(function (x) { x.classList.add(g[1]); }); r.insertBefore(b, m[0]);
      });
    });
  }

  /* «+ Yangi loyiha»: matndagi plyus oʻrniga hamma xizmatdagi bir xil belgi (harakati ham bir xil) */
  var SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="';
  function belgiqil(b, re, d) { var n = b.firstChild; if (!n || n.nodeType !== 3 || !re.test(n.nodeValue)) return; n.nodeValue = n.nodeValue.replace(re, ''); b.insertAdjacentHTML('afterbegin', SVG + d + '"/></svg>'); }
  function plyus() {
    [].forEach.call(D.querySelectorAll('#bkpNew,#dkWin .dkw-new'), function (b) { belgiqil(b, /^\s*\+\s*(?=\S)/, 'M12 5v14M5 12h14'); });
  }

  /* xizmat nuqtasining nomi tagida chiqadi: qatorni yigʻgan kod nomni oʻzi yozadi (data-nm), statik sahifada (Yershunos) shu yerda olinadi */
  function nuqta(e) { var a = e.target.closest && e.target.closest('nav.svc a:not([data-nm]):not(.on)'); if (!a) return; var c = a.cloneNode(true); [].forEach.call(c.querySelectorAll('em,i'), function (x) { x.remove(); }); a.setAttribute('data-nm', c.textContent.trim()); a.removeAttribute('title'); }
  D.addEventListener('pointerover', nuqta, { passive: true }); D.addEventListener('focusin', nuqta);

  /* Koʻchasoz ish turlari va Renderdagi «Sahna / Taxta» sarlavhaning oʻrtasida turadi. Loyiha ochiq yoki til uzun boʻlsa — avval boʻsh joyga suriladi, sigʻmasa
     navbat bilan qisqaradi: 1 — loyiha nomi kalta, 2 — faqat strelka, 3 — xizmatning oʻz nomi. Toʻliq nomlar tugma ustida chiqadi. */
  var tor = 0, olcham = window.ResizeObserver && new ResizeObserver(sarlavhaKeyin);
  function sarlavha() {
    var t = D.querySelector('#ks .mtabs,#ren .rs-modes'), n = D.querySelector(':is(#ks,#ren) .eko .svc'); if (!t || !n || innerWidth < 761) return;
    var q = n.parentElement.querySelector('.sp~*:not(.rs-modes)'), i, w = t.offsetWidth, b, c, x; R.style.removeProperty('--sd-sur');
    [t, n, q, D.getElementById('mrBack')].forEach(function (e) { if (e && olcham && !e.sdOlcham) { e.sdOlcham = 1; olcham.observe(e); } });   /* loyiha nomi keyinroq keladi */
    for (i = 0; i < 4; i++) {
      R.setAttribute('data-sd-tor', i); b = n.getBoundingClientRect().right + 10; c = (q ? q.getBoundingClientRect().left : innerWidth) - 10;
      if (c - b >= w || i === 3) { x = Math.max(b, Math.min(c - w, (innerWidth - w) / 2)) - (innerWidth - w) / 2; if (Math.abs(x) > 1) R.style.setProperty('--sd-sur', Math.round(x) + 'px'); return; }
    }
  }
  function sarlavhaKeyin() { if (!/^(ks|ren)$/.test(R.getAttribute('data-sd')) || tor) return; tor = requestAnimationFrame(function () { tor = 0; sarlavha(); }); }
  addEventListener('resize', sarlavhaKeyin); if (D.fonts && D.fonts.ready) D.fonts.ready.then(sarlavhaKeyin);

  /* Binokor · Parametrik: «Namuna: …» toʻqqiz marta takrorlanmaydi — bitta sarlavha, qisqa nomlar */
  function namuna() { var g = D.getElementById('ghreset'); if (!g || g.parentElement.querySelector('.sd-nom')) return; var s = D.createElement('span'); s.className = 'sd-nom'; s.textContent = T(['Namunalar', 'Samples', 'Примеры']); g.parentElement.insertBefore(s, g); }

  function bosh() { boqish(D.body); tugma(); eshik(); plyus(); namuna(); yigma(); belgi(); sarlavhaKeyin(); new MutationObserver(function (m) { var t = false; m.forEach(function (x) { if (x.type === 'attributes') { if (x.target.matches(HAM)) belgila(x.target); return; } if (x.type === 'characterData') { yozuv(x.target); return; } [].forEach.call(x.addedNodes, function (n) { if (n.nodeType === 3) { yozuv(n); return; } boqish(n); t = t || n.nodeType === 1; }); var h = x.target.closest(HAM); if (h) belgila(h); ochil(x.target); }); if (t) { tugma(); eshik(); plyus(); namuna(); yigma(); belgi(); sarlavhaKeyin(); } }).observe(D.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] }); }
  if (D.body) bosh(); else D.addEventListener('DOMContentLoaded', bosh);
  window.SODDA = { ochiq: ochiq, izohmi: izohmi, asl: oz };
})();
