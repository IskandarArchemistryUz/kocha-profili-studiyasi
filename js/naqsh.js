/**
 * 4-bosqich (14.11.2026): sayt sahifalarida xizmatning jonli fon naqshi (ilovadagi ui/backdrop.ts ning sodda nusxasi).
 * - <body data-naqsh="dk"> — css/naqsh/<id>.svg fon ustida, panellar ostida; 3 s dan keyin toʻxtaydi.
 * Boʻlimga oʻtish pardasi — app/kolba.js.
 */
(function () {
  var A = { dk: ['20,154,166', .35, .4] };
  function css() { if (document.getElementById('naqshCss')) return; var l = document.createElement('link'); l.id = 'naqshCss'; l.rel = 'stylesheet'; l.href = 'css/naqsh.css?v=3'; document.head.appendChild(l); }
  function go() {
    var id = document.body.getAttribute('data-naqsh'); var n = A[id]; if (!n) return;
    css();
    document.documentElement.style.setProperty('--acc', n[0]);
    var el = document.createElement('div'); el.className = 'nq'; el.setAttribute('aria-hidden', 'true'); el.setAttribute('data-naqsh', id);
    el.style.setProperty('--nq-op', n[1]); el.style.setProperty('--nq-op-d', n[2]);
    document.body.insertBefore(el, document.body.firstChild);
    setTimeout(function () { el.classList.add('still'); }, 3200);   // faqat kirganda harakatlanadi
    fetch('css/naqsh/' + id + '.svg?v=1').then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { el.innerHTML = t; }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
