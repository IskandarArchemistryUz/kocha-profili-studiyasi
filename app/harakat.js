/* Archemistry Lab — tugma harakati (22.12.2026). Bitta fayl: bosh sahifa, ilova va boshqa sahifalar.
   Hodisalar document da ushlanadi: keyin chizilgan tugma ham harakatni oʻzi oladi, xizmat kodiga tegilmaydi.
   1. Nur — nuqtali qogʻoz: sichqoncha atrofida tugma ichidagi nuqtalar xizmat rangida yonadi, yozuv atrofida uziladi. Bosilganda toʻlqin.
   2. Belgi — har belgi oʻz maʼnosini bir marta oʻynaydi (qoʻshish aylanadi, chelak qopqogʻi ochiladi, quyosh nurlari buriladi…).
   3. Bosish — tugma ozgina siqiladi va prujina kabi qaytadi.
   4. Siljish — tanlangan variant foni eskisidan yangisiga siljiydi.
   5. Ochilish — menyu va boʻlim qatorlari ketma-ket chiqadi, son almashganda aylanadi.
   «Harakatni kamaytirish» yoqilgan boʻlsa, hech biri ishlamaydi. */
(function () {
  'use strict';
  if (window.HARAKAT || !document.documentElement.animate) return;
  var D = document, R = D.documentElement, MQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var TUGMA = 'button,[role=button],[role=tab],[role=menuitem],[role=menuitemradio],summary,a.btn,a.cta,a.sec,a.ik,a.svctab,.svc a,.tile';
  var NURSIZ = '.sh-rail button,.fab.min,[data-nursiz],.d,.brand,.rs-tl,.rs-tk,.rs-card,.rs-asos,.rs-sty,.rs-fr,.rs-node,.rs-port,.rs-nbar button,.rs-rail button,.rs-view button,.rs-film .ft button';      // shakli yoʻq tugmalar: nur chizilmaydi
  var c01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  function off() { return MQ.matches; }

  /* prujina: toʻlqinsimon soʻnish, linear() koʻrinishida */
  function yay(z, w) {
    if (!(window.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)'))) return 'cubic-bezier(.34,1.56,.64,1)';
    var o = [], wd = w * Math.sqrt(1 - z * z); for (var i = 0; i <= 26; i++) { var t = i / 26; o.push(i === 26 ? 1 : +(1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t))).toFixed(3)); }
    return 'linear(' + o.join(',') + ')';
  }
  var YAY = yay(.42, 13), YUM = 'cubic-bezier(.2,.8,.2,1)', IKKI = 'cubic-bezier(.65,0,.35,1)';

  /* ——— 1. Nur ——— */
  var cv = D.createElement('canvas'), c = cv.getContext('2d'), G = 6, NR = 50, joylar = [], tolq = [], p = { x: 0, y: 0, tx: 0, ty: 0 }, raf = 0;
  cv.className = 'hx-nur'; cv.setAttribute('aria-hidden', 'true');
  function rangi(v) { var m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+%?))?/.exec(v) || (/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?/.exec(v)); if (!m) return null; var k = /^color/.test(v) ? 255 : 1; return [m[1] * k, m[2] * k, m[3] * k, m[4] === undefined ? 1 : parseFloat(m[4]) / (/%/.test(m[4]) ? 100 : 1)]; }
  var sinov = D.createElement('i');
  function otkaz(v) { if (!v) return null; v = v.trim(); if (/^#[\da-f]{6}$/i.test(v)) return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 1]; sinov.style.color = ''; sinov.style.color = v; return sinov.style.color ? rangi(sinov.style.color) : null; }
  function fon(el) { for (var e = el; e && e !== R; e = e.parentElement) { var b = rangi(getComputedStyle(e).backgroundColor); if (b && b[3] > .5) return b; } return D.documentElement.dataset.theme === 'dark' ? [20, 20, 20, 1] : [255, 255, 255, 1]; }
  function yor(q) { return (q[0] * .299 + q[1] * .587 + q[2] * .114) / 255; }
  function nurRang(el) {
    var s = getComputedStyle(el), f = fon(el), q = otkaz(s.getPropertyValue('--c')) || otkaz(s.getPropertyValue('--svc')) || otkaz(s.getPropertyValue('--acc')) || [20, 20, 20, 1], tun = yor(f) < .45, k;
    if (tun) { k = yor(q) < .25 ? 1 : .42; return 'rgba(' + q.slice(0, 3).map(function (v) { return Math.round(v + (255 - v) * k); }) + ',' + (k === 1 ? .46 : .82) + ')'; }
    return 'rgba(' + q.slice(0, 3).map(function (v) { return Math.round(yor(q) > .8 ? 20 : v); }) + ',' + (yor(q) < .2 ? .34 : .66) + ')';
  }
  /* yozuv va belgi turgan joylar: nuqta u yerga tushmaydi */
  function yozuv(el) {
    var o = [], r = D.createRange(), w = D.createTreeWalker(el, 5), n, k = 0;
    while ((n = w.nextNode()) && k < 40) {
      if (n.nodeType === 3) { if (!n.nodeValue.trim()) continue; r.selectNodeContents(n); [].forEach.call(r.getClientRects(), function (q) { o.push([q.left - 3, q.top, q.right + 3, q.bottom]); }); k++; }
      else if (/^(svg|img|canvas|input|i|em)$/i.test(n.tagName)) { var q = n.getBoundingClientRect(); if (q.width && q.width < 60) { o.push([q.left - 2, q.top - 2, q.right + 2, q.bottom + 2]); k++; } else if (q.width) o.push([q.left, q.top, q.right, q.bottom]); }
    }
    return o;
  }
  function kesim(el) { var q = { l: 0, t: 0, r: innerWidth, b: innerHeight }; for (var e = el.parentElement; e && e !== D.body; e = e.parentElement) { var s = getComputedStyle(e); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { var b = e.getBoundingClientRect(); q.l = Math.max(q.l, b.left); q.t = Math.max(q.t, b.top); q.r = Math.min(q.r, b.right); q.b = Math.min(q.b, b.bottom); } } return q; }
  function joy(el) { for (var i = 0; i < joylar.length; i++) if (joylar[i].el === el) return joylar[i]; var s = getComputedStyle(el), j = { el: el, a: 0, ta: 0, rang: nurRang(el), rad: Math.min(26, parseFloat(s.borderTopLeftRadius) || 0), toz: yozuv(el), kes: kesim(el), vq: performance.now() }; joylar.push(j); if (joylar.length > 4) joylar.shift(); return j; }
  function chiz(now) {
    raf = 0; p.x += (p.tx - p.x) * .34; p.y += (p.ty - p.y) * .34;
    var u = [1e9, 1e9, -1e9, -1e9], tirik = false;
    joylar = joylar.filter(function (j) { if (!j.el.isConnected) return false; j.a += (j.ta - j.a) * (j.ta ? .2 : .14); if (!j.ta && j.a < .02 && !tolq.some(function (w) { return w.j === j; })) return false; var b = j.el.getBoundingClientRect(); if (j.bx !== undefined && (Math.abs(b.left - j.bx) > .5 || Math.abs(b.top - j.by) > .5 || now - j.vq > 260)) { j.toz = yozuv(j.el); j.kes = kesim(j.el); j.vq = now; } j.bx = b.left; j.by = b.top; j.b = b; u = [Math.min(u[0], b.left), Math.min(u[1], b.top), Math.max(u[2], b.right), Math.max(u[3], b.bottom)]; return true; });
    tolq = tolq.filter(function (w) { return now - w.t0 < w.ms; });
    if (!joylar.length) { cv.style.display = 'none'; return; }
    var d = Math.min(devicePixelRatio || 1, 2), x0 = Math.floor(Math.max(0, u[0])), y0 = Math.floor(Math.max(0, u[1])), W = Math.ceil(Math.min(innerWidth, u[2])) - x0, H = Math.ceil(Math.min(innerHeight, u[3])) - y0;
    if (W < 1 || H < 1) { cv.style.display = 'none'; return; }
    cv.style.display = 'block'; cv.style.transform = 'translate(' + x0 + 'px,' + y0 + 'px)';
    var pw = Math.round(W * d), ph = Math.round(H * d); if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pw, ph); c.setTransform(d, 0, 0, d, -x0 * d, -y0 * d);
    joylar.forEach(function (j) {
      var b = j.b, k = j.kes, ws = tolq.filter(function (w) { return w.j === j; }), kat = Math.max(b.width, b.height) > 90, nr = kat ? NR : 34;
      if (Math.abs(j.ta - j.a) > .01 || ws.length || Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > .4) tirik = true;
      c.save(); c.beginPath(); c.rect(k.l, k.t, k.r - k.l, k.b - k.t); c.clip(); c.beginPath(); if (c.roundRect) c.roundRect(b.left, b.top, b.width, b.height, Math.min(j.rad, b.height / 2)); else c.rect(b.left, b.top, b.width, b.height); c.clip();
      var q = ws.length ? [b.left, b.top, b.right, b.bottom] : [Math.max(b.left, p.x - nr), Math.max(b.top, p.y - nr), Math.min(b.right, p.x + nr), Math.min(b.bottom, p.y + nr)];
      c.beginPath();
      for (var x = Math.ceil(q[0] / G) * G; x <= q[2]; x += G) for (var y = Math.ceil(q[1] / G) * G; y <= q[3]; y += G) {
        var e = 1 - Math.hypot(x - p.x, y - p.y) / nr, r = e > 0 ? 1.55 * Math.pow(e, .8) * j.a : 0;
        for (var i = 0; i < ws.length; i++) { var w = ws[i], t = (now - w.t0) / w.ms, m = Math.hypot(x - w.x, y - w.y) - w.R * (1 - Math.pow(1 - t, 2.2)); r = Math.max(r, 2 * Math.exp(-m * m / 130) * (1 - t)); }
        if (r < .32) continue; var yop = false; for (i = 0; i < j.toz.length; i++) { var z = j.toz[i]; if (x > z[0] && x < z[2] && y > z[1] && y < z[3]) { yop = true; break; } } if (yop) continue;
        c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832);
      }
      c.fillStyle = j.rang; c.fill(); c.restore();
    });
    if (tirik || tolq.length) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(chiz); }
  function otTolqin(j, x, y) { var b = j.el.getBoundingClientRect(), Rr = Math.max(Math.hypot(x - b.left, y - b.top), Math.hypot(b.right - x, y - b.top), Math.hypot(x - b.left, b.bottom - y), Math.hypot(b.right - x, b.bottom - y)); tolq.push({ j: j, x: x, y: y, R: Rr + 12, t0: performance.now(), ms: 420 + Math.min(260, Rr) }); kick(); }

  /* ——— 2. Belgi ——— */
  function an(e, kf, o) { if (!e || !e.animate) return null; o = o || {}; if (e.ownerSVGElement) { e.style.transformBox = o.box || 'view-box'; e.style.transformOrigin = o.at || '50% 50%'; } else if (o.at) e.style.transformOrigin = o.at; return e.animate(kf, { duration: o.ms || 520, delay: o.kut || 0, easing: o.e || YUM, fill: o.kut ? 'backwards' : 'none', iterations: o.n || 1 }); }
  function bor(x, y) { return [{ translate: '0 0' }, { translate: x + 'px ' + y + 'px', offset: .36, easing: 'ease-in-out' }, { translate: '0 0' }]; }
  function torti(s, x, y, ms) { an(s, bor(x, y), { ms: ms || 440 }); }
  function otib(s, x, y) { an(s, [{ translate: '0 0', opacity: 1 }, { translate: x + 'px ' + y + 'px', opacity: 0, offset: .42, easing: 'steps(1,end)' }, { translate: -x + 'px ' + -y + 'px', opacity: 0, offset: .43, easing: YUM }, { translate: '0 0', opacity: 1 }], { ms: 520, e: 'ease-in' }); }
  function bur(s, g, ms, e) { an(s, [{ rotate: '0deg' }, { rotate: g + 'deg' }], { ms: ms || 560, e: e || YAY }); }
  function tebran(s, qs, ms, at) { an(s, qs.map(function (g) { return { rotate: g + 'deg' }; }), { ms: ms || 620, e: 'ease-in-out', at: at }); }
  function sakra(e, y, kut) { an(e, [{ translate: '0 0' }, { translate: '0 ' + y + 'px', offset: .34, easing: 'ease-in' }, { translate: '0 0', offset: .68 }, { translate: '0 ' + y * .28 + 'px', offset: .82 }, { translate: '0 0' }], { ms: 520, kut: kut }); }
  function chizil(e, kut, ms) {
    if (!e || e.getAttribute('stroke-dasharray')) { an(e, [{ opacity: 0 }, { opacity: 1 }], { ms: 320, kut: kut }); return; }
    var L = 0; try { L = e.getTotalLength ? e.getTotalLength() : 0; } catch (x) { /* chizilmagan */ } if (!L) return;
    an(e, [{ strokeDasharray: '0 ' + (L + 2) }, { strokeDasharray: L + ' ' + 2 }], { ms: ms || Math.min(560, 260 + L * 6), kut: kut || .01, e: 'cubic-bezier(.25,.7,.3,1)' });
  }
  function hamma(q, f) { q.forEach(function (e, i) { f(e, i); }); }
  function unib(q, qadam) { hamma(q, function (e, i) { an(e, [{ scale: .3, opacity: 0 }, { scale: 1, opacity: 1 }], { box: 'fill-box', ms: 420, kut: .01 + i * (qadam || 60), e: YAY }); }); }
  function markaz(e) { var b = e.getBBox(); return [b.x + b.width / 2 - 12, b.y + b.height / 2 - 12]; }
  function yoyil(q, k) { hamma(q, function (e) { var m = markaz(e); an(e, bor(Math.sign(Math.round(m[0])) * k, Math.sign(Math.round(m[1])) * k), { ms: 480 }); }); }
  var d_ = function (e) { return e.getAttribute('d') || ''; }, dumaloq = function (e) { return e.tagName === 'circle' || /a[\d.]+ [\d.]+ 0 1/i.test(d_(e)) && d_(e).length < 90; };
  function boshqa(q, i) { return q.filter(function (e, k) { return k !== i; }); }

  /* [belgi izi, harakat(svg, qismlar)] — iz: barcha shakllar ketma-ket yozilgani */
  var JADVAL = [
    [/^M(6 9l6 6 6-6|7 10l5 5 5-5)$/, function (s) { torti(s, 0, 3); }],
    [/^M9 6l6 6-6 6$/, function (s) { torti(s, 3, 0); }],
    [/^M15 [56]l-[67] [67] [67] [67]$/, function (s) { torti(s, -3, 0); }],
    [/^M6 15l6-6 6 6$/, function (s) { torti(s, 0, -3); }],
    [/^M(12 5v14M5 12h14|6 12h12M12 6v12)$/, function (s) { bur(s, 90); }],
    [/^M(5 12h14|6 12h12)$/, function (s) { an(s, [{ scale: '1 1' }, { scale: '.35 1', offset: .4 }, { scale: '1 1' }], { ms: 420 }); }],
    [/^M19 12H5M11 6/, function (s) { otib(s, -12, 0); }],
    [/^M5 12h14M13 6/, function (s) { otib(s, 12, 0); }],
    [/^M6 6l12 12M18 6/, function (s) { bur(s, 90); }],
    [/^M12 [34]v1[12]M7 10l5 5 5-5/, function (s, q) { hamma(q, function (e, i) { an(e, i < 2 ? bor(0, 4) : [{ translate: '0 0' }, { translate: '0 0', offset: .3 }, { translate: '0 1.6px', offset: .46 }, { translate: '0 0' }], { ms: 520 }); }); }],
    [/^M12 15V4M7 9l5-5 5 5/, function (s, q) { hamma(q.slice(0, 2), function (e) { an(e, bor(0, -3.4), { ms: 520 }); }); }],
    [/^M5 12(\.5l4\.5 4\.5L19 7|l5 5 9-10)$/, function (s, q) { chizil(q[0], 0, 380); }],
    [/^M[45] 7h1[46]M/, function (s, q) { hamma(q, function (e) { if (/^M([45] 7h1[46]|(9|10) 7V4)/.test(d_(e))) an(e, [{ rotate: '0deg', translate: '0 0' }, { rotate: '-16deg', translate: '-1px -2.6px', offset: .38 }, { rotate: '0deg', translate: '0 0' }], { at: '17% 29%', ms: 560, e: 'ease-in-out' }); }); an(s, [{ translate: '0 0' }, { translate: '0 0', offset: .5 }, { translate: '0 1.5px', offset: .72 }, { translate: '0 0' }], { ms: 560 }); }],
    [/^M9 (7 ?4 12|14 4 9)/, function (s) { tebran(s, [0, -42, 8, 0], 560); }],
    [/^(m15 7 5 5|M15 14l5-5)/, function (s) { tebran(s, [0, 42, -8, 0], 560); }],
    [/^M20 1[12]a8 8 0 1/, function (s) { bur(s, 360, 720, IKKI); }],
    [/M12 [23]v[24]M12 (19|20|18)v[24]/, function (s, q) { hamma(q, function (e) { if (dumaloq(e)) an(e, [{ scale: 1 }, { scale: .72, offset: .35 }, { scale: 1 }], { ms: 620, e: YAY }); else an(e, [{ rotate: '0deg' }, { rotate: '45deg' }], { ms: 680, e: YAY }); }); }],
    [/^M20 14\.5A8/, function (s) { tebran(s, [0, -24, 10, 0], 620); }],
    [/^M2 12s3\.[56]/, function (s) { an(s, [{ scale: '1 1' }, { scale: '1 .1', offset: .32 }, { scale: '1 1', offset: .58 }, { scale: '1 1' }], { ms: 520, e: 'ease-in-out' }); }],
    [/^(m12 3 9 5-9 5-9-5 9-5Z|M12 3l9 5-9 5-9-5|M12 4 3 9l9 5 9-5z)/, function (s, q) { hamma(q, function (e, i) { an(e, bor(0, i ? 2.4 : -2.4), { ms: 560 }); }); }],
    [/^M4 (18h16|\d+h\d+M1[5-8] \d+h).*c/, function (s, q) { var k = 0; hamma(q, function (e) { if (e.tagName === 'circle') { k++; an(e, bor(k % 2 ? 4 : -4, 0), { ms: 620, kut: k * 50 }); } }); }],
    [/^M3 17L17 3l4 4L7 21z/, function (s, q) { tebran(s, [0, -9, 0], 560); hamma(q.slice(1), function (e, i) { chizil(e, 90 + i * 70, 200); }); }],
    [/^M4 20l4-1 11-11/, function (s) { an(s, [{ translate: '0 0', rotate: '0deg' }, { translate: '-2px 2px', rotate: '-9deg' }, { translate: '.5px 1px', rotate: '5deg' }, { translate: '-1.5px 2px', rotate: '-6deg' }, { translate: '0 0', rotate: '0deg' }], { ms: 640, e: 'ease-in-out' }); }],
    [/^M8 11V5\.5/, function (s) { an(s, [{ translate: '0 0' }, { translate: '-3px 0' }, { translate: '3px 0' }, { translate: '0 0' }], { ms: 620, e: 'ease-in-out' }); }],
    [/^M5 (3l14 8|4l13 6)/, function (s) { an(s, [{ translate: '0 0', scale: 1 }, { translate: '-2.5px -2.5px', scale: 1, offset: .4 }, { translate: '0 0', scale: .84, offset: .66 }, { translate: '0 0', scale: 1 }], { ms: 560 }); }],
    [/^M3 12h18M6 12V6h12v6/, function (s, q) { an(q[1], bor(0, -2.2), { ms: 560 }); an(q[2], bor(0, 2.2), { ms: 560 }); an(q[0], [{ strokeDashoffset: 0 }, { strokeDashoffset: -10 }], { ms: 560, e: 'linear' }); }],
    [/^M14 4l6 6-2 2/, function (s) { an(s, [{ translate: '0 0', rotate: '0deg' }, { translate: '-1.5px 1.5px', rotate: '-14deg', offset: .45 }, { translate: '0 0', rotate: '0deg' }], { ms: 560 }); }],
    [/^M12 21s-7-6/, function (s) { an(s, [{ translate: '0 0', scale: '1 1' }, { translate: '0 -4px', scale: '.96 1.05', offset: .34, easing: 'ease-in' }, { translate: '0 0', scale: '1.12 .86', offset: .62 }, { translate: '0 0', scale: '1 1' }], { ms: 580, at: '50% 88%' }); }],
    [/^M5 21L9 3M19 21/, function (s, q) { hamma(q.slice(2), function (e) { an(e, [{ translate: '0 0' }, { translate: '0 6px' }], { ms: 260, n: 3, e: 'linear' }); }); }],
    [/^(M4 4h7v7H4zM13|r[34],[34],[78],[78])/, function (s, q) { unib(q, 65); }],
    [/^M12 2[12]v-6M12 1[56]c/, function (s, q) { hamma(q.slice(1), function (e) { an(e, [0, 9, -7, 4, 0].map(function (g) { return { rotate: g + 'deg' }; }), { at: '50% 88%', ms: 820, e: 'ease-in-out' }); }); }],
    [/^M5 3h14v18H5z/, function (s, q) { hamma(q.slice(1), function (e, i) { an(e, [{ opacity: 0 }, { opacity: 0, offset: .2 }, { opacity: 1 }], { ms: 220, kut: .01 + i * 60, e: 'linear' }); }); }],
    [/^M11\.5 4\.5a1\.5/, function (s) { an(s, [{ translate: '0 0', rotate: '0deg' }, { translate: '1.5px -1.5px', rotate: '5deg' }, { translate: '3px 0', rotate: '0deg' }, { translate: '1.5px -1.5px', rotate: '-4deg' }, { translate: '0 0', rotate: '0deg' }], { ms: 720, e: 'ease-in-out' }); }],
    [/^M11 4a8 8/, function (s, q) { an(q[1], bor(2.4, -2.4), { ms: 560 }); }],
    [/^M4 4h16v16H4zM8 1[25]l3/, function (s, q) { chizil(q[1], 0, 420); }],
    [/^M4 8h3l2-3/, function (s, q) { an(q[1], [{ scale: 1 }, { scale: .3, offset: .4 }, { scale: 1 }], { box: 'fill-box', ms: 480, e: 'ease-in-out' }); an(q[0], bor(0, 1), { ms: 480 }); }],
    [/^c18,5,2\.6/, function (s, q) { unib(q.filter(function (e) { return e.tagName === 'circle'; }), 80); hamma(q.filter(function (e) { return e.tagName !== 'circle'; }), function (e) { chizil(e, 120, 320); }); }],
    [/^c5,12,1\.6/, function (s, q) { hamma(q, function (e, i) { sakra(e, -4, .01 + i * 70); }); }],
    [/a1\.7 1\.7 0 0 0 \.3 1\.8/, function (s) { bur(s, 60, 640); }],
    [/^M[34] 7h6l2 2/, function (s, q) { torti(s, 0, -2.4); hamma(q, function (e, i) { chizil(e, i * 60); }); }],
    [/^M12 3a9 9 0 1/, function (s, q) { hamma(q.slice(1), function (e) { sakra(e, -2.6); }); }],
    [/^M4 [89]V4h[45]/, function (s, q) { yoyil(q.filter(function (e) { return !/M9 15l6|M12 9v6|M9 12h6/.test(d_(e)); }), 2.2); }],
    [/^M14 4h6v6/, function (s, q) { hamma(q, function (e, i) { an(e, i % 2 ? bor(-2.2, 2.2) : bor(2.2, -2.2), { ms: 500 }); }); }],
    [/^M12 3l8 4\.5v9/, function (s) { an(s, [{ transform: 'perspective(200px) rotateY(0deg)' }, { transform: 'perspective(200px) rotateY(180deg)' }], { ms: 700, e: IKKI }); }],
    [/^r5,11,14,10/, function (s, q) { an(q[1], bor(0, -3), { ms: 520 }); }],
    [/^M12 3v18M9 7 4 17/, function (s, q) { hamma(q.slice(1), function (e) { an(e, [{ scale: '1 1' }, { scale: '-1 1' }], { ms: 620, e: IKKI }); }); }],
    [/^M12 3l(2\.2 6\.8|1\.8 [45])/, function (s, q) { an(s, [{ rotate: '0deg', scale: 1 }, { rotate: '45deg', scale: .55, offset: .4 }, { rotate: '90deg', scale: 1 }], { ms: 640, e: YAY }); if (q[1]) unib(q.slice(1), 80); }],
    [/^(M4 5h16v11H9l-5 4z|M21 12a8 8 0 0 1-11)/, function (s, q) { an(s, [{ scale: 1 }, { scale: .86, offset: .3 }, { scale: 1 }], { ms: 460, e: YAY, at: '20% 90%' }); hamma(q.slice(1), function (e, i) { chizil(e, 120 + i * 110, 220); }); }],
    [/^M6 8a6 6 0 0 1/, function (s) { tebran(s, [0, 16, -13, 9, -5, 0], 760, '50% 10%'); }],
    [/^M(2 9c2\.5|3 7c4 0)/, function (s, q) { hamma(q, function (e, i) { an(e, [{ translate: '0 0' }, { translate: (i % 2 ? 3 : -3) + 'px 0' }, { translate: '0 0' }], { ms: 760, kut: i * 60, e: 'ease-in-out' }); }); }],
    [/^M7 15a4 4/, function (s, q) { hamma(q.slice(1), function (e, i) { an(e, [{ translate: '1px -3px', opacity: 0 }, { translate: '0 0', opacity: 1, offset: .5 }, { translate: '-1px 3px', opacity: 0, offset: .92 }, { translate: '0 0', opacity: 1 }], { ms: 560, kut: .01 + i * 90, e: 'linear' }); }); }],
    [/^M4 9v6h4l5 4/, function (s, q) { hamma(q.slice(1), function (e, i) { an(e, [{ opacity: 0, translate: '-3px 0' }, { opacity: 1, translate: '0 0' }], { ms: 320, kut: .01 + i * 120 }); }); }],
    [/^M8 5\.5l10\.5/, function (s) { an(s, [{ translate: '0 0', scale: 1 }, { translate: '3px 0', scale: 1.08, offset: .4 }, { translate: '0 0', scale: 1 }], { ms: 480 }); }],
    [/^M(4 12l16-7|21 4L3 11)/, function (s) { otib(s, 14, -8); }],
    [/^r8,8,12,12/, function (s, q) { an(q[0], bor(2, 2), { ms: 480 }); an(q[1], bor(-2, -2), { ms: 480 }); }],
    [/^M12 3v18M3 12h18M9 6l3-3/, function (s) { an(s, [{ scale: 1 }, { scale: 1.2, offset: .4 }, { scale: 1 }], { ms: 480 }); }],
    [/^r3\.5,4\.5,17,15/, function (s, q) { hamma(q, function (e) { if (e.classList.contains('ar')) an(e, bor(/^M14/.test(d_(e)) ? 3 : -3, 0), { ms: 480 }); }); }],
    [/^M3\.5 6h17v12/, function (s, q) { an(q[1], [{ scale: '1 1' }, { scale: '1 -.7', offset: .45 }, { scale: '1 1' }], { ms: 620, at: '50% 27%', e: 'ease-in-out' }); }]
  ];

  var iz = new WeakMap();
  /* bitta <path> ichidagi alohida chiziqlar qismlarga boʻlinadi (koʻrinishi oʻzgarmaydi): har qism oʻzi harakat qiladi */
  function qismlar(s) {
    var o = [].slice.call(s.children).filter(function (e) { return /^(path|circle|rect|line|polyline|polygon|ellipse)$/.test(e.tagName); });
    if (o.length > 16) return o;
    o.forEach(function (e) {
      if (e.tagName !== 'path' || !e.parentNode || getComputedStyle(e).fill !== 'none') return; var q = d_(e).trim().split(/(?=M)/); if (q.length < 2 || q.length > 14) return;
      var ob = D.createDocumentFragment(); q.forEach(function (d) { var y = e.cloneNode(false); y.setAttribute('d', d.trim()); ob.appendChild(y); }); e.parentNode.replaceChild(ob, e);
    });
    return [].slice.call(s.children).filter(function (e) { return /^(path|circle|rect|line|polyline|polygon|ellipse)$/.test(e.tagName); });
  }
  function izi(s) { return [].map.call(s.children, function (e) { var g = function (a) { return e.getAttribute(a) || 0; }; return e.tagName === 'path' ? d_(e).replace(/\s+/g, ' ').trim() : e.tagName === 'circle' ? 'c' + [g('cx'), g('cy'), g('r')] : e.tagName === 'rect' ? 'r' + [g('x'), g('y'), g('width'), g('height')] : ''; }).join(''); }
  function harakati(s) { var v = iz.get(s); if (v) return v; var t = izi(s), f = null; for (var i = 0; i < JADVAL.length; i++) if (JADVAL[i][0].test(t)) { f = JADVAL[i][1]; break; } v = { f: f, t: -1e9 }; iz.set(s, v); return v; }
  function ijro(s) {
    if (off() || !s || !s.children.length) return; var v = harakati(s), n = performance.now(); if (n - v.t < 620) return; v.t = n;
    var tola = getComputedStyle(s).fill !== 'none' && getComputedStyle(s.children[0]).fill !== 'none' && getComputedStyle(s.children[0]).stroke === 'none';
    if (tola || s.children.length > 16) { an(s, [{ scale: 1 }, { scale: 1.14, offset: .4 }, { scale: 1 }], { ms: 420 }); return; }
    var q = qismlar(s); if (v.f) v.f(s, q); else hamma(q, function (e, i) { chizil(e, i * Math.min(55, 300 / q.length)); });
  }
  function belgilar(el) { return [].filter.call(el.querySelectorAll('svg'), function (s) { var b = s.getBoundingClientRect(); return b.width > 6 && b.width <= 40 && !s.classList.contains('sirkul'); }).slice(0, 3); }

  /* ——— 3. Bosish ——— */
  var bosilgan = null;
  function siq(el) { var b = el.getBoundingClientRect(), k = Math.max(.88, 1 - 5 / Math.max(40, b.width, b.height)); bosilgan = { el: el, k: k, a: el.animate([{ scale: 1 }, { scale: k }], { duration: 90, easing: 'ease-out', fill: 'forwards' }) }; }
  function qoyib() { var q = bosilgan; if (!q) return; bosilgan = null; q.a.cancel(); if (q.el.isConnected) q.el.animate([{ scale: q.k }, { scale: 1 }], { duration: 560, easing: YAY }); }

  /* ——— 4. Siljish ——— */
  var FAOL = '[aria-pressed=true],[aria-selected=true],[aria-current=step],[aria-current=page],[aria-checked=true],.on';
  function eski(el) { var g = el.parentElement; if (!g || el.matches(FAOL)) return null; var a = [].filter.call(g.children, function (e) { return e !== el && e.matches(FAOL) && e.matches(TUGMA); }); if (a.length !== 1) return null; var b = el.getBoundingClientRect(); return { el: el, g: g, r: a[0].getBoundingClientRect(), x: b.left + b.width / 2, y: b.top + b.height / 2 }; }
  /* tugmaning oxirgi koʻrinishi: xizmatning oʻz CSS oʻtishi boshlangan boʻlsa ham, u tugagandagi rang olinadi */
  function yakun(b) { var bor1 = b.hasAttribute('style'), t = b.style.transition, c1, o; b.style.transition = 'none'; c1 = getComputedStyle(b); o = { backgroundColor: c1.backgroundColor, boxShadow: c1.boxShadow, borderRadius: c1.borderRadius }; b.style.transition = t; if (!bor1) b.removeAttribute('style'); return o; }
  /* Siljish davomida tugmaning oʻz foni koʻrinmaydi. Buni backgroundColor animatsiyasi bilan qilmang: shunday yozilganda Chrome 156 da Yershunos sahifasi tugma bosilishi bilan qulagan (trap int3), usiz 400 dan ortiq bosishda 0 marta (23.12.2026; Chrome ichidagi sabab aniqlanmagan) */
  function fonsiz(b, ha) { var bor1 = b.hasAttribute('style'), t = b.style.transition; b.style.transition = 'none'; b.toggleAttribute('data-hx-fon', ha); void getComputedStyle(b).backgroundColor; b.style.transition = t; if (!bor1) b.removeAttribute('style'); }
  /* guruhning oʻz position va isolation qiymati: oxirgi siljish tugagach qaytariladi (tez-tez bosilganda bir nechtasi ustma-ust yuradi) */
  var guruh = new WeakMap();
  function band(g) {
    var o = guruh.get(g); if (!o) { guruh.set(g, o = { n: 0, p: g.style.position, i: g.style.isolation }); if (getComputedStyle(g).position === 'static') g.style.position = 'relative'; g.style.isolation = 'isolate'; }
    o.n++; return function () { if (--o.n) return; g.style.position = o.p; g.style.isolation = o.i; guruh.delete(g); };
  }
  /* true — tugadi (yoki kerak emas), false — tugma hali tanlanmagan, keyingi kadrda yana soʻraladi */
  function siljit(e) {
    var b = e.el.isConnected ? e.el : (D.elementFromPoint(e.x, e.y) || D.body).closest(TUGMA); if (!b) return true; if (!b.matches(FAOL)) return false;
    var g = b.parentElement, s = yakun(b), f = rangi(s.backgroundColor), r = b.getBoundingClientRect(), tag = !f || f[3] < .1 ? /^(rgba?\([^)]+\)|color\([^)]+\)) 0px -([\d.]+)px 0px 0px inset$/.exec(s.boxShadow) : null;
    if (!g || r.width < 4 || ((!f || f[3] < .1) && !tag)) return true; if (Math.abs(r.left - e.r.left) + Math.abs(r.top - e.r.top) < 4 || Math.abs(r.width * r.height - e.r.width * e.r.height) > 90000) return true;
    var bosh = band(g), q = g.getBoundingClientRect(), y = D.createElement('span'), h = tag ? +tag[2] : r.height, eh = tag ? h : e.r.height, oy0 = tag ? e.r.bottom - r.bottom : e.r.top - r.top; y.className = 'hx-sil'; y.setAttribute('aria-hidden', 'true');
    var ox = q.left + g.clientLeft - g.scrollLeft, oy = q.top + g.clientTop - g.scrollTop;
    y.style.cssText = 'left:' + (r.left - ox) + 'px;top:' + (tag ? r.bottom - h - oy : r.top - oy) + 'px;width:' + r.width + 'px;height:' + h + 'px;' + (tag ? 'background:' + tag[1] : 'border-radius:' + s.borderRadius + ';background:' + s.backgroundColor + ';box-shadow:' + s.boxShadow); g.appendChild(y);
    var ms = 380, o = { duration: ms, easing: 'cubic-bezier(.3,1.25,.4,1)' }, tugadi = false, t = function () { if (tugadi) return; tugadi = true; fonsiz(b, false); y.remove(); bosh(); }; fonsiz(b, true);
    y.animate([{ translate: (e.r.left - r.left) + 'px ' + oy0 + 'px', width: e.r.width + 'px', height: eh + 'px' }, { translate: '0 0', width: r.width + 'px', height: h + 'px' }], o).onfinish = t; setTimeout(t, ms + 200); return true;
  }

  /* ——— 5. Ochilish va sonlar ——— */
  var OYNA = '.menu,.pop,.cmenu,.usepop,.lm-pop,.um-pop,.dd-menu,.rs-pop,.bkp,[role=menu],[role=listbox]';
  function korinadi(e) { return !e.hidden && e.getClientRects().length > 0; }
  function oynalar() { return [].filter.call(D.querySelectorAll(OYNA), korinadi).map(function (e) { return { e: e, b: e.firstElementChild }; }); }   // bir quti ichi almashsa, u ham yangi oyna
  function qator(el) { var o = [].filter.call(el.querySelectorAll('button,[role=menuitem],[role=option],a,.li,.field,.seg,.tiles,label'), function (e) { return korinadi(e) && !e.parentElement.closest('button,.li,.field,.seg,.tiles,label'); }); return o.slice(0, 14); }
  function kaskad(q, y) { q.forEach(function (e, i) { e.animate([{ opacity: 0, translate: '0 ' + (y || -6) + 'px' }, { opacity: 1, translate: '0 0' }], { duration: 260, delay: i * 14, easing: YUM, fill: 'backwards' }); }); }
  function sonlar(el) { var g = el.closest('.stepper') || el.parentElement; if (!g || g.children.length > 6) return null; var o = [].filter.call(g.querySelectorAll('span,b,input,output'), function (e) { return /^[−–-]?[\d  ]+([.,]\d+)?\s*(%|m|m²|sm|ga)?$/.test((e.value || e.textContent).trim()) && !e.children.length; })[0]; return o ? { e: o, v: (o.value || o.textContent).trim(), x: el.getBoundingClientRect().left, g: g } : null; }
  function aylan(s) { var e = s.e; if (!e.isConnected) { e = [].filter.call(D.querySelectorAll('.stepper span,.stepper input'), function (k) { var b = k.getBoundingClientRect(), a = s.g.getBoundingClientRect(); return b.width && Math.abs(b.top - a.top) < 30; })[0]; if (!e) return true; } var v = (e.value || e.textContent).trim(); if (v === s.v) return false; var k = parseFloat(v.replace(',', '.')) > parseFloat(s.v.replace(',', '.')) ? 1 : -1; e.animate([{ translate: '0 ' + k * 9 + 'px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 300, easing: YUM }); return true; }

  /* ——— hodisalar ——— */
  var cur = null;
  function top_(t) { var e = t && t.closest ? t.closest(TUGMA) : null; if (!e || e.disabled || e.getAttribute('aria-disabled') === 'true' || e.closest('[data-harakatsiz]')) return null; return e; }
  function nurli(e) { if (e.matches(NURSIZ)) return false; var b = e.getBoundingClientRect(); return b.width > 16 && b.height > 16 && b.height < 420 && b.width < 900; }
  function kir(el, x, y) { if (cur === el) return; chiq(); cur = el; if (off() || !el) return; belgilar(el).forEach(ijro); if (nurli(el)) { var j = joy(el); j.ta = 1; p.tx = x; p.ty = y; if (joylar.length === 1) { p.x = x; p.y = y; } kick(); } }
  function chiq() { if (!cur) return; joylar.forEach(function (j) { j.ta = 0; }); cur = null; kick(); }
  D.addEventListener('pointerover', function (e) { if (e.pointerType === 'touch') return; kir(top_(e.target), e.clientX, e.clientY); }, { passive: true, capture: true });
  D.addEventListener('pointermove', function (e) { if (!cur || e.pointerType === 'touch') return; p.tx = e.clientX; p.ty = e.clientY; kick(); }, { passive: true, capture: true });
  R.addEventListener('pointerleave', chiq);
  D.addEventListener('pointerdown', function (e) { if (e.button || off()) return; var el = top_(e.target); if (!el) return; siq(el); if (nurli(el)) { otTolqin(joy(el), e.clientX, e.clientY); if (e.pointerType === 'touch') belgilar(el).forEach(ijro); } }, { passive: true, capture: true });
  ['pointerup', 'pointercancel', 'blur'].forEach(function (n) { addEventListener(n, qoyib, { passive: true, capture: true }); });
  D.addEventListener('focusin', function (e) { if (off() || !e.target.matches || !e.target.matches(':focus-visible')) return; var el = top_(e.target); if (el && el === e.target) belgilar(el).forEach(ijro); });
  D.addEventListener('click', function (e) {
    var el = top_(e.target); if (!el || off()) return;
    var es = eski(el), sn = sonlar(el), bor0 = oynalar(), kalit = el.classList.contains('switch') ? el.firstElementChild : null;
    if (!e.detail && nurli(el)) { var b = el.getBoundingClientRect(); otTolqin(joy(el), b.left + b.width / 2, b.top + b.height / 2); }
    if (kalit) kalit.animate([{ scale: '1 1' }, { scale: '1.3 .84', offset: .35 }, { scale: '1 1' }], { duration: 340, easing: 'ease-out' });
    /* xizmat sahnani bir necha kadrdan keyin yangilashi mumkin (Koʻchasoz) — natija 8 kadrgacha kutiladi */
    var k = 0, ts = !es, tn = !sn, to = false;
    (function kadr() {
      requestAnimationFrame(function () {
        k++; ts = ts || siljit(es); tn = tn || aylan(sn);
        if (k === 1) { var ch = el.isConnected && el.querySelector('.check.on svg,input:checked+svg'); if (ch) hamma(qismlar(ch), function (q) { chizil(q, 0, 300); }); }
        if (!to) { var ya = oynalar().filter(function (o) { return !bor0.some(function (z) { return z.e === o.e && z.b === o.b; }); }); if (ya.length) { to = true; ya.forEach(function (o) { kaskad(qator(o.e)); }); } }
        if (k === 2 && el.isConnected && el.getAttribute('aria-expanded') === 'true' && el.nextElementSibling && !el.nextElementSibling.matches(OYNA)) kaskad([].slice.call((el.nextElementSibling.children.length > 1 ? el.nextElementSibling : el.nextElementSibling.firstElementChild || el.nextElementSibling).children, 0, 12));
        if (k < 8 && !(ts && tn && to)) kadr();
      });
    })();
  }, true);
  D.addEventListener('toggle', function (e) { if (off() || !e.target.open || e.target.tagName !== 'DETAILS' || e.target.classList.contains('ochiq-edi')) return;   /* panel qayta chizildi: boʻlim avval ham ochiq edi — kaskad takrorlanmaydi */ var q = [].slice.call(e.target.children, 1), ich = q.length === 1 && q[0].children.length > 1 ? [].slice.call(q[0].children) : q; kaskad(ich.slice(0, 14)); }, true);

  var st = D.createElement('style'); st.id = 'hx-uslub';
  st.textContent = '.hx-nur{position:fixed;left:0;top:0;display:none;pointer-events:none;z-index:2147483000}.hx-sil{position:absolute;z-index:-1;pointer-events:none;margin:0;padding:0;min-width:0;min-height:0;transform-origin:0 0}[data-hx-fon]{background-color:transparent!important;box-shadow:none!important}'
    + '.hx .btn:active,.hx .tile:active,.hx .rb:active,.hx .cta:active,.hx .tool:active{transform:none!important}'
    + '.hx .popbtn>svg.chev,.hx .dd-btn>svg.chev,.hx .lm-btn>svg.chev{transition:rotate .42s ' + YUM + '}.hx .popbtn[aria-expanded=true]>svg.chev,.hx .dd-btn[aria-expanded=true]>svg.chev,.hx .lm-btn[aria-expanded=true]>svg.chev{rotate:180deg}'
    + '@media (prefers-reduced-motion:no-preference){.hx :focus-visible{animation:hx-fok .28s ' + YUM + '}@keyframes hx-fok{from{outline-offset:8px;outline-color:transparent}}}';
  (D.head || R).appendChild(st); R.classList.add('hx');
  function ula() { if (D.body && !cv.isConnected) D.body.appendChild(cv); } ula(); D.addEventListener('DOMContentLoaded', ula);

  window.HARAKAT = { ijro: ijro, belgilar: belgilar, soni: JADVAL.length, tolqin: function (el) { if (off()) return; var b = el.getBoundingClientRect(); otTolqin(joy(el), b.left + b.width / 2, b.top + b.height / 2); } };
})();
