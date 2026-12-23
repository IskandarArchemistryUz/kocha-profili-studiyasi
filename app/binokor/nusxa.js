/* Belgilash va nusxa. Qaysi joylar belgilangani, xotirada turgan nusxa nimaligi va u qayerga tushishi shu yerda hisoblanadi, ekran (app.js) faqat chaqiradi.
   Manba (M):  { t: 'katak', f, q: [q0, q1 | null], o: [o0, o1] | null, m?, L? } | { t: 'chiq', f, o } | { t: 'jihoz', ids } | { t: 'xona', l, n } | { t: 'tomel' | 'zina' | 'eshik' | 'devor', id } | { t: 'bino' }
   Nusxa (x):  { t, nom, … } — JSON, brauzer xotirasida ham saqlanadi
   Joy (J):    fasadda { t: 'katak', f, q, o, L? } yoki { t: 'chiq', f, o }, rejada { l, x, y, q?, yon? } yoki { l, xona }, tomda { x, y }, eshik va devorda { t, id }. Butun binoning nusxasi joyga emas, butun loyihaga yoki Master rejadagi seksiyaga qoʻyiladi (blokoyna.js) */
'use strict';
const NX = (() => {
  // belgilangan kataklar [{ f, q, o }] → toʻrtburchaklar [{ f, q: [q0, q1], o: [o0, o1] }]. 1-qavat yuqoridagilarga qoʻshilmaydi: uning oraliqlari boshqa
  function toplash(C) {
    const F = new Map(); C.forEach(c => { const k = c.f + c.q; if (!F.has(k)) F.set(k, { f: c.f, q: c.q, O: new Set() }); F.get(k).O.add(c.o); });
    const Q = [...F.values()].flatMap(({ f, q, O }) => { const R = []; [...O].sort((a, b) => a - b).forEach(o => { const z = R[R.length - 1]; if (z && z.o[1] === o - 1) z.o[1] = o; else R.push({ f, q: [q, q], o: [o, o] }); }); return R; }).sort((a, b) => a.q[0] - b.q[0]), Y = [];
    Q.forEach(r => { const z = r.q[0] > 2 && Y.find(y => y.f === r.f && y.q[1] === r.q[0] - 1 && y.o[0] === r.o[0] && y.o[1] === r.o[1]); if (z) z.q[1] = r.q[0]; else Y.push(r); }); return Y; }
  // joylar tavsifi { f, q: [q0, q1 | null], o: [o0, o1] | null, m — tartib, L — boshqa joylar, qamrov: 'bino' — hamma fasad } → kataklar [{ f, q, o }]
  function kataklar(S, N) { const T = BP.nQ(S), R = [], bor = new Set(); [N].concat(N.L || []).forEach(j => (N.qamrov === 'bino' ? Object.keys(S.fas) : [j.f || N.f]).forEach(f => { for (let q = j.q[0]; q <= Math.min(j.q[1] == null ? T : j.q[1], T); q++) QB.info(S, f, q).bays.forEach(b => { const o = b.oa || b.o, k = f + q + '.' + o; if ((!j.o || o >= j.o[0] && o <= j.o[1]) && (!N.m || BP.niqob(N.m, q, o)) && !bor.has(k)) { bor.add(k); R.push({ f, q, o }); } }); })); return R; }
  const ichidami = (j, c) => j.f === c.f && j.q[0] <= c.q && j.q[1] >= c.q && j.o[0] <= c.o && j.o[1] >= c.o;
  // toʻrtburchaklardan ekrandagi tanlov: i — asosiysi, a — Shift shu katakdan kengaytiradi
  function tanlov(R, i = 0, a) { const { f, q, o } = R[i], L = R.filter((r, j) => j !== i); return Object.assign({ t: 'katak', f, q: q[0], o: o[0], q1: q[1], o1: o[1] }, a ? { a } : {}, L.length ? { L } : {}); }
  const oraliqlar = (S, f, q) => QB.info(S, f, q).bays.length, xato = t => { throw new Error(t); }, oz = (e, K) => Object.fromEntries(K.filter(k => e[k] != null).map(k => [k, e[k]]));

  /* ---------- nusxa olish ---------- */
  function ol(S, M) {
    if (M.t === 'katak') { if (typeof UF !== 'undefined' && joylari(M).some(z => !UF.meniki(S, z.q[0]))) xato('Yuqori qavatlar fasadini hozir fasad tizimi chizadi, undagi bitta joy alohida nusxalanmaydi'); return BP.nusxaOl(S, M); } if (M.t === 'jihoz') return JZ.nusxaOl(S, M.ids); if (M.t === 'xona') return JZ.xonaNusxa(S, M.l, M.n);
    if (M.t === 'chiq') { const c = BP.chiqiq(S, M.f, M.o) || xato('Bu yerda oldinga chiqqan qism yoʻq'); return { t: 'chiq', nom: `${BP.mtr(c.d)} m chiqqan qism`, d: c.d, ust: c.ust, n: c.o1 - c.o0 + 1 }; }
    if (M.t === 'tomel') { const e = TM.el(S).find(z => z.id === M.id) || xato('Tomda bunday jihoz yoʻq'); return { t: 'tomel', nom: TM.EL[e.t].nom, e: { t: e.t, r: e.r || 0 } }; }
    if (M.t === 'zina') { const y = ZN.yad(S).find(z => z.id === M.id) || xato('Bunday zina yoʻq'); return { t: 'zina', nom: ZN.TUR[y.t].nom, e: oz(y, ZINA) }; }
    if (M.t === 'eshik') { const j = BP.eshikJoy(S, M.id) || xato('Bunday eshik yoʻq'), k = KN.edTuri(S, M.id); return { t: 'eshik', nom: `${KN.ED[k].nom} sozlamasi`, k, w: j.T.w, h: j.T.h }; }
    if (M.t === 'devor') { const w = BP.devor(S, M.id), k = w && KN.idTuri(w.type) || xato('Faqat xonalar orasidagi devor turidan nusxa olinadi'); return { t: 'devor', nom: `${KN.ID[k].nom} devor turi`, k }; }
    if (M.t === 'bino') return { t: 'bino', nom: 'Butun bino', S: BL.qoshsiz(S) };
    return xato('Avval nusxa olinadigan joyni bosing'); }
  const ZINA = ['t', 'r', 'en', 'yuk', 'sh', 'him', 'tc', 'ak'];
  // xotiradan oʻqilgan nusxa: begona yoki eskirgani tashlanadi
  function tekshir(x) { const s = (v, a, b) => typeof v === 'number' && v >= a && v <= b, e = x && x.e || {}, r4 = v => [0, 90, 180, 270].includes(v); if (!x) return null;
    if (x.t === 'katak') return BP.nusxaTekshir(x); if (x.t === 'jihoz' || x.t === 'xona') return JZ.nusxaTekshir(x);
    if (x.t === 'chiq') return s(x.d, 600, 6000) && CH.UST[x.ust] && s(x.n, 1, 99) ? { t: 'chiq', nom: `${BP.mtr(Math.round(x.d))} m chiqqan qism`, d: Math.round(x.d), ust: x.ust, n: Math.round(x.n) } : null;
    if (x.t === 'tomel') return TM.EL[e.t] ? { t: 'tomel', nom: TM.EL[e.t].nom, e: { t: e.t, r: e.r ? 90 : 0 } } : null;
    if (x.t === 'zina') { if (!ZN.TUR[e.t]) return null; const y = oz(e, ZINA), tog = { r: r4, en: v => s(v, 600, 3000), yuk: v => !!ZN.YUK[v], sh: v => !!ZN.SHAX[v], him: v => !!ZN.HIM[v], tc: v => v === 0, ak: v => v === 1 }; Object.keys(tog).forEach(k => { if (y[k] != null && !tog[k](y[k])) delete y[k]; }); return { t: 'zina', nom: ZN.TUR[e.t].nom, e: y }; }
    if (x.t === 'eshik') return KN.ED[x.k] && s(x.w, 600, 1800) && s(x.h, 1900, 2600) ? { t: 'eshik', nom: `${KN.ED[x.k].nom} sozlamasi`, k: x.k, w: x.w, h: x.h } : null;
    if (x.t === 'devor') return typeof x.k === 'string' && KN.ID[x.k] ? { t: 'devor', nom: `${KN.ID[x.k].nom} devor turi`, k: x.k } : null;
    if (x.t === 'bino') { const S = BL.sogmi(x.S); return S ? { t: 'bino', nom: String(x.nom || 'Butun bino').slice(0, 40), S: BL.qoshsiz(S) } : null; } return null; }

  /* ---------- qoʻyish: { L — amallar, sel(T) — qoʻyilgandan keyingi tanlov: undefined — tanlov oʻzgarmaydi } ---------- */
  const joylari = J => [{ f: J.f, q: J.q, o: J.o }].concat((J.L || []).map(z => ({ f: z.f || J.f, q: z.q, o: z.o })));
  function qoy(S, x, J) { const N = BP.nQ(S), bino = J.t === 'katak' || J.t === 'chiq', reja = !bino && J.l;
    if (x.t === 'katak' || x.t === 'chiq') { if (!bino) xato('Bu nusxa fasadga qoʻyiladi, binoda joyni bosing');
      if (J.t === 'chiq') { const c = BP.chiqiq(S, J.f, J.o) || xato('Bu yerda oldinga chiqqan qism yoʻq'); J = { t: 'katak', f: J.f, q: [1, 1], o: [c.o0, c.o1] }; }
      const Z = joylari(J), chet = z => { const n = oraliqlar(S, z.f, z.q[0]); return z.o || [1, n]; };
      if (x.t === 'chiq') { const P = Z.filter(z => z.q[0] === 1); if (!P.length) xato('Oldinga chiqqan qism faqat 1-qavatga qoʻyiladi'); const L = P.map(z => { const n = oraliqlar(S, z.f, 1), [a, b] = chet(z); return { a: 'chiqiq', f: z.f, o: [a, a === b ? Math.min(n, a + x.n - 1) : b], d: x.d, ust: x.ust }; }); return { L, sel: () => ({ t: 'chiq', f: L[0].f, o: L[0].o[0] }) }; }
      return { L: [Object.assign({ a: 'nusxa', f: J.f, q: J.q, o: J.o, x }, J.m ? { m: J.m } : {}, J.L && J.L.length ? { L: J.L } : {})], sel: T => tanlov(Z.map(z => { const [a, b] = chet(z), q1 = z.q[1] == null ? N : z.q[1]; if (a !== b || q1 !== z.q[0]) return { f: z.f, q: [z.q[0], q1], o: [a, b] };
        const q = x.ust ? [x.q0, N] : [q1, Math.min(N, q1 + x.h - 1)], n = oraliqlar(T, z.f, q[0]); return { f: z.f, q, o: x.tola ? [1, n] : [a, Math.min(n, a + x.w - 1)] }; })) }; } // bitta joyga qoʻyilsa, nusxa oʻz kattaligida tushadi
    if (x.t === 'jihoz') { if (!reja) xato('Bu nusxa rejada qoʻyiladi'); return { L: [Object.assign({ a: 'mebQ', l: J.l, x: J.x, y: J.y, J: x.J }, J.yon ? { yon: 1 } : {}, x.bir ? { bir: 1 } : {})], sel: T => { const B = new Set((S.meb || []).map(m => m.id)), I = T.meb.filter(m => !B.has(m.id)).map(m => m.id); return Object.assign({ t: 'jihoz', id: I[I.length - 1], q: J.q }, I.length > 1 ? { ids: I } : {}); } }; }
    if (x.t === 'xona') { if (!reja) xato('Bu nusxa rejada qoʻyiladi, xonani bosing'); const r = J.xona != null ? { n: J.xona } : JZ.xonalar(S, J.l).find(z => inPoly({ x: J.x, y: J.y }, z.poly)) || xato('Jihozlar qoʻyiladigan xonani bosing'); return { L: [{ a: 'mebX', l: J.l, xona: r.n, x }], sel: () => null }; }
    if (x.t === 'zina') { if (!reja) xato('Bu nusxa rejada qoʻyiladi'); return { L: [Object.assign({ a: 'zina+' }, x.e, { x: J.x, y: J.y, yaqin: 1 })], sel: T => ({ t: 'zina', id: T.yad[T.yad.length - 1].id, q: J.q }) }; }
    if (x.t === 'tomel') { if (bino || reja || J.x == null) xato('Bu nusxa tomga qoʻyiladi, tomni bosing'); return { L: [Object.assign({ a: 'tomel+' }, x.e, { x: J.x, y: J.y, yaqin: 1 })], sel: T => ({ t: 'tomel', id: T.tom.el[T.tom.el.length - 1].id }) }; }
    if (x.t === 'eshik') { if (J.t !== 'eshik') xato('Bu sozlama eshikka qoʻyiladi, rejada eshikni bosing'); return { L: [{ a: 'eshik', id: J.id, t: x.k, w: x.w, h: x.h }], sel: () => undefined }; }
    if (x.t === 'devor') { if (J.t !== 'devor') xato('Bu devor turi rejadagi devorga qoʻyiladi'); return { L: [{ a: 'devorT', id: J.id, t: x.k }], sel: () => undefined }; }
    return xato('Nusxa boʻsh, avval nusxa olinadigan joyni bosing'); }

  // yoniga takrorlash: katak — oʻngdagi oraliqqa, butun qavat — tepasiga, qolgani — yonidagi boʻsh joyga
  function yon(S, M) { const x = ol(S, M), N = BP.nQ(S);
    if (M.t === 'katak') { const Z = joylari(M).filter(z => z.f === M.f), q0 = Math.min(...Z.map(z => z.q[0])), q1 = Math.max(...Z.map(z => z.q[1] == null ? N : z.q[1])), n = oraliqlar(S, M.f, q0), o1 = Math.max(...Z.map(z => z.o ? z.o[1] : n)); if (x.tola) { if (q1 >= N) xato('Tepada qavat qolmadi'); return { x, J: { t: 'katak', f: M.f, q: [q1 + 1, q1 + 1], o: [1, 1] } }; } if (o1 >= n) xato('Oʻng tomonda joy qolmadi'); return { x, J: { t: 'katak', f: M.f, q: [q0, q0], o: [o1 + 1, o1 + 1] } }; }
    if (M.t === 'chiq') { const c = BP.chiqiq(S, M.f, M.o), n = oraliqlar(S, M.f, 1), B = new Set(BP.chiqlar(S, M.f).flatMap(z => Array.from({ length: z.o1 - z.o0 + 1 }, (_, i) => z.o0 + i))), ochiq = (a, k) => a >= 1 && a + x.n - 1 <= n && Array.from({ length: x.n + 2 * k }, (_, i) => a - k + i).every(o => !B.has(o)), O = Array.from({ length: n }, (_, i) => i + 1), o = O.filter(a => a > c.o1).concat(O.filter(a => a < c.o0).reverse()), a = o.find(a => ochiq(a, 1)) || o.find(a => ochiq(a, 0)); return a ? { x, J: { t: 'katak', f: M.f, q: [1, 1], o: [a, a] } } : xato('Bu fasadning 1-qavatida boʻsh joy qolmadi'); }
    if (M.t === 'jihoz') { const G = S.meb.filter(m => M.ids.includes(m.id)), Q = G.map(JZ.quti), x0 = Math.min(...Q.map(q => q.x0)), x1 = Math.max(...Q.map(q => q.x1)), y0 = Math.min(...Q.map(q => q.y0)), y1 = Math.max(...Q.map(q => q.y1)); return { x, J: { l: G[0].l, x: (x0 + x1) / 2, y: (y0 + y1) / 2, yon: 1 } }; }
    if (M.t === 'tomel') { const e = TM.el(S).find(z => z.id === M.id), b = TM.qutisi(e); return { x, J: { x: e.x + (b.x1 - b.x0) + 200, y: e.y } }; }
    if (M.t === 'zina') { const y = ZN.yad(S).find(z => z.id === M.id); return { x, J: { l: 'L2', x: y.x, y: y.y } }; }
    if (M.t === 'bino') xato('Butun bino yoniga takrorlanmaydi. Nusxasini Master rejadagi seksiyaga qoʻying');
    return xato(M.t === 'xona' ? 'Jihozlar nusxasini boshqa xonaga qoʻying' : `Sozlama nusxasini boshqa ${M.t === 'eshik' ? 'eshikka' : 'devorga'} qoʻying`); }
  return { toplash, kataklar, ichidami, tanlov, ol, tekshir, qoy, yon };
})();
