/* Nutq manbalari: gapni matnga kim aylantiradi. Master reja («Yordamchi», obyekt oynasi) va Binokor mikrofoni shu bittasidan foydalanadi (23.12.2026).
   Bu yerda faqat manbalar: tugma, maydon va xabarlar har sahifaning oʻzida.

   await OVM.tayyor;                                        // Claude nutqi va server yoʻli bor-yoʻqligi aniqlandi
   for (const u of OVM.usullar('uz')) …                     // eng maʼquli birinchi; boʻsh boʻlsa, bu yerda ovoz yoʻq
   OVM.usullar('uz', { jonli: true })                       // faqat soʻzlari gapirilayotganda chiqadiganlari, sahifa ichidagi oʻzbekcha model ham (Binokor: buyruq aytilishi bilan bajariladi)
   u = { id, til, jonli, boshla({ jonli, oxir, tugadi, tugayapti?, yuklash? }), toxta(), bekor() }
     boshla  — bosishning oʻzida chaqiriladi (ruxsat faqat shunda soʻraladi). Rad etilsa, xato.code:
               unavailable (keyingi usul sinalsin), not_granted, dismissed, mikrofon, rate_limited, no_gesture, stopped, upstream_error,
               login (avval hisobga kirilsin, keyin OVM.yangila()), limit (bugungi vaqt tugagan), band (mikrofonni boshqa dastur ishlatyapti), ruxsat (hozirgina berildi, Claude sahifani qayta ochadi)
     toxta   — oxirgi soʻzlar kelgach tugaydi (shu kodlar yoki `aloqa` — internet uzildi — bilan rad etilishi mumkin)
     bekor   — aytilgani tashlanadi; yoqilayotgan boʻlsa, yoqilishini ham bekor qiladi
     jonli   — taxminiy matn (har safar yangisi eskisining oʻrniga), oxir — aniq boʻlak (qoʻshib boriladi, OVM.qosh)
     tugadi  — oʻzi toʻxtadi: unavailable, jim (hech narsa eshitilmadi), mikrofon yoki manbaning oʻz sababi
     tugayapti — oʻzi toʻxtadi, matni hali kelyapti (faqat server usulida: vaqt chegarasi)
     yuklash — (oldi, jami) bayt: model hali yuklanyapti, aytilgani yoʻqolmaydi. Ochilganda argumentsiz chaqiriladi (faqat sahifa ichidagi modelda)
   Usulning `jonli` belgisi false boʻlsa, matn faqat tugagach keladi: «Yozuvga aylantirilyapti…» deb turish kerak.
   Toʻrt manba bor: Claude nutqi (faqat Claude sahifasida), brauzerning oʻzi, Lab serveri (server/src/speech.js), sahifa ichidagi oʻzbekcha model (nutq/nutq.js, shu fayldan oldin ulanadi).
   Server kerak boʻlmagan sahifa skriptni data-server="yoq" bilan ulaydi: unda serverga murojaat qilinmaydi. */
'use strict';
window.OVM = (() => {
  const XK = 'lab-ovoz', YK = 'lab-ovoz-ruxsat', HAFTA = 6048e5, RUXSAT = 18e4, KUT = 8000, SUST = 3000;
  const MINTAQA = { uz: 'uz-UZ', en: 'en-US', ru: 'ru-RU', es: 'es-ES', pt: 'pt-BR', fr: 'fr-FR', az: 'az-AZ', uk: 'uk-UA', tr: 'tr-TR', kk: 'kk-KZ' };
  // Safari bu tillarni bilmaydi, lekin xato ham bermaydi: boshqa tilda yozib beraveradi
  const APPLE = /Apple/.test(navigator.vendor || ''), APPLE_BILMAYDI = ['uz', 'az', 'kk'];
  const Brauzer = window.SpeechRecognition || window.webkitSpeechRecognition, claude = window.claude && window.claude.use;
  const yaroqsiz = new Set();   // shu sahifada ishlamagani maʼlum boʻlgan usullar
  let C = null, J = null;       // Claude nutqi va uning joriy tinglovchisi

  // Oʻzbekchani ishonchli taniydigani faqat Google Chrome; WebView2 (desktop ilova) da tanish bordek koʻrinadi, lekin ishlamaydi
  const CHROME = !!(navigator.userAgentData && (navigator.userAgentData.brands || []).some(b => b.brand === 'Google Chrome')), ILOVA = !!window.__ARCHEMISTRY_DESKTOP__;
  const ELEKTRON = /Electron|Claude\//.test(navigator.userAgent), SERVERSIZ = !!document.currentScript && document.currentScript.dataset.server === 'yoq';   // Claude ilovasida ham brauzer tanishi bordek koʻrinadi, lekin ishlamaydi
  const YOZADI = !SERVERSIZ && !claude && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && window.OfflineAudioContext), HZ = 16000, JIM = 0.004, KECH = 45000;
  let S = null;                 // server holati: { enabled, maxSec, langs, user, leftSec }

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
        // baʼzi brauzerlarda tanish na boshlanadi, na xato beradi. Ruxsat oynasi ochiq boʻlmasa (yoki buni bilib boʻlmasa, kutamiz), ikki tekshiruvdan keyin keyingi usulga oʻtiladi
        const men = r; let sust = 0;
        const qara = async () => {
          if (bor || tugagan || r !== men) return; let h = null; try { h = (await navigator.permissions.query({ name: 'microphone' })).state; } catch { return; }
          if (bor || tugagan || r !== men) return; sust = h === 'prompt' ? 0 : sust + 1; if (sust < 2) { setTimeout(qara, SUST); return; }
          rad(h === 'denied' ? OLDIN['not-allowed'] : 'unavailable'); tugagan = true; men.onstart = men.onresult = null; men.abort();
        };
        setTimeout(qara, SUST);
      }),
      toxta: () => new Promise(ok => { if (tugagan) { ok(); return; } tamom = ok; if (bor) r.stop(); else r.abort(); }) };
  }

  /* ---------- Lab serveri: brauzer yozib oladi, matnga server aylantiradi (desktop ilova, iPhone, Firefox) ---------- */
  const mahalliy = /^(localhost|127\.0\.0\.1)$/;
  const api = () => { let a = null; if (mahalliy.test(location.hostname)) try { a = localStorage.getItem('kps_api'); } catch { /* xotira yopiq */ } return a || 'https://api.archemistry.uz'; };
  const SERVER = { auth: 'login', speech_limit: 'limit', rate: 'rate_limited', speech_off: 'unavailable', speech_budget: 'unavailable' };
  async function sorov(yol, tana) {
    let r; try { r = await fetch(api() + yol, { credentials: 'include', ...(tana ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tana) } : {}) }); } catch { throw xato('aloqa'); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw xato(SERVER[j.error] || 'upstream_error'); return j;
  }
  /** Server holati: sahifa ochilganda va hisobga kirilgach. Javob boʻlmasa, bu usul taklif qilinmaydi */
  const yangila = () => YOZADI ? sorov('/speech/config').then(j => { S = j.enabled ? j : null; }, () => { S = null; }) : Promise.resolve();
  /** Yozuv → 16 kHz mono WAV (server faqat shuni oladi: vaqti hajmidan aniq bilinadi). Hech narsa eshitilmagan boʻlsa — null */
  async function wav(yozuv, soniya) {
    const b = await yozuv.arrayBuffer(), A = new OfflineAudioContext(1, 1, HZ), d = await new Promise((ok, yoq) => { const p = A.decodeAudioData(b, ok, yoq); if (p) p.then(ok, yoq); });   // eski Safari vaʼda qaytarmaydi
    const n = Math.min(d.length, Math.floor(soniya * HZ)), K = Array.from({ length: d.numberOfChannels }, (_, k) => d.getChannelData(k)), B = new ArrayBuffer(44 + n * 2), v = new DataView(B), soz = (i, t) => { for (let k = 0; k < t.length; k++) v.setUint8(i + k, t.charCodeAt(k)); };
    soz(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); soz(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, HZ, true); v.setUint32(28, HZ * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); soz(36, 'data'); v.setUint32(40, n * 2, true);
    let baland = 0;
    for (let i = 0; i < n; i++) { let x = 0; for (const c of K) x += c[i]; x = Math.max(-1, Math.min(1, x / K.length)); baland = Math.max(baland, Math.abs(x)); v.setInt16(44 + i * 2, Math.round(x * 32767), true); }
    return baland < JIM ? null : new Blob([B], { type: 'audio/wav' });
  }
  function serverda(til) {
    let o = null, yozgich = null, yozildi = null, oqim = null, soat = 0, bekorQ = false, chegara = 0;
    const och = () => { clearTimeout(soat); if (oqim) oqim.getTracks().forEach(t => t.stop()); oqim = null; };   // mikrofon belgisi darhol oʻchadi
    /** Yozishni tugatish: mikrofon uzilib, yozgich oʻzi toʻxtagan boʻlsa ham aytilgani qoʻlda */
    const yozuv = async () => { const y = yozgich; yozgich = null; if (!y) { och(); return null; } if (y.state !== 'inactive') y.stop(); const b = await yozildi; och(); return b; };
    async function tanit() {
      const y = await yozuv(); if (!y || bekorQ) return;
      let w; try { w = await wav(y, chegara); } catch { throw xato('upstream_error'); } if (!w || bekorQ) return;
      const q = await sorov('/speech/url', { bytes: w.size }), r = await fetch(q.url, { method: 'PUT', headers: q.headers, body: w }).catch(() => null); if (!r || !r.ok) throw xato('aloqa'); if (bekorQ) return;
      const j = await sorov('/speech', { key: q.key, lang: til }); if (S) S.leftSec = j.leftSec; if (j.text && !bekorQ) o.oxir(j.text);
    }
    /** Server osilib qolsa, kutish cheksiz emas; kech kelgan matn tashlanadi */
    const matnla = () => { let s = 0; return Promise.race([tanit(), new Promise((_, yoq) => { s = setTimeout(() => { bekorQ = true; yoq(xato('aloqa')); }, KECH); })]).finally(() => clearTimeout(s)); };
    return { id: `s-${til}`, til, jonli: false,
      async boshla(q) {
        o = q; bekorQ = false; if (!S.user) throw xato('login'); if (S.leftSec === 0) throw xato('limit');
        chegara = Math.min(S.maxSec, S.leftSec == null ? S.maxSec : S.leftSec);
        try { oqim = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { throw xato(/^(NotAllowed|Security)Error$/.test(e.name) ? 'not_granted' : 'mikrofon'); }
        if (bekorQ) { och(); throw xato('stopped'); }
        const uzil = kod => { if (!yozgich || bekorQ) return; if (o.tugayapti) o.tugayapti(); matnla().then(() => o.tugadi(kod), e => o.tugadi(e.code || kod)); };
        try {
          const y = new MediaRecorder(oqim), q = []; yozildi = new Promise(ok => { y.ondataavailable = e => q.push(e.data); y.onstop = () => ok(new Blob(q, { type: y.mimeType })); });
          y.start(); yozgich = y;
        } catch { yozgich = null; och(); throw xato('unavailable'); }
        oqim.getAudioTracks()[0].addEventListener('ended', () => uzil('mikrofon'));   // mikrofon sugʻurildi yoki telefon jiringladi
        soat = setTimeout(() => uzil('stopped'), chegara * 1000);
      },
      toxta: matnla,
      async bekor() { bekorQ = true; await yozuv(); } };
  }

  /* ---------- sahifa ichidagi oʻzbekcha model: hisob va internet kerak emas, soʻzlar jonli chiqadi (iPhone, desktop ilova, Firefox) ---------- */
  const JIMLIK = 0.6, SUKUT = 60;   // soniya: shuncha jimlikdan keyin gap tugagan hisoblanadi; shuncha vaqt hech narsa aytilmasa, mikrofon oʻchadi
  /** Claude sahifasida mikrofonning rad etilishi uch xil maʼno beradi: ruxsat hozir berildi va sahifa qayta ochilyapti, odam rozi boʻlmadi yoki shu yoʻl umuman yopiq */
  const radSababi = async () => { const h = await Promise.resolve(window.claude.use('permissions')).then(p => p.state('microphone')).catch(() => ''); return { granted: 'ruxsat', denied: 'not_granted' }[h] || 'unavailable'; };
  function modelda(til) {
    let t = null, tamom = null;
    return { id: `m-${til}`, til, jonli: true,
      boshla: o => new Promise((ok, yoq) => {
        let bor = false; const belgi = v => { if (claude) xotira.yoz(YK, v); }; tamom = null; belgi(Date.now());   // ruxsat birinchi marta berilsa, Claude sahifani qayta ochadi
        t = NTQ.tingla({ jimlik: JIMLIK, sukut: SUKUT, tayyor() { bor = true; belgi(0); ok(); }, yuklash: o.yuklash, matn: o.jonli, gap: o.oxir,
          async tugadi(k) { if (tamom) tamom(); else if (bor) o.tugadi(k); else { const s = claude && k === 'not_granted' ? await radSababi() : k === 'bekor' ? 'stopped' : k; if (s !== 'ruxsat') belgi(0); yoq(xato(s)); } } });
      }),
      toxta: () => new Promise(ok => { tamom = ok; t.toxta(); }), bekor: () => new Promise(ok => { tamom = ok; t.tashla(); }) };
  }

  /** Ishlamagan usul shu sahifada qayta taklif qilinmaydi, ishlagani bir hafta birinchi turadi */
  function kuzat(til, u) {
    const boshla = u.boshla, yomon = k => { if (k !== 'unavailable') return; yaroqsiz.add(u.id); const x = xotira.ol(XK) || {}; if (x[til] && x[til].id === u.id) { delete x[til]; xotira.yoz(XK, x); } };
    u.boshla = o => boshla({ ...o, tugadi: k => { yomon(k); o.tugadi(k); } }).then(() => { xotira.yoz(XK, { ...xotira.ol(XK), [til]: { id: u.id, vaqt: Date.now() } }); }, e => { yomon(e.code); throw e; });
    const toxta = u.toxta; u.bekor = u.bekor || toxta; u.toxta = () => toxta().catch(e => { yomon(e && e.code); throw e; });
    return u;
  }
  function usullar(til, { jonli = false } = {}) {
    const b = Brauzer && MINTAQA[til] && !(APPLE && APPLE_BILMAYDI.includes(til)) && brauzerda(til), s = S && S.langs.includes(til) && serverda(til), m = til === 'uz' && window.NTQ && NTQ.bor && modelda(til);
    const T = (jonli ? [til !== 'uz' && C && claudeda(til), !ILOVA && !ELEKTRON && b, m, C && til === 'uz' && claudeda('ru'), C && claudeda('')]   // Claude nutqi oʻzbekchani bilmaydi, shuning uchun eng oxirida
      : [C && claudeda(til), ...(s && ILOVA ? [s] : s && !CHROME && S.user ? [s, b] : [b, s]), C && til === 'uz' && claudeda('ru'), C && claudeda('')]).filter(u => u && !yaroqsiz.has(u.id));
    const x = claude && (xotira.ol(XK) || {})[til], k = x && Date.now() - x.vaqt < HAFTA ? T.findIndex(u => u.id === x.id) : -1;
    return (k > 0 ? [T[k], ...T.filter((_, i) => i !== k)] : T).map(u => kuzat(til, u));
  }
  /** Mikrofonga ruxsat berilgani uchun sahifa qayta ochildimi (bir marta aytiladi): odam tugmani yana bosishi kerak */
  function ruxsatOlindi() { const v = xotira.ol(YK); if (!v) return false; xotira.yoz(YK, 0); return Date.now() - v < RUXSAT; }

  // Claude javob bermay qolsa ham sahifa kutib qolmaydi; kech kelgan nutq keyingi bosishda ishlatiladi
  const tayyor = claude ? Promise.race([Promise.resolve(window.claude.use('dictation')).then(d => { if (d && d.start) claudeUla(d); }, () => undefined), new Promise(ok => setTimeout(ok, KUT))]) : Promise.race([yangila(), new Promise(ok => setTimeout(ok, KUT))]);
  return { tayyor, usullar, yangila, qosh, ruxsatOlindi };
})();
