/* Turlar katalogi: deraza, vitrina, kirish eshigi, balkon va hajm turlari, tayyor fasadlar.
   Tur — boshlangʻich nuqta: u qiyofa (p) va oʻlcham (o, mm) qiymatlarini birdan qoʻyadi, keyin har biri alohida oʻzgaradi.
   o.w: 'tola' — oraliqqa sigʻadigan eng katta eni. Tayyor fasad — oddiy amallar roʻyxati, shuning uchun u ham toʻliq tahrirlanadi. */
'use strict';
const KTL = (() => {
  const d = (id, nom, izoh, o, p) => ({ id, nom, izoh, o, p: Object.assign({ osh: 'togri', tav: '0', kat: 'yoq', och: 'qiya' }, p) });
  const DERAZA = [
    d('ikki', 'Ikki tabaqali', 'Xonaning odatdagi derazasi, tabaqalari yonga va tepaga ochiladi', { w: 1500, h: 1500, sill: 900 }, { tav: '2' }),
    d('bir', 'Bir tabaqali', 'Kichik xona, hammom va oshxona uchun', { w: 900, h: 1500, sill: 900 }, { tav: '1' }),
    d('uch', 'Uch tabaqali', 'Keng mehmonxona uchun, oʻrtasi yaxlit', { w: 2100, h: 1600, sill: 800 }, { tav: '3' }),
    d('darcha', 'Tepa darchali', 'Yuqori boʻlagi alohida ochiladi, issiq havo chiqib ketadi', { w: 1500, h: 1700, sill: 800 }, { tav: '2', kat: 'ust', och: 'yon' }),
    d('fransuz', 'Fransuz deraza', 'Poldan boshlanadi, oldida toʻsiq bor, balkoni yoʻq', { w: 1400, h: 2300, sill: 100 }, { tav: '2', och: 'yon' }),
    d('tola', 'Poldan shiftgacha', 'Butun oraliqni egallagan yaxlit oyna', { w: 'tola', h: 2500, sill: 100 }, { tav: '3', och: 'kor' }),
    d('surma', 'Surma deraza', 'Tabaqasi yonga suriladi, joy egallamaydi', { w: 2400, h: 2300, sill: 100 }, { tav: '2', och: 'surma' }),
    d('buklama', 'Buklama deraza', 'Tabaqalari yigʻilib, xona toʻliq ochiladi', { w: 2800, h: 2300, sill: 100 }, { tav: '4', och: 'buklama' }),
    d('tor', 'Tor tik deraza', 'Gʻarb va sharq fasadida quyoshni kam kiritadi', { w: 600, h: 2200, sill: 400 }, { tav: '1', och: 'qiya' }),
    d('lenta', 'Yotiq lenta', 'Qavat boʻylab tasma boʻlib oʻtadi', { w: 'tola', h: 1300, sill: 1000 }, { tav: '4', och: 'tepa' }),
    d('katakli', 'Katakli', 'Mayda boʻlaklarga boʻlingan rom', { w: 1500, h: 1800, sill: 700 }, { tav: '2', kat: 'tor', och: 'yon' }),
    d('arka', 'Arkali', 'Tepasi yarim doira', { w: 1200, h: 2000, sill: 600 }, { osh: 'arka', tav: '2', och: 'yon' }),
    d('otkir', 'Oʻtkir arkali', 'Mahalliy meʼmorlikdagi ravoq shakli', { w: 1300, h: 2100, sill: 500 }, { osh: 'otkir', tav: '2', och: 'yon' }),
    d('doira', 'Doira', 'Zinaxona yoki urgʻu uchun, ochilmaydi', { w: 1300, h: 1300, sill: 900 }, { osh: 'doira', tav: '1', och: 'kor' }),
    d('oqli', 'Oʻrta oʻqda aylanadigan', 'Tabaqasi oʻrtasidan aylanadi, tashqi yuzi ichkaridan yuviladi', { w: 1300, h: 1500, sill: 900 }, { tav: '1', och: 'oqli' }),
    d('kotarma', 'Koʻtarma tabaqali', 'Ikki tabaqasi tik suriladi, xonada joy olmaydi', { w: 1000, h: 1900, sill: 600 }, { tav: '1', och: 'kotarma' }),
    d('lamelli', 'Lamelli', 'Tor shisha tasmalar birga buriladi, xona tez shamollaydi', { w: 900, h: 1700, sill: 700 }, { tav: '1', och: 'lamel' })];
  const VITRINA = [
    d('yirik', 'Yirik oynali', 'Doʻkon va kafe uchun yaxlit oyna', { w: 2700, h: 2700, sill: 200 }, { tav: '2', och: 'kor' }),
    d('tola', 'Poldan toʻliq', 'Yoʻlakdan ichkarisi toʻliq koʻrinadi', { w: 'tola', h: 2900, sill: 0 }, { tav: '3', och: 'kor' }),
    d('buklama', 'Buklama', 'Yozda kafe koʻchaga ochiladi', { w: 3000, h: 2600, sill: 0 }, { tav: '4', och: 'buklama' }),
    d('katakli', 'Katakli rom', 'Ustaxona va novvoyxona koʻrinishi', { w: 2700, h: 2600, sill: 300 }, { tav: '3', kat: 'tor', och: 'kor' }),
    d('yotiq', 'Yotiq boʻlakli', 'Pastki va ustki boʻlaklari alohida', { w: 2700, h: 2700, sill: 200 }, { tav: '1', kat: 'yotiq', och: 'tepa' }),
    d('arka', 'Arkali', 'Tepasi yassi arka', { w: 2600, h: 2800, sill: 200 }, { osh: 'past', tav: '3', och: 'kor' }),
    d('ravoq', 'Ravoqli', 'Tepasi oʻtkir arka', { w: 2300, h: 3000, sill: 0 }, { osh: 'otkir', tav: '2', och: 'kor' }),
    d('tor', 'Tor tik oynalar', 'Xususiy xonalar uchun, ichkarisi kam koʻrinadi', { w: 900, h: 2600, sill: 300 }, { tav: '1', och: 'qiya' })];
  const e = (id, nom, izoh, o, p) => ({ id, nom, izoh, o, p: Object.assign({ osh: 'togri', tav: '0', kat: 'yoq', et: 'ikki', est: 'shisha', ey: 'yoq', sy: 'tekis' }, p) });
  const ESHIK = [
    e('ikki', 'Ikki tabaqali shishali', 'Podyezdning odatdagi eshigi', { w: 1600, h: 2400 }),
    e('bir', 'Bir tabaqali', 'Kichik kirish yoki xizmat eshigi', { w: 1000, h: 2200 }, { et: 'bir', est: 'yarim' }),
    e('yon', 'Yon oynali', 'Ikki yonida oynasi bor, zali yorugʻ', { w: 2800, h: 2700 }, { ey: 'ikki', kat: 'ust' }),
    e('surma', 'Oʻzi suriladigan', 'Savdo va klinika uchun, qoʻl tekkizilmaydi', { w: 2600, h: 2500 }, { et: 'surma', ey: 'ikki', sy: 'shisha' }),
    e('aylanma', 'Aylanma', 'Mehmonxona va ofis uchun, sovuqni kiritmaydi', { w: 2600, h: 2500 }, { et: 'aylanma', sy: 'yoq' }),
    e('oyma', 'Oʻymakor yogʻoch', 'Oʻyma naqshli anʼanaviy eshik', { w: 1600, h: 2600 }, { est: 'oyma', osh: 'otkir', sy: 'yoq' }),
    e('portal', 'Portalli', 'Chuqur ramka kirishni uzoqdan bildiradi', { w: 2000, h: 2600 }, { ey: 'ikki', sy: 'portal' }),
    e('darvoza', 'Yoʻlak darvozasi', 'Hovliga oʻtadigan keng yoʻlak', { w: 3000, h: 2800 }, { et: 'darvoza', est: 'panjara', sy: 'yoq' }),
    e('platforma', 'Koʻtarma platformali', 'Zinapoya yonida aravacha uchun koʻtargich bor', { w: 1600, h: 2400 }, { ey: 'bir', kz: 'platforma' }),
    e('markiza', 'Markizali', 'Mato soyabon yozda ochiladi, kafe va doʻkonga mos', { w: 1800, h: 2500 }, { ey: 'ikki', sy: 'markiza' })];
  const b = (id, nom, izoh, p) => ({ id, nom, izoh, p: Object.assign({ bsh: 'togri', bd: 1200, be: 'oyna', bt: 'panjara', gul: 'yoq', tu: 'konsol', hj: null, hs: null }, p) });
  const BALKON = [
    b('konsol', 'Toʻgʻri, panjarali', 'Eng sodda konsol balkon'), b('keng', 'Keng, shisha toʻsiqli', 'Butun oraliq enida, stol sigʻadi', { be: 'tola', bd: 1500, bt: 'shisha' }),
    b('lodjiya', 'Ichki balkon', 'Fasaddan ichkarida, uch tomoni devor, soyasi quyuq', { hj: -1500, hs: 'quti', bt: 'shisha' }), b('yopiq', 'Shishalangan balkon', 'Oynasi suriladi, qishda issiq turadi', { be: 'tola', bd: 1500, bt: 'yopiq' }),
    b('tolqin', 'Toʻlqinli', 'Plitasi qavatdan qavatga toʻlqinlanadi', { bsh: 'tolqin', be: 'tola', bd: 1800, bt: 'gorizontal' }), b('uchburchak', 'Uchburchak', 'Uchi qavat oralab almashadi', { bsh: 'uchburchak', be: 'tola', bd: 1700, bt: 'yaxlit' }),
    b('qiya', 'Qiya', 'Bir yoni uzun, bir yoni qisqa', { bsh: 'qiya', be: 'tola', bd: 1700, bt: 'panjara' }), b('yumaloq', 'Yumaloq', 'Burchaklari silliq', { bsh: 'yumaloq', bd: 1400, bt: 'panjara' }),
    b('trapetsiya', 'Trapetsiya', 'Yonlari qiyalab kesilgan', { bsh: 'trapetsiya', be: 'tola', bd: 1600, bt: 'teshikli' }), b('bog', 'Daraxtli', 'Katta idishda daraxt oʻsadi, xonaga soya beradi', { be: 'tola', bd: 2000, bt: 'shisha', gul: 'daraxt' }),
    b('gulli', 'Gul idishli', 'Toʻsiq boʻylab gul idishlari', { be: 'tola', bd: 1300, bt: 'gorizontal', gul: 'bor' }), b('yaxlit', 'Yaxlit toʻsiqli', 'Toʻsigʻi devor qoplamasidek', { be: 'tola', bd: 1400, bt: 'yaxlit' }),
    b('osma', 'Osma metall', 'Tayyor metall balkon, poʻlat tortqilar devorga tortib turadi', { bd: 1400, tu: 'osma', bt: 'gorizontal' }), b('ustunli', 'Ustunli qator', 'Har balkon oʻz ustunida turadi, devorga yuk bermaydi', { be: 'tola', bd: 1800, tu: 'ustun', bt: 'shisha' }),
    b('xizmat', 'Xizmat balkoni', 'Lamel ortida konditsioner bloki va kir quritish joyi', { bd: 900, bt: 'lamel' })];
  const h = (id, nom, izoh, hj, hs) => ({ id, nom, izoh, p: { hj, hs } });
  const HAJM = [h('tekis', 'Tekis', 'Devor joyida turadi', null, null), h('quti', 'Quti', 'Toʻgʻri burchakli chiqish', 900, 'quti'), h('uch', 'Uchburchak', 'Zigzag fasad, ikki yuzada oyna', 900, 'uch'), h('trap', 'Trapetsiya', 'Uch yuzli chiqish', 900, 'trap'), h('yum', 'Yumaloq', 'Egri chiqish', 900, 'yum'),
    h('qiya', 'Oʻngga qiya', 'Arra tishli fasad', 900, 'qiya'), h('qiya2', 'Chapga qiya', 'Arra tishli fasad, teskari', 900, 'qiya2'), h('oyiq', 'Oʻyiq', 'Devor ichkariga kiradi', -1200, 'quti'), h('uyiq', 'Uchburchak oʻyiq', 'Ichkariga qayrilgan devor', -1200, 'uch'), h('yuyiq', 'Yumaloq oʻyiq', 'Ichkariga egilgan devor', -1200, 'yum')];
  const TUR = { deraza: DERAZA, vitrina: VITRINA, eshik: ESHIK, balkon: BALKON, hajm: HAJM }, KATAK = { deraza: 'deraza', vitrina: 'vitrina', eshik: 'kirish', balkon: 'balkon' };

  /* ---------- tayyor fasadlar: asos — hamma fasadga, past — 1-qavatga, L — koʻcha fasadi amallari, H — hovli, yon — ikki yon fasad, tom — tom ---------- */
  const Y = [2, null], x = (p, o = null, m, q = Y) => Object.assign({ a: 'xos', q, o, p }, m ? { m } : {}), tur = (g, id, o = null, m, q = Y) => Object.assign({ a: 'tur', g, id, q, o }, m ? { m } : {}), el = (t, p, n, o = null, m, q = Y) => Object.assign({ a: 'element', t, q, o, p }, n ? { n } : {}, m ? { m } : {});
  const FASAD = [
    { id: 'relyef', nom: 'Relyefli gʻisht', izoh: 'Boʻrtma terilgan gʻisht, chuqur derazalar', asos: { mat: 'gisht', ter: 'yarim', rang: 'qizil', rom: 'qora', br: 'qora', ch: 200 }, past: { mat: 'beton', ter: 'qovurga', rang: 'toq' }, yon: [tur('deraza', 'tor')], H: [],
      L: [x({ ter: 'bortma' }, null, 'sh0'), tur('deraza', 'fransuz'), tur('balkon', 'konsol', [2, 2]), tur('balkon', 'konsol', [5, 5]), x({ gul: 'bor' }, [2, 2]), x({ gul: 'bor' }, [5, 5])], tom: { t: 'tekis', p: { par: 1200 } } },
    { id: 'zigzag', nom: 'Zigzag', izoh: 'Har oraliq uchburchak boʻlib chiqadi, ikki tomonga qaraydi', asos: { mat: 'sopol', ter: 'naycha', rang: 'qizil', rom: 'mis', br: 'mis', ch: 100 }, past: { mat: 'terrakota', ter: 'tikpanel', rang: 'toq' }, yon: [], H: [],
      L: [tur('deraza', 'fransuz'), x({ hj: 1100, hs: 'uch' })], tom: { t: 'tekis', p: { par: 600 } } },
    { id: 'shaxmat', nom: 'Shaxmat modullar', izoh: 'Bir xona chiqadi, bir xona kiradi', asos: { mat: 'yogoch', ter: 'tik', rang: 'qaragay', rom: 'grafit', br: 'grafit', ch: 80 }, past: { mat: 'beton', ter: 'taxtaizi', rang: 'kul' }, yon: [], H: [],
      L: [tur('deraza', 'tola'), x({ hj: 1000, hs: 'quti' }, null, 'sh0'), x({ mat: 'beton', ter: 'silliq', rang: 'och' }, null, 'sh1')], tom: { t: 'tekis', p: { par: 500, yash: 'bor' } } },
    { id: 'bukma', nom: 'Buklangan romb', izoh: 'Diagonal buklangan metall qobiq, bir joyi kirgan, bir joyi chiqqan', asos: { mat: 'metall', ter: 'falz', rang: 'mis', rom: 'bronza', br: 'bronza', ch: 120 }, past: { mat: 'granit', ter: 'yirik', rang: 'grafit' }, yon: [], H: [],
      L: [tur('deraza', 'uch'), el('bukma', { shakl: 'romb', oyna: 'chuqur', d: 850, rang: 'qop' })], tom: { t: 'tekis', p: { par: 400 } } },
    { id: 'kristall', nom: 'Diagonal kristall', izoh: 'Uchburchak oyna va panellar diagonal boʻylab almashadi', asos: { mat: 'kompozit', ter: 'katta', rang: 'oq', rom: 'grafit', br: 'grafit', ch: 60 }, past: { mat: 'kompozit', ter: 'katta', rang: 'grafit' }, yon: [], H: [],
      L: [tur('deraza', 'tola'), el('bukma', { shakl: 'diagonal', oyna: 'yarim', d: 900, rang: 'qop' })], tom: { t: 'tekis', p: { par: 400 } } },
    { id: 'karkas', nom: 'Diagonal karkas', izoh: 'Oyna oldida qiya toʻsinlar toʻri', asos: { mat: 'shisha', ter: 'tik', rang: 'kul', rom: 'grafit', br: 'grafit', ch: 40 }, past: { mat: 'shisha', ter: 'tik', rang: 'kul' }, yon: [], H: [],
      L: [tur('deraza', 'tola'), el('diagonal', { shakl: 'romb', qadam: '2', e: 380, d: 450, belbog: 'bor', rang: 'oq' })], tom: { t: 'tekis', p: { par: 500, kar: 900 } } },
    { id: 'tolqin', nom: 'Toʻlqin balkonlar', izoh: 'Balkonlar qavatdan qavatga toʻlqinlanadi', asos: { mat: 'fibro', ter: 'panel', rang: 'qum', rom: 'bronza', br: 'oq', ch: 60 }, past: { mat: 'tosh', ter: 'travertin', rang: 'traver' }, yon: [tur('deraza', 'tor')], H: [],
      L: [tur('balkon', 'tolqin'), x({ bt: 'teshikli' })], tom: { t: 'tekis', p: { par: 500, kar: 1200 } } },
    { id: 'siljigan', nom: 'Siljigan qavatlar', izoh: 'Qavatlar oralab oldinga chiqadi', asos: { mat: 'kompozit', ter: 'yotiq', rang: 'oq', rom: 'grafit', br: 'grafit', ch: 60 }, past: { mat: 'kompozit', ter: 'yotiq', rang: 'grafit' }, yon: [], H: [],
      L: [tur('deraza', 'lenta'), x({ hj: 1200, hs: 'quti' }, null, 'q1'), x({ mat: 'kompozit', ter: 'yotiq', rang: 'bronza' }, null, 'q0')], tom: { t: 'tekis', p: { par: 500 } } },
    { id: 'rux', nom: 'Rux tasmalar', izoh: 'Tik falzli metall, sochilgan quti-derazalar', asos: { mat: 'metall', ter: 'falz', rang: 'rux', rom: 'grafit', br: 'grafit', ch: 60 }, past: { mat: 'beton', ter: 'silliq', rang: 'kul' }, yon: [tur('deraza', 'tor')], H: [],
      L: [tur('deraza', 'fransuz'), x({ hj: 700, hs: 'quti', mat: 'metall', ter: 'falz', rang: 'mis' }, null, 'u0')], tom: { t: 'nishab', p: { h: 3400, qop: 'falz', qr: 'kumush' } } },
    { id: 'ayvon', nom: 'Koshin ayvon', izoh: 'Ravoqli derazalar, chuqur ayvonlar va koshin', asos: { mat: 'gisht', ter: 'yarim', rang: 'sariq', rom: 'yogoch', br: 'yogoch', ch: 240 }, past: { mat: 'gisht', ter: 'yarim', rang: 'sariq' }, yon: [tur('deraza', 'otkir')], H: [],
      L: [tur('deraza', 'otkir'), x({ mat: 'koshin', ter: 'girih8', rang: 'feruza', bez: 'gisht' }, null, 'o1'), tur('balkon', 'lodjiya', null, 'o0'), x({ kam: 'karniz' }, null, 'q1'), tur('vitrina', 'ravoq', null, null, [1, 1]), tur('eshik', 'oyma', null, null, [1, 1])], tom: { t: 'tekis', p: { par: 1100 } } },
    { id: 'terrakota', nom: 'Terrakota qovurgʻalar', izoh: 'Quyoshga qarab burilgan tik qovurgʻalar', asos: { mat: 'terrakota', ter: 'tikpanel', rang: 'terra', rom: 'bronza', br: 'bronza', ch: 120 }, past: { mat: 'tosh', ter: 'plita', rang: 'ohak' }, yon: [], H: [],
      L: [tur('deraza', 'fransuz'), el('qovurga', { rang: 'sopol', oraliq: 600, d: 450 }, { t: 'tolqin', a: 0, z: 65 })], tom: { t: 'tekis', p: { par: 900 } } },
    { id: 'bog', nom: 'Daraxtli balkonlar', izoh: 'Shaxmat balkonlar, daraxtga ikki qavat balandlik', asos: { mat: 'suvoq', ter: 'yotaroq', rang: 'toq', rom: 'qora', br: 'oq', ch: 120 }, past: { mat: 'tosh', ter: 'yirik', rang: 'bazalt' }, yon: [tur('deraza', 'tor')], H: [],
      L: [tur('deraza', 'tola'), tur('balkon', 'bog', null, 'sh0')], tom: { t: 'tekis', p: { par: 500, yash: 'bor' } } },
    { id: 'pogona', nom: 'Pogʻonali terrasa', izoh: 'Yuqori ikki qavat ichkariga chekinadi, ustida bogʻ', asos: { mat: 'gisht', ter: 'uzun', rang: 'qum', rom: 'bronza', br: 'bronza', ch: 180 }, past: { mat: 'tosh', ter: 'yirik', rang: 'ohak' }, yon: [tur('deraza', 'bir')], H: [],
      L: [tur('deraza', 'uch'), x({ bez: 'ramka' }, null, 'sh0'), tur('balkon', 'keng', [2, 2]), tur('balkon', 'keng', [5, 5])], ust: { n: 2, L: [tur('balkon', 'lodjiya'), x({ hj: -1800, gul: 'bor', mat: 'yogoch', ter: 'tik', rang: 'asal' })] }, tom: { t: 'tekis', p: { par: 500, yash: 'bor' } } },
    { id: 'girih', nom: 'Girih parda', izoh: 'Naqshli panjara oʻrtadan chetga siyraklashadi', asos: { mat: 'suvoq', ter: 'silliq', rang: 'oq', rom: 'yogoch', br: 'yogoch', ch: 150 }, past: { mat: 'tosh', ter: 'travertin', rang: 'ohak' }, yon: [], H: [],
      L: [tur('deraza', 'fransuz'), el('panjara', { shakl: 'yulduz', rang: 'oq' }, { t: 'nuqta', a: 30, z: 75, x: .5, y: .55 })], tom: { t: 'tekis', p: { par: 900 } } },
    { id: 'qatlam', nom: 'Toʻlqin qatlamlar', izoh: 'Yotiq tokchalar butun fasad boʻylab toʻlqinlanadi', asos: { mat: 'shisha', ter: 'tik', rang: 'kok', rom: 'grafit', br: 'grafit', ch: 40 }, past: { mat: 'shisha', ter: 'tik', rang: 'kok' }, yon: [], H: [],
      L: [tur('deraza', 'tola'), el('qatlam', { d: 1100, n: '3', uz: 9000, rang: 'oq' })], tom: { t: 'tekis', p: { par: 400, kar: 900 } } },
    { id: 'panel', nom: 'Yangilangan panel uy', izoh: 'Eski panel uyga yangi quti-derazalar va shishalangan balkonlar', asos: { mat: 'fibro', ter: 'panel', rang: 'oq', rom: 'grafit', br: 'grafit', ch: 60, kam: 'tekis' }, past: { mat: 'granit', ter: 'yirik', rang: 'kul' }, yon: [x({ mat: 'koshin', ter: 'girih6', rang: 'kok' }, [1, 1])], H: [],
      L: [tur('deraza', 'ikki'), tur('balkon', 'yopiq', [2, 2]), tur('balkon', 'yopiq', [5, 5]), el('quti', { d: 350, rang: 'yogoch' }, null, null, 'sh1')], tom: { t: 'nishab', p: { h: 2600, qop: 'falz', qr: 'grafit', pan: 'bor' } } }];
  return { TUR, KATAK, FASAD, NOM: { deraza: 'Deraza', vitrina: 'Vitrina', eshik: 'Kirish eshigi', balkon: 'Balkon', hajm: 'Hajm' } };
})();
