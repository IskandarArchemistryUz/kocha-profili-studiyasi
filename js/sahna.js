/* Bosh sahifa sahnasi: hero va 13 qadam bitta kanvasda (js/chizma.js). Scroll → T: 0 — hero, 1…13 — qadam markazi.
   Harakat faqat uch joyda: ochilishda bir marta (≈3 s), scroll bilan va sichqoncha bilan (quyosh, bino qavatlari). */
(function () {
  'use strict';
  var yol = document.getElementById('yol'); if (!yol || !window.Chizma) return;
  var $ = function (s) { return yol.querySelector(s); }, $$ = function (s) { return [].slice.call(yol.querySelectorAll(s)); };
  var sahna = $('.sahna'), cv = $('.sh-cv'), tunE = $('.sh-tun'), fr = $('.sh-fr'), ren = $('.sh-ren'), chiz = $('.sh-chiz'), algs = $$('.sh-alb img'), beats = $$('.beat'), rail = $('.sh-rail'), fv = $$('.fv button'), nums = $$('.nums b');
  var mm = function (q) { return !!(window.matchMedia && matchMedia(q).matches); };
  var KAM = mm('(prefers-reduced-motion: reduce)'), SENSOR = mm('(hover: none)');
  var CH = Chizma(cv), W = 0, Hh = 0, dpr = 1, A = [], tayyor = false, mob = false, hzP = 0;
  var c01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; }, ss = function (t) { t = c01(t); return t * t * (3 - 2 * t); };
  var FASAD = 30, MTM = 15;

  var T = 0, Ts = 0, I = KAM ? 1 : 0, i0 = 0, soat = 10, soatN = 10, SOAT = 10, mx = -1, my = -1, ichida = false, ajr = [], ust = -1, wm = -1, w = 0, raf = 0, oxir = 0, key = '', fk = {};
  function dark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }

  function size() {
    W = sahna.clientWidth; Hh = sahna.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2); mob = W <= 900; CH.size(W, Hh, dpr); key = ''; SOAT = mob ? 11.8 : 10; if (I < .4) soat = soatN = SOAT;
    var hz = document.querySelector('.hz'); hzP = hz ? hz.getBoundingClientRect().bottom + scrollY : 0;
    A = [0];
    beats.forEach(function (b) { var r = b.getBoundingClientRect(); A.push(r.top + scrollY + r.height / 2 - innerHeight / 2); });
    A.push(yol.getBoundingClientRect().bottom + scrollY - innerHeight);
  }
  function prog() { var s = scrollY, i; for (i = 0; i < A.length - 1; i++) if (s < A[i + 1]) return i + c01((s - A[i]) / Math.max(1, A[i + 1] - A[i])); return A.length - 1; }

  /* kamera: oddiy holat va 9-qadamda bitta binoga yaqinlashish */
  function kamera(t, z) {
    var cw = Math.min(W, 1500), cl = (W - cw) / 2, k0, o;
    if (mob) { var m = ss((t - .25) / .6); k0 = Math.min(W * 1.02 / 1085, Hh * (.52 - .06 * m) / 700); o = [W / 2, Hh * .31 + (Math.max(Hh * .68, window.BAYRAM && BAYRAM.past ? hzP + 392 * k0 : 0) - Hh * .31) * (1 - m) + 15 * k0]; }
    else { var n = W <= 1100 ? 1 - ss((t - .25) / .6) : 0; k0 = Math.min(cw * .575 / 1085, (Hh - 70 - 52 * n) / 800); o = [cl + cw * .69, Hh * .515 + 30 * n + 15 * k0]; }
    if (z <= 0) return { ox: o[0], oy: o[1], k: k0, cx: 0, cy: 0 };
    var k1 = mob ? Math.min(Hh * .3 / 123, W * .8 / 108) : Math.min(Hh * .6 / 123, cw * .44 / 108), k = k0 * Math.pow(k1 / k0, z), q = (1 - k0 / k) / (1 - k0 / k1);
    var e = mob ? [W / 2, Hh * .3] : [cl + cw * .68, Hh * .5];
    return { ox: o[0] + (e[0] - o[0]) * z, oy: o[1] + (e[1] + 13 * 2.0876 * k1 - o[1]) * z, k: k, cx: -147 * q, cy: 50 * q };
  }

  /* T va ochilish vaqtidan chizma holati */
  function holat(t) {
    var r = function (a, b) { return ss((t - a) / (b - a)); }, l = function (a, b) { return c01((t - a) / (b - a)); }, h = t < 1, s = {}, z = r(8.32, 8.74) * (1 - r(9.6, 9.94));
    var i = function (a, b) { return c01((I - a) / (b - a)); };
    s.taxta = h ? ss(i(0, .12)) : 1;
    s.suv = h ? Math.min(i(.06, .4), 1 - l(.3, .8)) : l(1.45, 2.05);
    s.kocha = h ? Math.min(i(.05, .42), 1 - l(.3, .85)) : l(2.35, 2.92);
    s.oq = h ? 1 - ss(i(.35, .55)) : t < 3.4 ? 1 - r(2.95, 3.25) : 0;
    s.kd = h ? Math.min(i(.34, .72), 1 - l(.12, .55)) : l(2.8, 3.2);
    s.yash = h ? Math.min(i(.5, .95), 1 - l(.05, .5)) : l(7.5, 8.1);
    s.qav = h ? Math.min(i(.2, .82), 1 - l(.08, .74)) : l(5.3, 6.25);
    s.olch = r(.72, 1) * (1 - r(1.3, 1.55));
    s.dala = l(3.4, 4); s.dalaZ = 1 - r(4.42, 4.95); s.dalaA = 1 - r(7.6, 8.15); s.yor = r(3.6, 3.95) * (1 - r(4.35, 4.6));
    s.poy = l(4.72, 5.05); s.yk = h ? 0 : r(7.7, 8.1) * (1 - r(8.35, 8.6));
    s.soya = h ? Math.min(ss(i(.45, .8)), 1 - r(.3, .75)) : r(5.4, 6.2);
    s.soat = t < 6.4 ? (h ? soat - 3 * (1 - ss(i(.4, 1))) : 9.4) : t < 7.5 ? 7.4 + 10 * l(6.52, 7.42) : t < 8.4 ? 17.4 - 6.2 * r(7.5, 8.35) : t < 9.6 ? 11.2 : 11.2 - 1.2 * r(9.6, 10);
    if (t >= 6.4 && t < 6.52) s.soat = 9.4 - 2 * ss((t - 6.4) / .12);
    s.quy = h ? ss(i(.75, .95)) * (1 - r(.1, .4)) : r(6.42, 6.55) * (1 - r(7.46, 7.66)); s.quyY = h ? 0 : s.quy;
    s.fok = z; s.fokI = FASAD; s.fasad = r(8.5, 8.76) * (1 - r(9.62, 9.86));
    var q = c01((t - 8.78) / .78) * 5, qi = Math.min(4, Math.floor(q)); s.fasadT = q >= 5 ? 5 : qi + c01((q - qi) * 1.7 - .45);
    s.rang = r(9.62, 9.85) * (1 - r(10.5, 10.75)); s.rad = l(9.55, 9.98); s.radA = 1 - r(10.42, 10.62); s.mtm = MTM;
    s.tun = dark() ? 1 : r(10.45, 10.8); s.chir = l(10.7, 11.25) * (1 - r(11.62, 11.85));
    if (dark() && !s.chir) s.chir = .16 * (h ? i(.7, 1) : t > 6 ? 1 : 0);
    var by = window.BAYRAM; if (by && h) { var er = 1 - r(.12, .8); s.qish = (by.qor ? ss(i(.55, .95)) : 0) * er; s.archa = (by.archa ? c01(i(.74, 1)) : 0) * er; if (by.tun) { s.chir = .75 * i(.7, 1) * er + .16 * (1 - er); s.quy = 0; } }   /* yangi yil bezagi: scroll boshlangach qor eriydi */
    s.ga = window.ALT ? ALT('ga') : 'ga'; s.verg = document.documentElement.lang === 'en' ? '.' : ',';
    var k = kamera(t, z); s.ox = k.ox; s.oy = k.oy; s.k = k.k; s.cx = k.cx; s.cy = k.cy; s.z = z;
    if (h && ajr.some(function (v) { return v > .004; })) s.ajr = ajr;
    return s;
  }

  /* koʻchadagi harakat: mashina va piyodalar (faqat chizma toʻliq turganda) */
  var OQ = [[-160, 0, 160, 0], [-53.3, -125, -53.3, 125], [53.3, -125, 53.3, 125]], YUR = [], rnd = (function () { var s = 11; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  for (var n = 0; n < 15; n++) YUR.push({ a: OQ[n % 3], q: n % 2 ? 1 : -1, u: rnd(), v: (7 + rnd() * 4), m: 1 });
  for (n = 0; n < 34; n++) YUR.push({ a: OQ[n % 3], q: rnd() < .5 ? 1 : -1, u: rnd(), v: 1.5 + rnd(), y: 6.6 + rnd() * 2.2 });
  function yurish(t0) {
    return function (c, X, Y, col, k) {
      var f = tunl() ? 'rgba(255,214,140,.95)' : 'rgba(20,20,20,.82)', g = tunl() ? 'rgba(236,234,229,.6)' : 'rgba(20,20,20,.55)';
      [1, 0].forEach(function (tur) {
        c.beginPath();
        YUR.forEach(function (o) {
          if (!!o.m !== !!tur) return; var a = o.a, L = Math.hypot(a[2] - a[0], a[3] - a[1]), ux = (a[2] - a[0]) / L, uy = (a[3] - a[1]) / L, d = ((o.u * L + o.v * t0) % L + L) % L; if (o.q < 0) d = L - d;
          var s = (o.m ? 1.9 : o.y) * o.q, x = a[0] + ux * d + uy * s, y = a[1] + uy * d - ux * s, h = o.m ? 1.5 : .01, e = Math.min(d, L - d); if (e < 2) return;
          c.moveTo(X(x - ux * h, y - uy * h), Y(x - ux * h, y - uy * h)); c.lineTo(X(x + ux * h, y + uy * h), Y(x + ux * h, y + uy * h));
        });
        c.strokeStyle = tur ? f : g; c.lineWidth = (tur ? 2.7 : 1.9) * Math.max(.7, k); c.stroke();
      });
    };
  }
  function tunl() { return dark(); }

  var sanB = 0; function sana() { if (sanB) return; sanB = 1; var t0 = performance.now(); (function f() { var q = KAM ? 1 : c01((performance.now() - t0) / 1500), e = 1 - Math.pow(1 - q, 4); nums.forEach(function (el) { var d = +(el.dataset.d || 0); el.textContent = (+el.dataset.v * e).toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: d }) + (el.dataset.s || ''); }); if (q < 1) requestAnimationFrame(f); })(); }

  /* kanvas ustidagi qatlamlar: tun, render pardasi, albom varaqlari */
  function qatlam(s, t) {
    var r = function (a, b) { return ss((t - a) / (b - a)); }, n = Math.round(t);
    tunE.style.opacity = r(10.45, 10.8); yol.classList.toggle('dk', t > 10.62);
    var x0 = s.ox - 699.5 * s.k, y0 = s.oy - 488.5 * s.k, wp = c01((t - 11.5) / .5), al = c01((t - 12.42) / .62);
    fr.style.display = t > 11.4 ? '' : 'none'; cv.style.opacity = 1 - r(12.36, 12.6);
    if (t > 11.4) {
      ren.src || (ren.src = ren.dataset.src); algs.forEach(function (im) { im.src || (im.src = im.dataset.src); });
      fr.style.transform = 'translate(' + x0 + 'px,' + y0 + 'px)'; fr.style.width = 1270 * s.k + 'px'; fr.style.height = 930 * s.k + 'px';
      if (ichida && !mob && t > 11.75 && t < 12.42 && wm >= 0) w += (wm - w) * .2; else w += (wp - w) * (KAM ? 1 : .35); if (Math.abs(wp - w) < .001 && wm < 0) w = wp;
      var L = mob ? 0 : 10.5, R = L + (99.5 - L) * w; ren.style.clipPath = 'inset(1% ' + (100 - R) + '% 1% ' + L + '% round 14px)'; chiz.style.left = R + '%'; chiz.style.opacity = w > .004 && w < .996 ? 1 : 0;
      var e = ss(al / .45); ren.style.transform = e ? 'translate(' + -7 * e + '%,' + -13 * e + '%) scale(' + (1 - .32 * e) + ')' : ''; ren.style.opacity = 1 - ss((al - .3) / .2);
      algs.forEach(function (im, i) { var a = ss((al * 1.55 - .25 - i * .1) / .42); im.style.opacity = c01(a * 2.2); im.style.transform = 'translate(' + (i * 3.9) + '%,' + (i * 4.6 + (1 - a) * (i ? 34 : 0)) + '%)'; });
    }
    [].forEach.call(rail.children, function (b, i) { b.classList.toggle('on', i === n - 1); }); rail.classList.toggle('kor', t > .55 && t < 13.7);
    if (t > 8 && t < 10) { var f = Math.round(s.fasadT); fv.forEach(function (b, i) { b.classList.toggle('on', i === f); }); }
    if (t > 10.72) sana();
  }

  function kadr(now) {
    raf = 0; if (!tayyor || !W) return; var dt = Math.min(50, now - (oxir || now)); oxir = now;
    T = prog(); var q = KAM ? 1 : 1 - Math.pow(.0016, dt / 1000 * 1.35); Ts += (T - Ts) * q; if (Math.abs(T - Ts) < .0006) Ts = T; if (KAM) Ts = Math.round(T * 4) / 4;
    if (I < 1) { i0 = i0 || now; I = Ts > .5 ? 1 : c01((now - i0) / 3100); }
    var hero = Ts < .5, joy = ichida && !SENSOR && !KAM;
    if (hero && joy && I >= 1) soatN = quyoshga(); else if (!ichida || !hero) soatN = SOAT;
    soat += (soatN - soat) * (1 - Math.pow(.02, dt / 1000)); if (Math.abs(soatN - soat) < .004) soat = soatN;
    var yangi = hero && joy && I >= 1 && mx > W * .38 ? CH.hit(mx, my) : -1, jim = true; ust = yangi;
    for (var i = 0; i < CH.soni(); i++) { var m = i === ust ? 1 : 0, v = ajr[i] || 0; if (v !== m) { v += (m - v) * (1 - Math.pow(m ? .004 : .0008, dt / 1000)); if (Math.abs(m - v) < .004) v = m; jim = false; } ajr[i] = v; }
    var s = holat(Ts), kk = JSON.stringify(s) + (jim ? 0 : now), y = Ts < .06 && I >= 1 && !KAM || Ts > 9.96 && Ts < 10.4 && !KAM, t1 = now / 1000;
    if (kk !== key) { CH.draw(s, y ? yurish(t1) : null); parda(s); key = kk; oxirgi = 0; } else if (y) { oxirgi++; if (oxirgi <= 3) CH.draw(s, yurish(t1)); else if (now - jt >= 60) { jt = now; CH.jonli(yurish(t1)); } }
    var wo = w; qatlam(s, Ts);
    if (koring && (Ts !== T || I < 1 || soat !== soatN || !jim || Math.abs(w - wo) > .0005)) kick();
    else if (koring && y) { if (oxirgi <= 3) kick(); else { clearTimeout(kt); kt = setTimeout(kick, 60); } }   /* koʻchada soniyasiga 5–8 px harakat: 16 kadr yetadi, protsessor boʻsh qoladi */
  }
  var oxirgi = 0, koring = true, jt = 0, kt = 0;
  /* yaqinlashganda chizma matn tomonida qogʻozga erib ketadi */
  function parda(s) {
    if (s.z < .02) return; var c = CH.ctx, g; c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalCompositeOperation = 'destination-out';
    if (mob) { g = c.createLinearGradient(0, Hh * .5, 0, Hh * .6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + s.z + ')'); c.fillStyle = g; c.fillRect(0, Hh * .5, W, Hh); }
    else { var x = (W - Math.min(W, 1500)) / 2 + Math.min(W, 1500) * .36; g = c.createLinearGradient(x, 0, x + W * .13, 0); g.addColorStop(0, 'rgba(0,0,0,' + s.z + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, x + W * .13, Hh); }
    c.restore();
  }
  /* sichqonchaga eng yaqin quyosh oʻrni (yoʻl — haqiqiy, Toshkent) */
  function quyoshga() { var b = 10, d0 = 1e9; for (var h = 7.4; h <= 17; h += .1) { var p = CH.quyoshXY(h), d = Math.pow(p[0] - mx, 2) + Math.pow(p[1] - my, 2); if (d < d0) { d0 = d; b = h; } } return Math.round(b * 10) / 10; }
  function kick() { if (!raf) raf = requestAnimationFrame(kadr); }
  function bor(i) { scrollTo({ top: A[i], behavior: KAM ? 'auto' : 'smooth' }); }

  beats.forEach(function (b, i) { var d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', (b.querySelector('h2') || b).textContent); d.onclick = function () { bor(i + 1); }; rail.appendChild(d); });
  fv.forEach(function (b, i) { b.onclick = function () { scrollTo({ top: A[8] + (.8 + .78 * (i + .06) / 5) * (A[9] - A[8]), behavior: KAM ? 'auto' : 'smooth' }); }; });
  addEventListener('scroll', kick, { passive: true });
  if (!SENSOR) {
    addEventListener('pointermove', function (e) { var r = sahna.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; ichida = my >= 0 && my <= r.height && !(e.target.closest && e.target.closest('header,.fab,nav.dots,a,button')); var f = fr.getBoundingClientRect(); wm = f.width && e.clientX > f.left + f.width * .1 && e.clientX < f.right && e.clientY > f.top && e.clientY < f.bottom ? c01(((e.clientX - f.left) / f.width - .105) / .89) : -1; kick(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () { ichida = false; wm = -1; kick(); });
  }
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (e) { koring = e[0].isIntersecting; if (koring) kick(); }).observe(sahna);
    var io = new IntersectionObserver(function (e) { e.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('kir'); io.unobserve(x.target); } }); }, { rootMargin: '0px 0px -22% 0px' }); beats.forEach(function (b) { io.observe(b); });
  } else beats.forEach(function (b) { b.classList.add('kir'); });
  document.addEventListener('visibilitychange', function () { oxir = 0; if (!document.hidden) kick(); });
  var rt = 0; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { size(); kick(); }, 80); });
  if (window.MutationObserver) new MutationObserver(function () { size(); kick(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'lang'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { size(); kick(); });
  addEventListener('load', function () { size(); kick(); });

  fetch(sahna.dataset.shahar).then(function (r) { return r.json(); }).then(function (j) { CH.data(j); size(); tayyor = true; T = Ts = prog(); if (Ts > .4) I = 1; kick(); yol.dataset.tayyor = '1'; }).catch(function () { /* chizmasiz: matn va tugmalar ishlaydi */ });
  window.SAHNA = { kick: kick, chizma: CH, qayta: function () { I = KAM ? 1 : 0; i0 = 0; key = ''; kick(); }, holat: function () { return { T: T, Ts: Ts, I: I }; } };
})();
