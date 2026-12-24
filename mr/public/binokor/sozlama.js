/* Yuqoridagi sozlama tugmasi: til, mavzu va egasida toʻliq muharrir havolasi.
   Kalitlari hamma xizmatda bitta (mr-lang, kps_lang, mr-theme), sinflari ham (.um-btn, .um-pop): umumiy sinovlar shularga tayanadi. */
'use strict';
(() => {
  const D = document, R = D.documentElement, tugma = D.querySelector('.um-btn'), tungi = matchMedia('(prefers-color-scheme: dark)');
  const ol = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, yoz = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* xotira yopiq: tanlov shu ochilishda ishlaydi */ } };
  const TIL3 = [['uz', 'Oʻzbekcha'], ['en', 'English'], ['ru', 'Русский']], MAVZU = [['auto', 'Tizim'], ['light', 'Kunduzgi'], ['dark', 'Tungi']];
  let P = null, mavzu = /^(light|dark)$/.test(ol('mr-theme')) ? ol('mr-theme') : 'auto';
  const qoy = () => { R.dataset.theme = mavzu === 'auto' ? tungi.matches ? 'dark' : 'light' : mavzu; }; tungi.addEventListener('change', qoy); qoy();

  const qator = (nom, at, L, v, notr) => `<h2>${nom}</h2><div class="sozlar" role="group" aria-label="${nom}"${notr ? ' data-notr' : ''}>${L.map(([k, t]) => `<button type="button" ${at}="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
  function och() { P = D.createElement('div'); P.className = 'um-pop'; P.setAttribute('role', 'dialog'); P.setAttribute('aria-label', 'Sozlamalar'); P.tabIndex = -1;
    P.innerHTML = qator('Til', 'data-lang', TIL3, TIL.til, 1) + qator('Mavzu', 'data-theme-k', MAVZU, mavzu) + (ol('lab-qurilma') === 'toliq' ? '<button type="button" class="um-tel">Telefon va planshet koʻrinishi</button>' : '') + (LY.egasi() ? `<a href="${LY.TOLIQ}">Toʻliq muharrir<small>Faqat sizning hisobingizda ochiladi</small></a>` : '');
    D.body.append(P); joyla(); tugma.setAttribute('aria-expanded', 'true'); P.focus({ preventScroll: true }); }
  function joyla() { if (!P) return; const r = tugma.getBoundingClientRect(), w = P.offsetWidth; P.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; P.style.top = Math.max(8, Math.min(innerHeight - P.offsetHeight - 8, r.bottom + 8)) + 'px'; }
  function yop(fokus) { if (!P) return; P.remove(); P = null; tugma.setAttribute('aria-expanded', 'false'); if (fokus) tugma.focus({ preventScroll: true }); }

  tugma.setAttribute('aria-haspopup', 'dialog'); tugma.setAttribute('aria-expanded', 'false'); tugma.addEventListener('click', () => { if (P) yop(true); else och(); });
  D.addEventListener('pointerdown', e => { if (P && !P.contains(e.target) && !tugma.contains(e.target)) yop(); }, true); addEventListener('resize', joyla);
  D.addEventListener('keydown', e => { if (P && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); yop(true); } }, true);
  D.addEventListener('click', e => { if (!P) return; const t = e.target.closest('.um-pop [data-lang]'), m = e.target.closest('.um-pop [data-theme-k]');
    if (e.target.closest('.um-tel')) { try { localStorage.removeItem('lab-qurilma'); } catch (x) { /* xotira yopiq */ } location.reload(); }
    if (t) { yoz('mr-lang', t.dataset.lang); yoz('kps_lang', t.dataset.lang); location.reload(); }
    if (m) { mavzu = m.dataset.themeK; yoz('mr-theme', mavzu); qoy(); P.querySelectorAll('[data-theme-k]').forEach(b => b.setAttribute('aria-pressed', b === m)); } });
})();
