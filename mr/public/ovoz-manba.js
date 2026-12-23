/* Nutq manbalari: gapni matnga kim aylantiradi. Master reja («Yordamchi», obyekt oynasi) va Binokor mikrofoni shu bittasidan foydalanadi (23.12.2026).
   Bu yerda faqat manbalar: tugma, maydon va xabarlar har sahifaning oʻzida.

   await OVM.tayyor;                                        // Claude nutqi bor-yoʻqligi aniqlandi
   for (const u of OVM.usullar('uz')) …                     // eng maʼquli birinchi; boʻsh boʻlsa, bu yerda ovoz yoʻq
   u = { id, til, jonli, boshla({ jonli, oxir, tugadi }), toxta() }
     boshla  — bosishning oʻzida chaqiriladi (ruxsat faqat shunda soʻraladi). Rad etilsa, xato.code:
               unavailable (keyingi usul sinalsin), not_granted, dismissed, mikrofon, rate_limited, no_gesture, stopped, upstream_error
     toxta   — oxirgi soʻzlar kelgach tugaydi; yoqilayotgan boʻlsa, yoqilishini bekor qiladi
     jonli   — taxminiy matn (har safar yangisi eskisining oʻrniga), oxir — aniq boʻlak (qoʻshib boriladi, OVM.qosh)
     tugadi  — oʻzi toʻxtadi: unavailable, jim (hech narsa eshitilmadi), mikrofon yoki manbaning oʻz sababi
   Usulning `jonli` belgisi false boʻlsa, matn faqat tugagach keladi. */
'use strict';
window.OVM = (() => {
  const XK = 'lab-ovoz', YK = 'lab-ovoz-ruxsat', HAFTA = 6048e5, RUXSAT = 18e4, KUT = 8000;
  const MINTAQA = { uz: 'uz-UZ', en: 'en-US', ru: 'ru-RU', es: 'es-ES', pt: 'pt-BR', fr: 'fr-FR', az: 'az-AZ', uk: 'uk-UA', tr: 'tr-TR', kk: 'kk-KZ' };
  // Safari bu tillarni bilmaydi, lekin xato ham bermaydi: boshqa tilda yozib beraveradi
  const APPLE = /Apple/.test(navigator.vendor || ''), APPLE_BILMAYDI = ['uz', 'az', 'kk'];
  const Brauzer = window.SpeechRecognition || window.webkitSpeechRecognition, claude = window.claude && window.claude.use;
  const yaroqsiz = new Set();   // shu sahifada ishlamagani maʼlum boʻlgan usullar
  let C = null, J = null;       // Claude nutqi va uning joriy tinglovchisi

  const xotira = { ol(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, yoz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* xotira yopiq: usullar har safar boshidan sinaladi */ } } };
  const xato = code => Object.assign(new Error(code), { code });
  /** Boʻlaklarni ulash: oraliq kerak joyga qoʻyiladi */
  const qosh = (a, b) => !a ? b.replace(/^\s+/, '') : !b ? a : /\s$/.test(a) || /^[\s,.;:!?]/.test(b) ? a + b : `${a} ${b}`;

  /* ---------- Claude sahifasida: nutqni Claude taniydi ---------- */
  function claudeda(til) {
    const id = `c-${til}`; let s = null;
    return { id, til, jonli: true,
      boshla(o) {
        s = J = { o, ochiq: false, yopildi: false }; const men = s;
        return C.start(til ? { language: til } : {}).then(() => { men.ochiq = true; }, e => { const k = (e && e.code) || 'upstream_error'; throw xato(k === 'invalid_argument' ? 'unavailable' : k); });
      },
      toxta() { if (s) s.yopildi = true; return C.stop(); } };
  }
  function claudeUla(d) {
    C = d;
    d.onPartial(z => { if (J && J.ochiq) J.o.jonli(z.text); });
    d.onFinal(z => { if (J && J.ochiq) J.o.oxir(z.text); });
    d.onState(z => { if (z.state !== 'idle' || !J || !J.ochiq) return; const s = J; J = null; if (!s.yopildi) s.o.tugadi(z.reason || 'stopped'); });
  }

  /* ---------- brauzerning oʻz nutq tanishi ---------- */
  const OLDIN = { 'audio-capture': 'mikrofon', aborted: 'stopped', 'not-allowed': claude ? 'unavailable' : 'not_granted' };   // Claude sahifasida bu xato «shu yoʻl yopiq» degani ham boʻladi
  const KEYIN = { 'no-speech': 'jim', 'audio-capture': 'mikrofon', aborted: 'stopped', network: 'unavailable', 'service-not-allowed': 'unavailable', 'language-not-supported': 'unavailable' };
  function brauzerda(til) {
    const id = `b-${MINTAQA[til]}`; let r = null, bor = false, tugagan = true, tamom = null;
    return { id, til, jonli: true,
      boshla: o => new Promise((ok, yoq) => {
        let sabab = ''; const belgi = v => { if (claude) xotira.yoz(YK, v); }, boshlandi = () => { if (!bor) { bor = true; belgi(0); ok(); } }, rad = k => { if (!bor && !tugagan) { belgi(0); yoq(xato(k)); } };
        bor = false; tugagan = false; tamom = null;
        try { r = new Brauzer(); } catch { tugagan = true; yoq(xato('unavailable')); return; }
        r.lang = MINTAQA[til]; r.continuous = true; r.interimResults = true; belgi(Date.now());   // ruxsat birinchi marta berilsa, Claude sahifani qayta ochadi
        r.onstart = boshlandi;
        r.onresult = e => {
          boshlandi(); let t = '';
          for (let k = e.resultIndex; k < e.results.length; k++) { const x = e.results[k], v = x[0]; if (x.isFinal && v.confidence !== 0) { t = ''; o.oxir(v.transcript); } else t = t && !x.isFinal ? qosh(t, v.transcript) : v.transcript; }   // Android Chrome taxminni ham «aniq» deb beradi, ishonchi 0
          o.jonli(t);
        };
        r.onerror = e => { sabab = e.error; rad(OLDIN[e.error] || 'unavailable'); };
        r.onend = () => { rad(OLDIN[sabab] || 'unavailable'); tugagan = true; if (tamom) tamom(); else if (bor) o.tugadi(KEYIN[sabab] || 'stopped'); };
        try { r.start(); } catch { rad('unavailable'); tugagan = true; }
      }),
      toxta: () => new Promise(ok => { if (tugagan) { ok(); return; } tamom = ok; if (bor) r.stop(); else r.abort(); }) };
  }

  /** Ishlamagan usul shu sahifada qayta taklif qilinmaydi, ishlagani bir hafta birinchi turadi */
  function kuzat(til, u) {
    const boshla = u.boshla, yomon = k => { if (k !== 'unavailable') return; yaroqsiz.add(u.id); const x = xotira.ol(XK) || {}; if (x[til] && x[til].id === u.id) { delete x[til]; xotira.yoz(XK, x); } };
    u.boshla = o => boshla({ jonli: o.jonli, oxir: o.oxir, tugadi: k => { yomon(k); o.tugadi(k); } }).then(() => { xotira.yoz(XK, { ...xotira.ol(XK), [til]: { id: u.id, vaqt: Date.now() } }); }, e => { yomon(e.code); throw e; });
    return u;
  }
  function usullar(til) {
    const T = [C && claudeda(til), Brauzer && MINTAQA[til] && !(APPLE && APPLE_BILMAYDI.includes(til)) && brauzerda(til), C && til === 'uz' && claudeda('ru'), C && claudeda('')].filter(u => u && !yaroqsiz.has(u.id));
    const x = (xotira.ol(XK) || {})[til], k = x && Date.now() - x.vaqt < HAFTA ? T.findIndex(u => u.id === x.id) : -1;
    return (k > 0 ? [T[k], ...T.filter((_, i) => i !== k)] : T).map(u => kuzat(til, u));
  }
  /** Mikrofonga ruxsat berilgani uchun sahifa qayta ochildimi (bir marta aytiladi): odam tugmani yana bosishi kerak */
  function ruxsatOlindi() { const v = xotira.ol(YK); if (!v) return false; xotira.yoz(YK, 0); return Date.now() - v < RUXSAT; }

  // Claude javob bermay qolsa ham sahifa kutib qolmaydi; kech kelgan nutq keyingi bosishda ishlatiladi
  const tayyor = claude ? Promise.race([Promise.resolve(window.claude.use('dictation')).then(d => { if (d && d.start) claudeUla(d); }, () => undefined), new Promise(ok => setTimeout(ok, KUT))]) : Promise.resolve();
  return { tayyor, usullar, qosh, ruxsatOlindi };
})();
