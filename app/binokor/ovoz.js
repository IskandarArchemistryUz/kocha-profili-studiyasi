/* Gapirib buyruq berish: pastdagi satrning mikrofoni.
   Bosilsa tinglaydi, aytilgani satrga jonli yoziladi. Yana bosilsa yoki gap oxirida «yubor» deyilsa, satrdagi gap joʻnaydi; Esc bekor qiladi.
   Oddiy buyruq (buyruq.js) gap tugashi bilan bajariladi va tinglash davom etadi: sichqoncha joyni koʻrsatadi, ovoz nima qilishni aytadi. Oʻzbekchada xato eshitilgan gap eng yaqin buyruqqa keltiriladi (yaqin.js), qaysi buyruq bajarilgani satrda bir oz koʻrinib turadi.
   Nutqni kim tanishini ovoz-manba.js hal qiladi: brauzerning oʻzi yoki sahifa ichidagi oʻzbekcha model (iPhone, desktop ilova, Firefox). Til interfeysniki. */
'use strict';
window.OVZ = (() => {
  const KUTISH = 4000, YUKLASH_KUT = 30000, BELGI = 2500, TILI = document.documentElement.lang; // ms: oxirgi soʻzlar shuncha kutiladi; model yuklanayotganda shuncha; «✓ buyruq» yozuvi shuncha turadi
  let A = null, L = []; // A — satr: { soz, yoz(matn), tugma, maslahat, buyruq(gap) → bajarildimi, yubor(), xabar(gap), holat(tinglayaptimi) }, L — nutq manbalari, eng maʼquli birinchi
  let hol = 'jim', N = null, asos0 = '', asos = '', aniq = '', taxmin = '', ish = 0, nav = 0, soz0 = ''; // hol: jim | yoqilyapti | tinglayapti | tugayapti; N — hozirgi manba; ish — shu safar bajarilgan oddiy buyruqlar, nav — nechanchi bosish
  let yuk = null, belgi = '', soat = 0, nafas = 0; // yuk — modelning yuklanishi [oldi, jami], belgi — hozirgina bajarilgan buyruq, nafas — manbadan oxirgi xabar kelgan vaqt
  const manbalar = () => { L = OVM.usullar(TILI, { jonli: true }); A.tugma.hidden = !L.length; }, qosh = OVM.qosh, uslub = t => typeof UG === 'undefined' ? null : UG.oqi(t);
  const bor = t => { if (!t) return null; const b = BYR.oqi(t, { nQ: BP.nQ(BINOKOR.holat()) }), u = b ? null : uslub(t); return b || (u && u.id === 'uslub' && !u.kor ? u : null); }; // buyruq soʻzi aytilmagan uslub gapning davomini kutadi: «binoni zamonaviy uslubda … yasa»

  /* ---------- satrdagi matn ---------- */
  const chiz = () => { A.yoz(qosh(asos, qosh(aniq, taxmin)).slice(0, A.soz.maxLength)); A.soz.scrollTop = A.soz.scrollHeight; if (A.soz.value) A.maslahat.hidden = true; }, eshitadi = () => hol === 'tinglayapti' || hol === 'tugayapti';
  function izohla() { const mb = yuk && yuk[0] < yuk[1] && yuk.map(x => Math.round(x / 1e6)).join(' / ') + ' MB'; A.soz.placeholder = hol === 'jim' ? soz0 : hol === 'yoqilyapti' ? 'Mikrofon yoqilyapti…' : mb ? hol === 'tugayapti' ? `Yozib olindi, ${mb}` : `Gapiring, ${mb} yuklandi` : belgi ? '✓ ' + belgi : 'Tinglayapman…'; }
  function jonli(t) { if (!eshitadi()) return; taxmin = t; chiz(); }
  const chiroyli = t => (t.charAt(0).toUpperCase() + t.slice(1)).replace(/([OoGg])['’‘ʼ`]/g, '$1ʻ').replace(/['’‘`]/g, 'ʼ'); // model oddiy tutuq belgisi bilan yozadi
  function bajar(t) { const b = bor(t); if (!b) return false; A.buyruq(t); ish++; A.maslahat.hidden = true; if (b.id !== 'yoq') { belgi = chiroyli(t); clearTimeout(soat); soat = setTimeout(() => { belgi = ''; izohla(); }, BELGI); izohla(); } return true; }
  const yaqin = t => TILI === 'uz' ? YQN.top(t, { nQ: BP.nQ(BINOKOR.holat()) }) : null;
  function oxir(t) { // tugagan gap yoki uning aniq boʻlagi. Avval satrdagi hammasi, keyin shu gapning oʻzi buyruqmi deb qaraladi: oldingi tushunilmagan gap keyingi buyruqqa xalaqit bermaydi
    if (!eshitadi()) return; taxmin = ''; aniq = qosh(aniq, t); const g = qosh(asos, aniq), y = BYR.yubor(g); if (y !== null) { asos = y; aniq = ''; chiz(); tugat(); return; }
    if (bajar(g)) asos0 = asos = aniq = ''; else if (bajar(t) || bajar(yaqin(t)) || bajar(yaqin(aniq))) aniq = ''; chiz(); }
  /** Yuborishdan oldin: buyruq ham, katalogdagi nom ham boʻlmagan gap eng yaqin buyruqqa almashadi */
  const tuzat = t => { const u = uslub(t), chala = !!u && u.id === 'chala'; return bor(t) || u && !chala || !chala && KTB.qidir(t, 1).length ? t : yaqin(t) || t; };

  function holatga(h) { hol = h; const on = h === 'yoqilyapti' || h === 'tinglayapti'; if (h === 'jim') { yuk = null; belgi = ''; clearTimeout(soat); } A.tugma.setAttribute('aria-pressed', on); A.soz.readOnly = h !== 'jim'; nomla(); izohla(); if (h !== 'tinglayapti') A.maslahat.hidden = true; A.holat(h !== 'jim'); }
  function nomla() { const nom = hol === 'jim' ? 'Gapirib aytish' : hol === 'tugayapti' && yuk ? 'Bekor qilish' : hol === 'tugayapti' ? 'Gapirib aytish' : 'Tugatib yuborish'; A.tugma.setAttribute('aria-label', nom); A.tugma.title = nom; }

  /* ---------- boshlash, tugatish, bekor qilish ---------- */
  const SABAB = { not_granted: 'Mikrofonga ruxsat berilmadi, buyruqni yozib yuboring', dismissed: 'Mikrofonga ruxsat berilmadi, buyruqni yozib yuboring', ruxsat: 'Mikrofonga ruxsat berildi, tugmasini yana bir marta bosing', mikrofon: 'Mikrofon topilmadi, buyruqni yozib yuboring', band: 'Mikrofon band, uni ishlatayotgan dasturni yoping', jim: 'Ovoz eshitilmadi, yana bir marta bosib gapiring' }, TANILMADI = 'Ovoz tanilmadi, yana bir marta bosib koʻring';
  async function boshla() { // birinchi manba bosishning oʻzida boshlanishi shart: ruxsat faqat shunda soʻraladi
    if (hol !== 'jim') return; manbalar(); if (!L.length) return; soz0 = A.soz.placeholder; asos0 = asos = A.soz.value.trim(); aniq = taxmin = ''; ish = 0; const men = ++nav, meniki = f => (...a) => { if (men !== nav) return; nafas = Date.now(); f(...a); }; A.soz.blur(); holatga('yoqilyapti');
    const T = { jonli: meniki(jonli), oxir: meniki(oxir), tugadi: meniki(tugadi), yuklash: meniki((...q) => { yuk = q.length ? q : null; nomla(); izohla(); }) };
    for (const m of L) { N = m; try { await m.boshla(T); } catch (e) { if (men !== nav) return; if (e.code === 'unavailable') continue; holatga('jim'); A.xabar(SABAB[e.code] || TANILMADI); return; } if (men !== nav) return; holatga('tinglayapti'); chiz(); A.maslahat.hidden = !!A.soz.value; return; }
    holatga('jim'); manbalar(); A.xabar('Bu brauzerda ovoz ishlamaydi, buyruqni yozib yuboring'); }
  /** Oxirgi soʻzlarni kutadi. Manba jim qolsa, borini oladi */
  const kut = v => new Promise(ok => { nafas = Date.now(); const s = setInterval(() => { if (Date.now() - nafas > (yuk ? YUKLASH_KUT : KUTISH)) tugadi(); }, 250), tugadi = () => { clearInterval(s); ok(); }; Promise.resolve(v).then(tugadi, tugadi); });
  const jamla = () => { aniq = qosh(aniq, taxmin); taxmin = ''; chiz(); }; // oxirgi soʻzlar aniq deb belgilanmagan boʻlsa ham qoladi
  async function tugat() { if (hol === 'yoqilyapti') { bekor(); return; } if (hol !== 'tinglayapti') return; holatga('tugayapti'); const men = nav; await kut(N.toxta()); if (hol !== 'tugayapti' || men !== nav) return; nav++; jamla(); const t = A.soz.value.trim(); holatga('jim'); if (t) { A.yoz(tuzat(t)); A.yubor(); } else if (!ish) A.xabar(SABAB.jim); }
  function bekor() { if (hol === 'jim') return; nav++; holatga('jim'); A.yoz(asos0); Promise.resolve(N.bekor()).catch(() => undefined); } // yoqilayotgan boʻlsa, yoqilishi ham bekor boʻladi
  function tugadi(sabab) { if (hol !== 'tinglayapti') return; nav++; jamla(); holatga('jim'); const t = sabab === 'jim' && (ish || A.soz.value) ? '' : sabab === 'unavailable' ? A.soz.value ? 'Ovoz uzildi, aytilgani satrda qoldi' : TANILMADI : SABAB[sabab]; if (t) A.xabar(t); } // oʻzi toʻxtadi: matn qoladi, yuborish foydalanuvchida

  function ula(a) { A = a; manbalar(); OVM.tayyor.then(() => { if (hol === 'jim') manbalar(); });
    A.tugma.addEventListener('click', () => { if (hol === 'jim') boshla(); else if (hol === 'tugayapti' && yuk) bekor(); else tugat(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape' && hol !== 'jim') { e.preventDefault(); e.stopPropagation(); bekor(); } }, true);
    if (OVM.ruxsatOlindi()) setTimeout(() => A.xabar(SABAB.ruxsat), 900); }
  return { ula, tugat, bekor, band: () => hol !== 'jim' };
})();
