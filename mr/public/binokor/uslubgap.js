/* Buyruq qatorida aytilgan uslub: «binoni modern uslubida yasa» → butun binoning fasadi va tomi birga almashadi.
   oqi(gap) → null — gapda uslub yoʻq;
     { id: 'uslub', k — uslub, nom, v — nomi bilan aytilgan tayyor fasad, qavat, tom, fasad: 1 — faqat fasad soʻralgan, tomga tegilmaydi,
       kor: 1 — buyruq soʻzi yoʻq, faqat variantlari koʻrsatiladi, yana: 1 — «boshqa variant» };
     { id: 'chala', L — shu gapdan bajarib boʻladiganlari } — gapda tushunilmagan soʻz, inkor yoki binoning bir qismi bor. Taxmin bilan bajarilmaydi.
   variantlar(k, S, { tom, qavat, fasad }) → [{ nom, op: [amallar], tom, fasad }]: shu uslubning shu binoga mos koʻrinishlari, birinchisi eng maʼquli. qur(S, variant) — binoning shu koʻrinishdagi holati.
   Uslublar tayyor fasadlardan yigʻiladi: qismli (karkas.js), modulli va uslubiy (fasad-ulagich.js), oddiy (katalog.js). Ulagichda soz maydoni bor yangi uslub paydo boʻlsa, oʻzi qoʻshiladi. */
'use strict';
const UG = (() => {
  /* ================= uslublar =================
     soz — gapdagi oʻzaklari (buyruq.js dagi yozuvda: kirill lotinga oʻgirilgan, tutuq belgisi yoʻq), umumiy: 1 — aniqrogʻi ham aytilsa, oʻrnini boʻshatadi,
     ega: 1 — kundalik soʻz («gʻisht», «yashil»): faqat bino, fasad, tom yoki uslub haqida gap ketsa uslub hisoblanadi,
     sif — buyruq gapidagi aytilishi, eski: 1 — tarixiy uslub: «zamonaviy va klassik» deyilsa, qaysi biri kerakligi soʻraladi */
  const kar = (nom, T, tom) => ({ nom, tom, kar: T }), mod = (nom, tom) => ({ nom, tom, mod: nom }), tay = (id, tom) => ({ tay: id, tom }), us = (id, tom) => ({ us: id, tom });
  const USLUB0 = {
    zamonaviy: { nom: 'Zamonaviy uslub', sif: 'zamonaviy uslubda', umumiy: 1, soz: 'zamonaviy|hozirgi zamon|zamonga mos|modern(?!i[zs])|sovremenn|contemporary', V: [kar('Gʻisht va buklama', null, 'teras'), mod('Daryo', 'kapalak'), kar('Oq kataklar', [{ t: 'katak', rang: 'oq' }], 'bog'), mod('Qutilar', 'tekis'), kar('Toʻq ramka', [{ t: 'ramka', rang: 'toq' }], 'teras'), mod('Uya', 'tekis')] },
    minimal: { nom: 'Minimalizm', sif: 'minimal uslubda', soz: 'minimal|sodda|laconic|lakonich', V: [kar('Oq buklama', [{ t: 'bukla', rang: 'oq' }], 'tekis'), kar('Balkonsiz kataklar', [{ t: 'katak', rang: 'oq', balkon: 'yoq' }], 'tekis'), tay('siljigan'), mod('Uya', 'tekis')] },
    gisht: { nom: 'Gʻishtli uslub', sif: 'gʻishtli uslubda', ega: 1, soz: 'gisht|kirpich|brick', erkin: 'loft', V: [kar('Gʻisht ramka', [{ t: 'ramka' }], 'teras'), mod('Ravoqlar', 'ravoq'), tay('relyef'), tay('zigzag', 'qator'), kar('Sargʻish gʻisht, mansarda', [{ t: 'ramka', rang: 'sariq' }], 'zmans'), mod('Gʻisht toʻlqini', 'tekis')] },
    yashil: { nom: 'Yashil uslub', sif: 'ekologik uslubda', ega: 1, soz: 'yashil|bogli|daraxtli|zelyon|zelen|green', erkin: 'ekolog|eko|eco|ozelen|biofil', V: [tay('bog', 'bog'), tay('pogona', 'bog'), kar('Qum rang kataklar', [{ t: 'katak', rang: 'qum' }], 'bog'), tay('shaxmat', 'bog')] },
    shisha: { nom: 'Shisha uslubi', sif: 'shisha uslubda', ega: 1, soz: 'shisha|oynali|oynavand|steklyan|stekla|glass|glazed', V: [mod('Daryo', 'arra'), tay('karkas'), tay('kristall'), tay('qatlam')] },
    yogoch: { nom: 'Yogʻoch uslubi', sif: 'yogʻoch uslubda', ega: 1, soz: 'yogoch|derevyan|wood|timber', V: [mod('Parda', 'teras'), tay('shaxmat'), mod('Savat', 'teras')] },
    skandinav: { nom: 'Skandinav uslubi', sif: 'skandinav uslubida', soz: 'skandinav|kopengagen|daniya|datsk|scandinav|copenhagen|danish|nordic', V: [tay('rux', 'uylar'), tay('zigzag', 'qator'), kar('Sargʻish gʻisht, mansarda', [{ t: 'ramka', rang: 'sariq' }], 'zmans'), tay('relyef', 'qirrali'), tay('shaxmat')] },
    milliy: { nom: 'Milliy uslub', sif: 'milliy uslubda', soz: 'milliy|sharqona|sharqcha|ozbek|ananaviy|natsional|vostochn|uzbek|national|oriental|traditional', V: [tay('ayvon'), tay('girih'), mod('Yulduz', 'tekis'), us('temuriy')] },
    temuriy: { nom: 'Temuriylar uslubi', sif: 'temuriylar uslubida', eski: 1, soz: 'temuriy|timurid|temurid|registon', V: [us('temuriy'), tay('ayvon'), mod('Yulduz', 'tekis')] },
    klassik: { nom: 'Klassik uslub', sif: 'klassik uslubda', eski: 1, soz: 'klassi|klasik|neoklassi|classic|neoclassic', V: [us('klassitsizm'), us('klassitsizm', 'mansard')] },
    artdeko: { nom: 'Art-deko', sif: 'art-deko uslubida', eski: 1, soz: 'art? ?deko|art ?deco', V: [us('artdeko')] },
    sovet: { nom: 'Sovet modernizmi', sif: 'sovet modernizmi uslubida', eski: 1, soz: '(?:sovet|soviet)\\w* modern|sovet|soviet|moderni[zs]', V: [us('sovet-modernizmi'), mod('Yulduz', 'tekis'), tay('panel')] },
    parametrik: { nom: 'Parametrik uslub', sif: 'parametrik uslubda', soz: 'parametri|futuri|tolqinli|tolqinsimon|volnoobraz|egri chiziqli|bionik|wavy', V: [mod('Shamol', 'tolqin'), us('parametrika'), mod('Bodom', 'tekis'), tay('tolqin'), mod('Ipak', 'tekis')] },
    xaytek: { nom: 'Xay-tek', sif: 'xay-tek uslubida', soz: 'xay ?tek|hay ?tek|hi ?tech|high ?tech|xaytek|hitek', V: [tay('karkas'), tay('kristall'), tay('qatlam')] } };

  /* ================= gapdagi boshqa soʻzlar ================= */
  const EGALIK = '(?:lar|lari)?(?:im|ing|imiz|ingiz|si|i)?(?:ni|ning|ga|da|dagi|dan)?', FEL = '(?:ng|ngiz|ing|ingiz|gin|sin|sa|aylik|ish|b|ib)?';
  const BINO = `(?:bino|uy|imorat|fasad)${EGALIK}|zdani(?:e|ya|yu|em)|dom(?:a|u|om)?|fasad(?:u|om|ov)?|building|house|facades?|elevation`;
  const FASAD = /^(?:fasad|facade|elevation)/; // «fasadni zamonaviy qil»: tomga tegilmaydi
  const TURKUM = `(?:uslub|usul|stil|dizayn|korinish|tarz|arxitektura)${EGALIK}|stil(?:e|ya|em)|dizayne?|styled?|design|look|architecture`; // «uslubida», «stilida», «в стиле»
  const YORDAM = 'iltimos|butun|toliq|hamma|shu|ushbu|osha|bir|1 ta|1|bitta|biror|qandaydir|qanaqadir|xil|chiroyli(?:roq)?|yaxshi|ajoyib|juda|ancha|va|ham|bilan|kabi|singari|oxshagan|day|dek|turdagi|boyicha|hozirgi|yangi|orqali|v|vo|na|i|kak|pod|s|dlya|vsyo|vse|ves|tselom|moy|eto|krasiv\\w*|noviy|novoe|in|into|with|like|my|whole|entire|and|new|nice|beautiful|for|is|be|s';
  const FELLAR = `(?:yasa|qil|qur|chiz|ozgartir|almashtir|aylantir|otkaz|keltir|tikla|qoy|qolla|ishla|bezat|oxshat|tayyorla|kiyintir)${FEL}(?: (?:ber|qoy|chiq|tashla|bol)${FEL})?|(?:yasab|qilib|qurib|chizib|ozgartirib|almashtirib) (?:ber|qoy|chiq)${FEL}|bolsin|boladigan qil${FEL}|ber${FEL}|kerak|xohlayman|istayman|sdela(?:y|yte|t|em)|postro(?:y|yte|it)|perestro(?:y|yte|it)|izmeni(?:t|te)?|pomenya(?:y|yte|t)|zameni(?:t|te)?|prevrati(?:t|te)?|oform(?:i|ite|it)|xochu|nujen|nujno|nujna|make|build|turn|change|design|redesign|convert|give|set|apply|create|want|i want|need`;
  const INKOR = '\\w+(?:ma|may|mas|masin|mang|mangiz|magin)(?= |$)|emas|yoq|kerak emas|siz|ne|bez|net|dont|don t|not|no|without'; // «qilma», «kerak emas», «не делай»
  const TOMLAR = () => Object.keys(BP.TOM).map(t => [BYR.yum(BP.TOM[t].nom.replace(/ tom$/, '')), t]).concat([['yassi', 'tekis'], ['terrasali', 'teras'], ['terrasa', 'teras'], ['bogli', 'bog'], ['yashil', 'bog'], ['mansardali', 'mansard'], ['tolqinli', 'tolqin'], ['qiyalik', 'bir']]);

  const YANA = /^(?:(?:yana |endi )?(?:boshqacha|boshqasi(?:ni)?|boshqa variant(?:i|ini)?|keyingi variant(?:i|ini)?)(?: (?:qil|koʻrsat|korsat|ber|chiz)(?:ing|ib ber)?)?|(?:(?:drugoy|odin|sleduyushiy) )?variant|(?:another|next|other) (?:variant|option|one))$/;
  let USLUB = {}, NOMLAR = [], QOLIP = [];
  const ot = (s, tur, q) => ({ re: new RegExp(`^(?:${s})(?= |$)`), tur, q });
  /** Uslublar va tayyor fasadlar roʻyxatidan qoliplar yigʻiladi. Ulagich almashsa, qayta chaqiriladi */
  function yangila() {
    USLUB = {}; Object.keys(USLUB0).forEach(k => { USLUB[k] = Object.assign({}, USLUB0[k], { V: USLUB0[k].V.slice() }); });
    const taniydi = (k, s) => new RegExp(`^(?:${[USLUB[k].soz, USLUB[k].erkin].filter(Boolean).join('|')})\\w*$`).test(s), bor = typeof FU === 'undefined' ? {} : FU.royxat.uslub, ishda = new Set(Object.values(USLUB0).flatMap(u => u.V.map(v => v.us)));
    Object.keys(bor).forEach(id => { const u = bor[id]; if (!u.soz || ishda.has(id)) return; const S = [...new Set(String(u.soz).split(/\s+/).map(BYR.yum).filter(s => s.length > 2))], band = new Set(); // boshqa uslubning soʻzi («modern») oʻsha uslubda qoladi, yangisi unga variant boʻlib qoʻshiladi
      const oz = S.filter(s => { const k = Object.keys(USLUB0).find(k => taniydi(k, s)); if (k) band.add(k); return !k; }); band.forEach(k => { if (USLUB[k].V.length < 6) USLUB[k].V.push(us(id)); else USLUB[k].V.splice(5, 1, us(id)); }); if (oz.length) USLUB[id] = { nom: u.nom, soz: oz.join('|'), V: [us(id)] }; });
    const nomli = (nom, v) => [BYR.yum(nom), Object.assign({ nom }, v)];
    NOMLAR = [...(typeof FU === 'undefined' ? [] : FU.royxat.tayyor.map(t => nomli(t.nom, mod(t.nom)))), ...KTL.FASAD.map(u => nomli(u.nom, tay(u.id)))].sort((a, b) => b[0].length - a[0].length);
    const uzunroq = L => L.sort((a, b) => b[0].length - a[0].length), T = uzunroq(TOMLAR());
    // tartibi muhim: uzunroq va aniqroq qolip oldinda
    QOLIP = [Object.assign(ot('design', 'fel'), { bosh: 1 }), ot(INKOR, 'inkor'), ot(`(\\d+) (?:ta )?(?:qavatli|etaj(?:niy|noe|nogo|nom|ka)|etaj(?:a|ey)|(?:storey|story|floor|level)s?)`, 'qavat'),
      ...T.flatMap(([s, t]) => [ot(`tom(?:i|ini|ni|iga|ga)? ${s}(?:li)?(?: tom(?:li)?)?`, 'tom', t), ot(`${s}(?:li)? tom(?:i|ini|ni|li)?(?: bilan)?`, 'tom', t)]),
      ...Object.keys(USLUB).flatMap(k => [USLUB[k].erkin && ot(`(?:${USLUB[k].erkin})\\w*`, 'uslub', { k }), ot(`(?:${USLUB[k].soz})\\w*`, 'uslub', { k, ega: USLUB[k].ega })].filter(Boolean)).sort((a, b) => String(b.re).includes(' ') - String(a.re).includes(' ')),
      ...NOMLAR.map(([s, v]) => ot(s, 'nom', v)), ot(TURKUM, 'turkum'), ot(BINO, 'bino'), ot(FELLAR, 'fel'), ot(YORDAM, 'yordam')];
  }

  /** Gap boshidan soʻzma-soʻz oʻqiladi; hech bir qolipga tushmagan soʻz «begona» boʻlib qoladi */
  function bolakla(gap) { let s = BYR.yum(gap); const R = []; while (s) { let q = null, m = null; for (const p of QOLIP) { if (p.bosh && R.length) continue; m = p.re.exec(s); if (m) { q = p; break; } } if (!q) { m = /^\S+/.exec(s); q = { tur: 'begona' }; } R.push({ tur: q.tur, q: q.q, soz: m[0], n: m[1] }); s = s.slice(m[0].length).trim(); } return R; }
  const gapi = k => `Binoni ${USLUB[k].sif || USLUB[k].nom.toLowerCase() + ' uslubida'} yasa`;
  function oqi(gap) {
    if (!QOLIP.length) yangila(); if (YANA.test(BYR.yum(gap))) return { id: 'uslub', yana: 1 }; const L = bolakla(gap), hammasi = t => L.filter(x => x.tur === t), bor = t => L.some(x => x.tur === t), n = hammasi('nom').map(x => x.q), T = hammasi('tom').map(x => x.q), Q = hammasi('qavat').map(x => +x.n), fel = bor('fel');
    const ega = bor('bino') || bor('turkum') || bor('tom'), A = hammasi('uslub'), U0 = [...new Set(A.filter(x => ega || !x.q.ega).map(x => x.q.k))], aniq = U0.filter(k => !USLUB[k].umumiy), U = aniq.length ? aniq : U0; // «zamonaviy gʻishtli» → gʻishtli
    const zid = U0.length > U.length && U.some(k => USLUB[k].eski) && L.some((x, i) => x.soz === 'va' && (L[i - 1] || {}).tur === 'uslub' && (L[i + 1] || {}).tur === 'uslub'), kundalik = !ega && A.some(x => x.q.ega);
    const toliq = !bor('begona') && !bor('inkor') && !kundalik && !zid && U.length + n.length < 2 && T.length < 2 && Q.length < 2 && !Q.some(q => q < 3 || q > 16);
    if (toliq && (U.length || fel && (n.length && bor('bino') || T.length))) return JSON.parse(JSON.stringify({ id: 'uslub', k: U[0], nom: U.length ? USLUB[U[0]].nom : n.length ? n[0].nom : undefined, v: n[0], tom: T[0], qavat: Q[0], fasad: !T.length && hammasi('bino').some(x => FASAD.test(x.soz)) ? 1 : undefined, kor: fel ? undefined : 1 }));
    const K = U0.length ? U0 : kundalik && fel && !bor('begona') ? A.map(x => x.q.k) : []; return K.length ? { id: 'chala', L: K.slice(0, 3).map(gapi) } : null; }

  /* ================= variantlar ================= */
  const nomiB = v => v.nom || (v.tay ? KTL.FASAD.find(u => u.id === v.tay).nom : FU.royxat.uslub[v.us].nom) + (v.us && v.tom ? ', ' + BP.TOM[v.tom].nom.toLowerCase() : '');
  const ozRejali = S => (S.rej || []).some(Boolean); // qismlarning oʻz rejasi bor: chegarasiga tegilmaydi
  function karkas(S, T) { const Q = BP.qismlar(S), saqla = ozRejali(S), t = KF.tavsiya(S), n = saqla ? Q.length : T ? 1 : t.tur.length, tur = i => T ? T[Math.min(i, T.length - 1)] : { t: !saqla ? t.tur[i] : !i ? 'ramka' : i === n - 1 ? 'bukla' : 'katak' }; return Object.assign({ a: 'fasadT', r: { uslub: 'karkas', qism: Array.from({ length: n }, (_, i) => Object.assign({}, tur(i))) } }, saqla ? {} : { qism: T ? [] : t.qism }); }
  function amallar(v, S) { const L = [], tozala = () => { if ((S.qism || []).length && !ozRejali(S)) L.push({ a: 'qism', q: [] }); }; if (v.kar !== undefined) L.push(karkas(S, v.kar)); else { tozala(); if (v.tay) L.push({ a: 'fasad', id: v.tay }); else L.push({ a: 'fasadT', r: v.mod ? FU.royxat.tayyor.find(t => t.nom === v.mod).r : { uslub: v.us } }); }
    if (v.mod) { const a = FU.asos(FU.royxat.tayyor.find(t => t.nom === v.mod).r); Object.keys(S.fas).forEach(f => L.push({ a: 'xos', f, q: [1, 1], o: null, p: { mat: a.mat, ter: a.ter, rang: a.rang, rom: a.rom } })); } // modulli fasad 2-qavatdan boshlanadi, 1-qavat qoplamasi unga moslanadi
    if (v.tom) L.push({ a: 'tom', t: v.tom }); return L; }
  const yangiTom = S => Object.assign({}, S, { tom: { t: 'tekis' } }), bajar = (S, L) => L.reduce((T, o) => BP.apply(T, o), S);
  /** Uslub tomni ham boshidan qoʻyadi: oldingisining bogʻi yoki parapeti yangisiga aralashmaydi. Faqat fasad soʻralgan boʻlsa, tomi oldingisicha qoladi */
  const qur = (S, v) => v.fasad ? Object.assign({}, bajar(S, v.op), { tom: S.tom }) : bajar(yangiTom(S), v.op);
  /** Shu binoda bajarib boʻladiganlari qoladi: tomi tushmasa, tomsiz; fasadi tushmasa, roʻyxatga kirmaydi */
  function variantlar(k, S0, { tom, qavat, fasad } = {}) { if (!QOLIP.length) yangila(); const V = typeof k === 'string' ? USLUB[k].V : [k], bosh = qavat && qavat !== BP.nQ(S0) ? [{ a: 'qavat', n: qavat }] : [], S = bajar(yangiTom(S0), bosh), sina = L => { try { return bajar(S, L); } catch (e) { return null; } }, R = [];
    V.forEach(v0 => { const v = tom ? Object.assign({}, v0, { nom: nomiB(Object.assign({}, v0, { tom: undefined })), tom }) : fasad ? Object.assign({}, v0, { tom: undefined }) : v0; if ((v.mod || v.us) && typeof FU === 'undefined') return; let L = amallar(v, S), T = sina(L); if (!T) { L = amallar(Object.assign({}, v, { tom: undefined }), S); T = sina(L); if (!T) return; }
      const nom = nomiB(v); if (!R.some(x => x.nom === nom)) R.push(Object.assign({ nom, op: [...bosh, ...L] }, fasad ? { fasad: 1 } : v.us && !v.tom ? {} : { tom: BP.tomi(T).t })); }); return R; }
  /** Variant nimadan iborat: «Daryo. Tomi: kapalak». Uslubning tomi oʻziniki boʻlsa (temuriylarda gumbaz), alohida aytilmaydi */
  const tarkib = v => v.nom + (v.tom ? `. Tomi: ${BP.TOM[v.tom].nom.toLowerCase()}` : '');
  /** Tarix va xabar matni: «Zamonaviy uslub: Gʻisht va buklama» */
  const matn = (b, v) => `${b.k ? USLUB[b.k].nom : 'Fasad'}: ${v.nom}`;
  /** Ovozda bir-ikki harf adashsa, eng yaqinini topish uchun aytilishlari (yaqin.js) */
  const iboralar = () => { if (!QOLIP.length) yangila(); return Object.keys(USLUB).flatMap(k => { const g = gapi(k); return [g, g.replace(/yasa$/, 'qil')].map(t => t.toLowerCase()); }).concat('binoni modern uslubda yasa', 'binoni zamonaviy qil', 'binoni milliy uslubda qur'); };
  return { oqi, variantlar, qur, tarkib, matn, gapi, iboralar, yangila, get USLUB() { if (!QOLIP.length) yangila(); return USLUB; } };
})();
