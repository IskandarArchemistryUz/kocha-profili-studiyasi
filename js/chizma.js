/* Bosh sahifadagi jonli chizma: Yangi Toshkent namunasi (8 ga, 40 bino) Canvas 2D da aksonometriyada chiziladi.
   Maʼlumot — assets/bosh/shahar.json (Lab sahnasidan, detsimetrda). Hammasi vektor: rasm va video yoʻq.
   Chizma(kanvas) → {data, size, draw(holat), jonli, hit}. Holat maydonlari 0…1, ularni js/sahna.js boshqaradi. */
(function () {
  'use strict';
  var AX = 1.9035, AY = 1.2017, AZ = 2.0876;      // render kadri (1270×930) bilan bir xil proyeksiya, px/m
  var QV = 3.3, LAT = 41.3 * Math.PI / 180;
  var cl = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var c01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var eo = function (t) { t = 1 - c01(t); return 1 - t * t * t; };
  var ss = function (t) { t = c01(t); return t * t * (3 - 2 * t); };
  var back = function (t) { t = c01(t) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; };

  /* palitra: [kunduz, tun] */
  var P = {
    ink: ['141414', 'eceae5'], plate: ['ffffff', '1b1b1d'], side: ['e9e8e4', '0f0f10'],
    road: ['f1f0ed', '252528'], walk: ['fafaf8', '202023'], lawn: ['e6eee1', '1c2719'], strip: ['e6eee1', '1c2719'],
    path: ['fcfcfa', '232326'], apron: ['f8f7f4', '202023'], sport: ['cfe0c8', '27402a'], play: ['f4e3d9', '40291d'], misc: ['efece4', '2a2823'],
    roof: ['ffffff', '333338'], lit: ['ffffff', '2c2c30'], shade: ['e2e1dc', '19191c'], win: ['141414', '000000'],
    tree: ['d3e3cb', '2a4322'], treeL: ['4f8a3a', '86b973'], water: ['0f8aa0', '3fb4c8'], street: ['4c5bd4', '8b96f0'],
    sun: ['c08a1e', 'f0bd55'], chir: ['c08a1e', 'ffd27a'], mark: ['c0643a', 'e58a5f'], mr: ['141414', 'eceae5'],
    qor: ['ffffff', 'e3ebf2'], qorS: ['d3e4ef', '5c6b78'], qorY: ['edf4f9', '39434c'], muz: ['bfe0ee', '4f7486'], archa: ['2f7a45', '2c6e42'], archaL: ['174a28', '9fd6ac']
  };
  Object.keys(P).forEach(function (k) { P[k] = P[k].map(function (h) { return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }); });
  function mx(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, a) { return a === undefined || a >= 1 ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')' : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a.toFixed(3) + ')'; }

  /* quyosh (Toshkent, bahorgi tengkunlik): soat → [sharq, shimol, tepa] */
  function quyosh(soat) {
    var H = (soat - 12) * 15 * Math.PI / 180;
    return [-Math.sin(H), -Math.sin(LAT) * Math.cos(H), Math.max(.3, Math.cos(LAT) * Math.cos(H))];
  }

  window.Chizma = function (cv) {
    var c = cv.getContext('2d'), W = 0, Hh = 0, dpr = 1, D = null, B = null, T = null, C = {}, H = [], S = null;
    var ox = 0, oy = 0, k = 1, cx = 0, cy = 0;
    function X(x, y) { return ox + k * AX * ((x - cx) - (y - cy)); }
    function Y(x, y, z) { return oy - k * (AY * ((x - cx) + (y - cy)) + AZ * (z || 0)); }
    function ring(r, z, dx, dy) {
      for (var i = 0; i < r.length; i += 2) { var x = r[i] + (dx || 0), y = r[i + 1] + (dy || 0); if (i) c.lineTo(X(x, y), Y(x, y, z)); else c.moveTo(X(x, y), Y(x, y, z)); }
      c.closePath();
    }
    function polys(L, z) { c.beginPath(); L.forEach(function (p) { p.forEach(function (r) { ring(r, z); }); }); }
    function ln(w) { c.lineWidth = w * Math.min(1.6, Math.max(.8, Math.sqrt(k))); }

    function data(d) {
      D = d; var m = function (r) { return r.map(function (v) { return v / 10; }); }, mm = function (L) { return L.map(function (p) { return p.map(m); }); };
      ['road', 'walk', 'strip', 'park', 'mark', 'lawn', 'path', 'apron', 'sport', 'play', 'misc'].forEach(function (n) { C[n] = mm(d[n]); });
      C.suv = d.suv.map(m); C.kan = mm(d.kan);
      B = d.bld.map(function (b, i) {
        var r = m(b.r), mxx = 0, mxy = 0; for (var j = 0; j < r.length; j += 2) { mxx += r[j]; mxy += r[j + 1]; }
        var n = r.length / 2; mxx /= n; mxy /= n;
        return { i: i, r: r, h: b.h / 10, f: b.f, k: b.k, u: b.u, t: m(b.t), cx: mxx, cy: mxy, d: Math.min(1, Math.hypot(mxx + 53, mxy) / 230),
          e: b.e.map(function (e) { var a = [e[0] / 10, e[1] / 10, e[2] / 10, e[3] / 10], L = Math.hypot(a[2] - a[0], a[3] - a[1]) || 1; return { a: a, L: L, ux: (a[2] - a[0]) / L, uy: (a[3] - a[1]) / L, nx: (a[3] - a[1]) / L, ny: -(a[2] - a[0]) / L, nb: e[4], v: ((a[3] - a[1]) - (a[2] - a[0])) / L < -.02 }; }) };
      });
      T = d.tree.map(function (t, i) { return { x: t[0] / 10, y: t[1] / 10, z: t[2] / 10, r: t[3] / 10, s: t[4], k: t[5], d: ((i * 37) % 100) / 100 }; });
      C.block = d.block.map(function (b) { return { p: b.p.map(m), n: b.n, a: b.a, u: b.u, c: m(b.c) }; }).sort(function (a, b) { return (b.c[0] + b.c[1]) - (a.c[0] + a.c[1]); });
      // tasodifiy, lekin har safar bir xil: chiroq yonadigan derazalar
      var s = 7; C.rnd = []; for (var i = 0; i < 6000; i++) { s = (s * 16807) % 2147483647; C.rnd.push(s / 2147483647); }
    }
    function size(w, h, r) { W = w; Hh = h; dpr = r; cv.width = Math.round(w * r); cv.height = Math.round(h * r); }

    /* qavatma-qavat oʻsish: chorrahadan chetga, har qavat alohida koʻtariladi */
    function heights() {
      var q = S.qav; H = B.map(function (b) {
        if (q >= 1) return b.h; if (q <= 0) return 0;
        var t = c01(q * 1.5 - b.d * .5) * b.f, f = Math.floor(t); return Math.min(b.h, QV * (f + (f < b.f ? back(t - f) : 0)));
      });
    }
    function tg(t) { return t.s ? back(S.kd * 1.5 - t.d * .5) : back(S.yash * 1.5 - t.d * .5); }

    function shadowPath(b, h, z0, v) {       // z0 — soya tushadigan sath
      var s = [-v[0] / v[2] * (h - z0), -v[1] / v[2] * (h - z0)], r = b.r;
      ring(r, z0); ring(r, z0, s[0], s[1]);
      for (var i = 0; i < r.length; i += 2) {
        var j = (i + 2) % r.length, ax = r[i], ay = r[i + 1], bx = r[j], by = r[j + 1], o = (bx - ax) * s[1] - (by - ay) * s[0];
        ring(o > 0 ? [ax, ay, bx, by, bx + s[0], by + s[1], ax + s[0], ay + s[1]] : [ax, ay, ax + s[0], ay + s[1], bx + s[0], by + s[1], bx, by], z0);
      }
    }
    /* chiziqni uzunligining t ulushigacha chizish */
    function part(L, t, z) {
      var n = 0, i, d = []; for (i = 2; i < L.length; i += 2) { d.push(Math.hypot(L[i] - L[i - 2], L[i + 1] - L[i - 1])); n += d[d.length - 1]; }
      n *= t; c.moveTo(X(L[0], L[1]), Y(L[0], L[1], z));
      for (i = 0; i < d.length && n > 0; i++) { var q = Math.min(1, n / d[i]), x = L[2 * i] + (L[2 * i + 2] - L[2 * i]) * q, y = L[2 * i + 1] + (L[2 * i + 3] - L[2 * i + 1]) * q; c.lineTo(X(x, y), Y(x, y, z)); n -= d[i]; }
    }
    function fill(L, f, st, w) { polys(L); c.fillStyle = f; c.fill(); if (st) { c.strokeStyle = st; ln(w); c.stroke(); } }
    var SITE = [-160, -125, 160, -125, 160, 125, -160, 125], OQ = [[-160, 0, 160, 0], [-53.3, -125, -53.3, 125], [53.3, -125, 53.3, 125]];

    function ground(col, sv, tun) {
      var ink = col.ink, pl = c01(S.taxta), th = 2.6 * pl;
      if (pl <= 0) return;
      c.globalAlpha = pl;
      c.beginPath(); c.moveTo(X(-160, 125), Y(-160, 125)); c.lineTo(X(-160, -125), Y(-160, -125)); c.lineTo(X(160, -125), Y(160, -125));
      c.lineTo(X(160, -125), Y(160, -125, -th)); c.lineTo(X(-160, -125), Y(-160, -125, -th)); c.lineTo(X(-160, 125), Y(-160, 125, -th)); c.closePath();
      c.fillStyle = css(col.side); c.fill(); c.strokeStyle = css(ink, .9); ln(.8); c.stroke();
      c.beginPath(); ring(SITE); c.fillStyle = css(col.plate); c.fill(); c.globalAlpha = 1;
      c.save(); c.beginPath(); ring(SITE); c.clip();
      // kanal va uning himoya yoʻlagi
      if (S.suv > 0) {
        var sa = ss(S.suv);
        polys(C.kan); c.fillStyle = css(mx(col.plate, col.water, .1 * sa)); c.fill();
        if (S.yash > 0) { c.globalAlpha = ss(S.yash); c.fillStyle = css(col.lawn); c.fill(); c.globalAlpha = 1; }
        c.beginPath(); C.suv.forEach(function (L, i) { part(L, c01(S.suv * 1.3 - i * .1)); });
        c.strokeStyle = css(mx(col.plate, col.water, .32)); c.lineWidth = 4.2 * k * AY; c.stroke();
        c.strokeStyle = css(col.water, .9); ln(.8); c.setLineDash([7, 5]); c.lineDashOffset = -(S.oqim || 0); c.stroke(); c.setLineDash([]);
      }
      if (S.yash > 0) {
        c.globalAlpha = ss(S.yash);
        fill(C.lawn, css(col.lawn)); fill(C.apron, css(col.apron)); fill(C.path, css(col.path), css(ink, .22), .5);
        fill(C.sport, css(col.sport), css(col.treeL, .8), .6); fill(C.play, css(col.play)); fill(C.misc, css(col.misc));
        c.globalAlpha = 1;
      }
      // koʻchalar: oʻq chizigʻi yuguradi, ketidan yoʻl ochiladi
      var kq = c01(S.kocha);
      if (kq > 0) {
        c.save();
        if (kq < 1) { var w = eo(kq * 1.15 - .15) * 215; c.beginPath(); [[-53.3, 0], [53.3, 0]].forEach(function (p) { ring([p[0] - w, p[1] - 14, p[0] + w, p[1] - 14, p[0] + w, p[1] + 14, p[0] - w, p[1] + 14]); ring([p[0] - 16, p[1] - w, p[0] + 16, p[1] - w, p[0] + 16, p[1] + w, p[0] - 16, p[1] + w]); }); c.clip(); }
        fill(C.walk, css(col.walk), css(ink, .3), .5); fill(C.strip, css(mx(col.walk, col.strip, c01(S.kd))));
        fill(C.road, css(col.road), css(ink, .55), .7); fill(C.park, css(col.road), css(ink, .35), .5); fill(C.mark, css(ink, .5));
        c.restore();
        if (S.oq > 0) { c.beginPath(); OQ.forEach(function (L, i) { part(L, eo(kq * 1.5 - i * .16)); }); c.strokeStyle = css(col.street, S.oq); ln(1.5); c.stroke(); }
      }
      c.restore();
      c.beginPath(); ring(SITE); c.strokeStyle = css(ink, .9); ln(.9); c.stroke();
    }

    function shadows(tun, sv) {
      if (S.soya <= 0) return; c.save(); c.beginPath(); ring(SITE); c.clip();
        c.beginPath(); B.forEach(function (b, i) { if (H[i] > .3) shadowPath(b, H[i], 0, sv); });
        T.forEach(function (t) { var g = tg(t); if (g < .05) return; var z = t.z * g, x = t.x - sv[0] / sv[2] * z, y = t.y - sv[1] / sv[2] * z, R = t.r * g * k, px = X(x, y), py = Y(x, y); c.moveTo(px + R * 2.4, py); c.ellipse(px, py, R * 2.4, R * 1.55, 0, 0, 6.2832); });
        c.fillStyle = css(mx([20, 20, 20], [0, 0, 0], tun), (.14 + .3 * tun) * S.soya); c.fill(); c.restore();
    }
    /* dahalar: har biri oʻz sathida turadigan plita; dalaZ 1 → 0 boʻlganda yer tekislanadi */
    var BZ = [9, 4, 13, 6, 3, 8, 11, 5, 7];
    function tiles(col) {
      var a = c01(S.dala); if (a <= 0) return; var ink = col.ink;
      C.block.forEach(function (b, i) {
        var g = eo(a * 1.6 - i * .07), z = BZ[b.n] * S.dalaZ * g + .8 * g; if (g <= 0) return; b.z = z;
        b.p.forEach(function (r) {
          for (var i = 0; i < r.length; i += 2) {
            var j = (i + 2) % r.length; if (((r[j + 1] - r[i + 1]) - (r[j] - r[i])) > -.02) continue;
            c.beginPath(); c.moveTo(X(r[i], r[i + 1]), Y(r[i], r[i + 1], 0)); c.lineTo(X(r[j], r[j + 1]), Y(r[j], r[j + 1], 0)); c.lineTo(X(r[j], r[j + 1]), Y(r[j], r[j + 1], z)); c.lineTo(X(r[i], r[i + 1]), Y(r[i], r[i + 1], z)); c.closePath();
            c.globalAlpha = S.dalaA; c.fillStyle = css(mx(col.shade, col.lit, Math.abs(r[j] - r[i]) > Math.abs(r[j + 1] - r[i + 1]) ? .75 : .1)); c.fill(); c.strokeStyle = css(ink, .6); ln(.6); c.stroke();
          }
          c.globalAlpha = S.dalaA; c.beginPath(); ring(r, z); c.fillStyle = css(b.u === 'mtm' ? mx(col.plate, col.play, .9) : col.plate); c.fill(); c.strokeStyle = css(ink, .85); ln(.85); c.stroke(); c.globalAlpha = 1;
        });
      });
    }
    function plates(col) {                    // poydevor plitalari
      if (S.poy <= 0) return;
      B.forEach(function (b) { if (H[b.i] > .5) return; var g = back(S.poy * 1.5 - b.d * .5); if (g <= .02) return; box(b.r, .8, .8 + 1.1 * g, col, S.sv, 1, g); });
    }

    function tree(t, col) {
      var g = tg(t); if (g < .03) return;
      var x = X(t.x, t.y), y0 = Y(t.x, t.y), y = Y(t.x, t.y, t.z * g), r = t.r * g * k * 2.05, f = 1 - .7 * S.fok;
      c.strokeStyle = css(col.ink, .7 * f); ln(.7); c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y); c.stroke();
      c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = css(mx(col.tree, col.plate, .75 * S.fok)); c.fill(); c.strokeStyle = css(mx(col.treeL, col.plate, .6 * S.fok)); ln(.75); c.stroke();
      if (S.qish > 0) { var w = r * .98; c.beginPath(); c.arc(x, y, w, Math.PI * .98, Math.PI * 2.02); c.quadraticCurveTo(x + w * .5, y + r * .5 * S.qish, x, y + r * .05); c.quadraticCurveTo(x - w * .5, y + r * .5 * S.qish, x - w, y); c.fillStyle = css(col.qor, .95 * S.qish); c.fill(); }
    }
    /* tomdagi qor: chetidan osilib turgan notekis qalin qatlam */
    function qorchet(b, h, q, ink) {
      b.e.forEach(function (e, n) {
        if (!e.v || (e.nb >= 0 && H[e.nb] >= h - .05)) return; var m = Math.max(1, Math.round(e.L / 3.2)), i, P = function (u, z) { var x = e.a[0] + e.ux * u, y = e.a[1] + e.uy * u; return [X(x, y), Y(x, y, z)]; }, p = P(0, h + q);
        c.beginPath(); c.moveTo(p[0], p[1]); p = P(e.L, h + q); c.lineTo(p[0], p[1]); p = P(e.L, h); c.lineTo(p[0], p[1]);
        for (i = m; i > 0; i--) { var d = (.7 + 2.1 * C.rnd[(b.i * 53 + n * 17 + i) % 6000]) * q, a = P((i - .5) * e.L / m, h - d * 1.6), z = P((i - 1) * e.L / m, h); c.quadraticCurveTo(a[0], a[1], z[0], z[1]); }
        c.closePath(); c.fillStyle = css(mx(col.qor, col.qorS, e.nx * .5 - e.ny * .5 > 0 ? .35 : .85)); c.fill(); c.strokeStyle = css(ink, .45); ln(.5); c.stroke();
      });
    }
    /* maydondagi archa: besh qavat shox, chirogʻi va yulduzi bilan */
    var AR = [12, -20, 46], ARK = 34, SH = ['e0243a', 'f0b429', '4c5bd4', '0f8aa0', 'f2f1ee', 'c2416b'].map(function (h) { return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; });
    function archa() {
      var g = back(S.archa); if (g < .03) return; var x = X(AR[0], AR[1]), y0 = Y(AR[0], AR[1]), u = AR[2] * AZ * k * g, w = u * .31, i, j, ink = col.ink;
      c.beginPath(); c.ellipse(x, y0, w * 1.22, w * .77, 0, 0, 6.2832); c.fillStyle = css(mx(col.qorS, col.plate, .35)); c.fill(); c.strokeStyle = css(ink, .5); ln(.6); c.stroke();
      if (tun > .5) { var gr = c.createRadialGradient(x, y0 - u * .4, 0, x, y0 - u * .4, u * .95); gr.addColorStop(0, css(col.chir, .3)); gr.addColorStop(1, css(col.chir, 0)); c.fillStyle = gr; c.fillRect(x - u, y0 - u * 1.4, u * 2, u * 2); }
      c.beginPath(); c.rect(x - w * .09, y0 - u * .13, w * .18, u * .13); c.fillStyle = css([122, 82, 54]); c.fill(); c.strokeStyle = css(ink, .8); ln(.6); c.stroke();
      for (i = 0; i < 5; i++) {
        var yb = y0 - u * (.1 + i * .165), r = w * (1 - i * .18), yt = yb - u * (.27 - i * .012), n = 6 - (i >> 1), bt = function (q) { return yb + r * .3 * Math.sin(Math.PI * q); };
        c.beginPath(); c.moveTo(x, yt); c.quadraticCurveTo(x + r * .4, yb - u * .07, x + r, yb);
        for (j = n; j > 0; j--) { var q1 = (j - .5) / n, q0 = (j - 1) / n; c.quadraticCurveTo(x - r + 2 * r * (q1 + .25 / n), bt(q1) + r * .16, x - r + 2 * r * q0, bt(q0)); }
        c.quadraticCurveTo(x - r * .4, yb - u * .07, x, yt); c.closePath(); c.fillStyle = css(mx(col.archa, col.archaL, tun > .5 ? 0 : .06 * (4 - i))); c.fill(); c.strokeStyle = css(col.archaL, .95); ln(.8); c.stroke();
        c.beginPath(); c.moveTo(x, yt); c.quadraticCurveTo(x + r * .4, yb - u * .07, x + r, yb); c.quadraticCurveTo(x + r * .62, yb - u * .012, x + r * .34, yb - u * .055); c.quadraticCurveTo(x + r * .1, yb - u * .1, x - r * .12, yb - u * .125); c.closePath(); c.fillStyle = css(col.qor, .92 * S.qish); c.fill();
      }
      for (i = 0; i < 5; i++) { var y1 = y0 - u * (.1 + i * .165), r1 = w * (1 - i * .18), m = 6 - i; for (j = 0; j <= m; j++) { var t = j / m, px = x - r1 * .86 + 1.72 * r1 * t, py = y1 - u * .035 + r1 * .3 * Math.sin(Math.PI * t) - u * .015 * (1 - t), R = Math.max(1.3, u * .017), cc = SH[(i * 2 + j) % 6]; if (tun > .5) { c.beginPath(); c.arc(px, py, R * 2.4, 0, 6.2832); c.fillStyle = css(cc, .3); c.fill(); } c.beginPath(); c.arc(px, py, R, 0, 6.2832); c.fillStyle = css(cc); c.fill(); } }
      var sy = y0 - u * (.1 + .66 + .222), R2 = u * .07; c.beginPath(); for (i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? R2 * .45 : R2; c.lineTo(x + Math.cos(a) * q, sy + Math.sin(a) * q); } c.closePath(); c.fillStyle = css(SH[1]); c.fill(); c.strokeStyle = css(mx(SH[1], [90, 50, 0], .5)); ln(.6); c.stroke();
    }
    function wq(a, u0, z0, u1, z1) {          // devor tekisligidagi toʻrtburchak (a — devor, u — m, z — m)
      var x0 = a.a[0] + a.ux * u0, y0 = a.a[1] + a.uy * u0, x1 = a.a[0] + a.ux * u1, y1 = a.a[1] + a.uy * u1;
      c.moveTo(X(x0, y0), Y(x0, y0, z0)); c.lineTo(X(x1, y1), Y(x1, y1, z0)); c.lineTo(X(x1, y1), Y(x1, y1, z1)); c.lineTo(X(x0, y0), Y(x0, y0, z1)); c.closePath();
    }
    function bino(b, col, sv, tun) {
      var h = H[b.i]; if (h < .05) return; var ink = col.ink, sl = Math.hypot(sv[0], sv[1], sv[2]), me = b.i === S.fokI, dim = me ? 0 : S.fok, al = 1 - .62 * dim, q, e;
      if (me && S.fasad > 0) { window.Fasad && window.Fasad(api, b, h, col, sv, S); return; }
      var ex = S.ajr ? S.ajr[b.i] || 0 : 0;
      if (ex > .01) { portla(b, h, ex, col, sv, sl); return; }
      for (q = 0; q < b.e.length; q++) {
        e = b.e[q]; if (!e.v) continue; var z0 = e.nb >= 0 ? H[e.nb] : 0; if (z0 >= h - .02) continue;
        var L = lit(e, sv, sl), fl = mx(mx(col.shade, col.lit, L), col.plate, .5 * dim);
        c.beginPath(); wq(e, 0, z0, e.L, h); c.fillStyle = css(fl); c.fill();
        if (e.L > 5) windows(b, e, z0, h, col, L, tun, al);
        c.beginPath(); var a = e.a; c.moveTo(X(a[0], a[1]), Y(a[0], a[1], h)); c.lineTo(X(a[0], a[1]), Y(a[0], a[1], z0)); c.lineTo(X(a[2], a[3]), Y(a[2], a[3], z0)); c.lineTo(X(a[2], a[3]), Y(a[2], a[3], h));
        c.strokeStyle = css(ink, .75 * al); ln(.75); c.stroke();
      }
      var t = h + 2 * c01(S.qish) * (1 - dim); if (S.qish > 0 && h > 3) qorchet(b, h, t - h, ink);
      c.beginPath(); ring(b.r, t); c.fillStyle = css(b.u === 'mtm' ? mx(col.roof, col.mark, .85 * S.rang) : col.roof); c.fill();
      if (S.soya > 0) {                       // baland qoʻshnidan tomga tushgan soya
        var any = false;
        for (var m = 0; m < B.length; m++) { var o = B[m]; if (H[m] > h + 1 && Math.hypot(o.cx - b.cx, o.cy - b.cy) < 70) { if (!any) { c.save(); c.beginPath(); ring(b.r, t); c.clip(); c.beginPath(); any = true; } shadowPath(o, H[m], t, sv); } }
        if (any) { c.fillStyle = 'rgba(0,0,0,' + (.13 + .2 * tun) * S.soya * (1 - dim) + ')'; c.fill(); c.restore(); }
      }
      c.beginPath(); var thin = [];
      b.e.forEach(function (e) { var a = e.a; if (e.nb >= 0 && Math.abs(H[e.nb] - h) < .05) { thin.push(a); return; } c.moveTo(X(a[0], a[1]), Y(a[0], a[1], t)); c.lineTo(X(a[2], a[3]), Y(a[2], a[3], t)); });
      c.strokeStyle = css(ink, .95 * al); ln(1); c.stroke();
      if (thin.length) { c.beginPath(); thin.forEach(function (a) { c.moveTo(X(a[0], a[1]), Y(a[0], a[1], t)); c.lineTo(X(a[2], a[3]), Y(a[2], a[3], t)); }); c.strokeStyle = css(ink, .28 * al); ln(.5); c.stroke(); }
      if (b.t.length && h > b.h - .01) box(b.t, t, t + 2.4, col, sv, sl, al);
    }
    function lit(e, sv, sl) { return cl((e.nx * sv[0] + e.ny * sv[1]) / sl * 1.5, 0, 1); }
    function windows(b, e, z0, h, col, L, tun, al) {
      var nw = Math.max(1, Math.round(e.L / 3.4)), sp = e.L / nw, ww = sp * .2, f, j, ch = S.chir, on = [], id = b.i * 131 + (e.nx < -.5 ? 61 : 7);
      c.beginPath();
      for (f = 0; f < b.f; f++) {
        var zb = f * QV + (f ? 1 : .5), zt = f * QV + 2.6; if (zb < z0 || zt > h) continue;
        for (j = 0; j < nw; j++) { var u = (j + .5) * sp; if (ch > 0 && C.rnd[(id + f * 17 + j * 3) % 6000] < ch * .62) { on.push(u, zb, zt); continue; } wq(e, u - ww, zb, u + ww, zt); }
      }
      c.fillStyle = css(col.win, (tun > .5 ? .55 : .16 + .3 * (1 - L * .5)) * al); c.fill();
      if (on.length) { c.beginPath(); for (j = 0; j < on.length; j += 3) wq(e, on[j] - ww, on[j + 1], on[j] + ww, on[j + 2]); c.fillStyle = css(col.chir, .95); c.fill(); }
    }
    /* sichqoncha ostidagi bino qavatlarga ajraladi */
    function portla(b, h, ex, col, sv, sl) {
      var gap = 1.9 * ex;
      for (var f = 0; f < b.f; f++) {
        var z = f * (QV + gap), z1 = z + QV - .25 * ex;
        for (var q = 0; q < b.e.length; q++) {
          var e = b.e[q]; if (!e.v) continue; var zn = e.nb >= 0 ? H[e.nb] : 0; if (zn >= z1) continue; var L = lit(e, sv, sl);
          c.beginPath(); wq(e, 0, Math.max(z, zn), e.L, z1); c.fillStyle = css(mx(col.shade, col.lit, L)); c.fill();
          if (e.L > 5 && zn < z + .5) { var nw = Math.max(1, Math.round(e.L / 3.4)), sp = e.L / nw, ww = sp * .2; c.beginPath(); for (var j = 0; j < nw; j++) { var u = (j + .5) * sp; wq(e, u - ww, z + .9, u + ww, z + 2.5); } c.fillStyle = css(col.win, .16 + .3 * (1 - L * .5)); c.fill(); }
          c.beginPath(); wq(e, 0, Math.max(z, zn), e.L, z1); c.strokeStyle = css(col.ink, .75); ln(.7); c.stroke();
        }
        c.beginPath(); ring(b.r, z1); c.fillStyle = css(f === b.f - 1 ? col.roof : mx(col.plate, col.mr, .06)); c.fill(); c.strokeStyle = css(col.ink, .9); ln(f === b.f - 1 ? 1 : .6); c.stroke();
      }
      if (b.t.length) box(b.t, b.f * (QV + gap) - gap - .25 * ex, b.f * (QV + gap) - gap + 2.2, col, sv, sl, 1);
    }
    function box(r, z0, z1, col, sv, sl, al) {
      for (var i = 0; i < r.length; i += 2) {
        var j = (i + 2) % r.length, dx = r[j] - r[i], dy = r[j + 1] - r[i + 1], L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L; if (nx + ny > -.02) continue;
        c.beginPath(); c.moveTo(X(r[i], r[i + 1]), Y(r[i], r[i + 1], z0)); c.lineTo(X(r[j], r[j + 1]), Y(r[j], r[j + 1], z0)); c.lineTo(X(r[j], r[j + 1]), Y(r[j], r[j + 1], z1)); c.lineTo(X(r[i], r[i + 1]), Y(r[i], r[i + 1], z1)); c.closePath();
        c.fillStyle = css(mx(col.shade, col.lit, cl((nx * sv[0] + ny * sv[1]) / Math.hypot(sv[0], sv[1], sv[2]) * 1.5, 0, 1))); c.fill(); c.strokeStyle = css(col.ink, .6 * al); ln(.55); c.stroke();
      }
      c.beginPath(); ring(r, z1); c.fillStyle = css(col.roof); c.fill(); c.strokeStyle = css(col.ink, .7 * al); ln(.6); c.stroke();
    }

    /* yozuv, quyosh yoʻli, radius — chizma ustida */
    function txt(s, x, y, w, col, a, al) { c.font = (w || 500) + ' ' + Math.round(cl(11.5 * Math.sqrt(k / .8), 9.5, 13)) + 'px "IBM Plex Mono",monospace'; c.textAlign = al || 'center'; c.textBaseline = 'middle'; c.fillStyle = css(col, a); c.fillText(s, x, y); }
    function sunPt(v, R) { return [X(v[0] * R, v[1] * R), Y(v[0] * R, v[1] * R, v[2] * R)]; }
    var RQ = 262;
    function over(col, sv) {
      if (S.yor > 0) C.block.forEach(function (b) { if (b.a < .1) return; var x = X(b.c[0], b.c[1]), y = Y(b.c[0], b.c[1], b.z || 0); txt('D-' + (b.n + 1), x, y - 7, 600, col.ink, S.yor); if (b.a >= .5 || k > .62) txt(String(b.a).replace('.', S.verg || ',') + ' ' + (S.ga || 'ga'), x, y + 8, 500, col.ink, .6 * S.yor); });
      if (S.olch > 0) {
        var g = eo(S.olch), a = .75 * S.olch; c.strokeStyle = css(col.ink, a); ln(.7);
        [[-160, -140, 160, -140, 320], [-175, -125, -175, 125, 250]].forEach(function (d) {
          var m = [(d[0] + d[2]) / 2, (d[1] + d[3]) / 2], hx = (d[2] - d[0]) / 2 * g, hy = (d[3] - d[1]) / 2 * g; c.beginPath(); c.moveTo(X(m[0] - hx, m[1] - hy), Y(m[0] - hx, m[1] - hy)); c.lineTo(X(m[0] + hx, m[1] + hy), Y(m[0] + hx, m[1] + hy));
          [-1, 1].forEach(function (s) { var x = m[0] + hx * s, y = m[1] + hy * s, px = hy ? 4 : 0, py = hx ? 4 : 0; c.moveTo(X(x - px, y - py), Y(x - px, y - py)); c.lineTo(X(x + px, y + py), Y(x + px, y + py)); }); c.stroke();
          var tx = m[0] - (hy ? 12 : 0), ty = m[1] - (hx ? 12 : 0); txt(Math.round(d[4] * g) + ' m', X(tx, ty), Y(tx, ty) + 4, 500, col.ink, S.olch);
        });
      }
      if (S.rad > 0) {                       // bogʻchadan piyoda radius
        var m = B[S.mtm], o = [m.cx, m.cy]; c.save(); c.beginPath(); ring(SITE); c.clip();
        [100, 200, 300].forEach(function (R, i) { var g = eo(S.rad * 1.7 - i * .3); if (g <= 0) return; c.beginPath(); c.ellipse(X(o[0], o[1]), Y(o[0], o[1]), 1.4142 * AX * k * R * g, 1.4142 * AY * k * R * g, 0, 0, 6.2832); c.strokeStyle = css(col.mark, S.radA); ln(1.5); c.stroke(); });
        c.restore();
        [100, 200, 300].forEach(function (R, i) { var g = c01(S.rad * 3 - 1.2 - i * .4) * S.radA; if (g <= 0) return; var u = [2.62, 2.86, 2.78][i], x = o[0] + R * Math.cos(u), y = o[1] + R * Math.sin(u); var px = X(x, y), py = Y(x, y); c.font = '600 11px "IBM Plex Mono",monospace'; c.fillStyle = css(col.plate, .92 * g); var w = 44; c.beginPath(); c.roundRect(px - w / 2, py - 9, w, 18, 9); c.fill(); c.strokeStyle = css(col.mark, g); ln(.8); c.stroke(); txt(R + ' m', px, py + .5, 600, col.mark, g); });
      }
      if (S.quy > 0) {
        var i, p, v = quyosh(S.soat), a1 = S.quyY === undefined ? S.quy : S.quyY;
        if (a1 > 0) { c.beginPath(); for (i = 0; i <= 48; i++) { p = sunPt(quyoshXom(6.2 + i / 48 * 11.6), RQ); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.strokeStyle = css(col.sun, .75 * a1); ln(.9); c.setLineDash([1.5, 5]); c.stroke(); c.setLineDash([]); }
        p = sunPt(quyoshXom(S.soat), RQ); var R = 9 * Math.sqrt(k) * back(S.quy);
        c.beginPath(); c.arc(p[0], p[1], R * 2.1, 0, 6.2832); c.fillStyle = css(col.sun, .14 * S.quy); c.fill();
        c.beginPath(); c.arc(p[0], p[1], R, 0, 6.2832); c.fillStyle = css(col.sun, S.quy); c.fill();
        if (a1 > .3) { var hh = Math.floor(S.soat), mm = Math.floor((S.soat - hh) * 6) * 10; txt((hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm, p[0], p[1] - R * 2.1 - 10, 600, col.ink, a1); }
      }
    }
    function quyoshXom(t) { var h = (t - 12) * 15 * Math.PI / 180; return [-Math.sin(h), -Math.sin(LAT) * Math.cos(h), Math.cos(LAT) * Math.cos(h)]; }

    var DEF = { qish: 0, archa: 0, taxta: 1, suv: 1, kocha: 1, oq: 0, kd: 1, yash: 1, soya: 1, dala: 0, dalaZ: 0, dalaA: 1, poy: 0, qav: 1, yor: 0, olch: 0, soat: 10, quy: 0, rang: 0, rad: 0, radA: 1, tun: 0, chir: 0, fok: 0, fokI: -1, fasad: 0, ajr: null, yk: 0, cx: 0, cy: 0 };
    var col = {}, sv = null, tun = 0, K = null;
    function tayyor(st) {
      S = Object.assign({}, DEF, st); ox = S.ox; oy = S.oy; k = S.k; cx = S.cx; cy = S.cy; tun = c01(S.tun);
      for (var n in P) col[n] = mx(P[n][0], P[n][1], tun); sv = S.sv = quyosh(S.soat); heights();
      if (S.qish > 0) {                       // yangi yil: yer, daraxt va suv qishki rangga oʻtadi (js/bayram.js)
        var Q = c01(S.qish); ['lawn', 'strip', 'apron', 'path', 'walk', 'misc', 'plate'].forEach(function (n) { col[n] = mx(col[n], col.qorY, .92 * Q); });
        ['sport', 'play'].forEach(function (n) { col[n] = mx(col[n], col.qorY, .7 * Q); }); col.road = mx(col.road, col.qorS, .55 * Q); col.water = mx(col.water, col.muz, .75 * Q);
        col.tree = mx(col.tree, col.qorS, .8 * Q); col.treeL = mx(col.treeL, [104, 134, 154], .75 * Q); col.roof = mx(col.roof, col.qor, Q); col.side = mx(col.side, col.qorS, .6 * Q);
      }
      if (S.yk > 0) { ['lawn', 'strip'].forEach(function (n) { col[n] = mx(col[n], col.treeL, .3 * S.yk); }); col.sport = mx(col.sport, col.treeL, .3 * S.yk); col.tree = mx(col.tree, col.treeL, .55 * S.yk); }
    }
    function toza() { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, Hh); c.lineJoin = 'round'; c.lineCap = 'round'; }
    function past() { ground(col, sv, tun); tiles(col); plates(col); shadows(tun, sv); }
    function tepa() {
      var ti = 0, i; for (i = 0; i < B.length; i++) { for (; ti < T.length && T[ti].k <= i; ti++) tree(T[ti], col); if (i === ARK && S.archa > 0) archa(); bino(B[i], col, sv, tun); }
      for (; ti < T.length; ti++) tree(T[ti], col); over(col, sv);
    }
    function draw(st, orta) { if (!D) return; tayyor(st); K = null; toza(); past(); if (orta) orta(c, X, Y, col, k); tepa(); }
    /* sahna oʻzgarmagan, faqat koʻchadagi harakat: yer va binolar ikki tayyor qatlamda turadi */
    function jonli(orta) {
      if (!D || !S) return; var c0 = c;
      if (!K) {
        K = [past, tepa].map(function (f) { var q = document.createElement('canvas'); q.width = cv.width; q.height = cv.height; c = api.c = q.getContext('2d'); toza(); f(); return q; });
        c = api.c = c0;
      }
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(K[0], 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineCap = 'round'; orta(c, X, Y, col, k); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(K[1], 0, 0);
    }
    /* nuqta qaysi bino ustida (ekran koordinatasi) */
    function hit(px, py) {
      if (!B || !S) return -1;
      for (var i = B.length - 1; i >= 0; i--) {
        var b = B[i], h = H[i]; if (h < 3) continue; c.beginPath(); ring(b.r, h);
        for (var q = 0; q < b.e.length; q++) if (b.e[q].v) { var e = b.e[q], z0 = e.nb >= 0 ? H[e.nb] : 0; if (z0 < h) wq(e, 0, z0, e.L, h); }
        if (c.isPointInPath(px * dpr, py * dpr)) return i;
      }
      return -1;
    }
    function proj(x, y, z) { return [X(x, y), Y(x, y, z)]; }
    var api = { c: c, X: X, Y: Y, wq: wq, ring: ring, ln: ln, css: css, mx: mx, lit: lit, eo: eo, c01: c01, QV: QV, bino: bino };
    return { data: data, size: size, draw: draw, jonli: jonli, hit: hit, quyoshXY: function (t) { return sunPt(quyoshXom(t), RQ); }, ctx: c, proj: proj, archaXY: function () { return [X(AR[0], AR[1]), Y(AR[0], AR[1], AR[2])]; }, bino: function (i) { return B[i]; }, soni: function () { return B.length; } };
  };
  window.Chizma.quyosh = quyosh;
})();
