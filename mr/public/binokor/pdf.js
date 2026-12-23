/* Varaqlarni bitta PDF faylga yigʻadi. Har varaq oʻz oʻlchamidagi bet boʻladi (A1 — 841 × 594 mm), shuning uchun 1:100 chizma qogʻozda ham 1:100 chiqadi.
   Chizmani brauzerning oʻzi 200 dpi rasmga aylantiradi, shrift va shtrix ekrandagidek chiqadi. Juda katta kanvasni telefon koʻtarmaydi, shuning uchun varaq tik boʻlaklarga boʻlinadi. */
'use strict';
const PD = (() => {
  const DPI = 200, MAYDON = 15e6, OGIRLIK = [400, 600, 700], NS = 'http://www.w3.org/2000/svg', K = DPI / 25.4 / 2, P = 72 / 25.4 / 2; // varaqning bir birligi 0,5 mm: K — piksel, P — punkt
  const kut = t => new Promise(r => setTimeout(r, t)), baytlar = s => Uint8Array.from(s, c => c.charCodeAt(0)), son = v => (Math.round(v * 1000) / 1000).toString();
  const b64 = B => { let s = ''; for (let i = 0; i < B.length; i += 8190) s += btoa(String.fromCharCode(...B.subarray(i, i + 8190))); return s; };
  let shrift = null; // rasm ichidagi SVG sahifaning shriftini koʻrmaydi, shuning uchun u rasmning oʻziga joylanadi
  const shriftlar = () => shrift || (shrift = Promise.all(OGIRLIK.map(async o => { const r = await fetch(`binokor/shrift/archivo-${o}.woff2`); if (!r.ok) throw new Error('shrift'); return `@font-face{font-family:Archivo;font-weight:${o};src:url(data:font/woff2;base64,${b64(new Uint8Array(await r.arrayBuffer()))}) format("woff2")}`; })).then(L => L.join(''), () => { shrift = null; return ''; }));
  async function bolak(svg, H, x, w, css) { // varaqning tik boʻlagi: x — boshi, w — eni (piksel)
    const h = Math.round(H * K), e = svg.cloneNode(true), st = document.createElementNS(NS, 'style'); Object.entries({ xmlns: NS, width: w, height: h, viewBox: `${x / K} 0 ${w / K} ${H}`, preserveAspectRatio: 'none' }).forEach(([k, v]) => e.setAttribute(k, v)); st.textContent = css; e.prepend(st);
    const u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(e)], { type: 'image/svg+xml' })), c = document.createElement('canvas');
    try { const r = new Image(); await new Promise((ok, yoq) => { r.onload = ok; r.onerror = () => yoq(new Error('Varaqni rasmga aylantirib boʻlmadi')); r.src = u; }); await kut(40); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(r, 0, 0, w, h);
      const b = await new Promise((ok, yoq) => c.toBlob(z => z ? ok(z) : yoq(new Error('Qurilmaning xotirasi yetmadi')), 'image/jpeg', .93)); return new Uint8Array(await b.arrayBuffer()); } finally { URL.revokeObjectURL(u); c.width = c.height = 0; } }
  // L — [{ svg, W, H }]; holat(i, jami) — qaysi varaq tayyorlanayotgani
  async function yigish(L, nom, holat) { const css = await shriftlar(), Q = [], joy = [], bet = []; let uz = 0, n = 3;
    const yoz = (...A) => A.forEach(a => { const b = typeof a === 'string' ? baytlar(a) : a; Q.push(b); uz += b.length; }), narsa = (i, ...A) => { joy[i] = uz; yoz(`${i} 0 obj\n`, ...A, '\nendobj\n'); }; yoz('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n');
    for (let i = 0; i < L.length; i++) { const { svg, W, H } = L[i], w = Math.round(W * K), h = Math.round(H * K), en = Math.floor(MAYDON / h), R = []; if (holat) holat(i + 1, L.length); await kut(20);
      for (let x = 0; x < w; x += en) { const e = Math.min(en + 2, w - x), b = await bolak(svg, H, x, e, css); narsa(++n, `<< /Type /XObject /Subtype /Image /Width ${e} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.length} >>\nstream\n`, b, '\nendstream'); R.push([n, x, e]); await kut(0); } // boʻlaklar 2 piksel ustma-ust tushadi, orasida oq chiziq qolmaydi
      const s = R.map(([, x, e], j) => `q ${son(e / K * P)} 0 0 ${son(H * P)} ${son(x / K * P)} 0 cm /R${j} Do Q`).join('\n'); narsa(++n, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); narsa(++n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${son(W * P)} ${son(H * P)}] /Resources << /XObject << ${R.map(([id], j) => `/R${j} ${id} 0 R`).join(' ')} >> >> /Contents ${n - 1} 0 R >>`); bet.push(n); }
    narsa(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>'); narsa(2, `<< /Type /Pages /Kids [${bet.map(b => b + ' 0 R').join(' ')}] /Count ${bet.length} >>`); narsa(3, `<< /Title <FEFF${[...nom].map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}> /Producer (Binokor) >>`);
    const x0 = uz; yoz(`xref\n0 ${n + 1}\n0000000000 65535 f \n${joy.slice(1).map(j => String(j).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${n + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x0}\n%%EOF\n`); return new Blob(Q, { type: 'application/pdf' }); }
  return { yigish };
})();
