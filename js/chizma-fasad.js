/* Bitta bino, oltita fasad: chizma.js «Fasad» qadamida shu funksiyani chaqiradi. S.fasadT 0…5: butun qismi — uslub,
   kasr qismi — keyingisi pastdan qavatma-qavat almashadi. Hammasi vektor. */
(function () {
  'use strict';
  function hx(h) { return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  var RANG = [
    { w: ['f7f2e8', 'dcd4c5'], g: ['7f959d', '5f7178'] },
    { w: ['c87d60', 'a25e45'], g: ['5d6a6e', '475256'] },
    { w: ['f1ddc9', 'd4b99f'], g: ['75868b', '58666b'] },
    { w: ['f5f6f6', 'd6d9da'], g: ['96bac8', '7096a4'] },
    { w: ['ddd7cb', 'bdb6a8'], g: ['56656c', '424e54'] },
    { w: ['f6eedd', 'dacfb9'], g: ['6d848c', '526469'] }
  ];
  RANG.forEach(function (r) { r.w = r.w.map(hx); r.g = r.g.map(hx); });
  var TEAL = hx('0f8aa0'), KOK = hx('2f62ab'), TOM = [hx('c8683f'), hx('a04a2a')], OQ = hx('ffffff');

  window.Fasad = function (A, b, h, col, sv, S) {
    var c = A.c, X = A.X, Y = A.Y, QV = A.QV, sl = Math.hypot(sv[0], sv[1], sv[2]), t = Math.max(0, Math.min(5, S.fasadT || 0)), i0 = Math.floor(t), fr = t - i0, tun = S.tun;
    var q = function (v) { return A.css(tun ? A.mx(v, [20, 20, 22], .35 * tun) : v); }, qa = function (v, a) { return A.css(v, a); };
    var zc = fr > 0 ? A.eo(fr / .8) * (h + .1) : 0;                       // almashish chegarasi (m)
    var faces = b.e.filter(function (e) { return e.v && e.L > 1; }).sort(function (a, z) { return a.nx - z.nx; });
    function P(e, u, z, d) { var x = e.a[0] + e.ux * u + e.nx * (d || 0), y = e.a[1] + e.uy * u + e.ny * (d || 0); return [X(x, y), Y(x, y, z)]; }
    function pl(L, close) { L.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); if (close !== false) c.closePath(); }
    function R(e, u0, z0, u1, z1, d) { pl([P(e, u0, z0, d), P(e, u1, z0, d), P(e, u1, z1, d), P(e, u0, z1, d)]); }
    function each(e, sp, m, fn) { var n = Math.max(1, Math.round((e.L - 2 * m) / sp)), s = (e.L - 2 * m) / n; for (var f = 0; f < b.f; f++) for (var j = 0; j < n; j++) fn(m + (j + .5) * s, f * QV, f, j, n, s); }
    function F(f) { c.fillStyle = f; c.fill(); } function St(s, w) { c.strokeStyle = s; A.ln(w); c.stroke(); }
    function arch(e, u, z0, w, zs, zt) {                                    // kamar: tik qismi zs gacha, uchi zt da
      var L = [P(e, u - w, z0), P(e, u - w, zs)], i, a; for (i = 1; i <= 8; i++) { a = i / 8; L.push(P(e, u - w * Math.cos(a * 1.5708), zs + (zt - zs) * Math.pow(Math.sin(a * 1.5708), .85))); }
      for (i = 7; i >= 0; i--) { a = i / 8; L.push(P(e, u + w * Math.cos(a * 1.5708), zs + (zt - zs) * Math.pow(Math.sin(a * 1.5708), .85))); } L.push(P(e, u + w, z0)); pl(L);
    }
    var ink = col.ink;

    /* bitta devor yuzi, bitta uslub */
    function yuz(n, e, Lt) {
      var C = RANG[n], w = A.mx(C.w[1], C.w[0], Lt), g = A.mx(C.g[1], C.g[0], Lt), f, u, z;
      c.beginPath(); R(e, 0, 0, e.L, h); F(q(w));
      if (n === 0) {                                                        // suvoq: poydevor, karniz, oq romli deraza
        c.beginPath(); R(e, 0, 0, e.L, 1); F(q(A.mx(w, ink, .16)));
        c.beginPath(); R(e, 0, h - .9, e.L, h); R(e, 0, QV - .15, e.L, QV + .2); F(q(A.mx(w, OQ, .7)));
        c.beginPath(); each(e, 3.6, .6, function (u, z) { R(e, u - .95, z + .75, u + .95, z + 2.75); }); F(q(A.mx(w, OQ, .85)));
        c.beginPath(); each(e, 3.6, .6, function (u, z) { R(e, u - .74, z + .95, u - .05, z + 2.58); R(e, u + .05, z + .95, u + .74, z + 2.58); }); F(q(g));
        c.beginPath(); each(e, 3.6, .6, function (u, z) { pl([P(e, u - 1.1, z + .72), P(e, u + 1.1, z + .72)], false); }); pl([P(e, 0, h - .9), P(e, e.L, h - .9)], false); pl([P(e, 0, QV + .2), P(e, e.L, QV + .2)], false); St(qa(ink, .45), .6);
      }
      if (n === 1) {                                                        // gʻisht: gorizontal qatorlar, balkonlar
        c.beginPath(); for (z = .45; z < h; z += .45) pl([P(e, 0, z), P(e, e.L, z)], false); St(qa([60, 20, 10], .2), .45);
        c.beginPath(); each(e, 3.5, .5, function (u, z) { R(e, u - .7, z + .8, u + .7, z + 2.7); }); F(q(g));
        c.beginPath(); each(e, 3.5, .5, function (u, z) { R(e, u - .95, z + 2.7, u + .95, z + 3); }); F(q(A.mx(w, OQ, .72)));
        c.beginPath(); each(e, 3.5, .5, function (u, z) { pl([P(e, u, z + .8), P(e, u, z + 2.7)], false); }); St(q(A.mx(w, OQ, .8)), .8);
      }
      if (n === 2) {                                                        // ravoqli deraza, terrakota belbogʻ
        c.beginPath(); R(e, 0, 0, e.L, 1.1); F(q(TOM[Lt > .5 ? 0 : 1]));
        c.beginPath(); each(e, 3.6, .6, function (u, z) { arch(e, u, z + .7, .92, z + 2.05, z + 2.95); }); F(q(TOM[Lt > .5 ? 0 : 1]));
        c.beginPath(); each(e, 3.6, .6, function (u, z) { arch(e, u, z + .85, .68, z + 2, z + 2.68); }); F(q(g));
        c.beginPath(); each(e, 3.6, .6, function (u, z) { pl([P(e, u, z + .85), P(e, u, z + 2.66)], false); }); St(q(A.mx(w, OQ, .6)), .8);
      }
      if (n === 3) {                                                        // uzluksiz shisha lenta
        c.beginPath(); for (f = 0; f < b.f; f++) R(e, 0, f * QV + .95, e.L, f * QV + 2.85); F(q(g));
        c.beginPath(); for (f = 0; f < b.f; f++) for (u = (f * 5) % 7; u < e.L; u += 9) R(e, u, f * QV + .95, Math.min(e.L, u + 3.2), f * QV + 2.85); F(q(A.mx(g, OQ, .35)));
        c.beginPath(); for (f = 0; f < b.f; f++) for (u = 1.5; u < e.L; u += 1.5) pl([P(e, u, f * QV + .95), P(e, u, f * QV + 2.85)], false); St(q(A.mx(w, OQ, .5)), .7);
        c.beginPath(); for (f = 0; f < b.f; f++) { pl([P(e, 0, f * QV + .95), P(e, e.L, f * QV + .95)], false); pl([P(e, 0, f * QV + 2.85), P(e, e.L, f * QV + 2.85)], false); } St(qa(ink, .5), .55);
      }
      if (n === 4) {                                                        // tosh plitalar, panorama derazalar
        c.beginPath(); for (z = 1.1; z < h; z += 1.1) pl([P(e, 0, z), P(e, e.L, z)], false); for (f = 0; f < h / 1.1; f++) for (u = (f % 2) * .9 + .9; u < e.L; u += 1.8) pl([P(e, u, f * 1.1), P(e, u, Math.min(h, f * 1.1 + 1.1))], false); St(qa(ink, .13), .45);
        c.beginPath(); each(e, 4.6, .5, function (u, z) { R(e, u - 1.75, z + .35, u + 1.75, z + 2.95); }); F(q(g));
        c.beginPath(); each(e, 4.6, .5, function (u, z) { pl([P(e, u - 1.75, z + .35), P(e, u - .4, z + .35), P(e, u + .7, z + 2.95), P(e, u - .65, z + 2.95)]); }); F(q(A.mx(g, OQ, .2)));
        c.beginPath(); each(e, 4.6, .5, function (u, z) { R(e, u - 1.75, z + .35, u + 1.75, z + 2.95); pl([P(e, u + .55, z + .35), P(e, u + .55, z + 2.95)], false); }); St(q(A.mx(w, ink, .7)), .8);
      }
      if (n === 5) {                                                        // koshin: derazalar orasida sakkiz qirrali yulduzlar
        c.beginPath(); each(e, 3.6, .3, function (u, z, f, j, n, s) { R(e, u - s / 2 + .12, z + .25, u - s / 2 + 1.42, z + 3.05); }); F(q(TEAL));
        c.beginPath(); each(e, 3.6, .3, function (u, z, f, j, n, s) { var m = u - s / 2 + .77; [.95, 2.35].forEach(function (d) { for (var r = 0; r < 2; r++) { var L = []; for (var k = 0; k < 4; k++) { var a = r * .7854 + k * 1.5708; L.push(P(e, m + Math.cos(a) * .6, z + d + Math.sin(a) * .6)); } pl(L); } }); }); St(q(OQ), .75);
        c.beginPath(); each(e, 3.6, .3, function (u, z, f, j, n, s) { var m = u - s / 2 + .77; [.95, 2.35].forEach(function (d) { R(e, m - .17, z + d - .17, m + .17, z + d + .17); }); }); F(q(hx('f0c987')));
        c.beginPath(); each(e, 3.6, .3, function (u, z) { arch(e, u + .55, z + .5, .78, z + 2.1, z + 2.9); }); F(q(A.mx(w, OQ, .8)));
        c.beginPath(); each(e, 3.6, .3, function (u, z) { arch(e, u + .55, z + .62, .6, z + 2.05, z + 2.7); }); F(q(g));
        c.beginPath(); R(e, 0, h - .8, e.L, h); F(q(KOK));
      }
    }
    /* gʻisht uslubidagi balkonlar */
    function balkon(e, Lt, za, zb) {
      var n = Math.max(1, Math.round((e.L - 1) / 3.5)), s = (e.L - 1) / n, near = e.nx < -.5;
      for (var f = 1; f < b.f; f++) {
        var z = f * QV; if (z < za - .01 || z + 1.2 > zb + .01) continue;
        for (var jj = 0; jj < n; jj++) {
          var j = near ? jj : n - 1 - jj; if ((j + (f >> 1)) % 3) continue; var u = .5 + (j + .5) * s, a = u - 1.55, d = u + 1.55, D = 1.35, us = near ? d : a;
          c.beginPath(); pl([P(e, a, z + .15, 0), P(e, d, z + .15, 0), P(e, d, z + .15, D), P(e, a, z + .15, D)]); F(q(A.mx(col.shade, col.lit, .6)));
          c.beginPath(); pl([P(e, us, z - .1, 0), P(e, us, z + 1.15, 0), P(e, us, z + 1.15, D), P(e, us, z - .1, D)]); F(q(near ? hx('f7f3ec') : hx('d9d2c7'))); St(qa(ink, .7), .6);
          c.beginPath(); R(e, a, z - .1, d, z + 1.15, D); F(q(Lt > .4 ? hx('fbf8f2') : hx('dfd8cd'))); St(qa(ink, .7), .6);
          c.beginPath(); for (var v = a + .35; v < d - .1; v += .35) pl([P(e, v, z + .15, D), P(e, v, z + 1, D)], false); St(qa(ink, .35), .5);
        }
      }
    }
    /* chorqirra tom (terrakota uslubi) */
    function tomcha(g) {
      if (g <= .02) return; var r = b.r, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (var i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
      x0 -= .7; y0 -= .7; x1 += .7; y1 += .7; var mxx = (x0 + x1) / 2, H = 5.4 * g, a = [mxx, y0 + 7.5], z = [mxx, y1 - 7.5], hh = h;
      var V = function (x, y, k) { return [X(x, y), Y(x, y, hh + (k || 0))]; };
      c.beginPath(); pl([V(x1, y0), V(x1, y1), V(z[0], z[1], H), V(a[0], a[1], H)]); F(q(TOM[1]));
      c.beginPath(); pl([V(x0, y1), V(x1, y1), V(z[0], z[1], H)]); F(q(TOM[1]));
      c.beginPath(); pl([V(x0, y0), V(x0, y1), V(z[0], z[1], H), V(a[0], a[1], H)]); F(q(TOM[1])); St(qa(ink, .8), .8);
      c.beginPath(); pl([V(x0, y0), V(x1, y0), V(a[0], a[1], H)]); F(q(TOM[0])); St(qa(ink, .8), .8);
      c.beginPath(); for (i = 1; i < 9; i++) { var p = i / 9, q0 = [x0 + (mxx - x0) * p, y0 + 7.5 * p], q1 = [x0 + (mxx - x0) * p, y1 - 7.5 * p]; pl([V(q0[0], q0[1], H * p), V(q1[0], q1[1], H * p)], false); pl([V(q0[0], q0[1], H * p), V(x1 - (x1 - mxx) * p, q0[1], H * p)], false); } St(qa([70, 20, 5], .4), .5);
    }

    function clipZ(e, z0, z1) { c.beginPath(); R(e, -3, z0, e.L + 3, z1); c.clip(); }
    var al = S.fasad;
    faces.forEach(function (e) {
      var Lt = A.lit(e, sv, sl);
      yuz(i0, e, Lt); if (i0 === 1) balkon(e, Lt, zc, h + 9);
      if (zc > 0) { c.save(); clipZ(e, 0, zc); yuz(i0 + 1, e, Lt); c.restore(); if (i0 + 1 === 1) balkon(e, Lt, 0, zc); }
      if (al < 1) { c.globalAlpha = 1 - al; c.beginPath(); R(e, 0, 0, e.L, h); F(A.css(A.mx(col.shade, col.lit, Lt))); c.globalAlpha = 1; }
      c.beginPath(); R(e, 0, 0, e.L, h); St(A.css(ink, .9), 1.05);
      if (zc > .2 && zc < h - .1) { c.beginPath(); pl([P(e, 0, zc), P(e, e.L, zc)], false); St(A.css(col.sun), 1.8); }
    });
    c.beginPath(); A.ring(b.r, h); F(A.css(col.roof)); St(A.css(ink, .95), 1.05);
    var g3 = i0 === 2 ? 1 - A.c01(fr / .35) : i0 === 1 ? A.c01((fr - .65) / .35) : 0; g3 = g3 * g3 * (3 - 2 * g3) * al;
    if (g3 > .02) tomcha(g3); else {
      c.beginPath(); var r = b.r, x0 = Math.min(r[0], r[2], r[4], r[6]) + .7, x1 = Math.max(r[0], r[2], r[4], r[6]) - .7, y0 = Math.min(r[1], r[3], r[5], r[7]) + .7, y1 = Math.max(r[1], r[3], r[5], r[7]) - .7; A.ring([x0, y0, x1, y0, x1, y1, x0, y1], h - .4); St(A.css(ink, .4), .55);
    }
  };
})();
