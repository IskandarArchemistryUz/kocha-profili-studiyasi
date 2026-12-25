/* Yangi yil bezagi va asoschilar narxi (−40 %) belgisi. Bosh sahifada sahna.js dan OLDIN yuklanadi.
   Bezak sahnaning oʻzida chiziladi (chizma.js: qish, archa); bu yerda — qor yogʻishi, salyut, salom va chegirma belgisi.
   Harakat faqat ochilishda, bir necha soniya; keyin sahifa tinch turadi. */
(function () {
  'use strict';
  var BEZAK = { qor: { qor: 1, archa: 1 }, archa: { archa: 1 }, tun: { qor: 1, archa: 1, tun: 1 }, yoq: null };
  var h = {}; location.hash.replace(/^#/, '').split('-').forEach(function (v, i) { h[i] = v; });
  var bezak = h[0] in BEZAK ? h[0] : 'qor', narx = /^(osma|tugma|tasma|yoq)$/.test(h[1] || '') ? h[1] : 'osma';
  window.BAYRAM = Object.assign({ past: narx === 'osma' }, BEZAK[bezak]); document.documentElement.classList.toggle('by-on', narx !== 'yoq');
  if (bezak === 'tun') document.documentElement.dataset.theme = 'dark';
  var L = {
    salom: ['Yangi yilingiz bilan!', 'Happy New Year!', 'С Новым годом!'],
    chaq: ['Birinchilardan boʻling', 'Be among the first', 'Успейте первыми'],
    kim: ['Ilk 20 ta Loyiha paketi', 'First 20 project packs', 'Первые 20 пакетов'],
    tasma: ['Loyiha paketi <b>−40 %</b>, birinchi 20 ta paketga', 'Project pack <b>−40%</b> for the first 20 packs', 'Пакет проекта <b>−40 %</b>, первые 20 пакетов'],
    kor: ['Narxni koʻrish', 'See pricing', 'Смотреть цены'], yop: ['Yopish', 'Close', 'Закрыть']
  };
  function t(k) { return L[k][{ uz: 0, ru: 2 }[document.documentElement.lang] !== undefined ? { uz: 0, ru: 2 }[document.documentElement.lang] : 1]; }
  function el(tag, cls, html) { var e = document.createElement(tag); e.className = cls; e.innerHTML = html || ''; return e; }
  var KAM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), bor = [], oB = null;
  function yoz() { bor.forEach(function (b) { b[0].innerHTML = t(b[1]); }); var x = document.querySelector('.by-tasma button'); if (x) x.setAttribute('aria-label', t('yop')); }
  function m(k) { var s = document.createElement('span'); bor.push([s, k]); return s; }

  function belgi() {
    var a = document.querySelector('.mnav a[href="narxlar.html"]'), hz = document.querySelector('.hz'), st = document.querySelector('.st'); if (!a || !hz) return;
    if (bezak !== 'yoq' && narx !== 'tasma') { var p = el('p', 'by-salom'); p.appendChild(m('salom')); hz.insertBefore(p, hz.firstChild); }
    if (narx === 'yoq') return;
    if (narx === 'osma') {
      a.classList.add('by-osma'); a.appendChild(el('span', 'by-b', '−40 %'));
      var y = el('span', 'by-y'), q = el('span', '', '<b>−40 %</b>'), e1 = document.createElement('em'), s1 = document.createElement('small'); e1.appendChild(m('chaq')); s1.appendChild(m('kim')); q.appendChild(e1); q.appendChild(s1); y.appendChild(q); a.appendChild(y);
      var tel = el('a', 'by-tel', '<b>−40 %</b>'), o = document.createElement('span'), s2 = document.createElement('small'); tel.href = 'narxlar.html'; o.appendChild(m('chaq')); s2.appendChild(m('kim')); o.appendChild(s2); tel.appendChild(o); hz.appendChild(tel);
    } else if (narx === 'tugma') { a.classList.add('by-tugma'); a.appendChild(el('span', 'by-n', '−40 %')); }
    else {
      var tas = el('div', 'by-tasma'), w = document.createElement('span'), g = document.createElement('b'); if (bezak !== 'yoq') { g.appendChild(m('salom')); w.appendChild(g); w.appendChild(document.createTextNode(' ')); } w.appendChild(m('tasma'));
      var k = el('a', 'by-k'); k.href = 'narxlar.html'; k.appendChild(m('kor')); var x = el('button', '', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'); x.type = 'button'; x.onclick = function () { tas.remove(); dispatchEvent(new Event('resize')); };
      tas.appendChild(w); tas.appendChild(k); tas.appendChild(x); st.insertBefore(tas, st.querySelector('.mnav')); st.classList.add('by-t'); oB = function () { st.style.setProperty('--byh', (tas.isConnected ? tas.offsetHeight : 0) + 'px'); }; addEventListener('resize', oB);
    }
    yoz(); if (oB) oB(); new MutationObserver(function () { yoz(); if (oB) oB(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    /* 20 ta paket sotilib boʻlsa, belgi oʻzi yoʻqoladi */
    try { fetch('https://api.archemistry.uz/pass/founders').then(function (r) { return r.json(); }).then(function (j) { if (j && j.left === 0) [].forEach.call(document.querySelectorAll('.by-y,.by-b,.by-n,.by-tel,.by-tasma'), function (e) { e.remove(); }); }).catch(function () {}); } catch (e) {}
  }

  /* qor va salyut: alohida kanvas, tugagach oʻchadi */
  function havo() {
    var sahna = document.querySelector('.sahna'); if (!sahna || KAM || !window.BAYRAM || !(BAYRAM.qor || BAYRAM.tun)) return;
    var cv = el('canvas', 'by-cv'); sahna.appendChild(cv); var W = sahna.clientWidth, H = sahna.clientHeight, d = Math.min(devicePixelRatio || 1, 2), c = cv.getContext('2d'), t0 = 0, UZ = 8, F = [], P = [], RANG = ['#ff5a6e', '#ffc94d', '#8b96f0', '#3fc4da', '#ffffff'], n = W < 900 ? 60 : 130, pt = 0;
    cv.width = W * d; cv.height = H * d; c.scale(d, d);
    for (var i = 0; i < n; i++) F.push({ x: Math.random() * W, y: -Math.random() * H * 1.1 - 10, r: 1.1 + Math.random() * 2.4, v: .13 + Math.random() * .16, f: Math.random() * 6.28 });
    var OT = BAYRAM.tun ? [[3.1, .60, .20], [3.7, .84, .15], [4.3, .72, .11], [5.0, .92, .27], [5.5, .57, .13], [6.1, .78, .17]] : [];
    function kadr(now) {
      if (!cv.isConnected) return; t0 = t0 || now; var s = (now - t0) / 1000, dt = Math.min(.05, s - pt); pt = s; c.clearRect(0, 0, W, H); if (s > UZ) { cv.remove(); return; }
      var a = Math.min(1, s * 2) * Math.min(1, (UZ - s) / 2.2), tn = document.documentElement.dataset.theme === 'dark';
      c.fillStyle = tn ? 'rgba(255,255,255,' + .8 * a + ')' : 'rgba(120,160,190,' + .62 * a + ')'; c.beginPath();
      F.forEach(function (f) { f.y += f.v * H * dt * (1 + f.r * .15); var x = f.x + Math.sin(s * 1.1 + f.f) * 16, y = f.y > H + 6 ? -99 : f.y; c.moveTo(x + f.r, y); c.arc(x, y, f.r, 0, 6.2832); }); c.fill();
      while (OT.length && s > OT[0][0]) { var o = OT.shift(), q = RANG[P.length % 5], q2 = RANG[(P.length + 2) % 5]; P.push({ t: s, x: o[1] * W, y: o[2] * H + 70, c: q, e: q2, R: Math.min(W, H) * (.11 + .05 * Math.random()) }); }
      c.lineCap = 'round';
      P.forEach(function (p) { var u = (s - p.t) / 1.7; if (u > 1) return; var e = 1 - Math.pow(1 - u, 3), al = Math.min(1, (1 - u) * 1.8); for (var j = 0; j < 40; j++) { var g = j % 2 ? 1 : .62, an = j / 40 * 6.2832, r1 = p.R * g * e, r0 = p.R * g * Math.max(0, e - .22 * (1 - u)), dy = 26 * u * u; c.beginPath(); c.moveTo(p.x + Math.cos(an) * r0, p.y + Math.sin(an) * r0 + dy); c.lineTo(p.x + Math.cos(an) * r1, p.y + Math.sin(an) * r1 + dy); c.globalAlpha = al; c.strokeStyle = j % 2 ? p.c : p.e; c.lineWidth = 2; c.stroke(); } c.globalAlpha = 1; });
      requestAnimationFrame(kadr);
    }
    requestAnimationFrame(kadr);
  }
  belgi(); havo();
})();
