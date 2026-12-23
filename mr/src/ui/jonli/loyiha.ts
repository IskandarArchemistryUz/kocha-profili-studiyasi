/**
 * Oʻrgatuvchi chizmalardagi kichik loyiha: hamma oynada bitta joy — 2,7 ga uchastka, toʻrt daha, atrofida mahalla, mikrorayon va kanal.
 * Tanishtiruv davomida shu joy boʻsh yerdan tayyor varaqqacha oʻsadi; tugma izohlari ham shu joyning bir boʻlagini koʻrsatadi.
 * Uchastkaning shimoli-sharqiy burchagi 58,6° qirqilgan — logotip va xizmat belgilaridagi qiyalik.
 */
import { bino, bogla, tort, TG, type Bino, type Daraxt, type P2 } from './chizgi';

export const UCH: P2[] = [[-104, -66], [104, -66], [104, 22], [104 - 44 / TG, 66], [-104, 66]];
/** Koʻcha oʻqlari: [oʻq, eni] */
export const OQ: { p: [P2, P2]; w: number }[] = [{ p: [[-104, 0], [104, 0]], w: 15 }, { p: [[0, -66], [0, 66]], w: 16 }];
export const DAHA: { n: string; r: P2[]; tur: 'uy' | 'bogʻ' }[] = [
  { n: 'D-1', tur: 'uy', r: [[-104, 7.5], [-8, 7.5], [-8, 66], [-104, 66]] },
  { n: 'D-2', tur: 'uy', r: [[8, 7.5], [104, 7.5], [104, 22], [104 - 44 / TG, 66], [8, 66]] },
  { n: 'D-3', tur: 'uy', r: [[-104, -66], [-8, -66], [-8, -7.5], [-104, -7.5]] },
  { n: 'D-4', tur: 'bogʻ', r: [[8, -66], [104, -66], [104, -7.5], [8, -7.5]] },
];

const qator = (x: number, y: number, w: number, h: number, F: number[], tik = false): Bino[] => F.map((f, i) => (tik ? bino(tort(x, y + i * h / F.length, w, h / F.length), f) : bino(tort(x + i * w / F.length, y, w / F.length, h), f)));
/** 58,6° qiya binoning past nuqtasi: chegaradan 6 m ichkarida */
const qiya = (): Bino[] => { const u: P2 = [-1 / Math.hypot(1, TG), TG / Math.hypot(1, TG)], n: P2 = [-u[1], u[0]], a: P2 = [104 + n[0] * 6 + u[0] * 5, 22 + n[1] * 6 + u[1] * 5]; return [0, 1].map(i => { const p: P2 = [a[0] + u[0] * 20 * i, a[1] + u[1] * 20 * i], q: P2 = [p[0] + u[0] * 20, p[1] + u[1] * 20]; return bino([p, q, [q[0] + n[0] * 13, q[1] + n[1] * 13], [p[0] + n[0] * 13, p[1] + n[1] * 13]], 8); }); };

/** Loyiha binolari; d — qaysi dahada (0…3) */
const guruh: Bino[][] = [
  [...qator(-98, 47, 84, 13, [9, 7, 7]), ...qator(-98, 13, 13, 34, [5, 5], true), ...qator(-72, 13, 58, 13, [5, 7])],
  [...qator(14, 13, 56, 13, [5, 5]), ...qator(14, 26, 13, 34, [7, 9], true), ...qiya(), bino(tort(45, 42, 17, 17), 14)],
  [...qator(-98, -26, 84, 13, [7, 7, 9]), ...qator(-98, -60, 13, 34, [5, 5], true), ...qator(-27, -60, 13, 34, [5, 5], true)],
  [bino(tort(16, -29, 46, 13), 3, { lift: false }), bino(tort(16, -50, 13, 21), 3, { lift: false })],
];
export const BINO: Bino[] = bogla(guruh.flat());
export const BD: number[] = guruh.flatMap((g, i) => g.map(() => i));

/* ——— koʻkalam ——— */
export const MAYSA: P2[][] = [tort(-83, 28, 67, 17), tort(29, 28, 45, 12), tort(-83, -58, 54, 30), tort(12, -63, 88, 52)];
export const MAYDON: P2[][] = [tort(-66, 31, 22, 11), tort(-70, -50, 20, 12)];
const oval = (x: number, y: number, w: number, h: number): P2[] => { const o: P2[] = [], r = w / 2; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; o.push([x + r + r * Math.cos(a), y + h - r + r * Math.sin(a)]); } for (let i = 0; i <= 12; i++) { const a = Math.PI + Math.PI * i / 12; o.push([x + r + r * Math.cos(a), y + r + r * Math.sin(a)]); } return o; };
export const SPORT: P2[][] = [oval(72, -57, 24, 42), oval(76, -53, 16, 34)];
const D = (x: number, y: number, r = 2.9, z = 6.2): Daraxt => ({ x, y, r, z });
const ket = (n: number, f: (i: number) => Daraxt): Daraxt[] => Array.from({ length: n }, (_, i) => f(i));
export const DARAXT: Daraxt[] = [
  ...ket(8, i => D(-97 + i * 11.6, 9.4, 2.6)), ...ket(8, i => D(15 + i * 11.6, 9.4, 2.6)), ...ket(8, i => D(-97 + i * 11.6, -9.4, 2.6)), ...ket(8, i => D(15 + i * 11.6, -9.4, 2.6)),
  ...ket(5, i => D(-10, 16 + i * 11, 2.6)), ...ket(5, i => D(10, 16 + i * 11, 2.6)), ...ket(5, i => D(-10, -60 + i * 11, 2.6)), ...ket(5, i => D(10, -60 + i * 11, 2.6)),
  D(-79, 31), D(-77, 41, 3.4, 7), D(-38, 40, 3.4, 7), D(-32, 32), D(-24, 41), D(-20, 31, 3.3, 7), D(33, 32), D(37, 37, 3.4, 7), D(72, 30, 3.2), D(66, 37),
  D(-78, -34, 3.4, 7), D(-79, -46), D(-75, -57, 3.2), D(-60, -34), D(-45, -32, 3.4, 7), D(-36, -40), D(-44, -46, 3.2), D(-34, -54, 3.4, 7), D(-52, -57),
  D(36, -36, 3.4, 7), D(46, -40), D(56, -35, 3.2), D(64, -44, 3.5, 7), D(38, -47), D(48, -52, 3.5, 7), D(58, -56), D(30, -57, 3.3, 7), D(21, -58), D(68, -61), D(66, -20), D(99, -61, 3.2), D(99, -50), D(100, -38, 3.3, 7), D(99, -26), D(68, -30),
];

/* ——— atrof: gʻarbda mahalla (past hovlili uylar), shimol va sharqda mikrorayon, shimoli-sharqdan kanal ——— */
let urug = 11; const tas = (): number => (urug = (urug * 16807) % 2147483647) / 2147483647;
const UST: P2[] = [[-338, -242], [-226, -122], [-104, -8], [8, 104], [122, 226], [242, 338]], QAT: P2[] = [[-240, -168], [-150, -84], [-66, -7.5], [7.5, 66], [84, 150], [168, 240]];
/** Shahar toʻri: atrofdagi yoʻl oʻqlari [boshi, oxiri, eni] */
export const YOL: { p: [P2, P2]; w: number }[] = [
  ...[-234, -113, 113, 234].map(x => ({ p: [[x, -300], [x, 300]] as [P2, P2], w: 17 })), ...[-159, -75, 75, 159].map(y => ({ p: [[-400, y], [400, y]] as [P2, P2], w: 17 })),
  // markazdagi toʻrt daha hali boʻsh yer: oʻrta koʻchalar uning chegarasiga kelib toʻxtaydi, loyiha ularni bir-biriga ulaydi
  { p: [[0, -300], [0, -75]], w: 12 }, { p: [[0, 75], [0, 300]], w: 12 }, { p: [[-400, 0], [-113, 0]], w: 11 }, { p: [[113, 0], [400, 0]], w: 11 },
];
export const KANAL: P2[] = [[20, 300], [70, 236], [128, 196], [196, 172], [262, 118], [330, 96], [400, 40]];
const kanalga = (x: number, y: number): number => { let m = 1e9; for (let i = 1; i < KANAL.length; i++) { const [a, b] = [KANAL[i - 1], KANAL[i]], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t)); } return m; };
export const ATROF: Bino[] = []; export const ATROF_D: Daraxt[] = [];
UST.forEach(([x0, x1], i) => QAT.forEach(([y0, y1], j) => {
  if ((i === 2 || i === 3) && (j === 2 || j === 3)) return; const w = x1 - x0, h = y1 - y0;
  const qosh = (r: P2[], f: number): void => { if (kanalga((r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2) > 26) ATROF.push(bino(r, f, { tur: 'atrof' })); };
  if (i < 2 || (i === 2 && j < 2)) {   // mahalla: devor-darmiyon hovlili uylar
    const nx = Math.round(w / 19), ny = Math.round(h / 20); for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { const X = x0 + a * w / nx + 1.5, Y = y0 + b * h / ny + 1.5, W = w / nx - 3, H = h / ny - 3, v = tas(); if (v < .08) continue; qosh(tort(X, Y, W, 6.5), 1); qosh(v < .5 ? tort(X, Y + 6.5, 6, H - 6.5) : tort(X + W - 6, Y + 6.5, 6, H - 6.5), v < .3 ? 2 : 1); if (tas() < .35) ATROF_D.push(D(X + W / 2, Y + H - 4, 2.6, 5)); }
  } else if ((i + j) % 3 === 0) { [0, 1, 2].forEach(a => qosh(tort(x0 + 8 + a * (w - 16) / 3, y0 + 8, 12, h - 16), 5)); for (let a = 0; a < 5; a++) ATROF_D.push(D(x0 + 26 + a * 14, y0 + h / 2 + (tas() - .5) * 26, 3, 6)); }
  else if ((i + j) % 3 === 1) { qosh(tort(x0 + 8, y1 - 21, w - 16, 12), 9); qosh(tort(x0 + 8, y0 + 9, w * .55, 12), 5); qosh(tort(x1 - 24, y0 + 9, 16, 16), 9); for (let a = 0; a < 6; a++) ATROF_D.push(D(x0 + 14 + a * 13, y0 + h * .5 + (tas() - .5) * 9, 3, 6)); }
  else { qosh(tort(x0 + 10, y0 + 12, 40, 18), 3); qosh(tort(x0 + 10, y0 + 30, 14, 20), 3); for (let a = 0; a < 14; a++) { const X = x0 + 14 + tas() * (w - 26), Y = y0 + 8 + tas() * (h - 16); if (X > x0 + 54 || Y > y0 + 54) ATROF_D.push(D(X, Y, 3.2, 6.6)); } }
}));
for (let i = 1; i < KANAL.length; i++) { const [a, b] = [KANAL[i - 1], KANAL[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P2 = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; for (let s = 6; s < L; s += 13) for (const y of [-1, 1]) ATROF_D.push(D(a[0] + (b[0] - a[0]) * s / L + n[0] * 12 * y, a[1] + (b[1] - a[1]) * s / L + n[1] * 12 * y, 3, 6.4)); }
