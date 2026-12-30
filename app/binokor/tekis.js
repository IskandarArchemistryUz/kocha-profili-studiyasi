// Tekis sahna: 3D ochilmaydigan qurilmada fasad toʻgʻridan chiziladi. Amallari 3D sahnaniki bilan bir xil, shuning uchun bosish, ushlagichlar va yaqinlashtirish oʻzgarmasdan ishlaydi
const TS = (() => {
  const M = .001, YER = .45, YON = { K: [1, 0, 0, 1], H: [-1, 0, 0, -1], O: [0, -1, 1, 0], C: [0, 1, -1, 0] }, chek = (v, a, b) => Math.min(b, Math.max(a, v)), f2 = v => (Math.round(v * 100) / 100).toString(); // YON — [oʻngga x, y, tashqariga x, y]
  const yoni = (S, f) => QSH.qiyami(f) ? QSH.qarash(S, f) : YON[LSH.qarash(S, f)];
  function yarat(kan) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), g = document.createElementNS(NS, 'g'), yer = document.createElementNS(NS, 'path'); svg.id = 'tekis'; svg.setAttribute('aria-hidden', 'true'); yer.setAttribute('stroke', '#8d8a85'); yer.setAttribute('stroke-width', '1.2'); svg.append(yer, g); kan.after(svg);
    let W = 1, H = 1, K = null, ort = null, eng = { x0: 0, x1: 1, z0: 0, z1: 1, h: 1, t: 1 }, muz = null, bor = {}, chizildi = () => {}, navbat = false;
    const markaz = () => [(eng.x0 + eng.x1) / 2, (eng.z0 + eng.z1) / 2], enBal = q => [(o => Math.abs(o[0]) * (eng.x1 - eng.x0) + Math.abs(o[1]) * (eng.z1 - eng.z0))(yoni(K, q.f)), eng.t + YER];
    const masshtab = (q = ort) => { const [en, bal] = enBal(q); return Math.max(.1, Math.min((W - q.chap - q.ong) / en, (H - q.tepa - q.past) / bal) * q.m); };
    const X = r => W / 2 + (ort.chap - ort.ong) / 2 + (r - ort.x) * masshtab(), Y = z => H / 2 + (ort.tepa - ort.past) / 2 - (z - (eng.t - YER) / 2 - ort.y) * masshtab(); // metr → ekran
    const sor = () => { if (!navbat) { navbat = true; requestAnimationFrame(() => { navbat = false; joyla(); }); } };
    function joyla() { if (!ort || !K) return; if (bor.K !== K || bor.f !== ort.f) { g.innerHTML = VR.tekis(K, ort.f, !!muz); bor = { K, f: ort.f }; } const b = BP.fasInfo(K, ort.f, 'L2').b, [ox, oz] = yoni(K, ort.f), [cx, cz] = markaz(), k = masshtab(); g.setAttribute('transform', `translate(${f2(X((b.x * M - cx) * ox + (b.y * M - cz) * oz))} ${f2(Y(0))}) scale(${k * M * 10})`); yer.setAttribute('d', `M0 ${f2(Y(-YER))}H${W}`); chizildi(); } // chizmaning bir birligi 10 mm
    function chegarala() { const [en, bal] = enBal(ort), z = 1 - 1 / ort.m; ort.x = chek(ort.x, -en / 2 * z - .01, en / 2 * z + .01); ort.y = chek(ort.y, -bal / 2 * z - .01, bal / 2 * z + .01); }
    return { tekis: true, kesim: () => false, kesimda: () => null, kamera() {}, yaqin() {}, toza() {}, aylan() {}, K: () => ({ a: 0, b: 0, m: 1 }), tomon: () => ort ? ort.f : 'K', tinglash: f => { chizildi = f; }, chegara: () => Object.assign({}, eng),
      chiz(K1) { K = K1; const b = TSD.quti(K), e = { x0: b.xl * M - .2, x1: b.xr * M + .2, z0: b.yl * M - .2, z1: b.yh * M + .2, h: QB.tepaZ(K) * M, t: VR.chegara(K).z * M }; if (muz) muz.yangi = e; else eng = e; joyla(); },
      olcham(w, h) { W = w; H = h; svg.setAttribute('viewBox', `0 0 ${w} ${h}`); joyla(); }, rejim(q) { if (!q) return; ort = Object.assign({ m: 1, x: 0, y: 0, chap: 60, ong: 60, tepa: 40, past: 40 }, q); joyla(); }, ort: () => ort && Object.assign({ k: masshtab() }, ort),
      ortSur(q) { Object.assign(ort, q); ort.m = chek(ort.m, 1, 8); sor(); }, surgi(x0, y0, x1, y1) { const k = masshtab(); ort.x -= (x1 - x0) / k; ort.y += (y1 - y0) / k; chegarala(); sor(); },
      zumla(px, py, q) { const k0 = masshtab(), m = chek(ort.m * q, 1, 10), k1 = k0 * m / ort.m, dx = px - W / 2 - (ort.chap - ort.ong) / 2, dy = H / 2 - py + (ort.tepa - ort.past) / 2; ort.x += dx / k0 - dx / k1; ort.y += dy / k0 - dy / k1; ort.m = m; chegarala(); sor(); },
      muzla(h) { if (h) { if (!muz) muz = { yangi: null }; return; } const y = muz && muz.yangi; muz = null; if (y) { eng = y; chegarala(); sor(); } },
      ekranda([x, z, y]) { const [ox, oz] = yoni(K, ort.f), [cx, cz] = markaz(); return { x: X((x * M - cx) * ox + (y * M - cz) * oz), y: Y(z * M), old: true }; },
      nur(px, py) { const [ox, oz, tx, tz] = yoni(K, ort.f), [cx, cz] = markaz(), k = masshtab(), r = (px - W / 2 - (ort.chap - ort.ong) / 2) / k + ort.x, z = (H / 2 + (ort.tepa - ort.past) / 2 - py) / k + (eng.t - YER) / 2 + ort.y, D = 80; return { O: [cx + ox * r + tx * D, z, cz + oz * r + tz * D].map(v => v / M), D: [-tx, 0, -tz] }; } }; }
  return { yarat };
})();
