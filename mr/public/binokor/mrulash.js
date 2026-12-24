/* Master reja binosi Binokorda.
   Master reja binoni oʻz tilida yuboradi (core/binokor.ts, BkPaket): asosiy oʻqlar, 1-qavat va tipik qavat xonadonlari, yoʻlak, zina va liftlar.
   Bu fayl undan Binokor loyihasini yasaydi (yasa), Master rejada keyin oʻzgargan oʻlcham va qavatni saqlangan loyihaga moslaydi (moslash) va qaytadigan yengil natijani tayyorlaydi (natija).
   Oxirgi almashuv yozuvi (belgi) — Master reja binoni qanday bilishi: oʻlchami, qavatlari, chetining oʻrni va shu holatning izi (iz).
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
  function yasa(p) { const q2 = p.q && p.q.L2, q1 = p.q && p.q.L1, H = [q2, q1].filter(Boolean), nuq = H.flatMap(q => [...q.xona.map(z => z.r), ...q.yol, ...q.zina, ...q.lift.map(l => l.r)]).flat();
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
        const T = Object.assign({}, S, { yad: S.yad.concat(N) }); if (N.every(z => ZN.sigadi(r, ZN.quti(T, z)) && !S.yad.some(y => ZN.ustma(ZN.quti(T, y), ZN.quti(T, z)))) || yuk === 450) { S = T; return; } } });
    return S; }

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
  const IZ = new WeakMap(); function izi(S) { if (!IZ.has(S)) { const t = JSON.stringify(S); let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; IZ.set(S, h.toString(36) + '.' + t.length.toString(36)); } return IZ.get(S); }
  const bal = S => ({ n: BP.nQ(S), h1: S.M.levels[0].h, h: S.M.levels[BP.nQ(S) > 1 ? 1 : 0].h }), belgi = S => Object.assign(chet(S), bal(S), { iz: izi(S) });
  // Master rejada hozir turgan joyidan (old) qancha surilgani (dx, dy) ham aytiladi: bino chap yoki hovli tomonga kengaysa, oyoq izi oʻsha tomonga choʻziladi.
  // t — vaqti, iz — toʻliq loyihaning xeshi: natija ikki marta kelsa yoki bulutdan eskisi qaytsa, Master reja shundan biladi
  function natija(S, p, old, t) { const c = chet(S), z = bal(S); return Object.assign({ v: 1, id: p.id, p: p.p, b: p.b, t, iz: izi(S), i: p.i, dir: p.dir, y: BL.yengil(S), h1: z.h1, h: z.h }, c, { dx: c.x - old.x, dy: c.y0 - old.y0 }); }

  /* ================= Master rejada keyin oʻzgargani =================
     Faqat Master rejada oʻzgargan narsa koʻchadi, Binokordagi tahrir joyida qoladi. Oʻlcham 3,2 m gacha oʻzgarsa, chetki oʻq suriladi;
     koʻproq oʻzgarsa, xonadonlar ham boshqacha, shuning uchun bino paketdan qaytadan yasaladi.
     Qaytadi: null yoki { S, matn, olcham: 1 — tashqi oʻlchami oʻzgardi, yangi: 1 — qaytadan yasaldi } */
  const mt = v => BP.mtr(v);
  function moslash(S, p, old0) { const old = old0 || Object.assign(chet(S), bal(S)), oz = k => Math.abs(p[k] - old[k]) > (k === 'n' ? 0 : 20), M = [], olcham = oz('L') || oz('B'); let T = S;
    if (olcham) { const c = chet(T), dL = p.L - c.L, dB = p.B - c.B; M.push(`${mt(p.L)} × ${mt(p.B)} m`);
      try { if (!T.oq || Math.abs(dL) > 3200 || Math.abs(dB) > 3200) throw 0; if (Math.abs(dL) > 20) T = BP.apply(T, { a: 'oq', t: 'x', i: T.oq.x.length - 1, s: T.oq.x[T.oq.x.length - 1][1] + dL }); if (Math.abs(dB) > 20) T = BP.apply(T, { a: 'oq', t: 'y', i: 0, s: T.oq.y[0][1] - dB }); const k = chet(T); if (Math.abs(k.L - p.L) > 20 || Math.abs(k.B - p.B) > 20) throw 0; }
      catch (e) { return { S: yasa(p), matn: `Master rejada bino ${M[0]} boʻldi, qaytadan olindi`, olcham: 1, yangi: 1 }; } }
    if (oz('n')) { if (BP.nQ(T) !== p.n) T = BP.apply(T, { a: 'qavat', n: p.n }); M.push(`${p.n} qavat`); }
    const bal2 = (q, h) => { try { T = BP.apply(T, { a: 'balandlik', q, h }); M.push(`qavat balandligi ${mt(h)} m`); } catch (e) { /* Binokor chegarasidan tashqarida: balandlik oʻzicha qoladi */ } }; if (oz('h') && p.n > 1) bal2([2, null], p.h); if (oz('h1')) bal2([1, 1], p.h1);
    return T === S ? null : { S: T, matn: `Master rejada oʻzgardi: ${M.join(', ')}`, olcham }; }
  return { yasa, natija, moslash, belgi, izi, chet, chiziqlar, kataklar, NOM };
})();
