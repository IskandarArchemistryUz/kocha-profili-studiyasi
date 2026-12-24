/* Master reja binosi Binokorda.
   Master reja binoni oʻz tilida yuboradi (core/binokor.ts, BkPaket): asosiy oʻqlar, 1-qavat va tipik qavat xonadonlari, yoʻlak, zina va liftlar.
   Bu fayl undan Binokor loyihasini yasaydi (yasa), Master rejada keyin oʻzgargan oʻlcham va qavatni saqlangan loyihaga moslaydi (moslash) va qaytadigan yengil natijani tayyorlaydi (natija).
   Oxirgi almashuv yozuvi (belgi) — Master reja binoni qanday bilishi: oʻlchami, qavatlari, chetining oʻrni va shu holatning izi (iz).
   Tipik qavat rejasi (reja) faqat Binokorda oʻzgargan boʻlsa qaytadi: r0 — Master rejadan kelgan rejaning izi.
   Paketdagi oʻlchamlar binoning tashqi yuzasidan, Binokorda esa devor oʻqidan: orasi QT (200 mm). Bu yerda ekran yoʻq, hammasi sof hisob. */
'use strict';
const MRU = (() => {
  const QT = 200, KAM = 900, NOM = { savdo: 'Doʻkon', ombor: 'Ombor', texnik: 'Texnik xona', velo: 'Velosiped va kolyaska', zal: 'Umumiy zal', tozalash: 'Tozalash anjomlari' }, yax = (v, q = 10) => Math.round(v / q) * q;

  /* ================= chiziqlar =================
     Xona chetlari yaqin oʻqqa yopishadi (generator ularni 5 sm gacha farq bilan beradi), qolganlari oʻzaro yigʻiladi */
  function chiziqlar(V, oq, uz) {
    const T = [0, uz]; oq.forEach(v => { if (T.every(t => Math.abs(t - v) >= (t === 0 || t === uz ? KAM + QT : KAM))) T.push(v); }); T.sort((a, b) => a - b);
    const yaqin = v => { const t = T.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); return Math.abs(t - v) <= (t === 0 || t === uz ? 300 : 160) ? t : null; }, G = [];
    [...new Set(V)].filter(v => yaqin(v) == null).sort((a, b) => a - b).forEach(v => { const g = G[G.length - 1]; if (g && v - g[g.length - 1] <= 120 && v - g[0] <= 250) g.push(v); else G.push([v]); });
    const orta = G.map(g => yax((g[0] + g[g.length - 1]) / 2)), joyi = v => { const t = yaqin(v); if (t != null) return t; const i = G.findIndex(g => v >= g[0] && v <= g[g.length - 1]); return i < 0 ? v : orta[i]; };
    return { T, joyi, C: [...new Set([...T, ...orta])].sort((a, b) => a - b) }; }

  /* ================= bitta qavat: kataklar, xonalar, devorlar ================= */
  const ichida = (P, x, y) => { let s = false; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) s = !s; }); return s; };
  function kataklar(q, X, Y) { // har katakka egasi: k3 — kvartira yoki xona, z0 — zina, y — yoʻlak. Lift yoʻlakda turadi: shaxtasi oʻz devori bilan keladi
    const nx = X.C.length - 1, ny = Y.C.length - 1, moyil = r => r.map(([x, y]) => [X.joyi(x), Y.joyi(y)]), E = [...q.xona.map((z, i) => ['k' + i, moyil(z.r)]), ...q.zina.map((r, i) => ['z' + i, moyil(r)]), ...q.lift.map(l => ['y', moyil(l.r)]), ...q.yol.map(r => ['y', moyil(r)])];
    const K = Array.from({ length: nx }, (v, i) => Array.from({ length: ny }, (w, j) => { const x = (X.C[i] + X.C[i + 1]) / 2, y = (Y.C[j] + Y.C[j + 1]) / 2, e = E.find(([, P]) => ichida(P, x, y)); return e ? e[0] : null; }));
    const yon = (i, j) => [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < ny).map(([a, b]) => K[a][b]).filter(Boolean), tur = 'yzk';
    for (let n = 0; n < nx + ny; n++) { const N = []; K.forEach((L, i) => L.forEach((v, j) => { if (v) return; const y = yon(i, j).sort((a, b) => tur.indexOf(a[0]) - tur.indexOf(b[0]))[0]; if (y) N.push([i, j, y]); })); if (!N.length) break; N.forEach(([i, j, y]) => { K[i][j] = y; }); }
    // yoʻlakning 0,7 m dan tor choʻntagi yonidagi zina yoki xonaga qoʻshiladi: u yerdan odam oʻtmaydi
    const tor = (i, j, dx) => { let a = dx ? i : j, b = a; const v = k => dx ? K[k] && K[k][j] : K[i][k]; while (v(a - 1) === 'y') a--; while (v(b + 1) === 'y') b++; const C = dx ? X.C : Y.C; if (C[b + 1] - C[a] >= 700) return null; return [v(a - 1), v(b + 1)].filter(Boolean).sort((p, r) => 'zky'.indexOf(p[0]) - 'zky'.indexOf(r[0])); };
    const N = []; K.forEach((L, i) => L.forEach((v, j) => { if (v !== 'y') return; const y = [...(tor(i, j, 1) || []), ...(tor(i, j, 0) || [])].sort((p, r) => 'zk'.indexOf(p[0]) - 'zk'.indexOf(r[0])).find(p => p[0] === 'z' || p[0] === 'k' && q.xona[+p.slice(1)].t !== 'kv'); if (y) N.push([i, j, y]); })); N.forEach(([i, j, y]) => { K[i][j] = y; });
    return K; }
  const yol = v => v === 'y' || v === 'p', quti = (K, X, Y, e) => { let a = 1e9, b = -1, c = 1e9, d = -1; K.forEach((L, i) => L.forEach((v, j) => { if (v !== e) return; a = Math.min(a, i); b = Math.max(b, i); c = Math.min(c, j); d = Math.max(d, j); })); return b < 0 ? null : { i0: a, i1: b, j0: c, j1: d, x0: X.C[a], x1: X.C[b + 1], y0: Y.C[c], y1: Y.C[d + 1] }; };
  // tomon: zinaning yoʻlakka ochiladigan cheti — U (tepa), P (past), C (chap), O (oʻng). Avval kalta tomonlari, keyin uzunlari
  const TOMON = { U: [0, -1], O: [1, 0], P: [0, 1], C: [-1, 0] };
  function oldi(K, X, Y, B) { const uz = { U: 0, P: 0, C: 0, O: 0 }; for (let i = B.i0; i <= B.i1; i++) { const l = X.C[i + 1] - X.C[i]; if (B.j0 && yol(K[i][B.j0 - 1])) uz.U += l; if (yol(K[i][B.j1 + 1])) uz.P += l; } for (let j = B.j0; j <= B.j1; j++) { const l = Y.C[j + 1] - Y.C[j]; if (B.i0 && yol(K[B.i0 - 1][j])) uz.C += l; if (K[B.i1 + 1] && yol(K[B.i1 + 1][j])) uz.O += l; }
    const tik = B.y1 - B.y0 >= B.x1 - B.x0, L = tik ? ['U', 'P', 'C', 'O'] : ['C', 'O', 'U', 'P'], a = L.slice(0, 2).sort((p, r) => uz[r] - uz[p])[0], b = L.slice(2).sort((p, r) => uz[r] - uz[p])[0]; return uz[a] >= 700 ? a : uz[b] >= 700 ? b : null; }
  /* Zina oldidagi yoʻlak boʻlagi zinaxonaga qoʻshiladi (yaqin oʻqqacha, 1,7 m dan koʻp emas): pogʻona oldida turadigan joy kerak.
     Qolgan yoʻlak uzilib qolmasligi va zina unga tegib turishi shart */
  function zinaxona(K, X, Y, e) { const B = quti(K, X, Y, e); if (!B) return null; const t = oldi(K, X, Y, B); if (!t) return { B, t: null }; const [dx, dy] = TOMON[t], C = dx ? X : Y, chet = dx > 0 ? B.i1 + 1 : dx < 0 ? B.i0 - 1 : dy > 0 ? B.j1 + 1 : B.j0 - 1, qad = dx || dy, boshi = C.C[qad > 0 ? chet : chet + 1];
    let eng = null; for (let k = chet; k >= 0 && k < C.C.length - 1; k += qad) { const c = C.C[qad > 0 ? k + 1 : k], uz = Math.abs(c - boshi); if (uz > 1700) break; const L = []; for (let m = dx ? B.j0 : B.i0; m <= (dx ? B.j1 : B.i1); m++) for (let n = chet; n !== k + qad; n += qad) L.push(dx ? [n, m] : [m, n]); if (L.some(([i, j]) => K[i][j] !== 'y')) break; if (C.T.includes(c)) eng = { L, uz }; }
    if (!eng) return { B, t }; const N = K.map(l => l.slice()); eng.L.forEach(([i, j]) => { N[i][j] = e; }); const B1 = quti(N, X, Y, e); if (yolaklar(N).length > yolaklar(K).length || oldi(N, X, Y, B1) !== t) return { B, t }; eng.L.forEach(([i, j]) => { K[i][j] = e; }); return { B: B1, t }; }
  /* 1-qavat tipik qavatga moslanadi: zinaxona ikkalasida bitta joyda; tepasida xonadon bor yoʻlak esa koʻchadan kirish xolli (p) —
     ogʻzida eshikli yuk koʻtaruvchi devor turadi va tepadagi devor shunga tayanadi */
  function birinchi(K1, K2, X, Y) { K1.forEach((L, i) => L.forEach((v, j) => { const u = K2[i][j]; if (u[0] === 'z') { if (v === 'y' || v[0] === 'z') L[j] = u; } else if (v[0] === 'z') L[j] = 'y'; else if (v === 'y' && u[0] === 'k') L[j] = 'p'; }));
    bolaklar(K1).filter(b => b.e === 'p').forEach(b => { const I = b.C.map(c => c[0]), J = b.C.map(c => c[1]); if (Math.min(X.C[Math.max(...I) + 1] - X.C[Math.min(...I)], Y.C[Math.max(...J) + 1] - Y.C[Math.min(...J)]) < 1200) b.C.forEach(([i, j]) => { K1[i][j] = 'y'; }); }); return K1; }
  function yolaklar(K) { return bolaklar(K).filter(b => b.e === 'y'); }
  function bolaklar(K) { const kor = K.map(L => L.map(() => 0)), R = []; K.forEach((L, i) => L.forEach((e, j) => { if (kor[i][j]) return; const Q = [[i, j]], C = []; kor[i][j] = 1; while (Q.length) { const [a, b] = Q.pop(); C.push([a, b]); [[a - 1, b], [a + 1, b], [a, b - 1], [a, b + 1]].forEach(([c, d]) => { if (K[c] && K[c][d] === e && !kor[c][d]) { kor[c][d] = 1; Q.push([c, d]); } }); } R.push({ e, C }); })); return R; }

  // ikki katak orasidagi devor turi: xonadon, zina va yoʻlak orasida yuk koʻtaruvchi, xizmat xonalari orasida toʻsiq
  const turi = (q, a, b) => { const xiz = e => e[0] === 'k' && !['kv', 'savdo'].includes(q.xona[+e.slice(1)].t), ikki = [a, b]; return ikki.some(e => e[0] === 'z') || !ikki.some(xiz) ? 'M200' : ikki.some(e => e[0] === 'k' && q.xona[+e.slice(1)].t === 'kv') ? 'M200' : 'P120'; };
  function devorlar(q, K, X, Y) { const W = [], nx = K.length, ny = K[0].length, yig = (tik, c, L) => { let b = null; L.forEach(([t, a, z]) => { if (b && t === b.t && Math.abs(a - b.z) < 1) { b.z = z; return; } if (b && b.t) W.push({ tik, c, a: b.a, b: b.z, t: b.t }); b = { t, a, z }; }); if (b && b.t) W.push({ tik, c, a: b.a, b: b.z, t: b.t }); };
    for (let i = 1; i < nx; i++) yig(true, X.C[i], Array.from({ length: ny }, (v, j) => [K[i - 1][j] === K[i][j] ? null : turi(q, K[i - 1][j], K[i][j]), Y.C[j], Y.C[j + 1]])); for (let j = 1; j < ny; j++) yig(false, Y.C[j], Array.from({ length: nx }, (v, i) => [K[i][j - 1] === K[i][j] ? null : turi(q, K[i][j - 1], K[i][j]), X.C[i], X.C[i + 1]])); return W; }
  // xonaning yoʻlak (yoki berilgan egasi) bilan umumiy devor boʻlaklari, uzunidan kaltasiga: [x, y — oʻrtasi, uzunligi]
  function tutash(K, X, Y, e, qarshi) { const R = []; const qosh = (tik, c, a, b) => { const r = R.find(z => z.tik === tik && z.c === c && Math.abs(z.b - a) < 1); if (r) r.b = b; else R.push({ tik, c, a, b }); }; for (let i = 1; i < K.length; i++) K[i].forEach((v, j) => { const w = K[i - 1][j]; if (v === e && qarshi(w) || w === e && qarshi(v)) qosh(true, X.C[i], Y.C[j], Y.C[j + 1]); }); for (let j = 1; j < K[0].length; j++) K.forEach((L, i) => { const v = L[j], w = L[j - 1]; if (v === e && qarshi(w) || w === e && qarshi(v)) qosh(false, Y.C[j], X.C[i], X.C[i + 1]); }); return R.sort((p, r) => r.b - r.a - (p.b - p.a)).map(z => z.tik ? [z.c, (z.a + z.b) / 2, z.b - z.a] : [(z.a + z.b) / 2, z.c, z.b - z.a]); }

  /* ================= paketdan loyiha ================= */
  const DZ = { klassik: { w: 1600, h: 1500, sill: 900 }, kvadrat: { w: 1200, h: 1200, sill: 1000 }, fransuz: { w: 1300, h: 2200, sill: 150 }, ravoq: { w: 1500, h: 1700, sill: 800 }, lenta: { w: 2400, h: 1400, sill: 900 }, panorama: { w: 2400, h: 2300, sill: 150 } };
  // qatordagi seksiyada qoʻshni tegib turgan yon tomonlar: u yerda deraza, balkon va fasad boʻrtmasi boʻlmaydi (S.qosh)
  const yonlar = p => ['O', 'C'].filter(f => p.tut && p.tut[f]), yonida = (S, Q) => { const T = Object.assign({}, S); if (Q.length) T.qosh = Q; else delete T.qosh; return T; };
  const yasa = p => yonida(yasa0(p), yonlar(p));
  function yasa0(p) { const q2 = p.q && p.q.L2, q1 = p.q && p.q.L1, H = [q2, q1].filter(Boolean), nuq = H.flatMap(q => [...q.xona.map(z => z.r), ...q.yol, ...q.zina, ...q.lift.map(l => l.r)]).flat();
    const X = chiziqlar(nuq.map(v => v[0]), p.ox, p.L), Y = chiziqlar(nuq.map(v => v[1]), p.oy, p.B), ax = (v, uz) => v <= 0 ? 0 : v >= uz ? uz - 2 * QT : v - QT, gx = v => ax(v, p.L), gy = v => ax(v, p.B);
    const oraliq = T => T.slice(1).map((v, i) => v - T[i]), O = { x: oraliq((X.T.length > 2 || q2 ? X.T : bol(p.L)).map(gx)), y: oraliq((Y.T.length > 2 || q2 ? Y.T : bol(p.B)).map(gy)), qavat: p.n, h1: p.h1, h: p.h, tz: p.kar ? 'karkas_devor' : 'devor', bir: q2 ? 0 : 1, chet: 1, kirish: 'H' };
    if (!q2) return bezak(OQ.yasa(O), p);
    const K2 = kataklar(q2, X, Y), Z2 = q2.zina.map((r, i) => zinaxona(K2, X, Y, 'z' + i)), K1 = birinchi(kataklar(q1 || q2, X, Y), K2, X, Y), L = { L2: { q: q2, K: K2, Z: Z2 }, L1: { q: q1 || q2, K: K1, Z: q2.zina.map((r, i) => { const B = quti(K1, X, Y, 'z' + i); return B && { B, t: oldi(K1, X, Y, B) }; }) } };
    Object.keys(L).forEach(l => { const { q, K } = L[l], W = devorlar(q, K, X, Y), shaxta = ([i, j]) => q.lift.some(f => ichida(f.r, (X.C[i] + X.C[i + 1]) / 2, (Y.C[j] + Y.C[j + 1]) / 2)); L[l].W = W; L[l].nom = bolaklar(K).map(b => { const c = b.C.reduce((m, [i, j]) => { const s = (X.C[i + 1] - X.C[i]) * (Y.C[j + 1] - Y.C[j]) * (shaxta([i, j]) ? .01 : 1); return s > m.s ? { s, i, j } : m; }, { s: 0 }), z = b.e[0] === 'k' ? q.xona[+b.e.slice(1)] : null; return [gx((X.C[c.i] + X.C[c.i + 1]) / 2), gy((Y.C[c.j] + Y.C[c.j + 1]) / 2), b.e === 'y' ? 'Yoʻlak' : b.e === 'p' ? 'Kirish xolli' : b.e[0] === 'z' ? 'Zina' : z.t === 'kv' ? `${z.n || 1} xonali kvartira` : NOM[z.t] || 'Xona']; }); });
    // 1-qavat devori tepadagi yuk koʻtaruvchi devor bilan bir chiziqda boʻlsa, u ham yuk koʻtaradi
    L.L1.W.forEach(w => { if (L.L2.W.some(v => v.t === 'M200' && v.tik === w.tik && v.c === w.c && Math.min(v.b, w.b) - Math.max(v.a, w.a) > .5 * (w.b - w.a))) w.t = 'M200'; });
    const jadval = l => ({ W: L[l].W.map(w => w.tik ? [gx(w.c), gy(w.a), gx(w.c), gy(w.b), w.t] : [gx(w.a), gy(w.c), gx(w.b), gy(w.c), w.t]), Z: L[l].nom });
    let S = OQ.yasa(Object.assign(O, { L1: jadval('L1'), L2: jadval('L2'), kirish: null }));
    ['L1', 'L2'].forEach(l => { const { q, K, Z } = L[l]; const qoy = (N, w) => { for (const [x, y] of N) { const d = OQ.devorda(S, l, gx(x), gy(y), 300); if (!d) continue; for (const k of w) try { S = OQ.apply(S, { a: 'eshik+', id: d.e.id, s: d.s, w: k }); return true; } catch (e) { /* keyingi joy */ } } return false; };
      Z.forEach((z, i) => { if (!z) return; const T = tutash(K, X, Y, 'z' + i, yol), old = z.t && T.filter(([x, y]) => z.t === 'U' ? y === z.B.y0 : z.t === 'P' ? y === z.B.y1 : z.t === 'C' ? x === z.B.x0 : x === z.B.x1); qoy([...(old || []), ...T], [1000, 800]); });
      if (l === 'L1') bolaklar(K).filter(b => b.e === 'p').forEach(b => { const N = K.map((L, i) => L.map((v, j) => b.C.some(c => c[0] === i && c[1] === j) ? 'b' : v)), T = tutash(N, X, Y, 'b', v => v === 'y'); if (T.length) qoy(T, T[0][2] >= 2400 ? [1600, 1000, 800] : [1000, 800]); });
      q.xona.forEach((x, i) => { if (x.t === 'savdo' && fasadga(K, 'k' + i)) return; const T = tutash(K, X, Y, 'k' + i, yol), N = x.e && T.length ? [[X.joyi(x.e[0]), Y.joyi(x.e[1])]] : []; if (!qoy([...N, ...T], x.t === 'kv' ? [1000, 800] : [800, 700]) && !T.length) qoy(tutash(K, X, Y, 'k' + i, v => v[0] === 'k'), [800, 700]); }); });
    S = zinalar(S, L.L2, X, Y, gx, gy, p); S = fasad(S, p, L.L1, X, Y, gx, gy); return bezak(S, p); }
  const bol = uz => { const n = Math.max(1, Math.round((uz - 2 * QT) / 6000)); return Array.from({ length: n + 1 }, (v, i) => i === n ? uz : i ? QT + yax((uz - 2 * QT) * i / n, 100) : 0); };
  const fasadga = (K, e) => { const n = K[0].length - 1; return K.some((L, i) => L[n] === e || L[0] === e || (!i || i === K.length - 1) && L.includes(e)); };

  /* ---------- zina va liftlar ---------- */
  const ORQA = { U: 180, P: 0, C: 90, O: 270 }; // zinaning orqasi eshigiga teskari tomonga qaraydi
  function zinalar(S, { q, Z }, X, Y, gx, gy, p) { const qosh = y => { S = Object.assign({}, S, { yad: S.yad.concat(y) }); }, id = () => 'Z' + (S.yad.length + 1);
    Z.forEach(z => { if (!z) return; const t = z.t || (z.B.y1 - z.B.y0 >= z.B.x1 - z.B.x0 ? 'U' : 'C'), B = z.B, orta = { x: (gx(B.x0) + gx(B.x1)) / 2, y: (gy(B.y0) + gy(B.y1)) / 2 }, xona = ZN.xonasi(S, orta); if (!xona) return; const c = ZN.chegara(xona), tik = t === 'U' || t === 'P', en = tik ? c.x1 - c.x0 : c.y1 - c.y0, uz = tik ? c.y1 - c.y0 : c.x1 - c.x0; let eng = null;
      for (const [tur, E] of [['ikki', [1500, 1400, 1350, 1300, 1200, 1100, 1050]], ['uch', [1200, 1050]], ['burchak', [1200, 1050]]]) { for (const e of E) { const y = Object.assign({ id: id(), t: tur, x: 0, y: 0, r: ORQA[t] }, e === 1200 ? {} : { en: e }), o = ZN.olch(S, y); if (o.w > en + 2 || o.d > uz + 2) continue; const old = uz - o.d; if (old >= e) { eng = { y, o }; break; } if (!eng || old > uz - eng.o.d + 1) eng = { y, o }; } if (eng && uz - eng.o.d >= (eng.y.en || 1200)) break; } if (!eng) return;
      const { y, o } = eng; y.x = Math.round(tik ? (c.x0 + c.x1) / 2 : t === 'O' ? c.x0 + o.d / 2 : c.x1 - o.d / 2); y.y = Math.round(tik ? t === 'P' ? c.y0 + o.d / 2 : c.y1 - o.d / 2 : (c.y0 + c.y1) / 2); if (p.h1 + p.h * (p.n - 2) + 450 > 28000) y.him = 'bosim'; qosh(y); });
    // yonma-yon liftlar bitta shaxta: devordan boshlab zich teriladi, sigʻadigan eng kattasi olinadi
    const G = []; q.lift.forEach(l => { const x = l.r.map(v => X.joyi(v[0])), y = l.r.map(v => Y.joyi(v[1])), B = { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }, t = !l.e ? 'P' : Object.entries({ U: Math.abs(l.e[1] - B.y0), P: Math.abs(l.e[1] - B.y1), C: Math.abs(l.e[0] - B.x0), O: Math.abs(l.e[0] - B.x1) }).sort((a, b) => a[1] - b[1])[0][0], tik = t === 'C' || t === 'O', a = tik ? 'y' : 'x', b = tik ? 'x' : 'y';
      const g = G.find(z => z.t === t && Math.abs(z.B[b + 0] - B[b + 0]) < 300 && Math.abs(z.B[b + 1] - B[b + 1]) < 300 && Math.min(Math.abs(z.B[a + 1] - B[a + 0]), Math.abs(B[a + 1] - z.B[a + 0])) < 300); if (g) { g.n++; g.B[a + 0] = Math.min(g.B[a + 0], B[a + 0]); g.B[a + 1] = Math.max(g.B[a + 1], B[a + 1]); } else G.push({ t, tik, a, b, n: 1, B }); });
    G.forEach(g => { const { t, tik, a, b, n } = g, r = ZN.xonasi(S, { x: gx((g.B.x0 + g.B.x1) / 2), y: gy((g.B.y0 + g.B.y1) / 2) }); if (!r) return; const o = { x: gx((g.B.x0 + g.B.x1) / 2), y: gy((g.B.y0 + g.B.y1) / 2) }, uch = (k, s) => { let v = o[k], m = 0; while (m < 6000 && JZ.polyda(r, Object.assign({}, o, { [k]: v + s * 10 }), 0)) { v += s * 10; m += 10; } return v; }; // shaxta oʻrtasidan devorgacha
      const F = { a0: uch(a, -1), a1: uch(a, 1), b0: uch(b, -1), b1: uch(b, 1) }, gz = tik ? { a: gy, b: gx } : { a: gx, b: gy }, chek0 = gz.a(g.B[a + 0]), chek1 = gz.a(g.B[a + 1]), w0 = F.a0 > chek0 - 60, w1 = F.a1 < chek1 + 60, a0 = Math.max(F.a0, chek0), a1 = Math.min(F.a1, chek1), old = t === 'C' || t === 'U', orqa = old ? F.b1 : F.b0, chuq = Math.abs(orqa - gz.b(g.B[b + (old ? 0 : 1)]));
      for (const yuk of [1000, 630, 450]) { const s = ZN.YUK[yuk].s, w = s[0] + 2 * ZN.DV, d = s[1] + 2 * ZN.DV; if (yuk !== 450 && (n * w > a1 - a0 + 20 || d > chuq + 20)) continue; const bosh = w0 ? a0 : w1 ? a1 - n * w : (a0 + a1 - n * w) / 2, N = Array.from({ length: n }, (v, i) => { const m = { [a]: Math.round(bosh + w * (i + .5)), [b]: Math.round(orqa + (old ? -1 : 1) * d / 2) }, z = { id: 'Z' + (S.yad.length + 1 + i), t: 'lift', x: m.x, y: m.y, r: ORQA[t], yuk }; if (yuk === 1000) delete z.yuk; return z; });
        const T = Object.assign({}, S, { yad: S.yad.concat(N) }); if (N.every(z => ZN.sigadi(r, ZN.quti(T, z)) && !S.yad.some(y => ZN.ustma(ZN.quti(T, y), ZN.quti(T, z))) && !ZN.tosadi(T, ZN.quti(T, z)).length && ZN.oldJoy(T, z) >= ZN.YUK[yuk].old)) { S = T; return; } }
      S = boshga(S, r, n, o, ORQA[t]); });
    return S; }
  // ensiz seksiyada zina Master rejadagidan keng chiqib, liftlar oʻrnini egallaydi: ular shu yoʻlakdagi eng yaqin boʻsh joyga yonma-yon qoʻyiladi. Sigʻmagani qoʻyilmaydi, tekshiruv yetishmaganini aytadi
  function boshga(S, r, n, o, orqa) { let eng = S; for (const yuk of [1000, 630, 450]) { let T = S, yon = o; for (let i = 0; i < n; i++) { const y = Object.assign({ id: 'Z' + (T.yad.length + 1), t: 'lift', x: 0, y: 0, r: orqa }, yuk === 1000 ? {} : { yuk }), z = ZN.bosh(T, y, [r], yon); if (!z) break; let q = z; try { q = ZN.joyla(T, z); if (ZN.tosadi(T, ZN.quti(T, q)).length || ZN.oldJoy(T, q) < Math.min(ZN.YUK[yuk].old, ZN.oldJoy(T, z))) q = z; } catch (e) { /* joyida qoladi */ } T = Object.assign({}, T, { yad: T.yad.concat(q) }); yon = q; }
      if (T.yad.length > eng.yad.length) eng = T; if (T.yad.length === S.yad.length + n) return T; } return eng; }

  /* ---------- fasad: doʻkonga vitrina, kirish zaliga eshik, oynasiz torets ---------- */
  function fasad(S, p, { q, K }, X, Y, gx, gy) { const op = o => { try { S = BP.apply(S, o); } catch (e) { /* bu joyga toʻgʻri kelmadi */ } }, egasi = pt => { const x = pt.x, y = pt.y, i = X.C.findIndex((c, k) => k && gx(c) >= x) - 1, j = Y.C.findIndex((c, k) => k && gy(c) >= y) - 1; return K[i] && K[i][j]; };
    ['O', 'C'].forEach(f => { if (p.berk[f]) op({ a: 'katak', f, q: [1, null], o: null, k: 'devor' }); });
    ['K', 'H'].forEach(f => { const I = BP.fasInfo(S, f, 'L1'), T = I.bays.map(b => ({ o: b.o, e: egasi(BP.devorda(I, (b.t0 + b.t1) / 2, -600)), w: b.t1 - b.t0 })), savdo = T.filter(b => b.e && b.e[0] === 'k' && q.xona[+b.e.slice(1)].t === 'savdo');
      const guruh = L => L.reduce((G, b) => { const g = G[G.length - 1]; if (g && g[g.length - 1].o === b.o - 1) g.push(b); else G.push([b]); return G; }, []);
      if (f === 'K' || !T.some(b => yol(b.e))) guruh(savdo).forEach(g => op({ a: 'katak', f, q: [1, 1], o: [g[0].o, g[g.length - 1].o], k: 'vitrina' }));
      if (f === 'K') [...new Set(savdo.map(b => b.e))].forEach(e => { const L = savdo.filter(b => b.e === e), b = L[Math.floor(L.length / 2)]; op({ a: 'katak', f, q: [1, 1], o: [b.o, b.o], k: 'kirish' }); });
      guruh(T.filter(b => yol(b.e))).forEach(g => { const b = g[Math.floor(g.length / 2)]; op({ a: 'katak', f, q: [1, 1], o: [b.o, b.o], k: 'kirish' }); }); });
    return S; }
  function bezak(S, p) { const d = DZ[p.win]; if (!d) return S; for (const k of [1, .9, .8, .7]) try { return BP.apply(S, { a: 'deraza', w: yax(d.w * k, 50), h: d.h, sill: d.sill }); } catch (e) { /* torroq sinaladi */ } return S; }

  /* ================= qaytish ================= */
  const chet = S => { const b = BP.bino(S); return { x: Math.round(b.xl) - QT, y0: Math.round(b.yl) - QT, L: Math.round(b.xr - b.xl) + 2 * QT, B: Math.round(b.yh - b.yl) + 2 * QT }; };
  const xesh = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36) + '.' + t.length.toString(36); }, IZ = new WeakMap(); function izi(S) { if (!IZ.has(S)) IZ.set(S, xesh(JSON.stringify(S))); return IZ.get(S); }
  const bal = S => ({ n: BP.nQ(S), h1: S.M.levels[0].h, h: S.M.levels[BP.nQ(S) > 1 ? 1 : 0].h }), belgi = S => Object.assign(chet(S), bal(S), { iz: izi(S) });
  // Master rejada hozir turgan joyidan (old) qancha surilgani (dx, dy) ham aytiladi: bino chap yoki hovli tomonga kengaysa, oyoq izi oʻsha tomonga choʻziladi.
  // t — vaqti, iz — toʻliq loyihaning xeshi: natija ikki marta kelsa yoki bulutdan eskisi qaytsa, Master reja shundan biladi
  function natija(S, p, old, t) { const c = chet(S), z = bal(S), j = reja(S), r = rejaIzi(S); return Object.assign({ v: 1, id: p.id, p: p.p, b: p.b, t, iz: izi(S), i: p.i, dir: p.dir, y: BL.yengil(S), h1: z.h1, h: z.h }, c, { dx: c.x - old.x, dy: c.y0 - old.y0 }, j && r !== old.r0 ? { j } : {}); }

  /* ================= tipik qavat rejasi =================
     Qavat xonalari Master reja tiliga oʻgiriladi: kvartiralar, xizmat xonalari, yoʻlak va zinaxonalar, zina va liftlar.
     Xonalar eshiklari boʻyicha guruhlanadi. Kvartira — «N xonali kvartira» yozuvi yoki oshxonasi bor guruh, yoxud yoʻlakdan oʻz eshigi va fasadi bor joy (xonalar soni 0: Master reja maydonidan aniqlaydi).
     Eshigi ham, yozuvi ham yoʻq xona yonidagi kvartiraga qoʻshiladi: kvartira ichidagi devor uni ikkiga boʻlmaydi */
  const YOLDIR = /yoʻlak|xoll|tambur|kirish zali/i, YASHASH = /yotoq|mehmon|bolalar|yashash|umumiy xona|kabinet/i, ICHKI = /yotoq|bolalar|oshxona|hammom|garderob/i, KV = /(?:(\d)\s*xonali\s*)?kvartira$/i;
  const XIZMAT = [['savdo', /doʻkon|savdo|kafe|magazin|ofis|majlis/i], ['velo', /velo|kolyaska/i], ['zal', /umumiy zal/i], ['tozalash', /tozalash/i], ['ombor', /ombor/i], ['texnik', /texnik/i]], GR = new WeakMap();
  const nq = p => Math.round(p.x) + ',' + Math.round(p.y), qir = r => r.poly.map((p, i) => [p, r.poly[(i + 1) % r.poly.length]]), umumiy = (a, b) => { const Q = new Set(b.flatMap(qir).map(([p, q]) => nq(q) + '>' + nq(p))); return a.flatMap(qir).reduce((s, [p, q]) => s + (Q.has(nq(p) + '>' + nq(q)) ? Math.hypot(q.x - p.x, q.y - p.y) : 0), 0); };
  function guruhlar(S, l) { let k = GR.get(S); if (!k) GR.set(S, k = {}); return k[l] || (k[l] = guruhla(S, l)); }
  function guruhla(S, l) { const R = BP.xonalar(S.M, l), B = BP.bino(S), Z = ZN.yad(S), nom = r => r.name || '', yadrosi = new Set(Z.map(y => ZN.xonasi(S, y, l))), zinasi = new Set(Z.filter(y => !ZN.lift(y)).map(y => ZN.xonasi(S, y, l)));
    const E = S.M.el.filter(e => e.cat === 'door' && e.level === l).map(e => ({ e, x: BP.eshikXona(S, e.id) })).filter(q => q.x && q.x.a && q.x.b && q.x.a !== q.x.b), yon = r => E.filter(q => q.x.a === r || q.x.b === r).map(q => q.x.a === r ? q.x.b : q.x.a);
    const T = new Map(R.map(r => [r, /^zina/i.test(nom(r)) || zinasi.has(r) && !ICHKI.test(nom(r)) && !KV.test(nom(r)) ? 'z' : YOLDIR.test(nom(r)) ? 'y' : (XIZMAT.find(([, q]) => q.test(nom(r))) || [''])[0]])), yol = r => T.get(r) === 'z' || T.get(r) === 'y';
    R.forEach(r => { const t = T.get(r), Y = yon(r); if (t === 'y' && !yadrosi.has(r) && Y.some(q => ICHKI.test(nom(q)))) T.set(r, ''); else if (t && !yol(r) && Y.length && !Y.some(yol) && Y.some(q => !T.get(q))) T.set(r, ''); }); // kvartiraning oʻz yoʻlagi va ombori
    const bosh = new Map(R.map(r => [r, r])), top = r => bosh.get(r) === r ? r : top(bosh.get(r)); E.forEach(({ x }) => { if (!T.get(x.a) && !T.get(x.b)) bosh.set(top(x.a), top(x.b)); });
    const G = []; R.forEach(r => { const t = T.get(r), a = t ? r : top(r), g = G.find(q => q.a === a); if (g) g.R.push(r); else G.push({ t, a, R: [r] }); });
    const fasadda = g => g.R.some(r => qir(r).some(([p, q]) => [[p.x, q.x, B.xl], [p.x, q.x, B.xr], [p.y, q.y, B.yl], [p.y, q.y, B.yh]].some(([a, b, c]) => Math.abs(a - c) < 2 && Math.abs(b - c) < 2)));
    G.forEach(g => { const d = E.filter(({ x }) => g.R.includes(x.a) !== g.R.includes(x.b) && yol(g.R.includes(x.a) ? x.b : x.a)).sort((p, q) => TYPES.door[q.e.type].w - TYPES.door[p.e.type].w)[0]; if (d) { const w = BP.pos(S.M, BP.devor(S, d.e.host)); g.e = V.add(w.a, V.mul(V.unit(V.sub(w.b, w.a)), d.e.s)); }
      if (g.t) return; const y = g.R.map(r => KV.exec(nom(r))).filter(Boolean).sort((a, b) => (+b[1] || 0) - (+a[1] || 0))[0], m2 = g.R.reduce((s, r) => s + r.net, 0); g.n = y && +y[1] || g.R.filter(r => YASHASH.test(nom(r))).length; g.t = y || g.R.some(r => /^oshxona$/i.test(nom(r))) || g.e && m2 >= 18 && fasadda(g) ? 'kv' : g.e ? m2 < 12 ? 'ombor' : 'texnik' : ''; });
    G.filter(g => !g.t).sort((a, b) => b.R.length - a.R.length).forEach(g => { const q = G.filter(k => k.t === 'kv').map(k => [k, umumiy(g.R, k.R)]).sort((a, b) => b[1] - a[1])[0]; if (q && q[1] > 600) { q[0].R.push(...g.R); if (!q[0].n) q[0].n = g.R.filter(r => YASHASH.test(nom(r))).length; g.R = []; } else g.t = 'texnik'; });
    return G.filter(g => g.R.length); }
  // xonalar birlashmasining tashqi cheti: ikki xona orasidagi qirralar oʻzaro yoʻqoladi, toʻgʻri chiziqdagi nuqtalar olinadi
  function kontur(L) { const Q = new Map(); L.flatMap(qir).forEach(([p, q]) => { const t = nq(q) + '>' + nq(p); if (Q.has(t)) Q.delete(t); else Q.set(nq(p) + '>' + nq(q), [p, q]); }); const H = [], yuza = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;
    while (Q.size) { const [k0, e0] = Q.entries().next().value, P = [e0[0]]; Q.delete(k0); let u = e0[1]; while (nq(u) !== nq(e0[0])) { const n = [...Q].find(([, e]) => nq(e[0]) === nq(u)); P.push(u); if (!n) break; Q.delete(n[0]); u = n[1][1]; } H.push(P); }
    const P = H.sort((a, b) => Math.abs(yuza(b)) - Math.abs(yuza(a)))[0] || []; return P.filter((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 1; }); }
  /* Yozuv santimetrda, Binokor rejasi koordinatasida (tashqi devorlar tashqi yuzasigacha): a — kvartiralar [xonalar soni, eshigi bormi, eshik x, y, kontur], o — xizmat xonalari [turi, eshigi bormi, x, y, kontur],
     y — yoʻlak va zinaxonalar [seksiya, kontur], z — zinalar [seksiya, x0, y0, x1, y1], l — liftlar [seksiya, x0, y0, x1, y1, eshik tomoni: 0 U, 1 O, 2 P, 3 C], x — raqamli oʻqlar,
     e — 1-qavatning oʻz yoʻlaklari (koʻchadan kirish xolli): Master reja 1-qavatni tipik qavatdan shu xoll bilan chiqaradi */
  // tashqi devor oʻqidagi nuqta binoning tashqi yuziga chiqariladi: Master rejada qavat maydoni shu yuzgacha
  function chetga(S) { const B = BP.bino(S), k = (v, a, b) => Math.abs(v - a) < 2 ? v - QT : Math.abs(v - b) < 2 ? v + QT : v; return p => ({ x: k(p.x, B.xl, B.xr), y: k(p.y, B.yl, B.yh) }); }
  const RJ = new WeakMap(); function reja(S) { if (!RJ.has(S)) RJ.set(S, rejala(S)); return RJ.get(S); }
  function rejala(S) { const l = BP.nQ(S) > 1 ? 'L2' : 'L1', G = guruhlar(S, l); if (!G.some(g => g.t === 'kv')) return null; const cm = v => Math.round(v / 10), chiq = chetga(S), nuq = p => { const q = chiq(p); return [cm(q.x), cm(q.y)]; }, halqa = L => kontur(L).flatMap(nuq), joyi = g => g.e ? [1, ...nuq(g.e)] : [0, 0, 0];
    const Y = G.filter(g => g.t === 'y' || g.t === 'z').flatMap(g => g.R), sek = new Map(), E = S.M.el.filter(e => e.cat === 'door' && e.level === l).map(e => BP.eshikXona(S, e.id)).filter(Boolean); let ns = 0;
    Y.forEach(r0 => { if (sek.has(r0)) return; const Q = [r0]; sek.set(r0, ns); while (Q.length) { const a = Q.pop(); Y.forEach(b => { if (sek.has(b) || !(umumiy([a], [b]) > 600 || E.some(x => x.a === a && x.b === b || x.a === b && x.b === a))) return; sek.set(b, ns); Q.push(b); }); } ns++; });
    const quti = y => { const r = ZN.xonasi(S, y, l), o = ZN.olch(S, y), b = ZN.oq(y, -o.w / 2, o.w / 2, -o.d / 2, o.d / 2 + (ZN.lift(y) ? 0 : Math.min(1200, ZN.oldJoy(S, y)))); if (!sek.has(r)) return null; // zinaxonaga oldidagi maydoncha ham kiradi: Master rejada eshikdan zinagacha masofa shu yerdan oʻlchanadi
      const mos = (v, k) => { const c = r.poly.map(p => p[k]).sort((p, q) => Math.abs(p - v) - Math.abs(q - v))[0]; return Math.abs(c - v) <= 260 ? c : v; }; return [sek.get(r), ...nuq({ x: mos(b.x0, 'x'), y: mos(b.y0, 'y') }), ...nuq({ x: mos(b.x1, 'x'), y: mos(b.y1, 'y') })]; };
    const Z = ZN.yad(S); return { a: G.filter(g => g.t === 'kv').map(g => [g.n, ...joyi(g), ...halqa(g.R)]), o: G.filter(g => XIZMAT.some(x => x[0] === g.t)).map(g => [XIZMAT.findIndex(x => x[0] === g.t), ...joyi(g), ...halqa(g.R)]), y: Y.map(r => [sek.get(r), ...halqa([r])]),
      z: Z.filter(y => !ZN.lift(y)).map(quti).filter(Boolean), l: Z.filter(ZN.lift).map(y => { const q = quti(y); return q && [...q, { 180: 0, 270: 1, 0: 2, 90: 3 }[((y.r || 0) % 360 + 360) % 360] || 0]; }).filter(Boolean), x: S.oq ? S.oq.x.slice(1, -1).map(o => cm(o[1])) : [], e: S.bir || l === 'L1' ? [] : kirishlar(S, halqa, Y) }; }
  function kirishlar(S, halqa, Y) { const bor = new Set(Y.map(r => String(halqa([r])))); return guruhlar(S, 'L1').filter(g => g.t === 'y').flatMap(g => g.R).map(r => halqa([r])).filter(k => !bor.has(String(k))); }
  const rejaIzi = S => { const j = reja(S); return j ? xesh(JSON.stringify(j)) : ''; };

  /* ================= Master rejada keyin oʻzgargani =================
     Faqat Master rejada oʻzgargan narsa koʻchadi, Binokordagi tahrir joyida qoladi. Oʻlcham 3,2 m gacha oʻzgarsa, chetki oʻq suriladi;
     koʻproq oʻzgarsa, xonadonlar ham boshqacha, shuning uchun reja paketdan qaytadan yasaladi, binoning koʻrinishi (fasad, tom, qoplama, deraza oʻlchami) esa qoladi.
     Qaytadi: null yoki { S, matn, olcham: 1 — tashqi oʻlchami oʻzgardi, yangi: 1 — qaytadan yasaldi, iz — Master rejadagi holatning xeshi (yangi boʻlsa) } */
  const mt = v => BP.mtr(v);
  // rejadagi joyiga bogʻlangan narsalar (alohida katak, tomdagi jihoz) yangi rejada oʻrnini topolmaydi, ular oʻtmaydi
  function korinishi(T, S) { const op = o => { try { T = BP.apply(T, o); } catch (e) { /* yangi oʻlchamga sigʻmadi */ } }, id = S.uf ? '' : BP.fasadId(S), t = S.tom || {}, p = {}; if (id) op({ a: 'fasad', id });
    else { const fas = Object.assign({}, T.fas), hamma = L => (L || []).filter(r => !r.b); Object.keys(fas).forEach(f => { const A = S.fas[f], F = fas[f]; if (!A) return; const N = Object.assign({}, F, { q: hamma(F.q).concat(hamma(A.q).filter(r => r.q[0] > 1), F.q.filter(r => r.b)) }); ['x', 'e', 'o'].forEach(k => { if (A[k]) N[k] = hamma(A[k]); }); fas[f] = N; }); T = Object.assign({}, T, { fas }); }
    T = Object.assign({}, T, { dz: Object.assign({}, S.dz) });
    op({ a: 'tom', t: t.t || 'tekis' }); Object.keys(t).forEach(k => { if (k !== 't' && k !== 'el') p[k] = t[k]; }); if (Object.keys(p).length) op({ a: 'tom', p }); if (S.qism) op({ a: 'qism', q: S.qism.filter(q => q <= BP.nQ(T)) }); if (S.uf) op({ a: 'fasadT', r: S.uf }); return T; }
  function moslash(S, p, old0) { const old = old0 || Object.assign(chet(S), bal(S)), oz = k => Math.abs(p[k] - old[k]) > (k === 'n' ? 0 : 20), M = [], olcham = oz('L') || oz('B'); let T = S;
    if (olcham) { const c = chet(T), dL = p.L - c.L, dB = p.B - c.B; M.push(`${mt(p.L)} × ${mt(p.B)} m`);
      try { if (!T.oq || Math.abs(dL) > 3200 || Math.abs(dB) > 3200) throw 0; if (Math.abs(dL) > 20) T = BP.apply(T, { a: 'oq', t: 'x', i: T.oq.x.length - 1, s: T.oq.x[T.oq.x.length - 1][1] + dL }); if (Math.abs(dB) > 20) T = BP.apply(T, { a: 'oq', t: 'y', i: 0, s: T.oq.y[0][1] - dB }); const k = chet(T); if (Math.abs(k.L - p.L) > 20 || Math.abs(k.B - p.B) > 20) throw 0; }
      catch (e) { const Y = yasa(p), K = korinishi(Y, S), iz = izi(Y); return { S: K, matn: `Master rejada bino ${M[0]} boʻldi: rejasi qaytadan olindi${izi(K) === iz ? '' : ', fasadi va tomi saqlandi'}`, olcham: 1, yangi: 1, iz }; } }
    if (oz('n')) { if (BP.nQ(T) !== p.n) T = BP.apply(T, { a: 'qavat', n: p.n }); M.push(`${p.n} qavat`); }
    const bal2 = (q, h) => { try { T = BP.apply(T, { a: 'balandlik', q, h }); M.push(`qavat balandligi ${mt(h)} m`); } catch (e) { /* Binokor chegarasidan tashqarida: balandlik oʻzicha qoladi */ } }; if (oz('h') && p.n > 1) bal2([2, null], p.h); if (oz('h1')) bal2([1, 1], p.h1);
    if (p.tut && String(T.qosh || '') !== String(yonlar(p))) { T = yonida(T, yonlar(p)); M.push('yonidagi seksiyalar'); }
    return T === S ? null : { S: T, matn: `Master rejada oʻzgardi: ${M.join(', ')}`, olcham }; }
  /* Xonadon boʻlinsa, qoʻshilsa yoki yangi qismiga yoʻlakdan eshik qoʻyilsa, nomi maydoniga qarab yangilanadi: Master rejadagi oʻsha qoida (oʻrtacha maydon va 1-jadvaldagi eng kam maydon, devor oʻqlari orasida).
     Faqat «N xonali kvartira» nomlari bor qavatda; oʻzgarmagan xonadonga va odam oʻzi nom bergan xonaga tegmaydi */
  const ORTA = [0, 42, 60, 80, 100], ENG_KAM = [0, 28, 48, 64, 80], maydoni = (S, g) => g.R.reduce((s, r) => { const P = r.poly.map(chetga(S)); return s + Math.abs(P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + p.x * q.y - q.x * p.y; }, 0)) / 2e6; }, 0);
  const xonaSoni = m2 => { let k = [1, 2, 3].find(i => m2 <= (ORTA[i] + ORTA[i + 1]) / 2) || 4; while (k > 1 && m2 * .85 < ENG_KAM[k] - .05) k--; return k; };
  function nomla(S, T) { (T.bir ? ['L2'] : ['L1', 'L2']).forEach(l => { const kvlar = X => guruhlar(X, l).filter(g => g.t === 'kv'), belgi1 = g => g.R.map(r => r.poly.map(nq).join(' ')).sort().join('|'), A = kvlar(S); if (!A.some(g => g.R.some(r => /xonali kvartira$/i.test(r.name || '')))) return;
      const eski = new Set(A.map(belgi1)); let el = T.M.el; kvlar(T).filter(g => !eski.has(belgi1(g))).forEach(g => { const N = g.R.filter(r => KV.test(r.name || '')).sort((a, b) => b.net - a.net), r = N[0] || g.R.length === 1 && !g.R[0].name && g.R[0]; if (!r) return; const nom = `${xonaSoni(maydoni(T, g))} xonali kvartira`, ichida = (e, q) => e.cat === 'zone' && e.level === l && inPoly(resolve(T.M, e.p), q.poly);
        if (!N.length) el = el.concat({ cat: 'zone', p: freeAt(Math.round(r.cx), Math.round(r.cy)), name: nom, level: l, id: `ZN${l}${Math.round(r.cx)}_${Math.round(r.cy)}` }); else el = el.filter(e => !N.slice(1).some(q => ichida(e, q))).map(e => ichida(e, r) && e.name !== nom ? Object.assign({}, e, { name: nom }) : e); });
      if (el !== T.M.el) T = Object.assign({}, T, { M: Object.assign({}, T.M, { el }) }); }); return T; }
  return { yasa, natija, moslash, belgi, izi, chet, chiziqlar, kataklar, guruhlar, reja, rejaIzi, nomla, NOM };
})();
