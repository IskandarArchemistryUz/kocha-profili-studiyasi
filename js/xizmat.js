/* Bosh sahifa (07.12): «tirik» xizmat kartalari.
   Har karta maydonida xizmat motivi nuqtalar bilan chiziladi — sahifa to‘rining panjarasida (qadam 6 px;
   to‘r nuqtalari 18 px da, ya’ni har 3-katak), rangi — xizmat rangi (--c).
   Motiv kichik kanvasga vektor bilan chiziladi (1 katak = 1 piksel): antialias qoplami = nuqta qiymati.
   Ko‘ringanda bir marta chizilib chiqadi (1,4 s); sichqoncha ustida — motiv harakatlanadi, kursor atrofida nuqtalar suriladi;
   sensorli ekranda — to‘liq ko‘ringan karta harakatlanadi; harakat kamaytirilgan rejimda — statik kadr. */
(function () {
  var els = [].slice.call(document.querySelectorAll('.st .xk[data-m]'));
  if (!els.length || !document.createElement('canvas').getContext) return;
  var SP = 6, R = 70, STR = 6, T0 = 2.4, REV = 1.4, EF = 26;
  var mm = function (q) { return !!(window.matchMedia && matchMedia(q).matches); };
  var still = mm('(prefers-reduced-motion: reduce)'), touch = mm('(hover: none)');
  var root = document.querySelector('.st.th') || document.body;
  var C0 = [220, 217, 210, 1], dpr = 1, raf = 0, last = 0;

  function rgba(css) {
    var c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#000'; c.fillStyle = css;
    var s = c.fillStyle;
    if (s[0] === '#') return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1];
    var m = s.match(/[\d.]+/g); return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]];
  }
  function rnd(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var sm = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  var A = function (a) { return 'rgba(0,0,0,' + a + ')'; };

  /* ---- motivlar: (c — kichik kanvas konteksti, maydon koordinatasida; w, h — maydon o‘lchami, px; t — vaqt, s; k — karta) ---- */
  function isoP(cx, cy, s) { return function (x, y, z) { return [cx + (x - y) * 0.866 * s, cy + (x + y) * 0.5 * s - (z || 0) * s]; }; }
  function poly(c, P, pts) { c.beginPath(); for (var i = 0; i < pts.length; i++) { var q = P(pts[i][0], pts[i][1], pts[i][2]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } c.closePath(); }
  function box(c, P, b, lw) {          // b: [x0, y0, x1, y1, z] — orqadagini yopadi, so‘ng uch yuz va qirralar
    var x0 = b[0], y0 = b[1], x1 = b[2], y1 = b[3], z = b[4];
    var top = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], fy = [[x0, y1, 0], [x1, y1, 0], [x1, y1, z], [x0, y1, z]], fx = [[x1, y0, 0], [x1, y1, 0], [x1, y1, z], [x1, y0, z]];
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
    [top, fy, fx].forEach(function (f) { poly(c, P, f); c.fill(); });
    c.globalCompositeOperation = 'source-over'; c.lineWidth = lw; c.lineJoin = 'round';
    poly(c, P, fy); c.fillStyle = A(0.16); c.fill(); c.strokeStyle = A(1); c.stroke();
    poly(c, P, fx); c.fillStyle = A(0.42); c.fill(); c.stroke();
    poly(c, P, top); c.fillStyle = A(0.05); c.fill(); c.stroke();
  }
  var M = {};
  M.mr = function (c, w, h, t, k) {           // daha: perimetral seksiyalar, hovli; ustida — qavatlar «nafas oladi»
    var D = [[0, 0, 15, 7, 7], [15, 0, 36, 7, 12], [29, 7, 36, 21, 9], [20, 21, 36, 28, 5], [0, 21, 20, 28, 6], [0, 7, 7, 21, 8]];
    var s = Math.min((w - 16) / (64 * 0.866), (h - 14) / (32 + 13)), P = isoP(w / 2 - 4 * 0.866 * s, h / 2 - 9.5 * s + 4, s);
    c.lineWidth = 2.5; c.strokeStyle = A(0.45); poly(c, P, [[-4, -4], [40, -4], [40, 32], [-4, 32]]); c.stroke();
    c.fillStyle = A(0.08); poly(c, P, [[7, 7], [29, 7], [29, 21], [7, 21]]); c.fill();
    [[12, 11], [21, 16], [24, 10]].forEach(function (p, i) { var q = P(p[0], p[1], 0); c.beginPath(); c.arc(q[0], q[1] - 3, 3.6 + i * 0.4, 0, 6.283); c.fillStyle = A(0.55); c.fill(); });
    D.map(function (b, i) { return [b[0], b[1], b[2], b[3], b[4] * (1 + 0.22 * Math.sin(t * 1.5 + i * 1.1))]; })
      .sort(function (a, b) { return (a[0] + a[1]) - (b[0] + b[1]); }).forEach(function (b) { box(c, P, b, 4.2); });
  };
  M.ks = function (c, w, h, t) {             // chorraha: asfalt, chekkalar, oqayotgan bo‘lak chizig‘i, zebra, mashinalar
    var hy = h * 0.5, hw = 42, vx = w * 0.6, vw = 42, L = Math.max(w, h) + 40, i;
    c.fillStyle = A(0.13); c.fillRect(0, hy - hw / 2, w, hw); c.fillRect(vx - vw / 2, 0, vw, h);
    c.lineWidth = 3; c.strokeStyle = A(0.45); c.beginPath();
    c.moveTo(0, hy - hw / 2 - 12); c.lineTo(vx - vw / 2 - 12, hy - hw / 2 - 12); c.lineTo(vx - vw / 2 - 12, 0);
    c.moveTo(vx + vw / 2 + 12, 0); c.lineTo(vx + vw / 2 + 12, hy - hw / 2 - 12); c.lineTo(w, hy - hw / 2 - 12);
    c.moveTo(0, hy + hw / 2 + 12); c.lineTo(vx - vw / 2 - 12, hy + hw / 2 + 12); c.lineTo(vx - vw / 2 - 12, h);
    c.moveTo(vx + vw / 2 + 12, h); c.lineTo(vx + vw / 2 + 12, hy + hw / 2 + 12); c.lineTo(w, hy + hw / 2 + 12); c.stroke();
    c.lineWidth = 5; c.strokeStyle = A(1); c.beginPath();
    c.moveTo(0, hy - hw / 2); c.lineTo(vx - vw / 2, hy - hw / 2); c.lineTo(vx - vw / 2, 0);
    c.moveTo(vx + vw / 2, 0); c.lineTo(vx + vw / 2, hy - hw / 2); c.lineTo(w, hy - hw / 2);
    c.moveTo(0, hy + hw / 2); c.lineTo(vx - vw / 2, hy + hw / 2); c.lineTo(vx - vw / 2, h);
    c.moveTo(vx + vw / 2, h); c.lineTo(vx + vw / 2, hy + hw / 2); c.lineTo(w, hy + hw / 2); c.stroke();
    c.lineWidth = 3.4; c.strokeStyle = A(0.75); c.setLineDash([12, 9]); c.lineDashOffset = -t * 30;
    c.beginPath(); c.moveTo(0, hy); c.lineTo(vx - vw / 2 - 16, hy); c.moveTo(vx + vw / 2 + 16, hy); c.lineTo(w, hy);
    c.moveTo(vx, 0); c.lineTo(vx, hy - hw / 2 - 16); c.moveTo(vx, hy + hw / 2 + 16); c.lineTo(vx, h); c.stroke(); c.setLineDash([]);
    c.fillStyle = A(0.85);
    for (i = 0; i < 4; i++) { var o = -hw / 2 + 5 + i * 9.5; c.fillRect(vx - vw / 2 - 13, hy + o, 10, 4.5); c.fillRect(vx + vw / 2 + 3, hy + o, 10, 4.5); c.fillRect(vx + o, hy - hw / 2 - 13, 4.5, 10); c.fillRect(vx + o, hy + hw / 2 + 3, 4.5, 10); }
    c.fillStyle = A(1);
    [[0, 1, 0.08], [0, 1, 0.5], [0, -1, 0.28], [0, -1, 0.76], [1, 1, 0.18], [1, -1, 0.62]].forEach(function (v) {
      var d = ((v[2] * L + t * 30 * v[1]) % L + L) % L - 20;
      if (v[0] === 0) { var y = hy + (v[1] > 0 ? hw / 4 : -hw / 4), x = v[1] > 0 ? d : w - d; if (Math.abs(x - vx) > vw / 2 + 4) c.fillRect(x - 8, y - 4, 16, 8); }
      else { var x2 = vx + (v[1] > 0 ? -vw / 4 : vw / 4), y2 = v[1] > 0 ? d : h - d; if (Math.abs(y2 - hy) > hw / 2 + 4) c.fillRect(x2 - 4, y2 - 8, 8, 16); }
    });
  };

  M.joy = function (c, w, h, t, k) {          // izoxronalar 5 · 10 · 15 daqiqa, atrof binolari, xizmat nuqtalari
    var r = rnd(7), cx = w * 0.44, cy = h * 0.52, R0 = Math.min(w * 0.42, h * 0.6), i;
    c.fillStyle = A(0.3);
    for (i = 0; i < 26; i++) { var x = r() * w, y = r() * h, a = 9 + r() * 9, b = 8 + r() * 7; c.fillRect(x, y, a, b); }
    [1, 0.64, 0.32].forEach(function (f, j) {
      var Rk = R0 * f * (1 + 0.04 * Math.sin(t * 1.4 - j * 0.9));
      c.beginPath();
      for (var q = 0; q <= 64; q++) { var th = q / 64 * 6.2832, rr = Rk * (1 + 0.1 * Math.sin(3 * th + j) + 0.06 * Math.sin(5 * th + 2 * j)); var px = cx + Math.cos(th) * rr * 1.3, py = cy + Math.sin(th) * rr * 0.82; if (q) c.lineTo(px, py); else c.moveTo(px, py); }
      c.closePath(); if (j === 2) { c.fillStyle = A(0.22); c.fill(); }
      c.lineWidth = [4, 4.6, 5.4][j]; c.strokeStyle = A([0.6, 0.85, 1][j]); c.stroke();
    });
    var pr = (t * 0.25) % 1;
    if (k.la > 0.01) { c.beginPath(); c.ellipse(cx, cy, R0 * pr * 1.3, R0 * pr * 0.82, 0, 0, 6.283); c.lineWidth = 4; c.strokeStyle = A(0.7 * (1 - pr) * k.la); c.stroke(); }
    c.fillStyle = A(1);
    [[cx, cy, 6.5], [cx + 54, cy - 30, 5], [cx - 66, cy + 22, 5], [cx + 22, cy + 48, 5], [cx - 34, cy - 46, 5]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], p[2], 0, 6.283); c.fill(); });
  };

  M.bog = function (c, w, h, t, k) {          // daraxt tojlari va yo‘lak; ustida — shamolda tebranadi
    if (!k.trees || k.trees.w !== w) {
      var r = rnd(11), T = []; T.w = w;
      for (var n = 0; n < 600 && T.length < 14; n++) {
        var x = 14 + r() * (w - 28), y = 14 + r() * (h - 28), rr = 12 + r() * 11, ok = true;
        for (var i = 0; i < T.length; i++) if (Math.hypot(T[i][0] - x, T[i][1] - y) < (T[i][2] + rr) * 1.02) { ok = false; break; }
        if (Math.abs(y - (h * 0.82 - x * 0.48 * h / w)) < rr + 10) ok = false;
        if (ok) T.push([x, y, rr]);
      }
      k.trees = T;
    }
    c.lineWidth = 14; c.strokeStyle = A(0.22); c.lineCap = 'round';
    c.beginPath(); c.moveTo(-10, h * 0.82 + 5); c.bezierCurveTo(w * 0.35, h * 0.6, w * 0.6, h * 0.52, w + 10, h * 0.34); c.stroke();
    k.trees.forEach(function (p, i) {
      var sx = 2.2 * Math.sin(t * 1.2 + i * 1.7), sy = 1 * Math.cos(t * 0.9 + i);
      c.beginPath(); c.arc(p[0] + sx, p[1] + sy, p[2], 0, 6.283); c.fillStyle = A(0.26); c.fill(); c.lineWidth = 4; c.strokeStyle = A(0.95); c.stroke();
      c.beginPath(); c.arc(p[0], p[1], 3.4, 0, 6.283); c.fillStyle = A(1); c.fill();
    });
  };

  M.ys = function (k, t) {                    // relyef gorizontallari va toshqin; ustida — suv sathi ko‘tarilib-tushadi (katak bo‘yicha hisob)
    var V = k.vals, lv = 0.16 + 0.05 * Math.sin(t * 0.9) * k.la;
    for (var j = 0; j < k.rows; j++) for (var i = 0; i < k.cols; i++) {
      var u = (k.x0 + i * SP) / k.w, v = (k.y0 + j * SP) / k.h;
      var H = 0.7 * Math.exp(-((u - 0.28) * (u - 0.28) + (v - 0.3) * (v - 0.3)) / 0.07) + 0.5 * Math.exp(-((u - 0.75) * (u - 0.75) + (v - 0.55) * (v - 0.55)) / 0.05) + 0.08 * Math.sin(u * 9 + v * 4) + 0.12 * (1 - v) * u;
      var f = H * 6, n = Math.round(f), d = Math.abs(f - n), lw = n % 3 === 0 ? 0.24 : 0.17;
      var line = sm(lw, lw * 0.35, d), water = H < lv ? 0.34 + 0.2 * sm(lv, lv - 0.08, H) : 0;
      V[j * k.cols + i] = Math.max(line * (n % 3 === 0 ? 1 : 0.75), water);
    }
  };
  M.chz = function (c, w, h, t, k) {          // varaq: ramka, shtamp, kichik reja; ustida — chizma qaytadan «bosiladi»
    var x0 = 12, y0 = 18, sw = w - 36, sh = h - 28;
    c.lineWidth = 3.4; c.strokeStyle = A(0.45); c.strokeRect(x0 + 12, y0 - 10, sw, sh);
    c.globalCompositeOperation = 'destination-out'; c.fillRect(x0 - 2, y0 - 2, sw + 4, sh + 4); c.globalCompositeOperation = 'source-over';
    c.lineWidth = 5; c.strokeStyle = A(1); c.strokeRect(x0, y0, sw, sh);
    c.lineWidth = 2.6; c.strokeStyle = A(0.55); c.strokeRect(x0 + 10, y0 + 10, sw - 20, sh - 20);
    var tx = x0 + sw - 10 - 84, ty = y0 + sh - 10 - 32;
    c.lineWidth = 3.4; c.strokeStyle = A(0.9); c.strokeRect(tx, ty, 84, 32);
    c.beginPath(); c.moveTo(tx, ty + 13); c.lineTo(tx + 84, ty + 13); c.moveTo(tx + 32, ty + 13); c.lineTo(tx + 32, ty + 32); c.stroke();
    var q = 1 - k.la * (1 - Math.min(1, (t * 0.4) % 1.3)), ax = x0 + 24, ay = y0 + 22, aw = sw - 140, ah = sh - 44;
    var shapes = [[ax, ay, aw * 0.44, ah * 0.42], [ax + aw * 0.54, ay, aw * 0.46, ah * 0.42], [ax, ay + ah * 0.58, aw * 0.44, ah * 0.42], [ax + aw * 0.54, ay + ah * 0.58, aw * 0.3, ah * 0.42]];
    c.lineWidth = 4; c.strokeStyle = A(1);
    shapes.forEach(function (r, i) { var L = 2 * (r[2] + r[3]), qq = Math.max(0, Math.min(1, q * 4 - i)); if (qq <= 0) return; c.setLineDash([L * qq, L]); c.strokeRect(r[0], r[1], r[2], r[3]); c.fillStyle = A(0.3 * qq); c.fillRect(r[0], r[1], r[2], r[3]); });
    c.setLineDash([]);
    var nx = x0 + sw - 32, ny = y0 + 32; c.beginPath(); c.moveTo(nx, ny - 12); c.lineTo(nx + 7, ny + 7); c.lineTo(nx - 7, ny + 7); c.closePath(); c.fillStyle = A(1); c.fill();
  };

  M.dk = function (c, w, h, t, k) {           // fasad: derazalar, 1-qavat do‘konlari, peshlavha zonasi va uning o‘lchami
    var bx = w * 0.18, bw = w * 0.58, by = 12, bh = h - 22, gy = by + bh, f, i, b;
    c.lineWidth = 5; c.strokeStyle = A(1); c.strokeRect(bx, by, bw, bh);
    c.beginPath(); c.moveTo(4, gy); c.lineTo(w - 4, gy); c.stroke();
    var fl = 4, fh = (bh - 52) / fl, cw = (bw - 16) / 5;
    c.fillStyle = A(0.5);
    for (f = 0; f < fl; f++) for (i = 0; i < 5; i++) c.fillRect(bx + 8 + i * cw + 5, by + 8 + f * fh + 4, cw - 10, fh - 12);
    var sy = gy - 50, pulse = 0.6 + k.la * (0.4 * Math.sin(t * 2.2));
    c.lineWidth = 3; c.strokeStyle = A(0.6); c.beginPath(); c.moveTo(bx, sy); c.lineTo(bx + bw, sy); c.stroke();
    for (b = 0; b < 3; b++) {
      var px = bx + 8 + b * (bw - 16) / 3, pw = (bw - 16) / 3 - 8;
      c.fillStyle = A(b === 1 ? pulse + 0.4 : 0.85); c.fillRect(px, sy + 5, pw, 9);
      c.fillStyle = A(0.14); c.fillRect(px, sy + 19, pw, 31); c.lineWidth = 3.4; c.strokeStyle = A(0.9); c.strokeRect(px, sy + 19, pw, 31);
    }
    var dx = bx + bw + 16; c.lineWidth = 2.6; c.strokeStyle = A(0.85);
    c.beginPath(); c.moveTo(dx, sy + 5); c.lineTo(dx, sy + 14); c.moveTo(dx - 5, sy + 5); c.lineTo(dx + 5, sy + 5); c.moveTo(dx - 5, sy + 14); c.lineTo(dx + 5, sy + 14);
    c.moveTo(dx, sy + 19); c.lineTo(dx, gy); c.moveTo(dx - 5, gy - 0.5); c.lineTo(dx + 5, gy - 0.5); c.stroke();
    if (k.la > 0.01) { var px1 = bx + 8 + (bw - 16) / 3; c.lineWidth = 3; c.strokeStyle = A(0.8 * k.la * (0.5 + 0.5 * Math.sin(t * 2.2))); c.setLineDash([5, 5]); c.strokeRect(px1 - 6, sy - 1, (bw - 16) / 3 + 4, 21); c.setLineDash([]); }
  };

  M.ren = function (c, w, h, t, k) {          // zarrachalar: tartibsizdan bino siluetiga yig‘iladi (eskiz → tasvir)
    if (!k.pts || k.pts.w !== w) {
      var r = rnd(23), pts = []; pts.w = w;
      var s = Math.min(w / 64, h / 40), P = isoP(w * 0.46, h * 0.36, s), E = [];
      [[0, 0, 14, 10, 12], [16, 2, 26, 12, 7]].forEach(function (b) {
        var x0 = b[0], y0 = b[1], x1 = b[2], y1 = b[3], z = b[4];
        E.push([[x0, y1, 0], [x1, y1, 0]], [[x1, y1, 0], [x1, y0, 0]], [[x0, y1, 0], [x0, y1, z]], [[x1, y1, 0], [x1, y1, z]], [[x1, y0, 0], [x1, y0, z]],
          [[x0, y0, z], [x1, y0, z]], [[x1, y0, z], [x1, y1, z]], [[x1, y1, z], [x0, y1, z]], [[x0, y1, z], [x0, y0, z]]);
      });
      E.forEach(function (e) { var a = P(e[0][0], e[0][1], e[0][2]), b = P(e[1][0], e[1][1], e[1][2]), n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7)); for (var i = 0; i <= n; i++) pts.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r() * w, r() * h, r()]); });
      [[-6, 14], [-2, 20], [30, 16]].forEach(function (tr) { var q = P(tr[0], tr[1], 0); for (var i = 0; i < 9; i++) pts.push([q[0] + Math.cos(i / 9 * 6.283) * 8, q[1] - 6 + Math.sin(i / 9 * 6.283) * 8, r() * w, r() * h, r()]); });
      k.pts = pts;
    }
    var ph = 1 - k.la * 0.85 * (0.5 - 0.5 * Math.cos(t * 0.8));
    c.fillStyle = A(1);
    k.pts.forEach(function (p) { var e = sm(p[4] * 0.5, p[4] * 0.5 + 0.5, ph), x = p[2] + (p[0] - p[2]) * e, y = p[3] + (p[1] - p[3]) * e; c.beginPath(); c.arc(x, y, 3.2, 0, 6.283); c.fill(); });
  };

  /* ---- kartalar ---- */
  var K = els.map(function (el) {
    var cv = el.querySelector('.xf canvas');
    return { el: el, m: el.getAttribute('data-m'), cv: cv, ctx: cv.getContext('2d'), lo: document.createElement('canvas'), t: T0, p: still ? 1 : 0, vis: false, hov: false, full: false, la: 0, mx: -1e4, my: -1e4, Q: {}, cache: {} };
  });
  function theme() {
    C0 = rgba(getComputedStyle(root).getPropertyValue('--dot').trim() || '#dcd9d2');
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    K.forEach(function (k) {
      var c = rgba(getComputedStyle(k.el).getPropertyValue('--c').trim() || '#141414');
      if (dark && k.m !== 'mr') c = [c[0] + (255 - c[0]) * 0.3, c[1] + (255 - c[1]) * 0.3, c[2] + (255 - c[2]) * 0.3, 1];
      k.col = c; k.cache = {};
    });
  }
  function style(k, t, a) {                    // t: 0 — to‘r rangi, 1 — xizmat rangi (kesh: 41 × 11)
    var ti = Math.round(t * 40), ai = Math.round(a * 10), key = ti * 16 + ai;
    if (k.cache[key]) return k.cache[key];
    var u = ti / 40, c = k.col;
    return (k.cache[key] = 'rgba(' + Math.round(C0[0] + (c[0] - C0[0]) * u) + ',' + Math.round(C0[1] + (c[1] - C0[1]) * u) + ',' + Math.round(C0[2] + (c[2] - C0[2]) * u) + ',' + ((C0[3] + (c[3] - C0[3]) * u) * ai / 10).toFixed(3) + ')');
  }
  function layout(k) {
    var r = k.cv.getBoundingClientRect(), pl = r.left + scrollX, pt = r.top + scrollY;
    k.w = Math.round(r.width); k.h = Math.round(r.height);
    k.cv.width = Math.round(k.w * dpr); k.cv.height = Math.round(k.h * dpr);
    // katak markazlari sahifada 3 + 6n da — to‘r nuqtalari (9 + 18n) shu panjaraning har 3-katagi
    k.x0 = ((3 - pl) % SP + SP) % SP; k.y0 = ((3 - pt) % SP + SP) % SP;
    k.cols = Math.max(1, Math.floor((k.w - 1 - k.x0) / SP) + 1); k.rows = Math.max(1, Math.floor((k.h - 1 - k.y0) / SP) + 1);
    k.gx = Math.round((pl + k.x0 - 9) / SP); k.gy = Math.round((pt + k.y0 - 9) / SP);
    k.lo.width = k.cols; k.lo.height = k.rows; k.lc = k.lo.getContext('2d', { willReadFrequently: true });
    k.vals = new Float32Array(k.cols * k.rows);
  }
  function sample(k) {
    if (M[k.m].length === 2) { M[k.m](k, k.t); return; }   // katak bo‘yicha hisoblanadigan motiv (ys)
    var c = k.lc; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, k.cols, k.rows);
    c.setTransform(1 / SP, 0, 0, 1 / SP, (SP / 2 - k.x0) / SP, (SP / 2 - k.y0) / SP);
    c.lineCap = 'butt'; c.lineJoin = 'miter'; c.setLineDash([]);
    M[k.m](c, k.w, k.h, k.t, k);
    var d = c.getImageData(0, 0, k.cols, k.rows).data, V = k.vals;
    for (var i = 0; i < V.length; i++) V[i] = d[i * 4 + 3] / 255;
  }
  function draw(k) {
    sample(k);
    var c = k.ctx, V = k.vals, Q = {}, on = k.hov && k.mx > -9e3;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, k.w, k.h);
    for (var j = 0; j < k.rows; j++) for (var i = 0; i < k.cols; i++) {
      var a = V[j * k.cols + i];
      if (k.p < 1) a *= sm(0, 1, (k.p * 1.3 - (i / k.cols * 0.7 + j / k.rows * 0.3)) / 0.3);
      var x = k.x0 + i * SP, y = k.y0 + j * SP, e = 0;
      a *= Math.min(sm(0, EF, x), sm(0, EF, k.w - x), sm(0, EF * 0.7, y), sm(0, EF * 0.7, k.h - y));   // maydon chekkasida yumshoq so‘nadi
      if (a < 0.08) continue;
      if (on) { var vx = x - k.mx, vy = y - k.my, dd = Math.sqrt(vx * vx + vy * vy); if (dd < R) { var q = 1 - dd / R; e = q * q; var s = e * STR / (dd || 1); x += vx * s; y += vy * s; } }
      var a2 = Math.min(1, a * 1.35), rad = 0.55 + 1.25 * a2 + 0.5 * e, grid = (k.gx + i) % 3 === 0 && (k.gy + j) % 3 === 0;
      if (grid) rad = Math.max(rad, 1.4);        // to‘r nuqtasini to‘liq yopadi
      var st = style(k, Math.min(1, 0.22 + a2 * 0.9 + e * 0.3), 1);
      (Q[st] || (Q[st] = [])).push(x, y, rad);
    }
    for (var key in Q) { var q2 = Q[key]; c.fillStyle = key; c.beginPath(); for (var n = 0; n < q2.length; n += 3) { c.moveTo(q2[n] + q2[n + 2], q2[n + 1]); c.arc(q2[n], q2[n + 1], q2[n + 2], 0, 6.2832); } c.fill(); }
  }
  function live(k) { return !still && (k.hov || k.full); }
  function busy(k) { return k.vis && (k.p < 1 || live(k) || k.la > 0); }
  function tick(ts) {
    raf = 0; var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts;
    var any = false;
    K.forEach(function (k) {
      if (!busy(k)) { if (k.dirty && k.vis) { k.dirty = false; draw(k); } return; }
      if (k.p < 1) k.p = Math.min(1, k.p + dt / REV);
      k.la = live(k) ? Math.min(1, k.la + dt * 3) : Math.max(0, k.la - dt * 3);   // harakat silliq yoqiladi va o‘chadi
      if (k.la > 0) k.t += dt;
      draw(k); any = true;
    });
    if (any) kick(); else last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2); theme();
    K.forEach(function (k) { layout(k); k.dirty = true; if (still || !('IntersectionObserver' in window)) { k.vis = true; k.p = 1; } });
    K.forEach(function (k) { if (k.vis) draw(k); });
    kick();
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var k = K[els.indexOf(en.target.closest('.xk'))]; if (!k) return;
        if (en.isIntersecting) { k.vis = true; k.dirty = true; }
        k.full = touch && en.intersectionRatio > 0.85;
      });
      kick();
    }, { threshold: [0, 0.15, 0.85, 1] });
    els.forEach(function (el) { io.observe(el.querySelector('.xf')); });
  }
  if (!still && !touch) K.forEach(function (k) {
    k.el.addEventListener('pointerenter', function () { k.hov = true; kick(); });
    k.el.addEventListener('pointerleave', function () { k.hov = false; k.mx = k.my = -1e4; k.dirty = true; kick(); });
    k.cv.parentNode.addEventListener('pointermove', function (e) { var r = k.cv.getBoundingClientRect(); k.mx = e.clientX - r.left; k.my = e.clientY - r.top; kick(); }, { passive: true });
  });
  var rt = 0; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(build, 150); });
  if (window.MutationObserver) new MutationObserver(function () { theme(); K.forEach(function (k) { k.dirty = true; }); kick(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  build();
})();
