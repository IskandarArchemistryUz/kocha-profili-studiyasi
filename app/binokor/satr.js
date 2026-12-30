/* Pastdagi buyruq qatori: yozilgan yoki aytilgan gap (ovoz.js).
   Tayyor buyruq (buyruq.js), butun binoning uslubi (uslubgap.js) va oddiy gap (gap.js) shu zahoti bajariladi. Buyruq boʻlmasa, soʻz katalogdan qidiriladi va topilgan narsaning sozlamasi ochiladi.
   U ham boʻlmasa, gap qatorda qoladi va nima deyish mumkinligi roʻyxat boʻlib chiqadi. Gapning yarmi tushunilsa, oʻsha narsa haqida bajarib boʻladigan gaplar taklif qilinadi; bajarib boʻlmasa, sababi aytiladi. */
'use strict';
(() => {
  const $ = id => document.getElementById(id), f = $('satr'), i = $('soz'), mis = $('misollar'), xabar = t => window.BINOKOR.xabar(t);
  const boyi = () => { i.style.height = ''; if (i.scrollHeight > i.clientHeight + 1) i.style.height = i.scrollHeight + 'px'; }, yoz = t => { i.value = t; boyi(); }; // qatorning boʻyi matnga qarab oʻsadi

  const tushun = t => { const B = window.BINOKOR; return GB.top(t, Object.assign({ S: B.holat() }, B.ekran())); };
  function darhol(t) { const b = tushun(t); if (!b || b.sabab) return false; window.BINOKOR.buyruq(b); return true; }
  const nomi = t => { const r = KTB.qidir(t, 1)[0]; return !!r && [r.nom, TIL.t(r.nom)].some(n => KTB.sodda(n) === KTB.sodda(t)); }; // katalogdagi nomning oʻzi yozilgan: «Avtomatik surma eshik»
  function qidir(t) { const r = KTB.qidir(t, 1)[0]; if (!r) return false; if (r.m && !r.j) xabar(KTB.yoq(r.m)); else window.BINOKOR.joyga(r.j || r); return true; }

  // boʻsh qator bosilsa, misollar chiqadi: har biri haqiqatan ishlaydi (sinovi binokor_yangi.test.ts da)
  const qatorlar = (L, bosh) => { mis.innerHTML = (bosh ? `<small>${bosh}</small>` : '') + L.map(t => `<button type="button" data-amal="misol">${t}</button>`).join(''); };
  const misollar = (on, L, bosh) => { const B = window.BINOKOR; if (on) qatorlar(L || GB.misol(Object.assign({ S: B.holat() }, B.ekran())), bosh); mis.hidden = !on || OVZ.band(); document.documentElement.style.setProperty('--mis', mis.hidden ? '0px' : mis.offsetHeight + 8 + 'px'); }; // xabar roʻyxatning ustida turadi
  mis.addEventListener('pointerdown', e => e.preventDefault()); // qator fokusi yoʻqolmaydi, aks holda roʻyxat bosishdan oldin yopiladi
  mis.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; yoz(b.textContent); f.requestSubmit(); });

  f.addEventListener('submit', e => { e.preventDefault(); if (OVZ.band()) { OVZ.tugat(); return; } const t = i.value.replace(/\s+/g, ' ').trim(); if (!t) { i.focus(); misollar(true); return; }
    misollar(false); const c = tushun(t); if (c && c.sabab && !nomi(t)) { i.focus(); i.select(); if (c.id === 'yoq') xabar(c.matn); else { $('xabar').classList.remove('bor'); misollar(true, c.L, 'Gapning hammasini tushunmadim. Shuni qila olaman:'); } return; } // taxmin bilan bajarilmaydi
    if (!darhol(t) && !qidir(t)) { xabar(`«${TIL.tayyor(t.length > 40 ? t.slice(0, 40) + '…' : t)}» topilmadi. Masalan: ${BYR.MISOL[1]}`); i.focus(); i.select(); misollar(true); return; } i.blur(); yoz(''); });
  i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } });
  i.addEventListener('focus', () => misollar(!i.value)); i.addEventListener('input', () => { boyi(); misollar(!i.value); });
  f.addEventListener('focusout', e => { if (!f.contains(e.relatedTarget)) misollar(false); });
  f.addEventListener('keydown', e => { if (e.key === 'Escape') { misollar(false); i.blur(); } });
  let en = 0; new ResizeObserver(() => { if (i.clientWidth !== en) { en = i.clientWidth; boyi(); } }).observe(i); // oyna yoki panel eni oʻzgarsa, matn boshqacha boʻlinadi

  OVZ.ula({ soz: i, yoz, tugma: f.querySelector('.mik'), maslahat: $('aytma'), buyruq: darhol, yubor: () => f.requestSubmit(), xabar, holat: on => { f.classList.toggle('ovozda', on); if (on) misollar(false); } });
})();
