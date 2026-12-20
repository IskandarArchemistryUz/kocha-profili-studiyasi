/**
 * 19.12.2026 (egasi: «tor kvartiralarni ham DBN boʻyicha tekshirsin»): faqat Ukraina loyihalari. Shablon bergan rejada ДБН В.2.2-15:2019, 5.19–5.22
 * oʻlchamidan kichik xona boʻlsa, uning ichki devori (shu chiziqdagi qoʻshni xonalar bilan birga) suriladi. Surilish qabul qilinadi, agar
 * kamchilik kamaysa va: yashash xonalari, kiyimxona, dahliz oʻz minimumida qolsa, eshik va tutashuv ustma-ust tushmasa, devor derazaga
 * tiralmasa, kirish eshigi dahlizda qolsa. Topologiya (xonalar, eshiklar soni) oʻzgarmaydi.
 */
type XY = [number, number];
type Cut = { k: 'door' | 'open' | 'slide'; s: number; w: number; side?: 1 | -1; hinge?: 0 | 1 };
export interface RepLocal { rooms: { r: [number, number, number, number]; kind: string; poly?: XY[] }[]; walls: { a: XY; b: XY; cuts: Cut[] }[]; entry: [number, number]; kitchen?: [XY, XY]; master: boolean }

const T = 0.1, EPS = 0.06, LIVE = ['umumiy', 'xona', 'yotoq', 'master'];
const ar = (r: XY[]) => Math.abs(r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
/** Konturga kesiladigan rejada xonaning haqiqiy (kesilgandan keyingi) sof maydoni va eni */
export type Eff = (poly: XY[]) => { w: number; A: number };
/** Poligonda (L shakl) eng tor qism hisoblanmaydi — poligonli xona eni bu yerda baholanmaydi, faqat maydoni */
const dims = (q: RepLocal['rooms'][0], eff?: Eff) => { if (eff) { const [x0, y0, x1, y1] = q.r; return { ...eff(q.poly ?? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), long: Math.max(x1 - x0, y1 - y0) }; } const [x0, y0, x1, y1] = q.r, a = x1 - x0, b = y1 - y0, n = (a - T) * (b - T); return { w: Math.min(a, b) - T, long: Math.max(a, b), A: q.poly ? ar(q.poly) * n / (a * b) : n }; };

/** Kamchiliklar yigʻindisi: DBN bandlari — ogʻir, jihoz sigʻishi — yengil; [jami, kamchiligi bor xonalar] */
export function repScore(L: RepLocal, k: number, eff?: Eff, hallMax = 15.2): [number, number[]] {
  let s = 0; const bad: number[] = [];
  const need = (i: number, v: number, min: number, wt: number) => { if (v < min - (min > 3.2 ? 0.04 : 0.005)) { s += wt * (1 + (min - v) / min); if (!bad.includes(i)) bad.push(i); } };
  const DM = L.rooms.map(q => dims(q, eff)), san = L.rooms.map((q, i) => [q, i] as const).filter(([q]) => q.kind === 'sanuzel');
  const best = san.length ? san.reduce((p, q) => DM[q[1]].A > DM[p[1]].A ? q : p)[1] : -1;
  const sep = L.rooms.some(q => q.kind === 'vanna') && L.rooms.some(q => q.kind === 'hx');
  L.rooms.forEach((q, i) => {
    const { w, A, long } = DM[i], P = !!q.poly && !eff;
    if (LIVE.includes(q.kind)) {
      const bed = q.kind === 'yotoq' || q.kind === 'master';
      if (!P) need(i, w, bed ? 2.4 : 3.0, 20);
      need(i, A, q.kind === 'umumiy' ? 16 : q.kind === 'xona' ? 14 : q.kind === 'master' ? 12 : 9, 12);
      if (A > 55) s += 20;
    } else if (q.kind === 'oshxona') { if (!P) need(i, w, 2.3, 8); need(i, A, k <= 1 ? 7 : 8, 8); }
    else if (q.kind === 'prixojaya') { if (!P) need(i, w, 1.6, 10); if (A > 12.5) s += 2 + (A - 12.5) + (A > hallMax ? 30 : 0); }
    else if (q.kind === 'xoll') { if (!P) need(i, w, 1.5, 8); }
    else if (q.kind === 'sanuzel') { need(i, w, 1.5, 4); if (i === best && !sep) need(i, A, 4.9, 10); else need(i, A, 3.3, 3); if (A > 7) s += 3 + (A - 7); }
    else if (q.kind === 'vanna') { need(i, A, 3.3, 8); need(i, w, 1.5, 4); if (A > 8) s += 3; }
    else if (q.kind === 'hx') { need(i, A, 1.5, 8); need(i, w, 0.9, 6); if (A > 4) s += 2 + (A - 4); }
    else if (w < 0.8) s += 6;
    if (!LIVE.includes(q.kind) && long > 9) s += 1;
  });
  return [s, bad];
}
const edgesOn = (q: RepLocal['rooms'][0], ax: 0 | 1, at: number): [number, number][] => {
  const o = 1 - ax;
  if (!q.poly) return Math.abs(q.r[ax] - at) < EPS || Math.abs(q.r[ax + 2] - at) < EPS ? [[q.r[o], q.r[o + 2]]] : [];
  return q.poly.flatMap((p, i) => { const n = q.poly![(i + 1) % q.poly!.length]; return Math.abs(p[ax] - at) < EPS && Math.abs(n[ax] - at) < EPS ? [[Math.min(p[o], n[o]), Math.max(p[o], n[o])] as [number, number]] : []; });
};
/** Chiziq boʻlagi: R xonadan boshlab shu chiziqqa tutash hamma xona qirralari */
function span(L: RepLocal, i: number, ax: 0 | 1, at: number): [number, number] | null {
  const E = edgesOn(L.rooms[i], ax, at); if (!E.length) return null;
  let [lo, hi] = E[0]; const all = L.rooms.flatMap(q => edgesOn(q, ax, at));
  for (let ch = true; ch;) { ch = false; for (const [a, b] of all) if (Math.min(b, hi) - Math.max(a, lo) > 0.02 && (a < lo - 1e-6 || b > hi + 1e-6)) { lo = Math.min(lo, a); hi = Math.max(hi, b); ch = true; } }
  return [lo, hi];
}
const axOf = (w: { a: XY; b: XY }): 0 | 1 | -1 => Math.abs(w.a[0] - w.b[0]) < 1e-6 ? 0 : Math.abs(w.a[1] - w.b[1]) < 1e-6 ? 1 : -1;
/** Devordagi teshik oraligʻi (devor boʻylab koordinatada) */
const cutSpan = (w: { a: XY; b: XY }, c: Cut): [number, number] => { const o = (1 - axOf(w)) as 0 | 1, d = Math.sign(w.b[o] - w.a[o]), p = w.a[o] + d * c.s, q = p + d * c.w; return [Math.min(p, q), Math.max(p, q)]; };
const setCut = (w: { a: XY; b: XY }, c: Cut, lo: number, hi: number) => { const o = (1 - axOf(w)) as 0 | 1; c.w = hi - lo; c.s = w.b[o] > w.a[o] ? lo - w.a[o] : w.a[o] - hi; };

/** Tutashuvlar eshik ustiga tushmasin, eshiklar devor ichida va bir-birini yopmasin: buzilishlar soni */
function clashes(L: RepLocal): number {
  let n = 0;
  for (const w of L.walls) {
    const ax = axOf(w); if (ax < 0 || !w.cuts.length) continue; const o = (1 - ax) as 0 | 1, lo = Math.min(w.a[o], w.b[o]), hi = Math.max(w.a[o], w.b[o]), C = w.cuts.map(c => cutSpan(w, c)).sort((p, q) => p[0] - q[0]);
    const J = L.walls.filter(x => x !== w && axOf(x) === o && [x.a, x.b].some(p => Math.abs(p[ax as 0 | 1] - w.a[ax as 0 | 1]) < EPS)).map(x => x.a[o]);
    C.forEach(([p, q], i) => { if (p < lo + 0.04 || q > hi - 0.04) n++; if (i && p < C[i - 1][1] + 0.05) n++; n += J.filter(j => j > p - 0.06 && j < q + 0.06).length; });
  }
  return n;
}
function shift(L0: RepLocal, ax: 0 | 1, at: number, lo: number, hi: number, d: number): RepLocal | null {
  const L: RepLocal = JSON.parse(JSON.stringify(L0)), o = (1 - ax) as 0 | 1, inS = (a: number, b: number) => Math.min(Math.max(a, b), hi) - Math.max(Math.min(a, b), lo) > 0.02;
  // avval — chiziq uchlaridagi oʻtuvchi devorlarda surilish yoʻlidagi eshiklar: eshik devor bilan birga, ochiq oʻtish qisqaradi
  const a0 = Math.min(at, at + d) - 0.12, a1 = Math.max(at, at + d) + 0.12;
  for (const w of L.walls) {
    if (axOf(w) !== o || w.a[o] < lo - EPS || w.a[o] > hi + EPS) continue;
    const w0 = Math.min(w.a[ax], w.b[ax]), w1 = Math.max(w.a[ax], w.b[ax]);
    const thru = w0 < at - EPS && w1 > at + EPS, sp = w.cuts.map(c => cutSpan(w, c));
    if (!thru) {   // uchi shu chiziqda: uzayadi / qisqaradi, teshiklar oʻrnida qoladi
      const e = Math.abs(w.a[ax] - at) < EPS ? w.a : Math.abs(w.b[ax] - at) < EPS ? w.b : null; if (!e) continue;
      e[ax] = at + d; if (Math.abs(w.a[ax] - w.b[ax]) < 0.3) return null;
      const n0 = Math.min(w.a[ax], w.b[ax]) + 0.08, n1 = Math.max(w.a[ax], w.b[ax]) - 0.08;
      w.cuts.forEach((c, i) => { let [p, q] = sp[i]; if (c.k === 'open') { p = Math.max(p, n0); q = Math.min(q, n1); } else if (q > n1) { p -= q - n1; q = n1; } else if (p < n0) { q += n0 - p; p = n0; } setCut(w, c, p, q); });
      if (w.cuts.some(c => c.w < (c.k === 'open' ? 0.9 : 0.55))) return null;
      continue;
    }
    w.cuts.forEach((c, i) => { let [p, q] = sp[i]; if (q < a0 || p > a1) return; const right = (p + q) / 2 > at; if (right !== d > 0) return; if (c.k === 'open') { if (right) p += d; else q += d; } else { p += d; q += d; } setCut(w, c, p, q); });
    if (w.cuts.some(c => c.w < (c.k === 'open' ? 0.9 : 0.55))) return null;
  }
  for (const q of L.rooms) {
    if (q.poly) {
      if (!edgesOn(q, ax, at).some(([a, b]) => inS(a, b))) continue;
      q.poly = q.poly.map(p => Math.abs(p[ax] - at) < EPS && p[o] > lo - EPS && p[o] < hi + EPS ? (ax ? [p[0], at + d] : [at + d, p[1]]) as XY : p);
      const X = q.poly.map(p => p[0]), Y = q.poly.map(p => p[1]); q.r = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; continue;
    }
    if (!inS(q.r[o], q.r[o + 2])) continue;
    if (Math.abs(q.r[ax] - at) < EPS) q.r[ax] = at + d; else if (Math.abs(q.r[ax + 2] - at) < EPS) q.r[ax + 2] = at + d;
    if (q.r[ax + 2] - q.r[ax] < 0.9) return null;
  }
  for (const w of L.walls) if (axOf(w) === ax && Math.abs(w.a[ax] - at) < EPS) { const l = Math.min(w.a[o], w.b[o]), h = Math.max(w.a[o], w.b[o]); if (!inS(l, h)) continue; if (l < lo - EPS || h > hi + EPS) return null; w.a[ax] = at + d; w.b[ax] = at + d; }
  if (L.kitchen) { const K = L.kitchen, near = K.map(p => Math.abs(p[ax] - at) <= 0.7 && p[o] > lo - 0.3 && p[o] < hi + 0.3); if (near[0] && near[1] || near[0] !== near[1]) K.forEach((p, i) => { if (near[i]) p[ax] += d; }); if (Math.hypot(K[0][0] - K[1][0], K[0][1] - K[1][1]) < 1.8 && Math.hypot(L0.kitchen![0][0] - L0.kitchen![1][0], L0.kitchen![0][1] - L0.kitchen![1][1]) >= 1.8) return null; }
  return L;
}
/** Kirish eshigi (0,9 m) dahlizda qancha zaxira bilan turibdi */
const entryGap = (L: RepLocal): number => Math.max(...L.rooms.filter(q => ['prixojaya', 'xoll'].includes(q.kind)).map(q => { const [x, y] = L.entry, [a, b, c, d] = q.r; if (x < a - 0.1 || x > c + 0.1 || y < b - 0.1 || y > d + 0.1) return -1; const onU = Math.min(Math.abs(y - b), Math.abs(y - d)) < 0.15; return onU ? Math.min(x - a, c - x) : Math.min(y - b, d - y); }), -1);

/** onWin(p) — mahalliy nuqta kontur derazasiga tushadi. Kamchilik boʻlmasa yoki kamaymasa — L oʻzi qaytadi */
export function repairLocal<L0 extends RepLocal>(L0: L0, k: number, onWin: (p: XY) => boolean, eff?: Eff): L0 {
  // dahliz 16 m² dan (sane) oshmasin; asl rejada allaqachon kattaroq boʻlsa — undan kichraymasa ham mayli, bu surishni toʻxtatmaydi
  const hm = L0.rooms.some(q => q.kind === 'prixojaya' && dims(q, eff).A > 15.2) ? Infinity : 15.2;
  let L: RepLocal = L0, [sc, bad] = repScore(L0, k, eff, hm); if (!bad.length) return L0;
  const c0 = clashes(L0), g0 = Math.min(0.5, entryGap(L0)), ext = [0, 1].map(ax => [Math.min(...L0.rooms.map(q => q.r[ax])), Math.max(...L0.rooms.map(q => q.r[ax + 2]))]);
  // yashash xonasi chuqurligi 6 m dan (yoki avvalgisidan) oshmasin
  const dep = L0.rooms.map(q => LIVE.includes(q.kind) ? [0, 1].map(ax => Math.max(6, q.r[ax + 2] - q.r[ax]) + 0.005) : null);
  for (let it = 0; it < 8 && bad.length; it++) {
    let best: RepLocal | null = null, bs = sc - 0.02, bb = bad;
    const seen = new Set<string>(), tryIdx = it % 2 ? L.rooms.map((_, i) => i) : bad;
    for (const i of tryIdx) for (const ax of [0, 1] as const) {
      const q = L.rooms[i], lines = q.poly ? [...new Set(q.poly.map(p => p[ax]))] : [q.r[ax], q.r[ax + 2]];
      for (const at of lines) {
        if (at < ext[ax][0] + EPS || at > ext[ax][1] - EPS) continue;
        const s = span(L, i, ax, at); if (!s) continue; const key = `${ax} ${at.toFixed(2)} ${s[0].toFixed(2)}`; if (seen.has(key)) continue; seen.add(key);
        // juft surish: shu xona va narigi qoʻshnisi (masalan yoʻlak) eni saqlanib, ikkala chiziq birga suriladi — joy uchinchi xonadan olinadi
        const pairs: (number | null)[] = [null, ...new Set(L.rooms.filter((r, j) => j !== i && !r.poly && r.r[1 - ax] < s[1] - 0.02 && r.r[3 - ax] > s[0] + 0.02).flatMap(r => Math.abs(r.r[ax] - at) < EPS && at < q.r[ax + 2] - EPS === false ? [r.r[ax + 2]] : Math.abs(r.r[ax + 2] - at) < EPS && at < q.r[ax + 2] - EPS ? [r.r[ax]] : []))];
        for (const at2 of pairs) for (let n = 1; n <= 40; n++) for (const sg of [1, -1]) {
          const d = sg * n * 0.05; let X: RepLocal | null;
          if (at2 == null) X = shift(L, ax, at, s[0], s[1], d);
          else {
            if (at2 < ext[ax][0] + EPS || at2 > ext[ax][1] - EPS) continue;
            const j = L.rooms.findIndex((r, m) => m !== i && !r.poly && (Math.abs(r.r[ax] - at2) < EPS && Math.abs(r.r[ax + 2] - at) < EPS || Math.abs(r.r[ax + 2] - at2) < EPS && Math.abs(r.r[ax] - at) < EPS)); if (j < 0) continue;
            const s2 = span(L, j, ax, at2); if (!s2) continue;
            // oldingi chiziq avval suriladi (oradagi xona hech qachon yopilib qolmaydi)
            const first = (at2 - at) * d > 0, Y = first ? shift(L, ax, at2, s2[0], s2[1], d) : shift(L, ax, at, s[0], s[1], d);
            X = Y && (first ? shift(Y, ax, at, s[0], s[1], d) : shift(Y, ax, at2, s2[0], s2[1], d));
            const o2 = 1 - ax; if (X && s2.filter(v => v < ext[o2][0] + EPS || v > ext[o2][1] - EPS).some(v => onWin((ax ? [v, at2 + d] : [at2 + d, v]) as XY))) continue;
          }
          if (!X) continue;
          const [x, b] = repScore(X, k, eff, hm), tot = x + n * 0.004; if (tot >= bs) continue;
          if (X.rooms.some((r, j) => dep[j] && (r.r[2] - r.r[0] > dep[j]![0] || r.r[3] - r.r[1] > dep[j]![1]))) continue;
          if (clashes(X) > c0 || entryGap(X) < g0 - 1e-6) continue;
          const o = 1 - ax, ends = s.filter(v => v < ext[o][0] + EPS || v > ext[o][1] - EPS).map(v => (ax ? [v, at + d] : [at + d, v]) as XY); if (ends.some(onWin)) continue;
          best = X; bs = tot; bb = b;
        }
      }
    }
    if (!best) { if (it % 2) break; continue; }
    L = best; sc = repScore(L, k, eff, hm)[0]; bad = bb;
  }
  return L as L0;
}
