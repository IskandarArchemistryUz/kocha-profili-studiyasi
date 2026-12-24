/* Binoni balandligi boʻyicha qismlarga boʻlish: har qismning oʻz rejasi va oʻz konturi.
     S.qism = [5, 10] — 2- va 3-qism boshlanadigan qavatlar. Roʻyxat boʻlmasa, bino bitta qism. Qavat soni kamaysa, ortiqcha chegara va uning rejasi hisobga olinmaydi, lekin
       oʻchmaydi: qavat qaytsa, ular ham qaytadi. Fasad ham shu boʻlinishni oʻqiydi (karkas.js).
     S.rej  = [null | { el, meb, chek, ust, chet }, …] — S.qism bilan bir tartibda, shu qismning oʻz rejasi; null — pastdagi eng yaqin qism rejasi.
       el — rejaning andoza qavat (L2) elementlari. Koʻchirilgan devorlar oʻz id sida qoladi: fasad qoidalari shu nomlarga bogʻlangan; tashqi devorlari oʻz konturida;
       meb — jihozlari, chek — shu reja ichidagi pogʻonalar (chuqurligi oʻz konturidan, chekin.js), ust — pastki qismning ochilib qolgan usti: { C: 'yashil' },
       chet — fasad chetidagi boʻlaklar nomi (qirqilgan qavatdan koʻchirilganda fasad qoidasi oʻz xonasida qoladi).
   Oʻz rejasi bor qavatlarning modeli (model) asosiy loyihaga oʻxshaydi, faqat rejasi oʻzganiki: tub — asosiy loyiha, ci — konturi asosiy konturdan necha mm
   ichkarida (manfiy — osilib chiqqan). Chekingan qavat ham, oʻz rejasi ham bitta yoʻldan oʻqiladi: CK.qS(S, q) — qavat modeli, CK.chuq(S, q) — konturi.
   Tahrir mustaqil binoda bajariladi (alohida): devor, eshik, jihoz amallari qismlar haqida bilmaydi, natijasi shu qism rejasiga qaytib yoziladi. */
'use strict';
const QM = (() => {
  const TOM = ['K', 'H', 'O', 'C'], ENG = 5; // ENG — eng koʻp qism
  const asl = S => S.asl || S, tub = S => { const A = asl(S); return A.tub || A; }, clone = o => JSON.parse(JSON.stringify(o));

  /* ================= chegaralar ================= */
  const chegara = S => { const R = tub(S), n = R.M.levels.length; return (R.qism || []).filter(q => q > 1 && q <= n); };
  const qismlar = S => { const n = tub(S).M.levels.length, L = [1, ...chegara(S)]; return L.map((q, i) => [q, (L[i + 1] || n + 1) - 1]); }; // [[1, 4], [5, 9], [10, 15]]
  const raqami = (S, q) => 1 + chegara(S).filter(v => v <= q).length; // q-qavat nechanchi qismda (1 dan)
  // j-qism kimning rejasida: oʻziniki boʻlmasa, pastdagi eng yaqin oʻz rejasi bor qismniki; 1 — asosiy reja
  const manba = (S, j) => { const L = tub(S).rej || []; while (j > 1 && !L[j - 2]) j--; return Math.max(1, j); };
  const ozi = (S, q) => { const R = tub(S); return R.rej ? manba(R, raqami(R, q)) : 1; }; // q-qavat qaysi qism rejasida turibdi

  /* ================= qism modeli ================= */
  const TK = new WeakMap(), RK = new WeakMap();
  function rejaM(R, r) { let k = RK.get(r); if (!k || k.el !== R.M.el || k.lv !== R.M.levels) { const M = Object.assign({}, R.M, { el: R.M.el.filter(e => e.level !== 'L2').concat(r.el) }); if (r.chet) M.chet = r.chet; RK.set(r, k = { el: R.M.el, lv: R.M.levels, M }); } return k.M; } // reja oʻzgarmasa, xonalari qayta hisoblanmaydi
  function model(S, j) { const R = tub(S); if (j < 2) return R; let L = TK.get(R); if (!L) TK.set(R, L = []); if (L[j]) return L[j]; const r = R.rej[j - 2], T = Object.assign({}, R, { M: rejaM(R, r), meb: r.meb || [], tub: R, qj: j }), a = BP.bino(R), b = BP.bino({ M: T.M, ci: 1 }); ['qism', 'rej', 'bir', 'chek'].forEach(k => { delete T[k]; }); if (r.chek) T.chek = r.chek; T.ci = { K: a.yh - b.yh, H: b.yl - a.yl, O: a.xr - b.xr, C: b.xl - a.xl }; return L[j] = T; }
  const modelQ = (S, q) => { const A = asl(S), R = tub(S); if (q < 2 || !R.rej) return R; const j = ozi(R, q); return A.tub && A.qj === j ? A : model(R, j); }; // q-qavatning tahrirlanadigan modeli
  const qavatlar = S => { const A = asl(S), out = []; for (let q = 2; q <= A.M.levels.length; q++) if (modelQ(A, q) === A) out.push(q); return out; }; // shu rejadagi qavatlar

  /* ================= qism rejasi mustaqil bino sifatida: tahrir shunda bajariladi ================= */
  const AK = new WeakMap();
  function alohida(S, j) { const R = tub(S), r = R.rej[j - 2], k = AK.get(r); if (k && k.R === R) return k.D; const D = Object.assign({}, R, { bir: 1, M: rejaM(R, r), meb: r.meb || [], fas: {} }); ['qism', 'rej', 'chek', 'chiq', 'shakl', 'tik'].forEach(n => { delete D[n]; }); if (r.chek) D.chek = r.chek; Object.keys(R.fas).forEach(f => { const F = R.fas[f]; D.fas[f] = Object.assign({}, F, { walls: { L1: F.walls.L2 + 'b', L2: F.walls.L2 } }); }); D.osma = osma(model(R, j)); const N = OQ.birla(D); AK.set(r, { R, D: N }); return N; }
  function qaytar(S, j, D, x) { const R = tub(S), r = Object.assign({}, R.rej[j - 2], { el: D.M.el.filter(e => e.level === 'L2'), meb: (D.meb || []).filter(m => m.l === 'L2') }, x); if (D.chek) r.chek = D.chek; else delete r.chek; if (!r.meb.length) delete r.meb; const T = Object.assign({}, R, { rej: R.rej.map((z, i) => i === j - 2 ? r : z) }); if (D.M.seq > R.M.seq) T.M = seqQoy(R.M, D.M.seq); return T; }
  const seqQoy = (M, seq) => { const N = Object.assign({}, M, { seq }); ['L1', 'L2'].forEach(l => BP.xonaBer(N, l, BP.xonalar(M, l))); return N; }; // id lar hamma rejada bitta sanoqdan olinadi
  const nomi = (S, j) => { const g = qismlar(S)[j - 1]; return g ? CK.qavMatn(g) : j + '-qism'; };

  /* ================= shakl: har qismning oʻz konturi =================
     { a: 'chekin', f, q, d } hamma binoda bitta: q-qavatdan tepaga f tomoni asosiy konturdan d mm ichkarida, manfiy boʻlsa tashqarida turadi.
     Oʻz rejasi bor qismda kontur shu rejaning tashqi devoriga yoziladi, qolganida pogʻona qoidasi boʻlib qoladi (chekin.js). Osilib chiqish va pastki qismni kengaytirish qismni oʻzi ajratadi */
  const OSMA = 1800, ORA = 8400, mtr = v => BP.mtr(v), karkasli = S => !!S.kon && !!KN.TZ[KN.hol(S).tz].ustun; // OSMA — ustunsiz osilib chiqish chegarasi, ORA — yangi oʻqlar orasi shundan oshmaydi
  const TOMONI = { K: ['y', 1, 'yh'], H: ['y', 0, 'yl'], O: ['x', 1, 'xr'], C: ['x', 0, 'xl'] };
  function kengaytir(D, f, k) { const B = BP.bino(D), [t, oxir, n] = TOMONI[f], T = OQ.chetSur(Object.assign({}, D, { oq: { x: [['a', B.xl], ['b', B.xr]], y: [['a', B.yl], ['b', B.yh]] } }), t, !!oxir, B[n] + (oxir ? k : -k)), N = Object.assign({}, T); if (D.oq) N.oq = D.oq; else delete N.oq; return N; } // devor tashqariga suriladi, unga taqalganlari uzayadi
  function toraytir(D, f, k0) { const k = CK.ustiga(D, f, k0, 2), X = Object.assign({ K: 0, H: 0, O: 0, C: 0 }, { [f]: k }); if (CK.holat(D, X).some(h => h.minora)) throw new Error('Zina yoki lift shu tomonda turibdi, u hamma qavatda joyida qoladi'); const s = CK.sabab(D, X); if (s) throw new Error(s.charAt(0).toUpperCase() + s.slice(1)); const M = CK.modeli(D, X), N = Object.assign({}, D, { M }); N.meb = CK.mebel(D, Object.assign({}, N, { asl: D, ci: X, kr: X })); return { D: N, k }; }
  const pogona = (D, f, k) => { if (!D.chek) return D; const E = CK.pogonalar(D); if (E[f]) E[f] = E[f].map(p => Object.assign({}, p, { d: p.d + k })); return CK.qoy(D, E); }; // kontur surilganda ichidagi pogʻona oʻz joyida qoladi
  // osma: qavat modeli pastdagi qavatlardan har tomonda qancha osilib chiqqan (mm). Ustunlar chekkada emas, eng ichkaridagi pastki qavat devorida turadi
  const NOL = { K: 0, H: 0, O: 0, C: 0 }, OK = new WeakMap(), tagi = (S, q, f) => { const R = tub(S); let v = 0; for (let i = 2; i < q; i++) v = Math.max(v, CK.chuq(R, i)[f]); return v; };
  function osma(S) { if (S.osma) return S.osma; const A = asl(S); if (!A.qj) return NOL; let o = OK.get(A); if (!o) { const q0 = tub(A).qism[A.qj - 2]; OK.set(A, o = {}); TOM.forEach(f => { o[f] = Math.max(0, tagi(A, q0, f) - A.ci[f]); }); } return o; }
  function konturQoy(S, j, f, d, ust) { const q0 = S.qism[j - 2], A = model(S, j), P = tagi(S, q0, f), c0 = A.ci[f], v = d == null ? c0 : d, nom = `${nomi(S, j)}: ${(S.fas[f].nom || f).toLowerCase()} tomoni`; let T = S;
    if (P - v > OSMA) throw new Error(`${nom} pastdagi qavatdan koʻpi bilan ${mtr(OSMA)} m osilib chiqadi`); if (P - v > 0 && !karkasli(S)) throw new Error('Yuk koʻtaruvchi devorli binoda yuqori qavat osilib chiqmaydi: avval konstruksiyani karkasga oʻtkazing');
    if (Math.abs(v - c0) >= 1) { const D = alohida(S, j), k = v - c0; let x, X = {}; try { if (k < 0) x = { D: kengaytir(D, f, -k), k }; else { x = toraytir(D, f, k); X = { chet: x.D.M.chet }; } } catch (e) { throw new Error(`${nom} surilmaydi. ${e.message}`); } T = qaytar(S, j, pogona(x.D, f, -x.k), X); }
    if (ust) { if (!BP.UST[ust]) throw new Error('Ustida terrasa, yashil tom yoki oddiy tom boʻladi'); const r = T.rej[j - 2]; T = Object.assign({}, T, { rej: T.rej.map(z => z === r ? Object.assign({}, r, { ust: Object.assign({}, r.ust, { [f]: ust }) }) : z) }); } return T; }
  const bolimQoy = (S, q) => { let T = S; if (!chegara(T).includes(q)) T = chegaraQoy(T, chegara(T).concat(q)); const j = raqami(T, q); return { T: T.rej && T.rej[j - 2] ? T : ajrat(T, j), j }; }; // q-qavatdan boshlanadigan qism, oʻz rejasi bilan
  function asosQoy(S, f, d) { // pastki qism kengayadi, tepadagi qismlar joyida qoladi
    if (d === 0) return S; if (!(d < 0)) throw new Error('Pastki qismni kichraytirish uchun chetki oʻqni suring yoki oling'); if (!S.qism) throw new Error('Avval binoni qismlarga boʻling: shunda faqat pastki qavatlar kengayadi'); let T = S.rej && S.rej[0] ? S : ajrat(S, 2); const [t, oxir, n] = TOMONI[f], m = Math.max(1, Math.ceil(-d / ORA)); if (!T.oq) return kengaytir(T, f, -d);
    const v0 = BP.bino(T)[n]; for (let i = 1; i <= m; i++) T = OQ.apply(T, { a: 'oq+', t, v: Math.round(v0 + (oxir ? -d : d) * i / m) }); return T; }
  function shakl(S, op) { const n = BP.nQ(S); if (op.a === 'chekin-') return joyiga(S, op); if (op.t) return tayyor(S, op); if (op.d && typeof op.d === 'object') return TOM.filter(f => op.d[f] != null).reduce((T, f) => shakl(T, Object.assign({}, op, { f, d: op.d[f] })), S);
    const f = op.f || 'K', q = Math.round(+(Array.isArray(op.q) ? op.q[0] : op.q)), d = op.d == null || op.d === '' ? null : Math.round(+op.d / 10) * 10; if (!S.fas[f] || !(q >= 1 && q <= n) || op.d === '' || d != null && !isFinite(d)) return CK.apply(S, op); if (q === 1 && d != null && (d < 0 || S.qism)) return asosQoy(S, f, d);
    const j = ozi(S, q), boshi = j > 1 && S.qism[j - 2] === q; if (boshi) return konturQoy(S, j, f, d, op.ust); if (j === 1 && !(d < 0)) return CK.apply(S, op); const c = j > 1 ? model(S, j).ci[f] : 0; if (j > 1 && (d == null || d >= c)) return qaytar(S, j, CK.apply(alohida(S, j), Object.assign({}, op, { q }, d == null ? {} : { d: d - c })));
    const x = bolimQoy(S, q); return konturQoy(x.T, x.j, f, d, op.ust); }
  /* ---------- yoziladigan va ushlab tortiladigan masofa ----------
     Qismning oʻz konturi pastdagi qavatga nisbatan oʻlchanadi: ichkarida yoki osilib chiqqan. Qism ichidagi pogʻona oʻz konturidan */
  const kir = (S, f, q) => { const R = tub(S), j = ozi(R, q), A = model(R, j), D = alohida(R, j), ich = (CK.pogonalar(D)[f] || []).some(p => p.q <= q); return { R, j, D, ich, c0: A.ci[f], q0: R.qism[j - 2] }; };
  const past = k => { const P1 = CK.chuq(k.R, k.q0 - 1)[k.f]; return { P1, v: k.c0 - P1, chiqadi: OSMA - (tagi(k.R, k.q0, k.f) - P1) }; }; // P1 — pastdagi qavat, v — undan necha mm ichkarida (manfiy — osilgan), chiqadi — koʻpi bilan qancha osiladi
  const ichkariga = (k, v) => CK.joylar(k.D, k.f, 2).filter(d => !CK.holat(k.D, Object.assign({}, NOL, { [k.f]: d })).some(h => h.minora)).map(d => v + d); // devori yana qayergacha kira oladi
  const olchov = (R0, c) => Object.assign({}, R0, { T: R0.T.map(t => Object.assign({}, t, { c: t.c + c })) });
  function olchR(S, f, q) { const k = Object.assign(kir(S, f, q), { f }); if (k.ich) return olchov(CK.olchR(k.D, f, q), k.c0); const { P1, v, chiqadi } = past(k), F = (k.R.fas[f].nom || f).toLowerCase(), op = { a: 'chekin', f, q: k.q0 }, nom = `${nomi(k.R, k.j)}, ${F} tomoni necha metr`; if (v < 0) return { n: `${nom} osilib chiqqan`, v: -v, bir: 'm', a: 0, b: chiqadi, T: [{ op, m: 'd', k: -1, c: P1 }] };
    const J = ichkariga(k, v); return { n: `${nom} ichkarida`, v, bir: 'm', a: karkasli(k.R) ? -chiqadi : 0, b: J.length ? J[J.length - 1] : v, q: 100, T: [{ op, m: 'd', k: 1, c: P1 }] }; }
  const osilish = (q0, d, op) => { const x = Math.max(-OSMA, Math.round(d / 100) * 100); return { op: op(x), d: x, matn: `${q0}-qavatdan tepasi ${mtr(-x)} m osilib chiqadi` + (d < -OSMA - 150 ? ', eng koʻpi shu' : '') }; };
  function tortish(S, f, q) { const k = Object.assign(kir(S, f, q), { f }); if (k.ich) { const T = CK.tortish(k.D, f, q), sur = o => o && Object.assign({}, o, { d: (o.d || 0) + k.c0 }); return Object.assign({}, T, { R: olchR(S, f, q), op: d => sur(T.op(d)), hisob: d => { const r = T.hisob(d); return Object.assign({}, r, { op: sur(r.op) }); } }); }
    const { P1, v, chiqadi } = past(k), op = d => ({ a: 'chekin', f, q: k.q0, d: P1 + d }), J0 = ichkariga(k, v), erkin = [0, ...Array.from({ length: Math.max(0, Math.ceil((v - CK.KAM) / 100)) }, (_, i) => CK.KAM + i * 100)], osma = karkasli(k.R) ? Array.from({ length: Math.floor(chiqadi / 100) }, (_, i) => (i + 1) * -100).reverse() : [], J = [...osma, ...erkin, ...(v ? [v] : []), ...J0]; // toʻxtaydigan joylari
    return { f, q: k.q0, v, J, R: olchR(S, f, q), op, hisob(d) { let y = J.reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a); if (Math.abs(d) < 150) y = 0; const eng = d > J[J.length - 1] + 150 || d < J[0] - 150; return { op: y === v ? null : op(y), d: y, matn: `${nomi(k.R, k.j)}: ` + (y ? `${mtr(Math.abs(y))} m ${y < 0 ? 'osilib chiqadi' : 'ichkarida'}` : 'pastdagi qavat bilan tekis') + (eng ? ', eng koʻpi shu' : '') }; } }; }
  // hamma qism pastdagisi bilan tekis boʻladi
  function joyiga(S, op) { if (!S.rej) return CK.apply(S, op); let T = S, ozg = false; const F = op.f ? [op.f] : TOM; if (S.chek && (!op.f || CK.pogonalar(S)[op.f])) { T = CK.apply(T, op); ozg = true; } S.rej.forEach((r, i) => { if (!r) return; const j = i + 2; if (r.chek && (!op.f || r.chek.some(c => c.d[op.f]))) { T = qaytar(T, j, CK.apply(alohida(T, j), op)); ozg = true; } F.forEach(f => { if (!T.fas[f] || Math.abs(model(T, j).ci[f]) < 1) return; T = konturQoy(T, j, f, 0); ozg = true; }); }); if (!ozg) throw new Error('Ichkariga olingan qavat yoʻq'); return T; }
  // tayyor shakllar (penthaus, pogʻona …) eng tepadagi qismning oʻz rejasiga tushadi
  function tayyor(S, op) { const j = ozi(S, BP.nQ(S)); if (j < 2) return CK.apply(S, op); const D = alohida(S, j), T = CK.apply(D, op), n = BP.nQ(S), q0 = S.qism[j - 2]; if ((T.chek || []).some(c => c.q[0] <= q0)) throw new Error(`Tepa qism bu shaklga pastlik qiladi: unda ${n - q0 + 1} qavat bor`); const N = qaytar(S, j, T); if (T.M.levels !== D.M.levels) N.M = Object.assign({}, N.M, { levels: T.M.levels }); if (T.tik) N.tik = T.tik; N.shakl = T.shakl; return N; }
  // oʻqlar surilganda hamma reja birga koʻchadi: f — eski joydan yangisiga
  const nuqtalar = (S, k) => (S.rej || []).filter(Boolean).flatMap(r => r.el.filter(e => e.cat === 'wall').flatMap(e => [e.a['d' + k], e.b['d' + k]]));
  function surilt(S, T, k, f) { if (!S.rej) return; const dk = 'd' + k, suq = p => { p[dk] = Math.round(f(p[dk])); }; T.rej.forEach(r => { if (!r) return; const M = { el: clone(r.el) }; r.el.forEach(e => { if (e.cat !== 'door') return; const h = M.el.find(w => w.id === e.host), g = BP.pos(M, h), u = V.unit(V.sub(g.b, g.a)), a = Object.assign({}, g.a), c = V.add(g.a, V.mul(u, e.s)); a[k] = Math.round(f(a[k])); c[k] = f(c[k]); e.s = Math.round(V.len(V.sub(c, a))); }); r.el.forEach(e => { if (e.cat === 'wall') { suq(e.a); suq(e.b); } else if (e.cat === 'zone') suq(e.p); }); (r.meb || []).forEach(m => { m[k] = Math.round(f(m[k])); }); }); }

  /* ================= amallar =================
     { a: 'qism', q: [5, 10] } — chegaralar, [] — bitta qism; { a: 'qismR', j, oz: 1 | 0 } — j-qism oʻz rejasida yoki pastdagisi bilan umumiy;
     reja amallari { a: 'devor+', …, qism: j } — shu qism rejasida (oʻz rejasi boʻlmasa, umumiy rejada) */
  const REJA = /^(devor[+-]?|devorT|eshik[+-]?|xona|xonaNom|meb.*)$/, tegishli = op => /^qismR?$/.test(op.a || '') || REJA.test(op.a || '') && !!op.qism; // fasadT amalidagi qism — chegaralar roʻyxati, uni fasad oʻzi oʻqiydi
  function chegaraQoy(S, L) { if (!Array.isArray(L)) throw new Error('Bino qismlari: har qism boshlanadigan qavat yoziladi'); const n = BP.nQ(S), Q = [...new Set(L.map(Number))].sort((a, b) => a - b); if (Q.some(v => !Number.isInteger(v) || v < 2)) throw new Error('Yangi qism 2-qavatdan yoki undan yuqoridan boshlanadi'); if (Q.some(v => v > n)) throw new Error(`Bino ${n} qavatli, qism undan yuqoridan boshlanmaydi`); if (Q.length >= ENG) throw new Error(`Bino koʻpi bilan ${ENG} ta qismga boʻlinadi`);
    return Q.join() === (S.qism || []).join() ? S : joylashtir(S, Q); }
  /* rejalar yangi chegaralarga koʻchadi: joyida qolgan chegara oʻz rejasi bilan qoladi, surilgani (olingan chegaraga eng yaqin yangi chegara) rejasini olib ketadi.
     Olingan qismning rejasida turgan tepadagi qism oʻsha rejani oʻzida saqlaydi: koʻrinishi oʻzgarmaydi */
  function joylashtir(S, Q) { const Q0 = S.qism || [], T = Object.assign({}, S); if (Q.length) T.qism = Q; else delete T.qism; delete T.rej; if (!S.rej) return T; const L = Q.map(() => null), eski = Q.map(q => Q0.indexOf(q)), ketgan = Q0.map((q, i) => i).filter(i => !eski.includes(i));
    ketgan.map(i => Q.map((q, k) => ({ i, k, d: Math.abs(q - Q0[i]) })).filter(z => eski[z.k] < 0)).flat().sort((a, b) => a.d - b.d).forEach(z => { if (eski[z.k] >= 0 || eski.includes(z.i)) return; const chap = eski.slice(0, z.k).filter(v => v >= 0), ong = eski.slice(z.k + 1).filter(v => v >= 0); if (chap.every(v => v < z.i) && ong.every(v => v > z.i)) eski[z.k] = z.i; });
    eski.forEach((i, k) => { if (i < 0) return; const m = manba(S, i + 2); if (S.rej[i]) L[k] = S.rej[i]; else if (m > 1 && !eski.slice(0, k).includes(m - 2)) L[k] = S.rej[m - 2]; }); if (L.some(Boolean)) T.rej = L; return T; }
  // koʻrinib turgan reja shu qismning oʻziniki boʻladi: devor, eshik, xona nomi, jihoz va pogʻonalari nusxa olinadi
  function ajrat(S, j) { const q0 = S.qism[j - 2], A = modelQ(S, q0), D = CK.ichki(A, q0), qirq = TOM.some(f => D[f]), Q = CK.qS(S, q0), r = { el: clone(Q.M.el.filter(e => e.level === 'L2')) }, meb = clone((Q.meb || []).filter(m => m.l === 'L2')); if (meb.length) r.meb = meb.map((m, i) => Object.assign(m, { id: 'm' + (i + 1) })); if (Q.M.chet) r.chet = clone(Q.M.chet);
    const E = (A.chek || []).filter(c => c.q[0] > q0).map(c => ({ q: c.q, d: Object.fromEntries(TOM.filter(f => (c.d[f] || 0) > D[f]).map(f => [f, c.d[f] - D[f]])), ust: c.ust })).filter(c => Object.keys(c.d).length); if (E.length) r.chek = clone(E); return Object.assign({}, S, { rej: S.qism.map((q, i) => i === j - 2 ? r : (S.rej || [])[i] || null) }); }
  function rejaQoy(S, op) { const j = Math.round(+op.j), n = qismlar(S).length; if (!(j >= 1 && j <= n)) throw new Error('Bunday qism yoʻq'); if (j === 1) throw new Error('Eng pastki qismning rejasi asosiy reja, u doim bor'); const bor = !!(S.rej && S.rej[j - 2]); if (!op.oz === !bor) return S; if (op.oz) return ajrat(S, j); const L = S.rej.map((r, i) => i === j - 2 ? null : r), T = Object.assign({}, S, { rej: L }); if (!L.some(Boolean)) delete T.rej; return pogonaMos(T, S.qism[j - 2]); }
  // qism umumiy rejaga qaytdi: oldingi pogʻonasi shu rejaga sigʻsa, yana ishlaydi, sigʻmasa qism pastdagisi bilan tekis boʻladi
  function pogonaMos(T, q0) { const j = ozi(T, q0), D = j > 1 ? alohida(T, j) : T; if (!D.chek) return T; try { CK.tekshirib(D); return T; } catch (e) { const E = CK.pogonalar(D); TOM.forEach(f => { if (E[f]) E[f] = E[f].filter(p => p.q < q0); }); const N = CK.qoy(D, E); return j > 1 ? qaytar(T, j, N) : N; } }
  function apply(S, op) { if (op.a === 'qism') return chegaraQoy(S, op.q); if (op.a === 'qismR') return rejaQoy(S, op);
    const j0 = Math.round(+op.qism), op1 = Object.assign({}, op); delete op1.qism; if (!(j0 >= 1 && j0 <= qismlar(S).length)) throw new Error('Bunday qism yoʻq'); const j = manba(S, j0); if (j < 2 || !REJA.test(op.a)) return BP.apply(S, op1);
    const D = alohida(S, j), T = BP.apply(D, op1); if (T === D) return S; if (JSON.stringify(T.yad || 0) !== JSON.stringify(D.yad || 0)) throw new Error('Zina va lift hamma qavatda bir joyda turadi: ularni surish uchun umumiy rejaga oʻting'); return qaytar(S, j, T); }
  // qavat rejasiga tegishli amal qaysi qism rejasiga tushishi yoziladi; q berilmasa, S ning oʻzi qavat modeli
  const belgila = (S, q, op) => { const j = op.qism || !REJA.test(op.a || '') ? 0 : q == null ? asl(S).qj || 0 : ozi(S, q); return j > 1 ? Object.assign({}, op, { qism: j }) : op; };
  // j-reja qaysi qavatlarda turibdi: tepadagi qismning oʻz rejasi boʻlmasa, u ham shu rejada
  const rejaNomi = (S, j) => { const G = qismlar(S).filter((g, i) => manba(S, i + 1) === j); return G.length ? CK.qavMatn([G[0][0], G[G.length - 1][1]]) : nomi(S, j); };
  function soz(S, op, T, bir) { const R = tub(S), B = T && tub(T); // bir — amalning oʻz matni (model.js)
    if (op.a === 'qismR') return `${nomi(R, op.j)} ${op.oz ? 'oʻz rejasini oldi' : 'pastdagi qism rejasiga qaytdi'}`;
    if (op.a === 'qism') { const Q = [...new Set((op.q || []).map(v => Math.round(+v)))].sort((a, b) => a - b), E = chegara(R), F = Q.map((v, i) => i).filter(i => Q[i] !== E[i]); if (!Q.length) return 'Qismlar olib tashlandi'; if (Q.length === E.length && F.length === 1) return `Qism chegarasi: ${E[F[0]]} → ${Q[F[0]]}-qavat`; const N = qismlar(Object.assign({}, R, { qism: Q })); return `Bino ${N.length} qismga boʻlindi: ${N.map(g => g[0] === g[1] ? g[0] : g.join('–')).join(', ')}`; }
    const j = manba(R, Math.round(+op.qism)), op1 = Object.assign({}, op); delete op1.qism; if (j < 2) return bir(R, op1, B); const m = bir(model(R, j), op1, B && B.rej && B.rej[j - 2] ? model(B, j) : undefined); return `${rejaNomi(R, j)}${m.includes(': ') ? ',' : ':'} ${m.charAt(0).toLowerCase()}${m.slice(1)}`; }
  // har amaldan keyin: tepa qism ortiqcha osilib qolmaydi, zina va lift har rejada oʻz xonasiga sigʻadi
  function tekshir(T, S0) { if (!T.rej) return T; const Q = chegara(T), L = T.rej.slice(0, Q.length);
    Q.forEach((q, i) => { const D = CK.chuq(T, q), f = TOM.find(z => T.fas[z] && tagi(T, q, z) - D[z] > OSMA + 1); if (f) throw new Error(`${nomi(T, i + 2)} ${(T.fas[f].nom || f).toLowerCase()} tomonda ${mtr(tagi(T, q, f) - D[f])} m osilib qoladi, koʻpi bilan ${mtr(OSMA)} m boʻladi`); });
    if (T.yad !== S0.yad || T.rej !== S0.rej || T.M.levels.length !== S0.M.levels.length) L.forEach((r, i) => { if (!r || !(T.yad || []).length) return; const A = model(T, i + 2); T.yad.forEach(y => { const x = ZN.xonasi(A, y); if (!x || !ZN.sigadi(x, ZN.quti(T, y))) throw new Error(`${nomi(T, i + 2)}: ${ZN.nomi(y).toLowerCase()} bu rejada xonaga sigʻmaydi`); }); }); return T; }

  return { ENG, OSMA, tub, qismlar, raqami, manba, ozi, model, modelQ, qavatlar, alohida, nomi, karkasli, osma, osilish, olchR, tortish, shakl, nuqtalar, surilt, tegishli, belgila, rejaNomi, soz, apply, qoy: chegaraQoy, tekshir };
})();
