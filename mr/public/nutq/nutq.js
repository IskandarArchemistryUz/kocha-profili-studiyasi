/**
 * Sahifa ichidagi oʻzbekcha nutq tanish: mikrofonni yoqadi, ovozni alohida oqimdagi modelga (ishchi.js) uzatadi va matnini qaytaradi.
 * Server ham, hisob ham kerak emas, ovoz qurilmadan chiqmaydi. Model bir marta yuklanadi (26 MB), keyin brauzer xotirasidan ochiladi. Fayllar shu skript turgan papkadan olinadi.
 *
 *   NTQ.bor                — bu brauzerda ishlay oladimi
 *   NTQ.och()              — modelni oldindan ochib qoʻyadi: tugma bosilganda kutilmaydi. Vaʼda: ochildimi (true, false)
 *   NTQ.tingla({ … })      — tugma bosilganda, hech narsa kutmasdan chaqiriladi, aks holda brauzer ovozni ochmaydi → { toxta(), tashla() }. Hammasi ixtiyoriy:
 *     jimlik               — soniya: shuncha jimlikdan keyin gap tugagan hisoblanadi va yangisi boshlanadi. Berilmasa, toxta() gacha aytilgani bitta gap
 *     sukut                — soniya: shuncha vaqt hech narsa aytilmasa, mikrofon oʻzi oʻchadi
 *     tayyor()             — mikrofon yoqildi, gapirsa boʻladi
 *     yuklash(oldi, jami)  — tayyor() dan keyin: model hali yuklanyapti (bayt). Aytilgani yoʻqolmaydi, model ochilgach matnga aylanadi. Ochilganda argumentsiz chaqiriladi
 *     matn(m)              — tugamagan gapning shu paytgacha eshitilgani
 *     gap(m)               — tugagan gap
 *     tugadi(kod)          — bir marta: stopped (toxta yoki sahifa yashirindi), jim (sukut), bekor (tashla), not_granted, mikrofon (topilmadi yoki uzildi), band (boshqa dastur ishlatyapti), unavailable (bu yerda ishlamaydi)
 */
'use strict';
window.NTQ = (() => {
  const ASOS = document.currentScript.src, manzil = (f) => new URL(f + new URL(ASOS).search, ASOS).href; // «?v=» belgisi shu papkadagi fayllarga ham oʻtadi
  const OXIRI = 250, OCHILISH = 6000, DAM = 120000; // ms: tugma koʻpincha oxirgi boʻgʻin aytilayotganda bosiladi, yana shuncha tinglanadi; mikrofondan shu vaqtda ovoz kelishi kerak; shuncha ishlatilmagan model yopilib, xotirani boʻshatadi
  const KOD = { NotAllowedError: 'not_granted', SecurityError: 'not_granted', NotFoundError: 'mikrofon', OverconstrainedError: 'mikrofon', NotReadableError: 'band', AbortError: 'band' };
  const bor = !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.AudioWorkletNode && window.Worker && window.WebAssembly && window.DecompressionStream), hech = () => {};
  let ishchi = null, model = null, raqam = 0, dam = 0, ochilish = null, hal = hech; const T = new Map(); // ishchi — modelning oqimi, model — uning yuklanish haqidagi oxirgi xabari, T — tinglash raqami → xabarini oluvchi, ochilish — modelning ochilish vaʼdasi, hal — uni hal qiluvchi

  function yop() { clearTimeout(dam); if (ishchi) ishchi.terminate(); ishchi = model = null; }
  function yiqildi(x) { console.warn('Oʻzbekcha tanish ochilmadi:', x); hal(false); yop(); for (const f of [...T.values()]) f({ tur: 'xato' }); }
  /** Ishlatilmay turgan model yopiladi. Hali yuklanayotgani emas: sekin internetda bu ikki daqiqadan koʻp olishi mumkin */
  function damga() { clearTimeout(dam); if (!T.size && model && model.tur === 'ochildi') dam = setTimeout(yop, DAM); }
  function och() {
    if (!ishchi) {
      ishchi = new Worker(manzil('ishchi.js'), { type: 'module' }); ochilish = new Promise((r) => { hal = r; }); ishchi.onerror = (e) => { e.preventDefault(); yiqildi(e.message); };
      ishchi.onmessage = ({ data: q }) => { if (q.tur === 'xato') yiqildi(q.xato); else if (q.id) { const f = T.get(q.id); if (f) f(q); } else { model = q; for (const f of T.values()) f(q); if (q.tur === 'ochildi') { hal(true); damga(); } } };
    }
    damga(); return ochilish;
  }

  function tingla({ jimlik = 0, sukut = 0, tayyor = hech, yuklash = hech, matn = hech, gap = hech, tugadi = hech } = {}) {
    const id = ++raqam, S = { oqim: null, toxta: () => (yoniq ? yakunla('stopped', OXIRI) : tugat('stopped')), tashla() { if (ishchi) ishchi.postMessage({ tur: 'bekor', id }); tugat('bekor'); } };
    let ctx = null, ochiq = true, yoniq = false, kod = '', jim = 0; // yoniq — mikrofondan ovoz kelyapti, kod — tugash sababi, jim — oxirgi soʻzdan beri oʻtgan soniya
    const oʻchir = () => { if (S.oqim) S.oqim.getTracks().forEach((t) => t.stop()); if (ctx && ctx.state !== 'closed') ctx.close(); }; // mikrofon belgisi darhol oʻchadi
    const yashirindi = () => { if (document.hidden) S.toxta(); };
    function tugat(k) { if (!ochiq) return; ochiq = false; T.delete(id); document.removeEventListener('visibilitychange', yashirindi); oʻchir(); if (ishchi) och(); tugadi(k); }
    /** Mikrofon oʻchadi, aytilganining qolgani matnga aylanib boʻlgach tinglash tugaydi */
    function yakunla(k, kechikish = 0) { if (kod || !ochiq) return; kod = k; setTimeout(() => { oʻchir(); if (ochiq) ishchi.postMessage({ tur: 'tamom', id }); }, kechikish); }
    const holat = (q) => { if (!yoniq || !q) return; if (q.tur === 'yuklash') yuklash(q.oldi, q.jami); if (q.tur === 'ochildi') yuklash(); };
    T.set(id, (q) => { holat(q); if (q.tur === 'matn' || q.tur === 'gap') { jim = 0; (q.tur === 'gap' ? gap : matn)(q.matn); } if (q.tur === 'tamom') tugat(kod); if (q.tur === 'xato') tugat('unavailable'); });
    (async () => {
      ctx = new AudioContext(); S.oqim = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false } }); if (!ochiq) return oʻchir(); och(); // ruxsat berilmasa, 26 MB behuda yuklanmaydi
      await ctx.audioWorklet.addModule(manzil('yozuvchi.js')); if (!ochiq) return; const Y = new AudioWorkletNode(ctx, 'yozuvchi'), hz = ctx.sampleRate; ishchi.postMessage({ tur: 'boshla', id, hz, jimlik });
      Y.port.onmessage = ({ data }) => {
        if (!ochiq) return; if (!yoniq) { yoniq = true; tayyor(); holat(model); } if (!ochiq) return; if (model && model.tur === 'ochildi') jim += data.length / hz; // model ochilguncha matn kelmaydi, bu jimlik emas
        ishchi.postMessage({ tur: 'ovoz', id, namunalar: data }, [data.buffer]); if (sukut && jim > sukut) yakunla('jim');
      };
      ctx.createMediaStreamSource(S.oqim).connect(Y).connect(ctx.destination); S.oqim.getAudioTracks()[0].addEventListener('ended', () => yakunla('mikrofon')); document.addEventListener('visibilitychange', yashirindi);
      setTimeout(() => { if (!yoniq) tugat('unavailable'); }, OCHILISH); await ctx.resume();
    })().catch((e) => tugat(KOD[e.name] || 'unavailable'));
    return S;
  }
  return { bor, och, tingla };
})();
