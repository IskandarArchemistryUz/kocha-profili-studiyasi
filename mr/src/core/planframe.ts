import type { XY } from './geo';

const q3 = (v: number) => Math.round(v * 1000) / 1000;
/**
 * Bino oʻqlariga parallel koordinatalar. Koʻcha boʻylab burilgan binoda devorlar geometriya kutubxonasida 1–2 mm li tishlar beradi: hisob
 * sekinlashadi, tor joy va eshik tekshiruvi esa tasodifga bogʻliq boʻlib qoladi (bitta bino burilganda boshqa reja berardi). Shuning uchun pogʻona
 * rejasi (apartments) va seksiyalarga boʻlish (sectionplan decompOnce: T, E, Z) bino oʻqlarida hisoblanadi: bir chiziqdagi devorlar bitta songa
 * keltiriladi, natija (back) asl nuqtalariga qaytariladi.
 * Hisob boshi — binoning oʻz burchagi: kvartaldagi bir xil binolar bir marta hisoblanadi. deg — burilish, ° (azimut = kadrdagi azimut − deg).
 */
export interface PlanFrame { to: (p: XY) => XY; back: (p: XY) => XY; deg: number; /** konstruktiv oʻq: toʻr oʻqlarini 5 sm ga yaxlitlaydi (binoning joyiga bogʻliq) — hisobda oʻq 3 sm gacha yaqin devor chizigʻiga keltiriladi; d — haqiqiy joyigacha surilish */ axis: (l: [XY, XY]) => { l: [XY, XY]; d: XY } }
export function planFrame(main: XY[], rings: XY[][]): PlanFrame {
  let L = 0, a = 0; main.forEach((p, i) => { const q = main[(i + 1) % main.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L + 0.01) { L = l; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
  a -= Math.round(a / (Math.PI / 2)) * Math.PI / 2;
  const c = Math.cos(a), s = Math.sin(a), ox = Math.min(...main.map(p => p[0] * c + p[1] * s)), oy = Math.min(...main.map(p => p[1] * c - p[0] * s)), rot = (p: XY): XY => [p[0] * c + p[1] * s - ox, p[1] * c - p[0] * s - oy], E = 0.004, all = rings.map(r => r.map(rot)), src = new Map<string, XY>();
  const lines = [0, 1].map(k => {
    const v: number[] = [], o: number[] = []; for (const r of all) r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (Math.abs(p[k] - q[k]) < E && Math.abs(p[1 - k] - q[1 - k]) > 0.05) v.push(p[k], q[k]); });
    v.sort((x, y) => x - y); for (let i = 0, j = 0; i < v.length; i++) if (i === v.length - 1 || v[i + 1] - v[i] > E) { o.push(q3((v[j] + v[i]) / 2)); j = i + 1; }
    return o;
  });
  const snap = (x: number, o: number[], e = E): number => { let i = 0, j = o.length; while (i < j) { const m = (i + j) >> 1; if (o[m] < x) i = m + 1; else j = m; } const n = i && (i === o.length || x - o[i - 1] < o[i] - x) ? o[i - 1] : o[i]; return n != null && Math.abs(n - x) <= e ? n : q3(x); };
  return {
    axis: ([p, q]) => { const a = rot(p), b = rot(q), k = Math.abs(a[0] - b[0]) < E ? 0 : Math.abs(a[1] - b[1]) < E ? 1 : -1, at = (r: XY, e: number): XY => [snap(r[0], lines[0], k === 0 ? e : E), snap(r[1], lines[1], k === 1 ? e : E)], u = at(a, 0.03), w = at(a, 0); return { l: [u, at(b, 0.03)], d: k < 0 ? [0, 0] : k ? [0, w[1] - u[1]] : [w[0] - u[0], 0] }; },
    to: p => { const r = rot(p), q: XY = [snap(r[0], lines[0]), snap(r[1], lines[1])], k = q.join(); if (!src.has(k)) src.set(k, p); return q; },
    back: p => { const o = src.get(p.join()); if (o) return [o[0], o[1]]; const x = p[0] + ox, y = p[1] + oy; return [x * c - y * s, x * s + y * c]; },
    deg: a * 180 / Math.PI,
  };
}
