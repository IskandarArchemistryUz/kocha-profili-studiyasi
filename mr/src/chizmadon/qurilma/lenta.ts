/** Varaq chizgʻichi: chetdan qaralgan albom. Yaqin varaqlar ochiladi, bob boshi balandroq; nuqta — ochiq izoh yoki xato, belgi — koʻrilgan. */
import { h } from '../../ui/dom';
import { barmoq, tebran } from '../../ui/telefon/barmoq';
import { tr } from '../../i18n';
import { bobi, chek, type ChzHost, type Suratlar } from './umumiy';

export interface Lenta { el: HTMLElement; chiz(): void; dispose(): void }
export function lenta(H: ChzHost, S: Suratlar, o: { p(): number; qoy(x: number): void; bor(i: number, ms?: number): void; izohli(k: string): boolean; xato(i: number): boolean; eni?: number; yoyil?: number; sezgir?: number }): Lenta {
  const cv = h('canvas'), el = h('div', { class: 'lnt', role: 'slider', tabindex: 0, 'aria-label': tr('Varaqlar'), 'aria-valuemin': 1 }, cv), c = cv.getContext('2d')!, E = o.eni ?? 58, Y = o.yoyil ?? 1.7, SZ = o.sezgir ?? 24; let W = 0, B = 0, X: number[] = [], ox = -1, raf = 0;
  const olcha = (): void => { W = el.clientWidth; B = el.clientHeight; if (!W) return; const d = Math.min(3, devicePixelRatio || 1); cv.width = W * d; cv.height = B * d; c.setTransform(d, 0, 0, d, 0, 0); };
  function chizH(): void {
    if (!W) olcha(); const n = H.soni(); if (!W || !n) { c.clearRect(0, 0, W, B); return; }
    const p = chek(o.p(), 0, n - 1), Q = getComputedStyle(el), r = (k: string): string => Q.getPropertyValue(k).trim(), ink = r('--ink'), xira = r('--muted'), ok = r('--ok'), xr = r('--bad'), br = r('--brand'), w: number[] = [], x: number[] = [], yer = B - 17; let k = 0, bob = '', oxr = -99;
    for (let i = 0; i < n; i++) { const e = Math.exp(-(((i - p) / Y) ** 2)); w[i] = 1.4 + (E - 1.4) * (e < 0.02 ? 0 : e); x[i] = k + w[i] / 2; k += w[i] + 6.4 + 1.6 * e; }
    const a = Math.floor(p), z = Math.min(n - 1, a + 1), m = x[a] + (x[z] - x[a]) * (p - a); X = x.map(q => W / 2 + q - m); c.clearRect(0, 0, W, B); c.textAlign = 'center'; c.textBaseline = 'top'; c.font = '600 11px "Golos Text",sans-serif';
    for (let i = 0; i < n; i++) {
      const v = H.varaq(i), b = bobi(v), bosh = b !== bob, shu = Math.abs(i - p) < 0.5, px = X[i]; bob = b; if (px < -E || px > W + E) continue;
      const q = (w[i] - 1.4) / (E - 1.4), hh = Math.max(12, (bosh ? 20 : 12) * (1 - q) + (w[i] * Math.min(1, v.h / v.w)) * q), y = yer - hh; c.globalAlpha = chek(Math.min(px, W - px) / 36, 0, 1);
      if (w[i] > 7) { const s = S.ol(i); c.fillStyle = '#fff'; c.fillRect(px - w[i] / 2, y, w[i], hh); if (s) c.drawImage(s.cv, px - w[i] / 2, y, w[i], hh); c.lineWidth = shu ? 2 : 1; c.strokeStyle = shu ? ink : 'rgba(120,118,112,.55)'; c.strokeRect(px - w[i] / 2, y, w[i], hh); }
      else { c.fillStyle = bosh ? ink : xira; c.fillRect(px - 0.7, y, bosh ? 1.6 : 1.2, hh); }
      let t = y - 6; const iz = o.izohli(v.kalit); if (iz) { c.fillStyle = br; c.beginPath(); c.arc(px, t, 3.4, 0, 7); c.fill(); t -= 9; }
      if (o.xato(i)) { c.fillStyle = xr; c.beginPath(); c.arc(px, t, 3.4, 0, 7); c.fill(); } else if (!iz && H.korilgan(v.kalit)) { c.strokeStyle = ok; c.lineWidth = 1.6; c.beginPath(); c.moveTo(px - 3, t); c.lineTo(px - 0.8, t + 2.4); c.lineTo(px + 3.4, t - 2.8); c.stroke(); }
      if (shu || (bosh && Math.abs(i - p) > 2.2 && px - oxr > 17)) { c.fillStyle = shu ? ink : xira; c.fillText(String(i + 1), px, yer + 3); oxr = px; }
    }
    c.globalAlpha = 1; el.setAttribute('aria-valuemax', String(n)); el.setAttribute('aria-valuenow', String(Math.round(p) + 1)); el.setAttribute('aria-valuetext', H.varaq(Math.round(p)).nom);
  }
  const chiz = (): void => { cancelAnimationFrame(raf); raf = requestAnimationFrame(chizH); };
  barmoq(el, {
    bos: () => { o.qoy(o.p()); }, sur: dx => { const t = o.p() - dx / SZ; o.qoy(t); const r = Math.round(t); if (r !== ox) { ox = r; tebran(3); } }, qoy: (vx, _, s) => { if (s) o.bor(Math.round(o.p() - vx * 190 / SZ), 460); },
    teg: q => { let e = 1e9, j = 0; X.forEach((x, i) => { if (Math.abs(x - q.x) < e) { e = Math.abs(x - q.x); j = i; } }); o.bor(j); },
  });
  let ng = 0, nt = 0;   // tugma tez-tez bosilsa ham bosishlar yoʻqolmaydi: hisob harakat boshlangan varaqdan emas, borilayotganidan
  el.addEventListener('keydown', e => { const k = ({ ArrowRight: 1, ArrowLeft: -1, PageDown: 5, PageUp: -5 } as Record<string, number>)[e.key]; if (k) { e.preventDefault(); ng = chek((e.timeStamp - nt < 900 ? ng : Math.round(o.p())) + k, 0, H.soni() - 1); nt = e.timeStamp; o.bor(ng); } });
  const ro = new ResizeObserver(() => { olcha(); chizH(); }); ro.observe(el); const mo = new MutationObserver(chiz); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  return { el, chiz, dispose: () => { ro.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); el.remove(); } };
}
