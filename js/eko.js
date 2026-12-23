/* Archemistry Lab — eski (vanilla) sahifalar uchun umumiy ekotizim sarlavhasi.
 * <header class="eko" data-svc="dk" data-title="Peshlavha studiyasi"></header> — logotip, 5 xizmat, til (uz · en · ru), tungi rejim.
 * Til: kps_lang va mr-lang birga yoziladi (ilova va eski sahifalar bir tilda), tanlansa sahifa yangilanadi (js/i18n.js shunday ishlaydi).
 * Tungi rejim: mr-theme → <html data-theme> (css/ds2.css tokenlari). Ilovadagi ui/theme.ts bilan bir xil kalit. */
(function () {
  'use strict';
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
  function dark() { var t = ls.get('mr-theme'); return t === 'dark' || (t !== 'light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }   // bitta tanlov — hamma xizmatda
  function applyTheme() { document.documentElement.dataset.theme = dark() ? 'dark' : 'light'; }
  applyTheme();
  var LOGO = 'M0.18 99.88C0.05 99.75 -0.00 99.62 0.02 99.50C0.04 99.41 9.94 83.09 22.02 63.24C34.11 43.39 44.08 27.00 44.19 26.82C44.29 26.63 44.36 26.42 44.34 26.33C44.31 26.25 40.81 20.46 36.56 13.47C32.30 6.48 28.80 0.68 28.78 0.58C28.76 0.46 28.81 0.33 28.95 0.20L29.15 0.00L46.81 0.00L64.48 -0.00L64.66 0.14C64.77 0.24 64.84 0.37 64.84 0.52C64.84 0.68 63.31 3.25 59.55 9.40C55.65 15.80 54.27 18.13 54.27 18.30C54.27 18.47 60.60 28.92 78.87 58.93C92.40 81.14 103.49 99.40 103.51 99.50C103.53 99.62 103.48 99.74 103.34 99.88L103.14 100.08L51.76 100.08L0.38 100.08L0.18 99.88ZM84.67 98.63C86.09 97.94 86.73 96.21 86.07 94.85C85.63 93.94 49.16 34.17 48.84 33.84C47.73 32.69 45.86 32.72 44.74 33.91C44.40 34.26 7.73 94.44 7.50 95.02C7.38 95.30 7.34 95.60 7.34 96.04L7.34 96.67L7.55 97.13C7.93 97.97 8.55 98.54 9.35 98.79L9.68 98.89L46.94 98.88L84.21 98.86L84.67 98.63ZM52.47 11.63C52.97 11.50 53.52 11.19 53.86 10.84C54.10 10.58 57.46 5.09 57.73 4.51C57.87 4.21 57.91 3.98 57.91 3.56L57.92 3.00L57.68 2.53C57.42 2.01 57.09 1.67 56.56 1.39L56.23 1.21L51.76 1.21L47.30 1.21L46.88 1.45C46.10 1.88 45.69 2.53 45.63 3.42C45.61 3.76 45.63 4.09 45.69 4.28C45.81 4.65 49.38 10.53 49.67 10.84C50.15 11.34 51.04 11.74 51.73 11.75C51.88 11.75 52.21 11.70 52.47 11.63Z';
  /* toʻplam va tartib hamma xizmatda bir xil: mr/src/ui/xizmatlar.ts, bosh sahifada nav.dots */
  var SVC = [
    ['mr', 'Master reja', 'app/', 'var(--svc-mr)'],
    ['ks', 'Koʻchasoz', 'app/kochasoz.html', 'var(--svc-ks)'],
    ['joy', 'Joyshunos', 'app/joyshunos.html', 'var(--svc-joy)'],
    ['bin', 'Binokor', 'app/binokor.html', '#c2416b'],
    ['bg', 'Bogʻshunos', 'app/bogshunos.html', 'var(--svc-bg)'],
    ['ys', 'Yershunos', 'app/yershunos/index.html', '#0f8aa0'],
    ['chz', 'Chizmadon', 'app/#/chizmadon', 'var(--svc-chz)'],
    ['dk', 'Dizayn-kod', 'dizaynkod.html', 'var(--svc-dk)'],
    ['ren', 'Render', 'app/render.html', 'var(--svc-ren)']
  ];
  /* 22.11 (egasi: «boshqa servislarga oʻtganda boshqa loyihalar ochilib ketadi»): sahifa loyiha ichida ochilgan boʻlsa (?p=),
     xizmat havolalari ham SHU loyihaga — Master reja → #/p/<id>, Chizmadon → #/p/<id>/chizmadon, qolganlari ?p= bilan */
  var P = (function () { try { var p = new URLSearchParams(location.search).get('p'); return p && /^[A-Za-z0-9_-]{4,64}$/.test(p) ? p : null; } catch (e) { return null; } })();
  function href(s) {
    if (!P || s[0] === 'ys' || s[0] === 'bin') return s[2];   // Yershunos va Binokor Master reja loyihasiga bogʻlanmagan
    var e = encodeURIComponent(P);
    if (s[0] === 'mr') return 'app/#/p/' + e;
    if (s[0] === 'chz') return 'app/#/p/' + e + '/chizmadon';
    return s[2] + '?p=' + e;
  }
  var IC = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'
  };
  var LANGS = ['uz', 'en', 'ru', 'es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'];
  var NAT = { uz: 'Oʻzbekcha', en: 'English', ru: 'Русский', es: 'Español', pt: 'Português (BR)', fr: 'Français', az: 'Azərbaycanca', uk: 'Українська', tr: 'Türkçe', kk: 'Қазақша' };
  function lang() { var l = ls.get('kps_lang') || ls.get('mr-lang') || 'en'; return LANGS.indexOf(l) < 0 ? 'en' : l; }   // sukut — inglizcha
  /* xizmat nomlari (mr/src/i18n/index.ts dagi BRAND bilan bir xil) */
  var NM = { en: { 'Binokor': 'Building Designer', 'Koʻchasoz': 'Street Designer', 'Joyshunos': 'Site Explorer', 'Chizmadon': 'Sheet Studio', 'Bogʻshunos': 'Landscape Designer', 'Yershunos': 'Terrain Explorer', 'Master reja': 'Master plan', 'Dizayn-kod': 'Design code' }, ru: { 'Binokor': 'Конструктор зданий', 'Koʻchasoz': 'Конструктор улиц', 'Joyshunos': 'Анализ места', 'Chizmadon': 'Студия листов', 'Bogʻshunos': 'Ландшафтный конструктор', 'Yershunos': 'Анализ территории', 'Master reja': 'Мастер-план', 'Dizayn-kod': 'Дизайн-код', 'Render': 'Рендер' }, es: { 'Binokor': 'Diseñador de edificios', 'Koʻchasoz': 'Diseñador de calles', 'Joyshunos': 'Explorador del sitio', 'Chizmadon': 'Estudio de láminas', 'Bogʻshunos': 'Diseñador de paisaje', 'Yershunos': 'Explorador del territorio', 'Master reja': 'Plan maestro', 'Dizayn-kod': 'Código de diseño' }, pt: { 'Binokor': 'Designer de Edifícios', 'Koʻchasoz': 'Designer de Ruas', 'Joyshunos': 'Explorador do Terreno', 'Chizmadon': 'Estúdio de Pranchas', 'Bogʻshunos': 'Designer de Paisagem', 'Yershunos': 'Explorador do Território', 'Master reja': 'Masterplan', 'Dizayn-kod': 'Código de design' }, fr: { 'Binokor': 'Concepteur de bâtiments', 'Koʻchasoz': 'Concepteur de rues', 'Joyshunos': 'Explorateur de site', 'Chizmadon': 'Studio de planches', 'Bogʻshunos': 'Concepteur paysager', 'Yershunos': 'Explorateur de territoire', 'Master reja': 'Plan directeur', 'Dizayn-kod': 'Code de design', 'Render': 'Rendu' }, az: { 'Binokor': 'Bina konstruktoru', 'Koʻchasoz': 'Küçə konstruktoru', 'Joyshunos': 'Ərazi təhlili', 'Chizmadon': 'Vərəq studiyası', 'Bogʻshunos': 'Landşaft konstruktoru', 'Yershunos': 'Region təhlili', 'Master reja': 'Master-plan', 'Dizayn-kod': 'Dizayn-kod' }, uk: { 'Binokor': 'Конструктор будівель', 'Koʻchasoz': 'Конструктор вулиць', 'Joyshunos': 'Аналіз місця', 'Chizmadon': 'Студія аркушів', 'Bogʻshunos': 'Ландшафтний конструктор', 'Yershunos': 'Аналіз території', 'Master reja': 'Майстер-план', 'Dizayn-kod': 'Дизайн-код', 'Render': 'Рендер' }, tr: { 'Binokor': 'Bina Tasarımcısı', 'Koʻchasoz': 'Sokak Tasarımcısı', 'Joyshunos': 'Alan Analizi', 'Chizmadon': 'Pafta Stüdyosu', 'Bogʻshunos': 'Peyzaj Tasarımcısı', 'Yershunos': 'Bölge Analizi', 'Master reja': 'Master plan', 'Dizayn-kod': 'Tasarım kodu' }, kk: { 'Binokor': 'Ғимарат конструкторы', 'Koʻchasoz': 'Көше конструкторы', 'Joyshunos': 'Орын талдауы', 'Chizmadon': 'Парақтар студиясы', 'Bogʻshunos': 'Ландшафт конструкторы', 'Yershunos': 'Аумақ талдауы', 'Master reja': 'Мастер-жоспар', 'Dizayn-kod': 'Дизайн-код', 'Render': 'Рендер' } };
  function nm(s, l) { var m = NM[l || lang()]; return m && m[s] || s; }
  function T(s) { return window.kpsT ? window.kpsT(s) : s; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* xizmatlar qatori: shu yerda va oʻz sarlavhasini oʻzi chizadigan sahifada (js/ks-tarmoq.js) */
  function qator(cur, l) {
    /* 23.12 (egasi): Dizayn-kod yashirin — faqat oʻz sahifasida koʻrinadi */
    return SVC.filter(function (s) { return s[0] !== 'dk' || cur === 'dk'; }).map(function (s) {
      var n = esc(nm(s[1], l));
      return '<a href="' + href(s) + '"' + (s[0] === cur ? ' class="on" aria-current="page"' : '') + ' data-svc="' + s[0] + '" data-nm="' + n + '"><i style="background:' + s[3] + '"></i>' + n + '</a>';
    }).join('');
  }
  /* bitta mavzu tanlovi: 'light' | 'dark' | 'auto' */
  function mavzu(t) { if (t) { ls.set('mr-theme', t); applyTheme(); init(); } return ls.get('mr-theme') || 'auto'; }
  var BELGI = '<svg viewBox="0 0 103.45 100" width="21" height="20" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' + LOGO + '"/></svg>';
  window.EKO = { qator: qator, mavzu: mavzu, belgi: BELGI };
  function render(h) {
    var cur = h.getAttribute('data-svc') || '', L = lang(), d = dark();
    var extra = h.querySelector('.eko-extra');
    var ex = extra ? extra.outerHTML : '';
    h.innerHTML =
      '<a class="eko-brand" href="index.html" title="Bosh sahifa" aria-label="Archemistry Lab">' + BELGI + '</a>' +
      '<span class="eko-vr"></span>' +
      '<nav class="eko-svc" aria-label="Xizmatlar">' + qator(cur) + '</nav>' +
      '<span class="eko-sp"></span>' + ex +
      '<div class="eko-lang" id="kpsLang" data-noi18n><button type="button" class="eko-lb" aria-haspopup="menu" aria-expanded="false" aria-label="Til / Language / Язык">' + L.toUpperCase() + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="eko-lm" role="menu" hidden>' + LANGS.map(function (k) {
        return '<button type="button" role="menuitemradio" lang="' + k + '" data-lang="' + k + '" aria-checked="' + (k === L) + '" aria-pressed="' + (k === L) + '">' + NAT[k] + '<span>' + k + '</span></button>';
      }).join('') + '</div></div>' +
      '<button type="button" class="eko-ib" id="themeBtn" title="' + (d ? 'Yorugʻ rejim' : 'Tungi rejim') + '" aria-label="' + (d ? 'Yorugʻ rejim' : 'Tungi rejim') + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + (d ? IC.sun : IC.moon) + '</svg></button>';
    var lb = h.querySelector('.eko-lb'), lm = h.querySelector('.eko-lm');
    lb.onclick = function (e) { e.stopPropagation(); lm.hidden = !lm.hidden; lb.setAttribute('aria-expanded', String(!lm.hidden)); };
    document.addEventListener('click', function () { lm.hidden = true; lb.setAttribute('aria-expanded', 'false'); });
    lm.querySelectorAll('[data-lang]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); var k = b.getAttribute('data-lang'); if (k === lang()) { lm.hidden = true; return; } ls.set('kps_lang', k); ls.set('mr-lang', k); location.reload(); };
    });
    h.querySelector('#themeBtn').onclick = function () { ls.set('mr-theme', dark() ? 'light' : 'dark'); applyTheme(); render(h); };
  }
  function init() { var h = document.querySelector('header.eko'); if (h) render(h); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (!ls.get('mr-theme') || ls.get('mr-theme') === 'auto') { applyTheme(); init(); } });
})();
