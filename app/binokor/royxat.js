/* Loyihalar sahifasi: loyiha tanlanmagan boʻlsa shu ochiladi (LY.id yoʻq). Tuzilishi va sinflari (.bkp…) boshqa xizmatlarniki bilan bir xil koʻrinadi: sodda.css.
   Yozuvlar loyiha.js dan. Toʻliq muharrirning loyihalari faqat egasida koʻrinadi va oʻsha yerda ochiladi. */
'use strict';
(() => {
  if (LY.id) return; if (LY.boshqada) { location.replace(LY.boshqada); return; }
  const D = document, $ = id => D.getElementById(id), { esc } = CH, bosh = $('bosh'), belgi = bosh.querySelector('.logo path').getAttribute('d');
  const QALAM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16.500 4.500a1.800 1.800 0 0 1 2.600 0l.4.4a1.800 1.800 0 0 1 0 2.600L8 19zM14.500 6.500l3 3"/></svg>', SAVAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500M10 10.500v5.500M14 10.500v5.500"/></svg>';
  const vaqt = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString({ uz: 'ru-RU', ru: 'ru-RU' }[TIL.til] || 'en-GB', { dateStyle: 'short', timeStyle: 'short' }); }, rasmi = id => { let u = ''; try { u = localStorage.getItem('svcthumb@' + id) || ''; } catch (e) { /* xotira yopiq */ } return /^data:image\/(png|jpeg|webp|svg\+xml)[;,]/.test(u) ? `<img alt="" src="${esc(u)}">` : ''; };
  const karta = p => `<a class="bkp-card" data-bk="${esc(p.id)}" href="${esc(LY.manzil(p))}"><span class="bkp-th">${rasmi(p.id)}${p.toliq ? '<em>Toʻliq muharrir</em>' : ''}</span><b data-notr>${esc(p.name)}</b><span class="bkp-t">oʻzgargan: ${vaqt(p.updated || p.created)}</span><span class="bkp-act"><button type="button" data-ren="${esc(p.id)}" aria-label="Nomini oʻzgartirish" title="Nomini oʻzgartirish">${QALAM}</button><button type="button" data-del="${esc(p.id)}" aria-label="Oʻchirish" title="Oʻchirish">${SAVAT}</button></span></a>`;

  bosh.hidden = $('ish').hidden = true; const e = D.createElement('main'); e.className = 'bkp';
  e.innerHTML = `<div class="bkp-in"><header class="bkp-bar"><a class="btn" id="bkpHome" href="../index.html"><svg class="kb-logo" viewBox="0 0 103.45 100" width="20.69" height="20" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${belgi}"/></svg>Archemistry Lab</a></header>
    <h1>Binokor<span> · loyihalar</span></h1><p class="bkp-lead">Fasad, reja, kesim va varaqlar bitta binodan chiqadi</p><div class="bkp-bosh"><button type="button" class="btn p" id="bkpNew">+ Yangi loyiha</button><button type="button" class="btn" id="bkpNamuna">Namuna binodan boshlash</button></div><div class="bkp-grid" id="bkpList"></div></div>`;
  D.body.prepend(e); D.title = `${TIL.t('Binokor')} · Archemistry Lab`;
  const chiz = () => { $('bkpList').innerHTML = LY.royxat().map(karta).join(''); }, top = id => LY.royxat().find(p => p.id === id); chiz();

  $('bkpNew').addEventListener('click', () => { location.href = LY.manzil(LY.yarat()); }); $('bkpNamuna').addEventListener('click', () => { location.href = LY.manzil(LY.yarat()) + '&bosh=namuna'; }); // yangi loyiha oʻqlardan, namuna tayyor binodan boshlanadi
  e.addEventListener('click', x => { const r = x.target.closest('[data-ren]'), d = x.target.closest('[data-del]'); if (x.target.closest('.bkp-inp')) { x.preventDefault(); return; } if (!r && !d) return; x.preventDefault(); const p = top((r || d).dataset[r ? 'ren' : 'del']); if (p) (r ? nomla : sora)(p, r || d); });
  function nomla(p, b) { const n = b.closest('.bkp-card').querySelector('b'), i = D.createElement('input'); i.className = 'bkp-inp'; i.value = p.name; i.maxLength = 60; i.setAttribute('aria-label', 'Loyiha nomi'); n.replaceWith(i); i.focus(); i.select();
    let tamom = false; const tugat = ha => { if (tamom) return; tamom = true; if (ha) LY.nomla(p.id, i.value); chiz(); const y = e.querySelector(`[data-ren="${p.id}"]`); if (y) y.focus({ preventScroll: true }); };
    i.addEventListener('keydown', x => { if (x.key === 'Enter' || x.key === 'Escape') { x.preventDefault(); tugat(x.key === 'Enter'); } }); i.addEventListener('blur', () => tugat(true)); }
  function sora(p, b) { const s = D.createElement('div'); s.className = 'bkp-sor'; s.innerHTML = `<div role="alertdialog" aria-modal="true" aria-labelledby="bkpS" aria-describedby="bkpM"><h2 id="bkpS">Loyiha oʻchirilsinmi?</h2><p id="bkpM"><b data-notr>${esc(p.name)}</b> <span>Bino va varaqlar shu brauzerdan oʻchadi. Buni qaytarib boʻlmaydi.</span></p><footer><button type="button" class="asosiy">Oʻchirish</button><button type="button">Bekor qilish</button></footer></div>`;
    const [ha, yoq] = s.querySelectorAll('button'), yop = () => { s.remove(); e.inert = false; const y = b.isConnected ? b : $('bkpNew'); y.focus({ preventScroll: true }); }; D.body.append(s); e.inert = true; yoq.focus();
    ha.addEventListener('click', () => { LY.ochir(p.id); chiz(); yop(); }); yoq.addEventListener('click', yop); s.addEventListener('click', x => { if (x.target === s) yop(); }); s.addEventListener('keydown', x => { if (x.key === 'Escape') { x.preventDefault(); yop(); } }); }
})();
