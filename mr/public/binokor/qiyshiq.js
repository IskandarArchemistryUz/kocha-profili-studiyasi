/* Qiyshiq burchakli bino: toʻrtburchakning yon uchi (oʻng yoki chap) qiya chiziq bilan kesiladi. Bino bitta yaxlit model boʻlib qoladi.
   Kesilgan joyda yangi fasad paydo boʻladi, u boshqalari kabi S.fas da turadi: Q — oʻng uchida, R — chap uchida.
   Kesik butun yon devorni egallasa, oʻsha yon fasad (O yoki C) yoʻqoladi va bino trapetsiya yoki parallelogramm boʻladi.
   Alohida belgi saqlanmaydi: shaklni devorlarning oʻzi aytadi, oʻqlar surilsa kesik ham birga yuradi.
   Amallar: qiya { t: 'KO' | 'HO' | 'KC' | 'HC', x, y } — qaysi burchak va kesikning uzunlik hamda en boʻylab oʻlchami (mm); qiya- { u: 'O' | 'C' } — uch yana toʻgʻri. */
'use strict';
const QSH = (() => {
  const KAM = 1000, QOLSIN = 5000, CHIZIQ = 3000, YON = 3000, m = v => BP.mtr(v), KALIT = { O: 'Q', C: 'R' }, UCHI = { Q: 'O', R: 'C' };
  const bor = S => !!(S && S.fas && (S.fas.Q || S.fas.R)), KH = new WeakMap(), qiyami = f => f === 'Q' || f === 'R';
  /* kesiklar: { O, C }, har biri { t, x, y, toliq, a, b } — a, b qiya devor oʻqining uchlari (kontur yoʻnalishida), toliq — yon devor qolmagan */
  function kesiklar(S) { if (!bor(S)) return null; let K = KH.get(S.M); if (K && K.fas === S.fas) return K.k; const B = BP.bino(S), k = {}; Object.keys(UCHI).forEach(f => { const w = S.fas[f] && S.M.el.find(e => e.id === S.fas[f].walls.L2); if (!w) return; const { a, b } = BP.pos(S.M, w), u = UCHI[f], koch = u === 'O' ? b.x < a.x : a.x > b.x;
      k[u] = { t: (koch ? 'K' : 'H') + u, x: Math.abs(a.x - b.x), y: Math.abs(a.y - b.y), toliq: Math.abs(a.y - b.y) > B.yh - B.yl - 2, a, b }; }); KH.set(S.M, { fas: S.fas, k }); return k; }
  const tartib = S => { const k = kesiklar(S), L = ['K']; if (k.O && k.O.t === 'KO') L.push('Q'); L.push('O'); if (k.O && k.O.t === 'HO') L.push('Q'); L.push('H'); if (k.C && k.C.t === 'HC') L.push('R'); L.push('C'); if (k.C && k.C.t === 'KC') L.push('R'); return L.filter(f => S.fas[f]); }; // fasadlar kontur boʻylab
  // qiya chiziqning yarim tekisligi: ichkarida n·p <= w (d — devor oʻqidan tashqariga)
  const yarim = (k, d = 0) => { const l = Math.hypot(k.b.x - k.a.x, k.b.y - k.a.y), n = { x: (k.b.y - k.a.y) / l, y: -(k.b.x - k.a.x) / l }; return { n, w: n.x * k.a.x + n.y * k.a.y + d, l }; };
  const yarimlar = (S, d) => Object.values(kesiklar(S) || {}).map(k => yarim(k, d));
  const ichida = (S, x, y, tol = 1) => yarimlar(S, tol).every(h => h.n.x * x + h.n.y * y <= h.w);

  const uchlari = (B, t, x, y) => { const O = t[1] === 'O', K = t[0] === 'K', X = O ? B.xr : B.xl, X1 = O ? B.xr - x : B.xl + x, Y = K ? B.yh : B.yl, Y1 = K ? B.yh - y : B.yl + y, uz = { x: X1, y: Y }, en = { x: X, y: Y1 }; return { uz, en, a: t === 'KO' || t === 'HC' ? en : uz, b: t === 'KO' || t === 'HC' ? uz : en }; }; // uz — uzun fasaddagi, en — yon devordagi uchi
  function rad(B, k) { const L = B.xr - B.xl, H = B.yh - B.yl; if (k.x < KAM - 1 || k.y < KAM - 1 || Math.hypot(k.x, k.y) < CHIZIQ - 1) throw new Error(`Qiya devor kamida ${m(CHIZIQ)} m, kesik esa har tomonga kamida ${m(KAM)} m boʻladi`); if (L - k.x < QOLSIN - 1) throw new Error(`Qisqargan fasadda kamida ${m(QOLSIN)} m qolishi kerak`); if (k.y < H - 2 && H - k.y < YON - 1) throw new Error(`Yon devordan kamida ${m(YON)} m qolsin yoki u butunlay qiya boʻlsin`); }

  function kes(S, op) { if (LSH.bor(S)) S = LSH.apply(S, { a: 'burchak-' }); if (!S.oq) throw new Error('Bu loyihada oʻqlar yoʻq: qiya devorni oʻqlardan boshlangan loyihada yasang'); if (S.qism || S.rej || S.chek) throw new Error('Avval qism va pogʻonalarni olib tashlang, keyin burchakni kesing'); const t = /^[KH][OC]$/.test(op.t) ? op.t : 'KO', u = t[1], f = KALIT[u]; let T = togrila(S, u); const B = BP.bino(T), H = B.yh - B.yl;
    let x = op.x == null ? Math.min(6000, (B.xr - B.xl) * .25) : +op.x, y = op.y == null ? H : +op.y; if (!isFinite(x) || !isFinite(y)) throw new Error('Kesikning oʻlchami metrda, son bilan yoziladi'); if (y > H - YON) y = y > H - YON / 2 ? H : H - YON; /* ingichka yon devor qolmaydi */ x = Math.round(x); y = Math.round(y); rad(B, { x, y }); const P = uchlari(B, t, x, y), k = yarim(P), toliq = y > H - 2;
    const boshqa = (kesiklar(T) || {})[u === 'O' ? 'C' : 'O']; if (boshqa && boshqa.t[0] === t[0] && B.xr - B.xl - x - boshqa.x < QOLSIN) throw new Error(`Qisqargan fasadda kamida ${m(QOLSIN)} m qolishi kerak`);
    const tash = (px, py, d = 0) => k.n.x * px + k.n.y * py > k.w + d, z = (T.yad || []).find(a => { const q = ZN.quti(T, a); return [[q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]].some(p => tash(...p, -150)); }); if (z) throw new Error(`Kesiladigan joyda ${ZN.lift && ZN.lift(z) ? 'lift' : 'zina'} turibdi: avval uni suring`);
    const M = Object.assign({}, T.M, { el: [] }), W = T.M.el, ket = new Set(), siljish = new Map(), tashqi = new Set(Object.values(T.fas).flatMap(F => [F.walls.L1, F.walls.L2]));
    W.forEach(e => { if (e.cat === 'zone') { const p = resolve(T.M, e.p); if (!tash(p.x, p.y, -300)) M.el.push(e); return; } if (e.cat !== 'wall' || tashqi.has(e.id)) { M.el.push(e); return; }
      const { a, b } = BP.pos(T.M, e), da = k.n.x * a.x + k.n.y * a.y - k.w, db = k.n.x * b.x + k.n.y * b.y - k.w; if (da <= 0 && db <= 0) { M.el.push(e); return; } if (da > -300 && db > -300) { ket.add(e.id); return; }
      const s = da / (da - db), p = freeAt(Math.round(a.x + (b.x - a.x) * s), Math.round(a.y + (b.y - a.y) * s)), N = Object.assign({}, e); if (da > 0) { N.a = p; siljish.set(e.id, Math.hypot(b.x - a.x, b.y - a.y) * s); } else N.b = p; M.el.push(N); });
    M.el = M.el.filter(e => !ket.has(e.host)).map(e => siljish.has(e.host) ? Object.assign({}, e, { s: Math.round(e.s - siljish.get(e.host)) }) : e).filter(e => { if (e.cat !== 'door') return true; const h = M.el.find(w => w.id === e.host), g = h && BP.pos(M, h); return !g || e.s > 300 && e.s < V.len(V.sub(g.b, g.a)) - 300; });
    const fas = Object.assign({}, T.fas), L = T.bir ? ['L2'] : ['L1', 'L2'], id = {}, A = T.fas[u], uzun = t[0];
    L.forEach(l => { const uch = (g, n, p) => { const i = M.el.findIndex(e => e.id === T.fas[g].walls[l]); M.el[i] = Object.assign({}, M.el[i], { [n]: freeAt(p.x, p.y) }); }; uch(uzun, t === 'KO' || t === 'HC' ? 'a' : 'b', P.uz); if (toliq) { const j = A.walls[l]; M.el = M.el.filter(e => e.id !== j && e.host !== j); } else uch(u, t === 'KO' || t === 'HC' ? 'b' : 'a', P.en);
      id[l] = add(M, { cat: 'wall', type: 'T400', a: freeAt(P.a.x, P.a.y), b: freeAt(P.b.x, P.b.y), ref: 'c', h: null, level: l }).id; });
    const G = T.fas[uzun], F = JSON.parse(JSON.stringify(G)), umumiy = q => q.filter(r => r.o == null); fas[f] = { nom: 'Qiya yon', walls: { L1: T.bir ? id.L2 + 'b' : id.L1, L2: id.L2 }, mod: G.mod, q: umumiy(F.q) }; if (!fas[f].q.length) fas[f].q = [{ q: [1, null], k: 'deraza' }]; if (F.x && umumiy(F.x).length) fas[f].x = umumiy(F.x); if (toliq) { fas[f].asl = A; delete fas[u]; }
    const R = Object.assign({}, T, { M, fas }); if (R.meb) R.meb = R.meb.filter(b => !tash(b.x, b.y, -400)); return OQ.birla(R); }

  function togrila(S, u) { const k = (kesiklar(S) || {})[u]; if (!k) return S; const f = KALIT[u], F = S.fas[f], B = BP.bino(S), ich = new Set(Object.values(F.walls)), M = Object.assign({}, S.M, { el: S.M.el.filter(e => !ich.has(e.id) && !ich.has(e.host)) }), fas = Object.assign({}, S.fas), X = u === 'O' ? B.xr : B.xl, Y = k.t[0] === 'K' ? B.yh : B.yl, bosh = k.t === 'KO' || k.t === 'HC'; delete fas[f];
    (S.bir ? ['L2'] : ['L1', 'L2']).forEach(l => { const uch = (g, n, p) => { const i = M.el.findIndex(e => e.id === fas[g].walls[l]); if (i >= 0) M.el[i] = Object.assign({}, M.el[i], { [n]: freeAt(...p) }); }; uch(k.t[0], bosh ? 'a' : 'b', [X, Y]); if (!k.toliq) { uch(u, bosh ? 'b' : 'a', [X, Y]); return; }
      const [a, b] = u === 'O' ? [B.yl, B.yh] : [B.yh, B.yl], w = add(M, { cat: 'wall', type: 'T400', a: freeAt(X, a), b: freeAt(X, b), ref: 'c', h: null, level: l }); if (!fas[u]) { fas[u] = Object.assign({ nom: u === 'O' ? 'Oʻng yon' : 'Chap yon', mod: F.mod, q: [{ q: [1, null], k: 'devor' }] }, F.asl, { walls: {} }); } fas[u].walls[l] = w.id; });
    if (S.bir && k.toliq) fas[u].walls.L1 = fas[u].walls.L2 + 'b'; return OQ.birla(Object.assign({}, S, { M, fas })); }

  // fasadga qaralganda ekranning oʻngi va tashqari tomoni: [x, y, x, y]
  const qarash = (S, f) => { const { u } = BP.fasInfo(S, f, 'L2'); return [-u.x, -u.y, u.y, -u.x]; };
  // [a, b] — toʻgʻri chiziqning (p — oʻzgarmas oʻqi, v — oʻrni) bino ichidagi boʻlagi
  function boylab(S, p, v, a, b, d = 0) { yarimlar(S, d).forEach(({ n, w }) => { const k = p === 'x' ? n.y : n.x, c = w - (p === 'x' ? n.x : n.y) * v; if (Math.abs(k) < 1e-9) { if (c < 0) b = a; } else if (k > 0) b = Math.min(b, c / k); else a = Math.max(a, c / k); }); return b > a ? [a, b] : null; }

  /* ---------- tom ---------- */
  const T200 = 200, konturi = (S, d) => QB.kontur(QB.halqa(S, BP.nQ(S)).R, d), burchaklari = P => P.filter((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 1; });
  const quti = S => { const P = konturi(S, T200), X = P.map(p => p.x), Y = P.map(p => p.y); return { x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }; }; // tashqi yuzning chegarasi: oʻtkir burchak oʻqdan uzoqroq chiqadi
  const uzaytma = S => { const k = kesiklar(S); return k && { O: k.O && k.O.toliq ? 6 : 0, C: k.C && k.C.toliq ? 6 : 0 }; };
  // tom qiya chiziq boʻylab qirqiladi. Toʻrt tomonga tushadigan tomda qiya devorga ham oʻz nishabi tushadi
  function tomi(S, Q) { if (!bor(S)) return Q; const { t, W, F, e } = Q, H = yarimlar(S, T200), kes = L => H.reduce((r, h) => TM.kes(r, h.n.x, h.n.y, h.w + e), L), k = t.t === 'zmans' ? [Math.tan(t.bur * Math.PI / 180), 0] : t.t === 'tort' ? [t.h / (Math.min(W.x1 - W.x0, W.y1 - W.y0) / 2), 0] : t.t === 'yarim' ? [t.h / ((W.y1 - W.y0) / 2), t.h * .52] : t.t === 'mansard' ? [2.6, 0] : null;
    if (!k) return Object.assign({}, Q, { F: F.map(f => { const P = kes(f.P), z = P.length === f.P.length && P.every((p, i) => p === f.P[i]); return Object.assign({}, f, { P: TM.toza(P) }, z ? {} : { kesik: true }); }).filter(f => f.P.length > 2 && TM.maydon(f.P) > 3000) });
    const L = F.map(f => f.T), tur = F.map(f => f.t || null), q = (g, z) => H.forEach(h => { L.push([z + g * h.w, -g * h.n.x, -g * h.n.y]); tur.push(null); }); q(...k); if (t.t === 'mansard') { const h1 = t.h * .7, d = h1 / 2.6, k2 = (t.h - h1) / (Math.min(W.x1 - W.x0, W.y1 - W.y0) / 2 - d); q(k2, h1 - k2 * d); }
    return Object.assign({}, Q, { F: TM.ostki(kes(TM.burchakli(Q.D)), L, tur) }); }
  const YON4 = { K: ['y', 'y1', 1], H: ['y', 'y0', -1], O: ['x', 'x1', 1], C: ['x', 'x0', -1] };
  function tomoni(S, W, f) { if (YON4[f]) { const [p, k, s] = YON4[f], j = p === 'y' ? boylab(S, 'y', W[k], W.x0, W.x1, T200) : boylab(S, 'x', W[k], W.y0, W.y1, T200); return { p, v: W[k], s, a: j[0], b: j[1] }; }
    const I = QB.info(S, f, BP.nQ(S)), h = yarim(kesiklar(S)[UCHI[f]], T200), H = konturi(S, T200).map(p => [p.x * h.n.x + p.y * h.n.y, p.x * I.u.x + p.y * I.u.y]).filter(p => Math.abs(p[0] - h.w) < 2).map(p => p[1]); return { p: 'q', v: h.w, s: 1, a: Math.min(...H), b: Math.max(...H), u: I.u, n: h.n }; }
  const cheti = (S, a, b, e) => { if (!bor(S)) return null; const h = yarimlar(S, T200).find(({ n, w }) => [w, w + e].some(c => [a, b].every(p => Math.abs(p[0] * n.x + p[1] * n.y - c) < 1))); return h ? h.n : null; }; // qirra qiya devor ustidami
  const tasma = (S, e) => { const t = konturi(S, T200 + e), i = konturi(S, T200), J = t.map((p, k) => k).filter(k => burchaklari(t).includes(t[k])); return J.map(k => ({ t: t[k], i: i[k] })); };
  const yolak = (S, x0, x1, y0, y1, d) => { const L = [y0, y1].map(y => boylab(S, 'y', y, x0, x1, -d)); if (!L[0] || !L[1]) return null; const a = Math.max(L[0][0], L[1][0]), b = Math.min(L[0][1], L[1][1]); return b - a > 600 ? [a, b] : null; };
  const tashda = (S, b, d) => bor(S) && [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].some(p => !ichida(S, ...p, -d));

  /* ---------- fasad konstruktori ----------
     Konstruktor faqat toʻrt tomonli binoni biladi. Har fasad uchun oʻsha devori oʻz oʻrnida turgan toʻrtburchak loyiha yasaladi (qiya devorda u oʻngga yoki chapga burilgan holda):
     [{ S, f — binoning fasadi, g — shu loyihadagi kaliti, joy(x, y) — binodagi oʻrni, yon(x, y) — yoʻnalishi, mm }]. Ortiqcha tomonlari qirqimda yoʻqoladi (UF.tashqi) */
  function qutilar(S) { const B = BP.bino(S), D = B.yh - B.yl, T = tartib(S), boylik = T.map(f => { const { a, b } = BP.fasInfo(S, f, 'L2'); return Math.hypot(b.x - a.x, b.y - a.y) + 2 * T200; }), davr = { P: boylik.reduce((s, l) => s + l, 0), eni: B.xr - B.xl + 2 * T200 }, ZB = Object.fromEntries(zonalar(S).map(z => [z.f, [z.ka, z.kb]])); const R = T.map((f, nf) => { const g = UCHI[f] || f, qy = qiyami(f), M = Object.assign({}, S.M, { el: S.M.el.slice() }), W = S.fas[f].walls, w0 = S.M.el.find(e => e.id === W.L2), { a, b } = BP.pos(S.M, w0), len = Math.hypot(b.x - a.x, b.y - a.y); let X0 = B.xl, X1 = B.xr, Y0 = B.yl, Y1 = B.yh, ich = null, joy = (x, y) => [x, y], yon = joy;
      if (f === 'K' || f === 'H') { X0 = Math.min(a.x, b.x); X1 = Math.max(a.x, b.x); } else if (!qy) { Y0 = Math.min(a.y, b.y); Y1 = Math.max(a.y, b.y); } else { const s = g === 'O' ? 1 : -1, ux = (b.x - a.x) / len, uy = (b.y - a.y) / len; X0 = 0; X1 = D; Y0 = 0; Y1 = len; const X = s > 0 ? X1 : X0, Y = s > 0 ? Y0 : Y1; // u (0, s) ga, tashqari tomon (s, 0) ga oʻtadi
        yon = (x, y) => [ux * s * y + uy * s * x, uy * s * y - ux * s * x]; joy = (x, y) => { const p = yon(x - X, y - Y); return [a.x + p[0], a.y + p[1]]; }; ich = p => { const c = s * ((p.x - a.x) * ux + (p.y - a.y) * uy), d = s * ((p.x - a.x) * uy - (p.y - a.y) * ux); return [X + d, Y + c]; }; }
      const eski = new Set(Object.values(S.fas).flatMap(F => Object.values(F.walls))), oz = new Set(Object.values(W)); M.el = M.el.filter(e => !(eski.has(e.id) && !oz.has(e.id)) && !(e.host && eski.has(e.host) && !oz.has(e.host)) && (!qy || oz.has(e.id) || oz.has(e.host) || e.cat === 'wall' && [e.a, e.b].some(p => { const c = resolve(S.M, p); return Math.abs((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / len < 260; }))).map(e => { if (!qy || oz.has(e.id) || e.cat !== 'wall') return e; const { a: p, b: r } = BP.pos(S.M, e); return Object.assign({}, e, { a: freeAt(...ich(p)), b: freeAt(...ich(r)) }); }); // qiya devorga tiralgan ichki devorlar ham birga buriladi: oraliqlar bir xil boʻlinsin
      const U = { K: [[X1, Y1], [X0, Y1]], C: [[X0, Y1], [X0, Y0]], H: [[X0, Y0], [X1, Y0]], O: [[X1, Y0], [X1, Y1]] }, fas = {}; ['K', 'O', 'H', 'C'].forEach(k => { if (k === g) { fas[k] = S.fas[f]; if (qy) oz.forEach(id => { const i = M.el.findIndex(e => e.id === id); if (i >= 0) M.el[i] = Object.assign({}, M.el[i], { a: freeAt(...U[k][0]), b: freeAt(...U[k][1]) }); }); return; }
        const id = {}; (S.bir ? ['L2'] : ['L1', 'L2']).forEach(l => { id[l] = add(M, { cat: 'wall', type: 'T400', a: freeAt(...U[k][0]), b: freeAt(...U[k][1]), ref: 'c', h: null, level: l }).id; }); fas[k] = Object.assign({}, S.fas[k] || S.fas[f], { walls: { L1: S.bir ? id.L2 + 'b' : id.L1, L2: id.L2 } }); });
      const en = X1 - X0 + 2 * T200, ch = Y1 - Y0 + 2 * T200, s = boylik.slice(0, nf).reduce((s, l) => s + l, 0), e = { K: 0, O: en, H: en + ch, C: 2 * en + ch }[g]; // toʻlqin butun kontur boʻylab bitta: fasad oʻz joyidan boshlanadi, shunda burchakda uzilmaydi
      return { S: Object.assign({}, OQ.birla(Object.assign({}, S, { M, fas })), qy ? { oq: null } : {}, { davr: Object.assign({ s, e, l: boylik[nf], g, uz: Math.round(4000 * Math.max(...ZB[f])) + 300, k: [ZB[f][1], ZB[f][0]], bino: S, oldin: () => R[(nf + R.length - 1) % R.length].S }, davr) }), f, g, joy, yon }; }); return R; }
  // har fasadning zonasi: rejadagi nuqta qaysi devor chizigʻiga yaqin boʻlsa, oʻshaniki. { n, w } — tashqi yuz tekisligi, a, b — uchlari
  function zonalar(S) { const L = tartib(S).map(f => { const { a, b } = BP.fasInfo(S, f, 'L2'), l = Math.hypot(b.x - a.x, b.y - a.y), n = { x: (b.y - a.y) / l, y: -(b.x - a.x) / l }; return { f, n, w: n.x * a.x + n.y * a.y + T200, u: { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, a, l }; });
    const QOSH = (L, p, z) => L.find(o => o !== z && [0, o.l].some(t => Math.hypot(o.a.x + o.u.x * t - p.x, o.a.y + o.u.y * t - p.y) < 5)); // shu uchidagi qoʻshni fasad
    return L.map(z => { const uch = N => Math.tan(Math.acos(Math.max(-1, Math.min(1, z.n.x * N.n.x + z.n.y * N.n.y))) / 2); return Object.assign({}, z, { x0: Math.min(z.a.x, z.a.x + z.u.x * z.l) / 1000, x1: Math.max(z.a.x, z.a.x + z.u.x * z.l) / 1000, ichida: L.filter(o => o !== z).map(o => { const A = z.n.x - o.n.x, B = z.n.y - o.n.y, l = Math.hypot(A, B); return [A / l, B / l, (z.w - o.w) / l]; }), ka: uch(QOSH(L, z.a, z)), kb: uch(QOSH(L, { x: z.a.x + z.u.x * z.l, y: z.a.y + z.u.y * z.l }, z)) }); }); }

  const AMAL = /^qiya-?$/, apply = (S, op) => op.a === 'qiya' ? kes(S, op) : ['O', 'C'].filter(u => !op.u || op.u === u).reduce(togrila, S);
  const HALI = 'Qiyshiq binoda bu andoza, qism, L shakli va karkas fasad hali ishlamaydi: avval burchagini toʻgʻrilang';
  // Tayyor andoza kesikni butunlay yutib yuborsa, qisman bajarib qo‘ymaymiz.
  function sigadi(S, D) {
    for (const k of Object.values(kesiklar(S))) {
      const q = 1 - (D[k.t[0]] || 0) / k.y - (D[k.t[1]] || 0) / k.x
        - (k.toliq ? (D[k.t[0] === 'K' ? 'H' : 'K'] || 0) / k.y : 0);
      if (q * Math.hypot(k.x, k.y) < CHIZIQ - 1 || q * Math.min(k.x, k.y) < KAM - 1) return false;
    }
    return true;
  }
  const hali = (S, op) => {
    if (!bor(S) && !LSH.bor(S)) return;
    const mosEmas = op.a === 'chekin' && bor(S) && op.t && CK.TAYYOR[op.t]?.L(BP.nQ(S)).some(([f, q, d]) => q >= CK.quyi(S) && !sigadi(S, { [f]: d }));
    if (mosEmas || op.a === 'qism' && op.q?.length || op.a === 'fasadT' && op.r?.uslub === 'karkas') throw new Error(bor(S) ? HALI : LSH.HALI);
  }; // sabab bitta gapda aytiladi, «xonalar joylashuvi yoʻl bermaydi» deb chalgʻitilmaydi
  function tekshir(T, S) { if (T === S || !bor(T)) return T; if (LSH.bor(T) || T.qism || T.uf && T.uf.uslub === 'karkas') throw new Error(HALI); if (!S || S.M !== T.M) { const B = BP.bino(T); Object.values(kesiklar(T)).forEach(k => rad(B, k)); } return T; }
  const soz = (S, op) => op.a === 'qiya-' ? 'Burchak yana toʻgʻri' : bor(S) ? 'Qiya devor oʻzgardi' : 'Bino uchi qiya kesildi';
  return { sigadi, bor, kesiklar, tartib, yarim, yarimlar, boylab, qarash, quti, uzaytma, qutilar, zonalar, tomi, tomoni, cheti, tasma, yolak, tashda, ichida, qiyami, apply, hali, tekshir, soz, AMAL, KAM, QOLSIN, CHIZIQ, YON };
})();
