/**
 * Ochiq avtoturargoh rejasining «real» koʻrinishi (SVG, yuqoridan): asfalt / beton plita / maysali beton panjara, oq razmetka (joyning boʻlak
 * tomoni ochiq), bordyur (hoshiya tosh), burilish burchaklari va avtomobil izi (R 6,2 m), orolcha va tasmalarda daraxt tojlari, strelkalar, nogironlar joylari, kirishda shlagbaum.
 * 09.12.2026 — prototip (egasi koʻrib tanlaydi), keyin varaq va 3D ga koʻchiriladi.
 */
import type { XY } from './geo';
import type { OpenLot, LotCover } from './openlot';

const cen = (q: XY[]): XY => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inside = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

export const COVER_NAME: Record<LotCover, string> = { asfalt: 'Asfalt', beton: 'Beton plita', gazon: 'Maysali beton panjara (joylarda)' };

/** joyning boʻlakka qaragan qirrasi (indeks): qirra oʻrtasidan tashqariga 0,6 m da yoʻl */
export function openEdge(q: XY[], ways: XY[][]): number {
  const c = cen(q); let best = -1, bd = Infinity;
  for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length]; if (dist(a, b) > 3.2) continue;
    const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = dist(m, c) || 1, p: XY = [m[0] + (m[0] - c[0]) / l * 0.6, m[1] + (m[1] - c[1]) / l * 0.6];
    const hit = ways.some(w => inside(p, w)) ? 0 : 1;
    const d = hit; if (d < bd) { bd = d; best = i; }
  }
  return best;
}

export function lotSvg(A: XY[], L: OpenLot, o: { cover: LotCover; title?: string; sub?: string; cars?: boolean; px?: number; blds?: XY[][] }): string {
  const xs = A.map(p => p[0]), ys = A.map(p => p[1]), pad = 6, x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, W = Math.max(...xs) - x0 + pad, H = Math.max(...ys) - y0 + pad;
  const k = o.px ?? Math.min(9, 1400 / W), top = 64, Wp = W * k, Hp = H * k + top + 8;
  const X = (p: XY) => `${((p[0] - x0) * k).toFixed(1)},${((H - (p[1] - y0)) * k + top).toFixed(1)}`;
  const pg = (q: XY[], f: string, st = 'none', sw = 0) => `<polygon points="${q.map(X).join(' ')}" fill="${f}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  const ln = (a: XY, b: XY, c: string, w: number, extra = '') => `<line x1="${X(a).split(',')[0]}" y1="${X(a).split(',')[1]}" x2="${X(b).split(',')[0]}" y2="${X(b).split(',')[1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="butt"${extra}/>`;
  const ASF = '#575b60', ASF2 = '#5e6267', KERB = '#d8d4cb', LAWN = '#d7e5c2', ISL = '#9cc47a', LINE = '#f4f4f0';
  const pave = o.cover === 'beton' ? 'url(#pav)' : ASF, stallF = o.cover === 'gazon' ? 'url(#grs)' : o.cover === 'beton' ? 'url(#pav)' : ASF2;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wp.toFixed(0)}" height="${Hp.toFixed(0)}" font-family="Inter,Arial,sans-serif">`;
  const g = 0.5 * k;
  // maysali beton panjara: beton toʻr (0,5 m katak), kataklarda maysa
  s += `<defs><pattern id="grs" width="${g}" height="${g}" patternUnits="userSpaceOnUse"><rect width="${g}" height="${g}" fill="#bdb9af"/><rect x="${g * 0.2}" y="${g * 0.2}" width="${g * 0.6}" height="${g * 0.6}" rx="${g * 0.12}" fill="#86b35f"/><rect x="${g * 0.3}" y="${g * 0.3}" width="${g * 0.3}" height="${g * 0.25}" rx="${g * 0.08}" fill="#9cc874"/></pattern>`;
  const pv = 0.6 * k;
  s += `<pattern id="pav" width="${pv * 2}" height="${pv}" patternUnits="userSpaceOnUse"><rect width="${pv * 2}" height="${pv}" fill="#c9c4b9"/><path d="M0 0H${pv * 2}M0 ${pv}H${pv * 2}M${pv} 0V${pv}" stroke="#b3ad9f" stroke-width="${Math.max(0.5, k * 0.04)}"/></pattern>`;
  s += `<radialGradient id="crown" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#7fb35a"/><stop offset="0.7" stop-color="#4f8a3a"/><stop offset="1" stop-color="#3d6f2c"/></radialGradient></defs>`;
  s += `<rect width="100%" height="100%" fill="#f3f1ec"/>`;
  // uchastka: maysa
  s += pg(A, LAWN, '#c43c2f', Math.max(1, k * 0.15));
  for (const b of o.blds ?? []) s += pg(b, '#ffffff', '#8a8a8a', 1);
  // yoʻllar (bordyur bilan)
  const ways = [...L.drive, ...L.aisles, L.entry, ...L.turns, ...(L.fillets ?? [])];
  for (const q of ways) s += pg(q, KERB, KERB, k * 0.5);
  for (const q of L.stalls) s += pg(q, KERB, KERB, k * 0.5);
  for (const q of ways) s += pg(q, pave, pave, 0.6);
  for (const q of L.stalls) s += pg(q, stallF, stallF === ASF2 ? ASF2 : 'none', stallF === ASF2 ? 0.6 : 0);
  for (const q of L.fillets ?? []) s += pg(q, pave, 'none');
  // tashqi burchaklar: yoʻl R 6,7 m bilan yumaloq — burchak boʻlagi koʻkalamzor
  for (const q of L.corners ?? []) s += pg(q, LAWN, LAWN, k * 0.5) + `<polyline points="${q.slice(1).map(X).join(' ')}" fill="none" stroke="${KERB}" stroke-width="${k * 0.5}"/>`;
  // orolchalar va tasmalar
  for (const q of [...L.islands, ...L.strips]) s += pg(q, ISL, KERB, k * 0.25);
  // razmetka: joyning boʻlakka qaragan qirrasidan boshqa uch qirrasi (gazonda — beton chegara)
  const lw = Math.max(1, k * 0.12), lc = o.cover === 'gazon' ? '#d9d6cf' : o.cover === 'beton' ? '#ffffff' : LINE;
  L.stalls.forEach(q => { const e = openEdge(q, ways); for (let i = 0; i < q.length; i++) if (i !== e) s += ln(q[i], q[(i + 1) % q.length], lc, o.cover === 'gazon' ? lw * 2 : lw); });
  // nogironlar joylari
  for (const i of L.acc) { const q = L.stalls[i]; s += pg(q, '#2f6fb8', LINE, lw); const c = cen(q); s += `<text x="${X(c).split(',')[0]}" y="${(+X(c).split(',')[1] + k * 0.45).toFixed(1)}" font-size="${(k * 1.3).toFixed(1)}" text-anchor="middle" fill="#fff">♿</text>`; }
  // mashinalar
  if (o.cars) {
    const cols = ['#e9e9e9', '#bfc3c7', '#2b2d31', '#8c1f1f', '#2a4f80', '#9aa0a6', '#f2f2f2', '#3d3f44'];
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    L.stalls.forEach((q, i) => {
      if (L.acc.includes(i) || rnd() > 0.62) return;
      const e = openEdge(q, ways), a = q[(e + 1) % 4], b = q[(e + 2) % 4];   // e+1 → e+2 — uzun qirra (orqaga)
      const c = cen(q), ux = (b[0] - a[0]) / (dist(a, b) || 1), uy = (b[1] - a[1]) / (dist(a, b) || 1), vx = -uy, vy = ux;
      const P = (t: number, w: number): XY => [c[0] + ux * t + vx * w, c[1] + uy * t + vy * w];
      const l2 = 2.25, w2 = 0.9, col = cols[Math.floor(rnd() * cols.length)];
      s += pg([P(-l2, -w2), P(l2, -w2), P(l2, w2), P(-l2, w2)], col, '#1d1d1b', 0.6);
      s += pg([P(-l2 + 1.2, -w2 + 0.15), P(-l2 + 1.9, -w2 + 0.15), P(-l2 + 1.9, w2 - 0.15), P(-l2 + 1.2, w2 - 0.15)], '#33414d');
      s += pg([P(l2 - 1.1, -w2 + 0.18), P(l2 - 0.75, -w2 + 0.18), P(l2 - 0.75, w2 - 0.18), P(l2 - 1.1, w2 - 0.18)], '#33414d');
    });
  }
  // strelkalar
  for (const [a, b] of L.arrows) {
    const ux = (b[0] - a[0]) / (dist(a, b) || 1), uy = (b[1] - a[1]) / (dist(a, b) || 1), h1: XY = [b[0] - ux * 1.1 - uy * 0.7, b[1] - uy * 1.1 + ux * 0.7], h2: XY = [b[0] - ux * 1.1 + uy * 0.7, b[1] - uy * 1.1 - ux * 0.7];
    s += ln(a, b, LINE, lw * 1.6) + `<polyline points="${[h1, b, h2].map(X).join(' ')}" fill="none" stroke="${LINE}" stroke-width="${lw * 1.6}" stroke-linejoin="miter"/>`;
  }
  // kirish: shlagbaum (qizil-oq) va «P»
  { const e = L.entry, a: XY = [(e[0][0] + e[3][0]) / 2, (e[0][1] + e[3][1]) / 2], b: XY = [(e[1][0] + e[2][0]) / 2, (e[1][1] + e[2][1]) / 2];
    const near = dist(a, L.exit) < dist(b, L.exit) ? [e[0], e[3]] : [e[1], e[2]], dx = near[1][0] - near[0][0], dy = near[1][1] - near[0][1];
    for (let t = 0; t < 1; t += 0.2) s += ln([near[0][0] + dx * t, near[0][1] + dy * t], [near[0][0] + dx * (t + 0.1), near[0][1] + dy * (t + 0.1)], '#d23a2e', k * 0.3) + ln([near[0][0] + dx * (t + 0.1), near[0][1] + dy * (t + 0.1)], [near[0][0] + dx * (t + 0.2), near[0][1] + dy * (t + 0.2)], '#ffffff', k * 0.3);
    const [px, py] = X(L.exit).split(',').map(Number); s += `<rect x="${px - k * 1.2}" y="${py - k * 1.2}" width="${k * 2.4}" height="${k * 2.4}" rx="${k * 0.3}" fill="#1f5fb3"/><text x="${px}" y="${py + k * 0.75}" font-size="${(k * 2).toFixed(1)}" font-weight="700" text-anchor="middle" fill="#fff">P</text>`; }
  // daraxtlar (soya + toj)
  for (const t of L.trees) { const [cx, cy] = X(t.p).split(',').map(Number); s += `<circle cx="${cx + k * 0.6}" cy="${cy + k * 0.6}" r="${t.r * k}" fill="#000" opacity="0.13"/>`; }
  for (const t of L.trees) { const [cx, cy] = X(t.p).split(',').map(Number); s += `<circle cx="${cx}" cy="${cy}" r="${t.r * k}" fill="url(#crown)" stroke="#3b6a2b" stroke-width="0.8" opacity="0.93"/>`; }
  // avtomobil tashqi izi R 6,2 m (SHNQ 2.05.07-24, 1-ilova) — tashqi burchaklarda
  let lab = false;
  for (const w of L.sweeps ?? []) {
    s += `<polyline points="${w.map(X).join(' ')}" fill="none" stroke="#f08c1e" stroke-width="${Math.max(1.2, k * 0.16)}" stroke-dasharray="${k * 0.8},${k * 0.5}"/>`;
    if (!lab && w.length > 2) { lab = true; const [mx, my] = X(w[Math.floor(w.length / 2)]).split(',').map(Number); s += `<text x="${mx}" y="${my - 4}" font-size="${Math.max(11, k * 1.4).toFixed(1)}" font-weight="600" fill="#c2650a" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="3">R 6,2</text>`; }
  }
  // sarlavha
  s += `<text x="12" y="26" font-size="20" font-weight="600" fill="#1d1d1b">${o.title ?? ''}</text><text x="12" y="50" font-size="14" fill="#55585c">${o.sub ?? ''}</text>`;
  // masshtab: 10 m
  const sx = Wp - 12 - 10 * k; s += `<rect x="${sx}" y="38" width="${10 * k}" height="5" fill="#1d1d1b"/><text x="${sx + 5 * k}" y="32" font-size="12" text-anchor="middle" fill="#1d1d1b">10 m</text>`;
  return s + '</svg>';
}
