/**
 * Tugma izohlaridagi harakatlar: har tugma nima qilishini oʻz imo-ishorasi bilan koʻrsatadi (qayer bosiladi, nima chiqadi).
 * Oʻsha kichik loyiha (./loyiha) va oʻsha chizuvchi (./chizgi); quyosh soatlari va shamol oqimi haqiqiy hisobdan chiziladi.
 */
import { c01, orq, ora, yum, ikki, yay, QV, TG, kamOra, tort, yuza, bino, bogla, type Chizgi, type Kam, type P2, type Bino } from './chizgi';
import { atrof, yer, hajmlar, osish, dahasi, tasma } from './sahna';
import { UCH, DAHA, BINO, BD } from './loyiha';
import { akso, reja, olch, ora2, yur, nuqtalab, qogoz, lavha, son, type Kadr } from './kadr';
import { KOZ, tolqin, chegaralash, meyorlash } from './oynalar';

const M = (c: Chizgi): number => olch(c, 280, 132);
const tekis = (): number => .06;
/** Loyihaning rejadagi koʻrinishi: atrof, koʻchalar, bino izlari */
const rejada = (c: Chizgi, a = .8): void => { atrof(c, { tekis: true, a }); yer(c, { qalin: 1.8 }); hajmlar(c, { H: tekis }); };
/** Siniq oʻqdan w enli tasma (burilishlarda umumiy burchak bilan) */
export function keng(P: readonly P2[], w: number): P2[] {
  const n = P.length, N = P.slice(1).map((p, i): P2 => { const L = Math.hypot(p[0] - P[i][0], p[1] - P[i][1]) || 1; return [-(p[1] - P[i][1]) / L, (p[0] - P[i][0]) / L]; }), o: P2[] = [], u: P2[] = [];
  for (let i = 0; i < n; i++) { const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], q = 1 + a[0] * b[0] + a[1] * b[1], m: P2 = [(a[0] + b[0]) / q * w / 2, (a[1] + b[1]) / q * w / 2]; o.push([P[i][0] + m[0], P[i][1] + m[1]]); u.unshift([P[i][0] - m[0], P[i][1] - m[1]]); } return [...o, ...u];
}

/* ——— koʻrinishlar: har tugma oʻz kamerasiga olib boradi ——— */
const korinish: Kadr = {
  d: 1.9,
  chiz(c, t, _tx, p) {
    const m = M(c), R = reja(.86 * m), A = akso(.88 * m, { cz: 8, oy: .53 }), P: Kam = { ...KOZ, k: 3.5 * m }, u = ikki(orq(t, .3, p === 'persp' ? 1.8 : 1.35)); c.kam(p === 'plan' ? kamOra(A, R, u) : p === 'axo' ? kamOra(R, A, u) : kamOra(A, P, u));
    const h = p === 'plan' ? 1 - u : p === 'axo' ? u : 1; atrof(c, { a: .8, tekis: h < .03, yaqin: p === 'persp' && u > .5 ? 330 : undefined }); yer(c, { qalin: 1.8, chegara: p === 'persp' && u > .6 ? 0 : 1 }); hajmlar(c, { soya: h, H: b => Math.max(.06, b.f * QV * h) });
  },
};

/* ——— taqdimot: xaritaga varaq ramkasi qoʻyiladi, u albom varagʻiga aylanadi ——— */
const taqdimot: Kadr = {
  d: 2.5,
  chiz(c, t) {
    const m = M(c), x = c.c, w = 158 * m, h = w / 1.414, X = c.W / 2 - w / 2 - 4, Y = c.H / 2 - h / 2 + 3, u = ikki(orq(t, .35, 1)), v = ikki(orq(t, 1.25, 1.95)); c.kam(reja(.6 * m, { ox: (X + w * .49) / c.W, oy: (Y + h * .46) / c.H })); rejada(c, .9);
    const q = (al: number): void => { x.beginPath(); x.rect(0, 0, c.W, c.H); x.rect(X, Y, w * u, h * u); x.fillStyle = c.rang('qogoz', al); x.fill('evenodd'); }; if (u > 0) q(ora(.55 * u, 1, v));
    if (v > 0) { x.save(); x.beginPath(); x.rect(0, 0, c.W, c.H); x.rect(X, Y, w, h); x.clip('evenodd'); for (const i of [2, 1]) { const o = 5.5 * i * v; x.fillStyle = c.rang('taxta'); x.strokeStyle = c.rang('ink', .42); x.lineWidth = .9; x.beginPath(); x.rect(X + o * .85, Y - o, w, h); x.fill(); x.stroke(); } x.restore(); }
    if (u > 0) { x.beginPath(); x.rect(X, Y, w * u, h * u); x.strokeStyle = c.rang('ink'); x.lineWidth = ora(2, 1.2, v); x.stroke(); }
    if (v > .2) { x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); shtamp(c, X, Y, w, h, orq(v, .2, .8), .8 * m); x.restore(); }
    const k = yur(t, [[0, [X - 14, Y - 6]], [.3, [X, Y]], [.35, [X, Y]], [1, [X + w, Y + h]], [1.25, [X + w, Y + h]], [1.7, [X + w + 26, Y + h * .8]]], [.32, 1.02]); if (t < 1.9) c.kursor(t > .35 && t < 1 ? [X + w * u, Y + h * u] : k.p, k.b, 1 - orq(t, 1.45, 1.8));
  },
};
/** Varaq ramkasi va burchak shtampi — chizma ustiga */
function shtamp(c: Chizgi, X: number, Y: number, w: number, h: number, al: number, s: number): void { const x = c.c, r = 5 * s, a = 46 * s, b = 16 * s; x.save(); x.globalAlpha = al; x.strokeStyle = c.rang('ink', .4); x.lineWidth = .7; x.beginPath(); x.rect(X + r, Y + r, w - 2 * r, h - 2 * r); x.stroke(); x.beginPath(); x.rect(X + w - r - a, Y + h - r - b, a, b); x.fillStyle = c.rang('taxta'); x.fill(); x.stroke(); x.beginPath(); x.moveTo(X + w - r - a * .92, Y + h - r - b * .66); x.lineTo(X + w - r - a * .4, Y + h - r - b * .66); x.moveTo(X + w - r - a * .92, Y + h - r - b * .3); x.lineTo(X + w - r - a * .55, Y + h - r - b * .3); x.lineWidth = 1.6; x.strokeStyle = c.rang('ink', .6); x.stroke(); x.restore(); }

/* ——— chizgʻich: hovlining toʻrt burchagi, tomonlari va maydoni ——— */
const HOVLI: P2[] = [[-85, -60], [-27, -60], [-27, -26], [-85, -26]];
const olcha: Kadr = {
  d: 3.1,
  chiz(c, t, tx) {
    const m = M(c); c.kam(reja(1.72 * m, { cx: -56, cy: -41 })); yer(c, { chegara: 0, daha: .5 }); hajmlar(c, { H: b => (dahasi(b) === 2 || dahasi(b) === 0 ? .06 : 0) }); const q = orq(t, 2.3, 2.7); if (q > 0) { c.soha(HOVLI, 'qogoz', { a: .55 * q }); c.shtrix(HOVLI, ikki(q), { a: .3 }); }
    nuqtalab(c, HOVLI, [.45, .95, 1.35, 1.85], t, { bosh: [-104, -44], yop: 2.25, w: 2, birlik: tx('m'), surat: 10, ket: [-16, -46] });
    if (q > 0) { const p = c.n(-56, -43); c.yoz(`${son(yuza(HOVLI))} ${tx('m²')}`, p[0], p[1], { w: 700, px: 14, fon: true, al: orq(q, .3, 1) }); }
  },
};

/* ——— kesim: chiziq tortiladi, old boʻlak suriladi, qavatlar koʻrinadi ——— */
const KES = 2, KCH = bino(tort(-27, -7, 27 + KES, 14), 7), KON = (d: number): Bino => bino(tort(KES + d, -7, 21, 14), 7), KTUT = bogla([bino(tort(-27, -7, 27 + KES, 14), 7), bino(tort(KES, -7, 21, 14), 7)]);
const kesim: Kadr = {
  d: 2.8,
  chiz(c, t) {
    const m = M(c), x = c.c, h = 7 * QV, u = ikki(orq(t, 1.25, 2.1)), A: P2 = [KES, -19], B: P2 = [KES, 17]; c.kam(akso(2.75 * m, { cx: 5, cy: 0, cz: 10, th: 46, el: 24, oy: .52 }));
    c.soha(tort(-40, -19, 84, 38), 'taxta', { c: 'ink', ca: .25 }); c.soyalar([{ r: KCH.r, h }, { r: KON(18 * u).r, h }], 1 - .4 * u);
    const s = ikki(orq(t, .45, 1)), y = ora(A[1], B[1], s), T = (z: number, a: number, b: number): [P2, P2] => [c.n(KES, a, z), c.n(KES, b, z)];
    if (u <= 0) for (const b of KTUT) c.hajm(b, { h, H: () => h }); else {
      c.hajm(KCH, { h }); const yuz = [c.n(KES, -7, 0), c.n(KES, 7, 0), c.n(KES, 7, h), c.n(KES, -7, h)]; x.beginPath(); yuz.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fillStyle = c.rang('taxta'); x.fill();
      const ch = (P: [P2, P2][], w: number, a = 1): void => { x.beginPath(); for (const [p, q] of P) { x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); } x.strokeStyle = c.rang('ink', a); x.lineWidth = w; x.stroke(); }, tik = (yy: number, z0: number, z1: number): [P2, P2] => [c.n(KES, yy, z0), c.n(KES, yy, z1)];
      ch(Array.from({ length: 7 }, (_, j) => [tik(-1.3, j * QV, (j + 1) * QV), tik(1.3, j * QV, (j + 1) * QV)]).flat(), .9, .75); ch(Array.from({ length: 8 }, (_, j) => T(j * QV, -7, 7)), 2.2);
      ch([-7, 7].flatMap(yy => Array.from({ length: 7 }, (_, j) => [tik(yy, j * QV, j * QV + .9), tik(yy, j * QV + 2.5, (j + 1) * QV)]).flat()), 2.4); ch([-7, 7].map(yy => tik(yy, 0, h)), .7, .6);
      x.save(); x.globalAlpha = 1 - .72 * u; c.hajm(KON(18 * u), { h, q: 1.3 }); x.restore();
    }
    if (t > .4) { c.qalam([A, [KES, y]], 1, { w: 2.2 }); if (s > 0 && u < 1) { x.save(); x.globalAlpha = 1 - u; const z = 28, P = [c.n(KES, A[1]), c.n(KES, y), c.n(KES, y, z), c.n(KES, A[1], z)]; x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fillStyle = c.rang('ink', .06); x.fill(); x.strokeStyle = c.rang('ink', .7); x.lineWidth = .9; x.stroke(); if (y > -7) { const e = Math.min(7, y); x.beginPath(); [c.n(KES, -7, 0), c.n(KES, -7, h), c.n(KES, e, h)].forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.strokeStyle = c.rang('ink'); x.lineWidth = 2.4; x.stroke(); } x.restore(); } }
    const q = yur(t, [[0, c.n(14, -24)], [.38, c.n(...A)], [.45, c.n(...A)], [1, c.n(...B)], [1.2, c.n(...B)]], [.42, 1.02]); c.xoch(q.p, q.b, 1 - orq(t, 1.25, 1.5));
  },
};

/* ——— pipetka: namuna binoning fasad uslubi ikkinchisiga koʻchadi ——— */
const PA = bino(tort(-36, -7, 30, 14), 7, { usl: 2 }), PB = bino(tort(9, -7, 30, 14), 6);
const pipetka: Kadr = {
  d: 2.6,
  chiz(c, t) {
    const m = M(c), x = c.c; c.kam(akso(2.6 * m, { cx: 2, cy: 0, cz: 9, th: 22, el: 24, oy: .52 })); c.soha(tort(-46, -18, 96, 36), 'taxta', { c: 'ink', ca: .25 }); c.soyalar([PA, PB].map(b => ({ r: b.r, h: b.f * QV })));
    c.hajm(PA, { h: PA.f * QV, tan: orq(t, .55, .65) * (1 - orq(t, 1.2, 1.4)) }); const ot = orq(t, 1.55, 2.25); c.hajm(PB, { h: PB.f * QV, usl: t > 1.5 ? 2 : 0, ulush: t > 1.5 ? ot : 1, tan: orq(t, 1.45, 1.55) * (1 - orq(t, 2.15, 2.4)) });
    const a = c.n(-20, -7, 13), b = c.n(25, -7, 10), q = yur(t, [[0, [c.W * .5, c.H * .92]], [.5, a], [.8, a], [1.4, b], [2.2, b]], [.55, 1.45]), al = 1 - orq(t, 2.2, 2.45); if (al <= 0) return; const [X, Y] = q.p, dx = 12 / Math.hypot(1, TG), dy = dx * TG;
    x.save(); x.globalAlpha = al; if (q.b > 0) { x.beginPath(); x.arc(X, Y, 3 + 11 * yum(q.b), 0, 6.2832); x.strokeStyle = c.rang('ink', 1 - q.b); x.lineWidth = 1.4; x.stroke(); }
    for (const [w, r, s] of [[4.4, 'qogoz', .12], [1.6, 'ink', 0]] as const) { x.beginPath(); x.moveTo(X, Y); x.lineTo(X + dx * (1 + s), Y - dy * (1 + s)); x.lineCap = 'round'; x.strokeStyle = c.rang(r); x.lineWidth = w; x.stroke(); } for (const [w, r] of [[8.4, 'qogoz'], [5.6, 'ink']] as const) { x.beginPath(); x.moveTo(X + dx, Y - dy); x.lineTo(X + dx * 1.62, Y - dy * 1.62); x.strokeStyle = c.rang(r); x.lineWidth = w; x.stroke(); }
    if (t > .7) { const g = yay(orq(t, .7, .95)), W = 17 * g, L = X + 15, U = Y + 2; x.lineCap = 'butt'; x.beginPath(); x.rect(L, U, W, W); x.fillStyle = c.rang('taxta'); x.fill(); x.strokeStyle = c.rang('ink'); x.lineWidth = 1; x.stroke(); x.fillStyle = c.rang('ink', .8); for (let i = 0; i < 3; i++) x.fillRect(L + W * .12, U + W * (.2 + i * .28), W * .42, W * .11); x.fillStyle = c.rang('ink', .28); for (let i = 0; i < 3; i++) x.fillRect(L + W * .66, U + W * (.12 + i * .28), W * .2, W * .19); }
    x.restore();
  },
};

/* ——— meʼyorlar: raqam bosiladi, muammo koʻrsatiladi, tuzatilgach ✓ ——— */
const meyor: Kadr = {
  d: 3,
  chiz(c, t, tx) {
    const u = t * 1.33 + .3, m = M(c), q = meyorlash(c, u, 1.62 * m, tx('m'), { oy: .5, cx: -46 }), X = c.W - 34, Y = 12, x = c.c, bor = u > 1.2 && u < 3.3; x.beginPath(); x.roundRect(X, Y, 22, 22, 7); x.fillStyle = c.rang(bor && q > .5 ? 'xato' : 'qogoz'); x.fill(); x.strokeStyle = c.rang(bor && q > .5 ? 'xato' : 'ink', bor && q > .5 ? 1 : .35); x.lineWidth = .9; x.stroke();
    if (bor) c.yoz('1', X + 11, Y + 11.5, { px: 11.5, w: 700, rang: 'qogoz', al: q }); else c.belgi([X + 10, Y + 12], 6, u < 1.2 ? 1 - orq(u, 1.05, 1.2) : orq(u, 3.35, 3.8), 2.5, u < 1.2 ? 'ink' : 'ok');
    const k = yur(u, [[1.4, [c.W * .62, c.H * .86]], [2.1, [X + 12, Y + 14]], [2.8, [X + 12, Y + 14]], [3.4, [c.W * .86, c.H * .7]]], [2.2]); if (u > 1.4) c.kursor(k.p, k.b, orq(u, 1.4, 1.6) * (1 - orq(u, 3.4, 3.8)));
  },
};

/* ——— 1-qadam ——— */
const atrofni: Kadr = { d: 2.9, chiz: (c, t, tx) => tolqin(c, t * 1.1, tx, .385 * M(c)) };
const chegara: Kadr = { d: 3.3, chiz: (c, t, tx) => chegaralash(c, t, tx, .67 * M(c), [.4, .9, 1.25, 1.55, 2.05], 2.5) };
/** Koʻchalar orasidagi boʻsh daha bir bosishda topiladi */
const YAXLIT = tort(-104.5, -66.5, 209, 133);
const dahani: Kadr = {
  d: 2.2,
  chiz(c, t, tx) {
    const m = M(c), x = c.c; c.kam(reja(.78 * m)); atrof(c, { tekis: true, a: .85 }); const B: P2 = [-28, -14], b = c.n(...B), s = yum(orq(t, .75, 1.45));
    if (s > 0) { x.save(); x.beginPath(); c.yol(YAXLIT); x.clip(); x.beginPath(); x.arc(b[0], b[1], s * 118 * m, 0, 6.2832); x.fillStyle = c.rang('taxta'); x.fill(); x.clip(); c.shtrix(YAXLIT, 1, { a: .26, q: 7 }); x.beginPath(); x.arc(b[0], b[1], s * 118 * m, 0, 6.2832); x.strokeStyle = c.rang('ink', .8 * (1 - s)); x.lineWidth = 2; x.stroke(); x.restore(); }
    const e = ikki(orq(t, .95, 1.6)); if (e > 0) for (const y of [-1, 1]) c.qalam([[-104.5, -14], [-104.5, 66.5 * y], [104.5, 66.5 * y], [104.5, -14]], e, { w: 2.6 });
    if (t > 1.45) { const p = c.n(0, 4); c.yoz(`${son(yuza(YAXLIT) / 1e4, 2)} ${tx('ga')}`, p[0], p[1], { w: 700, px: 14.5, fon: true, al: orq(t, 1.45, 1.8) }); } const q = yur(t, [[0, c.n(-128, -80)], [.68, b], [1.3, b], [1.8, c.n(40, -48)]], [.72]); c.kursor(q.p, q.b, 1 - orq(t, 1.6, 1.9));
  },
};

/* ——— 2-qadam: toʻr, uning burchagi va qoʻlda chizilgan koʻcha ——— */
const TORX = [-52, 0, 52], bur = (p: P2, g: number): P2 => { const a = g * Math.PI / 180; return [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)]; };
/** Uchastkaga koʻcha toʻri: t — oʻqlar chizilishi, k — koʻchalar ochilishi, g — burchak */
function toshla(c: Chizgi, t: number, k: number, g = 0, keng_ = false): void {
  const x = c.c, L = 190, Q: [P2, P2][] = [...(keng_ ? [-104, ...TORX, 104] : TORX).map((v): [P2, P2] => [bur([v, -L], g), bur([v, L], g)]), ...(keng_ ? [-66, 0, 66] : [0]).map((v): [P2, P2] => [bur([-L, v], g), bur([L, v], g)])];
  c.soha(UCH, 'taxta'); x.save(); x.beginPath(); c.yol(UCH); x.clip(); if (k > 0) { x.beginPath(); for (const p of Q) c.yol(tasma(p, 12 * yay(k))); x.strokeStyle = c.rang('ink', .7); x.lineWidth = 1.2; x.stroke(); x.fillStyle = c.rang('yol'); x.fill('nonzero'); if (k >= 1) for (const p of Q) c.qalam(p, 1, { w: .7, a: .45, uzuq: [4, 4] }); }
  if (t > 0 && k < 1) Q.forEach((p, i) => c.qalam(keng_ ? p : i < TORX.length ? [[p[0][0], 66], [p[1][0], -66]] : [[-104, p[0][1]], [104, p[1][1]]], ikki(orq(t, i * .12, i * .12 + .55)), { w: 2.8, a: 1 - k })); x.restore(); c.qalam([...UCH, UCH[0]], 1, { w: 1.6 });
}
const tor: Kadr = {
  d: 2,
  chiz(c, t, tx) { const m = M(c); c.kam(akso(.8 * m, { th: 14, el: 56 })); toshla(c, orq(t, .15, 1), orq(t, .95, 1.4)); const a = orq(t, 1.35, 1.75); if (a > 0) { const D: P2[] = [[6, 6], [46, 6], [46, 66], [6, 66]]; c.soha(D, null, { c: 'ink', w: 2.4, ca: a }); c.chizgich(c.n(6, 30), c.n(46, 30), `40 ${tx('m')}`, a, { w: 1.1 }); } },
};
/** Quyosh yoʻnalishi (kun-tun tengligi, Toshkent kengligi): soat — tushdan necha soat narida */
const KENG = 41.3 * Math.PI / 180;
export const quyoshda = (soat: number): [number, number, number] => { const H = soat * 15 * Math.PI / 180; return [-Math.sin(H), -Math.sin(KENG) * Math.cos(H), Math.cos(KENG) * Math.cos(H)]; };
const quyoshcha = (c: Chizgi, q: P2): void => { const x = c.c; x.beginPath(); x.arc(q[0], q[1], 6, 0, 6.2832); x.fillStyle = c.rang('quyosh'); x.fill(); x.strokeStyle = c.rang('ink'); x.lineWidth = 1.2; x.stroke(); x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.moveTo(q[0] + 8.6 * Math.cos(a), q[1] + 8.6 * Math.sin(a)); x.lineTo(q[0] + 11.4 * Math.cos(a), q[1] + 11.4 * Math.sin(a)); } x.stroke(); };
/** Osmondagi quyosh yoʻli va hozirgi quyosh; m — markaz, R — radius (metr) */
function yoy(c: Chizgi, m: P2, R: number, soat: number, al = 1): P2 {
  const x = c.c, nq = (s: number): P2 => { const v = quyoshda(s); return c.n(m[0] + v[0] * R, m[1] + v[1] * R, v[2] * R); }; x.save(); x.globalAlpha = al; x.beginPath(); for (let i = -56; i <= 56; i++) { const p = nq(i / 10); if (i === -56) x.moveTo(p[0], p[1]); else x.lineTo(p[0], p[1]); } x.strokeStyle = c.rang('ink', .4); x.lineWidth = .8; x.setLineDash([3, 3]); x.stroke(); x.setLineDash([]);
  const q = nq(soat); quyoshcha(c, q); x.restore(); return q;
}
/** Rejada quyosh yoʻli yoyi janubdan oʻtadi; toʻr nur koʻcha boʻylab tushguncha buriladi */
const burish: Kadr = {
  d: 2.6,
  chiz(c, t) {
    const m = M(c), x = c.c, G = 22, u = ikki(orq(t, .35, 1.6)), g = -G * u, R = 112; c.kam(akso(.76 * m, { cy: -25, th: 0, el: 58 })); toshla(c, 1, 1, g, true);
    const q = (a: number): P2 => { const r = a * Math.PI / 180; return [-Math.sin(r) * R, -Math.cos(r) * R]; }, a = ora(-86, G, u), S = q(a), s = c.n(...S), nur = orq(t, 1.55, 1.95);
    x.beginPath(); for (let i = -90; i <= 90; i += 3) { const p = c.n(...q(i)); if (i === -90) x.moveTo(p[0], p[1]); else x.lineTo(p[0], p[1]); } x.setLineDash([3, 3]); x.strokeStyle = c.rang('ink', .45); x.lineWidth = .9; x.stroke(); x.setLineDash([]);
    x.save(); x.beginPath(); c.yol(UCH); x.clip(); if (nur > 0) c.soha(tasma([q(G), bur([0, 150], -G)], 9), 'quyosh', { a: .5 * nur }); x.restore(); c.qalam([S, bur([0, 0], g)], 1, { w: 1, c: 'quyosh', a: .9 });
    const o = orq(t, .35, .5), b0 = c.n(0, 44); x.beginPath(); const a0 = c.n(0, 0); x.moveTo(a0[0], a0[1]); x.lineTo(b0[0], b0[1]); x.setLineDash([3, 3]); x.strokeStyle = c.rang('ink', .8 * o); x.lineWidth = 1; x.stroke(); x.setLineDash([]); c.qalam([[0, 0], bur([0, 44], g)], 1, { w: 2.6, a: o }); x.beginPath(); for (let i = 0; i <= 14; i++) { const p = c.n(...bur([0, 36], g * i / 14)); if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); } x.strokeStyle = c.rang('ink', o); x.lineWidth = 1.1; x.stroke();
    const p = c.n(...bur([0, 55], g / 2)); if (o > 0) c.yoz(`${Math.round(-g)}°`, p[0], p[1], { mono: true, w: 600, px: 11.5, fon: true, al: o }); quyoshcha(c, s);
  },
};
const KOCHA_: P2[] = [[-72, -20], [-18, -20], [22, 14], [78, 14]];
const kocha: Kadr = {
  d: 3,
  chiz(c, t, tx) {
    const m = M(c), v = ikki(orq(t, 1.55, 2.15)); c.kam(kamOra(reja(1.55 * m, { cx: 3, cy: -3 }), akso(1.62 * m, { cx: 3, cy: -2, th: 16, el: 46 }), v)); c.soha(tort(-84, -44, 174, 82), 'taxta', { c: 'ink', ca: .22 });
    const o = yay(orq(t, 1.55, 2.05)); if (o > 0) { for (const [w, r, a] of [[17, 'piyoda', .6], [9.5, 'yol', .42]] as const) c.soha(keng(KOCHA_, w * o), r, { c: 'ink', ca: a, w: w > 10 ? 1.3 : .8 }); if (o > .95) c.qalam(KOCHA_, 1, { w: .8, a: .55, uzuq: [5, 4] }); }
    if (t < 1.75) nuqtalab(c, KOCHA_, [.35, .75, 1.1, 1.5], t, { bosh: [-84, 8], w: 2.6 });
    const D: { u: number; f: () => void }[] = []; for (const y of [-1, 1]) { const P = keng(KOCHA_, 26).slice(...(y < 0 ? [0, 4] : [4, 8]) as [number, number]), Q = y < 0 ? P : [...P].reverse(); for (let i = 0; i < 3; i++) { const n = Math.round(Math.hypot(Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1]) / 10.5); for (let j = 0; j < n; j++) { const q = ora2(Q[i], Q[i + 1], (j + .5) / n), s = (q[0] + 80) / 160, g = yay(orq(t, 1.95 + s * .5, 2.3 + s * .5)); if (g > 0) D.push({ u: c.uzoq(...q), f: () => c.daraxt({ x: q[0], y: q[1], r: 3.1, z: 6.2 }, g) }); } } } D.sort((a, b) => b.u - a.u).forEach(d => d.f());
    if (t > 2.3) c.chizgich(c.n(50, 5.5), c.n(50, 22.5), `17 ${tx('m')}`, orq(t, 2.3, 2.7), { w: 1.5, yon: [24, 0] });
  },
};

/* ——— 3-qadam: daha yer uchastkalariga boʻlinadi ——— */
const bolish: Kadr = {
  d: 2.2,
  chiz(c, t, tx) {
    const m = M(c), R = tort(-48, -29, 96, 58); c.kam(akso(1.72 * m, { th: 14, el: 56 })); c.soha(R, 'taxta', { c: 'ink', w: 2.6 }); const a = ikki(orq(t, .2, .65)); c.qalam([[-48, 0], [48, 0]], a, { w: 1.6 }); for (let i = 1; i < 6; i++) { const s = ikki(orq(t, .5 + i * .12, .85 + i * .12)); for (const y of [-29, 29]) c.qalam([[-48 + 16 * i, 0], [-48 + 16 * i, y]], s, { w: 1.6 }); }
    const b = orq(t, 1.4, 1.85); if (b > 0) { const L = tort(0, -29, 16, 29); c.shtrix(L, b, { a: .34 }); c.soha(L, null, { c: 'ink', w: 2.6, ca: b }); c.chizgich(c.n(0, -35), c.n(16, -35), `16 ${tx('m')}`, b, { w: 1.1 }); c.chizgich(c.n(-54, -29), c.n(-54, 0), `29 ${tx('m')}`, b, { w: 1.1 }); }
  },
};

/* ——— 5-qadam: generatsiya va qoʻlda chizish ——— */
const ichki = (r: P2[], d: number): P2[] => { const n = r.length, N = r.map((p, i): P2 => { const q = r[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); return [-(q[1] - p[1]) / L, (q[0] - p[0]) / L]; }); return r.map((p, i): P2 => { const a = N[(i + n - 1) % n], b = N[i], k = d / (1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k]; }); };
const joyla: Kadr = {
  d: 2.9,
  chiz(c, t) {
    const m = M(c), D = DAHA[2].r, Z = BINO.filter(b => BD[b.i] === 2); c.kam(akso(1.7 * m, { cx: -56, cy: -37, cz: 8, oy: .53 })); yer(c, { chegara: 0, yash: orq(t, 1.9, 2.4) }); const q = 1 - orq(t, 2, 2.4); c.soha(D, null, { c: 'ink', w: 2.8, ca: 1 }); if (q > 0) c.qalam([...ichki(D, 6), ichki(D, 6)[0]], ikki(orq(t, .2, .75)), { w: 1, a: .8 * q, uzuq: [4, 3] });
    if (t < 1.75) Z.forEach((b, i) => { const s = orq(t, .65 + i * .09, .95 + i * .09); if (s > 0) { c.soha(b.r, 'taxta', { a: s }); c.shtrix(b.r, s, { a: .4, q: 4.5 }); c.qalam([...b.r, b.r[0]], ikki(s), { w: 1.6 }); } });
    hajmlar(c, { H: b => (dahasi(b) === 2 ? osish(orq(t, 1.35, 2.3), [-56, -37])(b) : 0), daraxt: orq(t, 2, 2.75), soya: orq(t, 1.6, 2.2) });
  },
};
const hammasi: Kadr = {
  d: 2.7,
  chiz(c, t) {
    const m = M(c); c.kam(akso(.86 * m, { cz: 8, oy: .53 })); yer(c, { chegara: 1, yash: orq(t, 1.4, 2) }); DAHA.forEach((d, i) => { const s = orq(t, .1 + i * .14, .5 + i * .14), q = 1 - orq(t, 1.5, 2); if (s > 0 && q > 0) { if (d.tur === 'uy') c.shtrix(d.r, s, { a: .3 * q, q: 6 }); c.qalam([...d.r, d.r[0]], ikki(s), { w: 2.8, a: q }); } });
    hajmlar(c, { H: osish(orq(t, .85, 2.1)), daraxt: orq(t, 1.6, 2.5), soya: orq(t, 1.2, 1.9) });
  },
};
/** Qoʻlda chizish: rejada chiziladi, keyin kamera egilib hajm koʻtariladi. Har asbob oʻz imo-ishorasi bilan */
const OQP: P2[] = [[-40, -9], [2, -9], [2 + 26 / TG, 17]];   // seksiyalar oʻqi: 58,6° buriladi
const ERKIN: P2[] = [[-30, -15], [30, -15], [30 - 14 / TG, -1], [-14, -1], [-14, 17], [-30, 17]];
const qolda: Kadr = {
  d: 3,
  chiz(c, t, tx, p) {
    const m = M(c), v = ikki(orq(t, 1.75, 2.35)), k = p === 'chiziq' ? 2.1 : 2.45; c.kam(kamOra(reja(k * m, { cx: p === 'chiziq' ? -8 : 0, cy: 0 }), akso(k * .96 * m, { cx: p === 'chiziq' ? -8 : 0, cy: 0, cz: 7, el: 36 }), v)); c.soha(tort(-54, -27, 104, 54), 'taxta', { c: 'ink', ca: .22 });
    for (let i = 1; i < 10; i++) c.qalam([[-54 + i * 10.4, -27], [-54 + i * 10.4, 27]], 1, { w: .5, a: .1 }); for (let i = 1; i < 5; i++) c.qalam([[-54, -27 + i * 10.8], [50, -27 + i * 10.8]], 1, { w: .5, a: .1 });
    let B: Bino[] = []; const tur = t < 1.8;
    if (p === 'tort') { const A: P2 = [-18, -10], s = ikki(orq(t, .55, 1.3)), Z: P2 = [ora(A[0], 16, s), ora(A[1], 9, s)], q = yur(t, [[0, c.n(-44, 14)], [.45, c.n(...A)]], [.48, 1.32]); if (tur) { if (t > .5) { const r = tort(A[0], A[1], Math.max(.1, Z[0] - A[0]), Math.max(.1, Z[1] - A[1])); c.shtrix(r, orq(t, 1.3, 1.6), { a: .3, q: 5 }); c.soha(r, null, { c: 'ink', w: 2.2 }); const e = c.n(-1, -10); if (s > .1) c.yoz(`${Math.round(34 * s)} × ${Math.round(19 * s)} ${tx('m')}`, e[0], e[1] + 14, { mono: true, px: 10.5, fon: true, al: orq(s, .1, .3) }); } const b = yur(t, [[0, c.n(-44, 14)], [.45, c.n(...A)], [.55, c.n(...A)]], [.48, 1.32]); c.xoch(t < .55 ? q.p : c.n(...Z), b.b, 1 - orq(t, 1.55, 1.75)); } B = [bino(tort(-18, -10, 34, 19), 7)]; }
    else if (p === 'erkin') { const e = orq(t, 1.55, 1.8); if (tur) { if (e > 0) c.shtrix(ERKIN, e, { a: .3, q: 5 }); nuqtalab(c, ERKIN, [.3, .55, .75, .95, 1.15, 1.35], t, { bosh: [-46, 6], yop: 1.58, w: 2.2 }); } B = [bino(ERKIN, 6, { lift: false })]; }
    else if (p === 'fasad') { const A: P2 = [-22, -11], Q: P2 = [20, -5], L = Math.hypot(42, 6), n: P2 = [-6 / L, 42 / L], s = ikki(orq(t, .45, .95)), g = ikki(orq(t, 1.15, 1.55)), E = ora2(A, Q, s), w = 14 * g, r: P2[] = [A, E, [E[0] + n[0] * w, E[1] + n[1] * w], [A[0] + n[0] * w, A[1] + n[1] * w]]; if (tur) { if (t > .4) { if (g > 0) { c.shtrix(r, g, { a: .3, q: 5 }); c.soha(r, null, { c: 'ink', w: 1.2 }); } c.qalam([A, E], 1, { w: 3 }); const o = c.n((A[0] + E[0]) / 2, (A[1] + E[1]) / 2); if (s > .15) c.yoz(`${Math.round(L * s)} ${tx('m')}`, o[0], o[1] + 14, { mono: true, px: 10.5, fon: true, al: orq(s, .15, .4) }); if (g > .2) c.chizgich(c.n(E[0] + 5, E[1]), c.n(E[0] + 5 + n[0] * w, E[1] + n[1] * w), `${Math.round(w)} ${tx('m')}`, 1, { w: 1 }); } const z = t < .42 ? yur(t, [[0, c.n(-44, 14)], [.38, c.n(...A)]]).p : g > 0 ? c.n((r[2][0] + r[3][0]) / 2, (r[2][1] + r[3][1]) / 2) : c.n(...E); c.xoch(z, yur(t, [[0, z]], [.4, .97, 1.57]).b, 1 - orq(t, 1.6, 1.78)); } B = [0, 1].map(i => bino([ora2(A, Q, i / 2), ora2(A, Q, (i + 1) / 2), [ora2(A, Q, (i + 1) / 2)[0] + n[0] * 14, ora2(A, Q, (i + 1) / 2)[1] + n[1] * 14], [ora2(A, Q, i / 2)[0] + n[0] * 14, ora2(A, Q, i / 2)[1] + n[1] * 14]], 7)); }
    else { const g = ikki(orq(t, 1.4, 1.75)), S = [0, .276, .69, 1]; if (tur) { if (g > 0) { const r = keng(OQP, 14 * g); c.shtrix(r, g, { a: .3, q: 5 }); c.soha(r, null, { c: 'ink', w: 1.8 }); } nuqtalab(c, OQP, [.35, .85, 1.35], t, { bosh: [-50, 14], w: 2.6 }); } B = S.slice(1).map((s, i) => bino(bolak(S[i], s), [6, 6, 8][i])); }
    if (!tur) { bogla(B); const h = orq(t, 1.9, 2.75), H = B.map(b => osish(h)(b)), S = B.map((b, i) => ({ u: c.uzoq(b.cx, b.cy), f: () => c.hajm(b, { h: Math.max(.06, H[i]), H: j => H[j] }) })); c.soyalar(B.map((b, i) => ({ r: b.r, h: H[i] }))); S.sort((a, b) => b.u - a.u).forEach(s => s.f()); }
  },
};
/** Seksiyalar oʻqining [a, b] ulushidagi boʻlak (eni 14 m), burilishda umumiy burchak bilan */
function bolak(a: number, b: number): P2[] { const d = [42, Math.hypot(26 / TG, 26)], L = d[0] + d[1], P: P2[] = [], q = (s: number): P2 => { const l = s * L; return l <= d[0] ? ora2(OQP[0], OQP[1], l / d[0]) : ora2(OQP[1], OQP[2], (l - d[0]) / d[1]); }; P.push(q(a)); if (a * L < d[0] - .01 && b * L > d[0] + .01) P.push(OQP[1]); P.push(q(b)); return keng(P, 14); }

/* ——— hisoblar: quyosh, shamol, derazalar ——— */
const SOAT = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
const ich = (r: readonly P2[], x: number, y: number): boolean => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };
/** D-3 hovlisidagi har 5 m katakka qaysi soatlarda quyosh tushadi */
interface Katak { r: P2[]; x: number; y: number; s: boolean[] }
let KATAK: Katak[] | null = null;
const kataklar = (): Katak[] => KATAK ??= ((): Katak[] => {
  const Z = BINO.filter(b => BD[b.i] === 2), o: Katak[] = [], q = 4.8; for (let i = 0; i < 20; i++) for (let j = 0; j < 12; j++) { const x = -104 + (i + .5) * q, y = -66 + (j + .5) * q; if (Z.some(b => ich(b.r, x, y))) continue; o.push({ r: tort(x - q / 2, y - q / 2, q, q), x, y, s: SOAT.map(s => { const v = quyoshda(s), l = Math.hypot(v[0], v[1]), tg = v[2] / l; for (let d = 1.5; d * tg < 32; d += 2.5) { const X = x + v[0] / l * d, Y = y + v[1] / l * d; if (Z.some(b => b.f * QV > d * tg && ich(b.r, X, Y))) return false; } return true; }) }); } return o;
})();
const quyosh: Kadr = {
  d: 3.2,
  chiz(c, t, tx) {
    const m = M(c), s = ora(-5, 5, orq(t, .25, 2.2)), tug = orq(t, 2.2, 2.6); c.kam(akso(1.72 * m, { cx: -56, cy: -40, cz: 8, th: 20, el: 31, oy: .66 })); c.sv = quyoshda(Math.max(-4.6, Math.min(4.6, s))); c.soha(DAHA[2].r, 'taxta', { c: 'ink', ca: .8, w: 1.4 });
    for (const k of kataklar()) { let n = 0; SOAT.forEach((h, i) => { if (k.s[i] && h <= s + .01) n++; }); if (n) c.soha(k.r, 'quyosh', { a: .62 * (n / 11) ** 1.35 }); }
    if (tug < 1) c.soyalar(BINO.filter(b => BD[b.i] === 2).map(b => ({ r: b.r, h: b.f * QV })), 1.3 * (1 - tug), DAHA[2].r); else c.sv = [-.42, -.62, .66]; hajmlar(c, { soya: 0, daraxt: 0, H: b => (dahasi(b) === 2 ? b.f * QV : 0) }); yoy(c, [-56, -30], 62, s, 1 - .5 * tug);
    if (t > 2.4) { const K = kataklar(), son_ = (k: { s: boolean[] }): number => k.s.filter(Boolean).length, engi = K.reduce((a, b) => (son_(b) > son_(a) && b.x < -40 && b.x > -76 && b.y < -44 ? b : a), K.find(k => k.x > -70 && k.y < -50)!), kam = K.filter(k => k.x > -84 && k.x < -30 && k.y > -48 && k.y < -26).reduce((a, b) => (son_(b) < son_(a) ? b : a)); c.vinoska(c.n(engi.x, engi.y), `${son_(engi)} ${tx('soat')}`, orq(t, 2.4, 2.9), { h: 20, yon: -1 }); c.vinoska(c.n(kam.x, kam.y), `${son_(kam)} ${tx('soat')}`, orq(t, 2.55, 3.05), { h: 17 }); }
  },
};
/** Oqim chiziqlari: binolar atrofidan aylanib oʻtadigan tekis oqim (doira atrofidagi potensial oqim yigʻindisi); tezlik — chiziq qalinligi */
interface Oqim { p: P2[]; v: number[] }
let OQIM: Oqim[] | null = null;
const oqim = (): Oqim[] => OQIM ??= ((): Oqim[] => {
  const g = 24 * Math.PI / 180, u: P2 = [-Math.cos(g), -Math.sin(g)], n: P2 = [-u[1], u[0]], K = BINO.map(b => ({ x: b.cx, y: b.cy, q: yuza(b.r) / Math.PI * (b.f > 4 ? 1.05 : .8) })), o: Oqim[] = [];
  for (let i = -15; i <= 15; i++) { let x = -u[0] * 175 + n[0] * i * 9.4, y = -u[1] * 175 + n[1] * i * 9.4; const p: P2[] = [], v: number[] = []; for (let j = 0; j < 118; j++) { let a = 1, b = 0; for (const k of K) { const dx = (x - k.x) * u[0] + (y - k.y) * u[1], dy = (x - k.x) * n[0] + (y - k.y) * n[1], r2 = Math.max(k.q, dx * dx + dy * dy), r4 = r2 * r2; a -= k.q * (dx * dx - dy * dy) / r4; b -= 2 * k.q * dx * dy / r4; } const l = Math.hypot(a, b) || 1; p.push([x, y]); v.push(l); x += (a * u[0] + b * n[0]) / l * 3; y += (a * u[1] + b * n[1]) / l * 3; } o.push({ p, v }); } return o;
})();
const shamol: Kadr = {
  d: 3,
  chiz(c, t) {
    const m = M(c), x = c.c; c.kam(akso(.9 * m, { th: 14, el: 56, cz: 5 })); yer(c, { yash: .55, qalin: 1.3 }); x.save(); x.lineJoin = 'round';
    oqim().forEach((L, i) => {
      const kech = ((i * 7) % 11) * .05, bosh = Math.min(L.p.length - 1, orq(t, .15 + kech, 1.9 + kech * 1.2) * L.p.length), tugal = t >= 2.6; let j = 1;
      while (j < bosh) {   // tezligi yaqin boʻlaklar bitta chiziq boʻlib chiziladi
        const sinf = (n: number): number => Math.round(Math.max(.5, Math.min(3.2, .5 + 1.9 * (L.v[n] - .55))) * 2.5) + (tugal ? 0 : Math.round(3 * c01(1 - (bosh - n) / 26))), s = sinf(j); x.beginPath(); let A = c.n(...L.p[j - 1], 1.6); x.moveTo(A[0], A[1]); const bos = j; while (j < bosh && sinf(j) === s && j - bos < 40) { if (Math.abs(L.p[j][0]) < 170) { A = c.n(...L.p[j], 1.6); x.lineTo(A[0], A[1]); } j++; }
        x.strokeStyle = c.rang('suvc', Math.min(1, .3 + s * .09)); x.lineWidth = s / 2.5; x.stroke();
      }
    }); x.restore();
    hajmlar(c, { soya: .6, daraxt: 0 });
  },
};
/** Fasad derazalari: gʻarbdagi qanot tushdan keyin quyoshni toʻsadi — soatlar har deraza uchun alohida */
const DF = { x0: -20, x1: 25, f: 6, n: 11, q: 26 }, dsoat = (x: number, z: number, s: number): boolean => { const v = quyoshda(s); if (v[2] <= 0) return false; if (v[0] >= 0) return true; const k = (DF.x0 - x) / v[0], y = v[1] * k, h = z + v[2] * k; return y < -DF.q || h > DF.f * QV; };
const deraza: Kadr = {
  d: 3,
  chiz(c, t, tx) {
    const m = M(c), x = c.c, s = ora(-5, 5, orq(t, .2, 2)), tug = orq(t, 2, 2.4), h = DF.f * QV; c.kam(akso(3.35 * m, { cx: -4, cy: -6, cz: 8.6, th: 24, el: 20, oy: .58 })); c.sv = quyoshda(Math.max(-4.8, Math.min(4.8, s))); const A = bino(tort(DF.x0, 0, DF.x1 - DF.x0, 13), DF.f, { lift: false }), Q = bino(tort(DF.x0 - 13, -DF.q, 13, DF.q + 13), DF.f, { lift: false }); c.soha(tort(-40, -36, 76, 56), 'taxta', { c: 'ink', ca: .22 }); if (tug < 1) c.soyalar([A, Q].map(b => ({ r: b.r, h })), 1 - tug);
    c.hajm(A, { h, ulush: 0 }); const d = (DF.x1 - DF.x0) / DF.n, kun = s; for (let j = 0; j < DF.f; j++) for (let i = 0; i < DF.n; i++) { const X = DF.x0 + (i + .5) * d, z = (j + .5) * QV; let n = 0; for (const u of SOAT) if (u <= kun + .01 && dsoat(X, z, u)) n++; const hoz = tug < 1 && dsoat(X, z, kun), P = [c.n(X - 1.05, 0, z - .95), c.n(X + 1.05, 0, z - .95), c.n(X + 1.05, 0, z + .95), c.n(X - 1.05, 0, z + .95)]; x.beginPath(); P.forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fillStyle = c.rang('taxta'); x.fill(); x.fillStyle = c.rang('quyosh', .95 * (n / 11) ** 1.5); x.fill(); x.strokeStyle = c.rang('ink', hoz ? 1 : .5); x.lineWidth = hoz ? 1.2 : .7; x.stroke(); }
    c.hajm(Q, { h, ulush: 1 }); const M_: P2 = [2, 0], q = yoy(c, M_, 38, s, 1 - .5 * tug); if (tug < 1) { x.save(); x.globalAlpha = .55 * (1 - tug); x.beginPath(); for (const [i, j] of [[2, 2], [6, 3], [9, 1]]) { const p = c.n(DF.x0 + (i + .5) * d, 0, (j + .5) * QV); if (dsoat(DF.x0 + (i + .5) * d, (j + .5) * QV, s)) { x.moveTo(q[0], q[1]); x.lineTo(p[0], p[1]); } } x.strokeStyle = c.rang('quyosh'); x.lineWidth = 1; x.stroke(); x.restore(); }
    if (t > 2.2) for (const [i, j, y] of [[9, 3, 1], [0, 1, -1]] as const) { const X = DF.x0 + (i + .5) * d, z = (j + .5) * QV, n = SOAT.filter(u => dsoat(X, z, u)).length; c.vinoska(c.n(X, 0, z), `${n} ${tx('soat')}`, orq(t, 2.2 + (y < 0 ? .15 : 0), 2.75 + (y < 0 ? .15 : 0)), { h: 20 }); }
  },
};

/* ——— fayllar: rasm, qatlamlar, varaq ——— */
const fayl: Kadr = {
  d: 1.9,
  chiz(c, t, _tx, p = 'PNG') {
    const m = M(c), x = c.c, h = c.H * .8, w = h * 1.414, X = c.W / 2 - w / 2, Y = c.H / 2 - h / 2;
    if (p === 'PNG') {   // kadr olinadi: ramka toraygan sari rasm ajralib chiqadi
      const u = ikki(orq(t, .2, .8)), v = ikki(orq(t, .95, 1.5)), e = ora(1.5, 1, u), W = w * e, H = h * e, L = c.W / 2 - W / 2, U = c.H / 2 - H / 2; c.kam(akso(.8 * m, { cz: 8, oy: .53 })); if (v < 1) { x.save(); x.globalAlpha = 1 - v; atrof(c, { a: .8 }); x.restore(); }
      if (v > 0) { x.fillStyle = c.rang('taxta', v); x.fillRect(X, Y, w, h); x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); atrof(c, { a: .8 }); } yer(c, { qalin: 1.4 }); hajmlar(c, {}); if (v > 0) x.restore();
      const b = 13; x.beginPath(); for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const px = L + W * i, py = U + H * j, sx = i ? -1 : 1, sy = j ? -1 : 1; x.moveTo(px + sx * b, py); x.lineTo(px, py); x.lineTo(px, py + sy * b); } x.strokeStyle = c.rang('ink', orq(t, .1, .3) * (1 - v)); x.lineWidth = 2.6; x.stroke(); const f = orq(t, .82, .9) * (1 - orq(t, .9, 1.15)); if (f > 0) { x.fillStyle = c.rang('taxta', .85 * f); x.fillRect(0, 0, c.W, c.H); }
      if (v > 0) { x.beginPath(); x.rect(X, Y, w, h); x.strokeStyle = c.rang('ink', v); x.lineWidth = 1.2; x.stroke(); }
    } else if (p === 'AI' || p === 'SVG') {   // qatlamlar bir-biridan ajraladi
      const u = ikki(orq(t, .25, 1.15)), R = tort(-112, -74, 224, 148); [0, 1, 2].forEach(i => { const z = i * 58 * u, K = akso(.56 * m, { th: 26, el: 30, oy: .73 }); K.oy = .73 - z * K.k * Math.cos(30 * Math.PI / 180) / c.H; c.kam(K); if (i && u > 0) { c.soha(R, 'taxta', { a: .72 * u }); } c.soha(R, null, { c: 'ink', ca: i ? .7 * u : .7, w: 1 }); if (i === 0) { yer(c, { yash: 1 - u, chegara: 1, qalin: 1.4 }); if (u === 0) hajmlar(c, {}); } else if (i === 1) { if (u > 0) { x.save(); x.globalAlpha = u; hajmlar(c, { H: () => 0, soya: 0 }); x.restore(); } } else { x.save(); x.globalAlpha = Math.max(.001, u > 0 ? 1 : 0); if (u > 0) hajmlar(c, { daraxt: 0, soya: .8 }); x.restore(); } });
    } else {   // PDF: varaq, ramka va shtamp
      const v = ikki(orq(t, .15, .85)), s = ora(1.25, 1, v), W = w * s, H = h * s; for (const i of [2, 1]) { const o = 5 * i * orq(t, .8, 1.3); x.beginPath(); x.rect(c.W / 2 - W / 2 + o * .85, c.H / 2 - H / 2 + 3 - o, W, H); x.fillStyle = c.rang('taxta'); x.fill(); x.strokeStyle = c.rang('ink', .42); x.lineWidth = .9; x.stroke(); }
      qogoz(c, c.W / 2 - W / 2, c.H / 2 - H / 2 + 3, W, H, .82 * m, { shtamp: orq(v, .4, 1) }); c.kam(reja(.52 * m * s, { oy: .49 })); yer(c, { qalin: 1.5, chegara: ikki(orq(t, .2, .9)) }); hajmlar(c, { H: b => (orq(t, .4, 1.1) * 220 > b.cx + 110 ? .06 : 0), daraxt: orq(t, .6, 1.3), bino: () => ({ q: 1.6 }) });
    }
    const g = orq(t, 1.1, 1.5); if (g > 0) lavha(c, p, c.W - 12, 10, { o: 'r', px: 11.5, h: 21, al: g });
  },
};

/* ——— buyruq: bino bosib turilsa — faqat oʻshanga; yozilgan jumla — butun rejaga ——— */
/** Bosib turish: kursor atrofidagi halqa toʻladi, kontur chiziladi, vinoskadagi buyruq shu binogagina tegadi */
const TANLA = 15;   // D-3 shimoliy qatorining oʻrta seksiyasi
const tanla: Kadr = {
  d: 2.9,
  chiz(c, t, tx) {
    const m = M(c), x = c.c, B = BINO[TANLA], u = yay(orq(t, 1.95, 2.35)), h = (B.f + u) * QV, tan = orq(t, .95, 1.2); c.kam(akso(1.95 * m, { cx: B.cx, cy: B.cy - 6, cz: 12, th: 24, el: 30, oy: .6 }));
    yer(c, { chegara: 0, qalin: 1.3 }); hajmlar(c, { H: b => (b.i === TANLA ? h : b.f * QV), bino: b => (b.i === TANLA ? { tan } : {}) });
    const p = c.n(B.cx - 3, B.r[0][1], 11), q = yur(t, [[0, [c.W * .24, c.H * .9]], [.45, p], [1.25, p], [1.7, [c.W * .3, c.H * .86]]]), hal = orq(t, .5, 1), sonish = 1 - orq(t, 1, 1.25);
    if (hal > 0 && sonish > 0) for (const [w, r, e] of [[5, 'qogoz', 1], [2.2, 'ink', hal]] as const) { x.beginPath(); x.arc(p[0], p[1], 11, -Math.PI / 2, -Math.PI / 2 + 6.2832 * e); x.strokeStyle = c.rang(r, sonish * (r === 'ink' ? 1 : .8)); x.lineWidth = w; x.stroke(); }
    c.vinoska(c.n(B.cx + 6, B.r[2][1] - 4, h), tx('+1 qavat'), orq(t, 1.2, 1.75), { h: 21 }); c.kursor(q.p, 0, 1 - orq(t, 1.45, 1.7));
  },
};
/** Buyruq satri: jumla yoziladi, shimoldagi binolar uch qavat koʻtariladi */
const buyruq: Kadr = {
  d: 3.2,
  chiz(c, t, tx) {
    const m = M(c), x = c.c, u = orq(t, 1.75, 2.75), S = tx('Shimolga 3 qavat qoʻsh'), n = Math.round(S.length * orq(t, .25, 1.35)), g = orq(t, 1.45, 1.6), shim = (b: Bino): boolean => dahasi(b) < 2; c.kam(akso(.75 * m, { cz: 9, oy: .47 })); yer(c, { qalin: 1.6 });
    hajmlar(c, { H: b => (shim(b) ? b.f * QV + osish(u)({ ...b, f: 3 }) : b.f * QV), bino: b => (shim(b) ? { q: 1.3 + .7 * orq(t, 1.55, 1.75) * (1 - orq(t, 2.7, 3)) } : {}) }); const T = BINO[3]; c.vinoska(c.n(T.cx - 3, T.cy, (T.f + 3) * QV), '+3', orq(t, 2.6, 3.15), { h: 4, yon: -1 });
    x.save(); x.font = '600 11.5px Archivo,"Golos Text",system-ui,sans-serif'; const en = Math.min(c.W - 20, x.measureText(S).width + 58), X = c.W / 2 - en / 2, Y = c.H - 33; x.restore();
    x.beginPath(); x.roundRect(X, Y, en, 25, 8); x.fillStyle = c.rang('taxta'); x.fill(); x.strokeStyle = c.rang('ink'); x.lineWidth = 1.2; x.stroke();
    x.beginPath(); x.moveTo(X + 10, Y + 8.5); x.lineTo(X + 14.5, Y + 12.5); x.lineTo(X + 10, Y + 16.5); x.lineWidth = 1.6; x.lineJoin = 'miter'; x.stroke(); const w = n ? c.yoz(S.slice(0, n), X + 22, Y + 12.5, { o: 'l', w: 600, px: 11.5 }) : 0;
    if (t < 1.45 && (n > 0 || t % .5 < .25)) { x.beginPath(); x.moveTo(X + 23.5 + w, Y + 6.5); x.lineTo(X + 23.5 + w, Y + 18.5); x.lineWidth = 1.2; x.stroke(); }
    const r = 9 * (1 - .12 * Math.sin(Math.PI * g)), A: P2 = [X + en - 13.5, Y + 12.5]; x.beginPath(); x.arc(A[0], A[1], r, 0, 6.2832); x.fillStyle = c.rang('ink', n ? 1 : .25); x.fill(); x.beginPath(); x.moveTo(A[0] - 3.6, A[1]); x.lineTo(A[0] + 3.6, A[1]); x.moveTo(A[0] + .6, A[1] - 3); x.lineTo(A[0] + 3.6, A[1]); x.lineTo(A[0] + .6, A[1] + 3); x.strokeStyle = c.rang('taxta'); x.lineWidth = 1.4; x.stroke();
  },
};

export const TUGMA: Record<string, Kadr> = { tanla, buyruq, korinish_: korinish, taqdimot, olcha, kesim, pipetka, meyor, atrofni, chegara_: chegara, dahani, tor, burish, kocha, bolish, joyla, hammasi, qolda, quyosh, shamol, deraza, fayl };
