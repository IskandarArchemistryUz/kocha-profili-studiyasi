/* Bosh sahifa (17.12, egasi: «sinov sahifasida juda chiroyli, saytda bunaqa emas»): «tirik» xizmat kartalari — 2-versiya.
   07.12 dagi 1-versiya motivni 6 px nuqta toʻriga rastrlardi: qoʻpol koʻrinardi, fondagi nuqtalar bilan qoʻshilib ketardi va faqat sichqoncha ustida jonlanardi.
   Endi har karta maydoni (.xf) ramka ichida toʻliq, tiniq vektor bilan chiziladi; doim sekin harakatda, kursorga javob beradi:
   mr — nuqtali toʻr va daha · ks — strelkali oqim · joy — gorizontallar · bog — daraxt tojlari va yoʻlak · ys — gorizontallar va suv sathi ·
   chz — varaq, reja qaytadan chiziladi · dk — fasad, derazalar, peshlavha · ren — zarralar binoga yigʻiladi.
   Faqat koʻrinib turgan kartalar chiziladi; harakat kamaytirilgan rejimda — bitta statik kadr; sensorli ekranda — karta toʻliq koʻringanda harakatlanadi. */
(function () {
  const els = [].slice.call(document.querySelectorAll('.st .xk[data-m]'));
  if (window.XIZMAT || !els.length || !document.createElement('canvas').getContext) return;
  const mm = q => !!(window.matchMedia && matchMedia(q).matches);
  const still = mm('(prefers-reduced-motion: reduce)'), touch = mm('(hover: none)');
  const rng = s0 => { let s1 = s0; return () => (s1 = (s1 * 16807) % 2147483647) / 2147483647; };
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smt = v => { v = cl(v); return v * v * (3 - 2 * v); }, lerp = (a, b, t) => a + (b - a) * t;
  /** marching squares: F (nx×ny, qadam s) dan lv sathidagi chiziqlar */
  function iso(c, F, nx, ny, s, lv) {
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = F[j * nx + i], b = F[j * nx + i + 1], cc = F[(j + 1) * nx + i + 1], d = F[(j + 1) * nx + i], P = [], X = i * s, Y = j * s;
      const e = (p, q, x0, y0, x1, y1) => { if ((p < lv) !== (q < lv)) { const u = (lv - p) / (q - p); P.push(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u); } };
      e(a, b, X, Y, X + s, Y); e(b, cc, X + s, Y, X + s, Y + s); e(cc, d, X + s, Y + s, X, Y + s); e(d, a, X, Y + s, X, Y);
      for (let k = 0; k + 3 < P.length; k += 4) { c.moveTo(P[k], P[k + 1]); c.lineTo(P[k + 2], P[k + 3]); }
    }
  }
  const FX = {
    mr(c, w, h, t, mx, my, A) {   // nuqtali toʻr; perimetral daha — toʻqroq, qavatlari «nafas oladi»; kursor atrofida yoyiladi
      const z = w > 480 ? 1.5 : 1, s = 11 * z, x0 = w * .24, x1 = w * .76, y0 = h * .18, y1 = h * .82, ix0 = w * .38, ix1 = w * .62, iy0 = h * .38, iy1 = h * .62;
      for (let y = s / 2; y < h; y += s) for (let x = s / 2; x < w; x += s) {
        const inB = x > x0 && x < x1 && y > y0 && y < y1 && !(x > ix0 && x < ix1 && y > iy0 && y < iy1), dx = x - mx, dy = y - my, d = Math.hypot(dx, dy) || 1, k = Math.exp(-d * d / 3200);
        c.fillStyle = A(inB ? 0.85 : 0.16 + 0.4 * k); c.beginPath(); c.arc(x + dx / d * k * 9, y + dy / d * k * 9, ((inB ? 1.8 + 0.35 * Math.sin(t * 1.3 + (x + y) * 0.03) : 1.1) + k * 1.6) * z, 0, 7); c.fill();
      }
    },
    ks(c, w, h, t, mx, my, A) {   // strelkali oqim: chapdan oʻngga, kursor atrofida aylanib oʻtadi
      const z = w > 480 ? 1.7 : 1, s = 18 * z, a2 = 1600 * z * z * z; c.lineWidth = 1.3 * Math.sqrt(z); c.lineCap = 'round';
      for (let y = s / 2; y < h; y += s) for (let x = s / 2; x < w; x += s) {
        const dx = x - mx, dy = y - my, r2 = dx * dx + dy * dy, inn = r2 < a2 * 0.3, q = inn ? 0 : a2 / (r2 * r2 + 1e-3), u = 1 - q * (dx * dx - dy * dy), v = -q * 2 * dx * dy;
        const m = Math.hypot(u, v) || 1, L = (6 + 3 * Math.min(1.5, m)) * z, ux = u / m, uy = v / m, ph = ((x * 0.05 - t * 1.4) % 1 + 1) % 1;
        c.strokeStyle = A(inn ? 0.08 : 0.3 + 0.55 * Math.min(1, m / 1.6) * (0.6 + 0.4 * ph));
        c.beginPath(); c.moveTo(x - ux * L / 2, y - uy * L / 2); c.lineTo(x + ux * L / 2, y + uy * L / 2); c.lineTo(x + ux * L / 2 - (ux * 3 - uy * 2.4) * z, y + uy * L / 2 - (uy * 3 + ux * 2.4) * z); c.stroke();
      }
    },
    joy(c, w, h, t, mx, my, A) {   // gorizontallar: relyef + kursor tepaligi
      const s = 8, nx = Math.ceil(w / s) + 1, ny = Math.ceil(h / s) + 1, F = new Float32Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * s, y = j * s; F[j * nx + i] = Math.sin(x * 0.018 + t * 0.2) * 0.6 + Math.cos(y * 0.022 - t * 0.15) * 0.5 + Math.sin((x + y) * 0.01) * 0.4 + 1.6 * Math.exp(-((x - mx) ** 2 + (y - my) ** 2) / 2600); }
      c.lineWidth = 1.1;
      for (let lv = -1.2; lv < 2.6; lv += 0.25) { c.strokeStyle = A(0.35 + 0.5 * cl((lv + 0.5) / 2.5)); c.beginPath(); iso(c, F, nx, ny, s, lv); c.stroke(); }
    },
    bog(c, w, h, t, mx, my, A, o) {   // daraxt tojlari va yoʻlak; shamolda tebranadi, kursordan chetlanadi
      const path = x => h * 0.58 + 18 * Math.sin(x * 0.022 + 0.6);
      if (!o.pre) { const R = rng(7), T = []; for (let y = 12; y < h; y += 24) for (let x = 12; x < w; x += 24) { const px = x + (R() - .5) * 12, py = y + (R() - .5) * 12; if (Math.abs(py - path(px)) < 17 || R() < 0.15) continue; T.push([px, py, 6 + R() * 7, R() * 6.28]); } o.pre = T; }
      c.strokeStyle = A(0.4); c.lineWidth = 1; for (const off of [-7, 7]) { c.beginPath(); for (let x = 0; x <= w; x += 4) { const y = path(x) + off; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      for (const [x, y, r, ph] of o.pre) {
        const dx = x - mx, dy = y - my, d = Math.hypot(dx, dy) || 1, k = Math.exp(-d * d / 2600), sx = Math.sin(t * 1.1 + ph) * 1.4 + dx / d * k * 7, sy = Math.cos(t * 0.9 + ph) * 0.8 + dy / d * k * 7;
        c.beginPath(); c.arc(x + sx, y + sy, r * (1 + 0.06 * Math.sin(t * 1.3 + ph)), 0, 7); c.fillStyle = A(0.12 + 0.15 * k); c.fill(); c.strokeStyle = A(0.75); c.lineWidth = 1.1; c.stroke();
        c.beginPath(); c.arc(x + sx * 0.4, y + sy * 0.4, 1.3, 0, 7); c.fillStyle = A(0.8); c.fill();
      }
    },
    ys(c, w, h, t, mx, my, A, o) {   // gorizontallar va suv sathi: sath sekin koʻtarilib-tushadi, kursor ostida chuqurlik — suv yigʻiladi
      const s = 6, nx = Math.ceil(w / s) + 1, ny = Math.ceil(h / s) + 1, F = new Float32Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * s, y = j * s; F[j * nx + i] = 0.8 * Math.sin(x * 0.016 + 0.4 * Math.sin(y * 0.02)) + 0.6 * Math.cos(y * 0.021 - 0.3) + 0.35 * Math.sin((x - y) * 0.012) - 1.3 * Math.exp(-((x - mx) ** 2 + (y - my) ** 2) / 2600); }
      const L = -0.35 + 0.22 * Math.sin(t * 0.45);
      // suv: past kataklar kichik rastrda, keyin silliq kattalashtiriladi (katakchalar koʻrinmasin)
      const wc = o.wc || (o.wc = document.createElement('canvas')); if (wc.width !== nx || wc.height !== ny) { wc.width = nx; wc.height = ny; }
      const wx = wc.getContext('2d'), id = wx.createImageData(nx, ny), rgb = o.rgb.split(',').map(Number);
      for (let q = 0; q < nx * ny; q++) { const f = F[q]; if (f < L) { id.data[q * 4] = rgb[0]; id.data[q * 4 + 1] = rgb[1]; id.data[q * 4 + 2] = rgb[2]; id.data[q * 4 + 3] = Math.round(cl(0.1 + (L - f) * 0.3, 0, 0.42) * 255); } }
      wx.putImageData(id, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(wc, 0, 0, nx, ny, 0, 0, (nx - 1) * s + s, (ny - 1) * s + s);
      c.lineWidth = 0.9; c.strokeStyle = A(0.45); c.beginPath(); for (let lv = -1.6; lv < 1.8; lv += 0.4) iso(c, F, nx, ny, s, lv); c.stroke();
      c.lineWidth = 1.8; c.strokeStyle = A(0.95); c.beginPath(); iso(c, F, nx, ny, s, L); c.stroke();
    },
    chz(c, w, h, t, mx, my, A, o) {   // varaq: ramka va shtamp turadi, reja qaytadan «bosiladi»; kursor — oʻlcham chiziqlari
      const m = 12, fw = w - 2 * m, fh = h - 2 * m, rect = (x, y, a, b) => [[x, y], [x + a, y], [x + a, y + b], [x, y + b], [x, y]];
      if (!o.pre) {
        const tbw = fw * 0.34, tbh = fh * 0.24, tx = m + fw - 5 - tbw, ty = m + fh - 5 - tbh, px = m + 14, py = m + 14, pw = fw * 0.56, ph = fh - 28, E = [];
        E.push({ p: [[px, py + ph * 0.5], [px + pw, py + ph * 0.5]], lw: 1.6 }, { p: [[px + pw * 0.5, py], [px + pw * 0.5, py + ph]], lw: 1.6 });
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const bx = px + a * pw * 0.5 + 6, by = py + b * ph * 0.5 + 6, bw = pw * 0.5 - 12, bh = ph * 0.5 - 12; E.push({ p: rect(bx, by, bw, bh), lw: 1.1 }, { p: rect(bx + bw * 0.28, by + bh * 0.28, bw * 0.44, bh * 0.44), lw: 0.7 }); }
        E.forEach(e => { e.L = 0; for (let k = 1; k < e.p.length; k++) e.L += Math.hypot(e.p[k][0] - e.p[k - 1][0], e.p[k][1] - e.p[k - 1][1]); });
        o.pre = { E, F: [{ p: rect(m, m, fw, fh), lw: 1.4 }, { p: rect(m + 5, m + 5, fw - 10, fh - 10), lw: 0.8 }, { p: rect(tx, ty, tbw, tbh), lw: 0.9 }, { p: [[tx, ty + tbh * 0.5], [tx + tbw, ty + tbh * 0.5]], lw: 0.7 }, { p: [[tx + tbw * 0.45, ty], [tx + tbw * 0.45, ty + tbh]], lw: 0.7 }] };
      }
      const pl = e => { c.beginPath(); e.p.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
      c.strokeStyle = A(0.85); for (const e of o.pre.F) { c.lineWidth = e.lw; pl(e); }
      const ph = (t % 7) / 7, prog = Math.min(1, ph / 0.7), fade = ph > 0.88 ? 1 - (ph - 0.88) / 0.12 : 1, E = o.pre.E;
      E.forEach((e, i) => { const f = cl((prog - i / E.length * 0.7) / 0.3); if (f <= 0) return; c.setLineDash([e.L * f, e.L + 1]); c.strokeStyle = A(0.15 + 0.7 * fade); c.lineWidth = e.lw; pl(e); });
      c.setLineDash([3, 3]); c.lineWidth = 0.8; c.strokeStyle = A(0.4); const X = cl(mx, m + 5, m + fw - 5), Y = cl(my, m + 5, m + fh - 5);
      c.beginPath(); c.moveTo(m + 5, Y); c.lineTo(m + fw - 5, Y); c.moveTo(X, m + 5); c.lineTo(X, m + fh - 5); c.stroke(); c.setLineDash([]);
      c.fillStyle = A(0.9); c.beginPath(); c.arc(X, Y, 2.2, 0, 7); c.fill();
    },
    dk(c, w, h, t, mx, my, A) {   // fasad: derazalar (kechki chiroqlar), 1-qavat doʻkonlari va peshlavha qatori; kursor ostidagi peshlavha ajraladi
      const bx = w * 0.1, bw = w * 0.8, by = h * 0.1, gy = h - 16, bh = gy - by, fl = 4, gh = bh * 0.3, uh = (bh - gh) / fl, cols = Math.max(3, Math.floor(bw / (w > 480 ? 62 : 30))), cw = bw / cols;
      c.strokeStyle = A(0.9); c.lineWidth = 1.3; c.strokeRect(bx, by, bw, bh); c.beginPath(); c.moveTo(4, gy); c.lineTo(w - 4, gy); c.stroke();
      for (let f = 0; f < fl; f++) for (let k = 0; k < cols; k++) {
        const x = bx + k * cw + cw * 0.28, y = by + f * uh + uh * 0.22, ww = cw * 0.44, wh = uh * 0.56, d = Math.hypot(x + ww / 2 - mx, y + wh / 2 - my);
        const hsh = Math.sin((k * 12.9898 + f * 78.233 + Math.floor(t * 0.6) * 37.7)) * 43758.5453 % 1, lit = Math.max(d < 60 ? 1 - d / 60 : 0, Math.abs(hsh) > 0.8 ? 0.45 : 0);
        c.fillStyle = A(0.08 + 0.6 * lit); c.fillRect(x, y, ww, wh); c.strokeStyle = A(0.6); c.lineWidth = 0.8; c.strokeRect(x, y, ww, wh);
      }
      const sy = by + bh - gh, sbh = gh * 0.2, seg = Math.max(2, Math.floor(cols / 2)), sw = (bw - 12) / seg;
      c.strokeStyle = A(0.8); c.lineWidth = 1; c.beginPath(); c.moveTo(bx, sy); c.lineTo(bx + bw, sy); c.stroke();
      for (let k = 0; k < seg; k++) {
        const x = bx + 6 + k * sw, on = mx > x && mx < x + sw && my > sy - 10 && my < gy + 6;
        c.fillStyle = A(on ? 0.6 : 0.14); c.fillRect(x + 3, sy + 4, sw - 6, sbh); c.strokeStyle = A(0.7); c.strokeRect(x + 3, sy + 4, sw - 6, sbh);
        c.fillStyle = A(0.06); c.fillRect(x + 5, sy + 8 + sbh, sw - 10, gh - sbh - 12); c.strokeStyle = A(0.55); c.strokeRect(x + 5, sy + 8 + sbh, sw - 10, gh - sbh - 12);
        if (on) { const rx = bx + bw + 6; c.strokeStyle = A(0.8); c.beginPath(); c.moveTo(rx, sy + 4); c.lineTo(rx, sy + 4 + sbh); c.moveTo(rx - 3, sy + 4); c.lineTo(rx + 3, sy + 4); c.moveTo(rx - 3, sy + 4 + sbh); c.lineTo(rx + 3, sy + 4 + sbh); c.stroke(); }
      }
    },
    bin(c, w, h, t, mx, my, A, o, on) {   // bino modeli: qavatlar ajralib, ichidagi reja koʻrinadi; kursor balandligi qaysi qavat ochilishini tanlaydi
      const n = 5, X = 6, Y = 4, H = 1.15, s = Math.min(w / 11.6, h / 14.6), cx = w * 0.5 - s * 0.87, cy = h * 0.5 - s * 2.1, P = (x, y, z) => [cx + (x - y) * 0.866 * s, cy + (x + y) * 0.5 * s - z * s];
      const poly = (q, f, lw, a) => { c.beginPath(); q.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (f) { c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill(); c.globalCompositeOperation = 'source-over'; if (f > 0) { c.fillStyle = A(f); c.fill(); } } if (lw) { c.lineWidth = lw; c.strokeStyle = A(a); c.stroke(); } };
      const seg = (L, lw, a) => { c.lineWidth = lw; c.strokeStyle = A(a); c.beginPath(); for (const [x0, y0, x1, y1, z] of L) { c.moveTo(...P(x0, y0, z)); c.lineTo(...P(x1, y1, z)); } c.stroke(); };
      const mo = on ? cl((h * 0.78 - my) / (h * 0.6)) * (n - 1) : (n - 2) * (0.5 + 0.5 * Math.sin(t * 0.5)); o.q = (o.q ?? 2) + (mo - (o.q ?? 2)) * (still ? 1 : 0.1);
      let z = -n * H * 0.5; const g = k => 1.25 * Math.exp(-((k + 0.5 - o.q) ** 2) / 0.55);
      poly([P(-1.4, -1.4, z), P(X + 1.4, -1.4, z), P(X + 1.4, Y + 1.4, z), P(-1.4, Y + 1.4, z)], 0, 0.8, 0.3);
      for (let k = 0; k < n; k++) {
        const b = z, u = z + H * 0.86; z += H + g(k);
        poly([P(0, Y, b), P(X, Y, b), P(X, 0, b), P(X, 0, u), P(0, 0, u), P(0, Y, u)], -1, 0);
        poly([P(0, Y, b), P(X, Y, b), P(X, Y, u), P(0, Y, u)], 0.13, 1.1, 0.8); poly([P(X, Y, b), P(X, 0, b), P(X, 0, u), P(X, Y, u)], 0.22, 1.1, 0.8);
        for (let i = 0; i < 6; i++) { const x = i + 0.22; poly([P(x, Y, b + 0.3), P(x + 0.56, Y, b + 0.3), P(x + 0.56, Y, u - 0.18), P(x, Y, u - 0.18)], 0, 0.8, 0.55); }
        for (let i = 0; i < 4; i++) { const y = i + 0.22; poly([P(X, y, b + 0.3), P(X, y + 0.56, b + 0.3), P(X, y + 0.56, u - 0.18), P(X, y, u - 0.18)], 0, 0.8, 0.55); }
        poly([P(0, 0, u), P(X, 0, u), P(X, Y, u), P(0, Y, u)], 0.04, 1.4, 0.95);
        const m = cl(g(k) / 0.8 + (k === n - 1 ? 0.25 : 0)); if (m > 0.06) { poly([P(0.16, 0.16, u), P(X - 0.16, 0.16, u), P(X - 0.16, Y - 0.16, u), P(0.16, Y - 0.16, u)], 0, 0.8, 0.7 * m); seg([[0.16, 1.6, X - 0.16, 1.6, u], [0.16, 2.4, 2.4, 2.4, u], [3.6, 2.4, X - 0.16, 2.4, u], [2, 0.16, 2, 1.6, u], [4, 0.16, 4, 1.6, u], [2.4, 2.4, 2.4, Y - 0.16, u], [3.6, 2.4, 3.6, Y - 0.16, u], [1.2, 2.4, 1.2, Y - 0.16, u], [4.8, 2.4, 4.8, Y - 0.16, u]], 1, 0.75 * m); }
      }
    },
    ren(c, w, h, t, mx, my, A, o, on) {   // zarralar: tarqoqdan bino siluetiga yigʻiladi (eskiz → tasvir); sichqoncha ustida — toʻliq yigʻiladi
      if (!o.pre) {
        const R = rng(11), s = Math.min(w / 9, h / 7.4), cx = w * 0.5 - s * 0.87, cy = h * 0.5, P = (x, y, z) => [cx + (x - y) * 0.866 * s, cy + (x + y) * 0.5 * s - z * s], T = [];
        for (const [x0, y0, x1, y1, z] of [[0, 0, 3, 2, 3.2], [3, 0, 5, 2, 1.6], [-1.6, 0.4, -0.6, 1.4, 1]]) {
          const v = [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]].map(q => P(...q));
          for (const [a, b] of [[4, 5], [5, 6], [6, 7], [7, 4], [1, 5], [2, 6], [3, 7], [1, 2], [2, 3]]) { const L = Math.hypot(v[b][0] - v[a][0], v[b][1] - v[a][1]), n = Math.max(2, Math.round(L / 4.5)); for (let k = 0; k <= n; k++) T.push([v[a][0] + (v[b][0] - v[a][0]) * k / n, v[a][1] + (v[b][1] - v[a][1]) * k / n]); }
        }
        o.pre = T.map(p => ({ p, s: [R() * w, R() * h], ph: R() * 6.28, k: R() }));
      }
      o.f = (o.f ?? 0.7) + ((on ? 1 : 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.45))) - (o.f ?? 0.7)) * 0.04;   // sukutda koʻproq yigʻilgan, vaqti-vaqti bilan tarqaladi
      for (const q of o.pre) {
        const f = smt((o.f * 1.3 - q.k * 0.3)), sx = q.s[0] + Math.sin(t * 0.7 + q.ph) * 6, sy = q.s[1] + Math.cos(t * 0.6 + q.ph) * 6;
        c.fillStyle = A(0.3 + 0.6 * f); c.beginPath(); c.arc(sx + (q.p[0] - sx) * f, sy + (q.p[1] - sy) * f, 1.2 + 0.6 * f, 0, 7); c.fill();
      }
    }
  };
  /* data-tinch: ish sahifasidagi nusxasi 5 soniya jonlanadi, keyin faqat kursorga javob beradi */
  const yasa = (el, i) => {
    const cv = el.querySelector('.xf canvas'); if (!cv || !FX[el.getAttribute('data-m')]) return null;
    const pr = document.createElement('i'); pr.style.cssText = 'display:none;color:var(--c)'; el.querySelector('.xf').appendChild(pr);
    return { el, m: el.getAttribute('data-m'), cv, pr, t: i * 2.7, umr: 0, tinch: el.hasAttribute('data-tinch'), cur: { x: 0, y: 0, on: false }, vis: false, full: false, a: still ? 1 : 0, dirty: true };
  };
  const K = els.map(yasa).filter(Boolean);
  let dpr = 1, raf = 0, last = 0;
  function theme() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    K.forEach(k => { let c = (getComputedStyle(k.pr).color.match(/[\d.]+/g) || ['20', '20', '20']).slice(0, 3).map(Number);
      if (dark && k.m !== 'mr') c = c.map(v => Math.round(v + (255 - v) * 0.3));
      k.rgb = c.join(','); k.dirty = true; });
  }
  function layout(k) { const r = k.cv.getBoundingClientRect(); k.w = r.width; k.h = r.height; k.cv.width = Math.round(k.w * dpr); k.cv.height = Math.round(k.h * dpr); k.pre = null; k.dirty = true; }
  function draw(k, dt) {
    if (!k.w || !k.h) return;
    const c = k.cv.getContext('2d'), A = a => 'rgba(' + k.rgb + ',' + (a * k.a).toFixed(3) + ')';
    k.t += dt; k.umr += dt;
    k.mx = lerp(k.mx == null ? k.w / 2 : k.mx, k.cur.on ? k.cur.x : k.w * (0.5 + 0.32 * Math.sin(k.t * 0.37)), still ? 1 : 0.12);
    k.my = lerp(k.my == null ? k.h / 2 : k.my, k.cur.on ? k.cur.y : k.h * (0.5 + 0.25 * Math.cos(k.t * 0.29)), still ? 1 : 0.12);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, k.w, k.h); c.lineCap = 'round'; c.lineJoin = 'round'; c.globalAlpha = 1;
    FX[k.m](c, k.w, k.h, k.t, k.mx, k.my, A, k, k.cur.on);
  }
  const live = k => k.vis && !still && (!touch || k.full) && (!k.tinch || k.cur.on || k.umr < 5);
  function tick(ts) {
    raf = 0; const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; let any = false;
    K.forEach(k => {
      if (!k.vis) return;
      if (k.a < 1) k.a = Math.min(1, k.a + dt / 0.8);   // birinchi koʻrinishda sekin paydo boʻladi
      if (live(k) || k.a < 1) { draw(k, live(k) ? dt : 0); any = true; } else if (k.dirty) { k.dirty = false; draw(k, 0); }
    });
    if (any) kick(); else last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function build() { dpr = Math.min(window.devicePixelRatio || 1, 2); theme(); K.forEach(layout); if (still || !('IntersectionObserver' in window)) K.forEach(k => { k.vis = true; }); kick(); }

  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
    es.forEach(en => { const k = K.find(x => x.el.contains(en.target)); if (!k) return; k.vis = en.isIntersecting; k.full = touch && en.intersectionRatio > 0.85; if (k.vis) k.dirty = true; });
    kick();
  }, { threshold: [0, 0.15, 0.85, 1] }) : null;
  const ula = k => {
    if (io) io.observe(k.el.querySelector('.xf'));
    if (still || touch) return;
    const set = e => { const r = k.cv.getBoundingClientRect(); k.cur.x = e.clientX - r.left; k.cur.y = e.clientY - r.top; k.cur.on = true; kick(); };
    k.el.addEventListener('pointermove', set, { passive: true });
    k.el.addEventListener('pointerleave', () => { k.cur.on = false; k.umr = Math.min(k.umr, 4); kick(); });
  };
  K.forEach(ula);
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(build, 150); });
  if (window.MutationObserver) new MutationObserver(() => { theme(); kick(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  build();
  window.XIZMAT = el => { const k = yasa(el, K.length); if (!k) return; for (let i = K.length - 1; i >= 0; i--) if (!K[i].el.isConnected) K.splice(i, 1); K.push(k); theme(); layout(k); if (still || !io) k.vis = true; ula(k); kick(); };
})();
