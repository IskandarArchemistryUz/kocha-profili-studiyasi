/* Oʻng tugma menyusi (menyu.js): nima chiqadi va u qaysi joylarga taʼsir qiladi */
export default ({ J, j, ok, rad }) => {
j(`var S0 = BP.apply(BP.apply(BP.sample(), { a: 'fasad', id: 'relyef' }), { a: 'mebH' }); var kat = (f, q, o, q1 = q, o1 = o) => ({ t: 'katak', f, q: [q, q1], o: [o, o1] });
var X = { orqa: true, old: false, ct: 'Ctrl+' }; var T = (M, z, S = S0) => OTM.tuz(S, M, Object.assign({}, X, z)); var yoz = m => m.G.map(g => g.map(r => r.chip ? r.nom + '(' + r.chip.map(c => (c.on ? '*' : '') + c.nom).join(' ') + ')' : r.nom).join(', ')).join(' | '); var N = S => BP.nQ(S);
var soni = (S, J) => [J].concat(J.L || []).reduce((s, z) => { let k = 0; for (let q = z.q[0]; q <= Math.min(z.q[1] == null ? N(S) : z.q[1], N(S)); q++) k += z.o ? z.o[1] - z.o[0] + 1 : QB.info(S, z.f, q).bays.length; return s + k; }, 0);`);
/* fasaddagi joy */
ok('deraza menyusi', j(`yoz(T(kat('K', 3, 1))) === 'Nusxa olish, Yoniga takrorlash | Turi(*Deraza Balkon Devor), Qoʻllash(Qavatga Ustunga Fasadga Binoga), Belgilash(Qavatni Ustunni Fasadni Oʻxshashlarini)'`), j(`yoz(T(kat('K', 3, 1)))`));
ok('nomi va joyi', j(`(() => { const m = T(kat('K', 3, 1)); return m.nom === 'Deraza' && m.joy === 'Koʻcha fasadi, 3-qavat, 1-oraliq'; })()`), j(`JSON.stringify([T(kat('K', 3, 1)).nom, T(kat('K', 3, 1)).joy])`));
ok('tugmalar yozuvi', j(`(() => { const r = T(kat('K', 3, 1)).G[0]; return r[0].klav === 'Ctrl+C' && r[1].klav === 'Ctrl+D'; })()`));
ok('nusxa bor boʻlsa, qoʻyish ham chiqadi', j(`(() => { const m = T(kat('K', 3, 1), { nusxa: NX.ol(S0, kat('K', 3, 2)) }), r = m.G[0].find(r => r.id === 'qoy'); return !!r && /balkon/i.test(r.izoh) && r.klav === 'Ctrl+V'; })()`), j(`JSON.stringify(T(kat('K', 3, 1), { nusxa: NX.ol(S0, kat('K', 3, 2)) }).G[0])`));
ok('jihoz nusxasi derazaga taklif qilinmaydi', j(`!T(kat('K', 3, 1), { nusxa: NX.ol(S0, { t: 'jihoz', ids: ['m62'] }) }).G[0].some(r => r.id === 'qoy')`));
ok('manbaning oʻziga qoʻyish taklif qilinmaydi', j(`!T(kat('K', 3, 2), { nusxa: NX.ol(S0, kat('K', 3, 2)), ozi: true }).G[0].some(r => r.id === 'qoy')`));
ok('balkon', j(`/^Balkon$/.test(T(kat('K', 3, 2)).nom) && /Turi\\(Deraza \\*Balkon Devor\\)/.test(yoz(T(kat('K', 3, 2))))`), j(`yoz(T(kat('K', 3, 2)))`));
ok('yaxlit devor', j(`T(kat('H', 3, 3)).nom === 'Devor' && /\\*Devor/.test(yoz(T(kat('H', 3, 3))))`), j(`yoz(T(kat('H', 3, 3)))`));
ok('1-qavat vitrinasi', j(`yoz(T(kat('K', 1, 1))) === 'Nusxa olish, Yoniga takrorlash | Turi(*Vitrina Kirish Deraza Devor), Qoʻllash(Qavatga Binoga), Belgilash(Qavatni Oʻxshashlarini) | Oldinga chiqarish'`), j(`yoz(T(kat('K', 1, 1)))`));
ok('kirish', j(`T(kat('K', 1, 3)).nom === 'Kirish eshigi' && /\\*Kirish/.test(yoz(T(kat('K', 1, 3))))`), j(`yoz(T(kat('K', 1, 3)))`));
ok('oxirgi oraliqda «Yoniga» yoʻq', j(`!T(kat('K', 3, 6)).G[0].some(r => r.id === 'yon')`), j(`yoz(T(kat('K', 3, 6)))`));
ok('bir nechta bir xil joy', j(`(() => { const m = T(kat('K', 3, 3, 3, 4)); return m.nom === '2 ta deraza' && !/Shunday/.test(yoz(m)) && !/Belgilash/.test(yoz(m)) && /Turi\\(\\*Deraza Balkon Devor\\)/.test(yoz(m)); })()`), j(`yoz(T(kat('K', 3, 3, 3, 4))) + ' / ' + T(kat('K', 3, 3, 3, 4)).nom`));
ok('har xil joylar', j(`(() => { const m = T(Object.assign(kat('K', 3, 1), { L: [{ f: 'O', q: [4, 4], o: [2, 2] }, { f: 'K', q: [3, 3], o: [2, 2] }] })); return m.nom === '3 ta joy' && m.joy === 'Koʻcha fasadi, oʻng yon' && /Turi\\(Deraza Balkon Devor\\)/.test(yoz(m)); })()`), j(`JSON.stringify(T(Object.assign(kat('K', 3, 1), { L: [{ f: 'O', q: [4, 4], o: [2, 2] }, { f: 'K', q: [3, 3], o: [2, 2] }] })).joy)`));
ok('oʻzgargan joyda «Asliga qaytarish» bor', j(`(() => { const S = BP.apply(S0, { a: 'olcham', f: 'K', q: [3, 3], o: [1, 1], k: 'deraza', w: 1800 }); return /Asliga qaytarish/.test(yoz(T(kat('K', 3, 1), {}, S))) && !/Asliga/.test(yoz(T(kat('K', 3, 1)))); })()`), j(`yoz(T(kat('K', 3, 1), {}, BP.apply(S0, { a: 'olcham', f: 'K', q: [3, 3], o: [1, 1], k: 'deraza', w: 1800 })))`));
ok('barmoqda «Yana joy qoʻshish»', j(`/Yana joy qoʻshish/.test(yoz(T(kat('K', 3, 1), { teg: true }))) && !/Yana joy/.test(yoz(T(kat('K', 3, 1))))`), j(`yoz(T(kat('K', 3, 1), { teg: true }))`));
ok('barmoqda klavish yozilmaydi', j(`!JSON.stringify(T(kat('K', 3, 1), { teg: true })).includes('klav')`));
/* qayerga: qavat, ustun, fasad, bino, oʻxshashlari */
j(`var QY = (f, q, o, v, S = S0) => OTM.joylar(S, { f, q, o }, v);`);
ok('qavat: shu fasadning hamma oraligʻi', j(`(() => { const z = QY('K', 3, 1, 'qavat'); return soni(S0, z) === 6 && z.q.join() === '3,3'; })()`), j(`JSON.stringify(QY('K', 3, 1, 'qavat'))`));
ok('ustun: hamma yuqori qavat', j(`soni(S0, QY('K', 3, 1, 'ustun')) === N(S0) - 1`), j(`JSON.stringify(QY('K', 3, 1, 'ustun'))`));
ok('fasad: yuqori qavatlar', j(`soni(S0, QY('K', 3, 1, 'fasad')) === 6 * (N(S0) - 1)`), j(`JSON.stringify(QY('K', 3, 1, 'fasad'))`));
ok('bino: hamma fasad', j(`soni(S0, QY('K', 3, 1, 'bino')) === (6 + 8 + 4 + 4) * (N(S0) - 1)`), j(`JSON.stringify(QY('K', 3, 1, 'bino'))`));
ok('1-qavatda bino: faqat 1-qavat', j(`(() => { const z = QY('K', 1, 1, 'bino'); return [z].concat(z.L).every(r => r.q.join() === '1,1'); })()`), j(`JSON.stringify(QY('K', 1, 1, 'bino'))`));
ok('oʻxshashlari: hamma shunday balkon', j(`soni(S0, QY('K', 3, 2, 'oxshash')) === 2 * (N(S0) - 1)`), j(`JSON.stringify(QY('K', 3, 2, 'oxshash'))`));
ok('oʻxshashi boʻlmasa, faqat oʻzi', j(`(() => { const S = BP.apply(S0, { a: 'olcham', f: 'K', q: [3, 3], o: [1, 1], k: 'deraza', w: 1850 }); return soni(S, QY('K', 3, 1, 'oxshash', S)) === 1; })()`));
ok('shunday qilish: qavat', j(`(() => { const S = BP.apply(S0, OTM.tarqat(S0, { f: 'K', q: 3, o: 2 }, 'qavat')); return [1, 2, 3, 4, 5, 6].every(o => { const J = BP.joy(S, 'K', 3, o); return BP.katak(J.S, J.I, 3, J.b).k === 'balkon'; }) && BP.katak(S, BP.fasInfo(S, 'K', 'L2'), 4, BP.fasInfo(S, 'K', 'L2').bays[0]).k === 'deraza'; })()`), j(`JSON.stringify(OTM.tarqat(S0, { f: 'K', q: 3, o: 2 }, 'qavat')).slice(0, 200)`));
ok('shunday qilish: bino', j(`(() => { const S = BP.apply(S0, OTM.tarqat(S0, { f: 'O', q: 3, o: 2 }, 'bino')); return BP.nusxaOl(S, kat('K', 5, 1)).C[0] + '' === BP.nusxaOl(S0, kat('O', 3, 2)).C[0] + '' || JSON.stringify(BP.nusxaOl(S, kat('K', 5, 1)).C) === JSON.stringify(BP.nusxaOl(S0, kat('O', 3, 2)).C); })()`));
/* koʻrsatish: ustiga borilganda binoda hoshiya chiqadigan joylar */
ok('tanlovlarda joyi bor', j(`T(kat('K', 3, 1)).G[1].slice(1).every(r => r.chip.every(c => c.kor && c.kor.q))`));
/* qolgan narsalar */
j(`var S1 = BP.apply(S0, { a: 'chiqiq', f: 'K', o: [1, 1], d: 3000, ust: 'terrassa' }), S2 = BP.apply(S0, { a: 'tomel+', t: 'pergola', x: 9000, y: 6000, yaqin: 1 }), e2 = TM.el(S2)[TM.el(S2).length - 1];`);
ok('chiqqan qism', j(`(() => { const m = T({ t: 'chiq', f: 'K', o: 1 }, {}, S1); return m.nom === 'Chiqqan qism' && yoz(m) === 'Nusxa olish, Yoniga takrorlash | Usti(*Terrasa Yashil tom Tom), Tuzilishi | Joyiga qaytarish'; })()`), j(`yoz(T({ t: 'chiq', f: 'K', o: 1 }, {}, S1))`));
ok('tom', j(`(() => { const m = T({ t: 'tom' }); return m.nom === 'Tom' && /parapet/.test(m.joy) && yoz(m) === 'Jihoz qoʻshish, Tom turini tanlash | Qavat qoʻshish, Qavat olish'; })()`), j(`T({ t: 'tom' }).joy + ' / ' + yoz(T({ t: 'tom' }))`));
ok('tomga jihoz qoʻyish', j(`T({ t: 'tom' }, { nusxa: NX.ol(S2, { t: 'tomel', id: e2.id }) }, S2).G[0][0].id === 'qoy'`));
ok('tom jihozi', j(`(() => { const m = T({ t: 'tomel', id: e2.id }, {}, S2); return m.nom === 'Pergola' && yoz(m) === 'Nusxa olish, Yoniga takrorlash | 90° ga burish, Olib tashlash' && m.G[1][1].klav === 'Delete'; })()`), j(`yoz(T({ t: 'tomel', id: e2.id }, {}, S2))`));
ok('jihoz', j(`(() => { const m = T({ t: 'jihoz', ids: ['m69'] }); return m.nom === JZ.TUR.sovut.nom && m.joy === 'Oshxona' && yoz(m) === 'Nusxa olish, Yoniga takrorlash | 90° ga burish, Belgilash(Xonadagilarni Oʻxshashlarini) | Olib tashlash'; })()`), j(`T({ t: 'jihoz', ids: ['m69'] }).nom + ' / ' + yoz(T({ t: 'jihoz', ids: ['m69'] }))`));
ok('bir nechta jihoz', j(`(() => { const m = T({ t: 'jihoz', ids: ['m69', 'm67'] }); return m.nom === '2 ta jihoz' && yoz(m) === 'Nusxa olish, Yoniga takrorlash | Olib tashlash'; })()`), j(`yoz(T({ t: 'jihoz', ids: ['m69', 'm67'] }))`));
ok('zina va lift', j(`T({ t: 'zina', id: 'Z1' }).nom === 'Ikki marshli zina' && /^Lift/.test(T({ t: 'zina', id: 'Z2' }).nom) && yoz(T({ t: 'zina', id: 'Z1' })) === 'Nusxa olish, Yoniga takrorlash | 90° ga burish, Olib tashlash'`), j(`yoz(T({ t: 'zina', id: 'Z1' }))`));
ok('eshik', j(`(() => { const m = T({ t: 'eshik', id: 'D31' }); return m.nom === 'Yotoqxona eshigi' && m.joy === '0,8 × 2,1 m' && yoz(m) === 'Sozlamasini nusxalash | Boshqa xonaga ochilsin, Oshiq-moshiqni almashtirish | Oʻchirish'; })()`), j(`T({ t: 'eshik', id: 'D31' }).joy + ' / ' + yoz(T({ t: 'eshik', id: 'D31' }))`));
ok('ichki devor', j(`(() => { const m = T({ t: 'devor', id: 'W8' }); return m.nom === 'Ichki devor' && /12 sm/.test(m.joy) && /Turini nusxalash/.test(yoz(m)); })()`), j(`T({ t: 'devor', id: 'W8' }).joy + ' / ' + yoz(T({ t: 'devor', id: 'W8' }))`));
ok('yuk koʻtaruvchi devor: menyusi baribir bor', j(`(() => { const m = T({ t: 'devor', id: 'W5' }); return m.nom === 'Yuk koʻtaruvchi devor' && m.G.flat().length > 0; })()`), j(`yoz(T({ t: 'devor', id: 'W5' }))`));
ok('xona', j(`(() => { const m = T({ t: 'xona', l: 'L2', n: 2 }); return m.nom === 'Oshxona' && m.joy === '12,6 m²' && yoz(m) === 'Boshqacha jihozlash, Jihozlarini nusxalash, Boʻshatish | Shu yerdan kesim(Koʻndalang Boʻylama)'; })()`), j(`T({ t: 'xona', l: 'L2', n: 2 }).joy + ' / ' + yoz(T({ t: 'xona', l: 'L2', n: 2 }))`));
ok('boʻsh xona', j(`(() => { const S = BP.apply(S0, { a: 'meb-', l: 'L2', xona: 2 }), s = yoz(T({ t: 'xona', l: 'L2', n: 2 }, {}, S)); return /^Jihozlash \\|/.test(s); })()`), j(`yoz(T({ t: 'xona', l: 'L2', n: 2 }, {}, BP.apply(S0, { a: 'meb-', l: 'L2', xona: 2 })))`));
ok('kesim chizigʻi', j(`(() => { const k = KS.kesimlar(S0)[0], m = T({ t: 'kes', id: k.id }); return m.nom === 'Kesim 1–1' && yoz(m) === 'Kesimni ochish, Teskari tomonga qaratish | Olib tashlash'; })()`), j(`yoz(T({ t: 'kes', id: KS.kesimlar(S0)[0].id }))`));
ok('kesimdagi narsa', j(`(() => { const m = T({ t: 'kesn', k: { t: 'tom' }, kes: KS.kesimlar(S0)[0].id }); return m.nom === 'Tom' && /^Tomni oʻzgartirish/.test(yoz(m)) && /Teskari tomonga qaratish/.test(yoz(m)); })()`), j(`yoz(T({ t: 'kesn', k: { t: 'tom' }, kes: KS.kesimlar(S0)[0].id }))`));
ok('varaqdagi chizma', j(`(() => { const q = VR.mundarija(S0).flatMap(v => v.Q).find(q => q.bor), m = T({ t: 'varaq', id: q.id }, { pdf: true }); return m.nom === q.nom && m.G[0][0].nom === q.och.nom && /Varaqdan olish/.test(yoz(m)) && /PDF/.test(yoz(m)); })()`), j(`yoz(T({ t: 'varaq', id: VR.mundarija(S0).flatMap(v => v.Q).find(q => q.bor).id }, { pdf: true }))`));
ok('butun bino', j(`(() => { const m = T({ t: 'bino' }); return m.nom === 'Butun bino' && /7 qavat/.test(m.joy) && yoz(m) === 'Nusxa olish | Fasad turi, Qoplamasi, Oʻlchamlari | Qavat qoʻshish, Qavat olish'; })()`), j(`T({ t: 'bino' }).joy + ' / ' + yoz(T({ t: 'bino' }))`));
ok('boʻsh joy, 3D', j(`yoz(T({ t: 'fon', uy: '3d' })) === 'Butun binoni belgilash, Butun binoni koʻrsatish, Koʻrinish(Koʻcha Hovli Chap Oʻng Tepa) | Orqaga'`), j(`yoz(T({ t: 'fon', uy: '3d' }))`));
ok('boʻsh joy, reja', j(`yoz(T({ t: 'fon', uy: 'reja' }, { old: true })) === 'Butun rejani koʻrsatish | Orqaga, Qaytarish'`), j(`yoz(T({ t: 'fon', uy: 'reja' }, { old: true }))`));
j(`var SF = BP.apply(S0, { a: 'fasadT', r: FU.royxat.tayyor[0].r });`);
ok('fasad tizimi chizgan qavat: nusxa oʻrnida fasad qatorlari', j(`(() => { const s = yoz(T(kat('K', 3, 1), {}, SF)); return !/Nusxa|Yoniga|Shunday|Belgilash/.test(s) && /Turi\\(\\*Deraza Balkon Devor\\)/.test(s) && /^Fasadni oʻzgartirish/.test(s) && /Tuguni va montaji/.test(s); })()`), j(`yoz(T(kat('K', 3, 1), {}, SF))`));
ok('fasad tizimida 1-qavat odatdagidek', j(`/^Nusxa olish/.test(yoz(T(kat('K', 1, 1), {}, SF)))`), j(`yoz(T(kat('K', 1, 1), {}, SF))`));
/* asliga qaytarish */
j(`var iz = (S, f, q, o) => JSON.stringify(BP.nusxaOl(S, kat(f, q, o)).C), SA = BP.apply(BP.apply(BP.apply(S0, { a: 'olcham', f: 'K', q: [3, 3], o: [1, 1], k: 'deraza', w: 1800 }), { a: 'xos', f: 'K', q: [3, 3], o: [1, 1], p: { mat: 'yogoch' } }), { a: 'katak', f: 'K', q: [4, 4], o: [1, 1], k: 'balkon' });`);
ok('asliga: oʻzgarmagan joyda hech narsa', j(`OTM.asl(S0, kat('K', 3, 1)).length + OTM.asl(S0, kat('K', 1, 3)).length + OTM.asl(S0, kat('H', 3, 3)).length`) === 0);
ok('asliga: oʻlchami va qoplamasi umumiy qoidaga qaytadi', j(`(() => { const L = OTM.asl(SA, kat('K', 3, 1)), S = L.reduce((A, op) => BP.apply(A, op), SA); return L.length === 1 && iz(SA, 'K', 3, 1) !== iz(S0, 'K', 3, 1) && iz(S, 'K', 3, 1) === iz(S0, 'K', 3, 1); })()`), j(`JSON.stringify(OTM.asl(SA, kat('K', 3, 1)))`));
ok('asliga: turi ham qaytadi', j(`(() => { const S = OTM.asl(SA, kat('K', 4, 1)).reduce((A, op) => BP.apply(A, op), SA); return OTM.turi(SA, { f: 'K', q: 4, o: 1 }) === 'balkon' && OTM.turi(S, { f: 'K', q: 4, o: 1 }) === 'deraza'; })()`), j(`JSON.stringify(OTM.asl(SA, kat('K', 4, 1)))`));
ok('asliga: bir nechta joydan faqat oʻzgarganlari', j(`OTM.asl(SA, kat('K', 3, 1, 5, 2)).length`) === 2, j(`JSON.stringify(OTM.asl(SA, kat('K', 3, 1, 5, 2)).map(x => [x.q, x.o]))`));
/* chiqqan qismning oldi va varaqning boʻsh joyi */
j(`var SC = BP.apply(S0, { a: 'chiqiq', f: 'K', o: [1, 3], d: 3000, ust: 'terrassa' })`);
ok('chiqqan qism ichidagi joyda «Oldinga chiqarish» emas, qismning oʻzi', j(`(() => { const y = yoz(T(kat('K', 1, 2), {}, SC)); return /Chiqqan qismni sozlash/.test(y) && !/Oldinga chiqarish/.test(y); })()`), j(`yoz(T(kat('K', 1, 2), {}, SC))`));
ok('chiqqan qism yonidagi joy avvalgidek', j(`(() => { const y = yoz(T(kat('K', 1, 5), {}, SC)); return !/Chiqqan qismni sozlash/.test(y) && /Oldinga chiqarish/.test(y); })()`), j(`yoz(T(kat('K', 1, 5), {}, SC))`));
ok('varaqning boʻsh joyi', j(`yoz(T({ t: 'fon', uy: 'varaq' }, { pdf: true })) === 'Butun varaqni koʻrsatish, PDF yuklab olish | Orqaga'`), j(`yoz(T({ t: 'fon', uy: 'varaq' }, { pdf: true }))`));
ok('PDF boʻlmasa, qatori ham yoʻq', j(`yoz(T({ t: 'fon', uy: 'varaq' }, { pdf: false })) === 'Butun varaqni koʻrsatish | Orqaga'`));
ok('kesimdagi zinaxonaga mebel taklif qilinmaydi', j(`(() => { const o = n => KO.haqida(S0, KO.tana(S0, 'k1'), { t: 'xona', l: 'L2', n, q: 3 }).ot.map(x => x[0]).join(); return o(4) === 'Rejada ochish' && o(10) === 'Rejada ochish,Mebelini oʻzgartirish'; })()`));
/* butun binodan nusxa olingan boʻlsa */
j(`var XB = null; try { XB = NX.ol(S0, { t: 'bino' }); } catch (e) { }`);
ok('bino nusxasi binoga va boʻsh joyga taklif qilinadi', j(`[{ t: 'bino' }, { t: 'fon', uy: '3d' }, { t: 'fon', uy: 'fasad' }].every(M => { const r = T(M, { nusxa: Object.assign({}, XB, { nom: 'B seksiya' }) }).G.flat().find(r => r.id === 'qoy'); return !!r && r.izoh === 'B seksiya' && r.klav === 'Ctrl+V'; })`), j(`yoz(T({ t: 'fon', uy: '3d' }, { nusxa: XB }))`));
ok('boshqa narsalarga taklif qilinmaydi', j(`!!XB && [kat('K', 3, 1), kat('K', 1, 1), { t: 'tom' }, { t: 'xona', l: 'L2', n: 2 }, { t: 'devor', id: 'W5' }, { t: 'jihoz', ids: ['m69'] }, { t: 'zina', id: 'Z2' }, { t: 'kes', id: 'k1' }, { t: 'fon', uy: 'reja' }, { t: 'fon', uy: 'kesim' }].every(M => !T(M, { nusxa: XB }).G.flat().some(r => r.id === 'qoy'))`), j(`yoz(T(kat('K', 3, 1), { nusxa: XB }))`));
ok('deraza nusxasi butun binoga taklif qilinmaydi', j(`!T({ t: 'bino' }, { nusxa: NX.ol(S0, kat('K', 3, 2)) }).G.flat().some(r => r.id === 'qoy')`));
ok('oʻz nusxasi ustida «Qoʻyish» yoʻq', j(`!T({ t: 'bino' }, { nusxa: XB, ozi: true }).G.flat().some(r => r.id === 'qoy')`));
/* umumiy talab: menyu qisqa, idlar takrorlanmaydi */
ok('hech bir menyu 9 qatordan oshmaydi', j(`[kat('K', 3, 1), kat('K', 1, 1), { t: 'tom' }, { t: 'xona', l: 'L2', n: 2 }, { t: 'fon', uy: '3d' }, { t: 'bino' }].every(M => T(M, { teg: false, nusxa: NX.ol(S0, kat('K', 3, 2)), old: true }).G.flat().length <= 9)`));
ok('boʻsh guruh yoʻq', j(`[kat('K', 3, 1), { t: 'tom' }, { t: 'devor', id: 'W5' }, { t: 'jihoz', ids: ['m69'] }].every(M => T(M, { agent: false }).G.every(g => g.length))`));
};
