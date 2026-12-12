/**
 * Landshaft: rasmdan CAD ga (11.12.2026 prototip; egasi: «hovliga prompt bilan landshaft render qildik — qatlamlarini olib,
 * vektorlab, CAD ga oʻtkazib Master rejaga qaytarsak, Bogʻshunosga ham ulasak»).
 *
 * Tepadan (orto) koʻrinishdagi natijadan: maysa, yoʻlka, maydoncha, suv, bino (faqat tekshiruv uchun) va daraxt nuqtalari.
 * Usul — rang qoidalari va morfologiya (AI emas, tanga sarflanmaydi):
 *   sinflash → moda filtri → mayda boʻlaklarni yutish → qoplamani «ochish» bilan yoʻlka/maydonchaga ajratish →
 *   chegara (piksel qirralari) → Douglas–Peucker; daraxt — toʻq yashil toj zichligining choʻqqilari.
 * Natija «AI taklifi» qatlami: qoʻlda tasdiqlanadi; daraxt turi — Bogʻshunosda.
 * Eksport: DXF (UTM 42N yoki mahalliy metr; daraxt — CIRCLE, Master rejaning «Daraxtlar» importi oʻqiydi) va GeoJSON
 * (WGS84; koʻpburchaklarda `toifa` — Master rejaning «Qatlamlar» importi «yer» turi deb oladi).
 */
export type XY = [number, number];
export type LsCls = 'maysa' | 'yolka' | 'maydon' | 'suv' | 'bino';
export const LS_CLS: LsCls[] = ['maysa', 'yolka', 'maydon', 'suv', 'bino'];
/** ichki kodlar: 0 — aniqlanmagan, 2 — qoplama (ajratishdan oldin), keyin 2 yoʻlka / 5 maydoncha */
export const LS_CODE: Record<LsCls, number> = { maysa: 1, yolka: 2, bino: 3, suv: 4, maydon: 5 };
export const LS_NAME: Record<LsCls | 'daraxt', string> = { maysa: 'Maysa', yolka: 'Yoʻlka', maydon: 'Maydoncha', suv: 'Suv', bino: 'Bino (tekshiruv)', daraxt: 'Daraxt' };
export const LS_COLOR: Record<LsCls | 'daraxt', number> = { maysa: 0x8fbf6a, yolka: 0xe3d3b0, maydon: 0xd9a66b, suv: 0x6fa8d6, bino: 0xc96f6f, daraxt: 0x2f6b3a };
const LAYER: Record<LsCls | 'daraxt', [string, number]> = {
  maysa: ['L-MAYSA', 3], yolka: ['L-YOLKA', 8], maydon: ['L-MAYDONCHA', 41], suv: ['L-SUV', 5], bino: ['L-BINO-TEKSHIRUV', 1], daraxt: ['L-DARAXT', 94],
};

export interface LsOpt {
  /** ishchi piksel — necha metr */
  mpp: number;
  /** soddalashtirish (chiziqdan chetlanish), m */
  tol: number;
  /** daraxt sezgirligi 0..1 */
  treeSens: number;
  /** eng kichik boʻlak, m² */
  minM2: number;
  /** yoʻlka eni chegarasi, m: undan kengi — maydoncha */
  pathM: number;
  /** chizma palitrasi boʻyicha aniq sinflash; berilmasa — rasmdan aniqlanadi (palShare) */
  pal?: boolean;
}
export const LS_DEF: Omit<LsOpt, 'mpp'> = { tol: 0.6, treeSens: 0.5, minM2: 6, pathM: 4 };

export interface LsPoly { cls: LsCls; outer: XY[]; holes: XY[][]; area: number }
export interface LsTree { x: number; y: number; r: number }
export interface LsRes { w: number; h: number; mpp: number; lab: Uint8Array; tree: Uint8Array; polys: LsPoly[]; trees: LsTree[]; areas: Record<LsCls, number>;
  /** qoida — rang qoidalari (akvarel, foto: taxminiy); palitra — tekis chizma ranglari (aniq) */
  mode: 'qoida' | 'palitra' }

/* ---------- 1. sinflash ---------- */

/** Har piksel: maysa / qoplama / bino / suv yoki 0; alohida — toʻq yashil toj niqobi (daraxt) */
export function classify(d: ArrayLike<number>, w: number, h: number, sens = 0.5): { lab: Uint8Array; tree: Uint8Array } {
  const lab = new Uint8Array(w * h), tree = new Uint8Array(w * h), treeV = 0.5 + 0.24 * sens;
  for (let i = 0; i < w * h; i++) {
    const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2];
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B), v = mx / 255, s = mx ? (mx - mn) / mx : 0, dd = Math.max(mx - mn, 1e-6);
    const hue = (mx === R ? (((G - B) / dd) % 6 + 6) % 6 : mx === G ? (B - R) / dd + 2 : (R - G) / dd + 4) * 60;
    // och krem (yoʻlka) ham biroz yashil tusli boʻladi — yorugʻ va xira boʻlsa yashil emas
    const green = G >= R - 8 && G - B > 14 && (v < 0.86 || s > 0.25);
    let c = 0;
    if (green) c = 1;
    if (R - G > 25 && s > 0.22) c = 3;
    if (B > R + 15 && B > G + 5) c = 4;
    if (!c && v >= 0.78 && s < 0.3) c = 2;   // krem yoʻlka, qum rang maydoncha
    if (v < treeV && hue > 35 && hue < 110 && s > 0.12) { tree[i] = 1; if (!c || c === 2) c = 1; }
    lab[i] = c;
  }
  return { lab, tree };
}

/**
 * 12.12 (egasi: «Arch AI kabilar avval "chizma qilib ber", keyin "CAD qilib ber" deydi»): tekis chizma palitrasi.
 * «Chizmaga aylantirish» (Nano Banana 3) prompti aynan shu ranglarni soʻraydi — ular DXF qatlam ranglari bilan bir xil.
 * Oʻlchov (yt-taxta.svg haqiqat): akvareldan daraxt 44 % toʻgʻri, tekis chizmadan 317 / 318.
 */
export const LS_PAL: [number, number][] = [[LS_COLOR.maysa, 1], [LS_COLOR.yolka, 2], [LS_COLOR.maydon, 5], [LS_COLOR.suv, 4], [LS_COLOR.bino, 3], [LS_COLOR.daraxt, 9]];
const PAL_RGB = LS_PAL.map(([c, k]) => [(c >> 16) & 255, (c >> 8) & 255, c & 255, k]);
const palNear = (R: number, G: number, B: number): [number, number] => {
  let best = 0, bd = Infinity;
  for (const [r, g, b, k] of PAL_RGB) { const dd = (R - r) ** 2 + (G - g) ** 2 + (B - b) ** 2; if (dd < bd) { bd = dd; best = k; } }
  return [best, Math.sqrt(bd)];
};
/** Rasmning qancha ulushi palitra rangiga yaqin (har 3-piksel) — 0,6 dan koʻp boʻlsa, bu tekis chizma */
export function palShare(d: ArrayLike<number>, w: number, h: number, tol = 30): number {
  let n = 0, k = 0;
  for (let i = 0; i < w * h; i += 3) { n++; if (palNear(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])[1] <= tol) k++; }
  return n ? k / n : 0;
}
/** Tekis chizma: eng yaqin palitra rangi (uzogʻi — 0, chegaralardagi aralash piksellar keyin yutiladi) */
export function classifyPal(d: ArrayLike<number>, w: number, h: number, tol = 70): { lab: Uint8Array; tree: Uint8Array } {
  const lab = new Uint8Array(w * h), tree = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const [k, dist] = palNear(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    if (dist > tol) continue;
    if (k === 9) { tree[i] = 1; lab[i] = 1; } else lab[i] = k;
  }
  return { lab, tree };
}

/** Integral tasvir (w+1)×(h+1) */
function integral(m: (i: number) => number, w: number, h: number): Int32Array {
  const W1 = w + 1, I = new Int32Array(W1 * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += m(y * w + x); I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + row; } }
  return I;
}
const boxSum = (I: Int32Array, w: number, h: number, x: number, y: number, r: number) => {
  const W1 = w + 1, x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
  return I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0];
};

/** Moda filtri: (2r+1)² oynada eng koʻp uchragan sinf (0 — hisobga olinmaydi) */
export function modeFilter(lab: Uint8Array, w: number, h: number, r: number, K = 6): Uint8Array {
  const out = new Uint8Array(w * h), best = new Int32Array(w * h);
  for (let c = 1; c < K; c++) {
    let any = false; for (let i = 0; i < lab.length; i++) if (lab[i] === c) { any = true; break; }
    if (!any) continue;
    const I = integral(i => (lab[i] === c ? 1 : 0), w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = boxSum(I, w, h, x, y, r), i = y * w + x;
      if (n > best[i] || (n === best[i] && n > 0 && lab[i] === c)) { best[i] = n; out[i] = c; }
    }
  }
  return out;
}

/** 4-bogʻlamli boʻlaklar; maydoni < minPx boʻlganlari 0 ga (keyin qoʻshnilari yutadi) */
export function dropSmall(lab: Uint8Array, w: number, h: number, minPx: number): number {
  const seen = new Uint8Array(w * h), st = new Int32Array(w * h), comp: number[] = []; let dropped = 0;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !lab[s]) continue;
    const c = lab[s]; let top = 0; st[top++] = s; seen[s] = 1; comp.length = 0;
    while (top) {
      const i = st[--top]; comp.push(i); const x = i % w, y = (i / w) | 0;
      if (x > 0 && !seen[i - 1] && lab[i - 1] === c) { seen[i - 1] = 1; st[top++] = i - 1; }
      if (x < w - 1 && !seen[i + 1] && lab[i + 1] === c) { seen[i + 1] = 1; st[top++] = i + 1; }
      if (y > 0 && !seen[i - w] && lab[i - w] === c) { seen[i - w] = 1; st[top++] = i - w; }
      if (y < h - 1 && !seen[i + w] && lab[i + w] === c) { seen[i + w] = 1; st[top++] = i + w; }
    }
    if (comp.length < minPx) { for (const i of comp) lab[i] = 0; dropped++; }
  }
  return dropped;
}

/** Qoplamani ajratish: «ochish» (kvadrat, yarim eni rr) dan omon qolgani — maydoncha (5), qolgani — yoʻlka (2) */
export function splitPaving(lab: Uint8Array, w: number, h: number, rr: number): void {
  if (rr < 1) return;
  const I = integral(i => (lab[i] === 2 ? 1 : 0), w, h), full = (2 * rr + 1) ** 2, ero = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lab[y * w + x] === 2 && boxSum(I, w, h, x, y, rr) === full) ero[y * w + x] = 1;
  const E = integral(i => ero[i], w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (lab[i] === 2 && boxSum(E, w, h, x, y, rr) > 0) lab[i] = 5; }
}

/** Maydoncha (5) boʻlaklari: kichigi yoki choʻzigʻi (tomonlar nisbati > 3, toʻldirish < 0,35) — yoʻlka (2) */
export function longToPath(lab: Uint8Array, w: number, h: number, minPx: number): void {
  const seen = new Uint8Array(w * h), st = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || lab[s] !== 5) continue;
    const comp: number[] = []; let top = 0, x0 = w, y0 = h, x1 = 0, y1 = 0; st[top++] = s; seen[s] = 1;
    while (top) {
      const i = st[--top]; comp.push(i); const x = i % w, y = (i / w) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && !seen[j] && lab[j] === 5) { seen[j] = 1; st[top++] = j; }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, asp = Math.max(bw, bh) / Math.min(bw, bh), fill = comp.length / (bw * bh);
    if (comp.length < minPx || asp > 3 || fill < 0.35) for (const i of comp) lab[i] = 2;
  }
}

/* ---------- 2. daraxtlar ---------- */

function gauss1d(src: Float32Array, w: number, h: number, sig: number, horiz: boolean): Float32Array {
  const r = Math.max(1, Math.ceil(sig * 3)), k = new Float32Array(2 * r + 1); let ks = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sig * sig)); ks += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= ks;
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let j = -r; j <= r; j++) {
      const xx = horiz ? Math.min(w - 1, Math.max(0, x + j)) : x, yy = horiz ? y : Math.min(h - 1, Math.max(0, y + j));
      s += src[yy * w + xx] * k[j + r];
    }
    out[y * w + x] = s;
  }
  return out;
}

/** Toj niqobi zichligining choʻqqilari: markaz va radius (px). sig ≈ 1,1 m, oraliq ≥ 2,4 m */
export function findTrees(tree: Uint8Array, w: number, h: number, mpp: number, sens = 0.5): LsTree[] {
  const sig = Math.min(6, Math.max(1.5, 1.1 / mpp)), nms = Math.max(2, Math.round(2.4 / mpp)), th = 0.6 - 0.3 * sens;
  const f = new Float32Array(w * h); for (let i = 0; i < f.length; i++) f[i] = tree[i];
  const D = gauss1d(gauss1d(f, w, h, sig, true), w, h, sig, false);
  const cand: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, v = D[i]; if (v <= th) continue;
    let mx = true;
    for (let dy = -nms; dy <= nms && mx; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -nms; dx <= nms; dx++) { const xx = x + dx; if (xx >= 0 && xx < w && D[yy * w + xx] > v) { mx = false; break; } } }
    if (mx) cand.push(i);
  }
  cand.sort((a, b) => D[b] - D[a]);
  const T = integral(i => tree[i], w, h), R = Math.max(2, Math.round(2.6 / mpp)), out: LsTree[] = [];
  for (const i of cand) {
    const x = i % w, y = (i / w) | 0;
    if (out.some(t => (t.x - x - 0.5) ** 2 + (t.y - y - 0.5) ** 2 < nms * nms)) continue;
    const r = Math.sqrt(boxSum(T, w, h, x, y, R) / Math.PI) * 0.8;    // oynadagi toj maydonidan — doira radiusi (qoʻshni toj kirmasin: oyna kichik)
    out.push({ x: x + 0.5, y: y + 0.5, r: Math.min(4.5 / mpp, Math.max(1 / mpp, r)) });
  }
  return out;
}

/* ---------- 3. chegaralar ---------- */

/** Niqob chegarasi piksel qirralari boʻylab yopiq halqalar; tashqi halqa ekranda soat yoʻnalishida (shoelace > 0, y pastga) */
export function traceRings(mask: Uint8Array, w: number, h: number): XY[][] {
  const W1 = w + 1, n = W1 * (h + 1), o1 = new Int32Array(n).fill(-1), o2 = new Int32Array(n).fill(-1);
  const add = (a: number, b: number) => { if (o1[a] < 0) o1[a] = b; else o2[a] = b; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    const v = y * W1 + x;
    if (y === 0 || !mask[(y - 1) * w + x]) add(v, v + 1);
    if (x === w - 1 || !mask[y * w + x + 1]) add(v + 1, v + 1 + W1);
    if (y === h - 1 || !mask[(y + 1) * w + x]) add(v + 1 + W1, v + W1);
    if (x === 0 || !mask[y * w + x - 1]) add(v + W1, v);
  }
  // egar nuqtada (ikki chiqish) — oʻngga burilish: 4-bogʻlamli boʻlaklar alohida qoladi
  const take = (a: number, din: number): number => {
    const e1 = o1[a], e2 = o2[a];
    if (e2 < 0) { o1[a] = -1; return e1; }
    const dx = din === 1 ? 1 : din === -1 ? -1 : 0, dy = din === W1 ? 1 : din === -W1 ? -1 : 0, right = -dy + dx * W1;
    if (din === 0 || e1 - a === right) { o1[a] = e2; o2[a] = -1; return e1; }
    o2[a] = -1; return e2;
  };
  const rings: XY[][] = [];
  for (let s = 0; s < n; s++) {
    while (o1[s] >= 0) {
      const ring: XY[] = []; let a = s, din = 0, guard = 0;
      do {
        const b = take(a, din); if (b < 0) break;
        ring.push([a % W1, (a / W1) | 0]); din = b - a; a = b;
      } while (a !== s && ++guard < n * 4);
      if (ring.length >= 4) rings.push(ring);
    }
  }
  return rings;
}

export const ringArea = (r: XY[]) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };

const segDist = (p: XY, a: XY, b: XY) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]);
};
function dp(pts: XY[], tol: number): XY[] {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st: [number, number][] = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop()!; let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist(pts[i], pts[a], pts[b]); if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
/** Yopiq halqani soddalashtirish: eng uzoq ikki nuqtadan boʻlib, har yarmiga Douglas–Peucker */
export function simplifyRing(r: XY[], tol: number): XY[] {
  // avval bir chiziqdagi (zinapoya emas) oraliq nuqtalar
  const c: XY[] = [];
  for (let i = 0; i < r.length; i++) {
    const p = r[(i - 1 + r.length) % r.length], q = r[i], n = r[(i + 1) % r.length];
    if ((q[0] - p[0]) * (n[1] - q[1]) - (q[1] - p[1]) * (n[0] - q[0]) !== 0) c.push(q);
  }
  if (c.length < 4) return c;
  let far = 0, fd = -1; for (let i = 1; i < c.length; i++) { const d = (c[i][0] - c[0][0]) ** 2 + (c[i][1] - c[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const A = dp(c.slice(0, far + 1), tol), B = dp([...c.slice(far), c[0]], tol);
  const out = [...A.slice(0, -1), ...B.slice(0, -1)];
  return out.length >= 3 ? out : c;
}

const pip = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

/** Bitta sinf niqobidan koʻpburchaklar (teshiklari bilan), px koordinatada */
export function polysOf(mask: Uint8Array, w: number, h: number, cls: LsCls, tolPx: number, minPx: number, mpp: number): LsPoly[] {
  const rings = traceRings(mask, w, h), outs: { r: XY[]; a: number; holes: XY[][] }[] = [], holes: XY[][] = [];
  for (const r of rings) {
    const a = ringArea(r); if (Math.abs(a) < minPx) continue;
    const s = simplifyRing(r, tolPx); if (s.length < 3) continue;
    if (a > 0) outs.push({ r: s, a, holes: [] }); else holes.push(s);
  }
  outs.sort((p, q) => p.a - q.a);
  for (const ho of holes) { const p: XY = [(ho[0][0] + ho[1][0]) / 2, (ho[0][1] + ho[1][1]) / 2]; const o = outs.find(o => pip(p, o.r)); if (o) o.holes.push(ho); }
  return outs.map(o => ({ cls, outer: o.r, holes: o.holes, area: (Math.abs(ringArea(o.r)) - o.holes.reduce((s, x) => s + Math.abs(ringArea(x)), 0)) * mpp * mpp }));
}

/* ---------- 4. hammasi birga ---------- */

/** RGBA (ishchi oʻlcham) → qatlamlar, koʻpburchaklar va daraxtlar */
export function analyze(d: ArrayLike<number>, w: number, h: number, o: LsOpt): LsRes {
  const pal = o.pal ?? palShare(d, w, h) > 0.6;
  const { lab: raw, tree } = pal ? classifyPal(d, w, h) : classify(d, w, h, o.treeSens);
  let lab = pal ? modeFilter(raw, w, h, 1) : modeFilter(modeFilter(raw, w, h, 1), w, h, 1);
  const minPx = Math.max(4, Math.round(o.minM2 / (o.mpp * o.mpp)));
  dropSmall(lab, w, h, minPx);
  for (let k = 0; k < 3; k++) { const z = modeFilter(lab, w, h, 3); let left = 0; for (let i = 0; i < lab.length; i++) if (!lab[i]) { lab[i] = z[i]; if (!z[i]) left++; } if (!left) break; }
  if (!pal) {   // palitrada yoʻlka va maydoncha rangdan maʼlum
    splitPaving(lab, w, h, Math.max(1, Math.round(o.pathM / 2 / o.mpp)));
    // ajratishdan keyingi mayda yoki choʻziq «maydoncha» (keng xiyobon) — yoʻlkaga
    longToPath(lab, w, h, minPx * 3);
  }
  lab = lab.slice();
  const tolPx = Math.max(0.75, o.tol / o.mpp), polys: LsPoly[] = [], areas = { maysa: 0, yolka: 0, maydon: 0, suv: 0, bino: 0 } as Record<LsCls, number>;
  for (const cls of LS_CLS) {
    const code = LS_CODE[cls], m = new Uint8Array(w * h); let any = 0;
    for (let i = 0; i < m.length; i++) if (lab[i] === code) { m[i] = 1; any++; }
    if (!any) continue;
    areas[cls] = any * o.mpp * o.mpp;
    polys.push(...polysOf(m, w, h, cls, tolPx, minPx, o.mpp));
  }
  // daraxt faqat yashil hududda (bino tomidagi soyalar emas)
  const tr = tree.slice(); for (let i = 0; i < tr.length; i++) if (lab[i] !== 1) tr[i] = 0;
  const trees = findTrees(tr, w, h, o.mpp, pal ? 0.5 : o.treeSens);
  return { w, h, mpp: o.mpp, lab, tree: tr, polys, trees, areas, mode: pal ? 'palitra' : 'qoida' };
}

/* ---------- 5. joylashuv va eksport ---------- */

/** WGS84 → UTM (shimoliy yarimshar), m */
export function llToUtm(lon: number, lat: number, zone = 42): XY {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const phi = lat * Math.PI / 180, lam = lon * Math.PI / 180, lam0 = ((zone - 1) * 6 - 180 + 3) * Math.PI / 180;
  const sn = Math.sin(phi), cs = Math.cos(phi), tn = Math.tan(phi);
  const N = a / Math.sqrt(1 - e2 * sn * sn), T = tn * tn, C = ep2 * cs * cs, A = cs * (lam - lam0);
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * phi)
    + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * phi) - (35 * e2 ** 3 / 3072) * Math.sin(6 * phi));
  const E = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000;
  const Nn = k0 * (M + N * tn * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
  return [E, Nn];
}

/** Rasm joylashuvi: burchaklarning lon/lat chegarasi (shimol tepada) — Master reja kadrlari bilan keladi */
export interface LsGeo { bbox: [number, number, number, number] }
export interface LsXf { crs: 'utm42' | 'mahalliy'; toM: (p: XY) => XY; toLL?: (p: XY) => XY }

/** Ishchi px → dunyo. roi — rasm ulushida (0..1); geo boʻlmasa — mahalliy metr (hudud chap-pastki burchagi 0,0) */
export function lsXf(w: number, h: number, mpp: number, roi: [number, number, number, number], geo?: LsGeo | null): LsXf {
  if (!geo) return { crs: 'mahalliy', toM: ([x, y]) => [x * mpp, (h - y) * mpp] };
  const [W, S, E, N] = geo.bbox;
  const toLL = ([x, y]: XY): XY => [W + (roi[0] + (x / w) * (roi[2] - roi[0])) * (E - W), N - (roi[1] + (y / h) * (roi[3] - roi[1])) * (N - S)];
  return { crs: 'utm42', toLL, toM: p => { const [lo, la] = toLL(p); return llToUtm(lo, la, 42); } };
}
/** geo dan ishchi pikselning metr oʻlchami */
export function geoMpp(geo: LsGeo, roi: [number, number, number, number], w: number): number {
  const [W, S, E, N] = geo.bbox, lat = (S + N) / 2;
  return ((E - W) * (roi[2] - roi[0]) * 111320 * Math.cos(lat * Math.PI / 180)) / w;
}

export type LsShow = Record<LsCls | 'daraxt', boolean>;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** DXF (metr): har sinf — yopiq LWPOLYLINE + SOLID shtrix, daraxt — CIRCLE (markaz, toj radiusi), hudud ramkasi va izoh */
export async function lsDxf(R: LsRes, xf: LsXf, show: LsShow, note: string): Promise<string> {
  const X = await import('@tarikjabiri/dxf');
  const w = new X.DxfWriter(); w.setUnits(X.Units.Meters);
  for (const k of [...LS_CLS, 'daraxt'] as const) if (show[k]) w.addLayer(LAYER[k][0], LAYER[k][1], 'CONTINUOUS');
  w.addLayer('L-HUDUD', 7, 'CONTINUOUS'); w.addLayer('L-IZOH', 7, 'CONTINUOUS');
  const P = (p: XY) => { const m = xf.toM(p); return [r2(m[0]), r2(m[1])] as XY; };
  for (const pg of R.polys) {
    if (!show[pg.cls]) continue;
    const layerName = LAYER[pg.cls][0], trueColor = String(LS_COLOR[pg.cls]);
    const rings = [pg.outer, ...pg.holes].map(r => r.map(P));
    if (pg.cls !== 'bino') {
      const bp = new X.HatchBoundaryPaths();
      for (const r of rings) bp.addPolylineBoundary(new X.HatchPolylineBoundary(r.map(q => X.vertex(q[0], q[1]))));
      w.addHatch(bp, X.pattern({ name: X.HatchPredefinedPatterns.SOLID }), { layerName, trueColor } as never);
    }
    for (const r of rings) w.addLWPolyline(r.map(q => ({ point: X.point2d(q[0], q[1]) })), { layerName, flags: X.LWPolylineFlags.Closed });
  }
  if (show.daraxt) for (const t of R.trees) { const c = P([t.x, t.y]); w.addCircle(X.point3d(c[0], c[1], 0), r2(t.r * R.mpp), { layerName: LAYER.daraxt[0] }); }
  const fr = [P([0, 0]), P([R.w, 0]), P([R.w, R.h]), P([0, R.h])];
  w.addLWPolyline(fr.map(q => ({ point: X.point2d(q[0], q[1]) })), { layerName: 'L-HUDUD', flags: X.LWPolylineFlags.Closed });
  const th = Math.max(0.8, R.w * R.mpp / 120), at = P([0, R.h]);
  w.addText(X.point3d(at[0], at[1] - th * 2, 0), th, note, { layerName: 'L-IZOH' });
  return w.stringify().replace(/[^\x00-\x7f]/g, ch => '\\U+' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
}

/** GeoJSON: har sinf bitta MultiPolygon (`toifa`, `maydon_m2`, `bolaklar`) va daraxt nuqtalari (`toj_d_m`); geo boʻlsa WGS84, aks holda mahalliy metr */
export function lsGeoJson(R: LsRes, xf: LsXf, show: LsShow, note: string): object {
  const T = (p: XY): number[] => { const q = xf.toLL ? xf.toLL(p) : xf.toM(p); return xf.toLL ? [+q[0].toFixed(7), +q[1].toFixed(7)] : [r2(q[0]), r2(q[1])]; };
  const close = (r: XY[], ccw: boolean) => { const c = r.map(T); const a = ringArea(c.map(q => [q[0], q[1]] as XY)); if ((a > 0) !== ccw) c.reverse(); return [...c, c[0]]; };
  // har sinf — bitta MultiPolygon: Master rejaning «Qatlamlar» importi uni «yer» (toifali) deb oladi, mayda binolar deb emas
  const features: object[] = [];
  for (const cls of LS_CLS) {
    const ps = R.polys.filter(p => p.cls === cls);
    if (!show[cls] || cls === 'bino' || !ps.length) continue;
    features.push({ type: 'Feature', properties: { toifa: LS_NAME[cls], maydon_m2: Math.round(ps.reduce((s, p) => s + p.area, 0)), bolaklar: ps.length, manba: note },
      geometry: { type: 'MultiPolygon', coordinates: ps.map(pg => [close(pg.outer, true), ...pg.holes.map(h => close(h, false))]) } });
  }
  if (show.daraxt) for (const t of R.trees) features.push({ type: 'Feature', properties: { toifa: LS_NAME.daraxt, toj_d_m: r2(2 * t.r * R.mpp), manba: note }, geometry: { type: 'Point', coordinates: T([t.x, t.y]) } });
  return { type: 'FeatureCollection', ...(xf.crs === 'mahalliy' ? { crs: { type: 'name', properties: { name: 'mahalliy metr' } } } : {}), features };
}
