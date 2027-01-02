/**
 * Bitta koʻcha oʻqidagi burilish: ichki bordyur R radiusli yoy, qolgan chetlar unga konsentrik
 * (ShNQ 2.07.01-23, 341-band — chorrahadagi bilan bir xil radius). Hujjatdagi oʻq oʻzgarmaydi, yoy faqat hisob va chizma uchun.
 */
import type { XY } from './geo';
import type { Part } from './profiles';

/** Bundan kichik sinish (12°) yoylanmaydi: qoʻlda yoki OSM dan kelgan egri chiziq shundoq ham silliq */
const MIN_TURN = 12 * Math.PI / 180;
/** Yoydagi qadam (10°) — keyingi tekshiruvlar uni burchak emas, silliq chiziq deb biladi */
const STEP = Math.PI / 18;
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Qisqa boʻgʻinda yoy egallaydigan eng koʻp ulush: erkin uchda deyarli hammasi, tugunda yoki ikki burilish orasida — yarmi */
const FREE = 0.95, SHARED = 0.49;

/** joint — oʻqning boshi va oxiri boshqa koʻchaga ulanganmi (u yerda tutashuv yoyiga ham joy qoldiriladi) */
export function bendAxis(axis: XY[], parts: Part[], R: number, joint: [boolean, boolean]): XY[] {
  let a = axis;
  const closed = a.length >= 4 && dist(a[0], a[a.length - 1]) < 1e-5 && !joint[0] && !joint[1];
  if (closed) {
    // yopiq halqa: eng uzun qirraning oʻrtasidan boshlanadi, shunda birinchi burchak ham yoylanadi
    let k = 0; for (let i = 1; i < a.length - 1; i++) if (dist(a[i], a[i + 1]) > dist(a[k], a[k + 1])) k = i;
    const mid: XY = [(a[k][0] + a[k + 1][0]) / 2, (a[k][1] + a[k + 1][1]) / 2];
    a = [mid, ...a.slice(k + 1, -1), ...a.slice(0, k + 1), mid];
  }
  if (a.length < 3) return axis;
  // qatnov qismining chap va oʻng cheti (oʻqdan)
  let off = -parts.reduce((t, p) => t + p.w, 0) / 2, left = -Infinity, right = Infinity;
  for (const p of parts) { if (/^(qatnov|avtobus|tramvay)$/.test(p.k)) { left = Math.max(left, off + p.w); right = Math.min(right, off); } off += p.w; }
  if (left <= right) return axis;
  const out: XY[] = [a[0]]; let bent = false;
  for (let i = 1; i < a.length - 1; i++) {
    const p = a[i - 1], b = a[i], n = a[i + 1], l = dist(p, b), r = dist(b, n);
    if (Math.min(l, r) < 0.01) { out.push(b); continue; }
    const x = (b[0] - p[0]) / l, y = (b[1] - p[1]) / l, u = (n[0] - b[0]) / r, v = (n[1] - b[1]) / r;
    const ang = Math.atan2(x * v - y * u, x * u + y * v), sg = Math.sign(ang), t = Math.tan(Math.abs(ang) / 2);
    if (Math.abs(ang) < MIN_TURN) { out.push(b); continue; }
    const h = sg > 0 ? left : -right;   // oʻqdan ichki bordyurgacha
    const room = Math.min(l * (i === 1 && (closed || !joint[0]) ? FREE : SHARED), r * (i === a.length - 2 && (closed || !joint[1]) ? FREE : SHARED));
    const rad = Math.min(R + h, room / t);
    if (rad <= h + 0.01) { out.push(b); continue; }   // ichki yoyga joy yoʻq — avvalgidek oʻtkir
    const cx = b[0] - x * rad * t - y * sg * rad, cy = b[1] - y * rad * t + x * sg * rad, g0 = Math.atan2(-x * sg, y * sg), k = Math.ceil(Math.abs(ang) / STEP - 1e-9);
    for (let j = 0; j <= k; j++) { const g = g0 + ang * j / k; out.push([cx + rad * Math.cos(g), cy + rad * Math.sin(g)]); }
    bent = true;
  }
  out.push(a[a.length - 1]);
  return bent ? out : axis;
}
