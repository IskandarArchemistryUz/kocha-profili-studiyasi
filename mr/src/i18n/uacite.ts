/**
 * 19.12.2026 (egasi: «baʼzi havolalar qolishi kerak emas»): Ukraina (DBN) loyihasida Oʻzbekiston hujjatiga havola chiqmaydi.
 *  1) UA_TEXT — DBN yoki ДСП 173-96 da oʻz qiymati bor yozuvlar: manba matni → DBN boʻyicha matni (tarjimasi strings.json va lang/*.json da);
 *  2) scrub — qolganlari: hujjat nomi va band raqami olib tashlanadi, oʻrniga «andoza» qoʻyiladi. Oʻzbekiston raqami DBN ga nisbat berilmaydi.
 * Faqat i18n/index.ts (setCite('UA')) orqali ishlaydi; UZ va xalqaro toʻplamda bu fayl hech narsani oʻzgartirmaydi.
 */
const B = 'ДБН Б.2.2-12:2019', P = 'ДБН В.2.3-15:2007', D = 'ДСП 173-96', Z = 'ДБН В.2.2-15:2019';
const E5 = `${B}, дод. Е.5`, E5b = `${B}, п. 10.4.9`;
const INS = `${D}, п. 4.6`;

export const UA_TEXT: Record<string, string> = {
  /* --- qadamlar --- */
  'Yashillik balansi (ShNQ 2.07.01-23, 86-band ≥ 30 %, 36-jadval), hovlilarni obodonlashtirish va maydonchalar (4-jadval), yashil kvartallar.':
    `Yashillik balansi (${B}, табл. 8.2: ≥ 25 %), hovlilarni obodonlashtirish va maydonchalar (табл. 6.4), yashil kvartallar.`,
  'Yashillik balansi (sukut — ≥ 30 % andoza, oʻz meʼyoringizni kiriting), hovlilarni obodonlashtirish, maydonchalar va yashil kvartallar.':
    `Yashillik balansi (${B}, табл. 8.2: ≥ 25 %), hovlilarni obodonlashtirish va maydonchalar (табл. 6.4), yashil kvartallar.`,
  'Kvartalni tanlang va seksiyalarni generatsiya qiling: burchak seksiyalari, zinapoyasimon qavatlar, hovli va oraliqlar ShNQ boʻyicha cheklanadi.':
    'Kvartalni tanlang va seksiyalarni generatsiya qiling: burchak seksiyalari, zinapoyasimon qavatlar, hovli va oraliqlar DBN boʻyicha cheklanadi.',
  'Soyalar jonli, insolyatsiya xaritasi (SanQvaN 0102-25), shamol guli (EPW) va piyoda sathidagi shamol oqimi.':
    'Soyalar jonli, insolyatsiya xaritasi, shamol guli (ERA5 / EPW) va piyoda sathidagi shamol oqimi.',
  'Material, derazalar, balkonlar va tom — tanlangan binoga, funksiya boʻyicha yoki hammasiga. Tekshiruv — oxirida (SanQvaN 0102-25).':
    'Material, derazalar, balkonlar va tom — tanlangan binoga, funksiya boʻyicha yoki hammasiga. Tekshiruv — oxirida.',
  'Tekshiruv — oxirida (SanQvaN 0102-25).': 'Tekshiruv — oxirida.',
  'Kvartira miksi, seksiyalarni kvartiralarga boʻlish va har xona derazasi insolyatsiyasi — SanQvaN 0102-25, 94, 95 va 15-bandlar boʻyicha.':
    `Kvartira miksi, seksiyalarni kvartiralarga boʻlish va har xona derazasi insolyatsiyasi — ${INS} boʻyicha.`,
  'Kvartira miksi, seksiyalarni kvartiralarga boʻlish va har xona derazasi insolyatsiyasi (andoza — mahalliy meʼyor bilan tekshiring).':
    `Kvartira miksi, seksiyalarni kvartiralarga boʻlish va har xona derazasi insolyatsiyasi — ${INS} boʻyicha.`,
  'Bogʻcha, maktab, poliklinika, dorixona, doʻkon, sport va jamoat transporti bekatlari: piyoda yoʻllari boʻylab masofa ShNQ 2.07.01-23 radiuslariga (38-jadval; bekat — 382-band) solishtiriladi.':
    `Bogʻcha, maktab, poliklinika, dorixona, doʻkon, sport va jamoat transporti bekatlari: piyoda yoʻllari boʻylab masofa DBN radiuslariga solishtiriladi (${E5}; bekat — п. 10.4.9).`,
  'Vertikal rejalashtirish: loyiha otmetkalari, yer ishlari hajmi va balansi (ShNQ 2.07.01-23, 601-band, 55-jadval). Hajmlar taxminiy — relyef maʼlumoti aniqligiga bogʻliq.':
    'Vertikal rejalashtirish: loyiha otmetkalari, yer ishlari hajmi va balansi. Nishab chegaralari — andoza, mahalliy meʼyor bilan tekshiring.',

  /* --- insolyatsiya --- */
  'SanQvaN 0102-25, 94–95': INS, '94, 95-bandlar': INS,
  'Rejalash qoidasi; insolyatsiya — SanQvaN 0102-25, 94–95': `Rejalash qoidasi; insolyatsiya — ${INS}`,
  '95-band (22.03–22.09: uy atrofidagi hududda kamida 0,5 — 1 soat uzluksiz)': `${INS} (22.03–22.09: oʻyin va sport maydonchalarida ≥ 3 soat)`,
  'Hisob: 15 daqiqalik qadamlar, quyosh balandligi > 3°, loyiha binolari + saqlanadigan va atrofdagi (300 m) mavjud binolar. Meʼyor: SanQvaN 0102-25, 95-band — 22 mart – 22 sentabr davrida xonada 2 soat, uy atrofidagi hududda kamida 0,5 — 1 soat uzluksiz quyosh. Hudud natijasi reyestrga qoʻshiladi; xonalar (derazalar) — «Kvartiralar» qadamida.':
    `Hisob: 15 daqiqalik qadamlar, quyosh balandligi > 3°, loyiha binolari + saqlanadigan va atrofdagi (300 m) mavjud binolar. Meʼyor: ${INS} (13.02.2026 gacha amaldagi tahrir) — 22 mart – 22 sentabr davrida xonada ≥ 2,5 soat, oʻyin va sport maydonchalarida ≥ 3 soat; hozirgi tahrirda raqam yoʻq. Xonalar (derazalar) — «Kvartiralar» qadamida.`,
  'Xonalar uchun 2 soat uzluksiz (95-band) — «Kvartiralar» qadamida (deraza nuqtalari boʻyicha).': `Xonalar uchun 2,5 soat uzluksiz (${INS}) — «Kvartiralar» qadamida (deraza nuqtalari boʻyicha).`,
  '${fmt(ge05 / n * 100, 0)} % nuqta ≥ 0,5 soat, ${fmt(ge1 / n * 100, 0)} % — ≥ 1 soat uzluksiz (uchastka yer sathi, binolar dogʻidan tashqari). Xonalar uchun 2 soat uzluksiz (95-band) — «Kvartiralar» qadamida (deraza nuqtalari boʻyicha).':
    `\${fmt(ge05 / n * 100, 0)} % nuqta ≥ 0,5 soat, \${fmt(ge1 / n * 100, 0)} % — ≥ 1 soat uzluksiz (uchastka yer sathi, binolar dogʻidan tashqari). Xonalar uchun 2,5 soat uzluksiz (${INS}) — «Kvartiralar» qadamida (deraza nuqtalari boʻyicha).`,
  'Tush payti (quyosh vaqti 12:00) — tez koʻrsatkich; 2 soat uzluksiz tekshiruvi — «Insolyatsiya» koʻrinishida (SanQvaN 0102-25, 95-band)':
    `Tush payti (quyosh vaqti 12:00) — tez koʻrsatkich; 2,5 soat uzluksiz tekshiruvi — «Insolyatsiya» koʻrinishida (${INS})`,
  'Derazalar insolyatsiyasi hali hisoblanmagan (22 mart, SanQvaN 0102-25).': `Derazalar insolyatsiyasi hali hisoblanmagan (22 mart, ${INS}).`,
  'SanQvaN 0102-25, 94, 95-bandlar; derazalar boʻyicha, ${d}, atrofdagi binolar soyasi bilan.': `${INS}; derazalar boʻyicha, \${d}, atrofdagi binolar soyasi bilan.`,

  /* --- xizmat radiuslari --- */
  'ShNQ 2.07.01-23 · 539-band, 38-jadval': E5, '539-band, 38-jadval': E5, '539-band, 38-jadval (shahar)': E5,
  'ShNQ 2.07.01-23 · 382–383-band (bekat)': E5b, '382–383-band': E5b, '382-band': E5b,
  'Meʼyor: ShNQ 2.07.01-23, 539-band, 38-jadval (shahar; asl matndan); jamoat transporti bekati — 382-band (≤ 400 m; markazda 250, dam olish zonasida 800 — 383-band), metro kirishi 800 m — taxmin.':
    `Meʼyor: ${E5}; jamoat transporti bekati — п. 10.4.9 (koʻp qavatli turar joyda ≤ 500 m, kam qavatlida 600; umumshahar markazida 250, dam olish zonasida 800); metro — п. 10.4.6 (700 m, markazda 500).`,
  'Meʼyor: ShNQ 2.07.01-23, 539-band, 38-jadval (shahar; asl matndan); jamoat transporti bekati — 382-band (≤ 400 m; markazda 250, dam olish zonasida 800 — 383-band), metro kirishi 800 m — taxmin. Masofa seksiya markazidan obyekt uchastkasi chegarasigacha piyoda yoʻllar boʻylab; past zichlikdagi hududlar uchun kattaroq radiuslar (MTM 500, dorixona 800 m) hali qoʻllanmagan. 39-jadval (qizil chiziq va turar joygacha masofalar) — keyingi qadamda. OSM Toshkentda toʻliq emas: mavjud bogʻcha yoki maktab koʻrinmasa, «Parsellar» qadamida tegishli funksiyani bering.':
    `Meʼyor: ${E5}; jamoat transporti bekati — п. 10.4.9 (koʻp qavatli turar joyda ≤ 500 m, kam qavatlida 600; umumshahar markazida 250, dam olish zonasida 800); metro — п. 10.4.6 (700 m, markazda 500). Masofa seksiya markazidan obyekt uchastkasi chegarasigacha piyoda yoʻllar boʻylab. OSM toʻliq boʻlmasligi mumkin: mavjud obyekt koʻrinmasa, uni qoʻlda qoʻshing.`,
  'Bekatdan 400 m (382-band, toʻgʻri chiziq)': `Bekatdan 500 m (${E5b}, toʻgʻri chiziq)`,

  /* --- maktab, bogʻcha, poliklinika --- */
  'Qizil chiziqdan 25 m (39-jadval), qoʻshni parseldan 6 m. Bino maydoni oʻringa — 5-ilova (5-ustun): maktab 24 m², MTM 33 m².':
    `Qizil chiziqdan 25 m (${B}, табл. 9.1), qoʻshni parseldan 6 m — andoza. Bino maydoni oʻringa — andoza: maktab 24 m², MTM 33 m².`,
  "Qizil chiziqdan ${t.use === 'poliklinika' ? '6' : '25'} m (39-jadval), qoʻshni parseldan 6 m. Bino maydoni oʻringa — taxmin (ShNQ 2.08.02-23 da maktab va MTM binosi maydoni berilmagan; xalqaro va MDH tipik loyihalari oraligʻi).":
    "Qizil chiziqdan ${t.use === 'poliklinika' ? '6' : '25'} m, qoʻshni parseldan 6 m — andoza. Bino maydoni oʻringa — taxmin (tipik loyihalar oraligʻi).",
  'Bino toʻliq sigʻmadi: ${a} / ${b} oʻrin — chekinishlar ichida joy kam (qizil chiziqdan 25 m, 39-jadval). Parselni kattalashtiring yoki modulni oʻzgartiring.':
    `Bino toʻliq sigʻmadi: \${a} / \${b} oʻrin — chekinishlar ichida joy kam (qizil chiziqdan 25 m, ${B}, табл. 9.1). Parselni kattalashtiring yoki modulni oʻzgartiring.`,
  'Qizil chiziqdan 25 m chekinish (39-jadval) sigʻmadi — 6 m qabul qilindi: meʼyordan chetlanish, ekspertizada asoslash kerak.':
    `Qizil chiziqdan 25 m chekinish (${B}, табл. 9.1) sigʻmadi — 6 m qabul qilindi: meʼyordan chetlanish, ekspertizada asoslash kerak.`,
  'Uchastka — 543-band (40 / 35 m² oʻringa), bino — 33 m² oʻringa (5-ilova), 8–9 ballda 2 qavat (QMQ 2.01.03-19, 3.1-jadval 2-izoh). Guruh — ${n} bola, har guruhga ${p} m² maydoncha soyabon bilan, sport maydoni, xoʻjalik zonasi, koʻkalamzorlik ≥ ${g} % — ANDOZA (544-band ShNQ 2.08.02-23 ga yuboradi — unda bu talablar yoʻq).':
    `Uchastka — ${B}, дод. Е.4: 40 oʻringacha 50 m², 41–80 — 45 m², 80 dan koʻp — 40 m² oʻringa; koʻkalamzorlik ≥ 45 % (табл. 8.2). Guruh — \${n} bola, har guruhga \${p} m² maydoncha soyabon bilan, sport maydoni, xoʻjalik zonasi, bino 33 m² oʻringa — ANDOZA.`,
  '${c} oʻrin × ${m} m² — 5-ilova': '${c} oʻrin × ${m} m² — andoza',
  'QMQ 2.01.03-19': 'ДБН В.1.1-12:2025', 'QMQ 2.01.03-19, 3.1-jadval 2-izoh': 'ДБН В.2.2-3:2018, п. 6.9', 'ANDOZA — normada chegara yoʻq': 'ДБН В.2.2-3:2018, п. 6.9',
  '41-jadval: ${p} m² oʻquvchiga': `${B}, дод. Е.4: \${p} m² oʻquvchiga`,
  '41-jadval': `${B}, дод. Е.4`, '543-band': `${B}, дод. Е.4`, '45-jadval, taxmin': `${B}, дод. Е.4`,
  '≈ ${n} oʻrin · uchastka 29 m²/oʻrin (543-band)': '≈ ${n} oʻrin · uchastka 29 m²/oʻrin (andoza)',

  /* --- avtoturargoh --- */
  'ShNQ 2.07.01-23, 410 va 413-bandlar': P,
  'SHNQ 2.05.07-24, 19-band; joy 2,5 × 5,5 m': `Joy 2,5 × 5,5 m (${P}: ≥ 2,5 × 5,3 m)`,
  'Pandus — SHNQ 2.05.07-24, 41-band: qiyalik ≤ 18 % (egri ≤ 13 %), yoʻlak ≥ 3,5 m, tashqi radius ≥ 7,4 m; joy 5,5 × 2,5 m (1-ilova); qavat ${h} m — ANDOZA.':
    `Pandus — ${P}, п. 6.13, 6.14: qiyalik ≤ 18 % (egri ≤ 13 %, ochiq ≤ 10 %), egri yoʻlak ≥ 3,5 m, radiuslar ≥ 3,9 / 7,4 m; joy 5,5 × 2,5 m; qavat \${h} m — ANDOZA.`,
  '414-band: chorrahadan 50 / 20 m, bekatdan 5 m — belgini sahnada sudrang': `${P}, п. 5.8: chorrahadan 100 / 35 m, bekatdan 30 m — belgini sahnada sudrang`,
  '414, 415-bandlar; ShNQ 2.05.07-24, 10-band (oʻz binosi) — belgini sahnada sudrang': `${P}, п. 5.8: chorrahadan 100 / 35 m, bekatdan 30 m; shaxta — derazadan ≥ 15 m (розд. 8) — belgini sahnada sudrang`,
  'Kirish yoʻli eng yaqin avtomobil yoʻliga ulandi: ${d} m (414-band — chorrahadan 20/50 m ni tekshiring)': `Kirish yoʻli eng yaqin avtomobil yoʻliga ulandi: \${d} m (${P}, п. 5.8 — chorrahadan 35/100 m ni tekshiring)`,
  'ShNQ 2.07.01-23, 416-band, 29-jadval.': `${B}, п. 10.8.`,
  '416-band, 29-jadval': `${B}, п. 10.8`, 'Avtoturargoh talabi (29-jadval), joy': 'Avtoturargoh talabi, joy', 'Talab (29-jadval), joy': 'Talab, joy',
  '29-jadval talabi; yer osti sathlari avtomatik': 'DBN talabi; yer osti sathlari avtomatik',
  'Talab: ${need} joy (29-jadval: ${needTxt})': 'Talab: ${need} joy (${needTxt})',
  '30-jadval (418-band): ochiq avtoturargoh ${CAP_COL_NAME[col]} joy guruhi boʻyicha binolardan meʼyoriy masofada joylandi; kattaroq guruh uchun masofa oshadi va hovliga sigʻmaydi':
    `${B}, табл. 10.6: ochiq avtoturargoh \${CAP_COL_NAME[col]} joy guruhi boʻyicha binolardan meʼyoriy masofada joylandi; kattaroq guruh uchun masofa oshadi va hovliga sigʻmaydi`,
  '30-jadval: ${n} ta joy olib tashlandi, ${m} ta qoldi — yetishmagan joylar 29-jadval qoidasida (yer osti yoki koʻp qavatli avtoturargoh)':
    `${B}, табл. 10.6: \${n} ta joy olib tashlandi, \${m} ta qoldi — yetishmagan joylar yer osti yoki koʻp qavatli avtoturargohda`,
  'Avtoturargohdan 300 m (417-band; TALQIN — barcha avtoturargohlarga)': 'Avtoturargohdan 300 m (andoza)',

  /* --- yashil hudud va maydonchalar --- */
  'Yashillik darajasi (86-band)': `Yashillik darajasi (${B}, табл. 8.2)`,
  '36-jadval: ≥ 3–4': `${B}, п. 6.1.5: ≥ 6`, '36-jadval: ≥ 3': `${B}, п. 6.1.5: ≥ 6`,
  'talab ${Math.round(d.playNeed)} (4-jadval)': `talab \${Math.round(d.playNeed)} (${B}, табл. 6.4)`,
  'Kerak ${a} m² (aholi soniga 3,1 m²/kishi; 89-band, 4-jadval).': `Kerak \${a} m² (aholi soniga 2,9 m²/kishi; ${B}, табл. 6.4).`,
  'Joy oʻlchami: kamida 5,5 × 2,5 m (1-ilova, 4-izoh) — barcha avtoturargohlar, shu jumladan ochiq turdagilar (SHNQ qamrovi, 14-band).': `Joy 2,5 × 5,5 m (${P}: ≥ 2,5 × 5,3 m)`,
  'ShNQ toifasi · 2.07.06-24': 'Toifa', 'ShNQ toifasi': 'Toifa', 'ShNQ toifasi:': 'Toifa:', 'ShNQ daha': 'Meʼyoriy daha',
  'Hovli maydonchalari (4-jadval)': `Hovli maydonchalari (${B}, табл. 6.4)`,
  'Hovlilar: binolar atrofida 3 m trotuar; 4-jadval maydonchalari binolardan meʼyoriy masofada (bolalar ≥ 10 m, kattalar ≥ 6, sport ≥ 10, xoʻjalik ≥ 20); qolgani maysa, daraxtlar binodan ≥ 5 m. Bu eskiz — joylashuvni loyihachi aniqlaydi.':
    `Hovlilar: binolar atrofida 3 m trotuar; bolalar, kattalar va sport maydonchalari binolardan ≥ 10 m, maydoni — ${B}, табл. 6.4; qolgani maysa, daraxtlar binodan ≥ 5 m. Bu eskiz — joylashuvni loyihachi aniqlaydi.`,
  '${k}: meʼyor ${a} m² (ShNQ 2.07.01-23, 89-band, 4-jadval).': '${k}: andoza ${a} m².',
  'ShNQ 2.07.01-23, 86-band: turar joy zonasining yashil hududi kamida 30 %.': `${B}, табл. 8.2: turar joy hududining yashil qismi kamida 25 %.`,

  /* --- zichlik, koʻcha, masofa --- */
  'ShNQ 2.07.01-23, 84-band: ≤ 400': `${B}, п. 6.1.6: 150–450`,
  'UMN (66-band, turar joy uchastkalari)': 'UMN (turar joy uchastkalari)',
  'ShNQ 2.07.01-23, 310-band, 20-jadval: profil kengligi, tasmalar va piyoda yoʻlagi.': `${B}, п. 10.7.6; ДБН В.2.3-5:2018, табл. 5.1: profil kengligi, tasmalar va piyoda yoʻlagi.`,
  'Koʻcha profillarini 20-jadvalga moslash': 'Koʻcha profillarini DBN ga moslash',
  'avto: ShNQ 2.07.01-23, 79-band, 2-jadval — koʻcha H × 0,25, qoʻshni H × kʏ / 2': `avto: ${B}, п. 6.1.17 — turar joy koʻchasidan 3 m, magistraldan 6 m`,
  'kam qavatli: 1–3 (mansarda bilan), ShNQ 2.07.01-23, 2-band': 'kam qavatli: 1–3 (mansarda bilan)',
  'ShNQ 2.07.01-23, 666, 669, 675-bandlar: balandligi 28 m gacha boʻlgan uyga yongʻin mashinasi kamida bitta uzun tomondan yetib kelishi kerak.':
    `${B}, п. 15.3.1: 9 qavatdan past turar uyga yongʻin mashinasi bitta uzun tomondan, 9 qavat va undan balandiga hamma tomondan yetib kelishi kerak.`,
  'Koʻcha qatnov qismi va trotuar (666, 669-bandlar)': 'Koʻcha qatnov qismi va trotuar',
  'Hovlidagi yongʻin yoʻlagi (667-band)': `Hovlidagi yongʻin yoʻlagi (${B}, п. 15.3.1: ≥ 3,5 m)`,
  'Kelish joyi: devordan 5–8 m (675-band)': `Kelish joyi: devordan 5–7 m, 26,5 m dan baland uyda 9–11 m (${B}, п. 15.3.1)`,
  'Yetib kelish tomoni (666-band)': 'Yetib kelish tomoni',
  'H < 28 m — bitta uzun tomondan yetib keladi': '9 qavatdan past — bitta uzun tomondan yetib keladi',
  'H < 28 m — uzun tomon 8 m ichida yetmaydi': '9 qavatdan past — uzun tomon 7 m ichida yetmaydi',
  'Balandligi 28 m dan past koʻp kvartirali turar joy binolari yoʻq.': '9 qavatdan past koʻp kvartirali turar joy binolari yoʻq.',
  'H ≥ 28 m — ikkala uzun tomondan (666-band; hovli yoʻlagi)': `9 qavat va undan baland — hamma tomondan (${B}, п. 15.3.1)`,

  /* --- sanitariya-himoya zonasi --- */
  'Shtrix — qurib boʻlmaydigan joy; uzuq kontur — SMZ (SanQvaN 0103-25, 12-band: turar joy, maktab, MTM, sogʻliqni saqlash, sport, park taqiqlanadi). ELU zonasi — VMQ № 1050, 14-band va SanQvaN 0103-25, 15-band ning kattasi.':
    `Shtrix — qurib boʻlmaydigan joy; uzuq kontur — SMZ (${D}, п. 5.10: turar joy, maktab, MTM, sogʻliqni saqlash, sport, park taqiqlanadi). ELU zonasi kengligi — andoza.`,
  'Bu qismga uy, maktab, bogʻcha, park qoʻyilmaydi (SanQvaN 0103-25, 12-band). Ruxsat etilgan funksiyaga ajrating:': `Bu qismga uy, maktab, bogʻcha, park qoʻyilmaydi (${D}, п. 5.10). Ruxsat etilgan funksiyaga ajrating:`,
  'SanQvaN 0103-25, 13-band: SMZ ning 40–60 % i koʻkalamzorlashtiriladi': `${D}, п. 5.13: SMZ ning 40–60 % i koʻkalamzorlashtiriladi`,
  '${gone} ta bino SMZ ichiga tushgani uchun qoʻyilmadi (SanQvaN 0103-25, 12-band; ShNQ 2.07.01-23, 146)': `\${gone} ta bino SMZ ichiga tushgani uchun qoʻyilmadi (${D}, п. 5.10)`,
  '${cut} ta seksiya SMZ chegarasi boʻyicha qisqartirildi (SanQvaN 0103-25, 12-band)': `\${cut} ta seksiya SMZ chegarasi boʻyicha qisqartirildi (${D}, п. 5.10)`,
  'Turar joy uchun yaroqli maydon ${u} ga — qolgan ${s} ga SMZ ichida (SanQvaN 0103-25, 12-band); yaroqli qismga chekinishlardan keyin seksiya sigʻmadi': `Turar joy uchun yaroqli maydon \${u} ga — qolgan \${s} ga SMZ ichida (${D}, п. 5.10); yaroqli qismga chekinishlardan keyin seksiya sigʻmadi`,
  'Korxona sinfini kiriting (SanQvaN 0103-25, 1-ilova: obyektlarning sanitariya tasnifi, 1–5-sinf). Hozircha 4-sinf — 100 m deb olindi (taxmin).': `Korxona sinfini kiriting (${D}, дод. 4). Hozircha 4-sinf — 100 m deb olindi (taxmin).`,
  'Obyekt turini tanlang (SanQvaN 0103-25, 1-ilova). Hozircha 4-sinf — 100 m deb olindi (taxmin).': `Obyekt turini tanlang (${D}, дод. 4). Hozircha 4-sinf — 100 m deb olindi (taxmin).`,

  /* --- bino --- */
  'Xorijiy loyiha: ballni oʻz mamlakatingiz meʼyori boʻyicha tanlang. ≤ 6 — seysmik cheklovlar qoʻllanmaydi; 7 va undan yuqori — QMQ 2.01.03-19 chegaralari andoza sifatida.':
    'Ball — ДБН В.1.1-12:2025, дод. А boʻyicha. ≤ 6 — boʻlma uzunligi cheklanmaydi; 7 va undan yuqori — ДБН В.1.1-12:2025, табл. Г.1, 2 chegaralari.',
  'Fasad koʻrinishi taxminiy: bitta qavat — bitta modul qatori, pastki noturar qavatlar — vitrina. Meʼyor: SanQvaN 0102-25, 93, 97, 15, 16-bandlar.':
    'Fasad koʻrinishi taxminiy: bitta qavat — bitta modul qatori, pastki noturar qavatlar — vitrina.',
  'Meʼyor: SanQvaN 0102-25, 93, 97, 15, 16-bandlar.': '', 'Meʼyor: SanQvaN 0102-25, 94, 95, 15-bandlar (asl matndan).': `Meʼyor: ${INS}.`,
  'Oshxona umumiy xonada (oshxona qatori), alohida oshxona yoʻq. Xona eni ≥ 3 m (ShNQ 2.08.01-24, 36-band), chuqurligi ≤ 6 m (SanQvaN 0102-25, 97-band); sigʻmasa — oddiy reja.':
    `Oshxona umumiy xonada (oshxona qatori, elektr plita bilan — ${Z}, п. 5.19), alohida oshxona yoʻq. Xona eni ≥ 3 m, chuqurligi ≤ 6 m — andoza; sigʻmasa — oddiy reja.`,
  'ShNQ tekshiruvidan oʻtmagan — konsepsiya': 'DBN tekshiruvidan oʻtmagan — konsepsiya',
  'loyiha aholisi, stat.uz': 'loyiha aholisi',
  /* huquqiy va cheklov matnlari */
  'OʻRQ-1149 (renovatsiya)': 'Renovatsiya (andoza)',
  'OʻRQ-781 (olib qoʻyish)': 'Olib qoʻyish (andoza)',
  'OʻRQ-1149 «Shaharsozlik renovatsiyasi toʻgʻrisida»': 'andoza',
  'Koʻchirish rejimi — OʻRQ-781 (jamoat ehtiyojlari uchun olib qoʻyish). Renovatsiya rejimida tekshiriladi.': 'Koʻchirish rejimi — jamoat ehtiyojlari uchun olib qoʻyish. Renovatsiya rejimida tekshiriladi.',
  'Koʻchirish rejimi — OʻRQ-781 (jamoat ehtiyojlari uchun olib qoʻyish).': 'Koʻchirish rejimi — jamoat ehtiyojlari uchun olib qoʻyish.',
  'Bu baholovchi xulosasi emas (OʻRQ-781, 29-modda: qiymatni baholovchi tashkilot belgilaydi).': 'Bu baholovchi xulosasi emas: qiymatni baholovchi tashkilot belgilaydi.',
  'Yerga boʻlgan huquq va dov-daraxtlar alohida hisoblanmagan (hovli narxida yer bor). Yangi uy 24 oydan kechiksa — kuniga 0,05 % penya (781: 24-modda; 1149: 43–44-moddalar). OʻRQ-1149 12.12.2026 dan kuchga kiradi; avariya uyi uchun 4/5 rozilik shart emas (36-modda).': 'Yerga boʻlgan huquq va dov-daraxtlar alohida hisoblanmagan (hovli narxida yer bor). Stavkalar — andoza, Ukraina qonuni boʻyicha tekshiring.',
  'Koʻchirish kompensatsiyasi (OʻRQ-781 / OʻRQ-1149)': 'Koʻchirish kompensatsiyasi (andoza)',
  'VM 497-son qarori va ShNQ 2.07.01-23 masshtabni koʻrsatmaydi — amaliyotdagi odat, tasdiqlanmagan': 'Masshtab — amaliyotdagi odat, tasdiqlanmagan',
  'SVG va PDF haqiqiy oʻlchamda (mm), har qatlam alohida nomli guruh — Illustrator va Inkscape qatlamlarni koʻradi. Masshtab «Avto» — hudud tanlangan formatga hoshiyalar va oʻng ustun bilan sigʻadigan eng yirik standart masshtab. Master reja uchun masshtab meʼyorda yoʻq (VM 497-son qarori, ShNQ 2.07.01-23) — tavsiya «andoza». Varaq doim oq.': 'SVG va PDF haqiqiy oʻlchamda (mm), har qatlam alohida nomli guruh — Illustrator va Inkscape qatlamlarni koʻradi. Masshtab «Avto» — hudud tanlangan formatga sigʻadigan eng yirik standart masshtab. Varaq doim oq.',
  'VM 981-son qarori (11.12.2019), 29–31, 35, 37-bandlar · lex.uz: 23.06.2026 dan kuchini yoʻqotgan — amaldagi Suv kodeksi (2025) 128–131-moddalari bilan solishtiring': 'Водний кодекс України, ст. 88',
  'Kanal / daryo — ochiq suv oqimi (masalan, Anhor, Boʻzsuv). VM 981-son qarori (11.12.2019): daryo suvni muhofaza zonasi oʻrtacha koʻp yillik suv sarfiga qarab 35–500 m (29-band), daryo qirgʻoq polosasida xoʻjalik faoliyati va qurilish taqiqlanadi (30-band); kanal qirgʻoq polosasi chuqurlikka qarab: 0,75–2 m — 5 m, 2–5 m — 6,5–9 m, 5–10 m — 9,5–12 m (35-band); shahar va aholi punktlarida oʻlchamlar mahalliy sharoit va bosh reja hisobga olinib belgilanadi (30, 37-band). Qaror lex.uz boʻyicha 23.06.2026 dan kuchini yoʻqotgan — amaldagi Suv kodeksi (2025) 128–131-moddalari bilan solishtiring.': 'Kanal / daryo — ochiq suv oqimi. Qirgʻoq himoya tasmasi: kichik daryo 25 m, oʻrta 50 m, katta daryo va koʻl 100 m (Водний кодекс України, ст. 88); aholi punktida — bosh reja boʻyicha.',
  'VM 981-son qarori LexUz da 23.06.2026 dan kuchini yoʻqotgan, oʻrnini bosuvchi hujjat aniqlanmagan. Kengliklar — oraliqning quyi chegarasi (talqin); amaldagi hujjat boʻyicha tekshiring.': 'Qirgʻoq himoya tasmasi: kichik daryo 25 m, oʻrta 50 m, katta daryo va koʻl 100 m; qiyalik 3° dan katta boʻlsa — ikki barobar (qoʻlda kiriting). Aholi punktida — bosh reja boʻyicha (Водний кодекс України, ст. 88).',
  'Kanal turini kiriting. Hozircha ikkalasining qattiqrogʻi olindi: zona 50 m, qirgʻoq boʻyi 4,5 m.': 'Kanal turini kiriting. Kanal tasmasi loyiha bilan belgilanadi — kenglikni qoʻlda kiriting.',
  'VM 981-son qarori nizomi': 'Водний кодекс України, ст. 88',
  'VMQ № 1050': 'постанова КМУ № 1455',
  'VMQ № 1050 (26.12.2018)': 'постанова КМУ № 1455 (27.12.2022)',
  'VMQ № 1050 (26.12.2018) · 14-band (zona), 17-band (bino — tarmoq egasining yozma roziligi); SMZ — SanQvaN 0103-25, 15-band': 'постанова КМУ № 1455 (27.12.2022)',
  'Yangi yoki amaldagi qabriston: 20–40 ga — 500 m, 20 ga dan kichik — 300 m': 'Anʼanaviy dafn qabristoni: turar joy, maktab va bogʻchagacha 300 m',
  'Qishloq qabristoni (1000 xonadondan kam aholi punkti): ≥ 50 m': 'Qishloq qabristoni: 300 m, dafn davri tugagani — 100 m',
  'Kolumbariy: ≥ 50 m': 'Kremasiyadan keyingi dafn: 100 m',
  'Yopilganlik rasmiy hujjat bilan tasdiqlanadi. Yopiq qabriston SMZ i 100 m — sanitariya-epidemiologiya xizmati bilan kelishib 50 m gacha kamaytirilishi mumkin, lekin turar joy va jamoat binolari devoridan kamida 100 m qoladi (VM 101-son qarori, 1-ilova, 50-band).': 'Dafn davri tugagan qabriston: shaharda 50 m, qishloqda 100 m (ДБН Б.2.2-12:2019, табл. 9.1).',
  'VM 101-son qarori, 1-ilova, 50-band: SMZ da turar joy va jamoat binolari qurish taqiqlanadi. Alohida talab — turar joy, jamoat binolari (maktab, MTM, poliklinika, savdo, mehmonxona, maʼmuriy bino, ofis — ShNQ 2.08.02-23, 4-bob 170-band, 8-bob, 882-band) va dam olish zonalari devoridan qabristongacha kamida 100 m (sahnada binafsha uzuq chiziq); garaj, avtoturargoh, ombor, sanoat, muhandislik va yoʻl bu oraliqda mumkin. Markazlashmagan suv taʼminotida SMZ 500 m gacha oshirilishi mumkin — kerak boʻlsa SMZ ni qoʻlda kiriting.': 'Qabristondan turar uy, maktab va bogʻchagacha 300 m; kremasiyadan keyingi dafnda 100 m (ДБН Б.2.2-12:2019, табл. 9.1).',
  'VM 101-son qarori (04.04.2011)': 'ДБН Б.2.2-12:2019, табл. 9.1',
  'VM 101-son qarori': 'ДБН Б.2.2-12:2019, табл. 9.1',
  'SMZ qismi ajratildi va koʻkalamzor qilib belgilandi (SanQvaN 0103-25, 12 va 13-bandlar) — kerak boʻlsa, ruxsat etilgan funksiyaga (sinfi past ishlab chiqarish obyekti, 14-band) almashtiring.': 'SMZ qismi ajratildi va koʻkalamzor qilib belgilandi (ДСП 173-96, п. 5.10, 5.13) — kerak boʻlsa, ruxsat etilgan funksiyaga (п. 5.12) almashtiring.',
  'ShNQ 2.07.01-23: 146-band — SMZ ichida turar joy, MTM, maktab, sport yoʻq; 147 — turar joy bilan tutash emas (koʻcha yoki yashil tasma); 174 — omborlar tashqi yoʻl va temir yoʻl yonida.': 'SMZ ichida turar joy, mehmonxona, bogʻcha, maktab, sport va park yoʻq (ДСП 173-96, п. 5.10).',
  'SMZ obyektlari ham aniqlanadi: yoqilgʻi quyish shoxobchalari (benzin, metan, propan), qozonxona, transformator podstansiyasi, GTP, avtovokzal, avtopark, avtoservis, avtoyuvish, bozor, oqova suv tozalash va nasos stansiyasi, chiqindi obyektlari, krematoriy, veterinariya, qushxona, stadion, oʻt oʻchirish deposi — SanQvaN 0103-25, 1-ilova va 4-ilova.': 'SMZ obyektlari ham aniqlanadi: yoqilgʻi quyish shoxobchasi 50 m, metan shoxobchasi 100 m, chiqindini qayta yuklash 100 m (ДСП 173-96, п. 5.32, дод. № 4); qolgan turlarning kengligi — andoza.',
  'Masofa talablari (SMZ emas): transformator podstansiyasi — ShNQ 2.07.01-23, 257-band (turar joy va jamoat binolaridan ≥ 10 m); GTP — ShNQ 2.04.08-22, 240-band, 10-jadval (bino va inshootlargacha 10 / 15 m).': 'Transformator podstansiyasi va GTP masofalari — andoza.',
  'Toshkent: daraxtlar reyestri (tur, diametr, toj). Bino yoki qatnov qismi ostidagi daraxtga huquqiy qaror — VMQ-464, VMQ-86 (15-ilova), VMQ-342 boʻyicha; yakuniy qaror — Ekologiya boshqarmasi.': 'Daraxtlar reyestri (tur, diametr, toj) — bino yoki qatnov qismi ostidagi daraxt boʻyicha qarorni mahalliy organ beradi.',

  /* --- Master reja: izoh va yorliqlar (22.12.2026) --- */
  'Archemistry Lab · Koʻchasoz · ShNQ 2.07.01-23, 2.07.06-24, Toshkent Dizayn-kodi': 'Archemistry Lab · Koʻchasoz · profil tekshiruvi: ДБН В.2.3-5:2018, табл. 5.1',
  'Mavjud koʻchani tahrirlash: sahnada OSM koʻchasini bosing → «Loyihaga olish». Qizil chiziqlar orasidagi kenglik = profil kengligi; profil andoza bilan tekshiriladi (ShNQ 2.07.01-23 asosida) — mahalliy meʼyor bilan solishtiring.':
    `Mavjud koʻchani tahrirlash: sahnada OSM koʻchasini bosing → «Loyihaga olish». Qizil chiziqlar orasidagi kenglik = profil kengligi; har profil ДБН В.2.3-5:2018, табл. 5.1 va ${B}, п. 10.7.6 bilan tekshiriladi.`,
  'Insolyatsiya bilan yarim masofa': 'Insolyatsiya tekshiruvi',
  '7-izoh: masofalar yarmiga (2·H → H), keyin insolyatsiya tekshiriladi (22 mart, ≥ 2 soat); oʻtmasa — toʻliq 2·H':
    `Derazali fasadlar orasi ${B}, п. 6.1.26 dagi eng kichik masofadan (15 / 20 m) kam boʻlmaydi. 22 martda har seksiyaning eng quyoshli fasadi uzluksiz ≥ 2,5 soat quyosh olishi tekshiriladi (${INS}, oldingi tahrir); yetmasa, oraliq kengaytiriladi yoki janubdagi seksiya pasaytiriladi`,
  'Minoralar orasi oʻzgarmaydi (0,6·H ≥ 25 m); insolyatsiya tekshiriladi (22 mart, ≥ 2 soat, kamida 2 fasad) — oʻtmasa janubdagi minora pasaytiriladi':
    `Minoralar orasi oʻzgarmaydi (0,6·H, kamida 25 m — andoza; ${B}, п. 6.1.26: ≥ 20 m). 22 martda kamida 2 fasad uzluksiz ≥ 2,5 soat quyosh olishi tekshiriladi (${INS}, oldingi tahrir); yetmasa, janubdagi minora pasaytiriladi yoki quyosh yetmagan minora olib tashlanadi`,
  'ShNQ 2.07.01-23, 49¹-band (01/2-14 tahririda): shaharlarning bosh rejalarida ventilyatsiya yoʻlaklari nazarda tutiladi — ulardagi binolarning balandligi, zichligi va uzluksiz fronti shamolning erkin harakatini cheklamasligi kerak. Bu hisob yoʻlaklarni aniqlamaydi va tekshirmaydi — faqat shamol tezlashadigan va pana zonalarni sifat jihatidan koʻrsatadi.':
    `${B}, п. 6.1.25: turar uylar atrofini qishki noqulay shamol, chang boʻronlari va qizib ketishdan himoyalash koʻzda tutiladi. Bu hisob ventilyatsiya yoʻlaklarini aniqlamaydi va tekshirmaydi — faqat shamol tezlashadigan va pana zonalarni sifat jihatidan koʻrsatadi.`,
  'Namuna (P): tijorat taklifi (Rossiya, 2024) — loyiha ishlari (PPT, AGO, loyihalash) qurilishning 4,5 % i; UK viability amaliyoti 8–10 %. Oʻzbekiston: VM 21.10.2026 y. 584-son qarori (24.01.2027 dan) — qurilish qiymati va murakkablik toifasidan, jadval topilmadi. Kompaniya oʻz foizini kiritadi':
    'Namuna (P): loyiha ishlari qurilishning 4,5 % i (tijorat taklifi, Rossiya, 2024); UK viability amaliyotida 8–10 %. Kompaniya oʻz foizini kiritadi',
  'Namuna (P): mualliflik nazorati — loyiha ishlari qiymatining 10 % (584-son qaror, byudjet obyektlari) ≈ qurilishning 0,5 % i; texnik nazorat foizi topilmadi — kompaniya kiritadi':
    'Namuna (P): mualliflik nazorati ≈ qurilishning 0,5 % i; texnik nazorat foizi topilmadi — kompaniya kiritadi',
  '79-band, 2-jadval, 7-izoh: rekonstruksiya, renovatsiya va murakkab shaharsozlik sharoitida insolyatsiya taʼminlansa jadval masofalari ikki barobargacha qisqaradi (≥ 6 m). Seysmik 2·Hmax (8-izoh) ham yarmiga — TALQIN. Yongʻin masofalari qisqarmaydi.':
    `${B}, п. 14.9.2: rekonstruksiyada quyosh tushish vaqti 0,5 soatga qisqaradi — generator 22 martda 2,5 emas, 2 soatni tekshiradi. Binolar orasi va yongʻinga qarshi masofalar qisqarmaydi.`,
  'Daraja va konstruktiv yongʻin xavfi sinfi — yongʻinga qarshi masofa uchun (ShNQ 2.07.01-23, 56-jadval)': `Olovbardoshlik darajasi — yongʻinga qarshi masofa uchun (${B}, табл. 15.2)`,

  /* --- Bogʻshunos (22.12.2026) --- */
  'Tashrif modeli va xizmatlar dasturi — ShNQ 2.07.01-23.': `Tashrif modeli — ${B}, п. 8.2.4.`,
  'Master reja hisobi (butun loyiha boʻyicha): ShNQ 2.07.01-23 — yashil hudud ulushi, kishi boshiga yashil hudud, hovli maydonchalari va ichki hovli oʻlchami.':
    `Master reja hisobi (butun loyiha boʻyicha): ${B} — yashil hudud ulushi (табл. 8.2) va hovli maydonchalari (табл. 6.4).`,
  'Masofalar — ShNQ 2.07.01-23, 35- va 8-jadval (N); yoritilganlik — ShNQ 2.01.05-24, 18-jadval (N). Trassa yoʻl boʻyidan, ildiz zonasi va binolardan qochib topiladi.':
    `Masofalar — ДБН В.2.3-5:2018, табл. 11.1 (daraxtgacha) va ${B}, дод. И.1 (binogacha); yoritilganlik — andoza, ДБН В.2.5-28:2018 bilan solishtiring. Trassa yoʻl boʻyidan, ildiz zonasi va binolardan qochib topiladi.`,
  'ShNQ 2.07.01-23, 667-band: bino ≤ 13 m — 3,5 m; 13–46 m — 4,2 m; > 46 m — 6,0 m; 676-band: bino oldida qator daraxt ekilmaydi':
    `${B}, п. 15.3.1: har bir binoga yongʻin mashinasi yoʻli, eni ≥ 3,5 m; п. 15.3.7: yoʻl bilan bino orasida qator daraxt ekilmaydi`,
  '667-band: bino balandligiga qarab 3,5 / 4,2 / 6,0 m; ustiga daraxt ekilmaydi (676-band)':
    `${B}, п. 15.3.1: har bir binoga yongʻin mashinasi yoʻli, eni ≥ 3,5 m; п. 15.3.7: yoʻl bilan bino orasida qator daraxt ekilmaydi`,
  '4-jadval: 0,1 m²/kishi, derazalardan ≥ 8 m': `${B}, табл. 6.4: 0,2 m²/kishi`,
  '4-jadval: 0,3 m²/kishi, derazalardan ≥ 20 m; chiqindi konteynerlari': `${B}, табл. 6.4, примітка 2: 0,1–0,3 m²/kishi, ixtiyoriy (kir quritish, gilam tozalash)`,
  'pergola, oʻrindiqlar, shaxmat stoli; 4-jadval 0,1 m²/kishi': 'pergola, oʻrindiqlar, shaxmat stoli; табл. 6.4: 0,2 m²/kishi',
  'toʻsiqli; binolardan 40 m (4-jadval, P)': 'toʻsiqli; binolardan 40 m (табл. 6.4)',
};

/* ---------- qolgan havolalar ---------- */
const DOC = '(?:ShNQ|SHNQ|ŞNQ|ШНК|ШНҚ|QMQ|КМК|ҚМҚ|ҚНжЕ|SanQvaN|СанКваН|СанҚваН|СанҚжН|СанП[иі]Н|SanPiN|SNiP|СНиП|VMQ|VM|ПКМ|МК|BK|OʻRQ|ZRU|ЗРУ)';
/** Manba satrida Oʻzbekiston hujjati yoki bandi bormi. DBN bandlari nuqtali (6.1.17, 8.2-jadval) — ular tegilmaydi */
const SRC_DOC = /(?:ShNQ|SHNQ|QMQ|SanQvaN|SanPiN|VMQ|VM|OʻRQ)[\s-]*(?:№\s*)?\d/u;
const SRC_CL = /(?:^|[^\d.,–-])(?:\d{1,3}¹?(?:[,–]\s?\d{1,3})*-(?:band|jadval|ilova|izoh|modda)|3\.1(?:\.\d)?-jadval|1\.[16]-(?:band|jadval))/u;
const UA_SRC = /ДБН|ДСТУ|ДСП|DBN/;
export const hasUzCite = (s: string): boolean => SRC_DOC.test(s) || (SRC_CL.test(s) && !UA_SRC.test(s));

const N = '\\d{1,3}(?:\\.\\d+)*[¹²]?(?:[«“"][^»”"]{1,2}[»”"])?', LIST = `${N}(?:\\s*(?:[,–/-]|va|and|y|e|et|və|ve|и|і|та|және)\\s*${N})*`;
const PRE = '(?:clauses?|cl|paras?|apdos?|apartados?|ap|items?|itens|pontos?|points?|l’art|art|bənd|maddə|madde|md|tables?|tabla|tabela|tableau|tablo|cədvəl|пп|п|табл|annex|anexo|annexe|əlavə|ek|прил|дод|notes?|nota|not|qeyd|прим|абз)';
const POST = '(?:bandlari?|band|jadvallar|jadvali?|ilova|izohi|izoh|xatboshi|ustun|modda(?:lar)?|bənd(?:lər)?|cədvəl|əlavə|qeyd|maddə|madde(?:ler)?|тармақ(?:тар)?|кесте|қосымша|ескерт(?:у|пе)|абзац|бап)';
const CL = `(?:${PRE}\\.?\\s*(?:№\\s*|n\\.º\\s*|n°\\s*)?${LIST}(?!\\d|[.,]\\d|\\s*(?:%|m\\b|м\\b|m²|м²))|${LIST}(?:-(?:ci|cı|cu|cü))?(?:[-\\s]|\\.\\s)${POST}(?:dan|dagi|da|ga|ning|ni)?|izoh\\s+${LIST})`;
const GAP = '(?:\\s*[,;·—–-]\\s*|\\s+)';
const DN = `(?:0(?:102|103|350|246)-\\d{2}|${DOC}[\\s-]*(?:№\\s*)?\\d[\\d.]*(?:[-–‑]\\d+)?(?:[-\\s]?son(?:\\s+qarori)?)?)(?:,\\s*${N}(?![\\d.,]*\\s*(?:%|m\\b|м\\b|[-\\p{L}])))?`;
const CITE = new RegExp(`(?<![\\p{L}\\d])(?:${DN}(?:${GAP}${CL})*|${CL}(?:${GAP}${CL})*)(?![\\p{L}])`, 'giu');
/** Ukraina havolasi («ДБН Б.2.2-12:2019, п. 6.1.17, 6.1.26; табл. 9.1») — aralash satrda ham tegilmaydi */
const UA_CITE = /(?:ДБН\s+[А-ЯІЄ]\.[\d.]+-\d+(?::\d{4})?|ДСП\s+\d+-\d+)(?:[,;]?\s*(?:пп|п|табл|дод|розд|ст)\.\s*(?:№\s*)?[\dА-ЯІЄ][\d.]*(?:(?:,\s*|[–-])\d+(?:\.\d+)+)*)*/gu;
/** Tarjima qilingan (yoki asl) matndan Oʻzbekiston havolasini olib tashlab, oʻrniga «andoza» qoʻyadi */
export function scrub(s: string, andoza: string): string {
  const A = '\u0001';
  const keep: string[] = [];
  let o = s.replace(UA_CITE, m => `\u0002${String.fromCharCode(0xE000 + keep.push(m) - 1)}`).replace(CITE, A);
  if (!o.includes(A)) return s;
  o = o.replace(new RegExp(`(?<![\\p{L}\\d])${DOC}[\\s,]*${A}`, 'gu'), A);   // «ShNQ 35-jad.» tarjimasi «ShNQ table 35» — nomi yolgʻiz qolmasin
  o = o.replace(/(?<![\p{L}\d])(?:ShNQ|SHNQ|ŞNQ|QMQ|SanQvaN|VMQ|ШНК|ШНҚ|КМК|ҚМҚ|СанКваН|СанҚваН|ПКМ)(?!\p{L})\s*/gu, '');
  o = o.replace(new RegExp(`${A}(?:\\s*(?:[,;·/]|va|and|y|e|et|və|ve|и|і|та|және)?\\s*${A})+`, 'gu'), A);
  // «(andoza; …)» — qavsda boshqa matn ham boʻlsa havola shunchaki olib tashlanadi
  o = o.replace(new RegExp(`\\(\\s*${A}\\s*[,;:—–-]\\s*`, 'gu'), '(').replace(new RegExp(`\\s*[,;·—–]\\s*${A}\\s*\\)`, 'gu'), ')');
  o = o.split(A).join(andoza);
  // «andoza (andoza)», «ANDOZA · andoza» — bir marta
  const w = andoza.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  o = o.replace(new RegExp(`(${w})(?:\\s*\\(${w}\\)|\\s*[,;:·]\\s*${w}(?![\\p{L}]))+`, 'giu'), '$1');
  return o.replace(/\u0002([\uE000-\uF8FF])/g, (_m, c: string) => keep[c.charCodeAt(0) - 0xE000]).replace(/ {2,}/g, ' ').trim();
}
