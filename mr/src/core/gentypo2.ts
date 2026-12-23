/**
 * 11.12 (egasi «ok», jahon usullari prototipi /mnt/project-files/lab-ozgarishlar-10-12/jahon-tipologiyalar-insolyatsiya.png):
 * ochiq kvartal (alohida binolar chet boʻylab), klaster («U» guruhlar, janubga ochiq) va siniq lamel (zigzag sharq–gʻarb qatorlari).
 * Masofa: uzun parallel fasadlar k·H, toretslar max(6, 0,3·k·H) (ShNQ 2.07.01-23, 79-band 2-jadval); k = 2, 7-izoh bilan 1
 * (siniq lamel — doim 2: zigzag qatorlar bir-birini soyalaydi, prototipda yarim masofa UMN ni kamaytirdi).
 * Joylashdan keyin: meʼyorga keltirish (balandrogʻi pasayadi, sigʻmasa kichigi olinadi) va boʻsh joylarni 30/24/18 m seksiya bilan toʻldirish.
 */
import { dbnMaxH, dbnSep } from '../norms/sets';
import polygonClipping from 'polygon-clipping';
import type { XY } from './geo';

export interface T2 { ring: XY[]; floors: number }
export interface T2Opt { D: number; minF: number; maxF: number; floorH: number; k: number; seed: number; /** kvartal chetidan chekinish, m */ sb?: number; /** torets oraligʻi kamida, m (sukut — FIRE_T) */ ft?: number; /** 19.12.2026: UA — DBN eng kichik masofalari (15 / 20 m), k — quyosh koeffitsiyenti */ ua?: boolean }

/** 19.12 (egasi: «proyezdga joy yetadigan qilib ochish kerak»): yongʻin yoʻlagi sigʻadigan eng kichik oraliqlar, m — torets 9 (4,2 m yoʻlak + 2 × 2,4), fasadlar orasi 14,5 (675-band: devordan 5 m + 4,2 m + 5 m) */
const FIRE_T = 9, FIRE_F = 14.5, FIRE_G = 14.5;   // FIRE_G — «U» guruhlar orasi (shimoliy qanot fasadi oldida yoʻlak)
const area = (r: XY[]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const len = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const P = (r: XY[]) => [[...r, r[0]].map(p => [p[0], p[1]] as [number, number])];
const rot = (r: XY[], deg: number): XY[] => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return r.map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c] as XY); };
const box = (r: XY[]) => ({ x0: Math.min(...r.map(p => p[0])), x1: Math.max(...r.map(p => p[0])), y0: Math.min(...r.map(p => p[1])), y1: Math.max(...r.map(p => p[1])) });
const rect = (x: number, y: number, w: number, h: number): XY[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const gfa = (S: T2[]) => S.reduce((a, s) => a + area(s.ring) * s.floors, 0);
const rng = (seed: number) => { let s = ((seed + 1) * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const fits = (r: XY[], A: XY[]) => { try { const d = polygonClipping.difference(P(r) as never, P(A) as never); let x = 0; for (const pg of d) x += area(pg[0].slice(0, -1) as XY[]); return x < 1; } catch { return false; } };
const clipIn = (r: XY[], A: XY[]): XY[] | null => { if (fits(r, A)) return r; try { const x = polygonClipping.intersection(P(r) as never, P(A) as never); let best: XY[] | null = null, ba = 0; for (const pg of x) { const q = pg[0].slice(0, -1) as XY[], a = area(q); if (a > ba) { ba = a; best = q; } } return best && ba >= 0.7 * area(r) ? best : null; } catch { return null; } };
const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const polyD = (A: XY[], B: XY[]) => { let d = Infinity; for (const p of A) for (let i = 0; i < B.length; i++) d = Math.min(d, segD(p, B[i], B[(i + 1) % B.length])); for (const p of B) for (let i = 0; i < A.length; i++) d = Math.min(d, segD(p, A[i], A[(i + 1) % A.length])); if (d > 0.01) return d; try { if (polygonClipping.intersection(P(A) as never, P(B) as never).length) return 0; } catch { /* */ } return d; };
function axis(r: XY[]) { let bl = 0, u: XY = [1, 0], sl = Infinity; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = len(a, b); if (L > bl) { bl = L; u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; } if (L > 1) sl = Math.min(sl, L); } return { u, L: bl, S: sl }; }
const pin = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const rectIn = (q: XY[], A: XY[]) => { for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; for (let t = 0; t <= 1.0001; t += 0.25) if (!pin([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], A)) return false; } const bx = box(q); return !A.some(p => p[0] > bx.x0 + 0.1 && p[0] < bx.x1 - 0.1 && p[1] > bx.y0 + 0.1 && p[1] < bx.y1 - 0.1); };
/** ramka: sharq–gʻarbga ≤ 30° yaqin eng uzun qirra burchagi */
function frame(A: XY[]) { let th = 0, bl = 0; for (let i = 0; i < A.length; i++) { const a = A[i], b = A[(i + 1) % A.length], L = len(a, b); let d = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; d = ((d % 180) + 270) % 180 - 90; if (Math.abs(d) <= 30 && L > bl) { bl = L; th = d; } } return th; }
const inFrame = (A: XY[], fn: (AR: XY[]) => T2[]): T2[] => { const th = frame(A), AR = rot(A, -th); return fn(AR).map(s => ({ ...s, ring: rot(s.ring, th) })); };

/** uzun fasadlar orasi: k·H; UA — DBN 15 / 20 m dan kam emas */
const sepL = (o: T2Opt, H: number) => o.ua ? Math.max(o.k * H, dbnSep(H)) : o.k * H;
/** juftlik talabi: uzun parallel (ustma-ust proyeksiyali) fasadlar k·H, qolgani torets max(6, 0,3·k·H); fasadma-fasad yopishish — buzilish */
function need(a: T2, b: T2, o: T2Opt): { d: number; req: number; long: boolean } {
  const d = polyD(a.ring, b.ring), H = Math.max(a.floors, b.floors) * o.floorH, A = axis(a.ring), B = axis(b.ring);
  let long = false;
  if (A.L / A.S >= 1.6 && B.L / B.S >= 1.6 && Math.abs(A.u[0] * B.u[0] + A.u[1] * B.u[1]) > 0.85) {
    const pr = (r: XY[]) => r.map(p => p[0] * A.u[0] + p[1] * A.u[1]), pa = pr(a.ring), pb = pr(b.ring);
    long = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb)) > 2;
  }
  if (long && d <= 0.5) return { d: 0.6, req: sepL(o, H), long };
  return { d, req: long ? Math.max(FIRE_F, sepL(o, H)) : Math.max(o.ft ?? FIRE_T, 0.3 * o.k * H), long };
}
/**
 * 19.12: binoning kamida bitta uzun tomoni yongʻin mashinasiga ochiqmi (666, 675-bandlar; core/firenet.ts lowRepair bilan bir xil oʻlchov):
 * koʻcha tomonda — chekinish bilan devor koʻchadan ≤ 8,5 m; hovlida — devordan 5 m narida 4,2 m yoʻlak butun uzunligi boʻylab sigʻadi
 */
export function fireOpen(r: XY[], R: XY[][], A: XY[], sb: number): boolean {
  const L = r.map((p, i) => len(p, r[(i + 1) % r.length])), mx = Math.max(...L), near = R.filter(x => x !== r && polyD(x, r) < 11), edge = (q: XY) => { let d = Infinity; for (let i = 0; i < A.length; i++) d = Math.min(d, segD(q, A[i], A[(i + 1) % A.length])); return pin(q, A) ? -d : d; };
  return r.some((a, i) => {
    if (L[i] < 0.6 * mx) return false;
    const b = r[(i + 1) % r.length], u: XY = [(b[0] - a[0]) / L[i], (b[1] - a[1]) / L[i]]; let n: XY = [u[1], -u[0]]; if (pin([(a[0] + b[0]) / 2 + n[0] * 0.3, (a[1] + b[1]) / 2 + n[1] * 0.3], r)) n = [-n[0], -n[1]];
    const at = (t: number, o: number): XY => [a[0] + u[0] * t + n[0] * o, a[1] + u[1] * t + n[1] * o];
    if ([0.05, 0.27, 0.5, 0.73, 0.95].every(k => edge(at(L[i] * k, 8.4)) >= sb)) return true;
    for (let t = 0; t <= L[i]; t += 1) { const q = at(t, 7.15); if (edge(q) > sb - 2.1 || near.some(x => pin(q, x) || Math.min(...x.map((p, j) => segD(q, p, x[(j + 1) % x.length]))) < 3)) return false; }
    return true;
  });
}
/** meʼyorga keltirish: eng yomon juftlikda balandrogʻi pasayadi, minF ga sigʻmasa — kichigi olinadi */
function fix(S0: T2[], o: T2Opt): T2[] {
  const S = S0.map(x => ({ ...x }));
  for (let it = 0; it < 400; it++) {
    let w: [number, number, number] | null = null;
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const n = need(S[i], S[j], o); if (n.d > 0.5 && n.d < n.req - 0.3) { const r = n.d / n.req; if (!w || r < w[2]) w = [i, j, r]; } }
    if (!w) break;
    const [i, j] = w, n = need(S[i], S[j], o), hMax = o.ua && n.long ? dbnMaxH(n.d + 0.3, true, o.k) : n.long ? n.d / o.k : n.d < 6 ? 0 : n.d / (0.3 * o.k), f = n.d < (n.long ? FIRE_F : o.ft ?? FIRE_T) - 0.3 ? 0 : Math.floor(hMax / o.floorH);
    if (f >= o.minF) { for (const x of [S[i], S[j]]) x.floors = Math.min(x.floors, f); }
    else S.splice(area(S[i].ring) < area(S[j].ring) ? i : j, 1);
  }
  return S;
}
/** boʻsh joylar: 30 / 24 / 18 m seksiya (ikki yoʻnalish), qavati qoʻshnilar talabi bilan; yaxshisi olinadi */
function fillVoids(A: XY[], S0: T2[], o: T2Opt): T2[] {
  const th0 = frame(A); let best = S0;
  for (const th of [th0, th0 + 90]) {
    const AR = rot(A, -th), S = S0.map(s => ({ ...s, ring: rot(s.ring, -th) })), B = box(AR), n0 = S.length, bxs = S.map(s => box(s.ring));
    const fitF = (q: XY[]): number => {
      const b = box(q); let f = o.maxF;
      for (let i = 0; i < S.length && f >= o.minF; i++) {
        const c = bxs[i], gd = Math.hypot(Math.max(0, c.x0 - b.x1, b.x0 - c.x1), Math.max(0, c.y0 - b.y1, b.y0 - c.y1));
        if (gd > sepL(o, o.maxF * o.floorH) + 1) continue;
        if (gd < 0.5 && !(Math.abs(c.y0 - b.y0) < 0.1 && Math.abs(c.y1 - b.y1) < 0.1)) return 0;   // 19.12: faqat toretsma-torets yopishadi — fasad oldi yongʻin yoʻlagiga ochiq qoladi
        if (gd < 0.01 && Math.max(0, Math.min(c.x1, b.x1) - Math.max(c.x0, b.x0)) * Math.max(0, Math.min(c.y1, b.y1) - Math.max(c.y0, b.y0)) > 1) return 0;
        while (f >= o.minF) { const n = need({ ring: q, floors: f }, S[i], o); if (n.d <= 0.5 || n.d >= n.req - 0.3) break; f--; }
      }
      // yangi seksiya yoʻlaksiz qolmasin va qoʻshnisining oxirgi ochiq tomonini toʻsmasin
      if (f >= o.minF) { const R = S.map(s => s.ring), R2 = [...R, q], sb = o.sb ?? 6; if (!fireOpen(q, R, AR, sb) || R.some((r, i) => Math.hypot(Math.max(0, bxs[i].x0 - b.x1, b.x0 - bxs[i].x1), Math.max(0, bxs[i].y0 - b.y1, b.y0 - bxs[i].y1)) < 11 && fireOpen(r, R, AR, sb) && !fireOpen(r, R2, AR, sb))) return 0; }
      return f;
    };
    for (let y = B.y0; y + o.D <= B.y1; y += 2) for (let x = B.x0; x + 18 <= B.x1; x += 2) {
      let L = 0; for (const l of [30, 24, 18]) if (rectIn(rect(x, y, l, o.D), AR)) { L = l; break; } if (!L) continue;
      const q = rect(x, y, L, o.D), f = fitF(q); if (f < o.minF) continue;
      S.push({ ring: q, floors: f }); bxs.push(box(q)); x += L - 2;
    }
    if (S.length > n0) { const out = fix(S.map(s => ({ ...s, ring: rot(s.ring, th) })), o); if (gfa(out) > gfa(best)) best = out; }
  }
  return best;
}

/** Ochiq kvartal (Portzamparc): chet boʻylab alohida binolar (24/30/36 m), orasi torets masofasi, balandliklar har xil; har ikkinchi burchakda nuqtali uy 18 × 18 */
export function ochiqGen(A: XY[], o0: T2Opt): T2[] {
  const o = { ft: 6, ...o0 };   // ochiq kvartal: 6 m torets oraligʻidan 4,2 m yoʻlak oʻtadi; fasad oldini fireOpen saqlaydi
  const r = rng(o.seed), out: T2[] = [], n = A.length, D = o.D;
  for (let i = 0; i < n; i++) {
    const a = A[i], b = A[(i + 1) % n], L = len(a, b); if (L < 30) continue;
    const u: XY = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], N: XY = [-u[1], u[0]];
    let t = D + 6;
    while (t < L - D - 6) {
      const f = o.minF + Math.floor(r() * (o.maxF - o.minF + 1)), lb = [24, 30, 36][Math.floor(r() * 3)], gap = Math.max(o.ft ?? FIRE_T, 0.3 * o.k * o.maxF * o.floorH);
      const tb = Math.min(t + lb, L - D - 6); if (tb - t < 18) break;
      const ring: XY[] = [[a[0] + u[0] * t, a[1] + u[1] * t], [a[0] + u[0] * tb, a[1] + u[1] * tb], [a[0] + u[0] * tb + N[0] * D, a[1] + u[1] * tb + N[1] * D], [a[0] + u[0] * t + N[0] * D, a[1] + u[1] * t + N[1] * D]];
      if (fits(ring, A)) out.push({ ring, floors: f });
      t = tb + gap;
    }
    if (i % 2 === o.seed % 2) {
      const c = a, nx = A[(i + n - 1) % n], ln = len(nx, c), u2: XY = [(c[0] - nx[0]) / ln, (c[1] - nx[1]) / ln], p0: XY = [c[0] + u[0] - u2[0], c[1] + u[1] - u2[1]];
      const ring: XY[] = [p0, [p0[0] + u[0] * 18, p0[1] + u[1] * 18], [p0[0] + u[0] * 18 + N[0] * 18, p0[1] + u[1] * 18 + N[1] * 18], [p0[0] + N[0] * 18, p0[1] + N[1] * 18]];
      if (fits(ring, A)) out.push({ ring, floors: o.maxF });
    }
  }
  return fillVoids(A, fix(out, o), o);
}

/** toʻgʻri toʻrtburchak tana: boshi, uzun oʻqi, chap normali, uzunligi va eni; boshqa shaklda — null */
interface Bar { o: XY; u: XY; n: XY; L: number; D: number }
const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1];
const at = (b: Bar, s: number, v: number): XY => [b.o[0] + b.u[0] * s + b.n[0] * v, b.o[1] + b.u[1] * s + b.n[1] * v];
/** halqaning tana oʻqidagi oraligʻi: s — boʻylama, v — koʻndalang */
const span = (b: Bar, r: XY[]) => { const q = r.map((p): XY => { const d: XY = [p[0] - b.o[0], p[1] - b.o[1]]; return [dot(d, b.u), dot(d, b.n)]; }), s = q.map(p => p[0]), v = q.map(p => p[1]); return { s0: Math.min(...s), s1: Math.max(...s), v0: Math.min(...v), v1: Math.max(...v) }; };
function bar(r: XY[]): Bar | null {
  if (r.length !== 4) return null;
  const a = len(r[0], r[1]), b = len(r[0], r[3]); if (a < 1 || b < 1) return null;
  const p: XY = [(r[1][0] - r[0][0]) / a, (r[1][1] - r[0][1]) / a], q: XY = [(r[3][0] - r[0][0]) / b, (r[3][1] - r[0][1]) / b];
  if (Math.abs(dot(p, q)) > 0.02 || len(r[2], [r[1][0] + r[3][0] - r[0][0], r[1][1] + r[3][1] - r[0][1]]) > 0.1) return null;
  const [u, n, L, D] = a >= b ? [p, q, a, b] : [q, p, b, a];
  return u[0] * n[1] - u[1] * n[0] > 0 ? { o: r[0], u, n, L, D } : { o: [r[0][0] + n[0] * D, r[0][1] + n[1] * D], u, n: [-n[0], -n[1]], L, D };
}
export interface CutOpt { secLen: number; maxLen?: number; /** burchak seksiyasi qanotga necha metr kiradi */ proj?: number; floorH: number; /** eng kichik seksiya, m² */ minA?: number }
/** tana choklari: burchak uchlari (ext — burchakka qoʻshiladigan qanot maydoni), yoniga qanot taqalgan oraliqlar (blind); eng kam seksiya, keyin teng maydon */
function seams(L: number, D: number, lo: number | null, hi: number | null, blind: [number, number][], maxA: number, o: CutOpt): number[] | null {
  const pr = o.proj ?? 6, minA = o.minA ?? 275, T = o.secLen * D, N = Math.max(1, Math.round(L / 0.5)), h = L / N, mx = Math.min(o.maxLen ?? Infinity, o.secLen * 1.25), mxB = Math.min(o.maxLen ?? Infinity, o.secLen * 1.5);
  const best: ({ p: number; n: number; q: number; i: number } | null)[] = new Array(N + 1).fill(null); best[0] = { p: 0, n: 0, q: 0, i: -1 };
  for (let j = 1; j <= N; j++) for (let i = 0; i < j; i++) {
    const b0 = best[i]; if (!b0) continue; const a = i * h, b = j * h, w = b - a, cl = i === 0 && lo != null, ch = j === N && hi != null; if (cl && ch) continue;
    const A = w * D + (cl ? lo! : 0) + (ch ? hi! : 0), inB = blind.some(([x, y]) => x < b - 0.1 && y > a + 0.1); if (A > maxA + 0.5 || w > (inB ? mxB : mx) + 1e-6) continue;
    if ((cl || ch) && w < D + pr - 1.5 - 1e-6) continue;                                    // chokdagi oʻtma kvartira kamida 4,5 m
    let p = b0.p + (A < minA ? (minA - A) / D : 0) + (cl || ch ? Math.max(0, D + pr - w) : 0);
    if (j < N) for (const [x, y] of blind) { const gap = b <= x ? x - b : b >= y ? b - y : -Math.min(b - x, y - b); if (gap < pr) p += 2 * (pr - gap); }   // chok qanotdan kamida proj m narida: ikki chetda oʻtma kvartira
    p = Math.round(p * 1e3) / 1e3; const n = b0.n + 1, q = b0.q + ((A - T) / T) ** 2, c = best[j];
    if (!c || p < c.p || p === c.p && (n < c.n || n === c.n && q < c.q - 1e-9)) best[j] = { p, n, q, i };
  }
  if (!best[N]) return null; const out: number[] = []; for (let j = N; j > 0; j = best[j]!.i) out.unshift(j * h); return out;
}
/**
 * 22.12 (egasi: L7.8–L7.11, L1.3, J5 va K4 varaqlari): qanot taqalgan uzun bino (U-klaster asosi, taroq umurtqasi) choklari qanotga qarab qoʻyiladi —
 *  • uchidagi qanot: burilish joyi burchak seksiyasi, chok ichki burchakdan proj m narida (U shaklda ikki yarmi — koʻzgu nusxa);
 *  • oʻrtadagi qanot: seksiya chokidan kamida proj m narida, ikki chetda oʻtma kvartira qoladi.
 * Bino izi oʻzgarmaydi. Qanotning qolgani minA m² dan kichik boʻlsa, u butunlay burchakka qoʻshiladi
 */
export function wingCut<S2 extends { ring: XY[]; floors: number }>(S: S2[], o: CutOpt): (S2 & { corner?: boolean })[] {
  const pr = o.proj ?? 6, minA = o.minA ?? 275; interface Run { ids: number[]; b: Bar; f: number; cut: [number, number]; st: 0 | 1 | 2 }   // st: 1 — asos, 2 — qanot
  // bir chiziqda uchi uchiga taqalgan, eni va qavati teng seksiyalar — bitta tana
  const R: Run[] = [], left = S.map((_, i) => i).filter(i => bar(S[i].ring)).sort((i, j) => area(S[j].ring) - area(S[i].ring));
  while (left.length) {
    const i0 = left.shift()!, b = { ...bar(S[i0].ring)! }, ids = [i0];
    for (let k = 0; k < left.length; k++) {
      const x = S[left[k]], q = span(b, x.ring); if (x.floors !== S[i0].floors || Math.abs(q.v0) > 0.1 || Math.abs(q.v1 - b.D) > 0.1) continue;
      if (Math.abs(q.s0 - b.L) < 0.1) b.L = q.s1; else if (Math.abs(q.s1) < 0.1) { b.o = at(b, q.s0, 0); b.L -= q.s0; } else continue;
      ids.push(left[k]); left.splice(k, 1); k = -1;
    }
    R.push({ ids, b, f: S[i0].floors, cut: [0, 0], st: 0 });
  }
  const touch = R.map((m, i) => R.flatMap((a, j) => {
    if (i === j || Math.abs(dot(m.b.u, a.b.u)) > 0.02) return []; const q = span(m.b, [at(a.b, 0, 0), at(a.b, a.b.L, 0), at(a.b, a.b.L, a.b.D), at(a.b, 0, a.b.D)]), sg = Math.abs(q.v0 - m.b.D) < 0.1 ? 1 : Math.abs(q.v1) < 0.1 ? -1 : 0;
    return !sg || q.s0 < -0.6 || q.s1 > m.b.L + 0.6 ? [] : [{ j, sg, s0: Math.max(0, q.s0), s1: Math.min(m.b.L, q.s1), e: (dot(m.b.n, a.b.u) > 0) === (sg > 0) ? 0 as const : 1 as const }];
  }));
  const out: (S2 & { corner?: boolean })[] = [], ccw = (r: XY[]) => r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? r : [...r].reverse();
  for (const i of R.map((_, k) => k).filter(k => touch[k].length).sort((x, y) => touch[y].length - touch[x].length || R[y].b.L - R[x].b.L)) {
    const m = R[i], T = touch[i].filter(t => R[t.j].st !== 1); if (m.st || !T.length) continue;
    const D = m.b.D, L = m.b.L, maxA = m.f * o.floorH >= 28 ? 590 : 640;                    // yalpi maydon: kvartiralar ≤ 500 / 550 m² (188 va 190-bandlar) + zina-lift va yoʻlak
    const end = (hi: boolean) => {
      const c = T.filter(t => hi ? t.s1 > L - 0.6 : t.s0 < 0.6); if (c.length !== 1) return null; const a = R[c[0].j], rest = a.b.L - a.cut[0] - a.cut[1]; if (Math.abs(a.b.D - D) > 0.6) return null;
      return (rest - pr) * a.b.D >= minA - 1 ? { t: c[0], w: pr } : a.cut[0] + a.cut[1] === 0 && rest * a.b.D + (D + pr) * D <= maxA ? { t: c[0], w: rest } : null;
    };
    const lo = end(false), hi = end(true), bl = T.filter(t => t !== lo?.t && t !== hi?.t).map((t): [number, number] => [t.s0, t.s1]), J = seams(L, D, lo && lo.w * D, hi && hi.w * D, bl, maxA, o); if (!J) continue;
    m.st = 1; const x0 = S[m.ids[0]];
    J.forEach((b, k) => {
      const a = k ? J[k - 1] : 0, c = !k && lo ? lo : k === J.length - 1 && hi ? hi : null; if (!c) { out.push({ ...x0, ring: [at(m.b, a, 0), at(m.b, b, 0), at(m.b, b, D), at(m.b, a, D)] }); return; }
      const w = b - a, f = (s: number, v: number) => at(m.b, c === hi ? L - s : s, c.t.sg > 0 ? v : D - v);
      out.push({ ...x0, ring: ccw([f(0, 0), f(w, 0), f(w, D), f(D, D), f(D, D + c.w), f(0, D + c.w)]), corner: true }); const r = R[c.t.j]; r.st = 2; r.cut[c.t.e] += c.w;
    });
  }
  R.forEach(r => {
    if (r.st === 1) return; if (!r.cut[0] && !r.cut[1]) { out.push(...r.ids.map(i => S[i])); return; }
    const a = r.cut[0], b = r.b.L - r.cut[1], w = b - a; if (w < 1) return;
    const n = Math.max(1, Math.ceil(w / Math.min(o.maxLen ?? Infinity, o.secLen * 1.25) - 1e-6), Math.min(r.ids.length, Math.floor(w * r.b.D / minA + 1e-6)));
    for (let k = 0; k < n; k++) out.push({ ...S[r.ids[0]], ring: [at(r.b, a + w * k / n, 0), at(r.b, a + w * (k + 1) / n, 0), at(r.b, a + w * (k + 1) / n, r.b.D), at(r.b, a + w * k / n, r.b.D)] });
  });
  S.forEach((x, i) => { if (!R.some(r => r.ids.includes(i))) out.push(x); });
  return out;
}

/** Klaster: shimoli yopiq «U» guruhlar (shimol qanot maxF−2, yon qanotlar minF…), janubga ochiq hovli; guruhlar ochkoʻz joylanadi */
export function klasterGen(A: XY[], o: T2Opt): T2[] {
  const D = o.D, FN = Math.max(o.minF, o.maxF - 2), FS = Math.max(o.minF, Math.min(o.maxF, o.minF + 2));
  const raw = inFrame(A, AR => {
    const B = box(AR), out: T2[] = [], gx = Math.max(6, sepL(o, FS * o.floorH)), W = 2 * D + Math.max(12, sepL(o, FS * o.floorH)) + 1, Hc = 48;
    const gy = Math.max(FIRE_G, sepL(o, FN * o.floorH) - (Hc - D) + 1, Math.max(6, 0.3 * o.k * FN * o.floorH)), placed: { x: number; y: number }[] = [];
    for (let y = B.y0; y + Hc <= B.y1; y += 2) for (let x = B.x0 + (o.seed % 3) * 3; x + W <= B.x1; x += 2) {
      if (placed.some(c => !(x >= c.x + W + gx || x + W + gx <= c.x || y >= c.y + Hc + gy || y + Hc + gy <= c.y))) continue;
      const parts: XY[][] = [rect(x, y + Hc - D, W, D), rect(x, y, D, Hc - D), rect(x + W - D, y, D, Hc - D)];
      if (parts.every(p => fits(p, AR))) { placed.push({ x, y }); out.push({ ring: parts[0], floors: FN }, { ring: parts[1], floors: FS }, { ring: parts[2], floors: FS }); }
    }
    return out;
  });
  return fillVoids(A, fix(raw, o), o);
}

/** Siniq lamel: sharq–gʻarb qatorlari zigzag (±16°), qoʻshni qatorlar fazasi teskari — hovlida «choʻntaklar»; har 3-boʻlak 2 qavat past */
export function siniqGen(A: XY[], o: T2Opt): T2[] {
  const alpha = 16, D = o.D;
  const raw = inFrame(A, AR => {
    const TF = o.maxF, B = box(AR), out: T2[] = [], seg = 26, amp = seg * Math.sin(alpha * Math.PI / 180), H = TF * o.floorH, step = D + amp + sepL(o, H);
    const nr = Math.max(1, Math.floor((B.y1 - B.y0 - D - 2 * amp) / step) + 1), y0r = B.y0 + amp + (B.y1 - B.y0 - D - 2 * amp - (nr - 1) * step) / 2;
    for (let row = 0, y = y0r; row < nr; y += step, row++) {
      const ph = (row + o.seed) % 2 ? 1 : -1;
      // qator oʻqi — siniq chiziq; boʻlaklar tutashuvi bissektrisa boʻylab (miter) — qoʻshni boʻlaklar ustma-ust tushmaydi
      const pts: XY[] = [[B.x0 - (o.seed % 3) * 8, y]];
      for (let k = 0; pts[pts.length - 1][0] < B.x1; k++) { const ang = (k % 2 ? 1 : -1) * ph * alpha * Math.PI / 180, q = pts[pts.length - 1]; pts.push([q[0] + Math.cos(ang) * seg, q[1] + Math.sin(ang) * seg]); }
      const nrm = (a: XY, b: XY): XY => { const L = len(a, b); return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; };
      const off = pts.map((p, i): XY => {
        const n0 = i > 0 ? nrm(pts[i - 1], p) : null, n1 = i < pts.length - 1 ? nrm(p, pts[i + 1]) : null;
        if (!n0 || !n1) { const n = (n0 ?? n1)!; return [p[0] + n[0] * D, p[1] + n[1] * D]; }
        const m: XY = [n0[0] + n1[0], n0[1] + n1[1]], ml = Math.hypot(m[0], m[1]), c = (m[0] * n0[0] + m[1] * n0[1]) / ml;
        return [p[0] + m[0] / ml * D / c, p[1] + m[1] / ml * D / c];
      });
      for (let k = 0; k + 1 < pts.length; k++) {
        const q = clipIn([pts[k], pts[k + 1], off[k + 1], off[k]], AR);
        if (q) out.push({ ring: q, floors: Math.max(o.minF, TF - (k % 3 === 1 ? 2 : 0)) });
      }
    }
    return out;
  });
  return fillVoids(A, fix(raw, o), o);
}
