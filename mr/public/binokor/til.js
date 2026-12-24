/* Interfeys tili. Sahifa kodi doim oʻzbekcha matn chiqaradi, ruscha va inglizchasi ekranga chiqish paytida oʻzbekcha matn boʻyicha lugʻatdan olinadi (lugat.js, fasad-lugat.js).
   Shuning uchun saqlangan loyiha va tarix tilga bogʻliq emas: til almashsa, ular ham yangi tilda koʻrinadi.
   Lugʻat: { "oʻzbekcha": ["english", "русский"] }. Son oʻrnida #: "Qadami # mm": ["# mm pitch", "Шаг # мм"]; tartibi almashsa #1, #2. Ichidagi boshqa nom oʻrnida {}: u alohida tarjima qilinadi;
   {k} va {K} — bosh harfini kichik yoki katta qilib. Qavat va oraliqlar roʻyxati («2, 5–9-qavat») bitta son oʻrnida turadi, kalitda #…: "#…-qavat": ["Floors #…", "#-й… этажи"], # bilan … orasidagi qoʻshimcha har biriga yoziladi: «2-й и 5–9-й этажи»; Bosh harf manbadagidek chiqadi, oxiridagi nuqta va ikki nuqta kalitga kirmaydi.
   Qidirish tartibi: matnning aynan oʻzi, # li shakli, nom va son («balandligi 2,2 m»), {} li qoliplar, keyin gap, vergul va qavs boʻyicha boʻlaklari. Foydalanuvchi yozgan nomlar [data-notr] ichida turadi. */
'use strict';
const TIL = (() => {
  const ol = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const til = (() => { // Labda 10 til bor, Binokorda uchtasi: qozoqchada ruscha, qolganida inglizcha ochiladi
    let l = ol('mr-lang') || ol('kps_lang'); if (!l) for (const x of navigator.languages || [navigator.language || 'en']) { const k = String(x).slice(0, 2).toLowerCase(), m = /^(ky|tg|tk|be)$/.test(k) ? 'ru' : k; if (/^(uz|en|ru|es|pt|fr|az|uk|tr|kk)$/.test(m)) { l = m; break; } }
    return l === 'uz' || l === 'ru' ? l : l === 'kk' ? 'ru' : 'en'; })();
  const RU = til === 'ru', I = RU ? 1 : 0, M = new Map(), KICHIK = new Map(), Q = [], yoqlar = new Set(), KESH = new Map();
  const SON = /(\d+(?:–\d+|(?:–\d+)?(?:, \d+(?:–\d+)?)+))(?=-(?:qavat|oraliq)(?:lar)?(?!\p{L}))|[−-]?\d+(?:[\u00a0\u202f]\d{3})*(?:[.,]\d+)*/gu, BIR = 0xE100, ROY = 0x800; // birinchi qismi — qavat yoki oraliqlar roʻyxati: «5–9-qavat», «2, 5–9-qavat»
  const JOY = '[\uE100-\uEFFF]', SONJ = '[\uE100-\uE8FF]', ROYJ = '[\uE900-\uEFFF]', joyR = new RegExp(JOY, 'g'), orni = c => (c.charCodeAt(0) - BIR) % ROY, belgisi = m => m.replace(joyR, c => c.charCodeAt(0) < BIR + ROY ? '#' : '#…'), HARF = /\p{L}/u, kattaH = s => s.charAt(0).toUpperCase() + s.slice(1), kichikH = s => /^\p{Lu}(\p{Lu}|[\d-])/u.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
  if (til !== 'uz') for (const L of [globalThis.BINOKOR_LUGAT_FASAD, globalThis.BINOKOR_LUGAT]) for (const k in L || {}) { const v = L[k][I]; M.set(k, v); KICHIK.set(k.toLowerCase(), v); }
  for (const [k, v] of M) if (k.includes('{}')) Q.push({ v, uzun: k.replace(/\{\}|#…?/g, '').length, turi: k.match(/\{\}|#/g), re: new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/#…/g, `(${ROYJ})`).replace(/#/g, `(${SONJ})`).replace(/\{\}/g, '((?:(?!\\. ).)*?[^\\s:;,.])') + '$', 'iu') }); Q.sort((a, b) => b.uzun - a.uzun);

  /* ---------- sonlar: matnda har son bitta maxsus belgi bilan almashadi, tarjimada oʻrniga qaytadi ---------- */
  const son = v => !RU && /^[−-]?\d+(?:[\u00a0\u202f]\d{3})*,\d+$/.test(v) ? v.replace(',', '.') : v;
  function belgila(s) { const V = []; return { m: s.replace(SON, (x, roy, i) => { if (roy) { V.push(x); return String.fromCharCode(BIR + ROY + V.length - 1); } const alohida = /^[−-]/.test(x) && i > 0 && !/[\s(]/.test(s[i - 1]); V.push(alohida ? x.slice(1) : x); return (alohida ? x[0] : '') + String.fromCharCode(BIR + V.length - 1); }), V }; }
  const tikla = (m, V, f = x => x) => m.replace(joyR, c => f(V[orni(c)])), royxat = (v, q) => { const B = v.split(', ').map(x => x + q), ox = B.pop(); return B.length ? `${B.join(', ')} ${RU ? 'и' : 'and'} ${ox}` : ox; }; // «2, 5–9» → «2-й и 5–9-й»

  /* ---------- bitta matn ---------- */
  const BIRLIK = RU ? { mm: 'мм', sm: 'см', m: 'м', km: 'км', kg: 'кг', t: 'т', kN: 'кН', kPa: 'кПа', MPa: 'МПа', W: 'Вт', C: 'C', K: 'К', dB: 'дБ' } : { mm: 'mm', sm: 'cm', m: 'm', km: 'km', kg: 'kg', t: 't', kN: 'kN', kPa: 'kPa', MPa: 'MPa', W: 'W', C: 'C', K: 'K', dB: 'dB' };
  function birlik(m) { let bor = true; const r = m.replace(joyR, c => c).replace(/\p{L}+/gu, x => BIRLIK[x] || (/^\p{Lu}{1,2}$/u.test(x) ? x : (bor = false, x))); return bor ? r : null; } // faqat son, belgi, birlik va oʻq harflari
  function top(k) { // lugʻatdan: aynan, bosh harfi boshqacha, harflari katta-kichik
    let v = M.get(k); if (v != null) return v; const c = k[0], katta = c !== c.toLowerCase(); v = M.get((katta ? c.toLowerCase() : c.toUpperCase()) + k.slice(1)); if (v == null) v = KICHIK.get(k.toLowerCase()); return v == null ? null : katta ? kattaH(v) : kichikH(v); }
  const toldir = (v, S, G) => { let i = 0, j = 0; return v.replace(/#(\d?)(?:([^\s#{}…]*)…)?|\{(\d?)([kK]?)\}/g, (x, a, q, b, h) => { if (x[0] === '#') { const z = S[a ? a - 1 : i++] || ''; return q == null ? son(z) : royxat(z, q); } const g = G[b ? b - 1 : j++] || ''; return h === 'k' ? kichikH(g) : h ? kattaH(g) : g; }); };
  const BOLUV = [/(\n|\. |; )(?![^(]*\))/, /(: | — | · | \/ | → )(?![^(]*\))/, /(, )(?![^(]*\))/, /( \(|\)(?= )|\)$|^\()/], NOM_SON = new RegExp(`^(${JOY.replace('[', '[^')}+) (${JOY}.*)$`);
  function aynan(s, { m, V } = belgila(s)) { let v = top(s); if (v == null && V.length) v = top(belgisi(m)); return v == null ? null : toldir(v, V, []); } // butun matn bitta kalit boʻlsa

  function hal(s) { // → { s: tarjimasi, y: [tarjimasi yoʻq boʻlaklar] }
    if (CHIQDI.get(s)) return { s, y: [] }; let r = KESH.get(s); if (r) return r; r = hisobla(s); if (KESH.size > 6000) KESH.clear(); KESH.set(s, r); return r; }
  function hisobla(s) {
    const o = s.trim(); if (o !== s) { if (!o) return { s, y: [] }; const i = s.indexOf(o), r = hal(o); return { s: s.slice(0, i) + r.s + s.slice(i + o.length), y: r.y }; }
    const { m, V } = belgila(s); if (!HARF.test(m)) return { s: tikla(m, V, son), y: [] };
    const a = aynan(s, { m, V }); if (a != null) return { s: a, y: [] };
    const b = birlik(m); if (b != null) return { s: tikla(b, V, son), y: [] };
    const ns = V.length && m.match(NOM_SON); if (ns) { const n = top(ns[1]), q = n != null && birlik(ns[2]); if (q) return { s: `${n} ${tikla(q, V, son)}`, y: [] }; } // «balandligi 2,2 m»: nom lugʻatda, qolgani son va birlik
    const ox = s.match(/[.:;!?…]+$/); if (ox && ox.index) { const r = hal(s.slice(0, ox.index)); return { s: r.s + ox[0], y: r.y }; } if (/^«[^«»]+»$/.test(s)) { const r = hal(s.slice(1, -1)); return { s: RU ? `«${r.s}»` : `“${r.s}”`, y: r.y }; }
    let eng = null; const kor = r => { if (!eng || r.y.length < eng.y.length) eng = r; return !r.y.length; };
    for (const q of Q) { const g = m.match(q.re); if (!g) continue; const S = [], G = [], y = []; q.turi.forEach((x, i) => { if (x === '#') S.push(V[orni(g[i + 1])]); else { const r = hal(tikla(g[i + 1], V)); G.push(r.s); y.push(...r.y); } }); if (kor({ s: toldir(q.v, S, G), y })) return eng; }
    for (const re of BOLUV) { const B = s.split(re); if (B.length < 3) continue; const y = []; let r = '';
      for (let i = 0; i < B.length; i += 2) { let j = B.length - 1, x = null; for (; j > i; j -= 2) if (B.length > j - i + 1 && (x = aynan(B.slice(i, j + 1).join(''))) != null) break; // yonma-yon bir necha boʻlak bitta kalit boʻlsa, eng uzuni olinadi
        if (x == null) { const h = B[i] ? hal(B[i]) : { s: '', y: [] }; y.push(...h.y); x = h.s; } if (i && /^\d/.test(B[i]) && !/^(\n|\. )/.test(B[i - 1])) x = kichikH(x); r += x + (B[j + 1] || ''); i = j; } // «1-qavat, 3-oraliq»: son bilan boshlangan boʻlakda bosh harf yoʻq, tarjimasida gap oʻrtasida kichik boʻladi
      kor({ s: r, y }); break; }
    return eng && eng.y.length && eng.y[0] !== s ? eng : eng && !eng.y.length ? eng : { s: tikla(m, V, son), y: [s] }; }
  // chiqqan tarjima qayta kelishi mumkin (chizma uni oʻlchab, qirqib yoki qatorga boʻlib, keyin ekranga beradi): u oʻzgarmaydi. Qiymati: toʻliq tarjima qilinganmi. tayyor(matn) — qirqilgan yoki boʻlingan boʻlak
  const CHIQDI = new Map(), tayyor = (s, toliq = true) => { if (CHIQDI.size > 8000) CHIQDI.clear(); CHIQDI.set(toza(s), toliq); return s; }, toza = s => s.replace(/\u00ad/g, '').replace(/\u00a0(?!\d{3}(?!\d))/g, ' '), uzilmas = s => s.replace(/(\d) (?=(?:m²|mm|cm|m|м²|мм|см|м|%)(?!\p{L}))/gu, '$1\u00a0');
  const t = s => { if (til === 'uz' || s == null || s === '') return s; s = String(s); const z = toza(s); if (CHIQDI.has(z)) return s; const r = hal(z); r.y.forEach(x => yoqlar.add(x)); return tayyor(z === s ? r.s : uzilmas(r.s), !r.y.length); };

  const kalit = s => toza(String(t(String(s || '').trim()))).trim(); // yozuvning oʻzbekchasi ham, ekrandagi tarjimasi ham bitta kalit beradi: boshqaruvni yozuvi boʻyicha topish uchun

  /* ---------- tor kartochkadagi uzun ruscha soʻz: boʻgʻinlari orasiga koʻrinmas koʻchirish belgisi qoʻyiladi, soʻz oʻrtasidan sinmaydi ---------- */
  const UN = '[аеёиоуыэюя]', UD = '[бвгджзклмнпрстфхцчшщ]', BG = ['(одно|двух?|трёх|четырёх|полу)(створ|скат|марш|вальм)', `([йъь])([а-яё]{2})`, `(${UN})(${UN}[а-яё])`, `(${UN}${UD})(${UD}${UN})`, `(${UD}${UN})(${UD}${UN})`, `(${UN}${UD})(${UD}{2}${UN})`, `(${UN}${UD}{2})(${UD}{2}${UN})`].map(x => new RegExp(x, 'gi'));
  const bogin = s => s.replace(/[а-яё]{8,}/gi, x => BG.reduce((y, re) => y.replace(re, '$1\u00ad$2').replace(re, '$1\u00ad$2'), x));

  /* ---------- belgilangan matn (varaq va PDF): teglar joyida qoladi, orasidagi yozuvlar tarjima qilinadi ---------- */
  const ATR = ['title', 'aria-label', 'placeholder', 'alt'], och = s => s.replace(/&(amp|lt|gt|quot|#39);/g, (x, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[k]), yop = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function html(s) { if (til === 'uz') return s; let jim = 0; const chuqur = [];
    return s.replace(/<[^>]*>|[^<]+/g, x => { if (x[0] !== '<') return jim ? x : yop(t(och(x))).replace(/&quot;/g, '"'); if (/^<[!?]/.test(x)) return x; if (x[1] === '/') { if (chuqur.pop()) jim--; return x; } const k = /\sdata-notr\b|^<(style|script)\b/.test(x); if (!/\/>$/.test(x)) { chuqur.push(k); if (k) jim++; }
      return jim ? x : x.replace(/\s(title|aria-label|placeholder|alt)="([^"]*)"/g, (y, a, v) => ` ${a}="${yop(t(och(v)))}"`); }); }

  /* ---------- ekran: yangi chiqqan har yozuv chizilishidan oldin tarjima qilinadi. .sd-q (izoh tugmasi) umumiy sodda.js niki, tarjimasi oʻzida; title — loyiha nomi ---------- */
  function kuzat(D) { const JIM = '[data-notr],.sd-q,script,style,title', oxirgi = new WeakMap();
    const matn = n => { const a = n.nodeValue; if (!a || oxirgi.get(n) === a || !/[\p{L}\d]/u.test(a)) return; const p = n.parentElement; if (!p || p.closest(JIM)) return; let b = t(a); if (RU && p.closest('.plitka')) b = bogin(b); oxirgi.set(n, b); if (a !== b) n.nodeValue = b; };
    const atr = e => { if (e.closest(JIM)) return; for (const k of ATR) { const a = e.getAttribute(k); if (!a) continue; const O = oxirgi.get(e) || {}; if (O[k] === a) continue; const b = t(a); O[k] = b; oxirgi.set(e, O); if (a !== b) e.setAttribute(k, b); } };
    const hammasi = n => { if (n.nodeType === 3) return matn(n); if (n.nodeType !== 1) return; atr(n); const w = D.createTreeWalker(n, 5); while (w.nextNode()) { const x = w.currentNode; if (x.nodeType === 3) matn(x); else atr(x); } };
    const kz = new MutationObserver(R => { for (const r of R) { if (r.type === 'childList') r.addedNodes.forEach(hammasi); else if (r.type === 'attributes') atr(r.target); else matn(r.target); } kz.takeRecords(); });
    hammasi(D.body || D.documentElement); kz.observe(D.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATR }); }
  if (typeof document !== 'undefined') { document.documentElement.lang = til; if (til !== 'uz') kuzat(document); }

  const raqam = v => til === 'uz' ? String(v) : son(String(v)); // yoziladigan maydondagi son: u matn emas, kuzatuvchi unga tegmaydi, shuning uchun oʻnli belgisi shu yerda sahifa tiliga oʻtadi

  return { til, t, html, tayyor, kalit, bogin, yoqlar, raqam };
})();
