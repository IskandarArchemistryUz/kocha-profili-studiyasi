/**
 * Joyshunos xaritasi (telefon va planshet): qora-oq bino–koʻcha chizmasi va uning ustidagi qatlamlar. Hammasi bitta kanvasda, vektor.
 * H.<qatlam> — 0…1, shuning uchun qatlamlar bir-biriga silliq oʻtadi. H.kal boʻlsa, ichida boshqa qatlam koʻrinadigan kalka chiziladi.
 */
import type { JoyData } from '../../chizmadon/albom/joylashuv';
import { tr } from '../../i18n';
import { fmt } from '../../bogshunos/qurilma/chizma';
import { chek, css, hx, ichida, iso, mayda, mx, qiy, RAD, silliq, yol, type Bino, type RGB, type Tekis, type Tolqin, type Tor } from './hisob';
import { RY, type Joy } from './manba';

const TK = .92, WALK = 83;
const R2 = (o: Record<string, [string, string]>): Record<string, [RGB, RGB]> => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [hx(v[0]), hx(v[1])]]));
/** ranglar: [kunduzgi, tungi] */
export const RG = R2({
  qogoz: ['f8f7f4', '151514'], ekin: ['eff1e8', '1b1d18'], bog: ['e5ecdc', '1d231a'], qabr: ['e7e4dc', '21201d'], sport: ['d8e4cf', '22301f'], suv: ['86b3c1', '3f7686'], yol: ['ffffff', '34332f'], hoshiya: ['cfcac1', '45433e'], bino: ['2f2d2a', 'cfc9bd'], tom: ['ffffff', '34332f'], devor: ['dcd8cf', '201f1d'],
  chiziq: ['141414', 'ece9e2'], soya: ['141414', '000000'], joy: ['c0643a', 'e58a5f'], metro: ['4c5bd4', '8b96f0'], shaharyol: ['b5b0a6', '56534d'], maysa: ['dfe8d6', '222b1e'], xol: ['a5a29b', '6b6965'], sokin: ['6b6965', 'a3a09a'],
});
const RR = (a: string[][]): RGB[][] => a.map(q => q.map(hx));
export const ISS = [-6, -3, -1.5, 1.5, 3, 6], ISR = RR([['86adba', 'aecad0', 'd5e2e2', 'f4f0e7', 'f3d6b9', 'e5a97c', 'cc7750'], ['437080', '335560', '27393f', '232220', '473224', '7d4d30', 'b96a42']]);
export const SHV = [50, 55, 60, 65, 70], SVR = RR([['eef3ea', 'dfeaca', 'f5e8ae', 'f1bd80', 'da7051', '97375a'], ['1c211b', '2b3523', '51471f', '805426', 'ab4f38', 'c2486f']]);
export const NRX = RR([['fbf3e4', 'f1dcb2', 'e2bb81', 'cc9156', 'a96833', '7a431d', '47250e'], ['2a2622', '3d3226', '57432c', '785634', '9c6d3f', 'c78d56', 'f0bd84']]);
const RLF = RR([['e3ebe2', 'f6f3ec', 'e2c6ab'], ['1c241d', '211f1b', '4b3526']]);
const ENI: Record<string, [number, number]> = { keng: [15, 2], orta: [11, 1.5], ich: [6.5, .9], xizmat: [4, .7], yolak: [2.2, .6] };
const TUR = (c: string): string => (/^(motorway|trunk|primary)$/.test(c) ? 'keng' : /^(secondary|tertiary)|_link$/.test(c) ? 'orta' : /^(residential|unclassified|living_street|road)$/.test(c) ? 'ich' : c === 'service' ? 'xizmat' : 'yolak');
const YER = (k: string): string => (/farm|orchard|vineyard|meadow|allotments/.test(k) ? 'ekin' : /cemetery/.test(k) ? 'qabr' : /pitch|stadium|sport|track/.test(k) ? 'sport' : 'bog');

export type Qat = 'relyef' | 'issiq' | 'shovqin' | 'aholi' | 'narx' | 'shamol' | 'yur' | 'tar' | 'kes';
export const QATLAR: Qat[] = ['relyef', 'issiq', 'shovqin', 'aholi', 'narx', 'shamol', 'yur', 'tar', 'kes'];
export type QH = Record<Qat, number>;
export const qh = (o: Partial<QH> = {}): QH => ({ relyef: 0, issiq: 0, shovqin: 0, aholi: 0, narx: 0, shamol: 0, yur: 0, tar: 0, kes: 0, ...o });
export interface Kalka { x: number; y: number; w: number; h: number; T: QH }
export type Usti = (c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, C: Record<string, RGB>, yozuv: (t: string, x: number, y: number, o?: YO) => void) => void;
interface YO { q?: number; p?: number; t?: CanvasTextAlign; h?: number; a?: number; r?: RGB }
export interface Holat extends QH {
  cx: number; cy: number; k: number; dx: number; dy: number; tun: number; soya: number; reja: number; tik: number; oqim: number; soat: number; kun: number; yil: number; daq: number; R: number; kuz: number; yoy: number; yR: number; kx: number; ky: number;
  kesx: number; hq: number | null; marshA: number; marshU: number; marsh: Tekis | null; m: number; varaq: number; To: Tolqin | null; kal: Kalka | null; ustida: Usti | null; qp: [number, number] | null;
}
/** Toshkent koʻlamidagi koʻchalar, metro va suv (chizmadon albomi bilan bitta fayl) */
export interface Shahar { P: Path2D[]; metro: Path2D; suv: Path2D; havza: Path2D; st: [number, number][] }
export function shaharQur(d: JoyData, J: Joy): Shahar {
  const S: Shahar = { P: [new Path2D(), new Path2D(), new Path2D()], metro: new Path2D(), suv: new Path2D(), havza: new Path2D(), st: [] }, L = (x: number, y: number): [number, number] => J.fr.toLocal([d.o[0] + x / d.q, d.o[1] + y / d.q]);
  const ket = (e: number[], a: number, x = 0, y = 0): Tekis => { const o: Tekis = x || y ? L(x, y).slice() : []; for (let i = a; i + 1 < e.length; i += 2) { x += e[i]; y += e[i + 1]; o.push(...L(x, y)); } return o; };
  for (const e of d.e) { const p = ket(e, 4, d.n[e[0] * 2], d.n[e[0] * 2 + 1]); p.push(...L(d.n[e[1] * 2], d.n[e[1] * 2 + 1])); yol(p, false, S.P[Math.min(2, e[2])]); }
  for (const m of d.metro) yol(ket(m, 0), false, S.metro); for (const w of d.water) if (w.length > 4) yol(ket(w, 1), !!w[0], w[0] ? S.havza : S.suv); S.st = d.st.map(s => L(s[1] as number, s[2] as number)); return S;
}

export interface Yadro { H: Holat; olcham(w: number, h: number, d: number): void; draw(): void; X(x: number): number; Y(y: number, z?: number): number; yerda(px: number, py: number): [number, number]; bino(x: number, y: number): Bino | null; tozala(): void; shahar(s: Shahar | null): void; rang(): Record<string, RGB> }
export function yadro(cv: HTMLCanvasElement, D: () => Joy): Yadro {
  const c = cv.getContext('2d')!; let W = 0, B = 0, dp = 1, C: Record<string, RGB> = {}, tK = -1, ti = 0, SH: Shahar | null = null, kesh = new Map<string, { k: number; v: unknown }>();
  const S: Holat = { ...qh(), cx: 0, cy: 0, k: .3, dx: 0, dy: 0, tun: 0, soya: 0, reja: 0, tik: 0, oqim: 0, soat: 15, kun: 81, yil: 2026, daq: 0, R: 1000, kuz: 0, yoy: 0, yR: 0, kx: 0, ky: 0, kesx: 0, hq: null, marshA: 0, marshU: 0, marsh: null, m: 1, varaq: 0, To: null, kal: null, ustida: null, qp: null };
  const ranglar = (): void => { if (tK === S.tun) return; tK = S.tun; ti = S.tun > .5 ? 1 : 0; C = Object.fromEntries(Object.entries(RG).map(([n, v]) => [n, mx(v[0], v[1], S.tun)])); };
  const X = (x: number): number => W / 2 + S.dx + (x - S.cx) * S.k, Y = (y: number, z = 0): number => B / 2 + S.dy - (y - S.cy) * S.k - z * S.k * S.tik * TK;
  const metr = (): void => c.setTransform(dp * S.k, 0, 0, -dp * S.k, dp * (W / 2 + S.dx - S.cx * S.k), dp * (B / 2 + S.dy + S.cy * S.k)), pxl = (): void => c.setTransform(dp, 0, 0, dp, 0, 0);
  const kor = (): [number, number, number, number] => [S.cx - (W / 2 + S.dx) / S.k, S.cy - (B / 2 - S.dy) / S.k, S.cx + (W / 2 - S.dx) / S.k, S.cy + (B / 2 + S.dy) / S.k];
  function yozuv(t: string, x: number, y: number, o: YO = {}): void { c.font = `${o.q ?? 600} ${(o.p ?? 12) * S.m}px Archivo,Arial,sans-serif`; c.textAlign = o.t ?? 'center'; c.textBaseline = 'middle'; if (o.h !== 0) { c.lineWidth = (o.h ?? 3.4) * S.m; c.lineJoin = 'round'; c.strokeStyle = css(C.qogoz, .86 * (o.a ?? 1)); c.strokeText(t, x, y); } c.fillStyle = css(o.r ?? C.sokin, o.a ?? 1); c.fillText(t, x, y); }
  function xotira<T>(nom: string, kalit: number, f: () => T): T { const q = kesh.get(nom); if (q && q.k === kalit) return q.v as T; const v = f(); kesh.set(nom, { k: kalit, v }); return v; }
  const halqa = (r: number): void => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip(); };

  /* rangli pogʻonalar: eng pasti butun toʻrga, ustiga har chegara */
  function pogona(P: Path2D[], R: RGB[], a: number, g: Tor): void { c.globalAlpha = a; c.fillStyle = css(R[0]); c.fillRect(g.x0, g.y0, g.dx * (g.nx - 1), g.dy * (g.ny - 1)); P.forEach((p, i) => { c.fillStyle = css(R[i + 1]); c.fill(p, 'evenodd'); }); c.globalAlpha = 1; }
  function issiqlik(a: number): void {
    const L = D().lst; if (!L) return; const bor = L.yillar.filter(y => L.T.has(y)); if (!bor.length) return; let p = bor[0], q = bor[0]; for (const y of bor) { if (y <= S.yil) p = y; } q = bor.find(y => y >= S.yil) ?? p; if (S.yil < bor[0]) p = q; const t = q === p ? 0 : (S.yil - p) / (q - p), A = L.T.get(p)!, E = L.T.get(q)!, o = L.ort.get(p)! * (1 - t) + L.ort.get(q)! * t;
    const P = xotira('issiq', Math.round((p + t * (q - p)) * 25), () => { let v = A.v; if (t > .01) { v = new Float32Array(A.v.length); for (let i = 0; i < v.length; i++) v[i] = A.v[i] + (E.v[i] - A.v[i]) * t; } const g = mayda(A, v); for (let i = 0; i < g.v.length; i++) g.v[i] -= o; return ISS.map(s => iso(g, s, new Path2D())); }); pogona(P, ISR[ti], a, A);
  }
  function relyef(a: number): void {
    const g = D().demS; if (!g) return; const P = xotira('relyef', 1, () => { let lo = 1e9, hi = -1e9; for (const v of g.v) { if (v < lo) lo = v; if (v > hi) hi = v; } const q = hi - lo > 120 ? 5 : hi - lo > 45 ? 2 : 1, o: { z: number; b: boolean; p: Path2D }[] = []; for (let z = Math.ceil((lo + .01) / q) * q; z < hi; z += q) o.push({ z, b: z % (q * 5) === 0, p: iso(g, z, new Path2D()) }); return { o, q: q * 5 }; }), R = RLF[ti], K = P.o.filter(p => p.b), Z = K.length > 1 ? K : P.o;
    c.save(); halqa(RY); pogona(Z.map(p => p.p), [...Z, 0].map((_, i) => { const t = i / (Z.length || 1); return t < .5 ? mx(R[0], R[1], t * 2) : mx(R[1], R[2], t * 2 - 1); }), a, g);
    for (const p of P.o) { if (!p.b && S.k < .13) continue; c.lineWidth = (p.b ? 1.15 : .6) / S.k; c.strokeStyle = css(mx(C.joy, C.chiziq, .25), a * (p.b ? .8 : .42)); c.stroke(p.p); } c.restore();
  }
  /* yoʻgʻon chiziqlar balandligi ekranning ikki tik kesimida; bir-biriga yaqini tashlab ketiladi */
  function relyefYozuv(a: number): void {
    const g = D().demS; if (!g) return; const u = (kesh.get('relyef')?.v as { q: number } | undefined)?.q ?? 5, k = kor(); for (const f of [.24, .76]) { const x = k[0] + (k[2] - k[0]) * f; let e: number | null = null, oy = -999; if (Math.abs(x) > RY * .95) continue; for (let y = Math.max(-RY * .95, k[1]); y < Math.min(RY * .95, k[3]); y += 12) { const z = qiy(g, x, y), p = Y(y); if (Math.hypot(x, y) < RY && e !== null && Math.floor(e / u) !== Math.floor(z / u) && Math.abs(p - oy) > 46) { oy = p; yozuv(fmt(u * Math.max(Math.floor(e / u), Math.floor(z / u)), 0), X(x), p, { p: 11.5, a, r: mx(C.joy, C.chiziq, .35) }); } e = z; } }
  }
  function narx(a: number): void {
    const N = D().narx; if (!N) return; const k = kor(), R = 1000 / Math.sqrt(3); pxl(); for (const q of N.katak) {
      if (q.x < k[0] - 900 || q.x > k[2] + 900 || q.y < k[1] - 900 || q.y > k[3] + 900) continue; c.beginPath(); const u = 1 - 1.2 / S.k / R; for (let i = 0; i < 12; i += 2) { const x = X(q.x + (q.r[i] - q.x) * u), y = Y(q.y + (q.r[i + 1] - q.y) * u); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.closePath();
      if (q.n > 0) { const s = N.cheg.filter(z => q.m >= z).length + (6 - N.cheg.length); c.fillStyle = css(NRX[ti][s], a * .9); c.fill(); if (S.k * R > 25) yozuv(fmt(q.m, 0), X(q.x), Y(q.y), { p: Math.min(17, 9 + S.k * R * .09), q: 700, h: 0, a, r: s > 3 !== !!ti ? [255, 255, 255] : [20, 20, 20] }); if (S.hq !== null && q.m === S.hq) { c.strokeStyle = css(C.chiziq, a); c.lineWidth = 2.6; c.stroke(); } } else { c.strokeStyle = css(C.xol, a * (q.n < 0 ? .5 : .24)); c.lineWidth = 1; c.stroke(); }
    }
  }
  /* bitta nuqta — besh kishi; radius ichidagilari toʻq */
  function aholi(a: number): void { const A = D().ah; if (!A) return; const r = chek(S.k * 5, 1.15, 3), [ax, ay, bx, by] = kor(); pxl(); for (const t of [0, 1]) { c.beginPath(); for (const p of A.nuq) { if ((p[2] <= S.R) !== !!t || p[0] < ax || p[0] > bx || p[1] < ay || p[1] > by) continue; const x = X(p[0]), y = Y(p[1]); c.rect(x - r, y - r, r * 2, r * 2); } c.fillStyle = css(t ? C.joy : C.xol, a * (t ? .95 : .5)); c.fill(); } c.beginPath(); c.arc(X(0), Y(0), S.R * S.k, 0, 7); c.strokeStyle = css(C.joy, a); c.lineWidth = 1.5; c.stroke(); }

  function chizma(a: number, x0: number, y0: number, x1: number, y1: number): void { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = 2 / S.k; c.strokeStyle = css(C.joy, a); c.setLineDash([6 / S.k, 5 / S.k]); c.stroke(); c.setLineDash([]); }
  /* yurish toʻlqini: yetilgan koʻchalar, uylar va toʻlqin boshi */
  function tolqin(a: number): void {
    const T = S.To, N = D().T?.N; if (!T || !N || T.K.length !== N.segs.length) return; const d = S.daq * WALK, K: number[][] = [[], [], [], [], []], uch: number[] = []; metr(); c.fillStyle = css(C.joy, a * .92);
    for (const t of T.top) { if (t.d0 > d) continue; if (t.d <= d) c.fill(t.p ??= t.U.reduce((p, u) => (u.b.r.length ? yol(u.b.r, true, p) : p), new Path2D())); else { c.beginPath(); for (const u of t.U) if (u.d <= d && u.b.r.length) yol(u.b.r, true, c); c.fill(); } }
    const chiq = (q: [number, number], L: number): void => { const u = Math.min(1, d / (L || .01)), x = T.x + (q[0] - T.x) * u, y = T.y + (q[1] - T.y) * u; chizma(a, T.x, T.y, x, y); if (u < 1) uch.push(x, y); }; chiq(T.q, T.d0); if (T.q2) chiq(T.q2, T.d2!);
    const bol = (k: number, P: [number, number], Q: [number, number], L: number, da: number, db: number): void => { const x = Math.min(L, Math.max(0, d - da)), y = Math.min(L, Math.max(0, d - db)); if (x <= 0 && y <= 0) return; if (x + y >= L) { K[k].push(P[0], P[1], Q[0], Q[1]); return; } const ux = (Q[0] - P[0]) / L, uy = (Q[1] - P[1]) / L; if (x > 0) { K[k].push(P[0], P[1], P[0] + ux * x, P[1] + uy * x); uch.push(P[0] + ux * x, P[1] + uy * x); } if (y > 0) { K[k].push(Q[0], Q[1], Q[0] - ux * y, Q[1] - uy * y); uch.push(Q[0] - ux * y, Q[1] - uy * y); } };
    for (let i = 0; i < N.segs.length; i++) { const [g, h] = N.segs[i], P = N.xy[g], Q = N.xy[h]; if (i === T.si) { for (const E of [P, Q]) { const l = Math.hypot(E[0] - T.q[0], E[1] - T.q[1]); if (l > .1) bol(4, T.q, E, l, T.d0, 1e9); } continue; } if (T.M[g] < 1e8 || T.M[h] < 1e8) bol(T.K[i], P, Q, Math.hypot(Q[0] - P[0], Q[1] - P[1]) || .01, T.M[g] + T.d0, T.M[h] + T.d0); }
    const e = Math.min(1.5, .75 + S.k * 1.1); c.lineCap = 'round'; K.forEach((Q, k) => { if (!Q.length) return; c.beginPath(); for (let i = 0; i < Q.length; i += 4) { c.moveTo(Q[i], Q[i + 1]); c.lineTo(Q[i + 2], Q[i + 3]); } c.lineWidth = [1, 1.6, 2.5, 3.8, 5.4][k] * e / S.k; c.strokeStyle = css(mx(C.joy, C.chiziq, k > 2 ? .12 : 0), a); c.stroke(); });
    if (S.marsh && S.marshA > .01) { c.beginPath(); yol(S.marsh, false, c); c.lineJoin = 'round'; c.setLineDash([S.marshU * S.marshA, 1e6]); c.lineWidth = 6.5 / S.k; c.strokeStyle = css(C.qogoz); c.stroke(); c.lineWidth = 3 / S.k; c.strokeStyle = css(C.chiziq); c.stroke(); c.setLineDash([]); } c.lineCap = 'butt';
    pxl(); c.beginPath(); for (let i = 0; i < uch.length; i += 2) { const x = X(uch[i]), y = Y(uch[i + 1]); if (x > -9 && y > -9 && x < W + 9 && y < B + 9) { c.moveTo(x + 2.6, y); c.arc(x, y, 2.6, 0, 7); } } c.fillStyle = css(C.chiziq, a); c.fill();
  }
  /* odamlar oqimi: Lab modeli, koʻcha qalinligi — nisbiy gavjumlik */
  function tar(a: number): void { const F = D().oqim, N = D().T?.N; if (!F || !N || F.length !== N.segs.length) return; const K: number[][] = [[], [], [], []], e = Math.min(1.7, .7 + S.k * 1.1); metr(); N.segs.forEach((g, i) => { const f = F[i]; if (f < .02) return; const P = N.xy[g[0]], Q = N.xy[g[1]]; K[f > .66 ? 3 : f > .33 ? 2 : f > .12 ? 1 : 0].push(P[0], P[1], Q[0], Q[1]); }); c.lineCap = 'round'; K.forEach((Q, k) => { c.beginPath(); for (let i = 0; i < Q.length; i += 4) { c.moveTo(Q[i], Q[i + 1]); c.lineTo(Q[i + 2], Q[i + 3]); } c.lineWidth = [1, 2, 3.8, 6][k] * e / S.k; c.strokeStyle = css(C.joy, a * [.45, .7, .85, 1][k]); c.stroke(); }); c.lineCap = 'butt'; }
  /* gʻarbdan sharqqa kesim chizigʻi va undagi nuqta (grafik bilan bogʻlangan) */
  function kesim(a: number): void { const y = Y(D().mk[1]), x = X(S.kesx); pxl(); c.beginPath(); c.moveTo(X(-1500), y); c.lineTo(X(1500), y); c.strokeStyle = css(C.chiziq, .75 * a); c.lineWidth = 1.2; c.setLineDash([9, 4, 2, 4]); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(x, y, 7, 0, 7); c.fillStyle = css(C.joy, a); c.fill(); c.lineWidth = 2.6; c.strokeStyle = css(C.qogoz, a); c.stroke(); }

  /* soya va hajm: balandlik yuqoriga chiziladi (harbiy aksonometriya), rejadagi oʻlchamlar haqiqiy qoladi */
  function korinadi(): Bino[] { const k = kor(), q = 70 / Math.max(.3, S.k) + 60, J = D(), L = J.B.filter(b => b.x > k[0] - q && b.x < k[2] + q && b.y > k[1] - q && b.y < k[3] + q); return S.reja > .01 ? L.concat(J.lo) : L; }
  const bh = (b: Bino): number => (b.L ? b.h * S.reja : b.h);
  function soyalar(L: Bino[], a: number): void {
    const q = D().Q.joy(S.soat, S.kun); metr(); if (q.bal <= .4) { c.fillStyle = css(C.soya, .2 * a); const k = kor(); c.fillRect(k[0], k[1], k[2] - k[0], k[3] - k[1]); return; } const m = Math.min(12, 1 / Math.tan(q.bal * RAD)), sx = -Math.sin(q.az * RAD) * m, sy = -Math.cos(q.az * RAD) * m; c.beginPath();
    for (const b of L) { const r = b.r, n = r.length, z = bh(b), u = sx * z, v = sy * z; if (z < .5) continue; yol(r, true, c); c.moveTo(r[0] + u, r[1] + v); for (let i = 2; i < n; i += 2) c.lineTo(r[i] + u, r[i + 1] + v); c.closePath(); for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, o = (r[j] - r[i]) * v - (r[j + 1] - r[i + 1]) * u >= 0; c.moveTo(r[i], r[i + 1]); if (o) { c.lineTo(r[j], r[j + 1]); c.lineTo(r[j] + u, r[j + 1] + v); c.lineTo(r[i] + u, r[i + 1] + v); } else { c.lineTo(r[i] + u, r[i + 1] + v); c.lineTo(r[j] + u, r[j + 1] + v); c.lineTo(r[j], r[j + 1]); } c.closePath(); } }
    c.fillStyle = css(C.soya, a * (S.tun ? .5 : .2) * silliq(q.bal / 7)); c.fill();
  }
  function hajmlar(L: Bino[]): void {
    const q = D().Q.joy(S.soat, S.kun).v, t = S.tik, en = Math.min(1.2, .5 + S.k * .5); pxl(); L.sort((a, b) => b.y - a.y);
    for (const b of L) {
      const r = b.r, n = r.length, z = bh(b); if (z * S.k * t > .8) for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, ex = r[j] - r[i], ey = r[j + 1] - r[i + 1], l = Math.hypot(ex, ey) || 1; if (-ex / l > -.02) continue; const yor = Math.max(0, (ey * q[0] - ex * q[1]) / l); c.beginPath(); c.moveTo(X(r[i]), Y(r[i + 1])); c.lineTo(X(r[j]), Y(r[j + 1])); c.lineTo(X(r[j]), Y(r[j + 1], z)); c.lineTo(X(r[i]), Y(r[i + 1], z)); c.closePath(); c.fillStyle = css(mx(C.devor, C.tom, q[2] > 0 ? yor * .8 : 0)); c.fill(); c.strokeStyle = css(C.chiziq, .55 * t); c.lineWidth = en * .7; c.stroke(); }
      c.beginPath(); for (let i = 0; i < n; i += 2) { if (i) c.lineTo(X(r[i]), Y(r[i + 1], z)); else c.moveTo(X(r[i]), Y(r[i + 1], z)); } c.closePath(); c.fillStyle = css(mx(b.L ? C.joy : C.bino, C.tom, silliq(t * 1.4))); c.fill(); if (t > .05) { c.strokeStyle = css(b.L ? C.joy : C.chiziq, .85 * t); c.lineWidth = en; c.stroke(); }
    }
  }

  const asos = (): { yer: Map<string, Path2D>; yol: Map<string, Path2D>; suv: Path2D; ariq: Path2D; havza: Path2D; temir: Path2D } => xotira('asos', 1, () => {
    const J = D(), o = { yer: new Map<string, Path2D>(), yol: new Map<string, Path2D>(), suv: new Path2D(), ariq: new Path2D(), havza: new Path2D(), temir: new Path2D() }, ol = (m: Map<string, Path2D>, k: string): Path2D => { let p = m.get(k); if (!p) m.set(k, p = new Path2D()); return p; };
    for (const g of J.yer) for (const r of g.h) if (r.length > 4) yol(r, true, ol(o.yer, YER(g.k))); for (const r of J.R) if (r.p.length > 2) yol(r.p, false, ol(o.yol, TUR(r.c))); for (const w of J.suv) if (w.p.length > 2) yol(w.p, false, w.kichik ? o.ariq : o.suv); for (const g of J.havza) for (const r of g) if (r.length > 4) yol(r, true, o.havza); for (const t of J.temir) if (t.length > 2) yol(t, false, o.temir); return o;
  });
  /** bitta manzara: T — qatlamlar kuchi (asosiy xarita yoki kalka ichi) */
  function manzara(T: QH, kalka: boolean): void {
    const J = D(), P = asos(), k = S.k, yaq = S.varaq || !SH ? 1 : silliq((k - .05) / .05), uzoq = S.varaq || !SH ? 0 : 1 - silliq((k - .075) / .05), bosim = Math.max(T.relyef, T.issiq, T.shovqin, T.narx, T.aholi, T.yur * .8, T.tar * .8, T.shamol * .5), xira = 1 - .72 * bosim;
    pxl(); c.fillStyle = css(C.qogoz, kalka ? .9 : 1); c.fillRect(0, 0, W, B); metr();
    if (yaq > 0) { c.globalAlpha = yaq * xira; for (const n of ['ekin', 'bog', 'qabr', 'sport']) { const p = P.yer.get(n); if (p) { c.fillStyle = css(C[n]); c.fill(p, 'evenodd'); } } c.globalAlpha = 1; }
    if (T.relyef > .01) relyef(T.relyef); if (T.issiq > .01) issiqlik(T.issiq); if (T.shovqin > .01 && J.shv) { const g = J.shv; c.save(); halqa(RY); pogona(xotira('shovqin', 1, () => { const m = mayda(g); return SHV.map(s => iso(m, s, new Path2D())); }), SVR[ti], T.shovqin, g); c.restore(); } if (T.narx > .01) narx(T.narx);
    metr(); c.lineJoin = 'round'; c.lineCap = 'round';
    if (SH && uzoq > 0) { c.globalAlpha = uzoq; c.fillStyle = css(C.suv, .7); c.fill(SH.havza, 'evenodd'); c.strokeStyle = css(C.suv); c.lineWidth = 1.1 / k; c.stroke(SH.suv); for (const i of [2, 1, 0]) { c.strokeStyle = css(C.shaharyol, i === 2 ? .55 : 1); c.lineWidth = [2, 1.2, .7][i] / k; c.stroke(SH.P[i]); } c.strokeStyle = css(C.metro, .9); c.lineWidth = 2 / k; c.stroke(SH.metro); c.globalAlpha = 1; }
    if (yaq > 0) {
      c.globalAlpha = yaq; c.fillStyle = css(C.suv); c.fill(P.havza, 'evenodd'); c.strokeStyle = css(C.suv); c.lineWidth = Math.max(9, 1.8 / k); c.stroke(P.suv); c.lineWidth = Math.max(2.4, 1 / k); c.stroke(P.ariq); c.strokeStyle = css(C.xol); c.lineWidth = 1.4 / k; c.setLineDash([7 / k, 4 / k]); c.stroke(P.temir); c.setLineDash([]);
      for (const n of ['yolak', 'xizmat', 'ich', 'orta', 'keng']) { const p = P.yol.get(n); if (!p) continue; if (n === 'yolak') { if (k < .12) continue; c.strokeStyle = css(C.hoshiya, .8); c.lineWidth = Math.max(1.4, .7 / k); c.setLineDash([5 / k, 3 / k]); c.stroke(p); c.setLineDash([]); continue; } c.strokeStyle = css(C.hoshiya); c.lineWidth = Math.max(ENI[n][0], ENI[n][1] / k) + 1.7 / k; c.stroke(p); }
      for (const n of ['xizmat', 'ich', 'orta', 'keng']) { const p = P.yol.get(n); if (!p || ENI[n][0] * k < .9 && n !== 'keng') continue; c.strokeStyle = css(C.yol); c.lineWidth = Math.max(ENI[n][0], .6 / k); c.stroke(p); } c.globalAlpha = 1;
      if (J.T?.yangi.length) { c.beginPath(); for (const q of J.T.yangi) yol(q, false, c); c.lineWidth = Math.max(9, 5 / k); c.strokeStyle = css(C.qogoz, yaq); c.stroke(); c.lineWidth = Math.max(5, 2.4 / k); c.strokeStyle = css(C.joy, yaq); c.stroke(); }
    }
    c.lineCap = 'butt'; const L = S.soya > .01 || S.tik > .01 || S.reja > .01 ? korinadi() : null; if (S.soya > .01) soyalar(L!, S.soya);
    if (S.tik > .01 || S.reja > .01) hajmlar(L!); else if (yaq > 0) { metr(); c.fillStyle = css(C.bino, yaq * (1 - .62 * bosim) * (1 - .25 * T.yur)); c.fill(xotira('bino', 1, () => J.B.reduce((p, b) => yol(b.r, true, p), new Path2D()))); }
    /* mahalla qatlamlari shahar oʻlchamida soʻnadi: u yerda ular dogʻga aylanadi */
    if (T.aholi * yaq > .01) aholi(T.aholi * yaq); if (T.yur * yaq > .01) tolqin(T.yur * yaq); if (T.tar * yaq > .01) tar(T.tar * yaq); if (T.kes > .01) kesim(T.kes); if (T.shamol > .01) shamol(T.shamol);
    if (SH && uzoq > .3) { pxl(); c.fillStyle = css(C.metro, uzoq); if (k > .03) for (const s of SH.st) { c.beginPath(); c.arc(X(s[0]), Y(s[1]), 2.4, 0, 7); c.fill(); } }
    if (T.relyef > .4) relyefYozuv(T.relyef);
  }
  /* shamol: 16 yoʻnalishli guldasta va ustun yoʻnalishdan esib oʻtadigan chiziqlar */
  const TM: [string, number][] = [['Sh', 0], ['Shq', 90], ['J', 180], ['Gʻ', 270]];
  function shamol(a: number): void {
    const U = D().sham; if (!U) return; const x = X(0), y = Y(0), R = Math.min(W, B) * .34, m = U.p[U.k] || .01; pxl();
    if (S.oqim > .01 && S.oqim < .99) { const yo = (U.k * 22.5 + 180) * RAD, ux = Math.sin(yo), uy = -Math.cos(yo), Dg = Math.hypot(W, B); let s = 7; const r = (): number => { s = s * 16807 % 2147483647; return s / 2147483647; }; c.lineCap = 'round'; for (let i = 0; i < 46; i++) { const q = (r() - .5) * Dg, b = r() * .45, l = 60 + r() * 130, t = (S.oqim - b) / .55, v = .6 + r() * .8; if (t <= 0 || t >= 1) continue; const p = -Dg * .6 + Dg * 1.2 * t, sx = W / 2 + ux * p - uy * q, sy = B / 2 + uy * p + ux * q; c.beginPath(); c.moveTo(sx - ux * l, sy - uy * l); c.lineTo(sx, sy); c.lineWidth = v * 1.4; c.strokeStyle = css(C.chiziq, a * Math.sin(t * Math.PI) * .34); c.stroke(); } c.lineCap = 'butt'; }
    c.strokeStyle = css(C.sokin, .4 * a); c.lineWidth = 1; for (const g of [.05, .1, .15]) if (g <= m * 1.05) { c.beginPath(); c.arc(x, y, R * g / m, 0, 7); c.stroke(); }
    U.s.rose.forEach((b, i) => { let o = 0; for (let z = 0; z < 3; z++) { const v = z < 2 ? b[z] : b.slice(2).reduce((s, q) => s + q, 0); if (!v) continue; const r0 = R * o / m, r1 = r0 + (R * (o + v) / m - r0) * silliq(a * 1.3), u = (i * 22.5 - 90) * RAD, w = 8.6 * RAD; o += v; c.beginPath(); c.arc(x, y, r1, u - w, u + w); c.arc(x, y, r0, u + w, u - w, true); c.closePath(); c.fillStyle = css(z === 0 ? mx(C.joy, C.qogoz, .42) : z === 1 ? C.joy : mx(C.joy, C.chiziq, .5), a); c.fill(); } });
    const e = (U.k * 22.5 - 90) * RAD; yozuv(`${fmt(m * 100, 0)} %`, x + Math.cos(e) * (R + 20 * S.m), y + Math.sin(e) * (R + 14 * S.m), { p: 14, q: 700, a, r: C.joy }); for (const [n, b] of TM) { const g = (b - 90) * RAD, z = R * .15 / m > R ? R * .5 : R * .15 / m + 14 * S.m; yozuv(tr(n), x + Math.cos(g) * z, y + Math.sin(g) * z, { p: 12, a }); }
  }
  /* uchastka chegarasi; chizilmagan boʻlsa — tahlil nuqtasi */
  function uch(): void {
    const s = D().site; pxl(); if (!s) { if (S.kuz > .5 || S.yur > .5) return; const x = X(0), y = Y(0); c.beginPath(); c.arc(x, y, 8, 0, 7); c.fillStyle = css(C.joy); c.fill(); c.lineWidth = 3; c.strokeStyle = css(C.qogoz); c.stroke(); return; }
    const en = D().yarim[0] * 2 * S.k; c.beginPath(); for (let i = 0; i < s.length; i += 2) { if (i) c.lineTo(X(s[i]), Y(s[i + 1])); else c.moveTo(X(s[i]), Y(s[i + 1])); } c.closePath(); if (S.reja < .5 && !S.aholi) { c.fillStyle = css(C.joy, .1 * (1 - S.reja)); c.fill(); } if (en < 16) { c.lineJoin = 'round'; c.strokeStyle = css(C.qogoz); c.lineWidth = 7; c.stroke(); c.fillStyle = css(C.joy); c.fill(); } c.strokeStyle = css(C.joy); c.lineWidth = en < 26 ? 3 : 2; c.lineJoin = 'miter'; c.stroke();
  }
  /* quyosh doirasi: ufq aylanasi, uch kunning yoʻli va hozirgi quyosh */
  function doira(): void {
    const Q = D().Q, a = S.yoy, x = X(S.kx), y = Y(S.ky), R = S.yR || Math.min(W, B) * .4, jq = (az: number, bal: number): [number, number] => { const r = R * (90 - Math.max(0, bal)) / 90, u = (az - 90) * RAD; return [x + r * Math.cos(u), y + r * Math.sin(u)]; }; pxl(); c.beginPath(); c.arc(x, y, R, 0, 7); c.strokeStyle = css(C.chiziq, .5 * a); c.lineWidth = 1; c.stroke();
    for (let i = 0; i < 360; i += 10) { const u = i * RAD, b = (i % 90 ? (i % 30 ? 4 : 7) : 0) * S.m; if (!b) continue; c.beginPath(); c.moveTo(x + R * Math.cos(u), y + R * Math.sin(u)); c.lineTo(x + (R + b) * Math.cos(u), y + (R + b) * Math.sin(u)); c.stroke(); } for (const [n, b] of TM) { const g = (b - 90) * RAD; yozuv(tr(n), x + Math.cos(g) * (R + 13 * S.m), y + Math.sin(g) * (R + 13 * S.m), { p: 12.5, a }); }
    const yo = (kun: number, w: number, al: number): void => { const k = Q.chiq(kun); c.beginPath(); for (let i = 0; i <= 60; i++) { const q = Q.joy(k[0] + (k[1] - k[0]) * i / 60, kun), p = jq(q.az, q.bal); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); } c.lineWidth = w; c.strokeStyle = css(w > 1.5 ? C.joy : C.chiziq, al * a); c.stroke(); }; for (const k of [356, 81, 173]) yo(k, 1, .42); yo(S.kun, 2.2, 1);
    const q = Q.joy(S.soat, S.kun), p = jq(q.az, q.bal); if (q.bal > 0) { c.beginPath(); c.moveTo(x, y); c.lineTo(p[0], p[1]); c.strokeStyle = css(C.joy, .55 * a); c.lineWidth = 1; c.stroke(); } c.beginPath(); c.arc(p[0], p[1], 9 * S.m, 0, 7); c.fillStyle = css(C.joy, a); c.fill(); S.qp = p;
  }
  function kuzatuvchi(a: number): void { const x = X(S.kx), y = Y(S.ky); pxl(); c.beginPath(); c.arc(x, y, 7 * S.m, 0, 7); c.fillStyle = css(C.qogoz, a); c.fill(); c.lineWidth = 2.4 * S.m; c.strokeStyle = css(C.joy, a); c.stroke(); c.beginPath(); c.arc(x, y, 2.6 * S.m, 0, 7); c.fillStyle = css(C.joy, a); c.fill(); }
  return {
    H: S, X, Y, rang: () => { ranglar(); return C; }, tozala: () => { kesh = new Map(); }, shahar: s => { SH = s; }, yerda: (px, py) => [S.cx + (px - W / 2 - S.dx) / S.k, S.cy - (py - B / 2 - S.dy) / S.k],
    olcham: (w, h, d) => { W = w; B = h; dp = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); }, bino: (x, y) => { const J = D(), L = S.reja > .5 ? J.lo.concat(J.B) : J.B; return L.find(b => Math.abs(b.x - x) < 200 && Math.abs(b.y - y) < 200 && ichida(b.r, x, y)) ?? null; },
    draw: () => { if (!W) return; ranglar(); c.lineJoin = 'round'; manzara(S, false); uch(); const K = S.kal; if (K) { c.save(); pxl(); c.beginPath(); c.rect(K.x, K.y, K.w, K.h); c.clip(); manzara(K.T, true); uch(); c.restore(); pxl(); c.strokeStyle = css(C.chiziq, .9); c.lineWidth = 1.4; c.strokeRect(K.x, K.y, K.w, K.h); } if (S.yoy > .01) doira(); if (S.kuz > .01) kuzatuvchi(S.kuz); if (S.ustida) { pxl(); S.ustida(c, X, y => Y(y), C, yozuv); } },
  };
}
