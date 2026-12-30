/* Fasad elementlari: turlari, sozlamalari, naqshlari va uch oʻlchamli shakli.
   Har element bir marta, hajm bilan taʼriflanadi. Fasad, reja, kesim va soya shu hajmdan chiqadi, alohida chizilmaydi.
   Koordinatalar, mm: t — fasad boʻylab (tashqaridan qaraganda chapdan oʻngga), z — qavat polidan yuqoriga, v — devor yuzidan tashqariga.
   Jismlar: { s: 'z', P: [[t, v], …], z: [z0, z1] } — tik prizma (rejadagi shakl koʻtarilgan);
            { s: 't', P: [[v, z], …], t: [t0, t1] } — yotiq prizma (kesimdagi shakl choʻzilgan);
            { s: 'y', P: [[t, z, v], …] } — alohida yuza. r — rang, L — qatlam (kattasi oldinda), q — toʻldirish naqshi. */
'use strict';
const MD = (() => {
  const RANG = { oq: { nom: 'Oq', c: '#f8f6f2' }, kul: { nom: 'Kulrang metall', c: '#c3c7ca' }, yogoch: { nom: 'Yogʻoch rang', c: '#c8a57d' }, sopol: { nom: 'Sopol rang', c: '#cb917b' }, toq: { nom: 'Toʻq bronza', c: '#766d65' }, qora: { nom: 'Qora', c: '#3f4042' }, yashil: { nom: 'Yashil', c: '#74876d' }, kok: { nom: 'Koʻk', c: '#6c879c' }, oltin: { nom: 'Oltinrang', c: '#bd9f66' }, qizil: { nom: 'Qizil', c: '#a5574a' }, qop: { nom: 'Devor qoplamasidek', c: '#d6ccbd' } };
  const chiqish = (a, b, v, x) => Object.assign({ nom: 'Chiqishi', birlik: 'm', a, b, v, q: 50 }, x), burilish = b => ({ nom: 'Burilishi', birlik: '°', a: 0, b, v: 0, q: 5 }), rang = v => ({ nom: 'Rangi', tanlov: RANG, v });
  const OYNA = k => k === 'deraza' || k === 'vitrina', YOPIQ = 'Kirish eshigi oldini yopib qoʻyadi', TOSIB = k => k === 'kirish' ? YOPIQ : /^terrassa/.test(k) ? 'Terrasaga chiqishni yopib qoʻyadi' : null;
  /* p — sozlamalar: a, b — chegaralari, v — boshlangʻich qiymati, q — naqshdagi qadami; jonli — naqsh oʻzgartiradigan sozlama;
     mos(k, q) — katak turi va qavatga toʻgʻri kelmasa sababi, toʻgʻri kelsa null; teshik — deraza yoki eshik boʻlishi shart */
  const TUR = {
    quti: { nom: 'Quti-deraza', kalta: 'Quti', teshik: 1, izoh: 'chiqib turuvchi ramka, oynaga soya beradi', jonli: 'd', p: { d: chiqish(100, 900, 600), e: { nom: 'Ramka eni', birlik: 'm', a: 40, b: 150, v: 90 }, rang: rang('toq') }, mos: k => OYNA(k) || k === 'kirish' ? null : 'Quti-deraza deraza, vitrina yoki kirish atrofiga qoʻyiladi' },
    erker: { nom: 'Erker', kalta: 'Erker', teshik: 1, izoh: 'xona devordan tashqariga chiqadi', jonli: 'd', p: { d: chiqish(300, 1200, 800), shakl: { nom: 'Shakli', tanlov: { togri: { nom: 'Toʻgʻri' }, trapetsiya: { nom: 'Trapetsiya' }, qiya: { nom: 'Qiya' } }, v: 'trapetsiya' }, rang: rang('oq') }, mos: (k, q) => q < 2 ? 'Erker 2-qavatdan boshlanadi' : OYNA(k) ? null : 'Erker deraza oʻrniga qoʻyiladi' },
    soyabon: { nom: 'Soyabon', kalta: 'Soyabon', teshik: 1, izoh: 'deraza ustidagi yotiq soyabon', jonli: 'd', p: { d: chiqish(300, 1500, 700), rang: rang('kul') }, mos: k => OYNA(k) ? null : k === 'kirish' ? 'Kirishda soyabon bor' : 'Soyabon deraza ustiga qoʻyiladi' },
    markiza: { nom: 'Markiza', kalta: 'Markiza', teshik: 1, izoh: 'yozda ochiladigan mato soyabon', jonli: 'd', p: { d: chiqish(500, 2500, 1300), shakl: { nom: 'Matosi', tanlov: { yol: { nom: 'Yoʻl-yoʻl' }, tekis: { nom: 'Bir rang' } }, v: 'yol' }, rang: rang('qizil') }, mos: k => OYNA(k) ? null : k === 'kirish' ? 'Kirish eshigida markiza «Kirish soyaboni» qatoridan tanlanadi' : 'Markiza deraza yoki vitrina ustiga qoʻyiladi' },
    qovurga: { nom: 'Tik qovurgʻa', kalta: 'Qovurgʻa', izoh: 'yon tomondan tushgan quyoshni toʻsadi', jonli: 'u', p: { u: burilish(70), d: chiqish(100, 600, 300), oraliq: { nom: 'Oraligʻi', birlik: 'm', a: 200, b: 1200, v: 450 }, rang: rang('sopol') }, mos: TOSIB },
    lamel: { nom: 'Lamellar', kalta: 'Lamel', izoh: 'yotiq qanotlari buriladi', jonli: 'u', p: { u: Object.assign(burilish(85), { v: 35 }), d: { nom: 'Qanot eni', birlik: 'm', a: 100, b: 400, v: 200 }, rang: rang('yogoch') }, mos: TOSIB },
    panjara: { nom: 'Naqshli panjara', kalta: 'Panjara', izoh: 'girih naqshli parda', jonli: 'ochiq', p: { ochiq: { nom: 'Ochiqligi', birlik: '%', a: 20, b: 80, v: 50, q: 5 }, shakl: { nom: 'Naqshi', tanlov: { yulduz: { nom: 'Yulduz' }, romb: { nom: 'Romb' }, doira: { nom: 'Doira' } }, v: 'yulduz' }, rang: rang('oq') }, mos: TOSIB },
    darcha: { nom: 'Surma darcha', kalta: 'Darcha', teshik: 1, izoh: 'relsda chapga va oʻngga suriladi', jonli: 'joy', p: { joy: { nom: 'Oʻrni', birlik: '%', a: 0, b: 100, v: 100, q: 5 }, rang: rang('yogoch') }, mos: k => OYNA(k) || k === 'balkon' ? null : 'Surma darcha deraza yoki balkonga qoʻyiladi' },
    qirrali: { nom: 'Qirrali panel', kalta: 'Qirrali', izoh: 'deraza atrofida buklangan yuzalar', jonli: 'd', p: { d: chiqish(100, 600, 350), shakl: { nom: 'Qirrasi', tanlov: { teng: { nom: 'Teng' }, chap: { nom: 'Chapi chuqur' }, ong: { nom: 'Oʻngi chuqur' } }, v: 'teng' }, rang: rang('oq') }, mos: k => OYNA(k) || k === 'devor' ? null : 'Qirrali panel deraza yoki yaxlit devorga qoʻyiladi' },
    bukma: { nom: 'Buklangan qobiq', kalta: 'Bukma', izoh: 'bir joyi kirgan, bir joyi chiqqan yaxlit qobiq', jonli: 'd', p: { d: chiqish(100, 1200, 700), shakl: { nom: 'Buklanishi', tanlov: { romb: { nom: 'Romb' }, diagonal: { nom: 'Diagonal' }, tik: { nom: 'Tik burma' }, yotiq: { nom: 'Yotiq burma' }, erkin: { nom: 'Erkin' } }, v: 'romb' }, oyna: { nom: 'Oynasi', tanlov: { chuqur: { nom: 'Burma ichida' }, yarim: { nom: 'Uchburchak' }, toliq: { nom: 'Butun shisha' } }, v: 'chuqur' }, rang: rang('qop') }, mos: k => OYNA(k) || k === 'devor' ? null : 'Buklangan qobiq deraza yoki yaxlit devorga qoʻyiladi' },
    diagonal: { nom: 'Diagonal karkas', kalta: 'Diagonal', izoh: 'devor oldidagi qiya toʻsinlar toʻri', jonli: 'e', p: { e: { nom: 'Toʻsin eni', birlik: 'm', a: 100, b: 700, v: 300, q: 20 }, d: chiqish(150, 1500, 400, { nom: 'Devordan masofasi' }), shakl: { nom: 'Toʻri', tanlov: { romb: { nom: 'Romb' }, x: { nom: 'Kesishgan' }, ong: { nom: 'Oʻngga qiya' }, chap: { nom: 'Chapga qiya' } }, v: 'romb' }, qadam: { nom: 'Bitta toʻsin', tanlov: { 1: { nom: '1 qavat' }, 2: { nom: '2 qavat' }, 3: { nom: '3 qavat' } }, v: '1' }, belbog: { nom: 'Yotiq toʻsini', tanlov: { yoq: { nom: 'Yoʻq' }, bor: { nom: 'Bor' } }, v: 'yoq' }, rang: rang('oq') }, mos: TOSIB },
    qosh: { nom: 'Ikkinchi shisha qobiq', kalta: 'Qoʻsh qobiq', izoh: 'devordan uzoqda turgan shisha parda, orasida havo yuradi', jonli: 'd', p: { d: chiqish(300, 1200, 600, { nom: 'Oraliq kengligi' }), tabaqa: { nom: 'Boʻlinishi', tanlov: { 2: { nom: '2 ta' }, 3: { nom: '3 ta' }, 4: { nom: '4 ta' }, 6: { nom: '6 ta' } }, v: '3' }, shakl: { nom: 'Shishasi', tanlov: { tekis: { nom: 'Tekis' }, buri: { nom: 'Burilgan' } }, v: 'tekis' }, rang: rang('kul') }, mos: TOSIB },
    qatlam: { nom: 'Toʻlqin qatlamlar', kalta: 'Qatlam', izoh: 'fasad boʻylab toʻlqinlanadigan yotiq tokchalar', jonli: 'd', p: { d: chiqish(150, 1400, 700), n: { nom: 'Bir qavatda', tanlov: { 1: { nom: '1 ta' }, 2: { nom: '2 ta' }, 3: { nom: '3 ta' }, 4: { nom: '4 ta' }, 6: { nom: '6 ta' } }, v: '3' }, uz: { nom: 'Toʻlqin uzunligi', birlik: 'm', a: 3000, b: 16000, v: 8000, q: 500 }, rang: rang('oq') }, mos: k => k === 'balkon' ? 'Toʻlqin qatlam balkonsiz oraliqqa qoʻyiladi' : TOSIB(k) },
    tok: { nom: 'Yashil parda', kalta: 'Yashil', izoh: 'simga oʻralib oʻsadigan tok yoki pechak', jonli: 'zich', p: { zich: { nom: 'Zichligi', birlik: '%', a: 20, b: 100, v: 70, q: 5 }, d: chiqish(80, 600, 150, { nom: 'Devordan masofasi' }), rang: rang('toq') }, mos: k => k === 'vitrina' ? 'Vitrina oldini yopib qoʻyadi' : TOSIB(k) },
    rolet: { nom: 'Tashqi parda (rolet)', kalta: 'Rolet', teshik: 1, izoh: 'istalgan joygacha tushadi, yozda oynani qizitmaydi', jonli: 'yop', p: { yop: { nom: 'Yopilgani', birlik: '%', a: 0, b: 100, v: 55, q: 5 }, rang: rang('kul') }, mos: k => OYNA(k) || k === 'balkon' ? null : 'Rolet deraza ustiga qoʻyiladi' } };
  // Katalogdagi fasad qismlari ham oddiy element kabi o‘lchanadi.
  // Chiqish chegaralari konseptual chizma uchun, qurilish me’yori emas.
  const QOSHIMCHA = [
    ['dz-burchak', 'Burchak deraza', 200, 650, 400],
    ['dz-blok', 'Tayyor deraza bloki', 100, 400, 200],
    ['bk-galereya', 'Tashqi galereya yoʻlagi', 1100, 2200, 1500],
    ['zn-tashqi', 'Tashqi ochiq zina', 2200, 3400, 2600],
    ['zn-yigma', 'Yigʻma marsh va maydoncha', 1300, 2400, 1800],
    ['zn-amfi', 'Amfiteatr zina', 1200, 3000, 2100],
    ['kr-tambur', 'Tambur', 1200, 2600, 1800],
    ['kr-hovlicha', 'Yer qavat hovlichasi', 1500, 3600, 2400],
    ['kr-peshlavha', 'Peshlavha zonasi', 100, 400, 200],
  ];
  for (const [id, nom, a, b, v] of QOSHIMCHA) {
    const oyna = id.startsWith('dz-');
    TUR[id] = { nom, kalta: nom, izoh: nom, teshik: oyna || id === 'kr-tambur', jonli: 'd',
      p: { d: chiqish(a, b, v), rang: rang('toq') },
      mos(k, q) {
        if (oyna) return OYNA(k) ? null : 'Deraza yoki vitrinani tanlang';
        if (id === 'kr-tambur') return k === 'kirish' ? null : 'Kirish eshigini tanlang';
        if (id === 'kr-peshlavha') return q === 1 ? null : 'Birinchi qavatni tanlang';
        if (id === 'bk-galereya' || id === 'zn-tashqi') return q > 1 ? TOSIB(k) : 'Yuqori qavatni tanlang';
        return q === 1 ? TOSIB(k) : 'Birinchi qavatni tanlang';
      } };
  }
  /* buklangan qobiq tugunlari: i — oraliq chegarasi, j — qavat chegarasi; 0…1. Qoʻshni kataklar bir xil tugundan oladi, shuning uchun qobiq uzluksiz */
  const TUGUN = { romb: (i, j) => (i + j) % 2, diagonal: (i, j) => [0, .55, 1, .55][(i + j) % 4], tik: i => i % 2, yotiq: (i, j) => j % 2, erkin: (i, j) => Math.round(tasodif(i * 3 + 1, j * 5 + 2) * 4) / 4 };
  const NOLGA = { quti: 1, erker: 1, soyabon: 1, markiza: 1, qirrali: 1 }; // naqshda eng kam qiymat 0 boʻlsa, bu kataklarda element boʻlmaydi

  /* ---------- naqsh: elementning jonli sozlamasi fasad boʻylab qanday oʻzgaradi ----------
     f(K) → 0…1; K: u, w — fasad eni va balandligidagi ulushi, L, H — fasad oʻlchami, o, q — oraliq va qavat raqami; n — { x, y } nuqta oʻrni */
  const tasodif = (o, q) => { let h = Math.imul(o + 11, 374761393) ^ Math.imul(q + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
  const NAQSH = {
    tekis: { nom: 'Bir xil', f: () => 1 }, tolqin: { nom: 'Toʻlqin', f: K => .5 + .5 * Math.sin(2 * Math.PI * (1.35 * K.u + .8 * K.w * Math.max(.7, K.H / K.L))) },
    nuqta: { nom: 'Nuqtadan', f: (K, n) => { const r = Math.hypot((K.u - n.x) * K.L, (K.w - n.y) * K.H) / (.62 * Math.hypot(K.L, K.H)), s = Math.max(0, 1 - r); return s * s * (3 - 2 * s); } },
    ong: { nom: 'Yonga oʻsadi', f: K => K.u }, tepa: { nom: 'Tepaga oʻsadi', f: K => K.w }, shaxmat: { nom: 'Shaxmat', f: K => (K.o + K.q) % 2 }, tasodif: { nom: 'Erkin', f: K => tasodif(K.o, K.q) } };
  const yaxlit = (t, m, v) => { const P = TUR[t].p[m], q = P.q || 10; return Math.max(P.a, Math.min(P.b, Math.round(v / q) * q)); };
  function qiymat(e, K) { // elementning shu nuqtadagi jonli qiymati; 0 — shu katakda element yoʻq
    const T = TUR[e.t], m = T.jonli, n = e.n; if (!n || n.t === 'tekis') return e.p[m]; const v = n.a + (n.z - n.a) * Math.max(0, Math.min(1, NAQSH[n.t].f(K, n))); return NOLGA[e.t] && v < T.p[m].a * .6 ? 0 : yaxlit(e.t, m, v); }

  /* ================= hajm ================= */
  const quti = (t0, t1, z0, z1, v0, v1, r, L = 0, x) => Object.assign({ s: 'z', P: [[t0, v0], [t1, v0], [t1, v1], [t0, v1]], z: [z0, z1], r, L }, x);
  /* c — katak: { t0, t1 — devorlar orasi, x0, x1 — koʻrinadigan chegarasi, h — qavat balandligi, O — teshik { t0, t1, z0, z1 } yoki null, B — balkon { t0, t1, d } yoki null }
     J(t, z) — shu nuqtadagi jonli qiymat (qovurgʻa va lamel katak ichida ham silliq oʻzgaradi) */
  const SHAKL = {
    quti(c, p) { const { t0, t1, z0, z1 } = c.O, e = Math.min(p.e, t0 - c.x0, c.x1 - t1), d = p.d, r = p.rang, yer = z0 < 1, a = yer ? 0 : z0 - e; return [quti(t0 - e, t1 + e, z1, z1 + e, 0, d, r), quti(t0 - e, t0, a, z1, 0, d, r), quti(t1, t1 + e, a, z1, 0, d, r), ...(yer ? [] : [quti(t0, t1, a, z0, 0, d, r)])]; },
    erker(c, p) { const a = c.O.t0 - 80, b = c.O.t1 + 80, d = p.d, { z0, z1 } = c.O, r = p.rang, s = Math.min(d * .75, (b - a) * .24), P = p.shakl === 'togri' ? [[a, 0], [b, 0], [b, d], [a, d]] : p.shakl === 'qiya' ? [[a, 0], [b, 0], [b, d], [a, d * .3]] : [[a, 0], [b, 0], [b - s, d], [a + s, d]], J = [];
      const prizma = (P, z0, z1, r, L) => J.push({ s: 'z', P, z: [z0, z1], r, L }), G = P.map(([t, v], i) => [t + (i === 0 || i === 3 ? 25 : -25), Math.max(0, v - 25)]);
      prizma(P, -180, z0, r, 0); prizma(G, z0, z1, 'shisha', 0); prizma(P, z1, c.h - 180, r, 0); if (z0 < 900 && z1 > 1300) J.push({ s: 'z', P, z: [1120, 1170], r: 'rom', L: 1, halqa: 1 }); // tokcha past: pastki oyna ochilmaydi, 1,2 m gacha toʻsiq oʻrnida turadi
      const [bO, bC] = [P[2], P[3]], en = Math.hypot(bO[0] - bC[0], bO[1] - bC[1]), n = Math.max(1, Math.round(en / 850)), tir = (t, v) => J.push(quti(t - 32, t + 32, z0, z1, Math.max(0, v - 55), v, 'rom', 1)); for (let i = 0; i <= n; i++) tir(bC[0] + (bO[0] - bC[0]) * i / n + (i === 0 ? 32 : i === n ? -32 : 0), bC[1] + (bO[1] - bC[1]) * i / n);
      return J; },
    soyabon(c, p) { const z = c.O.z1 + 70; return [{ s: 't', P: [[0, z], [p.d, z + 40], [p.d, z + 95], [0, z + 140]], t: [Math.max(c.x0 + 20, c.O.t0 - 150), Math.min(c.x1 - 20, c.O.t1 + 150)], r: p.rang, L: 0 }]; },
    markiza(c, p) { const a = Math.max(c.x0 + 20, c.O.t0 - 160), b = Math.min(c.x1 - 20, c.O.t1 + 160), z = Math.min(c.O.z1 + 330, c.h - 60), d = p.d, tu = d * .34, n = p.shakl === 'tekis' ? 1 : Math.max(3, 2 * Math.round((b - a) / 420) + 1), out = [quti(a - 30, b + 30, z - 60, z + 70, 0, 130, 'kul', 0)], y = (P, r) => out.push({ s: 'y', P, r, L: 0 }); // quti, qiya mato, old etagi va qoʻllari
      for (let i = 0; i < n; i++) { const s = a + (b - a) * i / n, e = a + (b - a) * (i + 1) / n, r = i % 2 ? 'oq' : p.rang; y([[s, z, 120], [e, z, 120], [e, z - tu, d], [s, z - tu, d]], r); y([[s, z - tu, d], [e, z - tu, d], [e, z - tu - 190, d], [s, z - tu - 190, d]], r); }
      [a + 60, b - 60].forEach(t => y([[t - 14, z - 330, 10], [t + 14, z - 330, 10], [t + 14, z - tu - 20, d - 40], [t - 14, z - tu - 20, d - 40]], 'kul')); return out; },
    qovurga(c, p, J) { const v0 = c.B ? c.B.d + 60 : 80, d = p.d, e = 50, out = []; for (let i = Math.ceil((c.x0 + 1) / p.oraliq); i * p.oraliq < c.x1; i++) { const t = i * p.oraliq, u = J(t, c.h / 2) * Math.PI / 180, S = Math.sin(u), C = Math.cos(u), nq = (a, b) => [t + a * d / 2 * S + b * e / 2 * C, v0 + d / 2 + a * d / 2 * C - b * e / 2 * S]; out.push({ s: 'z', P: [nq(-1, -1), nq(-1, 1), nq(1, 1), nq(1, -1)], z: [0, c.h], r: p.rang, L: 0 }); } return out; },
    lamel(c, p, J) { const v0 = (c.B ? c.B.d + 40 : 60) + p.d / 2, e = 18, out = [], a = c.x0 + 25, b = c.x1 - 25, z1 = c.h - 60, n = Math.max(3, Math.round((z1 - 40) / (p.d * .98))), qad = (z1 - 40) / n; [[a, a + 45], [b - 45, b]].forEach(([t, u]) => out.push(quti(t, u, 20, z1 + 20, v0 - 35, v0 + 35, p.rang, 1)));
      for (let i = 0; i < n; i++) { const z = 40 + qad * (i + .5), u = J((a + b) / 2, z) * Math.PI / 180, S = Math.sin(u), C = Math.cos(u), nq = (g, k) => [v0 + g * p.d / 2 * C + k * e / 2 * S, z - g * p.d / 2 * S + k * e / 2 * C]; out.push({ s: 't', P: [nq(-1, -1), nq(1, -1), nq(1, 1), nq(-1, 1)], t: [a + 45, b - 45], r: p.rang, L: 0 }); } return out; },
    panjara(c, p) { const v0 = c.B ? c.B.d + 40 : 110; return [quti(c.x0 + 20, c.x1 - 20, 20, c.h - 20, v0, v0 + 45, p.rang, 0, { q: { t: p.shakl, ochiq: p.ochiq } })]; },
    darcha(c, p) { const B = c.B, O = B ? { t0: B.t0, t1: B.t1, z0: 40, z1: c.h - 260 } : c.O, en = B ? (B.t1 - B.t0) / 2 : (O.t1 - O.t0) / 2 + 40, z0 = B ? 20 : Math.max(20, O.z0 - 70), z1 = Math.min(c.h - 120, O.z1 + 70), a = B ? B.t0 : Math.max(c.x0 + 30, O.t0 - en), b = B ? B.t1 - en : Math.min(c.x1 - 30 - en, O.t1), v0 = B ? B.d + 30 : 70, t = a + Math.max(0, b - a) * p.joy / 100;
      return [quti(a, b + en, z1, z1 + 45, v0 - 40, v0 + 60, 'rom', 1), quti(a, b + en, z0 - 45, z0, v0 - 40, v0 + 60, 'rom', 1), quti(t, t + en, z0, z1, v0, v0 + 50, p.rang, 0, { q: { t: 'reyka' } })]; },
    qirrali(c, p) { const { x0, x1, h } = c, d = p.d, [dc, do_] = p.shakl === 'chap' ? [d, d * .25] : p.shakl === 'ong' ? [d * .25, d] : [d, d], O = c.O, r = p.rang, y = (...P) => ({ s: 'y', P, r, L: 0 }), m = [(x0 + x1) / 2, h / 2], out = [];
      const A = [x0, 0, dc], B = [x0, h, dc], C = [x1, h, do_], D = [x1, 0, do_], I = O ? [[O.t0, O.z0, 0], [O.t0, O.z1, 0], [O.t1, O.z1, 0], [O.t1, O.z0, 0]] : null;
      if (I) out.push(y(A, B, I[1], I[0]), y(D, C, I[2], I[3]), ...(dc === do_ ? [y(B, C, I[2], I[1]), y(D, A, I[0], I[3])] : [y(B, C, I[2]), y(B, I[2], I[1]), y(D, A, I[0]), y(D, I[0], I[3])])); else { const T = [m[0] + (p.shakl === 'chap' ? -1 : p.shakl === 'ong' ? 1 : 0) * (x1 - x0) * .22, m[1] * 1.12, d], z = [[x0, 0, 0], [x0, h, 0], [x1, h, 0], [x1, 0, 0]]; z.forEach((q, i) => out.push(y(q, z[(i + 1) % 4], T))); return out; }
      if (do_ > 1) out.push(Object.assign(y([x1, 0, 0], [x1, h, 0], C, D), { yon: 1 })); if (dc > 1) out.push(Object.assign(y([x0, h, 0], [x0, 0, 0], A, B), { yon: -1 })); out.push(Object.assign(y([x0, h, 0], B, C, [x1, h, 0]), { yon: 2 })); return out; },
    bukma(c, p, J) { const { x0, x1, h, O } = c, i = c.o - 1, j = c.q - 1, r = p.rang, OR = 15, D = (a, b) => { const k = TUGUN[p.shakl](i + a, j + b); return OR + (k ? Math.round(k * J(a ? x1 : x0, b ? h : 0, i + a, j + b)) : 0); }, A = [x0, 0, D(0, 0)], B = [x0, h, D(0, 1)], C = [x1, h, D(1, 1)], E = [x1, 0, D(1, 0)], out = [], y = (P, r, L = 0, x) => out.push(Object.assign({ s: 'y', P, r, L }, x));
      if (O && p.oyna === 'chuqur') { const e = 45, I = [[Math.max(x0 + 60, O.t0 - e), Math.max(0, O.z0 - e), OR], [Math.max(x0 + 60, O.t0 - e), Math.min(h - 20, O.z1 + e), OR], [Math.min(x1 - 60, O.t1 + e), Math.min(h - 20, O.z1 + e), OR], [Math.min(x1 - 60, O.t1 + e), Math.max(0, O.z0 - e), OR]], yon = (P, Q, q, p1) => { if (P[2] >= Q[2]) { y([P, Q, q], r); y([P, q, p1], r); } else { y([P, Q, p1], r); y([Q, q, p1], r); } }; yon(A, B, I[1], I[0]); yon(B, C, I[2], I[1]); yon(C, E, I[3], I[2]); yon(E, A, I[0], I[3]); }
      else { const ac = A[2] + C[2] >= B[2] + E[2], U = ac ? [[A, C, E], [A, B, C]] : [[A, B, E], [B, C, E]]; U.forEach((P, n) => { if (!O || p.oyna !== 'toliq' && (p.oyna === 'yarim' ? n === 1 : true)) return y(P, r); romli(P, 60).forEach(z => y(z.P, z.r, z.L)); }); }
      const q = c.qosh || (() => false); [[-1, 0, -1, A, B], [1, 0, 1, C, E], [0, 1, 2, B, C], [0, -1, -2, E, A]].forEach(([a, b, yon, P, Q]) => { if (q(a, b) || P[2] + Q[2] < 2 * OR + 2) return; y([[P[0], P[1], 0], P, Q, [Q[0], Q[1], 0]], r, 0, { yon }); }); return out; }, // chetidagi ochiq yon yopiladi
    diagonal(c, p, J) { const { x0, x1, h } = c, s = +p.qadam, i = c.o - 1, j = c.q - 2 + 6, io = i % s, iq = j % s, juft = (Math.floor(i / s) + Math.floor(j / s)) % 2, v0 = (c.B ? c.B.d + 60 : 0) + p.d, L = [], out = [], e = J((x0 + x1) / 2, h / 2); if ((p.shakl === 'ong' || p.shakl === 'x' || p.shakl === 'romb' && !juft) && io === iq) L.push([x0, 0, x1, h]); if ((p.shakl === 'chap' || p.shakl === 'x' || p.shakl === 'romb' && juft) && io === s - 1 - iq) L.push([x0, h, x1, 0]);
      L.forEach(([a, b, z, w]) => { const l = Math.hypot(z - a, w - b), n = [-(w - b) / l * e / 2, (z - a) / l * e / 2], v1 = v0 + e * .8, P = [[a + n[0], b + n[1]], [z + n[0], w + n[1]], [z - n[0], w - n[1]], [a - n[0], b - n[1]]], y = (...K) => out.push({ s: 'y', P: K, r: p.rang, L: 0 }), T = (q, v) => [q[0], q[1], v]; y(T(P[0], v1), T(P[1], v1), T(P[2], v1), T(P[3], v1)); y(T(P[0], v0), T(P[1], v0), T(P[1], v1), T(P[0], v1)); y(T(P[3], v0), T(P[2], v0), T(P[2], v1), T(P[3], v1)); y(T(P[0], v0), T(P[1], v0), T(P[2], v0), T(P[3], v0)); if (iq === 0 || iq === s - 1) [[a, b], [z, w]].forEach(([t, q]) => { if (q > 1 || c.q < 3 || iq === 0) out.push(quti(Math.max(x0, t - 70), Math.min(x1, t + 70), Math.max(0, q - 70), Math.min(h, q + 70), 0, v0, 'rom')); }); });
      if (p.belbog === 'bor' && iq === 0) out.push(quti(x0, x1, -e * .38, e * .38, v0, v0 + e * .78, p.rang)); if (p.belbog === 'bor' && c.oxir) out.push(quti(x0, x1, h - e * .38, h + e * .38, v0, v0 + e * .78, p.rang)); return out; },
    qosh(c, p) { const { x0, x1, h } = c, v0 = (c.B ? c.B.d + 120 : 0) + p.d, n = +p.tabaqa, w = (x1 - x0) / n, out = [quti(x0, x1, -45, 15, v0 - 40, v0 + 40, p.rang), quti(x0, x1, h - 60, h - 45, v0 - 40, v0 + 40, p.rang)], q = c.qosh || (() => false); if (!c.B) out.push(quti(x0, x1, -60, -30, 0, v0 - 40, 'kul'));
      for (let i = 0; i < n; i++) { const a = x0 + w * i, m = a + w / 2; if (p.shakl === 'buri') { const u = ((c.o * n + i + c.q) % 3 - 1) * 16 * Math.PI / 180, C = Math.cos(u) * (w / 2 - 30), S = Math.sin(u) * (w / 2 - 30); out.push({ s: 'z', P: [[m - C, v0 - S], [m + C, v0 + S], [m + C, v0 + S + 14], [m - C, v0 - S + 14]], z: [40, h - 85], r: 'tosiq', L: 0 }); } else out.push(quti(a + 25, a + w - 25, 25, h - 70, v0 - 8, v0 + 8, 'tosiq')); out.push(quti(a - (i ? 22 : 0), a + 22, 15, h - 60, v0 - 45, v0 + 45, p.rang)); } if (!q(1, 0)) out.push(quti(x1 - 22, x1, 15, h - 60, v0 - 45, v0 + 45, p.rang), quti(x1 - 16, x1, 15, h - 60, 0, v0 - 45, 'tosiq')); if (!q(-1, 0)) out.push(quti(x0, x0 + 16, 15, h - 60, 0, v0 - 45, 'tosiq')); return out; },
    qatlam(c, p, J) { const { x0, x1, h } = c, n = +p.n, out = [], m = Math.max(4, Math.ceil((x1 - x0) / 280)); for (let i = 0; i < n; i++) { const z = h * (i + 1) / n - 75, V = t => Math.round(J(t, z) * (.28 + .36 * (1 + Math.sin(2 * Math.PI * (t / p.uz + ((c.zb || 0) + z) / 7400))))), P = [[x0, 0], [x1, 0]]; for (let k = m; k >= 0; k--) { const t = x0 + (x1 - x0) * k / m; P.push([t, V(t)]); } out.push({ s: 'z', P, z: [z, z + 75], r: p.rang, L: 0 }); } return out; },
    tok(c, p, J) { const { x0, x1, h, O } = c, v0 = (c.B ? c.B.d + 40 : 0) + p.d, n = Math.max(3, Math.round((x1 - x0) / 420)), out = [], ich = (t, z) => O && t > O.t0 - 130 && t < O.t1 + 130 && z > O.z0 - 40 && z < O.z1 + 60; for (let i = 0; i < n; i++) { const t = x0 + (x1 - x0) * (i + .5) / n, yop = O && t > O.t0 - 60 && t < O.t1 + 60; if (!yop) out.push(quti(t - 6, t + 6, 0, h, v0 - 6, v0 + 6, p.rang)); const m = Math.round(h / 215); for (let k = 0; k < m; k++) { const s = i + c.o * 17, y = k + c.q * 23; if (tasodif(s, y) * 100 > J(t, h * k / m)) continue; const a = tasodif(s + 5, y), b = tasodif(s, y + 9), g = tasodif(s + 3, y + 4), u = t + (a - .5) * 300, z = h * (k + b) / m; if (ich(u, z)) continue; const w = 130 + 130 * g, v = v0 + (b - .3) * 150, f = a * Math.PI; out.push({ s: 'y', P: [[u - w * Math.cos(f), z - w * .5 * Math.sin(f), v - 40], [u + w * .2, z - w, v + 30], [u + w * Math.cos(f), z + w * .5 * Math.sin(f), v + 50 * g], [u - w * .2, z + w, v]], r: 'barg' + (s + k) % 4, L: 0 }); } } return out; },
    rolet(c, p) { const { t0, t1, z0, z1 } = c.O, y = (z1 - z0) * p.yop / 100, a = t0 - 45, b = t1 + 45, out = [quti(a, b, z1 - 8, Math.min(c.h - 5, z1 + 175), 0, 150, p.rang)]; if (y > 40) out.push(quti(a, b, z1 - y, z1, 30, 52, p.rang, 0, { q: { t: 'reyka' } })); [[a, a + 34], [b - 34, b]].forEach(([p0, p1]) => out.push(quti(p0, p1, z0, z1, 12, 60, 'rom'))); return out; } };
  // uchburchak oyna: atrofida bir xil enli rom, ichida shisha
  function romli(P, e) { const u = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), [A, B, C] = P, a = u(B, C), b = u(A, C), c = u(A, B), s = (a + b + c) / 2, r = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c))) / s, G = [0, 1, 2].map(i => (a * A[i] + b * B[i] + c * C[i]) / (2 * s)), k = Math.max(.1, 1 - e / r), I = P.map(q => q.map((v, i) => G[i] + (v - G[i]) * k)); return [0, 1, 2].map(i => ({ P: [P[i], P[(i + 1) % 3], I[(i + 1) % 3], I[i]], r: 'rom', L: 1 })).concat([{ P: I, r: 'shisha', L: 0 }]); }
  // balkon hajmi: plita, oynali toʻsiq (old va yon), tutqich
  const balkonJism = (t0, t1, d, bal) => { const n = Math.max(1, Math.round((t1 - t0) / 1200)), J = [quti(t0 - 40, t1 + 40, -180, 0, 0, d, 'plita'), quti(t1 - 25, t1, 0, bal - 60, 0, d - 25, 'tosiq'), quti(t0, t0 + 25, 0, bal - 60, 0, d - 25, 'tosiq'), quti(t0, t1, 0, bal - 60, d - 25, d, 'tosiq')]; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0 - 30) * i / n; J.push(quti(t, t + 30, 0, bal, d - 30, d + 5, 'rom')); } J.push(quti(t0, t1, bal - 45, bal, d - 45, d + 10, 'rom'), quti(t1 - 45, t1 + 5, bal - 45, bal, 0, d - 45, 'rom')); return J; };
  // Bitta jismlar ro‘yxatidan reja, fasad va 3D olinadi.
  for (const [id] of QOSHIMCHA) SHAKL[id] = (c, { d, rang: r }) => {
    const J = [], a = c.x0, b = c.x1, m = (a + b) / 2, h = c.h;
    const box = (l, u, z, t, y, v, color = r) => {
      if (u > l && t > z && v > y) J.push(quti(l, u, z, t, y, v, color));
    };
    if (id === 'dz-blok' || id === 'dz-burchak' || id === 'kr-tambur') {
      if (!c.O) return J;
      const kir = id === 'kr-tambur', bur = id === 'dz-burchak';
      const l = bur && c.o === 1 ? a : Math.max(a, c.O.t0 - 120);
      const u = bur && c.o !== 1 ? b : Math.min(b, c.O.t1 + 120);
      const z = kir ? 0 : Math.max(0,c.O.z0 - 60), t = Math.min(h - 100, c.O.z1 + 80);
      box(l,u,t,t+100,0,d);
      box(l,u,z-75,z,0,d,'plita');
      for (const x of [l,u-55]) {
        box(x,x+55,z,t,0,d-55,bur || kir ? 'shisha' : r);
        box(x,x+55,z,t,d-55,d);
      }
      box(l+55,u-55,z,t,d-45,d-25,'shisha');
      const mid = (l+u)/2;
      if (kir) {
        for (const x of [mid-480,mid+440]) box(x,x+40,z,t,d-60,d);
        box(mid-80,mid-48,850,1280,d-22,d);
      } else {
        box(mid-24,mid+24,z,t,d-55,d);
        if (!bur) box(l,u,t-400,t-360,d-55,d);
      }
    } else if (id === 'kr-peshlavha') {
      const top = h - 120, low = Math.max(top-550,(c.O?.z1 || 0)+40);
      box(a+40,b-40,Math.min(low,top-120),top,0,d);
      box(a+80,b-80,top-80,top-40,d-10,d,'oq');
    } else if (id === 'kr-hovlicha') {
      box(a,b,-80,0,0,d,'plita');
      box(a,b,0,450,d-380,d,r);
      box(a+35,b-35,450,610,d-345,d-35,'yashil');
      for (const x of [a,b-55]) box(x,x+55,0,750,0,d-380);
    } else if (id === 'bk-galereya') {
      box(a,b,-160,0,0,d,'plita');
      box(a,b,0,980,d-40,d,'tosiq');
      box(a,b,980,1040,d-55,d);
      for (const x of [a,b-40]) box(x,x+40,0,980,d-55,d);
    } else if (id === 'zn-tashqi') {
      // Ikkita qarama-qarshi marsh va oraliq maydoncha.
      const en = Math.min(800,(b-a)*.22), n = Math.max(6,Math.round(h/360));
      box(a,a+en,h/2-140,h/2,0,d,'plita');
      box(b-en,b,-140,0,0,d,'plita');
      box(b-en,b,h-140,h,0,d,'plita');
      const q = (b-a-2*en)/n;
      for(let i=0;i<n;i++){
        const x=a+en+i*q, z=h/2*(i+1)/n;
        box(x,x+q,h/2-z-80,h/2-z+h/(2*n),0,d/2-20);
        box(x,x+q,h/2+z-h/(2*n)-80,h/2+z,d/2+20,d);
        box(x,x+30,h/2+z,h/2+z+950,d-35,d);
        box(x,x+30,h/2-z+h/(2*n),h/2-z+h/(2*n)+950,d/2-55,d/2-20);
        box(x,x+q,h/2-z+900,h/2-z+h/(2*n)+950,d/2-60,d/2-20);
        box(x,x+q,h/2+z+900,h/2+z+950,d-40,d);
      }
    } else {
      const amfi=id==='zn-amfi', n=amfi ? 4 : 5, step=d/(amfi?n:n+2);
      for(let i=0;i<n;i++){
        const inset=amfi?(n-i-1)*(b-a)*.055:80;
        box(a+inset,b-inset,0,(n-i)*(amfi?340:150),i?d-(n-i)*step:0,d-(n-i-1)*step,amfi?'yogoch':r);
      }
    }
    return J;
  };
  function jism(e, c) { const p = Object.assign({}, e.p, { [TUR[e.t].jonli]: e.qiymat }), J = SHAKL[e.t](c, p, e.J || (() => e.qiymat)); return J; }
  const nuqtalar = j => j.s === 'z' ? j.P.flatMap(([t, v]) => j.z.map(z => [t, z, v])) : j.s === 't' ? j.P.flatMap(([v, z]) => j.t.map(t => [t, z, v])) : j.P;
  const chiqqan = J => J.reduce((m, j) => Math.max(m, ...nuqtalar(j).map(q => q[2])), 0); // devor yuzidan eng uzoq nuqta

  /* ---------- soya: 45° yorugʻlik chapdan, tepadan, olddan. Soya uzunligi chiqishga teng, shuning uchun fasadda chuqurlik oʻlchanadi ---------- */
  function qobiq(P) { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const k = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), yarim = Q => { const R = []; Q.forEach(p => { while (R.length > 1 && k(R[R.length - 2], R[R.length - 1], p) <= 1e-6) R.pop(); R.push(p); }); R.pop(); return R; }; return yarim(P).concat(yarim(P.reverse())); }
  function kes(P, [x0, x1, y0, y1]) { [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]].forEach(([i, c, z]) => { const R = [], ich = p => (p[i] - c) * z >= 0; P.forEach((p, j) => { const q = P[(j + 1) % P.length], a = ich(p), b = ich(q); if (a) R.push(p); if (a !== b) { const s = (c - p[i]) / (q[i] - p[i]); R.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]); } }); P = R; }); return P; } // toʻrtburchak ichida qoladigan qismi
  function soya(e, c, J) { // devorga tushadigan soyalar, (t, z) koʻpburchaklar
    if (e.t === 'qirrali') { const d = chiqqan(J), { x0, x1, h, O } = c, R = [[[x1, 0], [x1, h], [x1 + d, h - d], [x1 + d, -d]], [[x0, 0], [x1, 0], [x1 + d, -d], [x0 + d, -d]]]; if (O) { const a = d - (O.t0 - x0), b = d - (h - O.z1); if (a > 20) R.push([[O.t0, O.z0], [O.t0 + a, O.z0], [O.t0 + a, O.z1], [O.t0, O.z1]]); if (b > 20) R.push([[O.t0, O.z1 - b], [O.t1, O.z1 - b], [O.t1, O.z1], [O.t0, O.z1]]); } return R; }
    return J.filter(j => j.L === 0 || e.t !== 'erker').map(j => qobiq(nuqtalar(j).map(([t, z, v]) => [t + v, z - v]))); }

  /* ---------- koʻrinadigan yuzalar: rakurs [a, b] — chuqurlikning ekrandagi siljishi (0, 0 — tekis fasad) ---------- */
  const NUR = [-.5, .72, .48], birlik = n => { const l = Math.hypot(...n) || 1; return n.map(v => v / l); };
  function yuzalar(j, [a, b]) { // → [{ P: [[x, z], …], f — yorugʻlik (1 — old yuza), v — yaqinligi, old — fasadga parallel yuza }]
    const K = [a, b, 1], X = ([t, z, v]) => [t - a * v, z - b * v], out = [], yoz = (N, P) => { const n = birlik(N), k = n[0] * K[0] + n[1] * K[1] + n[2]; if (k < 1e-3) return; const s = n[0] * NUR[0] + n[1] * NUR[1] + n[2] * NUR[2], f = s < 0 ? .62 + .08 * s : s < .48 ? .62 + .38 * s / .48 : 1 + .2 * (s - .48), m = P.reduce((q, p) => q + p[0] * a + p[1] * b + p[2], 0) / P.length; out.push({ P: P.map(X), f: Math.round(f * 25) / 25, v: m, old: n[2] > .98 }); };
    if (j.s === 'y') { const [p, q, r] = j.P, A = q.map((v, i) => v - p[i]), B = r.map((v, i) => v - p[i]); let N = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; if (j.yon) N = Math.abs(j.yon) === 2 ? [0, j.yon / 2, 0] : [j.yon, 0, 0]; else if (N[2] < 0) N = N.map(v => -v); yoz(N, j.P); return out; }
    const P = j.P, yuz = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0), z = yuz > 0 ? 1 : -1;
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], n = [(q[1] - p[1]) * z, -(q[0] - p[0]) * z]; if (j.s === 'z') yoz([n[0], 0, n[1]], [[p[0], j.z[0], p[1]], [q[0], j.z[0], q[1]], [q[0], j.z[1], q[1]], [p[0], j.z[1], p[1]]]); else yoz([0, n[1], n[0]], [[j.t[0], p[1], p[0]], [j.t[0], q[1], q[0]], [j.t[1], q[1], q[0]], [j.t[1], p[1], p[0]]]); });
    if (j.s === 'z') yoz([0, 1, 0], P.map(([t, v]) => [t, j.z[1], v])); else yoz([1, 0, 0], P.map(([v, z]) => [j.t[1], z, v])); return out; }

  /* ---------- qirqimlar ---------- */
  function rejada(j, zc) { // yotiq qirqim: { P, kesik } — kesik: qirqilgan, aks holda pastda koʻrinib turadi (chet) yoki tepada (tepada)
    if (j.s === 'z') return { P: j.P, kesik: j.z[0] <= zc && j.z[1] >= zc, tepada: j.z[0] > zc }; if (j.s === 't') { const v = j.P.map(p => p[0]), z = j.P.map(p => p[1]), a = Math.min(...v), b = Math.max(...v); return { P: [[j.t[0], a], [j.t[1], a], [j.t[1], b], [j.t[0], b]], kesik: false, tepada: Math.min(...z) > zc }; }
    const K = []; j.P.forEach((p, i) => { const q = j.P[(i + 1) % j.P.length]; if ((p[1] - zc) * (q[1] - zc) < 0) { const s = (zc - p[1]) / (q[1] - p[1]); K.push([p[0] + (q[0] - p[0]) * s, p[2] + (q[2] - p[2]) * s]); } }); return K.length === 2 ? { P: K, chiziq: true, kesik: true } : null; }
  function kesimda(j, tc) { // tik qirqim, fasadga koʻndalang: [[v, z], …]
    if (j.s === 't') return tc > j.t[0] && tc < j.t[1] ? { P: j.P, kesik: true } : null; if (j.s === 'y') { const K = []; j.P.forEach((p, i) => { const q = j.P[(i + 1) % j.P.length]; if ((p[0] - tc) * (q[0] - tc) < 0) { const s = (tc - p[0]) / (q[0] - p[0]); K.push([p[2] + (q[2] - p[2]) * s, p[1] + (q[1] - p[1]) * s]); } }); return K.length === 2 ? { P: K, chiziq: true, kesik: true } : null; }
    const V = []; j.P.forEach((p, i) => { const q = j.P[(i + 1) % j.P.length]; if ((p[0] - tc) * (q[0] - tc) < 0) V.push(p[1] + (q[1] - p[1]) * (tc - p[0]) / (q[0] - p[0])); }); if (V.length < 2) return null; const a = Math.min(...V), b = Math.max(...V); return { P: [[a, j.z[0]], [b, j.z[0]], [b, j.z[1]], [a, j.z[1]]], kesik: true }; }

  /* ---------- tayyor fasadlar: butun fasadga bitta amalda qoʻyiladi ---------- */
  const yuqori = (t, n, p) => ({ q: [2, null], t, n, p }), hamma = (t, n, p) => ({ q: [1, null], t, n, p });
  const USLUB = [
    { id: 'tolqin', nom: 'Toʻlqin qutilar', L: [yuqori('quti', { t: 'tolqin', a: 150, z: 850 }, { rang: 'toq' })] },
    { id: 'qovurga', nom: 'Burilgan qovurgʻalar', L: [yuqori('qovurga', { t: 'tolqin', a: 0, z: 65 }, { rang: 'sopol', oraliq: 400 })] },
    { id: 'erker', nom: 'Shaxmat erkerlar', L: [yuqori('erker', { t: 'shaxmat', a: 0, z: 900 }, { shakl: 'trapetsiya', rang: 'oq' })] },
    { id: 'panjara', nom: 'Naqshli parda', L: [yuqori('panjara', { t: 'nuqta', a: 25, z: 75, x: .5, y: .55 }, { shakl: 'yulduz', rang: 'oq' })] },
    { id: 'darcha', nom: 'Erkin darchalar', L: [yuqori('darcha', { t: 'tasodif', a: 0, z: 100 }, { rang: 'yogoch' })] },
    { id: 'qirra', nom: 'Qirrali devor', L: [yuqori('qirrali', { t: 'nuqta', a: 100, z: 600, x: .25, y: .8 }, { rang: 'oq' })] },
    { id: 'lamel', nom: 'Buriluvchi lamellar', L: [yuqori('lamel', { t: 'tolqin', a: 5, z: 80 }, { rang: 'yogoch' })] },
    { id: 'aralash', nom: 'Vitrina va qutilar', L: [{ q: [1, 1], t: 'quti', p: { d: 300, rang: 'yogoch' } }, yuqori('quti', { t: 'tasodif', a: 100, z: 700 }, { rang: 'yogoch' })] }];
  return { TUGUN, RANG, TUR, NAQSH, NOLGA, USLUB, qiymat, yaxlit, jism, balkonJism, quti, nuqtalar, chiqqan, soya, kes, yuzalar, rejada, kesimda };
})();
