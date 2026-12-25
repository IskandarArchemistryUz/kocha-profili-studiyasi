/* Binoning toʻliq koʻrinishi uchburchaklarda: Master reja sahnasi uchun (24.12.2026).
   Yengil shakldan (blok.js) farqi: rom, hoshiya, balkon toʻsigʻi, fasad boʻrtmasi, har joyning oʻz qoplama rangi va tomning haqiqiy shakli ham bor.
   Yuzalar Binokorning 3D oynasi (uch.js) chizadiganlarning oʻzi, faqat rasm oʻrnida qoplamaning oʻrtacha rangi turadi. Oyna va hujjatga (window, document) bogʻliq emas: alohida oqimda (ishchi.js) hisoblanadi. */
'use strict';
const TLQ = (() => {
  const TUR = { q: 'd', p: 'd', m: 'm', s: 's', o: 'o', t: 't', n: 't', y: 'y' }, KTUR = { mat: 'd', metall: 'm', shisha: 's', tiniq: 'o' }, SOZ = '#5f7681', XK = new Map(); // SOZ — rangi aytilmagan yuza (3D oynadagi bilan bir xil)
  const rangi = f => f.m === 'q' ? MT.ortacha(f.x) : f.c || SOZ;
  /* yuzaning uchburchaklari: raqamlar P va H ketma-ket qoʻshilgan roʻyxatda */
  function bol(f) { if (!f.H && !(f.U && f.P.length > 4)) return f.P.slice(2).map((_, i) => [0, i + 1, i + 2]); const L = [f.U, ...(f.HU || [])], t = []; let n = f.U.length; for (const h of f.HU || []) { t.push(n); n += h.length; } const I = earcut.default(L.flat(2), t), R = []; for (let i = 0; i < I.length; i += 3) R.push([I[i], I[i + 1], I[i + 2]]); return R; }
  /* yuzalar roʻyxati → tur va rang boʻyicha toʻplamlar: { kalit: { P: [x, z, y, …] mm, N } }. Uchburchak yuzaning oʻz tomoniga qaraydi */
  function toplam(F) { const G = {}; F.forEach(f => { const W = f.H ? f.P.concat(...f.H) : f.P; let x = 0, y = 0, z = 0; f.P.forEach((p, i) => { const q = f.P[(i + 1) % f.P.length]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); });
    const l = Math.hypot(x, y, z); if (l < 1) return; x /= l; y /= l; z /= l; const k = TUR[f.m] + '|' + rangi(f), g = G[k] || (G[k] = { P: [], N: [] });
    bol(f).forEach(([a, b, c]) => { const A = W[a], B = W[b], C = W[c], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]; if (Math.hypot(nx, ny, nz) < 1) return; (nx * x + ny * y + nz * z < 0 ? [A, C, B] : [A, B, C]).forEach(p => { g.P.push(p[0], p[1], p[2]); g.N.push(x, y, z); }); }); }); return G; }
  const eslab = (k, f) => { let r = XK.get(k); if (!r) { if (XK.size > 2000) XK.clear(); XK.set(k, r = toplam(f())); } return r; };

  /* S → [{ t, c, P, N, K }]. t — turi: d — devor va tom, m — metall, s — oyna, o — shaffof, t — teshikli panel, y — koʻkat; c — rangi; P — uchburchak uchlari [x, z, y, …], m; N — tashqi yoʻnalishi;
     K — burchak va chuqurliklarning tabiiy soyasi, 0–255 (faqat fasad konstruktorida). chek — uchburchaklar shundan oshsa, fasad uzoqdan koʻrinadigan yengilroq darajada qayta quriladi (FU.sigdir), eng yengili ham sigʻmasa null */
  function guruhlar(S, chek = Infinity) { const J = new Map(), O = [], orin = (G, I, x0, z0) => O.push([G, I, x0, z0]);
    QB.fasadlar(S).forEach(f => { for (let q = 1; q <= BP.nQ(S); q++) QB.kataklar(S, f, q).forEach(c => { if (!c.uf) orin(eslab('k' + c.kalit, () => QB.yuzalar(c)), c.I, c.x0, c.z0); });
      QB.ustlar(S, f).forEach(u => orin(eslab('u' + u.kalit, () => QB.ustYuz(u)), u.c.I, 0, u.z0)); const U = QB.ustunYuz(S, f); if (U.length) orin(toplam(U), QB.info(S, f, 2), 0, 0); });
    [siqilgan(S, toplam(QB.tom(S).P)), toplam(QB.plitalar(S))].forEach(G => orin(G, null, 0, 0));
    O.forEach(([G]) => Object.keys(G).forEach(k => J.set(k, (J.get(k) || 0) + G[k].P.length)));
    const B = new Map([...J].map(([k, l]) => [k, { P: new Float32Array(l), N: new Float32Array(l), i: 0 }]));
    O.forEach(([G, I, x0, z0]) => { const A = I ? QB.dunyoga(I, [0, 0, 0]) : [0, 0, 0], T = I ? QB.dunyoga(I, [1, 0, 0]) : [1, 0, 0], V = I ? QB.dunyoga(I, [0, 0, 1]) : [0, 0, 1], tx = T[0] - A[0], ty = T[2] - A[2], vx = V[0] - A[0], vy = V[2] - A[2];
      Object.keys(G).forEach(k => { const { P, N } = G[k], b = B.get(k); for (let j = 0; j < P.length; j += 3) { const t = P[j] + x0, v = P[j + 2], i = b.i + j; b.P[i] = (A[0] + tx * t + vx * v) / 1000; b.P[i + 1] = (P[j + 1] + z0) / 1000; b.P[i + 2] = (A[2] + ty * t + vy * v) / 1000; b.N[i] = tx * N[j] + vx * N[j + 2]; b.N[i + 1] = N[j + 1]; b.N[i + 2] = ty * N[j] + vy * N[j + 2]; } b.i += P.length; }); });
    const R = [...B].map(([k, b]) => ({ t: k[0], c: k.slice(2), P: b.P, N: b.N })), fasad = () => (UF.bor(S) ? UF.tashqi(Object.assign({}, S, { uf: Object.assign({}, S.uf) })) : []).map(g => Object.assign({ t: KTUR[g.tur] || 'd', c: g.rang, P: Float32Array.from(g.pos), N: Float32Array.from(g.nor) }, g.soya ? { K: Uint8Array.from(g.soya, v => Math.round(Math.max(0, Math.min(1, v)) * 255)) } : {})); return FU.sigdir(chek, mm => bukilgan(S, R.concat(fasad()), mm)); }
  /* yoysimon bino: tayyor uchburchaklar tasmalarga boʻlinadi (FU.tasma) va har tasma oʻz vatariga koʻchiriladi. Vatar yoydan 3 sm gacha, yengil fasadda (mm) shunga yarasha koʻproq chetlashadi.
     Tasma ichida hamma narsa birga koʻchadi, shuning uchun boʻrtma va chuqurliklar asl oʻlchamida qoladi. Halqa muntazam koʻpburchak boʻlib yopiladi */
  // halqada ikki uch tutashadi: chok ustidagi parapet siqilib yoʻqoladi, tom uzluksiz boʻlib qoladi (3D oynadagidek, 95 mm)
  function siqilgan(S, G) { const E = EG.ber(S); if (E && E.hq) Object.values(G).forEach(({ P }) => { for (let i = 0; i < P.length; i += 3) if (P[i] <= E.hq[0] + 95) P[i] = E.hq[0]; else if (P[i] >= E.hq[1] - 95) P[i] = E.hq[1]; }); return G; }
  function bukilgan(S, R, mm) { const E0 = EG.ber(S); if (!E0) return R; const xm = E0.xm, q0 = Math.sqrt(8 * E0.R * Math.max(30, mm / 5)), yarim = E0.hq ? (E0.hq[1] - E0.hq[0]) / 2 : 0, n = yarim ? Math.ceil(yarim / q0) : Infinity, q = yarim ? yarim / n : q0;
    const E = Object.assign({}, E0, { qadam: Infinity, buk: (x, y) => { const k = Math.floor((x - xm) / q), t = (x - xm) / q - k, a = E0.buk(xm + k * q, y), b = E0.buk(xm + (k + 1) * q, y); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; } });
    return FU.tasma(R.map(g => Object.assign({ pos: g.P, nor: g.N }, g.K ? { soya: g.K } : {})), xm / 1000, q / 1000, n).map((g, i) => { const u = EG.uch(E, g, null); return Object.assign({}, R[i], { P: u.pos, N: u.nor }, u.soya ? { K: Uint8Array.from(u.soya, Math.round) } : {}); }).filter(g => g.P.length); }
  return { guruhlar };
})();
