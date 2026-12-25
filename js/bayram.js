/* Yangi yil bezagi va asoschilar narxi (−40 %) belgisi. Bosh sahifada chizma.js va sahna.js dan OLDIN yuklanadi.
   Kunduzgi mavzuda — qorli mahalla, tungi mavzuda — chiroqli kecha va salyut. Shahardagi qor va archani chizma.js chizadi
   (qish, archa), bu yerda — qor yogʻishi, salyut, tabrik va «Narxlar» tugmasi. Harakat faqat ochilishda, keyin sahifa tinch.
   Bezak TUGASH sanasida oʻzi yoʻqoladi; −40 % belgisi esa asoschilar paketlari (ilk 20 ta) tugaguncha turadi. */
(function () {
  'use strict';
  var TUGASH = Date.parse('2027-01-15T00:00:00+05:00'), HTML = document.documentElement;
  var KAM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var bezak = window.BAYRAM = Date.now() < TUGASH;
  var SALOM = {
    uz: 'Yangi yilingiz bilan!', en: 'Happy New Year!', ru: 'С Новым годом!', es: '¡Feliz Año Nuevo!', pt: 'Feliz Ano-Novo!',
    fr: 'Bonne année !', az: 'Yeni iliniz mübarək!', uk: 'З Новим роком!', tr: 'Mutlu yıllar!', kk: 'Жаңа жылыңызбен!'
  };
  var SHART = {
    uz: 'Ilk 20 ta Loyiha paketi −40 %', en: 'First 20 project packages: −40%', ru: 'Первые 20 пакетов проекта: −40 %', es: 'Primeros 20 paquetes de proyecto: −40 %',
    pt: 'Primeiros 20 pacotes de projeto: −40%', fr: '20 premiers forfaits projet : −40 %', az: 'İlk 20 layihə paketi: −40 %', uk: 'Перші 20 пакетів проєкту: −40 %',
    tr: 'İlk 20 proje paketi: −%40', kk: 'Алғашқы 20 жоба пакеті: −40 %'
  };
  function tun() { return HTML.dataset.theme === 'dark'; }
  function el(tag, cls) { var e = document.createElement(tag); e.className = cls; e.setAttribute('data-noi18n', ''); return e; }

  var a = document.querySelector('.mnav a[href="narxlar.html"]'), hz = document.querySelector('.hz'), n = null, p = null;
  if (a) {
    n = el('span', 'by-n'); a.classList.add('by-tugma'); a.appendChild(n);
    try { fetch('https://api.archemistry.uz/pass/founders').then(function (r) { return r.json(); }).then(function (j) { if (j && j.left === 0) { n.remove(); a.classList.remove('by-tugma'); } }).catch(function () {}); } catch (e) { /* belgi turaveradi */ }
  }
  if (bezak && hz) { p = el('p', 'by-salom'); hz.insertBefore(p, hz.firstChild); }
  function yoz() {
    var l = SALOM[HTML.lang] ? HTML.lang : 'en';
    if (n) { n.textContent = l === 'tr' ? '−%40' : l === 'en' || l === 'pt' ? '−40%' : '−40 %'; n.title = SHART[l]; }
    if (p) p.textContent = SALOM[l];
  }
  yoz();

  /* qor va salyut: alohida kanvas, 8 soniyadan keyin oʻchadi; boshi — salyut boshlanadigan soniya */
  var RANG = ['#ff5a6e', '#ffc94d', '#8b96f0', '#3fc4da', '#ffffff'], UZ = 8, cv = null;
  function havo(boshi) {
    var sahna = document.querySelector('.sahna'); if (cv) { cv.remove(); cv = null; } if (!bezak || !sahna || KAM) return;
    var k = cv = el('canvas', 'by-cv'); sahna.appendChild(k);
    var W = sahna.clientWidth, H = sahna.clientHeight, d = Math.min(devicePixelRatio || 1, 2), c = k.getContext('2d'), kech = tun(), t0 = 0, pt = 0, F = [], P = [];
    k.width = W * d; k.height = H * d; c.scale(d, d);
    for (var i = 0, soni = W < 900 ? 60 : 130; i < soni; i++) F.push({ x: Math.random() * W, y: -Math.random() * H * 1.1 - 10, r: 1.1 + Math.random() * 2.4, v: .13 + Math.random() * .16, f: Math.random() * 6.28 });
    var OT = kech ? [[0, .60, .20], [.6, .84, .15], [1.2, .72, .11], [1.9, .92, .27], [2.4, .57, .13], [3, .78, .17]] : [];
    function kadr(now) {
      if (k !== cv) return; t0 = t0 || now; var s = (now - t0) / 1000, dt = Math.min(.05, s - pt); pt = s;
      if (s > UZ) { k.remove(); cv = null; return; }
      c.clearRect(0, 0, W, H);
      var al = Math.min(1, s * 2) * Math.min(1, (UZ - s) / 2.2);
      c.fillStyle = kech ? 'rgba(255,255,255,' + .8 * al + ')' : 'rgba(120,160,190,' + .62 * al + ')'; c.beginPath();
      F.forEach(function (f) { f.y += f.v * H * dt * (1 + f.r * .15); if (f.y > H + 6) return; var x = f.x + Math.sin(s * 1.1 + f.f) * 16; c.moveTo(x + f.r, f.y); c.arc(x, f.y, f.r, 0, 6.2832); }); c.fill();
      while (OT.length && s > boshi + OT[0][0]) { var o = OT.shift(); P.push({ t: s, x: o[1] * W, y: W > 900 ? o[2] * H + 70 : (.5 + o[2] * .3) * H, c: RANG[P.length % 5], e: RANG[(P.length + 2) % 5], R: Math.min(W, H) * (.11 + .05 * Math.random()) }); }
      c.lineCap = 'round'; c.lineWidth = 2;
      P.forEach(function (o) {
        var u = (s - o.t) / 1.7; if (u > 1) return; var e = 1 - Math.pow(1 - u, 3); c.globalAlpha = Math.min(1, (1 - u) * 1.8);
        for (var j = 0; j < 40; j++) {
          var g = o.R * (j % 2 ? 1 : .62), an = j / 40 * 6.2832, r1 = g * e, r0 = g * Math.max(0, e - .22 * (1 - u)), dy = 26 * u * u;
          c.beginPath(); c.moveTo(o.x + Math.cos(an) * r0, o.y + Math.sin(an) * r0 + dy); c.lineTo(o.x + Math.cos(an) * r1, o.y + Math.sin(an) * r1 + dy); c.strokeStyle = j % 2 ? o.c : o.e; c.stroke();
        }
      });
      c.globalAlpha = 1; requestAnimationFrame(kadr);
    }
    requestAnimationFrame(kadr);
  }
  havo(3.1);   /* shahar 3,1 soniyada qurilib boʻladi (sahna.js), salyut shundan keyin */

  var oldin = tun();
  new MutationObserver(function () {
    yoz(); if (tun() === oldin) return; oldin = tun();
    if (oldin && scrollY < innerHeight / 2) havo(.3); else if (cv) { cv.remove(); cv = null; }   /* tungi rejim yoqildi — salyut bir marta */
  }).observe(HTML, { attributes: true, attributeFilter: ['lang', 'data-theme'] });
})();
