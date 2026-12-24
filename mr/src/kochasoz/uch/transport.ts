/**
 * Zamonaviy transport modellari (24.12.2026): avtobus 12 / 18 m, past polli tramvay, sedan, krossover. Oʻzimiz yasagan, brendsiz.
 * Kuzov — silliq qobiq (kuzov.ts), oyna/eshik/chiroq/boʻyoq unga tekis oʻyib tushirilgan. Geometriya bir marta quriladi va keshlanadi.
 * Oʻqlar: +Y tepaga, old +Z, eshiklar oʻng tomonda (−X); nol nuqta — yer sathida, uzunlik markazida.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Qobiq, curve, line, rect, round, uzunKuzov, type Pt, type View } from './kuzov';

/** Uslub — odamlar bilan bir xil (egasi, 24.12): oqish kuzov, toʻq kontur. Rang faqat belgida: jamoat transportida Toshkent yashilidagi qiya chiziqlar (tusi TAXMINIY). */
export const TOSHKENT = { kuzov: '#e9edf2', chiziq: '#86b898', tom: '#f1f3f6' };
const RANG: Record<string, [string, number, number, string?, number?]> = {   // rang, gʻadir-budurlik, metall, nur, kuchi
  kuzov: [TOSHKENT.kuzov, 0.85, 0, TOSHKENT.kuzov, 0.14], chiziq: [TOSHKENT.chiziq, 0.8, 0], tom: [TOSHKENT.tom, 0.85, 0, TOSHKENT.tom, 0.12], oyna: ['#a6b0bc', 0.35, 0.05], ich: ['#8d98a4', 0.6, 0], oychok: ['#cfd5dc', 0.7, 0], rama: ['#c3cad2', 0.7, 0], qora: ['#a3abb7', 0.8, 0], chok: ['#bfc6d0', 0.8, 0], choq: ['#b5bcc6', 0.8, 0],
  plastik: ['#a3abb7', 0.85, 0], soya: ['#6f7883', 1, 0], shina: ['#868f9a', 0.92, 0], disk: ['#e3e8ee', 0.7, 0], disk_ich: ['#b4bcc6', 0.7, 0], garmon: ['#b5bcc6', 0.9, 0],
  chiroq: ['#ffffff', 0.4, 0, '#fffaf0', 0.35], korpus: ['#96a0ac', 0.6, 0], orqa: ['#d09a94', 0.6, 0, '#d09a94', 0.1], sariq: ['#e6cfa2', 0.6, 0, '#e6cfa2', 0.1], tablo: ['#fff1cf', 0.6, 0, '#fff1cf', 0.4], raqam: ['#fbfbf9', 0.7, 0], kulrang: ['#cdd3da', 0.8, 0], taksi: ['#e9c15f', 0.6, 0, '#e9c15f', 0.2],
};
const KON = '#434d58', TASHQI = ['kuzov', 'oyna', 'tom', 'chiziq', 'shina', 'garmon', 'qora'];
const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(n: string): THREE.MeshStandardMaterial {
  let m = mats.get(n);
  if (!m) { const [c, r, me, e, ei] = RANG[n] ?? RANG.qora; m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me }); if (e) { m.emissive.set(e); m.emissiveIntensity = ei!; } m.name = n; m.shadowSide = THREE.DoubleSide; if (n === 'soya') { m.side = THREE.DoubleSide; m.envMapIntensity = 0; } mats.set(n, m); }
  return m;
}
type Geos = Map<string, THREE.BufferGeometry[]>;
const put = (G: Geos, m: string, ...g: THREE.BufferGeometry[]): void => { G.set(m, [...(G.get(m) ?? []), ...g.map(x => { const y = x.index ? x.toNonIndexed() : x.clone(); y.deleteAttribute('uv'); return y; })]); };
const shell = (G: Geos, q: Qobiq, dz = 0): void => q.geo().forEach((g, m) => put(G, m, g.translate(0, 0, dz)));
const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
const rbox = (sx: number, sy: number, sz: number, x: number, y: number, z: number, r = 0.08): THREE.BufferGeometry => new RoundedBoxGeometry(sx, sy, sz, 1, r).translate(x, y, z);

/** Gʻildirak: shina (tashqi yuzasi), chuqur disk. kind: 'yuk' — boltli poʻlat disk, 'yengil' — besh qoʻsh kegay */
function gildirak(G: Geos, x: number, z: number, side: 1 | -1, r: number, w: number, kind: 'yuk' | 'yengil'): void {
  const seg = 22, R = kind === 'yuk' ? r * 0.6 : r * 0.72, T = (g: THREE.BufferGeometry): THREE.BufferGeometry => { g.rotateZ(-Math.PI / 2); if (side < 0) g.rotateY(Math.PI); return g.translate(x, r, z); };
  const lat = (p: Pt[], s = seg): THREE.BufferGeometry => T(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), s));
  put(G, 'shina', lat([[r * 0.93, -w], [r, -w * 0.85], [r, -w * 0.13], [R * 1.14, 0], [R, -w * 0.06]]));
  put(G, 'disk', lat([[R, -w * 0.06], [R * 0.93, -w * 0.08]]));
  if (kind === 'yuk') {
    put(G, 'disk', lat([[R * 0.93, -w * 0.12], [R * 0.8, -w * 0.45], [R * 0.52, -w * 0.4], [R * 0.4, -w * 0.08], [0.0001, -w * 0.05]], 16));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; put(G, 'disk_ich', T(new THREE.CircleGeometry(R * 0.09, 6).rotateX(-Math.PI / 2).translate(Math.cos(a) * R * 0.68, -w * 0.415, Math.sin(a) * R * 0.68))); }
  } else {
    put(G, 'disk_ich', lat([[R * 0.93, -w * 0.12], [R * 0.9, -w * 0.5], [0.0001, -w * 0.5]], 14));
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const a = i / 5 * Math.PI * 2 + s * 0.2, b = i / 5 * Math.PI * 2 + s * 0.09, c = (rr: number, t: number, o: number, y: number): number[] => { const e = o / rr; return [Math.cos(t + e) * rr, y, Math.sin(t + e) * rr]; };
      const o = R * 0.94, n = R * 0.16, y0 = -w * 0.09, y1 = -w * 0.03, yd = -w * 0.3, h = R * 0.062;
      const A = c(o, a, -h, y0), B = c(o, a, h, y0), C = c(n, b, h, y1), D = c(n, b, -h, y1), Bd = c(o, a, h, yd), Cd = c(n, b, h, yd), Ad = c(o, a, -h, yd), Dd = c(n, b, -h, yd);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([A, C, B, A, D, C, B, C, Cd, B, Cd, Bd, A, Dd, D, A, Ad, Dd].flat(), 3)); g.computeVertexNormals(); put(G, 'disk', T(g));
    }
    put(G, 'disk', lat([[R * 0.2, -w * 0.06], [R * 0.17, -w * 0.02], [0.0001, -w * 0.02]], 12));
  }
}
/** Gʻildirak oʻyigʻining ichi (qora) */
function oyiq(G: Geos, W: number, z: number, y: number, r: number, y0: number, dep = 0.55): void {
  const n = 12, p: number[] = [], P = (i: number, x: number): number[] => { const a = i / n * Math.PI; return [x, y + Math.sin(a) * r, z - Math.cos(a) * r]; };
  for (const s of [-1, 1]) { const xo = s * (W / 2 - 0.004), xi = s * (W / 2 - dep); for (let i = 0; i < n; i++) { const a = P(i, xo), b = P(i + 1, xo), c = P(i + 1, xi), d = P(i, xi); p.push(...(s > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d]).flat()); p.push(...(s > 0 ? [d, [xi, y0, z], c] : [d, c, [xi, y0, z]]).flat()); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); put(G, 'soya', g);
}
/** Yoʻnalish raqami: 7 segmentli yozuv, old yuzada */
function raqam(q: Qobiq, view: View, s: string, x: number, y: number, h: number): void {
  const S: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }, w = h * 0.5, t = h * 0.15, d = view === 'old' ? 1 : -1;
  [...s].forEach((c, i) => { const X = x + d * i * (w + t * 1.6), r = (a: number, b: number, e: number, f: number): void => { q.cut(view, rect(X + d * a, b, X + d * e, f), 'tablo', ['ich', 'oyna', 'qora']); };
    const m: Record<string, () => void> = { a: () => r(0, y + h - t, w, y + h), d: () => r(0, y, w, y + t), g: () => r(0, y + (h - t) / 2, w, y + (h + t) / 2), f: () => r(0, y + h / 2, t, y + h), e: () => r(0, y, t, y + h / 2), b: () => r(w - t, y + h / 2, w, y + h), c: () => r(w - t, y, w, y + h / 2) };
    [...S[c]].forEach(k => m[k]()); });
}
const YON: View[] = ['ong', 'chap'];
/** Ikki tavaqali oynali eshik */
function eshik(q: Qobiq, v: View, z: number, w: number, y0: number, y1: number): void {
  q.cut(v, rect(z - w / 2 - 0.05, y0 - 0.04, z + w / 2 + 0.05, y1 + 0.05, 0.06, 1), 'rama');
  for (const s of [-1, 1]) q.cut(v, rect(z + s * w / 4 - w / 4 + 0.03, y0 + 0.03, z + s * w / 4 + w / 4 - 0.03, y1 - 0.01, 0.05, 1), 'oyna', ['rama']);
}
/** Diagonal oq chiziqlar — faqat boʻyalgan yuzaga tushadi */
function chiziqlar(q: Qobiq, v: View, z: number, y0: number, y1: number, ws: number[], lean = 0.62, gap = 0.2): void {
  let u = z; const d = (y1 - y0) * lean; for (const w of ws) { q.cut(v, [[u, y0], [u + w, y0], [u + w - d, y1], [u - d, y1]], 'chiziq', ['kuzov'], 0.12); u += w + gap; }
}

const BW = 2.55, BH = 2.98, BR = 0.485;
function busQobiq(L: number, axles: number[], nose: boolean, tail: boolean): Qobiq {
  return uzunKuzov({ L, W: BW, y0: 0.27, H: BH, ys: [0.42, 0.62, 1.09, 1.6, 2.2, 2.68], ich: y => y > 1.05 ? (y - 1.05) * 0.028 : y < 0.5 ? (0.5 - y) * 0.1 : 0, tomR: 0.2, tomIch: 0.25,
    old: nose ? { len: 0.44, n: 3.3, ta: 1.3, prof: curve([[0.27, 0.07], [0.55, 0], [1.0, 0.015], [1.7, 0.1], [2.68, 0.3], [3, 0.36]]) } : undefined, orqa: tail ? { len: 0.26, n: 4, ta: 1, prof: curve([[0.27, 0.05], [0.6, 0], [1.4, 0.01], [2.7, 0.1], [3, 0.13]]) } : undefined,
    arka: axles.map(z => ({ z, r: BR + 0.075, y: BR })) });
}
/** Avtobus seksiyasi. z — seksiya markaziga nisbatan */
function busSek(G: Geos, L: number, dz: number, axles: number[], o: { nose: boolean; tail: boolean; doors: number[]; str: number; no?: string }): void {
  const h = L / 2, q = busQobiq(L, axles, o.nose, o.tail), za = -h + (o.tail ? 0.34 : 0.1), zb = h - (o.nose ? 0.1 : 0.1), wy0 = 1.14, wy1 = 2.63;
  const v2n = (v: View): number[] => (v === 'ong' ? o.doors : []);
  for (const v of YON) {
    v2n(v).forEach(d => eshik(q, v, d, d < -5 ? 1.02 : 1.2, 0.36, 2.6));
    chiziqlar(q, v, o.str, 0.42, 2.9, [0.62, 0.34, 0.16]);
    q.cut(v, [[-h, 0.2], [h, 0.2], [h, 0.415], [-h, 0.415]], 'plastik', ['kuzov', 'chiziq']);
    // yaxlit tonirovka tasmasi; haydovchi oldida pastga tushadi
    q.cut(v, round([[za, wy0], [zb - (o.nose ? 0.1 : 0), wy0], [zb - (o.nose ? 0.1 : 0), wy1], [za, wy1]], o.tail ? 0.1 : 0.03, 2), 'oyna', ['kuzov', 'chiziq'], 0.2);
    if (o.nose) q.cut(v, [[h - 1.75, wy0 + 0.01], [h - 1.45, 0.92], [h - 0.2, 0.92], [h - 0.2, wy0 + 0.01]], 'oyna', ['kuzov', 'chiziq'], 0.2);
  }
  // oyna choklari va fortochkalar
  for (const v of YON) {
    const n = Math.round((zb - za) / 1.5), st = (zb - za) / n;
    for (let i = 1; i < n; i++) { const z = za + i * st; if (v2n(v).some(d => Math.abs(d - z) < 0.75)) continue; q.cut(v, rect(z - 0.018, wy0, z + 0.018, wy1), 'oychok', ['oyna']); }
    for (let i = 0; i < n; i += 2) { const z = za + (i + 0.5) * st; if (v2n(v).some(d => Math.abs(d - z) < 1.2) || i === n - 1) continue; q.cut(v, line([z - st / 2 + 0.05, 2.28], [z + st / 2 - 0.05, 2.28], 0.022), 'oychok', ['oyna']); }
    // panel choklari, lyuklar
    axles.forEach(a => [-1, 1].forEach(s => q.cut(v, rect(a + s * 0.8 - 0.006, 0.415, a + s * 0.8 + 0.006, wy0 - 0.01), 'chok', ['kuzov'])));
    q.cut(v, rect(-h + 0.3, 0.985, h - 0.3, 0.997), 'chok', ['kuzov']);
  }
  if (o.nose) {
    // old: yaxlit panoramali oyna, qora niqob, LED chiroqlar
    q.cut('old', round([[-1.24, 0.98], [-0.9, 0.86], [0.9, 0.86], [1.24, 0.98], [1.2, 2.86], [-1.2, 2.86]], 0.12, 3), 'oyna', undefined, 0.3);
    q.cut('old', rect(-0.92, 2.5, 0.92, 2.76, 0.05, 2), 'ich', ['oyna'], 0.2);
    raqam(q, 'old', o.no ?? '51', 0.42, 2.55, 0.16);
    q.cut('old', rect(-0.74, 2.6, 0.24, 2.645), 'tablo', ['ich'], 0.2);
    q.cut('old', [[-1.3, 0.2], [1.3, 0.2], [1.3, 0.44], [-1.3, 0.44]], 'plastik', ['kuzov', 'chiziq'], 0.1);
    for (const s of [-1, 1]) {
      q.cut('old', round([[s * 0.62, 0.6], [s * 1.255, 0.66], [s * 1.255, 0.86], [s * 0.72, 0.765]], 0.04, 2), 'korpus', undefined, 0.1);
      q.cut('old', [[s * 0.7, 0.715], [s * 1.25, 0.8], [s * 1.25, 0.835], [s * 0.72, 0.75]], 'chiroq', ['korpus'], 0.1);
      [0.82, 0.98].forEach(x => q.cut('old', round([[s * (x - 0.055), 0.635 + (x - 0.8) * 0.1], [s * (x + 0.055), 0.645 + (x - 0.8) * 0.1], [s * (x + 0.055), 0.715 + (x - 0.8) * 0.16], [s * (x - 0.055), 0.695 + (x - 0.8) * 0.16]], 0.03, 2), 'chiroq', ['korpus'], 0.1));
      q.cut('old', rect(s * 0.86, 0.34, s * 1.08, 0.38), 'chiroq', ['plastik'], 0.1);
    }
    q.cut('old', rect(-0.26, 0.47, 0.26, 0.58), 'raqam', ['kuzov'], 0.2);
    q.cut('old', rect(-0.6, 0.27, 0.6, 0.37, 0.03, 2), 'qora', ['plastik'], 0.1);
  }
  if (o.tail) {
    q.cut('orqa', rect(-0.98, 1.72, 0.98, 2.56, 0.12, 3), 'oyna');
    q.cut('orqa', rect(-0.5, 2.36, 0.5, 2.5, 0.03, 2), 'ich', ['oyna']);
    raqam(q, 'orqa', o.no ?? '51', 0.1, 2.375, 0.11);
    q.cut('orqa', rect(-0.86, 0.72, 0.86, 1.52, 0.06, 2), 'qora', ['kuzov', 'chiziq']);
    for (let i = 0; i < 7; i++) q.cut('orqa', rect(-0.78, 0.8 + i * 0.095, 0.78, 0.835 + i * 0.095), 'plastik', ['qora']);
    q.cut('orqa', [[-1.3, 0.2], [1.3, 0.2], [1.3, 0.44], [-1.3, 0.44]], 'plastik', ['kuzov', 'chiziq'], 0.1);
    q.cut('orqa', rect(-0.26, 0.5, 0.26, 0.61), 'raqam', ['kuzov', 'chiziq']);
    for (const s of [-1, 1]) { q.cut('orqa', round([[s * 1.0, 0.72], [s * 1.2, 0.72], [s * 1.2, 1.5], [s * 1.0, 1.5]], 0.05, 2), 'korpus', undefined, 0.1); q.cut('orqa', rect(s * 1.03, 1.02, s * 1.17, 1.46), 'orqa', ['korpus'], 0.1); q.cut('orqa', rect(s * 1.03, 0.88, s * 1.17, 0.98), 'sariq', ['korpus'], 0.1); q.cut('orqa', rect(s * 1.03, 0.76, s * 1.17, 0.85), 'chiroq', ['korpus'], 0.1); }
  }
  // tom — och rang (issiqni qaytaradi)
  q.cut('tepa', rect(-1.02, -h - 0.1, 1.02, h - (o.nose ? 0.75 : -0.1)), 'tom', ['kuzov', 'chiziq'], 0.6);
  shell(G, q, dz);
  axles.forEach(z => { oyiq(G, BW, z + dz, BR, BR + 0.075, 0.27, 0.62); for (const s of [-1, 1] as const) gildirak(G, s * (BW / 2 - 0.045), z + dz, s, BR, 0.3, 'yuk'); });
  put(G, 'plastik', box(BW - 0.3, 0.04, L - 0.6, 0, 0.3, dz));
  for (const s of [-1, 1]) if (!(s < 0 ? o.nose : o.tail)) put(G, 'garmon', box(BW - 0.1, BH - 0.5, 0.02, 0, 1.55, dz - s * (h - 0.03)));
}
function busTom(G: Geos, z0: number, z1: number, h = 0.23): void {   // tomdagi yaxlit qoplama: batareya va iqlim bloki
  const L = z1 - z0, zc = (z0 + z1) / 2;
  put(G, 'tom', rbox(1.86, h, L, 0, BH + h / 2 - 0.06, zc, 0.09));
  put(G, 'plastik', box(1.3, 0.012, L * 0.3, 0, BH + h - 0.056, zc + L * 0.28));
  for (let i = -1; i <= 1; i += 2) put(G, 'qora', new THREE.CircleGeometry(0.24, 16).rotateX(-Math.PI / 2).translate(i * 0.32, BH + h - 0.046, zc + L * 0.28));
}
function kozgu(G: Geos, z: number): void {
  for (const s of [-1, 1]) { put(G, 'qora', rbox(0.15, 0.4, 0.17, s * (BW / 2 + 0.13), 1.98, z - 0.2, 0.05)); put(G, 'qora', box(0.22, 0.045, 0.06, s * (BW / 2 + 0.03), 2.24, z - 0.42)); put(G, 'qora', box(0.05, 0.05, 0.26, s * (BW / 2 + 0.13), 2.22, z - 0.3)); }
}
function bus12(): Geos {
  const G: Geos = new Map(), L = 12, fa = L / 2 - 2.4, ra = fa - 7.6;
  busSek(G, L, 0, [ra, fa], { nose: true, tail: true, doors: [L / 2 - 1.13, 0.25, -5.17], str: -1.9 });
  busTom(G, -5.0, -0.6); busTom(G, 0.1, 3.6, 0.2); kozgu(G, L / 2 - 0.12); return G;
}
function bus18(): Geos {
  const G: Geos = new Map(), A = 10.9, B = 6.3, da = 9 - A / 2, db = -9 + B / 2;
  busSek(G, A, da, [A / 2 - 2.4 - 5.9, A / 2 - 2.4], { nose: true, tail: false, doors: [A / 2 - 1.13, 0.55], str: -1.75, no: '67' });
  busSek(G, B, db, [-0.75], { nose: false, tail: true, doors: [1.35], str: 0.05, no: '67' });
  const z0 = -9 + B, z1 = 9 - A, n = 7; for (let i = 0; i < n; i++) { const g = rbox(BW - (i % 2 ? 0.22 : 0.1), BH - 0.5, (z1 - z0) / n + 0.01, 0, 0.4 + (BH - 0.5) / 2, z0 + (i + 0.5) * (z1 - z0) / n, 0.05); put(G, 'garmon', g); }
  busTom(G, da - 4.6, da - 0.6); busTom(G, da + 0.1, da + 3.3, 0.2); busTom(G, db - 2.2, db + 2.2); kozgu(G, 9 - 0.12); return G;
}

/** Past polli tramvay, 3 seksiya, 27 m */
function tramvay(): Geos {
  const G: Geos = new Map(), W = 2.5, H = 3.28, gap = 0.5, Lc = 9.6, Lm = 27 - 2 * Lc - 2 * gap, wy0 = 1.0, wy1 = 2.55;
  const prof = curve([[0.18, 0.42], [0.45, 0.12], [0.85, 0], [1.25, 0.12], [1.9, 0.62], [2.6, 1.35], [3.3, 2.0]]);
  const cab = uzunKuzov({ L: Lc, W, y0: 0.18, H, ys: [0.34, 0.62, 0.95, 1.4, 2.0, 2.45, 2.88], ich: y => y > 1 ? (y - 1) * 0.045 : y < 0.6 ? (0.6 - y) * 0.12 : 0, tomR: 0.3, tomIch: 0.3, old: { len: 1.05, n: 2.5, ta: 3.1, prof }, arka: [] });
  const h = Lc / 2, D1 = -2.35, D2 = 1.3;
  for (const v of YON) {
    [D1, D2].forEach(z => eshik(cab, v, z, 1.32, 0.36, 2.48));
    chiziqlar(cab, v, 0.15 - 0.95, 0.18, 3.2, [0.6, 0.34, 0.16], 0.62, 0.2);
    cab.cut(v, round([[-h + 0.12, wy0], [h - 1.15, wy0], [h - 1.0, 1.2], [h - 2.0, wy1], [-h + 0.12, wy1]], 0.09, 2), 'oyna', ['kuzov', 'chiziq'], 0.2);
    [-3.6, -1.1, 0.1, 2.55].forEach(z => cab.cut(v, rect(z - 0.02, wy0, z + 0.02, wy1), 'oychok', ['oyna']));
    cab.cut(v, [[-h, 0.1], [h, 0.1], [h, 0.3], [-h, 0.3]], 'plastik', ['kuzov', 'chiziq']);
    [-0.52].forEach(z => { cab.cut(v, rect(z - 1.02, 0.3, z - 1.008, 0.98), 'chok', ['kuzov']); cab.cut(v, rect(z + 1.0, 0.3, z + 1.012, 0.98), 'chok', ['kuzov']); });
  }
  // peshoyna: katta, qiya, niqobi chiroqlargacha tushadi
  cab.cut('old', round([[-0.8, 1.02], [0.8, 1.02], [1.12, 1.35], [0.98, 2.86], [-0.98, 2.86], [-1.12, 1.35]], 0.16, 3), 'oyna', undefined, 0.12);
  cab.cut('old', rect(-0.62, 2.5, 0.62, 2.7, 0.04, 2), 'ich', ['oyna'], 0.1); raqam(cab, 'old', '9', 0.36, 2.535, 0.13); cab.cut('old', rect(-0.46, 2.585, 0.22, 2.62), 'tablo', ['ich'], 0.1);
  for (const s of [-1, 1]) { cab.cut('old', round([[s * 0.5, 0.72], [s * 1.12, 0.86], [s * 1.18, 1.08], [s * 0.62, 0.84]], 0.03, 2), 'korpus', undefined, 0.05); cab.cut('old', [[s * 0.58, 0.775], [s * 1.1, 0.93], [s * 1.12, 0.985], [s * 0.6, 0.805]], 'chiroq', ['korpus'], 0.05); cab.cut('old', rect(s * 0.6, 0.5, s * 0.8, 0.54), 'orqa', ['kuzov'], 0.05); }
  cab.cut('old', [[-1.3, 0.1], [1.3, 0.1], [1.3, 0.4], [-1.3, 0.4]], 'plastik', ['kuzov', 'chiziq'], 0.02);
  cab.cut('tepa', rect(-0.98, -h - 0.1, 0.98, h - 2.7), 'tom', ['kuzov', 'chiziq'], 0.6);
  const g = cab.geo(); g.forEach((x, m) => { put(G, m, x.clone().translate(0, 0, 13.5 - h)); put(G, m, x.clone().rotateY(Math.PI).translate(0, 0, -13.5 + h)); });
  const mid = uzunKuzov({ L: Lm, W, y0: 0.18, H, ys: [0.34, 0.62, 0.95, 1.4, 2.0, 2.45, 2.88], ich: y => y > 1 ? (y - 1) * 0.045 : y < 0.6 ? (0.6 - y) * 0.12 : 0, tomR: 0.3, tomIch: 0.3, arka: [] }), k = Lm / 2;
  for (const v of YON) { eshik(mid, v, 0, 1.32, 0.36, 2.48); mid.cut(v, rect(-k + 0.12, wy0, k - 0.12, wy1, 0.09, 2), 'oyna', ['kuzov']); [-1.85, 1.85].forEach(z => mid.cut(v, rect(z - 0.02, wy0, z + 0.02, wy1), 'oychok', ['oyna'])); mid.cut(v, [[-k, 0.1], [k, 0.1], [k, 0.3], [-k, 0.3]], 'plastik', ['kuzov']); }
  mid.cut('tepa', rect(-0.98, -k - 0.1, 0.98, k + 0.1), 'tom', ['kuzov'], 0.6); shell(G, mid);
  for (const s of [-1, 1]) {
    const zc = s * (k + gap / 2), n = 5; for (let i = 0; i < n; i++) put(G, 'garmon', rbox(W - (i % 2 ? 0.24 : 0.12), H - 0.42, gap / n + 0.012, 0, 0.26 + (H - 0.42) / 2, zc - gap / 2 + (i + 0.5) * gap / n, 0.04));
    // aravachalar: etak ostida gʻildiraklar koʻrinadi
    const zb = s * (13.5 - h) + s * -0.52; put(G, 'plastik', box(W - 0.5, 0.2, 2.5, 0, 0.28, zb)); [-0.9, 0.9].forEach(d => { for (const x of [-1, 1]) put(G, 'disk_ich', new THREE.CylinderGeometry(0.3, 0.3, 0.12, 20).rotateZ(Math.PI / 2).translate(x * 0.76, 0.3, zb + d)); });
    put(G, 'plastik', box(W - 0.35, 0.05, Lc - 2.6, 0, 0.22, s * (13.5 - h - 1.0)));
    put(G, 'tom', rbox(1.7, 0.34, 3.4, 0, H + 0.05, s * 8.6, 0.1), rbox(1.7, 0.3, 1.9, 0, H + 0.04, s * 5.6, 0.1)); put(G, 'qora', new THREE.CircleGeometry(0.3, 16).rotateX(-Math.PI / 2).translate(0, H + 0.225, s * 9.4), new THREE.CircleGeometry(0.3, 16).rotateX(-Math.PI / 2).translate(0, H + 0.225, s * 8.5));
  }
  put(G, 'plastik', box(W - 0.35, 0.05, Lm, 0, 0.22, 0)); put(G, 'tom', rbox(1.7, 0.26, 2.0, 0, H + 0.06, -1.3, 0.1));
  // pantograf: bir yelkali
  const bar = (a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry => { const d = new THREE.Vector3().subVectors(b, a), c = new THREE.CylinderGeometry(r, r, d.length(), 6); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }, v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  put(G, 'kulrang', box(1.1, 0.07, 0.9, 0, H + 0.08, 1.2)); const kz = 0.35, ky = H + 0.62, tz = 1.45, ty = H + 1.12;
  put(G, 'kulrang', bar(v3(0, H + 0.12, 1.5), v3(0, ky, kz), 0.04), bar(v3(0, ky, kz), v3(-0.3, ty, tz), 0.022), bar(v3(0, ky, kz), v3(0.3, ty, tz), 0.022)); put(G, 'qora', box(1.55, 0.035, 0.07, 0, ty + 0.02, tz - 0.13), box(1.55, 0.035, 0.07, 0, ty + 0.02, tz + 0.13), bar(v3(0.77, ty + 0.02, tz), v3(0.95, ty - 0.14, tz), 0.02), bar(v3(-0.77, ty + 0.02, tz), v3(-0.95, ty - 0.14, tz), 0.02));
  return G;
}

interface Avto { L: number; W: number; wb: number; fo: number; r: number; tom: Pt[]; yel: Pt[]; y0: number; dlo: Pt[]; old: [number, number]; orqa: [number, number]; ust: number; suv?: boolean }
/** Yengil avtomobil: pastki kuzov (kontur × balandlik) + ustki yuza (kapot, salon, yukxona) */
function yengil(o: Avto): Geos {
  const G: Geos = new Map(), h = o.L / 2, fa = h - o.fo, ra = fa - o.wb, W = o.W, top = curve(o.tom), ys = curve(o.yel), R = o.r + 0.045;
  const nf = 0.95, nr = 0.8, a = h - nf, b = -h + nr, K = 9, col: Pt[] = [], S = new Set<number>();
  for (const z of [ra, fa]) for (let i = 0; i <= 12; i++) S.add(+(z - R * Math.cos(i / 12 * Math.PI)).toFixed(4));
  for (let z = b; z <= a; z += 0.2) if (![...S].some(q => Math.abs(q - z) < 0.09)) S.add(+z.toFixed(4)); S.add(a); S.add(b);
  // tumshuq va orqa: superellips; arka tumshuq zonasiga kirsa ham ustunlar z boʻyicha tartiblanadi
  const fx = (z: number): number => { const t = z > a ? (z - a) / nf : z < b ? (b - z) / nr : 0, n = z > a ? 2.7 : 3.1; return Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, t), n)), 1 / n); };
  for (let i = 1; i <= K; i++) { const t = i / K * Math.PI / 2; S.add(+(a + nf * Math.pow(Math.sin(t), 2 / 2.7)).toFixed(4)); S.add(+(b - nr * Math.pow(Math.sin(t), 2 / 3.1)).toFixed(4)); }
  const zz = [...S].sort((p, q) => p - q).filter((z, i, A) => i === 0 || i === A.length - 1 || z - A[i - 1] > 0.004); zz.forEach(z => col.push([fx(z), z]));
  const ta = 0.985, k = (z: number): number => 1 - 0.035 * Math.pow(Math.abs(z / h), 2.2);   // reja boʻyicha yengil torayish
  const bot = (z: number): number => { let y = o.y0; for (const q of [ra, fa]) { const d = R * R - (z - q) ** 2; if (d > -1e-6) y = Math.max(y, o.r + Math.sqrt(Math.max(0, d))); } return y; };
  const wy = curve([[0, 0.93], [0.22, 0.985], [0.5, 1], [0.74, 0.985], [0.9, 0.972], [1, 0.952]]), zo = curve([[0, 0.1], [0.2, 0.02], [0.45, 0], [0.75, 0.025], [1, 0.11]]);
  const zf = (z: number, f: number): number => { const e = Math.max(0, Math.min(1, 1 - (h - Math.abs(z)) / 0.7)); return z - Math.sign(z) * zo(f) * e * e; };
  const P = (c: Pt, y: number, f: number): THREE.Vector3 => new THREE.Vector3(c[0] * W / 2 * wy(f) * k(c[1]), y, zf(c[1], f));
  const fr = [0, 0.14, 0.3, 0.5, 0.7, 0.82, 0.93, 1], low = fr.map(f => col.map(c => { const y0 = bot(c[1]), y1 = ys(c[1]); return P(c, y0 + (y1 - y0) * f, (y0 + (y1 - y0) * f - o.y0) / (y1 - o.y0)); }));
  const q = new Qobiq().grid(low, 'kuzov');
  const ring = low[low.length - 1], up: THREE.Vector3[][] = [ring];
  const Hm = Math.max(...o.tom.map(p => p[1])), sec = (i: number): { p: THREE.Vector3; y: number; t: number; c: number } => { const p = ring[i], y = Math.max(p.y + 0.004, top(col[i][1])); return { p, y, t: y - p.y, c: Math.max(0, Math.min(1, (y - p.y) / (Hm - 0.9))) }; };
  const row = (f: (s: { p: THREE.Vector3; y: number; t: number; c: number }) => [number, number]): void => { up.push(col.map((_, i) => { const s = sec(i), [x, y] = f(s); return new THREE.Vector3(x, y, s.p.z); })); };
  const tx = (s: { p: THREE.Vector3; c: number }): number => s.p.x * (0.955 - 0.2 * Math.pow(s.c, 1.15));
  row(s => [s.p.x * 0.985, s.p.y + s.t * 0.05]);
  row(s => [s.p.x * 0.985 + (tx(s) - s.p.x * 0.985) * 0.42, s.p.y + s.t * 0.42]);
  row(s => [s.p.x * 0.985 + (tx(s) - s.p.x * 0.985) * 0.82, s.p.y + s.t * 0.76]);
  row(s => [tx(s) - s.p.x * 0.015 * s.c, s.p.y + s.t * 0.885]);
  row(s => [tx(s) * 0.93, s.p.y + s.t * 0.955]); row(s => [tx(s) * 0.8, s.p.y + s.t * 0.982]); row(s => [tx(s) * 0.45, s.p.y + s.t * 0.997]); row(s => [0, s.p.y + s.t]);
  q.grid(up, 'kuzov');
  // --- oynalar
  const [wz1, wz0] = o.old, [rz1, rz0] = o.orqa, xa = W / 2;
  for (const v of YON) {
    q.cut(v, o.dlo, 'qora', undefined, 0.12); const c = o.dlo.reduce((s, p) => [s[0] + p[0] / o.dlo.length, s[1] + p[1] / o.dlo.length], [0, 0]);
    q.cut(v, o.dlo.map(p => [c[0] + (p[0] - c[0]) * 0.975, c[1] + (p[1] - c[1]) * 0.9] as Pt), 'oyna', ['qora'], 0.12);
    q.cut(v, [[o.ust - 0.05, 0.8], [o.ust + 0.05, 0.8], [o.ust + 0.0, 1.8], [o.ust - 0.09, 1.8]], 'qora', ['oyna'], 0.12);
  }
  q.cut('tepa', round([[-xa * 0.8, wz1], [-xa * 0.4, wz1 + 0.1], [xa * 0.4, wz1 + 0.1], [xa * 0.8, wz1], [xa * 0.665, wz0], [xa * 0.3, wz0 + 0.05], [-xa * 0.3, wz0 + 0.05], [-xa * 0.665, wz0]], 0.05, 2), 'oyna', ['kuzov'], 0.12);
  if (o.suv) q.cut('orqa', round([[-xa * 0.8, 1.12], [xa * 0.8, 1.12], [xa * 0.62, 1.53], [-xa * 0.62, 1.53]], 0.09, 3), 'oyna', ['kuzov'], 0.12);
  else q.cut('tepa', round([[-xa * 0.63, rz0], [xa * 0.63, rz0], [xa * 0.72, rz1], [-xa * 0.72, rz1]], 0.09, 3), 'oyna', ['kuzov'], 0.1);
  q.cut('tepa', rect(-xa * 0.55, rz0 + 0.16, xa * 0.55, wz0 - 0.1, 0.08, 2), 'oyna', ['kuzov'], 0.6);
  // --- choklar: eshiklar, kapot, bamper; dastaklar; ostona
  const dz0 = fa - R - 0.12, dz1 = o.ust - 0.02, dz2 = ra + 0.18, yb = ys(0) + 0.03, tk = 0.0085;
  for (const v of YON) {
    q.cut(v, [[-h, 0], [h, 0], [h, o.y0 + 0.085], [-h, o.y0 + 0.085]], 'plastik', undefined, 0.02);
    if (o.suv) for (const z of [ra, fa]) q.cut(v, Array.from({ length: 16 }, (_, i) => { const t = i / 16 * Math.PI * 2; return [z + Math.cos(t) * (R + 0.05), o.r + Math.sin(t) * (R + 0.05)] as Pt; }), 'plastik', ['kuzov'], 0.1);
    q.cut(v, line([dz0, o.y0 + 0.13], [dz0 + 0.05, yb], tk), 'choq', ['kuzov']); q.cut(v, line([dz1, o.y0 + 0.13], [dz1, yb], tk), 'choq', ['kuzov']);
    q.cut(v, line([dz2 + 0.22, o.y0 + 0.13], [dz2 + 0.2, 0.62], tk), 'choq', ['kuzov']); q.cut(v, line([dz2 + 0.2, 0.62], [dz2 - 0.02, yb], tk), 'choq', ['kuzov']); q.cut(v, rect(dz2 + 0.2, o.y0 + 0.125, dz0, o.y0 + 0.125 + tk), 'choq', ['kuzov']);
    [dz1 + 0.09, dz2 + 0.12].forEach(z => q.cut(v, rect(z, yb - 0.155, z + 0.2, yb - 0.13, 0.01, 1), 'choq', ['kuzov']));
  }
  // --- old: ingichka LED, pastki havo olgich, raqam
  const ny = ys(h) - 0.1; for (const s of [-1, 1]) {
    q.cut('old', round([[s * 0.4, ny - 0.035], [s * 0.86, ny + 0.02], [s * 0.86, ny + 0.105], [s * 0.42, ny + 0.03]], 0.015, 2), 'korpus', undefined, 0.02);
    q.cut('old', [[s * 0.43, ny - 0.012], [s * 0.85, ny + 0.06], [s * 0.85, ny + 0.09], [s * 0.44, ny + 0.012]], 'chiroq', ['korpus'], 0.02);
    q.cut('old', round([[s * 0.55, 0.33], [s * 0.8, 0.36], [s * 0.8, 0.5], [s * 0.66, 0.45]], 0.02, 2), 'qora', ['kuzov'], 0.02);
  }
  q.cut('old', round([[-0.5, 0.24], [0.5, 0.24], [0.44, 0.4], [-0.44, 0.4]], 0.04, 2), 'qora', undefined, 0.02); q.cut('old', rect(-0.26, 0.42, 0.26, 0.53), 'raqam', ['kuzov'], 0.1);
  // --- orqa: yaxlit chiroq tasmasi, diffuzor
  const by = ys(-h) - 0.1; q.cut('orqa', round([[-0.95, by - 0.035], [0.95, by - 0.035], [0.95, by + 0.055], [-0.95, by + 0.055]], 0.02, 2), 'korpus', undefined, 0.02); q.cut('orqa', rect(-0.93, by - 0.012, 0.93, by + 0.03), 'orqa', ['korpus'], 0.02);
  q.cut('orqa', rect(-0.26, 0.56, 0.26, 0.67), 'raqam', ['kuzov'], 0.1); q.cut('orqa', round([[-0.72, 0.1], [0.72, 0.1], [0.62, 0.4], [-0.62, 0.4]], 0.04, 2), 'plastik', undefined, 0.01);
  void ta; shell(G, q);
  for (const z of [ra, fa]) { oyiq(G, W * 0.975, z, o.r, R, o.y0, 0.4); for (const s of [-1, 1] as const) gildirak(G, s * (W / 2 * k(z) - 0.03), z, s, o.r, 0.22, 'yengil'); }
  put(G, 'plastik', box(W - 0.4, 0.04, o.L - 0.9, 0, o.y0 + 0.03, 0));
  for (const s of [-1, 1]) { const mz = o.dlo.reduce((m, p) => Math.max(m, p[0]), -9) - 0.2; put(G, 'kuzov', rbox(0.17, 0.12, 0.11, s * (W / 2 + 0.05), ys(mz) + 0.13, mz, 0.045)); put(G, 'qora', rbox(0.14, 0.03, 0.06, s * (W / 2 - 0.04), ys(mz) + 0.07, mz, 0.012)); }
  return G;
}
const SEDAN: Avto = { L: 4.7, W: 1.8, wb: 2.75, fo: 0.95, r: 0.345, y0: 0.17, ust: -0.12,
  tom: [[-2.35, 0.9], [-2.27, 1.0], [-2.0, 1.07], [-1.6, 1.19], [-1.0, 1.36], [-0.4, 1.45], [0.0, 1.462], [0.4, 1.42], [0.8, 1.26], [1.2, 1.045], [1.32, 0.99], [1.7, 0.925], [2.1, 0.825], [2.3, 0.73], [2.35, 0.69]],
  yel: [[-2.35, 0.86], [-1.5, 0.93], [0, 0.885], [1.4, 0.83], [2.1, 0.735], [2.35, 0.665]],
  dlo: [[-1.62, 1.03], [-1.3, 0.955], [0.9, 0.92], [1.08, 0.94], [0.5, 1.27], [0.15, 1.36], [-0.35, 1.375], [-0.95, 1.29]], old: [1.22, 0.42], orqa: [-1.95, -1.05] };
const KROSS: Avto = { L: 4.55, W: 1.87, wb: 2.72, fo: 0.88, r: 0.37, y0: 0.22, ust: -0.12, suv: true,
  tom: [[-2.275, 0.98], [-2.22, 1.14], [-2.12, 1.32], [-1.95, 1.5], [-1.7, 1.585], [-1.0, 1.65], [-0.2, 1.665], [0.25, 1.62], [0.62, 1.42], [0.98, 1.175], [1.1, 1.125], [1.6, 1.075], [2.0, 1.0], [2.2, 0.9], [2.275, 0.82]],
  yel: [[-2.275, 0.94], [-1.5, 1.03], [0, 0.99], [1.4, 0.96], [2.0, 0.89], [2.275, 0.79]],
  dlo: [[-1.78, 1.24], [-1.55, 1.085], [0.72, 1.03], [0.88, 1.05], [0.36, 1.43], [0.1, 1.535], [-0.9, 1.545], [-1.5, 1.475]], old: [1.0, 0.27], orqa: [-2.16, -1.72] };

/** Yetkazib berish furgoni 5,6 m — yuk tushirish joyi uchun */
function furgon(): Geos {
  const G: Geos = new Map(), L = 5.6, W = 1.98, H = 2.42, h = L / 2, r = 0.34, fa = h - 0.92, ra = fa - 3.3, y0 = 0.24;
  const q = uzunKuzov({ L, W, y0, H, ys: [0.42, 0.7, 1.0, 1.22, 1.6, 2.0, 2.2], ich: y => y > 1.05 ? (y - 1.05) * 0.075 : 0, tomR: 0.16, tomIch: 0.2,
    old: { len: 0.38, n: 3, ta: 2.5, prof: curve([[0.24, 0.05], [0.6, 0], [0.92, 0.06], [1.08, 0.3], [1.22, 0.62], [1.6, 0.92], [2.0, 1.22], [2.42, 1.55]]) }, orqa: { len: 0.12, n: 5, ta: 1, prof: curve([[0.24, 0.02], [0.6, 0], [2.4, 0.05]]) }, arka: [ra, fa].map(z => ({ z, r: r + 0.05, y: r })) });
  for (const v of YON) {
    q.cut(v, [[-h, 0.2], [h, 0.2], [h, 0.4], [-h, 0.4]], 'plastik', ['kuzov']);
    q.cut(v, round([[0.62, 1.2], [1.98, 1.2], [1.42, 1.95], [0.62, 1.98]], 0.06, 2), 'oyna', ['kuzov'], 0.2);
    for (const z of [0.52, -0.72]) q.cut(v, rect(z - 0.008, 0.42, z + 0.008, 2.1), 'chok', ['kuzov']); q.cut(v, rect(-2.5, 1.34, 0.5, 1.352), 'chok', ['kuzov']); q.cut(v, rect(0.68, 1.02, 0.86, 1.06), 'qora', ['kuzov']); q.cut(v, rect(-0.64, 1.02, -0.46, 1.06), 'qora', ['kuzov']);
  }
  q.cut('old', round([[-0.86, 1.2], [0.86, 1.2], [0.74, 1.98], [-0.74, 1.98]], 0.09, 3), 'oyna', ['kuzov'], 0.2); for (const s of [-1, 1]) q.cut('old', round([[s * 0.55, 0.78], [s * 0.93, 0.8], [s * 0.93, 0.98], [s * 0.6, 0.93]], 0.03, 2), 'chiroq', ['kuzov'], 0.1);
  q.cut('old', round([[-0.5, 0.5], [0.5, 0.5], [0.46, 0.76], [-0.46, 0.76]], 0.04, 2), 'qora', ['kuzov'], 0.1); q.cut('old', rect(-0.9, 0.2, 0.9, 0.42), 'plastik', ['kuzov']);
  q.cut('orqa', rect(-0.008, 0.45, 0.008, 2.15), 'chok', ['kuzov']); for (const s of [-1, 1]) { q.cut('orqa', rect(Math.min(s * 0.84, s * 0.95), 1.0, Math.max(s * 0.84, s * 0.95), 1.5, 0.03, 1), 'orqa', ['kuzov'], 0.1); q.cut('orqa', round([[s * 0.12, 1.42], [s * 0.72, 1.42], [s * 0.7, 1.95], [s * 0.12, 1.95]], 0.05, 2), 'oyna', ['kuzov'], 0.1); } q.cut('orqa', rect(-0.9, 0.2, 0.9, 0.42), 'plastik', ['kuzov']);
  shell(G, q); for (const z of [ra, fa]) { oyiq(G, W, z, r, r + 0.05, y0, 0.4); for (const s of [-1, 1] as const) gildirak(G, s * (W / 2 - 0.03), z, s, r, 0.22, 'yuk'); }
  put(G, 'plastik', box(W - 0.3, 0.04, L - 0.6, 0, y0 + 0.03, 0)); for (const s of [-1, 1]) put(G, 'qora', rbox(0.17, 0.26, 0.12, s * (W / 2 + 0.05), 1.32, 1.66, 0.04));
  return G;
}
/** Taksi: sedan, tomida belgisi bilan */
function taksi(): Geos { const G = yengil(SEDAN); put(G, 'taksi', rbox(0.56, 0.13, 0.2, 0, 1.53, -0.25, 0.03)); put(G, 'qora', box(0.62, 0.02, 0.22, 0, 1.462, -0.25)); return G; }

export type Yangi = 'avtobus12' | 'avtobus18' | 'tramvay' | 'sedan' | 'krossover' | 'furgon' | 'taksi';
const QUR: Record<Yangi, () => Geos> = { avtobus12: bus12, avtobus18: bus18, tramvay, sedan: () => yengil(SEDAN), krossover: () => yengil(KROSS), furgon, taksi };
const kesh = new Map<Yangi, Map<string, THREE.BufferGeometry>>();
/** Kontur: tashqi yuzalar normal boʻylab 2 sm kengaytirilib, faqat orqa yuzlari chiziladi */
function kontur(G: Geos, w = 0.02): THREE.BufferGeometry {
  return mergeVertices(mergeGeometries(TASHQI.flatMap(m => G.get(m) ?? []).map(g => { const c = g.clone(), P = c.attributes.position, N = c.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * w, P.getY(i) + N.getY(i) * w, P.getZ(i) + N.getZ(i) * w); return c; })), 1e-4);
}
let konMat: THREE.MeshBasicMaterial | null = null;
export function zamonaviy(kind: Yangi): THREE.Group {
  let g = kesh.get(kind);
  if (!g) { const G = QUR[kind](); g = new Map([...G].map(([m, a]) => [m, mergeVertices(mergeGeometries(a), 1e-4)] as const)); g.set('kontur', kontur(G)); kesh.set(kind, g); }
  if (!konMat) { konMat = new THREE.MeshBasicMaterial({ color: KON, side: THREE.BackSide }); konMat.name = 'kontur'; }
  const o = new THREE.Group(); o.userData.transport = kind;
  g.forEach((geo, m) => { const e = new THREE.Mesh(geo, m === 'kontur' ? konMat! : mat(m)); e.name = m; e.castShadow = e.receiveShadow = m !== 'kontur'; o.add(e); });
  return o;
}
