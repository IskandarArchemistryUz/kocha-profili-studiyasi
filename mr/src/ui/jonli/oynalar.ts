/**
 * Tanishtiruvning oʻn oynasidagi harakatlar. Hammasi bitta joy haqida: boʻsh yer topiladi, atrofi yuklanadi, chegarasi chiziladi,
 * loyiha quriladi, tekshiriladi va varaqqa chiqadi. Kadrlar vaqtning sof funksiyasi (./chizgi), raqamlar shu kichik loyihaning oʻzidan hisoblanadi.
 */
import { c01, orq, ora, yum, ikki, yay, QV, TG, kamOra, tort, yuza, bino, type Chizgi, type P2, type Bino } from './chizgi';
import { atrof, yer, hajmlar, osish, dahasi, doira, tasma } from './sahna';
import { UCH, OQ, DAHA, BINO, BD } from './loyiha';
import { HALQA, KOCHA, SUV } from './toshkent';
import { akso, reja, olch, ora2, yur, nuqtalab, harf, qogoz, tanga, darcha, lavha, son, type Kadr } from './kadr';

const markaz = DAHA.map((d): P2 => [d.r.reduce((s, p) => s + p[0], 0) / d.r.length, d.r.reduce((s, p) => s + p[1], 0) / d.r.length]);
/** Har daha oʻz vaqtida koʻtariladi: A[i] — i-dahaning boshlanish lahzasi */
const navbat = (t: number, A: readonly number[], d = .9) => (b: Bino): number => { const i = dahasi(b); return osish(orq(t, A[i], A[i] + d), markaz[i])(b); };
/** Uchastka maydoni, ga; umumiy maydon, m²; zichlik — loyihaning oʻz geometriyasidan */
const GA = yuza(UCH) / 1e4, gfa = (f: (b: Bino) => number): number => BINO.reduce((s, b) => s + yuza(b.r) * f(b), 0);

/* ——— 1. «Master reja — kvartaldan mikrorayongacha»: bitta hovlidan boshlanib, kamera butun mavzegacha uzoqlashadi ——— */
const kirish: Kadr = {
  d: 3.9,
  chiz(c, t) {
    const m = olch(c, 420, 190), u = ikki(orq(t, .55, 3)); c.kam(kamOra(akso(3.1 * m, { cx: -56, cy: -36, cz: 9, el: 32, oy: .54 }), akso(1.06 * m, { cx: 4, cy: 0, cz: 4, el: 36, oy: .52 }), u));
    atrof(c, { R: ora(40, 460, ikki(orq(t, 1.3, 3.3))), a: .95 });
    yer(c, { chegara: orq(t, 2.7, 3.5), qalin: 2.4, kocha: orq(t, .9, 1.7), yash: orq(t, .5, 1.6) });
    hajmlar(c, { H: navbat(t, [1, 1.45, 0, 1.9]), daraxt: orq(t, .4, 2.4), soya: orq(t, .3, 1.3) });
  },
};

/* ——— 2. «Ish 13 qadamdan iborat»: chizgʻich 1 dan 13 gacha yuradi, tepasidagi toʻrt darcha oʻz qadamlari kengligida ——— */
const GURUH: { n: string; a: number; b: number }[] = [{ n: 'Joy', a: 1, b: 2 }, { n: 'Reja', a: 3, b: 6 }, { n: 'Detal', a: 7, b: 11 }, { n: 'Natija', a: 12, b: 13 }];
const qadamlar: Kadr = {
  d: 3.8,
  chiz(c, t, tx) {
    const chet = 14, en = (c.W - 2 * chet) / 13, tep = 25, h = c.H - tep - 30, u = 13 * ikki(orq(t, .25, 3.4)), y = tep + h + 11, x = c.c;
    GURUH.forEach((g, i) => {
      const X = chet + (g.a - 1) * en + 2, w = (g.b - g.a + 1) * en - 4, v = c01((u - g.a + 1) / (g.b - g.a + 1)), ko = yum(v * 3);
      darcha(c, X, tep, w, h, (ox, oy) => {
        const m = Math.min(w / 130, h / 130);
        if (v <= 0) return;
        if (i === 0) { c.kam(reja(.76 * Math.min(w / 132, h / 208), { ox, oy, th: 90 })); atrof(c, { tekis: true, a: .8 * yum(v * 3) }); c.soha(UCH, 'taxta', { a: orq(v, .4, .7) }); c.qalam([...UCH, UCH[0]], orq(v, .35, .95), { w: 2.4 }); }
        else if (i === 1) { c.kam(akso(.94 * Math.min(w / 246, h / 196), { ox, oy: oy + .02, cz: 8, el: 44 })); yer(c, { kocha: orq(v, .05, .35), yash: orq(v, .3, .6), chegara: 1, qalin: 1.2 }); hajmlar(c, { H: osish(orq(v, .3, .95)), daraxt: orq(v, .5, .95), soya: orq(v, .5, .9) }); }
        else if (i === 2) { c.kam(akso(2.5 * m, { cx: 36, cy: -30, cz: 12, ox, oy, th: 24, el: 24 })); const B = binoD(v); c.soyalar(B.map(b => ({ r: b.r, h: b.f * QV })), orq(v, .3, .7)); c.soha(tort(-14, -58, 90, 24), 'maysa', { a: .9 * orq(v, .1, .4) }); for (const b of B) c.hajm(b, { h: b.f * QV, usl: 2, ulush: orq(v, .1, .85) }); for (const [px, py] of [[4, -42], [16, -48], [30, -43], [44, -49], [58, -43]] as P2[]) c.daraxt({ x: px, y: py, r: 3.2, z: 6.6 }, yay(orq(v, .2 + px / 160, .5 + px / 160))); }
        else { const qh = h * .8, qw = Math.min(w * .82, qh / 1.36), qx = X + w / 2 - qw / 2, qy = tep + h / 2 - qh / 2; for (const j of [2, 1, 0]) { const s = yum(orq(v, .1 + .15 * (2 - j), .5 + .15 * (2 - j))); if (s > 0) { const d = j * 4 * s; x.save(); x.globalAlpha = s; x.fillStyle = c.rang('taxta'); x.strokeStyle = c.rang('ink', j ? .4 : .9); x.lineWidth = j ? .8 : 1.1; x.beginPath(); x.rect(qx + d - 3, qy - d + 3, qw, qh); x.fill(); x.stroke(); x.restore(); } } if (v > .4) { x.save(); x.globalAlpha = orq(v, .4, .7); c.kam(reja(qw * .78 / 208, { ox: (qx - 3 + qw / 2) / c.W, oy: (qy + 3 + qh * .32) / c.H })); yer(c, { yash: 1, chegara: 1, qalin: 1 }); for (const b of BINO) c.soha(b.r, 'ink', { a: .85 }); x.restore(); c.belgi([qx - 3 + qw / 2, qy + 3 + qh * .74], qw * .17, orq(v, .65, .95), 2.6); } }
      }, { al: ko, ram: .22 + .5 * (v > 0 && v < 1 ? 1 : 0) });
      c.yoz(tx(`${g.n}|guruh`), X, tep - 11, { o: 'l', w: v > 0 && v < 1 ? 700 : 500, px: 11, al: v > 0 ? 1 : .45 });
    });
    x.beginPath(); x.moveTo(chet, y); x.lineTo(chet + 13 * en, y); x.strokeStyle = c.rang('ink', .28); x.lineWidth = .8; x.stroke(); if (u > 0) { x.beginPath(); x.moveTo(chet, y); x.lineTo(chet + u * en, y); x.strokeStyle = c.rang('ink'); x.lineWidth = 3; x.stroke(); }
    for (let i = 0; i <= 13; i++) { x.beginPath(); x.moveTo(chet + i * en, y - 4); x.lineTo(chet + i * en, y + 4); x.strokeStyle = c.rang('ink', i <= u ? .9 : .28); x.lineWidth = .8; x.stroke(); if (i < 13) c.yoz(String(i + 1), chet + (i + .5) * en, y + 11, { mono: true, px: 9.5, w: i <= u && u < i + 1 ? 600 : 500, al: i <= u ? 1 : .45 }); }
  },
};
const D_B = [bino(tort(-2, -32, 26, 14), 9), bino(tort(24, -32, 26, 14), 7), bino(tort(50, -32, 26, 14), 11)];
const binoD = (_v: number): Bino[] => D_B;

/* ——— 3. «Joyni toping»: koordinata yoziladi, xarita butun Toshkentdan oʻsha boʻsh yerga uchadi ——— */
const JOYLASH = '41.31, 69.28';
const joy: Kadr = {
  d: 4.2,
  chiz(c, t) {
    const m = olch(c, 420, 190), k0 = .0162 * m, u = ikki(orq(t, 1.75, 3.3)), k = k0 * (.72 * m / k0) ** u, s = (1 - u) * k0 / k, x = c.c; c.kam(reja(k, { cx: -3600 * s, cy: 900 * s }));
    const sh = 1 - orq(k / m, .07, .34), jo = orq(k / m, .3, .56), yo = 1 + 2.4 * u;
    if (jo > 0) atrof(c, { tekis: true, a: jo });
    if (sh > 0) { for (const p of SUV) c.qalam(p, 1, { c: 'suvc', w: 1 * yo, a: .5 * sh }); for (const p of KOCHA) c.qalam(p, 1, { w: .55 * yo, a: .42 * sh }); for (const p of HALQA) c.qalam(p, 1, { w: 1.25 * yo, a: .88 * sh }); }
    const n = c.n(0, 0), q = orq(t, 1.62, 1.95); if (q > 0 && t < 3.2) { x.beginPath(); x.arc(n[0], n[1], ora(26, 5, yum(q)), 0, 6.2832); x.strokeStyle = c.rang('ink', q * (1 - orq(t, 2.8, 3.2))); x.lineWidth = 2.2; x.stroke(); }
    if (t > 3.15) { const b = orq(t, 3.15, 3.75); if (b < 1) { x.beginPath(); x.arc(n[0], n[1], 4 + 26 * yum(b), 0, 6.2832); x.strokeStyle = c.rang('ink', 1 - b); x.lineWidth = 1.6; x.stroke(); } c.vinoska(n, JOYLASH, orq(t, 3.2, 3.9), { h: 30 }); x.beginPath(); x.arc(n[0], n[1], 3.6, 0, 6.2832); x.fillStyle = c.rang('ink'); x.fill(); }
    // qidiruv maydoni — 1-qadamdagi bilan bir xil koʻrinish
    const X = 14, Y = 14, w = 176, h = 32, bos = orq(t, 1.5, 1.62) * (1 - orq(t, 1.62, 1.8)); x.beginPath(); x.roundRect(X, Y, w, h, 10); x.fillStyle = c.rang('taxta'); x.fill(); x.strokeStyle = c.rang('ink', .32); x.lineWidth = .9; x.stroke();
    x.beginPath(); x.arc(X + 15, Y + 15, 4.6, 0, 6.2832); x.moveTo(X + 18.4, Y + 18.4); x.lineTo(X + 22, Y + 22); x.strokeStyle = c.rang('ink', .6); x.lineWidth = 1.3; x.stroke();
    const z = JOYLASH.slice(0, Math.floor(ora(0, JOYLASH.length + .99, orq(t, .3, 1.35)))), e = z ? c.yoz(z, X + 30, Y + h / 2, { o: 'l', mono: true, px: 12, w: 500 }) : 0; if (t < 1.6 && Math.floor(t * 3.2) % 2 === 0) { x.beginPath(); x.moveTo(X + 31.5 + e, Y + 9); x.lineTo(X + 31.5 + e, Y + h - 9); x.strokeStyle = c.rang('ink'); x.lineWidth = 1.1; x.stroke(); }
    const r = 12 - 1.4 * bos, kx = X + w - 16, ky = Y + h / 2; x.beginPath(); x.roundRect(kx - r, ky - r, 2 * r, 2 * r, 7); x.fillStyle = c.rang('ink', z ? 1 : .3); x.fill(); x.beginPath(); x.moveTo(kx - 4, ky); x.lineTo(kx + 4, ky); x.moveTo(kx + .6, ky - 3.6); x.lineTo(kx + 4.2, ky); x.lineTo(kx + .6, ky + 3.6); x.strokeStyle = c.rang('qogoz'); x.lineWidth = 1.5; x.stroke();
  },
};

/* ——— 4. «Atrofni yuklang»: markazdan 300 m gacha tolqin, ortidan mavjud binolar koʻtariladi ——— */
export function tolqin(c: Chizgi, t: number, tx: (s: string) => string, k: number, R = 300): void {
  const x = c.c, u = ikki(orq(t, .35, 2.5)), r = R * u, so = 1 - orq(t, 2.5, 3), a = -38 * Math.PI / 180; c.kam(akso(k, { el: 33, oy: .52 }));
  x.save(); x.beginPath(); doira(c, [0, 0], R * 1.004); x.clip(); atrof(c, { bino: false, a: .55 }); x.restore();
  atrof(c, { R: r, a: 1 }); if (r > 2) { x.beginPath(); doira(c, [0, 0], r); x.closePath(); x.strokeStyle = c.rang('ink', ora(.75, 1, so)); x.lineWidth = ora(1.1, 3, so); x.stroke(); }
  if (r * k > 50) c.chizgich(c.n(0, 0), c.n(r * Math.cos(a), r * Math.sin(a)), `${Math.round(r / 10) * 10} ${tx('m')}`, 1, { w: 1.2, al: orq(r * k, 50, 64) }); const n = c.n(0, 0); x.beginPath(); x.arc(n[0], n[1], 3.2, 0, 6.2832); x.fillStyle = c.rang('ink'); x.fill();
}
const yuklash: Kadr = { d: 3.2, chiz: (c, t, tx) => tolqin(c, t, tx, .545 * olch(c, 420, 190)) };

/* ——— 5. «Uchastka chegarasini chizing»: besh burchak bosiladi, uzunliklar yoziladi, oxirida maydon ——— */
export function chegaralash(c: Chizgi, t: number, tx: (s: string) => string, k: number, T: number[], yop: number): void {
  c.kam(reja(k, { cy: 0 })); atrof(c, { tekis: true, a: .5 }); const q = orq(t, yop, yop + .5); if (q > 0) { c.soha(UCH, 'taxta', { a: q }); c.shtrix(UCH, ikki(q), { a: .26, q: 7 }); }
  nuqtalab(c, UCH, T, t, { bosh: [-150, -40], yop, w: 2.4, birlik: tx('m'), surat: 12, ket: [-126, -86] });
  if (t > yop + .2) { const p = c.n(-13, 0); c.yoz(`${son(GA, 2)} ${tx('ga')}`, p[0], p[1], { w: 700, px: 17, fon: true, al: orq(t, yop + .2, yop + .55) }); }
}
const chegara: Kadr = { d: 4.1, chiz: (c, t, tx) => chegaralash(c, t, tx, 1.08 * olch(c, 420, 190), [.5, 1.15, 1.6, 2, 2.65], 3.2) };

/* ——— 6. «Asboblar va oʻng tugma»: tanlash, chizgʻich, kesim, keyin oʻng tugma menyusidan qavat qoʻshish ——— */
const BZ = BINO.filter(b => BD[b.i] === 2);   // D-3 hovlisi
const asbob: Kadr = {
  d: 6.4,
  chiz(c, t, tx) {
    const m = olch(c, 420, 190), x = c.c; c.kam(akso(2.42 * m, { cx: -50, cy: -36, cz: 8, oy: .53 }));
    const T = [0, 1.15, 2.7, 4.3], on = T.filter(a => t >= a).length - 1, kes = ikki(orq(t, 2.95, 3.5)) * (1 - ikki(orq(t, 3.95, 4.3))), Z = ora(32, 8.2, kes), tan = BZ[1], yon = BZ[5], qosh = yay(orq(t, 5.6, 6));
    const H = (b: Bino): number => Math.min(Z, (b.f + (b === yon ? qosh : 0)) * QV);
    yer(c, { chegara: 0 }); const bosh = t > .75 && t < 1.25 ? 1 - orq(t, 1.15, 1.25) : 0;
    hajmlar(c, { H: b => (dahasi(b) === 2 ? H(b) : 0), bino: b => ({ raqam: on === 3, lift: kes < .01 && on !== 3, tan: b === tan ? bosh : b === yon ? orq(t, 4.72, 4.85) : 0, q: kes > .3 ? 2.6 : undefined }) });
    if (kes > .5) for (const b of BZ) c.shtrix(b.r, 1, { z: Z, a: .5 * orq(kes, .5, .9), q: 4.5, w: .8 });   // kesilgan devorlar shtrixi
    // chizgʻich: hovlining eni
    if (t > 1.3 && t < 2.8) { const a = c.n(-85, -47), b = c.n(-27, -47); x.save(); x.globalAlpha = 1 - orq(t, 2.6, 2.8); c.chizgich(a, ora2(a, b, ikki(orq(t, 1.55, 2.15))), `${Math.round(58 * ikki(orq(t, 1.55, 2.15)))} ${tx('m')}`, 1, { w: 1.6 }); x.restore(); }
    // kesim tekisligi: ingichka ramka pastga tushadi
    if (kes > .02) { const R = tort(-102, -64, 92, 55); c.soha(R, null, { c: 'ink', ca: .5 * Math.min(1, kes * 3), w: .8, z: Z }); }
    const nA = c.n(tan.cx, tan.cy, tan.f * QV), nY = c.n(yon.cx, yon.cy - 3, yon.f * QV), chet: P2 = [c.W * .82, c.H * .8], A = c.n(-85, -47), B = c.n(-27, -47), q = yur(t, [[0, chet], [.68, nA], [1.05, nA], [1.5, A], [1.55, A], [2.15, B], [2.6, B], [4.3, chet], [4.7, nY], [5.05, nY], [5.4, [nY[0] + 34, nY[1] + 17]], [5.9, [nY[0] + 34, nY[1] + 17]]], [.72, 1.55, 2.15, 4.72, 5.45]);
    if (on === 1) c.xoch(q.p, q.b, 1 - orq(t, 2.5, 2.7)); else if (on !== 2) c.kursor(q.p, q.b, 1 - orq(t, 6.05, 6.3));
    if (t > 4.8 && t < 6.2) menyu(c, [nY[0] + 10, nY[1] + 6], ['Qavat qoʻshish', 'Nusxa (yoniga)', 'Oʻchirish'].map(tx), orq(t, 5.15, 5.35), orq(t, 4.8, 4.95) * (1 - orq(t, 5.65, 5.85)));
    ['V', 'M', 'S', ''].forEach((s, i) => harf(c, s, 14 + i * 27, c.H - 34, on === i ? 1 : 0, i === 3 ? { chiz: (px, py, r) => { x.beginPath(); x.roundRect(px - 4.6, py - 6.6, 9.2, 13.2, 4.6); x.moveTo(px, py - 6.6); x.lineTo(px, py - .6); x.moveTo(px - 4.6, py - .6); x.lineTo(px + 4.6, py - .6); x.strokeStyle = r; x.lineWidth = 1.1; x.stroke(); x.beginPath(); x.moveTo(px + .4, py - 6.4); x.arcTo(px + 4.6, py - 6.6, px + 4.6, py - 1, 4.4); x.lineTo(px + 4.6, py - .8); x.lineTo(px + .4, py - .8); x.closePath(); x.fillStyle = r; x.fill(); } } : {}));
  },
};
/** Oʻng tugma menyusi: tanlangan qatori qora */
export function menyu(c: Chizgi, p: P2, S: string[], on: number, al: number): void {
  if (al <= 0) return; const x = c.c; x.save(); x.globalAlpha = al; x.font = '500 10.5px Archivo,"Golos Text",system-ui,sans-serif'; const w = Math.max(...S.map(s => x.measureText(s).width)) + 22, h = 20; let [X, Y] = p; X = Math.min(X, c.W - w - 8); Y = Math.min(Y, c.H - S.length * h - 14);
  x.beginPath(); x.roundRect(X, Y, w, S.length * h + 6, 8); x.fillStyle = c.rang('taxta'); x.fill(); x.strokeStyle = c.rang('ink', .35); x.lineWidth = .9; x.stroke(); if (on > 0) { x.beginPath(); x.roundRect(X + 3, Y + 3, w - 6, h, 5); x.fillStyle = c.rang('ink', on); x.fill(); } x.restore();
  S.forEach((s, i) => c.yoz(s, X + 11, Y + 3 + h * (i + .5), { o: 'l', al, rang: i === 0 && on > .5 ? 'qogoz' : 'ink' }));
}

/* ——— 7. «Koʻrinish va saqlash»: bitta kamera rejadan aksonometriyaga, undan koʻcha ichiga tushadi ——— */
export const KOZ = { cx: 1, cy: -34, cz: 1.7, th: 0, el: 5, p: 1, D: 74, ox: .5, oy: .66 };
const korinish: Kadr = {
  d: 4.6,
  chiz(c, t, tx) {
    const m = olch(c, 420, 190), A = reja(1.02 * m, { oy: .46 }), B = akso(1.22 * m, { cz: 8, oy: .48 }), C = { ...KOZ, k: 5.2 * m }, a = ikki(orq(t, .7, 1.7)), b = ikki(orq(t, 2.4, 3.9)), x = c.c;
    c.kam(b > 0 ? kamOra(B, C, b) : kamOra(A, B, a)); atrof(c, { a: .8, tekis: a < .02, yaqin: b > .5 ? 330 : undefined }); yer(c, { qalin: ora(2, 1, b) }); hajmlar(c, { soya: a, H: b2 => (a < .02 ? .06 : b2.f * QV * a) });
    const n = ['Reja', 'Aksonometriya', 'Perspektiva'].map(tx), on = t < 1.2 ? 0 : t < 3.1 ? 1 : 2, y = c.H - 17; let X = 16; x.fillStyle = c.rang('qogoz'); x.fillRect(0, c.H - 31, c.W, 31); x.beginPath(); x.moveTo(0, c.H - 31); x.lineTo(c.W, c.H - 31); x.strokeStyle = c.rang('ink', .16); x.lineWidth = .8; x.stroke();
    const J: [number, number][] = n.map((s, i) => { const w = c.yoz(s, X, y, { o: 'l', px: 11.5, w: i === on ? 700 : 500, al: i === on ? 1 : .5 }), j: [number, number] = [X, w]; X += w + 22; return j; });
    const f = orq(t, 1.05, 1.35), g = orq(t, 2.95, 3.25), l = t < 2 ? ora(J[0][0], J[1][0], ikki(f)) : ora(J[1][0], J[2][0], ikki(g)), w = t < 2 ? ora(J[0][1], J[1][1], ikki(f)) : ora(J[1][1], J[2][1], ikki(g)); x.fillStyle = c.rang('ink'); x.fillRect(l, c.H - 6, w, 3);
  },
};

/* ——— 8. «Koʻrsatkichlar va meʼyorlar»: yangi bino sonlarni oshiradi, lekin qoʻshnisiga yaqin; suriladi va belgi ✓ ga oʻtadi ——— */
const YANGI = (dx: number): Bino => bino(tort(-59 + dx, -53, 14, 22), 9, { lift: false });
export function meyorlash(c: Chizgi, t: number, k: number, birlik: string, o: { cx?: number; cy?: number; oy?: number } = {}): number {
  const s = ikki(orq(t, 2.75, 3.45)), Y = YANGI(-14 * (1 - s)), h = Y.f * QV * yay(orq(t, .25, 1)), qizil = orq(t, 1.15, 1.4) * (1 - orq(t, 3.2, 3.45)); c.kam(akso(k, { cx: o.cx ?? -41, cy: o.cy ?? -37, cz: 8, oy: o.oy ?? .47 }));
  yer(c, { chegara: 0 }); c.soyalar([{ r: Y.r, h }], 1, UCH);
  hajmlar(c, { H: b => (dahasi(b) === 2 ? b.f * QV : 0) }, h > .1 ? [{ u: c.uzoq(Y.cx, Y.cy), f: () => c.hajm(Y, { h, q: 2.6, rang: undefined }) }] : []);
  const a = c.n(-85, -56), b = c.n(Y.r[0][0], -56); if (t > 1.1) c.chizgich(a, b, `${Math.round(Y.r[0][0] + 85)} ${birlik}`, orq(t, 1.1, 1.5), { c: qizil > .5 ? 'xato' : 'ink', w: ora(1.1, 2.2, qizil) });
  return qizil;
}
const korsatkich: Kadr = {
  d: 4.2,
  chiz(c, t, tx) {
    const m = olch(c, 420, 190), x = c.c, qizil = meyorlash(c, t, 2.15 * m, tx('m'), { oy: .4 }), g = yum(orq(t, .25, 1)), G = gfa(b => b.f), Q = yuza(YANGI(0).r) * 9 * g, h = 40, y = c.H - h;
    x.fillStyle = c.rang('qogoz'); x.fillRect(0, y, c.W, h); x.beginPath(); x.moveTo(0, y); x.lineTo(c.W, y); x.strokeStyle = c.rang('ink', .16); x.lineWidth = .8; x.stroke();
    const S: [string, string][] = [[son(GA, 2), tx('Uchastka, ga')], [son(Math.round((G + Q) / 10) * 10), tx('GFA, m²')], [son((G + Q) / GA / 1e4, 2), tx('UMN')], [son(Math.round((G + Q) * .72 / 24)), tx('Aholi')]]; let X = 16;
    const soz = tx('Meʼyorlar'); x.font = '600 11px Archivo,"Golos Text",system-ui,sans-serif'; const w = x.measureText(soz).width + 38, X2 = c.W - w - 12, bor = t > 1.2 && t < 3.3;
    for (const [v, n] of S) { x.font = '500 9.5px Archivo,"Golos Text",system-ui,sans-serif'; if (X + x.measureText(n).width > X2 - 10) break; const a = c.yoz(v, X, y + 14, { o: 'l', w: 700, px: 13 }), b = c.yoz(n, X, y + 28.5, { o: 'l', px: 9.5, al: .6 }); X += Math.max(a, b) + 18; }   // sigʻmagan koʻrsatkich chizilmaydi (baʼzi tillarda nomi uzun)
    x.beginPath(); x.roundRect(X2, y + 8, w, 24, 8); x.strokeStyle = c.rang(qizil > .5 ? 'xato' : 'ink', qizil > .5 ? .9 : .3); x.lineWidth = .9; x.stroke(); c.yoz(soz, X2 + 9, y + 20, { o: 'l', w: 600, px: 11 });
    if (bor) lavha(c, '1', X2 + w - 23, y + 12, { w: 16, h: 16, px: 10, fon: 'xato', al: qizil }); else c.belgi([X2 + w - 16, y + 20.5], 5, t < 1.2 ? 1 - orq(t, 1, 1.15) : orq(t, 3.4, 3.75), 2.2, t < 1.2 ? 'ink' : 'ok');
    const Kb: P2 = [X2 + w - 26, y + 16], q = yur(t, [[1.5, [c.W * .6, c.H * .5]], [2.15, Kb], [2.8, Kb], [3.4, [c.W * .72, c.H * .44]]], [2.25]); if (t > 1.5) c.kursor(q.p, q.b, orq(t, 1.5, 1.7) * (1 - orq(t, 3.6, 4)));
  },
};

/* ——— 9. «Loyiha qanday quriladi»: koʻchalar → dahalar → hajmlar → tekshiruv → varaq ——— */
const hikoya: Kadr = {
  d: 5.8, b: [{ id: 'kocha', a: 0, b: 1.15 }, { id: 'parsel', a: 1.15, b: 2.4 }, { id: 'hajm', a: 2.4, b: 3.7 }, { id: 'tekshiruv', a: 3.7, b: 4.65 }, { id: 'eksport', a: 4.65, b: 5.8 }],
  chiz(c, t) {
    const m = olch(c, 420, 190), v = ikki(orq(t, 4.7, 5.5)), K = kamOra(akso(1.17 * m, { th: 14, el: 56 }), akso(1.26 * m, { cz: 9, oy: .53 }), ikki(orq(t, 2.1, 3.2))), x = c.c; K.k *= ora(1, .7, v); K.ox = ora(.5, .465, v); K.oy = ora(K.oy!, .5, v);
    c.kam(K); if (v > 0) varaqlar(c, v); const B = [1.3, 1.52, 1.74, 1.96], D = B.map(s => orq(t, s, s + .42));
    yer(c, { oq: orq(t, .12, .75), kocha: orq(t, .65, 1.15), yash: orq(t, 3, 3.5), daha: orq(t, 1.05, 1.3) * (1 - orq(t, 2.8, 3.3)), qalin: 1.5 });
    if (t < 3.5) { const so = 1 - orq(t, 2.9, 3.4); DAHA.forEach((d, i) => { if (D[i] <= 0) return; if (d.tur === 'uy') c.shtrix(d.r, ikki(D[i]), { a: .3 * so, q: 6.5 }); else c.soha(d.r, 'maysa', { a: yum(D[i]) * so }); c.soha(d.r, null, { c: 'ink', w: 2.4, ca: (1 - orq(t, B[i] + .3, B[i] + .6)) * yum(D[i]) }); }); }
    hajmlar(c, { H: osish(orq(t, 2.4, 3.55)), daraxt: orq(t, 3.05, 3.7), soya: orq(t, 2.9, 3.5), bino: () => (t > 3.7 ? { lift: false } : {}) });
    if (t > 1.3 && t < 2.8) DAHA.forEach((d, i) => { if (D[i] > .4) { const p = c.n(markaz[i][0], markaz[i][1]); c.yoz(d.n, p[0], p[1], { w: 700, px: 11.5, fon: true, al: orq(D[i], .4, .8) * (1 - orq(t, 2.4, 2.7)) }); } });
    if (t > 1 && t < 2.6) { const N = markaz.map(p => c.n(p[0] + 14, p[1] - 9)), yol: [number, P2][] = [[1.02, [c.W * .5, c.H * .95]]]; B.forEach((s, i) => { yol.push([s, N[i]], [s + .06, N[i]]); }); yol.push([2.55, [c.W * .9, c.H * .8]]); const q = yur(t, yol, B); c.kursor(q.p, q.b, orq(t, 1.02, 1.15) * (1 - orq(t, 2.3, 2.55))); }
    // tekshiruv: 58,6° qalin chiziq loyiha ustidan oʻtadi, ortidan har tomda belgi qoladi
    const s = orq(t, 3.72, 4.6); if (s > 0) {
      const en = c.H / TG, X = ora(-en - 8, c.W + 8, ikki(s)), o = Math.max(3.4, 5.4 * K.k / 1.26);
      for (const b of BINO) { const q = c.n(b.cx, b.cy, b.f * QV); c.belgi([q[0], q[1]], o, orq((X + (c.H - q[1]) / TG - q[0]) / 44, 0, 1), 2.1 * Math.max(.75, K.k / 1.26), 'ok'); }
      if (s < 1) { x.beginPath(); x.moveTo(X, c.H); x.lineTo(X + en, 0); x.strokeStyle = c.rang('ink'); x.lineWidth = 3; x.stroke(); }
    }
  },
};
/** Chizma varaqqa aylanadi: kamera uzoqlashadi, qogʻoz chekkasi, ramka va burchak shtampi koʻrinadi; orqasida yana ikki varaq */
function varaqlar(c: Chizgi, v: number): void {
  const x = c.c, s = ora(1.42, 1, v), h = c.H * .86 * s, w = h * 1.62, X = c.W / 2 - w / 2, Y = c.H / 2 - h / 2 + 3 * v;
  for (const i of [2, 1]) { const o = i * 6 * orq(v, .45, 1); x.fillStyle = c.rang('qogoz'); x.strokeStyle = c.rang('ink', .34); x.lineWidth = .8; x.beginPath(); x.rect(X + o / TG * 1.4, Y - o, w, h); x.fill(); x.stroke(); }
  qogoz(c, X, Y, w, h, Math.max(.7, h / 163), { shtamp: orq(v, .3, .9) });
}

/* ——— 10. «Asosiy ish — bepul»: loyiha erkin quriladi; tanga faqat toza fayl varaqlarida ——— */
const bepul: Kadr = {
  d: 3.6,
  chiz(c, t, tx) {
    const m = olch(c, 420, 190), x = c.c, u = ikki(orq(t, 1.5, 2.3)), K = akso(1.22 * m, { cz: 8, ox: ora(.5, .37, u), oy: .5 }); K.k *= ora(1, .84, u); c.kam(K);
    yer(c, { chegara: orq(t, 0, .5), oq: orq(t, .1, .5), kocha: orq(t, .4, .8), yash: orq(t, .8, 1.3), qalin: 1.5 }); hajmlar(c, { H: osish(orq(t, .55, 1.6)), daraxt: orq(t, .9, 1.6), soya: orq(t, 1, 1.5) });
    const A = c.n(104, 0, 0), B: [string, number][] = [['DXF', 1.75], ['IFC', 1.95], ['XLSX', 2.15]], vh = Math.min(46, c.H * .27), vw = vh * 1.3, X = c.W - vw - 26;
    B.forEach(([n, s], i) => { const g = yum(orq(t, s, s + .55)); if (g <= 0) return; const Y = c.H / 2 + (i - 1) * (vh + 9) - vh / 2, px = ora(A[0] - 30, X, g), py = ora(A[1] - vh / 2, Y, g); x.save(); x.globalAlpha = c01(g * 1.6); x.fillStyle = c.rang('taxta'); x.strokeStyle = c.rang('ink', .9); x.lineWidth = 1.1; const q = 11; x.beginPath(); x.moveTo(px, py); x.lineTo(px + vw - q / TG * 1.2, py); x.lineTo(px + vw, py + q); x.lineTo(px + vw, py + vh); x.lineTo(px, py + vh); x.closePath(); x.fill(); x.stroke(); x.restore(); c.yoz(n, px + 9, py + vh / 2, { o: 'l', mono: true, w: 600, px: 12, al: c01(g * 1.6) }); tanga(c, px + vw, py + vh - 3, 8.5 * yay(orq(t, s + .45, s + .85)), orq(t, s + .45, s + .6)); });
    const b = orq(t, 2.6, 3); if (b > 0) { const w = c.yoz(tx('Bepul'), 16, c.H - 18, { o: 'l', w: 700, px: 12.5, al: b }); c.belgi([16 + w + 13, c.H - 17.5], 5, orq(t, 2.8, 3.2), 2.4, 'ok'); }
  },
};

export const OYNA: Record<string, Kadr> = { kirish, qadamlar, joy, yuklash, chegara, asbob, korinish, korsatkich, hikoya, bepul };
void [OQ, tasma, markaz];
