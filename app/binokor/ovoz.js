/* Gapirib buyruq berish: pastdagi satrning mikrofoni.
   Bosilsa tinglaydi, aytilgani satrga jonli yoziladi. Yana bosilsa yoki gap oxirida «yubor» deyilsa, satrdagi gap joʻnaydi; Esc bekor qiladi.
   Oddiy buyruq (buyruq.js) aytilishi bilan bajariladi va tinglash davom etadi: sichqoncha joyni koʻrsatadi, ovoz nima qilishni aytadi.
   Nutqni brauzerning oʻzi taniydi (Chrome va Edge oʻzbekchani biladi, Safari bilmaydi, u yerda oʻzbekcha sahifada tugma chiqmaydi). Til interfeysniki. */
'use strict';
window.OVZ = (() => {
  const XK = 'binokor-ovoz', YK = 'binokor-ovoz-yangi', HAFTA = 6048e5, KUTISH = 4000, UA = navigator.userAgent, NUTQ = window.SpeechRecognition || window.webkitSpeechRecognition;
  const NT = { uz: 'uz-UZ', ru: 'ru-RU' }[document.documentElement.lang] || 'en-US', SAFARI = /AppleWebKit/.test(UA) && !/Chrome|Chromium|Edg|Android/.test(UA), ANDROID = /Android/.test(UA);
  let A = null, L = [], i = 0; // A — satr: { soz, yoz(matn), tugma, maslahat, buyruq(gap) → bajarildimi, yubor(), xabar(gap), holat(tinglayaptimi) }, L — usullar, i — navbatdagisi
  let hol = 'jim', N = null, asos0 = '', asos = '', aniq = '', taxmin = '', ish = 0, nav = 0, soz0 = ''; // hol: jim | yoqilyapti | tinglayapti | tugayapti; ish — shu safar bajarilgan oddiy buyruqlar, nav — nechanchi bosish
  const xot = { ol(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, yoz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* xotira yopiq: usul har safar boshidan sinaladi */ } } };
  const qosh = (a, b) => !a ? b.replace(/^\s+/, '') : !b ? a : /\s$/.test(a) || /^[\s,.;:!?]/.test(b) ? a + b : a + ' ' + b, xato = code => Object.assign(new Error(code), { code });

  /* ---------- nutq manbasi: boshla() → vaʼda (bosishning oʻzida chaqiriladi), toxta() → oxirgi soʻzlar kelgach tugaydi ---------- */
  const KOD = { 'not-allowed': 'not_granted', 'audio-capture': 'mikrofon', network: 'aloqa', 'no-speech': 'jimlik', 'service-not-allowed': 'unavailable', 'language-not-supported': 'unavailable' };
  function brauzerda(til) { // birinchi marta ruxsat soʻralib, sahifa qayta ochilishi mumkin: YK shuni eslab qoladi
    let r = null, tamom = null; return { id: 'b-' + til, til, boshla: () => new Promise((ok, yoq) => { let bor = false, uzildi = ''; try { r = new NUTQ(); } catch (e) { yoq(xato('unavailable')); return; } r.lang = til; r.continuous = true; r.interimResults = true; xot.yoz(YK, Date.now());
      const tugat = (f, x) => { if (!bor) { bor = true; xot.yoz(YK, 0); f(x); } }; r.onstart = () => tugat(ok);
      r.onresult = e => { tugat(ok); let t = ''; for (let k = e.resultIndex; k < e.results.length; k++) { const x = e.results[k]; if (x.isFinal && !(ANDROID && x[0].confidence === 0)) { t = ''; oxir(x[0].transcript); } else t = qosh(t, x[0].transcript); } jonli(t); }; // Android oraliq natijani ham «aniq» deb, ishonchini 0 qilib yuboradi
      r.onerror = e => { const k = KOD[e.error] || 'boshqa'; if (bor) uzildi = k; else tugat(yoq, xato(k)); }; r.onend = () => { if (!bor) tugat(yoq, xato('unavailable')); else if (tamom) tamom(); else tugadi(uzildi); };
      try { r.start(); } catch (e) { tugat(yoq, xato('unavailable')); } }), toxta: () => new Promise(ok => { tamom = ok; r.stop(); }) }; }

  /* ---------- satrdagi matn ---------- */
  const chiz = () => { A.yoz(qosh(asos, qosh(aniq, taxmin)).slice(0, A.soz.maxLength)); A.soz.scrollTop = A.soz.scrollHeight; if (A.soz.value) A.maslahat.hidden = true; }, eshitadi = () => hol === 'tinglayapti' || hol === 'tugayapti';
  function jonli(t) { if (!eshitadi()) return; taxmin = t; chiz(); }
  function oxir(t) { // gapning aniq boʻlagi: butun gap oddiy buyruq boʻlsa, shu zahoti bajariladi
    if (!eshitadi()) return; taxmin = ''; aniq = qosh(aniq, t); const g = qosh(asos, aniq), y = BYR.yubor(g); if (y !== null) { asos = y; aniq = ''; chiz(); tugat(); return; }
    if (hol === 'tinglayapti' && A.buyruq(g)) { ish++; asos0 = asos = aniq = ''; } chiz(); }
  function holatga(h) { hol = h; const on = h === 'yoqilyapti' || h === 'tinglayapti', nom = on ? 'Tugatib yuborish' : 'Gapirib aytish'; A.tugma.setAttribute('aria-pressed', on); A.tugma.setAttribute('aria-label', nom); A.tugma.title = nom; A.soz.readOnly = h !== 'jim'; A.soz.placeholder = h === 'jim' ? soz0 : h === 'yoqilyapti' ? 'Mikrofon yoqilyapti…' : 'Tinglayapman…'; if (h !== 'tinglayapti') A.maslahat.hidden = true; A.holat(h !== 'jim'); }

  /* ---------- boshlash, tugatish, bekor qilish ---------- */
  const SABAB = { not_granted: 'Mikrofonga ruxsat berilmadi, buyruqni yozib yuboring', mikrofon: 'Mikrofon topilmadi, buyruqni yozib yuboring', aloqa: 'Ovoz xizmatiga ulanib boʻlmadi, buyruqni yozib yuboring', jimlik: 'Ovoz eshitilmadi, yana bir marta bosib gapiring' };
  async function boshla() { // birinchi urinish bosishning oʻzida boshlanishi shart: ruxsat faqat shunda soʻraladi
    if (hol !== 'jim' || !L.length) return; soz0 = A.soz.placeholder; asos0 = asos = A.soz.value.trim(); aniq = taxmin = ''; ish = 0; const men = ++nav; A.soz.blur(); holatga('yoqilyapti');
    while (i < L.length) { const m = L[i]; try { await m.boshla(); if (men !== nav) { m.toxta(); return; } N = m; break; } catch (e) { if (men !== nav) return; if (e.code === 'unavailable') { i++; continue; } holatga('jim'); A.xabar(SABAB[e.code] || 'Ovoz tanilmadi, yana bir marta bosib koʻring'); return; } }
    if (i >= L.length) { L = []; xot.yoz(XK, { id: '', vaqt: Date.now() }); holatga('jim'); A.tugma.hidden = true; A.xabar('Bu brauzerda ovoz ishlamaydi, buyruqni yozib yuboring'); return; }
    xot.yoz(XK, { id: N.id, vaqt: Date.now() }); holatga('tinglayapti'); chiz(); A.maslahat.hidden = !!A.soz.value; }
  const kut = v => Promise.race([Promise.resolve(v).catch(() => null), new Promise(ok => setTimeout(ok, KUTISH))]), jamla = () => { aniq = qosh(aniq, taxmin); taxmin = ''; chiz(); }; // oxirgi soʻzlar aniq deb belgilanmagan boʻlsa ham qoladi
  async function tugat() { if (hol === 'yoqilyapti') { bekor(); return; } if (hol !== 'tinglayapti') return; holatga('tugayapti'); await kut(N.toxta()); if (hol !== 'tugayapti') return; jamla(); const bor = A.soz.value.trim(); holatga('jim'); if (bor) A.yubor(); else if (!ish) A.xabar(SABAB.jimlik); }
  function bekor() { if (hol === 'jim') return; const m = hol === 'yoqilyapti' ? null : N; nav++; holatga('jim'); A.yoz(asos0); if (m) kut(m.toxta()); } // hali yoqilmagan boʻlsa, yoqilishi bilan oʻchiriladi
  function tugadi(sabab) { if (hol !== 'tinglayapti') return; jamla(); holatga('jim'); const t = sabab === 'aloqa' && A.soz.value ? 'Ovoz uzildi, aytilgani satrda qoldi' : sabab === 'jimlik' && (ish || A.soz.value) ? '' : SABAB[sabab]; if (t) A.xabar(t); } // oʻzi toʻxtadi: matn qoladi, yuborish foydalanuvchida

  function ula(a) { A = a; const y = xot.ol(YK), X = xot.ol(XK), esda = X && Date.now() - X.vaqt < HAFTA ? X.id : null, T = NUTQ && !(SAFARI && NT === 'uz-UZ') ? [brauzerda(NT)] : []; L = esda === '' ? [] : T; A.tugma.hidden = !L.length; // esda '' — bu brauzer nutqni bermagani shu hafta aniqlangan
    A.tugma.addEventListener('click', () => { if (hol === 'jim') boshla(); else tugat(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape' && hol !== 'jim') { e.preventDefault(); e.stopPropagation(); bekor(); } }, true);
    if (y && Date.now() - y < 6e4) { xot.yoz(YK, 0); setTimeout(() => A.xabar('Mikrofonga ruxsat berildi, tugmasini yana bir marta bosing'), 900); } }
  return { ula, tugat, bekor, band: () => hol !== 'jim' };
})();
